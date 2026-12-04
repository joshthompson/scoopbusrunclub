import { type DrawPainting, type DrawReach, createController } from 'scoopjs'
import type { JSX } from 'solid-js'
import { scoopFlight } from '../game/step'
import type { ObstacleState, World } from '../game/world'

/** A point in a Sprite's box, from its top left. */
interface Point {
	x: number
	y: number
}

/**
 * An Obstacle the bus can scoop up, standing on the ground at `x` as a
 * fixture does until then, and flying off, spinning, after. It flies
 * along with its box: the canvas leaves out whatever's boxed off the
 * screen, and a box left behind would go off it while what was scooped is
 * still up in the air, ahead.
 */
export function createScoopable(options: {
	id: string
	type: string
	x: number
	/** How far its bottom goes into the ground. */
	sink?: number
	width: number
	height: number
	world: World
	state: ObstacleState
	draw: (painting: DrawPainting) => void
	/** How far its Draw Hook paints past its box: see `drawReach`. */
	drawReach?: DrawReach
	/** What it spins round, flying: its middle, unless it's somewhere else in its art. */
	spin?: Point
	/**
	 * How it lies on the ground, if not upright: a CSS `transform` about
	 * `origin`. It flies inside that.
	 */
	lie?: { transform: string; origin: Point }
	/** The rest of its style. */
	style?: () => JSX.CSSProperties
}) {
	const { world, state, width, height, lie } = options
	const left = options.x - width / 2
	const top = world.terrain.groundY(options.x) - height + (options.sink ?? 0)
	const spin = options.spin ?? { x: width / 2, y: height / 2 }
	/** What its style turns it round: its middle, unless it lies otherwise. */
	const origin = lie?.origin ?? { x: width / 2, y: height / 2 }
	/**
	 * Its flight, as a `transform` after how it lies: on from where it was,
	 * spinning round `spin`.
	 */
	const flight = () => {
		const { scooped } = state
		if (!scooped) return undefined
		const { x, y, spin: turn } = scoopFlight(scooped, world.ticks())
		const dx = spin.x - origin.x
		const dy = spin.y - origin.y
		return `translate(${x + dx}px, ${y + dy}px) rotate(${turn}deg) translate(${-dx}px, ${-dy}px)`
	}
	return createController({
		// Scooped, and flying, by its obstacle's state, which isn't a signal:
		// read afresh every paint.
		volatile: true,
		draw: options.draw,
		drawReach: options.drawReach,
		init: () => ({
			id: options.id,
			type: options.type,
			x: () => left,
			y: () => top,
			width: () => width,
			height: () => height,
			// `scooped` isn't a signal: reading the tick keeps it up to date.
			style: () => {
				const own = options.style?.() ?? {}
				const transform = [lie?.transform, flight()].filter(Boolean).join(' ')
				if (!transform) return own
				return {
					...own,
					transform,
					'transform-origin': `${origin.x}px ${origin.y}px`,
				}
			},
		}),
	})
}
