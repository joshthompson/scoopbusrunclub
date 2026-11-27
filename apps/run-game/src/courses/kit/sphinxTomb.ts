import type { CaveTiles } from '../types'
import { paintedArt, tile } from './pixelArt'

/**
 * Inside the Sphinx: its tomb's walls, painted and carved as a burial
 * chamber's are, and the torches lighting it. Its rock outside stays the
 * sandstone it always was. On the 2 px grid, lit from above.
 */

/** The tomb's own browns, darker than the Sphinx's sandstone. */
const WALL = '#3f2c1a'
const WALL_JOINT = '#382716'
const BAND = '#5a3f1c'
const BAND_SHADE = '#4a3418'
const GOLD = '#e6c24a'
const UNDER_GOLD = '#2e2013'
const CARVED = '#7d5a2a'
/** A pillar set into the wall: its face, its lit left edge, its shaded right one. */
const PILLAR = '#4d3a22'
const PILLAR_LIT = '#6b4c24'
const PILLAR_SHADE = '#2e2013'

/** The Sphinx's sandstone (the Pyramids' `look.cave`): its rock, seams and lit edges. */
const ROCK = '#c99b55'
const SEAM = '#a87b3c'
const EDGE = '#e2bd7a'

/** Hieroglyphs, a row of letters each, `#` carved: small, and just as they're cut. */
const GLYPHS = {
	ankh: ['.##.', '#..#', '.##.', '####', '.##.', '.##.'],
	reed: ['.#', '##', '##', '##', '##', '##'],
	bird: ['##..', '.##.', '.###', '.###', '.##.', '.#.#'],
	eye: ['.###.', '#.#.#', '.###.', '..#..', '...#.', '.....'],
	water: ['.....', '.....', '#.#.#', '.#.#.', '.....', '.....'],
	sun: ['....', '.##.', '#..#', '#..#', '.##.', '....'],
	loaf: ['....', '....', '....', '.##.', '####', '####'],
	stroke: ['##', '##', '##', '##', '..', '..'],
} as const
type Glyph = keyof typeof GLYPHS

/**
 * How far down its tile the wall's band starts, in cells: tiles are lined
 * up with the world, so this puts it at y 296 (192 × 1 + 104), just under
 * the tomb's ceiling (about 290), and the next one at 488, under its floor.
 * Move the tomb up or down and this wants moving with it.
 */
const BAND_AT = 52

/**
 * Its back wall, 128 by 192 to tile (64 by 96 cells): a painted band along
 * the top of the tomb, a gold line under it, and under that a row of
 * hieroglyphs, a few at a time; and below, plain stone, its blocks' joints
 * just showing, and a pillar set into it, so the Mummies and the
 * sarcophagus stand out against it.
 */
function wallTile() {
	const t = tile(128, 192)
	const cell = (x: number, y: number, w: number, h: number, fill: string) =>
		t.rect(x * 2, (BAND_AT + y) * 2, w * 2, h * 2, fill)
	cell(0, -BAND_AT, 64, 96, WALL)
	// The painted band, a carved frieze of uprights along it.
	cell(0, 0, 64, 8, BAND)
	cell(0, 7, 64, 1, BAND_SHADE)
	for (let x = 1; x < 64; x += 4) {
		cell(x, 2, 2, 4, CARVED)
		cell(x, 2, 2, 1, GOLD)
	}
	// A gold line under it, in shadow below.
	cell(0, 8, 64, 1, GOLD)
	cell(0, 9, 64, 1, UNDER_GOLD)
	// Hieroglyphs, in groups, along under it.
	const groups: Glyph[][] = [
		['ankh', 'reed', 'stroke'],
		['bird', 'sun', 'water', 'reed'],
		['eye', 'loaf', 'ankh'],
		['reed', 'bird', 'stroke', 'water'],
	]
	let x = 2
	for (const group of groups) {
		for (const name of group) {
			const rows = GLYPHS[name]
			rows.forEach((row, dy) => {
				for (let dx = 0; dx < row.length; dx++)
					if (row[dx] === '#') cell(x + dx, 11 + dy, 1, 1, CARVED)
			})
			x += rows[0].length + 1
		}
		x += 4
	}
	// Its blocks' joints, faint: courses of them down to the floor, and on
	// up the passages.
	cell(0, 32, 64, 1, WALL_JOINT)
	cell(20, 18, 1, 14, WALL_JOINT)
	cell(52, 33, 1, 11, WALL_JOINT)
	cell(0, -20, 64, 1, WALL_JOINT)
	cell(36, -19, 1, 18, WALL_JOINT)
	// A pillar set into the wall, one a tile: its capital just under the
	// hieroglyphs, its shaft on down to the floor (through the tile's seam).
	for (const [from, rows] of [
		[21, 96 - BAND_AT - 21],
		[-BAND_AT, BAND_AT],
	]) {
		cell(28, from, 8, rows, PILLAR)
		cell(28, from, 1, rows, PILLAR_LIT)
		cell(35, from, 1, rows, PILLAR_SHADE)
	}
	cell(26, 18, 12, 2, PILLAR_LIT)
	cell(26, 20, 12, 1, PILLAR_SHADE)
	return t.url()
}

/**
 * The Sphinx's sandstone, 48 by 36 to tile: the same rock, seams and lit
 * edges the Cave's own rock has drawn without tiles, so its body outside
 * is just as it was.
 */
function rockTile() {
	const t = tile(48, 36)
	t.rect(0, 0, 48, 36, ROCK)
	for (const [x, y, w, h] of [
		[2, 6, 16, 2],
		[16, 8, 6, 2],
		[28, 18, 14, 2],
		[24, 20, 4, 4],
		[6, 28, 10, 2],
	])
		t.rect(x, y, w, h, SEAM)
	for (const [x, y, w, h] of [
		[36, 4, 4, 2],
		[10, 18, 2, 2],
		[40, 30, 2, 2],
	])
		t.rect(x, y, w, h, EDGE)
	return t.url()
}

export const SPHINX_TOMB_TILES: CaveTiles = {
	rock: { asset: rockTile(), width: 48, height: 36 },
	wall: { asset: wallTile(), width: 128, height: 192 },
}

const POLE = '#8a5a32'
const POLE_SHADE = '#5e3a1e'
const BOWL = '#c99b55'
const BOWL_LIT = '#e2bd7a'
const BOWL_SHADE = '#7d5a2a'
const FLAME = '#f2a23a'
const FLAME_HOT = '#ffd36a'

/** How big a torch is, a frame: in cells. */
const TORCH_COLUMNS = 12
const TORCH_ROWS = 26

/**
 * A torch on a pole, stood on the tomb's floor: a brass bowl, its flame
 * flickering in it, two frames side by side, and a glow round it.
 */
export const torch = {
	asset: paintedArt(TORCH_COLUMNS * 2, TORCH_ROWS, (px, y) => {
		const frame = Math.floor(px / TORCH_COLUMNS)
		const x = px - frame * TORCH_COLUMNS
		const row = Math.floor(y)
		const column = Math.floor(x)
		// The bowl, lit along its rim.
		if (row === 9 && column >= 3 && column <= 8) return BOWL_LIT
		if (row === 10 && column >= 3 && column <= 8) return BOWL
		if (row === 11 && column >= 4 && column <= 7) return BOWL_SHADE
		// The pole, its right side in shadow, and its foot.
		if (row === 25 && column >= 3 && column <= 8) return POLE_SHADE
		if (row === 24 && column >= 4 && column <= 7) return POLE
		if (row > 11 && row < 24 && (column === 5 || column === 6))
			return column === 5 ? POLE : POLE_SHADE
		// The flame, licking one way and then the other.
		const lean = frame ? 0.6 : -0.6
		const fx = x - 6 - lean * ((9 - y) / 6)
		const fy = y - 9
		if (fy < 0 && fy > -7) {
			const half = 2.6 * (1 + fy / 7) ** 0.6
			if (Math.abs(fx) < half * 0.5 && fy > -4.5) return FLAME_HOT
			if (Math.abs(fx) < half) return FLAME
		}
		// A glow round it.
		const d = Math.hypot(x - 6, y - 6) / 6
		if (d <= 1) return `${FLAME_HOT}${d > 0.66 ? '14' : '26'}`
		return undefined
	}),
	count: 2,
}

// --- The way out ---------------------------------------------------------

const STONE_LIT = '#f0d293'
const STONE_EDGE = '#e2bd7a'
const STONE = '#c99b55'
const STONE_SEAM = '#a87b3c'
const STONE_SHADE = '#7d5a2a'
const DARK = '#3a2812'
const DARKEST = '#2e2013'

/** How big the way out's doorway is, in cells, and on the screen. */
const EXIT_COLUMNS = 28
const EXIT_ROWS = 36
export const SPHINX_EXIT_WIDTH = EXIT_COLUMNS * 2
export const SPHINX_EXIT_HEIGHT = EXIT_ROWS * 2

/**
 * The way out of the Sphinx, through its rump: a doorway, as its tomb's
 * would be, a flared cornice over a lintel with the winged sun on it, two
 * jambs on their plinths, and the dark of the passage between. Stood just
 * behind the path, so whoever's leaving runs out in front of it. 28 by 36
 * cells.
 */
export const sphinxExit = paintedArt(EXIT_COLUMNS, EXIT_ROWS, (px, py) => {
	const x = Math.floor(px)
	const y = Math.floor(py)
	// The cornice, flaring out over the top, lit along it.
	if (y === 0) return x > 0 && x < 27 ? STONE_LIT : undefined
	if (y === 1) return STONE_EDGE
	if (y === 2) return x === 0 || x === 27 ? STONE_SEAM : STONE
	if (y === 3) return x === 0 || x === 27 ? undefined : STONE_SEAM
	// The lintel, the winged sun carved in the middle of it.
	if (y < 11) {
		if (x < 1 || x > 26) return undefined
		if (y === 10) return STONE_SHADE
		const sun = Math.hypot(x - 13.5, y - 6.5) < 1.9
		if (sun) return y < 6 ? '#e6c24a' : '#c9a23a'
		const wing = Math.abs(x - 13.5) > 2 && Math.abs(x - 13.5) < 10
		if (wing && y === 6) return STONE_SEAM
		if (wing && y === 7 && Math.abs(x - 13.5) < 8) return STONE_SEAM
		if (wing && y === 5 && Math.abs(x - 13.5) < 6) return STONE_EDGE
		return y === 4 ? STONE_EDGE : STONE
	}
	// The jambs, each on a plinth, lit on their left, shaded on their right.
	const plinth = y >= 33
	for (const left of [1, 24]) {
		if (plinth && x >= left - 1 && x <= left + 3)
			return y === 33 ? STONE_EDGE : x === left + 3 ? STONE_SEAM : STONE
		if (x >= left && x <= left + 2)
			return x === left ? STONE_EDGE : x === left + 2 ? STONE_SEAM : STONE
	}
	// The dark of the passage between them, darkest under the lintel.
	if (x > 3 && x < 24) return y < 13 ? DARKEST : DARK
	return undefined
})
