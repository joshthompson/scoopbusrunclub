import { createController, createObjectSignal } from 'scoopjs'
import type { JSX } from 'solid-js'
import { letterArt } from '../courses/kit/pixelArt'
import {
	RUNNER_SCALE,
	STAND_HEIGHT,
	VIEW_HEIGHT,
	VIEW_WIDTH,
} from '../game/constants'
import { FIKA_SIZE } from '../game/fika'
import { type Racer, type World, bodyHeight } from '../game/world'
import { ARENA_LEFT } from '../minigames/arena'
import {
	BLAST_TICKS,
	FUSE_TICKS,
	GANTRY_SPOTS,
	HAMMER_ARC,
	HAMMER_ARM,
	HP_MAX,
	ITEM_BLINKS,
	ITEM_LIES,
	LIGHT_TALL,
	LIGHT_WIDE,
	RIG,
	RIG_DEEP,
	ROPE_HEIGHTS,
	ROPE_LEFT,
	ROPE_MOST,
	ROPE_RIGHT,
	type SlamItem,
	type SlamLight,
	TOP_ROPE,
	hammerSwing,
	slamOf,
} from '../minigames/scoopSlam'
import { EXPLOSION_FRAMES, EXPLOSION_SIZE } from './art/bombHeads'
import { fikaPicture } from './art/fika'
import { cachedArt } from './canvasArt'
import { paintText, textWide } from './lollapascoopza'
import { paintPicture } from './paint/picture'

/**
 * Scoop Slam, drawn: a wrestling ring under the lights in a dark arena.
 * Behind it, the crowd, rows and rows of them, only their silhouettes
 * against the dark, bluer and paler the nearer the ring, bobbing about,
 * arms up, cameras flashing, going wild at the big hits; spotlights
 * coming down onto the ring through the haze; steel gantries either side
 * and over the middle, the lighting rig hung right across above them on
 * chains, its loose lights shaking, falling and smashing. The ring's mat,
 * its posts and turnbuckles, and its ropes, red, white and blue, bowing
 * out under whoever's pushing into them. Over everyone: their HP bars,
 * the hammer hats swinging and the metal helmets, stars round the heads
 * of the KO'd, what's been thrown in, the bombs going off, and El
 * Pingüino, sliding across in his mask and cape.
 */

/** A pixel, as everything's drawn: 2 px. */
const CELL = 2
const snap = (n: number) => Math.round(n / CELL) * CELL

/** A number 0 to 1 from `n`, the same every time. */
const hash = (n: number) => {
	let x = Math.imul(n ^ 0x2545f491, 0x9e3779b1)
	x = Math.imul(x ^ (x >>> 15), 0x85ebca6b)
	return ((x ^ (x >>> 13)) >>> 0) / 4294967296
}
/** `hex` see-through, `alpha` of it: for air, light and haze, only. */
const glow = (hex: string, alpha: number) =>
	`${hex}${Math.round(Math.max(0, Math.min(1, alpha)) * 255)
		.toString(16)
		.padStart(2, '0')}`

// --- Its colours ------------------------------------------------------------

/** The dark, from the roof down to the ringside. */
const DARK = ['#03050c', '#040710', '#050914', '#060b18', '#070d1c', '#081020']
/** The crowd's rows, furthest first: darker the further back. */
const CROWD = ['#081024', '#0b1630', '#0f1d3d', '#14264c', '#1a305c', '#213a6e']
/** The near rows' heads, caught by the ring's lights along their tops. */
const CROWD_RIM = [
	'#0d1a36',
	'#11203f',
	'#16294f',
	'#1c3360',
	'#243f72',
	'#2e4c86',
]
/** The front row, right at the ringside, under the screen: the palest. */
const FRONT_ROW = '#2a4682'
const FRONT_RIM = '#3a5ea6'
const EXIT = '#2fd07a'
const BEAM = '#cfe0ff'
const STEEL_LIT = '#cfd5e2'
const STEEL = '#a3abbd'
const STEEL_SHADE = '#7a8296'
const STEEL_DARK = '#4d566e'
const CHAIN = '#4a5064'
const CHAIN_DARK = '#30344a'
const DECK_LIT = '#c3cad8'
const DECK = '#9aa3b8'
const DECK_FACE = '#4d566e'
const DECK_RIVET = '#7c859c'
const DECK_UNDER = '#262b3a'
const STRIPE_YELLOW = '#f2c230'
const STRIPE_BLACK = '#1d1d24'
const LEG = '#3a4157'
const LEG_LIT = '#5a627a'
const BRACE = '#2c3246'
const MAT = '#aab4ca'
const MAT_LIT = '#c6cee0'
const MAT_EDGE = '#8e98b0'
const MAT_OUT = '#7f89a2'
const MAT_FRONT = '#6a7490'
const SKIRT = '#151d3e'
const SKIRT_TRIM = '#d8343a'
const SKIRT_TRIM_SHADE = '#9c2228'
const SKIRT_TEXT = '#e8ecf6'
const POST = '#9aa2b4'
const POST_LIT = '#d0d6e2'
const POST_SHADE = '#5c6478'
/** The ropes, bottom to top: blue, white, red; and each's shade, under it. */
const ROPES = ['#2f5fd0', '#e8e8f0', '#d8343a']
const ROPE_SHADES = ['#1f3f8e', '#a8acbc', '#9c2228']
/** The turnbuckles' pads, each in its rope's colour. */
const LAMP_CAN = '#23262f'
const LAMP_CAN_LIT = '#3a3e4a'
const LAMP_LENS = '#ffe9a0'
const LAMP_GLOW = '#fff2c4'
const SPARK = ['#ffffff', '#ffe066', '#ffb040']
const HP_BACK = '#10121c'
const HP_GOOD = '#5fd35f'
const HP_LOW = '#f2c230'
const HP_DIRE = '#e8423f'
const STAR = '#ffd23c'
const WOOD_LIT = '#d89a52'
const WOOD = '#b5793a'
const WOOD_SHADE = '#7e5024'
const HANDLE = '#8a5a2c'
const BAND = '#9aa0ac'
const HEADBAND = '#d8343a'
const HELMET_LIT = '#e6ebf2'
const HELMET = '#b4bcc8'
const HELMET_SHADE = '#8a93a2'
const HELMET_RIM = '#5e6676'
const RIVET = '#cfd5de'
const BOMB = '#1d1d24'
const BOMB_LIT = '#4a4a5a'
const BOMB_HOT = '#c8323a'
const FUSE = '#8a6440'

// --- Where everything is, across the screen and down it ---------------------

/** The mat's back edge, where the players stand on it, its front edge, and the bottom of the screen. */
const BACK = 466
const FRONT = 504
/** The posts: the front ones either side, and the back ones, a little in, further off. */
const FRONT_POSTS = [ROPE_LEFT - ARENA_LEFT - 8, ROPE_RIGHT - ARENA_LEFT + 8]
const BACK_POSTS = [ROPE_LEFT - ARENA_LEFT + 10, ROPE_RIGHT - ARENA_LEFT - 10]
/** How tall the posts stand over the mat. */
const POST_TALL = TOP_ROPE + 16
/** The crowd's rows, furthest first: the tops of their heads, how big each head is in cells, and how far apart they sit. */
const ROWS = [
	{ y: 168, head: 4, apart: 20 },
	{ y: 218, head: 4, apart: 22 },
	{ y: 270, head: 5, apart: 25 },
	{ y: 322, head: 5, apart: 27 },
	{ y: 374, head: 6, apart: 31 },
	{ y: 428, head: 7, apart: 35 },
]
/** Where the rig hangs from the roof, on chains; and its fixed lamps, under it. */
const CHAINS = [150, 480, 810]
const LAMPS = [220, 300, 400, 560, 660, 740]
/** The spotlights: from up in the roof, onto the ring. */
const SPOTS = [
	{ from: 230, to: 360 },
	{ from: 730, to: 600 },
]
/** How long the crowd's wild for after a big hit or someone going out. */
const ROAR_TICKS = 150
/** How long a hit's burst shows, and how long a power-up blinks before it's off. */
const BURST_TICKS = 9
const POWER_BLINKS = 90

/**
 * El Pingüino: a penguin tobogganing on his belly, facing right, in a pink
 * lucha libre mask, its eyes ringed in yellow, and a red cape flying out
 * behind him; two frames of it flapping. 22 by 8 cells.
 */
const PENGUIN_COLOURS = {
	k: '#3a4656',
	K: '#1d2530',
	W: '#f4f8fb',
	O: '#f29a2e',
	P: '#ff4fa0',
	p: '#c8327a',
	Y: '#ffd23c',
	E: '#ffffff',
	I: '#1d1d1d',
	R: '#d8343a',
	r: '#9c2228',
}
const PENGUIN_BODY = [
	'.....KKKKKKKKKKKPPPPO.',
	'....KKKKKKKKKKKKKKpK..',
	'...KKWWWWWWWWWWWWWK...',
	'....WWWWWWWWWWWWWW....',
	'.OO......KK...........',
]
const EL_PINGUINO = [
	letterArt(
		[
			'RRr.............pPPP..',
			'.RRRRrrrRRRRRRrkPPYYP.',
			'...rRRkkKKKKKKKPYEIYOO',
			...PENGUIN_BODY,
		],
		PENGUIN_COLOURS,
	),
	letterArt(
		[
			'................pPPP..',
			'RRr.RRRRRRRRRRrkPPYYP.',
			'.RRrrRkkKKKKKKKPYEIYOO',
			...PENGUIN_BODY,
		],
		PENGUIN_COLOURS,
	),
]
const PENGUIN_WIDE = 22 * CELL
const PENGUIN_TALL = 8 * CELL

/** A line of cells from one point to another. */
function cellLine(
	ctx: CanvasRenderingContext2D,
	x0: number,
	y0: number,
	x1: number,
	y1: number,
	colour: string,
	thick = CELL,
) {
	ctx.fillStyle = colour
	const steps = Math.max(
		1,
		Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / CELL),
	)
	for (let i = 0; i <= steps; i++) {
		const u = i / steps
		ctx.fillRect(
			snap(x0 + (x1 - x0) * u),
			snap(y0 + (y1 - y0) * u),
			thick,
			thick,
		)
	}
}

/** A stepped disc, `r` px round, its middle at `x`, `y`. */
function disc(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	r: number,
	colour: string,
) {
	ctx.fillStyle = colour
	for (let row = -r; row < r; row += CELL) {
		const half = snap(Math.sqrt(Math.max(0, r * r - (row + CELL / 2) ** 2)))
		if (half > 0) ctx.fillRect(snap(x) - half, snap(y) + row, half * 2, CELL)
	}
}

/** One picture over the whole arena, `type` saying what it's in front of. */
function layer(
	world: World,
	id: string,
	type: string,
	paint: (
		ctx: CanvasRenderingContext2D,
		image: Parameters<typeof paintPicture>[1],
	) => void,
) {
	return createController({
		init: () => ({
			id,
			type,
			...createObjectSignal(ARENA_LEFT, 'x'),
			...createObjectSignal(0, 'y'),
			...createObjectSignal({} as JSX.CSSProperties, 'style'),
			width: () => VIEW_WIDTH,
			height: () => VIEW_HEIGHT,
		}),
		draw({ ctx, image }) {
			// Read the tick, so it's painted again every one.
			world.ticks()
			paint(ctx, image)
		},
	})
}

// --- The still parts, painted once ----------------------------------------------

/** The dark arena behind the crowd: the roof, its upper tier's rail, its exit signs. */
function paintDark(ctx: CanvasRenderingContext2D) {
	const band = Math.ceil(BACK / DARK.length / 4) * 4
	DARK.forEach((colour, i) => {
		ctx.fillStyle = colour
		ctx.fillRect(0, i * band, VIEW_WIDTH, band)
	})
	ctx.fillStyle = DARK[DARK.length - 1]
	ctx.fillRect(0, DARK.length * band, VIEW_WIDTH, VIEW_HEIGHT)
	// The upper tier's rail, faint, across the back.
	ctx.fillStyle = '#0c1430'
	ctx.fillRect(0, 150, VIEW_WIDTH, CELL)
	// Exit signs, glowing green in the dark, up in the corners.
	for (const x of [56, 872]) {
		ctx.fillStyle = glow(EXIT, 0.18)
		ctx.fillRect(x - 6, 116, 44, 18)
		ctx.fillStyle = '#0d3a22'
		ctx.fillRect(x - 2, 120, 36, 10)
		paintText(ctx, 'EXIT', x, 122, 1, EXIT)
	}
}

/** A gantry's steel deck, `width` wide, its top at `top`, and its legs down to the mat. */
function paintGantry(
	ctx: CanvasRenderingContext2D,
	from: number,
	width: number,
	top: number,
	legsTo: number,
) {
	const deep = 14
	// Its legs, down to the mat, braced crossways between them.
	const legs =
		width > 200
			? [from + 8, from + width / 2 - 2, from + width - 12]
			: [from + 8, from + width - 12]
	for (let i = 0; i + 1 < legs.length; i++) {
		const a = legs[i] + CELL
		const b = legs[i + 1]
		for (let y = top + deep; y + 40 <= legsTo; y += 40) {
			cellLine(ctx, a, y, b, y + 40, BRACE)
			cellLine(ctx, b, y, a, y + 40, BRACE)
		}
	}
	for (const x of legs) {
		ctx.fillStyle = LEG
		ctx.fillRect(snap(x), top + deep, CELL * 2, legsTo - top - deep)
		ctx.fillStyle = LEG_LIT
		ctx.fillRect(snap(x), top + deep, CELL, legsTo - top - deep)
	}
	// Its deck: lit along the top, its face riveted, striped along the front edge, dark under.
	ctx.fillStyle = DECK_LIT
	ctx.fillRect(from, top, width, CELL)
	ctx.fillStyle = DECK
	ctx.fillRect(from, top + CELL, width, CELL)
	ctx.fillStyle = DECK_FACE
	ctx.fillRect(from, top + CELL * 2, width, deep - CELL * 4)
	for (let x = from + 6; x < from + width - 4; x += 12) {
		ctx.fillStyle = DECK_RIVET
		ctx.fillRect(x, top + CELL * 3, CELL, CELL)
	}
	for (let x = from; x < from + width; x += CELL * 4) {
		ctx.fillStyle = (x - from) % (CELL * 8) ? STRIPE_BLACK : STRIPE_YELLOW
		ctx.fillRect(
			x,
			top + deep - CELL * 2,
			Math.min(CELL * 4, from + width - x),
			CELL,
		)
	}
	ctx.fillStyle = DECK_UNDER
	ctx.fillRect(from, top + deep - CELL, width, CELL)
}

/** The lighting rig: a truss, top and bottom chords zigzagged between, hung on chains from the roof, its fixed lamps under it. */
function paintRig(ctx: CanvasRenderingContext2D, top: number) {
	const g = GANTRY_SPOTS[RIG]
	const from = g.from
	const to = g.from + g.width
	const bottom = top + RIG_DEEP
	// Its chains, up into the dark.
	for (const x of CHAINS)
		for (let y = 0; y < top; y += CELL * 2) {
			ctx.fillStyle = (y / (CELL * 2)) % 2 ? CHAIN_DARK : CHAIN
			ctx.fillRect(x, y, CELL, CELL * 2)
		}
	// Zigzags between the chords.
	for (let x = from; x + 20 <= to; x += 20) {
		cellLine(ctx, x, top + CELL * 2, x + 10, bottom - CELL * 2, STEEL_SHADE)
		cellLine(
			ctx,
			x + 10,
			bottom - CELL * 2,
			x + 20,
			top + CELL * 2,
			STEEL_SHADE,
		)
	}
	for (const y of [top, bottom - CELL * 2]) {
		ctx.fillStyle = STEEL
		ctx.fillRect(from, y, to - from, CELL * 2)
		ctx.fillStyle = y === top ? STEEL_LIT : STEEL_DARK
		ctx.fillRect(from, y + (y === top ? 0 : CELL), to - from, CELL)
	}
	for (const x of [from, to - CELL * 2]) {
		ctx.fillStyle = STEEL
		ctx.fillRect(x, top, CELL * 2, RIG_DEEP)
	}
	// The fixed lamps under it, lit, and their glow.
	for (const x of LAMPS) {
		ctx.fillStyle = LAMP_CAN
		ctx.fillRect(x - 4, bottom, 10, 10)
		ctx.fillStyle = LAMP_CAN_LIT
		ctx.fillRect(x - 4, bottom, CELL, 10)
		ctx.fillStyle = LAMP_LENS
		ctx.fillRect(x - 2, bottom + 10, 6, CELL)
		ctx.fillStyle = glow(LAMP_GLOW, 0.25)
		ctx.fillRect(x - 6, bottom + 12, 14, 4)
	}
}

/** The mat and everything on it that stays where it is: the gantries, the rig, the back ropes and posts, the apron's skirt. */
function paintRing(ctx: CanvasRenderingContext2D, mat: number) {
	// The mat, from its back edge to its front, lit in the middle under the
	// spotlights, outside the ropes darker: the apron.
	ctx.fillStyle = MAT
	ctx.fillRect(0, BACK, VIEW_WIDTH, FRONT - BACK)
	ctx.fillStyle = MAT_EDGE
	ctx.fillRect(0, BACK, VIEW_WIDTH, CELL)
	for (let y = BACK + CELL * 2; y < FRONT - CELL * 2; y += CELL) {
		const v = (y - (BACK + FRONT) / 2) / ((FRONT - BACK) / 2)
		const half = snap(250 * Math.sqrt(Math.max(0, 1 - v * v)))
		ctx.fillStyle = MAT_LIT
		ctx.fillRect(VIEW_WIDTH / 2 - half, y, half * 2, CELL)
	}
	const left = ROPE_LEFT - ARENA_LEFT
	const right = ROPE_RIGHT - ARENA_LEFT
	ctx.fillStyle = MAT_OUT
	ctx.fillRect(0, BACK, left - 6, FRONT - BACK)
	ctx.fillRect(right + 6, BACK, VIEW_WIDTH - right - 6, FRONT - BACK)
	ctx.fillStyle = MAT_FRONT
	ctx.fillRect(0, FRONT - CELL * 2, VIEW_WIDTH, CELL * 2)

	// The gantries: the high middle one first, its legs behind the low ones'.
	for (const i of [2, 0, 1]) {
		const g = GANTRY_SPOTS[i]
		paintGantry(ctx, g.from, g.width, mat - g.height, mat)
	}
	paintRig(ctx, mat - GANTRY_SPOTS[RIG].height)

	// The back posts, and the back ropes between them.
	for (const x of BACK_POSTS) {
		ctx.fillStyle = POST
		ctx.fillRect(x - CELL, BACK - POST_TALL, CELL * 2, POST_TALL)
		ctx.fillStyle = POST_SHADE
		ctx.fillRect(x, BACK - POST_TALL, CELL, POST_TALL)
	}
	ROPE_HEIGHTS.forEach((h, i) => {
		const y = BACK - h
		ctx.fillStyle = ROPES[i]
		ctx.fillRect(BACK_POSTS[0], y, BACK_POSTS[1] - BACK_POSTS[0], CELL)
		ctx.fillStyle = ROPE_SHADES[i]
		ctx.fillRect(BACK_POSTS[0], y + CELL, BACK_POSTS[1] - BACK_POSTS[0], CELL)
		for (const x of BACK_POSTS) {
			ctx.fillStyle = ROPES[i]
			ctx.fillRect(x - CELL * 2, y - CELL, CELL * 4, CELL * 3)
		}
	})

	// The apron's skirt, under the mat's front edge, the show's name on it.
	ctx.fillStyle = SKIRT_TRIM
	ctx.fillRect(0, FRONT, VIEW_WIDTH, CELL)
	ctx.fillStyle = SKIRT_TRIM_SHADE
	ctx.fillRect(0, FRONT + CELL, VIEW_WIDTH, CELL)
	ctx.fillStyle = SKIRT
	ctx.fillRect(0, FRONT + CELL * 2, VIEW_WIDTH, VIEW_HEIGHT - FRONT)
	const name = 'SCOOP SLAM'
	paintText(
		ctx,
		name,
		snap(VIEW_WIDTH / 2 - textWide(name, CELL) / 2),
		FRONT + 8,
		CELL,
		SKIRT_TEXT,
	)
	for (const x of [VIEW_WIDTH / 2 - 92, VIEW_WIDTH / 2 + 84])
		paintStar(ctx, x, FRONT + 14, SKIRT_TRIM)
}

/** A little star, five cells across, its middle at `x`, `y`. */
function paintStar(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	colour: string,
) {
	ctx.fillStyle = colour
	const sx = snap(x)
	const sy = snap(y)
	ctx.fillRect(sx - CELL * 2, sy, CELL * 5, CELL)
	ctx.fillRect(sx, sy - CELL * 2, CELL, CELL * 5)
	ctx.fillRect(sx - CELL, sy - CELL, CELL * 3, CELL * 3)
}

// --- Things, as they're drawn now ---------------------------------------------

/** A loose light, `x` its middle and `y` its top: hanging lit, shaking loose, or falling. */
function paintLight(
	ctx: CanvasRenderingContext2D,
	light: SlamLight,
	race: number,
	ticks: number,
) {
	const shaking = light.state === 'shaking'
	const shake = shaking ? (Math.floor(ticks / 2) % 2 ? CELL : -CELL) : 0
	const x = snap(light.x - ARENA_LEFT + shake)
	const y = snap(light.y)
	const half = LIGHT_WIDE / 2
	// Its yoke, up to the truss.
	ctx.fillStyle = STEEL_SHADE
	ctx.fillRect(x - half, y, CELL, 8)
	ctx.fillRect(x + half - CELL, y, CELL, 8)
	ctx.fillRect(x - half, y, LIGHT_WIDE, CELL)
	// Its can, and its lens, lit, hanging; out, falling.
	ctx.fillStyle = LAMP_CAN
	ctx.fillRect(x - half + 4, y + 4, LIGHT_WIDE - 8, LIGHT_TALL - 8)
	ctx.fillStyle = LAMP_CAN_LIT
	ctx.fillRect(x - half + 4, y + 4, CELL, LIGHT_TALL - 8)
	const lit = light.state !== 'falling'
	ctx.fillStyle = lit ? LAMP_LENS : '#6a6250'
	ctx.fillRect(x - half + 6, y + LIGHT_TALL - 4, LIGHT_WIDE - 12, CELL * 2)
	if (lit) {
		ctx.fillStyle = glow(LAMP_GLOW, 0.22)
		ctx.fillRect(x - half + 2, y + LIGHT_TALL, LIGHT_WIDE - 4, 6)
	}
	// Shaking loose: sparks off its yoke, flickering.
	if (shaking) {
		const since = race - light.since
		for (let i = 0; i < 4; i++) {
			const t = (since + i * 5) % 14
			const side = i % 2 ? 1 : -1
			ctx.fillStyle = SPARK[(i + Math.floor(ticks / 3)) % SPARK.length]
			ctx.fillRect(
				snap(x + side * (half + t * 1.2)),
				snap(y + 2 + t * 1.4 + 0.1 * t * t),
				CELL,
				CELL,
			)
		}
	}
}

/** A light that's fallen and smashed, lying on its side where it landed, glass all round it, smoking a while. */
function paintSmashed(
	ctx: CanvasRenderingContext2D,
	light: SlamLight,
	since: number,
) {
	const x = snap(light.x - ARENA_LEFT)
	const floor = snap(light.y + LIGHT_TALL)
	ctx.fillStyle = LAMP_CAN
	ctx.fillRect(x - 12, floor - 12, 22, 12)
	ctx.fillStyle = LAMP_CAN_LIT
	ctx.fillRect(x - 12, floor - 12, 22, CELL)
	ctx.fillStyle = STEEL_SHADE
	ctx.fillRect(x + 10, floor - 14, CELL, 14)
	// Its lens, cracked.
	ctx.fillStyle = '#8a8268'
	ctx.fillRect(x - 16, floor - 10, 4, 8)
	ctx.fillStyle = '#d8d2b8'
	for (let i = 0; i < 7; i++)
		ctx.fillRect(
			snap(x - 30 + hash(i + light.x) * 60),
			floor - CELL,
			CELL,
			CELL,
		)
	if (since < 80) {
		for (let i = 0; i < 3; i++) {
			const t = ((since + i * 20) % 60) / 60
			const size = snap(4 + t * 8)
			ctx.fillStyle = `rgba(150, 156, 170, ${(0.6 * (1 - t) * (1 - since / 80)).toFixed(3)})`
			ctx.fillRect(
				snap(x - 4 + (i - 1) * 6) - size / 2,
				snap(floor - 14 - t * 30),
				size,
				size,
			)
		}
	}
}

/** A hammer's head: wood, banded with steel, lit along its top; long across, or up and down, whichever way its handle's nearer. */
function paintMallet(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	across: boolean,
) {
	const wide = across ? 20 : 14
	const tall = across ? 14 : 20
	const left = snap(x - wide / 2)
	const top = snap(y - tall / 2)
	ctx.fillStyle = WOOD
	ctx.fillRect(left, top, wide, tall)
	ctx.fillStyle = WOOD_LIT
	ctx.fillRect(left, top, wide, CELL)
	ctx.fillStyle = WOOD_SHADE
	ctx.fillRect(left, top + tall - CELL, wide, CELL)
	ctx.fillStyle = BAND
	if (across) {
		ctx.fillRect(left + CELL, top, CELL, tall)
		ctx.fillRect(left + wide - CELL * 2, top, CELL, tall)
	} else {
		ctx.fillRect(left, top + CELL, wide, CELL)
		ctx.fillRect(left, top + tall - CELL * 2, wide, CELL)
	}
}

/** The metal helmet, a steel dome, its middle at `x`, its rim at `y`, a glint going round it. */
function paintHelmet(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	ticks: number,
) {
	const rows = [6, 10, 12, 12, 12]
	const sx = snap(x)
	rows.forEach((cells, i) => {
		ctx.fillStyle = i === 0 ? HELMET_LIT : i < 3 ? HELMET : HELMET_SHADE
		ctx.fillRect(
			sx - (cells * CELL) / 2,
			snap(y) - (rows.length - i) * CELL,
			cells * CELL,
			CELL,
		)
	})
	ctx.fillStyle = HELMET_RIM
	ctx.fillRect(sx - 14, snap(y), 28, CELL * 2)
	ctx.fillStyle = RIVET
	for (const dx of [-10, -2, 6]) ctx.fillRect(sx + dx, snap(y), CELL, CELL)
	// A glint, going across it now and then.
	const g = ticks % 80
	if (g < 12) {
		ctx.fillStyle = '#ffffff'
		ctx.fillRect(sx - 10 + snap(g * 1.6), snap(y) - CELL * 4, CELL, CELL * 2)
	}
}

/** A bomb, its bottom at `y`: black, a glint on it, its fuse lit, sparking; red-hot, flashing, nearly gone. */
function paintBomb(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	item: SlamItem,
	race: number,
	ticks: number,
) {
	const left =
		item.landedAt < 0 ? FUSE_TICKS : FUSE_TICKS - (race - item.landedAt)
	const hot = left < 60 && Math.floor(ticks / (left < 30 ? 2 : 4)) % 2 === 0
	disc(ctx, x, y - 9, 9, hot ? BOMB_HOT : BOMB)
	ctx.fillStyle = BOMB_LIT
	ctx.fillRect(snap(x) - 6, snap(y) - 14, CELL * 2, CELL)
	ctx.fillRect(snap(x) - 6, snap(y) - 12, CELL, CELL)
	// Its cap and fuse.
	ctx.fillStyle = STEEL_SHADE
	ctx.fillRect(snap(x) - 2, snap(y) - 20, CELL * 3, CELL * 2)
	cellLine(ctx, x + 2, y - 20, x + 6, y - 26, FUSE)
	ctx.fillStyle = SPARK[Math.floor(ticks / 2) % SPARK.length]
	const big = Math.floor(ticks / 3) % 2 === 0
	ctx.fillRect(
		snap(x + 6) - (big ? CELL : 0),
		snap(y - 28) - (big ? CELL : 0),
		big ? CELL * 3 : CELL,
		big ? CELL * 3 : CELL,
	)
}

/** Something thrown in, its bottom middle at `x`, `y` (the screen's). */
function paintItem(
	ctx: CanvasRenderingContext2D,
	image: Parameters<typeof paintPicture>[1],
	item: SlamItem,
	race: number,
	ticks: number,
) {
	// About to go: blinking.
	if (item.kind !== 'bomb' && item.landedAt >= 0) {
		const left = ITEM_LIES - (race - item.landedAt)
		if (left < ITEM_BLINKS && Math.floor(ticks / 5) % 2 === 0) return
	}
	const x = snap(item.x - ARENA_LEFT)
	const y = snap(item.y)
	switch (item.kind) {
		case 'fika': {
			const { width, height } = FIKA_SIZE.kanelbulle
			paintPicture(
				ctx,
				image,
				fikaPicture('kanelbulle'),
				x - width / 2,
				y - height,
				width,
				height,
			)
			break
		}
		case 'hammer':
			// Lying on its side, its handle out to the right.
			ctx.fillStyle = HANDLE
			ctx.fillRect(x - 2, y - 8, 18, CELL * 2)
			paintMallet(ctx, x - 8, y - 10, false)
			break
		case 'helmet':
			paintHelmet(ctx, x, y - CELL * 2, ticks)
			break
		case 'bomb':
			paintBomb(ctx, x, y, item, race, ticks)
			break
	}
	// A twinkle over the good things, to catch the eye.
	if (
		item.kind !== 'bomb' &&
		item.landedAt >= 0 &&
		(ticks + item.id * 13) % 40 < 6
	)
		paintStar(ctx, x + 10, y - 24, '#ffffff')
}

/** A burst of a hit, at `x`, `y`: lines flying out, white then yellow, growing then gone. */
function paintBurst(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	since: number,
) {
	const reach = 4 + since * 2
	const colour = since < 3 ? '#ffffff' : STAR
	for (const [dx, dy] of [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1],
		[0.7, 0.7],
		[-0.7, 0.7],
		[0.7, -0.7],
		[-0.7, -0.7],
	])
		cellLine(
			ctx,
			x + dx * reach,
			y + dy * reach,
			x + dx * (reach + 6),
			y + dy * (reach + 6),
			colour,
		)
}

/** How far the screen's shaken sideways: a bomb gone off, or a light smashed, just now. */
export function slamShake(world: World) {
	const show = slamOf(world)
	if (!show) return 0
	const race = world.raceTicks()
	let since = Number.POSITIVE_INFINITY
	for (const b of show.blasts) since = Math.min(since, race - b.at)
	for (const l of show.lights)
		if (l.state === 'smashed') since = Math.min(since, race - l.since)
	if (since < 0 || since > 14) return 0
	return Math.round(Math.sin(since * 2.1) * 6 * (1 - since / 14))
}

export function createScoopSlam(world: World) {
	const show = slamOf(world)
	if (!show) return []
	const { mat } = show
	const local = (x: number) => x - ARENA_LEFT
	/** How wild the crowd is, 0 to 1: a big hit just now, or someone gone out. */
	const roar = () => {
		const since = world.raceTicks() - show.roarAt
		const won = world.order() ? 0.7 : 0
		return Math.max(
			won,
			since >= 0 && since < ROAR_TICKS ? 1 - since / ROAR_TICKS : 0,
		)
	}
	/** The top of `racer`'s head, as they're stood or ducked. */
	const headTop = (racer: Racer) =>
		racer.body.feetY -
		racer.runner.sprite.height *
			RUNNER_SCALE *
			(bodyHeight(racer.body) / STAND_HEIGHT)

	/** The crowd, row by row, furthest first: heads and shoulders, arms up, bobbing; wilder for a big hit. */
	function paintCrowd(ctx: CanvasRenderingContext2D) {
		const ticks = world.ticks()
		const wild = roar()
		ROWS.forEach((row, r) => {
			const head = row.head * CELL
			/** How far down their shoulders go before they're one with the row. */
			const shoulders = row.y + head * 2 + CELL * 2
			ctx.fillStyle = CROWD[r]
			ctx.fillRect(0, shoulders, VIEW_WIDTH, VIEW_HEIGHT)
			for (
				let i = 0, x = -((r * 7) % row.apart);
				x < VIEW_WIDTH + row.apart;
				i++, x += row.apart
			) {
				const seed = r * 1000 + i
				const phase = hash(seed)
				const lively = hash(seed + 7)
				const speed = 0.06 + 0.05 * lively + wild * 0.12
				const amp = 1 + Math.round(wild * 3 * lively)
				const bob = snap(
					Math.max(0, Math.sin(ticks * speed + phase * 6.3)) * amp * CELL,
				)
				// Two sat close now and then, a gap after.
				const hx = snap(x + (hash(seed + 3) - 0.5) * row.apart * 0.35)
				const hy = row.y - bob
				const wide = snap(head * 1.8)
				const left = hx + head / 2 - wide / 2
				ctx.fillStyle = CROWD[r]
				// Shoulders, rounded off at the top, down into the row.
				ctx.fillRect(left + CELL, hy + head + CELL, wide - CELL * 2, CELL)
				ctx.fillRect(left, hy + head + CELL * 2, wide, shoulders - hy - head)
				// Arms up: some always, more for a big hit, waving.
				if (lively > 0.75 - wild * 0.55) {
					const wave =
						Math.sin(ticks * (0.1 + lively * 0.08) + phase * 9) > 0 ? CELL : 0
					const arm = head + head / 2
					const top = hy + head + CELL * 2 - arm
					ctx.fillRect(left - wave, top, CELL, arm)
					ctx.fillRect(left + wide - CELL + wave, top, CELL, arm)
					// Fists.
					ctx.fillRect(left - wave - CELL, top - CELL, CELL * 2, CELL)
					ctx.fillRect(left + wide - CELL + wave, top - CELL, CELL * 2, CELL)
				}
				// Head, its corners off, caught along its top by the ring's lights,
				// and the shoulders too.
				ctx.fillRect(hx, hy, head, head)
				ctx.fillRect(hx - CELL, hy + CELL, head + CELL * 2, head - CELL * 2)
				ctx.fillStyle = CROWD_RIM[r]
				ctx.fillRect(hx, hy, head, CELL)
				ctx.fillRect(left + CELL, hy + head + CELL, wide - CELL * 2, CELL)
			}
		})
		// Cameras flashing, here and there; lots for a big hit.
		for (let k = 0; k < 4 + Math.round(wild * 8); k++) {
			const window = Math.floor(ticks / 8)
			const seed = window * 31 + k
			if (hash(seed) > 0.3 + wild * 0.5 || ticks % 8 > 2) continue
			const fx = snap(hash(seed + 1) * VIEW_WIDTH)
			const fy = snap(ROWS[0].y + hash(seed + 2) * (BACK - ROWS[0].y - 20))
			ctx.fillStyle = glow('#ffffff', 0.3)
			ctx.fillRect(fx - 4, fy - 4, 10, 10)
			ctx.fillStyle = '#ffffff'
			ctx.fillRect(fx, fy, CELL, CELL)
		}
	}

	/** The spotlights, coming down out of the roof onto the ring, swaying a little. */
	function paintBeams(ctx: CanvasRenderingContext2D) {
		const ticks = world.ticks()
		SPOTS.forEach((spot, i) => {
			const to = spot.to + Math.sin(ticks / 140 + i * 2) * 60
			for (let y = 0; y < mat; y += 4) {
				const u = y / mat
				const cx = spot.from + (to - spot.from) * u
				const half = 6 + 64 * u
				ctx.fillStyle = glow(BEAM, 0.045 + 0.02 * u)
				ctx.fillRect(snap(cx - half), y, snap(half * 2), 4)
			}
			// Its pool of light on the mat.
			for (let y = BACK + 4; y < FRONT - 4; y += CELL) {
				const v = (y - (BACK + FRONT) / 2) / ((FRONT - BACK) / 2)
				const half = snap(74 * Math.sqrt(Math.max(0, 1 - v * v)))
				ctx.fillStyle = glow('#ffffff', 0.12)
				ctx.fillRect(snap(to) - half, y, half * 2, CELL)
			}
		})
	}

	const back = layer(world, 'slam-arena', 'scenery', (ctx) => {
		ctx.drawImage(
			cachedArt('slam-dark', VIEW_WIDTH, VIEW_HEIGHT, paintDark),
			0,
			0,
			VIEW_WIDTH,
			VIEW_HEIGHT,
		)
		paintCrowd(ctx)
		ctx.drawImage(
			cachedArt(`slam-ring:${mat}`, VIEW_WIDTH, VIEW_HEIGHT, (c) =>
				paintRing(c, mat),
			),
			0,
			0,
			VIEW_WIDTH,
			VIEW_HEIGHT,
		)
		paintBeams(ctx)
		const race = world.raceTicks()
		for (const light of show.lights)
			if (light.state === 'hanging' || light.state === 'shaking')
				paintLight(ctx, light, race, world.ticks())
	})

	// On the floor, behind everyone: what's been thrown in, and smashed lights.
	const floor = layer(world, 'slam-floor', 'boost', (ctx, image) => {
		const race = world.raceTicks()
		const ticks = world.ticks()
		for (const light of show.lights)
			if (light.state === 'smashed')
				paintSmashed(ctx, light, race - light.since)
		for (const item of show.items) paintItem(ctx, image, item, race, ticks)
	})

	// Over everyone: their hats, HP bars and stars, the falling lights, El Pingüino, the blasts.
	const over = layer(world, 'slam-over', 'furby', (ctx, image) => {
		const race = world.raceTicks()
		const ticks = world.ticks()
		for (const racer of show.racers) {
			const was = show.wrestlers.get(racer.id)
			if (!was) continue
			const b = racer.body
			const x = local(b.x)
			const top = headTop(racer)
			if (was.outAt >= 0) {
				// Stars, going round over where their head's lying.
				const hx = x - b.facing * 18
				for (let k = 0; k < 3; k++) {
					const a = ticks * 0.12 + (k * Math.PI * 2) / 3
					paintStar(
						ctx,
						hx + Math.cos(a) * 14,
						b.feetY - 22 + Math.sin(a) * 4,
						STAR,
					)
				}
				continue
			}
			// The hat they've got on, blinking as it's about to come off.
			const left = was.powerTill - race
			const showing =
				was.power &&
				left > 0 &&
				(left > POWER_BLINKS || Math.floor(ticks / 5) % 2 === 0)
			if (showing && was.power === 'helmet') paintHelmet(ctx, x, top + 8, ticks)
			if (showing && was.power === 'hammer') {
				// A headband, a pivot on top, and the hammer swinging over, front to back.
				ctx.fillStyle = HEADBAND
				ctx.fillRect(snap(x) - 12, snap(top) + 4, 24, CELL * 2)
				ctx.fillStyle = BAND
				ctx.fillRect(snap(x) - 2, snap(top) - 2, CELL * 2, CELL * 3)
				const angle =
					(hammerSwing(race - was.powerFrom) * HAMMER_ARC * Math.PI) / 180
				const px = x
				const py = top
				const hx = px + b.facing * Math.sin(angle) * HAMMER_ARM
				const hy = py - Math.cos(angle) * HAMMER_ARM
				cellLine(ctx, px, py, hx, hy, HANDLE)
				paintMallet(ctx, hx, hy, Math.abs(Math.sin(angle)) < 0.7)
			}
			// Their HP bar, over their head: green, then yellow, then red; white, just hurt.
			const barY =
				snap(top) -
				(was.power === 'hammer' && showing
					? 50
					: was.power === 'helmet' && showing
						? 22
						: 14)
			const hurt = race - was.hurtAt < 8 && was.hurtAt >= 0
			ctx.fillStyle = HP_BACK
			ctx.fillRect(snap(x) - 16, barY, 32, CELL * 4)
			const share = was.hp / HP_MAX
			ctx.fillStyle = hurt
				? '#ffffff'
				: share > 0.5
					? HP_GOOD
					: share > 0.25
						? HP_LOW
						: HP_DIRE
			ctx.fillRect(
				snap(x) - 14,
				barY + CELL,
				Math.max(was.hp > 0 ? CELL : 0, snap(28 * share)),
				CELL * 2,
			)
			// Just hurt: a burst off them.
			const since = race - was.hurtAt
			if (was.hurtAt >= 0 && since < BURST_TICKS)
				paintBurst(ctx, x, b.feetY - 30, since)
		}
		for (const light of show.lights)
			if (light.state === 'falling') paintLight(ctx, light, race, ticks)
		const p = show.penguin
		if (p) {
			const frame = EL_PINGUINO[Math.floor(ticks / 6) % EL_PINGUINO.length]
			const x = snap(local(p.x))
			const y = mat - PENGUIN_TALL
			ctx.save()
			ctx.translate(x, y)
			// Facing right, as drawn; turned round, going left.
			if (p.vx < 0) ctx.scale(-1, 1)
			paintPicture(
				ctx,
				image,
				frame,
				-PENGUIN_WIDE / 2,
				0,
				PENGUIN_WIDE,
				PENGUIN_TALL,
			)
			// The dust he kicks up behind him.
			for (let i = 0; i < 4; i++) {
				const t = (ticks + i * 4) % 16
				ctx.fillStyle = `rgba(200, 206, 222, ${(0.6 * (1 - t / 16)).toFixed(3)})`
				ctx.fillRect(
					snap(-PENGUIN_WIDE / 2 - 4 - t * 2),
					snap(PENGUIN_TALL - 4 - t * 0.6 - (i % 2) * 4),
					CELL * 2,
					CELL * 2,
				)
			}
			ctx.restore()
		}
		for (const blast of show.blasts) {
			const since = race - blast.at
			const frame = Math.floor(since / 5)
			if (since < 0 || since >= BLAST_TICKS || frame >= EXPLOSION_FRAMES.length)
				continue
			paintPicture(
				ctx,
				image,
				EXPLOSION_FRAMES[frame],
				snap(local(blast.x) - EXPLOSION_SIZE / 2),
				snap(blast.y - EXPLOSION_SIZE / 2),
				EXPLOSION_SIZE,
				EXPLOSION_SIZE,
			)
		}
	})

	/** How far in a rope's pushed, `side` (-1 left, 1 right), at height `h` over the mat: by whoever's furthest into it there. */
	const pushedIn = (side: number, h: number) => {
		let most = 0
		for (const racer of show.racers) {
			const was = show.wrestlers.get(racer.id)
			if (!was || was.outAt >= 0) continue
			const b = racer.body
			const into = side < 0 ? ROPE_LEFT - b.x : b.x - ROPE_RIGHT
			if (into <= 0) continue
			const y = mat - h
			if (y < headTop(racer) - 4 || y > b.feetY + 2) continue
			most = Math.max(most, Math.min(ROPE_MOST, into))
		}
		return most
	}

	// In front of everyone: the ropes at the ends, bowing out under whoever's
	// in them, the front posts and their turnbuckles, and the front row.
	const front = layer(world, 'slam-front', 'foreground', (ctx) => {
		const ticks = world.ticks()
		;[-1, 1].forEach((side, s) => {
			const backX = BACK_POSTS[s]
			const frontX = FRONT_POSTS[s]
			const playX = local(side < 0 ? ROPE_LEFT : ROPE_RIGHT)
			ROPE_HEIGHTS.forEach((h, i) => {
				const into = pushedIn(side, h)
				const mid = { x: playX + side * into, y: mat - h }
				const ends = [
					{ x: backX, y: BACK - h },
					{ x: frontX, y: FRONT - h },
				]
				for (const end of ends) {
					cellLine(
						ctx,
						end.x,
						end.y + CELL,
						mid.x,
						mid.y + CELL,
						ROPE_SHADES[i],
					)
					cellLine(ctx, end.x, end.y, mid.x, mid.y, ROPES[i])
				}
			})
			// The front post, and a padded turnbuckle on it for each rope.
			ctx.fillStyle = POST
			ctx.fillRect(frontX - CELL * 2, FRONT - POST_TALL, CELL * 4, POST_TALL)
			ctx.fillStyle = POST_LIT
			ctx.fillRect(frontX - CELL * 2, FRONT - POST_TALL, CELL, POST_TALL)
			ctx.fillStyle = POST_SHADE
			ctx.fillRect(frontX + CELL, FRONT - POST_TALL, CELL, POST_TALL)
			ctx.fillStyle = POST_LIT
			ctx.fillRect(
				frontX - CELL * 3,
				FRONT - POST_TALL - CELL,
				CELL * 6,
				CELL * 2,
			)
			ROPE_HEIGHTS.forEach((h, i) => {
				ctx.fillStyle = ROPES[i]
				ctx.fillRect(
					frontX - CELL * 3,
					FRONT - h - CELL * 2,
					CELL * 6,
					CELL * 4,
				)
				ctx.fillStyle = ROPE_SHADES[i]
				ctx.fillRect(frontX - CELL * 3, FRONT - h + CELL, CELL * 6, CELL)
			})
		})
		// The front row, at the ringside, under the bottom of the screen: their
		// heads and arms up over it, palest of all, nearest the lights.
		const wild = roar()
		for (
			let i = 0, x = 14;
			x < VIEW_WIDTH;
			i++, x += 34 + Math.round(hash(i) * 16)
		) {
			const seed = 9000 + i
			const lively = hash(seed)
			const bob = snap(
				Math.max(0, Math.sin(ticks * (0.07 + wild * 0.12) + lively * 6)) *
					(1 + wild * 3) *
					CELL,
			)
			const hy = VIEW_HEIGHT - 12 - bob
			ctx.fillStyle = FRONT_ROW
			ctx.fillRect(x - CELL * 2, hy + 14, 22, 20)
			if (lively > 0.6 - wild * 0.5) {
				const wave = Math.sin(ticks * 0.15 + lively * 9) > 0 ? CELL : 0
				ctx.fillRect(x - CELL * 3 - wave, hy - 8, CELL * 2, 24)
				ctx.fillRect(x + 18 + wave, hy - 8, CELL * 2, 24)
			}
			ctx.fillRect(x, hy, 14, 16)
			ctx.fillRect(x - CELL, hy + CELL, 18, 12)
			ctx.fillStyle = FRONT_RIM
			ctx.fillRect(x, hy, 14, CELL)
		}
	})

	return [back, floor, over, front]
}
