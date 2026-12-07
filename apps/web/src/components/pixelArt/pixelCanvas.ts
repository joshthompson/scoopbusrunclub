import { onCleanup } from 'solid-js'
import { PixelPainter } from '../pixelGraph/painter'

/**
 * Pixel art drawn in code: scenes painted into a canvas at their own small
 * size, one canvas pixel to a pixel of the art, and blown up by CSS with
 * `image-rendering: pixelated`.
 */

/** A sprite's colours, by the letter it's drawn with. `.` is see-through. */
export type Palette = Record<string, string>

/**
 * Draws a hand-drawn sprite, its rows of palette letters, with its top left
 * at `x`, `y`. `flip` mirrors it.
 */
export function drawSprite(
	ctx: CanvasRenderingContext2D,
	rows: readonly string[],
	palette: Palette,
	x: number,
	y: number,
	flip = false,
) {
	for (let r = 0; r < rows.length; r++) {
		const row = rows[r]
		for (let c = 0; c < row.length; c++) {
			const colour = palette[row[c]]
			if (!colour) continue
			ctx.fillStyle = colour
			ctx.fillRect(x + (flip ? row.length - 1 - c : c), y + r, 1, 1)
		}
	}
}

/** One cell. */
export function dot(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	colour: string,
) {
	ctx.fillStyle = colour
	ctx.fillRect(Math.round(x), Math.round(y), 1, 1)
}

/** A painter with whole cells for units, for lines and the pixel font. */
export function painterFor(ctx: CanvasRenderingContext2D) {
	return new PixelPainter(ctx, 1, (colour) => colour)
}

/**
 * A number from `seed` that looks random but is the same every time, so
 * scattered stars and grass stay put from one frame to the next.
 */
export function noise(seed: number) {
	const x = Math.sin(seed * 12.9898) * 43758.5453
	return x - Math.floor(x)
}

const reducedMotion = () =>
	window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/**
 * Keeps a canvas's scene drawn: `draw` is given the seconds since it
 * started, `fps` times a second, while it's anywhere near the screen. With
 * reduced motion it's drawn once, at `stillAt` seconds.
 *
 * Use it as the canvas's `ref`.
 */
export function animatePixelCanvas(
	canvas: HTMLCanvasElement,
	options: {
		fps: number
		draw: (ctx: CanvasRenderingContext2D, seconds: number) => void
		stillAt?: number
	},
) {
	const ctx = canvas.getContext('2d')
	if (!ctx) return
	ctx.imageSmoothingEnabled = false

	if (reducedMotion()) {
		// After the layout has settled, so a draw that reads the canvas's
		// size gets it.
		queueMicrotask(() => options.draw(ctx, options.stillAt ?? 0))
		return
	}

	let visible = true
	let frame = 0
	let last = Number.NEGATIVE_INFINITY
	const start = performance.now()
	const step = 1000 / options.fps

	const tick = (now: number) => {
		frame = requestAnimationFrame(tick)
		if (!visible || now - last < step) return
		last = now
		// A frame's time is when it started, which can be a moment before
		// this did.
		options.draw(ctx, Math.max(0, now - start) / 1000)
	}
	frame = requestAnimationFrame(tick)

	const observer = new IntersectionObserver(
		([entry]) => {
			visible = entry.isIntersecting
		},
		{ rootMargin: '100px' },
	)
	observer.observe(canvas)

	onCleanup(() => {
		cancelAnimationFrame(frame)
		observer.disconnect()
	})
}

/** Eases from 0 to 1 and slows to a stop. */
export const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3
