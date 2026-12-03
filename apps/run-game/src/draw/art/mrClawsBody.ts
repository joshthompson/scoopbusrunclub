import { type PixelRect, pixelArt } from '../../courses/kit/pixelArt'

/**
 * Mr Claws himself, the giant crab boss of Mr Claws, seen from the front,
 * risen up out of the Sea behind the sea stack: a great old orange-red
 * shell, barnacled and scarred, lit on top and dark underneath, a frowning
 * face with a toothy shut mouth (or a wide-open roar, froth and all), and
 * the stalks his eyes sit on, with legs going down into the water. His
 * eyes are drawn on their own (`EYE`), over the tops of the stalks, so they
 * can look about, blink and glare; his pupils are painted by the game over
 * them. Big, so 4 px cells, as the Giant Furby's are. Everything above
 * the stack's top (the top 182 px) is what's always seen: the face is up there.
 */

/** A cell of him: big, as he is. */
export const BOSS_CELL = 4

/** The whole of him, stalks and all, in px. Stood centred on the stack, his bottom just under the Sea. */
export const BOSS_WIDTH = 480
export const BOSS_HEIGHT = 320

const COLUMNS = BOSS_WIDTH / BOSS_CELL
const ROWS = BOSS_HEIGHT / BOSS_CELL

/** The Crab Hat's colours, a touch deeper for age: lit, base, shade and seam, the stalk, and the eye's white. */
const LIT = '#ff8a52'
const BASE = '#e8502e'
const SHADE = '#a8302a'
const SEAM = '#6e1d24'
const STALK = '#c43c28'
const STALK_DARK = '#8f2a26'
const WHITE = '#fff6ea'
const WHITE_SHADE = '#e6cdbb'
/** Barnacles and an old scar, pale against the red. */
const BARNACLE = '#dccdb8'
const BARNACLE_SHADE = '#a69480'
const SCAR = '#f7c4a4'
/** The inside of his mouth. */
const MOUTH = '#4a1219'
const TONGUE = '#c8483c'
/** Froth. */
const FROTH = '#fff6ea'
const FROTH_SHADE = '#cfe3e6'

type Picture = (string | undefined)[]
type Palette = { lit: string; base: string; shade: string }

const SHELL: Palette = { lit: LIT, base: BASE, shade: SHADE }
const LEG: Palette = { lit: BASE, base: STALK, shade: STALK_DARK }

/** A blank picture `columns` by `rows` cells. */
const blank = (columns: number, rows: number): Picture =>
	new Array(columns * rows)

/** His picture's cells, and the tools to paint them. */
function canvas(columns: number, rows: number) {
	const cells = blank(columns, rows)
	const put = (x: number, y: number, fill: string | undefined) => {
		if (x >= 0 && x < columns && y >= 0 && y < rows)
			cells[y * columns + x] = fill
	}
	const rect = (x: number, y: number, w: number, h: number, fill: string) => {
		for (let j = 0; j < h; j++)
			for (let i = 0; i < w; i++) put(x + i, y + j, fill)
	}
	/** A row of cells, hand placed: `[x, y]` pairs. */
	const dots = (list: [number, number][], fill: string | undefined) => {
		for (const [x, y] of list) put(x, y, fill)
	}
	/**
	 * Whatever `inside` says is in, painted: lit along its top (`lit` rows
	 * deep), shaded along its bottom (`dark` rows deep), the rest base.
	 */
	const solid = (
		inside: (x: number, y: number) => boolean,
		colours: Palette,
		lit = 2,
		dark = 2,
	) => {
		const mask = (x: number, y: number) =>
			x >= 0 && x < columns && y >= 0 && y < rows && inside(x, y)
		for (let y = 0; y < rows; y++)
			for (let x = 0; x < columns; x++) {
				if (!mask(x, y)) continue
				if (!mask(x, y - 1) || (lit > 1 && !mask(x, y - 2)))
					put(x, y, colours.lit)
				else if (!mask(x, y + 1) || (dark > 1 && !mask(x, y + 2)))
					put(x, y, colours.shade)
				else put(x, y, colours.base)
			}
	}
	return { cells, put, rect, dots, solid }
}

/** An ellipse test, centre `cx`, `cy`, `rx` across, `ry` down, in cells. */
const ellipse =
	(cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) =>
		((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1

/** A thick line as a test: every cell within `r` of the way from `a` to `b`. */
const limb =
	(points: [number, number][], r0: number, r1: number) =>
	(x: number, y: number) => {
		for (let i = 0; i < points.length - 1; i++) {
			const [ax, ay] = points[i]
			const [bx, by] = points[i + 1]
			const length = (bx - ax) ** 2 + (by - ay) ** 2
			const t = Math.max(
				0,
				Math.min(
					1,
					((x + 0.5 - ax) * (bx - ax) + (y + 0.5 - ay) * (by - ay)) / length,
				),
			)
			const r = r0 + (r1 - r0) * ((i + t) / (points.length - 1))
			if (
				Math.hypot(
					x + 0.5 - (ax + (bx - ax) * t),
					y + 0.5 - (ay + (by - ay) * t),
				) <= r
			)
				return true
		}
		return false
	}

/** A picture's cells as rects: runs along a row, a run the same as the one above it growing down. */
function toUrl(cells: Picture, columns: number, rows: number) {
	const rects: PixelRect[] = []
	const open = new Map<string, PixelRect>()
	for (let y = 0; y < rows; y++) {
		let from = 0
		for (let x = 0; x <= columns; x++) {
			const here = x < columns ? cells[y * columns + x] : undefined
			const start = cells[y * columns + from]
			if (x === columns || here !== start) {
				if (start) {
					const key = `${from},${x - from},${start}`
					const above = open.get(key)
					if (above && above[1] + above[3] === y) above[3]++
					else {
						const rect: PixelRect = [from, y, x - from, 1, start]
						rects.push(rect)
						open.set(key, rect)
					}
				}
				from = x
			}
		}
	}
	return pixelArt(columns, rows, rects)
}

/** Where the middle of the shell is, and how far it spreads, in cells. */
const MIDDLE = COLUMNS / 2
const SHELL_TOP = 14

/** Where the eyes' stalks are, the middle column of each, in cells. */
const STALK_LEFT = 38
const STALK_RIGHT = COLUMNS - STALK_LEFT

/** Everything of him but his mouth: legs, shell, stalks, barnacles, scar. */
function body() {
	const c = canvas(COLUMNS, ROWS)
	const { solid, rect, dots, put } = c

	// The dark under his shell, where the Sea's lapping at him.
	solid(ellipse(MIDDLE, 66, 34, 12), { lit: SEAM, base: SEAM, shade: SEAM })

	// Six legs, three a side, out and down into the Sea; far ones first.
	const legs: [number, number][][] = [
		[
			[40, 60],
			[26, 68],
			[24, 80],
		],
		[
			[34, 56],
			[18, 62],
			[14, 80],
		],
		[
			[26, 52],
			[10, 54],
			[5, 66],
			[4, 80],
		],
	]
	for (const leg of legs) {
		solid(limb(leg, 3, 2.4), LEG, 1, 1)
		solid(
			limb(
				leg.map(([x, y]) => [COLUMNS - x, y]),
				3,
				2.4,
			),
			LEG,
			1,
			1,
		)
	}
	// Their knees: a lit bump where each bends.
	for (const [x, y] of [
		[26, 68],
		[18, 62],
		[10, 54],
	]) {
		dots(
			[
				[x, y - 1],
				[x - 1, y - 1],
				[COLUMNS - x - 1, y - 1],
				[COLUMNS - x, y - 1],
			],
			LIT,
		)
	}

	// His eyestalks, leaning a little out.
	for (const [cx, lean] of [
		[STALK_LEFT, -1],
		[STALK_RIGHT, 1],
	] as const) {
		solid(
			limb(
				[
					[cx + lean, 8],
					[cx, 19],
				],
				2.2,
				2.4,
			),
			{ lit: STALK, base: STALK, shade: STALK_DARK },
			0,
			0,
		)
		rect(cx - 2 + (lean < 0 ? 0 : 3), 9, 1, 8, BASE)
	}

	// His shell: a great wide dome, lit on top, dark below.
	solid(ellipse(MIDDLE, 38, 54, 24), SHELL, 2, 3)
	// The lower shell is in shadow: dark below the face's ridge.
	for (let y = 54; y < 64; y++)
		for (let x = 0; x < COLUMNS; x++)
			if (
				ellipse(MIDDLE, 38, 54, 24)(x, y) &&
				ellipse(MIDDLE, 38, 54, 24)(x, y - 3)
			)
				put(x, y, y > 58 ? SEAM : SHADE)
	// A ridge round the front of the shell, below the face.
	for (let x = 16; x <= 104; x++) {
		const dip = Math.round(((x - MIDDLE) / 44) ** 2 * 4)
		put(x, 48 + dip, SHADE)
		put(x, 49 + dip, SEAM)
	}
	// Sockets, where the stalks come out.
	for (const cx of [STALK_LEFT, STALK_RIGHT]) {
		rect(cx - 4, 18, 9, 1, SHADE)
		rect(cx - 3, 19, 7, 1, SEAM)
		rect(cx - 2, 20, 5, 1, SHADE)
	}
	// The ridge of a heavy brow either side, and the notches in his shell's top edge.
	dots(
		[
			[8, 28],
			[9, 27],
			[10, 27],
			[11, 26],
		],
		LIT,
	)
	dots(
		[
			[111, 28],
			[110, 27],
			[109, 27],
			[108, 26],
		],
		LIT,
	)
	for (const x of [24, 30, 50, 60, 70, 90, 96]) {
		rect(x, SHELL_TOP + 2 + Math.round(((x - MIDDLE) / 54) ** 2 * 8), 2, 1, LIT)
	}

	// His shoulders: a great round joint each side, where an arm is hung.
	for (const [sx, sy] of [
		[11, 32],
		[109, 32],
	]) {
		solid(ellipse(sx, sy, 6, 6), SHELL, 2, 2)
		solid(ellipse(sx, sy, 3, 3), { lit: SHADE, base: SEAM, shade: SEAM }, 0, 0)
	}
	// Spikes along his flanks.
	for (const [x, y, d] of [
		[3, 42, 1],
		[2, 46, 1],
		[4, 50, 1],
		[117, 42, -1],
		[118, 46, -1],
		[116, 50, -1],
	] as const) {
		rect(x, y, 2, 2, BASE)
		put(x, y, LIT)
		put(x + d * -1, y + 1, SHADE)
	}

	// Lit bumps on the shell, a few.
	for (const [x, y] of [
		[18, 22],
		[19, 22],
		[20, 23],
		[32, 25],
		[33, 25],
		[88, 24],
		[87, 24],
		[100, 30],
		[101, 30],
		[26, 38],
		[94, 39],
		[14, 40],
		[106, 40],
	])
		put(x, y, LIT)
	for (const [x, y] of [
		[22, 30],
		[23, 30],
		[97, 35],
		[30, 44],
		[90, 44],
		[66, 52],
		[54, 52],
	])
		put(x, y, SHADE)

	// Barnacles, old ones, grown on his shell.
	for (const [x, y] of [
		[22, 24],
		[26, 27],
		[24, 40],
		[98, 22],
		[93, 26],
		[100, 43],
		[38, 52],
		[80, 53],
	]) {
		rect(x, y, 3, 2, BARNACLE)
		rect(x, y + 1, 3, 1, BARNACLE_SHADE)
		put(x + 1, y, SEAM)
	}
	// Smaller ones round them.
	for (const [x, y] of [
		[20, 27],
		[28, 25],
		[95, 24],
		[102, 25],
		[27, 42],
		[96, 44],
	]) {
		put(x, y, BARNACLE)
		put(x, y + 1, BARNACLE_SHADE)
	}

	// A scar over his right brow, from an old fight, a few stitches across it.
	for (let i = 0; i < 11; i++) put(88 + Math.floor(i * 0.8), 22 + i, SCAR)
	for (const i of [2, 5, 8]) {
		put(86 + Math.floor(i * 0.8), 22 + i, SCAR)
		put(90 + Math.floor(i * 0.8), 22 + i, SCAR)
	}

	return c
}

/** The two flat spots of his face: his heavy brow, a frown over his mouth. */
function face(c: ReturnType<typeof canvas>) {
	const { rect, put } = c
	// Hard brow ridges slanting down in to the middle, over the mouth, under the eyes.
	for (let i = 0; i < 12; i++) {
		put(30 + i, 24 + Math.floor(i / 3), SEAM)
		put(30 + i, 25 + Math.floor(i / 3), SHADE)
		put(89 - i, 24 + Math.floor(i / 3), SEAM)
		put(89 - i, 25 + Math.floor(i / 3), SHADE)
	}
	rect(52, 28, 16, 1, SEAM)
}

/** His shell and face, mouth shut, calm: a frown, teeth showing. */
function calm() {
	const c = body()
	face(c)
	const { rect, put, dots } = c
	// His upper lip, a heavy plate over the mouth.
	rect(42, 31, 36, 2, LIT)
	rect(42, 33, 36, 1, BASE)
	// The mouth shut: a deep slot, its corners turned down in a frown.
	rect(44, 34, 32, 2, SEAM)
	rect(41, 35, 4, 2, SEAM)
	rect(75, 35, 4, 2, SEAM)
	rect(39, 37, 3, 2, SEAM)
	rect(78, 37, 3, 2, SEAM)
	rect(37, 39, 2, 2, SEAM)
	rect(81, 39, 2, 2, SEAM)
	// Teeth, a row of pale ones, jagged, biting up from below the slot.
	for (let x = 46; x < 74; x += 4) {
		rect(x, 36, 2, 2, WHITE)
		put(x + 1, 37, WHITE_SHADE)
	}
	// Mouthparts, two heavy jaws under it, the middle between them dark.
	for (const side of [-1, 1] as const) {
		const edge = side < 0 ? 0 : COLUMNS - 1
		void edge
	}
	rect(46, 38, 12, 5, BASE)
	rect(46, 38, 12, 1, LIT)
	rect(46, 42, 12, 1, SHADE)
	rect(62, 38, 12, 5, BASE)
	rect(62, 38, 12, 1, LIT)
	rect(62, 42, 12, 1, SHADE)
	rect(58, 38, 4, 5, SEAM)
	dots(
		[
			[50, 40],
			[54, 40],
			[66, 40],
			[70, 40],
		],
		SHADE,
	)
	return c
}

/** The same, mouth wide open, roaring, froth at its corners. */
function roar() {
	const c = body()
	face(c)
	const { rect, put, solid } = c
	// His lip hauled up, and his jaw dropped: the mouth gaping, as wide as the face.
	rect(40, 30, 40, 2, LIT)
	solid(
		ellipse(MIDDLE, 36, 21, 8),
		{ lit: SEAM, base: MOUTH, shade: SEAM },
		1,
		1,
	)
	// His tongue, in the back, lit up the middle.
	rect(48, 39, 24, 3, TONGUE)
	rect(52, 38, 16, 1, TONGUE)
	rect(50, 41, 20, 1, SHADE)
	// Teeth: fangs hanging from the top, and from the bottom.
	for (const x of [43, 49, 55, 61, 67, 73]) {
		rect(x, 32, 3, 2, WHITE)
		rect(x + 1, 34, 1, 1, WHITE_SHADE)
	}
	for (const x of [46, 54, 66, 74]) {
		rect(x, 41, 2, 2, WHITE)
	}
	// Mouthparts flung apart either side of it.
	for (const x of [30, 84]) {
		rect(x, 36, 6, 6, BASE)
		rect(x, 36, 6, 1, LIT)
		rect(x, 41, 6, 1, SHADE)
	}
	// Froth and bubbles flying: pale round ones.
	for (const [x, y, r] of [
		[36, 33, 2],
		[32, 29, 1],
		[84, 31, 2],
		[88, 35, 1],
		[43, 27, 1],
		[78, 26, 2],
		[60, 24, 1],
		[56, 22, 1],
		[26, 33, 1],
		[92, 30, 1],
	] as const) {
		// A round bubble: a plus of cells (a fatter one for the big ones), shaded underneath.
		rect(x - 1, y, 3, 1, FROTH)
		rect(x, y - 1, 1, 3, FROTH)
		if (r > 1) {
			rect(x - 2, y - 1, 5, 2, FROTH)
			rect(x - 1, y + 1, 3, 1, FROTH_SHADE)
		} else put(x, y + 1, FROTH_SHADE)
	}
	return c
}

/** His shell and face, mouth shut, calm. */
export const BOSS_CALM = toUrl(calm().cells, COLUMNS, ROWS)
/** The same, mouth wide open, roaring: calling his crab army, slamming. */
export const BOSS_ROAR = toUrl(roar().cells, COLUMNS, ROWS)

/** Where each eye's drawn, its top left in px in him: the left eye, then the right. */
export const BOSS_EYES = [
	{ x: STALK_LEFT * BOSS_CELL - 24, y: 0 },
	{ x: STALK_RIGHT * BOSS_CELL - 24, y: 0 },
]
/** Where each arm comes out of him, in px: the left shoulder, then the right. */
export const BOSS_SHOULDERS = [
	{ x: 11 * BOSS_CELL, y: 32 * BOSS_CELL },
	{ x: (COLUMNS - 11) * BOSS_CELL, y: 32 * BOSS_CELL },
]

/** An eye, in px. */
export const EYE_WIDTH = 48
export const EYE_HEIGHT = 48
const EYE_CELLS = EYE_WIDTH / BOSS_CELL

/** An eyeball: a round white, shaded underneath. */
function eyeball() {
	const c = canvas(EYE_CELLS, EYE_CELLS)
	c.solid(
		ellipse(6, 6, 6, 6),
		{ lit: WHITE, base: WHITE, shade: WHITE_SHADE },
		1,
		2,
	)
	return c
}
/** Open, its white with no pupil: the game paints the pupil. */
export const EYE = toUrl(eyeball().cells, EYE_CELLS, EYE_CELLS)
/** Shut, blinking: a thick lid with lashes, curved. */
const blink = canvas(EYE_CELLS, EYE_CELLS)
blink.solid(ellipse(6, 6, 6, 6), SHELL, 2, 2)
blink.rect(1, 6, 10, 1, SEAM)
blink.rect(2, 7, 8, 1, SHADE)
blink.dots(
	[
		[1, 7],
		[10, 7],
		[3, 8],
		[5, 8],
		[8, 8],
	],
	SEAM,
)
export const EYE_BLINK = toUrl(blink.cells, EYE_CELLS, EYE_CELLS)
/** Open, glaring, a lid down over its top, slanting in: drawn for his left eye; his right's it flipped. */
const angry = eyeball()
for (let x = 0; x < EYE_CELLS; x++) {
	// The lid comes down further towards the middle (the right, for this eye).
	const depth = 2 + Math.floor((x * 5) / EYE_CELLS)
	for (let y = 0; y < depth; y++)
		if (angry.cells[y * EYE_CELLS + x])
			angry.put(x, y, y === depth - 1 ? SEAM : BASE)
	if (angry.cells[depth * EYE_CELLS + x]) angry.put(x, depth, SHADE)
}
export const EYE_ANGRY = toUrl(angry.cells, EYE_CELLS, EYE_CELLS)
/** Where the middle of the pupil sits in an eye looking straight out, in px; how far it can look any way; and its size. */
export const PUPIL_MIDDLE = { x: 24, y: 28 }
export const PUPIL_REACH = 8
export const PUPIL_SIZE = 12
export const PUPIL = '#1d1d1d'
