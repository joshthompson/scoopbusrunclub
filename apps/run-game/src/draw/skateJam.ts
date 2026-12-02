import { imageSize } from '@/utils/imageSize'
import { createController, createObjectSignal } from 'scoopjs'
import type { JSX } from 'solid-js'
import { glyphRows } from '../courses/kit/pixelArt'
import {
	RAIL_POST,
	RAIL_RED,
	RAIL_RED_LIT,
	RAIL_RED_SHADE,
	SKATE_ART_HEIGHT,
	SKATE_ART_WIDTH,
	SKATE_BEHIND,
	SKATE_RAMP,
} from '../courses/kit/skateJamScenery'
import { RUNNER_SCALE, VIEW_HEIGHT, VIEW_WIDTH } from '../game/constants'
import type { Racer, World } from '../game/world'
import {
	COMBO_TICKS,
	METER_ROOM,
	type Skater,
	pointsSaid,
	skateOf,
} from '../minigames/skateJam'
import {
	FLOOR,
	HOOP_RADIUS,
	HOOP_SPOTS,
	RAILS,
	RAMP_LEFT,
	type Rail,
	parkAt,
	railHigh,
} from '../minigames/skateRamp'
import {
	SKATEBOARD_FLAT,
	SKATEBOARD_HEIGHT,
	SKATEBOARD_WIDTH,
	SUPERDUDE_UP,
} from './art/skateboard'
import { headTop } from './heads'
import { paintPicture } from './paint/picture'

/** A pixel, as everything's drawn: 2 px. */
const CELL = 2
/** How tall someone stands on their board: their combo's said over that. */
const TALL = 29 * RUNNER_SCALE
/** How far over their head their combo's said: clear over their name tag. */
const COMBO_UP = 66
/** How much higher a combo's said for each one close beside it, so they don't run together. */
const COMBO_STACK = 24
/** How close two skaters can be before their combos stack. */
const COMBO_NEAR = 80
/** How tall a combo's line of text is. */
const COMBO_TEXT = 14
/**
 * The minigame leaderboard, top right (`MinigameBoard`): a combo's kept clear
 * of where it starts across and, under it, where it ends down. With four
 * skaters, about 112 px wide and ending 88 down.
 */
const BOARD_LEFT = VIEW_WIDTH - 140
const BOARD_BOTTOM = 96
/** Sparks off the rail: how many at once, and how long each flies. */
const SPARKS = 7
const SPARK_TICKS = 12
const SPARK = ['#fff3a0', '#ffd23f', '#ff9a3a']
/** Lettering over heads: its ink outline, the combo's points, its times, and a white bar for how long it's got. */
const INK = '#2b2433'
const POINTS = '#ffd23f'
const TIMES = '#ff6fae'
const BAR = '#fbf8f2'

/** Letters the pixel font hasn't got: 5 cells by 7, `#` lit. */
const EXTRA_GLYPHS: Record<string, string[]> = {
	'+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
	'×': ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
	',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
}

/**
 * Skate Jam, drawn. Behind it all, the park: the town and Globen against
 * the sunset, the graffiti wall, the floodlights. Then the ramp and its
 * rail. In front: sparks off the rail, and over each skater's head their
 * combo going, and how long it's got. Nothing, if the world's not a game
 * of it.
 */
export function createSkateJam(world: World) {
	const show = skateOf(world)
	if (!show) return []
	/** One picture over the whole screen: `type` says what it's in front of. */
	const layer = (
		id: string,
		type: string,
		paint: (
			ctx: CanvasRenderingContext2D,
			image: Parameters<typeof paintPicture>[1],
			now: number,
		) => void,
	) =>
		createController({
			init: () => ({
				id,
				type,
				...createObjectSignal(RAMP_LEFT, 'x'),
				...createObjectSignal(0, 'y'),
				...createObjectSignal({} as JSX.CSSProperties, 'style'),
				width: () => VIEW_WIDTH,
				height: () => VIEW_HEIGHT,
			}),
			draw({ ctx, image }) {
				// Read the tick, so it's painted again every one.
				paint(ctx, image, world.ticks())
			},
		})
	const across = (x: number) => Math.round(x - RAMP_LEFT)

	const park = layer('skate-park', 'scenery', (ctx, image) => {
		paintPicture(
			ctx,
			image,
			SKATE_BEHIND,
			0,
			0,
			SKATE_ART_WIDTH,
			SKATE_ART_HEIGHT,
		)
	})

	const ramp = layer('skate-ramp', 'platform', (ctx, image, now) => {
		paintPicture(
			ctx,
			image,
			SKATE_RAMP,
			0,
			0,
			SKATE_ART_WIDTH,
			SKATE_ART_HEIGHT,
		)
		// The rail on the flat, and the hoop over the ramp: set down, or on
		// the crane's chains, hoisted out or lowered in, up off the top of
		// the screen. The hoop's always on its chain.
		const there = parkAt(show.park.length, world.raceTicks())
		const rails = RAILS[show.park[there.shown] ?? 'rail']
		const up = Math.round((there.raised * (FLOOR + HOIST_PAST)) / CELL) * CELL
		if (up > 0) paintShadow(ctx, rails, up)
		for (const rail of rails) paintRail(ctx, rail, up)
		if (up > 0) paintChains(ctx, railHooks(rails, up))
		const [hx, hy] = HOOP_SPOTS[show.hoops[there.shown] ?? 0]
		const middleX = Math.round(across(hx) / CELL) * CELL
		const middleY = Math.round((hy - up) / CELL) * CELL
		paintChains(ctx, [[middleX + CELL, middleY - HOOP_RADIUS]])
		paintHoop(ctx, middleX, middleY, now - show.hoopHit)
	})

	// A Superdude's board, out ahead on their hands: behind them, their
	// hands over its deck, holding it.
	const held = layer('skate-held', 'boost', (ctx, image) => {
		for (const racer of world.racers)
			if (racer.body.skate?.superdude)
				paintHeldBoard(ctx, image, racer, across(racer.body.x))
	})

	const over = layer('skate-over', 'furby', (ctx, image, now) => {
		for (const s of show.skaters.values()) {
			if (s.grind !== undefined) paintSparks(ctx, across(s.x), s.y, s, now)
		}
		// Left to right, each combo said a line higher than one close
		// beside it, so two skaters bunched up don't read as one.
		const ordered = [...show.skaters.values()].sort((a, b) => a.x - b.x)
		const lift = new Map<Skater, number>()
		for (const s of ordered) {
			if (s.pot > 0) {
				const near = ordered.findLast(
					(o) => lift.has(o) && Math.abs(o.x - s.x) < COMBO_NEAR,
				)
				lift.set(s, near ? (lift.get(near) ?? 0) + 1 : 0)
			}
			paintCombo(ctx, image, across(s.x), s, now, lift.get(s) ?? 0, ordered)
			if (s.manual) paintBalance(ctx, across(s.x), s)
		}
		// Over each head, under their name tag: their special meter.
		if (!world.order())
			for (const racer of world.racers) {
				const s = show.skaters.get(racer.id)
				if (s && s.wipeout === 0)
					paintMeter(ctx, racer, across(racer.body.x), s, now)
			}
	})

	return [park, ramp, held, over]
}

/** How far past the top of the screen a feature's hoisted, out of sight. */
const HOIST_PAST = 40
/** The crane's chains: their links, and the shackle each is hooked on by. */
const CHAIN = '#8d939e'
const CHAIN_SHADE = '#5b606b'
/** A shadow on the flat, under what's being lowered: darker the nearer it is. */
const SHADOW = '#1c1a22'

/** Where the crane's chains are hooked on to `rails`, `up` px up: near either end of each, across the screen, and down it. */
function railHooks(rails: Rail[], up: number): [number, number][] {
	return rails.flatMap((rail) => {
		const from = rail[0][0] + 11
		const to = rail[rail.length - 1][0] - 13
		return [from, to].map((x): [number, number] => [
			x - RAMP_LEFT,
			FLOOR - up - (railHigh(rail, x) ?? 0),
		])
	})
}

/** The crane's chains, straight down from off the top of the screen to each of `hooks`, [across, down] the screen. */
function paintChains(ctx: CanvasRenderingContext2D, hooks: [number, number][]) {
	for (const [x, y] of hooks) {
		const cx = Math.round(x / CELL) * CELL - CELL
		const hook = Math.round(y / CELL) * CELL
		// Links, one face on and one edge on, by turns.
		for (let ly = hook - CELL * 3, i = 0; ly > -CELL * 6; ly -= CELL * 3, i++) {
			ctx.fillStyle = i % 2 ? CHAIN_SHADE : CHAIN
			if (i % 2) ctx.fillRect(cx + CELL / 2, ly - CELL, CELL, CELL * 3)
			else {
				ctx.fillRect(cx - CELL / 2, ly - CELL, CELL * 3, CELL)
				ctx.fillRect(cx - CELL / 2, ly + CELL, CELL * 3, CELL)
				ctx.fillRect(cx - CELL / 2, ly - CELL, CELL, CELL * 3)
				ctx.fillRect(cx + CELL * 2 - CELL / 2, ly - CELL, CELL, CELL * 3)
			}
		}
		// The shackle it's hooked on by.
		ctx.fillStyle = CHAIN_SHADE
		ctx.fillRect(cx - CELL, hook - CELL * 3, CELL * 4, CELL)
		ctx.fillRect(cx - CELL, hook - CELL * 3, CELL, CELL * 3)
		ctx.fillRect(cx + CELL * 2, hook - CELL * 3, CELL, CELL * 3)
	}
}

/** The rails' shadow on the flat as they come down, or go up: wider and darker the nearer they are. */
function paintShadow(ctx: CanvasRenderingContext2D, rails: Rail[], up: number) {
	const near = Math.max(0, 1 - up / 260)
	if (near <= 0) return
	const from = Math.min(...rails.map((r) => r[0][0]))
	const to = Math.max(...rails.map((r) => r[r.length - 1][0]))
	const middle = (from + to) / 2 - RAMP_LEFT
	const wide =
		Math.round((((to - from) / 2) * (0.6 + 0.4 * near)) / CELL) * CELL
	ctx.save()
	ctx.globalAlpha = 0.15 + 0.3 * near
	ctx.fillStyle = SHADOW
	ctx.fillRect(middle - wide, FLOOR - CELL, wide * 2, CELL * 2)
	ctx.fillRect(
		middle - wide + CELL * 4,
		FLOOR - CELL * 2,
		wide * 2 - CELL * 8,
		CELL,
	)
	ctx.restore()
}

/**
 * A grind rail, `up` px up off the flat: its red bar, lit along its top
 * and shaded under, along it, up and down its slopes, capped at its ends;
 * on posts, near either end and under each kink, down to the flat.
 */
function paintRail(ctx: CanvasRenderingContext2D, rail: Rail, up: number) {
	const from = rail[0][0]
	const to = rail[rail.length - 1][0]
	const floor = FLOOR - up
	/** Its top over `x`, on the screen: `x` along the ramp. */
	const topAt = (x: number) =>
		Math.round((floor - (railHigh(rail, x) ?? 0)) / CELL) * CELL
	const snap = (x: number) => Math.round((x - RAMP_LEFT) / CELL) * CELL
	const left = snap(from)
	const right = snap(to)
	ctx.fillStyle = RAIL_POST
	const posts = [
		left + 10,
		...rail.slice(1, -1).map(([x]) => snap(x) - CELL),
		right - 14,
	]
	for (const x of posts) {
		const top = topAt(x + RAMP_LEFT + CELL)
		ctx.fillRect(x, top, CELL * 2, floor - top)
		// Its foot, flat on the ramp.
		ctx.fillRect(x - CELL * 2, floor - CELL, CELL * 6, CELL)
	}
	for (let x = left; x < right; x += CELL) {
		const top = topAt(x + RAMP_LEFT + CELL / 2)
		ctx.fillStyle = RAIL_RED
		ctx.fillRect(x, top, CELL, CELL * 3)
		ctx.fillStyle = RAIL_RED_LIT
		ctx.fillRect(x, top, CELL, CELL)
		ctx.fillStyle = RAIL_RED_SHADE
		ctx.fillRect(x, top + CELL * 2, CELL, CELL)
	}
	// Its ends, capped.
	ctx.fillRect(left, topAt(from + CELL / 2), CELL, CELL * 3)
	ctx.fillRect(right - CELL, topAt(to - CELL / 2), CELL, CELL * 3)
}

/** The hoop: its stripes, red and white, each shaded; and flashing, just flown through. */
const HOOP_RED = '#e2413a'
const HOOP_RED_SHADE = '#a5241f'
const HOOP_WHITE = '#fbf8f2'
const HOOP_WHITE_SHADE = '#c9c1cf'
const HOOP_FLASH = ['#ffd23f', '#fff3a0']
/** How thick its ring is, how many stripes round it, and how long it flashes. */
const HOOP_THICK = 6
const HOOP_STRIPES = 10
const HOOP_FLASH_TICKS = 30

/**
 * The crane's hoop, its middle at `x`, `y`: a stunt ring, striped red and
 * white, lit along its top left and shaded along its bottom right, ringed
 * in ink, ×2 in the middle of it for what flying through it does. Flashing
 * yellow for a while after someone has, `since` ticks ago.
 */
function paintHoop(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	since: number,
) {
	if (y + HOOP_RADIUS < 0) return
	const flash = since >= 0 && since < HOOP_FLASH_TICKS
	const inner = HOOP_RADIUS - HOOP_THICK
	for (let dy = -HOOP_RADIUS - CELL; dy <= HOOP_RADIUS; dy += CELL)
		for (let dx = -HOOP_RADIUS - CELL; dx <= HOOP_RADIUS; dx += CELL) {
			const cx = dx + CELL / 2
			const cy = dy + CELL / 2
			const d = Math.hypot(cx, cy)
			if (d > HOOP_RADIUS + CELL || d < inner - CELL) continue
			if (d > HOOP_RADIUS || d < inner) {
				// Its outline.
				ctx.fillStyle = INK
				ctx.fillRect(x + dx, y + dy, CELL, CELL)
				continue
			}
			const turn = (Math.atan2(cy, cx) / (2 * Math.PI) + 1) % 1
			const red = Math.floor(turn * HOOP_STRIPES) % 2 === 0
			// Shaded away from the floodlights, bottom right outside and top left inside.
			const shaded =
				(d > HOOP_RADIUS - CELL * 1.2 && cx + cy > 0) ||
				(d < inner + CELL * 1.2 && cx + cy < 0)
			ctx.fillStyle = flash
				? HOOP_FLASH[Math.floor(since / 4) % 2]
				: red
					? shaded
						? HOOP_RED_SHADE
						: HOOP_RED
					: shaded
						? HOOP_WHITE_SHADE
						: HOOP_WHITE
			ctx.fillRect(x + dx, y + dy, CELL, CELL)
		}
	const times = '×2'
	paintText(
		ctx,
		times,
		x - Math.round(textWidth(times) / 2 / CELL) * CELL,
		y - CELL * 3,
		flash ? HOOP_WHITE : POINTS,
	)
}

/** Sparks flying off the rail back the way `s` came, as they grind it. */
function paintSparks(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	s: Skater,
	now: number,
) {
	const back = s.v > 0 ? -1 : 1
	for (let i = 0; i < SPARKS; i++) {
		const t = (now + i * 5) % SPARK_TICKS
		const out = 1.4 + ((i * 7) % 5) * 0.5
		const sx = x + back * t * out
		const sy = y - t * (1.2 + (i % 3) * 0.4) + t * t * 0.18
		ctx.fillStyle = SPARK[(i + Math.floor(t / 4)) % SPARK.length]
		ctx.fillRect(Math.round(sx) & ~1, Math.round(sy) & ~1, CELL, CELL)
	}
}

/** The special meter: how wide, and its colours, empty, filling, and full, flashing. */
const METER_WIDE = 32
const METER_EMPTY = '#4a4356'
const METER_FILL = '#ffd23f'
const METER_FULL = ['#ff6fae', '#fbf8f2']

/**
 * Over `racer`'s head, under their name tag (raised `METER_ROOM` for it):
 * their special meter, a bar filling yellow as they land tricks; full,
 * flashing pink and white, sparkling.
 */
function paintMeter(
	ctx: CanvasRenderingContext2D,
	racer: Racer,
	x: number,
	s: Skater,
	now: number,
) {
	const b = racer.body
	const head = b.feetY - racer.runner.sprite.height * RUNNER_SCALE
	const top = Math.round((head - METER_ROOM - 2) / CELL) * CELL
	const left = Math.round((x - METER_WIDE / 2) / CELL) * CELL
	ctx.fillStyle = INK
	ctx.fillRect(left - CELL, top - CELL, METER_WIDE + CELL * 2, CELL * 4)
	ctx.fillStyle = METER_EMPTY
	ctx.fillRect(left, top, METER_WIDE, CELL * 2)
	const full = s.meter >= 1
	ctx.fillStyle = full ? METER_FULL[Math.floor(now / 6) % 2] : METER_FILL
	ctx.fillRect(
		left,
		top,
		Math.round((METER_WIDE * Math.min(1, s.meter)) / CELL) * CELL,
		CELL * 2,
	)
	if (!full) return
	// Sparkles, popping out round it.
	for (let i = 0; i < 3; i++) {
		const t = (now + i * 9) % 18
		if (t > 8) continue
		const sx =
			left + ((i * 13 + Math.floor(now / 18) * 7) % (METER_WIDE + 8)) - 4
		const sy = top - CELL * 2 - Math.floor(t / 3) * CELL
		ctx.fillStyle = t < 4 ? '#ffffff' : METER_FULL[0]
		ctx.fillRect(sx & ~1, sy, CELL, CELL)
	}
}

/**
 * A Superdude's board, out ahead of them, flat out in their dive pose: on
 * their hands, wherever their hands are in it, found from the picture (its
 * top, upright, arms up: see `headTop`), turned as they're drawn, lying
 * along, head first the way they face.
 */
function paintHeldBoard(
	ctx: CanvasRenderingContext2D,
	image: Parameters<typeof paintPicture>[1],
	racer: Racer,
	x: number,
) {
	const { sprite } = racer.runner
	const b = racer.body
	const frame = sprite.dive ?? sprite.stand ?? sprite.run[0]
	const size = sprite.dive ? imageSize(sprite.dive) : undefined
	const w = (size?.width ?? sprite.width) * RUNNER_SCALE
	const h = (size?.height ?? sprite.height) * RUNNER_SCALE
	const hands = headTop(frame, w, h)
	// Their middle, where it's drawn; their hands' tips, out ahead of it, and
	// how far up or down from it they are, across the picture (it's turned
	// a quarter round, so across is up and down).
	const middle = b.feetY - SUPERDUDE_UP
	const ahead = h / 2 - (hands?.y ?? 0)
	// Run sprites face left, so facing right they're flipped: across them, the other way.
	const side = ((hands?.x ?? w / 2) - w / 2) * (b.facing > 0 ? -1 : 1)
	const tipX = x + b.facing * ahead
	const tipY = middle + side * b.facing
	// Its deck up under their hands, the board out past their fingers.
	const left =
		Math.round((tipX - SKATEBOARD_WIDTH / 2 + b.facing * 6) / CELL) * CELL
	const top = Math.round((tipY - 2) / CELL) * CELL
	paintPicture(
		ctx,
		image,
		SKATEBOARD_FLAT,
		left,
		top,
		SKATEBOARD_WIDTH,
		SKATEBOARD_HEIGHT,
	)
}

/** A manual's balance meter: how tall, how far out to the side of them, and its needle's colours, steady to all but over. */
const METER_TALL = 40
const METER_OUT = 18
const STEADY = '#7ee07a'
const WOBBLY = '#ffd23f'
const TIPPING = '#ff5a4e'

/**
 * Beside `s`, in a manual: its balance, a meter up and down, a line
 * across its middle and the needle where they are on it, going from green
 * to red as it tips towards either end, where they're over.
 */
function paintBalance(ctx: CanvasRenderingContext2D, x: number, s: Skater) {
	const m = s.manual
	if (!m) return
	const left = Math.round((x + METER_OUT) / CELL) * CELL
	const top = Math.round((s.y - TALL + 4) / CELL) * CELL
	ctx.fillStyle = INK
	ctx.fillRect(left - CELL, top - CELL, CELL * 5, METER_TALL + CELL * 2)
	ctx.fillStyle = '#4a4356'
	ctx.fillRect(left + CELL, top, CELL, METER_TALL)
	// Its middle: level.
	ctx.fillStyle = BAR
	ctx.fillRect(left, top + METER_TALL / 2 - CELL / 2, CELL * 3, CELL)
	const off = Math.min(1, Math.abs(m.balance))
	const half = METER_TALL / 2 - CELL * 2
	const needle =
		Math.round((top + METER_TALL / 2 - m.balance * half) / CELL) * CELL - CELL
	ctx.fillStyle = off < 0.5 ? STEADY : off < 0.8 ? WOBBLY : TIPPING
	ctx.fillRect(left - CELL, needle, CELL * 5, CELL * 2)
}

/** Pixel lettering on a canvas, `cell` px a cell, its top left at `x`, `y`, outlined in ink. */
function paintText(
	ctx: CanvasRenderingContext2D,
	text: string,
	x: number,
	y: number,
	fill: string,
) {
	const chars = [...text]
	const paint = (colour: string, ox: number, oy: number) => {
		ctx.fillStyle = colour
		chars.forEach((char, i) => {
			const rows = EXTRA_GLYPHS[char] ?? glyphRows(char)
			rows.forEach((row, r) => {
				for (let c = 0; c < row.length; c++)
					if (row[c] === '#')
						ctx.fillRect(
							x + (i * 6 + c) * CELL + ox,
							y + r * CELL + oy,
							CELL,
							CELL,
						)
			})
		})
	}
	for (const [ox, oy] of [
		[-CELL, 0],
		[CELL, 0],
		[0, -CELL],
		[0, CELL],
		[CELL, CELL],
	])
		paint(INK, ox, oy)
	paint(fill, 0, 0)
}
const textWidth = (text: string) => ([...text].length * 6 - 1) * CELL

/**
 * Over `s`'s head: their combo going, its points and how many times
 * over, and a bar for how long it's got, once they're down.
 */
function paintCombo(
	ctx: CanvasRenderingContext2D,
	image: Parameters<typeof paintPicture>[1],
	x: number,
	s: Skater,
	now: number,
	up: number,
	others: Skater[],
) {
	if (s.pot <= 0) return
	const points = pointsSaid(s.pot)
	const times = s.combo > 1 ? ` ×${s.combo}` : ''
	const width = textWidth(points + times)
	let left = Math.round((x - width / 2) / CELL) * CELL
	let head = Math.round(s.y - TALL - COMBO_UP) - up * COMBO_STACK
	// Clear of anyone else's arrow: its top on their head, 16 px tall,
	// pointing down (or down just over them, wiped out: the minigame's
	// tagRise); the combo's 14 px of text up over it, if it'd be in it.
	for (const o of others) {
		if (o === s || Math.abs(o.x - s.x) > 70) continue
		const arrowTop = Math.round(o.wipeout > 0 ? o.y - 14 - 16 : o.y - TALL)
		if (head + COMBO_TEXT > arrowTop && head < arrowTop + 16)
			head = arrowTop - 16
	}
	// And out from under the scoreboard, up in the right-hand corner: down
	// below it, if that's still over their own arrow; if not (up that high,
	// they've no room), along to the left of it.
	if (left + width > BOARD_LEFT && head < BOARD_BOTTOM) {
		if (BOARD_BOTTOM + COMBO_TEXT + CELL <= Math.round(s.y - TALL))
			head = BOARD_BOTTOM
		else left = Math.floor((BOARD_LEFT - width) / CELL) * CELL
	}
	paintText(ctx, points, left, head, POINTS)
	if (times)
		paintText(ctx, times, left + [...points].length * 6 * CELL, head, TIMES)
	// How long it's got, down on the ramp.
	if (!s.air && s.grind === undefined) {
		const share = Math.max(0, 1 - (now - s.landedAt) / COMBO_TICKS)
		const full = Math.max(width, 24)
		ctx.fillStyle = INK
		ctx.fillRect(left - CELL, head + 16, full + CELL * 2, CELL * 3)
		ctx.fillStyle = BAR
		ctx.fillRect(
			left,
			head + 18,
			Math.round((full * share) / CELL) * CELL,
			CELL,
		)
	}
}
