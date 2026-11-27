import { GRAVITY, HITBOX_HALF_WIDTH, PATH_FRONT } from './constants'
import type { Body, World } from './world'

/**
 * A Secret (see `Secret`): down one of the course's Gaps, not a fall but a
 * way in, down its shaft into a cavern under the course. Whoever's in it
 * runs along its floor, as their Ground, under everything on the course
 * over it, to its far end, where someone's waiting to throw them back up
 * onto the course, high over it.
 *
 * It's under the course where it is: someone in it is as far along as
 * anyone over them, for the bus, the camera and the finish.
 */

/** How far down its Gap someone's gone, under its lip, before they're on their way down into it. */
const LIP = 40
/** How near its far end someone gets before they're thrown. */
const REACH = 14

/** Every way down into the Secret: its Gap, and any more it has (see `Secret['gaps']`). */
const waysIn = (secret: NonNullable<World['course']['secret']>) =>
	secret.gaps ?? [secret.gap]

/** Which of the Secret's ways in `x` is over, if any. */
const shaftAt = (world: World, x: number) => {
	const secret = world.course.secret
	return secret && waysIn(secret).find((g) => x > g.from && x < g.to)
}

/** Where the Secret's shaft is: its Gap, from its lip down to the cavern's roof. */
const inShaft = (world: World, x: number) => !!shaftAt(world, x)

/** The cavern's roof, over its floor. */
export const secretRoof = (world: World) => {
	const secret = world.course.secret
	return secret ? secret.floor - secret.room : 0
}

/**
 * Whether someone's down in the Secret, by where they are, not how they
 * got there: so a Remote Player's screen knows it too, without being told.
 */
export function underground(world: World, b: Pick<Body, 'x' | 'feetY'>) {
	const secret = world.course.secret
	if (!secret || b.x < secret.from || b.x > secret.to) return false
	return b.feetY > world.terrain.groundY(b.x) + LIP
}

/**
 * How far under a bridged Gap's deck someone has to be to be on their way
 * in: through it at all, or they'd be across it, going fast, before
 * they'd fallen as far as its lip.
 */
const UNDER_BRIDGE = 4

/** Gone down the Secret's Gap past its lip, this tick: on their way in. */
export function goingIn(world: World, b: Body) {
	// Down stairs, there's no Gap to go down: see `dropsThrough`.
	if (world.course.secret?.stairs) return false
	const lip = world.course.secret?.bridged ? UNDER_BRIDGE : LIP
	return (
		!b.secret &&
		!b.grounded &&
		inShaft(world, b.x) &&
		b.feetY > world.terrain.groundY(b.x) + lip
	)
}

/**
 * Kept in the Secret: down its shaft, between its sides, for as long as
 * any of them's up over its roof, however fast they were going in (they
 * were in it to go in, so they're kept in it); once under its roof,
 * between the cavern's ends.
 */
export function keepIn(world: World, b: Body, height: number) {
	const secret = world.course.secret
	if (!secret) return
	// Under stairs, its "shaft" is just the room under them: along it,
	// however high up under them.
	const shaft = shaftAt(world, b.x) ?? secret.gap
	const [left, right] =
		b.feetY - height < secretRoof(world) && !secret.stairs && !b.ladder
			? [shaft.from, shaft.to]
			: [secret.from, secret.to]
	// Down a pit in its floor, or out of a hole in it: between its walls.
	const pit = pitOf(world)
	const [from, to] =
		pit && b.feetY > secret.floor + 2 && b.x > pit[0] - 20 && b.x < pit[1] + 20
			? [pit[0] + HITBOX_HALF_WIDTH, pit[1] - HITBOX_HALF_WIDTH]
			: [left + HITBOX_HALF_WIDTH, right - HITBOX_HALF_WIDTH]
	const kept = Math.max(from, Math.min(to, b.x))
	// Into a wall: stopped by it, not still going, to fly on along under
	// the roof the moment they're down past it.
	if (kept !== b.x) b.vx = 0
	b.x = kept
}

/** How far into the top of a well someone can come down, a tick, and still be coming down onto it. */
const WELL_GIVE = 6

/** A Secret's well (see `Secret['well']`): along, from and to, and the top of its rim. */
function wellOf(world: World) {
	const secret = world.course.secret
	if (!secret?.well) return undefined
	const { gap, well } = secret
	const middle = (gap.from + gap.to) / 2
	return {
		from: gap.from - well.lip,
		to: gap.to + well.lip,
		top: world.terrain.groundY(middle) - well.rim,
	}
}

/** On a Ride, carried, in a cart or on something: over a well, not into it. */
const ridingOver = (b: Body) =>
	b.mount > 0 ||
	b.carried > 0 ||
	b.cart !== undefined ||
	b.on !== undefined ||
	!!b.bed

/**
 * Coming down onto the top of a Secret's well this tick (see
 * `Secret['well']`), anywhere on it: on their way down it, feet first. Not
 * on a Ride, nor carried, nor in a cart: they'd only ride on over it. Before
 * they've fallen this tick, so falling onto it, not through it.
 */
export function dropsIn(world: World, b: Body) {
	const well = wellOf(world)
	if (!well || b.secret || b.grounded || b.vy <= 0 || ridingOver(b))
		return false
	return (
		b.x > well.from &&
		b.x < well.to &&
		b.feetY <= well.top + WELL_GIVE &&
		b.feetY + b.vy >= well.top
	)
}

/**
 * Run into the side of a Secret's well this tick, from `from` along, low
 * enough to hit it rather than clear it: tripped on it, as on a rock. Once,
 * as they get to it, not all the way over it.
 */
export function intoWell(world: World, b: Body, from: number) {
	const well = wellOf(world)
	if (!well || b.secret || ridingOver(b) || b.feetY <= well.top) return false
	const left = (x: number) => x - HITBOX_HALF_WIDTH
	const right = (x: number) => x + HITBOX_HALF_WIDTH
	return (
		(right(from) <= well.from && right(b.x) > well.from) ||
		(left(from) >= well.to && left(b.x) < well.to)
	)
}

/**
 * The cavern's roof over `x`, to bump a head on, jumping: none under its
 * shaft. Under stairs, the underside of whatever's over it there, the
 * stairs themselves or a deck (see `Secret['stairs']`).
 */
export const secretCeiling = (world: World, x: number) => {
	if (world.course.secret?.stairs) return underside(world, x)
	return inShaft(world, x) ? undefined : secretRoof(world)
}

/** The underside of the Ground over `x`: its path's front edge, where the Cave's front starts under it. */
export const underside = (world: World, x: number) =>
	Math.round(world.terrain.groundY(x) / 2) * 2 + PATH_FRONT + 2

/**
 * Ducking on a Secret's stairs this tick (see `Secret['stairs']`): stood on
 * them, on their feet, not on a Ride: down through them they go, to the
 * floor under them.
 */
export function dropsThrough(world: World, b: Body, down: boolean) {
	const secret = world.course.secret
	if (!secret?.stairs || b.secret || !down || !b.grounded) return false
	if (b.mount > 0 || b.carried > 0 || b.cart !== undefined) return false
	if (b.on !== undefined || b.bed) return false
	return b.x > secret.gap.from && b.x < secret.gap.to
}

/** Whether someone in the Secret has got to whoever's waiting at its far end. */
export const atLaunch = (world: World, b: Body) =>
	b.secret === 'in' &&
	!!world.course.secret &&
	b.x >= world.course.secret.launch - REACH

/**
 * Whether someone's down in the Secret, coming up to whoever's at its far
 * end, near enough for them to call out (see `Secret['greets']`): by where
 * they are, so a Remote Player's screen knows it too.
 */
export function comingAtLaunch(world: World, b: Pick<Body, 'x' | 'feetY'>) {
	const secret = world.course.secret
	if (!secret?.greets || !underground(world, b)) return false
	return b.x >= secret.launch - secret.greets.near && b.x < secret.launch
}

/**
 * Thrown: straight up, far enough to clear the course over them by the
 * Secret's `peak`, and on, to come down on it about its `land` along.
 */
export function fling(world: World, b: Body) {
	const secret = world.course.secret
	if (!secret) return
	const { groundY } = world.terrain
	// Out of a cave mouth, low, over its floor; or up over the course.
	const top = secret.outByMouth
		? secret.floor - secret.peak
		: Math.min(groundY(b.x), groundY(secret.land)) - secret.peak
	const up = Math.sqrt(2 * GRAVITY * (b.feetY - top))
	const down = Math.sqrt((2 * (groundY(secret.land) - top)) / GRAVITY)
	b.secret = 'flung'
	b.grounded = false
	b.jumping = false
	b.ducking = false
	b.on = undefined
	b.bed = undefined
	b.vy = -up
	// Up a duct, up the middle of it.
	if (secret.duct) b.x = secret.launch
	b.vx = secret.duct ? 0 : (secret.land - b.x) / (up / GRAVITY + down)
	b.facing = 1
}

/**
 * Flying, thrown: no getting in the way of it, through the rock and up
 * over the course, till they're over it again and on their way down onto
 * it. From there, they're falling as anyone is, to land wherever they come
 * down. Whether that's now: out of it.
 */
export function flyOut(world: World, b: Body) {
	const secret = world.course.secret
	// Blown up a duct: straight up it, till they're out of the grate at its
	// top; then on, over to where they're to come down.
	if (secret?.duct) {
		const { groundY } = world.terrain
		const out = b.feetY < groundY(b.x)
		const drop = groundY(secret.land) - b.feetY
		const time = (-b.vy + Math.sqrt(b.vy * b.vy + 2 * GRAVITY * drop)) / GRAVITY
		b.vx = out ? (secret.land - b.x) / Math.max(1, time) : 0
	}
	b.x += b.vx
	b.vy += GRAVITY
	b.feetY += b.vy
	if (b.vy <= 0 || b.feetY >= world.terrain.groundY(b.x)) return false
	b.secret = undefined
	return true
}

/**
 * A pit in the Secret's floor, if it has one, from and to along: its
 * coaster's (see `Coaster['leap']`), or the hole out to its lifeboat (see
 * `SecretLifeboat`).
 */
function pitOf(world: World): [number, number] | undefined {
	const secret = world.course.secret
	const hole = secret?.lifeboat?.hole
	return secret?.coaster?.leap?.pit ?? (hole && [hole.from, hole.to])
}

/**
 * Whether `x` is over a pit in the Secret's floor (see `pitOf`): no floor
 * under it, a Gap, down there.
 */
export function inPit(world: World, x: number) {
	const pit = pitOf(world)
	return !!pit && x > pit[0] && x < pit[1]
}

/**
 * In a Secret with sludge on its floor (see `Secret['sludge']`), stood in
 * it: wading, slowed right down.
 */
export const inSludge = (world: World, b: Body) =>
	b.secret === 'in' &&
	!!world.course.secret?.sludge &&
	b.grounded &&
	b.ladder === undefined

/** How near a ladder someone has to be, along, to climb it; and how fast they climb. */
const LADDER_REACH = 18
const CLIMB_SPEED = 3.2

/**
 * At one of the Secret's ladders (see `Secret['ladders']`), holding up,
 * stood at its foot or jumped into it: onto it, to climb. Whether they are.
 */
export function ontoLadder(world: World, b: Body, up: boolean) {
	const ladders = world.course.secret?.ladders
	if (!ladders || b.secret !== 'in' || !up || b.ladder !== undefined)
		return false
	const ladder = ladders.find((x) => Math.abs(b.x - x) < LADDER_REACH)
	if (ladder === undefined) return false
	b.ladder = ladder
	b.grounded = false
	b.jumping = false
	b.ducking = false
	b.vx = 0
	b.vy = 0
	return true
}

/**
 * Up a ladder, a tick: up it, as long as up's held, to the top, and out
 * onto the course over the Secret, stood on it. Whether they're out.
 */
export function climbLadder(world: World, b: Body, up: boolean) {
	const x = b.ladder
	if (x === undefined) return false
	b.x = x
	b.vx = 0
	b.vy = up ? -CLIMB_SPEED : 0
	b.feetY += b.vy
	b.facing = 1
	const top = world.terrain.groundY(x)
	if (b.feetY > top) return false
	// Out, onto the floor over it.
	b.feetY = top
	b.floor = top
	b.ladder = undefined
	b.secret = undefined
	b.grounded = true
	b.vy = 0
	return true
}

/**
 * The floor under something at `x`, its feet at `feetY`: the Secret's, if
 * it's down in it (a Ride left in the proper sewers, a toilet on wheels),
 * or the Ground.
 */
export function floorUnder(
	world: Pick<World, 'course' | 'terrain'>,
	x: number,
	feetY: number,
) {
	const secret = world.course.secret
	const ground = world.terrain.groundY(x)
	if (secret && x >= secret.from && x <= secret.to && feetY > ground + LIP)
		return secret.floor
	return ground
}
