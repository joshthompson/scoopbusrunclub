import type { Obstacle } from '../courses/types'
import type { ObstacleState, World } from './world'

/**
 * The Pyramids' Sandfalls (see `Obstacle`'s `sandfall`): sand pouring
 * down out of the roof, from when anyone racing comes near, onto a heap on
 * the path that grows, higher and wider, the longer it's left. A heap's
 * Ground, raised: up and over it, bogged down, or jump it. The bus clears
 * it. When it was set off goes in its `flown`, by the race's clock, and
 * when the bus cleared it in its `scooped`, so a Remote Player's screen
 * has the same heaps.
 */

type Sandfall = Extract<Obstacle, { kind: 'sandfall' }>

/** How near anyone racing gets to one before it starts pouring in earnest. */
const NEAR = 900
/** How long a heap takes to grow to its highest, and how high that is. */
export const SAND_FILL = 600
export const SAND_HIGH = 44
/** How far a heap spreads either side of its middle: to start with, and more for every px higher. */
const SPREAD = 16
const SPREAD_PER = 2.2
/** How long the bus takes to clear one, scattering it. */
export const SAND_CLEARED = 14

/** Starts pouring any Sandfall someone racing has got near, this tick. */
export function wakeSandfalls(world: World) {
	for (const state of sandfalls(world)) {
		if (state.flown !== undefined) continue
		const o = state.obstacle as Sandfall
		if (
			world.racers.some(
				(r) => !r.out && !r.body.secret && r.body.x > o.x - NEAR,
			)
		)
			state.flown = world.raceTicks()
	}
}

/**
 * A Sandfall's heap now: how high, and how far it spreads either side of
 * its middle. Nothing, till it's set off; shrinking away, as the bus
 * clears it.
 */
export function sandHeap(
	world: Pick<World, 'raceTicks' | 'ticks'>,
	state: Pick<ObstacleState, 'flown' | 'scooped'>,
) {
	if (state.flown === undefined) return { height: 0, half: 0 }
	const since = Math.max(0, world.raceTicks() - state.flown)
	// Its sand piling up as it pours: a heap's height, as its sand goes in.
	let height = SAND_HIGH * Math.sqrt(Math.min(1, since / SAND_FILL))
	const half = SPREAD + height * SPREAD_PER
	if (state.scooped)
		height *= Math.max(0, 1 - (world.ticks() - state.scooped.at) / SAND_CLEARED)
	return { height, half }
}

/** How high a heap of `height`, spreading `half` either side, is `off` px from its middle: a round mound. */
export const moundAt = (height: number, half: number, off: number) => {
	const across = Math.abs(off) / half
	return across >= 1 ? 0 : height * (1 - across * across)
}

/** The Sandfalls among `world`'s obstacles, found once. */
const found = new WeakMap<ObstacleState[], ObstacleState[]>()
function sandfalls(world: Pick<World, 'obstacles'>) {
	let list = found.get(world.obstacles)
	if (!list) {
		list = world.obstacles.filter((s) => s.obstacle.kind === 'sandfall')
		found.set(world.obstacles, list)
	}
	return list
}

/** How far the heaps raise the Ground at `x`, to the 2 px grid: the highest of them there. */
export function sandOver(
	world: Pick<World, 'obstacles' | 'raceTicks' | 'ticks'>,
	x: number,
) {
	let over = 0
	for (const state of sandfalls(world)) {
		const { height, half } = sandHeap(world, state)
		if (!height) continue
		over = Math.max(over, moundAt(height, half, x - state.obstacle.x))
	}
	return Math.round(over / 2) * 2
}
