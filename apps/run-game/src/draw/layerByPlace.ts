import type { Scene } from 'scoopjs'
import type { Racer, World } from '../game/world'

/**
 * Everyone racing, in the order they're placed: whoever's finished, first
 * to finish first; then everyone else, furthest along first; level, in
 * Player order.
 */
export function inPlaceOrder(racers: Racer[]): Racer[] {
	return racers
		.map((racer, i) => ({ racer, i }))
		.sort((a, b) => {
			const aDone = a.racer.out === 'finished'
			const bDone = b.racer.out === 'finished'
			if (aDone !== bDone) return aDone ? -1 : 1
			if (aDone) return a.racer.outAt - b.racer.outAt || a.i - b.i
			return b.racer.body.x - a.racer.body.x || a.i - b.i
		})
		.map(({ racer }) => racer)
}

/**
 * In a race, whoever's ahead is drawn over whoever's behind, however close
 * they are, rather than whoever joined first: each tick the racers' sprites
 * swap places in the scene's list when the order they're placed in has
 * changed, as the canvas draws sprites of one type in the list's order,
 * the last over the rest. Their own places in the list, so nothing else
 * moves; and still each its own sprite, so a scooped one's `z-index` still
 * puts it over everything. Not in a minigame, where further along isn't
 * ahead.
 */
export function layerByPlace(scene: Scene, world: World) {
	if (world.minigame) return
	let drawn = ''
	scene.tickers.add(() => {
		const order = inPlaceOrder(world.racers)
		const ids = order.map((racer) => `player-${racer.id}`)
		const key = ids.join()
		if (key === drawn) return
		drawn = key
		const entries = scene.controllers.get()
		const theirs = new Map(
			entries.filter(({ id }) => ids.includes(id)).map((e) => [e.id, e]),
		)
		// Back to front: the leader last, drawn over the rest.
		const backToFront = ids.toReversed().flatMap((id) => theirs.get(id) ?? [])
		if (backToFront.length !== theirs.size) return
		let next = 0
		scene.controllers.set(
			entries.map((entry) =>
				theirs.has(entry.id) ? backToFront[next++] : entry,
			),
		)
	})
}
