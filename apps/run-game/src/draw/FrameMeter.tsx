import { createSignal } from 'scoopjs'
import { onCleanup } from 'solid-js'
import type { World } from '../game/world'
import { artStats } from './canvasArt'

/**
 * Whether to show the frame meter: `?fps=1` in the page's address, or
 * switched on from the debug menu (see `DebugMenu`). Kept for the whole
 * visit, so going from screen to screen doesn't lose it.
 */
export const [showFrameMeter, setShowFrameMeter] = createSignal(
	(() => {
		const value = new URLSearchParams(location.search).get('fps')
		try {
			if (value !== null) sessionStorage.setItem('frame-meter', value)
			return (value ?? sessionStorage.getItem('frame-meter')) === '1'
		} catch {
			return value === '1'
		}
	})(),
)

/** The frame meter on, or off: and kept that way for the visit. */
export function toggleFrameMeter() {
	const on = !showFrameMeter()
	setShowFrameMeter(on)
	try {
		sessionStorage.setItem('frame-meter', on ? '1' : '0')
	} catch {}
}

/** How far back an export goes, in ms. */
const RECORD_MS = 30_000

/**
 * Pictures further apart than this, in ms, are the game having been paused
 * (or off screen), not a stutter: the gap isn't counted.
 */
const PAUSE_MS = 250

/**
 * One frame, recorded for an export: when it ended (`performance.now()`), how
 * long it took, what was being played and where the camera was.
 */
interface Reading {
	at: number
	ms: number
	level: string
	x: number
	y: number
	zoom: number
	/** Game ticks run since the frame before. */
	ticks: number
	/** Cached art painted since the frame before, and how long that took. */
	painted: number
	paintMs: number
	/** Cached art let go of since the frame before, and the pixels still kept. */
	dropped: number
	keptPixels: number
}

/**
 * The last 30 s of frames, oldest first, from `start` on. Kept outside the
 * meter, so a new course in Endless, or the next Round, carries on with it.
 */
const readings: Reading[] = []
let start = 0

function record(reading: Reading) {
	readings.push(reading)
	while (start < readings.length && reading.at - readings[start].at > RECORD_MS)
		start++
	// Drop the old ones now and then, not every frame.
	if (start > 2000) {
		readings.splice(0, start)
		start = 0
	}
}

/**
 * The last 30 s of frames as a JSON file, downloaded: a header saying what
 * it is and on what, a summary, then one reading a line. Returns how many.
 */
function exportReadings() {
	const kept = readings.slice(start)
	if (kept.length === 0) return 0
	const first = kept[0].at - kept[0].ms
	const seconds = (kept[kept.length - 1].at - first) / 1000
	const sorted = kept.map((r) => r.ms).sort((a, b) => a - b)
	const total = sorted.reduce((sum, t) => sum + t, 0)
	// New pictures: frames a tick ran on, and the time from each to the next.
	const gaps: number[] = []
	let picture: Reading | undefined
	// Ticks over the time between counted pictures only: not paused, nor
	// waiting for the start.
	let ticks = 0
	let skipped = 0
	for (const r of kept) {
		if (r.ticks === 0) continue
		skipped += r.ticks - 1
		if (picture && picture.level === r.level && r.at - picture.at < PAUSE_MS) {
			gaps.push(r.at - picture.at)
			ticks += r.ticks
		}
		picture = r
	}
	const gapsSorted = [...gaps].sort((a, b) => a - b)
	const gapMean = gaps.reduce((sum, t) => sum + t, 0) / gaps.length || 0
	const gapWorst = gapsSorted[gapsSorted.length - 1] ?? 0
	const header = {
		about: [
			`Scoop Bus Run frame meter export (src/draw/FrameMeter.tsx): every screen refresh of the last ${RECORD_MS / 1000} s, oldest first, timed with requestAnimationFrame.`,
			'Each row is [t_ms, frame_ms, level, camera_x, camera_y, zoom, ticks, art_painted, art_paint_ms, art_dropped, art_kept_mpx].',
			't_ms: when the refresh ended, from the start of the export. frame_ms: how long it took (8.3 on a 120 Hz screen, 16.7 on 60 Hz).',
			'level: course:<id> or minigame:<id>.',
			"camera_x: the left edge of the view, in world px. camera_y: the world's cameraY (negative is up).",
			'zoom: 1 shows 960 × 540 world px; more is zoomed out.',
			"ticks: game ticks run on the refresh (60 a second, kept to the screen's refreshes: ScoopJS tickClock 'display'). The canvas only repaints on a refresh with one, so a row with ticks ≥ 1 is a new picture; more than 1 means the extra ticks were never shown.",
			'art_painted, art_paint_ms: cached art (cachedArt, src/draw/canvasArt.ts) painted since the frame before, not found kept, and the ms that took.',
			'art_dropped: cached art let go of since the frame before, the cache being full; art_kept_mpx: the millions of pixels it keeps.',
			'summary.game is what the player sees: new pictures a second (game_fps, 60 when smooth) and the ms between them (16.7 when smooth). summary.screen is the screen refreshes.',
			`A gap in t_ms is time the meter was off screen (between courses, in a menu). Pictures more than ${PAUSE_MS} ms apart (a pause) aren't counted as a gap.`,
		],
		exported: new Date().toISOString(),
		device: {
			userAgent: navigator.userAgent,
			devicePixelRatio,
			screen: `${screen.width} × ${screen.height}`,
			window: `${innerWidth} × ${innerHeight}`,
			cores: navigator.hardwareConcurrency,
		},
		summary: {
			seconds: +seconds.toFixed(1),
			game: {
				pictures: gaps.length + (picture ? 1 : 0),
				game_fps: +(gapMean ? 1000 / gapMean : 0).toFixed(1),
				worst_game_fps: +(gapWorst ? 1000 / gapWorst : 0).toFixed(1),
				gap_p95_ms: +(
					gapsSorted[Math.floor(gapsSorted.length * 0.95)] ?? 0
				).toFixed(1),
				gap_worst_ms: +gapWorst.toFixed(1),
				gaps_over_20_ms: gaps.filter((t) => t > 20).length,
				ticks_per_second: +(
					gapMean ? (1000 * ticks) / (gapMean * gaps.length) : 0
				).toFixed(2),
				ticks_never_shown: skipped,
			},
			screen: {
				refreshes: kept.length,
				hz: +((1000 * kept.length) / total).toFixed(1),
				p95_ms: +(sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1),
				worst_ms: +sorted[sorted.length - 1].toFixed(1),
			},
		},
		columns: [
			't_ms',
			'frame_ms',
			'level',
			'camera_x',
			'camera_y',
			'zoom',
			'ticks',
			'art_painted',
			'art_paint_ms',
			'art_dropped',
			'art_kept_mpx',
		],
	}
	const rows = kept.map((r) =>
		JSON.stringify([
			+(r.at - first).toFixed(1),
			+r.ms.toFixed(1),
			r.level,
			r.x,
			r.y,
			r.zoom,
			r.ticks,
			r.painted,
			+r.paintMs.toFixed(1),
			r.dropped,
			+(r.keptPixels / 1e6).toFixed(1),
		]),
	)
	const json = `${JSON.stringify(header, null, '\t').slice(0, -2)},\n\t"rows": [\n\t\t${rows.join(',\n\t\t')}\n\t]\n}\n`
	const link = document.createElement('a')
	link.href = URL.createObjectURL(
		new Blob([json], { type: 'application/json' }),
	)
	link.download = `fps-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
	link.click()
	setTimeout(() => URL.revokeObjectURL(link.href), 1000)
	return kept.length
}

/** How many pictures the graph keeps: one a pixel, four seconds at 60. */
const GRAPH_FRAMES = 240
const GRAPH_HEIGHT = 40

/** What a smooth game shows: 60 new pictures a second, 16.7 ms apart. */
const GAME_FPS = 60

/**
 * The game's frame rate in the corner: how many new pictures it shows a
 * second, which is 60 when it's smooth, however fast the screen refreshes.
 * The canvas only repaints on a refresh a game tick ran on, so on a 120 Hz
 * screen every other refresh shows the same picture again, and the screen's
 * rate says nothing about how smooth it looks: that's only given underneath,
 * as the screen's Hz.
 *
 * Over the last second: the game fps (from the mean time between pictures),
 * the worst (from the longest), and how many ticks ran without being shown;
 * then the time between pictures, in ms. Under it, a graph of every
 * picture, newest on the right, as tall as its frame rate, so a stutter
 * shows as a dip. For measuring the race on a phone, with no DevTools to
 * hand.
 *
 * Every refresh is recorded too, with what's being played and where the
 * camera is, for Export to save the last 30 s of.
 */
export function FrameMeter(props: { world: World }) {
	const [text, setText] = createSignal('Measuring…')
	const [exported, setExported] = createSignal<string>()
	let canvas!: HTMLCanvasElement
	// The time from each picture to the one before, newest last.
	const history = new Float32Array(GRAPH_FRAMES)
	let count = 0
	let next = 0
	// This second: the screen's refreshes, the gaps between pictures, and
	// the ticks run that were never shown (two on one refresh: the first's
	// picture was never painted).
	let refreshes = 0
	let gaps: number[] = []
	let skipped = 0
	// A refresh's timestamp is when it began, which can be before the meter
	// was made: so the first only starts the clock.
	let last: number | undefined
	// The last new picture: when, and in which world.
	let picture: { at: number; world: World } | undefined
	// What the refresh before saw, to count what's happened since.
	let seen = { world: props.world, ticks: props.world.ticks(), ...artStats }
	let shown = 0
	let request = requestAnimationFrame(function frame(now) {
		if (last === undefined) {
			last = shown = now
			request = requestAnimationFrame(frame)
			return
		}
		const time = now - last
		last = now
		refreshes++
		const world = props.world
		const ticks = world.ticks()
		// A new course's world counts from 0 again.
		const ran = world === seen.world ? ticks - seen.ticks : 0
		if (ran > 0) {
			skipped += ran - 1
			if (picture?.world === world && now - picture.at < PAUSE_MS) {
				const gap = now - picture.at
				gaps.push(gap)
				history[next] = gap
				next = (next + 1) % GRAPH_FRAMES
				count = Math.min(count + 1, GRAPH_FRAMES)
			}
			picture = { at: now, world }
		}
		record({
			at: now,
			ms: time,
			level: world.minigame
				? `minigame:${world.minigame.id}`
				: `course:${world.course.id}`,
			x: Math.round(world.camera()),
			y: Math.round(world.cameraY()),
			zoom: +world.zoom().toFixed(3),
			ticks: ran,
			painted: artStats.painted - seen.painted,
			paintMs: artStats.paintMs - seen.paintMs,
			dropped: artStats.dropped - seen.dropped,
			keptPixels: artStats.keptPixels,
		})
		seen = { world, ticks, ...artStats }
		if (now - shown >= 1000) {
			const hz = Math.round((refreshes * 1000) / (now - shown))
			if (gaps.length === 0) setText(`Paused: no new pictures\nscreen ${hz} Hz`)
			else {
				const sorted = [...gaps].sort((a, b) => a - b)
				const mean = gaps.reduce((sum, t) => sum + t, 0) / gaps.length
				const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0
				const worst = sorted[sorted.length - 1] ?? 0
				setText(
					`${Math.min(GAME_FPS, Math.round(1000 / mean))} fps · ${Math.min(GAME_FPS, Math.round(1000 / worst))} worst · ${skipped} skipped\n` +
						`${mean.toFixed(1)} mean · ${p95.toFixed(1)} p95 · ${worst.toFixed(1)} worst ms\n` +
						`screen ${hz} Hz`,
				)
			}
			refreshes = 0
			gaps = []
			skipped = 0
			shown = now
		}
		draw(canvas, history, count, next)
		request = requestAnimationFrame(frame)
	})
	let reset: ReturnType<typeof setTimeout> | undefined
	onCleanup(() => {
		cancelAnimationFrame(request)
		clearTimeout(reset)
	})
	return (
		<div style={style}>
			<div style={{ display: 'flex', 'align-items': 'flex-start', gap: '6px' }}>
				<div style={{ 'white-space': 'pre', flex: 1 }}>{text()}</div>
				<button
					type="button"
					style={exportStyle}
					onClick={(event) => {
						// Not left focused, or the game's Space or Enter would press it again.
						event.currentTarget.blur()
						const frames = exportReadings()
						setExported(frames ? `Saved ${frames}` : 'Nothing yet')
						clearTimeout(reset)
						reset = setTimeout(() => setExported(undefined), 2000)
					}}
				>
					{exported() ?? 'Export 30 s'}
				</button>
			</div>
			<canvas
				ref={canvas}
				width={GRAPH_FRAMES * devicePixelRatio}
				height={GRAPH_HEIGHT * devicePixelRatio}
				style={{
					display: 'block',
					width: `${GRAPH_FRAMES}px`,
					height: `${GRAPH_HEIGHT}px`,
					'margin-top': '2px',
				}}
			/>
		</div>
	)
}

/**
 * Each picture as a bar as tall as its frame rate (the time since the one
 * before, as a rate), up to 60: green when it came on time, amber when it was
 * late (down to 30 fps) or early, red when it was later than that. Early is
 * a picture straight after another, a refresh apart on a fast screen: as
 * uneven as a late one. With faint lines at 60 and 30 fps.
 */
function draw(
	canvas: HTMLCanvasElement,
	history: Float32Array,
	count: number,
	next: number,
) {
	const context = canvas.getContext('2d')
	if (!context) return
	const scale = canvas.width / GRAPH_FRAMES
	const height = canvas.height
	context.clearRect(0, 0, canvas.width, height)
	for (let i = 0; i < count; i++) {
		const fps = 1000 / history[(next - count + i + GRAPH_FRAMES) % GRAPH_FRAMES]
		const bar = (Math.min(fps, GAME_FPS) / GAME_FPS) * height
		context.fillStyle =
			fps > 80 || (fps < 55 && fps >= 30)
				? '#ffb300'
				: fps >= 55
					? '#4caf50'
					: '#f44336'
		context.fillRect(
			(GRAPH_FRAMES - count + i) * scale,
			height - bar,
			scale,
			bar,
		)
	}
	// The scale: a line at 60 and 30 fps, each labelled in tiny type just
	// under it, on the oldest end.
	context.font = `${8 * scale}px ui-monospace, monospace`
	context.textBaseline = 'top'
	for (const fps of [GAME_FPS, 30]) {
		const y = Math.round(height - (fps / GAME_FPS) * height)
		context.fillStyle = 'rgba(255, 255, 255, 0.35)'
		context.fillRect(0, y, canvas.width, Math.max(1, Math.round(scale / 2)))
		const label = String(fps)
		const width = context.measureText(label).width
		context.fillStyle = 'rgba(0, 0, 0, 0.6)'
		context.fillRect(0, y + scale, width + 2 * scale, 8 * scale)
		context.fillStyle = 'rgba(255, 255, 255, 0.85)'
		context.fillText(label, scale, y + scale)
	}
}

const style = {
	position: 'fixed',
	top: '4px',
	left: '4px',
	'z-index': 1000,
	padding: '2px 6px',
	background: 'rgba(0, 0, 0, 0.7)',
	color: 'white',
	font: '11px ui-monospace, monospace',
	'pointer-events': 'none',
} as const

const exportStyle = {
	'pointer-events': 'auto',
	padding: '1px 5px',
	background: '#333',
	color: 'white',
	border: '1px solid #888',
	'border-radius': '3px',
	font: 'inherit',
	cursor: 'pointer',
} as const
