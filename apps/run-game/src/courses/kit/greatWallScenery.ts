import { PATH_BACK, PATH_FRONT } from '../../game/constants'
import {
	DRAWN_FROM,
	GROUND_STEP,
	SMOOTH_COLUMNS,
	columnMiddle,
	columnTop,
	smoothedTop,
} from '../../game/groundColumns'
import type { Gap, Terrain } from '../../game/terrain'
import type { Scenery } from '../types'
import {
	type PixelRect,
	pixelArt,
	pixelCircle,
	rectsMarkup,
	svgUrl,
	tile,
} from './pixelArt'
import { seeded } from './seeded'

/**
 * The Great Wall's stonework and the hills it runs over: its face in grey
 * brick, weeds growing out of the joints; its walkway's paving; the bushes
 * crowding round its foot; and the wooded hillside behind it.
 */

/** The bricks' colours: grey, and here and there the yellow of the older stone. */
const BRICKS = [
	'#8f8778',
	'#968e7e',
	'#8a8273',
	'#9d9483',
	'#857d6f',
	'#a39478',
	'#9a8a70',
]

/**
 * The wall's face: courses of grey brick, each its own shade, their
 * joints dark, lit along their tops; occasionally one crumbled away, a
 * dark hole; and weeds growing out of the joints. A pattern, opaque.
 */
const BRICK_TILE = (() => {
	const random = seeded(1368)
	const width = 384
	const height = 96
	const bricks = tile(width, height)
	const { rect } = bricks
	rect(0, 0, width, height, '#5f584c')
	const course = 8
	for (let y = 0; y < height; y += course) {
		let x = -Math.round(random() * 8) * 2
		while (x < width) {
			const w = Math.min(width - x, 14 + Math.round(random() * 5) * 2)
			const roll = random()
			if (roll < 0.03) {
				// Crumbled out: a dark hole.
				rect(x, y, w - 2, course - 2, '#4a443a')
			} else {
				const colour =
					BRICKS[Math.floor(random() * (roll < 0.25 ? 7 : 5)) % BRICKS.length]
				rect(x, y, w - 2, course - 2, colour)
				// Lit along its top, mostly; worn darker along its bottom, some.
				if (random() < 0.7) rect(x, y, w - 2, 2, 'rgba(255,250,232,0.14)')
				if (random() < 0.3)
					rect(x, y + course - 4, w - 2, 2, 'rgba(40,34,26,0.12)')
			}
			x += w
		}
	}
	// Streaks, where the rain's run down it.
	for (let i = 0; i < 7; i++) {
		const x = Math.round((random() * width) / 2) * 2
		const w = 4 + Math.round(random() * 3) * 2
		rect(x, 0, w, height, 'rgba(50,44,34,0.07)')
	}
	// Weeds, growing out of the joints: a tuft, hanging over the brick below.
	for (let i = 0; i < 9; i++) {
		const x = Math.round((random() * width) / 2) * 2
		const y = Math.floor(random() * (height / course)) * course + course - 2
		rect(x, y - 2, 6, 2, '#4f7a3a')
		rect(x - 2, y, 10, 2, '#3f6a30')
		rect(x + 2, y - 4, 2, 2, '#6d9a4a')
		if (random() < 0.5) rect(x + 2, y + 2, 4, 2, '#3f6a30')
	}
	return bricks
})()
export const GREAT_WALL_BRICKS = BRICK_TILE.pattern('great-wall-bricks')

/**
 * The walkway's paving: big stone slabs, their joints and the wear on
 * them, as a pattern laid over its colour. Mostly see-through.
 */
export const GREAT_WALL_PAVING = (() => {
	const random = seeded(1420)
	const width = 192
	const height = 36
	const { rect, pattern } = tile(width, height)
	for (let y = 0; y < height; y += 6) {
		let x = -Math.round(random() * 10) * 2
		while (x < width) {
			const w = 18 + Math.round(random() * 8) * 2
			rect(x, y, 2, 6, 'rgba(70,62,50,0.22)')
			if (random() < 0.6) rect(x + 2, y, w - 2, 2, 'rgba(255,252,240,0.18)')
			else if (random() < 0.3)
				rect(x + 2, y + 2, w - 2, 4, 'rgba(70,62,50,0.06)')
			x += w
		}
		rect(0, y + 4, width, 2, 'rgba(70,62,50,0.12)')
	}
	return pattern('great-wall-paving')
})()

/**
 * The bushes round the wall's foot and on down the hill: clumps of leaves,
 * lit on top, in shadow under, a flower here and there. Laid over their
 * green, mostly see-through.
 */
const SHRUB_TILE = (() => {
	const random = seeded(1644)
	const width = 480
	const height = 320
	const shrubs = tile(width, height)
	const { rect } = shrubs
	const snap = (n: number) => Math.round(n / 2) * 2
	for (let i = 0; i < 520; i++) {
		const cx = snap(random() * width)
		const cy = snap(random() * height)
		// Mostly small, a few big, rounded clumps.
		const r = snap(5 + random() * random() * 24)
		// One in four, an olive patch among the greens.
		const olive = i % 4 === 0
		for (let y = -r; y <= r; y += 2) {
			const half = snap(Math.sqrt(Math.max(0, r * r - y * y)))
			if (half <= 0) continue
			rect(
				cx - half,
				cy + y,
				half * 2,
				2,
				olive
					? 'rgba(120,150,70,0.16)'
					: y < -r / 3
						? 'rgba(160,215,110,0.12)'
						: y > r / 3
							? 'rgba(10,40,16,0.14)'
							: 'rgba(40,80,30,0.05)',
			)
		}
	}
	for (let i = 0; i < 18; i++)
		rect(
			snap(random() * width),
			snap(random() * height),
			2,
			2,
			i % 2 ? 'rgba(250,240,200,0.7)' : 'rgba(240,170,190,0.65)',
		)
	return shrubs
})()
export const GREAT_WALL_SHRUBS = SHRUB_TILE.pattern('great-wall-shrubs')

/** A hash of a whole number, 0 to 1: the same every time. */
const hash = (n: number) => {
	const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
	return s - Math.floor(s)
}

/** How far apart the bushes at the wall's foot grow, give or take. */
const BUSH_SPACING = 26

/**
 * The tops of the bushes at the wall's foot, `x` along: how far up from
 * where the hill meets the wall they reach, each bush a dome, occasionally
 * a taller one climbing the wall. Negative, as it's up.
 */
export function wallBushes(x: number) {
	const cell = Math.floor(x / BUSH_SPACING)
	let reach = 0
	for (let c = cell - 2; c <= cell + 2; c++) {
		const tall = hash(c * 3 + 2) < 0.15
		const r = (tall ? 16 : 9) + hash(c * 3 + 1) * 10
		const cx = (c + hash(c * 3)) * BUSH_SPACING
		const dx = (x - cx) / r
		if (dx * dx >= 1) continue
		const height = r * (tall ? 1.6 : 1) * Math.sqrt(1 - dx * dx)
		reach = Math.max(reach, height)
	}
	return -reach
}

/** The wooded hillside behind the wall, below the far hills: one of the horizon's nearer bands. */
export function wallWoods(
	seed: number,
	colours: { leaves: string; lit: string; shade: string },
	base = 40,
) {
	const width = 960
	const height = 100
	const random = seeded(seed)
	const phases = [random(), random(), random()].map((p) => p * Math.PI * 2)
	const top = (x: number) =>
		base +
		6 * Math.sin((Math.PI * 2 * 3 * x) / width + phases[0]) +
		4 * Math.sin((Math.PI * 2 * 7 * x) / width + phases[1]) +
		2 * Math.sin((Math.PI * 2 * 13 * x) / width + phases[2])
	let body = ''
	// The hillside under the trees.
	for (let x = 0; x < width; x += 2) {
		const y = Math.round(top(x + 1) / 2) * 2 + 6
		body += `<rect x="${x}" y="${y}" width="2" height="${height - y}" fill="${colours.leaves}"/>`
	}
	// Treetops along its line, round, each lit on its upper left.
	const trees = Array.from({ length: 150 }, () => {
		const x = Math.round((random() * width) / 2) * 2
		const r = 6 + Math.round(random() * 5) * 2
		const y = Math.round((top(x) + r * 0.6 + random() * 24) / 2) * 2
		return { x, r, y }
	})
	// Furthest back first, so the nearer ones go over them.
	trees.sort((a, b) => a.y - b.y)
	for (const { x, r, y } of trees) {
		for (const shift of [-width, 0, width]) {
			if (x + shift + r < 0 || x + shift - r > width) continue
			body += pixelCircle(x + shift, y + 2, r, colours.shade)
			body += pixelCircle(x + shift, y, r, colours.leaves)
			body += pixelCircle(x + shift - 2, y - 2, r - 4, colours.lit)
			if (r > 6) body += pixelCircle(x + shift, y, r - 6, colours.leaves)
		}
	}
	return {
		asset: svgUrl(width, height, body),
		height,
		fill: colours.leaves,
	}
}

/**
 * The forest on down the slope below the woods, to the wall's foot behind
 * it: treetops all the way down, packed in, the gaps between them in deep
 * shade, each lit on its upper left; bigger the lower, as they're nearer;
 * occasionally a pine, dark, standing up out of them.
 * Another of the horizon's nearer bands, under `wallWoods`, its top a
 * ragged line of treetops against the woods' green: at `top`, up close
 * under theirs, so none of the woods' plain green shows between them.
 */
export function wallForest(
	seed: number,
	colours: { leaves: string; lit: string; shade: string; deep: string },
	top = 0,
	height = 230,
) {
	const width = 960
	const random = seeded(seed)
	const phases = [random(), random()].map((p) => p * Math.PI * 2)
	/** The slope's line, along the top: where the trees start. */
	const line = (x: number) =>
		16 +
		4 * Math.sin((Math.PI * 2 * 4 * x) / width + phases[0]) +
		2 * Math.sin((Math.PI * 2 * 11 * x) / width + phases[1])
	// Each size of treetop drawn once, used over and over.
	const SIZES = [6, 8, 10, 12, 14]
	let defs = ''
	for (const r of SIZES) {
		defs += `<g id="crown-${r}">${pixelCircle(0, 2, r, colours.shade)}${pixelCircle(0, 0, r, colours.leaves)}${pixelCircle(-2, -2, r - 4, colours.lit)}</g>`
	}
	defs += `<g id="pine">${[0, 4, 8, 12, 16]
		.map(
			(y, i) =>
				`<rect x="${-2 - i * 2}" y="${y}" width="${4 + i * 4}" height="4" fill="${colours.deep}"/><rect x="${-2 - i * 2}" y="${y}" width="${2 + i * 2}" height="2" fill="${colours.shade}"/>`,
		)
		.join('')}<rect x="-2" y="20" width="4" height="4" fill="#4a3a2a"/></g>`
	// The slope under them, in deep shade: what shows between them.
	let body = ''
	for (let x = 0; x < width; x += 2) {
		const y = snap(line(x + 1)) + 6
		body += `<rect x="${x}" y="${y}" width="2" height="${height - y}" fill="${colours.deep}"/>`
	}
	// Row on row of treetops down it, staggered, bigger the lower.
	type Crown = { x: number; y: number; use: string }
	const crowns: Crown[] = []
	let row = 0
	for (let y = 0; y < height + 12; y += 12, row++) {
		const down = y / height
		const step = 20 + down * 14
		for (let x = (row % 2) * (step / 2); x < width; x += step) {
			const cx = snap(x + (random() - 0.5) * step * 0.6)
			const r = SIZES[Math.min(4, Math.floor(down * 4 + random() * 2))]
			const cy = snap(line(cx) + 6 + y + random() * 6)
			const roll = random()
			crowns.push({
				x: cx,
				y: cy,
				use: roll < 0.025 ? 'pine' : `crown-${r}`,
			})
		}
	}
	// Furthest up first, so the nearer ones, lower, go over them.
	crowns.sort((a, b) => a.y - b.y)
	for (const { x, y, use } of crowns)
		for (const shift of [-width, 0, width]) {
			if (x + shift + 16 < 0 || x + shift - 16 > width) continue
			body += `<use href="#${use}" x="${x + shift}" y="${use === 'pine' ? y - 12 : y}"/>`
		}
	return {
		asset: svgUrl(width, height, `<defs>${defs}</defs>${body}`),
		height,
		fill: colours.deep,
		top,
	}
}

// --- Where it's crumbled away ------------------------------------------------------

/** The wall's stone: its parapets, the walkway, its face's coping. */
export const WALL = {
	stone: '#a59c8c',
	dark: '#7a7265',
	walkway: '#c2b9a8',
	coping: '#8f8676',
	shadow: '#6a6255',
	parapet: '#b0a795',
	/** Inside it: rammed earth and rubble. */
	core: '#75684f',
}
/** How far down the wall's face goes from the path's front edge, to the hill it stands on. */
export const WALL_FOOT = 96
/** And from how far down it, it's a little darker. */
export const WALL_DARKER = 44
/** The hill's green, round the wall's foot, and the line along the tops of its bushes. */
export const HILLSIDE = '#4a7440'
export const HILL_RIM = '#5c6a40'
/** Darker the further down the hill, from these far under the path's front edge. */
export const HILL_SHADE: [offset: number, fill: string][] = [
	[WALL_FOOT + 60, 'rgba(10, 36, 16, 0.12)'],
	[WALL_FOOT + 150, 'rgba(10, 36, 16, 0.14)'],
	[WALL_FOOT + 240, 'rgba(10, 36, 16, 0.12)'],
	[WALL_FOOT + 330, 'rgba(10, 36, 16, 0.12)'],
]
/** How far on down the hillside a breach's own goes, to cover someone falling down it. */
const HILL_DEPTH = 1400
/** How far down it its leaves go, before it's just its green: past the bottom of the screen. */
const LEAVES_DEPTH = 420

const snap = (n: number) => Math.round(n / 2) * 2

/**
 * Where the wall's crumbled away, over a Gap: a breach, V-shaped, its
 * broken brick stepping in from either side, its earth and rubble core
 * showing behind, the hill behind seen through it; and at the bottom, a
 * heap of fallen brick, the bushes grown up round it. Two pictures, lined
 * up with the Ground's columns and its brick to the pixel: what's behind
 * whoever falls in, and the near face and the hillside in front of them,
 * which they fall on down behind, out of sight.
 */
export function breach(
	terrain: Terrain,
	gap: Gap,
	seed: number,
): [back: Scenery, front: Scenery] {
	const random = seeded(seed)
	// The Ground's columns over it, which it leaves out.
	const first = Math.ceil(
		(gap.from - GROUND_STEP / 2 - DRAWN_FROM) / GROUND_STEP,
	)
	const last =
		Math.ceil((gap.to - GROUND_STEP / 2 - DRAWN_FROM) / GROUND_STEP) - 1
	const left = DRAWN_FROM + first * GROUND_STEP
	const right = DRAWN_FROM + (last + 1) * GROUND_STEP
	const span = right - left
	// Its tops either side, and smoothed, as the hill's drawn, deep under the path.
	const from = first - SMOOTH_COLUMNS - 1
	const tops = Array.from(
		{ length: last - first + SMOOTH_COLUMNS * 2 + 3 },
		(_, k) => columnTop(terrain, from + k),
	)
	const near = tops[first - 1 - from] ?? snap(terrain.groundY(gap.from - 1))
	const far = tops[last + 1 - from] ?? snap(terrain.groundY(gap.to))
	const nearHill = smoothedTop(tops, first - 1 - from) ?? near
	const farHill = smoothedTop(tops, last + 1 - from) ?? far
	/** The hill's line in column `i`, across from one side to the other. */
	const hill = (i: number) =>
		snap(
			nearHill + ((farHill - nearHill) * (i - first + 1)) / (last - first + 2),
		)
	const columns = Array.from({ length: last - first + 1 }, (_, k) => first + k)

	/**
	 * A side's broken edge, every 2 px down from `top` to `bottom`: how far
	 * it reaches in, from none to `reach` of the way across, give or take,
	 * a brick's course at a time.
	 */
	const brokenEdge = (top: number, bottom: number, reach: number) => {
		const jag = new Map<number, number>()
		const rows: [y: number, out: number][] = []
		for (let y = top; y < bottom; y += 2) {
			// A brick's course at a time, so it steps in, brick by brick.
			const course = Math.floor(y / 8)
			if (!jag.has(course)) jag.set(course, random() * 14)
			const down = Math.max(0, (course * 8 - top) / (bottom - top))
			const out = snap(2 + down * reach * span + (jag.get(course) ?? 0))
			rows.push([y, Math.min(out, span / 2 - 2)])
		}
		return rows
	}
	const sides = [
		{ side: 'near' as const, line: near },
		{ side: 'far' as const, line: far },
	]
	/** A row's rect, out from its side, in a picture from `left`, `top`. */
	const row = (
		side: 'near' | 'far',
		y: number,
		out: number,
		top: number,
		at = 0,
		w = out - at,
	): PixelRect =>
		side === 'near'
			? [at, y - top, w, 2, '']
			: [span - at - w, y - top, w, 2, '']
	const fill = (r: PixelRect, colour: string): PixelRect => [
		r[0],
		r[1],
		r[2],
		r[3],
		colour,
	]

	// --- Behind: the back half of the wall, its core, and the heap -----------------
	const backTop = snap(Math.min(near, far) - PATH_BACK - 12)
	const backBottom = Math.max(near, far) + PATH_FRONT + WALL_FOOT + 12
	const back: PixelRect[] = []
	for (const { side, line } of sides) {
		const top = line - PATH_BACK - 10
		for (const [y, out] of brokenEdge(top, backBottom, 0.5)) {
			const depth = y - line
			const colour =
				depth < -PATH_BACK - 4
					? WALL.dark
					: depth < -PATH_BACK
						? WALL.stone
						: depth < -PATH_BACK + 4
							? WALL.walkway
							: WALL.core
			back.push(fill(row(side, y, out, backTop), colour))
			if (depth >= -PATH_BACK + 4) {
				// Stones in the earth, and darker the deeper.
				if (y % 6 === 0)
					for (
						let x = snap(random() * 6);
						x < out - 6;
						x += 8 + snap(random() * 8)
					)
						back.push(
							fill(
								row(side, y, out, backTop, x, 4 + snap(random() * 4)),
								random() < 0.5
									? 'rgba(255,240,210,0.14)'
									: 'rgba(30,24,16,0.2)',
							),
						)
				back.push(
					fill(
						row(side, y, out, backTop),
						`rgba(16,12,8,${Math.min(0.5, (depth + PATH_BACK) / 220).toFixed(2)})`,
					),
				)
			}
			// Its broken end, in shadow, or catching the light.
			back.push(
				fill(
					row(side, y, out, backTop, out - 2, 2),
					side === 'near' ? 'rgba(0,0,0,0.2)' : 'rgba(255,250,235,0.14)',
				),
			)
		}
	}
	// The heap of fallen brick at the bottom, in the middle.
	const middleHill =
		hill(Math.round((first + last) / 2)) + PATH_FRONT + WALL_FOOT
	const heapTall = 42
	const heapBase = middleHill + 8
	for (let y = heapBase - heapTall; y < heapBase; y += 4) {
		const up = (heapBase - y) / heapTall
		const half = snap((span / 2 - 4) * Math.sqrt(Math.max(0, 1 - up * up)))
		let x = span / 2 - half + snap(random() * 4)
		while (x < span / 2 + half) {
			const w = Math.min(span / 2 + half - x, 6 + snap(random() * 6))
			back.push([
				x,
				y - backTop,
				w - 2,
				4,
				BRICKS[Math.floor(random() * BRICKS.length)],
			])
			back.push([x, y - backTop, w - 2, 2, 'rgba(255,250,232,0.16)'])
			back.push([x + w - 2, y - backTop, 2, 4, '#4f493f'])
			x += w
		}
	}

	// --- In front: the near face's broken brick, and the hillside -------------------
	const frontTop = snap(Math.min(near, far) + PATH_FRONT - 14)
	const frontBottom = Math.max(near, far) + PATH_FRONT + WALL_FOOT + HILL_DEPTH
	const face: PixelRect[] = []
	/** Where the face is brick, to tile its brick over, cut to it. */
	const brickClip: PixelRect[] = []
	const lit: PixelRect[] = []
	for (const { side, line } of sides) {
		const top = line + PATH_FRONT - 12
		let before = 0
		for (const [y, reach] of brokenEdge(
			top + 8,
			line + PATH_FRONT + WALL_FOOT + 4,
			0.36,
		)) {
			const depth = y - line
			const out = depth < PATH_FRONT - 4 ? Math.min(reach, 6) : reach
			const r = row(side, y, out, frontTop)
			if (depth < PATH_FRONT + 8) face.push(fill(r, WALL.dark))
			else if (depth < PATH_FRONT + 12) face.push(fill(r, WALL.coping))
			else if (depth < PATH_FRONT + 14) face.push(fill(r, WALL.shadow))
			else brickClip.push(r)
			if (depth >= PATH_FRONT + WALL_DARKER)
				lit.push(fill(r, 'rgba(40,34,26,0.08)'))
			// The top of each step, catching the light; its broken end, in shadow.
			if (out > before)
				lit.push(
					fill(
						row(side, y, out, frontTop, before, out - before),
						'rgba(255,250,232,0.28)',
					),
				)
			lit.push(
				fill(row(side, y, out, frontTop, out - 2, 2), 'rgba(30,26,20,0.22)'),
			)
			before = out
		}
		// The parapet's broken end, crumbling: a stub or two.
		for (let y = top; y < top + 8; y += 2)
			face.push(fill(row(side, y, snap(random() * 6), frontTop), WALL.parapet))
	}
	// The hillside, its bushes' tops ragged, as the Ground draws it either side.
	const hillside: PixelRect[] = []
	const leaves: PixelRect[] = []
	for (const i of columns) {
		const x = DRAWN_FROM + i * GROUND_STEP - left
		const line = hill(i) + PATH_FRONT
		const rim =
			line + WALL_FOOT - 4 + snap(wallBushes(columnMiddle(i))) - frontTop
		hillside.push([x, rim, GROUND_STEP, 2, HILL_RIM])
		hillside.push([
			x,
			rim + 2,
			GROUND_STEP,
			frontBottom - frontTop - rim - 2,
			HILLSIDE,
		])
		leaves.push([x, rim + 2, GROUND_STEP, LEAVES_DEPTH, ''])
		for (const [offset, shade] of HILL_SHADE) {
			const y = line + offset - frontTop
			hillside.push([x, y, GROUND_STEP, frontBottom - frontTop - y, shade])
		}
	}
	/** A tile's rects, over this picture, lined up with the Ground's. */
	const tiled = (
		pattern: typeof BRICK_TILE,
		x0: number,
		y0: number,
		x1: number,
		y1: number,
	) =>
		pattern
			.over(
				left - DRAWN_FROM + x0,
				frontTop + y0,
				left - DRAWN_FROM + x1,
				frontTop + y1,
			)
			.map(
				([x, y, w, h, colour]): PixelRect => [
					x - (left - DRAWN_FROM),
					y - frontTop,
					w,
					h,
					colour,
				],
			)
	const bounds = (rects: PixelRect[]) => [
		Math.min(...rects.map((r) => r[1])),
		Math.max(...rects.map((r) => r[1] + r[3])),
	]
	const [brickFrom, brickTo] = bounds(brickClip)
	const [leavesFrom, leavesTo] = bounds(leaves)
	const clip = (id: string, rects: PixelRect[]) =>
		`<clipPath id="${id}">${rectsMarkup(rects.map((r) => fill(r, '#000')))}</clipPath>`
	const frontHeight = frontBottom - frontTop
	// The face's broken brick, then the bushes round its foot, in front of it.
	const frontSvg = svgUrl(
		span,
		frontHeight,
		`<defs>${clip('brick', brickClip)}${clip('leaves', leaves)}</defs>${rectsMarkup(face)}<g clip-path="url(#brick)">${rectsMarkup(tiled(BRICK_TILE, 0, brickFrom, span, brickTo))}</g>${rectsMarkup(lit)}${rectsMarkup(hillside)}<g clip-path="url(#leaves)">${rectsMarkup(tiled(SHRUB_TILE, 0, leavesFrom, span, leavesTo))}</g>`,
	)
	const backHeight = backBottom - backTop
	const backSvg = svgUrl(span, backHeight, rectsMarkup(back))

	/** Stood so its top's at `top`, as Scenery's placed: up from the path's back edge, at its highest under it. */
	const x = (left + right) / 2
	const pathTop =
		Math.min(
			terrain.groundY(left),
			terrain.groundY(x),
			terrain.groundY(right),
		) - PATH_BACK
	return [
		{
			x,
			asset: backSvg,
			overGap: true,
			setBack: pathTop - backTop - backHeight,
		},
		{
			x,
			asset: frontSvg,
			front: true,
			setBack: pathTop - frontTop - frontHeight,
		},
	]
}

/**
 * A dragon banner on a pole: a tall yellow pennant, red-bordered, a red
 * dragon's coil on it, tied to a black pole with a gilt tip. 14 by 44.
 */
export const dragonBanner = pixelArt(14, 44, [
	[1, 0, 2, 1, '#e6c24a'],
	[1, 1, 2, 43, '#2a2420'],
	// The pennant, tapering off the pole.
	[3, 2, 10, 1, '#c8302a'],
	[3, 3, 10, 14, '#f0c832'],
	[3, 17, 8, 2, '#f0c832'],
	[3, 19, 6, 2, '#f0c832'],
	[3, 21, 4, 2, '#f0c832'],
	[12, 3, 1, 14, '#c8302a'],
	[10, 17, 1, 2, '#c8302a'],
	[8, 19, 1, 2, '#c8302a'],
	[6, 21, 1, 2, '#c8302a'],
	[3, 23, 3, 1, '#c8302a'],
	// The dragon, a red coil.
	[5, 5, 5, 1, '#c8302a'],
	[9, 6, 1, 3, '#c8302a'],
	[5, 9, 5, 1, '#c8302a'],
	[5, 10, 1, 3, '#c8302a'],
	[5, 13, 4, 1, '#c8302a'],
	[6, 4, 1, 1, '#c8302a'],
])

/** An old Ming cannon on a wooden carriage, pointing out over the parapet. 26 by 13. */
export const mingCannon = pixelArt(26, 13, [
	// The barrel, bronze gone dark, bands round it.
	[2, 3, 20, 4, '#4a4036'],
	[2, 3, 20, 1, '#6a5c4c'],
	[22, 2, 3, 6, '#3a322a'],
	[0, 4, 2, 2, '#3a322a'],
	[7, 3, 1, 4, '#2a241e'],
	[14, 3, 1, 4, '#2a241e'],
	// Its carriage.
	[4, 7, 14, 3, '#7a5432'],
	[4, 7, 14, 1, '#9a6c42'],
	// Its wheels.
	[4, 8, 5, 5, '#5a3c22'],
	[13, 8, 5, 5, '#5a3c22'],
	[6, 10, 1, 1, '#2a1c10'],
	[15, 10, 1, 1, '#2a1c10'],
])

/** Grass grown up between the stones of the walkway. 10 by 5. */
export const wallTuft = pixelArt(10, 5, [
	[1, 2, 1, 3, '#6a8a3a'],
	[3, 0, 1, 5, '#7a9c44'],
	[4, 1, 1, 4, '#5a7a32'],
	[6, 1, 1, 4, '#7a9c44'],
	[8, 3, 1, 2, '#6a8a3a'],
	[2, 4, 7, 1, '#4e6a2c'],
])

/** The birds over the wall: far off, in the distant tree line's muted green-grey. */
const BIRD = '#3a4a40'

/**
 * The odd bird drifting across the sky, far off: three tiny ones in a loose
 * V, wings up in the first frame and down in the second (the middle one out
 * of step with the others), for `look.skyFlyers`. Two 20 by 6 frames, side
 * by side.
 */
export const greatWallBirds = (() => {
	/** One bird, at `x`, `y`: a V with its wings up, or a flat ^ with them down. */
	const bird = (x: number, y: number, up: boolean): PixelRect[] =>
		up
			? [
					[x, y, 1, 1, BIRD],
					[x + 1, y + 1, 1, 1, BIRD],
					[x + 2, y + 2, 1, 1, BIRD],
					[x + 3, y + 1, 1, 1, BIRD],
					[x + 4, y, 1, 1, BIRD],
				]
			: [
					[x + 1, y + 1, 3, 1, BIRD],
					[x, y + 2, 1, 1, BIRD],
					[x + 4, y + 2, 1, 1, BIRD],
				]
	const frame = (dx: number, up: boolean): PixelRect[] => [
		...bird(dx + 1, 1, up),
		...bird(dx + 8, 3, !up),
		...bird(dx + 14, 0, up),
	]
	return pixelArt(40, 6, [...frame(0, true), ...frame(20, false)])
})()

// --- Mei's bamboo -------------------------------------------------------------

const BAMBOO = '#7fb44a'
const BAMBOO_LIT = '#a9d86a'
const BAMBOO_SHADE = '#557f30'
const BAMBOO_NODE = '#3f6224'
const TWINE = '#b58b52'
const TWINE_SHADE = '#8a6536'

/**
 * A bundle of cut bamboo, lying on a guard tower's roof, tied round its
 * middle with twine, a few leaves still on the stalks: what the panda,
 * Mei, sits on up there, munching, till anyone gets up to her (see
 * `Course['found']`). Three stalks deep, side on, their cut ends showing.
 */
export const BAMBOO_BUNDLE = {
	asset: pixelArt(18, 7, [
		// The stalks, one over another, each lit along its top.
		[1, 1, 16, 2, BAMBOO],
		[1, 1, 16, 1, BAMBOO_LIT],
		[0, 3, 17, 2, BAMBOO],
		[0, 3, 17, 1, BAMBOO_LIT],
		[1, 5, 16, 2, BAMBOO_SHADE],
		// Their nodes, the rings along them.
		[5, 1, 1, 2, BAMBOO_NODE],
		[12, 1, 1, 2, BAMBOO_NODE],
		[3, 3, 1, 2, BAMBOO_NODE],
		[10, 3, 1, 2, BAMBOO_NODE],
		[7, 5, 1, 2, BAMBOO_NODE],
		[14, 5, 1, 2, BAMBOO_NODE],
		// Their cut ends, pale, at the right.
		[17, 1, 1, 2, BAMBOO_LIT],
		[17, 5, 1, 2, BAMBOO_LIT],
		// The twine round the middle.
		[8, 1, 2, 6, TWINE],
		[9, 1, 1, 6, TWINE_SHADE],
		// Leaves, still on, sprouting off its ends.
		[0, 0, 2, 1, BAMBOO_SHADE],
		[15, 0, 3, 1, BAMBOO],
		[17, 0, 1, 1, BAMBOO_LIT],
	]),
	width: 18 * 2,
	height: 7 * 2,
}

/**
 * Bamboo scaffolding, lashed up against a guard tower's side, `width` px
 * across and `height` px from its deck down to the walkway: a deck of poles
 * side by side, tied at their ends, on two stout uprights, braced
 * corner to corner between them in a cross, a rail across them halfway down.
 * Something to hop up, stage by stage, onto the tower's roof, and Mei. A
 * Platform's picture (see `PlatformDefinition['art']`), its deck along its top.
 */
export function bambooScaffold(width: number, height: number) {
	const columns = Math.round(width / 2)
	const rows = Math.round(height / 2) + 2
	/** The braces, corner to corner: a step of pole every 2 rows. */
	const steps = Math.floor((rows - 6) / 2)
	const braces: PixelRect[] = Array.from({ length: steps + 1 }, (_, k) => {
		const along = Math.round((k * (columns - 10)) / ((rows - 6) / 2))
		return [
			[4 + along, 4 + k * 2, 2, 2, BAMBOO_SHADE],
			[columns - 6 - along, 4 + k * 2, 2, 2, BAMBOO_SHADE],
		] satisfies PixelRect[]
	}).flat()
	/** Where the deck's poles meet, every 6 columns along it. */
	const joins: PixelRect[] = []
	for (let x = 6; x < columns - 2; x += 6) joins.push([x, 0, 1, 4, BAMBOO_NODE])
	const rects: PixelRect[] = [
		// The uprights, lit down one side.
		[2, 3, 3, rows - 3, BAMBOO_SHADE],
		[2, 3, 2, rows - 3, BAMBOO],
		[columns - 5, 3, 3, rows - 3, BAMBOO_SHADE],
		[columns - 5, 3, 2, rows - 3, BAMBOO],
		// Braced between them, corner to corner; the rail across them halfway.
		...braces,
		[2, Math.round(rows / 2), columns - 4, 2, BAMBOO_SHADE],
		[2, Math.round(rows / 2), columns - 4, 1, BAMBOO],
		// Its deck: poles side by side, lit along the top, and where they meet.
		[0, 0, columns, 4, BAMBOO],
		[0, 0, columns, 1, BAMBOO_LIT],
		[0, 3, columns, 1, BAMBOO_SHADE],
		...joins,
		// Lashed at the uprights, and the rail.
		[2, 0, 3, 5, TWINE],
		[4, 0, 1, 5, TWINE_SHADE],
		[columns - 5, 0, 3, 5, TWINE],
		[columns - 3, 0, 1, 5, TWINE_SHADE],
		[2, Math.round(rows / 2) - 1, 3, 4, TWINE],
		[columns - 5, Math.round(rows / 2) - 1, 3, 4, TWINE],
	]
	return {
		asset: pixelArt(columns, rows, rects),
		width: columns * 2,
		height: rows * 2,
		top: 0,
	}
}
