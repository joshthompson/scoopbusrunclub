import type { JSX } from '@solidjs/web'
import { createController, createObjectSignal } from 'scoopjs'
import { WRECK, WRECK_FRONT } from '../courses/kit/cliffWreck'
import { RUNNER_SCALE } from '../game/constants'
import type { World } from '../game/world'
import { wreckAt, wreckPirate } from '../game/wreck'
import { FISH_BEARD, FISH_BEARD_THROW } from '../runners/bonus'
import { paintPicture } from './paint/picture'
import { rideLook } from './rideLook'

/**
 * The Cliff's shipwreck (see `Course['wreck']`), out on the sea: its hull,
 * behind everything flying over it, its foot under the waves; its pirate,
 * Fish Beard, up out of his hatch, grabbing whoever's come down on its
 * deck and throwing them back up; and its near rail, in front of them.
 */

const PIRATE_WIDTH = FISH_BEARD.sprite.width * RUNNER_SCALE
const PIRATE_HEIGHT = FISH_BEARD.sprite.height * RUNNER_SCALE

export function createWreck(world: World) {
	const at = wreckAt(world.course)
	if (!at) return []
	const picture = (
		id: string,
		type: string,
		asset: string,
	): ReturnType<typeof createController> =>
		createController({
			init: () => ({
				id,
				type,
				x: () => Math.round(at.left),
				y: () => Math.round(at.top),
				width: () => at.width,
				height: () => at.height,
			}),
			draw: ({ ctx, image }) =>
				paintPicture(ctx, image, asset, 0, 0, at.width, at.height),
		})
	// His own glider, his pirate one, held up over his head, while he's got someone.
	const ride = rideLook(world.course)
	const glider = ride.rare ?? ride
	const { width, height } = ride
	const pirate = createController({
		frames: FISH_BEARD_THROW,
		drawReach: { top: height, left: width, right: width },
		draw: ({ ctx, drawDefault, image }) => {
			drawDefault()
			if (wreckPirate(world) !== 'grabbing') return
			paintPicture(
				ctx,
				image,
				glider.picture('sit'),
				Math.round((PIRATE_WIDTH - width) / 2),
				-height + 10,
				width,
				height,
				glider.shadow,
			)
		},
		init: () => ({
			id: 'wreck-pirate',
			type: 'pacer',
			x: () => Math.round(at.hatch - PIRATE_WIDTH / 2),
			y: () => Math.round(at.deck - PIRATE_HEIGHT),
			width: () => PIRATE_WIDTH,
			height: () => PIRATE_HEIGHT,
			// Drawn facing left: facing whoever comes down on his deck, from behind.
			...createObjectSignal(1, 'xScale'),
			...createObjectSignal(0 as number | undefined, 'frame'),
			...createObjectSignal('pause' as 'play' | 'pause', 'state'),
			...createObjectSignal({} as JSX.CSSProperties, 'style'),
		}),
		onEnterFrame({ $ }) {
			const doing = wreckPirate(world)
			$.setStyle({ visibility: doing === 'hiding' ? 'hidden' : 'visible' })
			$.setFrame(doing === 'throwing' ? 1 : 0)
		},
	})
	return [
		picture('wreck', 'scenery', WRECK.asset),
		pirate,
		picture('wreck-front', 'hazard-front', WRECK_FRONT.asset),
	]
}
