import { BackSignButton } from '@/components/BackSignButton'
import { DirtBlock } from '@/components/ui/DirtBlock'
import { FieldBlock } from '@/components/ui/FieldBlock'
import { Table } from '@/components/ui/Table'
import { COURSE_OVERRIDES } from '@/data/courses'
import { runners as runnerSignals } from '@/data/runners'
import { RoleTranslations } from '@/data/volunteer-roles'
import { track } from '@/utils/analytics'
import {
	type CourseData,
	type RunResultItem,
	type VolunteerItem,
	fetchCourse,
} from '@/utils/api'
import {
	HEAD_SIZE,
	PADDING,
	courseEndPoint,
	courseRoute,
	cumulativeDistances,
	finishScatter,
	placeTrees,
	pointAtFraction,
	routePathD,
	treeImage,
} from '@/utils/courseReplay'
import { getEventName } from '@/utils/events'
import {
	ZOMBIE_TINT,
	halloweenPointEmoji,
	isHalloween,
} from '@/utils/halloween'
import { getMemberRoute } from '@/utils/memberRoute'
import { formatDate, formatName, parseTimeToSeconds } from '@/utils/misc'
import { VOLUNTEER_EVENT_IDS } from '@shared/parkrun-events'
import { A, useParams } from '@solidjs/router'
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
import { NotFoundPage } from './NotFoundPage'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Set of event IDs that have a corresponding 3D game level. */
const GAME_LEVEL_IDS = new Set([
	'haga',
	'huddinge',
	'judarskogen',
	'kristineberg',
	'cheltenham',
	'lillsjon',
	'uppsala',
])

/** Build a lookup: parkrunId → runner key (for 3D preview). */
const parkrunIdToRunnerKey = new Map<string, string>()
for (const [key, [accessor]] of Object.entries(runnerSignals)) {
	const data = accessor()
	if (data.id) {
		// Game character IDs are all lowercase
		parkrunIdToRunnerKey.set(data.id, key.toLowerCase())
	}
}

/** Point label emoji fallbacks (reused from CourseSVG) */
const POINT_EMOJI: Record<string, string> = {
	start: '🟢',
	finish: '🏁',
	mål: '🏁',
	'start / finish': '🟢 🏁',
	'turnaround point': '🔄',
	'turning point': '🔄',
	'u-turn': '🔄',
	'1km': '1',
	'2km': '2',
	'3km': '3',
	'4km': '4',
}

/** Build a lookup: parkrunId → short name (all club members, regardless of artwork). */
const parkrunIdToShortName = new Map<string, string>()
for (const [, [accessor]] of Object.entries(runnerSignals)) {
	const data = accessor()
	if (data.id) parkrunIdToShortName.set(data.id, data.name)
}

/** Build a lookup: parkrunId → face image URL (only for our club members with artwork). */
const parkrunIdToFace = new Map<string, { face: string; name: string }>()
for (const [, [accessor]] of Object.entries(runnerSignals)) {
	const data = accessor()
	if (data.id && data.frames.face?.[0]) {
		parkrunIdToFace.set(data.id, { face: data.frames.face[0], name: data.name })
	}
}

// Also build a reverse-lookup from name (lowercase) for matching fallback
const nameToFace = new Map<string, { face: string; name: string }>()
for (const [key, [accessor]] of Object.entries(runnerSignals)) {
	const data = accessor()
	if (data.frames.face?.[0]) {
		nameToFace.set(key.toLowerCase(), {
			face: data.frames.face[0],
			name: data.name,
		})
		nameToFace.set(data.name.toLowerCase(), {
			face: data.frames.face[0],
			name: data.name,
		})
		if (data.altNames) {
			for (const alt of data.altNames) {
				nameToFace.set(alt.toLowerCase(), {
					face: data.frames.face[0],
					name: data.name,
				})
			}
		}
	}
}

/** Format seconds to mm:ss or h:mm:ss. */
function formatSecs(s: number): string {
	const h = Math.floor(s / 3600)
	const m = Math.floor((s % 3600) / 60)
	const sec = Math.floor(s % 60)
	if (h > 0)
		return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
	return `${m}:${String(sec).padStart(2, '0')}`
}

// ---------------------------------------------------------------------------
// Replay runner model
// ---------------------------------------------------------------------------

interface ReplayRunner {
	parkrunId: string
	name: string
	finishSeconds: number
	position: number
	face: string | null // null = generic dot for non-members
}

// ---------------------------------------------------------------------------
// Speed options
// ---------------------------------------------------------------------------

const SPEED_OPTIONS = [1, 2, 5, 10, 25, 50, 100] as const

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

function translateRole(role: string): string {
	const translations = RoleTranslations as Record<string, string>
	return translations[role] ?? role
}

interface ReplayPageProps {
	results: RunResultItem[]
	volunteers: VolunteerItem[]
}

export function ReplayPage(props: ReplayPageProps) {
	const params = useParams<{ eventName: string; eventNumber: string }>()

	const eventId = () => params.eventName
	const eventNumber = () => Number(params.eventNumber)
	const eventName = createMemo(() => getEventName(eventId()))

	// ---- Course data ----
	const [courseData, setCourseData] = createSignal<CourseData | null>(null)
	const [courseLoading, setCourseLoading] = createSignal(true)

	onMount(() => {
		fetchCourse(eventId())
			.then((data) => {
				if (data) setCourseData(data)
			})
			.catch(() => {})
			.finally(() => setCourseLoading(false))
	})

	// ---- Runners for this event number ----
	const replayRunners = createMemo<ReplayRunner[]>(() => {
		const filtered = props.results.filter(
			(r) => r.event === eventId() && r.eventNumber === eventNumber(),
		)
		return filtered
			.map((r) => {
				const secs = parseTimeToSeconds(r.time)
				const entry = parkrunIdToFace.get(r.parkrunId)
				return {
					parkrunId: r.parkrunId,
					name:
						parkrunIdToShortName.get(r.parkrunId) ??
						entry?.name ??
						formatName(r.runnerName),
					finishSeconds: secs,
					position: r.position,
					face: entry?.face ?? null,
				}
			})
			.filter((r) => Number.isFinite(r.finishSeconds))
			.sort((a, b) => a.finishSeconds - b.finishSeconds)
	})

	const hasData = createMemo(
		() => replayRunners().length > 0 && courseData() !== null,
	)

	// ---- Volunteers for this event number ----
	const hasVolunteerData = createMemo(() => VOLUNTEER_EVENT_IDS.has(eventId()))
	const eventVolunteers = createMemo(() => {
		if (!hasVolunteerData()) return []
		return props.volunteers.filter(
			(v) => v.event === eventId() && v.eventNumber === eventNumber(),
		)
	})

	// ---- 3D preview mode (for courses with game levels) ----
	const has3DLevel = createMemo(() => GAME_LEVEL_IDS.has(eventId()))
	const [show3D, setShow3D] = createSignal(true)
	let iframeRef: HTMLIFrameElement | undefined

	/** Build the iframe src URL for the 3D game preview */
	const previewIframeSrc = createMemo(() => {
		if (!has3DLevel()) return ''
		const runners = replayRunners()
		if (runners.length === 0) return ''

		// Build a lookup of parkrunId → volunteer role for this event
		const volunteers = eventVolunteers()
		const parkrunIdToVolRole = new Map<string, string>()
		for (const v of volunteers) {
			for (const role of v.roles) {
				const translated = translateRole(role)
				if (translated === 'Park Walker') {
					parkrunIdToVolRole.set(v.parkrunId, 'parkwalker')
				} else if (translated === 'Tail Walker') {
					parkrunIdToVolRole.set(v.parkrunId, 'tailwalker')
				}
			}
		}

		// Map each club member to their game character ID, skip non-members
		const runnerParams = runners
			.map((r) => {
				const key = parkrunIdToRunnerKey.get(r.parkrunId)
				if (!key) return null
				const role = parkrunIdToVolRole.get(r.parkrunId)
				return role
					? `${key}:${Math.round(r.finishSeconds)}:${role}`
					: `${key}:${Math.round(r.finishSeconds)}`
			})
			.filter(Boolean)
			.join(',')

		if (!runnerParams) return ''
		const base =
			window.location.hostname === 'localhost'
				? 'http://localhost:3010/game/'
				: '/game/'
		return `${base}?preview&id=${eventId()}&runners=${runnerParams}`
	})

	// ---- Event date ----
	const eventDate = createMemo(() => {
		const r = props.results.find(
			(r) => r.event === eventId() && r.eventNumber === eventNumber(),
		)
		return r?.date ?? null
	})

	// ---- Finish table data ----
	const finishTableColumns = createMemo(() => [
		{ title: '#', width: '40px' },
		{ title: 'Name' },
		{ title: 'Time', width: '80px' },
	])

	const finishTableData = createMemo(() => {
		const runners = replayRunners()
		const volRows = eventVolunteers().map((v) => {
			const memberRoute = getMemberRoute(v.parkrunId)
			const name = memberRoute ? (
				<A key={`${v.parkrunId}-name`} href={memberRoute} class={styles.link}>
					{parkrunIdToShortName.get(v.parkrunId) ??
						parkrunIdToFace.get(v.parkrunId)?.name ??
						formatName(v.volunteerName)}
				</A>
			) : (
				<span key={`${v.parkrunId}-name`}>{formatName(v.volunteerName)}</span>
			)
			return [
				<span key={`${v.parkrunId}-icon`} class={styles.volunteerLabel}>
					🙌
				</span>,
				name,
				<span key={`${v.parkrunId}-roles`} class={styles.volunteerLabel}>
					{v.roles.map(translateRole).join(', ')}
				</span>,
			] as import('solid-js').JSX.Element[]
		})
		const runRows = runners.map((r) => {
			const memberRoute = getMemberRoute(r.parkrunId)
			const name = memberRoute ? (
				<A key={`${r.parkrunId}-name`} href={memberRoute} class={styles.link}>
					{r.name}
				</A>
			) : (
				<span key={`${r.parkrunId}-name`}>{r.name}</span>
			)
			return [
				<span key={`${r.parkrunId}-pos`}>{r.position}</span>,
				name,
				<span key={`${r.parkrunId}-time`}>{formatSecs(r.finishSeconds)}</span>,
			] as import('solid-js').JSX.Element[]
		})
		return [...runRows, ...volRows]
	})

	/** The slowest finisher's time (total animation duration in seconds). */
	const maxFinishTime = createMemo(() => {
		const runners = replayRunners()
		if (runners.length === 0) return 0
		return runners[runners.length - 1].finishSeconds
	})

	// ---- Projected path, with its course's override applied ----
	const projected = createMemo(() => {
		const cd = courseData()
		return cd ? courseRoute(cd, eventId(), PADDING) : null
	})
	const cumDist = createMemo(() => {
		const p = projected()
		if (!p) return [] as number[]
		return cumulativeDistances(p.path)
	})
	const viewBox = createMemo(() => {
		const p = projected()
		if (!p) return '0 0 100 100'
		// Expand by headSvgSize so heads + scatter area aren't clipped
		const margin = headSvgSize() * 2
		return `${-margin} ${-margin} ${p.width + margin * 2} ${p.height + margin * 2}`
	})
	const pathD = createMemo(() => {
		const p = projected()
		return p ? routePathD(p) : ''
	})
	const labelledPoints = createMemo(() => {
		const cd = courseData()
		const p = projected()
		if (!cd || !p) return []
		return cd.points.map((pt) => ({
			label: pt.name,
			...p.project(pt.coordinates),
		}))
	})

	/** Projected end/finish point (if one exists on the course). */
	const endPoint = createMemo(() => {
		const cd = courseData()
		const p = projected()
		return cd && p ? courseEndPoint(cd, p) : null
	})

	// ---- SVG ref + scale factor so heads render at fixed pixel size ----
	let svgEl: SVGSVGElement | undefined
	const [svgScale, setSvgScale] = createSignal(1) // pixels per SVG unit

	function updateScale() {
		if (!svgEl) return
		const p = projected()
		if (!p) return
		const rect = svgEl.getBoundingClientRect()
		if (rect.width === 0 || rect.height === 0) return
		// With preserveAspectRatio="xMidYMid meet", the effective scale is
		// the minimum of width-fit and height-fit.
		const scaleX = rect.width / p.width
		const scaleY = rect.height / p.height
		setSvgScale(Math.min(scaleX, scaleY))
	}

	// Re-run scale calc whenever the projected viewBox changes (course loaded)
	createEffect(() => {
		projected() // track dependency
		requestAnimationFrame(() => updateScale())
	})

	onMount(() => {
		updateScale()
		const ro = new ResizeObserver(() => updateScale())
		if (svgEl) ro.observe(svgEl)
		onCleanup(() => ro.disconnect())
	})

	/** SVG-unit size that equals HEAD_SIZE screen pixels */
	const headSvgSize = createMemo(() => {
		const s = svgScale()
		if (s === 0) return HEAD_SIZE
		return HEAD_SIZE / s
	})

	// ---- Playback state ----
	const [speed, setSpeed] = createSignal(10)
	const [playing, setPlaying] = createSignal(false)
	const [elapsedSecs, setElapsedSecs] = createSignal(0) // simulated seconds

	let animFrameId: number | undefined
	let lastTimestamp: number | undefined

	/** What every replay event carries, so they can be told apart by run. */
	const replayProperties = () => ({
		parkrun_event: eventId(),
		parkrun_event_number: eventNumber(),
	})

	function tick(ts: number) {
		if (lastTimestamp === undefined) lastTimestamp = ts
		const dt = (ts - lastTimestamp) / 1000 // real seconds elapsed
		lastTimestamp = ts

		const next = elapsedSecs() + dt * speed()
		if (next >= maxFinishTime()) {
			setElapsedSecs(maxFinishTime())
			setPlaying(false)
			// Once per playthrough: this is the frame the last runner finishes on
			track('replay_finished', { ...replayProperties(), replay_speed: speed() })
		} else {
			setElapsedSecs(next)
		}
		if (playing()) animFrameId = requestAnimationFrame(tick)
	}

	function togglePlay() {
		if (playing()) {
			setPlaying(false)
			if (animFrameId) cancelAnimationFrame(animFrameId)
			lastTimestamp = undefined
		} else {
			const isRestart = elapsedSecs() >= maxFinishTime()
			track('replay_played', {
				...replayProperties(),
				replay_speed: speed(),
				is_restart: isRestart,
				is_from_start: isRestart || elapsedSecs() === 0,
			})
			// If at end, restart
			if (isRestart) setElapsedSecs(0)
			setPlaying(true)
			lastTimestamp = undefined
			animFrameId = requestAnimationFrame(tick)
		}
	}

	function handleSlider(value: number) {
		setElapsedSecs(value)
		// If playing, re-sync
		lastTimestamp = undefined
	}

	onCleanup(() => {
		if (animFrameId) cancelAnimationFrame(animFrameId)
	})

	// ---- Runner positions (recomputed every frame via signal reads) ----
	// Track previous x per runner to determine movement direction
	const prevXMap = new Map<string, number>()

	const runnerPositions = createMemo(() => {
		const t = elapsedSecs()
		const cd = cumDist()
		const p = projected()
		if (!p || cd.length === 0) return []

		const ep = endPoint()
		const hs = headSvgSize()

		return replayRunners().map((runner, idx) => {
			const fraction = Math.min(1, t / runner.finishSeconds)
			const finished = t >= runner.finishSeconds

			let pos: { x: number; y: number }
			if (finished && ep) {
				// Scatter finished runners around the end point so they don't stack
				const finishedBefore = replayRunners()
					.slice(0, idx)
					.filter((r) => t >= r.finishSeconds).length
				pos = finishScatter(ep, finishedBefore, hs * 0.8)
			} else {
				pos = pointAtFraction(p.path, cd, fraction)
			}

			const prevX = prevXMap.get(runner.parkrunId) ?? pos.x
			const movingRight = pos.x > prevX + 0.01
			const movingLeft = pos.x < prevX - 0.01
			prevXMap.set(runner.parkrunId, pos.x)
			// facingRight: true = flip, false = normal. Sticky – keeps last direction when stationary.
			// biome-ignore lint/suspicious/noExplicitAny: necessary for dynamic/WebGL API
			const prevDir = (runner as any).__lastDir as boolean | undefined
			const facingRight = movingRight
				? true
				: movingLeft
					? false
					: (prevDir ?? false)
			// biome-ignore lint/suspicious/noExplicitAny: necessary for dynamic/WebGL API
			;(runner as any).__lastDir = facingRight
			return { ...runner, x: pos.x, y: pos.y, finished, fraction, facingRight }
		})
	})

	// ---- How many have finished ----
	const finishedCount = createMemo(
		() => runnerPositions().filter((r) => r.finished).length,
	)

	// ---- Tree placements (computed once when course loads) ----
	const trees = createMemo(() => {
		const p = projected()
		if (!p || p.path.length === 0) return []
		const hs = headSvgSize()
		const minH = hs * 1.5 // ~40-45px trees
		const maxH = hs * 2.2 // ~55-66px trees
		const minShrubH = hs * (8 / HEAD_SIZE) // ~8px shrubs
		const maxShrubH = hs * (16 / HEAD_SIZE) // ~16px shrubs
		const clearance = hs * 1.5 // keep trees away from path
		// Use a seed derived from coordinate count for determinism
		const seed = p.path.length * 7919 + Math.round(p.width * 31)
		return placeTrees(
			p.path,
			p.width,
			p.height,
			minH,
			maxH,
			minShrubH,
			maxShrubH,
			clearance,
			seed,
		)
	})

	// ---- Title ----
	const title = createMemo(() => `${eventName()} #${eventNumber()} Replay`)

	// ---- Render ----

	return (
		<div class={styles.page}>
			<Show
				when={!courseLoading()}
				fallback={<p class={styles.loading}>Loading course…</p>}
			>
				<Show when={hasData()} fallback={<NotFoundPage />}>
					<FieldBlock title={title()}>
						<Show when={eventDate()}>
							{(date) => (
								<p class={styles.eventDate}>
									{formatDate(new Date(`${date()}T00:00:00`))}
								</p>
							)}
						</Show>
						{/* 2D / 3D toggle for courses with game levels */}
						<Show when={has3DLevel() && previewIframeSrc()}>
							<div class={styles.viewToggle}>
								<button
									type="button"
									class={
										styles.toggleBtn +
										(!show3D() ? ` ${styles.toggleBtnActive}` : '')
									}
									onClick={() => {
										setShow3D(false)
										track('replay_view_changed', {
											...replayProperties(),
											replay_view: '2d',
										})
									}}
								>
									2D Replay
								</button>
								<button
									type="button"
									class={
										styles.toggleBtn +
										(show3D() ? ` ${styles.toggleBtnActive}` : '')
									}
									onClick={() => {
										setShow3D(true)
										track('replay_view_changed', {
											...replayProperties(),
											replay_view: '3d',
										})
									}}
								>
									3D Replay
								</button>
							</div>
						</Show>

						<div class={styles.replayContainer}>
							{/* ---- 3D Game Preview ---- */}
							<Show when={show3D() && previewIframeSrc()}>
								<div class={styles.iframeContainer}>
									<div class={styles.iframeWrapper}>
										<iframe
											ref={(el: HTMLIFrameElement) => {
												iframeRef = el
											}}
											src={previewIframeSrc()}
											class={styles.previewIframe}
											allow="autoplay; fullscreen"
											allowfullscreen
											title="3D Race Preview"
										/>
										<button
											type="button"
											class={styles.fullscreenBtn}
											onClick={() => {
												if (document.fullscreenElement) {
													document.exitFullscreen()
												} else {
													const wrapper = iframeRef?.parentElement
													track('replay_fullscreen_entered', replayProperties())
													if (wrapper?.requestFullscreen) {
														wrapper.requestFullscreen()
													} else if (
														// biome-ignore lint/suspicious/noExplicitAny: necessary for dynamic/WebGL API
														(wrapper as any)?.webkitRequestFullscreen
													) {
														// biome-ignore lint/suspicious/noExplicitAny: necessary for dynamic/WebGL API
														;(wrapper as any).webkitRequestFullscreen()
													}
												}
											}}
											title="Full screen"
										>
											⛶
										</button>
									</div>
								</div>
							</Show>

							{/* ---- SVG Course + Runners (shown when NOT in 3D mode, or no 3D level) ---- */}
							<Show when={!show3D() || !has3DLevel()}>
								<svg
									ref={svgEl}
									viewBox={viewBox()}
									class={styles.svg}
									// Dusk falling over the course in Halloween mode.
									style={{
										background: isHalloween()
											? 'rgba(44, 22, 64, 0.45)'
											: undefined,
									}}
									preserveAspectRatio="xMidYMid meet"
									role="img"
									aria-label="Course map"
								>
									{/* Decorative trees (behind the path) */}
									<For each={trees()}>
										{(tree, i) => {
											const image = () => treeImage(tree, i(), headSvgSize())
											return (
												<image
													href={image().href}
													x={image().x}
													y={image().y}
													height={image().height}
													preserveAspectRatio="xMidYMax meet"
													style={{
														opacity: '0.85',
														'pointer-events': 'none',
														filter: image().filter,
													}}
												/>
											)
										}}
									</For>

									{/* Route path background, glowing orange in Halloween mode */}
									<path
										d={pathD()}
										fill="none"
										stroke={
											isHalloween()
												? 'rgba(255,122,26,0.55)'
												: 'rgba(255,255,255,0.25)'
										}
										stroke-width="6"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
									<path
										d={pathD()}
										fill="none"
										stroke="#000000"
										stroke-width="3"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>

									{/* Labelled points */}
									<For each={labelledPoints()}>
										{(pt) => (
											<g>
												<circle
													cx={pt.x}
													cy={pt.y}
													r="5"
													fill="#fff"
													stroke="#333"
													stroke-width="1.5"
												/>
												<text
													x={pt.x}
													y={pt.y - 10}
													text-anchor="middle"
													class={styles.label}
												>
													{(isHalloween() && halloweenPointEmoji(pt.label)) ||
														(POINT_EMOJI[pt.label.toLowerCase()] ?? pt.label)}
												</text>
											</g>
										)}
									</For>

									{/* Runner faces / dots */}
									<For each={runnerPositions()}>
										{(runner) => (
											<g
												style={{
													opacity: runner.finished ? '1' : '1',
													transition: 'opacity 0.3s',
												}}
											>
												<Show
													when={runner.face}
													fallback={
														<circle
															cx={runner.x}
															cy={runner.y}
															r="4"
															fill={runner.finished ? '#888' : '#fff'}
															stroke="#333"
															stroke-width="1"
														/>
													}
												>
													<image
														// biome-ignore lint/style/noNonNullAssertion: value guaranteed by surrounding logic
														href={runner.face!}
														x={runner.x - headSvgSize() / 2}
														y={runner.y - headSvgSize() * 0.6}
														height={headSvgSize()}
														preserveAspectRatio="xMidYMid meet"
														// Everyone's a zombie at Halloween.
														style={{
															filter: isHalloween() ? ZOMBIE_TINT : undefined,
														}}
														transform={
															runner.facingRight
																? `translate(${runner.x * 2}, 0) scale(-1, 1)`
																: undefined
														}
													/>
												</Show>
											</g>
										)}
									</For>
								</svg>

								{/* ---- Controls ---- */}
								<div class={styles.controls}>
									{/* Play / pause */}
									<button
										type="button"
										class={styles.playBtn}
										onClick={togglePlay}
									>
										{playing() ? '⏸' : '▶'}
									</button>

									{/* Slider */}
									<div class={styles.sliderRow}>
										<span class={styles.time}>{formatSecs(elapsedSecs())}</span>
										<input
											type="range"
											class={styles.slider}
											min="0"
											max={maxFinishTime()}
											step="1"
											value={elapsedSecs()}
											onInput={(e) =>
												handleSlider(Number(e.currentTarget.value))
											}
											// Fires once the thumb is let go, unlike onInput
											onChange={() =>
												track('replay_scrubbed', replayProperties())
											}
										/>
										<span class={styles.time}>
											{formatSecs(maxFinishTime())}
										</span>
									</div>

									{/* Speed buttons */}
									<div class={styles.speedRow}>
										<For each={[...SPEED_OPTIONS]}>
											{(s) => (
												<button
													type="button"
													class={
														styles.speedBtn +
														(speed() === s ? ` ${styles.speedBtnActive}` : '')
													}
													onClick={() => {
														setSpeed(s)
														track('replay_speed_changed', {
															...replayProperties(),
															replay_speed: s,
														})
													}}
												>
													x{s}
												</button>
											)}
										</For>
									</div>

									{/* Finished counter */}
									<p class={styles.finishedCount}>
										{finishedCount()} / {replayRunners().length} finished
									</p>
								</div>
								<Show when={!COURSE_OVERRIDES[eventId()]}>
									<div class={styles.disclaimer}>
										The replay is based on finish times and map data which often
										doesn't reflect things like laps, direction or correct
										start/end locations.
									</div>
								</Show>
							</Show>
						</div>
					</FieldBlock>

					{/* Finish table */}
					<DirtBlock title="Results">
						<Table
							columns={finishTableColumns()}
							data={finishTableData()}
							empty="No results."
						/>
					</DirtBlock>

					{/* Link to event details page */}
					<A href={`/event/${eventId()}`} class={styles.eventLink}>
						View {eventName()} Details →
					</A>
				</Show>
			</Show>
			<BackSignButton />
		</div>
	)
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = {
	page: css({
		width: 'calc(100% - 2rem)',
		maxWidth: '900px',
		margin: '1rem auto',
		display: 'flex',
		flexDirection: 'column',
		gap: '1rem',
	}),
	loading: css({
		color: 'var(--color-white)',
		textAlign: 'center',
		padding: '2rem',
	}),
	replayContainer: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '1rem',
		padding: '0.5rem',
	}),
	svg: css({
		display: 'block',
		width: '100%',
		height: 'auto',
		maxHeight: '600px',
		borderRadius: '8px',
	}),
	label: css({
		fontSize: '13px',
		fill: 'var(--color-white)',
		fontWeight: 'bold',
		pointerEvents: 'none',
	}),
	controls: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.5rem',
		alignItems: 'center',
		padding: '0.5rem 0',
	}),
	playBtn: css({
		fontSize: '1.5rem',
		background: 'none',
		border: '2px solid var(--color-black)',
		borderRadius: '4px',
		cornerShape: 'notch',
		width: '48px',
		height: '48px',
		cursor: 'pointer',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		color: 'var(--color-black)',
		dropShadow: '0 6px 0 var(--color-black)',
		_hover: {
			background: 'var(--overlay-white-10)',
		},
	}),
	sliderRow: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.5rem',
		width: '100%',
		maxWidth: '600px',
	}),
	slider: css({
		flex: 1,
		height: '6px',
		appearance: 'none',
		background: 'var(--dirt-parchment)',
		borderRadius: '3px',
		outline: 'none',
		cursor: 'pointer',
		'&::-webkit-slider-thumb': {
			appearance: 'none',
			width: '16px',
			height: '16px',
			borderRadius: '2px',
			background: 'var(--dirt-control)',
			cornerShape: 'notch',
			cursor: 'grab',
			border: '2px solid var(--dirt-control-dark)',
		},
		'&::-moz-range-thumb': {
			width: '16px',
			height: '16px',
			borderRadius: '2px',
			background: 'var(--dirt-control)',
			cornerShape: 'notch',
			cursor: 'grab',
			border: '2px solid var(--dirt-control-dark)',
		},
	}),
	time: css({
		fontSize: '1.75rem',
		color: 'var(--color-black)',
		fontFamily: '"Jersey 10", sans-serif',
		minWidth: '55px',
		textAlign: 'center',
	}),
	speedRow: css({
		display: 'flex',
		gap: '0.4rem',
		flexWrap: 'wrap',
		justifyContent: 'center',
	}),
	speedBtn: css({
		fontFamily: '"Jersey 10", sans-serif',
		padding: '0.3rem 0.7rem',
		border: '2px solid var(--color-black)',
		borderRadius: '2px',
		background: 'rgba(255,255,255,0.05)',
		color: 'var(--color-black)',
		cursor: 'pointer',
		cornerShape: 'notch',
		fontSize: '1.25rem',
		fontWeight: 600,
		_hover: { background: 'var(--overlay-white-15)' },
	}),
	speedBtnActive: css({
		background: 'var(--color-white)',
		_hover: { background: 'var(--color-white)' },
	}),
	finishedCount: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2rem',
		color: 'var(--color-black)',
		margin: '0',
	}),
	disclaimer: css({
		textAlign: 'center',
		p: '10px 20px',
		m: '0.5rem auto 0',
		background: 'var(--color-black)',
		color: 'var(--color-white)',
	}),
	eventDate: css({
		textAlign: 'center',
		fontSize: '1.1rem',
		margin: '0 0 0.5rem',
		opacity: 0.8,
	}),
	link: css({
		color: 'inherit',
		textDecoration: 'underline',
		fontWeight: 'bold',
	}),
	volunteerLabel: css({
		fontSize: '0.85rem',
		opacity: 0.7,
		fontStyle: 'italic',
	}),
	eventLink: css({
		display: 'block',
		textAlign: 'center',
		color: 'inherit',
		fontSize: '1.1rem',
		fontWeight: 'bold',
		textDecoration: 'underline',
		padding: '0.5rem',
		_hover: { opacity: 0.8 },
	}),
	viewToggle: css({
		display: 'flex',
		justifyContent: 'center',
		gap: '0.4rem',
		marginBottom: '0.5rem',
	}),
	toggleBtn: css({
		fontFamily: '"Jersey 10", sans-serif',
		padding: '0.3rem 1rem',
		border: '2px solid var(--color-black)',
		borderRadius: '2px',
		background: 'rgba(255,255,255,0.05)',
		color: 'var(--color-black)',
		cursor: 'pointer',
		cornerShape: 'notch',
		fontSize: '1.25rem',
		fontWeight: 600,
		_hover: { background: 'var(--overlay-white-15)' },
	}),
	toggleBtnActive: css({
		background: 'var(--color-white)',
		_hover: { background: 'var(--color-white)' },
	}),
	iframeContainer: css({
		width: '100%',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.5rem',
	}),
	iframeWrapper: css({
		position: 'relative',
		width: '100%',
		'&:fullscreen': {
			background: '#000',
		},
		'&:fullscreen iframe': {
			minHeight: '100dvh',
			aspectRatio: 'unset',
		},
	}),
	previewIframe: css({
		width: '100%',
		minHeight: '50dvh',
		aspectRatio: '16 / 9',
		border: '2px solid var(--color-black)',
		borderRadius: '8px',
		background: '#000',
	}),
	fullscreenBtn: css({
		position: 'absolute',
		top: '0.5rem',
		right: '0.5rem',
		width: '2rem',
		height: '2rem',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		background: 'rgba(0,0,0,0.5)',
		color: '#fff',
		border: 'none',
		borderRadius: '4px',
		cursor: 'pointer',
		fontSize: '1.2rem',
		lineHeight: 1,
		zIndex: 10,
		_hover: { background: 'rgba(0,0,0,0.8)' },
	}),
}
