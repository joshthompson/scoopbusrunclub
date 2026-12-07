import { css, cx } from '@style/css'
import {
	type Palette,
	animatePixelCanvas,
	dot,
	drawSprite,
	noise,
	painterFor,
} from '../pixelArt/pixelCanvas'
import { forEachTextCell, pixelTextWidth } from '../pixelGraph/font'

/**
 * Haga Park on a Saturday morning, in pixel art: Koppartälten across
 * Brunnsviken, a duck, parkrunners jogging along the path, and in the middle
 * the selfie sign, snapped off its post, the RUN of HAGA PARKRUN broken off
 * and lying in the grass, taped off with a TRASIG note hung in it.
 */

const W = 200
const H = 120
/** Where the far shore meets the water. */
const SHORE_Y = 61
/** Where the water meets the near bank. */
const BANK_Y = 75

// --- Sprites ---

const CLOUD = [
	'......wwww........',
	'....wwwwwwww..ww..',
	'..wwwwwwwwwwwwwww.',
	'.wwwwwwwwwwwwwwwww',
	'wwwwwwwwwwwwwwwwww',
	'sswwwwwwwwwwwwwsss',
	'..ssssssssssssss..',
]
const CLOUD_PALETTE = { w: '#ffffff', s: '#d4ecf8' }

const BIRD_UP = ['o...o', '.o.o.', '..o..']
const BIRD_DOWN = ['.....', '..o..', '.o.o.', 'o...o']
const BIRD_PALETTE = { o: '#2a3440' }

const DUCK = ['.....hh.', '....hhhy', 'bbbbbbb.', '.bbbwbb.', '..bbbb..']
const DUCK_PALETTE = { h: '#2f7a46', y: '#f0a020', b: '#8a6a4a', w: '#c8b08a' }

const SWEDISH_FLAG = [
	['bbybbb', 'yyyyyy', 'bbybbb', 'bbybbb'],
	['bbybb.', 'yyyyyb', 'bbybbb', 'bbybbb'],
]
const FLAG_PALETTE = { b: '#006aa7', y: '#fecc00' }

/** A parkrunner, mid-stride and passing, running right. */
const RUNNER = [
	[
		'..hh..',
		'..hf..',
		'..tt..',
		'.tttt.',
		'f.tt.f',
		'..ss..',
		'.l..l.',
		'l....l',
	],
	[
		'..hh..',
		'..hf..',
		'..tt..',
		'..ttf.',
		'..tt..',
		'..ss..',
		'..ll..',
		'..ll..',
	],
]
const RUNNERS: { palette: Palette; speed: number; offset: number }[] = [
	{
		palette: {
			h: '#5a3a1a',
			f: '#f0c8a0',
			t: '#e0382f',
			s: '#222a44',
			l: '#f0c8a0',
		},
		speed: 15,
		offset: 0,
	},
	{
		palette: {
			h: '#e8d070',
			f: '#f5d2b0',
			t: '#2f6fd0',
			s: '#222222',
			l: '#f5d2b0',
		},
		speed: 12,
		offset: 90,
	},
	{
		palette: {
			h: '#2a1a10',
			f: '#c08a60',
			t: '#3aa050',
			s: '#403d74',
			l: '#c08a60',
		},
		speed: 18,
		offset: 160,
	},
]

const CONE = [
	'...oo...',
	'...oo...',
	'..owwo..',
	'..owwo..',
	'.oooooo.',
	'.oooooo.',
	'.wwwwww.',
	'oooooooo',
	'dddddddd',
]
const CONE_PALETTE = { o: '#ff7a1a', w: '#ffffff', d: '#9a4a10' }

// --- Colours ---

const SKY = ['#4fb0ec', '#6cc0f2', '#8dd2f7', '#b2e2fb', '#d8f2ff']
const GRASS = {
	light: '#86c95e',
	mid: '#69b04a',
	dark: '#4f9440',
	darker: '#3c7834',
}
const WOOD = { light: '#c08a50', mid: '#9a6a36', dark: '#6a4420' }
const SIGN = {
	outline: '#22303a',
	board: '#fbf7ee',
	shade: '#d8d2c4',
	text: '#1d3d6e',
}

const BAYER = [0, 2, 3, 1]
const dithered = (x: number, y: number, frac: number) =>
	frac > BAYER[(x % 2) + (y % 2) * 2] / 4

// --- The scenery that never moves ---

function farShoreTop(x: number) {
	return Math.round(53 + 2 * Math.sin(x * 0.045) + 1.5 * Math.sin(x * 0.11 + 2))
}

function drawSky(ctx: CanvasRenderingContext2D) {
	for (let y = 0; y < SHORE_Y; y++) {
		const v = (y / SHORE_Y) * (SKY.length - 1)
		const band = Math.floor(v)
		for (let x = 0; x < W; x++) {
			dot(ctx, x, y, SKY[dithered(x, y, v - band) ? band + 1 : band])
		}
	}
}

function drawFarShore(ctx: CanvasRenderingContext2D) {
	for (let x = 0; x < W; x++) {
		const top = farShoreTop(x)
		for (let y = top; y < SHORE_Y; y++) {
			dot(ctx, x, y, y === top ? '#6aa868' : '#4f8f55')
		}
	}
	// Woods along the far shore, in little round crowns.
	for (let i = 0; i < 40; i++) {
		const cx = Math.round(i * 5 + noise(i + 7) * 3)
		if (cx > 122 && cx < 182) continue
		if (noise(i + 30) < 0.35) continue
		const r = 2 + Math.round(noise(i + 60) * 2)
		const cy = farShoreTop(cx) - r + 2
		for (let dy = -r; dy <= r; dy++)
			for (let dx = -r; dx <= r; dx++)
				if (dx * dx + dy * dy <= r * r)
					dot(ctx, cx + dx, cy + dy, dx + dy < -r / 2 ? '#4f9450' : '#3c7444')
	}
}

/**
 * Koppartälten, the Copper Tents: painted tent fronts, blue and white with
 * gold trim, the middle one taller.
 */
function drawTent(ctx: CanvasRenderingContext2D, x0: number, roofTop: number) {
	const w = 16
	const blue = '#2a6db5'
	const pale = '#cfe5f7'
	const gold = '#e8c040'
	const valance = 51
	const roofRows = valance - roofTop
	for (let r = 0; r < roofRows; r++) {
		const half = Math.max(1, Math.round(((r + 1) / roofRows) * (w / 2)))
		for (let x = x0 + w / 2 - half; x < x0 + w / 2 + half; x++) {
			dot(ctx, x, roofTop + r, (x - x0) % 4 < 2 ? blue : pale)
		}
	}
	dot(ctx, x0 + w / 2 - 1, roofTop - 1, gold)
	dot(ctx, x0 + w / 2, roofTop - 1, gold)
	dot(ctx, x0 + w / 2, roofTop - 2, gold)
	for (let x = x0; x < x0 + w; x++) {
		dot(ctx, x, valance, gold)
		if (x % 3 !== 2) dot(ctx, x, valance + 1, gold)
		for (let y = valance + 2; y < SHORE_Y; y++) {
			dot(ctx, x, y, (x - x0) % 4 < 2 ? blue : pale)
		}
	}
	ctx.fillStyle = '#1a2a4a'
	ctx.fillRect(x0 + w / 2 - 2, 55, 4, SHORE_Y - 55)
}

function drawWater(ctx: CanvasRenderingContext2D) {
	for (let y = SHORE_Y; y < BANK_Y; y++) {
		for (let x = 0; x < W; x++) {
			dot(ctx, x, y, y - SHORE_Y < 2 ? '#4a96d4' : '#3a86c8')
		}
	}
}

function drawGrass(ctx: CanvasRenderingContext2D) {
	for (let y = BANK_Y; y < H; y++) {
		for (let x = 0; x < W; x++) {
			const n = noise(x * 131 + y * 7)
			const colour =
				y === BANK_Y
					? GRASS.dark
					: y < BANK_Y + 3
						? GRASS.light
						: n > 0.93
							? GRASS.light
							: n < 0.06
								? GRASS.dark
								: GRASS.mid
			dot(ctx, x, y, colour)
		}
	}
	// The path, which the course runs along.
	for (let x = 0; x < W; x++) {
		const top = pathTop(x)
		for (let y = top; y < top + 7; y++) {
			const edge = y === top || y === top + 6
			const n = noise(x * 17 + y * 31)
			dot(ctx, x, y, edge ? '#b8a070' : n > 0.85 ? '#c8b080' : '#dcc89c')
		}
	}
}

function pathTop(x: number) {
	return Math.round(81 + 2 * Math.sin(x * 0.04))
}

// --- In front: trees, the sign ---

function drawCrown(
	ctx: CanvasRenderingContext2D,
	blobs: [number, number, number][],
	colours: string[],
) {
	const inside = (x: number, y: number) =>
		blobs.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r)
	const minX = Math.min(...blobs.map(([x, , r]) => x - r))
	const maxX = Math.max(...blobs.map(([x, , r]) => x + r))
	const minY = Math.min(...blobs.map(([, y, r]) => y - r))
	const maxY = Math.max(...blobs.map(([, y, r]) => y + r))
	for (let y = minY; y <= maxY; y++) {
		for (let x = minX; x <= maxX; x++) {
			if (!inside(x, y)) continue
			// Lit from the sun, up and to the left.
			const lit = !inside(x - 2, y - 2)
			const shaded = !inside(x + 2, y + 2)
			const edge = !inside(x + 1, y) || !inside(x, y + 1)
			let shade = lit ? 0 : shaded ? 2 : 1
			if (edge && !lit) shade = 3
			if (shade === 1 && noise(x * 13 + y * 29) > 0.8) shade = 2
			if (shade === 1 && noise(x * 7 + y * 19) > 0.9) shade = 0
			dot(ctx, x, y, colours[shade])
		}
	}
}

function drawBirch(ctx: CanvasRenderingContext2D) {
	for (let y = 34; y < 100; y++) {
		for (let x = 15; x < 20; x++) {
			const mark = noise(x * 3 + Math.floor(y / 2) * 11) > 0.82
			dot(ctx, x, y, x === 19 ? '#c8c4b8' : mark ? '#2a2a2a' : '#f2efe6')
		}
	}
	drawCrown(
		ctx,
		[
			[17, 28, 13],
			[6, 38, 9],
			[29, 36, 10],
			[17, 44, 9],
			[2, 24, 8],
		],
		['#9ad466', '#6cb84a', '#4f9a3c', '#357a30'],
	)
}

function drawPines(ctx: CanvasRenderingContext2D) {
	for (const [cx, top, bottom] of [
		[186, 30, 98],
		[197, 40, 100],
	]) {
		ctx.fillStyle = WOOD.dark
		ctx.fillRect(cx - 1, bottom - 10, 3, 10)
		// Tiers, each wider than the last.
		for (let tier = 0; tier < 5; tier++) {
			const tierTop = top + tier * ((bottom - 10 - top) / 5)
			const height = 16
			for (let r = 0; r < height; r++) {
				const half = Math.round(2 + (r / height) * (5 + tier * 2))
				for (let dx = -half; dx <= half; dx++) {
					const colour =
						dx < -half + 2
							? '#3f8a4e'
							: r === height - 1
								? '#1c4428'
								: dx > half - 2
									? '#245632'
									: '#2e6a3e'
					dot(ctx, cx + dx, Math.round(tierTop + r), colour)
				}
			}
		}
	}
}

/** The selfie sign's frame, and its posts. */
const FRAME = { x: 72, y: 58, w: 57, h: 35 }
/** Where the top bar's broken off: everything right of it, down to here. */
const BREAK_X = 111
const BREAK_BOTTOM = 70

function inBrokenCorner(x: number, y: number) {
	// A jagged line down from the top, a step out every couple of rows.
	const jag = BREAK_X + ((y - FRAME.y) % 4 < 2 ? 0 : 1)
	return x >= jag && y <= BREAK_BOTTOM - Math.max(0, x - BREAK_X - 8)
}

/** Where the broken-off corner lies in the grass, from where it was. */
const PIECE = { dx: 23, dy: 42 }

/**
 * The colour of the whole, unbroken sign at a cell, or nothing if the cell's
 * not part of the frame: outlined round its edges, shaded bottom and right.
 */
function signCell(px: number, py: number): string | undefined {
	const { x, y, w, h } = FRAME
	const topBar = 9
	const side = 4
	const bottomBar = 5
	if (px < x || py < y || px >= x + w || py >= y + h) return undefined
	const inFrame =
		py < y + topBar ||
		py >= y + h - bottomBar ||
		px < x + side ||
		px >= x + w - side
	if (!inFrame) return undefined
	const innerLeft = x + side - 1
	const innerRight = x + w - side
	const innerTop = y + topBar - 1
	const innerBottom = y + h - bottomBar
	const outline =
		px === x ||
		py === y ||
		px === x + w - 1 ||
		py === y + h - 1 ||
		(py === innerTop && px >= innerLeft && px <= innerRight) ||
		(py === innerBottom && px >= innerLeft && px <= innerRight) ||
		(px === innerLeft && py >= innerTop && py <= innerBottom) ||
		(px === innerRight && py >= innerTop && py <= innerBottom)
	if (outline) return SIGN.outline
	return py === y + h - 2 || px === x + w - 2 ? SIGN.shade : SIGN.board
}

/**
 * Whether a cell's on the break, next to frame on the other side of it, so
 * both the sign and the piece get an edge there.
 */
function onBreak(px: number, py: number) {
	const broken = inBrokenCorner(px, py)
	return [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1],
	].some(
		([dx, dy]) =>
			signCell(px + dx, py + dy) !== undefined &&
			inBrokenCorner(px + dx, py + dy) !== broken,
	)
}

/** HAGA PARKRUN's lit cells, where they are on the whole sign. */
const TEXT_CELLS: [number, number][] = (() => {
	const text = 'HAGA PARKRUN'
	const left =
		FRAME.x + Math.floor(FRAME.w / 2) - Math.floor(pixelTextWidth(text) / 2)
	const top = FRAME.y + 2
	const cells: [number, number][] = []
	forEachTextCell(text, (cx, cy) => cells.push([left + cx, top + cy]))
	return cells
})()

function drawSign(ctx: CanvasRenderingContext2D) {
	const { x, y, w, h } = FRAME
	// The left post, still standing, and the right one's stump.
	const post = (px: number, top: number, bottom: number) => {
		for (let py = top; py < bottom; py++) {
			dot(ctx, px, py, WOOD.light)
			dot(ctx, px + 1, py, WOOD.mid)
			dot(ctx, px + 2, py, WOOD.dark)
		}
	}
	post(x + 5, y + h, 106)
	post(x + w - 8, 98, 106)
	// Its snapped top.
	dot(ctx, x + w - 8, 97, WOOD.light)
	dot(ctx, x + w - 6, 96, WOOD.dark)
	dot(ctx, x + w - 6, 97, WOOD.dark)

	const painter = painterFor(ctx)
	// The sign as it stands, without its corner: the break's edge outlined.
	for (let py = y; py < y + h; py++) {
		for (let px = x; px < x + w; px++) {
			const cell = signCell(px, py)
			if (!cell || inBrokenCorner(px, py)) continue
			dot(ctx, px, py, onBreak(px, py) ? SIGN.outline : cell)
		}
	}
	for (const [px, py] of TEXT_CELLS) {
		if (!inBrokenCorner(px, py)) dot(ctx, px, py, SIGN.text)
	}
	// A crack running down from the break.
	for (const [cx, cy] of [
		[x + w - 3, BREAK_BOTTOM + 1],
		[x + w - 2, BREAK_BOTTOM + 2],
		[x + w - 3, BREAK_BOTTOM + 3],
		[x + w - 4, BREAK_BOTTOM + 4],
		[x + w - 3, BREAK_BOTTOM + 5],
		[x + w - 2, BREAK_BOTTOM + 6],
		[x + w - 3, BREAK_BOTTOM + 7],
	]) {
		dot(ctx, cx, cy, SIGN.outline)
	}

	// The cone holding its broken side up.
	drawSprite(ctx, CONE, CONE_PALETTE, x + w - 21, y + h)

	// The broken corner in the grass, the very piece missing from the sign,
	// RUN and all, and the rest of the post under it.
	for (let px = 130; px < 154; px++) {
		dot(ctx, px, 115, WOOD.light)
		dot(ctx, px, 116, WOOD.mid)
		dot(ctx, px, 117, WOOD.dark)
	}
	dot(ctx, 154, 115, WOOD.dark)
	dot(ctx, 154, 117, WOOD.dark)
	for (let py = y; py < y + h; py++) {
		for (let px = BREAK_X; px < x + w; px++) {
			const cell = signCell(px, py)
			if (!cell || !inBrokenCorner(px, py)) continue
			dot(
				ctx,
				px + PIECE.dx,
				py + PIECE.dy,
				onBreak(px, py) ? SIGN.outline : cell,
			)
		}
	}
	for (const [px, py] of TEXT_CELLS) {
		if (inBrokenCorner(px, py))
			dot(ctx, px + PIECE.dx, py + PIECE.dy, SIGN.text)
	}

	// Hazard tape across the posts, sagging in the middle.
	for (let px = x - 2; px < x + w + 2; px++) {
		const sag = Math.round(2 * Math.sin((Math.PI * (px - x + 2)) / (w + 4)))
		for (let band = 0; band < 3; band++) {
			const py = 99 + sag + band
			const stripe = Math.floor((px + band) / 2) % 2 === 0
			dot(ctx, px, py, stripe ? '#ffd23a' : '#1a1a1a')
		}
	}
}

function drawFlowers(ctx: CanvasRenderingContext2D) {
	const colours = ['#ffffff', '#ffd23a', '#e85a8a', '#a070e0']
	for (let i = 0; i < 26; i++) {
		const x = Math.floor(noise(i + 500) * W)
		const y = 92 + Math.floor(noise(i + 600) * 26)
		if (x > 66 && x < 160 && y < 110) continue
		dot(ctx, x, y + 1, GRASS.darker)
		dot(ctx, x, y, colours[i % colours.length])
	}
}

// --- The scene ---

export function HagaScene(props: { class?: string }) {
	let back: HTMLCanvasElement | undefined
	let front: HTMLCanvasElement | undefined

	const paintStill = () => {
		back = document.createElement('canvas')
		back.width = W
		back.height = H
		front = document.createElement('canvas')
		front.width = W
		front.height = H
		const b = back.getContext('2d')
		const f = front.getContext('2d')
		if (!b || !f) return
		drawSky(b)
		drawFarShore(b)
		drawTent(b, 128, 45)
		drawTent(b, 145, 42)
		drawTent(b, 162, 45)
		drawWater(b)
		drawGrass(b)
		drawBirch(f)
		drawPines(f)
		drawSign(f)
		drawFlowers(f)
	}

	const draw = (ctx: CanvasRenderingContext2D, t: number) => {
		if (!back || !front) paintStill()
		if (!back || !front) return
		ctx.clearRect(0, 0, W, H)
		ctx.drawImage(back, 0, 0)

		// The sun, its rays taking turns.
		const sun = { x: 52, y: 14 }
		for (let dy = -6; dy <= 6; dy++)
			for (let dx = -6; dx <= 6; dx++) {
				const d = dx * dx + dy * dy
				if (d > 37) continue
				dot(
					ctx,
					sun.x + dx,
					sun.y + dy,
					d < 10 ? '#fff6c0' : d > 26 ? '#ffc23a' : '#ffdc50',
				)
			}
		const longRays = Math.floor(t * 2) % 2
		for (let i = 0; i < 8; i++) {
			const angle = (i * Math.PI) / 4
			const reach = i % 2 === longRays ? 11 : 9
			for (let r = 8; r <= reach; r++) {
				dot(
					ctx,
					sun.x + Math.cos(angle) * r,
					sun.y + Math.sin(angle) * r,
					'#ffe680',
				)
			}
		}

		// Clouds, drifting.
		for (const [i, cloud] of [
			{ y: 6, speed: 2.2, start: 20 },
			{ y: 20, speed: 1.4, start: 110 },
			{ y: 32, speed: 3, start: 170 },
		].entries()) {
			const x = ((cloud.start + t * cloud.speed) % (W + 40)) - 20
			drawSprite(ctx, CLOUD, CLOUD_PALETTE, Math.round(x), cloud.y, i % 2 === 1)
		}

		// The far shore and the tents in the water, rippling.
		ctx.globalAlpha = 0.28
		for (let r = 0; r < BANK_Y - SHORE_Y; r++) {
			const wobble = Math.round(Math.sin(t * 3 + r * 0.9))
			ctx.drawImage(back, 0, SHORE_Y - 1 - r, W, 1, wobble, SHORE_Y + r, W, 1)
		}
		ctx.globalAlpha = 1
		for (let k = 0; k < 14; k++) {
			const x = Math.round((k * 37 + t * (4 + (k % 3))) % (W + 6)) - 3
			const y = SHORE_Y + 2 + ((k * 5) % (BANK_Y - SHORE_Y - 3))
			ctx.fillStyle = '#c4e6ff'
			ctx.fillRect(x, y, 3 + (k % 2), 1)
		}

		// The duck, paddling about.
		const duckX = Math.round(70 + Math.sin(t * 0.25) * 40)
		const facing = Math.cos(t * 0.25) < 0
		const bob = Math.round(Math.sin(t * 2.5) * 0.6)
		drawSprite(ctx, DUCK, DUCK_PALETTE, duckX, 67 + bob, facing)
		ctx.fillStyle = '#9ccff2'
		ctx.fillRect(duckX - 1, 72, 10, 1)

		// The flag on the middle tent.
		ctx.fillStyle = '#e8e8e8'
		ctx.fillRect(153, 31, 1, 9)
		drawSprite(ctx, SWEDISH_FLAG[Math.floor(t * 3) % 2], FLAG_PALETTE, 154, 31)

		// parkrunners going by on the path.
		for (const runner of RUNNERS) {
			const x = ((runner.offset + t * runner.speed) % (W + 20)) - 10
			const frame = RUNNER[Math.floor(t * 8 + runner.offset) % 2]
			drawSprite(
				ctx,
				frame,
				runner.palette,
				Math.round(x),
				pathTop(Math.round(x) + 3) - 4,
			)
		}

		ctx.drawImage(front, 0, 0)

		// TRASIG, hung in the frame, swaying on its strings.
		const sway = Math.round(Math.sin(t * 1.5) * 0.7)
		const note = { x: 88 + sway, y: 75 }
		ctx.fillStyle = '#7a7a7a'
		ctx.fillRect(note.x + 3, FRAME.y + 9, 1, note.y - FRAME.y - 9)
		ctx.fillRect(note.x + 24, FRAME.y + 9, 1, note.y - FRAME.y - 9)
		ctx.fillStyle = SIGN.outline
		ctx.fillRect(note.x, note.y, 28, 9)
		ctx.fillStyle = '#ffffff'
		ctx.fillRect(note.x + 1, note.y + 1, 26, 7)
		painterFor(ctx).text('TRASIG', note.x + 14, note.y + 4, {
			color: '#c0282d',
			align: 'center',
		})

		// Birds, now and again.
		for (const bird of [
			{ y: 24, speed: 9, start: 0 },
			{ y: 30, speed: 8, start: 12 },
		]) {
			const x = ((bird.start + t * bird.speed) % (W + 60)) - 10
			const flap = Math.floor(t * 4 + bird.start) % 2 === 0
			drawSprite(
				ctx,
				flap ? BIRD_UP : BIRD_DOWN,
				BIRD_PALETTE,
				Math.round(x),
				bird.y + (flap ? 0 : -1),
			)
		}
	}

	return (
		<canvas
			ref={(canvas) =>
				animatePixelCanvas(canvas, { fps: 10, draw, stillAt: 3 })
			}
			width={W}
			height={H}
			class={cx(styles.canvas, props.class)}
			role="img"
			aria-label="Haga Park by Brunnsviken, with the Copper Tents across the water. The Haga parkrun selfie sign is broken: its corner has snapped off, taking the RUN of HAGA PARKRUN with it into the grass. It's held up by a traffic cone and taped off, with a note saying TRASIG."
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
