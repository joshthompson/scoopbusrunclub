/**
 * Sheep Herder's castle (see `minigames/sheepHerder`): a classic stone Welsh
 * castle, seen from the green outside its walls, where the game's played.
 * Its gatehouse in the middle, two great drum towers either side of its
 * arch, the portcullis up; curtain walls out to a drum tower at each
 * corner, each with a slender watch turret up off it, as Conwy's and
 * Caernarfon's have; all of it in buff-grey stone, banded here and there
 * in a warmer stone, as Caernarfon's walls are, arrow slits up the towers.
 * Behind it, the mountains of Eryri; in front, a grassy bank down to the
 * green. Painted once, a cell at a time, onto a canvas the screen's size
 * (see `createCastle` in `draw/arenaSets`); its flags, the Welsh dragon
 * over the gate and each team's colour over its corner, wave on their own.
 */

/** The sky: a soft Welsh blue, paler down to the mountains. */
export const CASTLE_SKY_TOP = '#86b8dc'
export const CASTLE_SKY_BOTTOM = '#dcecf4'

/** The green outside the walls: lush grass, in shade, and darker. */
export const CASTLE_GRASS = '#5f9e45'
export const CASTLE_GRASS_SHADE = '#4f8a3a'
export const CASTLE_GRASS_DARK = '#417330'

/** The green the game's played on: mown paler than the bank, in stripes. */
export const CASTLE_LAWN = '#86bf58'
export const CASTLE_LAWN_SHADE = '#74ad4c'
export const CASTLE_LAWN_DARK = '#5f9a40'

const CELL = 2
/** The screen, and how far down the backdrop goes: to just under the back of the green. */
export const CASTLE_WIDTH = 960
export const CASTLE_HEIGHT = 476

// --- Colours --------------------------------------------------------------------
/** The stone: lit, its own, in shade, and darkest, round the back of a tower. */
const STONE_LIT = '#cbc2aa'
const STONE = '#a99f8a'
const STONE_SHADE = '#8d846f'
const STONE_DARK = '#746c5b'
/** The curtain walls, flat on, set back behind the towers: a touch darker than a tower's front. */
const WALL = '#a0967f'
/**
 * A drum tower's stone, `u` of the way across it: its rim on the left just
 * off the light, then lit, its own colour round its front, shaded, and
 * darkest round its back.
 */
const drumTone = (u: number) =>
	u < 0.06
		? STONE
		: u < 0.3
			? STONE_LIT
			: u < 0.62
				? STONE
				: u < 0.84
					? STONE_SHADE
					: STONE_DARK
/** The warmer stone it's banded with, in courses, and its joints. */
const BAND = '#9a8466'
const JOINT = 'rgba(60,52,40,0.18)'
/** Slits, windows and the passage through the gate: dark. */
const SLIT = '#3a342b'
const PASSAGE = '#2b2722'
/** The portcullis: oak, black with age, its spikes iron. */
const PORTCULLIS = '#4a3f33'
const PORTCULLIS_LIT = '#625545'
/** The mountains, far and hazy, then nearer, each lit on its sunny side. */
const FAR_PEAK = '#a9bccb'
const FAR_PEAK_LIT = '#bccbd7'
const NEAR_PEAK = '#86a094'
const NEAR_PEAK_LIT = '#98b1a3'
/** The foothills' fields, under the mountains, and their hedges. */
const FOOTHILL = '#79a85a'
const HEDGE = '#5d8c47'
/** The bank: its grass, a darker band of it in the castle's shadow, its tufts, and the odd rock. */
const BANK_SHADOW = '#4f8a3a'
const TUFT = '#4a8236'
const TUFT_LIT = '#78b458'
const ROCK = '#9a948a'
const ROCK_LIT = '#b6b0a6'
const ROCK_SHADE = '#77726a'

// --- Where everything is, on the screen ------------------------------------------
/** The foot of the walls, where the bank starts. */
export const CASTLE_FOOT = 400
/** The gatehouse: its two towers' middles and how wide, and how high their tops are (under their merlons). */
export const GATE_TOWERS = [420, 540] as const
const GATE_TOWER_W = 72
const GATE_TOWER_TOP = 188
/** The block between them, over the arch, and its top. */
const GATE_BLOCK = { from: 452, to: 508, top: 214 }
/** The arch: its middle, how wide, and how high its point is. */
export const GATE_X = 480
export const GATE_ARCH_W = 32
export const GATE_ARCH_TOP = 334
/** The corner towers: their middles, how wide, and their tops. */
export const CORNER_TOWERS = [150, 810] as const
export const CORNER_TOWER_W = 92
export const CORNER_TOWER_TOP = 208
/** Each corner tower's watch turret, off its outer side: how far from its middle, how wide, and its top. */
const TURRET_OFF = 22
const TURRET_W = 28
const TURRET_TOP = 162
/** The curtain walls' tops, between the towers; and the walls on out past the corners, lower. */
const CURTAIN_TOP = 280
const OUTER_TOP = 302
/** The merlons: how wide, the gaps between, and how high. */
const MERLON_W = 8
const MERLON_GAP = 6
const MERLON_H = 10
/** The curtain walls' very top, over their merlons. */
export const CASTLE_WALL_TOP = CURTAIN_TOP - MERLON_H
/** The wall-walk behind the merlons: what anyone up on a curtain wall stands on, a little down behind them. */
export const CASTLE_WALL_WALK = CURTAIN_TOP + 4
/** The parapet along the curtain walls' top, down the screen: what's in front of anyone on the wall-walk. */
export const CASTLE_PARAPET = { top: CASTLE_WALL_TOP, bottom: CURTAIN_TOP + 8 }
/** How far along each curtain wall goes, across the screen: from its corner tower to its gate tower. */
export const CURTAIN_SPANS = [
	[CORNER_TOWERS[0] + CORNER_TOWER_W / 2, GATE_TOWERS[0] - GATE_TOWER_W / 2],
	[GATE_TOWERS[1] + GATE_TOWER_W / 2, CORNER_TOWERS[1] - CORNER_TOWER_W / 2],
] as const

/** The gatehouse towers' sides, across the screen: in from their parapets, out over their corbels. */
const GATE_SIDES = GATE_TOWERS.map((cx) => ({
	from: cx - GATE_TOWER_W / 2,
	to: cx + GATE_TOWER_W / 2,
}))
/** A ledge out from each gatehouse tower, over its curtain wall's walk: how wide, and its top. */
const LEDGE_W = 20
const LEDGE_TOP = 240
/** Each ledge, across the screen: on the curtain wall's side of its tower. */
const LEDGES = [
	[GATE_SIDES[0].from - LEDGE_W, GATE_SIDES[0].from],
	[GATE_SIDES[1].to, GATE_SIDES[1].to + LEDGE_W],
] as const

/**
 * Everywhere up on the walls there's to stand, across the screen, and how
 * high: the curtain walls' walks; the gatehouse towers' tops and the block
 * between them, over the arch, a little down behind their merlons, as the
 * walks are; and a ledge out from each tower, up to it. `solid` is stone
 * all the way down, to run into; a ledge is only stood on, from above.
 */
export const CASTLE_WALKS: {
	from: number
	to: number
	y: number
	solid: boolean
}[] = [
	{
		from: CURTAIN_SPANS[0][0],
		to: GATE_SIDES[0].from - 4,
		y: CASTLE_WALL_WALK,
		solid: true,
	},
	{
		from: GATE_SIDES[0].from - 4,
		to: GATE_SIDES[0].to + 4,
		y: GATE_TOWER_TOP + 4,
		solid: true,
	},
	{
		from: GATE_SIDES[0].to + 4,
		to: GATE_SIDES[1].from - 4,
		y: GATE_BLOCK.top + 4,
		solid: true,
	},
	{
		from: GATE_SIDES[1].from - 4,
		to: GATE_SIDES[1].to + 4,
		y: GATE_TOWER_TOP + 4,
		solid: true,
	},
	{
		from: GATE_SIDES[1].to + 4,
		to: CURTAIN_SPANS[1][1],
		y: CASTLE_WALL_WALK,
		solid: true,
	},
	...LEDGES.map(([from, to]) => ({ from, to, y: LEDGE_TOP, solid: false })),
]

/**
 * The parapets in front of `CASTLE_WALKS`, across and down the screen:
 * for drawing again over anyone stood up there, their feet behind them.
 */
export const CASTLE_PARAPETS = [
	...CURTAIN_SPANS.map(([from, to]) => ({ from, to, ...CASTLE_PARAPET })),
	...GATE_SIDES.map(({ from, to }) => ({
		from: from - 4,
		to: to + 4,
		top: GATE_TOWER_TOP - MERLON_H,
		bottom: GATE_TOWER_TOP + 8,
	})),
	{
		from: GATE_SIDES[0].to + 4,
		to: GATE_SIDES[1].from - 4,
		top: GATE_BLOCK.top - MERLON_H,
		bottom: GATE_BLOCK.top + 8,
	},
]

/** Where each flag's pole is, its top, and which flag: the Welsh dragon over the gate, each team's colour over its corner. */
export const CASTLE_FLAGS: { x: number; top: number; flag: 'wales' | 0 | 1 }[] =
	[
		{ x: GATE_X, top: GATE_BLOCK.top - MERLON_H - 64, flag: 'wales' },
		{
			x: CORNER_TOWERS[0] - TURRET_OFF,
			top: TURRET_TOP - MERLON_H - 40,
			flag: 0,
		},
		{
			x: CORNER_TOWERS[1] + TURRET_OFF,
			top: TURRET_TOP - MERLON_H - 40,
			flag: 1,
		},
	]
/** Each flag's pole's foot: on top of what it's stood on. */
export const flagFoot = (flag: (typeof CASTLE_FLAGS)[number]['flag']) =>
	flag === 'wales' ? GATE_BLOCK.top - MERLON_H : TURRET_TOP - MERLON_H

/** A colour, `share` of the way to `toward`. */
function mix(hex: string, toward: string, share: number) {
	const at = (c: string, i: number) => Number.parseInt(c.slice(i, i + 2), 16)
	return `#${[1, 3, 5]
		.map((i) =>
			Math.round(at(hex, i) + (at(toward, i) - at(hex, i)) * share)
				.toString(16)
				.padStart(2, '0'),
		)
		.join('')}`
}

/** A number from a place, the same every time. */
const hash = (x: number, y: number) => {
	let h = Math.imul(x * 374761393 + y * 668265263, 1274126177)
	h ^= h >>> 13
	return ((h >>> 0) % 1000) / 1000
}

const snap = (n: number) => Math.round(n / CELL) * CELL

type Rect = (x: number, y: number, w: number, h: number, c: string) => void
const rectsOn =
	(ctx: CanvasRenderingContext2D): Rect =>
	(x, y, w, h, c) => {
		ctx.fillStyle = c
		ctx.fillRect(snap(x), snap(y), snap(w), snap(h))
	}

/** The sky, in steps, paler down to the mountains; and a pale sun. */
export function paintCastleSky(ctx: CanvasRenderingContext2D) {
	const rect = rectsOn(ctx)
	const steps = 12
	const to = 340
	for (let k = 0; k < steps; k++)
		rect(
			0,
			(to * k) / steps,
			CASTLE_WIDTH,
			to / steps + CELL,
			mix(CASTLE_SKY_TOP, CASTLE_SKY_BOTTOM, k / (steps - 1)),
		)
	for (let y = -34; y <= 34; y += CELL)
		for (let x = -34; x <= 34; x += CELL) {
			const d = Math.hypot(x, y)
			if (d < 20) rect(888 + x, 62 + y, CELL, CELL, '#fff6c8')
			else if (d < 28 && (x + y) % 4 === 0)
				rect(888 + x, 62 + y, CELL, CELL, '#f4f6ee')
		}
}

/**
 * A range of mountains: from `peaks` ([across, how high its top is, how
 * steep]), its top at each x the highest any peak reaches there, stepped
 * in cells; lit on each peak's sunny side, the left, and filled on down
 * to `base`.
 */
function mountains(
	rect: Rect,
	peaks: [number, number, number][],
	base: number,
	colour: string,
	lit: string,
) {
	for (let x = 0; x < CASTLE_WIDTH; x += CELL) {
		let top = base
		let from = x
		for (const [px, py, steep] of peaks) {
			const y = py + Math.abs(x - px) * steep
			if (y < top) {
				top = y
				from = px
			}
		}
		top = snap(top)
		rect(x, top, CELL, base - top, colour)
		// The sunny side, a little way down from the ridge.
		if (x <= from)
			rect(x, top, CELL, Math.min(base - top, 18 + (from - x) * 0.2), lit)
	}
}

/**
 * The stone of a tower or a wall, a column at a time, from `top` down to
 * `foot`: round (a drum tower), lit down its left, shaded round its right;
 * or flat on (a wall), its own colour all across. Courses of stone, their
 * joints faint; a band of the warmer stone every so often, as
 * Caernarfon's; and the odd block's end.
 */
function stone(
	rect: Rect,
	from: number,
	to: number,
	top: number,
	foot: number,
	round: boolean,
) {
	const w = to - from
	const toneAt = (x: number) => (round ? drumTone((x - from) / w) : WALL)
	for (let x = from; x < to; x += CELL) {
		const tone = toneAt(x)
		rect(x, top, CELL, foot - top, tone)
		// The warmer bands, every 64 px down, from the foot up.
		for (let y = foot - 40; y > top + 6; y -= 64)
			rect(x, y, CELL, 6, mix(tone, BAND, 0.55))
	}
	// Courses: a faint joint every 12 px, and a block's end here and there.
	for (let y = foot - 12; y > top + 4; y -= 12) {
		rect(from, y, w, CELL, JOINT)
		for (let x = from + 6; x < to - 6; x += 22) {
			const n = hash(x, y)
			if (n < 0.45) rect(x + snap(n * 20), y - 10, CELL, 10, JOINT)
		}
	}
}

/** Merlons along a top, from `from` to `to`, sat on `top`, shaded as `round` stone is; lit along their tops. */
function merlons(
	rect: Rect,
	from: number,
	to: number,
	top: number,
	round: boolean,
) {
	const w = to - from
	const count = Math.max(
		2,
		Math.round((w + MERLON_GAP) / (MERLON_W + MERLON_GAP)),
	)
	const step = (w - MERLON_W) / (count - 1)
	for (let k = 0; k < count; k++) {
		const x = snap(from + k * step)
		const u = (x + MERLON_W / 2 - from) / w
		const tone = round ? drumTone(u) : WALL
		rect(x, top - MERLON_H, MERLON_W, MERLON_H, tone)
		rect(
			x,
			top - MERLON_H,
			MERLON_W,
			CELL,
			round && u >= 0.62 ? STONE : STONE_LIT,
		)
	}
}

/**
 * A drum tower, its middle at `cx`, `w` wide, from `top` down to the
 * foot: its body; its parapet, out a little over a row of corbels under
 * it, merlons along its top; and a batter at its foot, splayed out.
 */
function drumTower(rect: Rect, cx: number, w: number, top: number) {
	const from = snap(cx - w / 2)
	const to = from + snap(w)
	stone(rect, from, to, top + 14, CASTLE_FOOT, true)
	// The parapet, out over the corbels.
	stone(rect, from - 4, to + 4, top, top + 14, true)
	rect(from - 4, top + 12, to - from + 8, CELL, STONE_SHADE)
	for (let x = from; x < to; x += 8) rect(x + 2, top + 14, 4, 4, STONE_DARK)
	merlons(rect, from - 4, to + 4, top, true)
	// The batter: splayed out at its foot.
	stone(rect, from - 4, to + 4, CASTLE_FOOT - 16, CASTLE_FOOT, true)
	rect(from - 4, CASTLE_FOOT - 16, to - from + 8, CELL, STONE_LIT)
}

/** An arrow slit, its middle at `x`, from `y` down: a crossbow loop, its cross near its top. */
function slit(rect: Rect, x: number, y: number, tall = 16) {
	rect(x - 1, y, CELL, tall, SLIT)
	rect(x - 3, y + 4, 6, CELL, SLIT)
	rect(x - 1, y + tall, CELL, CELL, STONE_SHADE)
}

/** A small window, pointed, its middle at `x`, its sill at `sill`. */
function window(rect: Rect, x: number, sill: number) {
	rect(x - 4, sill - 12, 8, 12, SLIT)
	rect(x - 2, sill - 14, 4, CELL, SLIT)
	rect(x - 6, sill, 12, CELL, STONE_LIT)
}

/** A wall, flat on, from `from` to `to`, its top at `top`: its stone, merlons, and a walk's parapet line. */
function curtain(rect: Rect, from: number, to: number, top: number) {
	stone(rect, from, to, top, CASTLE_FOOT, false)
	// Streaks, where the rain's run down it from the gaps in the merlons;
	// and moss along its foot.
	for (let x = from + 10; x < to - 10; x += 34) {
		const n = hash(x, top)
		if (n < 0.55)
			rect(
				x + snap(n * 12),
				top + 12,
				6,
				40 + snap(n * 60),
				'rgba(70,60,44,0.08)',
			)
	}
	for (let x = from; x < to; x += CELL * 2)
		if (hash(x, 3) < 0.4)
			rect(x, CASTLE_FOOT - 4 - snap(hash(3, x) * 4), CELL * 2, CELL, '#8a9460')
	rect(from, top, to - from, CELL, STONE_LIT)
	rect(from, top + 10, to - from, CELL, STONE_SHADE)
	merlons(rect, from, to, top, false)
}

/**
 * The castle, its mountains and its bank, painted once: the far mountains
 * of Eryri, Yr Wyddfa's peak among them, and nearer, greener ones, fields
 * under them; the walls out past the corners, the curtain walls, the
 * corner towers and their turrets, and the gatehouse, its arch, the
 * portcullis up in it; the shadows the towers cast on the walls; and the
 * bank, a darker band at the foot of the walls, tufts, and a few rocks.
 * See-through above the mountains, for the sky and clouds behind.
 */
export function paintCastle(ctx: CanvasRenderingContext2D) {
	const rect = rectsOn(ctx)

	// Eryri: far, hazy; then nearer and greener; then the foothills' fields.
	mountains(
		rect,
		[
			[40, 196, 0.5],
			[210, 160, 0.55],
			[330, 182, 0.5],
			// Yr Wyddfa, the highest, peeping over the gatehouse.
			[476, 128, 0.62],
			[650, 168, 0.5],
			[790, 146, 0.55],
			[930, 190, 0.5],
		],
		360,
		FAR_PEAK,
		FAR_PEAK_LIT,
	)
	mountains(
		rect,
		[
			[0, 246, 0.32],
			[170, 228, 0.3],
			[370, 252, 0.3],
			[580, 236, 0.32],
			[740, 256, 0.3],
			[920, 232, 0.3],
		],
		360,
		NEAR_PEAK,
		NEAR_PEAK_LIT,
	)
	rect(0, 300, CASTLE_WIDTH, CASTLE_FOOT - 300, FOOTHILL)
	for (let x = 0; x < CASTLE_WIDTH; x += CELL) {
		const y = snap(300 + 6 * Math.sin(x / 70))
		rect(x, y - 8, CELL, 8 + 300 - y + 8, FOOTHILL)
	}
	for (const y of [312, 336, 366])
		for (let x = 0; x < CASTLE_WIDTH; x += CELL * 2)
			rect(x, snap(y + 4 * Math.sin(x / 90 + y)), CELL * 2, CELL, HEDGE)

	// The walls on out past the corner towers, lower, a tower at each edge.
	drumTower(rect, 10, 64, 246)
	drumTower(rect, 950, 64, 246)
	curtain(rect, 40, CORNER_TOWERS[0], OUTER_TOP)
	curtain(rect, CORNER_TOWERS[1], 920, OUTER_TOP)
	// The curtain walls, between the corners and the gatehouse.
	curtain(rect, CORNER_TOWERS[0], GATE_TOWERS[0], CURTAIN_TOP)
	curtain(rect, GATE_TOWERS[1], CORNER_TOWERS[1], CURTAIN_TOP)
	// Their arrow slits, and the shadow each tower casts on the wall to its right.
	for (const x of [236, 300, 356, 604, 660, 724]) slit(rect, x, 322, 18)
	for (const x of [60, 100, 870, 906]) slit(rect, x, 336, 16)
	for (const [cx, w] of [
		[10, 64],
		[CORNER_TOWERS[0], CORNER_TOWER_W],
		[CORNER_TOWERS[1], CORNER_TOWER_W],
		[GATE_TOWERS[1], GATE_TOWER_W],
	] as const)
		rect(
			snap(cx + w / 2) + 4,
			CURTAIN_TOP + 12,
			8,
			CASTLE_FOOT - CURTAIN_TOP - 28,
			JOINT,
		)

	// The corner towers, and their watch turrets, off their outer sides.
	for (const [side, cx] of CORNER_TOWERS.entries()) {
		const tx = cx + (side === 0 ? -TURRET_OFF : TURRET_OFF)
		const from = snap(tx - TURRET_W / 2)
		stone(rect, from, from + TURRET_W, TURRET_TOP, CORNER_TOWER_TOP, true)
		rect(from, TURRET_TOP + 8, TURRET_W, CELL, STONE_SHADE)
		merlons(rect, from - 2, from + TURRET_W + 2, TURRET_TOP, true)
		slit(rect, tx, TURRET_TOP + 16, 12)
		drumTower(rect, cx, CORNER_TOWER_W, CORNER_TOWER_TOP)
		// Slits up it: over where the banner hangs, and under it.
		slit(rect, cx, CORNER_TOWER_TOP + 22, 10)
		slit(rect, cx, 368, 14)
	}

	// The gatehouse: the block over the arch, then the arch itself, then its towers.
	stone(
		rect,
		GATE_BLOCK.from,
		GATE_BLOCK.to,
		GATE_BLOCK.top,
		CASTLE_FOOT,
		false,
	)
	rect(
		GATE_BLOCK.from,
		GATE_BLOCK.top,
		GATE_BLOCK.to - GATE_BLOCK.from,
		CELL,
		STONE_LIT,
	)
	merlons(rect, GATE_BLOCK.from, GATE_BLOCK.to, GATE_BLOCK.top, false)
	// A niche over the arch, as the King's Gate's, and a window over that.
	window(rect, GATE_X, 254)
	rect(GATE_X - 8, 280, 16, 30, STONE_SHADE)
	rect(GATE_X - 6, 276, 12, 4, STONE_SHADE)
	rect(GATE_X - 6, 282, 12, 26, STONE_DARK)
	rect(GATE_X - 10, 310, 20, CELL, STONE_LIT)
	// The arch: pointed, its rim of lighter stones, the passage dark through it.
	const half = GATE_ARCH_W / 2
	const spring = GATE_ARCH_TOP + 18
	for (let y = GATE_ARCH_TOP - 4; y < CASTLE_FOOT; y += CELL) {
		const rise = Math.max(0, spring - y)
		const w = snap(half * Math.sqrt(Math.max(0, 1 - (rise / 22) ** 2)))
		if (w <= 0) continue
		rect(GATE_X - w - 4, y, w * 2 + 8, CELL, STONE_LIT)
		if (y >= GATE_ARCH_TOP) {
			const inner = Math.max(0, w - (y < spring ? 2 : 0))
			rect(GATE_X - inner, y, inner * 2, CELL, PASSAGE)
		}
	}
	// The portcullis, up, its grid in the top of the arch, its spikes hanging.
	const gridFoot = 354
	for (let x = GATE_X - half + 4; x < GATE_X + half - 2; x += 6) {
		rect(x, GATE_ARCH_TOP + 4, CELL, gridFoot - GATE_ARCH_TOP - 4, PORTCULLIS)
		rect(x, gridFoot, CELL, 4, PORTCULLIS_LIT)
	}
	for (let y = GATE_ARCH_TOP + 10; y < gridFoot; y += 8)
		rect(GATE_X - half + 2, y, GATE_ARCH_W - 4, CELL, PORTCULLIS)
	rect(
		GATE_X - half + 2,
		GATE_ARCH_TOP + 10,
		GATE_ARCH_W - 4,
		CELL,
		PORTCULLIS_LIT,
	)
	for (const cx of GATE_TOWERS) {
		drumTower(rect, cx, GATE_TOWER_W, GATE_TOWER_TOP)
		slit(rect, cx, 228, 16)
		window(rect, cx - 10, 290)
		slit(rect, cx, 340, 16)
	}
	// A ledge out from each gatehouse tower, over its wall's walk, on two
	// corbels: a step up to its top.
	for (const [from, to] of LEDGES) {
		rect(from, LEDGE_TOP, to - from, 4, STONE)
		rect(from, LEDGE_TOP, to - from, CELL, STONE_LIT)
		rect(from, LEDGE_TOP + 4, to - from, CELL, STONE_SHADE)
		for (const x of [from + 2, to - 6]) rect(x, LEDGE_TOP + 6, 4, 6, STONE_DARK)
	}

	// The bank, on down to the green: the walls' shadow at its top, then
	// grass, tufts in it, and a rock or two at the walls' foot.
	rect(0, CASTLE_FOOT, CASTLE_WIDTH, CASTLE_HEIGHT - CASTLE_FOOT, CASTLE_GRASS)
	rect(0, CASTLE_FOOT, CASTLE_WIDTH, 8, BANK_SHADOW)
	for (let x = 0; x < CASTLE_WIDTH; x += CELL * 3)
		if (hash(x, 7) < 0.5)
			rect(x, CASTLE_FOOT - CELL * 2, CELL, CELL * 2, BANK_SHADOW)
	for (let y = CASTLE_FOOT + 14; y < CASTLE_HEIGHT - 6; y += 10)
		for (let x = (y / 10) % 2 ? 0 : 12; x < CASTLE_WIDTH; x += 24) {
			const n = hash(x, y)
			const tx = x + snap(n * 16)
			if (n < 0.35) {
				rect(tx, y, CELL, 6, TUFT)
				rect(tx + 4, y - 2, CELL, 8, TUFT)
				rect(tx + 8, y, CELL, 6, TUFT)
			} else if (n < 0.45) rect(tx, y, CELL * 2, CELL, TUFT_LIT)
		}
	for (const [x, w] of [
		[84, 22],
		[262, 14],
		[630, 18],
		[882, 24],
	]) {
		const y = CASTLE_FOOT + 2
		rect(x + 2, y - 8, w - 4, 2, ROCK_LIT)
		rect(x, y - 6, w, 8, ROCK)
		rect(x, y, w, 2, ROCK_SHADE)
	}
}

// --- Flags --------------------------------------------------------------------
/** How big a flag is, in cells, and how often it waves a step. */
export const FLAG_COLS = 15
export const FLAG_ROWS = 10
export const FLAG_WAVE_TICKS = 12

/**
 * The Welsh flag, Y Ddraig Goch: white over green, and the red dragon
 * striding across them, its wing up, its tail curling behind. Small, so
 * just its shape: a head, a wing, a body, legs and a tail.
 */
const WALES_ROWS = [
	'WWWWWWWWWWWWWWW',
	'WWWWWWWWWRRWWWW',
	'WWWRWWWWRRRRRWW',
	'WWRRWRRRRRWWWWW',
	'WWWRRRRRRRWWWWW',
	'GGGGRRRRRRGGGGG',
	'GGRRRRRRRGGGGGG',
	'GRGGRGGGRGGGGGG',
	'GGGGRGGGRGGGGGG',
	'GGGGGGGGGGGGGGG',
]
const WALES: Record<string, string> = {
	W: '#f4f2ec',
	G: '#2f9a4a',
	R: '#d0262e',
}

/**
 * A flag, its pole's top at `x`, `y`, flying out to the right, waving: each
 * column of it lifted or dropped a cell as a wave runs along it, more the
 * further from the pole, `phase` how far along the wave's got. The pole
 * itself, down to `foot`, and its gold finial.
 */
export function paintFlag(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	foot: number,
	flag: 'wales' | 0 | 1,
	teamColour: string,
	phase: number,
) {
	const rect = rectsOn(ctx)
	rect(x - 1, y, CELL, foot - y, '#5a4a3a')
	rect(x - 2, y - 4, 4, 4, '#e8b830')
	const top = y + 2
	for (let c = 0; c < FLAG_COLS; c++) {
		const lift =
			c < 2
				? 0
				: Math.round(Math.sin(c * 0.7 - phase * 2.1) * (c / FLAG_COLS) * 1.6)
		for (let r = 0; r < FLAG_ROWS; r++) {
			const colour =
				flag === 'wales'
					? WALES[WALES_ROWS[r][c]]
					: r === 0 || r === FLAG_ROWS - 1
						? mix(teamColour, '#000000', 0.2)
						: r < 3
							? mix(teamColour, '#ffffff', 0.15)
							: teamColour
			rect(x + 1 + c * CELL, top + (r + lift) * CELL, CELL, CELL, colour)
		}
	}
}
