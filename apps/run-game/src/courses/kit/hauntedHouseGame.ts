import { MIRROR } from '../../minigames/hauntedHouseMap'
import { type PixelRect, paintedArt, pixelArt } from './pixelArt'

/**
 * Haunted House, the minigame's, own art, beside what it borrows from
 * Halloween Town's house (`hauntedHouse.ts`): a battery for a miner's lamp,
 * glowing, and the hall's cheval mirror on its stand, tilted back. A cell
 * to a pixel, drawn twice its size.
 */

const COPPER = '#c7883a'
const COPPER_LIT = '#f0b866'
const COPPER_SHADE = '#8e5a22'
const CELL_GREEN = '#3fbf6a'
const CELL_GREEN_LIT = '#8ff0a6'
const CELL_GREEN_SHADE = '#24844a'
const LABEL = '#1d2a22'
const SPARK = '#fff6c8'

/**
 * A battery, stood on its end, 7 by 12: its copper top and nub, its green
 * casing lit down its left, and a lightning bolt on its dark label.
 */
export const BATTERY = pixelArt(7, 12, [
	// The nub, and the copper top.
	[2, 0, 3, 1, COPPER_LIT],
	[0, 1, 7, 3, COPPER],
	[0, 1, 7, 1, COPPER_LIT],
	[6, 1, 1, 3, COPPER_SHADE],
	// Its casing.
	[0, 4, 7, 8, CELL_GREEN],
	[0, 4, 2, 8, CELL_GREEN_LIT],
	[6, 4, 1, 8, CELL_GREEN_SHADE],
	[0, 11, 7, 1, CELL_GREEN_SHADE],
	// Its label, and the bolt on it.
	[1, 6, 5, 4, LABEL],
	[4, 6, 1, 1, SPARK],
	[3, 7, 2, 1, SPARK],
	[2, 8, 2, 1, SPARK],
	[2, 9, 1, 1, SPARK],
])
export const BATTERY_WIDTH = 7
export const BATTERY_HEIGHT = 12

const GILT = '#a3834a'
const GILT_LIT = '#d8b66e'
const GILT_SHADE = '#6c5530'
const GLASS = '#8ea6bd'
const GLASS_LIT = '#d6e6f2'
const GLASS_SHADE = '#6a7f96'
const STAND = '#4e3427'
const STAND_LIT = '#6e4c39'
const STAND_SHADE = '#33221a'

/** How big the mirror's picture is, in cells, and where its middle (its pivot) is in it. */
export const MIRROR_CELLS = { width: 34, height: 46, middleX: 17, middleY: 23 }

/**
 * The hall's cheval mirror, 34 by 46: a tall gilt frame, its glass silvered,
 * a sheen across it, tipped back on its pivot (as far as `MIRROR` has it,
 * its face up and out) between the uprights of its stand, its feet on the
 * floor. Painted cell by cell, turned as it stands, so it stays on the grid.
 */
export const MIRROR_ART = paintedArt(
	MIRROR_CELLS.width,
	MIRROR_CELLS.height,
	(px, py) => {
		const dx = Math.floor(px) + 0.5 - MIRROR_CELLS.middleX
		const dy = Math.floor(py) + 0.5 - MIRROR_CELLS.middleY
		// Along it, up to its top; and across it, out of its face.
		const along = dx * MIRROR.along.x + dy * MIRROR.along.y
		const across = dx * MIRROR.facing.x + dy * MIRROR.facing.y
		const half = MIRROR.half / 2
		if (Math.abs(along) <= half + 1 && Math.abs(across) <= 6) {
			// Its frame: gilt, lit along its top, its finial over it.
			if (Math.abs(along) > half - 1 || Math.abs(across) > 4) {
				if (along > half - 1) return GILT_LIT
				if (across > 4.5) return GILT_LIT
				if (across < -4.5 || along < -half + 1) return GILT_SHADE
				return GILT
			}
			// The glass, a sheen across it, darker at its foot.
			const sheen = (((along * 0.9 + across * 1.6) % 9) + 9) % 9
			if (sheen < 1.6) return GLASS_LIT
			if (along < -half + 5) return GLASS_SHADE
			return GLASS
		}
		const x = Math.floor(px)
		const y = Math.floor(py)
		const middleX = MIRROR_CELLS.middleX
		// Its stand: an upright either side of its pivot, down to its feet.
		if (y >= MIRROR_CELLS.middleY - 2 && Math.abs(x + 0.5 - middleX) <= 1.5) {
			if (y >= MIRROR_CELLS.height - 2) return STAND_SHADE
			return x + 0.5 < middleX ? STAND_LIT : STAND
		}
		// Its pivot, a brass knob.
		if (
			Math.abs(x + 0.5 - middleX) <= 1 &&
			Math.abs(y + 0.5 - MIRROR_CELLS.middleY) <= 1
		)
			return GILT_LIT
		// Its feet, out either way, curling up at their ends.
		if (y === MIRROR_CELLS.height - 2 && Math.abs(x + 0.5 - middleX) < 11)
			return STAND
		if (y === MIRROR_CELLS.height - 1 && Math.abs(x + 0.5 - middleX) < 12)
			return STAND_SHADE
		if (y === MIRROR_CELLS.height - 3 && Math.abs(x + 0.5 - middleX) > 9.5)
			return Math.abs(x + 0.5 - middleX) < 12 ? STAND_LIT : undefined
		return undefined
	},
)

/**
 * A ghost's eyes, glowing in the dark, by where they are in `HOUSE_GHOST`
 * (its face to the left): two cells across, three down, each.
 */
export const GHOST_EYES: [number, number][] = [
	[4, 5],
	[8, 5],
]

const SHADOW = '#000000'

/** A shadow figure's upper half: a small head, a long neck, narrow shoulders, a thin body. */
const SHADE_TOP: PixelRect[] = [
	[8, 0, 4, 1, SHADOW],
	[7, 1, 6, 6, SHADOW],
	[8, 7, 4, 1, SHADOW],
	[9, 8, 2, 2, SHADOW],
	[5, 10, 10, 3, SHADOW],
	[6, 13, 8, 5, SHADOW],
	[7, 18, 6, 6, SHADOW],
]
/** Its arms, hanging long, down past its knees, the fingers long. */
const SHADE_ARMS_DOWN: PixelRect[] = [
	[4, 11, 2, 17, SHADOW],
	[14, 11, 2, 17, SHADOW],
	[3, 28, 3, 2, SHADOW],
	[3, 30, 1, 5, SHADOW],
	[5, 30, 1, 4, SHADOW],
	[14, 28, 3, 2, SHADOW],
	[14, 30, 1, 4, SHADOW],
	[16, 30, 1, 5, SHADOW],
]
/** And reaching out ahead of it, the fingers spread. */
const SHADE_ARMS_OUT: PixelRect[] = [
	[1, 11, 6, 2, SHADOW],
	[1, 15, 6, 2, SHADOW],
	[0, 9, 1, 3, SHADOW],
	[0, 13, 1, 2, SHADOW],
	[0, 17, 1, 3, SHADOW],
	[13, 11, 3, 2, SHADOW],
]
/** Its legs: stood together, or striding. */
const SHADE_LEGS_STAND: PixelRect[] = [
	[7, 24, 2, 20, SHADOW],
	[11, 24, 2, 20, SHADOW],
	[5, 44, 4, 2, SHADOW],
	[11, 44, 4, 2, SHADOW],
]
const SHADE_LEGS_STRIDE: PixelRect[] = [
	[7, 24, 2, 8, SHADOW],
	[6, 32, 2, 6, SHADOW],
	[5, 38, 2, 6, SHADOW],
	[3, 44, 4, 2, SHADOW],
	[11, 24, 2, 8, SHADOW],
	[12, 32, 2, 6, SHADOW],
	[13, 38, 2, 6, SHADOW],
	[13, 44, 4, 2, SHADOW],
]

/** Passing: one leg straight under it, the other lifted, its knee bent, its foot back. */
const SHADE_LEGS_PASS: PixelRect[] = [
	[9, 24, 2, 20, SHADOW],
	[7, 44, 4, 2, SHADOW],
	[11, 24, 2, 10, SHADOW],
	[12, 34, 2, 5, SHADOW],
	[13, 38, 3, 2, SHADOW],
]
/** Its arms swinging as it strides: the near one forward and the far one back, then the other way. */
const SHADE_ARMS_SWING_A: PixelRect[] = [
	[4, 11, 2, 8, SHADOW],
	[3, 19, 2, 8, SHADOW],
	[1, 27, 3, 2, SHADOW],
	[1, 29, 1, 4, SHADOW],
	[3, 29, 1, 3, SHADOW],
	[14, 11, 2, 8, SHADOW],
	[15, 19, 2, 8, SHADOW],
	[16, 27, 3, 2, SHADOW],
	[18, 29, 1, 4, SHADOW],
]
const SHADE_ARMS_SWING_B: PixelRect[] = [
	[14, 11, 2, 8, SHADOW],
	[13, 19, 2, 8, SHADOW],
	[11, 27, 3, 2, SHADOW],
	[11, 29, 1, 4, SHADOW],
	[4, 11, 2, 8, SHADOW],
	[5, 19, 2, 8, SHADOW],
	[6, 27, 3, 2, SHADOW],
	[8, 29, 1, 4, SHADOW],
]

/**
 * The shadow on the walls, 20 by 46, facing left: tall and thin, a small
 * head, its arms hanging long, all black. Stood, striding, and reaching
 * out for someone. Off the wall its eyes open (`SHADE_EYES`).
 */
export const SHADE = {
	stand: pixelArt(20, 46, [
		...SHADE_TOP,
		...SHADE_ARMS_DOWN,
		...SHADE_LEGS_STAND,
	]),
	stride: pixelArt(20, 46, [
		...SHADE_TOP,
		...SHADE_ARMS_DOWN,
		...SHADE_LEGS_STRIDE,
	]),
	reach: pixelArt(20, 46, [
		...SHADE_TOP,
		...SHADE_ARMS_OUT,
		...SHADE_LEGS_STAND,
	]),
	/** Walking: striding, passing, striding the other way, passing; a step a frame. */
	walk: [
		pixelArt(20, 46, [
			...SHADE_TOP,
			...SHADE_ARMS_SWING_A,
			...SHADE_LEGS_STRIDE,
		]),
		pixelArt(20, 46, [...SHADE_TOP, ...SHADE_ARMS_DOWN, ...SHADE_LEGS_PASS]),
		pixelArt(20, 46, [
			...SHADE_TOP,
			...SHADE_ARMS_SWING_B,
			...SHADE_LEGS_STRIDE,
		]),
		pixelArt(20, 46, [...SHADE_TOP, ...SHADE_ARMS_DOWN, ...SHADE_LEGS_PASS]),
	],
	width: 20,
	height: 46,
}
/** Its eyes, a cell across and two down each, where its face is. */
export const SHADE_EYES: [number, number][] = [
	[8, 3],
	[10, 3],
]

/**
 * The thing in the attic's eyes, in `MONSTER`'s cells (56 by 62, facing
 * left): three across and two down each, waiting and lunging.
 */
export const BEAST_EYES = {
	idle: [
		[9, 28],
		[15, 28],
	] as [number, number][],
	lunge: [
		[9, 11],
		[15, 11],
	] as [number, number][],
}
