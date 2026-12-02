import { DEPTH_SLANT, PATH_BACK, PATH_FRONT } from '../../game/constants'
import { type PixelRect, pixelArt } from './pixelArt'
import { seeded } from './seeded'

/**
 * Haga's own scenery, drawn in code, to go in among its oaks and pines:
 * Swedish birches, lilac bushes, the park's green benches and old lamps,
 * and Ekotemplet, the Echo Temple, Gustav III's open summer dining room on
 * the slope down to Brunnsviken. Drawn at scale 2.
 */

const LEAF = '#7fae4a'
const LEAF_LIT = '#a2c95f'
const LEAF_DARK = '#5a8a36'
const BIRCH = '#eeeae0'
const BIRCH_SHADE = '#c9c3b4'
const BIRCH_MARK = '#2f2b28'

/** A loose clump of leaves round (cx, cy), `r` across, lit from the top left. */
function clump(random: () => number, cx: number, cy: number, r: number) {
	const rects: PixelRect[] = []
	for (let y = -r; y <= r; y++)
		for (let x = -r; x <= r; x++) {
			const d = Math.hypot(x, y * 1.2) / r
			// Ragged at its edge, leaves missing here and there.
			if (d > 1 || (d > 0.7 && random() < 0.45)) continue
			const lit = x + y < -r * 0.4
			const shade = x + y > r * 0.6
			rects.push([
				cx + x,
				cy + y,
				1,
				1,
				lit ? LEAF_LIT : shade ? LEAF_DARK : random() < 0.2 ? LEAF_DARK : LEAF,
			])
		}
	return rects
}

/**
 * A silver birch: a slim white trunk with black marks, a little lean, and
 * airy clumps of light green leaves up it, drooping at their ends. 26 by
 * 60, from its own `seed`.
 */
function birch(seed: number, lean: number) {
	const random = seeded(seed)
	const W = 26
	const H = 60
	const rects: PixelRect[] = []
	const trunkAt = (y: number) => Math.round(12 + (lean * (H - y)) / H)
	// Its trunk, 3 wide at the foot, 2 up top.
	for (let y = 8; y < H; y++) {
		const x = trunkAt(y)
		const w = y > 40 ? 3 : 2
		rects.push([x, y, w, 1, BIRCH])
		rects.push([x + w - 1, y, 1, 1, BIRCH_SHADE])
		// Its black marks, in short dashes across it.
		if (random() < 0.22)
			rects.push([x, y, 1 + Math.round(random()), 1, BIRCH_MARK])
	}
	// Dark at the foot, as old birches go.
	rects.push([trunkAt(H - 1) - 1, H - 3, 5, 3, BIRCH_MARK])
	rects.push([trunkAt(H - 4), H - 6, 2, 2, BIRCH_MARK])
	// Thin branches out to the clumps.
	const clumps: [number, number, number][] = [
		[trunkAt(10), 7, 6],
		[trunkAt(18) - 6, 17, 5],
		[trunkAt(20) + 7, 20, 5],
		[trunkAt(28) - 5, 29, 5],
		[trunkAt(31) + 6, 32, 4],
		[trunkAt(38) - 3, 39, 3],
	]
	for (const [cx, cy] of clumps) {
		const tx = trunkAt(cy + 2)
		const from = Math.min(cx, tx)
		rects.push([from, cy + 2, Math.abs(cx - tx) + 1, 1, BIRCH_MARK])
	}
	for (const [cx, cy, r] of clumps) {
		rects.push(...clump(random, cx, cy, r))
		// Hanging twigs of leaves, a birch's droop.
		for (let i = 0; i < r; i++)
			if (random() < 0.6)
				rects.push([
					cx - r + Math.floor(random() * r * 2),
					cy + r,
					1,
					1 + Math.floor(random() * 3),
					LEAF_DARK,
				])
	}
	return pixelArt(
		W,
		H,
		rects.filter(([x, y]) => x >= 0 && x < W && y >= 0 && y < H),
	)
}

export const birchLeft = birch(311, -2)
export const birchRight = birch(722, 3)

/** A birch that's young yet: a sapling by the path, 26 by 60, mostly trunk. */
export const birchTall = birch(1906, 0)

const LILAC = '#a585c9'
const LILAC_LIT = '#c7aee0'
const LILAC_DARK = '#7f62a6'

/** A lilac bush in flower, syren, in every Swedish park in June. 26 by 18. */
export const lilacBush = (() => {
	const random = seeded(1772)
	const rects: PixelRect[] = [
		...clump(random, 8, 10, 7),
		...clump(random, 17, 9, 8),
		...clump(random, 13, 6, 5),
	]
	// Its cones of flowers, poking up out of it.
	for (const [x, y] of [
		[5, 4],
		[11, 2],
		[16, 3],
		[21, 5],
		[8, 9],
		[19, 10],
		[14, 11],
	]) {
		rects.push([x, y, 2, 1, LILAC_LIT])
		rects.push([x, y + 1, 2, 2, LILAC])
		rects.push([x + 1, y + 2, 1, 1, LILAC_DARK])
	}
	return pixelArt(
		26,
		18,
		rects.filter(([x, y]) => x >= 0 && x < 26 && y >= 0 && y < 18),
	)
})()

const IRON = '#2f4a37'
const IRON_LIT = '#456b50'
const SLAT = '#3f6a48'
const SLAT_LIT = '#5d8c63'

/** A park bench: green slats on dark green cast iron legs and arms. 18 by 10. */
export const parkBench = pixelArt(18, 10, [
	// Its back, two slats.
	[2, 0, 14, 1, SLAT_LIT],
	[2, 1, 14, 1, SLAT],
	[2, 3, 14, 1, SLAT_LIT],
	[2, 4, 14, 1, SLAT],
	// Its seat.
	[1, 6, 16, 1, SLAT_LIT],
	[1, 7, 16, 1, SLAT],
	// Its iron ends: arms curled over, legs down.
	[1, 0, 1, 10, IRON],
	[16, 0, 1, 10, IRON],
	[0, 5, 2, 1, IRON_LIT],
	[16, 5, 2, 1, IRON_LIT],
	[0, 9, 2, 1, IRON],
	[16, 9, 2, 1, IRON],
	[8, 8, 2, 2, IRON],
])

const LAMP_GLASS = '#f6efc8'

/** One of the park's old lamps: a black post, a lantern on top. 7 by 36. */
export const parkLamp = pixelArt(7, 36, [
	// Its lantern.
	[3, 0, 1, 1, BIRCH_MARK],
	[1, 1, 5, 1, BIRCH_MARK],
	[0, 2, 7, 1, BIRCH_MARK],
	[1, 3, 5, 5, LAMP_GLASS],
	[1, 3, 1, 5, BIRCH_MARK],
	[5, 3, 1, 5, BIRCH_MARK],
	[3, 3, 1, 5, '#d8cc9a'],
	[1, 8, 5, 1, BIRCH_MARK],
	[2, 9, 3, 1, BIRCH_MARK],
	// Its post, a collar halfway, and a foot.
	[3, 10, 1, 24, BIRCH_MARK],
	[2, 20, 3, 1, BIRCH_MARK],
	[2, 33, 3, 2, BIRCH_MARK],
	[1, 35, 5, 1, BIRCH_MARK],
])

const TEMPLE = '#f1e3b6'
const TEMPLE_LIT = '#fbf2d4'
const TEMPLE_SHADE = '#d2bf8c'
const TEMPLE_DARK = '#8f7f58'
const DOME = '#6f9e93'
const DOME_LIT = '#8fbcae'
const DOME_DARK = '#4f7a70'

/**
 * Ekotemplet, the Echo Temple: an open half-round of pale yellow columns
 * under a shallow green copper dome, on a step of stone, and the shade
 * inside it. 64 by 50.
 */
export const echoTemple = (() => {
	const W = 64
	const H = 50
	const rects: PixelRect[] = []
	// Its dome, a shallow half ellipse, verdigris, lit from the left.
	for (let y = 0; y < 12; y++) {
		const half = Math.round(26 * Math.sqrt(1 - ((11 - y) / 12) ** 2))
		const from = 32 - half
		rects.push([from, 6 + y, half * 2, 1, DOME])
		rects.push([from, 6 + y, Math.max(1, Math.round(half * 0.5)), 1, DOME_LIT])
		rects.push([32 + half - 3, 6 + y, 3, 1, DOME_DARK])
	}
	// A ball and spike on top.
	rects.push([31, 2, 2, 4, TEMPLE_DARK], [30, 3, 4, 2, TEMPLE_SHADE])
	// Its cornice, all the way round.
	rects.push([4, 18, 56, 2, TEMPLE_LIT], [4, 20, 56, 3, TEMPLE])
	rects.push([4, 23, 56, 1, TEMPLE_SHADE])
	// The shade inside, behind the columns.
	rects.push([6, 24, 52, 21, '#5f5847'])
	rects.push([6, 24, 52, 3, '#4a4438'])
	// Its columns, the middle ones further off and narrower: a half-round.
	for (const [x, w] of [
		[6, 4],
		[15, 3],
		[23, 3],
		[31, 2],
		[38, 3],
		[46, 3],
		[54, 4],
	]) {
		rects.push([x, 24, w, 21, TEMPLE])
		rects.push([x, 24, 1, 21, TEMPLE_LIT])
		rects.push([x + w - 1, 24, 1, 21, TEMPLE_SHADE])
		// Capital and base.
		rects.push([x - 1, 24, w + 2, 1, TEMPLE_LIT])
		rects.push([x - 1, 44, w + 2, 1, TEMPLE_SHADE])
	}
	// Its steps.
	rects.push([2, 45, 60, 2, TEMPLE_SHADE], [2, 45, 60, 1, TEMPLE])
	rects.push([0, 47, 64, 3, TEMPLE_DARK], [0, 47, 64, 1, TEMPLE_SHADE])
	return pixelArt(W, H, rects)
})()

const BRICK = '#c26a4a'
const BRICK_LIT = '#d4805e'
const BRICK_LINE = '#a85638'
const BRICK_SHADE = '#a2553a'
const BRICK_SHADE_LINE = '#8a462f'
const ROOF = '#3a3d42'
const ROOF_LIT = '#55595f'
const ROOF_LINE = '#33363b'
const ROOF_SHADE = '#2a2c30'
const STONE = '#b9b4a8'
const STONE_LIT = '#d2cec4'
const STONE_SHADE = '#9a9588'
const SHUTTER = '#3c4a3e'
const SHUTTER_DARK = '#2a352c'
const IRONWORK = '#e8ecef'
const IRONWORK_SHADE = '#b7bec4'
const IRONWORK_DARK = '#9aa2a9'
const GOLD = '#e0b228'
const GOLD_DARK = '#a87e14'

/**
 * How far along a cell going back across the path leans, as everything
 * going back into the scene does: `DEPTH_SLANT` along for the path's
 * depth up.
 */
const LEAN = DEPTH_SLANT / (PATH_BACK + PATH_FRONT)

/** A point on something solid, in cells: `a` along the path, `h` up, `d` back across it. */
type Point = { a: number; h: number; d: number }
type Paint = string | ((p: Point) => string | undefined)

/**
 * A flat face of something solid: the parallelogram from `at`, along `u`
 * and `v`, painted wherever a cell's middle lands on it. A `paint` that
 * leaves a point undefined cuts it out, for faces of other shapes.
 */
type Face = { at: Point; u: Point; v: Point; paint: Paint }

const point = (a: number, h: number, d: number): Point => ({ a, h, d })

/**
 * Something solid, as its faces, drawn the way the game draws depth: a
 * cell back goes up a cell and along `LEAN`. Rects, a cell tall, with the
 * point (0, 0, 0) at `x0`, `y0` in the picture, `width` by `height`. Faces
 * are painted in order, so a later one goes over an earlier one.
 */
function solid(
	width: number,
	height: number,
	x0: number,
	y0: number,
	faces: Face[],
): PixelRect[] {
	const onScreen = (p: Point) => [p.a + p.d * LEAN, -p.h - p.d]
	const flat = faces.map((face) => {
		const [sx, sy] = onScreen(face.at)
		const [ux, uy] = onScreen(face.u)
		const [vx, vy] = onScreen(face.v)
		return {
			face,
			sx: x0 + sx,
			sy: y0 + sy,
			ux,
			uy,
			vx,
			vy,
			det: ux * vy - uy * vx,
		}
	})
	const colourAt = (x: number, y: number) => {
		let colour: string | undefined
		for (const { face, sx, sy, ux, uy, vx, vy, det } of flat) {
			// Edge on: a line, nothing to paint.
			if (Math.abs(det) < 1e-9) continue
			const dx = x - sx
			const dy = y - sy
			const s = (dx * vy - dy * vx) / det
			const t = (ux * dy - uy * dx) / det
			if (s < -1e-9 || s > 1 + 1e-9 || t < -1e-9 || t > 1 + 1e-9) continue
			const { at, u, v, paint } = face
			const here =
				typeof paint === 'string'
					? paint
					: paint(
							point(
								at.a + s * u.a + t * v.a,
								at.h + s * u.h + t * v.h,
								at.d + s * u.d + t * v.d,
							),
						)
			if (here) colour = here
		}
		return colour
	}
	const rects: PixelRect[] = []
	for (let y = 0; y < height; y++) {
		let from = 0
		let colour: string | undefined
		for (let x = 0; x <= width; x++) {
			const here = x < width ? colourAt(x + 0.5, y + 0.5) : undefined
			if (here !== colour) {
				if (colour) rects.push([from, y, x - from, 1, colour])
				from = x
				colour = here
			}
		}
	}
	return rects
}

/** The faces of a box that show, its front, its right side and its top, from its near bottom left `from` to its far top right `to`. */
function box(
	from: Point,
	to: Point,
	front: Paint,
	side: Paint,
	top: Paint,
): Face[] {
	const wide = to.a - from.a
	const tall = to.h - from.h
	const deep = to.d - from.d
	return [
		{ at: from, u: point(wide, 0, 0), v: point(0, tall, 0), paint: front },
		{
			at: point(to.a, from.h, from.d),
			u: point(0, 0, deep),
			v: point(0, tall, 0),
			paint: side,
		},
		{
			at: point(from.a, to.h, from.d),
			u: point(wide, 0, 0),
			v: point(0, 0, deep),
			paint: top,
		},
	]
}

/** A gatehouse's walls, in cells: how wide, how deep, and how tall over its plinth. */
const HOUSE_WIDTH = 38
const HOUSE_DEPTH = 10
const HOUSE_WALL = 26
const HOUSE_PLINTH = 6
/** How far its eaves stand out from its walls, and how high its roof's ridge is over them. */
const EAVES = 2
const RIDGE = 9
/** Where its picture's point (0, 0, 0) is, its walls' near bottom left corner, in cells. */
const HOUSE_X0 = 6
const HOUSE_Y0 = 53
const HOUSE_SIZE = { width: 65, height: 54 }

/**
 * A gatehouse, solid, going back from the path at its slant: brick-red
 * walls in courses on a stone plinth, an arched shuttered window in its
 * front and a narrower one in its side in shade, a stone pediment under a
 * dark hipped roof, and a brick chimney on its ridge, at its left or its
 * right end.
 */
function gatehouse(chimneyRight: boolean): PixelRect[] {
	const W = HOUSE_WIDTH
	const D = HOUSE_DEPTH
	const wallTop = HOUSE_PLINTH + HOUSE_WALL
	/** How far the roof runs in, from its eaves to its ridge, back and along. */
	const run = D / 2 + EAVES
	const ridgeD = D / 2
	const roofAt = (d: number) =>
		wallTop + (RIDGE * (run - Math.abs(d - ridgeD))) / run
	const course = (h: number) => Math.floor(h - HOUSE_PLINTH) % 4 === 3
	const frontWall = ({ a, h }: Point) => {
		const x = Math.abs(a - W / 2)
		const y = h - HOUSE_PLINTH
		// The arched window, in a frame of darker brick, shuttered green.
		const corner = x > 5 ? 2 : x > 4 ? 1 : 0
		if (x < 6 && y >= 3 && y < 19 - corner)
			return x < 0.6 ? SHUTTER_DARK : SHUTTER
		if (x < 7 && y >= 2 && y < 20 - corner) return BRICK_LINE
		// Its stone cornice under the eaves, and its corner catching the light.
		if (h >= wallTop - 2) return STONE
		if (a < 2) return BRICK_LIT
		return course(h) ? BRICK_LINE : BRICK
	}
	const sideWall = ({ h, d }: Point) => {
		const z = Math.abs(d - D / 2)
		const y = h - HOUSE_PLINTH
		const corner = z > 1.6 ? 1 : 0
		if (z < 2.2 && y >= 5 && y < 17 - corner) return SHUTTER_DARK
		if (z < 3 && y >= 4 && y < 18 - corner) return BRICK_SHADE_LINE
		if (h >= wallTop - 2) return STONE_SHADE
		return course(h) ? BRICK_SHADE_LINE : BRICK_SHADE
	}
	const chimney = chimneyRight ? W - 11 : 7
	return solid(HOUSE_SIZE.width, HOUSE_SIZE.height, HOUSE_X0, HOUSE_Y0, [
		// Its stone plinth, a little wider and deeper than its walls.
		...box(
			point(-1, 0, -1),
			point(W + 1, HOUSE_PLINTH, D + 1),
			({ h }) => (h > HOUSE_PLINTH - 1 ? STONE_LIT : STONE),
			STONE_SHADE,
			STONE_LIT,
		),
		// Its walls.
		...box(
			point(0, HOUSE_PLINTH, 0),
			point(W, wallTop, D),
			frontWall,
			sideWall,
			ROOF_SHADE,
		),
		// Its roof's right end, sloping up from its eaves to its ridge, in shade.
		{
			at: point(W + EAVES, wallTop, -EAVES),
			u: point(0, 0, D + EAVES * 2),
			v: point(-run, RIDGE, 0),
			paint: ({ a, d }) => {
				const inset = W + EAVES - a
				return d >= inset - EAVES && d <= D + EAVES - inset
					? ROOF_SHADE
					: undefined
			},
		},
		// Its front slope, lit along its ridge, in courses of slate.
		{
			at: point(-EAVES, wallTop, -EAVES),
			u: point(W + EAVES * 2, 0, 0),
			v: point(0, RIDGE, run),
			paint: ({ a, h, d }) => {
				const inset = d + EAVES
				if (a < inset - EAVES || a > W + EAVES - inset) return undefined
				if (h > wallTop + RIDGE - 1.2) return ROOF_LIT
				if (h < wallTop + 0.8) return ROOF_SHADE
				return Math.floor(h - wallTop) % 3 === 2 ? ROOF_LINE : ROOF
			},
		},
		// Its pediment, out over the eaves: lighter brick in a stone frame.
		{
			at: point(W / 2 - 11, wallTop, -EAVES),
			u: point(22, 0, 0),
			v: point(0, 7, 0),
			paint: ({ a, h }) => {
				const reach = 11 * (1 - (h - wallTop) / 7)
				const x = Math.abs(a - W / 2)
				if (x > reach) return undefined
				return h < wallTop + 1 || x > reach - 1.6 ? STONE : BRICK_LIT
			},
		},
		// Its chimney, up through the ridge, in brick, only where it's above the roof.
		...box(
			point(chimney, wallTop, ridgeD - 1.5),
			point(chimney + 4, wallTop + RIDGE + 5, ridgeD + 1.5),
			({ h, d }) =>
				h < roofAt(d) ? undefined : h > wallTop + RIDGE + 4 ? BRICK_LIT : BRICK,
			({ h, d }) => (h < roofAt(d) ? undefined : BRICK_SHADE),
			ROOF_SHADE,
		),
	])
}

/**
 * Haga's gatehouses, either side of the way in, solid, going back from the
 * path at its slant: brick-red, a pediment, a shuttered arched window,
 * under a hipped slate roof, big enough to stand by a gate the bus fits
 * through. One with its chimney at its left end, one at its right. Drawn
 * a pixel a cell, for scale 2.
 */
export const HAGA_GATEHOUSE = {
	left: pixelArt(HOUSE_SIZE.width, HOUSE_SIZE.height, gatehouse(false)),
	right: pixelArt(HOUSE_SIZE.width, HOUSE_SIZE.height, gatehouse(true)),
	/** How wide its picture is, in px. */
	width: HOUSE_SIZE.width * 2,
	/** How far in from its picture's left its plinth's near corners are, in px: its picture's foot. */
	nearLeft: (HOUSE_X0 - 1 - LEAN) * 2,
	nearRight: (HOUSE_X0 + HOUSE_WIDTH + 1 - LEAN) * 2,
	/** How far back it goes, plinth and all, in px. */
	depth: (HOUSE_DEPTH + 2) * 2,
}

/**
 * How Haga's gateway goes back across the path, in cells: its far post this
 * far along from its near one, and this far up, as everything going back
 * across the path is (`DEPTH_SLANT` px along for `PATH_BACK + PATH_FRONT`
 * up).
 */
const GATE_SLANT = 28
const GATE_DEPTH = 18
/** Its posts: how tall, to where the arch springs, how thick, and how deep. Tall enough for the bus. */
const POST_HEIGHT = 80
const POST = 4
const POST_DEPTH = 3
/** How tall a post's stone plinth is. */
const POST_PLINTH = 10
/** How far in from its picture's left a post's front stands, in cells, its plinth going out past it. */
const POST_X0 = 3
/** How much higher the arch is in its middle than where it springs from the posts. */
const ARCH_RISE = 8
/** A gate leaf, swung open along the path's edge: how long and how tall. */
const LEAF_LENGTH = 16
const LEAF_HEIGHT = 20

/**
 * A white wrought-iron post, square, on a stone plinth, a gold ball on top,
 * solid, its side going back at the path's slant: its plinth's front at
 * `bottom`.
 */
function gatePost(width: number, bottom: number): PixelRect[] {
	const ring = ({ h }: Point) =>
		[0.25, 0.5, 0.75].some(
			(t) =>
				Math.abs(h - (POST_HEIGHT - (POST_HEIGHT - POST_PLINTH) * t)) < 0.5,
		)
	const rects = solid(width, bottom, POST_X0, bottom - 1, [
		// Its plinth.
		...box(
			point(-1, 0, -1),
			point(POST + 1, POST_PLINTH, POST_DEPTH + 1),
			({ h }) => (h > POST_PLINTH - 1 ? STONE_LIT : STONE),
			STONE_SHADE,
			STONE_LIT,
		),
		// The post, ringed every so often.
		...box(
			point(0, POST_PLINTH, 0),
			point(POST, POST_HEIGHT, POST_DEPTH),
			(p) => (ring(p) ? IRONWORK_SHADE : IRONWORK),
			(p) => (ring(p) ? IRONWORK_DARK : IRONWORK_SHADE),
			IRONWORK,
		),
	])
	// Its gold ball, on the middle of its top.
	const x = Math.round(POST_X0 + POST / 2 + (LEAN * POST_DEPTH) / 2)
	const y = Math.round(bottom - 1 - POST_HEIGHT - POST_DEPTH / 2)
	rects.push(
		[x - 1, y - 3, 2, 1, GOLD],
		[x - 2, y - 2, 4, 2, GOLD],
		[x, y - 2, 2, 2, GOLD_DARK],
	)
	return rects
}

/** A gate leaf, swung open flat along the path's edge from a post at `x`, foot at `bottom`. */
function gateLeaf(x: number, bottom: number): PixelRect[] {
	const top = bottom - LEAF_HEIGHT
	const rects: PixelRect[] = [
		[x, top, LEAF_LENGTH, 1, IRONWORK],
		[x, top + 5, LEAF_LENGTH, 1, IRONWORK_SHADE],
		[x, bottom - 2, LEAF_LENGTH, 1, IRONWORK],
		[x + LEAF_LENGTH - 1, top, 1, LEAF_HEIGHT - 1, IRONWORK],
	]
	for (let bx = x; bx < x + LEAF_LENGTH; bx += 2) {
		rects.push([bx, top + 1, 1, LEAF_HEIGHT - 3, IRONWORK])
		// Spear points along its top.
		rects.push([bx, top - 1, 1, 1, IRONWORK_SHADE])
	}
	return rects
}

/**
 * Haga's gate, the way in off the road near the start, going back across
 * the path, the bus and all through it: in two pictures, as a gateway is.
 * `front`, over whoever's going through: its near post and the arch of white scrollwork
 * going back from it over the path to the far post, the gold crown and
 * Gustav III's monogram at its top. `back`, behind the path: the far post,
 * its gate leaf swung open along the path's back edge, and a barrel of
 * flowers. Its posts are square and solid, going back at the path's slant,
 * each one's front's middle `post` px in from its picture's left.
 */
export const HAGA_GATE = (() => {
	const middle = POST_X0 + POST / 2
	/** Where on a post its top's middle is, along from its front's middle and up from its foot. */
	const topAlong = Math.round((LEAN * POST_DEPTH) / 2)
	const topUp = POST_HEIGHT + 1 + Math.round(POST_DEPTH / 2)
	/** Where a gate leaf hangs from its post's side, along, and up from the picture's foot. */
	const leafX = POST_X0 + POST + topAlong
	const leafUp = 1 + Math.round(POST_DEPTH / 2)
	const fw = middle + topAlong + GATE_SLANT + 2
	const fh = POST_HEIGHT + GATE_DEPTH / 2 + ARCH_RISE + 26
	// Its near gate leaf's behind the near gatehouse, so it's left out.
	const front: PixelRect[] = gatePost(fw, fh)
	// The arch: two curves of scrollwork going back across the path from
	// one post's top to the other's, rising as they go over it, with
	// curls between them.
	const springs = fh - topUp
	const steps = GATE_SLANT * 3
	for (let i = 0; i <= steps; i++) {
		const t = i / steps
		const x = Math.round(middle + topAlong + t * GATE_SLANT)
		const y = Math.round(
			springs - t * GATE_DEPTH - ARCH_RISE * Math.sin(Math.PI * t),
		)
		front.push([x - 1, y - 1, 2, 2, IRONWORK], [x - 1, y - 6, 2, 2, IRONWORK])
		if (i % 6 === 0) front.push([x - 1, y - 4, 2, 3, IRONWORK_SHADE])
		else if (i % 6 === 3) front.push([x, y - 3, 1, 1, IRONWORK_SHADE])
	}
	// The crown, and the monogram's medallion under it, at the arch's top.
	const cx = middle + topAlong + GATE_SLANT / 2
	const cy = Math.round(springs - GATE_DEPTH / 2 - ARCH_RISE) - 7
	const crown: PixelRect[] = [
		[0, 0, 8, 1, GOLD],
		[0, 1, 1, 2, GOLD],
		[3, 1, 2, 2, GOLD],
		[7, 1, 1, 2, GOLD],
		[0, 3, 8, 2, GOLD],
		[0, 4, 8, 1, GOLD_DARK],
		[1, 6, 6, 1, GOLD],
		[0, 7, 8, 4, GOLD],
		[1, 11, 6, 1, GOLD],
		[2, 8, 4, 2, '#2c3c56'],
	]
	for (const [x, y, w, h, c] of crown)
		front.push([x + cx - 4, y + cy - 11, w, h, c])

	const bx = leafX + LEAF_LENGTH + 1
	const bw = bx + 7
	const bh = POST_HEIGHT + 8
	const back: PixelRect[] = [
		...gateLeaf(leafX, bh - leafUp),
		...gatePost(bw, bh),
	]
	// A barrel of flowers, inside the gate, along the leaf's foot.
	const foot = bh - leafUp
	back.push([bx, foot - 6, 5, 6, '#7a5a3a'], [bx, foot - 4, 5, 1, '#4e3a26'])
	back.push([bx + 4, foot - 6, 1, 6, '#5e4530'])
	back.push(
		[bx - 1, foot - 10, 7, 4, LEAF_DARK],
		[bx, foot - 11, 2, 2, LEAF],
		[bx + 2, foot - 10, 2, 1, '#f3f0f5'],
		[bx + 4, foot - 11, 1, 1, LILAC],
	)
	return {
		front: pixelArt(fw, fh, front),
		back: pixelArt(bw, bh, back),
		frontWidth: fw * 2,
		backWidth: bw * 2,
		/** How far in from each picture's left its post's front's middle is, in px. */
		post: middle * 2,
		/** How far along the far post is from the near one, in px. */
		across: GATE_SLANT * 2,
	}
})()

const WATER = '#5aa3c8'
const WATER_LIT = '#9fd6ec'
const WATER_DARK = '#4686ad'
/** The far bank's trees, upside down in the water: the backdrop's hills' green. */
const REFLECTION = '#53836a'
const GRASS_DARK = '#61864a'
const BANK = '#8a7a52'
const REED = '#6f8f3a'
const REED_LIT = '#9ab45a'
const REED_DARK = '#557030'
const CATTAIL = '#6b4528'
const LILY_PAD = '#5f8f3f'
const PLANK = '#b08455'
const PLANK_LIT = '#c99c68'
const PLANK_DARK = '#7d5a36'
const POST_WOOD = '#5e4128'
const HULL = '#b84a3c'
const HULL_LIT = '#d46a55'
const HULL_DARK = '#8a3229'

/**
 * Brunnsviken, the bay at the foot of Haga, glimpsed past the trees on the
 * run-in: a stretch of water lying in the grass, the far bank's trees
 * reflected along its far edge, a wooden jetty going out into it, leaning
 * back as everything going back into the scene does, a red rowing boat
 * tied up beside it, and reeds along the near bank. 300 by 40.
 */
export const brunnsviken = (() => {
	const W = 300
	const H = 40
	const random = seeded(4550)
	const rects: PixelRect[] = []
	/** The water's far and near rows, and where each row's edges are. */
	const far = 6
	const near = 34
	const middle = (far + near + 1) / 2
	const half = (near - far + 1) / 2
	const edges: [number, number][] = []
	for (let y = far; y <= near; y++) {
		const t = Math.abs(y + 0.5 - middle) / half
		// Flat along its banks, rounded at its ends, narrower further off.
		const width =
			142 * (1 - t ** 6) ** (1 / 6) * (0.86 + (0.14 * (y - far)) / (near - far))
		const centre = 150 + (middle - y) * 0.6
		const left = Math.round(centre - width + random() * 3)
		const right = Math.round(centre + width - random() * 3)
		edges[y] = [left, right]
		// The bank's darker grass at each end of the row.
		rects.push([left - 1, y, 1, 1, GRASS_DARK], [right, y, 1, 1, GRASS_DARK])
		const colour = y > near - 4 ? WATER_DARK : WATER
		rects.push([left, y, right - left, 1, colour])
	}
	// The far bank's edge, and its trees reflected under it, in bumps,
	// from wherever the bank is above each column.
	const [farLeft, farRight] = edges[far]
	rects.push([farLeft, far - 1, farRight - farLeft, 1, GRASS_DARK])
	const bankAbove = (x: number) => {
		for (let y = far; y <= near; y++)
			if (x >= edges[y][0] && x < edges[y][1]) return y
		return near + 1
	}
	for (let x = edges[middle | 0][0]; x < edges[middle | 0][1]; x++) {
		const from = bankAbove(x)
		const deep = Math.round(2.5 + 1.5 * Math.sin(x * 0.23) + Math.sin(x * 0.07))
		if (from > far) rects.push([x, from - 1, 1, 1, GRASS_DARK])
		for (let y = from; y < from + deep && y < near - 6; y++)
			rects.push([x, y, 1, 1, REFLECTION])
	}
	// A line of sky shining under the reflection, broken.
	for (
		let x = farLeft + 4;
		x < farRight - 4;
		x += 6 + Math.floor(random() * 10)
	)
		rects.push([x, far + 5, 3 + Math.floor(random() * 6), 1, WATER_LIT])
	// Glints on the water.
	for (let i = 0; i < 30; i++) {
		const y = far + 8 + Math.floor(random() * (near - far - 10))
		const [l, r] = edges[y]
		const length = 3 + Math.floor(random() * 7)
		const x = l + 3 + Math.floor(random() * (r - l - length - 6))
		rects.push([x, y, length, 1, WATER_LIT])
	}
	// Lily pads near the bank.
	for (const [x, y] of [
		[52, 30],
		[60, 32],
		[205, 31],
		[214, 29],
	])
		rects.push([x, y, 3, 1, LILY_PAD], [x, y, 1, 1, REED_LIT])
	// The near bank: a strip of bare earth along the water's edge.
	const [nearLeft, nearRight] = edges[near]
	rects.push([nearLeft, near + 1, nearRight - nearLeft, 1, BANK])
	for (let x = nearLeft; x < nearRight; x += 2 + Math.floor(random() * 5))
		rects.push([x, near + 2, 1 + Math.floor(random() * 3), 1, GRASS_DARK])

	// The rowing boat, tied up to the left of the jetty, its far side and
	// inside showing, and its ripple.
	const by = 22
	const bx = 112 + Math.round((near + 2 - by) * 1.5) - 18
	rects.push(
		[bx + 1, by, 12, 1, HULL_LIT],
		[bx, by + 1, 14, 1, PLANK],
		[bx + 6, by + 1, 2, 1, PLANK_DARK],
		[bx, by + 2, 14, 1, HULL_LIT],
		[bx + 1, by + 3, 12, 1, HULL],
		[bx + 3, by + 4, 8, 1, HULL_DARK],
		[bx + 1, by + 5, 12, 1, WATER_DARK],
	)
	// The jetty, from the near bank out into the water, leaning right as
	// it goes back: its deck in planks across it, the side facing us under
	// its right edge, legs down into the water, and its shadow beside it.
	const jetty = 112
	const top = 16
	const across = 10
	const leftOf = (y: number) => jetty + Math.round((near + 2 - y) * 1.5)
	for (let y = top; y <= near + 2; y++) {
		const left = leftOf(y)
		const right = left + across
		rects.push([right + 3, y, 3, 1, WATER_DARK])
		rects.push([right, y, 3, 1, PLANK_DARK])
		rects.push([
			left,
			y,
			across,
			1,
			(y - top) % 3 === 2
				? PLANK_DARK
				: (y - top) % 3 === 0
					? PLANK_LIT
					: PLANK,
		])
	}
	for (let y = top + 3; y < near - 2; y += 6) {
		const leg = leftOf(y) + across + 1
		rects.push([leg, y + 1, 2, 3, POST_WOOD], [leg - 1, y + 4, 4, 1, WATER_LIT])
	}
	// Mooring posts at its far end, and the boat's rope to one.
	for (const x of [leftOf(top), leftOf(top) + across - 2])
		rects.push([x, top - 3, 2, 3, POST_WOOD], [x, top - 3, 2, 1, PLANK_DARK])
	rects.push(
		[bx + 13, by, 3, 1, BANK],
		[bx + 15, by - 1, leftOf(by) - bx - 15, 1, BANK],
	)

	// Reeds in clumps along the near bank and at the water's ends, some
	// with a cattail's brown head.
	const reeds = (cx: number, base: number, count: number, tall: number) => {
		for (let i = 0; i < count; i++) {
			const x = cx + Math.round((random() - 0.5) * count * 1.6)
			const height = 3 + Math.floor(random() * tall)
			rects.push([
				x,
				base - height,
				1,
				height,
				random() < 0.4 ? REED_DARK : REED,
			])
			rects.push([x, base - height, 1, 1, REED_LIT])
			if (random() < 0.3) rects.push([x, base - height - 2, 1, 2, CATTAIL])
		}
	}
	for (const [cx, count] of [
		[nearLeft + 2, 6],
		[nearLeft + 16, 8],
		[70, 5],
		[175, 7],
		[nearRight - 20, 8],
		[nearRight - 4, 6],
	])
		reeds(cx, H - 1, count, 7)
	reeds(edges[20][0] + 1, 22, 5, 4)
	reeds(edges[16][1] - 2, 18, 5, 4)
	return pixelArt(
		W,
		H,
		rects.filter(([x, y]) => x >= 0 && x < W && y >= 0 && y < H),
	)
})()

const BRONZE = '#4b4e4d'
const BRONZE_LIT = '#6c706e'
const BRONZE_DARK = '#2f3231'
const HORN = '#858a86'
const SHADOW = '#61864a'

/** A buffalo's outline, facing left: each row's runs of cells, `[from, to]`, the far legs' `[from, to, true]`. */
type BuffaloRows = [number, number, boolean?][][]

/** Its legs: each `[from, to, far]`, the near ones 3 wide, from `top` down, hooves a cell wider. */
function legs(top: number, runs: [number, number, boolean?][]): BuffaloRows {
	return [
		...Array.from({ length: 22 - top + 1 }, () => runs),
		runs.map(([from, to, isFar]) => [from - 1, to, isFar]),
	]
}

/**
 * Stood head up, as the one nearest the path at Haga is: a big low
 * forehead pushed forward, a dip behind it, a shoulder over it, its back
 * level to a round rump, its tail hanging. 34 by 24.
 */
const STANDING: BuffaloRows = [
	[[10, 15]],
	[[8, 18]],
	[[7, 27]],
	[[6, 31]],
	[
		[3, 6],
		[8, 32],
	],
	[[2, 32]],
	[
		[2, 32],
		[33, 33],
	],
	...Array.from({ length: 2 }, (): [number, number][] => [
		[1, 32],
		[33, 33],
	]),
	...Array.from({ length: 4 }, (): [number, number][] => [
		[0, 32],
		[33, 33],
	]),
	[
		[0, 5],
		[7, 33],
	],
	[
		[0, 4],
		[8, 31],
	],
	[
		[1, 4],
		[9, 30],
	],
	[
		[9, 24],
		[25, 28],
		[29, 31, true],
	],
	...legs(17, [
		[9, 11],
		[13, 15, true],
		[25, 27],
		[29, 31, true],
	]),
]

/**
 * Grazing, head down to the grass, as the other one is: its back level, its
 * neck going down in front, and its long horn sweeping out and up off the
 * top of its head. 36 by 24.
 */
const GRAZING: BuffaloRows = [
	[[11, 17]],
	[[9, 30]],
	[[7, 33]],
	[[6, 34]],
	...Array.from({ length: 5 }, (): [number, number][] => [
		[6, 34],
		[35, 35],
	]),
	[
		[5, 34],
		[35, 35],
	],
	[
		[5, 34],
		[35, 35],
	],
	[
		[4, 34],
		[35, 35],
	],
	[[3, 33]],
	[[2, 32]],
	[[2, 31]],
	[
		[2, 9],
		[11, 30],
	],
	[
		[2, 9],
		[11, 29],
	],
	[
		[3, 8],
		[11, 13],
		[15, 17, true],
		[26, 28],
		[30, 32, true],
	],
	...Array.from({ length: 3 }, (): [number, number, boolean?][] => [
		[3, 8],
		[11, 13],
		[15, 17, true],
		[26, 28],
		[30, 32, true],
	]),
	[
		[3, 7],
		[11, 13],
		[15, 17, true],
		[26, 28],
		[30, 32, true],
	],
	[
		[4, 6],
		[11, 13],
		[15, 17, true],
		[26, 28],
		[30, 32, true],
	],
	[
		[10, 13],
		[14, 17, true],
		[25, 28],
		[29, 32, true],
	],
]

/** The grazer's horn, out from the top of its head and up, curling in at its tip. */
const GRAZING_HORN: [number, number][] = [
	[4, 11],
	[5, 11],
	[3, 10],
	[4, 10],
	[2, 9],
	[3, 9],
	[2, 8],
	[1, 7],
	[1, 6],
	[1, 5],
	[2, 4],
	[3, 3],
]

/**
 * Haga's buffalo statues, out on the lawn: a pair of them in dark,
 * roughly worked bronze, stood straight on the grass, no plinth. One
 * grazing on the left, facing right, its head down and its long horn up;
 * the other facing it, head up. Lit along their tops, in shade underneath
 * and on their right, their far legs darker, a lump catching the light
 * here and there, each with its shadow on the grass. 76 by 25.
 */
export const buffaloStatues = (() => {
	const W = 76
	const H = 25
	const random = seeded(2025)
	const solid = new Map<string, boolean>()
	const key = (x: number, y: number) => `${x},${y}`
	/** A buffalo's outline, `x0` in, turned to face right if `right`, `width` wide. */
	const place = (
		rows: BuffaloRows,
		x0: number,
		width: number,
		right: boolean,
	) => {
		const at = (x: number) => (right ? x0 + width - 1 - x : x0 + x)
		rows.forEach((runs, y) => {
			for (const [from, to, isFar] of runs)
				for (let x = from; x <= to; x++) solid.set(key(at(x), y), !!isFar)
		})
		return at
	}
	const grazer = place(GRAZING, 0, 36, true)
	const stander = place(STANDING, 42, 34, false)

	const has = (x: number, y: number) => solid.has(key(x, y))
	const rects: PixelRect[] = [
		// Their shadows on the grass.
		[2, H - 1, 32, 1, SHADOW],
		[44, H - 1, 31, 1, SHADOW],
	]
	for (const [k, isFar] of solid) {
		const [x, y] = k.split(',').map(Number)
		const lump = random()
		const colour = isFar
			? BRONZE_DARK
			: !has(x, y - 1)
				? BRONZE_LIT
				: !has(x, y + 1) || !has(x + 1, y) || y > 16
					? BRONZE_DARK
					: lump < 0.07 && y < 10
						? BRONZE_LIT
						: lump > 0.94
							? BRONZE_DARK
							: BRONZE
		rects.push([x, y, 1, 1, colour])
	}
	for (const [x, y] of GRAZING_HORN) rects.push([grazer(x), y, 1, 1, HORN])
	// Their eyes, and the standing one's nostril and the stub of its horn.
	rects.push([grazer(6), 16, 1, 1, '#1f2120'])
	rects.push([stander(3), 7, 1, 1, '#1f2120'])
	rects.push([stander(0), 13, 1, 1, '#1f2120'])
	rects.push([stander(4), 4, 2, 1, HORN], [stander(4), 3, 1, 1, HORN])
	return pixelArt(W, H, rects)
})()

const TARTAN = '#bf3d36'
const TARTAN_DARK = '#8c2a27'
const TARTAN_LINE = '#ecdcc0'
const TARTAN_EDGE = '#6e211f'
const WICKER = '#c08e50'
const WICKER_LIT = '#d9ad6c'
const WICKER_DARK = '#8f6436'
const BUN = '#c4834a'
const BUN_DARK = '#8a5530'
const THERMOS = '#2f6b4f'
const THERMOS_LIT = '#4b8f6c'
const STEEL = '#cfd3d6'

/**
 * A picnic on the grass: a red tartan blanket spread out flat, going back
 * across the grass and leaning right as it goes, as everything going back
 * does, its fringe along its near edge; a wicker basket on it, and fika
 * out of it, a kanelbulle and a green thermos with its steel cup. 31 by 14.
 */
export const picnicBlanket = (() => {
	const W = 31
	const H = 14
	const rects: PixelRect[] = []
	/** The blanket's rows, back to front, and each row's left edge. */
	const back = 7
	const front = 12
	const across = 22
	const leftOf = (y: number) => 1 + Math.round((front - y) * 1.5)
	for (let y = back; y <= front; y++) {
		const left = leftOf(y)
		// Its stripes going back: a dark one across it every other row.
		rects.push([
			left,
			y,
			across,
			1,
			(y - back) % 3 === 1 ? TARTAN_DARK : TARTAN,
		])
		// Its stripes going along, leaning with it, a cream thread in each.
		for (let s = 3; s < across; s += 6) {
			rects.push([left + s, y, 2, 1, TARTAN_DARK])
			if ((y - back) % 3 === 1) rects.push([left + s, y, 1, 1, TARTAN_LINE])
		}
	}
	// Its near edge, the cloth's thickness, and its fringe under it.
	rects.push([leftOf(front), front + 1, across, 1, TARTAN_EDGE])
	for (let x = leftOf(front); x < leftOf(front) + across; x += 2)
		rects.push([x, front + 1, 1, 1, TARTAN_LINE])

	// The basket, at the back on the left: its lid lit, its weave, and
	// its handle up over it.
	const bx = 6
	rects.push(
		[bx, 4, 8, 1, WICKER_LIT],
		[bx, 5, 8, 4, WICKER],
		[bx + 7, 5, 1, 4, WICKER_DARK],
		[bx, 9, 8, 1, WICKER_DARK],
		[bx + 1, 1, 6, 1, WICKER_DARK],
		[bx, 2, 1, 2, WICKER_DARK],
		[bx + 7, 2, 1, 2, WICKER_DARK],
	)
	for (let x = bx + 1; x < bx + 7; x += 2)
		rects.push([x, 6, 1, 1, WICKER_DARK], [x + 1, 7, 1, 1, WICKER_DARK])
	// The thermos, at the back on the right, and its cup beside it.
	rects.push(
		[22, 3, 3, 1, STEEL],
		[22, 4, 3, 5, THERMOS],
		[22, 4, 1, 5, THERMOS_LIT],
		[22, 9, 3, 1, TARTAN_EDGE],
		[26, 7, 2, 2, STEEL],
		[27, 7, 1, 2, '#a3a9ad'],
	)
	// A kanelbulle, in front, its swirl and its pearl sugar.
	rects.push(
		[14, 9, 4, 1, BUN],
		[13, 10, 6, 1, BUN],
		[14, 11, 4, 1, BUN_DARK],
		[15, 9, 2, 1, BUN_DARK],
		[14, 10, 1, 1, '#f6f1e4'],
		[17, 9, 1, 1, '#f6f1e4'],
	)
	return pixelArt(W, H, rects)
})()

const TAPE_RED = '#d8342c'
const TAPE_RED_DARK = '#a8281f'
const TAPE_WHITE = '#f6f7f8'
const VEST = '#e4dc2c'
const VEST_LIT = '#f2ec6a'
const VEST_SHADE = '#b8ae1c'
const REFLECTIVE = '#dfe3e6'
const SCANNER = '#2b2b30'
const SCANNER_LIGHT = '#e8402c'
const SHOE = '#2b2722'
const PALE = '#f2c7a5'
const PALE_SHADE = '#d9a885'
const TAN = '#d9a07a'
const TAN_SHADE = '#b8825e'
const BROWN = '#9a6a48'
const BROWN_SHADE = '#7c5236'

/** How many frames the finish funnel's strip has: its crowd clapping. */
export const FUNNEL_FRAMES = 2
/** How wide one frame of the finish funnel is, in cells, and how tall. */
const FUNNEL_W = 92
const FUNNEL_H = 32

/**
 * A stake of the funnel, `foot` its bottom row: white, banded red, its cap
 * red.
 */
function stake(x: number, foot: number): PixelRect[] {
	return [
		[x, foot - 9, 1, 10, TAPE_WHITE],
		[x, foot - 9, 1, 1, TAPE_RED],
		[x, foot - 6, 1, 2, TAPE_RED],
		[x, foot - 2, 1, 2, TAPE_RED_DARK],
	]
}

/**
 * The tape from one stake to the next, a cell high near their tops, red
 * and white by turns; and its stakes.
 */
function funnelLine(stakes: [x: number, foot: number][]): PixelRect[] {
	const rects: PixelRect[] = []
	for (let i = 1; i < stakes.length; i++) {
		const [xa, fa] = stakes[i - 1]
		const [xb, fb] = stakes[i]
		for (let x = xa + 1; x < xb; x++) {
			const y = Math.round(fa + ((fb - fa) * (x - xa)) / (xb - xa)) - 8
			rects.push([x, y, 1, 1, Math.floor(x / 2) % 2 ? TAPE_WHITE : TAPE_RED])
		}
	}
	for (const [x, foot] of stakes) rects.push(...stake(x, foot))
	return rects
}

/**
 * A volunteer with a beanie on, in a hi-vis vest over a navy top, holding a
 * barcode scanner up, out towards the line. Facing left, `x` the front of
 * their face, `t` the top of their head; the same in both frames.
 */
function scannerVolunteer(x: number, t: number): PixelRect[] {
	return [
		// A navy beanie, its turn-up lighter.
		[x + 1, t - 1, 4, 2, '#2b3f66'],
		[x + 1, t - 1, 3, 1, '#3d5684'],
		[x + 1, t + 1, 4, 1, '#4b6596'],
		// Their head: a nose, an eye, hair at the back.
		[x + 1, t + 2, 4, 4, PALE],
		[x, t + 3, 1, 1, PALE],
		[x + 4, t + 2, 1, 3, '#6a4a32'],
		[x + 1, t + 3, 1, 1, SHOE],
		[x + 2, t + 5, 2, 1, PALE_SHADE],
		// The vest, its reflective band, its far side in shade.
		[x + 1, t + 6, 5, 8, VEST],
		[x + 1, t + 6, 5, 1, VEST_LIT],
		[x + 5, t + 7, 1, 7, VEST_SHADE],
		[x + 1, t + 10, 5, 1, REFLECTIVE],
		// A navy arm, bent, forward.
		[x + 2, t + 7, 2, 3, '#2b3f66'],
		[x, t + 9, 3, 1, '#2b3f66'],
		[x - 1, t + 9, 1, 1, PALE],
		// The scanner, its red light at the front.
		[x - 1, t + 8, 1, 1, SCANNER],
		[x - 3, t + 7, 3, 1, SCANNER],
		[x - 3, t + 7, 1, 1, SCANNER_LIGHT],
		// Black trousers, then shoes.
		[x + 1, t + 14, 4, 9, '#2a2d36'],
		[x + 3, t + 14, 1, 9, '#1f2129'],
		[x, t + 23, 4, 1, SHOE],
	]
}

/**
 * The other volunteer, no hat, black curls, in a hi-vis vest over a green
 * top, the scanner held lower, at the chest, ready.
 */
function chestVolunteer(x: number, t: number): PixelRect[] {
	return [
		// Curls, over the top and down the back.
		[x + 1, t, 4, 2, '#1f1a17'],
		[x + 2, t - 1, 2, 1, '#1f1a17'],
		[x + 4, t + 2, 1, 3, '#1f1a17'],
		[x + 1, t + 2, 3, 4, BROWN],
		[x, t + 3, 1, 1, BROWN],
		[x + 1, t + 3, 1, 1, SHOE],
		[x + 2, t + 5, 2, 1, BROWN_SHADE],
		// The vest, and its band.
		[x + 1, t + 6, 5, 8, VEST],
		[x + 1, t + 6, 5, 1, VEST_LIT],
		[x + 5, t + 7, 1, 7, VEST_SHADE],
		[x + 1, t + 10, 5, 1, REFLECTIVE],
		// A green arm, forward, the scanner in hand.
		[x + 2, t + 7, 2, 4, '#3a6a44'],
		[x, t + 10, 2, 1, '#3a6a44'],
		[x - 1, t + 10, 1, 1, BROWN],
		[x - 1, t + 11, 1, 1, SCANNER],
		[x - 3, t + 9, 3, 1, SCANNER],
		[x - 3, t + 9, 1, 1, SCANNER_LIGHT],
		// Jeans, then trainers.
		[x + 1, t + 14, 4, 9, '#3a4f6e'],
		[x + 3, t + 14, 1, 9, '#2c3d56'],
		[x, t + 23, 4, 1, '#e8e8e4'],
		[x + 3, t + 23, 1, 1, '#b0b0aa'],
	]
}

/**
 * Someone come to watch, in a red raincoat and a bobble hat, clapping: hands
 * together, then apart.
 */
function raincoatClapper(x: number, t: number, together: boolean): PixelRect[] {
	const COAT = '#c8382c'
	const COAT_LIT = '#de5a48'
	const COAT_SHADE = '#9b2b23'
	return [
		// A blue bobble hat.
		[x + 2, t - 2, 1, 1, '#f6f7f8'],
		[x + 1, t - 1, 4, 2, '#2d6fd0'],
		[x + 1, t - 1, 3, 1, '#4f8ae0'],
		[x + 4, t + 1, 1, 3, '#8a5a30'],
		[x + 1, t + 1, 3, 5, TAN],
		[x, t + 3, 1, 1, TAN],
		[x + 1, t + 3, 1, 1, SHOE],
		[x + 2, t + 5, 2, 1, TAN_SHADE],
		// The raincoat, long, its hood down at the back.
		[x + 1, t + 6, 5, 10, COAT],
		[x + 1, t + 6, 5, 1, COAT_LIT],
		[x + 5, t + 6, 1, 10, COAT_SHADE],
		[x + 5, t + 5, 1, 2, COAT_SHADE],
		// Its arm, forward, clapping.
		[x + 2, t + 7, 2, 3, COAT_SHADE],
		...((together
			? [
					[x, t + 9, 2, 1, COAT_SHADE],
					[x - 1, t + 8, 1, 2, TAN],
				]
			: [
					[x, t + 8, 2, 1, COAT_SHADE],
					[x - 1, t + 7, 1, 1, TAN],
					[x, t + 10, 1, 1, COAT_SHADE],
					[x - 1, t + 10, 1, 1, TAN],
				]) as PixelRect[]),
		// Grey trousers, then wellies.
		[x + 1, t + 16, 4, 6, '#5d646d'],
		[x + 3, t + 16, 1, 6, '#4a5058'],
		[x, t + 22, 4, 2, '#2f4a37'],
		[x, t + 22, 3, 1, '#456b50'],
	]
}

/**
 * Someone else, fair hair down their back, in a green jacket, clapping out
 * of time with the raincoat beside them.
 */
function jacketClapper(x: number, t: number, together: boolean): PixelRect[] {
	const JACKET = '#2f6f5a'
	const JACKET_LIT = '#3f8a70'
	const JACKET_SHADE = '#22503f'
	return [
		// Fair hair, long, down the back.
		[x + 1, t, 4, 2, '#e0c070'],
		[x + 1, t, 3, 1, '#ecd38f'],
		[x + 4, t + 2, 2, 6, '#e0c070'],
		[x + 5, t + 3, 1, 5, '#c4a454'],
		[x + 1, t + 2, 3, 4, PALE],
		[x, t + 3, 1, 1, PALE],
		[x + 1, t + 3, 1, 1, SHOE],
		[x + 2, t + 5, 2, 1, PALE_SHADE],
		// The jacket.
		[x + 1, t + 6, 5, 8, JACKET],
		[x + 1, t + 6, 4, 1, JACKET_LIT],
		[x + 5, t + 8, 1, 6, JACKET_SHADE],
		// Its arm, clapping.
		[x + 2, t + 7, 2, 3, JACKET_SHADE],
		...((together
			? [
					[x, t + 9, 2, 1, JACKET_SHADE],
					[x - 1, t + 8, 1, 2, PALE],
				]
			: [
					[x, t + 8, 2, 1, JACKET_SHADE],
					[x - 1, t + 7, 1, 1, PALE],
					[x, t + 10, 1, 1, JACKET_SHADE],
					[x - 1, t + 10, 1, 1, PALE],
				]) as PixelRect[]),
		// Black leggings, and running shoes: a runner, come to watch.
		[x + 1, t + 14, 4, 9, '#23252f'],
		[x + 3, t + 14, 1, 9, '#1a1b22'],
		[x, t + 23, 4, 1, '#ef5fa7'],
		[x, t + 23, 1, 1, '#f6f7f8'],
	]
}

/**
 * And an old boy in a flat cap and a grey jumper, a white beard, waving
 * his arm over his head.
 */
function waver(x: number, t: number, up: boolean): PixelRect[] {
	const JUMPER = '#7d858f'
	const JUMPER_LIT = '#9aa2ab'
	const JUMPER_SHADE = '#5f666e'
	return [
		// A brown flat cap, its peak out front.
		[x, t + 1, 5, 1, '#6b4a2b'],
		[x + 1, t, 4, 1, '#87603a'],
		[x + 1, t + 2, 4, 4, PALE],
		[x, t + 3, 1, 1, PALE],
		[x + 4, t + 2, 1, 2, '#d6d6d0'],
		[x + 1, t + 3, 1, 1, SHOE],
		// His beard.
		[x + 1, t + 4, 3, 2, '#e8e8e4'],
		[x + 1, t + 6, 2, 1, '#d0d0ca'],
		// His jumper, a little round in the middle.
		[x + 1, t + 6, 5, 8, JUMPER],
		[x + 3, t + 6, 3, 1, JUMPER_LIT],
		[x + 5, t + 7, 1, 7, JUMPER_SHADE],
		[x, t + 9, 1, 3, JUMPER],
		// His arm, up, waving: straight up, then out forward.
		...((up
			? [
					[x, t + 6, 1, 2, JUMPER_SHADE],
					[x - 1, t - 2, 1, 8, JUMPER_SHADE],
					[x - 1, t - 3, 1, 1, PALE],
				]
			: [
					[x + 1, t + 7, 1, 1, JUMPER_SHADE],
					[x, t + 6, 1, 1, JUMPER_SHADE],
					[x - 1, t + 3, 1, 3, JUMPER_SHADE],
					[x - 2, t + 2, 1, 1, PALE],
				]) as PixelRect[]),
		// Brown cords, then brown shoes.
		[x + 1, t + 14, 4, 9, '#6a5440'],
		[x + 3, t + 14, 1, 9, '#56432f'],
		[x, t + 23, 4, 1, '#3a2a1c'],
	]
}

/** One frame of the funnel: `clap` which way the crowd's hands are. */
function funnelFrame(clap: boolean): PixelRect[] {
	return [
		// The funnel's far line, going back up the field, narrowing in.
		...funnelLine([
			[6, 21],
			[14, 22],
			[22, 23],
			[30, 24],
			[38, 25],
			[46, 26],
		]),
		// Its crowd, at the narrow end, the furthest back drawn first.
		...scannerVolunteer(52, 6),
		...chestVolunteer(61, 7),
		...waver(86, 7, clap),
		...raincoatClapper(70, 8, clap),
		...jacketClapper(78, 8, !clap),
		// And its near line, in front of them.
		...funnelLine([
			[2, 31],
			[10, 31],
			[18, 30],
			[26, 30],
			[34, 29],
			[42, 29],
		]),
	]
}

/**
 * The finish funnel, behind the arch: two lines of red and white stakes,
 * tape between them, narrowing to a chute; and at its end a couple of
 * volunteers in hi-vis with barcode scanners, and a few people come to
 * watch, clapping and waving. Facing left, towards the finishers. 92 by 32 a
 * frame, two frames side by side.
 */
export const finishFunnel = pixelArt(
	FUNNEL_W * FUNNEL_FRAMES,
	FUNNEL_H,
	[false, true].flatMap((clap, frame) =>
		funnelFrame(clap).map(
			([x, y, w, h, fill]): PixelRect => [x + frame * FUNNEL_W, y, w, h, fill],
		),
	),
)
