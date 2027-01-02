import type { JSX } from '@solidjs/web'
import {
	type DrawPainting,
	createController,
	createObjectSignal,
} from 'scoopjs'
import { getOwner, onCleanup } from 'solid-js'
import { GROUND_Y, PATH_BACK, RUNNER_SCALE, VERGE } from '../game/constants'
import type { Racer, World } from '../game/world'
import {
	BASKET_HALF,
	BASKET_UP,
	BLINK_TICKS,
	CAP_FLIGHT,
	CAP_SETTLE,
	CHEF,
	CHEF_CHEW,
	CHEF_GONE,
	CHEF_JUMP,
	COOKED_FROM,
	COOK_TICKS,
	EAT_TICKS,
	FIELD_LEFT,
	FIELD_TOP,
	FLY_IN,
	FOOD_KINDS,
	type FeedShow,
	LIE_TICKS,
	MIDDLE,
	MOOD_TICKS,
	NOTHING,
	OVEN_HALF,
	PANTRIES,
	PARTY_FLOOR,
	SEEN_HEIGHT,
	SEEN_WIDTH,
	THINK_TICKS,
	TOP,
	basketsOf,
	chefWorth,
	chefsEaten,
	feedOf,
	groundY,
	ovenX,
	panned,
	wanted,
} from '../minigames/feedMe'
import { hushSpeech, sayLow } from '../speech'
import { FLAME, FOOD_PICTURES, type FoodArt } from './art/feedMe'
import { hatArt } from './art/hats'
import { textCells, textRuns } from './art/memoryDunk'
import { cachedArt } from './canvasArt'
import { headTop } from './heads'
import { cellBatch, seeThrough } from './paint/cellBatch'
import { paintPicture } from './paint/picture'

/** A pixel, as everything's drawn: 2 px; and big things', 4. */
const CELL = 2
const BIG = 4
const snap = (n: number, cell = CELL) => Math.round(n / cell) * cell

/** Each food's picture, by its place in `FOOD_KINDS`. */
const FOOD_ART: FoodArt[] = FOOD_KINDS.map((kind) => FOOD_PICTURES[kind])

/** A number from a place, the same every time. */
const hash = (x: number, y: number) => {
	let h = Math.imul(x * 374761393 + y * 668265263, 1274126177)
	h ^= h >>> 13
	return ((h >>> 0) % 1000) / 1000
}

// --- The mountain -----------------------------------------------------------------
/**
 * A snowy volcano: how far either side of the middle its flanks reach the
 * ground, how high the rim of its crater is over the top of the hill, how
 * far either side of its middle its flat top goes, and how far its crater
 * dips in it.
 */
const MOUNTAIN_HALF = 660
const MOUNTAIN_HIGH = 600
const RIM = 92
const CRATER_DIP = 18
/** Where its rim is, up the world; and where its frozen cap's cut off, under it. */
const RIM_Y = TOP - MOUNTAIN_HIGH
const CAP_LINE = RIM_Y + 124
/** How high its cap's blown, erupting. */
const CAP_UP = 170
/** Volcanic rock, dark and a little warm. */
const ROCK = '#7c777b'
const ROCK_LIT = '#98938f'
const ROCK_SHADE = '#5f5a5f'
const ROCK_DARK = '#48434a'
const NOSE_TIP = '#aaa49f'
const NOSTRIL = '#2a2629'
const SNOW = '#f4f7fa'
const SNOW_SHADE = '#cfdbe6'
/**
 * Its cap: glacier ice, frozen solid, under a crust of snow, bluer the
 * deeper it goes, cracked with crevasses and glinting; shaded down its
 * right, icicles hung off it.
 */
const ICE = '#d2e9f5'
const ICE_LIT = '#ffffff'
const ICE_SHADE = '#a9cde3'
const ICE_DEEP = '#84b6d6'
const ICE_CRACK = '#5f95bd'
const ICICLE = '#c4e2f2'
/** How far under its cap its icicles can hang. */
const ICICLE_ROOM = 40
/** Its cap's edge, blown off: dark, so it stands out from the sky. */
const ICE_EDGE = '#5e7f96'
/** What's under its cap: lava, glowing. */
const LAVA = '#f2782a'
const LAVA_HOT = '#ffd23f'
const LAVA_CRUST = '#3a2a26'
const SMOKE = '#5a5458'
/** Its face: where its eyes are, how far apart, and how big, in its big cells. */
const EYE_Y = TOP - 340
const EYE_APART = 132
const EYE_W = 19
const EYE_H = 13
const EYE_WHITE = '#f3efe4'
const PUPIL = '#1d1d1d'
const BLUSH = '#d48c94'
const ANGRY_RED = '#d8341c'
const ANGRY_DARK = '#8a1a0c'
/** Its mouth, a cave at the top of the hill: how far either side of the middle, and how high it opens. */
const MOUTH_HALF = 92
const MOUTH_OPEN = 140
const MOUTH_SHUT = 16
/** How far over the floor of its mouth its jaw's drawn again over a chef in it: over their head, their hat too. */
const JAW_OVER = 130
/** How long before the camera goes down to the party its tongue starts unrolling, down into its throat, and how long that takes. */
const UNROLL_FROM = 50
const UNROLL_TICKS = 24
/** And how long its throat takes to open up after, top to bottom. */
const DIG_TICKS = 60
/** How far either side of its middle its tongue goes, in its mouth, and down its throat, a slide. */
const TONGUE_HALF = MOUTH_HALF * 0.7
const TONGUE_SLIDE_HALF = 14
const MOUTH_DARK = '#1a1210'
const MOUTH_DEEP = '#2c1d18'
/** How far round its face it's kept plain, no strata across it: its features stand out. */
const FACE_HALF = 250
const TONGUE = '#c85a6a'
const TONGUE_LIT = '#e07c8a'
const TOOTH = '#ebe5d4'
const TOOTH_SHADE = '#bdb5a0'
/** Its thought bubble, over its head to the left: its middle, and how big. */
const BUBBLE_X = MIDDLE - 330
const BUBBLE_Y = TOP - 560
const BUBBLE_W = 264
const BUBBLE_H = 184
const CLOUD = '#ffffff'
const CLOUD_SHADE = '#dde6ee'
const CLOUD_EDGE = '#46505c'
/** Its loading bar's blocks, thinking what it wants. */
const LOADED = '#5d9a3c'
/** The puffs trailing up to it from its eye, and how long apart each's thought of. */
const TRAIL: [number, number][] = [
	[MIDDLE - 214, TOP - 396],
	[MIDDLE - 244, TOP - 430],
	[MIDDLE - 280, TOP - 462],
]
const PUFF_EVERY = 5
/** How long it takes to say each letter, its mouth moving with it. */
const LETTER_TICKS = 6
/** How long what it says is up over its head, and how big its letters are. */
const SAID_FOR = 80
const SAID_CELL = 6
const SAID_X = MIDDLE + 330
const SAID_Y = TOP - 600

/**
 * How high the top of the mountain is, at `x`: a volcano's, its flanks
 * curving down from the rim of its crater, steep at the top and gentle at
 * the bottom, onto the ground; jagged, but not at its rim or its foot.
 */
function mountainTop(x: number) {
	const d = Math.abs(x - MIDDLE)
	const base = groundY(x) - PATH_BACK
	if (d < RIM) return RIM_Y + CRATER_DIP * (1 - (d / RIM) ** 2)
	const u = Math.min(1, (d - RIM) / (MOUNTAIN_HALF - RIM))
	const jag =
		(10 * Math.sin(x / 37) +
			7 * Math.sin(x / 13 + 1) +
			12 * Math.sin(x / 91 + 2)) *
		Math.min(1, u * 4) *
		(1 - u)
	return base - (base - RIM_Y) * (1 - u) ** 1.6 + jag
}
/** Where its snow ends, going down, at `x`: ragged, down its gullies further. */
const snowLine = (x: number) =>
	RIM_Y +
	170 +
	16 * Math.sin(x / 23) +
	10 * Math.sin(x / 9 + 3) +
	70 * Math.max(0, Math.sin(x / 31)) ** 4

/** A smooth number, 0 to 1, from a place: the same every time, drifting gently from one whole number to the next. */
function noise(x: number, y: number, seed: number) {
	const ix = Math.floor(x)
	const iy = Math.floor(y)
	const ease = (t: number) => t * t * (3 - 2 * t)
	const sx = ease(x - ix)
	const sy = ease(y - iy)
	const at = (a: number, b: number) => hash(a + seed * 7919, b + seed * 104729)
	const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx
	const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx
	return top + (bottom - top) * sy
}

/** Over its crater, where its gullies and its cap's crevasses all run down from. */
const SUMMIT_Y = RIM_Y - 60
/** Which way down from the top of it `x`, `y` is, and how far. */
const fromSummit = (x: number, y: number) => ({
	turn: Math.atan2(x - MIDDLE, y - SUMMIT_Y),
	far: Math.hypot(x - MIDDLE, y - SUMMIT_Y),
})

/**
 * How deep in a gully `x`, `y` is, on its flanks: low in one, high on the
 * ridges between, 0 to 1. They run down from its top, fanning out, as a
 * volcano's do, and wander.
 */
function gullyAt(x: number, y: number) {
	const { turn, far } = fromSummit(x, y)
	return (
		noise(turn * 26, far / 90, 3) * 0.7 + noise(turn * 70, far / 34, 4) * 0.3
	)
}

/** The middle of its face, and how far its face goes up and down from there: kept plainer, so its eyes and mouth read. */
const FACE_MID_Y = TOP - 220
const FACE_TALL = 240
/** How plain its rock is at `x`, and down it: 1 in the middle of its face, fading to 0 off it. */
const faceFade = (x: number) => {
	const across = ((x - MIDDLE) / FACE_HALF) ** 2
	return (y: number) =>
		Math.max(0, Math.min(1, 1.4 - across - ((y - FACE_MID_Y) / FACE_TALL) ** 2))
}

/**
 * Its rock, at `x`, `y`: gullies shaded, darkest down their middles, the
 * wall of each facing the light lit, its ridges lit on its lit side; and
 * pebbles about, each lit on top. Plainer on its face (`plain`, 0 to 1).
 */
function rockAt(
	x: number,
	y: number,
	gully: number,
	flank: 'lit' | 'shade',
	plain: number,
) {
	const gx = Math.round(x / BIG)
	const gy = Math.round(y / BIG)
	const pebbles = 0.016 * (1 - plain)
	if (hash(gx, gy * 3 + 1) < pebbles) return ROCK_DARK
	if (hash(gx, (gy + 1) * 3 + 1) < pebbles) return ROCK_LIT
	const low = 0.3 - 0.16 * plain
	const high = (flank === 'lit' ? 0.7 : 0.78) + 0.2 * plain
	if (gully < low - 0.09) return ROCK_DARK
	if (gully < low) return ROCK_SHADE
	// Lit from the left: a gully's far wall catches it.
	if (flank === 'lit' && gullyAt(x - BIG, y) < low) return ROCK_LIT
	if (gully > high) return ROCK_LIT
	return ROCK
}

/** How many cells deep the snow lies on its cap, at `x`: drifted, one to three. */
const snowCrust = (x: number) =>
	1 + Math.floor(noise(x / 40, 0, 7) * 2.6 + hash(x >> 2, 8) * 0.4)

/**
 * Its cap's crevasses: jagged cracks across the ice, as a glacier cracks
 * going over a hump, tilted down its slope: where each one's middle is,
 * across from the middle of the mountain, how far down its cap (0 its top,
 * 1 its bottom), and how far either side of its middle it goes. Off
 * balance on purpose: two level with each other read as eyes.
 */
const CREVASSES: { across: number; down: number; half: number }[] = [
	{ across: -180, down: 0.2, half: 30 },
	{ across: 30, down: 0.3, half: 38 },
	{ across: 200, down: 0.14, half: 22 },
	{ across: -90, down: 0.62, half: 34 },
	{ across: 140, down: 0.7, half: 26 },
]

/**
 * Its cap's ice at `x`, `y`, `depth` down from its top: a crust of snow;
 * then ice, mottled, bluer the deeper, and down its right; crevasses
 * across it, open widest in their middles, each lit along its lower lip;
 * glints, here and there, near its top.
 */
function iceAt(
	x: number,
	y: number,
	depth: number,
	crust: number,
	flank: 'lit' | 'shade',
) {
	const d = Math.floor(depth / BIG)
	if (d < crust) return d === 0 ? ICE_LIT : d === crust - 1 ? SNOW_SHADE : SNOW
	const top = RIM_Y + crust * BIG
	const f = Math.max(0, (y - top) / (CAP_LINE - top))
	for (const c of CREVASSES) {
		const cx = MIDDLE + c.across
		const round = Math.abs(x - cx) / c.half
		if (round > 1) continue
		const jag = (noise(x / 14, c.down * 9, 31) - 0.5) * BIG * 3
		const at = snap(
			top +
				c.down * (CAP_LINE - top) +
				(cx < MIDDLE ? -0.3 : 0.3) * (x - cx) +
				jag,
			BIG,
		)
		const open = round < 0.45 ? BIG * 2 : BIG
		if (y >= at && y < at + open) return ICE_CRACK
		if (y >= at + open && y < at + open + BIG) return ICE_LIT
	}
	const gx = Math.round(x / BIG)
	const gy = Math.round(y / BIG)
	if (
		f < 0.55 &&
		(((gx - gy) % 9) + 9) % 9 === 0 &&
		hash(Math.floor((gx - gy) / 9), Math.floor(gy / 3)) < 0.18
	)
		return ICE_LIT
	const deep =
		f + (flank === 'shade' ? 0.16 : 0) + (noise(x / 36, y / 20, 9) - 0.5) * 0.45
	return deep > 0.86 ? ICE_DEEP : deep > 0.5 ? ICE_SHADE : ICE
}

/**
 * The icicle hung under its cap at `x`, if any: how many cells long, and
 * which side of it `x` is (-1 its lit left, 0 its middle, 1 its shaded
 * right). Each is three cells across, its sides half as long as its middle.
 */
function icicleAt(x: number) {
	const col = Math.round(x / BIG)
	const j = Math.floor(col / 3)
	if (hash(j, 5) >= 0.5) return { long: 0, side: 0 }
	const long = 2 + Math.floor(hash(j, 6) * 7)
	const side = col - (j * 3 + 1)
	return { long: side === 0 ? long : Math.max(1, long >> 1), side }
}

/**
 * The mountain, with no face, painted once, in big cells: its body, from
 * where its cap's cut off down, its left flank lit and its right in
 * shadow, strata across it, snow down from the top; or its cap, frozen,
 * icicles hanging off its bottom.
 */
function paintMountain(
	ctx: CanvasRenderingContext2D,
	left: number,
	top: number,
	part: 'body' | 'cap' | 'blown',
) {
	const cells = cellBatch(ctx)
	for (let x = MIDDLE - MOUNTAIN_HALF; x < MIDDLE + MOUNTAIN_HALF; x += BIG) {
		const from = snap(mountainTop(x), BIG)
		const to = snap(groundY(x) - PATH_BACK + 2, BIG)
		if (to <= from) continue
		const before = snap(mountainTop(x - BIG), BIG)
		const after = snap(mountainTop(x + BIG), BIG)
		const flank = x < MIDDLE ? 'lit' : 'shade'
		const snow = snowLine(x)
		if (part !== 'body') {
			// Blown off, up against the sky: edged all round, dark.
			const edged = part === 'blown'
			const crust = snowCrust(x)
			for (let y = from; y < CAP_LINE; y += BIG) {
				const depth = y - from
				const edge =
					edged &&
					(depth < BIG ||
						y >= CAP_LINE - BIG ||
						y < Math.min(before, CAP_LINE) ||
						y < Math.min(after, CAP_LINE))
				cells.fillStyle = edge
					? ICE_EDGE
					: iceAt(x, y, depth - (edged ? BIG : 0), crust, flank)
				cells.fillRect(x - left, y - top, BIG, BIG)
			}
			// Icicles hung off its bottom, thick at the top, tapering to a
			// point, lit down their left.
			const hung = icicleAt(x)
			if (from < CAP_LINE && hung.long > 0) {
				for (let k = 0; k < hung.long; k++) {
					const tip = k === hung.long - 1
					cells.fillStyle =
						hung.side < 0
							? ICICLE
							: hung.side > 0 || tip
								? ICE_DEEP
								: k === 0
									? ICE_LIT
									: ICE_SHADE
					cells.fillRect(x - left, CAP_LINE - top + k * BIG, BIG, BIG)
				}
				if (edged) {
					cells.fillStyle = ICE_EDGE
					cells.fillRect(x - left, CAP_LINE - top + hung.long * BIG, BIG, BIG)
				}
			}
			continue
		}
		const fade = faceFade(x)
		for (let y = Math.max(from, CAP_LINE); y < to; y += BIG) {
			const depth = y - from
			const gully = gullyAt(x, y)
			// Snow lies on longer down its gullies, in tongues.
			const tongue = gully < 0.32 ? (0.32 - gully) * 260 : 0
			let c = ROCK
			if (y < snow + tongue)
				// Its snow, in shadow down its right, and in its gullies.
				c =
					depth < BIG ||
					(flank === 'shade' && depth < BIG * 6) ||
					gully < 0.22 ||
					y >= snow + tongue - BIG
						? SNOW_SHADE
						: SNOW
			else if (depth < BIG * 2) c = flank === 'lit' ? ROCK_LIT : ROCK_SHADE
			// Down its right, a band of shadow under its ridge, ragged.
			else if (
				flank === 'shade' &&
				depth < BIG * (5 + Math.floor(hash(x >> 3, 9) * 4))
			)
				c = ROCK_SHADE
			else c = rockAt(x, y, gully, flank, fade(y))
			// Edges stepping down: the lip of each step lit, or shaded.
			if (depth === 0 && (before > from || after > from))
				c = y < snow ? SNOW : flank === 'lit' ? ROCK_LIT : ROCK_SHADE
			cells.fillStyle = c
			cells.fillRect(x - left, y - top, BIG, BIG)
		}
	}
	cells.flush()
}

// --- The valley round it ------------------------------------------------------------
/** Far off: a range of snowy mountains, pale and blue; then nearer ones, darker; then pine forest, down to the meadow. */
const FAR_PEAKS: [number, number][] = [
	[-760, -150],
	[-560, -250],
	[-330, -170],
	[-90, -120],
	[480, -150],
	[700, -260],
	[930, -190],
	[1150, -230],
]
const MID_PEAKS: [number, number][] = [
	[-720, 40],
	[-470, -10],
	[-180, 70],
	[600, 60],
	[860, -20],
	[1120, 50],
]
const FAR_ROCK = '#a9bdcf'
const FAR_SHADE = '#94aabf'
const FAR_SNOW = '#eef4f8'
const MID_ROCK = '#71899b'
const MID_SHADE = '#5f7789'
const MID_SNOW = '#dfe9f0'
const PINE_FAR = '#4d7a5a'
const PINE_FAR_SHADE = '#3f6a4c'
const PINE_NEAR = '#2f5a34'
const PINE_NEAR_LIT = '#3c6c40'
const MEADOW = '#7cb84e'
const MEADOW_SHADE = '#6aa644'
/** Where the far forest's trees stand, and the near forest's, and the meadow starts. */
const FOREST_FAR = 236
const FOREST_NEAR = 300
const MEADOW_FROM = 352

/** Where a range's ridge is, at `x`: each peak's slopes, the highest of them. */
const ridge = (peaks: [number, number][], x: number, slope: number) => {
	let top = Number.POSITIVE_INFINITY
	let peak = peaks[0]
	for (const p of peaks) {
		const y = p[1] + Math.abs(x - p[0]) * slope
		if (y < top) {
			top = y
			peak = p
		}
	}
	return { top: top + 6 * Math.sin(x / 17) + 4 * Math.sin(x / 7), peak }
}
/**
 * Where a forest's treetops are, at `x`: pines, `gap` apart, each a stepped
 * point; and whether `x` is on the right of the one in front there, in its
 * shade.
 */
const treeTops = (x: number, base: number, gap: number, tall: number) => {
	const k = Math.round(x / gap)
	let top = base
	let shaded = false
	for (const n of [k - 1, k, k + 1]) {
		const at = n * gap + (hash(n, 1) - 0.5) * gap * 0.5
		const h = tall * (0.7 + hash(n, 2) * 0.5)
		const y = base - h + Math.abs(x - at) * 2.4
		if (y < top) {
			top = y
			shaded = x >= at
		}
	}
	return { top, shaded }
}

/** The valley round it, behind everything: far mountains, nearer ones, forest, and the meadow down to the path. */
function paintValley(ctx: CanvasRenderingContext2D, top: number) {
	const cells = cellBatch(ctx)
	for (let x = FIELD_LEFT; x < FIELD_LEFT + SEEN_WIDTH; x += BIG) {
		const far = ridge(FAR_PEAKS, x, 0.85)
		const mid = ridge(MID_PEAKS, x, 0.6)
		const pinesFar = treeTops(x, FOREST_FAR + 50, 28, 92)
		const pinesNear = treeTops(x + 13, FOREST_NEAR + 50, 34, 110)
		const bottom = snap(groundY(x) - PATH_BACK - VERGE + 4, BIG)
		for (let y = snap(Math.max(top, far.top), BIG); y < bottom; y += BIG) {
			let c: string
			if (y >= MEADOW_FROM)
				c = y < MEADOW_FROM + BIG * 2 ? MEADOW_SHADE : MEADOW
			// Each pine lit down its left, shaded down its right.
			else if (y >= pinesNear.top)
				c = pinesNear.shaded ? PINE_NEAR : PINE_NEAR_LIT
			else if (y >= pinesFar.top)
				c = pinesFar.shaded ? PINE_FAR_SHADE : PINE_FAR
			else if (y >= mid.top) {
				const snowy = y < mid.peak[1] + 44 + 8 * Math.sin(x / 11)
				c = snowy ? MID_SNOW : x > mid.peak[0] ? MID_SHADE : MID_ROCK
			} else {
				const snowy = y < far.peak[1] + 80 + 10 * Math.sin(x / 13)
				c = snowy ? FAR_SNOW : x > far.peak[0] ? FAR_SHADE : FAR_ROCK
			}
			cells.fillStyle = c
			cells.fillRect(x - FIELD_LEFT, y - top, BIG, BIG)
		}
	}
	cells.flush()
}

/** Whether a cell, `x`, `y` across and down a box `w` by `h` cells, is in the thought bubble: an oval, scalloped round its edge. */
function cloudShape(x: number, y: number, w: number, h: number) {
	const cx = w / 2
	const cy = h / 2
	const rx = w / 2 - 7
	const ry = h / 2 - 7
	if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) return true
	for (let k = 0; k < 10; k++) {
		const a = (k / 10) * Math.PI * 2 + 0.3
		const bx = cx + Math.cos(a) * (rx - 1)
		const by = cy + Math.sin(a) * (ry - 1)
		if ((x - bx) ** 2 + (y - by) ** 2 <= 6.5 ** 2) return true
	}
	return false
}
/** And a little round puff of it, `r` cells across from its middle. */
const cloudPuff = (r: number) => (x: number, y: number, w: number, h: number) =>
	(x - w / 2 + 0.5) ** 2 + (y - h / 2 + 0.5) ** 2 <= r * r

/**
 * A cloud, in big cells, filling its canvas: white, edged dark all round,
 * shaded along its underside, as everything lit from above is.
 */
function paintCloud(
	ctx: CanvasRenderingContext2D,
	inside: (x: number, y: number, w: number, h: number) => boolean,
) {
	const w = Math.round(ctx.canvas.width / BIG)
	const h = Math.round(ctx.canvas.height / BIG)
	const at = (x: number, y: number) =>
		x >= 0 && y >= 0 && x < w && y < h && inside(x, y, w, h)
	const cells = cellBatch(ctx)
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			if (!at(x, y)) continue
			const edge =
				!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)
			cells.fillStyle = edge ? CLOUD_EDGE : !at(x, y + 2) ? CLOUD_SHADE : CLOUD
			cells.fillRect(x * BIG, y * BIG, BIG, BIG)
		}
	cells.flush()
}

// --- Life in the valley -------------------------------------------------------------
/**
 * A cow, side on, facing right, 14 by 9 big cells: `B` its patches (black,
 * or a Swedish red cow's red), `W` white, `S` its shaded underside and
 * legs, `h` horns, `E` its eye, `P` its muzzle and udder, `K` hooves and
 * the tuft of its tail, `T` its tail. Head up, looking about; or head down,
 * grazing, its muzzle in the grass.
 */
const COW_UP = [
	'..........h.h.',
	'.........BWWW.',
	'.BBWWWWWBWWEW.',
	'TBBBWWWBBWWWPP',
	'TWWWWWWWWW..PP',
	'TWWWWWBBWW....',
	'KSSSSSSSSS....',
	'..S.SPS.S.....',
	'..K.K..K.K....',
]
const COW_GRAZING = [
	'..............',
	'..............',
	'.BBWWWWWBWW...',
	'TBBBWWWBBWWW..',
	'TWWWWWWWWWBWWh',
	'TWWWWWBBWW.WEW',
	'KSSSSSSSSS.WWW',
	'..S.SPS.S...PP',
	'..K.K..K.K..PP',
]
/** Its legs, mid-stride, walking: the other two of each pair forward. */
const COW_STRIDE = ['...SS.P.SS....', '...KK...KK....']
const COW_WHITE = '#f1ede3'
const COW_SHADE = '#cbc3b2'
const COW_HORN = '#e8dcc0'
const COW_PINK = '#e59a9a'
const COW_HOOF = '#3a2f2a'
const COW_EYE = '#1d1d1d'
/**
 * The cows grazing at the back of the meadow: where each wanders about,
 * either side of, how far, and its patches' colour. They stand behind the
 * kitchens, between them and the forest, and out past either oven.
 */
const COWS = [
	{ home: -905, range: 40, patch: '#2b2629' },
	{ home: -600, range: 90, patch: '#9a4a2a' },
	{ home: 600, range: 90, patch: '#2b2629' },
	{ home: 910, range: 40, patch: '#9a4a2a' },
]
/** How far down the world their hooves are: at the back of the meadow. */
const COW_FEET = MEADOW_FROM + 64
/** How fast a cow ambles, a tick. */
const COW_PACE = 0.22

/**
 * A bird, flying, 7 by 3 cells: wings up, level, and down, flapped round
 * in that order and back.
 */
const BIRD_FLAPS = [
	['X.....X', '.X...X.', '..XXX..'],
	['.XX.XX.', 'X..X..X', '.......'],
	['..XXX..', '.X...X.', 'X.....X'],
]
const BIRD_CYCLE = [0, 1, 2, 1]
/**
 * Flocks crossing the sky, now and then, each its own way: how often one
 * comes, offset, how fast, how big their cells, how many birds at most,
 * how high (the highest and the lowest, up the world), and their colour:
 * nearer ones dark, further ones paler, small and slow.
 */
const FLOCKS = [
	{
		every: 1500,
		offset: 300,
		pace: 1.6,
		cell: BIG,
		most: 6,
		high: -250,
		low: -60,
		colour: '#3b3640',
	},
	{
		every: 2300,
		offset: 1400,
		pace: 0.9,
		cell: CELL,
		most: 4,
		high: -330,
		low: -200,
		colour: '#6c7486',
	},
]

// --- The kitchens -------------------------------------------------------------------
const WOOD = '#8a5a32'
const WOOD_LIT = '#b07a48'
const WOOD_SHADE = '#5e3c20'
const AWNING_WHITE = '#f6f1e6'
const ROPE = '#cdb27a'
const WICKER = '#c8954e'
const WICKER_LIT = '#e2b26a'
const WICKER_SHADE = '#9a6a30'
const BRICK = '#b8573a'
const BRICK_LIT = '#d9774f'
const BRICK_SHADE = '#8a3e2a'
const MORTAR = '#d9b99a'
const STONE = '#9a958c'
const STONE_LIT = '#bdb8ae'
const FIRE = ['#f2782a', '#ffd23f', '#d8341c']
/** A chimney's smoke, lit, plain and shaded: wisps, idle; thicker and greyer, cooking. */
const SMOKE_IDLE = ['#ffffff', '#ebe8e3', '#cdc8c1']
const SMOKE_HOT = ['#e9e5df', '#c9c3bb', '#a29b93']
/** How high over the ground each awning's beam is, and its canopy over that. */
const BEAM_UP = 132
const CANOPY = 40
/** How big an oven is: its dome, its door, its plinth. */
const OVEN_UP = 76
const PLINTH = 16
const DOOR_HALF = 16
const DOOR_UP = 34
/** The kitchen's awning's colour, and the larder's. */
const AWNINGS = ['#d23a3a', '#4a9a4a']
/** How long a basket bobs, jumped into. */
const BOB_FOR = 18
/** What the baskets with what it wants flash: gold, lit and shaded as the wicker is. */
const GLOW = '#ffd23f'
const GLOW_LIT = '#fff3a0'
const GLOW_SHADE = '#d8a21a'

// --- The party ------------------------------------------------------------------------
const SOIL = ['#7a5232', '#6a4629', '#5a3c23', '#4b321e']
const SOIL_STONE = '#8f7a66'
const SOIL_STONE_LIT = '#b09a84'
const ROOT = '#3e2a18'
/** How far under the line everyone runs along the soil starts, and how far down it goes. */
const SOIL_FROM = 40
const SOIL_TO = PARTY_FLOOR + 300
/** The cave: how far either side of the middle, and how high its roof is over its floor. */
const CAVE_HALF = 470
const CAVE_HIGH = 470
const CAVE_WALL = '#7a5538'
const CAVE_WALL_LIT = '#88603f'
const CAVE_EDGE = '#3a271c'
const FLOOR = '#b07a48'
const FLOOR_LIT = '#d09a62'
const FLOOR_SHADE = '#7e5430'
/** The way down from its mouth: a shaft, and a slide down it, its tongue. */
const SHAFT_HALF = 40
/** Where its throat starts, under the path; and how far either side of its middle it ever goes. */
const THROAT_TOP = snap(TOP + SOIL_FROM - BIG * 2, BIG)
const THROAT_MOST = SHAFT_HALF + 40
/** How far over the party's floor its tongue hangs down to: over the cake. */
const TONGUE_HANGS_OVER = 150

/**
 * Its throat at `x`, `y`, ending at `end`, through the cave's roof: its
 * walls, dark, then flesh, round the dark inside it, rings round that,
 * bowed down in their middles, as down a tube; flared open at the top and
 * the bottom, and up behind the path, as wide as at its top. Nothing,
 * outside it.
 */
function throatAt(x: number, y: number, end: number) {
	const down = Math.max(0, y - THROAT_TOP)
	const up = end - y
	const half = snap(
		SHAFT_HALF +
			Math.max(0, 1 - down / 72) ** 2 * 36 +
			Math.max(0, 1 - up / 48) ** 2 * 24,
		BIG,
	)
	const d = Math.abs(x + BIG / 2 - MIDDLE)
	if (d >= half + BIG * 2) return undefined
	if (d >= half + BIG) return CAVE_EDGE
	if (d >= half) return THROAT_WALL
	const u = (x - MIDDLE) / half
	const ring = (((y - THROAT_TOP - (1 - u * u) * 10) % 36) + 36) % 36
	return ring < BIG ? THROAT_RING : MOUTH_DEEP
}

/**
 * Where the middle of its tongue is, `y` down it, at `now`: wandering a
 * little down its throat, and swaying, more the further down, hanging out
 * of it, still at the top.
 */
function tongueAt(y: number, now: number, end: number, tip: number) {
	const along = Math.min(1, Math.max(0, (y - THROAT_TOP) / (end - THROAT_TOP)))
	const hang = Math.min(1, Math.max(0, (y - THROAT_TOP) / (tip - THROAT_TOP)))
	return (
		MIDDLE +
		Math.sin(along * Math.PI * 2) * 12 +
		hang ** 1.5 * (Math.sin(now / 24) * 16 + Math.sin(now / 9 + y / 30) * 2)
	)
}

/** Its throat's flesh, the rings round it, and the groove down its tongue. */
const THROAT_WALL = '#8a3040'
const THROAT_RING = '#4a2428'
const TONGUE_GROOVE = '#a84858'
const BALLOONS = [
	'#d23a3a',
	'#ffd23f',
	'#3a62d2',
	'#5fbf4a',
	'#e874b8',
	'#f2782a',
]
const PARTY_HAT = ['#e874b8', '#ffd23f', '#5fbf4a', '#3a9ad9']
/** Where the foods eaten dance, across its floor. */
const FOOD_SPOTS = [-190, 190, -110, 110, -270, 270, -350, 350, -30, 30]

/** The top of the cave's roof, at `x`: bumpy. */
const caveRoof = (x: number) =>
	PARTY_FLOOR -
	CAVE_HIGH *
		Math.sqrt(Math.max(0, 1 - ((x - MIDDLE) / CAVE_HALF) ** 2)) *
		0.9 -
	CAVE_HIGH * 0.1 +
	10 * Math.sin(x / 29) +
	6 * Math.sin(x / 11 + 2)
const inCave = (x: number, y: number) =>
	Math.abs(x - MIDDLE) < CAVE_HALF && y > caveRoof(x) && y < PARTY_FLOOR + 30

/**
 * Feed Me, drawn: the mountain in the middle of it all, its face working
 * (its eyes after whoever's coming with food, its mouth open for it,
 * chewing, delighted or disgusted), a thought bubble either side of its
 * head with what each team's to bring it; each team's kitchen, its awning,
 * its baskets of food, and its oven, cooking; the food, wherever it is;
 * and under it all, in the ground, the party everyone eaten goes to.
 * Nothing, if the world's not a game of it.
 */
export function createFeedMe(world: World) {
	if (world.minigame?.id !== 'feed-me') return []
	const found = feedOf(world)
	if (!found) return []
	const show: FeedShow = found

	/** One picture over `top` to `top + height` of the world, the whole valley across, in the world's own x and y. */
	const layer = (
		id: string,
		type: string,
		top: number,
		height: number,
		paint: (
			ctx: CanvasRenderingContext2D,
			now: number,
			image: DrawPainting['image'],
		) => void,
	) =>
		createController({
			init: () => ({
				id,
				type,
				...createObjectSignal(FIELD_LEFT, 'x'),
				...createObjectSignal(top, 'y'),
				...createObjectSignal({} as JSX.CSSProperties, 'style'),
				width: () => SEEN_WIDTH,
				height: () => height,
			}),
			draw({ ctx, image }) {
				// Read the tick, so it's painted again every one.
				const now = world.ticks()
				ctx.save()
				ctx.translate(-FIELD_LEFT, -top)
				paint(ctx, now, image)
				ctx.restore()
			},
		})

	/** A food, its middle at `x`, `y`, `scale` times its size, turned a quarter at a time as it rolls. */
	const food = (
		ctx: CanvasRenderingContext2D,
		image: DrawPainting['image'],
		kind: number,
		x: number,
		y: number,
		scale = 1,
		spin = 0,
	) => {
		const art = FOOD_ART[kind]
		if (!art) return
		const quarter = ((Math.round(spin / (Math.PI / 2)) % 4) + 4) % 4
		const w = art.width * scale
		const h = art.height * scale
		ctx.save()
		ctx.translate(snap(x), snap(y))
		if (quarter) ctx.rotate((quarter * Math.PI) / 2)
		paintPicture(ctx, image, art.src, -snap(w / 2), -snap(h / 2), w, h)
		ctx.restore()
	}

	/** Pixel lettering, `cell` a cell, its middle at `x`, its top at `y`. */
	const letters = (
		cells: ReturnType<typeof cellBatch>,
		text: string,
		x: number,
		y: number,
		cell: number,
		colour: string,
	) => {
		const left = snap(x - (textCells(text) * cell) / 2)
		cells.fillStyle = colour
		for (const [cx, cy, w] of textRuns(text))
			cells.fillRect(left + cx * cell, snap(y) + cy * cell, w * cell, cell)
	}

	// --- Its face, as it is ------------------------------------------------------------
	/** How open its mouth is, eased toward what it wants to be. */
	let open = 0.2
	/** What it last said out loud, so each line's said once. */
	let spoken = ''
	const speak = () => {
		const says = show.says
		if (!says || world.preview) return
		const line = `${says.at}|${says.text}`
		if (line === spoken) return
		spoken = line
		if (world.ticks() - says.at > 30) return
		// Asking to be fed, every time, and disgusted, in a computer's voice,
		// as low as it goes: the rest it only shows.
		if (says.loud) sayLow(says.text)
	}
	if (getOwner()) onCleanup(hushSpeech)

	/** Whoever it's looking at: anyone coming with food, the nearest; or, wanting chefs, anyone. */
	const lookingAt = () => {
		let best: { x: number; y: number; d: number } | undefined
		const now = world.ticks()
		world.racers.forEach((racer, i) => {
			if (show.eatenAt[i] >= 0) return
			const chef = wanted(show, now) === CHEF
			const carrying = show.foods.some((f) => f.carrier === i)
			if (!chef && !carrying) return
			const d = Math.abs(racer.body.x - MIDDLE)
			if (!best || d < best.d)
				best = { x: racer.body.x, y: racer.body.feetY - 40, d }
		})
		return best
	}

	/**
	 * How open its mouth is, talking: what it's saying, a letter at a time,
	 * wide on its vowels, half on the rest, shut between words. Undefined,
	 * not talking.
	 */
	const talking = (now: number) => {
		const says = show.says
		if (!says) return undefined
		const text = says.loud ? says.text : says.shown
		const at = Math.floor((now - says.at) / LETTER_TICKS)
		if (at < 0 || at >= text.length) return undefined
		const c = text[at].toLowerCase()
		return 'aeiou'.includes(c) ? 0.9 : /[a-z]/.test(c) ? 0.45 : 0.12
	}

	/** How long since it was disgusted, its cap blown off, while it's still coming down: -1, not. */
	const blownFor = (now: number) => {
		const t = now - show.eruptedAt
		return t >= 0 && t < CAP_FLIGHT + CAP_SETTLE ? t : -1
	}

	/**
	 * Its frozen cap, on top of it; or, disgusted, blown off, up, turning,
	 * lava spurting and smoke rolling out of its crater under it, and back
	 * down, a little bounce as it lands.
	 */
	function erupt(
		ctx: CanvasRenderingContext2D,
		now: number,
		left: number,
		top: number,
	) {
		const cap = cachedArt(
			'feed-mountain-cap',
			MOUNTAIN_HALF * 2,
			CAP_LINE + ICICLE_ROOM - top,
			(art) => paintMountain(art, left, top, 'cap'),
			1,
		)
		const blown = cachedArt(
			'feed-mountain-cap-blown',
			MOUNTAIN_HALF * 2,
			CAP_LINE + ICICLE_ROOM - top,
			(art) => paintMountain(art, left, top, 'blown'),
			1,
		)
		const t = blownFor(now)
		let lift = 0
		// Swaying side to side as it flies, level: tilted, its pixels would
		// go off the grid.
		let sway = 0
		if (t >= 0 && t < CAP_FLIGHT) {
			const u = t / CAP_FLIGHT
			lift = CAP_UP * 4 * u * (1 - u)
			sway = snap(Math.sin(u * Math.PI * 3) * 8, BIG)
		} else if (t >= CAP_FLIGHT)
			lift = 10 * Math.sin(((t - CAP_FLIGHT) / CAP_SETTLE) * Math.PI)
		lift = snap(lift, BIG)
		if (lift > 0) {
			const cells = cellBatch(ctx)
			const rect = (x: number, y: number, w: number, h: number, c: string) => {
				cells.fillStyle = c
				cells.fillRect(snap(x), snap(y), w, h)
			}
			// Its crater, open: a dip, dark rock round it, lava in it, glowing,
			// flickering.
			for (let x = MIDDLE - RIM * 2; x < MIDDLE + RIM * 2; x += BIG) {
				if (mountainTop(x) >= CAP_LINE) continue
				const d = Math.abs(x - MIDDLE) / (RIM * 2)
				const dip = snap(BIG * 8 * (1 - d * d), BIG)
				rect(x, CAP_LINE - BIG, BIG, dip + BIG * 3, ROCK_DARK)
				if (dip > BIG) {
					const hot = ((x >> 2) + (now >> 2)) % 3 === 0
					rect(x, CAP_LINE + BIG, BIG, dip - BIG, hot ? LAVA_HOT : LAVA)
					rect(x, CAP_LINE + dip, BIG, BIG, LAVA_CRUST)
				}
			}
			// Lava spurting out of it, in blobs, falling back.
			for (let k = 0; k < 12; k++) {
				const tt = t - (k % 6) * 4
				if (tt < 0 || tt > 44) continue
				const vx = (hash(k, 9) - 0.5) * 5
				const vy = 7 + hash(k, 8) * 4
				const x = MIDDLE + (hash(k, 7) - 0.5) * RIM * 1.4 + vx * tt
				const y = CAP_LINE - (vy * tt - 0.22 * tt * tt)
				if (y > CAP_LINE + 4) continue
				rect(x - 6, y - 6, 12, 12, LAVA)
				rect(x - 4, y - 4, 8, 8, LAVA_HOT)
			}
			cells.flush()
			// Smoke, rolling up out of it.
			const smoke = cellBatch(ctx)
			for (let k = 0; k < 6; k++) {
				const rise = (t * 2.2 + k * 26) % 150
				const x = MIDDLE + (k - 2.5) * 22 + Math.sin((t + k * 9) / 9) * 10
				const y = CAP_LINE - 20 - rise
				const r = 10 + rise / 8
				smoke.fillStyle = seeThrough(SMOKE, 0.6 * (1 - rise / 150))
				smoke.fillRect(snap(x - r), snap(y - r / 2), snap(r * 2), snap(r))
				smoke.fillRect(snap(x - r / 2), snap(y - r), snap(r), snap(r * 2))
			}
			smoke.flush()
		}
		// The cap, swaying as it flies: edged, off, so it's seen against the sky.
		const pivotY = CAP_LINE - 48
		ctx.save()
		ctx.translate(MIDDLE + sway, pivotY - lift)
		ctx.imageSmoothingEnabled = false
		ctx.drawImage(lift > 0 ? blown : cap, left - MIDDLE, top - pivotY)
		ctx.restore()
	}

	type Mood = 'hungry' | 'eating' | 'yum' | 'yuck' | 'shout' | 'full'
	const moodNow = (now: number): Mood => {
		if (world.order() && show.eatenAt.some((at) => at >= 0)) return 'full'
		const last = show.last
		if (last && now - last.judgedAt < MOOD_TICKS)
			return last.wanted ? 'yum' : 'yuck'
		if (show.eating.length) return 'eating'
		if (show.says && now - show.says.at < 50 && /feed me/i.test(show.says.text))
			return 'shout'
		return 'hungry'
	}

	// Behind everyone: the mountain, its face, and its thought bubbles.
	// Far behind it all: the valley, its mountains and its forest.
	const valley = layer(
		'feed-valley',
		'scenery',
		FIELD_TOP,
		GROUND_Y - FIELD_TOP,
		(ctx) => {
			const art = cachedArt(
				'feed-valley',
				SEEN_WIDTH,
				GROUND_Y - FIELD_TOP,
				(c) => paintValley(c, FIELD_TOP),
				1,
			)
			ctx.drawImage(art, FIELD_LEFT, FIELD_TOP)
		},
	)

	// In front of the valley, behind the mountain and the kitchens: cows
	// grazing at the back of the meadow, and birds flying over.
	const herd = COWS.map((cow, n) => ({
		x: MIDDLE + cow.home,
		facing: n % 2 === 0 ? 1 : -1,
		doing: 'grazing' as 'grazing' | 'looking' | 'walking',
		until: 0,
		turns: n * 31,
	}))
	/** Each cow, on to whatever it does next, when it's done with this: mostly grazing; looking up a while; ambling somewhere. */
	const herdOn = (now: number) =>
		herd.forEach((cow, n) => {
			const home = MIDDLE + COWS[n].home
			const range = COWS[n].range
			if (now >= cow.until || now < cow.until - 2000) {
				cow.turns++
				const roll = hash(n, cow.turns)
				cow.doing =
					roll < 0.55 ? 'grazing' : roll < 0.75 ? 'looking' : 'walking'
				cow.until = now + 150 + Math.floor(hash(n + 9, cow.turns) * 300)
				// Walking: back toward home, if it's strayed; or either way.
				if (cow.doing === 'walking')
					cow.facing =
						Math.abs(cow.x - home) > range / 2
							? Math.sign(home - cow.x)
							: hash(n + 17, cow.turns) < 0.5
								? -1
								: 1
			}
			if (cow.doing === 'walking') {
				cow.x += cow.facing * COW_PACE
				if (Math.abs(cow.x - home) > range) cow.until = now
			}
		})

	const life = layer(
		'feed-life',
		'scenery',
		FIELD_TOP,
		GROUND_Y - FIELD_TOP,
		(ctx, now) => {
			herdOn(now)
			const cells = cellBatch(ctx)
			herd.forEach((cow, n) => {
				const grid = cow.doing === 'grazing' ? COW_GRAZING : COW_UP
				const strides =
					cow.doing === 'walking' && (now >> 4) % 2 === 0 ? COW_STRIDE : []
				// Chewing, head down: its muzzle working, in and out of the grass.
				const chewing = cow.doing === 'grazing' && (now + n * 7) % 24 < 12
				// Its tail, swished at flies now and then.
				const swish = (now + n * 53) % 230 < 24 && (now >> 2) % 2 === 0
				const left = snap(cow.x - 7 * BIG, BIG)
				const top = COW_FEET - grid.length * BIG
				grid.forEach((row, r) => {
					const line = (
						strides.length && r >= grid.length - 2
							? strides[r - (grid.length - 2)]
							: row
					).split('')
					line.forEach((c, k) => {
						if (c === '.') return
						let colour: string
						let y = r
						let x = k
						if (c === 'T' || (c === 'K' && k === 0)) {
							if (swish) x = -1
							if (swish && c === 'K') y = r - 1
						}
						if (c === 'P' && chewing && r === grid.length - 1 && k > 10) return
						switch (c) {
							case 'B':
								colour = COWS[n].patch
								break
							case 'W':
								colour = COW_WHITE
								break
							case 'S':
							case 'T':
								colour = COW_SHADE
								break
							case 'h':
								colour = COW_HORN
								break
							case 'E':
								colour = COW_EYE
								break
							case 'P':
								colour = COW_PINK
								break
							default:
								colour = COW_HOOF
						}
						const at = cow.facing > 0 ? x : 13 - x
						cells.fillStyle = colour
						cells.fillRect(left + at * BIG, top + y * BIG, BIG, BIG)
					})
				})
			})
			// Flocks of birds, crossing the sky now and then, flapping.
			for (const flock of FLOCKS) {
				const t = now + flock.offset
				const which = Math.floor(t / flock.every)
				const since = t - which * flock.every
				const way = hash(which, 41) < 0.5 ? 1 : -1
				const count = 2 + Math.floor(hash(which, 43) * (flock.most - 1))
				const along = since * flock.pace - 200
				const lead =
					way > 0 ? FIELD_LEFT + along : FIELD_LEFT + SEEN_WIDTH - along
				const height = flock.high + hash(which, 42) * (flock.low - flock.high)
				cells.fillStyle = flock.colour
				for (let b = 0; b < count; b++) {
					// In a ragged V, behind the leader, either side.
					const back = Math.ceil(b / 2)
					const side = b % 2 === 0 ? 1 : -1
					const bx = lead - way * back * flock.cell * 7
					const by =
						height +
						side * back * flock.cell * 3 +
						Math.sin((now + b * 40) / 30) * flock.cell
					if (bx < FIELD_LEFT - 40 || bx > FIELD_LEFT + SEEN_WIDTH + 40)
						continue
					// Gliding a moment now and then, wings level: each its own
					// time, never all at once.
					const gliding = (now + which * 97 + b * 71 + 200) % 420 < 36
					const frame = gliding
						? 1
						: BIRD_CYCLE[Math.floor((now + b * 5) / 6) % BIRD_CYCLE.length]
					const left = snap(bx - 3.5 * flock.cell, flock.cell)
					const top = snap(by, flock.cell)
					BIRD_FLAPS[frame].forEach((row, r) => {
						for (let k = 0; k < row.length; k++)
							if (row[k] === 'X')
								cells.fillRect(
									left + k * flock.cell,
									top + r * flock.cell,
									flock.cell,
									flock.cell,
								)
					})
				}
			}
			cells.flush()
		},
	)

	/** Its body, with no face, painted once. */
	const mountainBody = () => {
		const left = MIDDLE - MOUNTAIN_HALF
		const top = TOP - MOUNTAIN_HIGH - 60
		return cachedArt(
			'feed-mountain-body',
			MOUNTAIN_HALF * 2,
			GROUND_Y + 10 - top,
			(art) => paintMountain(art, left, top, 'body'),
			1,
		)
	}

	const mountain = layer(
		'feed-mountain',
		'scenery',
		FIELD_TOP,
		SEEN_HEIGHT,
		(ctx, now, image) => {
			speak()
			const left = MIDDLE - MOUNTAIN_HALF
			const top = TOP - MOUNTAIN_HIGH - 60
			const height = GROUND_Y + 10 - top
			ctx.drawImage(mountainBody(), left, top, MOUNTAIN_HALF * 2, height)
			erupt(ctx, now, left, top)

			const mood = moodNow(now)
			// Shaking, shouting or disgusted, and as its cap comes back down.
			const blown = blownFor(now)
			const shaking =
				mood === 'shout' ||
				(blown >= 0 && (blown < 24 || Math.abs(blown - CAP_FLIGHT) < 10))
			const shake = shaking ? snap(Math.sin(now * 1.9) * 3) : 0
			const cells = cellBatch(ctx)
			const rect = (x: number, y: number, w: number, h: number, c: string) => {
				cells.fillStyle = c
				cells.fillRect(snap(x + shake, BIG), snap(y, BIG), w, h)
			}

			// Its eyes: whites, and pupils on whoever's coming with food; shut,
			// blinking now and then, or happily, delighted; screwed up, disgusted.
			const blink = (now + 37) % 240 < 8
			const target = lookingAt()
			for (const side of [-1, 1]) {
				const cx = MIDDLE + side * EYE_APART
				const x0 = cx - (EYE_W * BIG) / 2
				const y0 = EYE_Y - (EYE_H * BIG) / 2
				const shut = blink || mood === 'yum' || mood === 'full'
				// A hollow of shadow round each, in the rock: open, that is.
				if (!shut)
					rect(
						x0 - BIG * 2,
						y0 - BIG,
						(EYE_W + 4) * BIG,
						(EYE_H + 3) * BIG,
						ROCK_DARK,
					)
				if (shut) {
					// Shut: just the line of its lids, a happy upturned arc,
					// delighted, or straight across, blinking.
					const arc = mood === 'yum' || mood === 'full'
					for (let i = 0; i < EYE_W; i++) {
						const d = Math.abs(i - (EYE_W - 1) / 2)
						const up = arc ? Math.round(3 - (d * d) / 12) : 0
						rect(x0 + i * BIG, y0 + (EYE_H / 2 - up) * BIG, BIG, BIG * 2, PUPIL)
					}
				} else {
					const angry = mood === 'yuck'
					const squint = 0
					// The white, its corners rounded off.
					rect(
						x0 + BIG,
						y0 + squint * BIG,
						(EYE_W - 2) * BIG,
						(EYE_H - squint) * BIG,
						EYE_WHITE,
					)
					rect(
						x0,
						y0 + (1 + squint) * BIG,
						EYE_W * BIG,
						(EYE_H - 2 - squint) * BIG,
						EYE_WHITE,
					)
					// The pupil, after whoever it's looking at, or down at the
					// valley; angry, glaring at whoever fed it that.
					const last = show.last
					const at = angry && last ? { x: last.fromX, y: last.fromY } : target
					// Thinking what it wants: rolled up at its bubble.
					const thinking =
						!angry && !world.order() && wanted(show, now) === NOTHING
					const lx = thinking
						? -0.8
						: at
							? Math.max(-1, Math.min(1, (at.x - cx) / 300))
							: 0
					const ly = angry
						? 1
						: thinking
							? -1
							: at
								? Math.max(-1, Math.min(1, (at.y - EYE_Y) / 300))
								: 0.6
					const big = mood === 'shout' ? 7 : angry ? 4 : 6
					const px = cx + Math.round(lx * 5) * BIG - (big / 2) * BIG
					const py =
						EYE_Y +
						Math.round(ly * 2) * BIG -
						(big / 2) * BIG +
						(squint * BIG) / 2
					rect(px, py, big * BIG, big * BIG, PUPIL)
					if (angry) rect(px + BIG, py + BIG, BIG, BIG, ANGRY_RED)
					else {
						rect(px + BIG, py + BIG, BIG * 2, BIG, '#ffffff')
						rect(px + BIG, py + BIG * 2, BIG, BIG, '#ffffff')
					}
					// Angry: its lids down over it, slanting, lowest at the
					// inside corner, scowling.
					if (angry)
						for (let i = 0; i < EYE_W; i++) {
							const inward = side < 0 ? i : EYE_W - 1 - i
							const lid = Math.min(9, 2 + Math.round(inward * 0.42))
							rect(x0 + i * BIG, y0, BIG, (lid - 1) * BIG, ROCK_SHADE)
							rect(x0 + i * BIG, y0 + (lid - 1) * BIG, BIG, BIG, ROCK_DARK)
						}
				}
				// Its brow: a ledge of rock over it, slanting as it feels.
				const slant =
					mood === 'yuck'
						? 2.4
						: mood === 'shout'
							? 1
							: mood === 'yum' || mood === 'full'
								? -1
								: mood === 'eating'
									? 0
									: 0.5
				for (let i = 0; i < EYE_W + 4; i++) {
					// Toward the middle, it's lower, cross; higher, delighted.
					const inward = side < 0 ? i : EYE_W + 3 - i
					const drop = Math.round((slant * inward) / 6)
					const by = y0 - BIG * (5 - drop)
					rect(
						x0 - BIG * 2 + i * BIG,
						by,
						BIG,
						BIG * (mood === 'yuck' ? 4 : 3),
						ROCK_DARK,
					)
					rect(x0 - BIG * 2 + i * BIG, by - BIG, BIG, BIG, ROCK_LIT)
				}
				// Blushing, delighted.
				if (mood === 'yum' || mood === 'full') {
					rect(
						cx - side * BIG * 2 + side * BIG * 4 - BIG * 3,
						EYE_Y + BIG * 8,
						BIG * 6,
						BIG * 2,
						BLUSH,
					)
				}
			}
			// Angry: a vein popping on its brow, a red cross of four hooks.
			if (mood === 'yuck') {
				// On its forehead, over its left brow's inside end.
				const vx = MIDDLE - EYE_APART + BIG * 6
				const vy = EYE_Y - BIG * 19
				const pulse = (now >> 3) % 2 ? BIG : 0
				for (const [dx, dy] of [
					[-1, -1],
					[1, -1],
					[-1, 1],
					[1, 1],
				]) {
					// Each an L, its corner in toward the middle, its arms running
					// out from it; a darker edge along their outsides.
					const x = vx + dx * (BIG + pulse)
					const y = vy + dy * (BIG + pulse)
					const along = dx < 0 ? x - BIG * 2 : x
					const down = dy < 0 ? y - BIG * 2 : y
					rect(along, y + dy * BIG, BIG * 3, BIG, ANGRY_DARK)
					rect(x + dx * BIG, down, BIG, BIG * 3, ANGRY_DARK)
					rect(along, y, BIG * 3, BIG, ANGRY_RED)
					rect(x, down, BIG, BIG * 3, ANGRY_RED)
				}
			}
			// Its nose: a bridge down from between its eyes, widening into a
			// round tip, lit down its left, shaded down its right, a glint on
			// its tip, its nostrils, and its shadow under it.
			const NOSE = [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 7, 8, 8, 8, 8, 7, 6]
			const noseTop = EYE_Y + BIG * 2
			NOSE.forEach((half, row) => {
				const y = noseTop + row * BIG
				rect(MIDDLE - half * BIG, y, BIG, BIG, ROCK)
				rect(MIDDLE - (half - 1) * BIG, y, (half - 1) * BIG, BIG, ROCK_LIT)
				rect(MIDDLE, y, half * BIG, BIG, ROCK_SHADE)
			})
			const tip = noseTop + BIG * 12
			rect(MIDDLE - BIG * 4, tip, BIG * 2, BIG * 2, NOSE_TIP)
			rect(MIDDLE - BIG * 5, tip + BIG * 4, BIG * 2, BIG, NOSTRIL)
			rect(MIDDLE + BIG * 3, tip + BIG * 4, BIG * 2, BIG, NOSTRIL)
			rect(
				MIDDLE - BIG * 5,
				noseTop + BIG * NOSE.length,
				BIG * 13,
				BIG,
				ROCK_DARK,
			)
			rect(
				MIDDLE - BIG * 3,
				noseTop + BIG * (NOSE.length + 1),
				BIG * 9,
				BIG,
				ROCK_SHADE,
			)

			// Its mouth: a cave, open as wide as it wants, chewing, or shut.
			// The latest of whatever it's eating.
			const eating = show.eating[show.eating.length - 1]
			const sinceEat = eating ? now - eating.at : 0
			// A chef: wide open as they jump in, then chomping.
			const flying = eating?.kind === CHEF ? CHEF_JUMP : FLY_IN
			const chewing = eating?.kind === CHEF ? CHEF_CHEW : EAT_TICKS - FLY_IN
			const want =
				unrolled(now) > 0
					? 0.5
					: mood === 'full' && eating?.kind !== CHEF
						? 0
						: eating
							? sinceEat < flying
								? 1
								: Math.abs(
										Math.cos(((sinceEat - flying) / chewing) * Math.PI * 3),
									)
							: (talking(now) ??
								(mood === 'yuck'
									? now - (show.last?.judgedAt ?? 0) < 20
										? 1
										: 0.1
									: wanted(show, now) === CHEF
										? 1
										: target && target.d < 260
											? 0.75
											: 0.3 + 0.06 * Math.sin(now / 40)))
			const quick = (eating && sinceEat >= flying) || talking(now) !== undefined
			open += (want - open) * (quick ? 0.55 : 0.2)
			const mouthTop = TOP - PATH_BACK - MOUTH_SHUT - open * MOUTH_OPEN
			const floor = TOP - PATH_BACK + 2
			// Its lips: rock lit round the top, the arch of it.
			for (let x = -MOUTH_HALF - BIG * 3; x < MOUTH_HALF + BIG * 3; x += BIG) {
				const u = x / (MOUTH_HALF + BIG * 3)
				const lip =
					mouthTop -
					BIG * 3 +
					(floor - mouthTop) * (1 - Math.sqrt(1 - u * u)) * 0.6
				rect(MIDDLE + x, lip, BIG, floor - lip, x < 0 ? ROCK_LIT : ROCK)
			}
			for (let x = -MOUTH_HALF - BIG; x < MOUTH_HALF + BIG; x += BIG) {
				const u = Math.min(1, Math.abs(x) / MOUTH_HALF)
				const arch =
					mouthTop + (floor - mouthTop) * (1 - Math.sqrt(1 - u * u)) * 0.6
				// Edged in dark rock, so it stands out from the face.
				rect(MIDDLE + x, arch - BIG * 2, BIG, floor - arch + BIG * 2, ROCK_DARK)
				if (Math.abs(x) < MOUTH_HALF)
					rect(MIDDLE + x, arch, BIG, floor - arch, MOUTH_DARK)
			}
			if (open > 0.3) {
				// Its tongue, along the bottom.
				const half = MOUTH_HALF * 0.7
				rect(MIDDLE - half, floor - BIG * 4, half * 2, BIG * 4, TONGUE)
				rect(
					MIDDLE - half + BIG,
					floor - BIG * 5,
					half * 2 - BIG * 2,
					BIG,
					TONGUE,
				)
				rect(
					MIDDLE - half + BIG * 2,
					floor - BIG * 5,
					half - BIG * 2,
					BIG,
					TONGUE_LIT,
				)
				rect(MIDDLE - BIG / 2, floor - BIG * 4, BIG, BIG * 2, '#a84858')
			}
			// Its teeth: stone, down from its top lip, and two up at the corners.
			for (const t of [-0.55, -0.2, 0.2, 0.55]) {
				const x = MIDDLE + t * MOUTH_HALF
				const u = t
				const arch =
					mouthTop + (floor - mouthTop) * (1 - Math.sqrt(1 - u * u)) * 0.6
				const long = Math.max(2, Math.round(3 * Math.min(1, open * 2)))
				for (let k = 0; k < long; k++) {
					const w = (long - k) * 2
					rect(
						x - (w / 2) * BIG,
						arch + k * BIG,
						w * BIG,
						BIG,
						k === long - 1 ? TOOTH_SHADE : TOOTH,
					)
				}
			}
			for (const side of [-1, 1]) {
				const x = MIDDLE + side * (MOUTH_HALF - BIG * 6)
				rect(x - BIG, floor - BIG * 4, BIG * 3, BIG * 3, TOOTH)
				rect(x, floor - BIG * 5, BIG, BIG, TOOTH)
			}
			cells.flush()

			// Its thought bubble, over its head.
			bubble(ctx, image, now)

			// What it's just said, big, over its head: not "FEED ME!" over the
			// start's own big words.
			const says = show.says
			const since = says ? now - says.at : SAID_FOR
			if (
				says &&
				since < SAID_FOR &&
				world.minigame?.announce?.() !== 'FEED ME!'
			) {
				const text = says.shown.toUpperCase()
				const jitter = since < 30 ? snap(Math.sin(since * 2.3) * 3) : 0
				const out = cellBatch(ctx)
				const lines = [text]
				// Edged dark all round, and its shadow under it: read over sky or snow.
				lines.forEach((line, k) => {
					const y = SAID_Y + k * SAID_CELL * 9
					for (const [dx, dy] of [
						[-1, -1],
						[0, -1],
						[1, -1],
						[-1, 0],
						[1, 0],
						[-1, 1],
						[0, 1],
						[1, 1],
						[0, 2],
					])
						letters(
							out,
							line,
							SAID_X + jitter + dx * SAID_CELL,
							y + dy * SAID_CELL,
							SAID_CELL,
							'#2b1f1a',
						)
				})
				out.flush()
				lines.forEach((line, k) => {
					const y = SAID_Y + k * SAID_CELL * 9
					letters(out, line, SAID_X + jitter, y, SAID_CELL, '#ffd23f')
				})
				out.flush()
			}
		},
	)

	/**
	 * Its thought bubble, over its head to the right, for everyone: what it
	 * wants just now. It's thought of a puff at a time, up from its eye, each
	 * time it changes its mind; a bar along its bottom runs down till it
	 * does, red and jiggling at the end. A chef it wants, them in it, in a
	 * chef's hat; and between chefs, it's thinking, three dots.
	 */
	function bubble(
		ctx: CanvasRenderingContext2D,
		image: DrawPainting['image'],
		now: number,
	) {
		const craving = show.craving
		const want = wanted(show, now)
		const since =
			want === NOTHING ? now - craving.since + 999 : now - craving.since
		const left = craving.until - now
		// Nearly time to change its mind: jiggling.
		const jiggle =
			Number.isFinite(left) && left < 120 && want !== NOTHING
				? Math.round(Math.sin(now * 1.3)) * BIG
				: 0
		// The trail of puffs up to it from its eye, one at a time.
		for (const [k, [x, y]] of TRAIL.entries()) {
			if (since < k * PUFF_EVERY && want !== NOTHING) break
			const art = cachedArt(
				`feed-puff-${k}`,
				(k + 3) * BIG * 2,
				(k + 3) * BIG * 2,
				(c) => paintCloud(c, cloudPuff(k + 3)),
				1,
			)
			ctx.drawImage(
				art,
				snap(x - art.width / 2, BIG),
				snap(y - art.height / 2, BIG),
			)
		}
		if (since < TRAIL.length * PUFF_EVERY && want !== NOTHING) return
		const cloud = cachedArt(
			'feed-bubble',
			BUBBLE_W,
			BUBBLE_H,
			(c) => paintCloud(c, cloudShape),
			1,
		)
		const x0 = snap(BUBBLE_X - BUBBLE_W / 2 + jiggle, BIG)
		const y0 = snap(BUBBLE_Y - BUBBLE_H / 2, BIG)
		ctx.drawImage(cloud, x0, y0)
		const cx = x0 + BUBBLE_W / 2
		const cy = y0 + BUBBLE_H / 2 - 6
		const cells = cellBatch(ctx)
		const blob = (x: number, y: number, w: number, h: number, c: string) => {
			cells.fillStyle = c
			cells.fillRect(snap(x), snap(y), snap(w), snap(h))
		}
		/** What it's worth, if it's more than one, gold, in the corner. */
		const worth = (n: number) => {
			const text = `+${n}`
			letters(cells, text, cx + 80, cy + 10, 4, '#c08f12')
			letters(cells, text, cx + 80, cy + 8, 4, '#ffd23f')
			cells.flush()
		}
		if (want === NOTHING) {
			// Thinking what it wants: loading, a bar filling up till it's
			// thought of it; before it's started to, blocks running along it.
			letters(cells, 'THINKING', cx, cy - 30, 4, CLOUD_EDGE)
			// Its blocks a whole number of cells apart, the gaps between
			// wide enough not to close up when the game's drawn small.
			const slots = 8
			const block = 10
			const gap = 8
			const bar = 8 + slots * (block + gap) - gap + 8
			const left = snap(cx - bar / 2)
			blob(left, cy + 2, bar, 26, CLOUD_EDGE)
			blob(left + 4, cy + 6, bar - 8, 18, CLOUD)
			const fill =
				craving.kind >= 0
					? Math.max(0, Math.min(1, 1 - (craving.since - now) / THINK_TICKS))
					: -1
			const lit = Math.round(fill * slots)
			const running = (now >> 3) % (slots + 3)
			for (let k = 0; k < slots; k++) {
				const on = fill >= 0 ? k < lit : k <= running && k > running - 3
				if (on) blob(left + 8 + k * (block + gap), cy + 8, block, 14, LOADED)
			}
			cells.flush()
			return
		}
		// Its time running out, along its bottom.
		if (Number.isFinite(craving.until)) {
			const share = Math.max(0, left / (craving.until - craving.since))
			const w = 132
			blob(cx - w / 2 - 2, cy + 54, w + 4, 10, CLOUD_EDGE)
			blob(
				cx - w / 2,
				cy + 56,
				w * share,
				6,
				left < 180 ? '#d23a3a' : '#5d9a3c',
			)
			cells.flush()
		}
		if (want === CHEF) {
			// A chef: a chef's hat, big, on nobody in particular.
			const hat = hatArt({ kind: 'chefHat', colour: '#d23a3a' })
			const k = 4
			paintPicture(
				ctx,
				image,
				hat.src,
				snap(cx - (hat.width * k) / 2),
				snap(cy - (hat.height * k) / 2 - 4),
				hat.width * k,
				hat.height * k,
			)
			worth(chefWorth(chefsEaten(show)))
			return
		}
		const from = COOKED_FROM.get(want)
		if (from === undefined) {
			// To fetch: big, as it is.
			food(ctx, image, want, cx, cy, 3)
			return
		}
		// To cook: big, cooked, and under it what it's cooked from, and a flame.
		food(ctx, image, want, cx, cy - 14, 3)
		food(ctx, image, from, cx - 20, cy + 36, 1.5)
		paintPicture(
			ctx,
			image,
			FLAME.src,
			snap(cx + 10),
			snap(cy + 26),
			FLAME.width * 1.5,
			FLAME.height * 1.5,
		)
		worth(2)
	}

	// The kitchen, on the left, and the mountain's larder, on the right: each
	// an awning, its baskets of food hung under it, and its oven, fire in it,
	// cooking.
	const kitchens = layer(
		'feed-kitchens',
		'platform',
		FIELD_TOP,
		SEEN_HEIGHT,
		(ctx, now, image) => {
			PANTRIES.forEach((pantry, p) => {
				const { side } = pantry
				const colour = AWNINGS[p]
				const cells = cellBatch(ctx)
				const rect = (
					x: number,
					y: number,
					w: number,
					h: number,
					c: string,
				) => {
					cells.fillStyle = c
					cells.fillRect(snap(x), snap(y), snap(w), snap(h))
				}
				const hung = basketsOf(show.stock)
					.map((basket, k) => ({ ...basket, k }))
					.filter((basket) => basket.pantry === p)
				// What it wants, raw: its basket's lit up. Nothing, wanting
				// nothing or chefs (both below any food's place).
				const want = wanted(show, now)
				const raw = COOKED_FROM.get(want) ?? want
				const xs = hung.map((basket) => basket.x)
				// Just past its oven, at the one end.
				const from = Math.min(...xs) - (side < 0 ? 22 : 34)
				const to = Math.max(...xs) + (side < 0 ? 34 : 22)
				const ground = GROUND_Y
				const beam = ground - BEAM_UP
				// Its posts, and the beam across them.
				for (const x of [from, to - 8]) {
					rect(x, beam, 8, BEAM_UP - PATH_BACK, WOOD)
					rect(x, beam, 2, BEAM_UP - PATH_BACK, WOOD_LIT)
					rect(x + 6, beam, 2, BEAM_UP - PATH_BACK, WOOD_SHADE)
				}
				rect(from - 4, beam - 6, to - from + 8, 10, WOOD)
				rect(from - 4, beam - 6, to - from + 8, 2, WOOD_LIT)
				rect(from - 4, beam + 2, to - from + 8, 2, WOOD_SHADE)
				// Its canopy: stripes, its colour and white, scalloped along the bottom.
				const top = beam - 6 - CANOPY
				for (let x = from - 12, k = 0; x < to + 12; x += 16, k++) {
					const c = k % 2 ? AWNING_WHITE : colour
					rect(x, top, 16, CANOPY, c)
					rect(x + 2, top + CANOPY, 12, 4, c)
					rect(x + 4, top + CANOPY + 4, 8, 2, c)
				}
				rect(from - 16, top - 6, to - from + 32, 8, WOOD_SHADE)
				rect(from - 16, top - 6, to - from + 32, 2, WOOD_LIT)
				cells.flush()

				// Each basket, on its rope, its food sticking up out of it, bobbing
				// as it's jumped into.
				for (const { kind, x, k } of hung) {
					const since = now - show.baskets[k]
					const bob =
						since >= 0 && since < BOB_FOR
							? -snap(Math.sin((since / BOB_FOR) * Math.PI) * 14)
							: 0
					const bottom = ground - BASKET_UP + bob
					const rimY = bottom - 20
					rect(x - 1, beam + 4, 2, rimY - beam - 4, ROPE)
					const art = FOOD_ART[kind]
					// What it wants (or what cooks into it): its basket flashing
					// gold, twinkling, so it's found at a glance.
					const flash = kind === raw && (now >> 4) % 2 === 0
					if (kind === raw) {
						const twinkle = (now >> 3) % 3
						if (twinkle === 0)
							rect(x - BASKET_HALF - 10, rimY - 6, 4, 4, '#ffffff')
						if (twinkle === 1)
							rect(x + BASKET_HALF + 6, rimY + 4, 4, 4, '#ffffff')
					}
					cells.flush()
					// The food, sunk in it a little.
					food(ctx, image, kind, x, rimY - art.height / 2 + 6)
					// The basket: wicker, woven, its rim lit; or, flashing, gold.
					const lit = flash ? GLOW_LIT : WICKER_LIT
					const weave = flash ? GLOW : WICKER
					const shade = flash ? GLOW_SHADE : WICKER_SHADE
					rect(x - BASKET_HALF, rimY, BASKET_HALF * 2, 4, lit)
					rect(x - BASKET_HALF + 2, rimY + 4, BASKET_HALF * 2 - 4, 12, weave)
					rect(x - BASKET_HALF + 4, rimY + 16, BASKET_HALF * 2 - 8, 4, shade)
					for (let wx = x - BASKET_HALF + 4; wx < x + BASKET_HALF - 4; wx += 6)
						rect(wx, rimY + 6 + ((wx >> 1) % 2) * 4, 4, 2, shade)
					// Bumped: a burst of stars.
					if (since >= 0 && since < 10)
						for (const [dx, dy] of [
							[-1, 0],
							[1, 0],
							[0, 1],
						]) {
							const d = 20 + since * 2
							rect(x + dx * d - 2, bottom + dy * d - 2, 4, 4, '#ffd23f')
						}
					cells.flush()
				}

				// The oven: a brick dome on a stone plinth, its door toward the
				// valley, fire in it, a chimney on top smoking.
				const ox = ovenX(p)
				const og = groundY(ox) - PATH_BACK + 4
				const oven = show.ovens[p]
				rect(ox - OVEN_HALF - 4, og - PLINTH, OVEN_HALF * 2 + 8, PLINTH, STONE)
				rect(ox - OVEN_HALF - 4, og - PLINTH, OVEN_HALF * 2 + 8, 2, STONE_LIT)
				for (let row = 0; row < OVEN_UP - PLINTH; row += 2) {
					const u = row / (OVEN_UP - PLINTH)
					const half = OVEN_HALF * Math.sqrt(Math.max(0, 1 - u * u))
					const y = og - PLINTH - row - 2
					rect(ox - half, y, half, 2, row % 8 < 2 ? MORTAR : BRICK_LIT)
					rect(ox, y, half, 2, row % 8 < 2 ? MORTAR : BRICK)
					if (half > 6) rect(ox + half - 6, y, 6, 2, BRICK_SHADE)
				}
				// Its chimney.
				const chimney = ox - side * 10
				rect(chimney - 6, og - OVEN_UP - 14, 12, 18, BRICK_SHADE)
				rect(chimney - 6, og - OVEN_UP - 14, 4, 18, BRICK)
				// Its door, the fire glowing in it, and what's cooking.
				rect(
					ox - DOOR_HALF - 4,
					og - PLINTH - DOOR_UP - 4,
					DOOR_HALF * 2 + 8,
					DOOR_UP + 4,
					BRICK_SHADE,
				)
				rect(
					ox - DOOR_HALF,
					og - PLINTH - DOOR_UP,
					DOOR_HALF * 2,
					DOOR_UP,
					MOUTH_DARK,
				)
				const flick = (now >> 2) % 3
				const hot = oven.length > 0
				for (let k = 0; k < 5; k++) {
					const fx = ox - DOOR_HALF + 4 + k * 6
					const fh = 6 + ((k + flick) % 3) * 3 + (hot ? 6 : 0)
					rect(fx, og - PLINTH - fh, 4, fh, FIRE[(k + flick) % 3])
				}
				cells.flush()
				// Whatever's in it, side by side, the first in front.
				for (const [k, [kind]] of [...oven.entries()].reverse())
					food(
						ctx,
						image,
						kind,
						ox + (k - (oven.length - 1) / 2) * 10,
						og - PLINTH - DOOR_UP / 2 - 4,
						0.8,
					)
				// Smoke, puffing out of the chimney, more and greyer cooking:
				// round cartoon puffs, a highlight up their left, shaded under,
				// swelling as they rise and drift off away from the mountain,
				// see-through, fading as they go. Each cell's drawn once, as
				// the most solid puff over it, so where they overlap isn't
				// any darker.
				const puffs = cellBatch(ctx)
				const every = hot ? 14 : 32
				const count = 6
				const life = every * count
				const tones = hot ? SMOKE_HOT : SMOKE_IDLE
				const smoke = new Map<number, { tone: string; solid: number }>()
				const cx0 = snap(chimney)
				const cy0 = snap(og - OVEN_UP - 16)
				for (let k = 0; k < count; k++) {
					const u = ((now + k * every) % life) / life
					const rise = u * (hot ? 100 : 70)
					const r = 5 + u * (hot ? 12 : 9)
					const cx = side * rise * 0.4 + Math.sin((now + k * 29) / 16) * 3 * u
					const cy = -rise
					// Fading in steps, as everything's drawn: solid, then less.
					const solid = (Math.ceil((1 - u) * 4) / 4) * 0.7
					if (solid <= 0) continue
					const R = Math.ceil(r / CELL) + 1
					const gx0 = Math.round(cx / CELL)
					const gy0 = Math.round(cy / CELL)
					for (let gy = -R; gy <= R; gy++)
						for (let gx = -R; gx <= R; gx++) {
							const dx = gx * CELL
							const dy = gy * CELL
							if (dx * dx + dy * dy > r * r) continue
							const hx = dx + r * 0.35
							const hy = dy + r * 0.35
							const tone =
								hx * hx + hy * hy < (r * 0.4) ** 2
									? tones[0]
									: dx + dy > r * 0.5 || dy > r * 0.6
										? tones[2]
										: tones[1]
							const key = (gx0 + gx) * 4096 + (gy0 + gy)
							const was = smoke.get(key)
							if (!was || solid > was.solid) smoke.set(key, { tone, solid })
						}
				}
				for (const [key, { tone, solid }] of smoke) {
					const gx = Math.round(key / 4096)
					const gy = key - gx * 4096
					puffs.fillStyle = seeThrough(tone, solid)
					puffs.fillRect(cx0 + gx * CELL, cy0 + gy * CELL, CELL, CELL)
				}
				puffs.flush()
			})
		},
	)

	// The food lying about, and flying into its mouth.
	const field = layer(
		'feed-food',
		'boost',
		FIELD_TOP,
		SEEN_HEIGHT,
		(ctx, now, image) => {
			for (const f of show.foods) {
				if (f.carrier !== undefined) continue
				// About to go: blinking.
				const left = LIE_TICKS - f.still
				if (left < BLINK_TICKS && (now >> 3) % 2 === 0) continue
				food(ctx, image, f.kind, f.x, f.y, 1, f.spin)
			}
			// Everything it's eating, flying in.
			for (const eating of show.eating) {
				if (eating.kind === CHEF) continue
				const t = (now - eating.at) / FLY_IN
				if (t >= 1) continue
				const x = eating.fromX + (MIDDLE - eating.fromX) * t
				const y =
					eating.fromY +
					(TOP - 60 - eating.fromY) * t -
					Math.sin(t * Math.PI) * 50
				food(ctx, image, eating.kind, x, y, 1.2 - t * 0.5, t * 6)
			}
		},
	)

	/**
	 * A chef in its mouth: its upper jaw again, over them, so they're in
	 * it, behind its lip and teeth, as it shuts on them. Everything over
	 * its open mouth, from over their head down: the rock of its face
	 * (painted already, in its body), its lip, edged dark, and its teeth,
	 * just as the mountain draws them, as open as it is now.
	 */
	function jawOver(ctx: CanvasRenderingContext2D, now: number) {
		const eating = show.eating.find((e) => e.kind === CHEF)
		if (!eating || now - eating.at >= CHEF_GONE) return
		const left = MIDDLE - MOUNTAIN_HALF
		const top = TOP - MOUNTAIN_HIGH - 60
		const body = mountainBody()
		const floor = TOP - PATH_BACK + 2
		const mouthTop = TOP - PATH_BACK - MOUTH_SHUT - open * MOUTH_OPEN
		const from = floor - JAW_OVER
		const cells = cellBatch(ctx)
		const rect = (x: number, y: number, w: number, h: number, c: string) => {
			if (h <= 0) return
			cells.fillStyle = c
			cells.fillRect(snap(x, BIG), snap(y, BIG), w, snap(h, BIG))
		}
		const archAt = (x: number) => {
			const u = Math.min(1, Math.abs(x) / MOUTH_HALF)
			return mouthTop + (floor - mouthTop) * (1 - Math.sqrt(1 - u * u)) * 0.6
		}
		for (let x = -MOUTH_HALF - BIG; x < MOUTH_HALF + BIG; x += BIG) {
			const u = x / (MOUTH_HALF + BIG * 3)
			const lip =
				mouthTop -
				BIG * 3 +
				(floor - mouthTop) * (1 - Math.sqrt(1 - u * u)) * 0.6
			const arch = archAt(x)
			const edge = snap(arch - BIG * 2, BIG)
			const rockFrom = Math.max(snap(lip, BIG), from)
			// Its face, down to its lip.
			if (rockFrom > from)
				ctx.drawImage(
					body,
					MIDDLE + x - left,
					from - top,
					BIG,
					rockFrom - from,
					MIDDLE + x,
					from,
					BIG,
					rockFrom - from,
				)
			rect(MIDDLE + x, rockFrom, BIG, edge - rockFrom, x < 0 ? ROCK_LIT : ROCK)
			rect(
				MIDDLE + x,
				Math.max(edge, from),
				BIG,
				(Math.abs(x) < MOUTH_HALF ? snap(arch, BIG) : floor) -
					Math.max(edge, from),
				ROCK_DARK,
			)
		}
		for (const t of [-0.55, -0.2, 0.2, 0.55]) {
			const x = MIDDLE + t * MOUTH_HALF
			const arch = archAt(t * MOUTH_HALF)
			const long = Math.max(2, Math.round(3 * Math.min(1, open * 2)))
			for (let k = 0; k < long; k++) {
				const w = (long - k) * 2
				rect(
					x - (w / 2) * BIG,
					arch + k * BIG,
					w * BIG,
					BIG,
					k === long - 1 ? TOOTH_SHADE : TOOTH,
				)
			}
		}
		cells.flush()
	}

	/**
	 * How far its tongue's unrolled, 0 to 1, down out of its mouth, over the
	 * path, into its throat: just before the camera goes down to the party,
	 * so the way down's plain to see.
	 */
	const unrolled = (now: number) =>
		show.partyAt < 0
			? 0
			: Math.max(
					0,
					Math.min(1, (now - (show.partyAt - UNROLL_FROM)) / UNROLL_TICKS),
				)

	/** Its tongue, out of its mouth, down over the path to its throat. */
	function tongueOut(ctx: CanvasRenderingContext2D, now: number) {
		const u = unrolled(now)
		if (u <= 0) return
		const from = TOP - PATH_BACK - BIG * 4
		// Down past the top of the ground's own picture (the throat's drawn
		// on in it), so it's never cut off where the two meet.
		const to = UNDER_TOP + BIG * 2
		const end = snap(from + (to - from) * u * (2 - u), BIG)
		const throatEnd = snap(caveRoof(MIDDLE) + BIG * 3, BIG)
		const tipY = snap(PARTY_FLOOR - TONGUE_HANGS_OVER, BIG)
		// Behind the path, going down under it: seen through it, the path
		// over every other cell of it, a chequerboard.
		const pathFrom = TOP - PATH_BACK + 2
		const pathTo = THROAT_TOP
		const seen = (x: number, y: number) =>
			y < pathFrom ||
			y >= pathTo ||
			(Math.round(x / BIG) + Math.round(y / BIG)) % 2 !== 0
		const cells = cellBatch(ctx)
		// Its throat, under the path, going down: seen through it too.
		for (let y = pathFrom; y < to; y += BIG)
			for (let x = MIDDLE - THROAT_MOST; x < MIDDLE + THROAT_MOST; x += BIG) {
				const c = seen(x, y) ? throatAt(x, y, throatEnd) : undefined
				if (!c) continue
				cells.fillStyle = c
				cells.fillRect(snap(x, BIG), y, BIG, BIG)
			}
		const narrowTo = TOP + SOIL_FROM
		for (let y = from; y < end + BIG * 2; y += BIG) {
			// As wide as it is in its mouth, at the top, thinning quickly to
			// the slide's width, down its throat, and on down it as it goes.
			const v = Math.min(1, (y - from) / (narrowTo - from))
			const tip = y >= end
			if (tip && u >= 1) break
			const wide =
				snap(
					2 *
						(TONGUE_SLIDE_HALF +
							(TONGUE_HALF - TONGUE_SLIDE_HALF) * (1 - v) ** 3),
					BIG,
				) - (tip ? BIG * 2 * (1 + (y - end) / BIG) : 0)
			if (wide <= 0) continue
			const middle = y < THROAT_TOP ? MIDDLE : tongueAt(y, now, throatEnd, tipY)
			const left = snap(middle - wide / 2, BIG)
			const groove = Math.floor(wide / BIG / 2) * BIG
			for (let x = left; x < left + wide; x += BIG) {
				if (!seen(x, y)) continue
				const at = x - left
				cells.fillStyle =
					at < BIG
						? TONGUE_LIT
						: at >= wide - BIG || at === groove
							? TONGUE_GROOVE
							: TONGUE
				cells.fillRect(x, y, BIG, BIG)
			}
		}
		cells.flush()
	}

	// In front: food being carried, up over heads; and how far each oven's got.
	const front = layer(
		'feed-front',
		'furby',
		FIELD_TOP,
		SEEN_HEIGHT + 900,
		(ctx, now, image) => {
			jawOver(ctx, now)
			tongueOut(ctx, now)
			for (const f of show.foods)
				if (f.carrier !== undefined) food(ctx, image, f.kind, f.x, f.y)
			const cells = cellBatch(ctx)
			const rect = (x: number, y: number, w: number, h: number, c: string) => {
				cells.fillStyle = c
				cells.fillRect(snap(x), snap(y), snap(w), snap(h))
			}
			// How far along each thing in each oven is: a bar each, over it.
			PANTRIES.forEach((_, p) => {
				const ox = ovenX(p)
				show.ovens[p].forEach(([, since], k) => {
					const y = groundY(ox) - OVEN_UP - 50 - k * 18
					const share = Math.min(1, (now - since) / COOK_TICKS)
					const nearly = share > 0.75 && (now >> 2) % 2 === 0
					rect(ox - 34, y - 4, 68, 16, '#1d1c1f')
					rect(ox - 30, y, snap(60 * share), 8, nearly ? '#ffffff' : '#f2782a')
				})
			})
			cells.flush()
			// At the party: confetti, falling.
			const p = panned(show, now)
			if (p > 0.6) {
				const conf = cellBatch(ctx)
				for (let k = 0; k < 70; k++) {
					const x =
						MIDDLE -
						CAVE_HALF +
						hash(k, 1) * CAVE_HALF * 2 +
						Math.sin((now + k * 13) / 15) * 10
					const y =
						PARTY_FLOOR -
						CAVE_HIGH +
						((now * (1 + hash(k, 2)) + hash(k, 3) * 600) % (CAVE_HIGH + 20))
					conf.fillStyle = BALLOONS[k % BALLOONS.length]
					conf.fillRect(snap(x), snap(y), (now + k) % 20 < 10 ? 4 : 2, 4)
				}
				conf.flush()
			}
		},
	)

	// Under it all, in the ground: the soil, and the cave in it, the way down
	// to it from its mouth, and the party there.
	const UNDER_TOP = GROUND_Y - 20
	const under = layer(
		'feed-under',
		'secret',
		UNDER_TOP,
		SOIL_TO - UNDER_TOP,
		(ctx, now, image) => {
			const height = SOIL_TO - UNDER_TOP
			const soil = cachedArt(
				'feed-soil',
				SEEN_WIDTH,
				height,
				(art) => paintSoil(art, UNDER_TOP),
				1,
			)
			ctx.drawImage(soil, FIELD_LEFT, UNDER_TOP, SEEN_WIDTH, height)
			// Nothing more to see, till the camera's on its way down.
			if (unrolled(now) <= 0 && world.cameraY() < 300) return
			party(ctx, now, image)
		},
	)

	/** The party, in the cave: balloons, bunting, a banner, a table and a cake, a disco ball, and everything that's been eaten, dancing. */
	function party(
		ctx: CanvasRenderingContext2D,
		now: number,
		image: DrawPainting['image'],
	) {
		const cells = cellBatch(ctx)
		const rect = (x: number, y: number, w: number, h: number, c: string) => {
			cells.fillStyle = c
			cells.fillRect(snap(x), snap(y), snap(w), snap(h))
		}
		const roofMid = caveRoof(MIDDLE)
		// Its throat, down into the cave from its mouth: flared open under
		// the path, narrowing, ribbed, and flared again where it comes out
		// through the cave's roof; its tongue down it, a slide, out the
		// bottom and hanging down into the party, swaying.
		const throatEnd = snap(roofMid + BIG * 3, BIG)
		const tipY = snap(PARTY_FLOOR - TONGUE_HANGS_OVER, BIG)
		// Opened up, top down, behind its tongue as it comes down into it.
		const dug =
			show.partyAt < 0
				? 1
				: Math.max(
						0,
						Math.min(
							1,
							(now - (show.partyAt - UNROLL_FROM + UNROLL_TICKS * 0.7)) /
								DIG_TICKS,
						),
					)
		const dugTo = THROAT_TOP + snap((tipY - THROAT_TOP) * dug, BIG)
		for (let y = THROAT_TOP; y < Math.min(dugTo, throatEnd); y += BIG)
			for (let x = MIDDLE - THROAT_MOST; x < MIDDLE + THROAT_MOST; x += BIG) {
				const c = throatAt(x, y, throatEnd)
				if (c) rect(x, y, BIG, BIG, c)
			}
		// The slide: a ribbon of tongue, lit down its left, a groove down
		// its middle, shaded down its right; its tip rounded.
		for (let y = THROAT_TOP; y < Math.min(dugTo, tipY + BIG); y += BIG) {
			const x = snap(tongueAt(y, now, throatEnd, tipY) - 14, BIG)
			const tip = dug >= 1 ? (y - (tipY - BIG * 2)) / BIG : -1
			if (tip >= 1) {
				rect(x + BIG * tip, y, BIG * (7 - tip * 2), BIG, TONGUE_GROOVE)
				continue
			}
			rect(x, y, BIG, BIG, TONGUE_LIT)
			rect(x + BIG, y, BIG * 5, BIG, TONGUE)
			rect(x + BIG * 3, y, BIG, BIG, TONGUE_GROOVE)
			rect(x + BIG * 6, y, BIG, BIG, TONGUE_GROOVE)
		}
		// Bunting, swagged across under its roof.
		for (const [a, b, sag] of [
			[-400, 0, 50],
			[0, 400, 50],
			[-300, 300, 90],
		]) {
			for (let k = 0; k <= 24; k++) {
				const u = k / 24
				const x = MIDDLE + a + (b - a) * u
				const y = roofMid + 70 + sag * 4 * u * (1 - u) + (a === -300 ? 40 : 0)
				rect(x, y, 6, 2, '#f6f1e6')
				if (k % 2 === 0 && k < 24) {
					const c = BALLOONS[(k / 2 + (a + 400) / 100) % BALLOONS.length]
					for (let r = 0; r < 6; r++)
						rect(x + r, y + 2 + r * 2, 12 - r * 2, 2, c)
				}
			}
		}
		// The banner across its back wall.
		const bw = 300
		const by = roofMid + 170
		rect(MIDDLE - bw / 2, by, bw, 60, '#f6f1e6')
		rect(MIDDLE - bw / 2, by + 56, bw, 4, '#d9d2c2')
		cells.flush()
		letters(cells, 'PARTY!', MIDDLE, by + 12, 6, BALLOONS[0])
		cells.flush()
		// A disco ball, turning, hung from its roof, spots of light off it.
		const ballX = MIDDLE + 200
		const ballRoof = caveRoof(ballX)
		const dy = ballRoof + 30
		rect(ballX - 1, ballRoof - 10, 2, 40, '#c8ccd4')
		for (let row = 0; row < 10; row++) {
			const half = Math.round(Math.sqrt(25 - (row - 4.5) ** 2))
			for (let col = -half; col < half; col++) {
				const lit = (col + row + (now >> 3)) % 3 === 0
				rect(
					ballX + col * BIG,
					dy + row * BIG,
					BIG,
					BIG,
					lit ? '#ffffff' : (col + row) % 2 ? '#a9aeb4' : '#d6dade',
				)
			}
		}
		cells.flush()
		const spots = cellBatch(ctx)
		for (let k = 0; k < 9; k++) {
			const a = (now / 50 + (k * Math.PI * 2) / 9) % (Math.PI * 2)
			const x = ballX - 200 + Math.cos(a) * (CAVE_HALF - 80)
			const y = PARTY_FLOOR - 180 + Math.sin(a * 2) * 120
			if (!inCave(x, y)) continue
			spots.fillStyle = seeThrough(BALLOONS[k % BALLOONS.length], 0.35)
			spots.fillRect(snap(x - 10), snap(y - 6), 20, 12)
			spots.fillRect(snap(x - 6), snap(y - 10), 12, 20)
		}
		spots.flush()
		// The table, a cloth over it, and a cake on it.
		const tableTop = PARTY_FLOOR - 44
		rect(MIDDLE - 80, tableTop, 160, 8, '#f6f1e6')
		rect(MIDDLE - 80, tableTop + 8, 160, 14, '#e8e0cc')
		for (let x = -80; x < 80; x += 16)
			rect(MIDDLE + x, tableTop + 8, 8, 14, BALLOONS[((x / 16 + 5) % 2) * 2])
		rect(MIDDLE - 70, tableTop + 22, 6, 22, WOOD_SHADE)
		rect(MIDDLE + 64, tableTop + 22, 6, 22, WOOD_SHADE)
		// The cake: three tiers, iced, candles lit.
		const cake: [number, number][] = [
			[56, 18],
			[40, 16],
			[24, 14],
		]
		let cy = tableTop
		for (const [w, h] of cake) {
			cy -= h
			rect(MIDDLE - w / 2, cy, w, h, '#f4d4dc')
			rect(MIDDLE - w / 2, cy, w, 4, '#ffffff')
			rect(MIDDLE - w / 2, cy + h - 4, w, 2, '#e8a0b4')
		}
		for (const x of [-8, 0, 8]) {
			rect(MIDDLE + x - 1, cy - 10, 2, 10, '#3a9ad9')
			rect(
				MIDDLE + x - 1,
				cy - 14 - (((now >> 3) + x) % 2) * 2,
				2,
				4,
				'#ffd23f',
			)
		}
		cells.flush()
		// Everything it's eaten, one of each, bouncing about the floor in party hats.
		const eaten = [...new Set(show.fed)].slice(0, FOOD_SPOTS.length)
		eaten.forEach((kind, k) => {
			const x = MIDDLE + FOOD_SPOTS[k % FOOD_SPOTS.length]
			const hop = Math.abs(Math.sin((now + k * 11) / 9)) * 30
			const art = FOOD_ART[kind]
			// Twice the size: guests of honour.
			const y = PARTY_FLOOR - art.height - hop
			food(ctx, image, kind, x, y, 2)
			const hat = cellBatch(ctx)
			const c = PARTY_HAT[k % PARTY_HAT.length]
			// A party hat, a cone, its bobble white.
			for (let r = 0; r < 7; r++) {
				hat.fillStyle = r === 0 ? '#ffffff' : c
				hat.fillRect(
					snap(x - r * 2),
					snap(y - art.height - 26 + r * 4),
					Math.max(4, r * 4),
					4,
				)
			}
			hat.flush()
		})
		// Balloons, bobbing, up against its roof.
		const balloons = cellBatch(ctx)
		for (let k = 0; k < 11; k++) {
			const x = snap(
				MIDDLE - CAVE_HALF + 90 + (k * (CAVE_HALF * 2 - 180)) / 10,
				BIG,
			)
			const roof = caveRoof(x)
			const y = snap(
				roof + 50 + Math.sin((now + k * 17) / 20) * 6 + (k % 3) * 22,
				BIG,
			)
			const c = BALLOONS[k % BALLOONS.length]
			// Round, a little taller than it's wide, in big cells, lit up its
			// left, a knot under it, and its string, swaying.
			for (let row = 0; row < 9; row++) {
				const half = Math.round(Math.sqrt(16 - ((row - 4) * 0.9) ** 2))
				balloons.fillStyle = c
				balloons.fillRect(x - half * BIG, y + row * BIG, half * 2 * BIG, BIG)
			}
			balloons.fillStyle = '#ffffff'
			balloons.fillRect(x - BIG * 2, y + BIG * 2, BIG, BIG * 2)
			balloons.fillStyle = c
			balloons.fillRect(x - 2, y + BIG * 9, 4, 4)
			balloons.fillStyle = '#e8e4da'
			for (let s = 0; s < 60; s += 2)
				balloons.fillRect(
					snap(x + Math.sin((s + now / 4 + k) / 8) * 3),
					y + BIG * 10 + s,
					2,
					2,
				)
		}
		balloons.flush()
	}

	return [under, valley, life, mountain, kitchens, field, front]
}

/**
 * The ground under the valley, from just under the path down past the
 * party: soil, darker the deeper, stones in it, roots at the top; and the
 * cave in it, under the mountain, its floor boards, and the shaft down to
 * it from its mouth, a slide down it like a tongue.
 */
function paintSoil(ctx: CanvasRenderingContext2D, top: number) {
	const cells = cellBatch(ctx)
	const rect = (x: number, y: number, w: number, h: number, c: string) => {
		cells.fillStyle = c
		cells.fillRect(x - FIELD_LEFT, y - top, w, h)
	}
	for (let x = FIELD_LEFT; x < FIELD_LEFT + SEEN_WIDTH; x += BIG) {
		const from = snap(groundY(x) + SOIL_FROM, BIG)
		for (let y = from; y < SOIL_TO; y += BIG) {
			const deep = Math.min(
				SOIL.length - 1,
				Math.floor((y - from) / 220 + hash(x >> 6, y >> 7) * 0.4),
			)
			let c = SOIL[deep]
			const n = hash(x >> 2, y >> 2)
			if (n < 0.006) c = SOIL_STONE
			else if (n < 0.01) c = SOIL_STONE_LIT
			if (
				y - from < 24 &&
				hash(x >> 1, 7) < 0.25 &&
				(y - from) / 4 < 1 + hash(x, 3) * 5
			)
				c = ROOT
			if (inCave(x, y)) {
				const edge =
					!inCave(x, y - BIG * 2) ||
					!inCave(x - BIG * 2, y) ||
					!inCave(x + BIG * 2, y)
				c = edge
					? CAVE_EDGE
					: hash(x >> 5, y >> 5) < 0.12
						? CAVE_WALL_LIT
						: CAVE_WALL
				// Its floor: boards, lit along the top, a seam between each.
				if (y >= PARTY_FLOOR)
					c =
						y < PARTY_FLOOR + BIG
							? FLOOR_LIT
							: (((x - MIDDLE) % 48) + 48) % 48 < BIG
								? FLOOR_SHADE
								: FLOOR
			}
			rect(x, y, BIG, BIG, c)
		}
	}
	// Stones, here and there, lit on top.
	for (let k = 0; k < 90; k++) {
		const x = snap(FIELD_LEFT + hash(k, 11) * SEEN_WIDTH, BIG)
		const y = snap(
			groundY(x) + SOIL_FROM + 30 + hash(k, 12) * (SOIL_TO - GROUND_Y - 100),
			BIG,
		)
		if (inCave(x, y) || inCave(x + 24, y + 12)) continue
		const w = 12 + Math.round(hash(k, 13) * 4) * BIG
		rect(x, y, w, BIG * 3, SOIL_STONE)
		rect(x + BIG, y - BIG, w - BIG * 2, BIG, SOIL_STONE_LIT)
	}
	cells.flush()
}
