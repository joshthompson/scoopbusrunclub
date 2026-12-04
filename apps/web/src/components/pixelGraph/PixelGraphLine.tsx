import { css } from '@style/css'
import type { JSX } from 'solid-js'
import type { GraphPoint } from '../graph'
import {
	DEFAULT_PIXEL_SIZE,
	usePixelGraph,
	usePixelLayer,
} from './PixelGraphFrame'
import { revealPoints } from './drawIn'
import type { Dash, TextOptions } from './painter'

/**
 * Where each kind of plot content goes, bottom first, so a line added after
 * the labels are up still goes under them.
 */
export const PIXEL_LAYER = {
	line: 0,
	marker: 1,
	annotation: 2,
	label: 3,
}

/**
 * `GraphLine` in pixels: a plotted line in the chunky two-tone style, an
 * outline a cell wider all round with the line's colour over it, broken
 * wherever a point is null.
 */
export function PixelGraphLine(props: {
	/** In CSS pixels, as the geometry gives them. */
	points: (GraphPoint | null)[]
	color: string
	outlineColor?: string
	/** How wide the coloured line is, in cells. */
	width?: number
	/** How far across it's drawn, 0 to 1 (see `createDrawIn`). */
	progress?: number
}) {
	usePixelLayer(PIXEL_LAYER.line, (painter) => {
		const width = props.width ?? 1
		const cells = revealPoints(props.points, props.progress ?? 1).map(
			(point) => (point ? painter.cellPoint(point) : null),
		)
		painter.polyline(
			cells,
			props.outlineColor ?? 'var(--dirt-darker-brown)',
			width + 2,
		)
		painter.polyline(cells, props.color, width)
	})
	return null
}

/**
 * `GraphPointMarker` in pixels: a square `size` cells across centred on the
 * point the same way a line `size` wide would be, with a cell of outline.
 */
export function PixelGraphPointMarker(props: {
	x: number
	y: number
	size: number
	fill: string
	stroke: string
	/** Which layer it's drawn in; markers by default. */
	layer?: number
}) {
	usePixelLayer(props.layer ?? PIXEL_LAYER.marker, (painter) => {
		const offset = Math.floor((props.size - 1) / 2)
		const left = painter.cell(props.x) - offset
		const top = painter.cell(props.y) - offset
		painter.rect(
			left - 1,
			top - 1,
			props.size + 2,
			props.size + 2,
			props.stroke,
		)
		painter.rect(left, top, props.size, props.size, props.fill)
	})
	return null
}

/** Pixel-font text at (x, y) in CSS pixels; see `TextOptions` for the rest. */
export function PixelGraphText(
	props: TextOptions & {
		x: number
		y: number
		text: string
		/** Which layer it's drawn in; labels by default, over everything. */
		layer?: number
	},
) {
	usePixelLayer(props.layer ?? PIXEL_LAYER.label, (painter) => {
		painter.text(props.text, painter.cell(props.x), painter.cell(props.y), {
			color: props.color,
			outline: props.outline,
			align: props.align,
			valign: props.valign,
		})
	})
	return null
}

/** A thin straight line between two points in CSS pixels, dashed if `dash` is given. */
export function PixelGraphRule(props: {
	from: GraphPoint
	to: GraphPoint
	color: string
	width?: number
	dash?: Dash
	layer?: number
}) {
	usePixelLayer(props.layer ?? PIXEL_LAYER.label, (painter) => {
		painter.line(
			painter.cellPoint(props.from),
			painter.cellPoint(props.to),
			props.color,
			props.width ?? 1,
			props.dash,
		)
	})
	return null
}

/**
 * An element over the graph, its bottom centre at (x, y) in CSS pixels,
 * snapped to the graph's cells: for what's drawn already and shouldn't be
 * redrawn, like the site's emoji. It's over everything drawn in the canvas,
 * and lets the pointer through to it.
 */
export function PixelGraphOverlay(props: {
	x: number
	y: number
	children: JSX.Element
}) {
	const graph = usePixelGraph()
	const snap = (value: number) => {
		const size = graph?.pixelSize() ?? DEFAULT_PIXEL_SIZE
		return Math.round(value / size) * size
	}
	return (
		<div
			class={styles.overlay}
			style={{ left: `${snap(props.x)}px`, top: `${snap(props.y)}px` }}
		>
			{props.children}
		</div>
	)
}

const styles = {
	overlay: css({
		position: 'absolute',
		translate: '-50% -100%',
		pointerEvents: 'none',
		lineHeight: 1,
	}),
}
