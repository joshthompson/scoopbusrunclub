import { letterArt } from './pixelArt'

/**
 * Sheep Herder's animals, on the green outside a Welsh castle: the Welsh
 * Mountain sheep you chase down and ride, and the pigs and a Welsh Black
 * cow that run about as decoys, ridden by mistake. Each
 * is a few frames of letters, a colour a letter, the same size every
 * frame, facing left (the game flips them), the bottom row its hooves on
 * the ground.
 */

const CELL = 2

// --- The sheep ------------------------------------------------------------------

const SHEEP_COLOURS = {
	// Its fleece: lit on top, plain, shaded under.
	W: '#ffffff',
	w: '#f0ece2',
	s: '#d4cdbd',
	// Its pale face and little tan ears, the dark eye, the pink nose.
	f: '#ece3d2',
	e: '#b89a6e',
	k: '#2b2a2c',
	n: '#e8a0a8',
	// Its mouth and tongue, when it's worn out.
	m: '#7a3040',
	t: '#f07a8a',
	// Its legs, the far ones darker, and its hooves.
	l: '#b58f5a',
	L: '#8f6d3e',
	h: '#4a3a2a',
}

/** A sheep, 30 by 22 cells. */
export const HERD_SHEEP_WIDTH = 30 * CELL
export const HERD_SHEEP_HEIGHT = 22 * CELL
/** How far up its back is from its feet: where a rider's bottom sits. */
export const HERD_SHEEP_BACK = 20 * CELL
/** How far a rider sits from its middle, towards its tail. */
export const HERD_SHEEP_SEAT = 4 * CELL

/**
 * Its rump, rounded off, and its tail: a little round tuft of fleece
 * sticking out off the top of it, lit on top and shaded under. Over the
 * last four columns of each of the first 17 rows of a sheep's picture.
 */
const RUMP = [
	'....',
	'....',
	'W...',
	'ww..',
	'wwWW',
	'wwwW',
	'wwww',
	'wwss',
	'ww..',
	'www.',
	'www.',
	'www.',
	'ww..',
	'ws..',
	'ss..',
	's...',
	'.s..',
]
const rump = (rows: string[]) =>
	rows.map((row, y) => (y < RUMP.length ? row.slice(0, -4) + RUMP[y] : row))

/** The rows of a sheep above its legs: fleece, head, belly, the same every frame. */
const SHEEP_BODY = [
	'..............WWW..WWW........',
	'..........WWWWWWWWWWWWWWW.....',
	'.........WWWWWwWWWWWWwWWWWWWW.',
	'........WWwwwwWWwwwwWWwwwwWWww',
	'........wwwwwwwwwwwwwwwwwwwwww',
	'.......wwwwwwswwwwwwwswwwwwwww',
	'...fff.wwwwwwwwwwwwwwwwwwwwwww',
	'..ffffeewwswwwwwwwwwwwswwwwwww',
	'.fkffffeewwwwwwwwwwwwwwwwwwwww',
	'.fffffffewwwwswwwwwwwwwwswwwww',
	'nnffffffwwwwwwwwwwwwwwwwwwwwww',
	'nnfffff.wwwswwwwwwwwwwswwwwwww',
	'.nffff..swwwwwwwwwwwwwwwwwwwww',
	'..ffff..sswwwwwwswwwwwwwwswwws',
	'...ffff..sssswsssssssssswsssss',
	'.........ssssssssssssssssssss.',
	'..........ss.ssss.ssss.ssss.ss',
]

const sheepFrames = (colours: Record<string, string>) => ({
	// A bounding canter: front legs reach and land, the hind legs come under,
	// push off, and all four bunch up in the air. Each leg is upright segments
	// stepped at the knee.
	run: [
		letterArt(
			rump([
				...SHEEP_BODY,
				'..........ll.LL.......LL.ll...',
				'..........ll.LL.......LL.ll...',
				'........ll.LL...........LL.ll.',
				'........ll.hh...........hh.ll.',
				'........hh.................hh.',
			]),
			colours,
		),
		letterArt(
			rump([
				...SHEEP_BODY,
				'..........ll.LL.......LL.ll...',
				'..........ll.LL.......LL.ll...',
				'........ll.LL.......LL.ll.....',
				'........ll.LL.......hh.hh.....',
				'........hh.hh.................',
			]),
			colours,
		),
		letterArt(
			rump([
				...SHEEP_BODY,
				'..........ll.LL.......LL.ll...',
				'..........ll.LL.......LL.ll...',
				'...........ll.LL........LL.ll.',
				'...........hh.hh........LL.ll.',
				'........................hh.hh.',
			]),
			colours,
		),
		letterArt(
			rump([
				...SHEEP_BODY,
				'..........ll.LL.......LL.ll...',
				'..........ll.LL.......LL.ll...',
				'.........ll.LL.....LL.ll......',
				'.........hh.hh.....hh.hh......',
				'..............................',
			]),
			colours,
		),
	],
	stand: letterArt(
		rump([
			...SHEEP_BODY,
			'..........ll.LL.......LL.ll...',
			'..........ll.LL.......LL.ll...',
			'..........ll.LL.......LL.ll...',
			'..........ll.LL.......LL.ll...',
			'..........hh.hh.......hh.hh...',
		]),
		colours,
	),
	hop: letterArt(
		rump([
			...SHEEP_BODY,
			'..........ll.LL.......LL.ll...',
			'..........ll.LL.......LL.ll...',
			'...........hh.hh.....hh.hh....',
			'..............................',
			'..............................',
		]),
		colours,
	),
	tired: letterArt(
		rump([
			'..............WWW..WWW........',
			'..........WWWWWWWWWWWWWWW.....',
			'.........WWWWWwWWWWWWwWWWWWWW.',
			'........WWwwwwWWwwwwWWwwwwWWww',
			'........wwwwwwwwwwwwwwwwwwwwww',
			'.......wwwwwwswwwwwwwswwwwwwww',
			'.......wwwwwwwwwwwwwwwwwwwwwww',
			'.......wwwswwwwwwwwwwwswwwwwww',
			'.......wwwwwwwwwwwwwwwwwwwwwww',
			'........wwwwwswwwwwwwwwwswwwww',
			'........wwwwwwwwwwwwwwwwwwwwww',
			'..ffffffwwwswwwwwwwwwwswwwwwww',
			'.ffffffeewwwwwwwwwwwwwwwwwwwww',
			'.fkffffeeewwwwwwswwwwwwwwswwws',
			'.ffffffeesssswsssssssssswsssss',
			'.fffffff.ssssssssssssssssssss.',
			'..fnnnf...ss.ssss.ssss.ssss.ss',
			'..nnnnn...ll.LL.......LL.ll...',
			'..nmtmn...ll.LL.......LL.ll...',
			'...mtm....ll.LL.......LL.ll...',
			'...tt.....ll.LL.......LL.ll...',
			'..........hh.hh.......hh.hh...',
		]),
		colours,
	),
})

/** A black sheep's: its fleece near black, lit and shaded; its face and legs dark, its eye pale to see it by. */
const BLACK_SHEEP_COLOURS = {
	...SHEEP_COLOURS,
	W: '#5e585a',
	w: '#3e393b',
	s: '#2a2628',
	f: '#4a4244',
	e: '#5e5456',
	k: '#d8cfbf',
	n: '#b07a84',
	l: '#3a3436',
	L: '#2a2426',
	h: '#161415',
}

/**
 * A Welsh Mountain sheep: a big fluffy fleece in bumps, a round tuft of a
 * tail, a pale face, small ears, tan legs. Running, a bounding canter, legs
 * reaching, landing, pushing off and bunched in the air; standing; mid-hop, legs tucked up; and tired, head
 * hanging, tongue out. And the black sheep of the flock, one in ten.
 */
export const HERD_SHEEP = sheepFrames(SHEEP_COLOURS)
export const HERD_BLACK_SHEEP = sheepFrames(BLACK_SHEEP_COLOURS)

// --- The pig --------------------------------------------------------------------

const PIG_COLOURS = {
	// Its pink hide, lit on top, shaded under.
	p: '#ffc4cc',
	P: '#f2a0ac',
	s: '#cc7a8a',
	// Its long lop ears, its snout, its eye and hooves.
	e: '#c26a7e',
	n: '#e58594',
	k: '#5a2a38',
	h: '#8a4f5a',
}

/** A pig, 26 by 16 cells. */
export const HERD_PIG_WIDTH = 26 * CELL
export const HERD_PIG_HEIGHT = 16 * CELL
export const HERD_PIG_BACK = 13 * CELL

/**
 * A Welsh pig: pink, its long lop ears hanging forward over its eyes, a
 * snout, a curly tail. A quick trot on short legs, and standing.
 */
export const HERD_PIG = {
	run: [
		letterArt(
			[
				'.......................PP.',
				'......................P..P',
				'.......................PP.',
				'.........ppppppppppppppp..',
				'.....eeeeppPPPPPPPPPPPPPP.',
				'....eeeeeePPPPPPPPPPPPPPP.',
				'...eeeeeeePPPPPPPPPPPPPPP.',
				'...eeeeeePPPPPPPPPPPPPPPP.',
				'.nnnPPkPPPPPPPPPPPPPPPPPP.',
				'nknnPPPPPPPPPPPPPPPPPPPPP.',
				'.nnnPPPPPssssssssssssssss.',
				'....PPPssssssssssssssss...',
				'.......PP..ss....ss..PP...',
				'.......PP...ss...ss...PP..',
				'.....PP.....hh.ss.....hh..',
				'.....hh........hh.........',
			],
			PIG_COLOURS,
		),
		letterArt(
			[
				'.......................PP.',
				'......................P..P',
				'.......................PP.',
				'.........ppppppppppppppp..',
				'.....eeeeppPPPPPPPPPPPPPP.',
				'....eeeeeePPPPPPPPPPPPPPP.',
				'...eeeeeeePPPPPPPPPPPPPPP.',
				'...eeeeeePPPPPPPPPPPPPPPP.',
				'.nnnPPkPPPPPPPPPPPPPPPPPP.',
				'nknnPPPPPPPPPPPPPPPPPPPPP.',
				'.nnnPPPPPssssssssssssssss.',
				'....PPPssssssssssssssss...',
				'.......PP..ss....ss..PP...',
				'.......PP.ss.....ss.PP....',
				'.......PP.hh.....ss.hh....',
				'.......hh........hh.......',
			],
			PIG_COLOURS,
		),
		letterArt(
			[
				'.......................PP.',
				'......................P..P',
				'.......................PP.',
				'.........ppppppppppppppp..',
				'.....eeeeppPPPPPPPPPPPPPP.',
				'....eeeeeePPPPPPPPPPPPPPP.',
				'...eeeeeeePPPPPPPPPPPPPPP.',
				'...eeeeeePPPPPPPPPPPPPPPP.',
				'.nnnPPkPPPPPPPPPPPPPPPPPP.',
				'nknnPPPPPPPPPPPPPPPPPPPPP.',
				'.nnnPPPPPssssssssssssssss.',
				'....PPPssssssssssssssss...',
				'.......PP..ss....ss..PP...',
				'........PP.ss.....ss.PP...',
				'........hhs.......hPP.....',
				'.........hh........hh.....',
			],
			PIG_COLOURS,
		),
		letterArt(
			[
				'.......................PP.',
				'......................P..P',
				'.......................PP.',
				'.........ppppppppppppppp..',
				'.....eeeeppPPPPPPPPPPPPPP.',
				'....eeeeeePPPPPPPPPPPPPPP.',
				'...eeeeeeePPPPPPPPPPPPPPP.',
				'...eeeeeePPPPPPPPPPPPPPPP.',
				'.nnnPPkPPPPPPPPPPPPPPPPPP.',
				'nknnPPPPPPPPPPPPPPPPPPPPP.',
				'.nnnPPPPPssssssssssssssss.',
				'....PPPssssssssssssssss...',
				'.......PP..ss....ss..PP...',
				'......PP...ss...ss...PP...',
				'......hh...ss...hh...PP...',
				'...........hh........hh...',
			],
			PIG_COLOURS,
		),
	],
	stand: letterArt(
		[
			'.......................PP.',
			'......................P..P',
			'.......................PP.',
			'.........ppppppppppppppp..',
			'.....eeeeppPPPPPPPPPPPPPP.',
			'....eeeeeePPPPPPPPPPPPPPP.',
			'...eeeeeeePPPPPPPPPPPPPPP.',
			'...eeeeeePPPPPPPPPPPPPPPP.',
			'.nnnPPkPPPPPPPPPPPPPPPPPP.',
			'nknnPPPPPPPPPPPPPPPPPPPPP.',
			'.nnnPPPPPssssssssssssssss.',
			'....PPPssssssssssssssss...',
			'.......PP..ss....ss..PP...',
			'.......PP..ss....ss..PP...',
			'.......PP..ss....ss..PP...',
			'.......hh..hh....hh..hh...',
		],
		PIG_COLOURS,
	),
}

// --- The cow --------------------------------------------------------------------

const COW_COLOURS = {
	// Its black hide, with a dark grey lit tone along its top and a blacker
	// shade under.
	B: '#26262b',
	G: '#4c4c55',
	K: '#131317',
	// Its pale curved horns, its eye, its pinkish-grey muzzle.
	h: '#e6dcc0',
	e: '#e6dcc0',
	m: '#a8929a',
	k: '#0a0a0c',
}

/** A cow, 40 by 30 cells. */
export const HERD_COW_WIDTH = 40 * CELL
export const HERD_COW_HEIGHT = 30 * CELL
export const HERD_COW_BACK = 25 * CELL

/**
 * A Welsh Black cow: all black, grey along her back, pale curved horns, a
 * pinkish-grey muzzle, a tuft on her tail. A heavy lumbering trot, and standing.
 */
export const HERD_COW = {
	run: [
		letterArt(
			[
				'........................................',
				'.hh.......hh............................',
				'..hh.....hh.............................',
				'...hh...hh..............................',
				'....hGGGGhBBB...........................',
				'...GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...',
				'..BBBBBBBBBBGGGGGGGGGGGGGGGGGGGGGGGGB...',
				'.BBBeBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
				'.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mmmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mkmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'.mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'..mKKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'...KKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'....BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'......BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
				'.......KBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
				'.......KKKBBBBBBBBBBBBBBBBBBBBBBBBBBBKGG',
				'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKGG.',
				'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKG..',
				'...........KKKKKKKKKKKKKKKKKKKKKKK......',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'........BBB.....KKK.......KKK.....BBB...',
				'........BBB.....KKK.......KKK.....BBB...',
				'........BBB.....kkk.......KKK.....kkk...',
				'........kkk...............kkk...........',
			],
			COW_COLOURS,
		),
		letterArt(
			[
				'........................................',
				'.hh.......hh............................',
				'..hh.....hh.............................',
				'...hh...hh..............................',
				'....hGGGGhBBB...........................',
				'...GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...',
				'..BBBBBBBBBBGGGGGGGGGGGGGGGGGGGGGGGGB...',
				'.BBBeBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
				'.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mmmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mkmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'.mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'..mKKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'...KKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'....BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'......BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
				'.......KBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
				'.......KKKBBBBBBBBBBBBBBBBBBBBBBBBBBBKGG',
				'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKGG.',
				'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKG..',
				'...........KKKKKKKKKKKKKKKKKKKKKKK......',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB.KKK...........KKK.BBB.....',
				'..........BBB.KKK...........KKK.BBB.....',
				'..........BBB.kkk...........KKK.kkk.....',
				'..........BBB...............KKK.........',
				'..........kkk...............kkk.........',
			],
			COW_COLOURS,
		),
		letterArt(
			[
				'........................................',
				'.hh.......hh............................',
				'..hh.....hh.............................',
				'...hh...hh..............................',
				'....hGGGGhBBB...........................',
				'...GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...',
				'..BBBBBBBBBBGGGGGGGGGGGGGGGGGGGGGGGGB...',
				'.BBBeBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
				'.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mmmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mkmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'.mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'..mKKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'...KKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'....BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'......BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
				'.......KBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
				'.......KKKBBBBBBBBBBBBBBBBBBBBBBBBBBBKGG',
				'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKGG.',
				'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKG..',
				'...........KKKKKKKKKKKKKKKKKKKKKKK......',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'...........BBBKK.............KKBBB......',
				'...........BBBKK.............KKBBB......',
				'...........kkkKK.............kkBBB......',
				'.............kkk...............kkk......',
			],
			COW_COLOURS,
		),
		letterArt(
			[
				'........................................',
				'.hh.......hh............................',
				'..hh.....hh.............................',
				'...hh...hh..............................',
				'....hGGGGhBBB...........................',
				'...GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...',
				'..BBBBBBBBBBGGGGGGGGGGGGGGGGGGGGGGGGB...',
				'.BBBeBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
				'.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mmmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'mkmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'.mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'..mKKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'...KKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'....BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
				'......BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
				'.......KBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
				'.......KKKBBBBBBBBBBBBBBBBBBBBBBBBBBBKGG',
				'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKGG.',
				'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKG..',
				'...........KKKKKKKKKKKKKKKKKKKKKKK......',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'..........BBB..KKK..........KKK..BBB....',
				'.........BBB...KKK.........KKK...BBB....',
				'.........BBB...KKK.........KKK...BBB....',
				'.........kkk...KKK.........kkk...BBB....',
				'...............KKK...............BBB....',
				'...............kkk...............kkk....',
			],
			COW_COLOURS,
		),
	],
	stand: letterArt(
		[
			'........................................',
			'.hh.......hh............................',
			'..hh.....hh.............................',
			'...hh...hh..............................',
			'....hGGGGhBBB...........................',
			'...GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...',
			'..BBBBBBBBBBGGGGGGGGGGGGGGGGGGGGGGGGB...',
			'.BBBeBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
			'.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
			'mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
			'mmmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
			'mkmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
			'.mmBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
			'..mKKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
			'...KKBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
			'....BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.',
			'......BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
			'.......KBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBG.',
			'.......KKKBBBBBBBBBBBBBBBBBBBBBBBBBBBKGG',
			'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKGG.',
			'.........KKKKKKKKKKKKKKKKKKKKKKKKKKKKG..',
			'...........KKKKKKKKKKKKKKKKKKKKKKK......',
			'..........BBB..KKK..........KKK..BBB....',
			'..........BBB..KKK..........KKK..BBB....',
			'..........BBB..KKK..........KKK..BBB....',
			'..........BBB..KKK..........KKK..BBB....',
			'..........BBB..KKK..........KKK..BBB....',
			'..........BBB..KKK..........KKK..BBB....',
			'..........BBB..KKK..........KKK..BBB....',
			'..........kkk..kkk..........kkk..kkk....',
		],
		COW_COLOURS,
	),
}
