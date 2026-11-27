import type { Obstacle } from '../courses/types'
import { BOULDER_SIZE } from '../draw/art/boulder'
import type { World } from './world'

/**
 * The Pyramids' boulders (see `Obstacle`'s `boulder`): out of a hole at
 * the top of a slope, one every so often, rolling down it at whoever's
 * climbing, and smashing at its foot. Where each one is follows from the
 * tick alone, so a Remote Player's screen has them rolling the same; and
 * from where the bus is, which they smash on too.
 */

type Boulder = Extract<Obstacle, { kind: 'boulder' }>

/** How fast one rolls down the slope, along it, a tick. */
export const BOULDER_SPEED = 3
/** How long one takes to smash, at the foot: its dust. */
export const BOULDER_SMASH = 24
/** How far it's sunk into the slope, so it's rolling on it, not perched. */
const SINK = 2

/** How far round one has turned, rolled `rolled` px: a frame of four, a twelfth of a turn apart (see `BOULDER_FRAMES`). */
const frameOf = (rolled: number) =>
	Math.floor(rolled / ((Math.PI * BOULDER_SIZE) / 12)) % 4

/**
 * Each boulder now: `rolling`, its middle at `x`, `y`, and its frame; or
 * `smashed` at the foot, or on the bus, `since` ticks ago. The same on
 * every screen for the same tick.
 */
export function bouldersAt(
	world: Pick<World, 'terrain' | 'ticks' | 'bus'>,
	o: Boulder,
) {
	const now = world.ticks()
	const length = o.x - o.to
	const rolls = length / BOULDER_SPEED
	const phase = o.phase ?? 0
	const out: (
		| { phase: 'rolling'; x: number; y: number; frame: number }
		| { phase: 'smashed'; x: number; y: number; since: number }
	)[] = []
	// Every one let go that's still rolling, or smashing.
	const last = Math.floor((now - phase) / o.every)
	for (let k = last; k * o.every + phase > now - rolls - BOULDER_SMASH; k--) {
		const age = now - (k * o.every + phase)
		if (age < 0) continue
		const rolled = Math.min(length, age * BOULDER_SPEED)
		let x = o.x - rolled
		// Into the front of the bus, if it's on the slope: smashed on it.
		const bus = world.bus.frontX
		let since = age - rolls
		if (bus > o.to && bus < o.x && x <= bus) {
			since = (bus - x) / BOULDER_SPEED
			x = bus
		}
		const ground = world.terrain.groundY(x)
		const y = ground - BOULDER_SIZE / 2 + SINK
		if (since >= BOULDER_SMASH) continue
		out.push(
			since >= 0
				? { phase: 'smashed', x, y: ground, since }
				: { phase: 'rolling', x, y, frame: frameOf(rolled) },
		)
	}
	return out
}
