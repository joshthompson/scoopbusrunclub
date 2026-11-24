import type { SecretProp } from '../types'
import { type PixelRect, paintedArt, pixelArt } from './pixelArt'

/**
 * Halloween Town's coffin ride and the vampire's crypt under the course
 * (see `SecretCoffin`): the coffin, lying open on the brow of its hill;
 * the crypt's stone and its furnishings; the vampire at its far end, who
 * bites you on your way out; and the cave mouth you come out of, at the
 * foot of the drop. In cells twice the size of a screen pixel, as all the
 * game's art.
 */

const CELL = 2

/** A picture, its size in world pixels. */
const picture = (w: number, h: number, rects: PixelRect[]) => ({
	asset: pixelArt(w, h, rects),
	width: w * CELL,
	height: h * CELL,
})

// --- The coffin ---------------------------------------------------------------

const WOOD = '#4a2a20'
const WOOD_LIT = '#6e4030'
const WOOD_SHADE = '#2e1912'
const LINING = '#8e1f3a'
const LINING_LIT = '#c23a5a'
const BRASS = '#c9a046'
const BRASS_SHADE = '#8a6a26'

const COFFIN_COLUMNS = 40
const COFFIN_ROWS = 12
export const COFFIN_WIDTH = COFFIN_COLUMNS * CELL
export const COFFIN_HEIGHT = COFFIN_ROWS * CELL
/** How far up from the ground under it whoever's in it sits: on its floor, its side over their legs. */
export const COFFIN_SEAT = 4

/**
 * The coffin, side on, its head to the right: dark polished wood, its lid
 * off, its red satin lining showing over its edge, brass handles along
 * its side, and its ends sloped in, wider at the shoulders.
 */
export const COFFIN = picture(COFFIN_COLUMNS, COFFIN_ROWS, [
	// The lining, showing over the top of its side, behind whoever's in it.
	[3, 0, 34, 2, LINING],
	[3, 0, 34, 1, LINING_LIT],
	// Its side: sloped in at each end.
	[2, 2, 36, 9, WOOD],
	[1, 3, 1, 7, WOOD],
	[38, 3, 1, 7, WOOD],
	[0, 4, 1, 5, WOOD_SHADE],
	[39, 4, 1, 5, WOOD_SHADE],
	// Lit along its top edge, shaded along its bottom.
	[2, 2, 36, 1, WOOD_LIT],
	[2, 10, 36, 1, WOOD_SHADE],
	[3, 11, 34, 1, WOOD_SHADE],
	// A moulding along its middle.
	[2, 6, 36, 1, WOOD_SHADE],
	// Its brass handles, three along its side.
	[7, 5, 4, 1, BRASS],
	[7, 6, 1, 1, BRASS_SHADE],
	[10, 6, 1, 1, BRASS_SHADE],
	[18, 5, 4, 1, BRASS],
	[18, 6, 1, 1, BRASS_SHADE],
	[21, 6, 1, 1, BRASS_SHADE],
	[29, 5, 4, 1, BRASS],
	[29, 6, 1, 1, BRASS_SHADE],
	[32, 6, 1, 1, BRASS_SHADE],
])

// --- The vampire ----------------------------------------------------------------

const VAMPIRE_COLUMNS = 30
const VAMPIRE_KNEEL_ROWS = 34
const VAMPIRE_THROWN_ROWS = 38

const INK = '#1d1d1d'
const CAPE = '#1c1626'
const CAPE_LIT = '#3a2f4e'
const CAPE_SHADE = '#100c17'
const CAPE_RED = '#a3192e'
const CAPE_RED_LIT = '#d12a44'
const CAPE_RED_SHADE = '#6e1020'
const SKIN = '#a9b89a'
const SKIN_LIT = '#c6d2b8'
const SKIN_SHADE = '#7f9078'
const HAIR = '#15111c'
const HAIR_LIT = '#2e2640'
const EYE = '#ff2a3a'
const FANG = '#f4f1e6'
const GUM = '#4a0f1c'
const SHIRT = '#e8e4dc'
const MEDAL = '#c9a046'

/**
 * The vampire waiting, facing left: a tall, slicked-back, black-haired
 * count, pale grey-green, his widow's peak and red eyes over the arm that
 * holds his cape up across his face, its high collar lined red.
 */
const VAMPIRE_KNEEL = pixelArt(VAMPIRE_COLUMNS, VAMPIRE_KNEEL_ROWS, [
	// The collar, high behind his head, its points up and its lining red.
	[5, 5, 4, 9, CAPE],
	[5, 3, 2, 3, CAPE],
	[19, 3, 6, 11, CAPE],
	[22, 0, 3, 4, CAPE],
	[8, 6, 1, 6, CAPE_RED],
	[19, 5, 1, 7, CAPE_RED_SHADE],
	[6, 4, 1, 8, CAPE_LIT],
	[22, 1, 1, 12, CAPE_LIT],
	// His cape: down his back and round him, wider at its hem.
	[5, 14, 20, 4, CAPE],
	[4, 18, 22, 6, CAPE],
	[3, 24, 24, 5, CAPE],
	[2, 29, 26, 5, CAPE],
	[2, 33, 3, 1, CAPE_SHADE],
	[7, 33, 3, 1, CAPE_SHADE],
	[12, 33, 3, 1, CAPE_SHADE],
	[17, 33, 3, 1, CAPE_SHADE],
	[22, 33, 3, 1, CAPE_SHADE],
	[25, 33, 3, 1, CAPE_SHADE],
	[22, 14, 3, 15, CAPE_SHADE],
	[25, 18, 2, 14, CAPE_SHADE],
	[5, 14, 20, 1, CAPE_LIT],
	// The lining where it falls open down his front.
	[7, 18, 3, 12, CAPE_RED],
	[5, 24, 2, 9, CAPE_RED],
	[3, 30, 2, 3, CAPE_RED],
	[7, 18, 1, 12, CAPE_RED_LIT],
	[8, 29, 2, 1, CAPE_RED_SHADE],
	// His shirt front, and the medallion on it.
	[10, 17, 8, 13, SHIRT],
	[10, 17, 1, 13, '#ffffff'],
	[16, 17, 2, 13, '#b8b4ac'],
	[10, 17, 8, 1, CAPE],
	[13, 20, 2, 2, MEDAL],
	[14, 21, 1, 1, '#8a6a26'],
	// His suit, buttoned over it, and his legs.
	[12, 24, 4, 7, CAPE],
	[13, 24, 1, 7, CAPE_LIT],
	[9, 30, 5, 4, CAPE],
	[15, 30, 5, 4, CAPE],
	[8, 33, 6, 1, INK],
	[15, 33, 6, 1, INK],
	// His head: slicked-back hair, his forehead and its widow's peak.
	[9, 0, 12, 3, HAIR],
	[8, 2, 3, 7, HAIR],
	[18, 2, 3, 9, HAIR],
	[11, 0, 7, 1, HAIR_LIT],
	[10, 3, 8, 3, SKIN],
	[10, 3, 2, 1, HAIR],
	[16, 3, 2, 1, HAIR],
	[13, 3, 2, 2, HAIR],
	[10, 3, 8, 1, SKIN_LIT],
	// His face: pointed ear, long nose, heavy brows, red eyes.
	[10, 6, 9, 6, SKIN],
	[19, 6, 3, 2, SKIN],
	[21, 5, 1, 1, SKIN],
	[7, 8, 3, 2, SKIN_LIT],
	[17, 8, 2, 4, SKIN_SHADE],
	[10, 5, 4, 1, INK],
	[15, 5, 3, 1, INK],
	[10, 6, 3, 1, EYE],
	[15, 6, 3, 1, EYE],
	[10, 7, 1, 1, INK],
	// The arm that holds his cape up across his lower face.
	[8, 9, 12, 1, CAPE_RED],
	[7, 10, 14, 4, CAPE],
	[7, 10, 14, 1, CAPE_LIT],
	[10, 12, 10, 2, CAPE_SHADE],
	[20, 12, 4, 8, CAPE],
	// His hand at the fold: long grey fingers.
	[5, 11, 4, 3, SKIN],
	[4, 12, 1, 1, SKIN],
	[5, 11, 4, 1, SKIN_LIT],
	[5, 13, 4, 1, SKIN_SHADE],
])

/**
 * The vampire lunging, cape flung out wide like a bat's wings, mouth open,
 * two fangs showing, claws out in front of him.
 */
const VAMPIRE_THROWN = pixelArt(VAMPIRE_COLUMNS, VAMPIRE_THROWN_ROWS, [
	// His wings: his cape, flung wide, scalloped along its hem, red inside.
	[0, 8, 3, 9, CAPE],
	[3, 4, 5, 18, CAPE],
	[1, 14, 3, 14, CAPE],
	[0, 18, 3, 17, CAPE],
	[2, 28, 3, 8, CAPE],
	[3, 6, 3, 14, CAPE_RED],
	[4, 8, 2, 22, CAPE_RED],
	[5, 18, 2, 13, CAPE_RED_SHADE],
	[3, 4, 5, 1, CAPE_LIT],
	[23, 2, 3, 20, CAPE],
	[26, 0, 4, 34, CAPE],
	[24, 10, 2, 16, CAPE_RED],
	[22, 14, 3, 15, CAPE_RED_SHADE],
	[23, 30, 3, 6, CAPE],
	[27, 34, 2, 3, CAPE],
	[26, 0, 4, 1, CAPE_LIT],
	[0, 35, 2, 2, CAPE],
	[3, 36, 2, 1, CAPE_SHADE],
	[6, 35, 2, 1, CAPE_SHADE],
	// Behind him, between the wings: the cape's lining.
	[7, 12, 16, 22, CAPE_RED],
	[7, 12, 16, 2, CAPE_RED_LIT],
	[19, 12, 4, 22, CAPE_RED_SHADE],
	[10, 34, 3, 3, CAPE_RED_SHADE],
	[17, 34, 3, 3, CAPE_RED_SHADE],
	// His body, leaning in: suit and shirt.
	[9, 16, 11, 16, CAPE],
	[9, 16, 6, 12, SHIRT],
	[9, 16, 1, 12, '#ffffff'],
	[13, 16, 2, 12, '#b8b4ac'],
	[10, 17, 3, 3, CAPE],
	[11, 20, 2, 2, MEDAL],
	[9, 31, 5, 6, CAPE],
	[15, 31, 5, 6, CAPE],
	[7, 36, 7, 2, INK],
	[15, 36, 6, 2, INK],
	// His head, thrust forward: hair, brows and eyes.
	[8, 3, 12, 3, HAIR],
	[8, 5, 3, 6, HAIR],
	[17, 5, 3, 9, HAIR],
	[10, 3, 7, 1, HAIR_LIT],
	[10, 6, 7, 4, SKIN],
	[11, 6, 2, 1, HAIR],
	[14, 6, 2, 1, HAIR],
	[10, 7, 3, 1, INK],
	[14, 7, 3, 1, INK],
	[10, 8, 2, 1, EYE],
	[14, 8, 3, 1, EYE],
	[6, 9, 3, 2, SKIN_LIT],
	[19, 8, 3, 2, SKIN],
	// His mouth, wide open: gums, two fangs, a tongue.
	[10, 10, 7, 5, SKIN],
	[10, 10, 7, 1, SKIN_LIT],
	[10, 11, 7, 3, GUM],
	[10, 11, 1, 4, FANG],
	[16, 11, 1, 4, FANG],
	[12, 13, 3, 1, CAPE_RED_LIT],
	[10, 14, 7, 1, SKIN_SHADE],
	[11, 15, 5, 1, SKIN_SHADE],
	// His claws, reaching out ahead of him.
	[4, 20, 5, 2, SKIN],
	[3, 19, 1, 1, SKIN],
	[3, 22, 1, 1, SKIN],
	[4, 20, 5, 1, SKIN_LIT],
	[5, 22, 3, 1, SKIN_SHADE],
	[9, 18, 3, 3, CAPE],
])

/**
 * The vampire, at the crypt's far end, facing whoever's coming: waiting,
 * his cape held up across his face, his eyes over it; and lunging, fangs
 * out, biting whoever runs into him, as they go up and out past him.
 */
export const VAMPIRE = {
	kneel: VAMPIRE_KNEEL,
	thrown: VAMPIRE_THROWN,
	width: VAMPIRE_COLUMNS * CELL,
	kneelHeight: VAMPIRE_KNEEL_ROWS * CELL,
	thrownHeight: VAMPIRE_THROWN_ROWS * CELL,
	hands: { x: 6 * CELL, y: 26 * CELL },
}

// --- The cave mouth -------------------------------------------------------------

const MOUTH_COLUMNS = 36
const MOUTH_ROWS = 60
const CLIFF = '#4a4452'
const CLIFF_LIT = '#625b6e'
const CLIFF_SHADE = '#332d3b'
const CLIFF_SEAM = '#231e2a'
const IRON = '#2c2933'
const IRON_LIT = '#4d4958'
const IRON_RUST = '#6a3a2a'

/** The arch's opening: pointed, two circles meeting at its top, then straight down. */
const archOpen = (x: number, y: number) =>
	x >= 8 &&
	x <= 28 &&
	(y >= 26 ||
		(Math.hypot(x - 8, y - 26) <= 20 && Math.hypot(x - 28, y - 26) <= 20))

/** Is any cell within `r` of this one in the opening. */
const nearOpen = (x: number, y: number, r: number) => {
	for (let dx = -r; dx <= r; dx++)
		for (let dy = -r; dy <= r; dy++) if (archOpen(x + dx, y + dy)) return true
	return false
}

/** Which of the arch's stones a cell is in, round the opening: for its seams. */
const archStone = (x: number, y: number) =>
	y >= 26
		? Math.floor((y - 20) / 5)
		: Math.floor((Math.atan2(y - 26, x - 18) + Math.PI) / (Math.PI / 8))

/** The cliff's top edge, ragged. */
const cliffTop = (x: number) =>
	[3, 2, 1, 0, 0, 1, 0, 0, 2, 1, 0, 0][Math.floor(x / 3) % 12] +
	(x < 5 ? 6 - x : 0)

/**
 * The crypt's way out: a stone archway in the foot of the drop, an iron
 * gate swung open inside it, see-through in the middle, so the crypt
 * shows through it, and the vampire. `width` by `height`, its right edge
 * on the drop.
 */
export const CRYPT_MOUTH = (() => {
	const rects: PixelRect[] = []
	const paint = (x: number, y: number): string | undefined => {
		if (y < cliffTop(x)) return undefined
		// The gate: one leaf swung back against its hinge, bars of it showing.
		if (archOpen(x, y)) {
			if (x <= 13 && y >= 12) {
				const top = y === 12 || y === 40 || y === 56
				if (top) return IRON_LIT
				if (x === 8) return IRON_LIT
				if (x === 13) return IRON
				if ((x - 8) % 2 === 0) return IRON
				return undefined
			}
			// The other leaf, thrown wide: seen edge on.
			if (x >= 27 && y >= 20) return x === 27 ? IRON_LIT : IRON
			return undefined
		}
		const near = nearOpen(x, y, 3)
		const seamNext =
			archStone(x, y) !== archStone(x + 1, y) ||
			archStone(x, y) !== archStone(x, y + 1)
		if (near) {
			if (nearOpen(x, y, 1) && !nearOpen(x, y - 1, 3)) return CLIFF_LIT
			if (seamNext) return CLIFF_SEAM
			return x > 18 ? CLIFF : CLIFF_LIT
		}
		// Rough blocks: rows four cells tall, their joints staggered.
		const row = Math.floor(y / 5)
		const off = row % 2 ? 4 : 0
		const col = Math.floor((x + off) / 8)
		if (y % 5 === 4 || (x + off) % 8 === 7) return CLIFF_SEAM
		if (y % 5 === 0) return CLIFF_LIT
		if (x >= 33 || (y % 5 === 3 && (col + row) % 3 === 0)) return CLIFF_SHADE
		return (col * 7 + row * 3) % 5 === 0 ? CLIFF_SHADE : CLIFF
	}
	for (let y = 0; y < MOUTH_ROWS; y++) {
		let from = 0
		let colour: string | undefined
		for (let x = 0; x <= MOUTH_COLUMNS; x++) {
			const here = x < MOUTH_COLUMNS ? paint(x, y) : undefined
			if (here !== colour) {
				if (colour) rects.push([from, y, x - from, 1, colour])
				from = x
				colour = here
			}
		}
	}
	// A little rust on the gate.
	rects.push([10, 30, 1, 3, IRON_RUST], [12, 46, 1, 2, IRON_RUST])
	return picture(MOUTH_COLUMNS, MOUTH_ROWS, rects)
})()

// --- The crypt's furnishings ----------------------------------------------------
const SARC = '#6a6470'
const SARC_LIT = '#8a8394'
const SARC_SHADE = '#4a4452'
const SARC_DARK = '#332d3b'

/** A coffin stood on end against the wall, its lid off: empty. */
const uprightHalf = (y: number) =>
	y < 8 ? 3 + (y * 4.5) / 8 : 7.5 - ((y - 8) * 3) / 26
export const UPRIGHT_COFFIN: SecretProp = {
	frames: [
		paintedArt(16, 34, (x, y) => {
			const d = Math.abs(x - 8)
			const hw = uprightHalf(y)
			if (d > hw) return undefined
			// Its brass studs at the shoulders and foot.
			if ((y === 9 || y === 31) && Math.abs(d - (hw - 1)) < 0.6) return BRASS
			// Inside: red satin, lit down its left, its pillow at the head.
			if (y >= 2 && y <= 32 && d <= hw - 2) {
				if (y >= 3 && y <= 5 && d <= hw - 3) return LINING_LIT
				if (x < 7) return LINING_LIT
				if (x > 9.5) return '#6e1428'
				return LINING
			}
			if (y < 1) return WOOD_LIT
			if (x > 8) return WOOD_SHADE
			return d > hw - 1 ? WOOD_LIT : WOOD
		}),
	],
	width: 16 * CELL,
	height: 34 * CELL,
}

/** A stone tomb, its lid on, carved. */
export const SARCOPHAGUS: SecretProp = {
	frames: [
		pixelArt(34, 14, [
			// Its base, shaded round its foot.
			[1, 5, 32, 9, SARC],
			[1, 5, 32, 1, SARC_SHADE],
			[1, 12, 32, 2, SARC_SHADE],
			[27, 6, 6, 6, SARC_SHADE],
			// Its lid: a slab, wider than the base, lit along its top.
			[0, 1, 34, 4, SARC],
			[1, 0, 32, 1, SARC_LIT],
			[0, 1, 34, 1, SARC_LIT],
			[0, 4, 34, 1, SARC_DARK],
			// Carved into its side: a cross, its edges catching the light.
			[16, 6, 2, 7, SARC_DARK],
			[13, 8, 8, 2, SARC_DARK],
			[16, 6, 1, 6, SARC_SHADE],
			[13, 8, 3, 1, SARC_SHADE],
			[17, 10, 4, 1, SARC_LIT],
			// A crack.
			[4, 9, 1, 2, SARC_DARK],
			[5, 11, 1, 1, SARC_DARK],
		]),
	],
	width: 34 * CELL,
	height: 14 * CELL,
}

const VELVET = '#7a1028'
const VELVET_LIT = '#a3192e'
const VELVET_SHADE = '#4e0a1a'
const GOLD = '#c9a046'
const GOLD_SHADE = '#8a6a26'

/** How wide a curtain is at a row: swept in to its tie, flaring to the floor. */
const curtainWidth = (y: number) =>
	y < 6
		? 0
		: y < 21
			? 9 - ((y - 6) * 4) / 15
			: y < 24
				? 5
				: 5 + ((y - 24) * 5) / 15

/** Red velvet drapes, hung on the wall, swagged. */
export const DRAPES: SecretProp = {
	frames: [
		paintedArt(22, 40, (x, y) => {
			const mx = Math.min(x, 22 - x)
			// The pelmet across the top, gold along its edges.
			if (y < 1) return GOLD
			if (y < 5) return mx % 3 < 1 ? VELVET_LIT : y > 3 ? VELVET_SHADE : VELVET
			if (y < 6) return GOLD_SHADE
			// Its fringe, a gold bead every other cell.
			if (y < 7 && Math.floor(x) % 2 === 0) return GOLD
			// The swag between the curtains, hanging in a curve.
			const swag = 3.5 * Math.sqrt(Math.max(0, 1 - ((x - 11) / 8.5) ** 2))
			if (y >= 6 && y < 6 + swag && Math.abs(x - 11) < 8.5)
				return y > 5 + swag
					? VELVET_SHADE
					: Math.floor(x) % 3 === 0
						? VELVET_LIT
						: VELVET
			// The curtains: folds, lit on one side of each.
			if (mx < curtainWidth(y)) {
				if (y >= 21 && y < 23) return mx < 5 ? GOLD : undefined
				// The tassel hangs from the tie.
				const f = Math.floor(mx) % 3
				return f === 0 ? VELVET_LIT : f === 1 ? VELVET : VELVET_SHADE
			}
			// Tassels, hanging from the ties.
			if (y >= 23 && y < 29 && Math.floor(mx) === 2)
				return y > 27 ? GOLD : GOLD_SHADE
			if (y >= 29 && y < 31 && mx >= 1 && mx < 4) return GOLD
			return undefined
		}),
	],
	width: 22 * CELL,
	height: 40 * CELL,
	hung: 30,
}

const PIPE = '#9ca3ae'
const PIPE_LIT = '#d0d5dc'
const PIPE_SHADE = '#646b78'
const KEY = '#e9e4d8'
const PIPE_HEIGHTS = [14, 18, 22, 26, 28, 26, 22, 18, 14]

/** A pipe organ, its pipes up the wall. */
export const ORGAN: SecretProp = {
	frames: [
		pixelArt(40, 44, [
			// Its pipes, stepped up to the middle: a lit left, a shaded right, a dark mouth.
			...PIPE_HEIGHTS.flatMap((h, i): PixelRect[] => [
				[2 + i * 4, 30 - h, 3, h, PIPE],
				[2 + i * 4, 30 - h, 1, h, PIPE_LIT],
				[4 + i * 4, 30 - h, 1, h, PIPE_SHADE],
				[2 + i * 4, 30 - h, 3, 1, PIPE_LIT],
				[2 + i * 4, 26, 3, 1, INK],
			]),
			// Its case, under the pipes.
			[0, 29, 40, 4, WOOD],
			[0, 29, 40, 1, WOOD_LIT],
			[0, 32, 40, 1, WOOD_SHADE],
			[3, 30, 34, 1, BRASS_SHADE],
			// The console: its sides and its music desk, the keys under it.
			[2, 33, 36, 9, WOOD],
			[2, 33, 1, 9, WOOD_LIT],
			[37, 33, 1, 9, WOOD_SHADE],
			[4, 34, 32, 3, WOOD_SHADE],
			[8, 34, 5, 1, KEY],
			[16, 34, 6, 1, BRASS],
			[24, 34, 5, 1, KEY],
			[0, 37, 40, 2, WOOD_LIT],
			[0, 39, 40, 1, WOOD_SHADE],
			// Its keyboard, the black keys in twos and threes.
			[3, 37, 34, 1, KEY],
			...[4, 6, 10, 12, 14, 18, 20, 24, 26, 28, 32, 34].map(
				(x): PixelRect => [x, 37, 1, 1, INK],
			),
			// Its pedals, and the bench.
			[6, 41, 28, 1, WOOD_SHADE],
			[11, 41, 18, 2, WOOD_LIT],
			[11, 43, 2, 1, WOOD_SHADE],
			[27, 43, 2, 1, WOOD_SHADE],
		]),
	],
	width: 40 * CELL,
	height: 44 * CELL,
}

/** The crypt's stone: its walls and vaults, lit and in shadow, and the red glow down there. */
export const CRYPT_STONE = '#3a3442'
export const CRYPT_STONE_LIT = '#4e4758'
export const CRYPT_STONE_SHADE = '#25202c'
export const CRYPT_SEAM = '#1b1720'
export const CRYPT_FLOOR = '#2a2430'
export const CRYPT_GLOW = '#c0182e'
