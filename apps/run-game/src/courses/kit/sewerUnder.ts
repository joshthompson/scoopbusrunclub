import { pixelArt } from './pixelArt'

/**
 * The proper sewers, under The Sewers' second cavern (see `Secret['sludge']`):
 * an old brick tunnel, darker and older than the cavern's, arched over,
 * sewage along its floor; and its ladders, iron, up out of it through the
 * cavern's floor, their tops poking up out of it.
 */

/** Its brick, its mortar, the light catching their tops, and the dark up in its arch. */
export const UNDER_BRICK = '#5e3a2c'
export const UNDER_BRICK_LIT = '#764a38'
export const UNDER_MORTAR = '#2a1d17'
export const UNDER_DARK = '#1e1511'
/** Its sewage: murky green-brown, a scum along its top, and the light on its ripples. */
export const SLUDGE = '#5f6a22'
export const SLUDGE_DEEP = '#3c3d1c'
export const SLUDGE_SCUM = '#93a83c'
export const SLUDGE_SHINE = '#b8b46a'
/** Its glow, low down, off the sewage. */
export const SLUDGE_GLOW = '#9ac43a'

const IRON = '#3d3a37'
const IRON_LIT = '#6a645c'
const RUST = '#7a4a2a'

const CELL = 2

/**
 * A ladder, `height` px tall: two iron rails, rungs across every 8 px,
 * lit along their tops, a little rust. Up out of the proper sewers, its
 * top poking up over the floor above.
 */
export function sewerLadder(height: number) {
	const rows = Math.round(height / CELL)
	const rungs = Array.from(
		{ length: Math.floor(rows / 4) },
		(_, i) => i * 4 + 2,
	)
	return {
		asset: pixelArt(12, rows, [
			[0, 0, 2, rows, IRON],
			[0, 0, 1, rows, IRON_LIT],
			[10, 0, 2, rows, IRON],
			[10, 0, 1, rows, IRON_LIT],
			...rungs.flatMap((y): [number, number, number, number, string][] => [
				[2, y, 8, 1, IRON_LIT],
				[2, y + 1, 8, 1, IRON],
			]),
			[0, Math.round(rows * 0.3), 2, 3, RUST],
			[10, Math.round(rows * 0.6), 2, 4, RUST],
		]),
		width: 12 * CELL,
		height: rows * CELL,
	}
}
