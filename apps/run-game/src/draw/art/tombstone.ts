import { paintedArt } from '../../courses/kit/pixelArt'
import { DEPTH_SLANT, PATH_BACK, PATH_FRONT } from '../../game/constants'

/**
 * The tombstone on Halloween Town's path, for runners to jump: a headstone
 * of cool grey-purple stone with a rounded top, a solid slab seen in the
 * path's own perspective: its face square on, RIP carved in it, a crack
 * down from its shoulder, a little moss; its thickness going back behind
 * it at the slant everything going back is drawn at, its rounded top lit
 * by the blood moon, its far side in shade; and a mound of earth and dead
 * grass round its foot. Drawn a cell to two screen pixels, as the runners
 * are.
 */

const CELL = 2

const STONE = '#7e7a8e'
const LIT = '#a29eb4'
const TOP = '#b4b0c6'
const SIDE = '#5f5b72'
const SHADE = '#4a4659'
const INK = '#2f2c3c'
const MOSS = '#55703f'
const EARTH = '#3d3029'
const EARTH_LIT = '#5a4636'
const GRASS = '#7a7240'

/** Its face: how wide, how tall, and the radius of its rounded top. */
const FACE_WIDTH = 16
const FACE_HEIGHT = 27
const RADIUS = FACE_WIDTH / 2
/**
 * How thick it is, going back, in cells, and how far along it leans that
 * deep, at the slant everything going back is drawn at.
 */
const DEPTH = 4
const SLANT = Math.round((DEPTH * DEPTH_SLANT) / (PATH_BACK + PATH_FRONT))
/** Where its face's top-left is in the picture, room left of it for the mound. */
const FACE_X = 2
const FACE_Y = DEPTH
/** The mound round its foot, how far down past the face's foot it comes. */
const MOUND_BELOW = 2

const COLUMNS = FACE_X + FACE_WIDTH + SLANT + 2
const ROWS = FACE_Y + FACE_HEIGHT + MOUND_BELOW

export const TOMBSTONE_WIDTH = COLUMNS * CELL
export const TOMBSTONE_HEIGHT = ROWS * CELL
/** How far down under its face's foot its picture goes: the mound, in front of it. */
export const TOMBSTONE_SINK = MOUND_BELOW * CELL

/** Whether a cell, `x` across and `y` down its face, is in its face: square, under a round top. */
function inFace(x: number, y: number) {
	if (x < 0 || x >= FACE_WIDTH || y < 0 || y >= FACE_HEIGHT) return false
	if (y >= RADIUS) return true
	const dx = x + 0.5 - RADIUS
	const dy = y + 0.5 - RADIUS
	return dx * dx + dy * dy <= RADIUS * RADIUS
}

/** Letters 3 cells by 5. */
const LETTERS: Record<string, string[]> = {
	R: ['##.', '#.#', '##.', '#.#', '#.#'],
	I: ['###', '.#.', '.#.', '.#.', '###'],
	P: ['##.', '#.#', '##.', '#..', '#..'],
}
/** RIP, carved across its face, where it starts. */
const RIP_X = 2
const RIP_Y = 10

/** Whether a cell of its face is carved: RIP's letters. */
function carved(x: number, y: number) {
	const i = Math.floor((x - RIP_X) / 4)
	const c = x - RIP_X - i * 4
	const r = y - RIP_Y
	if (i < 0 || i > 2 || c > 2 || r < 0 || r > 4) return false
	return LETTERS['RIP'[i]][r][c] === '#'
}

/** Its cracks, and its moss, on its face. */
const CRACK = new Set(
	[
		[10, 2],
		[10, 3],
		[11, 4],
		[11, 5],
		[10, 6],
		[5, 18],
		[5, 19],
		[6, 20],
		[6, 21],
		[7, 22],
	].map(([x, y]) => `${x},${y}`),
)
const MOSS_AT = new Set(
	[
		[1, 4],
		[2, 4],
		[1, 5],
		[1, 20],
		[1, 21],
		[2, 21],
		[1, 22],
		[2, 22],
		[3, 22],
		[1, 23],
		[2, 23],
	].map(([x, y]) => `${x},${y}`),
)

/**
 * How far back through it a cell is, if it's in its thickness: the first
 * layer back, from its face, whose shape covers it. Undefined if none does.
 */
function layer(px: number, py: number) {
	for (let k = 1; k <= DEPTH; k++) {
		const x = Math.floor(px - FACE_X - (k * SLANT) / DEPTH)
		const y = Math.floor(py - FACE_Y + k)
		if (inFace(x, y)) return { k, x, y }
	}
	return undefined
}

/** Its mound, round its foot, seen from a little above: lying across the path. */
function inMound(px: number, py: number) {
	const middle = FACE_X + (FACE_WIDTH + SLANT) / 2
	const across = (px - middle) / ((FACE_WIDTH + SLANT) / 2 + 1.5)
	const foot = FACE_Y + FACE_HEIGHT
	const up = (py - (foot - 1)) / 3
	return across * across + up * up <= 1 && py >= foot - 3
}

export const TOMBSTONE = {
	asset: paintedArt(COLUMNS, ROWS, (px, py) => {
		const x = Math.floor(px)
		const y = Math.floor(py)
		const fx = x - FACE_X
		const fy = y - FACE_Y
		// Its face, square on.
		if (inFace(fx, fy)) {
			// Round its foot, the mound over it.
			if (fy >= FACE_HEIGHT - 2 && inMound(px, py))
				return fy === FACE_HEIGHT - 2 ? GRASS : EARTH_LIT
			if (MOSS_AT.has(`${fx},${fy}`)) return MOSS
			if (CRACK.has(`${fx},${fy}`) || carved(fx, fy)) return INK
			// The lit lower edge of each letter, cut into the stone.
			if (carved(fx, fy - 1)) return LIT
			// Lit round its top and down its left, shaded down its right.
			if (!inFace(fx, fy - 1) || fx === 0) return LIT
			if (fx === FACE_WIDTH - 1) return SIDE
			return STONE
		}
		// Its thickness, going back behind its face: its top lit, as it goes
		// round, its far side down its right in shade.
		const back = layer(px, py)
		if (back && !inMound(px, py)) {
			const onTop = back.y < RADIUS && back.x < FACE_WIDTH - 2
			if (onTop) return back.k === DEPTH ? LIT : TOP
			return back.k === DEPTH ? SHADE : SIDE
		}
		// The mound round its foot: earth, lit on top, dead grass in tufts.
		if (inMound(px, py)) {
			const foot = FACE_Y + FACE_HEIGHT
			if (y <= foot - 2) return x % 4 === 1 ? GRASS : EARTH_LIT
			return y === foot - 1 && x % 5 === 2 ? GRASS : EARTH
		}
		return undefined
	}),
	width: TOMBSTONE_WIDTH,
	height: TOMBSTONE_HEIGHT,
}
