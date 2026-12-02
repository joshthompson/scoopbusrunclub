import { type PixelRect, pixelArt } from './pixelArt'

/**
 * What stands about in Gamla Stan's streets, in front of the houses: an
 * old well, out in the street; café tables out on the cobbles; tubs of
 * flowers by the doors; a bike left leaning; and market stalls on
 * Stortorget. Drawn at scale 2.
 */

const SANDSTONE = '#d9c49a'
const SANDSTONE_LIT = '#ecdcb6'
const SANDSTONE_SHADE = '#b49c70'
const SANDSTONE_DARK = '#8a7552'
const IRON = '#2e2b29'

/** The dark down a well, and its far wall's top, in shadow. */
const DARK = '#0e0c0b'
const DARK_SHADE = '#2a241d'

/** How far its winch's beam stands over the top of its ring, in cells. */
const WELL_UP = 8
/** A wellhead, in cells: its width and height, its mouth's width, and how far down its front lip is from its top. */
const WELL_W = 34
const WELL_H = 12 + WELL_UP
const WELL_MOUTH = 24
const WELL_LIP = 4 + WELL_UP
/** How far its foot's sunk into the cobbles. */
const WELL_SUNK = 2

const WINCH = '#6b4a2b'
const WINCH_LIT = '#8a6238'
const BUCKET = '#a77b49'
const BUCKET_SHADE = '#8a6238'

/**
 * Its winch, over its far side, all behind whoever's at it: a post either
 * end, stood on the ring's far side, a crossbeam over them, and a bucket
 * hanging on its rope over the mouth's left end, clear of its middle.
 */
const WINCH_RECTS: PixelRect[] = [
	[3, 1, 2, WELL_UP + 2, WINCH],
	[3, 1, 1, WELL_UP + 2, WINCH_LIT],
	[29, 1, 2, WELL_UP + 2, WINCH],
	[29, 1, 1, WELL_UP + 2, WINCH_LIT],
	[3, 0, 28, 2, WINCH],
	[3, 0, 28, 1, WINCH_LIT],
	// The bucket, on its rope.
	[9, 2, 1, 2, WINCH],
	[8, 4, 4, 1, WINCH],
	[8, 5, 4, 3, BUCKET],
	[11, 5, 1, 3, BUCKET_SHADE],
	[8, 6, 4, 1, WINCH],
]

/** Its ring of stone, `WELL_UP` down, under its winch. */
const RING_RECTS: PixelRect[] = [
	// The far side of its ring, round over the dark.
	[6, 0, 22, 1, SANDSTONE_LIT],
	[3, 1, 28, 1, SANDSTONE],
	[1, 2, 32, 2, SANDSTONE],
	// The dark down it, its mouth as wide as the shaft under it.
	[7, 1, 20, 1, SANDSTONE_SHADE],
	[5, 2, 24, 1, DARK_SHADE],
	[5, 3, 24, 1, DARK],
	// Its near lip, lit along its top.
	[0, 4, 34, 1, SANDSTONE_LIT],
	// Its face: blocks of sandstone, in the lip's shadow, lit down its left.
	[0, 5, 34, 6, SANDSTONE],
	[0, 5, 34, 1, SANDSTONE_SHADE],
	[0, 6, 3, 5, SANDSTONE_LIT],
	[30, 6, 4, 5, SANDSTONE_SHADE],
	// The joints between its blocks, a course at a time, staggered.
	[0, 8, 34, 1, SANDSTONE_SHADE],
	...[9, 18, 26].map((x): PixelRect => [x, 6, 1, 2, SANDSTONE_SHADE]),
	...[5, 14, 22, 30].map((x): PixelRect => [x, 9, 1, 2, SANDSTONE_SHADE]),
	// Its foot, in the cobbles.
	[0, 11, 34, 1, SANDSTONE_DARK],
]

const WELL_RECTS: PixelRect[] = [
	...WINCH_RECTS,
	...RING_RECTS.map(
		([x, y, w, h, fill]): PixelRect => [x, y + WELL_UP, w, h, fill],
	),
]

/**
 * An old-town well: a low ring of pale sandstone blocks, a little proud of
 * the cobbles, open on top, dark down it, a wooden winch over its far side
 * with a bucket hanging from it. Drawn a cell to two pixels, as a
 * Secret's way in: all of it, `back`, behind whoever's at it; and its near
 * lip and face, `front`, over them, so whoever drops in goes down inside
 * it. `mouth` is how wide it's open, `rim` how high its lip stands over the
 * cobbles, `sunk` how far its foot's in them, all in pixels.
 */
export const oldTownWell = {
	back: {
		asset: pixelArt(WELL_W, WELL_H, WELL_RECTS),
		width: WELL_W * 2,
		height: WELL_H * 2,
	},
	front: {
		asset: pixelArt(
			WELL_W,
			WELL_H - WELL_LIP,
			WELL_RECTS.filter(([, y]) => y >= WELL_LIP).map(
				([x, y, w, h, fill]): PixelRect => [x, y - WELL_LIP, w, h, fill],
			),
		),
		width: WELL_W * 2,
		height: (WELL_H - WELL_LIP) * 2,
	},
	mouth: WELL_MOUTH * 2,
	rim: (WELL_H - WELL_LIP) * 2 - WELL_SUNK,
	sunk: WELL_SUNK,
}

const CLOTH = '#f3efe6'
const CLOTH_CHECK = '#c8463c'
const CHAIR = '#3f5a4a'

/**
 * A café table out on the cobbles: a check cloth, a cup and a bun on it,
 * a bistro chair either side. 26 by 14.
 */
export const cafeTable = pixelArt(26, 14, [
	// Chairs: a back, a seat, legs.
	[1, 2, 1, 12, CHAIR],
	[1, 7, 5, 1, CHAIR],
	[5, 8, 1, 6, CHAIR],
	[24, 2, 1, 12, CHAIR],
	[20, 7, 5, 1, CHAIR],
	[20, 8, 1, 6, CHAIR],
	// The cloth, red and white check along its hem.
	[7, 5, 12, 1, CLOTH],
	[7, 6, 12, 3, CLOTH],
	[7, 8, 2, 1, CLOTH_CHECK],
	[11, 8, 2, 1, CLOTH_CHECK],
	[15, 8, 2, 1, CLOTH_CHECK],
	// Its foot.
	[12, 9, 2, 4, IRON],
	[10, 13, 6, 1, IRON],
	// A cup of coffee and a kanelbulle.
	[9, 3, 2, 2, '#ffffff'],
	[11, 4, 1, 1, '#ffffff'],
	[14, 3, 3, 2, '#c8843c'],
	[15, 3, 1, 1, '#8a5424'],
])

const TUB = '#5a6b78'
const TUB_LIT = '#73879a'

/** A tub of flowers by a door: red geraniums, a few white. 12 by 14. */
export const flowerTub = pixelArt(12, 14, [
	[2, 3, 8, 4, '#4f7d3a'],
	[1, 5, 10, 3, '#3f6a2e'],
	[3, 1, 2, 2, '#d8443a'],
	[6, 0, 2, 2, '#e85a48'],
	[8, 2, 2, 2, '#d8443a'],
	[2, 5, 2, 1, '#f4f1ea'],
	[7, 4, 2, 1, '#f4f1ea'],
	[5, 3, 1, 1, '#d8443a'],
	// The tub.
	[1, 8, 10, 1, TUB_LIT],
	[2, 9, 8, 5, TUB],
	[2, 9, 2, 5, TUB_LIT],
])

const FRAME = '#2f6aa8'

/** A bike left leaning on its stand: blue frame, a basket on the front. 24 by 15. */
export const leaningBike = (() => {
	const rects: PixelRect[] = []
	// Its two wheels, rings of tyre.
	for (const cx of [5, 18])
		for (let a = 0; a < 24; a++) {
			const t = (a / 24) * Math.PI * 2
			rects.push([
				Math.round(cx + Math.cos(t) * 4.5),
				Math.round(10 + Math.sin(t) * 4.5),
				1,
				1,
				IRON,
			])
		}
	rects.push(
		// The frame.
		[5, 9, 7, 1, FRAME],
		[11, 5, 1, 5, FRAME],
		[11, 5, 7, 1, FRAME],
		[17, 5, 1, 5, FRAME],
		[7, 7, 4, 1, FRAME],
		// The saddle, handlebars and a basket.
		[9, 3, 4, 1, IRON],
		[17, 2, 1, 3, IRON],
		[16, 2, 3, 1, IRON],
		[19, 3, 4, 3, '#a8763e'],
		[19, 3, 4, 1, '#c8955a'],
	)
	return pixelArt(
		24,
		15,
		rects.filter(([x, y]) => x >= 0 && x < 24 && y >= 0 && y < 15),
	)
})()

const POLE = '#6b4a2b'
const AWNING = '#c8483c'
const AWNING_SHADE = '#9e362d'
const CANVAS = '#f4f1ea'
const CANVAS_SHADE = '#d9d2c4'
const COUNTER = '#8a6238'
const COUNTER_LIT = '#a77b49'
const APPLE = '#d8443a'
const ORANGE = '#e8902e'
const PEAR = '#b9c94a'
const AWNING_BLUE = '#3f6fa8'
const AWNING_BLUE_SHADE = '#2f5584'
const AWNING_GREEN = '#4f8a4a'
const AWNING_GREEN_SHADE = '#3a6a37'

/** A market stall, its awning striped `awning` and white, its second crate heaped with `fruit`. */
const stall = (awning: string, awningShade: string, fruit: string) => {
	const rects: PixelRect[] = [
		// Its two poles, up to the awning.
		[2, 4, 2, 26, POLE],
		[30, 4, 2, 26, POLE],
	]
	// The awning, red and white stripes, scalloped along its hem.
	for (let x = 0, i = 0; x < 34; x += 4, i++) {
		const w = Math.min(4, 34 - x)
		const [fill, shade] =
			i % 2 === 0 ? [awning, awningShade] : [CANVAS, CANVAS_SHADE]
		rects.push([x, 0, w, 6, fill], [x, 6, w, 1, shade])
		if (w === 4) rects.push([x + 1, 7, 2, 1, shade])
	}
	rects.push(
		// The counter, planks, lit along its top.
		[3, 18, 28, 12, COUNTER],
		[3, 18, 28, 1, COUNTER_LIT],
		[3, 23, 28, 1, POLE],
		[3, 28, 28, 2, POLE],
		// Two crates on it, heaped with apples and the stall's other fruit.
		[6, 15, 10, 3, COUNTER_LIT],
		[6, 16, 10, 1, POLE],
		[18, 15, 10, 3, COUNTER_LIT],
		[18, 16, 10, 1, POLE],
		[6, 14, 10, 1, APPLE],
		[7, 13, 2, 1, APPLE],
		[10, 13, 3, 1, APPLE],
		[14, 13, 1, 1, APPLE],
		[18, 14, 10, 1, fruit],
		[19, 13, 3, 1, fruit],
		[23, 13, 2, 1, fruit],
		[26, 13, 1, 1, fruit],
		[7, 13, 1, 1, '#ffffff'],
		[11, 13, 1, 1, '#ffffff'],
		[20, 13, 1, 1, '#ffffff'],
		[24, 13, 1, 1, '#ffffff'],
	)
	return pixelArt(34, 30, rects)
}

/** A market stall: a striped awning over a counter of fruit crates. 34 by 30. */
export const marketStall = stall(AWNING, AWNING_SHADE, ORANGE)
/** Another trader's: a blue-and-white awning, apples and pears. */
export const marketStallBlue = stall(AWNING_BLUE, AWNING_BLUE_SHADE, PEAR)
/** And another's: a green-and-white awning, apples and oranges. */
export const marketStallGreen = stall(AWNING_GREEN, AWNING_GREEN_SHADE, ORANGE)
