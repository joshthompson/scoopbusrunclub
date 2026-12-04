import type { DrawPainting } from 'scoopjs'
import { type JSX, Show } from 'solid-js'
import {
	type PixelRect,
	letterArt,
	paintedArt,
	pixelArt,
} from '../../courses/kit/pixelArt'
import { TICK_MS } from '../../game/constants'
import type { CrabPose, Hat, HatKind } from '../../game/hats'
import { TEAM_COLOURS } from '../../game/teams'
import { cachedArt } from '../canvasArt'
import { paintPicture } from '../paint/picture'
import {
	CRAB_HAT_FRAMES,
	CRAB_HAT_HEAD_X,
	CRAB_HAT_HEAD_Y,
	CRAB_HAT_HEIGHT,
	CRAB_HAT_WIDTH,
} from './crabHat'

/**
 * The hats, as they're worn: each facing left, the way the run sprites do,
 * so it turns round with whoever's wearing it. Drawn in cells twice the size
 * of a screen pixel, as the runners are.
 */

const CELL = 2

/**
 * The sword hat's blade (see `SWORD_HAT`): how many cells long it is, under
 * its point; and so, in px, how far its point is over the top of the head
 * (`SWORD_TIP_OVER_HEAD`), and how far down from its point fruit stops,
 * sliding down onto its guard (`SWORD_GUARD_DOWN`). For the physics too.
 */
const SWORD_BLADE_ROWS = 26
export const SWORD_GUARD_DOWN = (SWORD_BLADE_ROWS + 1) * CELL
/** Its guard, two rows; its grip, three; and its cap's top row, over the crown. */
export const SWORD_TIP_OVER_HEAD = SWORD_GUARD_DOWN + (2 + 3 + 1) * CELL

/** A hat's picture, and where on it the top of a head goes. */
export interface HatArt {
	src: string
	width: number
	height: number
	/** How far down from its top the top of the head is: how far it comes down over it. */
	crown: number
	/** How far in from its left the middle of the head is. */
	middle: number
}

const cells = (
	columns: number,
	rows: number,
	rects: PixelRect[],
	crown: number,
	middle: number,
): HatArt => ({
	src: pixelArt(columns, rows, rects),
	width: columns * CELL,
	height: rows * CELL,
	crown: crown * CELL,
	middle: middle * CELL,
})

/**
 * A miner's helmet: a yellow hard hat, a ridge along its top, its brim all
 * round, and its lamp on the front, lit.
 */
const MINER = cells(
	10,
	5,
	[
		[3, 0, 5, 1, '#f2c12e'],
		[2, 1, 7, 2, '#f2c12e'],
		[2, 3, 7, 1, '#c9971c'],
		[1, 4, 9, 1, '#a87a12'],
		// The light on it, and its ridge.
		[3, 1, 2, 1, '#ffe27a'],
		[6, 0, 1, 3, '#d9a722'],
		// The lamp: its housing, and its lens, lit.
		[1, 1, 1, 3, '#3d3d3d'],
		[0, 1, 1, 3, '#fff3a0'],
		[0, 1, 1, 1, '#ffffff'],
	],
	2,
	5.5,
)

/**
 * The captain's hat, found up on the ferry's roof. White, its band black
 * with a gold badge, its peak out over the brow.
 */
const CAPTAIN = cells(
	9,
	5,
	[
		[2, 0, 6, 1, '#ffffff'],
		[1, 1, 8, 2, '#f3f1ea'],
		[2, 1, 3, 1, '#ffffff'],
		[1, 3, 8, 1, '#1e2328'],
		[4, 3, 1, 1, '#e2c25a'],
		[0, 4, 5, 1, '#1e2328'],
		[1, 4, 2, 1, '#3a4047'],
	],
	2.5,
	5,
)

/** A ski helmet: red, shiny, vents along its top, and goggles pushed up on its front. */
const SKI_HELMET = cells(
	8,
	5,
	[
		[2, 0, 4, 1, '#d8342c'],
		[1, 1, 6, 2, '#d8342c'],
		[1, 3, 7, 1, '#d8342c'],
		[1, 4, 7, 1, '#9c1f1a'],
		// The shine on it, and its vents.
		[2, 1, 2, 1, '#f47a70'],
		[5, 1, 1, 1, '#7a1612'],
		// Its goggles, pushed up on its front.
		[0, 2, 2, 2, '#f39a2a'],
		[0, 2, 1, 1, '#ffe0a3'],
		[2, 3, 5, 1, '#26262b'],
	],
	2,
	4,
)

const GOLD = '#e8b52c'
const LAPIS = '#2350a8'
/**
 * A pharaoh's headdress, its nemes: striped gold and blue, a gold band
 * across the brow with the cobra rearing up off its front, and its cloth
 * down behind the ear to the shoulder, and on down the back.
 */
const PHARAOH = cells(
	11,
	11,
	[
		// Over the top of the head, striped.
		[3, 0, 6, 1, GOLD],
		[2, 1, 8, 1, LAPIS],
		[2, 2, 8, 1, GOLD],
		// The band across the brow, and the cobra rearing up off its front.
		[1, 3, 9, 1, GOLD],
		[1, 3, 1, 1, '#fff0a8'],
		[0, 0, 2, 1, '#2f8f4a'],
		[1, 1, 1, 2, GOLD],
		// Its lappet, down behind the ear to the shoulder, striped.
		...[4, 5, 6, 7, 8, 9].map(
			(y): PixelRect => [5, y, 2, 1, y % 2 ? GOLD : LAPIS],
		),
		[5, 10, 3, 1, GOLD],
		// Down the back of the head, flaring out, and its tail.
		...[3, 4, 5, 6, 7, 8].map(
			(y): PixelRect => [8, y, y < 6 ? 2 : 3, 1, y % 2 ? LAPIS : GOLD],
		),
		[9, 9, 2, 1, LAPIS],
		[9, 10, 2, 1, GOLD],
	],
	1,
	5,
)

const STRAW = '#e2c27a'
const STRAW_DARK = '#b8954c'
/**
 * A bamboo hat (dǒulì): the conical straw hat, wide and shallow, woven in rings, a knot
 * at its point, and its shade under the brim.
 */
const BAMBOO_HAT = cells(
	15,
	5,
	[
		[6, 0, 3, 1, STRAW],
		[4, 1, 7, 1, STRAW],
		[2, 2, 11, 1, STRAW],
		[0, 3, 15, 1, STRAW_DARK],
		[3, 4, 9, 1, '#6e5426'],
		// The weave, in rings, and the light on it.
		[5, 1, 1, 1, STRAW_DARK],
		[9, 1, 1, 1, STRAW_DARK],
		[3, 2, 1, 1, STRAW_DARK],
		[7, 2, 1, 1, STRAW_DARK],
		[11, 2, 1, 1, STRAW_DARK],
		[4, 1, 1, 1, '#f3dda0'],
		[7, 0, 1, 1, '#8a6a2a'],
	],
	3.5,
	7.5,
)

/** A crown of midsummer flowers, on a band of leaves, round the top of the head. */
const FLOWER_CROWN = cells(
	9,
	3,
	[
		[0, 2, 9, 1, '#3f8f3a'],
		[2, 2, 1, 1, '#5fb14f'],
		[6, 2, 1, 1, '#5fb14f'],
		...['#f6d743', '#ffffff', '#e2413b', '#7aa8f0', '#f29bb0'].flatMap(
			(colour, i): PixelRect[] => [
				[i * 2, 1, 2, 1, colour],
				[i * 2 + (i % 2), 0, 1, 1, colour],
			],
		),
	],
	2,
	4.5,
)

/** A sweatband round the brow: white, a red stripe, its ends tied at the back. */
const SWEATBAND = cells(
	9,
	3,
	[
		[0, 0, 7, 1, '#f4f4f4'],
		[0, 1, 7, 1, '#d8342c'],
		[7, 0, 2, 1, '#f4f4f4'],
		[7, 1, 1, 2, '#d8342c'],
	],
	-3,
	3.5,
)

const NAVY = '#1f2b55'
const BRASS = '#e2b13c'
/**
 * A Royal Guard's helmet: navy blue, its brass spike and its badge on the
 * front, a peak out over the brow, and a white plume up off the top.
 */
const GUARD_HELMET = cells(
	9,
	9,
	[
		[4, 0, 2, 1, '#ffffff'],
		[3, 1, 3, 1, '#ffffff'],
		[4, 2, 2, 1, '#e4e4e4'],
		[4, 3, 2, 1, BRASS],
		[2, 4, 6, 1, NAVY],
		[1, 5, 8, 2, NAVY],
		[3, 5, 2, 1, '#3d4f86'],
		[1, 5, 2, 2, BRASS],
		[0, 7, 9, 1, '#151b33'],
		[0, 7, 3, 1, '#0d1122'],
	],
	5,
	4.5,
)

const ANTLER = '#c9a46a'
const ANTLER_DARK = '#9c7a46'
/** A headband with a pair of antlers up off it, branching. */
const ANTLERS = cells(
	13,
	7,
	[
		[3, 6, 7, 1, '#7a4a2a'],
		// The front one, and the back one, each branching.
		[3, 2, 1, 4, ANTLER],
		[2, 1, 1, 2, ANTLER],
		[1, 0, 1, 2, ANTLER_DARK],
		[4, 3, 1, 1, ANTLER],
		[5, 2, 1, 1, ANTLER_DARK],
		[9, 2, 1, 4, ANTLER],
		[10, 1, 1, 2, ANTLER],
		[11, 0, 1, 2, ANTLER_DARK],
		[8, 3, 1, 1, ANTLER],
		[7, 2, 1, 1, ANTLER_DARK],
	],
	6,
	6.5,
)

/** A propeller beanie's cap, in quarters, a peak out front and a button on top for its propeller. */
const PROPELLER = cells(
	8,
	4,
	[
		[2, 0, 2, 1, '#d8342c'],
		[4, 0, 2, 1, '#f2c12e'],
		[1, 1, 3, 2, '#d8342c'],
		[4, 1, 3, 2, '#f2c12e'],
		[1, 2, 3, 1, '#2f5fb3'],
		[4, 2, 3, 1, '#3f9a4a'],
		[3, 0, 2, 1, '#ffffff'],
		[0, 3, 4, 1, '#2f5fb3'],
		[4, 3, 3, 1, '#245090'],
	],
	1.5,
	4,
)

/** A chullo: knitted, in stripes and zigzags, an ear flap down with a tassel, a pompom on top. */
const CHULLO = cells(
	9,
	9,
	[
		[4, 0, 1, 1, '#f2c12e'],
		[3, 1, 3, 1, '#c8322f'],
		[2, 2, 5, 1, '#ffffff'],
		[1, 3, 7, 1, '#2f5fb3'],
		[1, 4, 7, 1, '#c8322f'],
		[2, 3, 1, 1, '#f2c12e'],
		[4, 3, 1, 1, '#f2c12e'],
		[6, 3, 1, 1, '#f2c12e'],
		// Its ear flap, behind the ear, and the tassel off it.
		[4, 5, 3, 2, '#c8322f'],
		[5, 5, 1, 1, '#ffffff'],
		[5, 7, 1, 1, '#f2c12e'],
		[5, 8, 1, 1, '#f2c12e'],
	],
	2.5,
	4.5,
)

const TENTACLE = '#8e3fb8'
const TENTACLE_DARK = '#6a2a8c'
const TENTACLE_LIGHT = '#b46ad8'
const SUCKER = '#58c43a'
const SUCKER_DARK = '#2f8a22'
/**
 * A purple tentacle, stood up on the head: rounded at its tip, broadening
 * down to its base, a cross brow over the top of its front, and green
 * suckers, rings, down its front, getting bigger.
 */
const TENTACLE_HAT = cells(
	8,
	15,
	[
		// Its body, rounded at its tip, broadening down to its base.
		[3, 0, 2, 1, TENTACLE],
		[2, 1, 4, 3, TENTACLE],
		[2, 4, 5, 4, TENTACLE],
		[1, 8, 6, 4, TENTACLE],
		[0, 12, 8, 3, TENTACLE],
		[5, 2, 1, 10, TENTACLE_DARK],
		[6, 12, 2, 3, TENTACLE_DARK],
		[3, 1, 1, 2, TENTACLE_LIGHT],
		// Its brow, cross.
		[1, 2, 3, 1, '#1d1d1d'],
		// Its suckers down its front, each a ring.
		[1, 4, 3, 2, SUCKER],
		[2, 5, 1, 1, SUCKER_DARK],
		[0, 7, 4, 3, SUCKER],
		[1, 8, 2, 1, SUCKER_DARK],
		[0, 11, 5, 3, SUCKER],
		[1, 12, 3, 1, SUCKER_DARK],
	],
	13.5,
	4,
)

/** A chimney sweep's top hat: tall and black, a band round it, smudged with soot. */
const TOP_HAT = cells(
	7,
	7,
	[
		[1, 0, 5, 5, '#1d1d1f'],
		[2, 0, 1, 4, '#3a3a3e'],
		[1, 4, 5, 1, '#5a1a1a'],
		[0, 5, 7, 1, '#1d1d1f'],
		[4, 1, 1, 1, '#2c2c30'],
	],
	// Down over the head a cell more than its brim: it sits low.
	4.5,
	3.5,
)

const LEATHER = '#4a2a14'
const LEATHER_LIT = '#7d4c26'
/**
 * A leather flying helmet: dark, lit along its top, stitched down the
 * middle, an ear flap buckled under, and goggles in brass pushed up on its
 * brow, their strap round the back.
 */
const FLYING_HELMET = cells(
	9,
	6,
	[
		[2, 0, 5, 1, LEATHER_LIT],
		[1, 1, 7, 2, LEATHER],
		[1, 3, 7, 1, LEATHER],
		[2, 1, 4, 1, LEATHER_LIT],
		[5, 0, 1, 4, '#2a170a'],
		[5, 4, 3, 2, LEATHER],
		[6, 5, 1, 1, '#c9a24a'],
		// Its goggles, and their strap.
		[4, 2, 4, 1, '#2a170a'],
		[0, 1, 4, 3, '#c9a24a'],
		[0, 2, 3, 1, '#8fe0f0'],
		[0, 2, 1, 1, '#e6fbff'],
	],
	1.5,
	4.5,
)

/** A bobble hat: red, a white band of knitting round it, and a big white bobble. */
const BOBBLE_HAT = cells(
	8,
	7,
	[
		[3, 0, 2, 2, '#ffffff'],
		[2, 2, 4, 1, '#d23a3a'],
		[1, 3, 6, 1, '#d23a3a'],
		[3, 3, 1, 1, '#ffffff'],
		[5, 3, 1, 1, '#ffffff'],
		[1, 4, 6, 2, '#f2f2f2'],
		[2, 4, 1, 2, '#d8d8d8'],
		[4, 4, 1, 2, '#d8d8d8'],
		[6, 4, 1, 2, '#d8d8d8'],
	],
	4,
	4,
)

/**
 * A team's hat in its colour, from rows of letters: `L` its colour lit,
 * `B` its colour, `S` shaded, `D` deep (its band), `U` under its brim, and
 * `P` pale, for a detail; all shades of the one colour.
 */
function teamHatArt(
	rows: string[],
	colour: string,
	crown: number,
	middle: number,
): HatArt {
	return {
		src: letterArt(rows, {
			L: mixHex(colour, '#ffffff', 0.3),
			B: colour,
			S: mixHex(colour, '#000000', 0.25),
			D: mixHex(colour, '#000000', 0.5),
			U: mixHex(colour, '#000000', 0.4),
			P: mixHex(colour, '#ffffff', 0.55),
		}),
		width: rows[0].length * CELL,
		height: rows.length * CELL,
		crown: crown * CELL,
		middle: middle * CELL,
	}
}

/**
 * The red team's hat: a tall top hat, all in the team's red, lit down its
 * front and shaded down its back, a deep red band round it with a pale
 * pin on the front, and its brim curling up at either end.
 */
const RED_TEAM_HAT = teamHatArt(
	[
		'..LLLLLLL..',
		'..LBBBBBS..',
		'..LBBBBBS..',
		'..LBBBBBS..',
		'..LBBBBBS..',
		'..LBBBBBS..',
		'..LBBBBBS..',
		'..DPDDDDD..',
		'..DDDDDDD..',
		'L.BBBBBBS.S',
		'BBBBBBBBBBS',
		'.UUUUUUUUU.',
	],
	TEAM_COLOURS[0],
	// Down over the head a cell and a half more than its brim: it sits low.
	10.5,
	5.5,
)

/**
 * The blue team's hat: a tall bowler, all in the team's blue, its crown
 * domed and lit on top, a deep blue band round it tied in a pale bow on
 * the front, and its brim curled up at both ends.
 */
const BLUE_TEAM_HAT = teamHatArt(
	[
		'....LLLL....',
		'...LLBBBS...',
		'..LLBBBBBS..',
		'..LBBBBBBS..',
		'..LBBBBBBS..',
		'..LBBBBBBS..',
		'..DPDDDDDD..',
		'..DDDDDDDD..',
		'S.BBBBBBBS.S',
		'SBBBBBBBBBBS',
		'.UUUUUUUUUU.',
	],
	TEAM_COLOURS[1],
	9.5,
	6,
)

/**
 * A doctor's head mirror, as an ear, nose and throat doctor wears: a white
 * band round the brow, and on the front of it, up over the forehead, the
 * round mirror, its rim steel, its face catching the light, the hole in
 * its middle to look through.
 */
const HEAD_MIRROR = cells(
	10,
	6,
	[
		// The band, round the brow, tied off at the back.
		[2, 4, 7, 1, '#f4f4f4'],
		[2, 5, 7, 1, '#c9ced2'],
		[9, 4, 1, 2, '#e2e5e8'],
		// The mirror: its steel rim, round.
		[1, 0, 3, 1, '#9aa4aa'],
		[0, 1, 1, 3, '#9aa4aa'],
		[4, 1, 1, 3, '#6f787e'],
		[1, 4, 3, 1, '#6f787e'],
		// Its face, catching the light, and the hole through its middle.
		[1, 1, 3, 3, '#cfe6f2'],
		[1, 1, 1, 1, '#ffffff'],
		[3, 3, 1, 1, '#9fc4d8'],
		[2, 2, 1, 1, '#2b2722'],
		// Its arm, back to the band.
		[5, 3, 1, 1, '#8a9298'],
	],
	1,
	5.5,
)

/** How big the disco ball is across, and its hook on top, in cells. */
const DISCO_SIZE = 12
const DISCO_HOOK = 1
/** How far in from its side each row of it starts, top to bottom: round. */
const DISCO_ROWS = [4, 2, 1, 0, 0, 0, 0, 0, 0, 1, 2, 4]
/** How many steps it turns round in, and how many ticks each one is. */
const DISCO_TURNS = 12
const DISCO_TICKS = 5
const MIRROR_LIT = '#e0e7ef'
const MIRROR = '#b7c1ce'
const MIRROR_SHADE = '#8d98a8'
const MIRROR_DEEP = '#5f6a7c'

/** Which way each mirror tile's turned: which ones flash, and which catch the lights' colours. */
const facing = (column: number, row: number) => {
	const round = ((column % 6) + 6) % 6
	return (round * 37 + row * 59 + round * row * 11) % 17
}

/**
 * A disco ball, over the whole head, hung off its hook: mirror tiles all
 * over it, 2 cells square, lit from above, some flashing white and some
 * catching the lights' blue and pink. `turn` cells round: turned on a cell
 * at a time, its tiles go by, and it spins.
 */
const discoBall = (turn: number) =>
	paintedArt(DISCO_SIZE, DISCO_SIZE + DISCO_HOOK, (x, y) => {
		if (y < DISCO_HOOK) return x > 5 && x < 7 ? '#3a3d44' : undefined
		const inset = DISCO_ROWS[Math.floor(y - DISCO_HOOK)]
		if (x < inset || x > DISCO_SIZE - inset) return undefined
		const column = Math.floor((x + turn) / 2)
		const row = Math.floor((y - DISCO_HOOK) / 2)
		// Lit from above, and a little from in front.
		const light =
			-(y - DISCO_HOOK - DISCO_SIZE / 2) / 6 - (x - DISCO_SIZE / 2) / 14
		const tile = facing(column, row)
		if (tile === 0 && light > -0.3) return '#ffffff'
		if (tile === 5 && light > -0.8) return '#8fb8ff'
		if (tile === 11) return '#f2a6d6'
		// Every other tile tipped a little more to the light.
		const tone = light * 1.6 + ((column + row) % 2 ? 0.5 : -0.5)
		if (tone > 1) return MIRROR_LIT
		if (tone > -0.2) return MIRROR
		if (tone > -1.3) return MIRROR_SHADE
		return MIRROR_DEEP
	})

/** The disco ball, a step at a time, all the way round. */
const DISCO_SPIN = Array.from({ length: DISCO_TURNS }, (_, turn) =>
	discoBall(turn),
)

const DISCO_BALL: HatArt = {
	src: DISCO_SPIN[0],
	width: DISCO_SIZE * CELL,
	height: (DISCO_SIZE + DISCO_HOOK) * CELL,
	// Over the head down to the chin.
	crown: 5 * CELL,
	middle: (DISCO_SIZE / 2) * CELL,
}

/** How far out round the disco ball its glints go, in cells. */
const GLINT_OUT = 3
const GLINT = '#ffffff'
const GLINT_RAY = '#fff1b8'
const GLINT_FAINT = 'rgba(255,241,184,0.55)'
/**
 * Where the light glints off the disco ball, round its edge, in cells from
 * `GLINT_OUT` up and left of it, and on which step of its turn each starts
 * to twinkle.
 */
const GLINTS: [number, number, number][] = [
	[4, 5, 0],
	[15, 9, 3],
	[13, 15, 6],
	[1, 11, 9],
	[14, 3, 10],
]
/** How big a glint is, a step at a time, as it twinkles: a dot, a cross, a star, and back. */
const TWINKLE = [1, 2, 3, 2, 1]

/** A glint, `size` big, its middle at `x`, `y`. */
const glint = (x: number, y: number, size: number): PixelRect[] => [
	...(size > 2
		? ([
				[x - 2, y, 5, 1, GLINT_FAINT],
				[x, y - 2, 1, 5, GLINT_FAINT],
			] satisfies PixelRect[])
		: []),
	...(size > 1
		? ([
				[x - 1, y, 3, 1, GLINT_RAY],
				[x, y - 1, 1, 3, GLINT_RAY],
			] satisfies PixelRect[])
		: []),
	[x, y, 1, 1, size > 1 ? GLINT : GLINT_RAY],
]

/**
 * The light glinting off the disco ball as it's worn, out round it, a step
 * of its turn at a time: each glint twinkling up to a star and away, in turn.
 */
const DISCO_GLINTS = Array.from({ length: DISCO_TURNS }, (_, turn) =>
	pixelArt(
		DISCO_SIZE + GLINT_OUT * 2,
		DISCO_SIZE + DISCO_HOOK + GLINT_OUT * 2,
		GLINTS.flatMap(([x, y, from]) => {
			const size = TWINKLE[(turn - from + DISCO_TURNS) % DISCO_TURNS]
			return size ? glint(x, y, size) : []
		}),
	),
)

const PUMPKIN_ORANGE = '#e8842a'
const PUMPKIN_LIT = '#f7a646'
const PUMPKIN_SHADE = '#c4631e'
const PUMPKIN_DEEP = '#93441a'
const STALK = '#5f8a2c'
const STALK_LIT = '#86b444'
/** Carved through, a candle lit in it: glowing, the cut's lip in shade along a hole's top. */
const CANDLE = '#ffe45c'
const CANDLE_LIP = '#8a3a12'
/** Or just a face drawn on it. */
const DRAWN_ON = '#3b1d0c'

/** A Pumpkin's size, in cells: its stalk on top, its round body under it. */
const PUMPKIN_COLUMNS = 15
const PUMPKIN_ROWS = 12
/** Its body's middle and how far it reaches, across and down, in cells. */
const PUMPKIN_BODY = { x: 7.5, y: 6.9, rx: 7.5, ry: 5 }
/** Where its face starts, in cells: the top left of its carving's grid. */
const FACE_AT = { x: 2, y: 4 }

/**
 * Its carvings, 11 cells across and 6 down, `#` cut through (or drawn on):
 * a grin with teeth, a scowl, a fright, a smile, and stitched shut. The
 * first two are carved, a candle lit inside; the rest are drawn on.
 */
const CARVINGS = [
	{
		lit: true,
		rows: [
			'.##.....##.',
			'.###...###.',
			'.....#.....',
			'##.#####.##',
			'.#########.',
			'..#.#.#.#..',
		],
	},
	{
		lit: true,
		rows: [
			'##.......##',
			'.###...###.',
			'...........',
			'#.........#',
			'.#########.',
			'...#.#.#...',
		],
	},
	{
		lit: false,
		rows: [
			'.##.....##.',
			'.##.....##.',
			'...........',
			'....###....',
			'...#...#...',
			'....###....',
		],
	},
	{
		lit: false,
		rows: [
			'.##.....##.',
			'...........',
			'...........',
			'#.........#',
			'.#.......#.',
			'..#######..',
		],
	},
	{
		lit: false,
		rows: [
			'.###...###.',
			'...........',
			'...........',
			'.#.#.#.#.#.',
			'###########',
			'.#.#.#.#.#.',
		],
	},
]

/**
 * A Pumpkin, by its carving (1 to 5): round, ribbed, lit along its top and
 * dark along its underside, a green stalk out of its top, and its face.
 */
function pumpkinArt(carving: number) {
	const { rows, lit } = CARVINGS[carving - 1] ?? CARVINGS[0]
	const { x: cx, y: cy, rx, ry } = PUMPKIN_BODY
	const inside = (x: number, y: number) =>
		((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
	const cut = (x: number, y: number) =>
		rows[Math.floor(y) - FACE_AT.y]?.[Math.floor(x) - FACE_AT.x] === '#'
	return paintedArt(PUMPKIN_COLUMNS, PUMPKIN_ROWS, (x, y) => {
		// Its stalk, out of its top, lit down its left.
		if (y < 3 && (x === 7.5 || (x === 8.5 && y < 1))) return STALK_LIT
		if (y < 3 && x === 8.5) return STALK
		if (!inside(x, y)) return undefined
		if (cut(x, y)) {
			if (!lit) return DRAWN_ON
			// The lip of the cut in shade over a hole deeper than a cell.
			return !cut(x, y - 1) && cut(x, y + 1) ? CANDLE_LIP : CANDLE
		}
		// Lit along its top, dark along its underside.
		if (!inside(x, y - 1)) return PUMPKIN_LIT
		if (!inside(x, y + 1)) return PUMPKIN_DEEP
		// Its ribs, curving round it, and its far side in shade.
		const across = (x - cx) / rx
		const rib = Math.abs(Math.abs(across) - 0.5) < 0.07
		if (rib || x > cx + rx - 1.5) return PUMPKIN_SHADE
		return PUMPKIN_ORANGE
	})
}

/** The Pumpkins, a picture for each carving, and how big they are, on a head or the path. */
export const PUMPKINS = CARVINGS.map((_, i) => pumpkinArt(i + 1))
export const PUMPKIN_WIDTH = PUMPKIN_COLUMNS * CELL
export const PUMPKIN_HEIGHT = PUMPKIN_ROWS * CELL

/** A Pumpkin, over the whole head, by its carving. */
const pumpkin = (carving = 1): HatArt => ({
	src: PUMPKINS[carving - 1] ?? PUMPKINS[0],
	width: PUMPKIN_WIDTH,
	height: PUMPKIN_HEIGHT,
	crown: 6.5 * CELL,
	middle: 7.5 * CELL,
})

/**
 * A runner's own hat, part of how they look (see `Playable['sprite']`'s
 * `ownHat`): on their head whenever they've no other on, and gone under
 * any they put on. Not a Hat: nothing to pick up, lose or count. Frames in
 * turn, `frameTicks` each, by the race's tick.
 */
export interface OwnHat extends Omit<HatArt, 'src'> {
	frames: string[]
	frameTicks: number
}

const JAZZ_WHITE = '#f4f1e8'
const JAZZ_LIT = '#ffffff'
const JAZZ_SHADE = '#d6d0c0'
const JAZZ_BAND = '#bdb6a4'
/**
 * The Spirit of Jazz's: a white top hat, on fire, drawn for his head: its
 * brim as wide as his skull and his dreadlocks behind it, curled up at
 * either end, sat just over his brow; its crown narrower, lit down its
 * left, in shade down its right, a band round it, scorched round its top;
 * and flames up off it, white-hot at their roots, yellow, orange and red
 * at their tips, flickering, three frames. 8 by 12 cells, the hat its
 * bottom 7.
 */
const JAZZ_FLAMES = [
	[2, 4, 5, 3, 4, 2],
	[3, 3, 4, 5, 3, 2],
	[2, 5, 3, 4, 5, 3],
]
function jazzHat(frame: number) {
	const flames: PixelRect[] = JAZZ_FLAMES[frame].flatMap((tall, i) =>
		Array.from({ length: tall }, (_, up): PixelRect => {
			const tip = tall - 1 - up
			const fill =
				tip === 0
					? '#e0402a'
					: tip === 1
						? '#ff8a1e'
						: up === 0 && (i === 2 || i === 3)
							? '#fffbe8'
							: '#ffd84a'
			return [1 + i, 4 - up, 1, 1, fill]
		}),
	)
	return pixelArt(8, 12, [
		...flames,
		// Its crown.
		[1, 5, 6, 5, JAZZ_WHITE],
		[1, 5, 1, 5, JAZZ_LIT],
		[5, 5, 2, 5, JAZZ_SHADE],
		// Scorched round its top, and its band.
		[1, 5, 6, 1, '#8a7a66'],
		[1, 8, 6, 1, JAZZ_BAND],
		// Its brim, curled up at either end, in shade under.
		[0, 10, 1, 1, JAZZ_LIT],
		[7, 10, 1, 1, JAZZ_SHADE],
		[1, 10, 6, 1, JAZZ_WHITE],
		[1, 11, 6, 1, JAZZ_SHADE],
		[1, 10, 2, 1, JAZZ_LIT],
	])
}
export const JAZZ_HAT: OwnHat = {
	frames: [jazzHat(0), jazzHat(1), jazzHat(2)],
	frameTicks: 5,
	width: 8 * CELL,
	height: 12 * CELL,
	// Its brim's bottom a row under the top of his head, just over his brow.
	crown: 10 * CELL,
	// Over the middle of his skull, his dreadlocks under the back of its brim.
	middle: 3 * CELL,
}

const TWEED = '#8e6a44'
const TWEED_LIT = '#ab865a'
const TWEED_CHECK = '#5f4329'
const TWEED_SHADE = '#735536'
const TWEED_TIE = '#3e2b1a'
/**
 * Det. Munch's: a deerstalker, as Sherlock Holmes wore, made to fit her: a
 * snug crown in a brown tweed check, darker than her khaki coat, pulled
 * down over the dome of a hippo's skull, its ear flaps tied up over it in a
 * bow; and a peak out front and back at her brow, their tips turned down,
 * her eye peeping out from under the front one. The same front and back,
 * so it fits her the other way round too, as she turns in her dance. 12 by
 * 7 cells, still.
 */
export const DEERSTALKER: OwnHat = {
	frames: [
		pixelArt(12, 7, [
			// Its crown, lit along its top, in shade down its back.
			[3, 1, 6, 1, TWEED_LIT],
			[2, 2, 8, 3, TWEED],
			[9, 2, 1, 3, TWEED_SHADE],
			[8, 1, 1, 1, TWEED_SHADE],
			// Its check: seams up it, and a line round it.
			[4, 1, 1, 4, TWEED_CHECK],
			[7, 1, 1, 4, TWEED_CHECK],
			[3, 3, 6, 1, TWEED_CHECK],
			// The ear flaps' ties, in a bow on top.
			[4, 0, 4, 1, TWEED],
			[5, 0, 2, 1, TWEED_TIE],
			// Its peaks, front and back, either side of its band, at her
			// brow, their tips turned down.
			[0, 5, 12, 1, TWEED],
			[0, 5, 2, 1, TWEED_LIT],
			[3, 5, 6, 1, TWEED_CHECK],
			[11, 5, 1, 1, TWEED_SHADE],
			[0, 6, 1, 1, TWEED_SHADE],
			[11, 6, 1, 1, TWEED_SHADE],
		]),
	],
	frameTicks: 1,
	width: 12 * CELL,
	height: 7 * CELL,
	// Down over the top two rows of her skull, its band on the second.
	crown: 4 * CELL,
	middle: 6 * CELL,
}

/** A runner's own hat, in a Draw Hook: its top left at `x`, `y`, `now` ticks in. */
export function paintOwnHat(
	ctx: CanvasRenderingContext2D,
	image: DrawPainting['image'],
	own: OwnHat,
	x: number,
	y: number,
	now: number,
) {
	const frame =
		own.frames[
			Math.floor(Math.max(0, now) / own.frameTicks) % own.frames.length
		]
	paintPicture(ctx, image, frame, x, y, own.width, own.height)
}

/**
 * A snorkel mask, off the seabed by Dino Island: its glass over the eyes,
 * at the front, in a black rubber frame, a strap round the back of the
 * head, and the snorkel up behind it, its mouthpiece down by the cheek and
 * its top an orange band.
 */
const SNORKEL = cells(
	12,
	12,
	[
		// The snorkel: up behind the head, its orange top, and down to the mouth.
		[10, 0, 2, 2, '#ff7a1a'],
		[10, 2, 2, 7, '#3fa0d8'],
		[11, 2, 1, 7, '#2a78a8'],
		[9, 9, 2, 1, '#2a78a8'],
		// The strap, round the back of the head.
		[4, 6, 6, 1, '#2b2b2b'],
		[4, 7, 6, 1, '#1d1d1d'],
		// The mask's frame, and its glass, light glinting off it.
		[0, 5, 5, 4, '#1d1d1d'],
		[1, 6, 3, 2, '#9fdcf2'],
		[1, 6, 1, 1, '#ffffff'],
		[3, 7, 1, 1, '#6cb8d8'],
	],
	3,
	6,
)

/** The space helmet's glass, its glint, its rim and collar. */
const GLASS = 'rgba(190,225,255,0.35)'
const GLASS_EDGE = 'rgba(150,200,240,0.8)'
const GLASS_GLINT = '#ffffff'
const COLLAR = '#f2f2ee'
const COLLAR_SHADE = '#b8bcc4'
const HELMET_SIZE = 18

/**
 * A space helmet, put on everyone thrown out of Rocket Launch's rocket: a
 * glass bubble over the whole head, its rim catching the light, glints up
 * on its front, and a white collar round the neck.
 */
const SPACE_HELMET: HatArt = {
	src: paintedArt(HELMET_SIZE, HELMET_SIZE, (x, y) => {
		const r = HELMET_SIZE / 2
		const dx = x + 0.5 - r
		const dy = y + 0.5 - r
		const d = Math.hypot(dx, dy)
		// The collar, round the neck.
		if (y >= HELMET_SIZE - 3 && Math.abs(dx) < r - 2)
			return y === HELMET_SIZE - 1 ? COLLAR_SHADE : COLLAR
		if (d > r) return undefined
		// Glints, up on its front: it faces left.
		if ((x === 4 && y >= 4 && y <= 6) || (x === 5 && y === 3))
			return GLASS_GLINT
		return d > r - 1.2 ? GLASS_EDGE : GLASS
	}),
	width: HELMET_SIZE * CELL,
	height: HELMET_SIZE * CELL,
	// Down over the head to the neck.
	crown: 4 * CELL,
	middle: (HELMET_SIZE / 2) * CELL,
}

/**
 * Alien antennae: deely-boppers, a black headband and two springy stalks
 * up off it, wobbling, a glowing green ball on each, high up in Rocket
 * Launch's alien base.
 */
const ANTENNAE = cells(
	12,
	10,
	[
		// The balls, lit on top.
		[1, 0, 3, 3, '#7cf27a'],
		[1, 0, 2, 1, '#d4ffc8'],
		[8, 0, 3, 3, '#7cf27a'],
		[8, 0, 2, 1, '#d4ffc8'],
		// The stalks, springing.
		[2, 3, 1, 1, '#c86ae0'],
		[3, 4, 1, 1, '#c86ae0'],
		[2, 5, 1, 1, '#c86ae0'],
		[3, 6, 1, 2, '#c86ae0'],
		[9, 3, 1, 1, '#c86ae0'],
		[8, 4, 1, 1, '#c86ae0'],
		[9, 5, 1, 1, '#c86ae0'],
		[8, 6, 1, 2, '#c86ae0'],
		// The headband.
		[1, 8, 10, 2, '#2b2b2b'],
		[1, 8, 10, 1, '#4a4a4a'],
	],
	9,
	6,
)

/**
 * The sword hat, Fruit Kebab's: a red skullcap, a dark band round it, and a
 * long sword stuck straight up out of its top, hilt and all, its point up,
 * for fruit to be skewered on. They slide down its blade to its guard.
 */
const SWORD_ROWS = [
	'.....W.....',
	...Array.from({ length: SWORD_BLADE_ROWS }, () => '....WSL....'),
	'.GGGGGGGGG.',
	'..gGGGGGg..',
	'....BbB....',
	'....BbB....',
	'....BbB....',
	'...RRRRR...',
	'..RRrRRRR..',
	'.RRRRRRRRR.',
	'.KKKKKKKKK.',
]
/** The blade's colours, across it: its lit edge, its flat, its shaded edge. */
const SWORD_BLADE = ['#ffffff', '#c8d0d8', '#8a95a1']
const SWORD_HAT: HatArt = {
	src: letterArt(SWORD_ROWS, {
		W: SWORD_BLADE[0],
		S: SWORD_BLADE[1],
		L: SWORD_BLADE[2],
		G: '#e8b52c',
		g: '#a87a12',
		B: '#5a3418',
		b: '#7a4a26',
		R: '#d8342c',
		r: '#f47a70',
		K: '#2b2b2b',
	}),
	width: SWORD_ROWS[0].length * CELL,
	height: SWORD_ROWS.length * CELL,
	// Its cap down over the top of the head: its point that far over it.
	crown: SWORD_TIP_OVER_HEAD,
	middle: (SWORD_ROWS[0].length / 2) * CELL,
}

/** `hex` (`#rrggbb`) mixed `share` of the way to `toward`: a colour's lit or shaded tone. */
export function mixHex(hex: string, toward: string, share: number) {
	const channel = (c: string, at: number) =>
		Number.parseInt(c.slice(at, at + 2), 16)
	const out = [1, 3, 5].map((at) =>
		Math.round(
			channel(hex, at) + (channel(toward, at) - channel(hex, at)) * share,
		)
			.toString(16)
			.padStart(2, '0'),
	)
	return `#${out.join('')}`
}

/**
 * The paintbrush hat (see `paintbrush`): the top of a paintbrush stood on
 * the head, its handle's end a cap down over the crown, then its neck,
 * its silver ferrule crimped round the bristles, and the bristles, their
 * tips loaded with paint. Its handle's painted, and its paint is, in `P`.
 */
const PAINTBRUSH_ROWS = [
	'....PPPP....',
	'...PpPPPP...',
	'..PpPPPPPP..',
	'..PPPPPPdP..',
	'..PPPPPPdP..',
	'..BPBPPBdB..',
	'..BbBBbBBb..',
	'..BbBBbBBb..',
	'..BbBBbBBb..',
	'..SSSSSSSS..',
	'..LSSSSSSs..',
	'..ssssssss..',
	'..LSSSSSSs..',
	'...SSSSSS...',
	'....HhHH....',
	'....HhHH....',
	'...HHhHHH...',
	'..HHHHHHHH..',
	'.HHhHHHHHHH.',
	'.KKKKKKKKKK.',
]
/** The row the top of the head comes up to, under its cap, and the middle row of its bristles' paint. */
const PAINTBRUSH_CROWN = 18
const PAINTBRUSH_PAINT = 4
/** How far the middle of the paintbrush's bristles is over the top of the head: where it paints from. */
export const BRISTLES_OVER_HEAD = (PAINTBRUSH_CROWN - PAINTBRUSH_PAINT) * CELL
/** Its colour where it's shown on its own, in no one's hand: a collectable. */
const PAINTBRUSH_PLAIN = '#e8423f'
const paintbrushes = new Map<string, HatArt>()
/** The paintbrush hat in `colour`: its handle and paint. */
function paintbrush(colour = PAINTBRUSH_PLAIN): HatArt {
	let art = paintbrushes.get(colour)
	if (!art) {
		art = {
			src: letterArt(PAINTBRUSH_ROWS, {
				P: colour,
				p: mixHex(colour, '#ffffff', 0.35),
				d: mixHex(colour, '#000000', 0.25),
				H: colour,
				h: mixHex(colour, '#ffffff', 0.3),
				K: mixHex(colour, '#000000', 0.45),
				B: '#d9b77a',
				b: '#a8834a',
				S: '#c8d0d8',
				s: '#8a95a1',
				L: '#ffffff',
			}),
			width: PAINTBRUSH_ROWS[0].length * CELL,
			height: PAINTBRUSH_ROWS.length * CELL,
			crown: PAINTBRUSH_CROWN * CELL,
			middle: (PAINTBRUSH_ROWS[0].length / 2) * CELL,
		}
		paintbrushes.set(colour, art)
	}
	return art
}

const PUNK_LEATHER = '#2e2a35'
const PUNK_LEATHER_LIT = '#5e5868'
const PUNK_LEATHER_SHADE = '#18151c'
const PUNK_BELT = '#0a090c'
const PUNK_SILVER = '#c8ccd4'
const PUNK_SILVER_LIT = '#ffffff'
const PUNK_SILVER_SHADE = '#7d838e'
/**
 * A punk's cap: black leather, a baker boy's, its crown puffed out wide
 * over a short peak, lit along its top. A belt round it, buckled in
 * silver at the side, studs in it; spikes out of it at the front; a
 * studded strap down the peak; and a safety pin hung off the belt.
 */
const PUNK_CAP = cells(
	15,
	8,
	[
		// Its crown, puffed out, lit along its top, shaded at the back.
		[5, 0, 7, 1, PUNK_LEATHER_LIT],
		[4, 1, 10, 1, PUNK_LEATHER],
		[5, 1, 5, 1, PUNK_LEATHER_LIT],
		[3, 2, 12, 2, PUNK_LEATHER],
		[13, 2, 2, 2, PUNK_LEATHER_SHADE],
		// Its peak, short, out in front and down.
		[1, 5, 5, 1, PUNK_LEATHER],
		[0, 6, 5, 1, PUNK_LEATHER_SHADE],
		[1, 5, 3, 1, PUNK_LEATHER_LIT],
		// The belt round it, studded, buckled at the side.
		[4, 4, 10, 2, PUNK_BELT],
		[6, 4, 1, 1, PUNK_SILVER],
		[13, 4, 1, 1, PUNK_SILVER],
		[9, 4, 3, 2, PUNK_SILVER],
		[10, 4, 1, 1, PUNK_BELT],
		[11, 5, 1, 1, PUNK_SILVER_SHADE],
		// Spikes out of it at the front, catching the light at their tips.
		[1, 4, 3, 1, PUNK_SILVER_SHADE],
		[0, 4, 1, 1, PUNK_SILVER_LIT],
		[2, 3, 2, 1, PUNK_SILVER_SHADE],
		[1, 3, 1, 1, PUNK_SILVER_LIT],
		// The strap down its peak, studded.
		[2, 6, 1, 1, PUNK_SILVER],
		[4, 5, 1, 1, PUNK_SILVER],
		// A safety pin, hung off the belt.
		[8, 6, 1, 2, PUNK_SILVER],
		[8, 6, 1, 1, PUNK_SILVER_LIT],
	],
	4.5,
	8.5,
)

/**
 * A chef's hat, Feed Me's (see `minigames/feedMe`): a tall white toque,
 * puffed out over the top, lit along its front and shaded down its back,
 * pleated down its sides, and a band round its bottom in the wearer's
 * colour.
 */
const CHEF_HAT_ROWS = [
	'..LL..LLL..',
	'.LWWLLWWWS.',
	'LWWWWWWWWWS',
	'LWWWWWWWWWS',
	'LWWWWWWWWSS',
	'.SWWWWWWSS.',
	'..LWpWpWS..',
	'..LWpWpWS..',
	'..LWpWpWS..',
	'..LWpWpWS..',
	'..BBBBBBB..',
	'..DDDDDDD..',
]
/** Its band where it's shown on its own, on no team: a plain steel grey. */
const CHEF_BAND_PLAIN = '#8d99a6'
const chefHats = new Map<string, HatArt>()
/** The chef's hat, its band in `colour`. */
function chefHat(colour = CHEF_BAND_PLAIN): HatArt {
	let art = chefHats.get(colour)
	if (!art) {
		art = {
			src: letterArt(CHEF_HAT_ROWS, {
				L: '#ffffff',
				W: '#f1efe8',
				p: '#d9d7cf',
				S: '#c4c6c8',
				B: colour,
				D: mixHex(colour, '#000000', 0.35),
			}),
			width: CHEF_HAT_ROWS[0].length * CELL,
			height: CHEF_HAT_ROWS.length * CELL,
			// Its band down on the brow, as the team hats' brims are.
			crown: 10.5 * CELL,
			middle: 5.5 * CELL,
		}
		chefHats.set(colour, art)
	}
	return art
}

const ART: Record<
	Exclude<HatKind, 'pumpkin' | 'paintbrush' | 'crabHat' | 'chefHat'>,
	HatArt
> = {
	miner: MINER,
	captain: CAPTAIN,
	skiHelmet: SKI_HELMET,
	pharaoh: PHARAOH,
	bambooHat: BAMBOO_HAT,
	flowerCrown: FLOWER_CROWN,
	sweatband: SWEATBAND,
	guardHelmet: GUARD_HELMET,
	antlers: ANTLERS,
	propeller: PROPELLER,
	chullo: CHULLO,
	tentacle: TENTACLE_HAT,
	topHat: TOP_HAT,
	flyingHelmet: FLYING_HELMET,
	bobbleHat: BOBBLE_HAT,
	headMirror: HEAD_MIRROR,
	discoBall: DISCO_BALL,
	snorkel: SNORKEL,
	spaceHelmet: SPACE_HELMET,
	antennae: ANTENNAE,
	swordHat: SWORD_HAT,
	redTeamHat: RED_TEAM_HAT,
	blueTeamHat: BLUE_TEAM_HAT,
	punkCap: PUNK_CAP,
	// Its flames still, as a picture: on a head, they flicker (see `paintHat`).
	jazzHat: {
		src: JAZZ_HAT.frames[0],
		width: JAZZ_HAT.width,
		height: JAZZ_HAT.height,
		crown: JAZZ_HAT.crown,
		middle: JAZZ_HAT.middle,
	},
}

/** The propeller on top of a propeller beanie, its two blades, red and yellow. */
const BLADES = pixelArt(9, 1, [
	[0, 0, 4, 1, '#d8342c'],
	[4, 0, 1, 1, '#3a3a3a'],
	[5, 0, 4, 1, '#f2c12e'],
])

/**
 * Mr Claws' Crab Hat, in each of its poses, at each step of how worn out
 * its Guard is: its shell's underside on the head.
 */
const CRAB_HATS = Object.fromEntries(
	Object.entries(CRAB_HAT_FRAMES).map(([pose, srcs]) => [
		pose,
		srcs.map((src) => ({
			src,
			width: CRAB_HAT_WIDTH,
			height: CRAB_HAT_HEIGHT,
			crown: CRAB_HAT_HEAD_Y,
			middle: CRAB_HAT_HEAD_X,
		})),
	]),
) as Record<CrabPose, HatArt[]>

export const hatArt = (hat: Hat): HatArt =>
	hat.kind === 'pumpkin'
		? pumpkin(hat.carving)
		: hat.kind === 'paintbrush'
			? paintbrush(hat.colour)
			: hat.kind === 'chefHat'
				? chefHat(hat.colour)
				: hat.kind === 'crabHat'
					? CRAB_HATS[hat.pose ?? 'rest'][hat.tired ?? 0]
					: ART[hat.kind]

/** How far ahead the miner's lamp shines, and how wide its beam gets, in cells. */
const BEAM_CELLS = 75
const BEAM_ROWS = 33

/**
 * The miner's lamp's beam, as pixel art: a cone of light out ahead of the
 * lamp, facing left as the hats do, brighter down its middle and nearer
 * the lamp, fading in steps the further it goes, its edges dithered.
 */
const BEAM = paintedArt(BEAM_CELLS, BEAM_ROWS, (x, y) => {
	const out = BEAM_CELLS - x
	const half = 1 + out * 0.2
	const across = Math.abs(y - BEAM_ROWS / 2)
	if (across > half) return undefined
	const far = out / BEAM_CELLS
	// Dithered along its edges, and out at its far end.
	const edge = across > half - 1.5 || far > 0.85
	if (edge && (Math.floor(x) + Math.floor(y)) % 2) return undefined
	const core = across < half * 0.45
	const alpha =
		far < 0.3
			? core
				? '78'
				: '50'
			: far < 0.6
				? core
					? '50'
					: '34'
				: core
					? '30'
					: '1c'
	return `#fff0a0${alpha}`
})

/**
 * How far a hat on someone's head gets out of their box, at most, for
 * their Draw Hook's `drawReach`: the miner's lamp's beam, out ahead of
 * them, and up over their head, as does any hat's crown, a propeller
 * beanie's propeller on top of it, and the glints round a disco ball;
 * and out behind them, a Crab Hat's claw.
 */
export const WORN_HAT_REACH = {
	left: BEAM_CELLS * CELL + MINER.middle,
	// A Crab Hat's claws, out either side, past their middle.
	right: CRAB_HAT_WIDTH - CRAB_HAT_HEAD_X,
	top: Math.max(
		BEAM_ROWS - 4 + MINER.crown,
		DISCO_BALL.crown + GLINT_OUT * CELL,
		JAZZ_HAT.crown,
		DEERSTALKER.crown,
		...[
			...Object.values(ART),
			...Object.values(CRAB_HATS).flat(),
			pumpkin(),
			paintbrush(),
			chefHat(),
		].map((art) => art.crown + (art === PROPELLER ? 3 * CELL : 0)),
	),
}

/**
 * A hat, `art` sized: on its own, or on a head. The miner's helmet with
 * its lamp's beam shining out ahead of it.
 */
export function HatPicture(props: {
	hat: Hat
	style?: JSX.CSSProperties
	/** Its lamp lit, shining ahead: worn, not sat waiting. */
	lit?: boolean
	/** A propeller beanie's, spinning flat out, floating them down. */
	whirring?: boolean
	/** Not turning at all: a picture of it, on the collectables page. */
	still?: boolean
}) {
	const art = () => hatArt(props.hat)
	return (
		<div
			style={{
				position: 'absolute',
				width: `${art().width}px`,
				height: `${art().height}px`,
				...props.style,
			}}
		>
			<Show when={props.lit && props.hat.kind === 'miner'}>
				<img
					src={BEAM}
					alt=""
					class="pixelated"
					style={{
						position: 'absolute',
						right: `${art().width}px`,
						top: `${4 - BEAM_ROWS}px`,
						width: `${BEAM_CELLS * CELL}px`,
						height: `${BEAM_ROWS * CELL}px`,
						'max-width': 'none',
						'mix-blend-mode': 'screen',
						'pointer-events': 'none',
					}}
				/>
			</Show>
			{/* A propeller beanie's propeller, on its stalk, always turning. */}
			<Show when={props.hat.kind === 'propeller'}>
				<div style={styles.stalk} />
				<img
					src={BLADES}
					alt=""
					class={props.still ? 'pixelated' : 'pixelated propeller'}
					style={{
						...styles.blades,
						'animation-duration': props.whirring ? '0.12s' : '0.6s',
					}}
				/>
			</Show>
			<img
				src={art().src}
				alt=""
				class="pixelated"
				style={{
					display: 'block',
					width: `${art().width}px`,
					height: `${art().height}px`,
				}}
			/>
		</div>
	)
}

/** How long the propeller takes to turn round and back, in seconds: whirring, and not. */
const PROPELLER_TURNS = 0.6
const PROPELLER_WHIRS = 0.12
/** How many steps it's drawn in, each half of a turn (`steps(6)`). */
const PROPELLER_STEPS = 6

/**
 * How wide the propeller's blades are drawn, `seconds` in, as the
 * `propeller` animation has them: from 1 across through edge on to -1,
 * turned round, and back, in steps.
 */
function propellerAcross(seconds: number, whirring: boolean) {
	const turn = whirring ? PROPELLER_WHIRS : PROPELLER_TURNS
	const round = (seconds % turn) / turn
	const half = round < 0.5 ? round * 2 : round * 2 - 1
	const step = Math.floor(half * PROPELLER_STEPS) / PROPELLER_STEPS
	return round < 0.5 ? 1 - 2 * step : -1 + 2 * step
}

/**
 * `HatPicture`, in a Draw Hook: `hat` with its top left at `x`, `y`, its
 * miner's lamp shining if it's `lit`, its propeller turning, `now` ticks in;
 * a disco ball spinning, and, `lit`, light glinting off it.
 */
export function paintHat(
	ctx: CanvasRenderingContext2D,
	image: DrawPainting['image'],
	hat: Hat,
	x: number,
	y: number,
	options: {
		lit?: boolean
		whirring?: boolean
		now: number
		/** The sword hat: how much longer its blade is, in px, its point that much higher. */
		longer?: number
	},
) {
	const art = hatArt(hat)
	if (hat.kind === 'swordHat' && options.longer) {
		paintLongSword(ctx, image, x, y, options.longer)
		return
	}
	if (options.lit && hat.kind === 'miner')
		// Its lamp's beam, shining ahead.
		paintPicture(
			ctx,
			image,
			BEAM,
			x - BEAM_CELLS * CELL,
			y + 4 - BEAM_ROWS,
			BEAM_CELLS * CELL,
			BEAM_ROWS * CELL,
		)
	if (hat.kind === 'propeller') {
		ctx.fillStyle = '#3a3a3a'
		ctx.fillRect(x + 3.5 * CELL, y - 2 * CELL, CELL, 2 * CELL)
		const across = propellerAcross(
			(options.now * TICK_MS) / 1000,
			!!options.whirring,
		)
		if (across !== 0) {
			// Turned about its middle.
			const middle = x - 0.5 * CELL + 4.5 * CELL
			ctx.save()
			ctx.translate(middle, 0)
			ctx.scale(across, 1)
			paintPicture(
				ctx,
				image,
				BLADES,
				-4.5 * CELL,
				y - 3 * CELL,
				9 * CELL,
				CELL,
			)
			ctx.restore()
		}
	}
	if (hat.kind === 'jazzHat') {
		paintOwnHat(ctx, image, JAZZ_HAT, x, y, options.now)
		return
	}
	if (hat.kind === 'discoBall') {
		const turn =
			((Math.floor(options.now / DISCO_TICKS) % DISCO_TURNS) + DISCO_TURNS) %
			DISCO_TURNS
		paintPicture(ctx, image, DISCO_SPIN[turn], x, y, art.width, art.height)
		if (options.lit)
			// The light glinting off it, round it.
			paintPicture(
				ctx,
				image,
				DISCO_GLINTS[turn],
				x - GLINT_OUT * CELL,
				y - GLINT_OUT * CELL,
				art.width + GLINT_OUT * 2 * CELL,
				art.height + GLINT_OUT * 2 * CELL,
			)
		return
	}
	paintPicture(ctx, image, art.src, x, y, art.width, art.height)
}

/**
 * The sword hat, its blade `longer` px longer (on the cell grid): its cap,
 * grip and guard on their head, as ever; its point and blade up that much
 * higher; and as much more blade between, in its own colours, as Fruit
 * Kebab gives anyone shorter than the tallest playing.
 */
function paintLongSword(
	ctx: CanvasRenderingContext2D,
	image: DrawPainting['image'],
	x: number,
	y: number,
	longer: number,
) {
	const art = SWORD_HAT
	// Its point, and its blade, down to its guard.
	const blade = (SWORD_BLADE_ROWS + 1) * CELL
	const part = (top: number, from: number, tall: number) => {
		ctx.save()
		ctx.beginPath()
		ctx.rect(x, from, art.width, tall)
		ctx.clip()
		paintPicture(ctx, image, art.src, x, top, art.width, art.height)
		ctx.restore()
	}
	part(y, y + blade, art.height - blade)
	part(y - longer, y - longer, blade)
	SWORD_BLADE.forEach((fill, i) => {
		ctx.fillStyle = fill
		ctx.fillRect(x + (4 + i) * CELL, y + blade - longer, CELL, longer)
	})
}

/** How far the glow round a hat sat waiting reaches out past it, all round. */
export const HAT_GLOW_OUT = 10

/**
 * The glow round a hat sat waiting, so it's plain it's there to have, in a
 * Draw Hook, round a hat `width` by `height`: painted once, and kept.
 */
export function paintHatGlow(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
) {
	const w = width + HAT_GLOW_OUT * 2
	const h = height + HAT_GLOW_OUT * 2
	const glow = cachedArt(`hat-glow:${w}x${h}`, w, h, (art) => {
		// An ellipse out to the middle of each side: a circle, stretched.
		art.translate(w / 2, h / 2)
		art.scale(w / 2, h / 2)
		const fade = art.createRadialGradient(0, 0, 0, 0, 0, 1)
		fade.addColorStop(0, 'rgba(255, 244, 190, 0.55)')
		fade.addColorStop(1, 'rgba(255, 244, 190, 0)')
		art.fillStyle = fade
		art.fillRect(-1, -1, 2, 2)
	})
	ctx.drawImage(glow, -HAT_GLOW_OUT, -HAT_GLOW_OUT, w, h)
}

const styles = {
	stalk: {
		position: 'absolute',
		left: `${3.5 * CELL}px`,
		top: `${-2 * CELL}px`,
		width: `${CELL}px`,
		height: `${2 * CELL}px`,
		background: '#3a3a3a',
	},
	blades: {
		position: 'absolute',
		left: `${-0.5 * CELL}px`,
		top: `${-3 * CELL}px`,
		width: `${9 * CELL}px`,
		height: `${CELL}px`,
		'max-width': 'none',
	},
} satisfies Record<string, JSX.CSSProperties>
