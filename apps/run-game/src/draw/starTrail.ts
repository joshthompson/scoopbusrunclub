import type { JSX } from '@solidjs/web'
import { createController, createObjectSignal } from 'scoopjs'
import { RUNNER_SCALE } from '../game/constants'
import type { Racer, World } from '../game/world'

/**
 * A trail of stars, streaming out behind someone on skis or a snowboard,
 * like a magical exhaust: Eddie the Eagle's (see
 * `Playable['sprite']['trail']`). Each star's dropped where they were,
 * tick by tick, and left there in the world, drifting up a little,
 * twinkling and shrinking away: so it's a trail along the way they went,
 * never turning with them through a flip or a spin. Behind them.
 */

/** Gold, white, pink and sky blue: a little magic. */
const COLOURS = ['#ffe066', '#ffffff', '#ff9ad5', '#9be7ff']
/** How long each star lasts, in ticks; and how many are dropped a tick. */
const LIFE = 26
/** How fast someone has to be going for stars to stream out behind them. */
const FROM_SPEED = 1.5
/** How far up from their feet they stream out from: about their middle, low. */
const FROM_HEIGHT = 0.4

/** A star dropped: where, when, which colour, and which way it drifts. */
interface Star {
	x: number
	y: number
	at: number
	colour: string
	drift: number
}

/** A number between 0 and 1 for each `n`, the same every time. */
const hash = (n: number) => {
	const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453
	return x - Math.floor(x)
}

/** A star's cells, `size` 2 (a dot), 4 (a twinkle) or 6 (a four-pointed star), its middle at `x`, `y`. */
function cells(size: number): [number, number, number, number][] {
	if (size < 4) return [[0, 0, 2, 2]]
	if (size < 6)
		return [
			[-2, 0, 6, 2],
			[0, -2, 2, 6],
		]
	return [
		[-4, 0, 10, 2],
		[0, -4, 2, 10],
		[-2, -2, 6, 6],
	]
}

/** A star, twinkling. */
function paintStar(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	size: number,
	colour: string,
) {
	const cx = Math.round(x / 2) * 2
	const cy = Math.round(y / 2) * 2
	ctx.fillStyle = colour
	for (const [dx, dy, w, h] of cells(size)) ctx.fillRect(cx + dx, cy + dy, w, h)
}

/** How far round the trail its sprite's box reaches, from whoever's leaving it. */
const BOX = 360

/** One racer's trail: stars dropped behind them, tick by tick. */
function createTrail(world: World, racer: Racer) {
	const stars: Star[] = []
	let lastTick: number | undefined
	let lastX: number | undefined
	const body = racer.body
	const height = racer.runner.sprite.height * RUNNER_SCALE
	return createController({
		init: () => ({
			id: `star-trail-${racer.id}`,
			type: 'pacer',
			...createObjectSignal(body.x - BOX, 'x'),
			...createObjectSignal(body.feetY - BOX, 'y'),
			width: () => BOX * 2,
			height: () => BOX * 2,
			...createObjectSignal({} as JSX.CSSProperties, 'style'),
		}),
		draw: ({ ctx }) => {
			const now = world.ticks()
			const left = body.x - BOX
			const top = body.feetY - BOX
			ctx.save()
			for (const star of stars) {
				const age = now - star.at
				if (age < 0 || age >= LIFE) continue
				const fade = 1 - age / LIFE
				const twinkle = (star.at + now) % 6 < 3
				const size = fade > 0.6 ? (twinkle ? 6 : 4) : fade > 0.3 ? 4 : 2
				ctx.globalAlpha = Math.min(1, fade * 1.8)
				paintStar(
					ctx,
					star.x + star.drift * age - left,
					star.y - age * 0.6 - top,
					size,
					star.colour,
				)
			}
			ctx.restore()
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			$.setX(Math.round(body.x - BOX))
			$.setY(Math.round(body.feetY - BOX))
			const now = world.ticks()
			if (now === lastTick) return
			lastTick = now
			const speed = Math.abs(body.x - (lastX ?? body.x))
			lastX = body.x
			// Gone off: forgotten.
			while (stars.length && now - stars[0].at >= LIFE) stars.shift()
			if (racer.out || body.board === 0 || speed < FROM_SPEED) return
			// Dropped where they are, about their middle, a little either way.
			const n = now * 3 + racer.id.length
			stars.push({
				x: body.x - body.facing * 10 + (hash(n) - 0.5) * 12,
				y: body.feetY - height * FROM_HEIGHT + (hash(n + 1) - 0.5) * 22,
				at: now,
				colour: COLOURS[now % COLOURS.length],
				drift: (hash(n + 2) - 0.5) * 0.6,
			})
		},
	})
}

/** A trail behind everyone who leaves one (see `Playable['sprite']['trail']`). */
export function createStarTrails(world: World) {
	return world.racers
		.filter((r) => r.runner.sprite.trail === 'stars')
		.map((r) => createTrail(world, r))
}
