import { letterArt } from '../../courses/kit/pixelArt'
import type { FoodKind } from '../../minigames/feedMe'

/**
 * Feed Me's food (see `minigames/feedMe`), all of it vegan: what's in the
 * kitchen's baskets and the mountain's larder, raw, and what comes out of
 * their ovens, cooked. Some of it's a mountain's own food: rocks,
 * snowballs, pine cones. Each in cells of 2 px,
 * edged in a dark shade of its own colour, as the goose's eggs are, so it
 * stands out at the size it's seen, the valley zoomed out.
 */

/** A picture, and how big it's drawn, in px. */
export interface FoodArt {
	src: string
	width: number
	height: number
}

const art = (rows: string[], colours: Record<string, string>): FoodArt => ({
	src: letterArt(rows, colours),
	width: rows[0].length * 2,
	height: rows.length * 2,
})

const BANANA_ROWS = [
	'k..............k',
	'ok............ko',
	'oYo..........oYo',
	'oyYo........oYso',
	'.oyYoo....ooYYso',
	'.oyYYYoooYYYYso.',
	'..oyyYYYYYYsso..',
	'...ooyyyysso....',
	'.....oooooo.....',
]
const WATERMELON_ROWS = [
	'oooooooooooooooo',
	'oRRRRRRRRRRRRRRo',
	'oRRkRRRRRRkRRRRo',
	'.oRRRRRkRRRRRRo.',
	'.ooRRkRRRRRkRoo.',
	'..ooRRRRRRRRoo..',
	'..gpoRRRRRRopg..',
	'...gppooooppg...',
	'....ggppppgg....',
	'.....GGggGG.....',
]
const PINE_CONE_ROWS = [
	'....kk....',
	'...oBBo...',
	'..oBlBBo..',
	'..BbBBbB..',
	'.oBlbBlBo.',
	'.BbBBbBbB.',
	'oBlBbBlBBo',
	'oBbBBbBbBo',
	'.BlBbBlBB.',
	'.oBbBBbBo.',
	'..BlBbBB..',
	'..oBbBBo..',
	'...oBBo...',
	'....oo....',
]

/** A banana, lying on its back, both ends turned up, a brown tip to each. */
export const BANANA = art(BANANA_ROWS, {
	k: '#5a3a12',
	o: '#9a6a12',
	Y: '#f6d23a',
	y: '#fff08a',
	s: '#d6a21a',
})

/** A slice of watermelon, its flat side up: its red flesh and black pips, its pale rind and green skin. */
export const WATERMELON = art(WATERMELON_ROWS, {
	o: '#e8556a',
	R: '#f2707f',
	k: '#2b1f1f',
	p: '#e8f2c8',
	g: '#5fa83c',
	G: '#3c7a26',
})

const ROCK_ROWS = [
	'....oooooo....',
	'..ooGGlGGGoo..',
	'.oGGlllGGGGGo.',
	'oGGlGGGGGGGGSo',
	'oGlGGGGGGGGGSo',
	'oGGGGGGGGGGSSo',
	'oSGGGGGGGGSSSo',
	'.oSSGGGGSSSSo.',
	'..ooSSSSSSoo..',
	'....oooooo....',
]
/** A rock: a grey pebble, lumpy, lit along its top. A mountain's favourite. */
export const ROCK = art(ROCK_ROWS, {
	o: '#4e5258',
	G: '#8f949b',
	l: '#c2c6cb',
	S: '#6c7178',
})

/** The rock, baked in an oven till it's a lava rock: its crust black, glowing orange through its cracks. */
export const LAVA_ROCK = art(
	[
		'....oooooo....',
		'..ooGGcGGGoo..',
		'.oGGlcyGGGcGo.',
		'oGGlGGcGGGcGSo',
		'oGcGGGycGcGGSo',
		'oGGcGGGcyGGSSo',
		'oSGGcGGGcGSSSo',
		'.oSScGGcSSSSo.',
		'..ooSSScSSoo..',
		'....oooooo....',
	],
	{
		o: '#1d1614',
		G: '#3a2a26',
		l: '#5a4038',
		S: '#2a1e1a',
		c: '#f2782a',
		y: '#ffd23f',
	},
)

/** A snowball: round, packed white, a sparkle up its left, pale blue in shadow round its bottom right, a few clumps of snow in it. */
export const SNOWBALL = art(
	[
		'....oooo....',
		'..ooWWWWoo..',
		'.oWWlWWWWWo.',
		'.oWlWWWWcBo.',
		'oWWlWWWWWWBo',
		'oWWWWWcWWWBo',
		'oWcWWWWWWBBo',
		'oWWWWWWWBBBo',
		'.oWWWWWBBBo.',
		'.oBWWBBBBBo.',
		'..ooBBBBoo..',
		'....oooo....',
	],
	{ o: '#5f7f9c', W: '#f4f8fb', l: '#ffffff', c: '#d6e4ee', B: '#b8d2e8' },
)

/** A pine cone, stood up: its scales in rows, lit on their tips, dark between. */
export const PINE_CONE = art(PINE_CONE_ROWS, {
	k: '#6e4a28',
	o: '#4e3018',
	B: '#9a6a38',
	l: '#c08a52',
	b: '#5e3c20',
})

/** A cob of corn, lying along, its kernels in rows, its husk's leaves at one end. */
export const CORN = art(
	[
		'..........gg....',
		'.oooooooooGgg...',
		'oYyYyYyYyYoGgg..',
		'oyYyYyYyYyoGGgg.',
		'oYyYyYyYyYoGGggg',
		'oyYyYyYyYyoGGgg.',
		'.oSsSsSsSsoGgg..',
		'..ooooooooogg...',
	],
	{
		o: '#a87a12',
		Y: '#f6d23a',
		y: '#ffe680',
		S: '#d6a21a',
		s: '#e8bc2a',
		G: '#5fa83c',
		g: '#3c7a26',
	},
)

/** Popcorn, popped: a red and white striped box of it, heaped up out of the top. */
export const POPCORN = art(
	[
		'...pPp.pPp....',
		'..pPPPpPPPp.p.',
		'.pPPyPPPPyPpPp',
		'.pPPPPpPPPPPPp',
		'..RRhhRRhhRR..',
		'..RRhhRRhhRR..',
		'..RRhhRRhhRR..',
		'...RhhRRhhR...',
		'...RhhRRhhR...',
		'...RhhRRhhR...',
		'...rrrrrrrr...',
	],
	{
		P: '#fffbe8',
		p: '#e6d9a8',
		y: '#f6d23a',
		R: '#d8341c',
		h: '#f6f1e6',
		r: '#a8241a',
	},
)

const SLICE_ROWS = [
	'...oooooooo...',
	'.ooCCCCCCCCoo.',
	'oCCWWWWWWWWCCo',
	'oCWWWWWWWWWWCo',
	'oCWWWWsWWWWWCo',
	'.oCWWWWWWsWCo.',
	'.oCWsWWWWWWCo.',
	'.oCWWWWWWWWCo.',
	'.oCWWWWsWWWCo.',
	'.oCWWWWWWWWCo.',
	'.oCCCCCCCCCCo.',
	'..oooooooooo..',
]
/** A slice of bread: its soft crumb, a few holes in it, its crust round it. */
export const BREAD = art(SLICE_ROWS, {
	o: '#8a5a22',
	C: '#c88a3e',
	W: '#f6e7c4',
	s: '#e2cc9c',
})
/** The slice toasted: golden brown, browner in patches, its crust dark. */
export const TOAST = art(SLICE_ROWS, {
	o: '#4e2e10',
	C: '#7a4a1e',
	W: '#e0a452',
	s: '#b87a34',
})

/** The banana, left in the oven: burnt black, its skin split, embers in it. */
export const BURNT_BANANA = art(BANANA_ROWS, {
	k: '#1a1412',
	o: '#120e0c',
	Y: '#3a2a22',
	y: '#f2782a',
	s: '#241a16',
})

/** The watermelon, grilled: a steak of it, browned, the grill's stripes across it. */
export const GRILLED_WATERMELON = art(
	WATERMELON_ROWS.map((row) =>
		[...row].map((c, x) => (c === 'R' && x % 4 === 1 ? 'b' : c)).join(''),
	),
	{
		o: '#a8323e',
		R: '#c8505a',
		k: '#2b1f1f',
		b: '#4e2014',
		p: '#d8d0a0',
		g: '#4e8a30',
		G: '#2e6020',
	},
)

/** The pine cone, burnt: charcoal, its scales glowing at their tips. */
export const BURNT_PINE_CONE = art(PINE_CONE_ROWS, {
	k: '#2a1e18',
	o: '#120e0c',
	B: '#2e2420',
	l: '#f2782a',
	b: '#1a1412',
})

/** A potato, lumpy, its eyes dark spots. */
export const POTATO = art(
	[
		'...oooooo.....',
		'.ooPPPPPPooo..',
		'oPPlPPPdPPPPo.',
		'oPlPPPPPPPdPPo',
		'oPPPPdPPPPPPSo',
		'oPPPPPPPPPPSSo',
		'.oPPPPPdPPSSo.',
		'..ooSSSSSSoo..',
		'....oooooo....',
	],
	{ o: '#6b4a22', P: '#c8955a', l: '#e2b47c', d: '#8a6232', S: '#a87a42' },
)
/** The potato baked: its skin crisp and brown, split open, fluffy inside, a knob of vegan butter melting in it. */
export const BAKED_POTATO = art(
	[
		'...oooooo.....',
		'.ooPPPPPPooo..',
		'oPPlPPWPPPPPo.',
		'oPlPPWWWPPdPPo',
		'oPPWWWyWWWPPSo',
		'oPPPPWWWPPPSSo',
		'.oPPPPWPPPSSo.',
		'..ooSSSSSSoo..',
		'....oooooo....',
	],
	{
		o: '#4a2c10',
		P: '#a8682e',
		l: '#c8884a',
		d: '#6e4018',
		S: '#86501e',
		W: '#f6ecc4',
		y: '#f6d23a',
	},
)

const MUSHROOM_ROWS = [
	'....oooooo....',
	'..ooCCCCCCoo..',
	'.oCClCCCCCCCo.',
	'oCClCCwCCCCCCo',
	'oCCCCCCCCwCCCo',
	'oSSSSSSSSSSSSo',
	'.ooogggggggoo.',
	'....oSSSSo....',
	'....oWWWSo....',
	'....oWWWSo....',
	'...oWWWWSSo...',
	'...oooooooo...',
]
/** A mushroom: a brown cap, pale spots on it, its gills under it, its stalk. */
export const MUSHROOM = art(MUSHROOM_ROWS, {
	o: '#4e3018',
	C: '#9a6a3a',
	l: '#c8955a',
	w: '#e8d0a8',
	S: '#7a5230',
	g: '#d8c0a0',
	W: '#f2e6d0',
})
/** The mushroom grilled: darker, the grill's stripes across its cap. */
export const GRILLED_MUSHROOM = art(
	MUSHROOM_ROWS.map((row) =>
		[...row].map((c, x) => (c === 'C' && x % 4 === 1 ? 'G' : c)).join(''),
	),
	{
		o: '#2e1a0c',
		C: '#6e4220',
		l: '#8a5a30',
		w: '#a07040',
		S: '#5a361a',
		g: '#b08a60',
		W: '#d8b888',
		G: '#2a1810',
	},
)

const APPLE_ROWS = [
	'.....kLL....',
	'..oook.Loo..',
	'.oRRRoRRRRo.',
	'oRlRRRRRRRRo',
	'oRlRRRRRRRRo',
	'oRRRRRRRRRSo',
	'oRRRRRRRRRSo',
	'.oRRRRRRRSo.',
	'.oRRRRRRSSo.',
	'..oRRRRSSo..',
	'...oooooo...',
]
/** An apple: red, shiny, its stalk and a leaf. */
export const APPLE = art(APPLE_ROWS, {
	o: '#7a1418',
	R: '#d8343a',
	l: '#ff8a80',
	S: '#a82428',
	k: '#5a3a1a',
	L: '#5fa83c',
})
/** The apple baked: soft and brown, its leaf gone limp. */
export const BAKED_APPLE = art(APPLE_ROWS, {
	o: '#4a2010',
	R: '#a85a2a',
	l: '#d8954a',
	S: '#7a3a1a',
	k: '#3a2410',
	L: '#7a7a3a',
})

/** A chestnut: glossy brown, pointed at its top, pale at its bottom. */
export const CHESTNUT = art(
	[
		'.....o......',
		'....oBo.....',
		'...oBlBo....',
		'..oBlBBBo...',
		'.oBlBBBBBo..',
		'oBBBBBBBBBo.',
		'oBBBBBBBBSo.',
		'oBBBBBBBSSo.',
		'oTTTTTTTTTo.',
		'.oTTTTTTTo..',
		'..ooooooo...',
	],
	{ o: '#3a1e0e', B: '#7a3e1e', l: '#b0683a', S: '#5a2a12', T: '#d8b888' },
)
/** The chestnut roasted: darker, its shell split across its top, golden inside. */
export const ROAST_CHESTNUTS = art(
	[
		'.....o......',
		'....oBo.....',
		'...oYlYo....',
		'..oBYYYBo...',
		'.oBlYBYBBo..',
		'oBBBBBBBBBo.',
		'oBBBBBBBBSo.',
		'oBBBBBBBSSo.',
		'oTTTTTTTTTo.',
		'.oTTTTTTTo..',
		'..ooooooo...',
	],
	{
		o: '#2a1206',
		B: '#5e2e14',
		l: '#8a5030',
		S: '#40200c',
		T: '#b8945e',
		Y: '#f2d27a',
	},
)

/** A ball of bread dough, risen lumpy, yellow and soft: a crease folded across it, flour dusted on it. */
export const DOUGH = art(
	[
		'...ooo..oooo..',
		'..oDDDooDDDDo.',
		'.oDDfDDDDDDDDo',
		'oDDDDDDcccDDDo',
		'oDfDDDccDDDDSo',
		'oDDDDcDDDDDfSo',
		'.oDDDDDDDDDSSo',
		'..oSSDDDSSSSo.',
		'...oooooooo...',
	],
	{ o: '#9a7432', D: '#efd08a', f: '#fffaf0', c: '#c9a45a', S: '#d4b070' },
)
/** The dough baked into a pizza: its crust golden, tomato on it, basil and olives, no cheese. */
export const PIZZA = art(
	[
		'....oooooooo....',
		'..ooCCCCCCCCoo..',
		'.oCCRRRRRRRRCCo.',
		'oCRRgRRbRRRgRRCo',
		'oCRRRRRRRRbRRRCo',
		'oCRbRRgRRRRRRRCo',
		'.oCCRRRRRRbRCCo.',
		'..ooCCCCCCCCoo..',
		'....oooooooo....',
	],
	{
		o: '#8a5a22',
		C: '#d9a24e',
		R: '#d8402c',
		g: '#4a9a3c',
		b: '#3a2a22',
	},
)

const COAL_ROWS = [
	'...oooo.....',
	'..oKKlKoo...',
	'.oKlKKKKKoo.',
	'oKKKKKKlKKKo',
	'oKlKKKKKKKSo',
	'oKKKKKKKKSSo',
	'.oKKKKKKSSo.',
	'..ooSSSSoo..',
	'....oooo....',
]
/** A lump of coal: black, glinting. */
export const COAL = art(COAL_ROWS, {
	o: '#0e0c0e',
	K: '#2a272c',
	l: '#5a5660',
	S: '#1c1a1e',
})
/** The coal, hot: glowing red right through, yellow where it's hottest. */
export const HOT_COAL = art(COAL_ROWS, {
	o: '#3a120a',
	K: '#a8301a',
	l: '#ffd23f',
	S: '#e0601e',
})

const PEPPER_ROWS = [
	'.....gG.....',
	'..ooo.Gooo..',
	'.oRRRoRRRRo.',
	'oRlRRRRRRRRo',
	'oRlRRRoRRRRo',
	'oRRRRRoRRRSo',
	'oRRRRRoRRRSo',
	'oRRRRRoRRSSo',
	'.oRRRRoRRSo.',
	'.oRRRoooRSo.',
	'..ooo...oo..',
]
/** A yellow pepper, its lobes, its green stalk. */
export const PEPPER = art(PEPPER_ROWS, {
	o: '#8a5a06',
	R: '#f2b81a',
	l: '#ffe680',
	S: '#c88a10',
	g: '#3c7a26',
	G: '#5fa83c',
})
/** The pepper roasted: its shape and stalk, red-orange now, blistered dark in patches, charred black here and there. */
export const ROAST_PEPPER = art(
	PEPPER_ROWS.map((row, y) =>
		[...row]
			.map((c, x) =>
				c !== 'R'
					? c
					: (x * 3 + y) % 11 === 0
						? 'c'
						: (x + y * 2) % 5 === 0
							? 'b'
							: c,
			)
			.join(''),
	),
	{
		o: '#5a1a06',
		R: '#c8481c',
		l: '#e8743a',
		S: '#8a2a10',
		b: '#7a2a10',
		c: '#2a1a10',
		g: '#2f5a1e',
		G: '#4a7a2e',
	},
)

/** A pumpkin: orange, its ribs dark, its stalk curling. */
export const PUMPKIN = art(
	[
		'.......kk.......',
		'......kk........',
		'...oooooooooo...',
		'..oOOoOOOoOOOo..',
		'.oOlOoOOOoOOOOo.',
		'oOlOOoOOOoOOOOSo',
		'oOOOOoOOOoOOOSSo',
		'oOOOOoOOOoOOOSSo',
		'.oOOOoOOOoOOSSo.',
		'..oOOoOOOoOSSo..',
		'...oooooooooo...',
	],
	{ o: '#8a3a06', O: '#f2782a', l: '#ffb070', S: '#c85a14', k: '#5a7a2a' },
)
/** The pumpkin baked into a pie: a slice of it, seen from above, its point toward you, its golden crust along its back, a dollop of oat cream on it. */
export const PUMPKIN_PIE = art(
	[
		'...........ooo',
		'........oooCCo',
		'......oolllCCo',
		'....oolFFFFCCo',
		'..oolFFFwwFCCo',
		'oolFFFFFwwFCCo',
		'..ooSFFFFwFCCo',
		'....ooSSFFFCCo',
		'......ooSSSKKo',
		'........oooKKo',
		'...........ooo',
	],
	{
		o: '#7a4a1a',
		C: '#d9a24e',
		K: '#b07a30',
		F: '#d8782a',
		l: '#f2a050',
		S: '#b85a1a',
		w: '#fffaf0',
	},
)

/** A crystal, an amethyst, up out of the mountain: purple, faceted, lit down its left. */
export const CRYSTAL = art(
	[
		'....oo....',
		'...oLLo...',
		'..oLlCCo..',
		'..oLlCCo..',
		'.oLlCCCCo.',
		'.oLlCCCSo.',
		'oLlCCCCSSo',
		'oLLCCCCSSo',
		'oLCCCCSSSo',
		'.oLCCCSSo.',
		'.oLCCCSSo.',
		'..oLCSSo..',
		'...oSSo...',
		'....oo....',
	],
	{
		o: '#3e1a6a',
		L: '#c8a8f0',
		l: '#ffffff',
		C: '#9a6ad8',
		S: '#6a3ab0',
	},
)

/** An icicle, broken off: ice, tapering to a point. */
export const ICICLE = art(
	[
		'oooooooo',
		'oLIIIISo',
		'oLlIIISo',
		'.oLIISo.',
		'.oLIISo.',
		'.oLlISo.',
		'..oLSo..',
		'..oLSo..',
		'..oISo..',
		'...oo...',
		'...oo...',
	],
	{
		o: '#7aa8c8',
		L: '#e8f6fc',
		l: '#ffffff',
		I: '#c4e2f2',
		S: '#9cc8e4',
	},
)

/** A little cloud, off the mountain's peak: a cumulus, three bumps along its top, the middle one tallest, flat and grey underneath. */
export const CLOUD = art(
	[
		'.....oooo.......',
		'....oWlWWo.ooo..',
		'.ooooWlWWWoWlWo.',
		'oWlWWWWWWWWWWWWo',
		'oWWWWWWWWWWWWWWo',
		'oWWWWWWWWWWWWWWo',
		'oSSSSSSSSSSSSSSo',
		'.oooooooooooooo.',
	],
	{ o: '#6a7f96', W: '#fbfdff', l: '#ffffff', S: '#c8d6e4' },
)

/** A gold nugget, out of the mountain: a lumpy, angular chunk, faceted, glinting. */
export const GOLD_NUGGET = art(
	[
		'....ooo......',
		'...oGlwo.ooo.',
		'..oGlGGooGGSo',
		'.oGlGGGGGGSSo',
		'oGGGGSSGGGSo.',
		'oGGGSGGGGSSo.',
		'.oGSGGGGSSSo.',
		'.oSSGGSSSSo..',
		'..ooSSSSoo...',
		'....oooo.....',
	],
	{ o: '#7a5206', G: '#f2c230', l: '#fff3a0', w: '#ffffff', S: '#c08f12' },
)

/** Each food's picture, by its kind. */
export const FOOD_PICTURES: Record<FoodKind, FoodArt> = {
	banana: BANANA,
	watermelon: WATERMELON,
	corn: CORN,
	bread: BREAD,
	rock: ROCK,
	snowball: SNOWBALL,
	pineCone: PINE_CONE,
	popcorn: POPCORN,
	toast: TOAST,
	lavaRock: LAVA_ROCK,
	burntBanana: BURNT_BANANA,
	grilledWatermelon: GRILLED_WATERMELON,
	burntPineCone: BURNT_PINE_CONE,
	potato: POTATO,
	mushroom: MUSHROOM,
	apple: APPLE,
	chestnut: CHESTNUT,
	dough: DOUGH,
	coal: COAL,
	pepper: PEPPER,
	pumpkin: PUMPKIN,
	crystal: CRYSTAL,
	icicle: ICICLE,
	cloud: CLOUD,
	goldNugget: GOLD_NUGGET,
	bakedPotato: BAKED_POTATO,
	grilledMushroom: GRILLED_MUSHROOM,
	bakedApple: BAKED_APPLE,
	roastChestnuts: ROAST_CHESTNUTS,
	pizza: PIZZA,
	hotCoal: HOT_COAL,
	roastPepper: ROAST_PEPPER,
	pumpkinPie: PUMPKIN_PIE,
}

/** A little flame, in a thought bubble, for "cooked": orange, its middle yellow. 7 by 9. */
export const FLAME = art(
	[
		'...o...',
		'..oo...',
		'..oOo.o',
		'.oOOooo',
		'oOOyOOo',
		'oOyyyOo',
		'oOyWyOo',
		'.oOyOo.',
		'..ooo..',
	],
	{ o: '#d8341c', O: '#f2782a', y: '#ffd23f', W: '#fff6c0' },
)
