import { paintedArt } from './pixelArt'

/**
 * The wreck on The Cliff's sea: an old pirate ship run aground, listing, its
 * hull stove in, its mast snapped and its sail in rags, a skull and
 * crossbones flying ragged over it. Fish Beard, a fish pirate, lives in
 * the hatch on its deck. Drawn in cells (2 px); the sea, behind it, laps at
 * its foot under a band of foam.
 */

const WOOD = '#8a5a34'
const WOOD_LIT = '#a8743f'
const WOOD_SHADE = '#5e3b22'
const WOOD_OLD = '#74492b'
const DARK = '#241710'
const RIB = '#4a2f1b'
const BARNACLE = '#c9c3b0'
const WEED = '#3f7a3a'
const WEED_SHADE = '#2f5e2e'
const WET = '#4a3a2c'
const SAIL = '#e6dcc0'
const SAIL_SHADE = '#c8bc9c'
const FLAG = '#26262b'
const BONE = '#f4f1ea'
const FOAM = '#f7fbfd'
const FOAM_SHADE = '#cfe6f2'

/** Cuts a cell clear, whatever was painted there. */
const CLEAR = 'clear'

type Layer = (x: number, y: number) => string | undefined

const W = 132
const H = 68
const DECK_ROW = 36
const WATER_ROW = 64

/** Cells inside a polygon, its points in cells. */
const poly =
	(points: [number, number][], colour: string): Layer =>
	(x, y) => {
		let inside = false
		for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
			const [xi, yi] = points[i]
			const [xj, yj] = points[j]
			if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
				inside = !inside
		}
		return inside ? colour : undefined
	}

/** A rect of cells. */
const rect =
	(x0: number, y0: number, w: number, h: number, colour: string): Layer =>
	(x, y) =>
		x >= x0 && x < x0 + w && y >= y0 && y < y0 + h ? colour : undefined

/** A drawing from layers, later ones over earlier. */
const paint = (layers: Layer[]) =>
	paintedArt(W, H, (x, y) => {
		let colour: string | undefined
		for (const layer of layers) colour = layer(x, y) ?? colour
		return colour === CLEAR ? undefined : colour
	})

// The hull: stern castle, deck, bow sweeping up to the prow, round bilge.
const HULL: [number, number][] = [
	[6, 31],
	[26, 31],
	[26, DECK_ROW],
	[108, DECK_ROW],
	[112, 34],
	[126, 27],
	[124, 33],
	[118, 46],
	[106, 58],
	[92, 66],
	[30, 66],
	[12, 60],
	[6, 48],
]

/** The hull's cells, for keeping details inside it. */
const inHull = poly(HULL, '#')

/** Only where the hull is. */
const within =
	(layer: Layer): Layer =>
	(x, y) =>
		inHull(x, y) ? layer(x, y) : undefined

/** Holes knocked in the hull: dark, with ribs showing through. */
const hole = (
	points: [number, number][],
	ribs: number[],
	top: number,
	bottom: number,
): Layer[] => [
	poly(points, DARK),
	...ribs.map((x) => rect(x, top, 1, bottom - top, RIB)),
]

const hull: Layer[] = [
	poly(HULL, WOOD),
	// Plank seams, a row of shade every fourth row.
	...[40, 44, 48, 52, 56, 60].map((y) => within(rect(6, y, 120, 1, WOOD_OLD))),
	// Lit along the top, shade down the bilge and the stern.
	within(rect(6, DECK_ROW, 120, 2, WOOD_LIT)),
	within(rect(6, 54, 120, 12, WOOD_SHADE)),
	within(rect(6, 60, 120, 6, WET)),
	within(
		poly(
			[
				[6, 40],
				[10, 40],
				[14, 60],
				[6, 60],
			],
			WOOD_SHADE,
		),
	),
	// A few seams cross the shade.
	within(rect(6, 56, 120, 1, DARK)),
	// Stern castle's broken top: jagged planks, a missing board.
	rect(6, 31, 3, 1, CLEAR),
	rect(10, 31, 2, 1, WOOD_LIT),
	rect(14, 31, 4, 1, WOOD_LIT),
	rect(20, 31, 6, 1, WOOD_LIT),
	// A stern window, dark, a lit sill.
	rect(12, 36, 6, 4, DARK),
	rect(12, 40, 6, 1, WOOD_LIT),
	// Cannon ports with their lids half up.
	...[38, 48, 78, 98].flatMap((x) => [
		rect(x, 43, 4, 4, DARK),
		rect(x, 41, 4, 2, WOOD_SHADE),
	]),
	// Planks gone: a big stove-in hole and a small one.
	...hole(
		[
			[56, 44],
			[64, 42],
			[72, 45],
			[70, 52],
			[73, 58],
			[62, 60],
			[58, 54],
			[54, 49],
		],
		[58, 62, 66, 69],
		44,
		58,
	),
	...hole(
		[
			[84, 48],
			[91, 47],
			[93, 52],
			[88, 55],
			[84, 53],
		],
		[87, 90],
		48,
		54,
	),
	// Splintered plank ends round the big hole.
	rect(52, 47, 3, 1, WOOD_SHADE),
	rect(72, 49, 3, 1, WOOD_SHADE),
	rect(73, 55, 2, 1, WOOD_LIT),
	rect(55, 53, 2, 1, WOOD_LIT),
]

// The bowsprit, a stepped spar out over the prow.
const bowsprit: Layer[] = [
	rect(110, 31, 6, 2, WOOD_LIT),
	rect(114, 29, 6, 2, WOOD_LIT),
	rect(118, 27, 8, 2, WOOD),
	rect(124, 25, 6, 2, WOOD_SHADE),
]

// The hatch: a coaming box with a dark opening and its lid thrown back.
const hatch: Layer[] = [
	rect(83, 32, 14, 4, WOOD),
	rect(83, 32, 14, 1, WOOD_LIT),
	rect(85, 33, 10, 3, DARK),
	rect(96, 27, 2, 7, WOOD_SHADE),
	rect(96, 27, 1, 7, WOOD),
]

// The mast, snapped near its top, its yard, its sail in rags.
const mast: Layer[] = [
	rect(61, 8, 3, 28, WOOD),
	rect(61, 8, 1, 28, WOOD_LIT),
	rect(63, 8, 1, 28, WOOD_SHADE),
	// Snapped top: splinters.
	rect(61, 6, 1, 2, WOOD_LIT),
	rect(63, 5, 1, 3, WOOD_SHADE),
	// The yard, and the sail hanging from it.
	rect(46, 12, 34, 2, WOOD),
	rect(46, 12, 34, 1, WOOD_LIT),
	rect(48, 14, 30, 13, SAIL),
	rect(48, 14, 30, 1, SAIL_SHADE),
	rect(66, 14, 12, 13, SAIL_SHADE),
	// Rags: a ragged bottom, a hole and a tear.
	rect(48, 22, 4, 6, SAIL),
	rect(55, 24, 3, 2, SAIL),
	rect(70, 26, 4, 3, SAIL_SHADE),
	rect(57, 27, 3, 1, CLEAR),
	rect(52, 26, 3, 2, CLEAR),
	rect(60, 26, 5, 2, CLEAR),
	rect(74, 25, 2, 3, CLEAR),
	rect(55, 18, 3, 3, CLEAR),
	rect(70, 21, 1, 6, CLEAR),
	// Rope ends hanging off the yard.
	rect(44, 13, 1, 6, WOOD_OLD),
	rect(80, 13, 1, 4, WOOD_OLD),
	// The flag on a pole over the top: black, a skull, crossbones, ragged.
	rect(62, 0, 1, 5, WOOD_SHADE),
	rect(63, 0, 14, 8, FLAG),
	rect(75, 1, 2, 2, CLEAR),
	rect(76, 4, 1, 2, CLEAR),
	rect(74, 7, 3, 1, CLEAR),
	rect(68, 1, 4, 3, BONE),
	rect(67, 2, 6, 1, BONE),
	rect(69, 4, 2, 1, BONE),
	rect(69, 2, 1, 1, FLAG),
	rect(71, 2, 1, 1, FLAG),
	rect(66, 5, 2, 1, BONE),
	rect(72, 5, 2, 1, BONE),
	rect(66, 6, 8, 1, BONE),
]

// Barnacles along the waterline, seaweed hanging and drifting.
const barnacles: Layer[] = [
	...[10, 17, 24, 31, 44, 52, 77, 83, 96, 103, 110, 116].map((x) =>
		rect(x, 58 + (x % 3), 2, 1, BARNACLE),
	),
	...[13, 28, 40, 66, 80, 100, 113].map((x) =>
		rect(x, 61 + (x % 2), 1, 1, BARNACLE),
	),
]
const weed: Layer[] = [
	rect(20, 52, 2, 10, WEED),
	rect(22, 56, 1, 6, WEED_SHADE),
	rect(19, 57, 1, 5, WEED_SHADE),
	rect(48, 55, 2, 7, WEED),
	rect(74, 57, 2, 5, WEED_SHADE),
	rect(100, 54, 2, 8, WEED),
	rect(102, 58, 1, 4, WEED_SHADE),
	rect(114, 50, 2, 12, WEED),
	rect(112, 56, 1, 6, WEED_SHADE),
	rect(116, 54, 1, 8, WEED_SHADE),
]

// A band of foam where the hull meets the sea.
const foam: Layer[] = [
	(x, y) => {
		if (x < 2 || x > W - 2) return undefined
		const bump = Math.floor(x / 3) % 3 === 0 ? 1 : 0
		if (y >= WATER_ROW - 1 - bump && y < WATER_ROW + 1) return FOAM
		return undefined
	},
	(x, y) =>
		y >= WATER_ROW + 1 &&
		y < WATER_ROW + 2 &&
		Math.floor(x / 4) % 2 === 0 &&
		x > 4 &&
		x < W - 4
			? FOAM_SHADE
			: undefined,
]

/** The near gunwale: rail posts and a broken top rail, drawn over whoever's on deck. */
const FRONT_POSTS = [28, 38, 46, 56, 72, 80, 100, 106]

/** The wreck, side on, bow to the right. 132 by 68 cells. */
const wreck = paint([
	// The far rail behind the deck, broken.
	rect(28, 30, 1, 6, WOOD_SHADE),
	rect(52, 31, 1, 5, WOOD_SHADE),
	rect(88, 30, 1, 6, WOOD_SHADE),
	rect(104, 29, 1, 7, WOOD_SHADE),
	rect(28, 30, 8, 1, WOOD_SHADE),
	rect(100, 29, 6, 1, WOOD_SHADE),
	...bowsprit,
	...hull,
	...hatch,
	...mast,
	...barnacles,
	...weed,
	...foam,
])

/** Just the near rail and its posts, over the rest's transparent. */
const front = paint([
	...FRONT_POSTS.map((x) => rect(x, 31, 1, 6, WOOD_LIT)),
	rect(28, 31, 19, 1, WOOD_LIT),
	rect(72, 31, 9, 1, WOOD_LIT),
	rect(100, 31, 7, 1, WOOD_LIT),
	// Broken posts' lit tops, a plank hanging off the rail.
	rect(56, 33, 1, 1, CLEAR),
	rect(40, 32, 1, 3, WOOD_SHADE),
])

/** The wreck: world pixels. */
export const WRECK = { asset: wreck, width: W * 2, height: H * 2 }

/** A second picture, the same size: only the near rail, to draw over the deck. */
export const WRECK_FRONT = { asset: front, width: W * 2, height: H * 2 }

/** The deck's walkable top, down from the picture's top, at the hatch. */
export const WRECK_DECK = DECK_ROW * 2

/** The waterline, down from the picture's top. */
export const WRECK_WATERLINE = WATER_ROW * 2

/** The hatch's middle, where Fish Beard pops up: his feet on the deck there. */
export const WRECK_HATCH = { x: 90 * 2, y: DECK_ROW * 2 }

/** The deck's left and right ends, where it can be landed on. */
export const WRECK_DECK_FROM = 28 * 2
export const WRECK_DECK_TO = 106 * 2
