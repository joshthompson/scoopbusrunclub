import type { PlatformDefinition } from '../courses/types'
import { START_X, VIEW_HEIGHT, VIEW_WIDTH } from '../game/constants'
import { createTerrain } from '../game/terrain'

/**
 * Haunted House's house: a cutaway of it, its front off, like a doll's
 * house, three storeys high in the middle of the screen. The hall and the
 * parlour on the ground floor, the landing and the bedroom over them, and
 * the attic up under the roof. Stairs up from the hall to the landing, and
 * from the bedroom on up into the attic, against the back wall, so anyone
 * can walk past in front of them; a door between each storey's rooms; and
 * an old standing mirror in the hall's corner, tilted back, that throws a
 * lamp's beam up the stairwell.
 *
 * And how light goes about it: the walls, floors, roof and shut doors it
 * stops at, and the mirror it bounces off. The same sums light the house
 * on the screen (see `draw/hauntedHouseGame`) and scare its ghosts (see
 * `minigames/hauntedHouse`).
 */

// --- Where it's seen from ------------------------------------------------------

/** How far zoomed out it's seen: a little, for the whole house and its roof. */
export const ZOOM = 1.25
export const SEEN_WIDTH = VIEW_WIDTH * ZOOM
export const SEEN_HEIGHT = VIEW_HEIGHT * ZOOM
/** How far further down the world the camera looks: the cellar's stone under the ground floor. */
export const LOOK_DOWN = 16
/** The screen's left edge and its top, in the world. */
export const SEEN_LEFT = START_X - SEEN_WIDTH / 2
export const SEEN_TOP = VIEW_HEIGHT * (1 - ZOOM) + LOOK_DOWN

/** Flat, and long enough that its finish line's nowhere near. */
export const terrain = createTerrain([0, 0], 5000, 5000, { bumps: false })

// --- The house ---------------------------------------------------------------

/** The middle of it all. */
export const MIDDLE = START_X
/** The ground floor, the upper floor and the attic's floor; a storey apart. */
export const G0 = Math.round(terrain.groundY(START_X))
export const STOREY = 160
export const G1 = G0 - STOREY
export const G2 = G1 - STOREY
/** How thick a floor is, its boards and joists, down to the ceiling under it. */
export const FLOOR_DEEP = 12
/** The inside of its outer walls, and how thick they are. */
export const IN_L = MIDDLE - 450
export const IN_R = MIDDLE + 450
export const WALL_THICK = 16
/** The underside of its roof: its ridge, over the middle, and how steeply it comes down either side. */
export const RIDGE = G2 - 180
export const ROOF_SLOPE = 0.38
export const roofUnder = (x: number) =>
	RIDGE + Math.abs(x - MIDDLE) * ROOF_SLOPE
/** How thick the roof is, slates and all; and how far its eaves reach out past the walls. */
export const ROOF_THICK = 18
export const EAVES_OUT = 30
/** The attic's knee wall, on its left, where the roof gets too low to stand under. */
export const KNEE = MIDDLE - 260

/** How tall a doorway is, from its floor. */
export const DOOR_TALL = 100

// --- The stairs ------------------------------------------------------------------

/** Each step: how far along, the hall's, and the attic's steeper; and how high. */
export const TREAD = 14
export const ATTIC_TREAD = 8
export const RISE = 10
/** Steps in a flight, the landing's floor at the top of them the last. */
export const STEPS = STOREY / RISE - 1

/**
 * A flight of stairs: its foot, on its floor, and which way it goes up,
 * and where its top floor starts (its last step's far edge).
 */
export interface Stair {
	foot: number
	floor: number
	dir: 1 | -1
	/** How far along each step is. */
	tread: number
	top: number
}
const stair = (
	foot: number,
	floor: number,
	dir: 1 | -1,
	tread: number,
): Stair => ({
	foot,
	floor,
	dir,
	tread,
	top: foot + dir * (STEPS + 1) * tread,
})
/**
 * Up from the hall, rightwards, to the landing; and from the bedroom,
 * leftwards, up into the attic, steeper, nearly a ladder, so as to leave
 * the attic room.
 */
export const STAIR_A = stair(IN_L + 50, G0, 1, TREAD)
export const STAIR_B = stair(IN_R - 20, G1, -1, ATTIC_TREAD)
export const STAIRS = [STAIR_A, STAIR_B]

/** The left and right of step `k` of `s`, and its top. */
export function stepOf(s: Stair, k: number) {
	const left = s.dir > 0 ? s.foot + k * s.tread : s.foot - (k + 1) * s.tread
	return { left, right: left + s.tread, top: s.floor - (k + 1) * RISE }
}

// --- The crawlspace ---------------------------------------------------------------

/**
 * Behind the attic's knee wall, under the eaves: a crawlspace, in through a
 * hole at the foot of the wall, crouched (`CRAWL_HOLE` high), and too low
 * to stand in, out as far as `CRAWL_END`. At its far end, a trap door in
 * its floor, `TRAP`, down into the stairwell.
 */
export const CRAWL_HOLE = 34
export const CRAWL_END = MIDDLE - 376
export const TRAP = { from: MIDDLE - 392, to: MIDDLE - 344 }
/** Whether someone's in the crawlspace, by where they are. */
export const inCrawlspace = (x: number, feetY: number) =>
	feetY < G2 + 30 && feetY > G2 - 40 && x < KNEE + 4

/**
 * The Platforms: the upper floor, from the top of the hall's stairs to the
 * right wall; the attic's floor, from in front of its knee wall to the top
 * of the attic stairs; the crawlspace's floor, and its trap door; and each
 * step. The floors are solid, so crouching on them is just crouching, not
 * dropping through; the steps aren't. All drawn by the minigame (`unseen`).
 */
export const UPPER_FLOOR = 0
export const ATTIC_FLOOR = 1
export const CRAWL_FLOOR = 2
export const TRAP_DOOR = 3
export const FIRST_STEP = 4
const floorPlatform = (from: number, to: number, top: number) => ({
	x: from,
	width: to - from,
	height: G0 - top,
	solid: FLOOR_DEEP,
	unseen: true,
})
export const PLATFORMS: PlatformDefinition[] = [
	floorPlatform(STAIR_A.top, IN_R + WALL_THICK, G1),
	floorPlatform(KNEE + 40, STAIR_B.top, G2),
	floorPlatform(TRAP.to, KNEE + 40, G2),
	floorPlatform(TRAP.from, TRAP.to, G2),
	...STAIRS.flatMap((s) =>
		Array.from({ length: STEPS }, (_, k) => {
			const step = stepOf(s, k)
			return {
				x: step.left,
				width: s.tread,
				height: G0 - step.top,
				unseen: true,
			}
		}),
	),
]
/** Whether Platform `index` is a step, and which flight's. */
export const flightOf = (index: number | undefined) =>
	index === undefined || index < FIRST_STEP
		? undefined
		: index - FIRST_STEP < STEPS
			? 0
			: 1
/** The Platform that's step `k` of flight `n`: past the last, the floor at its top. */
export const stepPlatform = (n: number, k: number) =>
	k >= STEPS
		? n === 0
			? UPPER_FLOOR
			: ATTIC_FLOOR
		: FIRST_STEP + n * STEPS + k

/**
 * The step of a flight that's at `x`, if any: which it is (its Platform),
 * and its top; the floor at the top, just past its last step, too.
 */
export function stepAt(n: number, x: number) {
	const s = STAIRS[n]
	const k = Math.floor(((x - s.foot) * s.dir) / s.tread)
	if (k < 0 || k > STEPS) return undefined
	return {
		k,
		index: stepPlatform(n, k),
		top: s.floor - Math.min(k + 1, STEPS + 1) * RISE,
	}
}

/** Which storey someone's on, by where their feet are: 0 the ground floor, 1 up, 2 the attic. */
export const storeyOf = (feetY: number) =>
	feetY > G1 + 40 ? 0 : feetY > G2 + 40 ? 1 : 2

/**
 * The ceiling over someone at `x` with their feet at `feetY`: the floor
 * over their storey, or up the stairwell, the one over that, or under the
 * roof, its underside.
 */
export function ceilingOver(x: number, feetY: number) {
	if (feetY > G1 + FLOOR_DEEP)
		return x < STAIR_A.top ? G2 + FLOOR_DEEP : G1 + FLOOR_DEEP
	if (feetY > G2 + FLOOR_DEEP)
		return x > STAIR_B.top ? roofUnder(x) : G2 + FLOOR_DEEP
	return roofUnder(x)
}

// --- The doors -------------------------------------------------------------------

/** A door in the wall between a storey's two rooms: where it is, its floor, and the ceiling over it. */
export interface DoorSpot {
	x: number
	floor: number
	ceiling: number
}
export const DOORS: DoorSpot[] = [
	{ x: MIDDLE + 80, floor: G0, ceiling: G1 + FLOOR_DEEP },
	{ x: MIDDLE, floor: G1, ceiling: G2 + FLOOR_DEEP },
]

// --- The mirror ------------------------------------------------------------------

/**
 * The mirror: its middle, and its face, `along` from its middle to its top
 * (leaning back, its top nearer the wall), and the way it faces, out and up.
 * A beam shone left into it goes off up to the right, up the stairwell.
 */
const TILT = Math.PI / 8
export const MIRROR = {
	x: IN_L + 24,
	y: G0 - 50,
	half: 38,
	along: { x: -Math.sin(TILT), y: -Math.cos(TILT) },
	facing: { x: Math.cos(TILT), y: -Math.sin(TILT) },
}
const MIRROR_TOP = {
	x: MIRROR.x + MIRROR.along.x * MIRROR.half,
	y: MIRROR.y + MIRROR.along.y * MIRROR.half,
}
const MIRROR_FOOT = {
	x: MIRROR.x - MIRROR.along.x * MIRROR.half,
	y: MIRROR.y - MIRROR.along.y * MIRROR.half,
}

// --- Light ------------------------------------------------------------------------

/** A line light stops at: [x1, y1, x2, y2]. */
export type Segment = [number, number, number, number]

/** What stops light, always: the walls, the floors, the roof, the attic's knee wall, over each doorway. */
export const WALLS: Segment[] = [
	[IN_L, roofUnder(IN_L), IN_L, G0],
	[IN_R, roofUnder(IN_R), IN_R, G0],
	[IN_L, G0, IN_R, G0],
	// The upper floor, and its end at the top of the hall's stairs.
	[STAIR_A.top, G1, IN_R, G1],
	[STAIR_A.top, G1 + FLOOR_DEEP, IN_R, G1 + FLOOR_DEEP],
	[STAIR_A.top, G1, STAIR_A.top, G1 + FLOOR_DEEP],
	// The attic's floor, and its end at the top of its stairs.
	[IN_L, G2, STAIR_B.top, G2],
	[IN_L, G2 + FLOOR_DEEP, STAIR_B.top, G2 + FLOOR_DEEP],
	[STAIR_B.top, G2, STAIR_B.top, G2 + FLOOR_DEEP],
	// The knee wall, over its crawl hole.
	[KNEE, G2 - CRAWL_HOLE, KNEE, roofUnder(KNEE)],
	[IN_L, roofUnder(IN_L), MIDDLE, RIDGE],
	[MIDDLE, RIDGE, IN_R, roofUnder(IN_R)],
	...DOORS.map((d): Segment => [d.x, d.ceiling, d.x, d.floor - DOOR_TALL]),
]

/** A shut door, stopping light. */
export const doorSegment = (d: DoorSpot): Segment => [
	d.x,
	d.floor - DOOR_TALL,
	d.x,
	d.floor,
]

/** The mirror's face. */
export const MIRROR_SEGMENT: Segment = [
	MIRROR_TOP.x,
	MIRROR_TOP.y,
	MIRROR_FOOT.x,
	MIRROR_FOOT.y,
]

/** A lamp's beam: how far it reaches, how wide it is either side of its middle, and how far down it's pointed. */
export const BEAM_REACH = 340
export const BEAM_HALF = 0.36
export const BEAM_DIP = 0.08
/** How far a lamp lights all round in front of it, not just down its beam. */
export const SPILL = 56
/** And how far back it reaches, round its wearer's own face: the lens is a little ahead of it. */
export const SPILL_BACK = 18
/** How much of a beam's reach is left after the mirror, and how bright it still is. */
export const MIRROR_KEEPS = 0.92

/** A lamp, lit: where its lens is, and which way it's shining. */
export interface Lamp {
	x: number
	y: number
	facing: 1 | -1
	/** How far it reaches, and how bright it is, out of 1: less, its battery going. Full, if not said. */
	reach?: number
	bright?: number
}
/** The way a lamp's beam's middle points, in radians. */
export const beamAngle = (lamp: Lamp) =>
	lamp.facing > 0 ? BEAM_DIP : Math.PI - BEAM_DIP

/**
 * How far along from (`x`, `y`) heading (`dx`, `dy`), a unit, the line
 * `s` is, if it's ahead and in reach.
 */
function hitAlong(
	x: number,
	y: number,
	dx: number,
	dy: number,
	s: Segment,
): number | undefined {
	const sx = s[2] - s[0]
	const sy = s[3] - s[1]
	const cross = dx * sy - dy * sx
	if (Math.abs(cross) < 1e-9) return undefined
	const qx = s[0] - x
	const qy = s[1] - y
	const t = (qx * sy - qy * sx) / cross
	const u = (qx * dy - qy * dx) / cross
	if (t <= 1e-6 || u < 0 || u > 1) return undefined
	return t
}

/** Whether nothing in `walls` is in the way between two points. */
export function clearBetween(
	ax: number,
	ay: number,
	bx: number,
	by: number,
	walls: Segment[],
) {
	const length = Math.hypot(bx - ax, by - ay)
	if (length < 1e-6) return true
	const dx = (bx - ax) / length
	const dy = (by - ay) / length
	for (const s of walls) {
		const t = hitAlong(ax, ay, dx, dy, s)
		if (t !== undefined && t < length - 0.5) return false
	}
	return true
}

/** One ray of a beam: its legs, the first from the lamp, and a second off the mirror if it hit it. */
export interface Ray {
	legs: { x1: number; y1: number; x2: number; y2: number; from: number }[]
}

/** Which side of the mirror a point is on: its face's, if more than 0. */
const mirrorSide = (x: number, y: number) =>
	(x - MIRROR.x) * MIRROR.facing.x + (y - MIRROR.y) * MIRROR.facing.y

/**
 * A ray from (`x`, `y`) at `angle`, out as far as `reach`: stopped by the
 * first of `walls` it meets, or off the mirror's face, the once, and on.
 * Each leg says how far along the beam it starts (`from`), for its light
 * fading out with distance.
 */
export function castRay(
	x: number,
	y: number,
	angle: number,
	reach: number,
	walls: Segment[],
): Ray {
	const legs: Ray['legs'] = []
	let dx = Math.cos(angle)
	let dy = Math.sin(angle)
	let from = 0
	let ox = x
	let oy = y
	let bounced = false
	for (;;) {
		let best = reach - from
		let mirror = false
		for (const s of walls) {
			const t = hitAlong(ox, oy, dx, dy, s)
			if (t !== undefined && t < best) best = t
		}
		const m = hitAlong(ox, oy, dx, dy, MIRROR_SEGMENT)
		if (m !== undefined && m < best) {
			best = m
			mirror = true
		}
		const ex = ox + dx * best
		const ey = oy + dy * best
		legs.push({ x1: ox, y1: oy, x2: ex, y2: ey, from })
		// Off its face, the once: its back's just the frame.
		if (!mirror || bounced || mirrorSide(ox, oy) <= 0) break
		bounced = true
		from = (from + best) / MIRROR_KEEPS
		const dot = dx * MIRROR.facing.x + dy * MIRROR.facing.y
		dx -= 2 * dot * MIRROR.facing.x
		dy -= 2 * dot * MIRROR.facing.y
		// Just off the glass, so it doesn't hit it again.
		ox = ex + dx * 0.01
		oy = ey + dy * 0.01
		if (from >= reach) break
	}
	return { legs }
}

/** A whole beam: `count` rays across it, edge to edge. */
export function castBeam(lamp: Lamp, walls: Segment[], count: number) {
	const middle = beamAngle(lamp)
	return Array.from({ length: count }, (_, i) =>
		castRay(
			lamp.x,
			lamp.y,
			middle - BEAM_HALF + (2 * BEAM_HALF * i) / (count - 1),
			lamp.reach ?? BEAM_REACH,
			walls,
		),
	)
}

/** How far apart two angles are, either way round. */
const angleApart = (a: number, b: number) => {
	const d = Math.abs(a - b) % (Math.PI * 2)
	return d > Math.PI ? Math.PI * 2 - d : d
}

/** Whether a direction from the lamp's within its beam. */
const inBeam = (lamp: Lamp, dx: number, dy: number) =>
	angleApart(Math.atan2(dy, dx), beamAngle(lamp)) <= BEAM_HALF

/**
 * Whether the point (`px`, `py`) is in `lamp`'s light, straight from it
 * or off the mirror, nothing in the way: and if it is, which way the
 * light's going there (a unit), to be driven off along.
 */
export function litBy(
	lamp: Lamp,
	px: number,
	py: number,
	walls: Segment[],
): { x: number; y: number } | undefined {
	const dx = px - lamp.x
	const dy = py - lamp.y
	const distance = Math.hypot(dx, dy)
	const blocking = [...walls, MIRROR_SEGMENT]
	// In the beam; or right in front of the lamp, in its spill, under it
	// or over it, where the beam's not spread out yet.
	const ahead = dx * lamp.facing
	const spill = distance <= SPILL && ahead > -SPILL_BACK
	if (
		distance <= (lamp.reach ?? BEAM_REACH) &&
		distance > 0 &&
		(spill || inBeam(lamp, dx, dy)) &&
		clearBetween(lamp.x, lamp.y, px, py, blocking)
	)
		return { x: dx / distance, y: dy / distance }
	// Off the mirror: the lamp seen in it, from behind the glass, shining
	// through where it is in the glass at the point.
	const lampSide = mirrorSide(lamp.x, lamp.y)
	if (lampSide <= 0 || mirrorSide(px, py) <= 0) return undefined
	const seenX = lamp.x - 2 * lampSide * MIRROR.facing.x
	const seenY = lamp.y - 2 * lampSide * MIRROR.facing.y
	const toX = px - seenX
	const toY = py - seenY
	const toLength = Math.hypot(toX, toY)
	if (toLength < 1e-6) return undefined
	const t = hitAlong(
		seenX,
		seenY,
		toX / toLength,
		toY / toLength,
		MIRROR_SEGMENT,
	)
	if (t === undefined || t > toLength) return undefined
	const qx = seenX + (toX / toLength) * t
	const qy = seenY + (toY / toLength) * t
	const first = Math.hypot(qx - lamp.x, qy - lamp.y)
	const second = Math.hypot(px - qx, py - qy)
	if (first + second / MIRROR_KEEPS > (lamp.reach ?? BEAM_REACH))
		return undefined
	if (!inBeam(lamp, qx - lamp.x, qy - lamp.y)) return undefined
	if (!clearBetween(lamp.x, lamp.y, qx, qy, walls)) return undefined
	if (!clearBetween(qx, qy, px, py, walls)) return undefined
	return { x: (px - qx) / second, y: (py - qy) / second }
}

// --- Where things are ---------------------------------------------------------------

/**
 * Where ghosts come out of, in the furniture: the grandfather clock in the
 * hall, the parlour's fireplace, the wardrobe and the rocking horse in the
 * bedroom, the portrait on the landing, and an old trunk in the attic. Each
 * its middle, where a ghost rises from.
 */
export const HAUNTS = [
	{ name: 'clock', x: MIDDLE - 120, y: G0 - 52 },
	{ name: 'fireplace', x: MIDDLE + 290, y: G0 - 30 },
	{ name: 'portrait', x: MIDDLE - 110, y: G1 - 96 },
	{ name: 'wardrobe', x: MIDDLE + 60, y: G1 - 50 },
	{ name: 'horse', x: MIDDLE + 300, y: G1 - 22 },
	{ name: 'trunk', x: MIDDLE + 20, y: G2 - 14 },
] as const
export type HauntName = (typeof HAUNTS)[number]['name']

/** Each storey's floor, and how far along it something can be put down. */
export const FLOORS = [
	{ y: G0, from: IN_L + 20, to: IN_R - 20 },
	{ y: G1, from: STAIR_A.top + 12, to: IN_R - 20 },
	{ y: G2, from: KNEE + 20, to: STAIR_B.top - 12 },
]
