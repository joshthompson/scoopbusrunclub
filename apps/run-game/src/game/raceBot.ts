import { type Controls, NOTHING_HELD } from '../input'
import { GERM_REACH, germHeight } from './body'
import { inTunnel } from './cave'
import { GRAVITY, JUMP_SPEED, STAND_HEIGHT } from './constants'
import { GLIDING_MIDDLE, PACER_CRUISE } from './gliders'
import { canStepOff, duckUnder, hopAhead } from './pack'
import { platformAt } from './platforms'
import type { Body, Racer, World } from './world'

/**
 * A bot racing a course: in Team Mode, one making up a team a Player
 * short (see `multiplayer/Party.tsx`). It runs on, always, and gets past
 * what's in the way as the pack's Pacers do (see `pack.ts`): over a rock, a
 * hurdle or a puddle, across a Gap, on a girder if it's too wide, up onto a
 * Wall; down under a branch, and into a Tunnel; and on a glider, along at
 * the pack's height, through the Rings. Not as well as a Player: it's there
 * to make up the numbers, not to win.
 *
 * A jump goes on the press (see `stepRunner`), and is the whole of one only
 * held: so it holds jump for as long as it means to go up, and lets go
 * before the next. Each bot's its own, for what it's holding.
 */
export function createRaceBot() {
	/** How many more ticks it's holding jump for, or ducking for. */
	let holding = 0
	let ducking = 0
	/** How long it's been stood still, held up by something; and how many times it's tried to get past it. */
	let stuck = 0
	let tries = 0
	return (world: World, racer: Racer): Controls => {
		if (racer.out) return NOTHING_HELD
		const b = racer.body
		if (b.gliding) return glide(world, b)
		// In the air, steered: down onto a girder, not into a Gap.
		const run = {
			...NOTHING_HELD,
			...(b.grounded ? { right: true } : steer(world, b)),
		}
		if (holding > 0) {
			holding--
			return { ...run, up: true }
		}
		if (ducking > 0) {
			ducking--
			return { ...run, down: true }
		}
		// Let go, for a tick, so the next press is one.
		if (b.wasUp) return run
		// Waiting, on a girder, or for one: not stuck, meaning to be there.
		const riding = ride(world, b)
		const wide = riding ? undefined : tooWide(world, b)
		const waiting =
			riding === 'jump' || wide === 'jump' ? undefined : (riding ?? wide)
		if (waiting) {
			stuck = 0
			return waiting
		}
		stuck = b.grounded && Math.abs(b.vx) < STUCK_SPEED ? stuck + 1 : 0
		if (stuck > STUCK_TICKS) {
			// Over it, or under it: one, then the other.
			stuck = 0
			tries++
			if (tries % 2) holding = FULL_JUMP - 1
			else ducking = STUCK_DUCK
			return { ...run, up: tries % 2 === 1, down: tries % 2 === 0 }
		}
		const jump =
			riding === 'jump' || wide === 'jump' ? FULL_JUMP : jumpFor(world, b)
		if (jump) {
			holding = jump - 1
			return { ...run, up: true }
		}
		return { ...run, down: b.grounded && ducks(world, b) }
	}
}

/** How long it holds jump for the whole of one: till it's at the top of it. */
const FULL_JUMP = Math.ceil(JUMP_SPEED / GRAVITY)
/** How long the whole of one keeps it off the ground, on the flat. */
const FULL_AIR = (2 * JUMP_SPEED) / GRAVITY
/** And for a hop, over something low: about half of one. */
const HOP = Math.ceil(FULL_JUMP / 2)
/** Slower than this, on the ground, it's been stopped by something. */
const STUCK_SPEED = 0.5
/** And this long stopped, it jumps, or ducks, whatever it is. */
const STUCK_TICKS = 20
/** How long it ducks for, stuck, to get under it. */
const STUCK_DUCK = 40
/** How high a step up it doesn't need to jump: it runs up it. */
const STEP_UP = 10
/** How many ticks' running ahead it jumps a Gap from its edge, or a Wall from its foot. */
const GAP_LEAD = 4
const WALL_LEAD = 9
/** How many ticks' running ahead of something low it hops it, coming down past it; and of a Tunnel, ducks. */
const HOP_LEAD = 7
const TUNNEL_LEAD = 6
/** The widest Gap it'll jump, running: any wider, it waits for a girder across it. */
const LEAP_WIDTH = 240
/** How far short of a Gap's edge it stops, waiting. */
const EDGE_WAIT = 14
/** How high up, or down, a girder can be to jump onto. */
const GIRDER_UP = 80
const GIRDER_DOWN = 40

/** The speed it reckons with, ahead: running, or not much slower. */
const speedOf = (b: Body) => Math.max(b.vx, 2)

/**
 * How long to hold jump for, if it's time to: a Gap or a Wall just ahead, a
 * whole jump; something to hop, half of one. Only from the ground, or
 * swimming.
 */
function jumpFor(world: World, b: Body) {
	if (!b.grounded && !b.swimming) return 0
	const { terrain } = world
	const speed = speedOf(b)
	const gap = terrain.gaps.find(
		(g) => g.from > b.x && g.from - b.x < speed * GAP_LEAD + 8,
	)
	if (gap) return FULL_JUMP
	const wall = terrain.walls.find(
		(w) =>
			w > b.x &&
			w - b.x < speed * WALL_LEAD + 12 &&
			!terrain.inGap(w + 1) &&
			terrain.groundY(w + 1) < b.feetY - STEP_UP,
	)
	if (wall !== undefined) return FULL_JUMP
	// Not into a Tunnel's roof.
	if (ducks(world, b)) return 0
	if (germAhead(world, b, speed * HOP_LEAD + 20)) return FULL_JUMP
	if (hopAhead(world, b.x, b.feetY, speed * HOP_LEAD + 20)) return HOP
	return 0
}

/**
 * A Germ just ahead, within `reach`, low enough to run into: jumped, to
 * come down on it and pop it, or over it.
 */
function germAhead(world: World, b: Body, reach: number) {
	const ticks = world.ticks()
	return world.obstacles.some((state) => {
		const o = state.obstacle
		if (o.kind !== 'germ' || state.used || state.scooped) return false
		if (o.x - GERM_REACH < b.x || o.x - GERM_REACH - b.x > reach) return false
		const bottom = world.terrain.groundY(o.x) - germHeight(o, ticks)
		return bottom > b.feetY - STAND_HEIGHT
	})
}

/** Under a branch, or a tall hurdle; or into a Tunnel, or in one. */
function ducks(world: World, b: Body) {
	if (duckUnder(world, b.x)) return true
	if (!world.course.cave) return false
	const ahead = speedOf(b) * TUNNEL_LEAD
	for (let d = 0; d <= ahead; d += 10)
		if (inTunnel(world, b.x + d, world.terrain.groundY(b.x + d))) return true
	return false
}

/**
 * A Gap just ahead too wide to jump: stopped at its edge, waiting for a
 * girder across it to come by, and onto it once it's there.
 */
function tooWide(world: World, b: Body): Controls | 'jump' | undefined {
	if (!b.grounded || b.on !== undefined) return undefined
	const { terrain } = world
	const speed = speedOf(b)
	// As far as a jump carries it, at the speed it's going: on skis, far.
	const leap = Math.max(LEAP_WIDTH, speed * FULL_AIR * 0.8)
	const gap = terrain.gaps.find(
		(g) =>
			g.from > b.x && g.from - b.x < speed * 20 + 40 && g.to - g.from > leap,
	)
	if (!gap) return undefined
	// Only if a girder ever comes across it: or it's a jump, however wide.
	const across = world.platforms.some(
		(platform) =>
			!!platform.move &&
			platform.x < gap.to &&
			platform.x + platform.width + Math.abs(platform.move.x ?? 0) > gap.from,
	)
	if (!across) return undefined
	const ticks = world.ticks()
	const girder = world.platforms.some((platform) => {
		if (platform.broken) return false
		const at = platformAt(terrain, platform, ticks)
		return (
			at.left <= gap.from + 30 &&
			at.right > gap.from + 60 &&
			at.left < gap.to &&
			at.top > b.feetY - GIRDER_UP &&
			at.top < b.feetY + GIRDER_DOWN
		)
	})
	const edge = gap.from - EDGE_WAIT
	// Off the edge, onto it: the whole jump, held.
	if (girder && b.x > edge - speed * GAP_LEAD - 30) return 'jump'
	// Up to the edge, and stopped there.
	const stopping = b.vx * 8
	return {
		...NOTHING_HELD,
		right: b.x + stopping < edge,
		left: b.x + stopping > edge + 6,
	}
}

/**
 * Stood on a girder, moving: carried along on it, not run off its end
 * into a Gap, till there's somewhere to get off onto; then along it, and
 * off its end with a jump, in case it's going back.
 */
function ride(world: World, b: Body): Controls | 'jump' | undefined {
	if (b.on === undefined || !b.grounded) return undefined
	const platform = world.platforms[b.on]
	// Not a lift over the Ground: off it whenever, as anywhere.
	if (!platform?.move || !world.terrain.inGap(b.x)) return undefined
	const at = platformAt(world.terrain, platform, world.ticks())
	const end = at.right - 24
	if (canStepOff(world, at.right, at.top))
		return b.x + b.vx * GAP_LEAD >= end
			? 'jump'
			: { ...NOTHING_HELD, right: true }
	const stopping = Math.max(0, b.vx) * 8
	return {
		...NOTHING_HELD,
		right: b.x + stopping < end,
		left: b.x + stopping > end + 6,
	}
}

/**
 * On a glider: along at the pack's height over the sea (see `flyPacer`),
 * or the next Ring's, up or down to it, and through it.
 */
function glide(world: World, b: Body): Controls {
	const ring = world.boosts.find(
		(state) => state.boost.kind === 'ring' && state.boost.x > b.x + 40,
	)?.boost
	const want = ring
		? world.terrain.groundY(ring.x) -
			(ring.kind === 'ring' ? ring.height : 0) +
			GLIDING_MIDDLE
		: (world.course.sea?.level ?? world.terrain.groundY(b.x)) - PACER_CRUISE
	return {
		...NOTHING_HELD,
		right: true,
		up: b.feetY > want + 12,
		down: b.feetY < want - 12,
	}
}

/** How far ahead it looks, in the air, for where it'll come down; and how far under the Ground's top still lands on it. */
const LANDING_TICKS = 120
const LANDING_GIVE = 12

/**
 * In the air: on, if it'll come down on the Ground; if it'd come down in
 * a Gap, steered over the middle of a Platform under it, if there's one
 * to get to.
 */
function steer(world: World, b: Body) {
	const { terrain } = world
	const run = { left: false, right: true }
	// Where it'll come down, going on as it is.
	let x = b.x
	let y = b.feetY
	let vy = b.vy
	for (let t = 0; t < LANDING_TICKS; t++) {
		x += Math.max(b.vx, 0)
		vy += GRAVITY
		y += vy
		if (terrain.inGap(x)) continue
		const ground = terrain.groundY(x)
		// Down onto it, from over it: not under it, by then, against its side.
		if (y >= ground) {
			if (y - vy <= ground + LANDING_GIVE) return run
			break
		}
	}
	const ticks = world.ticks()
	let best: { middle: number; far: number } | undefined
	for (const platform of world.platforms) {
		if (platform.broken) continue
		const at = platformAt(terrain, platform, ticks)
		if (at.top < b.feetY - 4 || at.right < b.x - 60) continue
		const middle = (at.left + at.right) / 2
		const far = Math.abs(middle - b.x)
		if (far < 360 && (!best || far < best.far)) best = { middle, far }
	}
	if (!best) {
		// Nothing to come down on: back, to come down short of the Gap, and
		// jump it from there.
		const gap = terrain.gaps.find(
			(g) => g.from > b.x + 10 && g.from < b.x + 400,
		)
		return gap ? { left: true, right: false } : run
	}
	const by = best.middle - b.x - b.vx * 6
	return { left: by < -10, right: by > 10 }
}
