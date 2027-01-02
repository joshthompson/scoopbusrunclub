import tombstone from '@/assets/halloween/tombstone.png'
import tree1Halloween from '@/assets/misc/tree1-halloween.png'
import tree2Halloween from '@/assets/misc/tree2-halloween.png'
import type { JSX } from '@solidjs/web'
import { createController, createObjectSignal } from 'scoopjs'
import {
	celticCross,
	graveLantern,
	ironRailings,
	leaningStone,
} from '../courses/kit/graveyard'
import {
	BOOKCASE,
	CHANDELIER,
	CHIMNEY,
	HOUSE_GHOST,
	MONSTER,
	PORTRAIT,
	TURRET,
	armchair,
	bed,
	candelabra,
	fireplace,
	grandfatherClock,
	rockingHorse,
	trunk,
	wardrobe,
} from '../courses/kit/hauntedHouse'
import {
	BATTERY,
	BATTERY_HEIGHT,
	BATTERY_WIDTH,
	BEAST_EYES,
	GHOST_EYES,
	MIRROR_ART,
	MIRROR_CELLS,
	SHADE,
	SHADE_EYES,
} from '../courses/kit/hauntedHouseGame'
import { RUNNER_SCALE } from '../game/constants'
import { flashAt } from '../game/lightning'
import type { World } from '../game/world'
import {
	BANISHED_FOR,
	BEAST_LUNGE,
	BEAST_WAKES,
	BURNS_FOR,
	type Ghost,
	type HauntShow,
	LOW_BATTERY,
	LUNGE_TICKS,
	PEEL_TICKS,
	RISE_TICKS,
	SHADE_LUNGE,
	SINK_TICKS,
	STIR_TICKS,
	type Shade,
	hauntOf,
	lampsNow,
	wallsNow,
} from '../minigames/hauntedHouse'
import {
	BEAM_REACH,
	CRAWL_END,
	CRAWL_HOLE,
	DOORS,
	DOOR_TALL,
	EAVES_OUT,
	FLOOR_DEEP,
	G0,
	G1,
	G2,
	HAUNTS,
	type HauntName,
	IN_L,
	IN_R,
	KNEE,
	type Lamp,
	MIDDLE,
	MIRROR,
	MIRROR_KEEPS,
	RIDGE,
	RISE,
	ROOF_SLOPE,
	ROOF_THICK,
	SEEN_HEIGHT,
	SEEN_LEFT,
	SEEN_TOP,
	SEEN_WIDTH,
	STAIR_A,
	STAIR_B,
	STEPS,
	TRAP,
	WALL_THICK,
	castBeam,
	roofUnder,
	stepOf,
} from '../minigames/hauntedHouseMap'
import { cachedArt } from './canvasArt'
import { inkOutline, mirrored, paintPicture } from './paint/picture'

/** A pixel, as everything's drawn: 2 px. */
const CELL = 2
/** The darkness, and the light cut out of it, are painted this coarse: a cell of 4 px. */
const DARK_CELL = 4
/** How many rays a beam's drawn with. */
const RAYS = 30

const snap = (n: number) => Math.round(n / CELL) * CELL
/** A world point, on the picture. */
const ax = (x: number) => x - SEEN_LEFT
const ay = (y: number) => y - SEEN_TOP

// --- Its colours -------------------------------------------------------------------

const SIDING = '#3d3448'
const SIDING_LIT = '#4d4259'
const SIDING_SHADE = '#2c2535'
const CAVITY = '#1c1622'
const TRIM = '#5b5068'
const TRIM_LIT = '#6d6280'
const STONE = '#3e3d46'
const STONE_LIT = '#55545e'
const STONE_DARK = '#33323a'
const STONE_SEAM = '#222128'
const SLATE = '#2a2233'
const SLATE_LIT = '#5a4b66'
const SLATE_ROW = '#352c40'
const SLATE_SHADE = '#1a1520'
const BOARD = '#5a4130'
const BOARD_LIT = '#7a5a42'
const BOARD_SEAM = '#3e2c20'
const JOIST = '#2b1f19'
const JOIST_LIT = '#3e2e24'
const PLASTER = '#6a5e70'
const WAINSCOT = '#3a2a22'
const WAINSCOT_LIT = '#5a4234'
const WAINSCOT_DARK = '#2b1f19'
const SKIRTING = '#1f1712'
const PLANK = '#4a3a2e'
const PLANK_SEAM = '#33281f'
const PLANK_LIT = '#5c4a3b'
const RAFTER = '#2b1f19'
/** The crawlspace's boards, under the roof, and between them; its crates. */
const EAVES = '#3a2c24'
const EAVES_SEAM = '#2a1f19'
const CRATE = '#6a5038'
const CRATE_LIT = '#86684a'
const CRATE_SHADE = '#4a3626'
const IRON = '#3a3640'
/** The candle burning in the crawlspace, on its crate. */
const CANDLE_X = KNEE - 41
const IRON_LIT = '#6a6476'
const NIGHT = '#1b1838'
const NIGHT_LIT = '#2e2b5c'
const MOONLIT = '#7d7fb8'
const STAR = '#cfd8ff'
const FRAME = '#211b28'
const CURTAIN = '#5a2630'
const CURTAIN_LIT = '#743440'
const CURTAIN_SHADE = '#3e1820'
const TURF = '#2c3427'
const TURF_LIT = '#3c4a35'
const TURF_DARK = '#20271c'
const EARTH = '#231a12'
const EARTH_LIT = '#33261a'
const DOOR_WOOD = '#4e3427'
const DOOR_LIT = '#6e4c39'
const DOOR_SHADE = '#33221a'
const DOORWAY = '#0d0a10'
const BRASS = '#cfae6a'
const COBWEB = 'rgba(205, 200, 220, 0.55)'
/** A door: how wide its face is, turned square to us, and how thick it is, edge on. */
const DOOR_FACE = 40
const DOOR_EDGE = 8
/** The thing in the attic's fur, over its eyes asleep, and its lids. */
const BEAST_FUR = '#1c1424'
const BEAST_LID = '#3a2c48'
/** Its snores. */
const SNORE = '#cfd8ff'
/** How low it's curled, asleep, out of its height standing; and how long it takes to wake, shaking, eyes flickering. */
const SLEEP_LOW = 0.62
const WAKING_TICKS = 120

/** Where the garden's turf is, outside: a little under the house's floor, on its plinth. */
const TURF_Y = G0 + 18
/** Each storey's floor. */
const FLOORS_Y = [G0, G1, G2]

/** Rects, world placed, snapped to the grid, on a picture of what's seen. */
function painter(ctx: CanvasRenderingContext2D) {
	return (x: number, y: number, w: number, h: number, colour: string) => {
		const left = snap(ax(x))
		const top = snap(ay(y))
		const width = snap(ax(x + w)) - left
		const height = snap(ay(y + h)) - top
		if (width <= 0 || height <= 0) return
		ctx.fillStyle = colour
		ctx.fillRect(left, top, width, height)
	}
}
type Rect = ReturnType<typeof painter>

// --- The house, the same all game: painted the once ------------------------------

/** Wallpaper in stripes, from `top` to `bottom`, between `from` and `to`. */
function stripes(
	r: Rect,
	from: number,
	to: number,
	top: number,
	bottom: number,
	paper: string,
	stripe: string,
) {
	r(from, top, to - from, bottom - top, paper)
	for (let x = from + 8; x < to - 4; x += 24) r(x, top, 4, bottom - top, stripe)
}

/** A dark wainscot, its rail, and the skirting on the floor, under a room's paper. */
function wainscot(r: Rect, from: number, to: number, floor: number) {
	const top = floor - 50
	r(from, top, to - from, 50, WAINSCOT)
	r(from, top - 2, to - from, 4, WAINSCOT_LIT)
	for (let x = from + 8; x + 32 < to; x += 48)
		r(x, top + 10, 32, 26, WAINSCOT_DARK)
	r(from, floor - 14, to - from, 6, SKIRTING)
}

/** A tall arched window in the back wall, the night through it, a moon's glint, torn curtains either side. */
function backWindow(r: Rect, x: number, top: number, wide = 36, tall = 64) {
	const left = x - wide / 2
	// Its frame, arched at the top.
	r(left - 4, top + 6, wide + 8, tall, FRAME)
	r(left, top + 2, wide, 6, FRAME)
	r(left + 6, top - 2, wide - 12, 6, FRAME)
	// The night: deep, lighter low down, a star or two.
	r(left, top + 6, wide, tall - 6, NIGHT)
	r(left + 4, top + 2, wide - 8, 6, NIGHT)
	r(left, top + tall - 20, wide, 14, NIGHT_LIT)
	r(left + 6, top + 14, 2, 2, STAR)
	r(left + wide - 10, top + 26, 2, 2, STAR)
	// Its glazing bars, and moonlight on the panes' edges.
	r(x - 1, top + 2, 2, tall, FRAME)
	r(left, top + tall / 2, wide, 2, FRAME)
	r(left + 2, top + 8, 2, tall / 2 - 10, MOONLIT)
	r(x + 3, top + tall / 2 + 4, 2, tall / 2 - 12, MOONLIT)
	// Its sill.
	r(left - 8, top + tall + 4, wide + 16, 4, TRIM_LIT)
	r(left - 6, top + tall + 8, wide + 12, 2, SIDING_SHADE)
	// Curtains, ragged at their hems, tied back.
	for (const side of [-1, 1]) {
		const edge = side < 0 ? left - 12 : left + wide + 2
		r(edge, top - 4, 10, tall + 2, CURTAIN)
		r(edge + (side < 0 ? 0 : 6), top - 4, 4, tall + 2, CURTAIN_LIT)
		r(edge + (side < 0 ? 8 : 0), top - 4, 2, tall + 2, CURTAIN_SHADE)
		r(edge + 2, top + tall - 2, 4, 4, CURTAIN)
		r(edge, top + tall / 2, 10, 2, BRASS)
	}
	// The pole over it all.
	r(left - 16, top - 6, wide + 32, 2, FRAME)
}

/** A round window, up in the attic's gable: eight panes, the night. */
function roundWindow(r: Rect, x: number, y: number) {
	const radius = 16
	for (let dy = -radius; dy < radius; dy += 2) {
		const half = Math.round(Math.sqrt(radius * radius - (dy + 1) ** 2) / 2) * 2
		r(x - half, y + dy, half * 2, 2, FRAME)
		const inner = Math.max(
			0,
			Math.round(
				Math.sqrt(Math.max(0, (radius - 4) ** 2 - (dy + 1) ** 2)) / 2,
			) * 2,
		)
		if (inner) r(x - inner, y + dy, inner * 2, 2, dy > 4 ? NIGHT_LIT : NIGHT)
	}
	r(x - 1, y - radius + 4, 2, radius * 2 - 8, FRAME)
	r(x - radius + 4, y - 1, radius * 2 - 8, 2, FRAME)
	r(x - 6, y - 8, 2, 2, MOONLIT)
	r(x + 6, y + 4, 2, 2, STAR)
}

/** A cobweb across a corner: threads out from it, and rings across them. */
function cobweb(
	r: Rect,
	x: number,
	y: number,
	dirX: 1 | -1,
	dirY: 1 | -1,
	size = 24,
) {
	for (let i = 0; i < size; i += 2) {
		r(
			x + dirX * i - (dirX < 0 ? 2 : 0),
			y + dirY * i - (dirY < 0 ? 2 : 0),
			2,
			2,
			COBWEB,
		)
		r(
			x + dirX * i - (dirX < 0 ? 2 : 0),
			y + dirY * Math.round(i * 0.4) - (dirY < 0 ? 2 : 0),
			2,
			2,
			COBWEB,
		)
		r(
			x + dirX * Math.round(i * 0.4) - (dirX < 0 ? 2 : 0),
			y + dirY * i - (dirY < 0 ? 2 : 0),
			2,
			2,
			COBWEB,
		)
	}
	for (const ring of [8, 16]) {
		for (let i = 0; i <= ring; i += 2)
			r(
				x + dirX * (ring - i) - (dirX < 0 ? 2 : 0),
				y +
					dirY * Math.round(i * (i < ring / 2 ? 0.4 : 1)) -
					(dirY < 0 ? 2 : 0),
				2,
				2,
				COBWEB,
			)
	}
}

/** A floor seen from the front, cut through: its boards on top going back to the wall, then its joists, the ceiling under. */
function floorSlab(
	r: Rect,
	from: number,
	to: number,
	y: number,
	ceiling = true,
) {
	// Its top, going back.
	r(from, y - 8, to - from, 8, BOARD)
	r(from, y - 8, to - from, 2, BOARD_LIT)
	for (let x = from + 18; x < to; x += 44) r(x, y - 6, 2, 6, BOARD_SEAM)
	// Cut through: the boards, the joists, the lath and plaster under.
	r(from, y, to - from, 4, BOARD_LIT)
	r(from, y + 4, to - from, FLOOR_DEEP - 4, JOIST)
	for (let x = from + 10; x < to - 6; x += 40)
		r(x, y + 4, 8, FLOOR_DEEP - 6, JOIST_LIT)
	if (ceiling) r(from, y + FLOOR_DEEP - 2, to - from, 2, PLASTER)
}

/**
 * A flight of stairs, against the back wall: each step's boards on top,
 * going back as the floors' do, the riser under its nose, and the stairs'
 * side under them, closed in and panelled or open on a stringer; up to the
 * floor at the top, its edge the last step, so the flight runs up onto it.
 * Its banister, a newel post at its foot and another at its top.
 */
function flight(r: Rect, s: typeof STAIR_A, open: boolean) {
	const riser = open ? BOARD_SEAM : BOARD
	for (let k = 0; k <= STEPS; k++) {
		const step = stepOf(s, k)
		const last = k === STEPS
		// Its boards, going back; the floor's own, at the top.
		r(step.left, step.top - 8, s.tread, 8, BOARD)
		r(step.left, step.top - 8, s.tread, 2, BOARD_LIT)
		// The riser under its nose: at the top, over the floor's cut edge.
		r(step.left, step.top, s.tread, last ? FLOOR_DEEP : RISE, riser)
		r(step.left, step.top, s.tread, 2, BOARD_LIT)
		// The line between it and the step below.
		r(
			s.dir > 0 ? step.left : step.right - 2,
			step.top - 8,
			2,
			RISE + 8,
			BOARD_SEAM,
		)
		if (last) continue
		if (open) {
			// A stringer, stepped, under the treads: see-through under.
			r(step.left, step.top + RISE, s.tread, 6, JOIST)
			r(step.left, step.top + RISE, s.tread, 2, JOIST_LIT)
		} else {
			// Closed in under, panelled, down to the floor it stands on.
			r(
				step.left,
				step.top + RISE,
				s.tread,
				s.floor - 6 - step.top - RISE,
				WAINSCOT,
			)
		}
	}
	if (!open) {
		// Its panels, under: a few, stepping up with it.
		for (let k = 2; k < STEPS - 1; k += 4) {
			const step = stepOf(s, k)
			const top = step.top + RISE + 8
			r(step.left + 2, top, s.tread * 3 - 4, s.floor - top - 12, WAINSCOT_DARK)
			r(step.left + 2, top, s.tread * 3 - 4, 2, WAINSCOT_LIT)
		}
		// A little door into the cupboard under it.
		const at = stepOf(s, 9)
		r(at.left, s.floor - 64, 30, 58, DOOR_SHADE)
		r(at.left + 2, s.floor - 62, 26, 56, DOOR_WOOD)
		r(at.left + 4, s.floor - 58, 22, 20, DOOR_LIT)
		r(at.left + 22, s.floor - 34, 2, 4, BRASS)
	}
	// The banister: its rail and balusters, up the flight.
	const post = open ? JOIST_LIT : WAINSCOT_LIT
	const rail = open ? JOIST : DOOR_SHADE
	const railLit = open ? JOIST_LIT : DOOR_LIT
	for (let k = 0; k < STEPS; k++) {
		const step = stepOf(s, k)
		r(step.left + 4, step.top - 34, 2, 26, post)
		r(step.left, step.top - 36, s.tread, 4, rail)
		r(step.left, step.top - 36, s.tread, 2, railLit)
	}
	// Its newel posts: at its foot, and at its top, on the floor's edge.
	const newel = (x: number, floor: number) => {
		r(x, floor - 50, 8, 50, DOOR_SHADE)
		r(x, floor - 50, 4, 50, DOOR_LIT)
		r(x - 2, floor - 56, 12, 6, DOOR_LIT)
	}
	newel(s.dir > 0 ? s.foot - 6 : s.foot - 2, s.floor - 6)
	const top = stepOf(s, STEPS)
	newel(s.dir > 0 ? top.left + 2 : top.right - 10, top.top - 6)
}

/** The roof, cut through: slates on top in rows, a bargeboard under, out past the walls as its eaves. */
function roof(r: Rect) {
	const from = IN_L - WALL_THICK - EAVES_OUT
	const to = IN_R + WALL_THICK + EAVES_OUT
	for (let x = from; x < to; x += CELL) {
		const middle = x + 1
		const under = roofUnder(middle)
		const top = Math.round((under - ROOF_THICK) / 2) * 2
		r(x, top, CELL, 2, SLATE_LIT)
		r(x, top + 2, CELL, ROOF_THICK - 6, SLATE)
		// Its slates, in rows down it, scalloped.
		for (let row = 6; row < ROOF_THICK - 4; row += 6)
			if ((Math.floor((middle - from) / 8) + row / 6) % 2)
				r(x, top + row, CELL, 2, SLATE_ROW)
		r(x, top + ROOF_THICK - 4, CELL, 4, SLATE_SHADE)
		// Its bargeboard, notched, hanging under the eaves outside.
		const outside = middle < IN_L - WALL_THICK || middle > IN_R + WALL_THICK
		if (outside) {
			r(x, top + ROOF_THICK, CELL, 4, FRAME)
			if (Math.floor(middle / 6) % 2) r(x, top + ROOF_THICK + 4, CELL, 4, FRAME)
		}
	}
	// Its ridge: a cap, and an iron finial, a spike and a ball.
	const ridgeTop = RIDGE - ROOF_THICK
	r(MIDDLE - 6, ridgeTop - 4, 12, 6, SLATE_LIT)
	r(MIDDLE - 1, ridgeTop - 30, 2, 26, FRAME)
	r(MIDDLE - 3, ridgeTop - 20, 6, 6, FRAME)
	r(MIDDLE - 2, ridgeTop - 19, 2, 2, TRIM_LIT)
	r(MIDDLE - 6, ridgeTop - 12, 12, 2, FRAME)
}

/** The house's side walls, cut through: siding outside, a hollow between the studs, plaster inside. */
function sideWall(r: Rect, x: number) {
	const top = roofUnder(x + WALL_THICK / 2) - 4
	const height = G0 + FLOOR_DEEP - top
	r(x, top, WALL_THICK, height, CAVITY)
	const outer = x < MIDDLE ? x : x + WALL_THICK - 4
	const inner = x < MIDDLE ? x + WALL_THICK - 4 : x
	r(outer, top, 4, height, SIDING_LIT)
	r(inner, top, 4, height, TRIM)
	// Its studs' noggins, across the hollow, a storey apart.
	for (const y of [G0 - 80, G1 - 80, G2 - 40])
		r(x, y, WALL_THICK, 4, SIDING_SHADE)
}

/** The stone it stands on, down out of sight, in rough courses; a barred cellar window or two. */
function foundations(r: Rect) {
	const from = IN_L - WALL_THICK
	const to = IN_R + WALL_THICK
	const top = G0 + FLOOR_DEEP
	const bottom = SEEN_TOP + SEEN_HEIGHT
	r(from, top, to - from, bottom - top, STONE_SEAM)
	// Its stones, course by course, each a little different, lit along its top.
	for (let y = top + 2, row = 0; y < bottom; y += 12, row++) {
		for (let x = from - (row % 2) * 18, n = 0; x < to; n++) {
			const wide = 26 + Math.round(flicker(row, n) * 5) * 4
			const left = Math.max(from, x)
			const right = Math.min(to, x + wide - 2)
			if (right > left) {
				const shade = flicker(n, row + 7) < 0.3 ? STONE_DARK : STONE
				r(left, y, right - left, 10, shade)
				r(left, y, right - left, 2, shade === STONE ? STONE_LIT : STONE)
			}
			x += wide
		}
	}
	for (const x of [MIDDLE - 150, MIDDLE + 170]) {
		r(x - 16, top + 6, 32, 22, STONE_SEAM)
		r(x - 12, top + 10, 24, 16, '#0c0a10')
		for (let bar = x - 9; bar < x + 12; bar += 6)
			r(bar, top + 10, 2, 16, '#3a3640')
	}
	// A green glow in one: something down there.
	r(MIDDLE - 160, top + 20, 12, 4, '#2f5a3a')
}

/** The garden either side: turf, the earth under it. */
function garden(r: Rect) {
	const bottom = SEEN_TOP + SEEN_HEIGHT
	r(SEEN_LEFT, TURF_Y, SEEN_WIDTH, bottom - TURF_Y, EARTH)
	r(SEEN_LEFT, TURF_Y, SEEN_WIDTH, 8, TURF)
	r(SEEN_LEFT, TURF_Y, SEEN_WIDTH, 2, TURF_LIT)
	r(SEEN_LEFT, TURF_Y + 8, SEEN_WIDTH, 2, TURF_DARK)
	for (let x = SEEN_LEFT + 10; x < SEEN_LEFT + SEEN_WIDTH; x += 34) {
		r(x, TURF_Y - 2, 2, 2, TURF_LIT)
		r(x + 14, TURF_Y + 18 + (x % 3) * 6, 6, 2, EARTH_LIT)
	}
}

/** All of the house that never changes, and the garden round it. */
function paintShell(ctx: CanvasRenderingContext2D) {
	const r = painter(ctx)
	garden(r)
	// Inside, the back walls, room by room: each storey's paper right across
	// the stairwell, the stairs going up against it.
	stripes(r, IN_L, DOORS[0].x, G1 + FLOOR_DEEP, G0, '#33402f', '#2b3628')
	wainscot(r, IN_L, DOORS[0].x, G0)
	stripes(r, DOORS[0].x, IN_R, G1 + FLOOR_DEEP, G0, '#5a2630', '#4a1f28')
	wainscot(r, DOORS[0].x, IN_R, G0)
	// The landing: faded green, small flowers on it, peeling; up over the
	// stairwell too.
	r(
		IN_L,
		G2 + FLOOR_DEEP,
		DOORS[1].x - IN_L,
		G1 + FLOOR_DEEP - G2 - FLOOR_DEEP,
		'#4c5a45',
	)
	for (let y = G2 + 26; y < G1 - 20; y += 22)
		for (
			let x = IN_L + 12 + (Math.floor(y / 22) % 2) * 12;
			x < DOORS[1].x - 6;
			x += 24
		)
			r(x, y, 4, 4, '#677560')
	r(STAIR_A.top + 120, G2 + 16, 10, 14, '#7a6a52')
	r(STAIR_A.top, G1 - 14, DOORS[1].x - STAIR_A.top, 6, SKIRTING)
	// Where the upper floor would be, over the stairs: a moulding round the
	// stairwell's wall, in line with the floor, the landing's paper over it,
	// the hall's under it.
	r(IN_L, G1 - 4, STAIR_A.top - IN_L, FLOOR_DEEP + 4, TRIM)
	r(IN_L, G1 - 4, STAIR_A.top - IN_L, 2, TRIM_LIT)
	r(IN_L, G1 + FLOOR_DEEP - 2, STAIR_A.top - IN_L, 2, SIDING_SHADE)
	for (let x = IN_L + 10; x < STAIR_A.top - 4; x += 16)
		r(x, G1 + 2, 4, 4, TRIM_LIT)
	// The bedroom: blue-grey, striped.
	stripes(r, DOORS[1].x, IN_R, G2 + FLOOR_DEEP, G1, '#3a4258', '#323a4f')
	r(DOORS[1].x, G1 - 14, IN_R - DOORS[1].x, 6, SKIRTING)
	// The attic: bare planks, up under the roof, its rafters; and over
	// the attic stairs too, the roof over the bedroom there.
	for (let x = IN_L; x < IN_R; x += CELL) {
		const top = roofUnder(x + 1)
		const bottom = x >= STAIR_B.top ? G2 + FLOOR_DEEP : G2
		if (bottom <= top) continue
		const seam = (x - IN_L) % 16
		r(
			x,
			top,
			CELL,
			bottom - top,
			seam === 0 ? PLANK_SEAM : seam === 2 ? PLANK_LIT : PLANK,
		)
	}
	for (let x = IN_L + 40; x < IN_R; x += 90) {
		const top = roofUnder(x + 4)
		r(x, top, 8, G2 - top, RAFTER)
		r(x, top, 2, G2 - top, JOIST_LIT)
	}
	// Behind its knee wall, in the eaves: the crawlspace, the roof's boards
	// low over it, in rows down its slope; a rafter; old crates, a cobweb.
	for (let x = IN_L; x < KNEE; x += CELL) {
		const top = roofUnder(x + 1)
		if (G2 > top) r(x, top, CELL, G2 - top, EAVES)
	}
	for (let y = G2 - 10; y > roofUnder(KNEE); y -= 10) {
		const from = Math.max(IN_L, MIDDLE - (y - RIDGE) / ROOF_SLOPE)
		r(from, y, KNEE - from, 2, EAVES_SEAM)
	}
	for (const x of [KNEE - 100]) {
		const top = roofUnder(x + 4)
		r(x, top, 6, G2 - top, RAFTER)
		r(x, top, 2, G2 - top, JOIST_LIT)
	}
	r(KNEE - 58, G2 - 22, 26, 22, CRATE)
	r(KNEE - 58, G2 - 22, 26, 2, CRATE_LIT)
	r(KNEE - 58, G2 - 12, 26, 2, CRATE_SHADE)
	r(KNEE - 50, G2 - 34, 18, 12, CRATE)
	r(KNEE - 50, G2 - 34, 18, 2, CRATE_LIT)
	cobweb(r, CRAWL_END - 8, roofUnder(CRAWL_END - 8) + 2, 1, 1, 16)
	// The knee wall, cut through: down from the roof to over its crawl hole,
	// a lintel over that, the hole dark round its edges.
	const kneeTop = roofUnder(KNEE) - 2
	const holeTop = G2 - CRAWL_HOLE
	r(KNEE - 6, kneeTop, 8, holeTop - kneeTop, JOIST)
	r(KNEE - 6, kneeTop, 2, holeTop - kneeTop, JOIST_LIT)
	r(KNEE - 10, holeTop - 4, 16, 4, TRIM_LIT)
	r(KNEE - 10, holeTop, 16, 2, SIDING_SHADE)
	// The hole itself, dark, a jamb either side; and its little hatch, stood
	// open on its hinges into the attic, square to us, as the rooms' doors
	// open: a way through, plain to see.
	// Candlelit, through it: the room beyond.
	r(KNEE - 6, holeTop + 2, 8, CRAWL_HOLE - 10, '#6a4428')
	r(KNEE - 6, holeTop + 2, 8, 2, '#8a5a32')
	r(KNEE - 8, holeTop + 2, 2, CRAWL_HOLE - 10, TRIM)
	r(KNEE + 2, holeTop + 2, 2, CRAWL_HOLE - 10, TRIM)
	const hatch = KNEE + 4
	r(hatch, holeTop + 2, 20, CRAWL_HOLE - 10, DOOR_SHADE)
	r(hatch + 2, holeTop + 4, 16, CRAWL_HOLE - 14, DOOR_WOOD)
	r(hatch + 2, holeTop + 4, 16, 2, DOOR_LIT)
	r(hatch + 8, holeTop + 4, 2, CRAWL_HOLE - 14, DOOR_SHADE)
	r(hatch, holeTop + 8, 12, 2, IRON)
	r(hatch, holeTop + CRAWL_HOLE - 16, 12, 2, IRON)
	r(hatch + 14, holeTop + 14, 2, 4, BRASS)
	// Inside, a candle stub burning on the crate: someone's been in there.
	r(CANDLE_X - 2, G2 - 42, 4, 8, '#e3d8bf')
	r(CANDLE_X - 2, G2 - 42, 2, 8, '#f4ecd6')
	r(CANDLE_X - 1, G2 - 46, 2, 4, '#ffd56b')
	r(CANDLE_X - 1, G2 - 48, 2, 2, '#fff1b8')
	r(CANDLE_X - 4, G2 - 34, 8, 2, '#d8cdb0')
	roundWindow(r, MIDDLE, RIDGE + 70)
	// Windows, one a room.
	backWindow(r, MIDDLE - 50, G0 - 124)
	backWindow(r, MIDDLE + 200, G0 - 124)
	backWindow(r, MIDDLE - 60, G1 - 118, 32, 56)
	backWindow(r, MIDDLE + 200, G1 - 118, 32, 56)
	// The walls between the rooms, over their doors.
	for (const d of DOORS) {
		r(d.x - 6, d.ceiling, 12, d.floor - DOOR_TALL - 4 - d.ceiling, JOIST)
		r(d.x - 6, d.ceiling, 2, d.floor - DOOR_TALL - 4 - d.ceiling, JOIST_LIT)
		// Its doorway, cut through the wall: the lintel's casing, edge on, and
		// a threshold on the floor.
		r(d.x - 10, d.floor - DOOR_TALL - 8, 20, 6, TRIM_LIT)
		r(d.x - 10, d.floor - DOOR_TALL - 2, 20, 2, TRIM)
		r(d.x - 10, d.floor - 8, 20, 2, TRIM)
	}
	// The floors, cut through.
	floorSlab(r, IN_L, IN_R, G0, false)
	floorSlab(r, STAIR_A.top, IN_R, G1)
	floorSlab(r, IN_L, STAIR_B.top, G2)
	// The stairs, on the floors, up onto the next: up from the hall, closed
	// in under; up to the attic, open.
	flight(r, STAIR_A, false)
	flight(r, STAIR_B, true)
	// Cobwebs, in the corners.
	cobweb(r, IN_L, G2 + FLOOR_DEEP, 1, 1, 28)
	cobweb(r, IN_R, G1 + FLOOR_DEEP, -1, 1)
	cobweb(r, KNEE, roofUnder(KNEE), 1, 1, 20)
	cobweb(r, IN_R, G0 - 148, -1, 1, 20)
	// Its walls and roof, and what it stands on.
	sideWall(r, IN_L - WALL_THICK)
	sideWall(r, IN_R)
	roof(r)
	foundations(r)
}

// --- What's in it, and round it, painted every time: it moves ------------------------

/** A picture in the furniture, for its haunt (if it's one) to shake. */
interface Piece {
	art: string
	cells: [number, number]
	x: number
	/** Its foot; or for something hung, its top (`hung`). */
	y: number
	hung?: boolean
	flip?: boolean
	haunt?: HauntName
}
const PIECES: Piece[] = [
	// The hall: the grandfather clock, a candelabra by the door.
	{
		art: grandfatherClock,
		cells: [14, 44],
		x: MIDDLE - 120,
		y: G0 - 4,
		haunt: 'clock',
	},
	{ art: candelabra, cells: [16, 28], x: MIDDLE + 10, y: G0 - 4 },
	// The parlour: its fireplace, a portrait over it; an armchair; a bookcase.
	{ art: armchair, cells: [18, 22], x: MIDDLE + 140, y: G0 - 4 },
	{
		art: fireplace,
		cells: [40, 36],
		x: MIDDLE + 290,
		y: G0 - 4,
		haunt: 'fireplace',
	},
	{
		art: PORTRAIT.asset,
		cells: [20, 26],
		x: MIDDLE + 290,
		y: G1 + FLOOR_DEEP + 12,
		hung: true,
	},
	{ art: BOOKCASE.asset, cells: [24, 32], x: MIDDLE + 400, y: G0 - 4 },
	// Up the stairwell, a chandelier.
	{
		art: CHANDELIER.asset,
		cells: [32, 40],
		x: MIDDLE - 330,
		y: G2 + FLOOR_DEEP,
		hung: true,
	},
	// The landing: the family's portrait, and a candelabra.
	{
		art: PORTRAIT.asset,
		cells: [20, 26],
		x: MIDDLE - 110,
		y: G1 - 122,
		hung: true,
		haunt: 'portrait',
	},
	{ art: candelabra, cells: [16, 28], x: MIDDLE - 160, y: G1 - 4 },
	// The bedroom: a wardrobe, the bed; the rocking horse, under the attic stairs.
	{
		art: wardrobe,
		cells: [22, 46],
		x: MIDDLE + 60,
		y: G1 - 4,
		haunt: 'wardrobe',
	},
	{ art: bed, cells: [44, 24], x: MIDDLE + 140, y: G1 - 4 },
	{
		art: rockingHorse,
		cells: [22, 18],
		x: MIDDLE + 300,
		y: G1 - 4,
		flip: true,
		haunt: 'horse',
	},
	// The attic: trunks.
	{ art: trunk, cells: [20, 12], x: MIDDLE + 20, y: G2 - 4, haunt: 'trunk' },
	{ art: trunk, cells: [20, 12], x: MIDDLE - 160, y: G2 - 4, flip: true },
]

/** Lights in the house of their own, flickering: the candles, and the fire. */
const GLOWS = [
	{ x: MIDDLE + 10, y: G0 - 52, reach: 46, strength: 0.55 },
	{ x: MIDDLE - 160, y: G1 - 52, reach: 46, strength: 0.55 },
	{ x: MIDDLE + 290, y: G0 - 26, reach: 90, strength: 0.75 },
	{ x: MIDDLE - 330, y: G2 + FLOOR_DEEP + 40, reach: 60, strength: 0.4 },
	// The candle in the crawlspace, lighting it, and its hole, a little.
	{ x: KNEE - 41, y: G2 - 44, reach: 54, strength: 0.6 },
	// And spilling out of its hole, onto the attic floor and the hatch.
	{ x: KNEE + 10, y: G2 - 14, reach: 34, strength: 0.5 },
]
/** Moonlight in through the back windows, onto the floor: each window's [middle, its top, how wide, its floor]. */
const MOONBEAMS: [number, number, number, number][] = [
	[MIDDLE - 50, G0 - 124, 36, G0],
	[MIDDLE + 200, G0 - 124, 36, G0],
	[MIDDLE - 60, G1 - 118, 32, G1],
	[MIDDLE + 200, G1 - 118, 32, G1],
]

/** A number from 0 to 1, the same for the same `a` and `b`: a flicker. */
const flicker = (a: number, b: number) => {
	const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
	return n - Math.floor(n)
}

/**
 * Haunted House, drawn. Behind everyone: the house, cut away, its rooms
 * and stairs and furniture, the garden round it, its doors swinging, its
 * mirror; and the furniture a ghost's stirring in, shaking. Over them,
 * the dark: every lamp's beam cut out of it, stopped by the walls and
 * shut doors, off the mirror, and the candles and the fire and the moon
 * through the windows a little; and over that, what glows in it, the
 * batteries, the ghosts, everyone's lamp. Nothing, if the world's not a
 * game of it.
 */
export function createHauntedHouseGame(world: World) {
	const found = hauntOf(world)
	if (!found) return []
	const show: HauntShow = found
	/** One picture over all that's seen: `type` says what it's in front of. */
	const layer = (
		id: string,
		type: string,
		paint: (
			ctx: CanvasRenderingContext2D,
			image: Parameters<typeof paintPicture>[1],
			now: number,
		) => void,
	) =>
		createController({
			init: () => ({
				id,
				type,
				...createObjectSignal(SEEN_LEFT, 'x'),
				...createObjectSignal(SEEN_TOP, 'y'),
				...createObjectSignal({} as JSX.CSSProperties, 'style'),
				width: () => SEEN_WIDTH,
				height: () => SEEN_HEIGHT,
			}),
			draw({ ctx, image }) {
				// Read the tick, so it's painted again every one.
				paint(ctx, image, world.ticks())
			},
		})

	const house = layer('haunted-house', 'scenery', (ctx, image, now) => {
		ctx.imageSmoothingEnabled = false
		const shell = cachedArt(
			'haunted-house:shell',
			SEEN_WIDTH,
			SEEN_HEIGHT,
			paintShell,
		)
		ctx.drawImage(shell, 0, 0, SEEN_WIDTH, SEEN_HEIGHT)
		const picture = (
			art: string,
			x: number,
			y: number,
			w: number,
			h: number,
			flip = false,
		) => {
			const left = snap(ax(x))
			const top = snap(ay(y))
			if (!flip) {
				paintPicture(ctx, image, art, left, top, w, h)
				return
			}
			ctx.save()
			ctx.translate(left, top)
			mirrored(ctx, w, () => paintPicture(ctx, image, art, 0, 0, w, h))
			ctx.restore()
		}
		paintOutside(picture)
		const stirring = new Set(show.stirs.map((s) => HAUNTS[s.spot].name))
		for (const p of PIECES) {
			const w = p.cells[0] * CELL
			const h = p.cells[1] * CELL
			// Shaking, something in it stirring: harder as it comes.
			const shake =
				p.haunt && stirring.has(p.haunt) ? ((now >> 2) % 2 ? CELL : -CELL) : 0
			picture(p.art, p.x - w / 2 + shake, p.hung ? p.y : p.y - h, w, h, p.flip)
		}
		// On the roof: a turret over the stairwell, a chimney over the parlour.
		const onRoof = (art: string, cells: [number, number], x: number) => {
			const w = cells[0] * CELL
			const h = cells[1] * CELL
			const foot =
				roofUnder(x < MIDDLE ? x - w / 2 : x + w / 2) - ROOF_THICK + 6
			picture(art, x - w / 2, foot - h, w, h)
		}
		onRoof(TURRET.asset, [48, 88], MIDDLE - 300)
		onRoof(CHIMNEY.asset, [16, 30], MIDDLE + 290)
		// The mirror, in the hall's corner.
		picture(
			MIRROR_ART,
			MIRROR.x - MIRROR_CELLS.middleX * CELL,
			MIRROR.y - MIRROR_CELLS.middleY * CELL,
			MIRROR_CELLS.width * CELL,
			MIRROR_CELLS.height * CELL,
		)
		paintDoors(painter(ctx), now)
		paintTrapDoor(painter(ctx))
		// The shadows on the walls: as dark as a shadow, only to be seen where
		// a lamp lights the wall round them.
		for (const shade of show.shades) {
			if (shade.stage !== 'lurking' && shade.stage !== 'sinking') continue
			const sinking =
				shade.stage === 'sinking'
					? Math.min(1, (tick() - shade.since) / SINK_TICKS)
					: 1
			ctx.globalAlpha = 0.6 * sinking
			paintShade(ctx, image, shade, walkFrame(shade))
			ctx.globalAlpha = 1
		}
		paintBeast(ctx, image, now)
	})

	const tick = () => world.raceTicks()

	/**
	 * The crawlspace's trap door, in its floor: shut, a hatch, framed, an
	 * iron ring to lift it by; given way, a dark hole, the hatch hanging
	 * down under it on its hinge, swinging down to hang straight.
	 */
	function paintTrapDoor(r: Rect) {
		const wide = TRAP.to - TRAP.from
		const since = tick() - show.trapAt
		if (show.trapAt < 0) {
			r(TRAP.from, G2 - 8, wide, 8 + FLOOR_DEEP, BOARD_SEAM)
			r(TRAP.from + 2, G2 - 6, wide - 4, 6, DOOR_WOOD)
			r(TRAP.from + 2, G2 - 6, wide - 4, 2, DOOR_LIT)
			r(TRAP.from + 2, G2, wide - 4, FLOOR_DEEP - 2, DOOR_SHADE)
			r(TRAP.from + wide / 2 - 4, G2 - 4, 8, 2, IRON)
			r(TRAP.from + wide / 2 - 2, G2 - 6, 4, 2, IRON_LIT)
			return
		}
		r(TRAP.from, G2 - 8, wide, 8 + FLOOR_DEEP, DOORWAY)
		// Hanging from its hinge, at the hole's far edge.
		const hang = Math.round(((wide - 4) * Math.min(1, since / 8)) / CELL) * CELL
		r(TRAP.to - 8, G2 + FLOOR_DEEP, 6, hang, DOOR_SHADE)
		r(TRAP.to - 8, G2 + FLOOR_DEEP, 2, hang, DOOR_LIT)
	}

	/** How far open each door was last drawn, and when each was last slammed, to shudder in its frame. */
	const doorWas = DOORS.map(() => 0)
	const slammedAt = DOORS.map(() => -999)

	/**
	 * The doors between the rooms, seen from the side, as everything is: shut,
	 * edge on in the doorway, a narrow strip of door; swinging open on its
	 * hinges at the wall, away from whoever pushed it, its face turning to
	 * us, wider and wider, to stand out square from the wall, panels, knob
	 * and all. Easing open, and shut; slammed, it shudders in its frame.
	 */
	function paintDoors(r: Rect, now: number) {
		DOORS.forEach((d, i) => {
			const open = show.doors[i] ?? 0
			if (open === 0 && doorWas[i] > 0) slammedAt[i] = now
			doorWas[i] = open
			const since = now - slammedAt[i]
			const shudder =
				open === 0 && since < 16
					? 0.14 * Math.abs(Math.sin((since * Math.PI) / 5)) * (1 - since / 16)
					: 0
			const eased = open * open * (3 - 2 * open)
			const angle = (Math.PI / 2) * Math.max(eased, shudder)
			const side = show.doorSide[i] < 0 ? -1 : 1
			const top = d.floor - DOOR_TALL
			const tall = DOOR_TALL - 8
			// Its face, turned to us; and its edge, turned away.
			const face = Math.round((DOOR_FACE * Math.sin(angle)) / CELL) * CELL
			const edge = Math.max(
				CELL,
				Math.round((DOOR_EDGE * Math.cos(angle)) / CELL) * CELL,
			)
			// The doorway behind it, dark, once it's open.
			if (face > 0) r(d.x - 6, top - 2, 12, tall + 2, DOORWAY)
			// From its hinge, at the wall, out into the room.
			const hinge = d.x
			const edgeLeft = hinge - edge / 2
			r(edgeLeft, top, edge, tall, DOOR_SHADE)
			r(edgeLeft, top, CELL, tall, DOOR_LIT)
			if (face < CELL * 2) return
			const faceLeft = side > 0 ? hinge + edge / 2 : hinge - edge / 2 - face
			// Lit the more, the squarer it's turned to us.
			const lit = Math.sin(angle) > 0.7
			r(faceLeft, top, face, tall, lit ? DOOR_WOOD : DOOR_SHADE)
			r(faceLeft, top, face, 2, DOOR_LIT)
			// Its panels, narrowing with it, and its knob at its far edge.
			if (face >= 10) {
				const inset = Math.max(2, Math.round(face / 8 / 2) * 2)
				const panel = face - inset * 2
				r(faceLeft + inset, top + 8, panel, 30, DOOR_LIT)
				r(faceLeft + inset, top + 48, panel, 34, DOOR_LIT)
				if (panel > 4) {
					r(
						faceLeft + inset + 2,
						top + 10,
						panel - 4,
						26,
						lit ? DOOR_WOOD : DOOR_SHADE,
					)
					r(
						faceLeft + inset + 2,
						top + 50,
						panel - 4,
						30,
						lit ? DOOR_WOOD : DOOR_SHADE,
					)
				}
			}
			const knob = side > 0 ? faceLeft + face - 6 : faceLeft + 2
			if (face >= 16) r(knob, top + 44, 4, 4, BRASS)
		})
	}

	/**
	 * How far each shadow's walked, by its id, and where it was last drawn:
	 * its steps go by how far it goes, so it creeps slowly step by step, and
	 * spotted, it stops dead, mid-stride.
	 */
	const walked = new Map<number, { x: number; far: number }>()
	/** How far a shadow goes a step. */
	const SHADE_STEP = 12
	function walkFrame(shade: Shade) {
		const was = walked.get(shade.id)
		const far = (was?.far ?? 0) + (was ? Math.abs(shade.x - was.x) : 0)
		walked.set(shade.id, { x: shade.x, far })
		return SHADE.walk[Math.floor(far / SHADE_STEP) % SHADE.walk.length]
	}
	/** Whether a shadow's frame is a passing step: up a cell, its weight over one leg. */
	const passing = (shade: Shade) =>
		Math.floor((walked.get(shade.id)?.far ?? 0) / SHADE_STEP) % 2 === 1

	/** A shadow's figure, `art`, stood on its floor, facing its way. */
	function paintShade(
		ctx: CanvasRenderingContext2D,
		image: Parameters<typeof paintPicture>[1],
		shade: Shade,
		art: string,
		outline?: string,
	) {
		const w = SHADE.width * CELL
		const h = SHADE.height * CELL
		const left = snap(ax(shade.x - w / 2))
		const top =
			snap(ay(FLOORS_Y[shade.storey] - 4 - h)) - (passing(shade) ? CELL : 0)
		const paint = (x: number) =>
			paintPicture(
				ctx,
				image,
				art,
				x,
				0,
				w,
				h,
				outline ? inkOutline(outline) : undefined,
			)
		ctx.save()
		ctx.translate(left, top)
		if (shade.facing < 0) paint(0)
		else mirrored(ctx, w, () => paint(0))
		ctx.restore()
		return { left, top, w, h }
	}

	/**
	 * The thing in the attic, behind the dark, so it's only seen lit: asleep,
	 * breathing slow; awake, prowling; reared up, its claws out.
	 */
	function paintBeast(
		ctx: CanvasRenderingContext2D,
		image: Parameters<typeof paintPicture>[1],
		now: number,
	) {
		const beast = show.beast
		const lunging = beast.stage === 'lunging'
		const breath =
			lunging || beast.stage === 'prowling'
				? 0
				: Math.round(Math.sin(now / (beast.stage === 'sleeping' ? 40 : 20))) *
					CELL
		const waking = wakingFor()
		const shake =
			(beast.stage === 'blinded' || waking > 0) && (now >> 2) % 2 ? CELL : 0
		const left = snap(ax(beast.x - MONSTER.width / 2)) + shake
		const top = snap(ay(G2 - MONSTER.height + 2)) + breath
		const art = lunging ? MONSTER.lunge : MONSTER.idle
		ctx.save()
		ctx.translate(left, top)
		// Asleep: slumped right down on the floor, curled, squashed low; rising
		// up off it as it wakes.
		const low = sleepSquash(now)
		if (low < 1) {
			const drop = Math.round((MONSTER.height * (1 - low)) / CELL) * CELL
			ctx.translate(0, drop)
			ctx.scale(1, low)
		}
		const paint = () => {
			paintPicture(
				ctx,
				image,
				art,
				0,
				0,
				MONSTER.width,
				MONSTER.height - breath,
			)
			// Asleep: its eyes shut, a lid over each; waking, flickering open.
			if (beast.stage !== 'sleeping') return
			if (waking > 0.6 && (now >> 3) % 3 === 0) return
			for (const [cx, cy] of BEAST_EYES.idle) {
				ctx.fillStyle = BEAST_FUR
				ctx.fillRect(cx * CELL, cy * CELL, 3 * CELL, 2 * CELL)
				ctx.fillStyle = BEAST_LID
				ctx.fillRect(cx * CELL, cy * CELL + CELL, 3 * CELL, CELL)
			}
		}
		if (beast.facing < 0) paint()
		else mirrored(ctx, MONSTER.width, paint)
		ctx.restore()
	}

	/** How far it's woken, 0 asleep to 1 up, over the last couple of seconds before it does. */
	function wakingFor() {
		if (show.beast.stage !== 'sleeping') return 0
		return Math.max(0, 1 - (BEAST_WAKES - world.raceTicks()) / WAKING_TICKS)
	}

	/** How tall it's drawn: curled low, asleep, breathing; standing up as it wakes. */
	function sleepSquash(now: number) {
		if (show.beast.stage !== 'sleeping') return 1
		const breathing = Math.sin(now / 40) * 0.02
		return Math.min(
			1,
			SLEEP_LOW + breathing + (1 - SLEEP_LOW) * wakingFor() ** 2,
		)
	}

	/** The garden's dead trees, its graves, a lantern on its railings. */
	function paintOutside(
		picture: (
			art: string,
			x: number,
			y: number,
			w: number,
			h: number,
			flip?: boolean,
		) => void,
	) {
		picture(tree1Halloween, SEEN_LEFT + 4, TURF_Y - 118, 87, 120)
		picture(ironRailings, SEEN_LEFT + 60, TURF_Y - 38, 80, 40)
		picture(graveLantern, IN_L - WALL_THICK - 26, TURF_Y - 56, 16, 56)
		picture(leaningStone, SEEN_LEFT + 30, TURF_Y - 34, 28, 36)
		picture(tombstone, IN_R + WALL_THICK + 30, TURF_Y - 64, 40, 67)
		picture(tree2Halloween, IN_R + WALL_THICK + 70, TURF_Y - 108, 56, 110, true)
		picture(celticCross, SEEN_LEFT + SEEN_WIDTH - 42, TURF_Y - 54, 32, 56)
	}

	/** The mask of dark, and the beams' glow, painted coarse, each its own canvas, kept. */
	const dark = document.createElement('canvas')
	const glow = document.createElement('canvas')
	dark.width = glow.width = Math.ceil(SEEN_WIDTH / DARK_CELL)
	dark.height = glow.height = Math.ceil(SEEN_HEIGHT / DARK_CELL)

	const night = layer('haunted-dark', 'fog', (ctx, image, now) => {
		const d = dark.getContext('2d')
		const g = glow.getContext('2d')
		if (!d || !g) return
		const tick = world.raceTicks()
		const flash = flashAt(world, now)
		paintDark(d, g, show, tick, now, flash)
		ctx.save()
		ctx.imageSmoothingEnabled = false
		ctx.drawImage(dark, 0, 0, dark.width * DARK_CELL, dark.height * DARK_CELL)
		ctx.globalCompositeOperation = 'screen'
		ctx.drawImage(glow, 0, 0, glow.width * DARK_CELL, glow.height * DARK_CELL)
		ctx.restore()
		paintGlowing(ctx, image, show, tick, now, flash)
	})

	/** The dark over the house, and the light let into it. */
	function paintDark(
		d: CanvasRenderingContext2D,
		g: CanvasRenderingContext2D,
		show: HauntShow,
		tick: number,
		now: number,
		flash: number,
	) {
		const scale = 1 / DARK_CELL
		for (const c of [d, g]) {
			c.setTransform(1, 0, 0, 1, 0, 0)
			c.globalCompositeOperation = 'source-over'
			c.clearRect(0, 0, dark.width, dark.height)
			c.setTransform(scale, 0, 0, scale, -SEEN_LEFT * scale, -SEEN_TOP * scale)
		}
		// The dark, over the inside of the house: lifted by lightning.
		d.fillStyle = `rgba(6, 3, 14, ${0.84 * (1 - 0.75 * flash)})`
		d.beginPath()
		d.moveTo(IN_L, roofUnder(IN_L))
		d.lineTo(MIDDLE, RIDGE)
		d.lineTo(IN_R, roofUnder(IN_R))
		d.lineTo(IN_R, G0 + FLOOR_DEEP)
		d.lineTo(IN_L, G0 + FLOOR_DEEP)
		d.closePath()
		d.fill()
		d.globalCompositeOperation = 'destination-out'
		// Moonlight through the windows, falling across the floor.
		// And down from the attic's round window, onto its floor.
		d.fillStyle = 'rgba(0, 0, 0, 0.2)'
		d.beginPath()
		d.moveTo(MIDDLE - 12, RIDGE + 62)
		d.lineTo(MIDDLE + 12, RIDGE + 62)
		d.lineTo(MIDDLE + 56, G2)
		d.lineTo(MIDDLE + 20, G2)
		d.closePath()
		d.fill()
		for (const [x, top, wide, floor] of MOONBEAMS) {
			d.fillStyle = 'rgba(0, 0, 0, 0.22)'
			d.beginPath()
			d.moveTo(x - wide / 2, top + 4)
			d.lineTo(x + wide / 2, top + 4)
			d.lineTo(x + wide / 2 + 34, floor)
			d.lineTo(x - wide / 2 + 34, floor)
			d.closePath()
			d.fill()
		}
		const spot = (x: number, y: number, reach: number, strength: number) => {
			const fade = d.createRadialGradient(x, y, 0, x, y, reach)
			fade.addColorStop(0, `rgba(0, 0, 0, ${strength})`)
			fade.addColorStop(0.6, `rgba(0, 0, 0, ${strength * 0.55})`)
			fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
			d.fillStyle = fade
			d.fillRect(x - reach, y - reach, reach * 2, reach * 2)
		}
		for (const [i, glowing] of GLOWS.entries())
			spot(
				glowing.x,
				glowing.y,
				glowing.reach * (0.92 + 0.08 * flicker(now >> 3, i)),
				glowing.strength,
			)
		// Round each battery, pulsing; round each ghost, faintly; round what's stirring.
		for (const bat of show.batteries)
			spot(bat.x, bat.floor - 12, 34, 0.55 + 0.15 * Math.sin(now / 9 + bat.id))
		for (const ghost of show.ghosts)
			if (ghost.stage !== 'banished' && ghost.owner === undefined)
				spot(ghost.x, ghost.y, 34, 0.32)
		// Round a shadow coming off the wall, or off it: the wall behind it pale, it black against it.
		for (const shade of show.shades)
			if (shade.stage === 'peeling' || shade.stage === 'out')
				spot(shade.x, FLOORS_Y[shade.storey] - 46, 64, 0.3)
		for (const stir of show.stirs) {
			const h = HAUNTS[stir.spot]
			spot(h.x, h.y, 50, 0.45 * Math.min(1, (tick - stir.at) / STIR_TICKS))
		}
		// And round everyone: their lamp's spill, or, got, their own ghostly glow.
		world.racers.forEach((racer, i) => {
			const b = racer.body
			if (show.caughtAt[i] >= 0) spot(b.x, b.feetY - 30, 40, 0.35)
		})
		// The beams, every lamp's.
		const walls = wallsNow(show)
		g.globalCompositeOperation = 'source-over'
		lampsNow(world, show).forEach((lamp, i) => {
			if (!lamp) return
			const charge = show.charge[i]
			const bright = lamp.bright ?? 1
			spot(lamp.x, lamp.y, 38, 0.7 * bright)
			paintBeam(d, g, lamp, walls, bright)
		})
	}

	/** A lamp's beam: cut out of the dark, fading with distance, and its glow in the air. */
	function paintBeam(
		d: CanvasRenderingContext2D,
		g: CanvasRenderingContext2D,
		lamp: Lamp,
		walls: ReturnType<typeof wallsNow>,
		bright: number,
	) {
		const rays = castBeam(lamp, walls, RAYS)
		// The lamp seen in the mirror, where light off it seems to come from.
		const side =
			(lamp.x - MIRROR.x) * MIRROR.facing.x +
			(lamp.y - MIRROR.y) * MIRROR.facing.y
		const seenX = lamp.x - 2 * side * MIRROR.facing.x
		const seenY = lamp.y - 2 * side * MIRROR.facing.y
		const fades = [
			[lamp.x, lamp.y, 1],
			[seenX, seenY, MIRROR_KEEPS],
		] as const
		for (const leg of [0, 1]) {
			const [cx, cy, keeps] = fades[leg]
			const reach = (lamp.reach ?? BEAM_REACH) / (leg ? MIRROR_KEEPS : 1)
			const cut = d.createRadialGradient(cx, cy, 0, cx, cy, reach)
			cut.addColorStop(0, `rgba(0, 0, 0, ${bright * keeps})`)
			cut.addColorStop(0.5, `rgba(0, 0, 0, ${0.85 * bright * keeps})`)
			cut.addColorStop(0.85, `rgba(0, 0, 0, ${0.35 * bright * keeps})`)
			cut.addColorStop(1, 'rgba(0, 0, 0, 0)')
			const air = g.createRadialGradient(cx, cy, 0, cx, cy, reach)
			air.addColorStop(0, `rgba(255, 226, 150, ${0.34 * bright * keeps})`)
			air.addColorStop(0.6, `rgba(255, 214, 120, ${0.12 * bright * keeps})`)
			air.addColorStop(1, 'rgba(255, 214, 120, 0)')
			d.fillStyle = cut
			g.fillStyle = air
			for (const c of [d, g]) {
				c.beginPath()
				for (let i = 0; i + 1 < rays.length; i++) {
					const a = rays[i].legs[leg]
					const b = rays[i + 1].legs[leg]
					if (!a || !b) continue
					c.moveTo(a.x1, a.y1)
					c.lineTo(a.x2, a.y2)
					c.lineTo(b.x2, b.y2)
					c.lineTo(b.x1, b.y1)
					c.closePath()
				}
				c.fill()
			}
		}
	}

	/** What glows in the dark, over it: batteries, ghosts, lamps, the mirror lit. */
	function paintGlowing(
		ctx: CanvasRenderingContext2D,
		image: Parameters<typeof paintPicture>[1],
		show: HauntShow,
		tick: number,
		now: number,
		flash: number,
	) {
		const r = painter(ctx)
		// Batteries: bobbing a little, a glint now and then, popping up when new.
		for (const bat of show.batteries) {
			const age = tick - bat.at
			const bob = Math.round(Math.sin((now + bat.id * 13) / 14) * 1) * CELL
			const w = BATTERY_WIDTH * CELL
			const h = BATTERY_HEIGHT * CELL
			const pop = age < 12 ? (12 - age) * 2 : 0
			paintPicture(
				ctx,
				image,
				BATTERY,
				snap(ax(bat.x - w / 2)),
				snap(ay(bat.floor - h - 6 + bob - pop)),
				w,
				h,
			)
			if ((now + bat.id * 7) % 50 < 6) {
				r(bat.x - 10, bat.floor - h - 10 + bob, 2, 2, '#ffffff')
				r(bat.x - 12, bat.floor - h - 8 + bob, 6, 2, '#ffffff')
				r(bat.x - 10, bat.floor - h - 6 + bob, 2, 2, '#ffffff')
			}
		}
		// Mist rising off whatever's stirring: more, the nearer the ghost.
		for (const stir of show.stirs) {
			const h = HAUNTS[stir.spot]
			const through = Math.min(1, (tick - stir.at) / STIR_TICKS)
			for (let i = 0; i < 1 + Math.floor(through * 5); i++) {
				const rise = (now * 0.6 + i * 23) % 40
				const x = h.x + Math.sin((now + i * 40) / 11) * 10 + (i - 2) * 6
				ctx.globalAlpha = 0.55 * (1 - rise / 40) * (0.4 + through * 0.6)
				r(x, h.y - rise, 6, 4, '#d8f0ff')
				ctx.globalAlpha = 1
			}
		}
		for (const ghost of show.ghosts)
			paintGhost(ctx, image, ghost, tick, now, flash)
		for (const shade of show.shades) paintLoose(ctx, image, shade, tick, now)
		paintBeastEyes(ctx, now)
		paintPacks(ctx, now)
		// Every lamp, its lens bright; going, flickering with it.
		lampsNow(world, show).forEach((lamp, i) => {
			if (!lamp) return
			r(
				lamp.x - 2,
				lamp.y - 2,
				4,
				4,
				show.charge[i] < LOW_BATTERY ? '#ffd27a' : '#fffbe0',
			)
		})
	}

	/**
	 * A shadow coming off its wall: blacker, its eyes opening, as it comes;
	 * off it, solid black, rimmed, striding, its arms out as it reaches for
	 * someone, how near it is to having them over it.
	 */
	function paintLoose(
		ctx: CanvasRenderingContext2D,
		image: Parameters<typeof paintPicture>[1],
		shade: Shade,
		tick: number,
		now: number,
	) {
		if (shade.stage !== 'peeling' && shade.stage !== 'out') return
		const peeling = shade.stage === 'peeling'
		const through = peeling ? Math.min(1, (tick - shade.since) / PEEL_TICKS) : 1
		const reaching = shade.lungeAt >= 0
		const art = reaching ? SHADE.reach : walkFrame(shade)
		ctx.save()
		ctx.globalAlpha = 0.6 + 0.4 * through
		const at = paintShade(ctx, image, shade, art, '#3b2152')
		// Its eyes, opening as it peels off: white, a slit, then wide.
		ctx.globalAlpha = 1
		ctx.fillStyle = reaching ? '#ff3b3b' : '#f4f2ff'
		const open = through < 0.4 ? 0 : through < 0.8 ? 1 : 2
		if (open)
			for (const [cx, cy] of SHADE_EYES) {
				const x = shade.facing < 0 ? cx : SHADE.width - 1 - cx
				ctx.fillRect(
					at.left + x * CELL,
					at.top + (cy + (open === 1 ? 1 : 0)) * CELL,
					CELL,
					CELL * open,
				)
			}
		if (reaching) {
			const r = painter(ctx)
			const x = shade.x
			const y = FLOORS_Y[shade.storey] - SHADE.height * CELL - 22
			r(x - 2, y - 18, 4, 10, '#ff3b3b')
			r(x - 2, y - 6, 4, 4, '#ff3b3b')
			r(x - 12, y + 2, 24, 4, '#3a0c12')
			r(
				x - 12,
				y + 2,
				Math.round(24 * Math.min(1, (tick - shade.lungeAt) / SHADE_LUNGE)),
				4,
				'#ff3b3b',
			)
		}
		ctx.restore()
	}

	/** The thing in the attic's eyes, glowing in the dark, awake; shut tight, blinded; and over it, reared up, how near its swipe is. */
	function paintBeastEyes(ctx: CanvasRenderingContext2D, now: number) {
		const beast = show.beast
		if (beast.stage === 'sleeping') {
			paintSnores(ctx, now)
			return
		}
		if (beast.stage === 'blinded') return
		const lunging = beast.stage === 'lunging'
		const left = snap(ax(beast.x - MONSTER.width / 2))
		const top = snap(ay(G2 - MONSTER.height + 2))
		// A blink, now and then.
		if (!lunging && now % 150 < 6) return
		ctx.fillStyle = lunging ? '#ff5a3a' : '#ffd56b'
		for (const [cx, cy] of lunging ? BEAST_EYES.lunge : BEAST_EYES.idle) {
			const x =
				beast.facing < 0 ? cx * CELL : MONSTER.width - cx * CELL - 3 * CELL
			ctx.fillRect(left + x, top + cy * CELL, 3 * CELL, 2 * CELL)
		}
		if (lunging) {
			const r = painter(ctx)
			const x = beast.x
			const y = G2 - MONSTER.height - 10
			const through = Math.min(
				1,
				(world.raceTicks() - beast.since) / BEAST_LUNGE,
			)
			r(x - 2, y - 18, 4, 10, '#ff3b3b')
			r(x - 2, y - 6, 4, 4, '#ff3b3b')
			r(x - 16, y + 2, 32, 4, '#3a0c12')
			r(x - 16, y + 2, Math.round(32 * through), 4, '#ff3b3b')
		}
	}

	/** Asleep: Zs drifting up off it, slow, each bigger and fainter as it rises; none once it's stirring. */
	function paintSnores(ctx: CanvasRenderingContext2D, now: number) {
		if (wakingFor() > 0) return
		const beast = show.beast
		const r = painter(ctx)
		const low = sleepSquash(now)
		const headX = beast.x - beast.facing * 24
		const headY = G2 + 2 - (MONSTER.height - 60) * low
		for (let n = 0; n < 3; n++) {
			const age = (now + n * 50) % 150
			const size = age < 50 ? 1 : age < 100 ? 2 : 3
			const x = headX + beast.facing * (4 + age * 0.3) + Math.sin(age / 12) * 4
			const y = headY - 10 - age * 0.5
			ctx.globalAlpha = Math.min(1, (150 - age) / 60) * 0.9
			const c = size * CELL
			// A Z: its top, its stroke down to the left, its foot.
			r(x, y, c * 4, c, SNORE)
			r(x + c * 2, y + c, c, c, SNORE)
			r(x + c, y + c * 2, c, c, SNORE)
			r(x, y + c * 3, c * 4, c, SNORE)
		}
		ctx.globalAlpha = 1
	}

	/**
	 * Everyone's battery, on their back, over the dark: its cells lit, green,
	 * then amber, then red, going; blinking, nearly gone; empty, a red cross.
	 */
	function paintPacks(ctx: CanvasRenderingContext2D, now: number) {
		const r = painter(ctx)
		world.racers.forEach((racer, i) => {
			if (show.caughtAt[i] >= 0) return
			const b = racer.body
			const charge = show.charge[i] ?? 0
			const tall = racer.runner.sprite.height * RUNNER_SCALE * (b.scale ?? 1)
			const facing = b.facing < 0 ? -1 : 1
			// Strapped to their back, a cord up from it to the lamp.
			const x = snap(b.x - facing * 10 - 5)
			const y = snap(b.feetY - tall * 0.66)
			const low = charge < LOW_BATTERY
			r(
				x + (facing > 0 ? 6 : 2),
				b.feetY - tall + 10,
				2,
				y - (b.feetY - tall + 10),
				'#2a2428',
			)
			if (low && (now >> 3) % 2) return
			r(x + 2, y - 2, 6, 2, '#8a8478')
			r(x, y, 10, 18, '#1d1a1c')
			const cells = Math.ceil(charge * 4)
			const colour =
				charge > 0.5 ? '#5fe07a' : charge > 0.25 ? '#ffd24a' : '#ff4a3a'
			for (let c = 0; c < cells; c++) r(x + 2, y + 12 - c * 4, 6, 2, colour)
			if (charge <= 0) {
				r(x + 2, y + 4, 2, 2, '#ff4a3a')
				r(x + 6, y + 4, 2, 2, '#ff4a3a')
				r(x + 4, y + 7, 2, 2, '#ff4a3a')
				r(x + 2, y + 10, 2, 2, '#ff4a3a')
				r(x + 6, y + 10, 2, 2, '#ff4a3a')
			}
		})
	}

	/** A ghost, over the dark: dim, but for its eyes, till it's lit; reared up, its eyes red. */
	function paintGhost(
		ctx: CanvasRenderingContext2D,
		image: Parameters<typeof paintPicture>[1],
		ghost: Ghost,
		tick: number,
		now: number,
		flash: number,
	) {
		const w = 16 * CELL
		const h = 20 * CELL
		const since = tick - ghost.since
		// Someone haunting: they're drawn themselves, a ghost; only their
		// burst, banished, and over them, reared up, how near they are to
		// having someone.
		if (ghost.owner !== undefined) {
			if (ghost.stage === 'banished' && since < BANISHED_FOR) {
				ctx.save()
				ctx.globalAlpha = Math.max(0, 1 - since / BANISHED_FOR)
				const size = snap(w * (1 + since / 20))
				paintPicture(
					ctx,
					image,
					HOUSE_GHOST.popped,
					snap(ax(ghost.x)) - size / 2,
					snap(ay(ghost.y)) - size / 2,
					size,
					size,
				)
				ctx.restore()
			}
			if (ghost.stage === 'lunging') {
				const r = painter(ctx)
				const y = ghost.y - 50
				const through = Math.min(1, since / LUNGE_TICKS)
				r(ghost.x - 2, y - 18, 4, 10, '#ff3b3b')
				r(ghost.x - 2, y - 6, 4, 4, '#ff3b3b')
				r(ghost.x - 12, y + 2, 24, 4, '#3a0c12')
				r(ghost.x - 12, y + 2, Math.round(24 * through), 4, '#ff3b3b')
			}
			return
		}
		const bob = Math.round(Math.sin((now + ghost.id * 20) / 18) * 2) * CELL
		const left = snap(ax(ghost.x - w / 2))
		const top = snap(ay(ghost.y - h / 2)) + bob
		ctx.save()
		if (ghost.stage === 'banished') {
			// Burst, in a puff of mist; or, got someone, off up and away, faded.
			const fade = Math.max(0, 1 - since / BANISHED_FOR)
			ctx.globalAlpha = fade
			if (ghost.fed) {
				drawGhost(ctx, image, left, top - since * 2, w, h, ghost.facing, now)
			} else {
				const grow = 1 + since / 20
				const size = snap(w * grow)
				paintPicture(
					ctx,
					image,
					HOUSE_GHOST.popped,
					left + w / 2 - size / 2,
					top + h / 2 - size / 2,
					size,
					size,
				)
			}
			ctx.restore()
			return
		}
		const lit = tick - ghost.litAt < 3 || flash > 0.5
		const rising =
			ghost.stage === 'rising' ? Math.min(1, since / RISE_TICKS) : 1
		let alpha = (lit ? 0.95 : 0.5) * rising
		// Scared, fleeing: flickering, the longer it's lit the fainter, going.
		if (ghost.stage === 'scared') {
			alpha *= 1 - 0.55 * Math.min(1, ghost.burn / BURNS_FOR)
			if ((now >> 1) % 2) alpha *= 0.7
		}
		const lunging = ghost.stage === 'lunging'
		const shake = lunging && (now >> 1) % 2 ? CELL : 0
		const rear = lunging ? -Math.min(6, Math.round(since / 4)) * CELL : 0
		ctx.globalAlpha = alpha
		drawGhost(ctx, image, left + shake, top + rear, w, h, ghost.facing, now)
		// Its eyes: glowing, pale; red, reared up.
		ctx.globalAlpha = Math.max(0.6, alpha) * rising
		ctx.fillStyle = lunging
			? '#ff3b3b'
			: ghost.stage === 'scared'
				? '#ffffff'
				: '#c8f4ff'
		for (const [cx, cy] of GHOST_EYES) {
			const x = ghost.facing < 0 ? cx : 15 - cx
			ctx.fillRect(
				left + shake + x * CELL,
				top + rear + cy * CELL,
				CELL,
				CELL * 3,
			)
		}
		ctx.globalAlpha = 1
		// Reared up: "Boo!" over it, and how near it is to getting them.
		if (lunging) {
			const x = ghost.x
			const y = ghost.y - h / 2 + rear - 14
			const r = painter(ctx)
			const through = Math.min(1, since / LUNGE_TICKS)
			r(x - 2, y - 18, 4, 10, '#ff3b3b')
			r(x - 2, y - 6, 4, 4, '#ff3b3b')
			r(x - 12, y + 2, 24, 4, '#3a0c12')
			r(x - 12, y + 2, Math.round(24 * through), 4, '#ff3b3b')
		}
		ctx.restore()
	}

	/** The sheet ghost's picture, facing its way: its frames turned over as it floats. */
	function drawGhost(
		ctx: CanvasRenderingContext2D,
		image: Parameters<typeof paintPicture>[1],
		left: number,
		top: number,
		w: number,
		h: number,
		facing: 1 | -1,
		now: number,
	) {
		const frame = HOUSE_GHOST.frames[(now >> 4) % HOUSE_GHOST.frames.length]
		if (facing < 0) {
			paintPicture(ctx, image, frame, left, top, w, h)
			return
		}
		ctx.save()
		ctx.translate(left, top)
		mirrored(ctx, w, () => paintPicture(ctx, image, frame, 0, 0, w, h))
		ctx.restore()
	}

	return [house, night]
}
