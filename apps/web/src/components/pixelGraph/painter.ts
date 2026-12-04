import type { GraphPoint } from '../graph'
import { PIXEL_FONT_HEIGHT, forEachTextCell, pixelTextWidth } from './font'

/** A line's dash: so many cells drawn, then so many skipped. */
export type Dash = [on: number, off: number]

export interface TextOptions {
	color: string
	/** A one-cell ring round every letter, so it reads over any line. */
	outline?: string
	/** Which side of the text `x` is on. */
	align?: 'left' | 'center' | 'right'
	/** `middle` centres the capitals on `y`; `bottom` sits them on it. */
	valign?: 'middle' | 'bottom'
}

/**
 * Cells as numbers, for a set of them: rows of `KEY_SPAN`, offset so a
 * line running a little off the canvas still has keys. Along a row the keys
 * of neighbouring cells are one apart, so runs of them are easy to find.
 */
const KEY_OFFSET = 1 << 14
const KEY_SPAN = 1 << 16
const cellKey = (x: number, y: number) =>
	(y + KEY_OFFSET) * KEY_SPAN + (x + KEY_OFFSET)
const cellOf = (key: number) => ({
	x: (key % KEY_SPAN) - KEY_OFFSET,
	y: Math.floor(key / KEY_SPAN) - KEY_OFFSET,
})

/**
 * Draws into a pixel canvas (a graph's, a course's), one canvas pixel to a cell of the art.
 * Every coordinate it takes is in cells and every width a whole number of
 * them, so whatever it draws lands on the grid, with nothing smoothed.
 * `cell` turns the graph's CSS pixels into cells.
 */
export class PixelPainter {
	constructor(
		private readonly context: CanvasRenderingContext2D,
		/** CSS pixels to a cell. */
		readonly pixelSize: number,
		private readonly resolveColor: (color: string) => string,
	) {}

	/** The cell a CSS pixel position falls in. */
	cell(value: number): number {
		return Math.round(value / this.pixelSize)
	}

	/** A point in CSS pixels as a cell. */
	cellPoint(point: GraphPoint): GraphPoint {
		return { x: this.cell(point.x), y: this.cell(point.y) }
	}

	private use(color: string) {
		this.context.fillStyle = this.resolveColor(color)
	}

	rect(x: number, y: number, width: number, height: number, color: string) {
		if (width <= 0 || height <= 0) return
		this.use(color)
		this.context.fillRect(x, y, width, height)
	}

	/**
	 * A straight line from one cell to another, drawn with a square brush
	 * `width` cells across: an even brush leans right and down, the same way
	 * for every line and marker, so they all line up.
	 */
	line(
		from: GraphPoint,
		to: GraphPoint,
		color: string,
		width = 1,
		dash?: Dash,
	) {
		// Straight across or down, undashed, is one rect.
		if (!dash && (from.x === to.x || from.y === to.y)) {
			const offset = Math.floor((width - 1) / 2)
			this.rect(
				Math.min(from.x, to.x) - offset,
				Math.min(from.y, to.y) - offset,
				Math.abs(to.x - from.x) + width,
				Math.abs(to.y - from.y) + width,
				color,
			)
			return
		}
		const cells = new Set<number>()
		this.trace(from, to, width, dash, cells)
		this.fillCells(cells, color)
	}

	/**
	 * Lines joining a run of cells, broken wherever there's a null, so a gap
	 * in the data stays a gap. A point on its own is drawn as a dot.
	 *
	 * Every cell is painted once, however many of its lines cross it, so a
	 * see-through colour stays even where they meet or double back.
	 */
	polyline(
		points: (GraphPoint | null)[],
		color: string,
		width = 1,
		dash?: Dash,
	) {
		const cells = new Set<number>()
		points.forEach((point, i) => {
			if (!point) return
			const next = points[i + 1]
			if (next) this.trace(point, next, width, dash, cells)
			else if (!points[i - 1]) this.trace(point, point, width, undefined, cells)
		})
		this.fillCells(cells, color)
	}

	/** Adds every cell a line covers to `cells` (see `line`). */
	private trace(
		from: GraphPoint,
		to: GraphPoint,
		width: number,
		dash: Dash | undefined,
		cells: Set<number>,
	) {
		const offset = Math.floor((width - 1) / 2)
		const stamp = (x: number, y: number) => {
			for (let by = 0; by < width; by++) {
				for (let bx = 0; bx < width; bx++) {
					cells.add(cellKey(x - offset + bx, y - offset + by))
				}
			}
		}

		// Bresenham's: one cell per step along the longer way.
		let { x, y } = from
		const dx = Math.abs(to.x - x)
		const dy = -Math.abs(to.y - y)
		const sx = x < to.x ? 1 : -1
		const sy = y < to.y ? 1 : -1
		let error = dx + dy
		for (let step = 0; ; step++) {
			if (!dash || step % (dash[0] + dash[1]) < dash[0]) stamp(x, y)
			if (x === to.x && y === to.y) break
			const doubled = 2 * error
			if (doubled >= dy) {
				error += dy
				x += sx
			}
			if (doubled <= dx) {
				error += dx
				y += sy
			}
		}
	}

	/** Paints `cells`, each run of them along a row as one rect. */
	private fillCells(cells: Set<number>, color: string) {
		if (cells.size === 0) return
		this.use(color)
		const keys = [...cells].sort((a, b) => a - b)
		let runStart = keys[0]
		let previous = keys[0]
		const flush = () => {
			const { x, y } = cellOf(runStart)
			this.context.fillRect(x, y, previous - runStart + 1, 1)
		}
		for (let i = 1; i < keys.length; i++) {
			const key = keys[i]
			// The next cell along the same row carries the run on.
			if (key !== previous + 1) {
				flush()
				runStart = key
			}
			previous = key
		}
		flush()
	}

	/** Pixel-font text. `x` and `y` are cells; see `TextOptions` for which edges. */
	text(text: string, x: number, y: number, options: TextOptions) {
		const width = pixelTextWidth(text)
		const align = options.align ?? 'left'
		const left =
			align === 'left'
				? x
				: align === 'right'
					? x - width
					: x - Math.floor(width / 2)
		const top =
			(options.valign ?? 'middle') === 'middle'
				? y - Math.floor(PIXEL_FONT_HEIGHT / 2)
				: y - PIXEL_FONT_HEIGHT

		const cells: GraphPoint[] = []
		forEachTextCell(text, (cx, cy) => {
			cells.push({ x: left + cx, y: top + cy })
		})

		if (options.outline) {
			this.use(options.outline)
			for (const c of cells) this.context.fillRect(c.x - 1, c.y - 1, 3, 3)
		}
		this.use(options.color)
		for (const c of cells) this.context.fillRect(c.x, c.y, 1, 1)
	}
}
