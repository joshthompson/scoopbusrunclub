import type { JSX } from '@solidjs/web'
import { createController, createObjectSignal } from 'scoopjs'
import eddieFly1 from '../assets/runners/eddie/fly-1.png'
import eddieFly2 from '../assets/runners/eddie/fly-2.png'
import eddieFly3 from '../assets/runners/eddie/fly-3.png'
import { RUNNER_SCALE } from '../game/constants'
import type { World } from '../game/world'
import { mirrored, paintPicture } from './paint/picture'

/**
 * A course's rescuer (see `Course['rescuer']`), The Slopes' Eddie the
 * Eagle: swooping down out of the sky onto whoever's fallen, and carrying
 * them on over it by the shoulders, his wings flapping all the way, till
 * he lets go of them. Over them, by where they are, as a goose carrying
 * someone is.
 */

/** Eddie flying: his wings up, level, down and level again, a picture each. */
const FLAPS = [eddieFly1, eddieFly2, eddieFly3, eddieFly2]
/** How long each picture's up, in ticks. */
const FLAP_TICKS = 6
const CELL = 2
const WIDTH = 48 * CELL
const HEIGHT = 32 * CELL
/** How far up from his bottom whoever he's carrying hangs: the top of their head, just under him. */
const GRIP = 8
/** How far up he swoops down from, as he comes for them, and how long it takes. */
const SWOOP_FROM = 260
const SWOOP_TICKS = 24

/** Where Eddie is drawn, carrying whoever he's rescuing, if anyone: his picture's top left. */
function rescuing(world: World) {
	for (const racer of world.racers) {
		const b = racer.body
		const carry = b.bubble
		if (!carry?.rescue) continue
		const since = world.ticks() - carry.at
		// Swooping down onto them, from up over them.
		const swoop =
			since < SWOOP_TICKS ? SWOOP_FROM * (1 - since / SWOOP_TICKS) ** 2 : 0
		const head = b.feetY - racer.runner.sprite.height * RUNNER_SCALE
		return {
			x: Math.round(b.x - WIDTH / 2),
			y: Math.round(head + GRIP - HEIGHT - swoop),
		}
	}
	return undefined
}

export function createRescue(world: World) {
	if (!world.course.rescuer) return []
	return [
		createController({
			init: () => ({
				id: 'rescuer',
				type: 'flyer',
				...createObjectSignal(0, 'x'),
				...createObjectSignal(0, 'y'),
				width: () => WIDTH,
				height: () => HEIGHT,
				...createObjectSignal({} as JSX.CSSProperties, 'style'),
			}),
			draw: ({ ctx, image }) => {
				if (!rescuing(world)) return
				const now = Math.max(0, world.ticks())
				const src = FLAPS[Math.floor(now / FLAP_TICKS) % FLAPS.length]
				// His pictures face left, as his run does: turned round, flying on.
				mirrored(ctx, WIDTH, () =>
					paintPicture(ctx, image, src, 0, 0, WIDTH, HEIGHT),
				)
			},
			onEnterFrame({ $ }) {
				const at = rescuing(world)
				$.setStyle({ visibility: at ? 'visible' : 'hidden' })
				if (!at) return
				$.setX(at.x)
				$.setY(at.y)
			},
		}),
	]
}
