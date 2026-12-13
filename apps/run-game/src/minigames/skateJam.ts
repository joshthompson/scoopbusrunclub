import {
	SKATE_SKY_BOTTOM,
	SKATE_SKY_TOP,
	SKATE_WALL,
} from '../courses/kit/skateJamScenery'
import { SKATEBOARD_FLIP, SKATEBOARD_FLIP_TICKS } from '../draw/art/skateboard'
import { GRAVITY, RUNNER_SCALE, TICK_MS, VIEW_WIDTH } from '../game/constants'
import type { Terrain } from '../game/terrain'
import type { Racer, World } from '../game/world'
import type { Controls } from '../input'
import { collect } from '../saved/collected'
import { play } from '../sfx'
import { type Arena, arenaCourse, inRandomOrder } from './arena'
import {
	FLAT_LEFT,
	FLAT_RIGHT,
	FLOOR,
	HOOP_SPOTS,
	HOOP_THROUGH,
	LIP_LEFT,
	LIP_RIGHT,
	LIP_Y,
	MIDDLE,
	PARK_TICKS,
	type ParkNow,
	RAILS,
	RAIL_KINDS,
	RAIL_NAMES,
	RAMP_LEFT,
	type Rail,
	type RailKind,
	parkAt,
	railHigh,
	railSlope,
	rampSlope,
	rampY,
} from './skateRamp'
import {
	IDLE,
	type Minigame,
	type MinigameFrame,
	type MinigameRun,
} from './types'

/**
 * Skate Jam: everyone on a skateboard, on a mini ramp at Fryshuset, on a
 * summer evening, Globen glowing over the rooftops. Two quarter pipes,
 * one either end, a flat bottom between them with a grind rail along it.
 *
 * Hold the way you're rolling to pump, faster down each transition, and
 * higher up the other side, till you're flying up off the coping, floaty,
 * hanging there. Up's an ollie. In the air, up's a kickflip, the board
 * turning over under your feet, and down a pop shove-it, the board spun
 * round flat under them; left or right, a grab, ducked down onto the
 * board. Tap up then down, or down then up, as you land, off the coping
 * or an ollie, and you're into a manual, on two wheels, rolling on till
 * you're going up a transition or stopped; tap up in it to ollie out, or
 * down to put the board back down. On the rail, a way pressed is another
 * grind. Landed, it's points, into your combo, more for more of them in
 * the one air. Keep landing tricks, grinds and manuals, and the combo
 * keeps going, each another ×1 on it, till five of them bank it, ×5; go
 * too long without one, and it's banked as it is. Come down with the
 * board upside down, or have someone come
 * down on your head, and it's a wipeout: the combo not yet banked, gone.
 *
 * The rail changes every 15 seconds: the one it's always been to begin
 * with, then a long low one, two with a gap between, a high one or a kinked
 * one, a crane off the top of the screen hoisting each out on its chains
 * and lowering the next in (see `parkAt`). Ollie from one gap rail onto the
 * other, or grind over a kink, for more. Each time, the crane hangs its
 * hoop somewhere new over the ramp, too: fly through it, and that air's
 * tricks are worth twice as much. Nothing's ever in the way on the flat, so
 * the speed carried from wall to wall is never broken.
 *
 * Every trick landed fills a meter over your head. Full, your next big air
 * up off the coping is a special, all by itself, timed to land: a
 * Superdude, flat out with the board on your hands; the 900, two and a
 * half spins; or a Misty Flip, over forwards and round. Big points, and it
 * empties.
 *
 * The last 15 seconds are double points. After a minute, the most points
 * wins, and the winner rolls down onto the flat and dances, on their board.
 */

/** How long it goes on: a minute. */
export const SKATE_TICKS = Math.round(60_000 / TICK_MS)
/** The last 15 seconds: double points. */
const DOUBLE_TICKS = Math.round(15_000 / TICK_MS)
/** How long "Double points!" is up, big. */
const ANNOUNCED_FOR = 100

// --- The ramp ------------------------------------------------------------------

/**
 * What's on the flat just now (see `parkAt`): shared, one game at a time on
 * a screen, as Memory Dunk's doors are. Only set down is it there to ride:
 * up on the crane's chains, it's over everyone's heads.
 */
let park: ParkNow = { slot: 0, raised: 0, shown: 0 }
/** Its rails, and the hoop's middle, set down or not. */
let rails: Rail[] = RAILS.rail
let hoop: [number, number] = HOOP_SPOTS[0]
const parkDown = () => park.raised === 0
/** The ground at `x`, and its slope, down for every px along: the ramp, nothing on its flat in the way. */
const groundAt = rampY
const slopeAt = rampSlope
/** The rail set down over `x`, if there is one: which, its top there, and its slope. */
function railAt(x: number) {
	if (!parkDown()) return undefined
	for (let i = 0; i < rails.length; i++) {
		const high = railHigh(rails[i], x)
		if (high !== undefined)
			return { i, y: FLOOR - high, slope: railSlope(rails[i], x) }
	}
	return undefined
}
/** The hoop, if it's hung where it's to be flown through: not on its way. */
const hoopUp = () => (parkDown() ? hoop : undefined)

/** The ramp, as the engine sees it (see `skateRamp`): no further than it need be. */
const terrain: Terrain = {
	length: 2000,
	finishX: MIDDLE + 2000,
	groundY: groundAt,
	slope: slopeAt,
	gaps: [],
	inGap: () => false,
	walls: [],
}

const ARENA: Arena = {
	left: RAMP_LEFT,
	cameraY: 0,
	walls: { left: LIP_LEFT, right: LIP_RIGHT },
}

// --- Skating ---------------------------------------------------------------------

/** How much speed rolling keeps, a tick; and how hard braking (holding back) slows them. */
const ROLL_KEEP = 0.998
const BRAKE_KEEP = 0.95
/**
 * Pumping, holding the way they're rolling, on a transition: how much
 * faster, a little anywhere on it, more the steeper, and twice that going
 * down it.
 */
const PUMP = 0.22
const PUMP_FLAT = 0.35
/** Pushing along the flat: up to how fast, and how quickly. */
const PUSH_TOP = 9
const PUSH_GRIP = 0.1
/** The fastest anyone can go: high enough off the coping to fly, low enough to stay on screen. */
const TOP_SPEED = 14
/** How hard an ollie pops them up off the ramp; and off a rail, a smaller hop, to come down on the next. */
const OLLIE = 7.4
const RAIL_POP = OLLIE * 0.6
/**
 * In the air, floaty: gravity this much of everyone else's, and what's
 * kept of the speed up off the ramp, so they hang there longer but go
 * only a little higher. Their speed up's put back, landing, so nothing's
 * lost to the ramp.
 */
const AIR_GRAVITY = GRAVITY * 0.6
const LIFT = 0.85
/** In the air, they settle level with the ramp under them, this many degrees a tick. */
const SETTLE = 5
/** How long a grab's held, left or right pressed: ducked down onto the board. */
const GRAB_TICKS = 16
/** Flying up off the coping: how fast they drift back in over the ramp, so they come down on it. */
const DRIFT_IN = 0.55
/** How tall someone stands on their board, for heads. */
const TALL = 29 * RUNNER_SCALE
/** How long a wipeout lasts, and what they keep of their speed each tick of it, sliding; and how long after it nobody can come down on their head. */
const WIPEOUT_TICKS = 55
const SAFE_TICKS = 90
const WIPEOUT_KEEP = 0.95
/**
 * A kickflip or shove-it, landed: counted, if it's this near done, the
 * board all but the right way up; or begun only this long ago, too late,
 * not a trick at all, but a manual, on the flat, the board caught on its
 * wheels. Between the two, the board's upside down, and it's a bail.
 */
const LAND_GIVE = 8
const LATE_TICKS = 6
/**
 * A manual: up and down both tapped, one then the other, as they land on
 * the ramp, off the coping or an ollie: each this near their landing,
 * before it or after. Up first, on the back wheels; down first, the front.
 * No balance to keep: it rolls on, down a transition too, till they're
 * going up one or stopped, or up's tapped, an ollie out of it, or down,
 * the board put back down. Kept, however it ends. Up first, just after
 * landing, pops an ollie: down this soon after it puts them back down,
 * into the manual, not a shove-it.
 */
const MANUAL_WINDOW = 10
/** How far a manual tips the board up, in degrees. */
const MANUAL_LEAN = 12
/** How close, across, they have to come down over someone's head, and how high off it they bounce. */
const HEAD_REACH = 14
const HEAD_BOUNCE = 8.5

// --- Points ----------------------------------------------------------------------

/**
 * The tricks: in the air, up a kickflip, the board turning over under
 * their feet, down a pop shove-it, the board spun half round flat under
 * them; left or right, a grab, an Indy the way they face, a Melon behind.
 */
export type SkateTrick = 'kickflip' | 'shoveit' | 'indy' | 'melon'
const SKATE_TRICKS: SkateTrick[] = ['kickflip', 'shoveit', 'indy', 'melon']
/**
 * How long a kickflip or shove-it takes, in ticks: the board's four frames
 * of turning over (`SKATEBOARD_FLIP`), or round (`SKATEBOARD_SHOVE`).
 */
const FLIP_TICKS = SKATEBOARD_FLIP.length * SKATEBOARD_FLIP_TICKS
/** What each trick's worth, landed. */
const TRICK_POINTS: Record<SkateTrick, number> = {
	kickflip: 100,
	shoveit: 100,
	indy: 60,
	melon: 60,
}
/** What each's called, landed. */
const TRICK_NAMES: Record<SkateTrick, string> = {
	kickflip: 'kickflip',
	shoveit: 'pop shove-it',
	indy: 'Indy grab',
	melon: 'Melon grab',
}

/**
 * The specials, one when the meter's full, done all by itself in the next
 * big air off the coping: a Superdude, flat out, the board out ahead on
 * their hands; the 900, two and a half spins round; a Misty Flip, over
 * forwards and a turn and a half round at once. The last two come down
 * facing the other way, back in over the ramp.
 */
export type SkateSpecial = 'superdude' | 'nine' | 'misty'
export const SKATE_SPECIALS: SkateSpecial[] = ['superdude', 'nine', 'misty']
export const SPECIAL_NAMES: Record<SkateSpecial, string> = {
	superdude: 'Superdude',
	nine: 'The 900',
	misty: 'Misty Flip',
}
/** What a special's worth, landed. */
const SPECIAL_POINTS = 800
/** How many points landed fill the meter. */
export const METER_POINTS = 2500
/** The least air a special's done in, in ticks: in less, it waits for a bigger one. */
const SPECIAL_AIR = 34
/** How many ticks before they're down it's over by, back on the board. */
const SPECIAL_SPARE = 5
/** How much higher their name tag goes, for the special meter under it. */
export const METER_ROOM = 10
/** A special's name, said over them as any trick's is, but hot pink. */
const SPECIAL_COLOUR = '#ff6fae'
/**
 * The grinds: a 50-50, landed on the rail; then a way pressed on it, a
 * Nosegrind the way they're going, a 5-0 back, a Boardslide down, each new
 * one worth more and another on the combo. They all look the same.
 */
const GRINDS = ['50-50', 'Nosegrind', '5-0', 'Boardslide']
/** A grind: points a tick, on the rail; and for each new one, switched to. */
const GRIND_POINTS = 4
const GRIND_SWITCH_POINTS = 100
/** A manual: points a tick, in it. */
const MANUAL_POINTS = 5
/** Grinding over a kink in the rail; and ollying across from one rail to another. */
const KINK_POINTS = 150
const GAP_POINTS = 250
/** Through the hoop: its own points, and what it multiplies that air's tricks by. */
const HOOP_POINTS = 150
const HOOP_TIMES = 2
/** How fast a grind goes, at least, never stalling on a slope; and at most, caught by the rail coming down on it, slow enough to hop across a gap. */
const GRIND_LEAST = 2.5
const GRIND_TOP = 7
/** A head bounce. */
const BOUNCE_POINTS = 100
/**
 * How long after landing a trick another has to be under way, for the
 * combo to go on; and how many landings make a whole combo, banked there
 * and then, and a fresh one begun.
 */
export const COMBO_TICKS = 150
const COMBO_MOST = 5

/** Someone on their board. */
export interface Skater {
	x: number
	/** Their feet, on the ramp, or in the air. */
	y: number
	/** Rolling along the ramp: how fast, along it (right's positive). In the air, `vx` and `vy`. */
	v: number
	vx: number
	vy: number
	air: boolean
	/** How they're turned in the air, in degrees: as the ramp was, taking off, then turned by left and right held, and settling level. */
	airTilt: number
	/** Which way they face: the way they're rolling, or in the air, turned at its top to the way they're drifting. */
	facing: 1 | -1
	/** On a rail: grinding it, since when; which rail, which grind it is now (its place in `GRINDS`), and how many they've done on it. */
	grind?: number
	grindRail: number
	grindKind: number
	grinds: number
	/** The board turning over or round under them, a kickflip or a shove-it, and how far into it. */
	trick?: SkateTrick
	trickTicks: number
	/** Tricks done in this air; whether it's been through the hoop; and the rail it was off, if it's off one. */
	tricks: SkateTrick[]
	hooped: boolean
	offRail?: number
	/** Ducked down onto the board in a grab, till when, by the world's ticks. */
	grabUntil: number
	/** When they last came down onto the ramp, by the world's ticks: for a manual, tapped around it. */
	downAt: number
	/** When they last tapped up, and down, by the world's ticks; and last ollied up off the ramp: for a manual. */
	upTapAt: number
	downTapAt: number
	poppedAt: number
	/** In a manual: since when, and on the nose or the tail. */
	manual?: {
		at: number
		nose: boolean
	}
	/** Ticks left of a wipeout; and after it, of nobody coming down on their head. */
	wipeout: number
	safe: number
	/** Points banked, and the combo going: its points, how many times it's multiplied, and when last a trick was landed. */
	score: number
	pot: number
	combo: number
	landedAt: number
	/** The ways held last tick, for a press to be a new one. */
	was: Controls
	/** Won, and rolled down onto the flat: dancing, on their board. */
	dancing: boolean
	/** The special meter, 0 to 1; full, which special it'll be. */
	meter: number
	next?: SkateSpecial
	/**
	 * A special under way: which, when it began (by the world's ticks), how
	 * long it lasts, and the way they faced, taking off.
	 */
	special?: { kind: SkateSpecial; at: number; ticks: number; from: 1 | -1 }
}

/** What's to be drawn of a game of Skate Jam. */
export interface SkateShow {
	skaters: Map<string, Skater>
	/** The rail on the flat, each 15 seconds in turn (see `parkAt`): the first as it's always been, the rest any of the others. */
	park: RailKind[]
	/** Where the hoop's hung, each 15 seconds in turn: its places in `HOOP_SPOTS`. */
	hoops: number[]
	/** When someone last flew through it, by the world's ticks: it flashes. */
	hoopHit: number
}
const shows = new WeakMap<World, SkateShow>()
/** `world`'s game of Skate Jam, for drawing, if it's one. */
export const skateOf = (world: World) => shows.get(world)

export const skateJam: Minigame = {
	id: 'skate-jam',
	name: 'Skate Jam',
	tagline: 'Kickflips for points',
	blurb:
		'Up kickflips, down shove-its, left or right grabs. Up-down or down-up as you land to manual, then up to ollie out or down to stop. Fly through the hoop for double points.',
	goals: [
		'Ride the ramps and do tricks in the air',
		'Land them in a row for score combos and special tricks',
		'Most points after a minute wins',
	],
	// Midnattsloppet's rock band: Stockholm on a summer evening, and rock to skate to.
	tune: 'midnattsloppet:rock',
	collectables: ['ride:skateboard'],
	course: {
		...arenaCourse(
			'skate-jam',
			'Skate Jam',
			'Pump the mini ramp, land tricks, keep the combo going. Most points wins!',
			// Fryshuset's skatepark on a summer evening: Globen over the
			// rooftops, a graffiti wall, floodlights (see `draw/skateJam`). The
			// ramp's its own, so no Ground.
			{
				palette: {
					'--sky-blue-top': SKATE_SKY_TOP,
					'--sky-blue-bottom': SKATE_SKY_BOTTOM,
					'--grass-green': SKATE_WALL,
				},
				far: [],
				near: [],
				horizonTrees: false,
				ground: [],
			},
		),
		terrain,
	},
	arena: ARENA,
	start: startSkateJam,
}

/** Which way `x` is from the middle: -1 the left quarter pipe's side. */
const sideOf = (x: number) => (x < MIDDLE ? -1 : 1)
/** How steep the ramp is at `x`, as an angle, in radians: positive, going down to the right. */
const angleAt = (x: number) => Math.atan(slopeAt(x))

/**
 * Where an ollie from `fromX`, `fromY`, rolling at `v` along ground `a` steep (in
 * radians), would go, as things are: onto which rail, if any, and with a
 * way to grind along it; and whether up through the hoop on the way. For
 * the bots.
 */
function ollieGoes(
	fromX: number,
	fromY: number,
	v: number,
	a: number,
	pop = OLLIE,
) {
	let x = fromX
	let y = fromY
	const vx = v * Math.cos(a) + pop * Math.sin(a)
	let vy = (v * Math.sin(a) - pop * Math.cos(a)) * LIFT
	const ring = hoopUp()
	let hooped = false
	for (let t = 0; t < 120; t++) {
		const wasX = x
		const wasY = y
		vy += AIR_GRAVITY
		x += vx
		y += vy
		if (x <= LIP_LEFT || x >= LIP_RIGHT) break
		const middle = TALL / 2
		if (
			ring &&
			nearest(ring, wasX, wasY - middle, x, y - middle) <= HOOP_THROUGH
		)
			hooped = true
		if (vy <= 0) continue
		const rail = railAt(x)
		if (rail && wasY <= rail.y + 2 && y >= rail.y)
			return {
				rail,
				// Landing on it with room to grind before its end.
				grindable: railAt(x + Math.sign(vx) * 30)?.i === rail.i,
				hoop: hooped,
			}
		if (y >= groundAt(x)) break
	}
	return { rail: undefined, grindable: false, hoop: hooped }
}

/** How near the line from `x0`, `y0` to `x1`, `y1` comes to `point`. */
function nearest(
	point: [number, number],
	x0: number,
	y0: number,
	x1: number,
	y1: number,
) {
	const [px, py] = point
	const dx = x1 - x0
	const dy = y1 - y0
	const long = dx * dx + dy * dy
	const t = long
		? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / long))
		: 0
	return Math.hypot(x0 + dx * t - px, y0 + dy * t - py)
}

/** The park as the race's clock has it: which rail's out, and where the hoop is. */
function setPark(show: SkateShow, tick: number) {
	park = parkAt(show.park.length, tick)
	rails = RAILS[show.park[park.shown] ?? 'rail']
	hoop = HOOP_SPOTS[show.hoops[park.shown] ?? 0]
}

/**
 * Where the hoop's hung, each of `slots` 15 seconds: over a coping, low, to
 * begin with, to show what it's for; then high over a coping, or over the
 * flat, never the same twice running, from one side to the other by turns.
 */
function hoopOrder(slots: number) {
	const kinds = [0]
	while (kinds.length < slots) {
		const others = [0, 1, 2].filter((k) => k !== kinds[kinds.length - 1])
		kinds.push(others[Math.floor(Math.random() * others.length)])
	}
	const side = Math.random() < 0.5 ? 0 : 1
	return kinds.map((kind, i) => kind * 2 + ((side + i) % 2))
}

/** What a run of tricks in one air is called, skateboarders' way: two kickflips a double kickflip. */
export function skateName(tricks: SkateTrick[]) {
	const names: string[] = []
	let i = 0
	while (i < tricks.length) {
		const kind = tricks[i]
		let n = 1
		while (tricks[i + n] === kind) n++
		i += n
		const times =
			n === 1 ? '' : n === 2 ? 'Double ' : n === 3 ? 'Triple ' : `${n}× `
		names.push(`${times}${TRICK_NAMES[kind]}`)
	}
	const said = names.join(' + ')
	return said.charAt(0).toUpperCase() + said.slice(1)
}

/** A whole number of points, as they're said, the Swedish way: "1 250". */
export const pointsSaid = (n: number) =>
	String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

function startSkateJam(world: World): MinigameRun {
	const { racers } = world
	const skaters = new Map<string, Skater>()
	// The rail as it's always been to begin with; then others, in no particular order.
	const slots = Math.ceil(SKATE_TICKS / PARK_TICKS)
	const show: SkateShow = {
		skaters,
		park: [
			'rail',
			...RAIL_KINDS.filter((f) => f !== 'rail').sort(() => Math.random() - 0.5),
		].slice(0, slots) as RailKind[],
		hoops: hoopOrder(slots),
		hoopHit: Number.NEGATIVE_INFINITY,
	}
	shows.set(world, show)
	setPark(show, 0)
	// Found, by playing it: not by watching its preview.
	if (!world.preview) collect('ride:skateboard')
	const solo = racers.length === 1
	// A popup, slid in from the walls just enough to be read whole: it's
	// centred on x, at about 13 px a letter.
	const say = (text: string, x: number, y: number, colour?: string) => {
		const half = text.length * 6.5 + 8
		world.popup(
			text,
			Math.max(RAMP_LEFT + half, Math.min(RAMP_LEFT + VIEW_WIDTH - half, x)),
			y,
			colour,
		)
	}

	// Everyone on their board along the flat and up the bottom of each
	// transition, in no particular order, facing the middle.
	const span = FLAT_RIGHT + 120 - (FLAT_LEFT - 120)
	inRandomOrder(racers).forEach((racer, i) => {
		const x = Math.round(FLAT_LEFT - 120 + (span * (i + 0.5)) / racers.length)
		skaters.set(racer.id, {
			x,
			y: rampY(x),
			v: 0,
			vx: 0,
			vy: 0,
			air: false,
			airTilt: 0,
			facing: x < MIDDLE ? 1 : -1,
			trickTicks: 0,
			tricks: [],
			hooped: false,
			grindRail: 0,
			grindKind: 0,
			grinds: 0,
			grabUntil: Number.NEGATIVE_INFINITY,
			downAt: Number.NEGATIVE_INFINITY,
			upTapAt: Number.NEGATIVE_INFINITY,
			downTapAt: Number.NEGATIVE_INFINITY,
			poppedAt: Number.NEGATIVE_INFINITY,
			wipeout: 0,
			safe: 0,
			score: 0,
			pot: 0,
			combo: 0,
			landedAt: Number.NEGATIVE_INFINITY,
			was: { ...IDLE },
			dancing: false,
			meter: 0,
		})
	})
	const skaterOf = (racer: Racer) => skaters.get(racer.id) as Skater

	const ticksLeft = () => Math.max(0, SKATE_TICKS - world.raceTicks())
	const doubled = () => world.raceTicks() >= SKATE_TICKS - DOUBLE_TICKS
	/** Everything they've scored, banked or not. */
	const total = (s: Skater) => s.score + s.pot * Math.max(1, s.combo)
	const over = () => !!world.order()

	/**
	 * Points onto the combo: doubled at the end. Landed, they fill the
	 * meter too (not a special's own); full, which special's next.
	 */
	function score(s: Skater, points: number, fills = true) {
		const worth = points * (doubled() ? 2 : 1)
		s.pot += worth
		if (fills && s.meter < 1) {
			s.meter = Math.min(1, s.meter + worth / METER_POINTS)
			if (s.meter >= 1) {
				s.next ??=
					SKATE_SPECIALS[Math.floor(Math.random() * SKATE_SPECIALS.length)]
				play('fika')
			}
		}
		return worth
	}

	/** How many ticks till `s`, in the air, is down on the ramp again, as things are. */
	function airTicks(s: Skater) {
		let { x, y, vx, vy } = s
		for (let t = 1; t < 400; t++) {
			vy += AIR_GRAVITY
			x += vx
			y += vy
			if (x < LIP_LEFT + 2) {
				x = LIP_LEFT + 2
				vx = Math.abs(vx)
			} else if (x > LIP_RIGHT - 2) {
				x = LIP_RIGHT - 2
				vx = -Math.abs(vx)
			}
			if (vy > 0 && y >= groundAt(x)) return t
		}
		return 400
	}

	/** Up off the coping with a full meter: a special, if there's air enough for one. */
	function startSpecial(s: Skater) {
		const air = airTicks(s)
		if (air < SPECIAL_AIR) return
		const kind =
			s.next ??
			SKATE_SPECIALS[Math.floor(Math.random() * SKATE_SPECIALS.length)]
		const from = s.facing
		s.special = { kind, at: world.ticks(), ticks: air - SPECIAL_SPARE, from }
		// Flat out, already facing back in over the ramp, the way they'll fly.
		if (kind === 'superdude') s.facing = from > 0 ? -1 : 1
		s.meter = 0
		s.next = undefined
		s.trick = undefined
		s.trickTicks = 0
		play('special')
	}

	/** Down from a special: big points, another on the combo, and a cheer. */
	function landSpecial(s: Skater) {
		const sp = s.special
		if (!sp) return
		s.special = undefined
		if (sp.kind !== 'superdude') s.facing = sp.from > 0 ? -1 : 1
		const times = s.hooped ? HOOP_TIMES : 1
		const worth = score(s, SPECIAL_POINTS * times, false)
		// Said where any trick is, but in the special's own pink.
		say(
			`${SPECIAL_NAMES[sp.kind]}!${times > 1 ? ` ×${times}` : ''} +${pointsSaid(worth)}`,
			s.x,
			s.y - TALL - 30,
			SPECIAL_COLOUR,
		)
		play('cheer')
		landed(s)
	}

	/** Another landing in the combo: one more on it, and a whole one banked. */
	function landed(s: Skater) {
		s.combo++
		s.landedAt = world.ticks()
		if (s.combo < COMBO_MOST) return
		say(`Combo ×${s.combo}!`, s.x, s.y - TALL - 86)
		play('cheer')
		bank(s)
	}

	/** The combo banked: its points times how many landings it was. */
	function bank(s: Skater) {
		if (s.pot <= 0) {
			s.combo = 0
			return
		}
		const banked = s.pot * Math.max(1, s.combo)
		s.score += banked
		if (s.combo > 1) say(`+${pointsSaid(banked)}`, s.x, s.y - TALL - 58)
		s.pot = 0
		s.combo = 0
	}

	function wipeout(s: Skater, why: string) {
		if (s.wipeout > 0) return
		s.wipeout = WIPEOUT_TICKS
		s.trick = undefined
		s.trickTicks = 0
		s.tricks = []
		s.hooped = false
		s.offRail = undefined
		s.grind = undefined
		s.manual = undefined
		s.special = undefined
		s.grabUntil = Number.NEGATIVE_INFINITY
		const lost = s.pot > 0
		s.pot = 0
		s.combo = 0
		play('stumble')
		say(lost ? `${why} Combo lost` : why, s.x, s.y - TALL - 10)
	}

	/**
	 * Down from the air onto the ramp or the rail: landed, if the board's
	 * the right way up, their tricks counted, and onto the ramp, a manual
	 * begun, if they tapped up and down just before. False, if it's a bail.
	 */
	function touchDown(s: Skater, ramp: boolean) {
		const now = world.ticks()
		s.downAt = now
		// Up and down both just tapped: a manual, the flip the first of them
		// began not a flip at all, but the board caught on its wheels.
		const manual = ramp && comboed(s)
		// The board: turned all but over, counted; only just begun, caught;
		// upside down, a bail.
		if (s.trick && !manual) {
			if (s.trickTicks >= FLIP_TICKS - LAND_GIVE) s.tricks.push(s.trick)
			else if (s.trickTicks >= LATE_TICKS) {
				wipeout(s, 'Bailed!')
				return false
			}
		}
		s.trick = undefined
		s.trickTicks = 0
		s.grabUntil = Number.NEGATIVE_INFINITY
		landTricks(s)
		landSpecial(s)
		s.hooped = false
		if (manual) startManual(s, s.downTapAt < s.upTapAt)
		return true
	}

	/**
	 * Up and down both tapped, one then the other, around their last landing
	 * (`MANUAL_WINDOW`): a manual. Up first, on the back wheels; down first,
	 * on its nose.
	 */
	const comboed = (s: Skater) =>
		s.upTapAt >= s.downAt - MANUAL_WINDOW &&
		s.downTapAt >= s.downAt - MANUAL_WINDOW

	/** Down on the ramp from the air: the tricks landed, or a wipeout. */
	function land(s: Skater) {
		const a = angleAt(s.x)
		s.y = groundAt(s.x)
		s.air = false
		s.offRail = undefined
		// All their speed along the ramp, that way: off the coping and down
		// again, as fast as they went up, what the floatiness took put back.
		s.v = s.vx * Math.cos(a) + (s.vy / LIFT) * Math.sin(a)
		if (s.wipeout > 0) return
		touchDown(s, true)
	}

	/** The tricks done in the air, landed: onto the combo, each more in the one air worth more. */
	function landTricks(s: Skater) {
		const tricks = s.tricks
		s.tricks = []
		if (!tricks.length) return
		const base = tricks.reduce((sum, t) => sum + TRICK_POINTS[t], 0)
		// Through the hoop on the way: twice as much.
		const times = s.hooped ? HOOP_TIMES : 1
		const worth = score(s, base * tricks.length * times)
		say(
			`${skateName(tricks)}!${times > 1 ? ` ×${times}` : ''} +${pointsSaid(worth)}`,
			s.x,
			s.y - TALL - 30,
		)
		play('trick')
		landed(s)
	}

	/** Into a manual, on the nose or the tail, the way it went down. */
	function startManual(s: Skater, nose: boolean) {
		s.manual = { at: world.ticks(), nose }
		s.landedAt = world.ticks()
		play('scan')
	}

	/** Out of a manual, kept: its points, and another on the combo. */
	function endManual(s: Skater) {
		const m = s.manual
		if (!m) return
		s.manual = undefined
		const worth = score(s, (world.ticks() - m.at) * MANUAL_POINTS)
		say(
			`${m.nose ? 'Nose manual' : 'Manual'}! +${pointsSaid(worth)}`,
			s.x,
			s.y - TALL - 30,
		)
		play('trick')
		landed(s)
	}

	/** Off the ground: their speed along the ramp, and up off it as hard as `pop`. */
	function takeOff(s: Skater, pop: number) {
		const a = angleAt(s.x)
		s.air = true
		s.airTilt = (a * 180) / Math.PI
		s.vx = s.v * Math.cos(a) + pop * Math.sin(a)
		s.vy = (s.v * Math.sin(a) - pop * Math.cos(a)) * LIFT
	}

	/** Which grind a way pressed on the rail is, if any: forwards a Nosegrind, back a 5-0, down a Boardslide. */
	function grindPressed(s: Skater, pressed: (way: keyof Controls) => boolean) {
		const forward: keyof Controls = s.v > 0 ? 'right' : 'left'
		const back: keyof Controls = s.v > 0 ? 'left' : 'right'
		if (pressed(forward)) return 1
		if (pressed(back)) return 2
		if (pressed('down')) return 3
		return undefined
	}

	/** A tick of someone on their board, holding `held`. */
	function skate(s: Skater, held: Controls) {
		const pressed = (way: keyof Controls) => held[way] && !s.was[way]
		const now = world.ticks()
		if (s.wipeout > 0) {
			s.wipeout--
			if (s.wipeout === 0) s.safe = SAFE_TICKS
		} else if (s.safe > 0) s.safe--
		const wiped = s.wipeout > 0
		const drive = wiped ? 0 : Number(held.right) - Number(held.left)
		// Up and down tapped, for a manual (see `comboed`).
		if (!wiped && pressed('up')) s.upTapAt = now
		if (!wiped && pressed('down')) s.downTapAt = now

		if (s.dancing) return
		if (s.grind !== undefined) {
			// On the rail: along it, sparks flying, faster down a slope and
			// slower up one, till its end, or an ollie off; a way pressed,
			// another grind; over a kink, more.
			const rail = rails[s.grindRail]
			const a = Math.atan(railSlope(rail, s.x))
			s.v += GRAVITY * Math.sin(a)
			s.v *= 0.996
			if (Math.abs(s.v) < GRIND_LEAST)
				s.v = (Math.sign(s.v) || s.facing) * GRIND_LEAST
			const from = s.x
			s.x += s.v * Math.cos(a)
			for (const [kink] of rail.slice(1, -1))
				if ((from - kink) * (s.x - kink) < 0) {
					const worth = score(s, KINK_POINTS)
					say(`Kink! +${pointsSaid(worth)}`, s.x, s.y - TALL - 30)
					play('grind')
					landed(s)
				}
			const high = railHigh(rail, s.x)
			if (high !== undefined) s.y = FLOOR - high
			const next = grindPressed(s, pressed)
			if (next !== undefined && next !== s.grindKind) {
				s.grindKind = next
				s.grinds++
				const worth = score(s, GRIND_SWITCH_POINTS)
				say(`${GRINDS[next]}! +${pointsSaid(worth)}`, s.x, s.y - TALL - 30)
				play('grind')
				landed(s)
			}
			// Off its end; or the crane lifting it out from under them.
			const ground = high === undefined || !parkDown()
			if (ground || pressed('up')) {
				const ticks = now - s.grind
				s.grind = undefined
				const worth = score(s, ticks * GRIND_POINTS)
				say(
					`${GRINDS[s.grindKind]}${s.grinds > 1 ? ' combo' : ' grind'}! +${pointsSaid(worth)}`,
					s.x,
					s.y - TALL - 30,
				)
				play('trick')
				landed(s)
				// Off it the way it goes, down a kink's slope still going down.
				const pop = ground ? 0 : RAIL_POP
				s.offRail = s.grindRail
				s.air = true
				s.airTilt = (a * 180) / Math.PI
				s.vx = s.v * Math.cos(a)
				s.vy = (s.v * Math.sin(a) - pop * Math.cos(a)) * LIFT
			}
		} else if (!s.air) {
			const slope = slopeAt(s.x)
			const a = Math.atan(slope)
			// Down the ramp, gathering speed; up it, losing it.
			s.v += GRAVITY * Math.sin(a)
			s.v *= ROLL_KEEP
			const steep = Math.abs(slope) > 0.06
			if (wiped) s.v *= WIPEOUT_KEEP
			else if (drive && Math.abs(s.v) > 0.4 && drive !== Math.sign(s.v))
				s.v *= BRAKE_KEEP
			else if (drive && steep)
				// Pumping, on a transition: faster, and faster still going down it.
				s.v +=
					drive *
					PUMP *
					(PUMP_FLAT + Math.abs(Math.sin(a))) *
					(Math.sign(slope) === Math.sign(s.v) ? 2 : 1)
			else if (drive && !steep && s.v * drive < PUSH_TOP)
				// Pushing along the flat.
				s.v += (drive * PUSH_TOP - s.v) * PUSH_GRIP
			s.v = Math.max(-TOP_SPEED, Math.min(TOP_SPEED, s.v))
			s.x += s.v * Math.cos(a)
			if (Math.abs(s.v) > 0.8) s.facing = s.v > 0 ? 1 : -1
			else if (drive) s.facing = drive > 0 ? 1 : -1
			// A manual: the combo kept going while they're up on it; done, and
			// kept, rolling up a transition or to a stop, or up or down tapped
			// in it. Up's an ollie out of it, just below.
			if (s.manual) {
				s.landedAt = now
				const uphill = steep && Math.sign(slope) !== Math.sign(s.v)
				if (
					uphill ||
					Math.abs(s.v) < 1 ||
					((pressed('up') || pressed('down')) && now > s.manual.at)
				)
					endManual(s)
			} else if (
				!wiped &&
				now - s.downAt <= MANUAL_WINDOW &&
				(pressed('up') || pressed('down')) &&
				comboed(s)
			)
				// Down then up, just down: a manual, not an ollie.
				startManual(s, s.downTapAt < s.upTapAt)
			// Up off the coping: into the air, straight up, drifting back in.
			if (s.x <= LIP_LEFT || s.x >= LIP_RIGHT) {
				const side = sideOf(s.x)
				if (s.manual) endManual(s)
				s.x = side < 0 ? LIP_LEFT + 1 : LIP_RIGHT - 1
				s.air = true
				s.airTilt = side * -70
				s.vx = -side * DRIFT_IN
				s.vy = -Math.abs(s.v) * Math.sin(Math.abs(angleAt(s.x))) * LIFT
				s.y = LIP_Y
				// The meter full: a special, in this air.
				if (!wiped && s.meter >= 1) startSpecial(s)
			} else {
				s.y = groundAt(s.x)
				if (!wiped && !s.manual && pressed('up') && now - s.downAt > 0) {
					takeOff(s, OLLIE)
					s.poppedAt = now
					play('jump')
				}
			}
		} else {
			// A special: all by itself, nothing else to do in it, till it's done.
			const special = !!s.special && now - s.special.at < s.special.ticks
			// Up then down, just down: put back down, into a manual, the up's
			// ollie only just popped, not a shove-it.
			if (
				!wiped &&
				!special &&
				pressed('down') &&
				now - s.poppedAt <= MANUAL_WINDOW &&
				s.poppedAt - s.downAt <= MANUAL_WINDOW &&
				s.offRail === undefined
			) {
				s.air = false
				s.y = groundAt(s.x)
				s.vx = 0
				s.vy = 0
				s.trick = undefined
				s.trickTicks = 0
				s.poppedAt = Number.NEGATIVE_INFINITY
				startManual(s, false)
				s.was = { ...held }
				return
			}
			// In the air: up a kickflip, down a pop shove-it, one at a time.
			if (!wiped && !s.trick && !special) {
				const kind: SkateTrick | undefined = pressed('up')
					? 'kickflip'
					: pressed('down')
						? 'shoveit'
						: undefined
				if (kind) {
					s.trick = kind
					s.trickTicks = 0
					play('whoosh')
				}
			}
			if (s.trick) {
				s.trickTicks++
				// Over, and the right way up: another to land, and on to the
				// next, if pressed.
				if (s.trickTicks >= FLIP_TICKS) {
					s.tricks.push(s.trick)
					s.trick = undefined
					s.trickTicks = 0
				}
			}
			// Left or right, pressed here in the air, not just still held from
			// pumping: a grab, ducked down onto the board, unless they're in
			// one already.
			const grab = pressed('right') ? 1 : pressed('left') ? -1 : 0
			if (!wiped && !special && grab && now >= s.grabUntil) {
				s.tricks.push(grab === s.facing ? 'indy' : 'melon')
				s.grabUntil = now + GRAB_TICKS
				play('whoosh')
			}
			// Settling level with the ramp under them.
			const under = (angleAt(s.x) * 180) / Math.PI
			s.airTilt += Math.max(-SETTLE, Math.min(SETTLE, under - s.airTilt))
			const wasX = s.x
			const wasY = s.y
			// At the top of the air: turned round, to face the way they're
			// drifting, so they come back down the ramp forwards.
			// Not in a special: the 900 and the Misty Flip turn them round themselves.
			if (
				!wiped &&
				!s.special &&
				s.vy < 0 &&
				s.vy + AIR_GRAVITY >= 0 &&
				Math.abs(s.vx) > 0.1
			)
				s.facing = s.vx > 0 ? 1 : -1
			s.vy += AIR_GRAVITY
			s.x += s.vx
			s.y += s.vy
			// Never out over a deck: back in over the ramp.
			if (s.x < LIP_LEFT + 2) {
				s.x = LIP_LEFT + 2
				s.vx = Math.abs(s.vx)
			} else if (s.x > LIP_RIGHT - 2) {
				s.x = LIP_RIGHT - 2
				s.vx = -Math.abs(s.vx)
			}
			// Through the hoop: that air's tricks worth twice as much.
			const ring = hoopUp()
			if (ring && !wiped && !s.hooped) {
				const middle = TALL / 2
				if (
					nearest(ring, wasX, wasY - middle, s.x, s.y - middle) <= HOOP_THROUGH
				) {
					s.hooped = true
					show.hoopHit = now
					const worth = score(s, HOOP_POINTS)
					say(
						`Hoop! +${pointsSaid(worth)}, tricks ×${HOOP_TIMES}`,
						ring[0],
						ring[1] - 44,
					)
					play('bell')
				}
			}
			// Coming down on a rail: grinding it, landed level, or a bail.
			const rail = railAt(s.x)
			if (s.vy > 0 && rail && wasY <= rail.y + 2 && s.y >= rail.y && !wiped) {
				s.y = rail.y
				if (touchDown(s, false)) {
					// Across from another rail: a gap.
					if (s.offRail !== undefined && s.offRail !== rail.i) {
						const worth = score(s, GAP_POINTS)
						say(`Rail gap! +${pointsSaid(worth)}`, s.x, s.y - TALL - 58)
						landed(s)
					}
					s.offRail = undefined
					s.air = false
					s.grind = now
					s.grindRail = rail.i
					s.grindKind = 0
					s.grinds = 1
					const way = Math.sign(s.vx) || s.facing
					s.v = way * Math.max(3.5, Math.min(GRIND_TOP, Math.abs(s.vx)))
					s.facing = way > 0 ? 1 : -1
					play('grind')
				}
			}
			if (s.air && s.vy > 0 && s.y >= groundAt(s.x)) land(s)
		}
		s.was = { ...held }
		// Too long since a trick: the combo banked, once they're down.
		if (!s.air && s.grind === undefined && now - s.landedAt > COMBO_TICKS)
			bank(s)
	}

	/** Coming down on someone's head: off it, and them wiped out. */
	function heads(list: Skater[], wasY: Map<Skater, number>) {
		for (const s of list) {
			if (!s.air || s.vy <= 1 || s.wipeout > 0) continue
			for (const o of list) {
				// Nobody's knocked out of a special.
				if (o === s || o.wipeout > 0 || o.safe > 0 || o.special) continue
				if (Math.abs(o.x - s.x) > HEAD_REACH) continue
				const head = o.y - TALL
				const from = wasY.get(s) ?? s.y
				if (s.y < head || from > head + 4) continue
				s.y = head
				s.vy = -HEAD_BOUNCE * LIFT
				const worth = score(s, BOUNCE_POINTS)
				s.landedAt = world.ticks()
				s.combo = Math.max(1, s.combo)
				say(`Head bounce! +${pointsSaid(worth)}`, s.x, head - 58)
				play('stomp')
				wipeout(o, 'Bonk!')
				break
			}
		}
	}

	/** Their body put where they are on their board, for drawing and the rest. */
	function place(racer: Racer, s: Skater) {
		const b = racer.body
		b.held = 2
		// On the ground, as the engine sees it: no falling, and no bouncing
		// on heads but ours.
		b.grounded = true
		b.vx = 0
		b.vy = 0
		b.x = s.x
		b.feetY = s.y
		b.facing = s.facing
		const won = s.dancing
		b.celebrating = won
		if (won) {
			// Dancing, still stood on their board, level on the flat.
			b.skate = { turn: 0, across: 1, crouched: false }
			b.feetY = groundAt(s.x)
			return
		}
		const ground =
			(Math.atan(
				s.grind !== undefined
					? railSlope(rails[s.grindRail], s.x)
					: slopeAt(s.x),
			) *
				180) /
			Math.PI
		const base = s.air ? s.airTilt : ground
		const now = world.ticks()
		const grabbing = now < s.grabUntil
		// A manual: the board tipped up on its back wheels, or down on its front.
		const m = s.manual
		const manual = m ? -s.facing * (m.nose ? -1 : 1) * MANUAL_LEAN : 0
		const frame = Math.min(
			SKATEBOARD_FLIP.length - 1,
			Math.floor(s.trickTicks / SKATEBOARD_FLIP_TICKS),
		)
		const turning = s.wipeout === 0 && !!s.trick
		b.skate = {
			turn:
				s.wipeout > 0
					? base + 80 * s.facing
					: base + manual + (grabbing ? -14 * s.facing : 0),
			across: 1,
			crouched: s.wipeout > 0 || !!s.trick || grabbing,
			flip: turning && s.trick === 'kickflip' ? frame : undefined,
			shove: turning && s.trick === 'shoveit' ? frame : undefined,
		}
		const sp = s.special
		if (!sp || s.wipeout > 0 || now - sp.at >= sp.ticks) return
		const p = Math.max(0, Math.min(1, (now - sp.at) / sp.ticks))
		/** Turned `degrees` round, about which way they face: their width across, never quite nothing. */
		const spun = (degrees: number) => {
			const c = Math.cos((degrees * Math.PI) / 180)
			return (c < 0 ? -1 : 1) * Math.max(0.15, Math.abs(c))
		}
		if (sp.kind === 'superdude') {
			// Flat out, the board on their hands: see `draw/skateJam`.
			b.skate = { turn: 0, across: 1, crouched: false, superdude: true }
			return
		}
		// Stood up straight off the wall to spin, and leant back into it to land.
		const upright = Math.max(0, Math.min(1, p / 0.2, (1 - p) / 0.25))
		const tilted = base * (1 - upright)
		if (sp.kind === 'nine') {
			// Two and a half spins round, crouched, grabbing.
			b.skate = {
				turn: tilted - 14 * s.facing,
				across: spun(900 * p),
				crouched: true,
			}
			return
		}
		// A Misty Flip: over forwards, all the way, about their middle, and a
		// turn and a half round as they go.
		b.skate = {
			turn: tilted,
			over: 360 * p * sp.from,
			across: spun(540 * p),
			crouched: true,
		}
	}

	/** Over: the minute's up. Everything not yet banked, banked. */
	function decide() {
		if (over() || ticksLeft() > 0) return
		for (const s of skaters.values()) {
			s.tricks = []
			s.trick = undefined
			bank(s)
		}
		const order = [...racers].sort(
			(a, b) => skaterOf(b).score - skaterOf(a).score,
		)
		world.setOrder(order)
		world.decidedAt = world.ticks()
		const winner = skaterOf(order[0])
		say(
			solo
				? `${pointsSaid(winner.score)} points!`
				: `${order[0].runner.name} wins!`,
			winner.x,
			winner.y - TALL - 70,
		)
		play('finished')
	}

	/** Won: rolled down onto the flat first, then off their board and dancing. */
	const done = (racer: Racer) => skaterOf(racer).dancing

	// --- The bots ------------------------------------------------------------------
	const skills = new Map<string, number>()
	const skillOf = (racer: Racer) => {
		let skill = skills.get(racer.id)
		if (skill === undefined) {
			skill = 0.15 + Math.random() * 0.55
			skills.set(racer.id, skill)
		}
		return skill
	}
	/**
	 * What each bot's at in the air: the key it's holding for a trick, and
	 * till when; how wrong it's judging how long it's got, this air, decided
	 * as it takes off; and how many tricks it's done in it.
	 */
	const plans = new Map<
		string,
		{
			press?: keyof Controls
			until: number
			misjudged: number
			done: number
		}
	>()

	/** How long till `s` is down again, as things are, about: on a rail, if it's under them. */
	const airLeft = (s: Skater) => {
		const rail = railAt(s.x) ?? railAt(s.x + s.vx * 8)
		const drop = (rail && s.y < rail.y ? rail.y : groundAt(s.x)) - s.y
		return (
			(-s.vy + Math.sqrt(Math.max(0, s.vy ** 2 + 2 * AIR_GRAVITY * drop))) /
			AIR_GRAVITY
		)
	}
	function bot(racer: Racer): Controls {
		if (over()) return IDLE
		const s = skaterOf(racer)
		const skill = skillOf(racer)
		const now = world.ticks()
		const press = (way: keyof Controls) => ({ ...IDLE, [way]: true })
		if (s.air) {
			let plan = plans.get(racer.id)
			if (!plan) {
				// Off the ground: how well it's judging it, this time. Now and
				// then, badly.
				plan = {
					until: now + 3,
					misjudged:
						(Math.random() - 0.5) * 8 * (1 - skill) +
						(Math.random() < 0.4 * (1 - skill) ? 14 : 0),
					done: 0,
				}
				plans.set(racer.id, plan)
			}
			// Holding a trick's key, as long as it means to; then let go, a
			// tick at least, so the next press is a new one.
			if (plan.press) {
				if (now < plan.until) return press(plan.press)
				// A breather, before the next: longer, the worse it is.
				plan.press = undefined
				plan.until = now + 8 + Math.round((1 - skill) * 16)
			}
			if (now < plan.until || s.trick || s.wipeout > 0) return IDLE
			const left = airLeft(s) + plan.misjudged
			const hold = (way: keyof Controls, ticks: number) => {
				plan.done++
				plan.press = way
				plan.until = now + ticks
				return press(way)
			}
			// Coming down on the flat any moment: a tap, too late for a flip,
			// for a manual.
			if (
				left < LATE_TICKS - 1 &&
				slopeAt(s.x) === 0 &&
				Math.random() < 0.08 * skill
			)
				return hold(Math.random() < 0.7 ? 'up' : 'down', 2)
			// A trick, if there's time for one, as it judges it: mostly
			// kickflips and shove-its, or a grab; one an air, two the better ones.
			if (plan.done >= (skill > 0.5 ? 2 : 1)) return IDLE
			if (Math.random() > 0.03 + skill * 0.09) return IDLE
			const roll = Math.random()
			if (roll < 0.8 && left > FLIP_TICKS - LAND_GIVE + 3)
				return hold(Math.random() < 0.6 ? 'up' : 'down', 2)
			if (left > 10 && now >= s.grabUntil)
				return hold(Math.random() < 0.5 ? 'left' : 'right', 2)
			return IDLE
		}
		plans.delete(racer.id)
		if (s.wipeout > 0) return IDLE
		if (s.grind !== undefined) {
			// Ollying across to the next rail, if it'd come down on it.
			if (rails.length > 1 && !s.was.up) {
				const rail = rails[s.grindRail]
				const goes = ollieGoes(
					s.x,
					s.y,
					s.v,
					Math.atan(railSlope(rail, s.x)),
					RAIL_POP,
				)
				if (
					goes.rail &&
					goes.rail.i !== s.grindRail &&
					goes.grindable &&
					Math.random() < 0.2 + skill
				)
					return press('up')
			}
			// Switching grinds now and then.
			if (
				!s.was.left &&
				!s.was.right &&
				!s.was.down &&
				Math.random() < 0.05 * skill
			) {
				const ways: (keyof Controls)[] = ['left', 'right', 'down']
				return press(ways[Math.floor(Math.random() * ways.length)])
			}
			return IDLE
		}
		// On the ramp: pumping, holding the way they're rolling, or pushing
		// off, from still, the way they're facing.
		const way = Math.abs(s.v) > 0.6 ? Math.sign(s.v) : s.facing
		const pumping = Math.random() < 0.8 + skill * 0.2
		const m = s.manual
		if (m) {
			// In a manual: rolling on in it, and now and then an ollie out.
			return {
				left: way < 0,
				right: way > 0,
				up: Math.random() < 0.03 * skill,
				down: false,
			}
		}
		// Ollying onto a rail, now and then, when it'd come down on it with
		// a way to grind along it; or up through the hoop, hung over the flat.
		let ollie = false
		if (
			Math.abs(s.v) > 2 &&
			Math.abs(slopeAt(s.x)) < 1 &&
			now - s.downAt > MANUAL_WINDOW &&
			parkDown()
		) {
			const goes = ollieGoes(s.x, s.y, s.v, angleAt(s.x))
			if (goes.rail && goes.grindable) ollie ||= Math.random() < 0.35 * skill
			if (goes.hoop) ollie ||= Math.random() < 0.5 * skill
		}
		return {
			left: pumping && way < 0,
			right: pumping && way > 0,
			up: ollie,
			down: false,
		}
	}

	/**
	 * The park, as the clock has it: every 15 seconds, the crane hoisting
	 * the rail and hoop out, a whoosh of chains, and lowering the next in,
	 * set down with a thump and its name said over it.
	 */
	function changePark() {
		const was = park
		setPark(show, world.raceTicks())
		if (was.raised === 0 && park.raised > 0) play('whoosh')
		if (was.raised > 0 && park.raised === 0) {
			play('stomp')
			say(`${RAIL_NAMES[show.park[park.shown]]}!`, MIDDLE, FLOOR - 120)
		}
	}

	const run: MinigameRun = {
		id: 'skate-jam',
		ticksLeft,
		chip: (racer) => pointsSaid(total(skaterOf(racer))),
		score: (racer) => total(skaterOf(racer)),
		note: (racer) => {
			return `${pointsSaid(skaterOf(racer).score)} points`
		},
		timeNote: (racer) =>
			over() ? `${pointsSaid(skaterOf(racer).score)} points` : undefined,
		done,
		// Wiped out, lying on the ramp: their arrow down to just over them,
		// not up at standing height over nobody.
		// Up, over the special meter over their head (see `draw/skateJam`).
		tagRise: (racer) =>
			skaterOf(racer).wipeout > 0
				? -(racer.runner.sprite.height * RUNNER_SCALE) + 14
				: METER_ROOM,
		out: () => false,
		announce: () => {
			if (over()) return undefined
			const into = world.raceTicks() - (SKATE_TICKS - DOUBLE_TICKS)
			return into >= 0 && into < ANNOUNCED_FOR ? 'Double points!' : undefined
		},
		bot,
		step() {
			if (world.phase() !== 'running') {
				for (const racer of racers) place(racer, skaterOf(racer))
				return
			}
			// Double points: a cheer as it's called out.
			if (world.raceTicks() === SKATE_TICKS - DOUBLE_TICKS) play('cheer')
			changePark()
			const wasY = new Map<Skater, number>()
			for (const racer of racers) {
				const s = skaterOf(racer)
				wasY.set(s, s.y)
				const held = over() ? IDLE : racer.controls()
				skate(s, held)
			}
			if (!over()) heads([...skaters.values()], wasY)
			decide()
			// The winner, once they're down on the flat: stopped, and dancing on their board.
			const winner = world.order()?.[0]
			if (winner) {
				const s = skaterOf(winner)
				if (!s.air && s.grind === undefined && slopeAt(s.x) === 0) {
					s.dancing = true
					s.v = 0
				}
			}
			for (const racer of racers) place(racer, skaterOf(racer))
		},
		frame(): MinigameFrame {
			return {
				skatePark: show.park.map((f) => RAIL_KINDS.indexOf(f)),
				skateHoops: [
					...show.hoops,
					Number.isFinite(show.hoopHit) ? show.hoopHit : -1,
				],
				skaters: racers.map((r) => {
					const s = skaterOf(r)
					return [
						Math.round(s.x * 10) / 10,
						Math.round(s.y * 10) / 10,
						s.air ? 1 : 0,
						Math.round(s.airTilt),
						s.facing,
						s.trick ? SKATE_TRICKS.indexOf(s.trick) : -1,
						s.trickTicks,
						s.wipeout,
						s.grind ?? -1,
						Math.round(s.score),
						Math.round(s.pot),
						s.combo,
						s.landedAt,
						s.dancing ? 1 : 0,
						Number.isFinite(s.grabUntil) ? s.grabUntil : -1,
						s.manual ? 0 : -999,
						s.manual?.nose ? 1 : 0,
						Math.round(s.meter * 1000),
						s.next ? SKATE_SPECIALS.indexOf(s.next) : -1,
						s.special ? SKATE_SPECIALS.indexOf(s.special.kind) : -1,
						s.special?.at ?? -1,
						s.special?.ticks ?? 0,
						s.special?.from ?? 1,
					]
				}),
			}
		},
		apply(a, b, share) {
			const mix = (from: number, to: number) => from + (to - from) * share
			if (a.skatePark?.length)
				show.park = a.skatePark.map((i) => RAIL_KINDS[i] ?? 'rail')
			if (a.skateHoops?.length) {
				show.hoops = a.skateHoops.slice(0, -1)
				const hit = a.skateHoops[a.skateHoops.length - 1]
				show.hoopHit = hit < 0 ? Number.NEGATIVE_INFINITY : hit
			}
			setPark(show, world.raceTicks())
			racers.forEach((racer, i) => {
				const from = a.skaters?.[i]
				if (!from) return
				const to = b?.skaters?.[i] ?? from
				const s = skaterOf(racer)
				s.x = mix(from[0], to[0])
				s.y = mix(from[1], to[1])
				s.air = from[2] === 1
				s.airTilt = from[3]
				s.facing = from[4] < 0 ? -1 : 1
				s.trick = from[5] < 0 ? undefined : SKATE_TRICKS[from[5]]
				s.trickTicks = from[5] === to[5] ? mix(from[6], to[6]) : from[6]
				s.wipeout = from[7]
				s.grind = from[8] < 0 ? undefined : from[8]
				s.score = from[9]
				s.pot = from[10]
				s.combo = from[11]
				s.landedAt = from[12]
				s.dancing = from[13] === 1
				s.grabUntil = from[14] ?? -1
				s.meter = (from[17] ?? 0) / 1000
				s.next = from[18] >= 0 ? SKATE_SPECIALS[from[18]] : undefined
				s.special =
					from[19] === undefined || from[19] < 0
						? undefined
						: {
								kind: SKATE_SPECIALS[from[19]],
								at: from[20],
								ticks: from[21],
								from: from[22] < 0 ? -1 : 1,
							}
				s.manual =
					from[15] === undefined || from[15] === -999
						? undefined
						: { at: 0, nose: from[16] === 1 }
				place(racer, s)
			})
		},
	}
	return run
}
