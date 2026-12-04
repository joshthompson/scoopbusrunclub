import { splashVisible } from '@/components/SplashScreen'
import { css } from '@style/css'
import {
	type Accessor,
	type JSX,
	createContext,
	createEffect,
	createSignal,
	onCleanup,
	onMount,
	useContext,
} from 'solid-js'
import { type GraphGeometry, createGraphPointer, graphPlot } from '../graph'
import { pixelTextWidth } from './font'
import { PixelPainter } from './painter'

/** CSS pixels to a cell of the art, as in most of the site's pixel art. */
export const DEFAULT_PIXEL_SIZE = 2

/** How much of the graph has to be on screen before its lines draw in. */
const ON_SCREEN_THRESHOLD = 0.3

/** The wooden signposts' colours, as on the SVG graphs. */
const SIGN = {
	outline: '#4A3215',
	fill: '#AD855A',
	highlight: '#C29C70',
	shade: '#957045',
}
const AXIS_COLOR = '#5c3d1a'
const GRID_COLOR = 'rgba(0,0,0,0.1)'
/** Light paper, so the lines and their dark outlines stand out on it. */
const DEFAULT_BACKGROUND = '#f4ecd8'
const GUIDE_COLOR = '#AD855A'
const CURSOR_COLOR = '#000'

type Draw = (painter: PixelPainter) => void

interface Layer {
	order: number
	sequence: number
	draw: Draw
}

interface PixelGraphContextValue {
	addLayer: (order: number, draw: Draw) => () => void
	/** Whether the graph can be seen: on screen, with the splash gone. */
	isSeen: Accessor<boolean>
	/** CSS pixels to a cell of the art. */
	pixelSize: Accessor<number>
}

const PixelGraphContext = createContext<PixelGraphContextValue>()

/** The pixel graph a component is drawn in, if it's in one. */
export const usePixelGraph = () => useContext(PixelGraphContext)

/**
 * Draws `draw` into the pixel graph this component is in, for as long as the
 * component lives, and again whenever anything it reads changes. Layers are
 * drawn lowest `order` first; layers of the same order in the order they
 * were added.
 */
export function usePixelLayer(order: number, draw: Draw) {
	const graph = usePixelGraph()
	if (!graph)
		throw new Error('A pixel graph layer must be inside a PixelGraphFrame')
	onCleanup(graph.addLayer(order, draw))
}

/** Turns `var(--name)` into the colour it stands for, which a canvas can't. */
function createColorResolver(element: Element) {
	let style: CSSStyleDeclaration | undefined
	const cache = new Map<string, string>()
	return (color: string) => {
		const cached = cache.get(color)
		if (cached) return cached
		const variable = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(color)
		let resolved = color
		if (variable) {
			style ??= getComputedStyle(element)
			resolved =
				style.getPropertyValue(variable[1]).trim() || variable[2] || '#000'
		}
		cache.set(color, resolved)
		return resolved
	}
}

/**
 * A wooden signpost for an axis label, centred on the cell (x, y): a board
 * `width` cells wide (or wider, if its text needs it), on two posts.
 */
function drawSignBadge(
	painter: PixelPainter,
	x: number,
	y: number,
	label: string,
	width: number,
) {
	const w = Math.max(width, pixelTextWidth(label) + 4)
	const h = 9
	const left = x - Math.floor(w / 2)
	const top = y - Math.floor(h / 2)

	// Posts, under the board.
	for (const at of [0.3, 0.7]) {
		painter.rect(left + Math.round(w * at), top + h, 1, 3, SIGN.outline)
	}
	painter.rect(left, top, w, h, SIGN.outline)
	painter.rect(left + 1, top + 1, w - 2, h - 2, SIGN.fill)
	painter.rect(left + 1, top + 1, w - 2, 1, SIGN.highlight)
	painter.rect(left + 1, top + h - 2, w - 2, 1, SIGN.shade)
	painter.text(label, left + Math.floor(w / 2), top + 4, {
		color: SIGN.outline,
		align: 'center',
	})
}

/**
 * `GraphFrame` drawn as pixel art: the same grid lines, signpost labels,
 * axes, hover cursor and mouse/touch tracking, taking the same props, but
 * drawn a cell at a time into a canvas `pixelSize` CSS pixels to the cell.
 *
 * Plot content goes in as children, the pixel graph's own (`PixelGraphLine`,
 * `PixelGraphPointMarker`, `PixelGraphText`, or anything that calls
 * `usePixelLayer`), drawn on top of the cursor line; `PixelGraphOverlay` puts
 * an element over the canvas instead. Everything is drawn again
 * whenever anything it reads changes: the width, the data, the cursor, an
 * animation's progress.
 */
export function PixelGraphFrame(props: {
	geometry: GraphGeometry
	ariaLabel: string
	yLabels: { y: number; label: string }[]
	xLabels: { x: number; label: string }[]
	yLabelWidth?: number
	xLabelWidth?: number
	/** Dashed vertical guides, as pixel x positions. */
	verticalLines?: number[]
	/** Pixel x of the hover cursor line; null hides it. */
	cursorX?: number | null
	/**
	 * Canvas-relative x as the pointer moves, or null when it leaves. Without
	 * it the graph is just a picture: it leaves the mouse and touches alone,
	 * for whatever it's in (a story's taps) to have.
	 */
	onPointerXChange?: (x: number | null) => void
	ref?: (element: HTMLCanvasElement) => void
	/**
	 * CSS pixels to a cell of the art. A whole number keeps every cell the
	 * same size.
	 */
	pixelSize?: number
	/**
	 * The colour of the plot inside the axes: paper unless it's given another,
	 * or `transparent` for none.
	 */
	background?: string
	/** Whether to draw the axes; they're drawn unless this is false. */
	axes?: boolean
	children?: JSX.Element
}) {
	let canvas: HTMLCanvasElement | undefined
	let plot: HTMLDivElement | undefined

	const pointer = createGraphPointer(
		() => canvas,
		(x) => props.onPointerXChange?.(x),
	)
	// Event handlers are bound once, so this is read once.
	const isInteractive = Boolean(props.onPointerXChange)

	const [layers, setLayers] = createSignal<Layer[]>([])
	let sequence = 0
	const addLayer = (order: number, draw: Draw) => {
		const layer = { order, sequence: sequence++, draw }
		setLayers((all) =>
			[...all, layer].sort(
				(a, b) => a.order - b.order || a.sequence - b.sequence,
			),
		)
		return () => setLayers((all) => all.filter((l) => l !== layer))
	}

	const [isOnScreen, setIsOnScreen] = createSignal(false)
	onMount(() => {
		if (!plot) return
		const observer = new IntersectionObserver(
			([entry]) => setIsOnScreen(entry.isIntersecting),
			{ threshold: ON_SCREEN_THRESHOLD },
		)
		observer.observe(plot)
		onCleanup(() => observer.disconnect())
	})
	const isSeen = () => isOnScreen() && !splashVisible()

	const pixelSize = () =>
		Math.max(1, Math.round(props.pixelSize ?? DEFAULT_PIXEL_SIZE))

	createEffect(() => {
		if (!canvas) return
		const g = props.geometry
		const size = pixelSize()
		const columns = Math.max(1, Math.floor(g.width / size))
		const rows = Math.max(1, Math.ceil(g.height / size))

		// Resizing a canvas clears it, so only when it's changed.
		if (canvas.width !== columns) canvas.width = columns
		if (canvas.height !== rows) canvas.height = rows
		canvas.style.width = `${columns * size}px`
		canvas.style.height = `${rows * size}px`

		const context = canvas.getContext('2d')
		if (!context) return
		context.clearRect(0, 0, columns, rows)

		const painter = new PixelPainter(context, size, createColorResolver(canvas))
		const at = (value: number) => painter.cell(value)
		const left = at(g.margin.left)
		const right = at(g.plotRight)
		const top = at(g.margin.top)
		const bottom = at(g.plotBottom)

		// The plot's paper, inside the axes; the labels stand outside it.
		const background = props.background ?? DEFAULT_BACKGROUND
		if (background !== 'transparent') {
			painter.rect(left, top, right - left + 1, bottom - top, background)
		}

		for (const label of props.yLabels) {
			painter.rect(left, at(label.y), right - left + 1, 1, GRID_COLOR)
		}
		for (const label of props.yLabels) {
			drawSignBadge(
				painter,
				at(g.margin.left - 28),
				at(label.y),
				label.label,
				at(props.yLabelWidth ?? 40),
			)
		}
		for (const label of props.xLabels) {
			drawSignBadge(
				painter,
				at(label.x),
				at(g.plotBottom + 17),
				label.label,
				at(props.xLabelWidth ?? 65),
			)
		}
		for (const x of props.verticalLines ?? []) {
			painter.line(
				{ x: at(x), y: top },
				{ x: at(x), y: bottom },
				GUIDE_COLOR,
				1,
				[2, 2],
			)
		}

		if (props.axes ?? true) {
			painter.rect(left, top, 1, bottom - top + 1, AXIS_COLOR)
			painter.rect(left, bottom, right - left + 1, 1, AXIS_COLOR)
		}

		// Hover cursor line, behind the plot content.
		if (props.cursorX != null) {
			painter.rect(at(props.cursorX), top, 1, bottom - top, CURSOR_COLOR)
		}

		for (const layer of layers()) layer.draw(painter)
	})

	return (
		<div
			ref={plot}
			class={graphPlot}
			style={{
				height: `${props.geometry.height}px`,
				'touch-action': isInteractive ? undefined : 'auto',
			}}
		>
			<canvas
				ref={(element) => {
					canvas = element
					props.ref?.(element)
				}}
				class={styles.canvas}
				role="img"
				aria-label={props.ariaLabel}
				onMouseMove={isInteractive ? pointer.onMouseMove : undefined}
				onMouseLeave={isInteractive ? pointer.onMouseLeave : undefined}
				onTouchStart={isInteractive ? pointer.onTouchStart : undefined}
			/>
			<PixelGraphContext.Provider value={{ addLayer, isSeen, pixelSize }}>
				{props.children}
			</PixelGraphContext.Provider>
		</div>
	)
}

const styles = {
	canvas: css({
		display: 'block',
		imageRendering: 'pixelated',
	}),
}
