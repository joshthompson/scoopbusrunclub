import { createSignal, onCleanup } from 'solid-js'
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
	const sorted = kept.map((r) => r.ms).sort((a, b) => a - b)
	const total = sorted.reduce((sum, t) => sum + t, 0)
	const header = {
		about: [
			`Scoop Bus Run frame meter export (src/draw/FrameMeter.tsx): every frame of the last ${RECORD_MS / 1000} s, oldest first, timed with requestAnimationFrame.`,
			'Each row is [t_ms, frame_ms, level, camera_x, camera_y, zoom, ticks, art_painted, art_paint_ms, art_dropped, art_kept_mpx].',
			't_ms: when the frame ended, from the start of the export. frame_ms: how long it took (16.7 is 60 fps).',
			'level: course:<id> or minigame:<id>.',
			"camera_x: the left edge of the view, in world px. camera_y: the world's cameraY (negative is up).",
			'zoom: 1 shows 960 × 540 world px; more is zoomed out.',
			'ticks: game ticks run since the frame before (60 a second, on a timer of their own; the canvas only repaints after one).',
			'art_painted, art_paint_ms: cached art (cachedArt, src/draw/canvasArt.ts) painted since the frame before, not found kept, and the ms that took.',
			'art_dropped: cached art let go of since the frame before, the cache being full; art_kept_mpx: the millions of pixels it keeps.',
			'A gap in t_ms is time the meter was off screen (between courses, in a menu).',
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
			frames: kept.length,
			seconds: +((kept[kept.length - 1].at - first) / 1000).toFixed(1),
			mean_fps: +((1000 * kept.length) / total).toFixed(1),
			worst_fps: +(1000 / sorted[sorted.length - 1]).toFixed(1),
			p95_ms: +(sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1),
			worst_ms: +sorted[sorted.length - 1].toFixed(1),
			frames_over_33_ms: sorted.filter((t) => t > 1000 / 30).length,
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

/** How many frames the graph keeps: one a pixel, about four seconds at 60. */
const GRAPH_FRAMES = 240
const GRAPH_HEIGHT = 40

/**
 * The frame rate and frame time over the last second, in the corner, timed
 * with `requestAnimationFrame`: the mean, the slowest 5% and the slowest,
 * with the slowest frame as a frame rate too. Under it, a graph of every
 * frame's rate, newest on the right, so a stutter shows as a dip. For
 * measuring the race on a phone, with no DevTools to hand.
 *
 * Every frame's recorded too, with what's being played and where the camera
 * is, for Export to save the last 30 s of.
 */
export function FrameMeter(props: { world: World }) {
	const [text, setText] = createSignal('Measuring…')
	const [exported, setExported] = createSignal<string>()
	let canvas!: HTMLCanvasElement
	const history = new Float32Array(GRAPH_FRAMES)
	let count = 0
	let next = 0
	// The graph's top: 60 fps, or the next 30 up on a faster screen.
	let top = 60
	let times: number[] = []
	// Game ticks this second: what's drawn changes no more often than that,
	// however fast the screen refreshes.
	let ticked = 0
	// A frame's timestamp is when it began, which can be before the meter
	// was made: so the first frame only starts the clock.
	let last: number | undefined
	// What the frame before saw, to count what's happened since.
	let seen = { world: props.world, ticks: props.world.ticks(), ...artStats }
	let shown = 0
	let request = requestAnimationFrame(function frame(now) {
		if (last === undefined) {
			last = shown = now
			request = requestAnimationFrame(frame)
			return
		}
		const time = now - last
		times.push(time)
		last = now
		history[next] = time
		next = (next + 1) % GRAPH_FRAMES
		count = Math.min(count + 1, GRAPH_FRAMES)
		const world = props.world
		const ticks = world.ticks()
		const ran = world === seen.world ? ticks - seen.ticks : 0
		ticked += ran
		record({
			at: now,
			ms: time,
			level: world.minigame
				? `minigame:${world.minigame.id}`
				: `course:${world.course.id}`,
			x: Math.round(world.camera()),
			y: Math.round(world.cameraY()),
			zoom: +world.zoom().toFixed(3),
			// A new course's world counts from 0 again.
			ticks: ran,
			painted: artStats.painted - seen.painted,
			paintMs: artStats.paintMs - seen.paintMs,
			dropped: artStats.dropped - seen.dropped,
			keptPixels: artStats.keptPixels,
		})
		seen = { world, ticks, ...artStats }
		if (now - shown >= 1000) {
			const sorted = [...times].sort((a, b) => a - b)
			const mean = times.reduce((sum, t) => sum + t, 0) / times.length
			const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0
			const worst = sorted[sorted.length - 1] ?? 0
			top = Math.max(60, Math.ceil(1000 / mean / 30 - 0.2) * 30)
			setText(
				`${(1000 / mean).toFixed(0)} fps · ${(1000 / worst).toFixed(0)} worst fps · ${Math.round((ticked * 1000) / (now - shown))} ticks/s\n` +
					`${mean.toFixed(1)} mean · ${p95.toFixed(1)} p95 · ${worst.toFixed(1)} worst ms`,
			)
			times = []
			ticked = 0
			shown = now
		}
		draw(canvas, history, count, next, top)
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
 * Each frame as a bar as tall as its frame rate, green at a smooth 55 fps or
 * more, amber down to 30, red below; with faint lines at 60 and 30 fps.
 */
function draw(
	canvas: HTMLCanvasElement,
	history: Float32Array,
	count: number,
	next: number,
	top: number,
) {
	const context = canvas.getContext('2d')
	if (!context) return
	const scale = canvas.width / GRAPH_FRAMES
	const height = canvas.height
	context.clearRect(0, 0, canvas.width, height)
	for (let i = 0; i < count; i++) {
		const time = history[(next - count + i + GRAPH_FRAMES) % GRAPH_FRAMES]
		const fps = Math.min(1000 / time, top)
		const bar = (fps / top) * height
		context.fillStyle =
			fps >= 55 ? '#4caf50' : fps >= 30 ? '#ffb300' : '#f44336'
		context.fillRect(
			(GRAPH_FRAMES - count + i) * scale,
			height - bar,
			scale,
			bar,
		)
	}
	// The scale: a line at 60 and 30 fps (and the top, on a faster screen),
	// each labelled in tiny type just under it, on the oldest end.
	context.font = `${8 * scale}px ui-monospace, monospace`
	context.textBaseline = 'top'
	const marks = top > 60 ? [top, 60, 30] : [60, 30]
	for (const fps of marks) {
		const y = Math.round(height - (fps / top) * height)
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
