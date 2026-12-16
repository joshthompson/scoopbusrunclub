import { css, cx } from '@style/css'
import {
	animatePixelCanvas,
	dot,
	drawSprite,
	easeOut,
	noise,
	painterFor,
} from '../pixelArt/pixelCanvas'

/**
 * A totaliser, the kind a telly appeal fills on air: a glass tube up a gold
 * board, marked every so many kronor, filling up from the bulb to however
 * much has come in, bubbling, with a star at the top for the goal.
 */

const W = 60
const H = 160
const TUBE = { left: 30, right: 43, top: 22, bottom: 132 }
const BULB = { x: 36.5, y: 141, r: 10 }
const FILL_SECONDS = 2.8

const STAR = [
	'......o......',
	'.....oyo.....',
	'.....oho.....',
	'....oyhyo....',
	'ooooohhyyoooo',
	'oyyhhhyyyyyso',
	'.oyyyyyyyyso.',
	'..oyyyyyyso..',
	'...oyyyyyo...',
	'...oyysyyo...',
	'..oyso.osyo..',
	'.oyso...osyo.',
	'.ooo.....ooo.',
]
const STAR_PALETTE = { o: '#7a4300', y: '#ffc927', h: '#fff4a8', s: '#e88f00' }

/** The Swish block's blue, and lighter and darker shades of it. */
const FILL = {
	light: '#5a9ae0',
	mid: '#2a6db5',
	dark: '#1d4f8a',
	top: '#a8d0f5',
}
const GLASS = {
	fill: '#e6f6ff',
	shine: '#ffffff',
	edge: '#1b2a4a',
	dim: '#b8dcf0',
}

/** How far up the tube `fraction` of the goal comes, as a row. */
const levelY = (fraction: number) =>
	Math.round(TUBE.bottom - fraction * (TUBE.bottom - TUBE.top - 2))

/** The roundest step that marks `goal` off in no more than ten. */
function markStep(goal: number) {
	return (
		[10, 25, 50, 100, 250, 500, 1000, 2500, 5000].find((s) => goal / s <= 10) ??
		Math.ceil(goal / 10)
	)
}

/**
 * Foam over the top of a full tube and a drip down its right side, `over`
 * seconds after it filled. On the right because the marks are on the left.
 */
function drawOverflow(ctx: CanvasRenderingContext2D, over: number, t: number) {
	// The foam heaps up a row at a time, each narrower, outlined in the dark.
	const rows = Math.min(3, Math.ceil(over * 6))
	for (let dy = 1; dy <= rows; dy++) {
		const y = TUBE.top - dy
		const from = TUBE.left - 2 + dy
		const to = TUBE.right + 1 - dy
		ctx.fillStyle = FILL.dark
		ctx.fillRect(from - 1, y - 1, to - from + 2, 2)
	}
	for (let dy = 1; dy <= rows; dy++) {
		const y = TUBE.top - dy
		const from = TUBE.left - 2 + dy
		const to = TUBE.right + 1 - dy
		ctx.fillStyle = dy === rows ? FILL.top : FILL.light
		ctx.fillRect(from, y, to - from, 1)
	}
	// Its bubbles, popping.
	for (let i = 0; i < 3; i++) {
		if (Math.floor(t * 3 + i * 1.7) % 3 !== 0) continue
		const x =
			TUBE.left + 1 + Math.floor(noise(i + 80) * (TUBE.right - TUBE.left - 2))
		dot(ctx, x, TUBE.top - 1 - Math.floor(noise(i + 90) * rows), GLASS.shine)
	}

	// The drip, running down the outside of the glass, and drops falling off
	// the end of it.
	const x = TUBE.right + 1
	const length = Math.min(28, Math.floor(over * 14))
	ctx.fillStyle = FILL.dark
	ctx.fillRect(x, TUBE.top - 1, 2, length + 1)
	ctx.fillStyle = FILL.mid
	ctx.fillRect(x, TUBE.top - 1, 1, length)
	ctx.fillStyle = FILL.dark
	ctx.fillRect(x, TUBE.top - 1 + length, 3, 2)
	if (length >= 28) {
		const fall = ((over - 2) * 40) % 90
		const y = Math.round(TUBE.top + length + 3 + fall)
		// Gone before the bulb, which bulges out under it.
		if (y < TUBE.bottom - 4) {
			ctx.fillStyle = FILL.mid
			ctx.fillRect(x, y, 2, 2)
		}
	}
}

export function Totaliser(props: {
	raised: number
	goal: number
	/** Told how much the fill's showing as it rises, in kronor. */
	onShowing?: (kronor: number) => void
	class?: string
}) {
	let lastShown = -1

	const draw = (ctx: CanvasRenderingContext2D, t: number) => {
		ctx.clearRect(0, 0, W, H)
		const progress = easeOut(t / FILL_SECONDS)
		// Past the goal the tube stays full, and the rest spills over the top.
		const target = Math.min(1, props.raised / props.goal)
		const fraction = target * progress
		// Counts up in tens to the whole total, past the goal if it's gone past.
		const shown =
			progress >= 1
				? props.raised
				: Math.round((props.raised * progress) / 10) * 10
		if (shown !== lastShown) {
			lastShown = shown
			props.onShowing?.(shown)
		}

		// The board behind it, gold with a darker rim.
		ctx.fillStyle = '#7a4300'
		ctx.fillRect(2, 12, W - 4, H - 14)
		ctx.fillStyle = '#e8a820'
		ctx.fillRect(3, 13, W - 6, H - 16)
		ctx.fillStyle = '#c2841a'
		ctx.fillRect(5, 15, W - 10, H - 20)
		for (let i = 0; i < 18; i++) {
			dot(
				ctx,
				6 + Math.floor(noise(i + 3) * (W - 12)),
				16 + Math.floor(noise(i + 9) * (H - 24)),
				'#d6982a',
			)
		}

		// The marks, a round step apart, each numbered, and the goal at the top.
		const painter = painterFor(ctx)
		const step = markStep(props.goal)
		const marks: number[] = []
		for (let kr = 0; kr < props.goal; kr += step) marks.push(kr)
		marks.push(props.goal)
		for (const kr of marks) {
			const y = levelY(kr / props.goal)
			ctx.fillStyle = '#3a1a00'
			ctx.fillRect(TUBE.left - 6, y, 5, 1)
			// Not a number right under the goal's, where they'd run together.
			const crowded = kr !== props.goal && y - levelY(1) < 8
			if (!crowded) {
				painter.text(String(kr), TUBE.left - 8, y, {
					color: '#3a1a00',
					align: 'right',
				})
			}
		}

		// The glass: the tube's outline, then the bulb over the bottom of it, so
		// its walls stop at the bulb, then the inside of the tube down into it.
		ctx.fillStyle = GLASS.edge
		ctx.fillRect(
			TUBE.left - 1,
			TUBE.top - 1,
			TUBE.right - TUBE.left + 2,
			TUBE.bottom - TUBE.top + 6,
		)
		for (let dy = -BULB.r - 1; dy <= BULB.r + 1; dy++) {
			for (let dx = -BULB.r - 1; dx <= BULB.r + 1; dx++) {
				const d = Math.hypot(dx + 0.5, dy + 0.5)
				if (d > BULB.r + 1) continue
				const x = Math.floor(BULB.x + dx)
				const y = Math.floor(BULB.y + dy)
				dot(ctx, x, y, d > BULB.r ? GLASS.edge : GLASS.fill)
			}
		}
		ctx.fillStyle = GLASS.fill
		ctx.fillRect(
			TUBE.left,
			TUBE.top,
			TUBE.right - TUBE.left,
			TUBE.bottom - TUBE.top + 8,
		)
		// Its rounded top.
		dot(ctx, TUBE.left, TUBE.top, GLASS.edge)
		dot(ctx, TUBE.right - 1, TUBE.top, GLASS.edge)

		// What's come in, filling it.
		const level = levelY(fraction)
		const wave = (x: number) => Math.round(Math.sin(t * 4 + x * 0.9) * 0.6)
		for (let x = TUBE.left; x < TUBE.right; x++) {
			const surface = level + wave(x)
			for (let y = surface; y < TUBE.bottom + 8; y++) {
				const colour =
					y === surface
						? FILL.top
						: x < TUBE.left + 3
							? FILL.light
							: x >= TUBE.right - 3
								? FILL.dark
								: FILL.mid
				dot(ctx, x, y, colour)
			}
		}
		for (let dy = -BULB.r; dy <= BULB.r; dy++) {
			for (let dx = -BULB.r; dx <= BULB.r; dx++) {
				const d = Math.hypot(dx + 0.5, dy + 0.5)
				if (d > BULB.r - 1) continue
				const x = Math.floor(BULB.x + dx)
				const y = Math.floor(BULB.y + dy)
				dot(
					ctx,
					x,
					y,
					dx + dy < -6 ? FILL.light : dx + dy > 6 ? FILL.dark : FILL.mid,
				)
			}
		}

		// Bubbles rising through it.
		for (let i = 0; i < 7; i++) {
			const x =
				TUBE.left + 3 + Math.floor(noise(i + 20) * (TUBE.right - TUBE.left - 6))
			const rise = (t * (10 + noise(i + 40) * 10) + noise(i + 60) * 200) % 200
			const y = Math.round(BULB.y + 4 - rise)
			if (y > level + 2) dot(ctx, x, y, FILL.top)
		}

		// The glass's shine, over everything in it.
		ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
		ctx.fillRect(TUBE.left + 2, TUBE.top + 2, 1, TUBE.bottom - TUBE.top - 4)
		ctx.fillRect(Math.floor(BULB.x) - 5, Math.floor(BULB.y) - 6, 2, 3)

		// Past the goal: once it's full, foam heaps up over the top of the tube
		// and runs down its side.
		if (props.raised > props.goal && t >= FILL_SECONDS) {
			drawOverflow(ctx, t - FILL_SECONDS, t)
		}

		// The pointer, at the level, with a gold arrow.
		const arrowY = level
		const ax = TUBE.right + 9
		for (let i = 0; i < 4; i++) {
			ctx.fillStyle = '#ffffff'
			ctx.fillRect(ax + i, arrowY - i, 1, i * 2 + 1)
		}
		ctx.fillStyle = '#ffffff'
		ctx.fillRect(ax + 4, arrowY - 1, 3, 3)

		// The goal star, twinkling.
		drawSprite(ctx, STAR, STAR_PALETTE, Math.round(BULB.x) - 7, 2)
		if (Math.floor(t * 2) % 3 === 0) {
			dot(ctx, Math.round(BULB.x) - 9, 3, '#ffffff')
			dot(ctx, Math.round(BULB.x) + 7, 9, '#ffffff')
		}
	}

	return (
		<canvas
			ref={(canvas) =>
				animatePixelCanvas(canvas, { fps: 15, draw, stillAt: FILL_SECONDS + 1 })
			}
			width={W}
			height={H}
			class={cx(styles.canvas, props.class)}
			role="img"
			aria-label={`A totaliser: ${props.raised} kr raised of the ${props.goal} kr goal`}
		/>
	)
}

const styles = {
	canvas: css({
		display: 'block',
		height: '100%',
		aspectRatio: '60 / 160',
		imageRendering: 'pixelated',
	}),
}
