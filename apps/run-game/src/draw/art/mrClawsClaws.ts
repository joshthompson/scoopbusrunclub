import { type PixelRect, pixelArt } from '../../courses/kit/pixelArt'

/**
 * Mr Claws' giant claws, and the arms they're on: one held out flat,
 * pointing right (flipped for left), swept along the top of the stack, low
 * to jump or high to duck; and one pointing down, raised over someone to
 * slam down or snatch them. Each open and shut. His arms are a chain of
 * knuckles, from his shoulder to the claw's wrist. Big, so 4 px cells, as
 * he is. The shell's the Crab Hat's, lit on top and dark under, with pale
 * teeth along the inside of the prongs (and between them, shut), and the
 * odd barnacle on the palm, as it's a very old crab. The side claw is solid
 * from its top row to its bottom: all of it is the bit that hits.
 */

const CELL = 4
const LIT = '#ff8a52'
const SHELL = '#e8502e'
const SHADE = '#a8302a'
const SEAM = '#6e1d24'
const TOOTH = '#ffe3c4'
const BARNACLE = '#e9d6c0'
const BARNACLE_SHADE = '#a89480'

/** What a cell is while it's being drawn: shell (`B`), a tooth (`T`), the seam of a shut claw (`M`), a barnacle (`K`) and its shadow (`k`). */
type Part = 'B' | 'T' | 'M' | 'K' | 'k'

/** A claw's cells, `columns` by `rows`, drawn with shapes and then shaded: lit where there's light, dark under. */
function drawing(columns: number, rows: number) {
	const cells: (Part | undefined)[] = new Array(columns * rows)
	const at = (x: number, y: number) =>
		x >= 0 && x < columns && y >= 0 && y < rows
			? cells[y * columns + x]
			: undefined
	const put = (x: number, y: number, part: Part | undefined) => {
		if (x >= 0 && x < columns && y >= 0 && y < rows)
			cells[y * columns + x] = part
	}
	/** Every cell whose middle is inside the polygon, as a shell. */
	const polygon = (points: [number, number][], part: Part = 'B') => {
		for (let y = 0; y < rows; y++)
			for (let x = 0; x < columns; x++) {
				let inside = false
				for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
					const [xi, yi] = points[i]
					const [xj, yj] = points[j]
					if (
						yi > y + 0.5 !== yj > y + 0.5 &&
						x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi
					)
						inside = !inside
				}
				if (inside) put(x, y, part)
			}
	}
	/** An ellipse, stepped. */
	const ellipse = (cx: number, cy: number, rx: number, ry: number) => {
		for (let y = 0; y < rows; y++)
			for (let x = 0; x < columns; x++)
				if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1)
					put(x, y, 'B')
	}
	/** A barnacle: two cells of pale over two of its shadow, if there's shell to sit on. */
	const barnacle = (x: number, y: number) => {
		if (![0, 1].every((i) => at(x + i, y) === 'B' && at(x + i, y + 1) === 'B'))
			return
		for (const i of [0, 1]) {
			put(x + i, y, 'K')
			put(x + i, y + 1, 'k')
		}
	}
	/** Its picture: lit along any edge facing up (and, for `sides`, either side), dark along the underside. */
	const url = (sides: boolean) => {
		const rects: PixelRect[] = []
		const open = new Map<string, PixelRect>()
		for (let y = 0; y < rows; y++) {
			let from = 0
			const fill = (x: number) => {
				const part = at(x, y)
				if (!part) return undefined
				if (part === 'T') return TOOTH
				if (part === 'M') return SEAM
				if (part === 'K') return BARNACLE
				if (part === 'k') return BARNACLE_SHADE
				if (at(x, y - 1) === undefined) return LIT
				if (sides && (at(x - 1, y) === undefined || at(x + 1, y) === undefined))
					return LIT
				if (at(x, y + 1) === undefined || at(x, y + 2) === undefined)
					return SHADE
				return SHELL
			}
			for (let x = 0; x <= columns; x++) {
				const here = x < columns ? fill(x) : undefined
				const start = fill(from)
				if (x === columns || here !== start) {
					if (start) {
						const key = `${from},${x - from},${start}`
						const above = open.get(key)
						if (above && above[1] + above[3] === y) above[3]++
						else {
							const rect: PixelRect = [from, y, x - from, 1, start]
							rects.push(rect)
							open.set(key, rect)
						}
					}
					from = x
				}
			}
		}
		return pixelArt(columns, rows, rects)
	}
	return { at, put, polygon, ellipse, barnacle, url }
}

/** A polygon's points flipped over the middle of a `rows` tall drawing, top to bottom. */
const over = (points: [number, number][], rows: number) =>
	points.map(([x, y]) => [x, rows - y] as [number, number])
/** And left to right across a `columns` wide one. */
const across = (points: [number, number][], columns: number) =>
	points.map(([x, y]) => [columns - x, y] as [number, number])

/** A claw held out flat, pointing right, in px; where its wrist is, the arm's end, in px from its top left. */
export const CLAW_SIDE_WIDTH = 136
export const CLAW_SIDE_HEIGHT = 64
export const CLAW_SIDE_WRIST = { x: 8, y: 32 }
const SIDE_COLUMNS = CLAW_SIDE_WIDTH / CELL
const SIDE_ROWS = CLAW_SIDE_HEIGHT / CELL

/**
 * A flat claw: a wrist collar, a fat palm and two prongs reaching right.
 * Open, the prongs hook in at their tips with a gap between (rows 5 to 10
 * of 16, and wider); shut, they meet along a seam on row 8, a heavy fist.
 */
function sideClaw(shut: boolean) {
	const d = drawing(SIDE_COLUMNS, SIDE_ROWS)
	// The collar the arm goes into, and the palm.
	d.polygon([
		[0, 5],
		[5, 4],
		[5, 12],
		[0, 11],
	])
	d.ellipse(13, 8, 9.5, 7.2)
	// The upper prong, the top of the claw, then the lower, as heavy.
	const upper: [number, number][] = shut
		? [
				[12, 2],
				[22, 0],
				[30, 0],
				[34, 3],
				[34, 8],
				[14, 8],
			]
		: [
				[12, 2],
				[22, 0],
				[30, 0],
				[34, 2],
				[34, 5],
				[31, 5],
				[28, 3.5],
				[22, 4.5],
				[16, 6.5],
			]
	d.polygon(upper)
	d.polygon(over(upper, SIDE_ROWS))
	// Teeth: pale along the inside of each prong, every third cell.
	for (let x = 19; x < 34; x++) {
		if (x % 3 === 1) continue
		for (let y = 0; y < SIDE_ROWS; y++) {
			if (d.at(x, y) !== 'B') continue
			const gapBelow = d.at(x, y + 1) === undefined && y < 8
			const gapAbove = d.at(x, y - 1) === undefined && y >= 8
			if (!shut && (gapBelow || gapAbove)) d.put(x, y, 'T')
		}
	}
	if (shut) {
		for (let x = 15; x < 34; x++) d.put(x, 8, 'M')
		d.put(33, 8, undefined)
		d.put(15, 8, undefined)
		for (const x of [18, 23, 28]) {
			d.put(x, 7, 'T')
			d.put(x + 1, 7, 'T')
			d.put(x + 2, 9, 'T')
		}
	}
	// Barnacles on the palm, and a crack.
	d.barnacle(8, 3)
	d.barnacle(14, 11)
	d.barnacle(6, 9)
	return d.url(false)
}

export const CLAW_SIDE_OPEN = sideClaw(false)
export const CLAW_SIDE_SHUT = sideClaw(true)

/** A claw pointing down, in px; and where its wrist is, the arm's end, in px from its top left. */
export const CLAW_DOWN_WIDTH = 104
export const CLAW_DOWN_HEIGHT = 128
export const CLAW_DOWN_WRIST = { x: 52, y: 8 }
const DOWN_COLUMNS = CLAW_DOWN_WIDTH / CELL
const DOWN_ROWS = CLAW_DOWN_HEIGHT / CELL

/**
 * A claw pointing down: a collar at the top, a palm, then either two prongs
 * spread wide (12 cells, 48 px, between their tips) to plunge over someone,
 * or both pressed together, a seam down between them and a notch between
 * their blunt tips, to slam.
 */
function downClaw(shut: boolean) {
	const d = drawing(DOWN_COLUMNS, DOWN_ROWS)
	d.polygon([
		[10, 0],
		[16, 0],
		[17, 5],
		[9, 5],
	])
	if (shut) {
		d.ellipse(13, 7, 9, 6.2)
		// Both prongs, pressed together down the middle, each narrowing to a
		// blunt tip, a notch between the tips: the open claw's, shut.
		const left: [number, number][] = [
			[3, 13],
			[5, 9],
			[13, 11],
			[13, 23],
			[12, 32],
			[9, 32],
			[6, 27.5],
			[3.5, 20],
		]
		d.polygon(left)
		d.polygon(across(left, DOWN_COLUMNS))
		// The seam where they meet, down to the notch; teeth either side of it.
		for (let y = 13; y < 23; y++) d.put(13, y, 'M')
		for (const y of [15, 19]) {
			d.put(12, y, 'T')
			d.put(14, y + 2, 'T')
		}
		d.barnacle(6, 14)
		d.barnacle(17, 22)
		d.barnacle(9, 25)
	} else {
		d.ellipse(13, 7, 9.5, 6.2)
		const left: [number, number][] = [
			[3, 8],
			[10, 10],
			[10, 16],
			[8, 24],
			[7, 32],
			[2, 32],
			[0, 26],
			[0, 17],
			[1, 12],
		]
		d.polygon(left)
		d.polygon(across(left, DOWN_COLUMNS))
		// Teeth down the inside of each prong, every third cell.
		for (let y = 14; y < DOWN_ROWS; y++) {
			if (y % 3 === 1) continue
			for (let x = 0; x < DOWN_COLUMNS; x++) {
				if (d.at(x, y) !== 'B') continue
				const gapRight = d.at(x + 1, y) === undefined && x < 13
				const gapLeft = d.at(x - 1, y) === undefined && x >= 13
				if (gapRight || gapLeft) d.put(x, y, 'T')
			}
		}
		d.barnacle(3, 17)
		d.barnacle(21, 22)
		d.barnacle(5, 9)
	}
	return d.url(true)
}

export const CLAW_DOWN_OPEN = downClaw(false)
export const CLAW_DOWN_SHUT = downClaw(true)

/** A knuckle of his arm, in px: drawn one after another along it, from his shoulder out. */
export const ARM_KNUCKLE_SIZE = 32

/**
 * One round armoured segment, lit on top, dark underneath, a rivet in the
 * middle, the same all round so it chains at any angle; `ARM_KNUCKLE_SHADE`
 * is a darker copy to alternate with.
 */
function knuckle(lit: string, base: string, shade: string) {
	const rows = [
		'..llll..',
		'.llbbbb.',
		'llbbbbbb',
		'lbbrbbbb',
		'bbbbbbbs',
		'bbbbbbss',
		'.bbbssss',
		'..ssss..',
	]
	const colour: Record<string, string> = { l: lit, b: base, s: shade, r: shade }
	const rects: PixelRect[] = []
	rows.forEach((row, y) => {
		for (let x = 0; x < row.length; x++)
			if (row[x] !== '.') rects.push([x, y, 1, 1, colour[row[x]]])
	})
	return pixelArt(8, 8, rects)
}

export const ARM_KNUCKLE = knuckle('#f06a40', '#d24a2c', '#a8302a')
export const ARM_KNUCKLE_SHADE = knuckle('#d24a2c', '#b83a28', '#8a2626')
