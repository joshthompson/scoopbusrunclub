import { type PixelRect, pixelArt } from './pixelArt'

/**
 * Date palms for the desert, to go with the old one (`scenery/palm.png`) so
 * the oases along the way aren't all the same tree: a short one, bent over
 * by the wind, and a tall one heavy with dates. In the old palm's own
 * greens and browns, as chunky as it is. Drawn a cell a pixel, for
 * `scale: 2`.
 */

const FROND = '#4fa046'
const FROND_SHADE = '#3f8a3a'
const TRUNK = '#6e5230'
const TRUNK_LIT = '#8a6a3e'
const DATES = '#a8541e'
const DATES_SHADE = '#7a3a14'

/** A trunk, a cell at a time from its foot (`bottom`) up to its top, centred at `centre(y)`. */
function trunk(top: number, bottom: number, centre: (y: number) => number) {
	const rects: PixelRect[] = []
	for (let y = top; y <= bottom; y++) {
		const x = Math.round(centre(y)) - 1
		rects.push([x, y, 3, 1, TRUNK_LIT], [x + 1, y, 1, 1, TRUNK])
		// A ring round it every few cells, as a palm's old leaf bases leave.
		if ((bottom - y) % 4 === 3) rects.push([x, y, 3, 1, TRUNK])
	}
	return rects
}

/** A crown of fronds, as the old palm's, round `cx`, its top at `top`; `flip`ped, the other way round. */
function crown(cx: number, top: number, flip: boolean): PixelRect[] {
	// As the old palm's, from its middle: [left, right, row, colour].
	const rows: [number, number, number, string][] = [
		[-5, 6, 0, FROND],
		[-5, 6, 1, FROND],
		[-5, 9, 2, FROND],
		[-8, 9, 3, FROND],
		[-8, 6, 4, FROND],
		[7, 13, 4, FROND_SHADE],
		[-11, 13, 5, FROND_SHADE],
		[-11, 13, 6, FROND_SHADE],
		[-11, 0, 7, FROND_SHADE],
		[10, 14, 7, FROND_SHADE],
		[-13, -9, 8, FROND_SHADE],
		[10, 14, 8, FROND_SHADE],
		[-13, -9, 9, FROND_SHADE],
		[10, 14, 9, FROND_SHADE],
		[-13, -9, 10, FROND_SHADE],
	]
	return rows.map(([left, right, row, colour]) => {
		const [l, r] = flip ? [-right, -left] : [left, right]
		return [cx + l, top + row, r - l + 1, 1, colour]
	})
}

/**
 * A short palm, about two thirds of the old one's height, its trunk bent
 * over to the left by the wind, its crown hanging out over its foot. 32 by
 * 42 cells.
 */
export const palmShort = (() => {
	const bottom = 41
	const top = 10
	const centre = (y: number) => 18 - 6 * ((bottom - y) / (bottom - top)) ** 2
	return pixelArt(32, 42, [
		...trunk(top, bottom, centre),
		...crown(Math.round(centre(top)), 3, true),
		// Its top, under its fronds.
		[Math.round(centre(top)) - 2, 11, 5, 2, TRUNK],
	])
})()

/**
 * A date palm as tall as the old one, leaning a little the other way, its
 * crown the other way round, and clusters of dates, dark orange, hanging
 * under it either side of its top. 32 by 60 cells.
 */
export const palmDates = (() => {
	const bottom = 59
	const top = 15
	const centre = (y: number) => 15 + 2 * ((bottom - y) / (bottom - top))
	const cx = Math.round(centre(top))
	return pixelArt(32, 60, [
		...trunk(top, bottom, centre),
		...crown(cx, 4, true),
		[cx - 2, 12, 5, 4, TRUNK],
		// Its dates, a cluster either side of its top.
		[cx - 6, 12, 3, 3, DATES],
		[cx - 5, 15, 2, 2, DATES],
		[cx - 4, 14, 1, 3, DATES_SHADE],
		[cx + 3, 12, 3, 3, DATES],
		[cx + 3, 15, 2, 1, DATES],
		[cx + 5, 13, 1, 2, DATES_SHADE],
	])
})()
