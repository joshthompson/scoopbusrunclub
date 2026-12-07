import { SCOOPIES_YEAR } from '@shared/scoopies'
import { css, cx } from '@style/css'
import {
	animatePixelCanvas,
	dot,
	drawSprite,
	noise,
	painterFor,
} from '../pixelArt/pixelCanvas'
import { forEachTextCell, pixelTextWidth } from '../pixelGraph/font'

/**
 * The Scoopies' stage, in pixel art: velvet curtains tied back, a marquee
 * with chasing bulbs, two spotlights sweeping the boards, and the Scoopie
 * itself (a golden scoop, off the front of the bus) on its plinth, with the
 * audience's cameras going off in front.
 */

const W = 200
const H = 120
const FLOOR_Y = 94
const CENTRE = W / 2

const GOLD = {
	o: '#4a2600',
	d: '#b07a12',
	g: '#f2c230',
	h: '#fff1a0',
	w: '#ffffff',
}

/** Light to dark. */
const VELVET = ['#f0485c', '#c81d36', '#9a1029', '#6b0a1e', '#420517']

/**
 * The Scoopie: the bus's scoop (`assets/bus/scoop.png`), cast in gold, on a
 * stem: its lip, its ribbed inside, the plate down its side and its cutting
 * edge sweeping along the bottom. `o` outline, `d`/`g`/`h` gold from dark
 * to light.
 */
const TROPHY = [
	'..ooooooooooooooo.........',
	'..ohhhhhhhhhhhhhhooooo....',
	'...oggggggggggggggggggoo..',
	'...oooooooooooooooohhggo..',
	'...ododddodddoddodohhggo..',
	'...oggodddoddodddodohhggo.',
	'...oggdgddodddoddodohhgggo',
	'...ogggdgggdgdoddodohhgggo',
	'...ogggdgggdggdddodohhgggo',
	'...ogggdgggdggdggodohhgggo',
	'...oggdgggdgggdggdgohhgggo',
	'..ogggdgggdggdgggdohhgggo.',
	'.ogggdgggdgggdgggdohhgggo.',
	'ohhhhhhhhgggdgggdgohhggo..',
	'ohhhhhhhhhhhhhhgdohhggo...',
	'.oooohhhhhhhhhhhhhggo.....',
	'....oooooooooooooooo......',
	'...........oddo...........',
	'...........ohdo...........',
	'..........ohgddo..........',
	'.......oooooooooooo.......',
	'.......ohhhggggdddo.......',
	'......oooooooooooooo......',
]
const TROPHY_X = CENTRE - Math.floor(TROPHY[0].length / 2)
const TROPHY_Y = FLOOR_Y - 20 - TROPHY.length

/** A gold tassel off the valance. */
const TASSEL = ['.o.', 'ogo', 'ohg', 'ogd', 'gdg', 'd.d']

/** The spotlights' cans, hung off the valance. */
const LAMP = ['.kkk.', 'kkskk', 'kkkkk', '.kwk.', '..y..']
const LAMP_PALETTE = { k: '#141018', s: '#4a4458', w: '#fff8d0', y: '#ffe680' }

/** A camera flash going off, at its brightest. */
const FLASH = [
	'...w...',
	'..wyw..',
	'.wwyww.',
	'wyyyyyw',
	'.wwyww.',
	'..wyw..',
	'...w...',
]
const FLASH_PALETTE = { w: '#ffffff', y: '#fff6b8' }

/** Where the marquee is. */
const BOARD = { x: 54, y: 16, w: 92, h: 30 }

// --- The parts that never move, drawn once ---

function drawBackdrop(ctx: CanvasRenderingContext2D) {
	// A deep plum gradient, ordered-dithered between its bands.
	const bands = ['#0c0512', '#14081b', '#1d0b24', '#280f2c', '#331233']
	const bayer = [0, 2, 3, 1]
	for (let y = 0; y < FLOOR_Y; y++) {
		const v = (y / FLOOR_Y) * (bands.length - 1)
		const band = Math.floor(v)
		const frac = v - band
		for (let x = 0; x < W; x++) {
			const threshold = bayer[(x % 2) + (y % 2) * 2] / 4
			dot(ctx, x, y, bands[frac > threshold ? band + 1 : band])
		}
	}
}

function drawMarquee(ctx: CanvasRenderingContext2D) {
	const { x, y, w, h } = BOARD
	ctx.fillStyle = GOLD.d
	ctx.fillRect(x, y, w, h)
	ctx.fillStyle = GOLD.g
	ctx.fillRect(x + 1, y + 1, w - 2, h - 2)
	ctx.fillStyle = '#1a0612'
	ctx.fillRect(x + 2, y + 2, w - 4, h - 4)

	const painter = painterFor(ctx)
	painter.text('THE', CENTRE, y + 5, { color: GOLD.g, align: 'center' })
	painter.text(String(SCOOPIES_YEAR), CENTRE, y + h - 6, {
		color: GOLD.g,
		align: 'center',
	})

	// SCOOPIES at twice the font's size, every cell bevelled.
	const word = 'SCOOPIES'
	const left = CENTRE - pixelTextWidth(word)
	const top = y + 9
	const cells: [number, number][] = []
	forEachTextCell(word, (cx, cy) => cells.push([left + cx * 2, top + cy * 2]))
	for (const [cx, cy] of cells) {
		ctx.fillStyle = '#5a1a00'
		ctx.fillRect(cx + 1, cy + 1, 2, 2)
	}
	for (const [cx, cy] of cells) {
		dot(ctx, cx, cy, GOLD.h)
		dot(ctx, cx + 1, cy, GOLD.g)
		dot(ctx, cx, cy + 1, GOLD.g)
		dot(ctx, cx + 1, cy + 1, GOLD.d)
	}
}

/** Where the left curtain's inside edge is, `y` cells down. */
function curtainEdge(y: number) {
	const TIE = 66
	if (y < TIE) {
		const t = y / TIE
		return Math.round(38 - 20 * t * t)
	}
	const t = (y - TIE) / (FLOOR_Y + 2 - TIE)
	return Math.round(18 + 12 * Math.sqrt(t))
}

function drawCurtains(ctx: CanvasRenderingContext2D) {
	for (let y = 0; y < FLOOR_Y + 3; y++) {
		const edge = curtainEdge(y)
		for (let x = 0; x <= edge; x++) {
			// Six folds, gathered in towards the tie-back.
			const fold = ((x / edge) * 6) % 1
			let shade = fold < 0.18 ? 0 : fold < 0.5 ? 1 : fold < 0.8 ? 2 : 3
			if (x === edge) shade = 4
			dot(ctx, x, y, VELVET[shade])
			dot(ctx, W - 1 - x, y, VELVET[shade])
		}
	}
	// The gold rope tying each one back, and its tassel.
	for (let x = 0; x <= curtainEdge(66) + 1; x++) {
		const colour = x % 3 === 0 ? GOLD.d : x % 3 === 1 ? GOLD.g : GOLD.h
		for (const y of [65, 66]) {
			dot(ctx, x, y, colour)
			dot(ctx, W - 1 - x, y, colour)
		}
	}
	const edge = curtainEdge(66)
	drawSprite(ctx, TASSEL, GOLD, edge, 67)
	drawSprite(ctx, TASSEL, GOLD, W - 3 - edge, 67)
}

function drawValance(ctx: CanvasRenderingContext2D) {
	for (let x = 0; x < W; x++) {
		// Swags 20 cells across, hanging lowest in the middle.
		const bottom = 7 + Math.round(4 * Math.sin((Math.PI * (x % 20)) / 20))
		for (let y = 0; y <= bottom; y++) {
			const fold = (x % 10) / 10
			const shade = y >= bottom - 1 ? 3 : fold < 0.3 ? 0 : fold < 0.7 ? 1 : 2
			dot(ctx, x, y, VELVET[shade])
		}
		dot(ctx, x, bottom + 1, x % 2 ? GOLD.g : GOLD.d)
		if (x % 2 === 0) dot(ctx, x, bottom + 2, GOLD.d)
	}
	ctx.fillStyle = GOLD.d
	ctx.fillRect(0, 0, W, 2)
	ctx.fillStyle = GOLD.h
	ctx.fillRect(0, 0, W, 1)
	for (let x = 19; x < W; x += 20) drawSprite(ctx, TASSEL, GOLD, x - 1, 8)
	drawSprite(ctx, LAMP, LAMP_PALETTE, 40, 9)
	drawSprite(ctx, LAMP, LAMP_PALETTE, W - 45, 9)
}

function drawStage(ctx: CanvasRenderingContext2D) {
	// Boards, three cells a plank, their joints staggered.
	for (let y = FLOOR_Y; y < H; y++) {
		const plank = Math.floor((y - FLOOR_Y) / 3)
		for (let x = 0; x < W; x++) {
			const seam = (x + plank * 17) % 34 === 0
			const colour =
				(y - FLOOR_Y) % 3 === 2 || seam
					? '#3a1a0a'
					: plank % 2
						? '#6e3a1a'
						: '#7d4520'
			dot(ctx, x, y, colour)
		}
	}
	ctx.fillStyle = GOLD.d
	ctx.fillRect(0, FLOOR_Y, W, 1)

	// The plinth: black marble, gold top and plate.
	const px = CENTRE - 18
	const py = FLOOR_Y - 20
	ctx.fillStyle = '#211a2a'
	ctx.fillRect(px, py, 36, 20)
	ctx.fillStyle = '#342b40'
	ctx.fillRect(px + 2, py + 2, 2, 17)
	for (let i = 0; i < 4; i++)
		dot(ctx, px + 28 + (i % 3), py + 16 + i, '#3e3450')
	ctx.fillStyle = GOLD.d
	ctx.fillRect(px - 1, py, 38, 3)
	ctx.fillStyle = GOLD.g
	ctx.fillRect(px - 1, py, 38, 1)
	// The brass plate, just wide enough for its name.
	ctx.fillStyle = GOLD.d
	ctx.fillRect(px + 1, py + 6, 34, 10)
	ctx.fillStyle = GOLD.g
	ctx.fillRect(px + 2, py + 7, 32, 8)
	painterFor(ctx).text('SCOOPIE', CENTRE, py + 11, {
		color: GOLD.o,
		align: 'center',
	})

	drawSprite(ctx, TROPHY, GOLD, TROPHY_X, TROPHY_Y)
}

/** The audience's heads, in front of the stage. */
const HEADS = Array.from({ length: 15 }, (_, i) => ({
	x: 7 + i * 13.3 + (noise(i + 1) - 0.5) * 5,
	r: 4 + Math.round(noise(i + 40)),
	y: H - 6 + Math.round(noise(i + 80) * 2),
}))

function drawAudience(ctx: CanvasRenderingContext2D) {
	for (const head of HEADS) {
		for (let dy = -head.r; dy <= head.r; dy++) {
			for (let dx = -head.r; dx <= head.r; dx++) {
				if (dx * dx + dy * dy > head.r * head.r + 1) continue
				// Lit round the top by the stage.
				const rim = dy < -head.r + 2 && dx * dx + dy * dy > (head.r - 1) ** 2
				dot(ctx, head.x + dx, head.y + dy, rim ? '#3a1c3c' : '#09040d')
			}
		}
		ctx.fillStyle = '#09040d'
		ctx.fillRect(
			Math.round(head.x - head.r - 3),
			head.y + head.r - 1,
			head.r * 2 + 7,
			H,
		)
	}
}

// --- The parts that move ---

/** A spotlight's beam, from its can to a pool on the boards. */
function drawBeam(
	ctx: CanvasRenderingContext2D,
	from: { x: number; y: number },
	targetX: number,
) {
	const to = { x: targetX, y: FLOOR_Y + 4 }
	const dx = to.x - from.x
	const dy = to.y - from.y
	const length = Math.hypot(dx, dy)
	const spread = Math.sin(0.11)
	ctx.fillStyle = 'rgba(255, 236, 170, 0.13)'
	for (let y = from.y; y <= FLOOR_Y + 2; y++) {
		for (let x = 0; x < W; x++) {
			const px = x - from.x
			const py = y - from.y
			const along = px * dx + py * dy
			if (along <= 0) continue
			const across = Math.abs(px * dy - py * dx) / length
			if (across / Math.hypot(px, py) < spread) ctx.fillRect(x, y, 1, 1)
		}
	}
	// The pool of light it makes on the boards.
	ctx.fillStyle = 'rgba(255, 240, 190, 0.22)'
	for (let y = FLOOR_Y - 2; y < FLOOR_Y + 10; y++) {
		for (let x = Math.round(to.x - 20); x < to.x + 20; x++) {
			const ex = (x - to.x) / 18
			const ey = (y - (FLOOR_Y + 4)) / 5
			if (ex * ex + ey * ey <= 1) ctx.fillRect(x, y, 1, 1)
		}
	}
}

/** The marquee's bulbs, every fourth cell round it, chasing round. */
const BULBS = (() => {
	const { x, y, w, h } = BOARD
	const out: [number, number][] = []
	for (let i = x - 2; i <= x + w + 1; i += 4) out.push([i, y - 2])
	for (let j = y + 2; j <= y + h + 1; j += 4) out.push([x + w + 1, j])
	for (let i = x + w + 1; i >= x - 2; i -= 4) out.push([i, y + h + 1])
	for (let j = y + h - 2; j >= y + 2; j -= 4) out.push([x - 2, j])
	return out
})()

/** Stars on the backdrop, clear of the marquee and the curtains. */
const STARS = Array.from({ length: 40 }, (_, i) => ({
	x: 42 + Math.floor(noise(i + 200) * 116),
	y: 13 + Math.floor(noise(i + 300) * 60),
	phase: noise(i + 400) * Math.PI * 2,
})).filter(
	(s) =>
		!(
			s.x > BOARD.x - 4 &&
			s.x < BOARD.x + BOARD.w + 4 &&
			s.y > BOARD.y - 4 &&
			s.y < BOARD.y + BOARD.h + 4
		) && Math.abs(s.x - CENTRE) > 14,
)

/** Twinkles round the Scoopie: where, and when each goes. */
const SPARKLES = [
	{ x: TROPHY_X - 3, y: TROPHY_Y + 4, phase: 0 },
	{ x: TROPHY_X + 28, y: TROPHY_Y + 9, phase: 0.33 },
	{ x: TROPHY_X + 26, y: TROPHY_Y + 2, phase: 0.66 },
	{ x: TROPHY_X + 1, y: TROPHY_Y + 18, phase: 0.5 },
]

function drawSparkle(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	size: number,
) {
	if (size <= 0) return
	dot(ctx, x, y, GOLD.w)
	for (let i = 1; i <= size; i++) {
		const colour = i === size ? GOLD.g : GOLD.h
		dot(ctx, x - i, y, colour)
		dot(ctx, x + i, y, colour)
		dot(ctx, x, y - i, colour)
		dot(ctx, x, y + i, colour)
	}
}

export function ScoopiesStage(props: { class?: string }) {
	let backdrop: HTMLCanvasElement | undefined
	let front: HTMLCanvasElement | undefined

	const paintStill = () => {
		backdrop = document.createElement('canvas')
		backdrop.width = W
		backdrop.height = H
		const back = backdrop.getContext('2d')
		front = document.createElement('canvas')
		front.width = W
		front.height = H
		const fore = front.getContext('2d')
		if (!back || !fore) return
		drawBackdrop(back)
		drawMarquee(back)
		drawStage(back)
		drawCurtains(back)
		drawValance(back)
		drawAudience(fore)
	}

	const draw = (ctx: CanvasRenderingContext2D, t: number) => {
		if (!backdrop || !front) paintStill()
		if (!backdrop || !front) return
		ctx.clearRect(0, 0, W, H)
		ctx.drawImage(backdrop, 0, 0)

		for (const star of STARS) {
			const glow = Math.sin(t * 1.7 + star.phase)
			if (glow > 0.75) {
				drawSparkle(ctx, star.x, star.y, 1)
			} else if (glow > 0.1) {
				dot(ctx, star.x, star.y, '#8c6a9c')
			}
		}

		drawBeam(ctx, { x: 42, y: 14 }, CENTRE - 6 + Math.sin(t * 0.8) * 42)
		drawBeam(
			ctx,
			{ x: W - 43, y: 14 },
			CENTRE + 6 + Math.sin(t * 0.8 + 2.4) * 42,
		)

		const chase = Math.floor(t * 6)
		BULBS.forEach(([x, y], i) => {
			const lit = (i + chase) % 3 !== 0
			ctx.fillStyle = lit ? '#fff6c0' : '#6a4a18'
			ctx.fillRect(x, y, 2, 2)
			if (lit) dot(ctx, x, y, '#ffffff')
		})

		// A glint running over the Scoopie every few seconds.
		const glint = ((t % 3.2) / 3.2) * 60 - 18
		TROPHY.forEach((row, r) => {
			for (let c = 0; c < row.length; c++) {
				const d = c + r - glint
				if ('dgh'.includes(row[c]) && d >= 0 && d < 2) {
					dot(ctx, TROPHY_X + c, TROPHY_Y + r, d < 1 ? GOLD.w : GOLD.h)
				}
			}
		})
		for (const sparkle of SPARKLES) {
			const phase = (t / 1.6 + sparkle.phase) % 1
			const size =
				phase < 0.4 ? Math.round(Math.sin((phase / 0.4) * Math.PI) * 2) : 0
			drawSparkle(ctx, sparkle.x, sparkle.y, size)
		}

		ctx.drawImage(front, 0, 0)

		// Somebody in the audience taking a photo, now and again.
		const shot = Math.floor(t / 1.1)
		if (t % 1.1 < 0.18 && noise(shot + 900) > 0.25) {
			const head = HEADS[Math.floor(noise(shot + 500) * HEADS.length)]
			drawSprite(
				ctx,
				FLASH,
				FLASH_PALETTE,
				Math.round(head.x) - 3,
				head.y - head.r - 9,
			)
		}
	}

	return (
		<canvas
			ref={(canvas) =>
				animatePixelCanvas(canvas, { fps: 12, draw, stillAt: 0.6 })
			}
			width={W}
			height={H}
			class={cx(styles.canvas, props.class)}
			role="img"
			aria-label={`The Scoopies ${SCOOPIES_YEAR}: a golden scoop trophy on a stage between red velvet curtains, under spotlights`}
		/>
	)
}

const styles = {
	canvas: css({
		display: 'block',
		width: '100%',
		aspectRatio: '200 / 120',
		imageRendering: 'pixelated',
	}),
}
