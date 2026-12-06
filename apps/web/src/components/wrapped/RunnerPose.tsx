import shadowAsset from '@/assets/runners/shadow.png'
import { CharacterImage } from '@/components/CharacterImage'
import type { RunnerData } from '@/data/runners'
import { DANCES, danceForKey } from '@run-game/runners/dance'
import { type DanceSprite, lookDance } from '@run-game/runners/dancing'
import {
	RESTS,
	REST_BEAT_MS,
	TEMPLATE_REST,
	restLength,
} from '@run-game/runners/rest'
import { type RestSprite, lookRest } from '@run-game/runners/resting'
import { css, cx } from '@style/css'
import {
	type JSX,
	Match,
	Show,
	Switch,
	createEffect,
	createMemo,
	createSignal,
	onCleanup,
} from 'solid-js'
import { useStoryPaused } from './storyPause'

/**
 * How a member's pictured in Wrapped. `sit` is the sitting sprite everywhere
 * else on the site; the rest are the run game's (`dance`, `rest`) and the
 * header's volunteer posts.
 */
export type RunnerPose =
	| 'sit'
	| 'rest'
	| 'dance'
	| 'scanner'
	| 'marshal'
	| 'photographer'
	| 'runDirector'
	| 'numberChecker'
	| 'tailWalk'
	/** Sat down in their tail walker's vest. */
	| 'tailSit'

/** A picture's size, in its own pixels. */
interface PictureSize {
	width: number
	height: number
}

/**
 * CSS pixels to one of the sprite's: what `CharacterImage` draws a 28-pixel
 * sitting sprite at, so the poses stand alongside the sitters at their size.
 */
const PX = 100 / 28

/** `<who>.png` → its URL, by who. */
function byWho(urls: Record<string, string>): Record<string, string> {
	return Object.fromEntries(
		Object.entries(urls).map(([path, url]) => [
			path.slice(path.lastIndexOf('/') + 1, -'.png'.length),
			url,
		]),
	)
}

// The run game's hand-drawn members' poses: strips of frames side by side
// (`dance`, `rest`), and a single stood-still picture (`stand`).
const GAME_ART = {
	dance: import.meta.glob<string>('@run-game/assets/dance/*.png', {
		eager: true,
		import: 'default',
	}),
	rest: import.meta.glob<string>('@run-game/assets/rest/*.png', {
		eager: true,
		import: 'default',
	}),
	stand: import.meta.glob<string>('@run-game/assets/stand/*.png', {
		eager: true,
		import: 'default',
	}),
}
const DANCE_STRIPS = byWho(GAME_ART.dance)
const REST_STRIPS = byWho(GAME_ART.rest)
const STANDS = byWho(GAME_ART.stand)

/** Every picture here's size, by its URL, read as the site's built. */
const SIZES = new Map<string, PictureSize>()
for (const [urls, sizes] of [
	[
		GAME_ART.dance,
		import.meta.glob<PictureSize>('@run-game/assets/dance/*.png', {
			eager: true,
			query: '?size',
			import: 'default',
		}),
	],
	[
		GAME_ART.rest,
		import.meta.glob<PictureSize>('@run-game/assets/rest/*.png', {
			eager: true,
			query: '?size',
			import: 'default',
		}),
	],
	[
		GAME_ART.stand,
		import.meta.glob<PictureSize>('@run-game/assets/stand/*.png', {
			eager: true,
			query: '?size',
			import: 'default',
		}),
	],
	[
		import.meta.glob<string>(
			'../../assets/runners/*/{scanner,marshal,photographer,run-director,number-checker,tail-sit}.png',
			{ eager: true, import: 'default' },
		),
		import.meta.glob<PictureSize>(
			'../../assets/runners/*/{scanner,marshal,photographer,run-director,number-checker,tail-sit}.png',
			{ eager: true, query: '?size', import: 'default' },
		),
	],
] as const) {
	for (const [path, url] of Object.entries(urls)) {
		const size = sizes[path]
		if (size) SIZES.set(url, size)
	}
}

/** Which frame shows on each beat, and how long a beat is. */
interface Timing {
	beats: number[]
	beatMs: number
}

/** What to draw: a strip of frames to step through, or one picture. */
type Drawing =
	| {
			kind: 'strip'
			url: string
			/** One frame's size, in the sprite's own pixels. */
			width: number
			height: number
			count: number
			timing: Timing
	  }
	| { kind: 'picture'; url: string; width: number; height: number }

/** A rest's beats as the game plays them (see `runners/resting.ts`). */
function restBeats(key: string, count: number): number[] {
	const recipe = RESTS[key] ?? TEMPLATE_REST
	const drawn = restLength(recipe)
	return [
		...recipe.timeline
			.flatMap(([frame, beats]) => Array<number>(beats).fill(frame))
			.filter((n) => n < count),
		// A frame added past the recipe's, held a little at the end.
		...Array.from({ length: Math.max(0, count - drawn) }, (_, k) =>
			Array<number>(4).fill(drawn + k),
		).flat(),
	]
}

/**
 * Which way each pose is drawn looking: left, like the runners, but for the
 * volunteer posts, stood facing out of the screen with their heads turned
 * right. Sat in the tail walker's vest is a sitter, so left.
 */
export function drawnFacing(pose: RunnerPose): 'left' | 'right' {
	return pose in POSTS && pose !== 'tailSit' ? 'right' : 'left'
}

/** The volunteer post's picture (or the vest sat in), from the runner's frames. */
const POSTS = {
	scanner: 'scanner',
	marshal: 'marshal',
	photographer: 'photographer',
	runDirector: 'runDirector',
	numberChecker: 'numberChecker',
	tailSit: 'tailSit',
} as const

// Members made from a look (Mia, David) have no drawn dance or rest: theirs
// are made from their look, as the game makes them. Canvas work, so once each.
const lookDances = new Map<string, DanceSprite | undefined>()
const lookRests = new Map<string, RestSprite | undefined>()

/** A strip's URL, from one of its frames (`strip#x,0,width,height`). */
const stripOf = (frame: string) => frame.split('#')[0]

/** What `pose` looks like for `key`, or nothing if they've no art for it. */
function drawingFor(
	key: string,
	runner: RunnerData,
	pose: RunnerPose,
): Drawing | undefined {
	if (pose === 'dance') {
		const url = DANCE_STRIPS[key]
		const size = url && SIZES.get(url)
		if ((!url || !size) && runner.look) {
			if (!lookDances.has(key)) lookDances.set(key, lookDance(runner.look, key))
			const made = lookDances.get(key)
			if (!made?.frames.length) return undefined
			return {
				kind: 'strip',
				url: stripOf(made.frames[0]),
				width: made.width,
				height: made.height,
				count: made.frames.length,
				timing: {
					beats: made.frames.map((_, i) => i),
					beatMs: made.interval,
				},
			}
		}
		if (!url || !size) return undefined
		const count = Math.max(1, Math.round(size.width / runner.width))
		return {
			kind: 'strip',
			url,
			width: size.width / count,
			height: size.height,
			count,
			timing: {
				beats: Array.from({ length: count }, (_, i) => i),
				beatMs: DANCES[danceForKey(key)].interval,
			},
		}
	}
	if (pose === 'rest') {
		// Their rest where it's drawn; stood still where it isn't. A rest isn't
		// made up for anyone from their stand pose: their poses are drawn.
		const url = REST_STRIPS[key]
		const size = url && SIZES.get(url)
		if (url && size) {
			const count = Math.max(1, Math.round(size.width / runner.width))
			return {
				kind: 'strip',
				url,
				width: size.width / count,
				height: size.height,
				count,
				timing: { beats: restBeats(key, count), beatMs: REST_BEAT_MS },
			}
		}
		if (runner.look) {
			if (!lookRests.has(key)) lookRests.set(key, lookRest(runner.look, key))
			const made = lookRests.get(key)
			if (made?.count) {
				return {
					kind: 'strip',
					url: made.strip,
					width: made.width,
					height: made.height,
					count: made.count,
					timing: { beats: made.beats, beatMs: REST_BEAT_MS },
				}
			}
		}
		const stand = STANDS[key]
		const standSize = stand && SIZES.get(stand)
		if (!stand || !standSize) return undefined
		return { kind: 'picture', url: stand, ...standSize }
	}
	if (pose === 'tailWalk') {
		// One step of it, held: a post's a picture, not a walk on the spot. The
		// frames are `sheet.png#x,0,sheetWidth,height` crops of one strip, which
		// an <img> would show whole, so it's cut from the strip like the rest.
		const [sheet, crop] = runner.frames.tailWalk?.[0]?.split('#') ?? []
		const sheetWidth = Number(crop?.split(',')[2])
		if (!sheet || !sheetWidth) return undefined
		return {
			kind: 'strip',
			url: sheet,
			width: runner.width,
			height: runner.height,
			count: Math.max(1, Math.round(sheetWidth / runner.width)),
			timing: { beats: [0], beatMs: 0 },
		}
	}
	if (pose === 'sit') return undefined
	const url = runner.frames[POSTS[pose]]?.[0]
	const size = url && SIZES.get(url)
	if (!url || !size) return undefined
	return { kind: 'picture', url, ...size }
}

const reducedMotion = () =>
	typeof window !== 'undefined' &&
	window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts beats while it's on the page, from 0, holding while the story's paused. */
function useBeat(ms: () => number | undefined) {
	const [beat, setBeat] = createSignal(0)
	const paused = useStoryPaused()
	createEffect(() => {
		const every = ms()
		if (!every || reducedMotion()) return
		const timer = setInterval(() => {
			if (!paused()) setBeat((b) => b + 1)
		}, every)
		onCleanup(() => clearInterval(timer))
	})
	return beat
}

/**
 * A member in a pose, stood on the same line as a sitting `CharacterImage`
 * would sit, at its scale, with its shadow, so the two can share a row. Falls
 * back to sitting for a pose they've no art for.
 */
export function RunnerPose(props: {
	runnerKey: string
	runner: RunnerData
	pose: RunnerPose
}): JSX.Element {
	const drawing = createMemo(() =>
		drawingFor(props.runnerKey, props.runner, props.pose),
	)

	const beat = useBeat(() => {
		const d = drawing()
		if (d?.kind === 'strip') return d.timing.beatMs
		return undefined
	})

	return (
		<Show
			when={drawing()}
			fallback={<CharacterImage runner={props.runner} pose="sitting" />}
		>
			{(d) => (
				<div
					class={styles.pose}
					role="img"
					aria-label={`Image of ${props.runner.name}`}
					style={{ width: `${d().width * PX}px` }}
				>
					<div
						class={styles.frame}
						style={{
							width: `${d().width * PX}px`,
							height: `${d().height * PX}px`,
						}}
					>
						<Frame drawing={d()} beat={beat()} />
					</div>
					<img src={shadowAsset} class={styles.shadow} alt="" />
				</div>
			)}
		</Show>
	)
}

/** A dance as a strip of frames side by side, played in order. */
export interface DanceStrip {
	url: string
	/** One frame's size, in the sprite's own pixels. */
	width: number
	height: number
	count: number
	/** How long each frame shows. */
	beatMs: number
}

const asDanceStrip = (made: DanceSprite | undefined): DanceStrip | undefined =>
	made?.frames.length
		? {
				url: stripOf(made.frames[0]),
				width: made.width,
				height: made.height,
				count: made.frames.length,
				beatMs: made.interval,
			}
		: undefined

/** A member's run-game dance, or nothing if they've none. */
export function memberDance(
	runnerKey: string,
	runner: RunnerData,
): DanceStrip | undefined {
	const d = drawingFor(runnerKey, runner, 'dance')
	if (d?.kind !== 'strip') return undefined
	return {
		url: d.url,
		width: d.width,
		height: d.height,
		count: d.count,
		beatMs: d.timing.beatMs,
	}
}

/**
 * The dance the run game makes from a look, as a guest's: which dance picked
 * by `key`. Canvas work, so once each.
 */
export function lookDanceStrip(
	key: string,
	look: Parameters<typeof lookDance>[0],
): DanceStrip | undefined {
	if (!lookDances.has(key)) lookDances.set(key, lookDance(look, key))
	return asDanceStrip(lookDances.get(key))
}

/** Whether a member has art for a pose, rather than falling back to sitting. */
export const hasPose = (
	runnerKey: string,
	runner: RunnerData,
	pose: RunnerPose,
): boolean => drawingFor(runnerKey, runner, pose) !== undefined

/**
 * Just the member in a pose, at `px` CSS pixels to each of theirs: no box round
 * them, no shadow, nothing when there's no art for it. For placing by hand, as
 * the bus in Wrapped's finale has them stood on its roof.
 */
export function PoseSprite(props: {
	runnerKey: string
	runner: RunnerData
	pose: RunnerPose
	px: number
	class?: string
}): JSX.Element {
	const drawing = createMemo(() =>
		drawingFor(props.runnerKey, props.runner, props.pose),
	)
	const beat = useBeat(() => {
		const d = drawing()
		if (d?.kind === 'strip') return d.timing.beatMs
		return undefined
	})
	return (
		<Show when={drawing()}>
			{(d) => (
				<div
					class={cx(styles.sprite, props.class)}
					role="img"
					aria-label={`Image of ${props.runner.name}`}
					style={{
						width: `${d().width * props.px}px`,
						height: `${d().height * props.px}px`,
					}}
				>
					<Frame drawing={d()} beat={beat()} px={props.px} />
				</div>
			)}
		</Show>
	)
}

function Frame(props: { drawing: Drawing; beat: number; px?: number }) {
	const px = () => props.px ?? PX
	return (
		<Switch>
			<Match when={props.drawing.kind === 'strip' ? props.drawing : undefined}>
				{(strip) => {
					const frame = () =>
						strip().timing.beats[props.beat % strip().timing.beats.length] ?? 0
					return (
						<img
							src={strip().url}
							alt=""
							class={styles.strip}
							style={{
								width: `${strip().width * strip().count * px()}px`,
								height: `${strip().height * px()}px`,
								transform: `translateX(${-frame() * strip().width * px()}px)`,
							}}
						/>
					)
				}}
			</Match>
			<Match
				when={props.drawing.kind === 'picture' ? props.drawing : undefined}
			>
				{(picture) => <img src={picture().url} alt="" class={styles.fill} />}
			</Match>
		</Switch>
	)
}

const styles = {
	/**
	 * The same box a sitting `CharacterImage` is drawn in: 100px tall, pulled up
	 * and in by the same margins, so feet land on its line (70px down) and its
	 * shadow sits where theirs does.
	 */
	pose: css({
		display: 'inline-block',
		position: 'relative',
		height: '100px',
		mt: '-35px',
		mb: '-20px',
		zIndex: 5,
		pointerEvents: 'none',
	}),
	sprite: css({
		overflow: 'hidden',
		pointerEvents: 'none',
	}),
	frame: css({
		position: 'absolute',
		left: 0,
		bottom: '30px',
		overflow: 'hidden',
		zIndex: 2,
	}),
	strip: css({
		display: 'block',
		maxWidth: 'none',
		imageRendering: 'pixelated',
	}),
	fill: css({
		display: 'block',
		width: '100%',
		height: '100%',
		imageRendering: 'pixelated',
	}),
	shadow: css({
		position: 'absolute',
		left: 0,
		top: '60px',
		width: '100%',
		height: '20px',
		filter: 'brightness(0)',
		opacity: 0.1,
		zIndex: 1,
	}),
}
