import type { CaveTiles } from '../types'
import { paintedArt, tile } from './pixelArt'

/**
 * The Pyramids' last pyramid, the biggest, run through to the finish: its
 * blocks outside, laid as the other three's are; its passages inside, big
 * dressed blocks in the dark; its gold room, gilded and painted; and
 * what's in it all: its way in, the boulders' hole, scarabs crawling on the
 * walls, the gold room's sarcophagus and its treasure. On the 2 px grid,
 * lit from above.
 */

/** Its blocks, as the other pyramids' (`look.pyramids`): the stone and its mortar. */
const BLOCK = '#d9b779'
const MORTAR = '#a8834a'
const BLOCK_LIT = '#e8cb8e'

/**
 * Its outside, 48 by 40 to tile: courses of blocks 24 by 10, each course's
 * joints halfway along the one under it, just as the other pyramids' faces
 * are, and lined up with theirs.
 */
function blockTile() {
	const t = tile(48, 40)
	t.rect(0, 0, 48, 40, BLOCK)
	for (let y = 0; y < 40; y += 10) {
		t.rect(0, y, 48, 2, MORTAR)
		for (let x = (y / 10) % 2 ? 12 : 0; x < 48; x += 24)
			t.rect(x, y, 2, 10, MORTAR)
	}
	return t.url()
}

/** Inside: big dressed blocks in the dark, the joints darker still. */
const WALL = '#4a3620'
const WALL_JOINT = '#3a2a18'
const WALL_LIT = '#5a4428'

/**
 * Its passages' back wall, 128 by 96 to tile: big blocks, 64 by 32,
 * their joints just showing, a lit edge along each one's top.
 */
function passageTile() {
	const t = tile(128, 96)
	t.rect(0, 0, 128, 96, WALL)
	for (let y = 0; y < 96; y += 32) {
		t.rect(0, y, 128, 2, WALL_JOINT)
		t.rect(0, y + 2, 128, 2, WALL_LIT)
		for (let x = (y / 32) % 2 ? 32 : 0; x < 128; x += 64)
			t.rect(x, y, 2, 32, WALL_JOINT)
	}
	return t.url()
}

/** The gold room's: gilded walls, lapis and carnelian paint, gold leaf catching the light. */
const GILT = '#b8892a'
const GILT_SHADE = '#94691c'
const GILT_LIT = '#f0cf5a'
const LAPIS = '#2f5fa8'
const LAPIS_DARK = '#1f3f75'
const CARNELIAN = '#a8402a'

/**
 * How far down its tile the gold room's painted band starts, in cells:
 * tiles are lined up with the world, so this puts it just under the gold
 * room's ceiling (at about y 40, see `pyramids.ts`). Move the room up or
 * down and this wants moving with it.
 */
const GOLD_BAND_AT = 24

/**
 * The gold room's back wall, 128 by 192 to tile (64 by 96 cells): under
 * its ceiling a painted band, lapis between gold lines, a row of
 * carnelian and gold lozenges along it; under that, gilded panels, each
 * framed in a lit edge and a shadow, from the band down to the floor.
 */
function goldTile() {
	const t = tile(128, 192)
	const cell = (x: number, y: number, w: number, h: number, fill: string) =>
		t.rect(
			x * 2,
			((((GOLD_BAND_AT + y) % 96) + 96) % 96) * 2,
			w * 2,
			h * 2,
			fill,
		)
	t.rect(0, 0, 128, 192, GILT)
	// The band: gold lines either side of the lapis, lozenges along it.
	cell(0, 0, 64, 1, GILT_LIT)
	cell(0, 1, 64, 8, LAPIS)
	cell(0, 9, 64, 1, LAPIS_DARK)
	cell(0, 10, 64, 1, GILT_LIT)
	cell(0, 11, 64, 1, GILT_SHADE)
	for (let x = 2; x < 64; x += 8) {
		cell(x + 1, 3, 2, 4, x % 16 === 2 ? CARNELIAN : GILT_LIT)
		cell(x, 4, 4, 2, x % 16 === 2 ? CARNELIAN : GILT_LIT)
	}
	// Panels down from it, two a tile, each in a frame lit on its top and
	// left, shadowed on its bottom and right.
	for (const left of [3, 35]) {
		cell(left, 15, 26, 1, GILT_LIT)
		cell(left, 15, 1, 66, GILT_LIT)
		cell(left, 80, 26, 1, GILT_SHADE)
		cell(left + 25, 15, 1, 66, GILT_SHADE)
		// A lapis cartouche in each, up near the top.
		cell(left + 9, 22, 8, 14, LAPIS)
		cell(left + 9, 22, 8, 1, GILT_LIT)
		cell(left + 10, 26, 6, 1, GILT_LIT)
		cell(left + 12, 29, 2, 4, GILT_LIT)
	}
	return t.url()
}

const BLOCKS = { asset: blockTile(), width: 48, height: 40 }

/** The last pyramid: its blocks outside and under the path, its passages' walls inside. */
export const GIANT_PYRAMID_TILES: CaveTiles = {
	rock: BLOCKS,
	front: BLOCKS,
	wall: { asset: passageTile(), width: 128, height: 96 },
}

/** Its gold room: the same blocks over it, gilded inside. */
export const GOLD_ROOM_TILES: CaveTiles = {
	rock: BLOCKS,
	front: BLOCKS,
	wall: { asset: goldTile(), width: 128, height: 192 },
}

// --- What's in it --------------------------------------------------------

/** The stone's darker tones, for shadow under things and for the passage's dark. */
const STONE_SHADE = '#7d5a2a'
const DARKEST_GOLD = '#6e4c12'
const PASSAGE_DARK = '#3a2812'
const PASSAGE_DARKEST = '#2e2013'

/** Cells to paint on, then handed over as a picture: `set` and `rect` go over what's there. */
function canvas(columns: number, rows: number) {
	const cells: (string | undefined)[][] = Array.from({ length: rows }, () =>
		Array<string | undefined>(columns).fill(undefined),
	)
	const set = (x: number, y: number, colour: string | undefined) => {
		if (x >= 0 && x < columns && y >= 0 && y < rows) cells[y][x] = colour
	}
	return {
		set,
		get: (x: number, y: number) => cells[y]?.[x],
		rect(x: number, y: number, w: number, h: number, colour: string) {
			for (let dy = 0; dy < h; dy++)
				for (let dx = 0; dx < w; dx++) set(x + dx, y + dy, colour)
		},
		/** Each cell the shape holds, painted by what `paint` says of it. */
		each(paint: (x: number, y: number) => string | undefined) {
			for (let y = 0; y < rows; y++)
				for (let x = 0; x < columns; x++) {
					const colour = paint(x, y)
					if (colour) cells[y][x] = colour
				}
		},
		url: () =>
			paintedArt(columns, rows, (x, y) => cells[Math.floor(y)][Math.floor(x)]),
	}
}

/** How wide a doorway into its face is, in cells, and its jamb, and how deep its lintel and the gable over it are. */
export const DOORWAY_COLUMNS = 32
const JAMB = 7
const LINTEL = 6
const GABLE = 10
/** How far its jamb stands out past the doorway's edge, on the screen. */
export const DOORWAY_JAMB = JAMB * 2

/**
 * A doorway cut into its face, `rows` cells tall, the way in or out: its
 * jamb on the `jamb` side, the face side, a great lintel over it, and over
 * that a gable of two slanted blocks leaning together, as the Great
 * Pyramid's way in has; between, open, the passage's own dark showing,
 * a shadow down the inside of the jamb and under the lintel. Anything
 * `clipped` (in cells, from its top left) is out past the face, sky, and
 * left clear, so it's set into the face, not stood on it.
 */
export function pyramidDoorway(
	rows: number,
	jamb: 'left' | 'right',
	clipped: (x: number, y: number) => boolean,
) {
	const c = canvas(DOORWAY_COLUMNS, rows)
	/** Across from the jamb's side: 0 at its outer edge. */
	const at = (x: number) => (jamb === 'left' ? x : DOORWAY_COLUMNS - 1 - x)
	const opening = GABLE + LINTEL
	c.each((px, y) => {
		const x = at(px)
		// The gable: two slabs, four cells thick, meeting over the opening's
		// middle, their joints along them, a seam at the ridge.
		if (y < GABLE) {
			const ridge = (JAMB + DOORWAY_COLUMNS) / 2
			const top = Math.round(Math.abs(x + 0.5 - ridge) / 2)
			const into = y - top
			if (into < 0 || into > 4 || x < 2) return undefined
			if (Math.abs(x + 0.5 - ridge) < 1) return MORTAR
			return into === 0 ? BLOCK_LIT : into === 4 ? MORTAR : BLOCK
		}
		// The lintel: one great block, lit along its top, shadowed under.
		if (y < opening) {
			if (y === GABLE) return BLOCK_LIT
			if (y === opening - 1) return STONE_SHADE
			if (y === opening - 2) return MORTAR
			return x === DOORWAY_COLUMNS - 1 ? MORTAR : BLOCK
		}
		// The jamb: courses of block, lit on its outer edge, a joint inside.
		if (x < JAMB) {
			if ((y - opening) % 10 === 9) return MORTAR
			if (x === 0) return BLOCK_LIT
			if (x === JAMB - 1) return MORTAR
			return (y - opening) % 10 === 0 ? BLOCK_LIT : BLOCK
		}
		// In the opening, the jamb's shadow down its inside, and the lintel's
		// under it.
		if (x < JAMB + 2 || y < opening + 2) return PASSAGE_DARKEST
		return undefined
	})
	// Out past the face: sky, so clear.
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < DOORWAY_COLUMNS; x++)
			if (clipped(x, y)) c.set(x, y, undefined)
	return c.url()
}

/** How wide a gold room's pillar is, in cells. */
export const PILLAR_COLUMNS = 12

/**
 * A pillar at either end of the gold room, `rows` cells tall, from the
 * floor up to its ceiling: a stepped base, a gilded shaft fluted in lapis,
 * a band of carnelian and lapis near its top, and a flared papyrus
 * capital under the ceiling, lit on its left, shadowed down its right. It
 * stands over where the gilding starts, so the room has a doorway.
 */
export function goldPillar(rows: number) {
	const c = canvas(PILLAR_COLUMNS, rows)
	const capital = 6
	const base = 3
	c.each((x, y) => {
		// Its capital, flaring out to its full width under the ceiling.
		if (y < capital) {
			const half = 3 + Math.round((capital - y) * 0.5)
			if (Math.abs(x + 0.5 - PILLAR_COLUMNS / 2) > half) return undefined
			if (y === 0) return GILT_LIT
			if (y === capital - 1) return GILT_SHADE
			return (x + y) % 3 === 0 ? LAPIS : GILT
		}
		// Its base, a step wider than the shaft.
		if (y >= rows - base) {
			if (x < 1 || x > PILLAR_COLUMNS - 2) return undefined
			if (y === rows - base) return GILT_LIT
			return x === PILLAR_COLUMNS - 2 ? GILT_SHADE : GILT
		}
		// Its shaft, fluted, and banded near its top.
		if (x < 2 || x > PILLAR_COLUMNS - 3) return undefined
		if (y >= capital + 2 && y < capital + 6)
			return y === capital + 3
				? CARNELIAN
				: y === capital + 4
					? LAPIS
					: GILT_LIT
		if (x === 2) return GILT_LIT
		if (x === PILLAR_COLUMNS - 3) return GILT_SHADE
		if (x === 5 || x === 8) return LAPIS_DARK
		return GILT
	})
	return c.url()
}

/** Rock-cut stone round the boulders' hole, lit from the upper left. */
const RING_LIT = '#e2bd7a'
const RING = '#c99b55'
const RING_SHADE = '#a87b3c'
const HOLE_DARK = '#1c1209'

/**
 * Where the boulders come out, at the top of the passage: a round dark
 * hole in its back wall, ringed with cut stone, each block of the ring
 * lit on its upper left and shaded on its lower right, the tunnel's floor
 * just showing at the bottom of the dark.
 */
export const BOULDER_HOLE_COLUMNS = 30
export const BOULDER_HOLE_ROWS = 30
export const boulderHole = paintedArt(
	BOULDER_HOLE_COLUMNS,
	BOULDER_HOLE_ROWS,
	(px, py) => {
		const dx = px - 15
		const dy = py - 15
		const d = Math.hypot(dx, dy)
		if (d > 14.6) return undefined
		if (d < 9.6) {
			// Inside: dark, the floor of the tunnel a little paler under it.
			return dy > 5 && d > 7.2
				? PASSAGE_DARKEST
				: d > 8.8 && dy < 0
					? '#2a1c0e'
					: HOLE_DARK
		}
		// The ring: a dozen blocks, a joint between each, dull at the lower right.
		const turn = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)
		const along = (turn * 12) % 1
		if (along < 0.09 && d < 14) return STONE_SHADE
		const lit = -(dx + dy) / (d * 1.41)
		if (d > 13.4) return lit > 0.2 ? RING : RING_SHADE
		if (d < 10.6) return lit > 0.3 ? RING_SHADE : STONE_SHADE
		return lit > 0.45 ? RING_LIT : lit > -0.3 ? RING : RING_SHADE
	},
)

/** A scarab's shell, its lit shell, its glint and its legs and head. */
const SHELL = '#1f3a2e'
const SHELL_LIT = '#2c5a44'
const GLINT = '#8fd8b4'
const LEG = '#101c16'

/**
 * A scarab, head up, 7 by 7 cells: `k` its head and the split in its
 * shell, `g` its shell, `l` a leg (which ones, `legs` says).
 */
const SCARAB_BODY = [
	'..kkk..',
	'.ggggg.',
	'.ggggg.',
	'.ggkgg.',
	'.ggkgg.',
	'.ggkgg.',
	'..ggg..',
]

/** A scarab's cells, turned to head up, right, down or left (0 to 3), its legs one way or the other. */
function scarabCells(turns: number, legs: 0 | 1) {
	const size = 7
	const grid: string[][] = SCARAB_BODY.map((row) => [...row])
	// Two legs a side, taking turns: the ones that are out at one step are in at the next.
	const rows = legs ? [2, 4] : [3, 5]
	const other = legs ? [3, 5] : [2, 4]
	for (const y of rows) grid[y][0] = 'l'
	for (const y of other) grid[y][6] = 'l'
	let cells = grid
	for (let t = 0; t < turns; t++)
		cells = cells.map((row, y) => row.map((_, x) => cells[size - 1 - x][y]))
	// Lit along whichever shell edge faces up or left, and a glint.
	return cells.map((row, y) =>
		row.map((cell, x) => {
			if (cell === 'g') {
				const up = cells[y - 1]?.[x]
				const left = row[x - 1]
				if (x === 2 && y === 2) return GLINT
				return up !== 'g' && up !== 'k'
					? SHELL_LIT
					: left !== 'g' && left !== 'k'
						? SHELL_LIT
						: SHELL
			}
			return cell === 'k' || cell === 'l' ? LEG : undefined
		}),
	)
}

/**
 * A scarab beetle crawling about on a wall: a strip of `count` frames, each
 * `columns` by `rows` cells, the beetle three cells further round a little
 * loop in each (up, across, down, back), back where it started after the
 * last, head the way it's going, legs taking turns. Small, and not in
 * anyone's way.
 */
export const scarab = (() => {
	const columns = 16
	const rows = 24
	const count = 8
	// Where its top left is, and which way it's heading, round the loop.
	const path: [number, number, number][] = [
		[1, 11, 0],
		[1, 8, 0],
		[1, 5, 1],
		[4, 5, 1],
		[7, 5, 2],
		[7, 8, 2],
		[7, 11, 3],
		[4, 11, 3],
	]
	const frames = path.map(([x, y, turns], i) => ({
		x: x + 1 + (turns % 2 ? 0 : 0),
		y: y + 2,
		cells: scarabCells(turns, (i % 2) as 0 | 1),
	}))
	return {
		columns,
		rows,
		count,
		asset: paintedArt(columns * count, rows, (px, py) => {
			const frame = frames[Math.floor(px / columns)]
			const x = (Math.floor(px) % columns) - frame.x
			const y = Math.floor(py) - frame.y
			return frame.cells[y]?.[x]
		}),
	}
})()

/** The gold room's sarcophagus, stood up on its plinth: gold, its face, its arms crossed. */
export const GOLD_SARCOPHAGUS_COLUMNS = 32
export const GOLD_SARCOPHAGUS_ROWS = 52
export const goldSarcophagus = (() => {
	const c = canvas(GOLD_SARCOPHAGUS_COLUMNS, GOLD_SARCOPHAGUS_ROWS)
	const DARKEST = '#6e4c12'
	// Its outline, left to right at each row, headdress to feet.
	const span = (y: number): [number, number] | undefined => {
		if (y === 0) return [12, 19]
		if (y === 1) return [10, 21]
		if (y === 2) return [9, 22]
		if (y < 16) return [8, 23]
		if (y === 16) return [7, 24]
		if (y < 40) return [6, 25]
		if (y < 43) return [7, 24]
		if (y < 46) return [8, 23]
		return undefined
	}
	// The body: gold, with the light on its left and shade on its right.
	for (let y = 0; y < 46; y++) {
		const s = span(y)
		if (!s) continue
		c.rect(s[0], y, s[1] - s[0] + 1, 1, GILT)
		c.set(s[0], y, GILT_LIT)
		c.set(s[1], y, GILT_SHADE)
		if (y > 26) c.set(s[1] - 1, y, GILT_SHADE)
	}
	// The nemes, striped gold and lapis across its top and down its lappets.
	for (let y = 0; y < 17; y++) {
		const s = span(y)
		if (!s) continue
		for (let x = s[0]; x <= s[1]; x++) {
			const lapis = y % 2 === 1 && y > 0
			if (lapis)
				c.set(x, y, x === s[0] ? LAPIS : x === s[1] ? LAPIS_DARK : LAPIS)
		}
		c.set(s[0], y, y % 2 ? LAPIS : GILT_LIT)
		c.set(s[1], y, y % 2 ? LAPIS_DARK : GILT_SHADE)
	}
	// Gold brow band over the face, lit.
	c.rect(11, 3, 10, 1, GILT_LIT)
	// The face, gold: eyes lined in lapis, nose, mouth.
	c.rect(11, 4, 10, 11, GILT_LIT)
	c.rect(20, 4, 1, 11, GILT)
	c.rect(11, 14, 10, 1, GILT)
	c.rect(12, 6, 3, 1, LAPIS_DARK)
	c.rect(17, 6, 3, 1, LAPIS_DARK)
	c.rect(13, 7, 2, 1, DARKEST)
	c.rect(17, 7, 2, 1, DARKEST)
	c.rect(15, 8, 1, 3, GILT)
	c.rect(16, 9, 1, 2, GILT_SHADE)
	c.rect(14, 12, 4, 1, GILT_SHADE)
	c.rect(15, 13, 2, 1, GILT)
	// The broad collar, rings of gold, lapis and carnelian round its neck.
	c.each((x, y) => {
		if (y < 15 || y > 27) return undefined
		const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 14)
		if (d < 5.5) return y > 15 ? GILT_SHADE : undefined
		if (d > 13) return undefined
		if (d < 7) return GILT_LIT
		if (d < 8.5) return LAPIS
		if (d < 9.5) return GILT
		if (d < 11) return CARNELIAN
		if (d < 12) return LAPIS_DARK
		return GILT_LIT
	})
	// The lappets over it, either side of the face, down to the collar.
	for (let y = 15; y < 22; y++) {
		for (const [from, to] of [
			[7, 10],
			[21, 24],
		])
			for (let x = from; x <= to; x++) c.set(x, y, y % 2 ? LAPIS : GILT)
	}
	// The false beard, braided, hanging off the chin.
	for (let y = 15; y < 22; y++) {
		c.rect(14, y, 4, 1, y % 2 ? LAPIS : GILT_LIT)
		c.set(17, y, y % 2 ? LAPIS_DARK : GILT_SHADE)
	}
	c.rect(13, 21, 6, 1, GILT_SHADE)
	// Its arms crossed over its chest, one over the other, a fist at each shoulder.
	const arm = (rising: boolean, over: string) => {
		for (let x = 7; x <= 24; x++) {
			const t = (x - 7) / 17
			const top = Math.round(28 + (rising ? 1 - t : t) * 6)
			c.set(x, top, GILT_LIT)
			c.set(x, top + 1, over)
			c.set(x, top + 2, over)
			c.set(x, top + 3, GILT_SHADE)
		}
	}
	arm(false, GILT)
	arm(true, GILT)
	// Fists, gripping crook (left) and flail (right).
	c.rect(5, 26, 5, 4, GILT_LIT)
	c.rect(5, 29, 5, 1, GILT)
	c.rect(22, 26, 5, 4, GILT)
	c.rect(22, 26, 5, 1, GILT_LIT)
	c.rect(22, 29, 5, 1, GILT_SHADE)
	// The crook: a shaft of gold and lapis, hooked over at its top.
	for (let y = 21; y < 44; y++) c.rect(3, y, 2, 1, y % 3 ? GILT : LAPIS)
	c.rect(3, 20, 5, 1, GILT_LIT)
	c.rect(6, 21, 2, 2, GILT_SHADE)
	c.rect(3, 21, 1, 22, GILT_LIT)
	// The flail: a handle and three strands of beads hanging from it.
	for (let y = 22; y < 30; y++) c.rect(28, y, 2, 1, y % 3 ? GILT : LAPIS)
	c.rect(27, 21, 4, 1, GILT_LIT)
	for (const x of [26, 28, 30])
		for (let y = 30; y < 40; y += 2) {
			c.set(x, y, y % 4 ? GILT_LIT : LAPIS)
			c.set(x, y + 1, GILT_SHADE)
		}
	// Down its front: bands of gilding, a column of lapis signs.
	for (const y of [37, 41]) c.rect(9, y, 14, 1, GILT_SHADE)
	for (let y = 36; y < 44; y += 2) {
		c.rect(14, y, 4, 1, LAPIS)
		c.rect(15, y + 1, 2, 1, GILT_LIT)
	}
	// Its plinth: stone, in blocks, lit along its top.
	c.rect(3, 46, 26, 1, BLOCK_LIT)
	c.rect(1, 47, 30, 5, BLOCK)
	c.rect(1, 47, 30, 1, BLOCK_LIT)
	c.rect(1, 50, 30, 2, MORTAR)
	c.rect(10, 47, 2, 3, MORTAR)
	c.rect(21, 47, 2, 3, MORTAR)
	c.rect(1, 51, 30, 1, STONE_SHADE)
	return c.url()
})()

/** Hash of two cells, for scattering coins. */
const scatter = (x: number, y: number) =>
	((x * 73 + y * 151 + x * y * 31) >>> 0) % 11

/**
 * Treasure heaped on the gold room's floor: a mound of gold coins, a mask
 * of gold leaning on it, a small chest with its lid thrown back and
 * spilling coins, a jar either side. Along the floor, bottom row.
 */
export const TREASURE_COLUMNS = 40
export const TREASURE_ROWS = 16
export const treasure = (() => {
	const c = canvas(TREASURE_COLUMNS, TREASURE_ROWS)
	const CLAY = '#a8402a'
	const CLAY_SHADE = '#7a2c1c'
	const WOOD = '#8a5a2a'
	const WOOD_DARK = '#5a3a1a'
	// The jars: one at the left, one at the right, banded in gold.
	const jar = (x: number, top: number, wide: number) => {
		const bottom = TREASURE_ROWS
		c.rect(x + 1, top, wide - 2, 1, GILT_SHADE)
		c.rect(x + 1, top + 1, wide - 2, 1, CLAY)
		for (let y = top + 2; y < bottom; y++) {
			const inset = y > bottom - 2 ? 1 : 0
			c.rect(x + inset, y, wide - 2 * inset, 1, CLAY)
			c.set(x + inset, y, '#c9603a')
			c.set(x + wide - 1 - inset, y, CLAY_SHADE)
		}
		c.rect(x, top + 3, wide, 1, GILT)
		c.rect(x, top + 5, wide, 1, GILT_SHADE)
		c.set(x, top + 3, GILT_LIT)
	}
	jar(0, 8, 5)
	// The mound of coins: its top at the middle, each coin two cells, lit above and shaded below.
	const heap = (x: number) =>
		Math.round(15 - 10 * Math.max(0, 1 - Math.abs(x - 14) / 13) ** 0.9)
	for (let x = 3; x < 28; x++)
		for (let y = heap(x); y < TREASURE_ROWS; y++) {
			const r = scatter(x, y)
			c.set(
				x,
				y,
				y === heap(x)
					? GILT_LIT
					: r < 3
						? GILT_LIT
						: r < 5
							? GILT_SHADE
							: r === 5 && y > 11
								? DARKEST_GOLD
								: GILT,
			)
		}
	// The chest, wood with gold bands, lid up behind it, coins to its brim.
	c.rect(22, 3, 12, 6, WOOD_DARK)
	c.rect(22, 3, 12, 1, WOOD)
	c.rect(23, 4, 10, 4, PASSAGE_DARK)
	for (let x = 23; x < 33; x++) c.set(x, 8 - (x % 2), GILT_LIT)
	c.rect(22, 9, 12, 7, WOOD)
	c.rect(22, 9, 12, 1, GILT_LIT)
	c.rect(22, 10, 12, 1, WOOD_DARK)
	c.rect(22, 15, 12, 1, WOOD_DARK)
	c.rect(25, 9, 2, 7, GILT)
	c.rect(30, 9, 2, 7, GILT)
	c.rect(27, 11, 3, 2, GILT_LIT)
	c.set(28, 12, DARKEST_GOLD)
	// Coins spilled over its front edge onto the floor.
	for (const [x, y] of [
		[20, 14],
		[21, 13],
		[24, 15],
		[19, 15],
		[34, 15],
	])
		c.rect(x, y, 2, 1, y % 2 ? GILT_LIT : GILT)
	// The right jar.
	jar(34, 7, 6)
	// The mask, leaning on the mound: gold, striped in lapis.
	c.rect(10, 3, 7, 9, GILT)
	c.rect(11, 3, 5, 1, LAPIS)
	c.rect(9, 5, 2, 7, LAPIS)
	c.rect(16, 5, 2, 7, LAPIS_DARK)
	c.rect(10, 4, 7, 1, GILT_LIT)
	c.rect(11, 5, 5, 7, GILT_LIT)
	c.rect(11, 6, 2, 1, DARKEST_GOLD)
	c.rect(14, 6, 2, 1, DARKEST_GOLD)
	c.rect(13, 7, 1, 2, GILT)
	c.rect(12, 9, 3, 1, GILT_SHADE)
	return c.url()
})()
