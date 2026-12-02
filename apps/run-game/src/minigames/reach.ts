import { RUNNER_SCALE } from '../game/constants'
import type { Body, Racer } from '../game/world'

/**
 * In a minigame where everyone's hat reaches as high, whoever's wearing
 * it (Jughead's jug, Fruit Kebab's sword): how tall the tallest playing is,
 * stood, in px, by each of their bodies. The shorter wear it on something
 * longer to make it up: a lift under the jug, a longer blade.
 */
const tallest = new WeakMap<Body, number>()

/** Everyone in `racers` wearing their hat as high as the tallest of them would. Every screen does it, as the game starts. */
export function reachAsTallest(racers: Racer[]) {
	const tall = Math.max(
		0,
		...racers.map((r) => r.runner.sprite.height * RUNNER_SCALE),
	)
	for (const r of racers) tallest.set(r.body, tall)
}

/** How tall `body` wears their hat as if they were, stood: the tallest playing, or their own height (`own`), if they're taller. */
export const tallAs = (body: Body, own: number) =>
	Math.max(own, tallest.get(body) ?? own)
