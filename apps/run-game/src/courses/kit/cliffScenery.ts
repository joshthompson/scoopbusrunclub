import { type PixelRect, pixelArt, svgUrl } from './pixelArt'

/**
 * The Cliff's scenery, drawn in code: the sea out to the horizon, islands
 * far off on it, and boats; a lighthouse and a windsock on the cliff top;
 * palm islets and rocks out ahead of the island; and on it, palms, a beach
 * umbrella, a sandcastle, a deckchair, a beach hut, a rowing boat and sea
 * oats.
 */

/** The sea far off, under the sky, and on down: a colour each. */
export const SEA_FAR = '#5aa6d6'
export const SEA_NEAR = '#3f93cf'

/**
 * The horizon's far band: islands, a long way off, on the sea, and the sea
 * under them. A screen wide, so no two islands on screen are the same one:
 * peaks, long low ones, a rock, and one with a lighthouse. 960 by 160, its
 * sea from 128 down.
 */
export const seaFar = svgUrl(
	960,
	160,
	[
		// Islands, hazy with distance.
		'<polygon points="18,128 34,118 52,114 70,120 84,128" fill="#8fb3c9"/>',
		'<polygon points="150,128 160,123 176,121 190,126 196,128" fill="#9dbdd0"/>',
		'<polygon points="236,128 252,112 266,108 280,116 298,128" fill="#87abc2"/>',
		'<rect x="262" y="104" width="4" height="6" fill="#87abc2"/>',
		'<polygon points="360,128 380,122 392,108 410,104 432,114 448,128" fill="#8fb3c9"/>',
		'<polygon points="480,128 500,124 540,120 580,125 600,128" fill="#9dbdd0"/>',
		// One with a lighthouse on it.
		'<polygon points="650,128 668,120 690,116 712,119 730,124 740,128" fill="#87abc2"/>',
		'<rect x="700" y="106" width="4" height="12" fill="#a9c4d4"/>',
		'<rect x="700" y="104" width="4" height="2" fill="#87abc2"/>',
		'<polygon points="790,128 800,124 814,122 826,128" fill="#9dbdd0"/>',
		'<polygon points="860,128 872,118 884,112 896,120 906,114 920,110 934,122 944,128" fill="#8fb3c9"/>',
		`<rect y="128" width="960" height="32" fill="${SEA_FAR}"/>`,
		'<rect y="128" width="960" height="2" fill="#a9d4ee"/>',
		...[
			[40, 136, 18],
			[200, 146, 24],
			[420, 140, 20],
			[610, 134, 16],
			[780, 150, 22],
			[900, 138, 14],
		].map(
			([x, y, w]) =>
				`<rect x="${x}" y="${y}" width="${w}" height="2" fill="#7dbbe2"/>`,
		),
	].join(''),
)

/**
 * The near band: the sea, nearer, whitecaps on it, darker coming in. 256 by
 * 160, its sea from 68 down, level with the far band's.
 */
export const seaNear = svgUrl(
	256,
	160,
	[
		`<rect y="68" width="256" height="92" fill="${SEA_NEAR}"/>`,
		`<rect y="68" width="256" height="10" fill="${SEA_FAR}"/>`,
		...[
			[12, 84, 10],
			[90, 90, 14],
			[170, 82, 8],
			[220, 98, 12],
			[40, 108, 16],
			[130, 116, 12],
			[200, 130, 18],
			[70, 140, 14],
			[10, 152, 20],
			[150, 150, 16],
		].map(
			([x, y, w]) =>
				`<rect x="${x}" y="${y}" width="${w}" height="2" fill="#e6f4ff" opacity="0.75"/>`,
		),
	].join(''),
)

/** A lighthouse, striped, its lamp lit: 14 by 44. */
export const lighthouse = pixelArt(14, 44, [
	// Its lamp room, roof and rail.
	[5, 0, 4, 2, '#3a3a3a'],
	[3, 2, 8, 2, '#3a3a3a'],
	[4, 4, 6, 4, '#ffe680'],
	[4, 4, 1, 4, '#3a3a3a'],
	[9, 4, 1, 4, '#3a3a3a'],
	[2, 8, 10, 2, '#3a3a3a'],
	// Its tower, widening down, red and white.
	...Array.from({ length: 6 }, (_, i): PixelRect => {
		const top = 10 + i * 5
		const inset = Math.max(0, 3 - Math.floor(i / 2))
		return [inset, top, 14 - inset * 2, 5, i % 2 ? '#f6f7f8' : '#d63a31']
	}),
	[6, 18, 2, 3, '#3a3a3a'],
	// Its door.
	[6, 37, 2, 3, '#3a3a3a'],
	[0, 40, 14, 4, '#9a8f80'],
])

/** A windsock on its pole, blowing out over the sea: 22 by 34. */
export const windsock = pixelArt(22, 34, [
	[2, 0, 2, 34, '#5a5a5a'],
	[4, 2, 4, 6, '#f26b1d'],
	[8, 3, 4, 5, '#f6f7f8'],
	[12, 4, 4, 4, '#f26b1d'],
	[16, 5, 4, 3, '#f6f7f8'],
	[0, 32, 6, 2, '#3a3a3a'],
])

/** A beach umbrella, striped, stuck in the sand: 30 by 34. */
export const umbrella = pixelArt(30, 34, [
	[14, 0, 2, 2, '#3a3a3a'],
	[8, 2, 14, 2, '#e8473c'],
	[4, 4, 22, 2, '#f6f7f8'],
	[1, 6, 28, 3, '#e8473c'],
	...[2, 8, 14, 20, 26].map((x): PixelRect => [x, 6, 2, 3, '#f6f7f8']),
	[0, 9, 30, 1, '#a8302a'],
	[14, 9, 2, 25, '#7a6a55'],
])

/** A sandcastle, a flag on its tower: 24 by 20. */
export const sandcastle = pixelArt(24, 20, [
	[11, 0, 1, 6, '#5a5a5a'],
	[12, 0, 4, 3, '#e8473c'],
	[8, 6, 8, 6, '#d9b46a'],
	[8, 5, 2, 1, '#d9b46a'],
	[11, 5, 2, 1, '#d9b46a'],
	[14, 5, 2, 1, '#d9b46a'],
	[2, 10, 4, 4, '#d9b46a'],
	[18, 10, 4, 4, '#d9b46a'],
	[0, 12, 24, 8, '#d9b46a'],
	[10, 15, 4, 5, '#a8823e'],
	[0, 18, 24, 2, '#c49d52'],
])

/**
 * The sandcastle, flattened: a heap of sand, its flag lying across it. As
 * big as the castle, so it's drawn in the same box, its heap along the
 * bottom.
 */
const flattened = pixelArt(24, 20, [
	[7, 13, 9, 1, '#d9b46a'],
	[3, 14, 17, 2, '#d9b46a'],
	[1, 16, 22, 2, '#d9b46a'],
	[0, 18, 24, 2, '#c49d52'],
	[9, 16, 5, 2, '#a8823e'],
	// Its flag, fallen.
	[13, 12, 7, 1, '#5a5a5a'],
	[19, 10, 4, 2, '#e8473c'],
])

/**
 * A sandcastle, out on the island's beach in the way, as The Cliff's in
 * place of a traffic cone: run into it and it's flattened, slowing you a
 * little. The beach's own, at the same size. World pixels.
 */
export const SANDCASTLE = {
	asset: sandcastle,
	width: 48,
	height: 40,
	name: 'Sandcastles',
	crumbled: flattened,
	word: 'Crumble!',
}

/** A deckchair, striped canvas on a wooden frame: 20 by 18. */
export const deckchair = pixelArt(20, 18, [
	[2, 16, 2, 2, '#7a5a35'],
	[14, 16, 2, 2, '#7a5a35'],
	[4, 2, 2, 14, '#7a5a35'],
	[6, 4, 2, 10, '#2f86c4'],
	[8, 6, 2, 8, '#f6f7f8'],
	[10, 8, 2, 6, '#2f86c4'],
	[12, 10, 2, 4, '#f6f7f8'],
	[4, 14, 12, 2, '#7a5a35'],
])

// The island's own palms, in the greens and browns of the old one
// (`scenery/palm.png`, Dino Island's and the Pyramids').
const FROND = '#4fa046'
const FROND_SHADE = '#3f8a3a'
const TRUNK = '#6e5230'
const TRUNK_LIT = '#8a6a3e'
const NUT = '#6e4a2c'
const NUT_DARK = '#3e2a18'

/** A palm's trunk, a cell at a time from its foot (`bottom`) up to its top, centred at `centre(y)`. */
function palmTrunk(top: number, bottom: number, centre: (y: number) => number) {
	const rects: PixelRect[] = []
	for (let y = top; y <= bottom; y++) {
		const x = Math.round(centre(y)) - 1
		rects.push([x, y, 3, 1, TRUNK_LIT], [x + 2, y, 1, 1, TRUNK])
		// A ring round it every few cells, as a palm's old leaf bases leave.
		if ((bottom - y) % 4 === 3) rects.push([x, y, 3, 1, TRUNK])
	}
	return rects
}

/**
 * A frond from `x`, `y`, `length` cells out to the right (or the left, at
 * `dir` -1), dropping `droop` cells by its tip: solid, as the old palm's
 * are, lit along its top, its leaflets a band of shade under it, thinning
 * to its tip.
 */
function frond(
	x: number,
	y: number,
	dir: 1 | -1,
	length: number,
	droop: number,
): PixelRect[] {
	const rects: PixelRect[] = []
	for (let i = 0; i < length; i++) {
		const t = i / length
		const top = y + Math.round(droop * t * t)
		const lit = t < 0.55 ? 2 : 1
		const shade = t < 0.75 ? 2 : 1
		rects.push([x + dir * i, top, 1, lit, FROND])
		rects.push([x + dir * i, top + lit, 1, shade, FROND_SHADE])
	}
	return rects
}

/**
 * A palm leaning out over the beach, blown the way the windsock points: its
 * trunk bent over low down and rising at its top, its fronds streaming out
 * to the right, two short ones flung back, coconuts under them. 40 by 70.
 */
export const palmLeaning = (() => {
	const bottom = 69
	const top = 16
	// Leaning at its foot, upright by its top.
	const centre = (y: number) => {
		const t = (bottom - y) / (bottom - top)
		return 8 + 16 * (2 * t - t * t)
	}
	const cx = Math.round(centre(top))
	return pixelArt(40, 70, [
		...palmTrunk(top, bottom, centre),
		// Its fronds, blown out to the right; two short ones back to the left.
		...frond(cx - 1, 8, -1, 8, 4),
		...frond(cx - 1, 11, -1, 7, 6),
		...frond(cx, 6, 1, 15, 4),
		...frond(cx + 1, 9, 1, 15, 9),
		...frond(cx, 12, 1, 14, 13),
		...frond(cx - 2, 14, 1, 10, 12),
		// Its top, a knot of fronds over it.
		[cx - 3, 7, 6, 4, FROND],
		[cx - 2, 6, 4, 1, FROND],
		[cx - 2, 11, 4, 4, TRUNK],
		// Coconuts, under its fronds.
		[cx - 3, 14, 3, 3, NUT],
		[cx + 1, 15, 3, 3, NUT],
		[cx - 1, 15, 1, 2, NUT_DARK],
		[cx + 3, 16, 1, 2, NUT_DARK],
	])
})()

/**
 * A young palm, short and straight, its crown round, a bunch of coconuts
 * under it. 28 by 44.
 */
export const palmShort = (() => {
	const bottom = 43
	const top = 14
	const centre = (y: number) => 14 - 2 * ((bottom - y) / (bottom - top)) ** 2
	const cx = Math.round(centre(top))
	return pixelArt(28, 44, [
		...palmTrunk(top, bottom, centre),
		// Its crown, either way, drooping.
		...frond(cx - 1, 6, -1, 12, 8),
		...frond(cx - 1, 9, -1, 10, 9),
		...frond(cx, 6, 1, 13, 8),
		...frond(cx, 9, 1, 11, 9),
		[cx - 4, 4, 8, 3, FROND],
		[cx - 2, 3, 4, 1, FROND],
		[cx - 2, 7, 4, 6, TRUNK],
		// Its coconuts, three in a bunch.
		[cx - 4, 11, 3, 3, NUT],
		[cx + 1, 11, 3, 3, NUT],
		[cx - 2, 13, 4, 3, NUT],
		[cx + 3, 12, 1, 2, NUT_DARK],
		[cx - 2, 15, 4, 1, NUT_DARK],
	])
})()

/**
 * A tall palm, its trunk straight but for a gentle curve, its crown full,
 * fronds drooping all round, a bunch of coconuts under it: the tallest of
 * the island's three. 36 by 64.
 */
export const palmTall = (() => {
	const bottom = 63
	const top = 15
	const centre = (y: number) => 16 + 3 * ((bottom - y) / (bottom - top)) ** 2
	const cx = Math.round(centre(top))
	return pixelArt(36, 64, [
		...palmTrunk(top, bottom, centre),
		// Its crown, drooping either way: long fronds out, short ones up.
		...frond(cx - 1, 7, -1, 16, 11),
		...frond(cx - 1, 10, -1, 13, 12),
		...frond(cx - 2, 5, -1, 9, 4),
		...frond(cx, 7, 1, 16, 11),
		...frond(cx, 10, 1, 13, 12),
		...frond(cx + 1, 5, 1, 9, 4),
		[cx - 4, 4, 9, 4, FROND],
		[cx - 2, 2, 5, 2, FROND],
		[cx - 1, 1, 3, 1, FROND],
		[cx - 2, 8, 5, 6, TRUNK],
		// Its coconuts, a bunch of four.
		[cx - 4, 12, 3, 3, NUT],
		[cx + 2, 12, 3, 3, NUT],
		[cx - 2, 13, 3, 3, NUT],
		[cx + 1, 14, 3, 3, NUT],
		[cx + 4, 13, 1, 2, NUT_DARK],
		[cx - 2, 15, 5, 1, NUT_DARK],
	])
})()

const HUT_RED = '#d63a31'
const HUT_RED_DARK = '#a8302a'
const HUT_WHITE = '#f6f7f8'
const HUT_WHITE_DARK = '#d8dadc'
const HUT_ROOF = '#3a3a3a'
const HUT_ROOF_LIT = '#5a5a5a'
const HUT_DOOR = '#2f86c4'
const HUT_DOOR_DARK = '#226a9e'
const HUT_PLANK = '#7a5a35'

/**
 * A beach hut, a little wooden changing hut striped red and white, as the
 * lighthouse is: a dark pitched roof with a white bargeboard, a blue door,
 * up on a plank step, and a Swedish flag on its roof, as on the skerry's
 * hut. 36 by 30.
 */
export const beachHut = (() => {
	const r: PixelRect[] = []
	// Its flag on a pole from its ridge.
	r.push(
		[17, 0, 1, 9, '#5a5a5a'],
		[18, 0, 6, 4, '#3a6fd8'],
		[18, 2, 6, 1, '#f0c832'],
		[20, 0, 1, 4, '#f0c832'],
	)
	// Its walls, in stripes two cells wide, shaded along their right.
	for (let x = 5; x < 31; x += 2) {
		const red = ((x - 5) / 2) % 2 === 0
		r.push([x, 15, 2, 13, red ? HUT_RED : HUT_WHITE])
	}
	r.push([29, 15, 2, 13, HUT_RED_DARK], [5, 15, 26, 1, HUT_RED_DARK])
	// Its roof, stepped out to its eaves, lit along its left slope.
	for (let i = 0; i < 7; i++) {
		const half = 3 + Math.round(i * 2.4)
		r.push([18 - half, 8 + i, half * 2, 1, HUT_ROOF])
		r.push([18 - half, 8 + i, 3, 1, HUT_ROOF_LIT])
	}
	r.push([2, 14, 32, 1, HUT_WHITE])
	r.push([31, 14, 3, 1, HUT_WHITE_DARK])
	// Its door, blue, a white frame and a knob.
	r.push(
		[13, 16, 10, 12, HUT_WHITE],
		[14, 17, 8, 11, HUT_DOOR],
		[20, 18, 2, 10, HUT_DOOR_DARK],
		[15, 19, 5, 3, HUT_DOOR_DARK],
		[19, 23, 1, 1, '#f0c832'],
	)
	// Its step and its stilts, into the sand.
	r.push(
		[3, 28, 30, 1, HUT_PLANK],
		[6, 29, 2, 1, HUT_PLANK],
		[28, 29, 2, 1, HUT_PLANK],
	)
	return pixelArt(36, 30, r)
})()

/** Where the boat's stern is, in from its picture's left: its oars' blades lie on the sand behind it. */
const BOAT_STERN = 8

/**
 * An oar, lying in the boat over its stern, from its handle at `x`, `y`
 * (in from the stern) down to its blade on the sand behind it: a shaft a
 * cell thick, a step down every few cells, its blade flat at its foot.
 */
function oar(x: number, y: number, run: number, drop: number): PixelRect[] {
	const rects: PixelRect[] = []
	for (let i = 0; i <= run; i++)
		rects.push([
			BOAT_STERN + x - i,
			y + Math.round((drop * i) / run),
			1,
			1,
			'#9a7a4a',
		])
	const footX = BOAT_STERN + x - run
	const footY = y + drop
	rects.push(
		[footX - 4, footY, 5, 2, '#c8a46a'],
		[footX - 4, footY + 1, 5, 1, '#9a7a4a'],
	)
	return rects
}

/**
 * A rowing boat, pulled up on the sand, side on: a square transom at its
 * stern on the left, its gunwale sweeping up to a pointed bow on the right,
 * a white clinker hull with a red stripe along its top, two seats, and its
 * oars laid in it, their blades out over the stern on the sand. By the
 * finish. 48 by 15, its stern 8 in.
 */
export const rowingBoat = (() => {
	const s = BOAT_STERN
	const at = ([x, y, w, h, c]: PixelRect): PixelRect => [x + s, y, w, h, c]
	return pixelArt(48, 15, [
		// Its oars, in it, under its near side, out over its stern.
		...oar(30, 3, 34, 5),
		...oar(24, 4, 26, 3),
		...[
			// Its seats, poking up over its gunwale.
			[10, 5, 3, 1, '#9a7a4a'],
			[20, 5, 3, 1, '#9a7a4a'],
			// Its planks, white, following its gunwale up to the bow.
			[0, 7, 26, 2, HUT_WHITE],
			[26, 6, 4, 3, HUT_WHITE],
			[30, 5, 4, 4, HUT_WHITE],
			[34, 4, 4, 5, HUT_WHITE],
			[38, 3, 2, 6, HUT_WHITE],
			// Its transom, flat and square, at the stern.
			[0, 6, 2, 6, HUT_WHITE],
			[0, 7, 1, 5, HUT_WHITE_DARK],
			// Its red stripe along its gunwale, stepping up to the bow.
			[0, 6, 26, 1, HUT_RED],
			[26, 5, 4, 1, HUT_RED],
			[30, 4, 4, 1, HUT_RED],
			[34, 3, 4, 1, HUT_RED],
			[38, 2, 2, 1, HUT_RED],
			// A seam along it, then its bottom, shallow, narrowing to the bow.
			[0, 9, 38, 1, HUT_WHITE_DARK],
			[1, 10, 34, 2, HUT_WHITE],
			[3, 12, 28, 1, HUT_WHITE_DARK],
			// Its keel, half in the sand.
			[9, 13, 22, 1, '#5a5a5a'],
		].map((r) => at(r as PixelRect)),
		[0, 14, 44, 1, '#c9a96a'],
	])
})()

/**
 * Sea oats, in tufts on the dunes, leaning with the wind as the lyme grass
 * on the cliff top does, but sandy-green, seed heads on their tips. 14 by 12.
 */
export const dunegrass = pixelArt(14, 12, [
	// Their blades.
	[2, 6, 1, 6, '#9aa860'],
	[3, 4, 1, 3, '#9aa860'],
	[5, 5, 1, 7, '#b0b672'],
	[6, 2, 1, 4, '#b0b672'],
	[7, 1, 1, 2, '#b0b672'],
	[8, 6, 1, 6, '#8a9850'],
	[9, 4, 1, 3, '#8a9850'],
	[11, 7, 1, 5, '#9aa860'],
	[12, 6, 1, 2, '#9aa860'],
	// Their seed heads.
	[3, 2, 2, 2, '#d8c27a'],
	[7, 0, 2, 1, '#d8c27a'],
	[9, 2, 2, 2, '#c9ae62'],
	[12, 4, 2, 2, '#d8c27a'],
	// The sand they're in.
	[1, 11, 12, 1, '#e2c487'],
])

const GRANITE = '#9a8e88'
const GRANITE_LIT = '#bcb0a8'
const GRANITE_PINK = '#b8948a'
const GRANITE_DARK = '#6e6460'
const TUFT = '#7aa04a'

/** A granite hump, `w` wide and `h` high, rounded, lit from the left, at `x0`. */
function hump(x0: number, w: number, h: number, H: number): PixelRect[] {
	const rects: PixelRect[] = []
	for (let y = 0; y < h; y++) {
		const half = Math.round((w / 2) * Math.sqrt(1 - ((h - 1 - y) / h) ** 2))
		const cx = x0 + w / 2
		const top = H - h + y
		rects.push([Math.round(cx - half), top, half * 2, 1, GRANITE])
		rects.push([
			Math.round(cx - half),
			top,
			Math.round(half * 0.6),
			1,
			GRANITE_LIT,
		])
		rects.push([Math.round(cx + half - 3), top, 3, 1, GRANITE_DARK])
		if (y % 3 === 1)
			rects.push([Math.round(cx - half / 3), top, 2, 1, GRANITE_PINK])
	}
	return rects
}

/**
 * A skerry: a low granite islet, smoothed by the ice, a red fishing hut
 * on it with a white trim, a flagpole and tufts of grass, and the sea
 * lapping its foot. 70 by 30.
 */
export const skerry = pixelArt(70, 30, [
	...hump(0, 70, 14, 28),
	...hump(10, 34, 18, 28),
	// Grass in its hollows.
	[16, 11, 6, 1, TUFT],
	[44, 16, 8, 1, TUFT],
	// The hut, Falu red, white corners and a black roof.
	[20, 2, 14, 2, '#2a2420'],
	[18, 4, 18, 1, '#2a2420'],
	[20, 5, 14, 8, '#a8322a'],
	[20, 5, 1, 8, '#f4f1ea'],
	[33, 5, 1, 8, '#f4f1ea'],
	[25, 8, 4, 5, '#5a1e18'],
	[30, 7, 2, 2, '#f4f1ea'],
	// A flagpole, the flag out.
	[40, 0, 1, 12, '#f4f1ea'],
	[41, 0, 5, 3, '#3a6fd8'],
	[41, 1, 5, 1, '#f0c832'],
	[43, 0, 1, 3, '#f0c832'],
	// The sea at its foot, a line of foam.
	[0, 28, 70, 2, 'rgba(255, 255, 255, 0.55)'],
])

// Far off, hazed a little lighter and bluer than what's on the beach.
const FAR_FROND = '#74ad7c'
const FAR_FROND_SHADE = '#5f9a72'
const FAR_TRUNK = '#8a7660'

/** A little far-off palm, its foot at `x`, `y`, `height` cells tall, leaning `lean` cells by its top. */
function farPalm(x: number, y: number, height: number, lean: number) {
	const rects: PixelRect[] = []
	for (let i = 0; i < height; i++)
		rects.push([
			x + Math.round((lean * i * i) / height ** 2),
			y - i,
			2,
			1,
			FAR_TRUNK,
		])
	const cx = x + lean
	const top = y - height
	// Its fronds, drooping either way from its top, lit along their tops.
	for (const dir of [-1, 1]) {
		for (let i = 0; i < 9; i++) {
			const fy = top + Math.round(5 * (i / 9) ** 2)
			const fx = dir < 0 ? cx - i : cx + 1 + i
			rects.push([fx, fy, 1, 1, FAR_FROND])
			if (i < 7) rects.push([fx, fy + 1, 1, 1, FAR_FROND_SHADE])
		}
	}
	rects.push(
		[cx - 2, top - 1, 5, 1, FAR_FROND],
		[cx - 1, top - 2, 3, 1, FAR_FROND],
	)
	return rects
}

/**
 * A palm islet, out ahead of the island: a low mound of sand, two little
 * palms on it, and the sea lapping its foot. A little hazy, far off, so the
 * island's seen coming. 50 by 26.
 */
export const palmIslet = (() => {
	const r: PixelRect[] = []
	r.push(...farPalm(16, 17, 12, -3), ...farPalm(30, 18, 15, 3))
	// Its sand, a low mound, lit along its top.
	for (let y = 0; y < 9; y++) {
		const half = Math.round(25 * Math.sqrt(1 - ((8 - y) / 9) ** 2))
		r.push([25 - half, 15 + y, half * 2, 1, y < 2 ? '#f1d9a0' : '#e2c487'])
		r.push([25 - half, 15 + y, Math.min(3, half), 1, '#f1d9a0'])
	}
	r.push([0, 24, 50, 2, 'rgba(255, 255, 255, 0.55)'])
	return pixelArt(50, 26, r)
})()

/** A bare little skerry, two grey seals hauled out on it. 36 by 16. */
export const sealRock = pixelArt(36, 16, [
	...hump(0, 36, 8, 14),
	// A seal, lying along it, head up.
	[4, 3, 12, 3, '#5e6066'],
	[4, 3, 12, 1, '#7e8086'],
	[15, 1, 4, 3, '#5e6066'],
	[18, 2, 1, 1, '#1c1c1c'],
	[2, 4, 3, 1, '#4a4c52'],
	// Another, flat out.
	[21, 5, 11, 2, '#6a6c72'],
	[21, 5, 11, 1, '#8a8c92'],
	[31, 4, 3, 2, '#6a6c72'],
	[19, 6, 2, 1, '#4a4c52'],
	[0, 14, 36, 2, 'rgba(255, 255, 255, 0.55)'],
])

/**
 * A rock or two in the shallows at the island's corner, granite like the
 * skerries', darker where the sea's wet it. 16 by 9.
 */
export const beachRock = pixelArt(16, 9, [
	...hump(0, 11, 8, 9),
	...hump(8, 8, 5, 9),
	[1, 8, 14, 1, GRANITE_DARK],
])

/** A channel marker buoy, red, a cone on top. 6 by 18. */
export const buoy = pixelArt(6, 18, [
	[2, 0, 2, 2, '#c8302a'],
	[1, 2, 4, 2, '#c8302a'],
	[2, 4, 2, 6, '#2a2420'],
	[1, 10, 4, 6, '#d8443a'],
	[1, 10, 1, 6, '#f06a5a'],
	[0, 16, 6, 2, 'rgba(255, 255, 255, 0.6)'],
])

// Boats far off, out by the horizon: hazed, as its islands are.
const FAR_WHITE = '#eef3f6'
const FAR_WHITE_SHADE = '#d2dde5'
const FAR_RED = '#d26a62'
const FAR_HULL = '#4a5d70'
const FAR_BLUE = '#4f84b4'
const FAR_GLASS = '#7d9ab2'

/**
 * A sailing boat, far off, heeling a little: a tall white mainsail, a
 * smaller red jib in front of its mast, a dark hull. 24 by 28.
 */
export const sailboat = (() => {
	const r: PixelRect[] = []
	// Its mast.
	r.push([12, 0, 1, 23, FAR_HULL])
	// Its mainsail, behind the mast, widening down to its boom.
	for (let y = 1; y < 21; y++) {
		const w = Math.round((y / 20) * 10)
		r.push([12 - w, y, w, 1, FAR_WHITE])
		if (w > 2) r.push([12 - w, y, 1, 1, FAR_WHITE_SHADE])
	}
	r.push([2, 21, 11, 1, FAR_HULL])
	// Its jib, in front of the mast, smaller.
	for (let y = 5; y < 21; y++) {
		const w = Math.round(((y - 5) / 15) * 7)
		r.push([13, y, w, 1, FAR_RED])
	}
	// Its hull, low, its bow up to the right.
	r.push(
		[3, 22, 19, 1, FAR_WHITE],
		[21, 21, 2, 1, FAR_WHITE],
		[4, 23, 17, 2, FAR_HULL],
		[6, 25, 13, 1, FAR_HULL],
		[0, 26, 24, 2, 'rgba(255, 255, 255, 0.55)'],
	)
	return pixelArt(24, 28, r)
})()

/**
 * A ferry, far off on its way between the islands: a white ship, a blue
 * stripe along its hull, two decks of windows and a funnel. 56 by 22.
 */
export const ferry = pixelArt(56, 22, [
	// Its funnel, red, black-topped.
	[30, 0, 6, 1, '#3a3f46'],
	[30, 1, 6, 5, FAR_RED],
	[34, 1, 2, 5, '#b85650'],
	// Its bridge and upper deck.
	[16, 6, 26, 5, FAR_WHITE],
	[38, 6, 4, 5, FAR_WHITE_SHADE],
	...Array.from(
		{ length: 6 },
		(_, i): PixelRect => [18 + i * 4, 8, 2, 1, FAR_GLASS],
	),
	// Its lower deck, longer, a row of windows.
	[8, 11, 40, 4, FAR_WHITE],
	[44, 11, 4, 4, FAR_WHITE_SHADE],
	...Array.from(
		{ length: 9 },
		(_, i): PixelRect => [10 + i * 4, 12, 2, 1, FAR_GLASS],
	),
	// Its hull, its bow raked forward to the right, a blue stripe along it.
	[2, 15, 52, 2, FAR_WHITE],
	[54, 14, 2, 2, FAR_WHITE],
	[2, 17, 52, 1, FAR_BLUE],
	[4, 18, 48, 2, FAR_HULL],
	[0, 20, 56, 2, 'rgba(255, 255, 255, 0.55)'],
])

/** Thrift, sea pinks, a cushion of them on the cliff top. 12 by 8. */
export const thrift = pixelArt(12, 8, [
	[1, 4, 10, 4, '#5e8a3a'],
	[2, 1, 2, 2, '#e88ab8'],
	[5, 0, 2, 2, '#f0a0c8'],
	[8, 1, 2, 2, '#e88ab8'],
	[3, 3, 1, 1, '#4a7a2e'],
	[6, 2, 1, 2, '#4a7a2e'],
	[9, 3, 1, 1, '#4a7a2e'],
])

/** Lyme grass, blue-green, leaning in the wind off the sea. 12 by 12. */
export const lymeGrass = pixelArt(12, 12, [
	[2, 4, 1, 8, '#7aa8a0'],
	[3, 2, 1, 3, '#7aa8a0'],
	[5, 3, 1, 9, '#8ab8ae'],
	[6, 1, 1, 3, '#8ab8ae'],
	[8, 5, 1, 7, '#6a9890'],
	[9, 3, 1, 3, '#6a9890'],
	[1, 11, 10, 1, '#5e8a80'],
])
