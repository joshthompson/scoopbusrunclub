import { GROUND_Y, START_X, TICK_MS, VIEW_WIDTH } from '../game/constants'

/**
 * Skate Jam's mini ramp, side on, filling the screen: a quarter pipe at
 * either end, curving up from the flat bottom to most of the way upright,
 * a steel coping at its lip, and a deck behind it; and a grind rail along
 * the flat. What the skaters ride (`skateJam`), and what's drawn
 * (`courses/kit/skateJamScenery`), on its own so both can have it.
 */

/** The flat bottom's height on the screen, and the middle of the ramp. */
export const FLOOR = GROUND_Y
export const MIDDLE = START_X
/** The screen's left edge, the ramp filling it. */
export const RAMP_LEFT = MIDDLE - VIEW_WIDTH / 2
/** How wide each deck is, at the top, behind the coping. */
export const DECK = 56
/** A quarter pipe's radius, and how far along it the curve goes before the coping: most of the way to upright. */
const RADIUS = 260
const REACH = 244
/** How high the coping is over the flat bottom. */
export const RAMP_HIGH = Math.round(
	RADIUS - Math.sqrt(RADIUS ** 2 - REACH ** 2),
)
/** Where each coping is, along, and where each curve starts, out of the flat. */
export const LIP_LEFT = RAMP_LEFT + DECK
export const LIP_RIGHT = RAMP_LEFT + VIEW_WIDTH - DECK
export const FLAT_LEFT = LIP_LEFT + REACH
export const FLAT_RIGHT = LIP_RIGHT - REACH
/** The coping's height on the screen: the deck's top. */
export const LIP_Y = FLOOR - RAMP_HIGH

/** How far up the curve `d` along it from the flat goes. */
const rise = (d: number) =>
	d <= 0 ? 0 : d >= REACH ? RAMP_HIGH : RADIUS - Math.sqrt(RADIUS ** 2 - d ** 2)
/** How steep it is `d` along it from the flat: up for every px along. */
const steep = (d: number) =>
	d <= 0 || d >= REACH ? 0 : d / Math.sqrt(RADIUS ** 2 - d ** 2)

/** The ramp's surface at `x`, as a y on the screen: the decks' tops past the copings. */
export function rampY(x: number) {
	if (x < FLAT_LEFT) return FLOOR - rise(FLAT_LEFT - x)
	if (x > FLAT_RIGHT) return FLOOR - rise(x - FLAT_RIGHT)
	return FLOOR
}

/** Its slope at `x`: how far down it goes for every px along, so the left quarter pipe's is positive. */
export function rampSlope(x: number) {
	if (x < FLAT_LEFT) return steep(FLAT_LEFT - x)
	if (x > FLAT_RIGHT) return -steep(x - FLAT_RIGHT)
	return 0
}

/** The first grind rail along the flat: from, to, and its top. */
export const RAIL_FROM = MIDDLE - 70
export const RAIL_TO = MIDDLE + 70
export const RAIL_Y = FLOOR - 30

// --- The park, changing -------------------------------------------------------

/**
 * What's on the flat between the quarter pipes: a grind rail, never
 * anything solid in the way, so the speed carried wall to wall is never
 * broken. The rail as it's always been to begin with; then a long low one,
 * two short ones with a gap between to ollie over, a high one, or one kinked
 * up a slope to a flat top and down again. Every 15 seconds a crane, off the
 * top of the screen, hoists what's there out on its chains and lowers the
 * next in; and moves the hoop it hangs over the ramp somewhere new (see
 * `parkAt`).
 */
export type RailKind = 'rail' | 'long' | 'gap' | 'high' | 'kink'
export const RAIL_KINDS: RailKind[] = ['rail', 'long', 'gap', 'high', 'kink']
/** What each's called, as it's set down. */
export const RAIL_NAMES: Record<RailKind, string> = {
	rail: 'Grind rail',
	long: 'Long rail',
	gap: 'Gap rails',
	high: 'High rail',
	kink: 'Kink rail',
}

/** A rail: its points, left to right, each [along, how high over the flat]; straight between them. */
export type Rail = [number, number][]
/** Each kind's rails. */
export const RAILS: Record<RailKind, Rail[]> = {
	rail: [
		[
			[RAIL_FROM, FLOOR - RAIL_Y],
			[RAIL_TO, FLOOR - RAIL_Y],
		],
	],
	long: [
		[
			[MIDDLE - 150, 18],
			[MIDDLE + 150, 18],
		],
	],
	gap: [
		[
			[MIDDLE - 150, 30],
			[MIDDLE - 56, 30],
		],
		[
			[MIDDLE + 56, 30],
			[MIDDLE + 150, 30],
		],
	],
	high: [
		[
			[MIDDLE - 76, 54],
			[MIDDLE + 76, 54],
		],
	],
	kink: [
		[
			[MIDDLE - 146, 14],
			[MIDDLE - 46, 40],
			[MIDDLE + 46, 40],
			[MIDDLE + 146, 14],
		],
	],
}

/** How high `rail` is over the flat at `x`, if it's over it there. */
export function railHigh(rail: Rail, x: number) {
	if (x < rail[0][0] || x > rail[rail.length - 1][0]) return undefined
	for (let i = 1; i < rail.length; i++) {
		const [x0, h0] = rail[i - 1]
		const [x1, h1] = rail[i]
		if (x <= x1) return h0 + ((h1 - h0) * (x - x0)) / (x1 - x0)
	}
	return rail[rail.length - 1][1]
}

/** `rail`'s slope at `x`, as the ramp's is: down for every px along. */
export function railSlope(rail: Rail, x: number) {
	for (let i = 1; i < rail.length; i++) {
		const [x0, h0] = rail[i - 1]
		const [x1, h1] = rail[i]
		if (x <= x1 || i === rail.length - 1) return (h0 - h1) / (x1 - x0)
	}
	return 0
}

/**
 * The hoop the crane hangs over the ramp: where, its middle [along, up],
 * each 15 seconds somewhere else. Over either coping, low or high, to fly up
 * through off it; or over the flat, to ollie through. Fly through it and
 * that air's tricks are worth twice as much.
 */
export const HOOP_SPOTS: [number, number][] = [
	[LIP_LEFT + 22, LIP_Y - 100],
	[LIP_RIGHT - 22, LIP_Y - 100],
	[LIP_LEFT + 24, LIP_Y - 165],
	[LIP_RIGHT - 24, LIP_Y - 165],
	[MIDDLE - 110, FLOOR - 66],
	[MIDDLE + 110, FLOOR - 66],
]
/** How big the hoop is, out to its outside, and how near its middle someone's middle has to come, through it. */
export const HOOP_RADIUS = 24
export const HOOP_THROUGH = 20

/** How long each is out on the flat for: 15 seconds. */
export const PARK_TICKS = Math.round(15_000 / TICK_MS)
/** Swapping them: how long the one there takes to be hoisted out of sight, and the next to be lowered in. */
export const HOIST_TICKS = 50
export const LOWER_TICKS = 70

/** What's on the flat, or on the crane's chains over it: `raised` 0 set down, to 1 hoisted out of sight. */
export interface ParkNow {
	/** Which of the game's rails, and hoop spots, it is, from 0. */
	slot: number
	raised: number
	/** Which the hoisted, or lowered, or set down, rail and hoop are: 0 to begin with, the next as it's lowered. */
	shown: number
}

/**
 * The park at `tick` (the race's ticks): `slots` of them, one every 15
 * seconds. Each change, what's there is hoisted out, quicker as it goes,
 * then the next lowered in, slowing to set it down.
 */
export function parkAt(slots: number, tick: number): ParkNow {
	const slot = Math.max(0, Math.min(slots - 1, Math.floor(tick / PARK_TICKS)))
	const into = tick - slot * PARK_TICKS
	if (slot > 0 && into < HOIST_TICKS)
		return { slot, raised: (into / HOIST_TICKS) ** 2, shown: slot - 1 }
	if (slot > 0 && into < HOIST_TICKS + LOWER_TICKS)
		return {
			slot,
			raised: (1 - (into - HOIST_TICKS) / LOWER_TICKS) ** 2,
			shown: slot,
		}
	return { slot, raised: 0, shown: slot }
}
