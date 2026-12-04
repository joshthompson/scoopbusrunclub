import {
	CourseTrees,
	courseDepth,
	paintRoute,
} from '@/components/PixelReplayCourse'
import { DEFAULT_PIXEL_SIZE, PixelPainter } from '@/components/pixelGraph'
import { Emoji } from '@/components/ui/Emoji'
import { RUNNER_SIZE, type RunnerData, runners } from '@/data/runners'
import {
	type CourseData,
	type RunResultItem,
	fetchCourse,
	fetchCourseEventIds,
} from '@/utils/api'
import {
	type CourseRoute,
	type Point2D,
	courseEndPoint,
	courseRoute,
	courseTreeImages,
	cumulativeDistances,
	finishScatter,
	placeReplayTrees,
	pointAtFraction,
} from '@/utils/courseReplay'
import { getEventName } from '@/utils/events'
import { ZOMBIE_TINT, isHalloween } from '@/utils/halloween'
import { imageSize } from '@/utils/imageSize'
import { parseTimeToSeconds } from '@/utils/misc'
import { css } from '@style/css'
import {
	For,
	Show,
	createEffect,
	createMemo,
	createSignal,
	onCleanup,
	onMount,
} from 'solid-js'
import { pausableClock, useStoryPaused } from './storyPause'

/**
 * A little replay for Wrapped: the club's members running round a parkrun's
 * course on one Saturday, sped right up and played over and over, the way the
 * replay page plays it at the press of a button. Built on the replay page's
 * own course (`utils/courseReplay.ts`), drawn as its pixel map is (the route
 * in pixel lines, the trees stood in depth among the runners), with the
 * runners in their running sprites rather than as heads, and sat down once
 * they're over the line.
 */

// ---------------------------------------------------------------------------
// Which courses there are
// ---------------------------------------------------------------------------

const [courseIds, setCourseIds] = createSignal<Set<string>>()
let courseIdsRequested = false

/**
 * Whether there's a course to run for an event id: `undefined` until the list
 * of them has loaded (asked for the first time this is), then true or false.
 * Reactive, so a slide can wait on it. If the list can't be had, it's false,
 * and nobody gets a course.
 */
export function hasCourse(eventId: string): boolean | undefined {
	if (!courseIdsRequested) {
		courseIdsRequested = true
		fetchCourseEventIds()
			.then((ids) => setCourseIds(new Set(ids)))
			.catch(() => setCourseIds(new Set<string>()))
	}
	return courseIds()?.has(eventId)
}

// ---------------------------------------------------------------------------
// Courses, fetched once and kept
// ---------------------------------------------------------------------------

/** Each course asked for, once it's in: its map, or null if there's none. */
const [loadedCourses, setLoadedCourses] = createSignal<
	ReadonlyMap<string, CourseData | null>
>(new Map())
const courseRequests = new Map<string, Promise<void>>()

/** Fetches a course's map, once however often it's asked for. */
function loadCourse(eventId: string): Promise<void> {
	let request = courseRequests.get(eventId)
	if (!request) {
		request = fetchCourse(eventId)
			.catch(() => null)
			.then((data) => {
				setLoadedCourses((loaded) => new Map(loaded).set(eventId, data))
			})
		courseRequests.set(eventId, request)
	}
	return request
}

const preloadedImages = new Set<string>()

/** Starts a picture loading and decoding, so it's ready when it's drawn. */
function preloadImage(src: string | undefined) {
	const url = src?.split('#')[0]
	if (!url || preloadedImages.has(url)) return
	preloadedImages.add(url)
	const image = new Image()
	image.src = url
	image.decode?.().catch(() => {})
}

/**
 * The event id a Wrapped stat means, from its id or its name as the stat has
 * it ("Haga", or "Scoop Bushy Park"), found among the results run there on
 * `date`. `undefined` if nobody ran it that day.
 */
export function resolveCourseEvent(
	event: string,
	date: string,
	results: RunResultItem[],
): string | undefined {
	return results.find(
		(r) =>
			r.date === date &&
			(r.event === event ||
				r.eventName === event ||
				getEventName(r.event) === event),
	)?.event
}

// ---------------------------------------------------------------------------
// Timing
// ---------------------------------------------------------------------------

/**
 * Race seconds to a real one. A glimpse of the morning, not the whole of it:
 * slow enough that nobody gets near the line while a slide's up.
 */
const RACE_SPEED = 30
/** Where it picks up: the leader this far round, the field strung out behind. */
const START_AT = 0.35
/** Past this, the leader's sent back to `START_AT` rather than finishing. */
const WRAP_AT = 0.9
/** How long each running frame shows. */
const RUN_FRAME_MS = 90

/** CSS pixels to one of the sprites' own: the 1.5x the site draws its pixel art at. */
const SPRITE_SCALE = 1.5

/** CSS pixels to a cell of the route, as on the replay page. */
const PIXEL = DEFAULT_PIXEL_SIZE

/** Down onto the cell grid. */
const snapDown = (value: number) => Math.floor(value / PIXEL) * PIXEL
/** To the nearest cell. */
const snap = (value: number) => Math.round(value / PIXEL) * PIXEL

// ---------------------------------------------------------------------------
// Runners
// ---------------------------------------------------------------------------

const runnerByParkrunId = new Map<string, () => RunnerData>()
for (const [runner] of Object.values(runners)) {
	const id = runner().id
	if (id) runnerByParkrunId.set(id, runner)
}

/** A run strip, cut up: the sheet, and where each frame starts across it. */
interface RunStrip {
	sheet: string
	/** The sheet's width, in the sprite's own pixels. */
	sheetWidth: number
	/** Each frame's left edge, in the sprite's own pixels, in running order. */
	offsets: number[]
	width: number
	height: number
}

/**
 * Run frames come as `sheet.png#x,0,sheetWidth,height`, `x` at the header's
 * `RUNNER_SIZE` (see `generateFrames`): read back into a strip to crop.
 */
function runStrip(runner: RunnerData): RunStrip | undefined {
	const frames = runner.frames.run
	if (!frames?.length) return undefined
	const [sheet, crop] = frames[0].split('#')
	if (!crop) return undefined
	const sheetWidth = Number(crop.split(',')[2])
	const offsets = frames.map(
		(frame) => Number(frame.split('#')[1]?.split(',')[0] ?? 0) / RUNNER_SIZE,
	)
	return {
		sheet,
		sheetWidth,
		offsets,
		width: runner.width,
		height: runner.height,
	}
}

/**
 * Gets a replay ready before its slide comes up: whether there's a course, its
 * map, its trees, and the sprites of everyone who ran it that day. Otherwise
 * each of those waits for the slide, and the replay takes a moment to appear.
 */
export function prefetchCourseRun(
	event: string,
	date: string,
	results: RunResultItem[],
) {
	const id = resolveCourseEvent(event, date, results)
	if (!id) return
	// Starts the list of courses loading, if it hasn't yet.
	hasCourse(id)
	void loadCourse(id)
	for (const src of courseTreeImages()) preloadImage(src)
	for (const result of results) {
		if (result.event !== id || result.date !== date) continue
		const runner = runnerByParkrunId.get(result.parkrunId)?.()
		if (!runner) continue
		preloadImage(runStrip(runner)?.sheet)
		preloadImage(runner.frames.sit?.[0])
	}
}

interface CourseRunner {
	parkrunId: string
	finishSeconds: number
	strip?: RunStrip
	sit?: string
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function WrappedCourseRun(props: {
	/** The event: its id ("haga"), or its name as a Wrapped stat has it. */
	event: string
	/** The Saturday, YYYY-MM-DD. */
	date: string
	results: RunResultItem[]
	/** Held mid-race, for an image of it. */
	still?: boolean
	/** Room left clear at the bottom, for words over it: any CSS length. */
	bottomInset?: string
	class?: string
}) {
	const eventId = createMemo(() =>
		resolveCourseEvent(props.event, props.date, props.results),
	)

	// Usually fetched already, ahead of the slide (`prefetchCourseRun`).
	createEffect(() => {
		const id = eventId()
		if (id) void loadCourse(id)
	})
	const course = () => {
		const id = eventId()
		return id ? loadedCourses().get(id) : undefined
	}

	const field = createMemo(() => {
		const id = eventId()
		const data = course()
		if (!id || !data || data.coordinates.length < 2) return undefined
		return buildField(id, data)
	})

	const courseRunners = createMemo<CourseRunner[]>(() => {
		const id = eventId()
		if (!id) return []
		return props.results
			.filter((r) => r.event === id && r.date === props.date)
			.map((r) => {
				const runner = runnerByParkrunId.get(r.parkrunId)?.()
				return {
					parkrunId: r.parkrunId,
					finishSeconds: parseTimeToSeconds(r.time),
					strip: runner && runStrip(runner),
					sit: runner?.frames.sit?.[0],
				}
			})
			.filter((r) => Number.isFinite(r.finishSeconds) && r.finishSeconds > 0)
			.sort((a, b) => a.finishSeconds - b.finishSeconds)
	})

	const lastFinish = () => {
		const all = courseRunners()
		return all.length ? all[all.length - 1].finishSeconds : 0
	}

	/** Mid-race, with the field strung out round the course but nobody in yet. */
	const stillSeconds = () => {
		const all = courseRunners()
		if (!all.length) return 0
		return Math.min(all[0].finishSeconds * 0.85, lastFinish() * 0.5)
	}

	// --- The clock ---

	const reducedMotion =
		typeof window !== 'undefined' &&
		window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
	const moving = () => !props.still && !reducedMotion

	/** Milliseconds it's been running (not counting a paused story), for the run frames. */
	const [now, setNow] = createSignal(0)
	const paused = useStoryPaused()
	onMount(() => {
		let frame = 0
		const clock = pausableClock(paused)
		const tick = (time: number) => {
			const elapsed = clock(time)
			if (moving()) setNow(elapsed)
			frame = requestAnimationFrame(tick)
		}
		frame = requestAnimationFrame(tick)
		onCleanup(() => cancelAnimationFrame(frame))
	})

	/**
	 * Race seconds, from partway in, at `RACE_SPEED`: round again from there if
	 * the leader nears the line, so it never plays out to the finish.
	 */
	const raceSeconds = () => {
		if (!moving()) return stillSeconds()
		const leader = courseRunners()[0]?.finishSeconds ?? 0
		const from = leader * START_AT
		const span = leader * (WRAP_AT - START_AT)
		if (span <= 0) return 0
		return from + (((now() / 1000) * RACE_SPEED) % span)
	}

	// --- Fitting the course into the box ---

	let box: HTMLDivElement | undefined
	const [boxSize, setBoxSize] = createSignal({ width: 0, height: 0 })
	onMount(() => {
		if (!box) return
		const observer = new ResizeObserver(([entry]) =>
			setBoxSize({
				width: entry.contentRect.width,
				height: entry.contentRect.height,
			}),
		)
		observer.observe(box)
		onCleanup(() => observer.disconnect())
	})

	/** The course's box, as big as fits, in CSS pixels. */
	const stage = createMemo(() => {
		const f = field()
		const { width, height } = boxSize()
		if (!f || !width || !height) return undefined
		const aspect = f.view.width / f.view.height
		const fitted =
			width / height > aspect
				? { width: height * aspect, height }
				: { width, height: width / aspect }
		// On the cell grid, so the route's pixels land on the screen's.
		return { width: snapDown(fitted.width), height: snapDown(fitted.height) }
	})

	/** How many SVG units to a CSS pixel. */
	const unitsPerPixel = () => {
		const f = field()
		const s = stage()
		return f && s ? f.view.width / s.width : 1
	}

	/** A point in the course's units, in CSS pixels in the stage. */
	const toPixels = (point: Point2D): Point2D => {
		const f = field()
		const st = stage()
		if (!f || !st) return { x: 0, y: 0 }
		return {
			x: ((point.x - f.view.x) / f.view.width) * st.width,
			y: ((point.y - f.view.y) / f.view.height) * st.height,
		}
	}

	const pixelPath = createMemo(() => field()?.route.path.map(toPixels) ?? [])

	/** Trees, placed once the course is known and its size on screen is. */
	const trees = createMemo(() => {
		const f = field()
		const st = stage()
		if (!f || !st) return []
		return placeReplayTrees(
			pixelPath(),
			st.width,
			st.height,
			f.route.path.length * 7919 + Math.round(f.route.width * 31),
		)
	})

	let canvas: HTMLCanvasElement | undefined
	createEffect(() => {
		const st = stage()
		if (!canvas || !st) return
		const columns = st.width / PIXEL
		const rows = st.height / PIXEL
		if (canvas.width !== columns) canvas.width = columns
		if (canvas.height !== rows) canvas.height = rows
		canvas.style.width = `${st.width}px`
		canvas.style.height = `${st.height}px`
		const context = canvas.getContext('2d')
		if (!context) return
		context.clearRect(0, 0, columns, rows)
		paintRoute(new PixelPainter(context, PIXEL, (c) => c), pixelPath())
	})

	/** Where everyone is, in CSS pixels on the cell grid, and what they're doing. */
	const positions = createMemo(() => {
		const f = field()
		if (!f) return []
		const t = raceSeconds()
		const spacing = 22 * unitsPerPixel()
		let finished = 0
		return courseRunners().map((runner) => {
			const over = t >= runner.finishSeconds
			const fraction = Math.min(1, t / runner.finishSeconds)
			const point =
				over && f.end
					? finishScatter(f.end, finished++, spacing)
					: pointAtFraction(f.route.path, f.cumDist, fraction)
			// Which way they're heading: a step further on, compared. The run
			// strips face left, so it's heading right that turns them round, as on
			// the replay page.
			const ahead = pointAtFraction(
				f.route.path,
				f.cumDist,
				Math.min(1, fraction + 0.004),
			)
			const at = toPixels(point)
			return {
				over,
				left: snap(at.x),
				top: snap(at.y),
				facingRight: !over && ahead.x > point.x + 0.01,
			}
		})
	})

	return (
		<div
			ref={box}
			class={`${styles.box} ${props.class ?? ''}`}
			style={{ 'padding-bottom': props.bottomInset }}
			aria-hidden="true"
		>
			<Show when={field() && stage() ? field() : undefined}>
				{(f) => (
					<div
						class={styles.stage}
						style={{
							width: `${stage()?.width}px`,
							height: `${stage()?.height}px`,
						}}
					>
						<canvas ref={canvas} class={styles.canvas} />
						<CourseTrees trees={trees()} />

						<Show when={f().end}>
							{(end) => (
								<div
									class={styles.finish}
									style={{
										left: `${snap(toPixels(end()).x)}px`,
										top: `${snap(toPixels(end()).y)}px`,
										'z-index': courseDepth(toPixels(end()).y),
									}}
								>
									<Emoji emoji="🏁" animation="none" />
								</div>
							)}
						</Show>

						{/* Over the runners as they are, not as they're placed, so each keeps
						    its element; `z-index` stands nearer ones in front, trees too. */}
						<For each={courseRunners()}>
							{(runner, i) => {
								const spot = () => positions()[i()]
								return (
									<Show when={spot()}>
										{(at) => (
											<div
												class={styles.runner}
												style={{
													left: `${at().left}px`,
													top: `${at().top}px`,
													'z-index': courseDepth(at().top),
													filter: isHalloween() ? ZOMBIE_TINT : undefined,
												}}
											>
												<RunnerSprite
													runner={runner}
													over={at().over}
													facingRight={at().facingRight}
													frame={
														moving()
															? Math.floor(now() / RUN_FRAME_MS) + i() * 2
															: i() * 2
													}
												/>
											</div>
										)}
									</Show>
								)
							}}
						</For>
					</div>
				)}
			</Show>
		</div>
	)
}

/** One runner: running, or sat down once they're in. A dot if they've no artwork. */
function RunnerSprite(props: {
	runner: CourseRunner
	over: boolean
	/** Heading right, so turned round: the strips face left. */
	facingRight: boolean
	frame: number
}) {
	const sitSize = () =>
		props.runner.sit ? imageSize(props.runner.sit) : undefined
	return (
		<Show
			when={props.over && props.runner.sit ? sitSize() : undefined}
			fallback={
				<Show when={props.runner.strip} fallback={<div class={styles.dot} />}>
					{(strip) => {
						const offset = () =>
							strip().offsets[props.frame % strip().offsets.length]
						return (
							<div
								class={styles.sprite}
								style={{
									width: `${strip().width * SPRITE_SCALE}px`,
									height: `${strip().height * SPRITE_SCALE}px`,
									'background-image': `url("${strip().sheet}")`,
									'background-size': `${strip().sheetWidth * SPRITE_SCALE}px ${strip().height * SPRITE_SCALE}px`,
									'background-position': `${-offset() * SPRITE_SCALE}px 0`,
									transform: props.facingRight ? 'scaleX(-1)' : undefined,
								}}
							/>
						)
					}}
				</Show>
			}
		>
			{(size) => (
				<img
					src={props.runner.sit}
					alt=""
					class={styles.pixelated}
					width={size().width * SPRITE_SCALE}
					height={size().height * SPRITE_SCALE}
				/>
			)}
		</Show>
	)
}

/** Everything about a course that doesn't change while it plays. */
function buildField(eventId: string, data: CourseData) {
	const route: CourseRoute = courseRoute(data, eventId)
	const cumDist = cumulativeDistances(route.path)
	const end = courseEndPoint(data, route)
	// Room round the edge for the sprites stood on it, and the trees.
	const margin = route.width * 0.08
	return {
		route,
		cumDist,
		end,
		view: {
			x: -margin,
			y: -margin * 1.6,
			width: route.width + margin * 2,
			height: route.height + margin * 2.6,
		},
	}
}

const styles = {
	box: css({
		width: '100%',
		height: '100%',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		pointerEvents: 'none',
		boxSizing: 'border-box',
		overflow: 'hidden',
	}),
	stage: css({
		position: 'relative',
		flexShrink: 0,
		// The depths in it are its own, not the slide's.
		isolation: 'isolate',
	}),
	canvas: css({
		position: 'absolute',
		top: 0,
		left: 0,
		display: 'block',
		imageRendering: 'pixelated',
	}),
	/** The flag at its art's own size, a CSS pixel to each of its pixels. */
	finish: css({
		position: 'absolute',
		translate: '-50% -100%',
		fontSize: '16px',
		lineHeight: 1,
	}),
	runner: css({
		position: 'absolute',
		// Stood on the spot, feet on it.
		translate: '-50% -92%',
	}),
	sprite: css({
		imageRendering: 'pixelated',
		backgroundRepeat: 'no-repeat',
	}),
	pixelated: css({
		display: 'block',
		imageRendering: 'pixelated',
	}),
	dot: css({
		width: '8px',
		height: '8px',
		background: 'var(--color-white)',
		border: '2px solid #1a1014',
		translate: '0 4px',
	}),
}
