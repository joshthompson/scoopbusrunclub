/**
 * A trail of stars, streaming out behind someone on skis or a snowboard,
 * like a magical exhaust: Eddie the Eagle's (see `Playable['sprite']['trail']`).
 * Each star's where it would be, thrown off behind them `age` ticks ago
 * and left behind since, by the tick and how fast they're going, so it's
 * the same on every screen. Twinkling, and shrinking as it goes. In their
 * own box, as their picture's drawn, facing left: behind them's its right.
 */

/** Gold, white, pink and sky blue: a little magic. */
const COLOURS = ['#ffe066', '#ffffff', '#ff9ad5', '#9be7ff']
/** How many stars are out at once, and how long each lasts, in ticks. */
const STARS = 12
const LIFE = 22
/** How fast someone has to be going for them to stream out. */
const FROM_SPEED = 1.5

/** How far past their box's sides a trail reaches, for the Draw Hook. */
export const STAR_TRAIL_REACH = { right: 140, top: 24 }

/** A star, `size` 2 (a dot), 4 (a twinkle) or 6 (a four-pointed star), its middle at `x`, `y`. */
function star(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	size: number,
	colour: string,
) {
	const cx = Math.round(x / 2) * 2
	const cy = Math.round(y / 2) * 2
	ctx.fillStyle = colour
	ctx.fillRect(cx, cy, 2, 2)
	if (size < 4) return
	ctx.fillRect(cx - 2, cy, 6, 2)
	ctx.fillRect(cx, cy - 2, 2, 6)
	if (size < 6) return
	ctx.fillRect(cx - 4, cy, 10, 2)
	ctx.fillRect(cx, cy - 4, 2, 10)
}

/**
 * The trail behind someone `width` by `height`, going `speed` px a tick,
 * `now` ticks in: streaming out from about their middle, low down by their
 * board, drifting up a little as it's left behind.
 */
export function paintStarTrail(
	ctx: CanvasRenderingContext2D,
	{
		width,
		height,
		speed,
		now,
	}: { width: number; height: number; speed: number; now: number },
) {
	if (speed < FROM_SPEED) return
	ctx.save()
	for (let i = 0; i < STARS; i++) {
		const age = (now + i * 2) % LIFE
		const left = 1 - age / LIFE
		// Left behind as they go on, a little slower than them, and spread up and down.
		const x = width * 0.55 + age * (speed * 0.75 + 0.6)
		const spread = ((i * 7) % 5) - 2
		const y = height * 0.62 + spread * 3 - age * 0.5
		// Twinkling: bigger, then smaller, as it goes.
		const twinkle = (now + i) % 6 < 3
		const size = left > 0.6 ? (twinkle ? 6 : 4) : left > 0.3 ? 4 : 2
		ctx.globalAlpha = Math.min(1, left * 1.6)
		star(ctx, x, y, size, COLOURS[i % COLOURS.length])
	}
	ctx.restore()
}
