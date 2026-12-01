import type { World } from './world'

/**
 * A minigame that's been decided but not yet ended: the winner (everyone on
 * the winning team, where places are shared) dances stood still, and everyone
 * else sits down. Not anyone who's in some state of their own: out, in the
 * water, buried, on a ride or a board, held by something, or already
 * dancing (done). Whatever the minigame's own `step` has put them in wins.
 * Run after it on the Host, and on a phone once the order's arrived.
 */
export function danceAndSit(world: World) {
	const run = world.minigame
	const order = world.order()
	if (!run || !order) return
	for (const racer of world.racers) {
		const b = racer.body
		const place = run.placeOf?.(racer) ?? order.indexOf(racer) + 1
		const unfree =
			racer.out ||
			run.out(racer) ||
			b.swimming ||
			b.paddling ||
			b.buriedAt !== undefined ||
			b.coffin ||
			b.lifeboat ||
			b.floating ||
			b.skate ||
			b.mount > 0 ||
			b.held > 0
		if (unfree) continue
		if (place === 1) b.celebrating = true
		else if (!b.celebrating && b.grounded) b.ducking = true
	}
}
