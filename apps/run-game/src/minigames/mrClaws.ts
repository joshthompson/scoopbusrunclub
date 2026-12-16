import {
	SEA_STACK_SEA,
	SEA_STACK_SEA_FAR,
	SEA_STACK_SKY_BOTTOM,
	SEA_STACK_SKY_TOP,
	seaStackFar,
	seaStackNear,
} from '../courses/kit/seaStackScenery'
import {
	HITBOX_HALF_WIDTH,
	START_X,
	STOMP_BOUNCE,
	STOMP_BOUNCE_HELD,
	TICK_MS,
	VIEW_HEIGHT,
	VIEW_WIDTH,
} from '../game/constants'
import { POPUP_RISE, POPUP_TICKS } from '../game/step'
import type { Terrain } from '../game/terrain'
import { type Racer, type World, bodyHeight } from '../game/world'
import type { Controls } from '../input'
import { collect } from '../saved/collected'
import { play } from '../sfx'
import { ARENA_LEFT, arenaCourse, inRandomOrder } from './arena'
import { clock } from './clock'
import { hopOff, poseInWater, treadWater, waterBot } from './treadWater'
import {
	IDLE,
	type Minigame,
	type MinigameFrame,
	type MinigameRun,
} from './types'

/**
 * Mr Claws: everyone on top of a sea stack, sheer cliffs down to the Sea on
 * both sides, a Crab Hat on (just for show), and behind it, risen up out of
 * the Sea, Mr Claws himself, a gigantic crab, whose island it is. He wants
 * everyone off it. Each of his Moves is shown coming, plainly, before it
 * comes, and said across the screen:
 *
 * - **Sweep** ("Jump!"): a claw comes up out of the Sea at one edge, held
 *   flat along the ground, clacking; then sweeps right across. Jump it, or
 *   be knocked flying the way it's going.
 * - **High sweep** ("Duck!"): the same, at head height. Duck under it.
 * - **Slam** ("Get clear!"): a claw raised high over somewhere, its shadow
 *   on the rock growing under it, shaking; then slammed down. Right under
 *   it, you're sent flying; near it, the shake bounces you a little (not if
 *   you're in the air). And the outermost slice of rock either side, shaking
 *   since the claw went up, falls off into the Sea.
 * - **Crab army** ("Crab army!"): he roars, and little crabs climb up both
 *   cliffs and swarm over the top for a few seconds. Jump on one to knock
 *   it off into the Sea; walk into one and it snips you, and shoves you.
 * - **Grab** ("Run!"): a claw, open, follows someone about overhead, its
 *   shadow under them; stops, and plunges, snapping shut. Caught, you're
 *   carried off over the Sea and dropped in.
 * - **Clap** ("Jump!"): later on, both claws at once, low, from both sides,
 *   meeting in the middle.
 *
 * He starts slow, one Move at a time with time to spare between; they come
 * quicker, with less warning, and later on more than one at once. Head
 * bouncing's as on any course. The last one on top wins; or after a
 * minute, everyone still on top, by how many crabs they've knocked off.
 *
 * Out in the Sea, Puffy, a big puffin, paddles about. Knocked in, he comes
 * over to you: hop up onto his back, and ride him about, faster than you
 * can swim, till you hop off again. Riding him unlocks him (see
 * `minigames/unlocks.ts`).
 */

/** How long it goes on, at most: a minute. */
export const CLAWS_TICKS = Math.round(60_000 / TICK_MS)

/** The sea stack: its middle, the height of its top (everyone's feet), and the Sea's surface under it. */
export const STACK_MIDDLE = START_X
export const STACK_TOP = 350
export const WATERLINE = 488
/** How far out its top goes either side at first: a core that never crumbles, then slices that do. */
export const CORE_HALF = 100
export const SLICE = 40
export const SLICES = 5
export const STACK_HALF = CORE_HALF + SLICE * SLICES
/**
 * How far in from its drawn edge the top gives way: stood any further out,
 * hanging over it more than about half, they're off.
 */
const EDGE_GIVE = 12
/** How long a slice falling is shown wobbling before, at least (a Slam's raised as long as it wobbles). */
export const WOBBLE_TICKS = 60

/** How long Mr Claws takes rising up out of the Sea, after "Go!"; and his first Move, after that. */
export const BOSS_RISES = 90
const FIRST_MOVE = 130

// --- His Moves ---------------------------------------------------------------

export type MoveKind = 'sweep' | 'duck' | 'slam' | 'grab' | 'clap' | 'army'
export const MOVE_KINDS: MoveKind[] = [
	'sweep',
	'duck',
	'slam',
	'grab',
	'clap',
	'army',
]

/**
 * A Move: what, with which claw (`side`, -1 his left, the screen's, or 1;
 * for a sweep, the side it comes from), begun when, by the race's ticks,
 * and how: how long it's shown coming (`aim`), how fast it goes. `x` is
 * where: a sweep's start, a clap's distance out, a slam's spot, a grab's
 * claw just now. A grab's `follow` and `lock` are how long it follows its
 * prey and then waits; its prey (`prey`, by their place in the racers),
 * who it `got` (-1 nobody, yet), and where it drops them (`dropX`). A
 * slam's `slice` is the one it knocks off (-1 none left), an army's
 * `follow` how long it swarms.
 */
export interface Move {
	id: number
	kind: MoveKind
	side: -1 | 1
	at: number
	aim: number
	speed: number
	x: number
	follow: number
	lock: number
	prey: number
	got: number
	dropX: number
	slice: number
}

/** Where his claws are: at rest, half sunk at the screen's edges, either side. */
export const REST_OUT = 410
export const REST_Y = WATERLINE + 30
/** Under the Sea, out of sight: where a claw goes down to, and comes up from. */
const UNDER_Y = WATERLINE + 150
/** How far out past the edge a sweep starts and ends. */
const SWEEP_OUT = 90
/** A sweep's claw's bottom: low, along the ground; high, at head height, clear of anyone ducked. */
export const LOW_Y = STACK_TOP + 4
export const HIGH_Y = STACK_TOP - 34
/**
 * What of a sweeping claw hits: this far either side of its middle (a
 * little ahead of it, the way it's going), this tall up from its bottom.
 * Its drawn tips reach further, out ahead, but thin.
 */
const SWEEP_HALF = 44
const SWEEP_AHEAD = 10
const SWEEP_TALL = 40
/** Where a clap's claws meet: this far either side of the middle. */
const CLAP_MEET = 56
/** A slam: how high its claw's held, its bottom; and how far either side it hits, and its shake reaches. */
export const SLAM_HIGH = STACK_TOP - 170
export const SLAM_HALF = 54
export const SHOCK_REACH = 230
/** A grab: how high its claw follows, its bottom; how far either side it catches; where it carries them up to. */
export const GRAB_HIGH = STACK_TOP - 140
export const GRAB_HALF = 36
const CARRY_Y = STACK_TOP - 120
/** How far out over the Sea a grab drops them, past the edge. */
const DROP_OUT = 110

/** How long each part of a Move takes, that isn't set by the Move. */
const RISE = 36
const SINK = 40
const CLANG = 24
const SLAM_FALL = 8
const SLAM_HOLD = 30
const GRAB_PLUNGE = 9
const GRAB_SNAP = 20
const GRAB_CARRY = 50
const GRAB_DROP = 16
const LIFT = 44
/** An army's roar, before they're up the cliffs; and how fast they climb. */
export const ARMY_CALL = 60
const CLIMB_SPEED = 2.4
/** How long a claw takes coming back up out of the Sea, to rest, after a Move. */
export const REST_RISES = 30

/** A part of a Move: what it is, and how long it is. */
export type Stage =
	| 'rise'
	| 'aim'
	| 'go'
	| 'sink'
	| 'clang'
	| 'lift'
	| 'fall'
	| 'hold'
	| 'follow'
	| 'lock'
	| 'plunge'
	| 'snap'
	| 'carry'
	| 'drop'
	| 'call'
	| 'swarm'

/** Where a sweep ends: out past the far edge, as wide as the stack ever was. */
const sweepEnd = (m: Move) => STACK_MIDDLE - m.side * (STACK_HALF + SWEEP_OUT)

/** `m`'s parts, in order, each with how long it lasts. */
export function stagesOf(m: Move): [Stage, number][] {
	switch (m.kind) {
		case 'sweep':
		case 'duck':
			return [
				['rise', RISE],
				['aim', m.aim],
				['go', Math.ceil(Math.abs(sweepEnd(m) - m.x) / m.speed)],
				['sink', SINK],
			]
		case 'clap':
			return [
				['rise', RISE],
				['aim', m.aim],
				['go', Math.ceil((m.x - CLAP_MEET) / m.speed)],
				['clang', CLANG],
				['lift', LIFT + 16],
			]
		case 'slam':
			return [
				['rise', RISE + 10],
				['aim', m.aim],
				['fall', SLAM_FALL],
				['hold', SLAM_HOLD],
				['lift', LIFT],
			]
		case 'grab':
			return [
				['rise', RISE + 10],
				['follow', m.follow],
				['lock', m.lock],
				['plunge', GRAB_PLUNGE],
				['snap', GRAB_SNAP],
				...(m.got >= 0
					? ([
							['carry', GRAB_CARRY],
							['drop', GRAB_DROP],
						] as [Stage, number][])
					: []),
				['lift', LIFT],
			]
		case 'army':
			return [
				['call', ARMY_CALL],
				['swarm', m.follow],
			]
	}
}

/** How long `m` takes, all told. */
export const lengthOf = (m: Move) =>
	stagesOf(m).reduce((all, [, ticks]) => all + ticks, 0)

/** Which part of `m` it's at, at race tick `t`, and how far into it: none, once it's over. */
export function stageAt(m: Move, t: number) {
	let from = m.at
	if (t < from) return undefined
	for (const [stage, ticks] of stagesOf(m)) {
		if (t < from + ticks) return { stage, since: t - from, ticks }
		from += ticks
	}
	return undefined
}

/** The claws a Move uses: -1 his left, 1 his right. */
export const clawsUsed = (m: Move): number[] =>
	m.kind === 'army' ? [] : m.kind === 'clap' ? [-1, 1] : [m.side]

/** A claw, as it's drawn: where (its middle across, its bottom), which picture, which way it points. */
export interface ClawAt {
	side: number
	x: number
	y: number
	look: 'side' | 'down'
	open: boolean
	/** A side claw's: which way its tips point. */
	facing: number
}

/** Where claw `side` is, at rest. */
export const restX = (side: number) => STACK_MIDDLE + side * REST_OUT

const lerp = (a: number, b: number, p: number) => a + (b - a) * p
/** Eased in and out. */
const ease = (p: number) => p * p * (3 - 2 * p)
/** A shake: a cell either way, every couple of ticks. */
const shake = (t: number, cell = 4) => (Math.floor(t / 2) % 2 ? cell : -cell)

/** Where `m`'s claws are at race tick `t`: none, once it's over (or for an army). */
export function clawsAt(m: Move, t: number): ClawAt[] {
	const at = stageAt(m, t)
	if (!at) return []
	const { stage, since, ticks } = at
	const p = ticks > 0 ? since / ticks : 1
	const s = m.side
	switch (m.kind) {
		case 'sweep':
		case 'duck': {
			const y = m.kind === 'duck' ? HIGH_Y : LOW_Y
			const facing = -s
			if (stage === 'rise')
				return [
					{
						side: s,
						x: lerp(restX(s), m.x, ease(p)),
						y: lerp(REST_Y, y, ease(p)),
						look: 'side',
						open: false,
						facing,
					},
				]
			if (stage === 'aim')
				// Clacking, open and shut, rocking back and forth on the spot.
				return [
					{
						side: s,
						x: m.x + s * (Math.floor(since / 9) % 2 ? 8 : 0),
						y,
						look: 'side',
						open: Math.floor(since / 9) % 2 === 0,
						facing,
					},
				]
			if (stage === 'go')
				return [
					{
						side: s,
						x: m.x - s * m.speed * since,
						y,
						look: 'side',
						open: true,
						facing,
					},
				]
			// Down into the Sea, off the far side.
			return [
				{
					side: s,
					x: sweepEnd(m),
					y: y + since * 5,
					look: 'side',
					open: false,
					facing,
				},
			]
		}
		case 'clap':
			return [-1, 1].map((side) => {
				const start = STACK_MIDDLE + side * m.x
				const meet = STACK_MIDDLE + side * CLAP_MEET
				const facing = -side
				if (stage === 'rise')
					return {
						side,
						x: lerp(restX(side), start, ease(p)),
						y: lerp(REST_Y, LOW_Y, ease(p)),
						look: 'side' as const,
						open: false,
						facing,
					}
				if (stage === 'aim')
					return {
						side,
						x: start + side * (Math.floor(since / 9) % 2 ? 8 : 0),
						y: LOW_Y,
						look: 'side' as const,
						open: Math.floor(since / 9) % 2 === 0,
						facing,
					}
				if (stage === 'go')
					return {
						side,
						x: start - side * Math.min(m.speed * since, m.x - CLAP_MEET),
						y: LOW_Y,
						look: 'side' as const,
						open: true,
						facing,
					}
				if (stage === 'clang')
					return {
						side,
						x: meet + (since < 10 ? shake(since) : 0),
						y: LOW_Y,
						look: 'side' as const,
						open: false,
						facing,
					}
				// Up off the rock and back out, over, down into the Sea.
				return {
					side,
					x: lerp(meet, restX(side), ease(p)),
					y: lerp(LOW_Y, UNDER_Y, p) - Math.sin(Math.PI * p) * 220,
					look: 'side' as const,
					open: false,
					facing,
				}
			})
		case 'slam': {
			const look = 'down' as const
			if (stage === 'rise')
				return [
					{
						side: s,
						x: lerp(restX(s), m.x, ease(p)),
						y: lerp(UNDER_Y, SLAM_HIGH, ease(p)),
						look,
						open: false,
						facing: 1,
					},
				]
			if (stage === 'aim') {
				// Held over it, and in its last moments drawn up a little
				// more, shaking: it's coming.
				const left = ticks - since
				const windup = left < 24 ? (24 - left) / 24 : 0
				return [
					{
						side: s,
						x: m.x + (windup > 0 ? shake(since) : 0),
						y: SLAM_HIGH - windup * 16 + Math.sin(since / 10) * 3,
						look,
						open: false,
						facing: 1,
					},
				]
			}
			if (stage === 'fall')
				return [
					{
						side: s,
						x: m.x,
						y: lerp(SLAM_HIGH - 16, STACK_TOP, p * p),
						look,
						open: false,
						facing: 1,
					},
				]
			if (stage === 'hold')
				return [
					{
						side: s,
						x: m.x + (since < 8 ? shake(since) : 0),
						y: STACK_TOP,
						look,
						open: false,
						facing: 1,
					},
				]
			return [
				{
					side: s,
					x: lerp(m.x, restX(s), ease(p)),
					y: lerp(STACK_TOP, UNDER_Y, p) - Math.sin(Math.PI * p) * 160,
					look,
					open: false,
					facing: 1,
				},
			]
		}
		case 'grab': {
			const look = 'down' as const
			const claw = (x: number, y: number, open: boolean): ClawAt[] => [
				{ side: s, x, y, look, open, facing: 1 },
			]
			if (stage === 'rise')
				return claw(
					lerp(restX(s), m.x, ease(p)),
					lerp(UNDER_Y, GRAB_HIGH, ease(p)),
					true,
				)
			if (stage === 'follow')
				return claw(m.x, GRAB_HIGH + Math.sin(since / 8) * 4, true)
			if (stage === 'lock')
				// Stopped, drawn up a little, shaking: it's coming down.
				return claw(m.x + shake(since), GRAB_HIGH - p * 14, true)
			if (stage === 'plunge')
				return claw(m.x, lerp(GRAB_HIGH - 14, LOW_Y, p * p), true)
			if (stage === 'snap') return claw(m.x, LOW_Y, false)
			if (stage === 'carry')
				return claw(
					lerp(m.x, m.dropX, ease(p)),
					lerp(LOW_Y, CARRY_Y, ease(Math.min(1, p * 1.6))),
					false,
				)
			if (stage === 'drop') return claw(m.dropX, CARRY_Y, true)
			// Gone, back down into the Sea: from over it, having dropped
			// someone, or up off the rock and over, having missed.
			if (m.got >= 0) return claw(m.dropX, lerp(CARRY_Y, UNDER_Y, p * p), false)
			return claw(
				lerp(m.x, restX(s), ease(p)),
				lerp(LOW_Y, UNDER_Y, p) - Math.sin(Math.PI * p) * 160,
				false,
			)
		}
		case 'army':
			return []
	}
}

/** How far the stack's top goes out either side, with `fell` slices gone (each side). */
export const halfWith = (fell: number) =>
	CORE_HALF + SLICE * (SLICES - Math.min(SLICES, fell))

/** Where slice `i` is, `side` -1 left or 1 right, `i` 0 against the core to 4 at the edge: its inner and outer x. */
export function sliceSpan(side: number, i: number) {
	const inner = STACK_MIDDLE + side * (CORE_HALF + SLICE * i)
	const outer = inner + side * SLICE
	return { from: Math.min(inner, outer), to: Math.max(inner, outer) }
}

/**
 * How far out the top goes just now, for the ground to be where it is:
 * shared, one sea stack at a time (there's only ever one game on a screen).
 */
const stack = { half: STACK_HALF }

/** The ground, as the engine sees it: the stack's flat top, and either side of it, nothing, down into the Sea. */
const terrain: Terrain = {
	// A finish line off past the far side of the screen: nobody gets near
	// it, and the ground's drawn (none of it) only so far.
	length: 3000,
	finishX: STACK_MIDDLE + 3000,
	groundY: () => STACK_TOP,
	slope: () => 0,
	gaps: [],
	inGap: (x) => Math.abs(x - STACK_MIDDLE) > stack.half - EDGE_GIVE,
	walls: [],
}

// --- His crab army -------------------------------------------------------------

export type CrabStage = 'climb' | 'walk' | 'leave' | 'fall' | 'flung'
export const CRAB_STAGES: CrabStage[] = [
	'climb',
	'walk',
	'leave',
	'fall',
	'flung',
]
/** A crab of his army: where it is, how fast it's going, what it's doing and since when (the world's ticks), which way it's facing, and when it leaves. */
export interface Crab {
	id: number
	x: number
	y: number
	vx: number
	vy: number
	stage: CrabStage
	since: number
	facing: number
	until: number
}
/** A crab, as the game sees it: this far either side of its middle, this tall. */
export const CRAB_HALF = 16
export const CRAB_TALL = 20
/** How hard a crab snips and shoves someone walking into it, and how long before it can again. */
const SNIP_SHOVE = 3
const SNIP_EVERY = 60
/** Falling: as everything does. */
const GRAVITY = 0.45

// --- Being knocked about ---------------------------------------------------------

/** Knocked by a sweep: how fast along and up, at first and by the end. */
const SWEEP_KNOCK = [3.5, 5.5]
const SWEEP_UP = 6
/** Under a slam: sent flying; near it, bounced a little. */
const SQUASH_KNOCK = 3.5
const SQUASH_UP = 9
const SHOCK_KNOCK = 2.5
const SHOCK_UP = 4.5
/** How long anyone's knocked about for, the way they're going, before they can run again. */
const KNOCKED_TICKS = 40
/** On the ground again, how much of their knock they keep, a tick. */
const KNOCK_SLIDE = 0.8
/** Knocked, they can't be again for this long. */
const SAFE_TICKS = 20
/** In the Sea, how near the screen's edges they can swim. */
const SWIM_IN = 24
/** How long a splash is drawn for. */
export const SPLASH_TICKS = 40
/** How far apart, up and down, words popping up in one spot are stacked: a word's height and a bit. */
const POPUP_GAP = 34

/** How hard he gets as the minute goes on, 0 to 1. */
const rampAt = (t: number) => Math.max(0, Math.min(1, t / CLAWS_TICKS))
/** From when his Moves can come more than one at a time. */
const OVERLAP_FROM = Math.round(34_000 / TICK_MS)
/** What he does first, in order, so each's seen on its own once, the first time. */
const FIRST_MOVES: MoveKind[] = [
	'sweep',
	'sweep',
	'slam',
	'army',
	'duck',
	'grab',
	'slam',
	'clap',
]
/** He slams at least this often, while there's rock to knock off: at first, and by the end. */
const SLAM_EVERY = [Math.round(11_000 / TICK_MS), Math.round(8_000 / TICK_MS)]

// --- Puffy ----------------------------------------------------------------------

/**
 * Puffy, out in the Sea: where he is (`x`, his middle), how fast he's
 * going and which way he's facing; which side of the stack he's on; who's
 * riding him (their place in the racers, -1 nobody); since when he's been
 * looking through his telescope, and under the water, swimming round to the
 * other side (by the race's ticks, -1 not); and where he's paddling to.
 */
export interface Puffy {
	x: number
	vx: number
	facing: -1 | 1
	side: -1 | 1
	rider: number
	lookingSince: number
	underSince: number
	to: number
}

/** How high his back is over the Sea's surface, where a rider sits: in px. */
export const PUFFY_BACK = 14
/** Where on his back a rider sits, from his middle, towards his tail. */
export const PUFFY_SEAT_BACK = 12
/** How far either side of his seat a hop coming down lands on him. */
const PUFFY_REACH = 26
/**
 * How near the screen's edge his middle comes, about half his length; and
 * the stack's foot, less (his tail's in front of the rock there).
 */
const PUFFY_ROOM = 40
const PUFFY_FOOT_ROOM = 24
/** How fast he paddles, on his own and ridden (swimming's 1.7); how quickly he gets going. */
const PUFFY_PADDLE = 1.1
const PUFFY_RIDDEN = 2.6
const PUFFY_GRIP = 0.08
/** How long he looks through his telescope, and how often, about, on his own with nobody to go to. */
export const PUFFY_LOOK_TICKS = 150
const PUFFY_LOOK_EVERY = 500
/**
 * Swimming round under the stack to the other side: going down, under,
 * and coming up again, in ticks. He's moved round while he's out of sight.
 */
export const PUFFY_SINKS = 24
export const PUFFY_UNDER_TICKS = 110
export const PUFFY_RISES = 24
/** How long after hopping off him before the same one can land on him again. */
const PUFFY_REMOUNT = 40

/** Bobbing on the waves, in px down: his rider with him. */
export const puffyBob = (ticks: number) => (Math.floor(ticks / 26) % 2 ? 2 : 0)
/** Where his rider sits, across. */
export const puffySeatX = (p: Puffy) => p.x - p.facing * PUFFY_SEAT_BACK
/**
 * How far under he is, swimming round to the other side: 0 on top, 1 right
 * under, out of sight, `t` ticks after he went.
 */
export function puffyUnder(t: number) {
	if (t < 0) return 0
	if (t < PUFFY_SINKS) return t / PUFFY_SINKS
	if (t < PUFFY_UNDER_TICKS - PUFFY_RISES) return 1
	return Math.max(0, (PUFFY_UNDER_TICKS - t) / PUFFY_RISES)
}

/**
 * `racer` sat on Puffy's back, riding him: where his seat is, bobbing with
 * him, facing his way, in their sit pose (as on a corgi's back). On every
 * screen.
 */
export function seatRider(world: World, racer: Racer, p: Puffy) {
	const b = racer.body
	b.x = puffySeatX(p)
	b.feetY = WATERLINE - PUFFY_BACK + puffyBob(world.ticks())
	b.vx = p.vx
	b.vy = 0
	b.grounded = false
	b.ducking = true
	b.facing = p.facing
	b.paddling = false
	b.lie = undefined
	b.standStill = undefined
	b.tilt = undefined
}

/** Where someone is in a game of Mr Claws, besides where they are. */
export interface Claw {
	/** When they went into the Sea (-1 not). */
	inSeaAt: number
	/** How many crabs they've knocked off. */
	bonks: number
	/** Up in a claw: the grab's Move. */
	grabbedBy?: Move
	/** Knocked about: how fast, now, and till when. */
	knock: number
	knockedTill: number
	/** Not to be knocked again till then; nor snipped. */
	safeTill: number
	snipTill: number
}

/** What's to be drawn of a game of Mr Claws. */
export interface ClawsShow {
	claws: Map<string, Claw>
	moves: Move[]
	crabs: Crab[]
	/** When each slice (0 against the core, 4 the edge; both sides alike) started wobbling, and fell, by the race's ticks (-1 not). */
	wobble: number[]
	fell: number[]
	/** When each claw, his left and his right, came back to rest, by the race's ticks. */
	restFrom: [number, number]
	splashes: { x: number; at: number; big?: number }[]
	puffy: Puffy
	/** Everyone who's ridden Puffy, by racer id: on the Host only. */
	rode: Set<string>
}
const shows = new WeakMap<World, ClawsShow>()

/** `world`'s game of Mr Claws, for drawing, if it's one. */
export const clawsOf = (world: World) => shows.get(world)

/** Whether `id` rode Puffy in `world`'s game of Mr Claws: for unlocking him. */
export const rodePuffy = (world: World, id: string) =>
	!!shows.get(world)?.rode.has(id)

export const mrClaws: Minigame = {
	id: 'mr-claws',
	name: 'Mr Claws',
	tagline: 'Stay on the giant crab’s island',
	blurb:
		'Watch his claws: each one shows you what’s coming. Jump on his little crabs to knock them off.',
	goals: [
		'Jump his sweeps, duck the high ones',
		'Get clear of slams and grabs',
		'Last one on the island wins',
	],
	// Dino Island's sea: out at sea, a giant crab risen up out of it.
	tune: 'dino-island:sea',
	collectables: ['hat:crabHat'],
	course: {
		...arenaCourse(
			'mr-claws',
			'Mr Claws',
			'Mr Claws wants you off his island. Dodge his claws. Last one on top wins!',
			// Out at sea at sundown, other stacks off on the horizon, and sea
			// all the way down: no ground but the stack's top.
			{
				palette: {
					'--sky-blue-top': SEA_STACK_SKY_TOP,
					'--sky-blue-bottom': SEA_STACK_SKY_BOTTOM,
					'--grass-green': SEA_STACK_SEA,
				},
				horizon: {
					far: seaStackFar,
					near: seaStackNear,
					fill: SEA_STACK_SEA_FAR,
				},
				// No sun of its own up in the sky: the one going down on the
				// horizon's it. The clouds lit pink by it.
				sun: 'opacity(0)',
				clouds: 'sepia(0.5) hue-rotate(-25deg) saturate(1.6) brightness(0.92)',
				far: [],
				near: [],
				horizonTrees: false,
				ground: [],
			},
		),
		terrain,
	},
	start: startMrClaws,
}

function startMrClaws(world: World): MinigameRun {
	const { racers } = world
	stack.half = STACK_HALF
	const claws = new Map<string, Claw>()
	const show: ClawsShow = {
		claws,
		moves: [],
		crabs: [],
		wobble: Array(SLICES).fill(-1),
		fell: Array(SLICES).fill(-1),
		restFrom: [-999, -999],
		splashes: [],
		puffy: (() => {
			const side: -1 | 1 = Math.random() < 0.5 ? -1 : 1
			const x = STACK_MIDDLE + side * (STACK_HALF + 140)
			return {
				x,
				vx: 0,
				facing: (side < 0 ? 1 : -1) as -1 | 1,
				side,
				rider: -1,
				lookingSince: -1,
				underSince: -1,
				to: x,
			}
		})(),
		rode: new Set(),
	}
	shows.set(world, show)
	const clawOf = (racer: Racer) => claws.get(racer.id) as Claw
	const now = () => world.raceTicks()
	const solo = racers.length === 1
	/**
	 * When it ended, by the race's ticks: how long anyone left on top
	 * lasted. On a phone, first seen once it's over, close enough.
	 */
	let overAt = -1
	const endedAt = () => {
		if (overAt < 0 && world.order()) overAt = now()
		return overAt
	}

	// Everyone on top, spread out across it, facing in, in a Crab Hat (the
	// Room puts back whatever they had on, after).
	inRandomOrder(racers).forEach((racer, i) => {
		const b = racer.body
		const x =
			STACK_MIDDLE - 230 + (460 * (i + 0.5)) / Math.max(racers.length, 1)
		b.x = Math.round(x)
		b.feetY = STACK_TOP
		b.floor = STACK_TOP
		b.facing = x < STACK_MIDDLE ? 1 : -1
		b.hat = { kind: 'crabHat' }
		claws.set(racer.id, {
			inSeaAt: -1,
			bonks: 0,
			knock: 0,
			knockedTill: -1,
			safeTill: -1,
			snipTill: -1,
		})
	})
	// Found, by playing it: not by watching its preview.
	if (!world.preview) collect('hat:crabHat')

	const ticksLeft = () => Math.max(0, CLAWS_TICKS - now())
	const inSea = (racer: Racer) => clawOf(racer).inSeaAt >= 0
	const onTop = () => racers.filter((r) => !inSea(r) && !clawOf(r).grabbedBy)
	const fallen = () => show.fell.filter((f) => f >= 0).length
	/** Where each racer's feet were, last tick: for coming down on a crab. */
	const lastFeet = racers.map((r) => r.body.feetY)
	/**
	 * A word popped up over `x`, `y`: stepped up over any still showing
	 * there, where they've floated up to by now, so none overlap.
	 */
	const say = (text: string, x: number, y: number) => {
		const ticks = world.ticks()
		const near = world
			.popups()
			.filter((p) => ticks - p.born < POPUP_TICKS && Math.abs(p.x - x) < 80)
			.map((p) => p.y - (ticks - p.born) * POPUP_RISE)
			.sort((a, b) => b - a)
		let at = y
		for (const shown of near)
			if (Math.abs(shown - at) < POPUP_GAP) at = shown - POPUP_GAP
		world.popup(text, x, at)
	}
	const splash = (x: number, big?: number) =>
		show.splashes.push({ x, at: world.ticks(), big })

	/** `racer` knocked flying: along at `vx`, up at `vy`, for a while not theirs to run. */
	function knock(racer: Racer, vx: number, vy: number, word: string) {
		const b = racer.body
		const c = clawOf(racer)
		c.knock = vx
		c.knockedTill = now() + KNOCKED_TICKS
		c.safeTill = now() + SAFE_TICKS
		b.vx = vx
		b.vy = -vy
		b.grounded = false
		b.jumping = false
		b.ducking = false
		b.stumble = Math.max(b.stumble, KNOCKED_TICKS)
		b.facing = vx > 0 ? -1 : 1
		if (word) say(word, b.x, b.feetY - 90)
	}

	/** Splash! `racer` into the Sea: out. */
	function intoSea(racer: Racer) {
		const c = clawOf(racer)
		const b = racer.body
		c.inSeaAt = now()
		splash(b.x)
		say(
			solo ? `Lasted ${clock(now(), 'down')}` : 'Splash!',
			b.x,
			WATERLINE - 70,
		)
		play('splash')
	}

	/** In the Sea: treading water, swimming about (round the stack, not through it), hopping up out of it. */
	function swim(racer: Racer) {
		const b = racer.body
		// The stack's foot, as far out as it still goes: rock, not to swim through.
		const foot = stack.half + 16
		const left = b.x < STACK_MIDDLE
		treadWater(world, racer, {
			waterline: WATERLINE,
			left: left ? ARENA_LEFT + SWIM_IN : STACK_MIDDLE + foot,
			right: left ? STACK_MIDDLE - foot : ARENA_LEFT + VIEW_WIDTH - SWIM_IN,
			splash: (x) => splash(x),
			// Diving: no deeper than still shows, at the bottom of the screen.
			bottom: VIEW_HEIGHT,
		})
	}

	// --- Puffy ---------------------------------------------------------------------

	const puffy = show.puffy
	/** Who's been told to hop on, by racer id: once each. */
	const hinted = new Set<string>()
	/** When each last hopped off him, by racer id, by the race's ticks. */
	const hoppedOff = new Map<string, number>()
	/** Up held last tick, by whoever's riding him: hopping off's a fresh press. */
	let riderUp = true
	/** When he next looks through his telescope, on his own. */
	let nextLook = PUFFY_LOOK_EVERY
	const riderOf = () => racers[puffy.rider]
	/** How far he can go, either way, on his side: the stack's foot, as far out as it still goes, and the screen's edge. */
	function puffyRange(side: number) {
		const foot = STACK_MIDDLE + side * (stack.half + 16 + PUFFY_FOOT_ROOM)
		const edge =
			side < 0 ? ARENA_LEFT + PUFFY_ROOM : ARENA_LEFT + VIEW_WIDTH - PUFFY_ROOM
		return side < 0 ? [edge, foot] : [foot, edge]
	}
	/**
	 * Where he stops for someone in the Sea at `x`, and which way he faces
	 * there: his seat as near under them as he can get it, between `from`
	 * and `to`. Facing as he is, if that's as near.
	 */
	function parkFor(x: number, from: number, to: number) {
		let best = { to: x, facing: puffy.facing, miss: Number.POSITIVE_INFINITY }
		for (const facing of [puffy.facing, -puffy.facing as -1 | 1]) {
			const middle = Math.max(from, Math.min(to, x + facing * PUFFY_SEAT_BACK))
			const miss = Math.abs(middle - facing * PUFFY_SEAT_BACK - x)
			if (miss < best.miss - 0.5) best = { to: middle, facing, miss }
		}
		return best
	}
	/** Anyone in the Sea he'd go to: not a bot, not riding, not long off him. */
	const wanting = () =>
		racers.filter(
			(r, i) =>
				!r.bot &&
				inSea(r) &&
				i !== puffy.rider &&
				!clawOf(r).grabbedBy &&
				now() - (hoppedOff.get(r.id) ?? -999) > PUFFY_REMOUNT * 3,
		)
	/** A tick of Puffy: ridden, steered; or on his own, off to whoever's in the Sea, or about. */
	function stepPuffy() {
		const t = now()
		if (puffy.underSince >= 0) {
			// Swimming round under the stack: moved round, out of sight, and up.
			const under = t - puffy.underSince
			if (under === PUFFY_UNDER_TICKS - PUFFY_RISES) {
				const side = -puffy.side as -1 | 1
				const [from, to] = puffyRange(side)
				const near = wanting().find(
					(r) => Math.sign(r.body.x - STACK_MIDDLE) === side,
				)
				puffy.side = side
				puffy.facing = side < 0 ? 1 : -1
				const park = near && parkFor(near.body.x, from, to)
				puffy.x = park ? park.to : (from + to) / 2
				if (park) puffy.facing = park.facing
				puffy.to = puffy.x
				puffy.vx = 0
			}
			if (under >= PUFFY_UNDER_TICKS) {
				puffy.underSince = -1
				splash(puffy.x, 0.6)
			}
			return
		}
		const [from, to] = puffyRange(puffy.side)
		const rider = riderOf()
		let target = 0
		if (rider) {
			// Ridden: as they steer him.
			const held = rider.controls()
			const way = Number(held.right) - Number(held.left)
			target = way * PUFFY_RIDDEN
			if (way) puffy.facing = way > 0 ? 1 : -1
			puffy.lookingSince = -1
		} else if (puffy.lookingSince >= 0) {
			// Looking through his telescope, stopped.
			if (t - puffy.lookingSince >= PUFFY_LOOK_TICKS) {
				puffy.lookingSince = -1
				nextLook = t + PUFFY_LOOK_EVERY + Math.floor(Math.random() * 300)
			}
		} else {
			const want = wanting()
			const near = want
				.filter((r) => Math.sign(r.body.x - STACK_MIDDLE) === puffy.side)
				.sort(
					(a, b) => Math.abs(a.body.x - puffy.x) - Math.abs(b.body.x - puffy.x),
				)[0]
			if (near) {
				// Off to them, stopping with his seat under them, turned round
				// for it if need be: a hop up, and they're on.
				const park = parkFor(near.body.x, from, to)
				puffy.to = park.to
				if (Math.abs(puffy.to - puffy.x) < 3) {
					puffy.facing = park.facing
					if (!hinted.has(near.id)) {
						hinted.add(near.id)
						say('Hop on!', near.body.x, WATERLINE - 80)
					}
				}
			} else if (want.length && !world.order()) {
				// Nobody this side, but somebody the other: under, and round.
				puffy.underSince = t
				splash(puffy.x, 0.6)
				return
			} else if (t >= nextLook) {
				puffy.lookingSince = t
			} else if (Math.abs(puffy.to - puffy.x) < 4)
				puffy.to = from + Math.random() * (to - from)
			const off = puffy.to - puffy.x
			target =
				Math.abs(off) < 3
					? 0
					: Math.sign(off) * Math.min(PUFFY_PADDLE, Math.abs(off) / 12)
			if (Math.abs(off) >= 3) puffy.facing = off > 0 ? 1 : -1
		}
		puffy.vx += (target - puffy.vx) * PUFFY_GRIP
		puffy.x = Math.max(from, Math.min(to, puffy.x + puffy.vx))
		if (puffy.x <= from || puffy.x >= to) puffy.vx = 0
	}
	/** Whether `racer`, coming down, lands on his back this tick. */
	function landsOnPuffy(racer: Racer, i: number) {
		const b = racer.body
		if (
			racer.bot ||
			puffy.rider >= 0 ||
			puffy.underSince >= 0 ||
			b.grounded ||
			b.vy <= 0 ||
			clawOf(racer).grabbedBy ||
			now() - (hoppedOff.get(racer.id) ?? -999) < PUFFY_REMOUNT
		)
			return false
		const seat = WATERLINE - PUFFY_BACK + puffyBob(world.ticks())
		return (
			lastFeet[i] <= seat + 2 &&
			b.feetY >= seat - 2 &&
			Math.abs(b.x - puffySeatX(puffy)) <= PUFFY_REACH
		)
	}
	/** Up on his back: out, if they weren't already, and riding. */
	function mount(racer: Racer, i: number) {
		const c = clawOf(racer)
		if (!inSea(racer)) {
			c.inSeaAt = now()
			racer.out ??= 'fallen'
		}
		puffy.rider = i
		puffy.lookingSince = -1
		riderUp = true
		show.rode.add(racer.id)
		say('Puffy!', racer.body.x, WATERLINE - 90)
		play('cheer')
		ride(racer)
	}
	/** On his back, a tick: sat there, going where he goes; up, a fresh press, and off. */
	function ride(racer: Racer) {
		const b = racer.body
		const up = racer.controls().up
		if (up && !riderUp) {
			puffy.rider = -1
			hoppedOff.set(racer.id, now())
			b.ducking = false
			hopOff(world, racer, -puffy.facing * 1.4 + puffy.vx)
			return
		}
		riderUp = up
		seatRider(world, racer, puffy)
	}

	/** Where places are shared: on top, by how many crabs they've knocked off; in the Sea, by how long they lasted. */
	function placeOf(racer: Racer) {
		const top = racers.filter((r) => !inSea(r))
		const c = clawOf(racer)
		if (!inSea(racer))
			return 1 + top.filter((r) => clawOf(r).bonks > c.bonks).length
		return (
			1 +
			top.length +
			racers.filter((r) => inSea(r) && clawOf(r).inSeaAt > c.inSeaAt).length
		)
	}

	/** On their way down off the edge, or up in a claw: not in the Sea yet, not safe either. */
	const pending = (racer: Racer) =>
		!inSea(racer) &&
		(!!clawOf(racer).grabbedBy ||
			(!racer.body.grounded && terrain.inGap(racer.body.x)))

	/** Over: one left on top (or none, on your own), or time's up; not with anyone still on their way down. */
	function decide() {
		if (world.order()) return
		if (racers.some(pending)) return
		const on = onTop().length
		const over = ticksLeft() <= 0 || on === 0 || (!solo && on <= 1)
		if (!over) return
		const order = [...racers].sort((a, b) => placeOf(a) - placeOf(b))
		world.setOrder(order)
		world.decidedAt = world.ticks()
		overAt = now()
		const winner = order[0]
		const shared = order.filter((r) => placeOf(r) === 1).length > 1
		world.popup(
			solo
				? inSea(winner)
					? `Lasted ${clock(clawOf(winner).inSeaAt, 'down')}`
					: 'Survived the minute!'
				: shared
					? 'Draw!'
					: `${winner.runner.name} wins!`,
			winner.body.x,
			winner.body.feetY - 120,
		)
		play('finished')
	}

	// --- What he does next ---------------------------------------------------------

	let nextId = 1
	let nextAt = FIRST_MOVE
	let taught = 0
	let lastSlamAt = -1
	let lastArmyAt = -9999
	let lastPrey = -1
	let lastSweepSide: -1 | 1 = Math.random() < 0.5 ? -1 : 1
	const pickOf = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]

	/** Which claws are busy just now. */
	const busy = () => new Set(show.moves.flatMap(clawsUsed))
	/** Someone on top, picked at random, not `not` if there's anyone else. */
	function somebody(not = -1) {
		const all = onTop().map((r) => racers.indexOf(r))
		const others = all.filter((i) => i !== not)
		return (others.length ? others : all).length
			? pickOf(others.length ? others : all)
			: -1
	}
	/** The next slice, from the outside in, that no slam's knocking off yet. */
	const nextSlice = () => {
		for (let i = SLICES - 1; i >= 0; i--) if (show.wobble[i] < 0) return i
		return -1
	}

	/** A `kind` of Move begun at `t`, if there's a claw free for it; undefined if not. */
	function begin(kind: MoveKind, t: number): Move | undefined {
		const d = rampAt(t)
		const free = [-1, 1].filter((s) => !busy().has(s)) as (-1 | 1)[]
		const m: Move = {
			id: nextId++,
			kind,
			side: 1,
			at: t,
			aim: 0,
			speed: 0,
			x: 0,
			follow: 0,
			lock: 0,
			prey: -1,
			got: -1,
			dropX: 0,
			slice: -1,
		}
		const nearer = (x: number): -1 | 1 => (x < STACK_MIDDLE ? -1 : 1)
		/** The claw on `side`, or the other if that's busy. */
		const claw = (side: -1 | 1) =>
			free.includes(side) ? side : free.length ? free[0] : undefined
		switch (kind) {
			case 'sweep':
			case 'duck': {
				const side = claw(lastSweepSide === -1 ? 1 : -1)
				if (side === undefined) return undefined
				lastSweepSide = side
				m.side = side
				m.x = STACK_MIDDLE + side * (stack.half + SWEEP_OUT)
				m.aim = Math.round(kind === 'duck' ? lerp(100, 50, d) : lerp(90, 42, d))
				m.speed = kind === 'duck' ? lerp(4.6, 7.5, d) : lerp(5, 9, d)
				break
			}
			case 'clap':
				if (free.length < 2) return undefined
				m.x = stack.half + SWEEP_OUT
				m.aim = Math.round(lerp(80, 48, d))
				m.speed = lerp(4.5, 7, d)
				break
			case 'slam': {
				const prey = somebody()
				if (prey < 0 || !free.length) return undefined
				const reach = stack.half - 40
				const x =
					racers[prey].body.x + (Math.random() - 0.5) * 60 - STACK_MIDDLE
				m.x = STACK_MIDDLE + Math.max(-reach, Math.min(reach, x))
				const side = claw(nearer(m.x))
				if (side === undefined) return undefined
				m.side = side
				m.aim = Math.max(WOBBLE_TICKS, Math.round(lerp(80, 50, d)))
				m.slice = nextSlice()
				// The slice it'll knock off, shaking from when it's raised.
				if (m.slice >= 0) show.wobble[m.slice] = t + RISE + 10
				lastSlamAt = t
				break
			}
			case 'grab': {
				const prey = somebody(lastPrey)
				if (prey < 0) return undefined
				const side = claw(nearer(racers[prey].body.x))
				if (side === undefined) return undefined
				m.side = side
				m.prey = prey
				lastPrey = prey
				m.x = racers[prey].body.x
				m.follow = Math.round(lerp(110, 70, d))
				m.lock = Math.round(lerp(34, 22, d))
				m.speed = lerp(2.2, 3.6, d)
				break
			}
			case 'army': {
				if (show.moves.some((o) => o.kind === 'army')) return undefined
				m.follow = Math.round(lerp(330, 420, d))
				lastArmyAt = t
				const count = Math.min(10, 2 + racers.length + Math.round(2 * d))
				const tick = world.ticks()
				for (let k = 0; k < count; k++) {
					const side = k % 2 ? 1 : -1
					show.crabs.push({
						id: nextId++,
						x: STACK_MIDDLE + side * (stack.half + 6),
						// Deeper ones get to the top later.
						y: WATERLINE + 30 + Math.floor(k / 2) * 22 + Math.random() * 10,
						vx: 0,
						vy: 0,
						stage: 'climb',
						since: tick,
						facing: -side,
						until: t + ARMY_CALL + m.follow,
					})
				}
				play('beastRoar')
				break
			}
		}
		show.moves.push(m)
		return m
	}

	/** What he does next, if it's time, and there's a claw free for it. */
	function schedule() {
		const t = now()
		if (t < nextAt) return
		const d = rampAt(t)
		const overlap = t >= OVERLAP_FROM
		// At first, one at a time.
		if (!overlap && show.moves.length) return
		let kind: MoveKind
		if (taught < FIRST_MOVES.length) kind = FIRST_MOVES[taught]
		else if (
			nextSlice() >= 0 &&
			t - lastSlamAt >= lerp(SLAM_EVERY[0], SLAM_EVERY[1], d)
		)
			kind = 'slam'
		else {
			const weights: [MoveKind, number][] = [
				['sweep', 3],
				['duck', 2],
				['grab', 2],
				['clap', d > 0.6 ? 1.5 : 0.5],
				['slam', 1],
				['army', t - lastArmyAt > Math.round(14_000 / TICK_MS) ? 1.2 : 0],
			]
			let roll = Math.random() * weights.reduce((a, [, w]) => a + w, 0)
			kind = weights[0][0]
			for (const [k, w] of weights) {
				roll -= w
				if (roll < 0) {
					kind = k
					break
				}
			}
		}
		const m = begin(kind, t)
		if (!m) return
		if (taught < FIRST_MOVES.length) taught++
		const length = m.kind === 'army' ? ARMY_CALL + m.follow : lengthOf(m)
		nextAt = overlap
			? t + Math.round(length * lerp(0.55, 0.4, d)) + 20
			: t + length + Math.round(lerp(80, 40, d))
	}

	// --- His Moves, a tick -------------------------------------------------------

	/** Whether `racer`'s body overlaps a box, `x` either side `half`, from `bottom` up `tall`. */
	function inBox(
		racer: Racer,
		x: number,
		half: number,
		bottom: number,
		tall: number,
	) {
		const b = racer.body
		if (Math.abs(b.x - x) >= half + HITBOX_HALF_WIDTH) return false
		const top = b.feetY - bodyHeight(b)
		return b.feetY > bottom - tall && top < bottom
	}
	/** Who each Move's already hit: once each. */
	const hit = new Map<number, Set<string>>()
	const hitBy = (m: Move) => {
		let set = hit.get(m.id)
		if (!set) {
			set = new Set()
			hit.set(m.id, set)
		}
		return set
	}
	/** Whether `racer` can be hit just now. */
	const fair = (racer: Racer) =>
		!inSea(racer) && !clawOf(racer).grabbedBy && now() >= clawOf(racer).safeTill

	function stepMove(m: Move, decided: boolean) {
		const t = now()
		const at = stageAt(m, t)
		if (!at) return
		const d = rampAt(m.at)
		const { stage, since } = at
		// A sweep: anyone it runs into, knocked flying the way it's going.
		if (
			(m.kind === 'sweep' || m.kind === 'duck' || m.kind === 'clap') &&
			stage === 'go'
		) {
			if (since === 0) play('whoosh')
			const got = hitBy(m)
			for (const claw of clawsAt(m, t)) {
				const way = claw.facing
				for (const racer of onTop()) {
					if (decided || got.has(racer.id) || !fair(racer)) continue
					if (
						!inBox(
							racer,
							claw.x + way * SWEEP_AHEAD,
							SWEEP_HALF,
							claw.y,
							SWEEP_TALL,
						)
					)
						continue
					got.add(racer.id)
					knock(
						racer,
						way * lerp(SWEEP_KNOCK[0], SWEEP_KNOCK[1], d),
						SWEEP_UP,
						'Whack!',
					)
					play('smash')
				}
			}
		}
		if (m.kind === 'clap' && stage === 'clang' && since === 0) play('clash')
		if (m.kind === 'slam' && stage === 'aim' && since === 0 && m.slice >= 0)
			play('groan')
		// A slam, coming down: under it, flying; near it, bounced; and a
		// slice off either edge.
		if (m.kind === 'slam' && stage === 'hold' && since === 0) {
			play('pound')
			splash(m.x, 0)
			for (const racer of onTop()) {
				if (decided || !fair(racer)) continue
				const b = racer.body
				const dx = b.x - m.x
				const away = Math.sign(dx) || (Math.random() < 0.5 ? -1 : 1)
				if (Math.abs(dx) < SLAM_HALF + HITBOX_HALF_WIDTH) {
					knock(racer, away * SQUASH_KNOCK, SQUASH_UP, 'Squashed!')
					continue
				}
				if (Math.abs(dx) < SHOCK_REACH && b.grounded) {
					const share = 1 - Math.abs(dx) / SHOCK_REACH
					knock(
						racer,
						away * SHOCK_KNOCK * (0.5 + share),
						SHOCK_UP * (0.6 + 0.4 * share),
						'',
					)
				}
			}
			if (m.slice >= 0) {
				show.fell[m.slice] = t
				stack.half = halfWith(fallen())
				play('rubble')
			}
		}
		// A grab: following its prey; then snapping shut on whoever's under it.
		if (m.kind === 'grab') {
			if (stage === 'follow' || stage === 'rise') {
				const prey = racers[m.prey]
				if (prey && !inSea(prey) && !clawOf(prey).grabbedBy) {
					const dx = prey.body.x - m.x
					const most = stage === 'rise' ? m.speed * 2 : m.speed
					m.x += Math.max(-most, Math.min(most, dx))
				}
				m.x = Math.max(
					STACK_MIDDLE - stack.half,
					Math.min(STACK_MIDDLE + stack.half, m.x),
				)
			}
			if (stage === 'lock' && since === 0) play('pinch')
			if (stage === 'snap' && since === 0) {
				play('pinch')
				let caught: Racer | undefined
				let nearest = Number.POSITIVE_INFINITY
				for (const racer of onTop()) {
					if (decided || !fair(racer)) continue
					const b = racer.body
					const dx = Math.abs(b.x - m.x)
					if (dx >= GRAB_HALF + HITBOX_HALF_WIDTH) continue
					if (b.feetY < STACK_TOP - 130) continue
					if (dx < nearest) {
						nearest = dx
						caught = racer
					}
				}
				if (caught) {
					m.got = racers.indexOf(caught)
					const out = Math.sign(m.x - STACK_MIDDLE) || m.side
					m.dropX = Math.max(
						ARENA_LEFT + 40,
						Math.min(
							ARENA_LEFT + VIEW_WIDTH - 40,
							STACK_MIDDLE + out * (stack.half + DROP_OUT),
						),
					)
					clawOf(caught).grabbedBy = m
					say('Got you!', caught.body.x, caught.body.feetY - 90)
					play('scooped')
				} else {
					say('Missed!', m.x, STACK_TOP - 80)
					play('stomp')
				}
			}
			if (m.got >= 0) {
				const racer = racers[m.got]
				const c = clawOf(racer)
				if (c.grabbedBy === m) {
					const b = racer.body
					const [claw] = clawsAt(m, t)
					if (stage === 'drop' && since === 0) {
						// Let go of, over the Sea: down they go.
						c.grabbedBy = undefined
						b.held = 0
						b.vx = Math.sign(m.dropX - STACK_MIDDLE) * 1.5
						b.vy = 1
						b.grounded = false
						b.standStill = undefined
						play('whoosh')
					} else if (claw) {
						// Held in it, dangling.
						b.held = 2
						b.x = claw.x
						b.feetY = claw.y + 18
						b.vx = 0
						b.vy = 0
						b.grounded = false
						b.ducking = false
						b.standStill = true
					}
				}
			}
		}
	}

	/** His army's crabs, a tick: climbing, scuttling about, leaving, falling, flung. */
	function stepCrabs(decided: boolean) {
		const t = now()
		const tick = world.ticks()
		const half = stack.half
		for (const crab of [...show.crabs]) {
			const side = Math.sign(crab.x - STACK_MIDDLE) || 1
			switch (crab.stage) {
				case 'climb':
					// Up the cliff, from under the Sea, as soon as he's roared.
					crab.x = STACK_MIDDLE + side * (half + 6)
					crab.y -= CLIMB_SPEED
					if (crab.y <= STACK_TOP) {
						crab.y = STACK_TOP
						crab.x = STACK_MIDDLE + side * (half - 18)
						crab.stage = 'walk'
						crab.since = tick
						crab.vx = -side * (1.2 + Math.random() * 1.2)
						crab.facing = Math.sign(crab.vx)
					}
					break
				case 'walk':
					if (t >= crab.until || decided) {
						crab.stage = 'leave'
						crab.since = tick
						crab.vx = side * 2.6
						crab.facing = side
						break
					}
					crab.x += crab.vx
					// Turned back at the edge; now and then, of its own accord.
					if (Math.abs(crab.x - STACK_MIDDLE) > half - 16) {
						crab.vx = -side * Math.abs(crab.vx)
						crab.x = STACK_MIDDLE + side * (half - 16)
					} else if (Math.random() < 1 / 80) crab.vx = -crab.vx
					crab.facing = Math.sign(crab.vx) || crab.facing
					break
				case 'leave':
					crab.x += crab.vx
					if (Math.abs(crab.x - STACK_MIDDLE) > half + 4) {
						crab.stage = 'fall'
						crab.since = tick
						crab.vy = 0
					}
					break
				case 'fall':
				case 'flung':
					crab.vy += GRAVITY
					crab.x += crab.vx
					crab.y += crab.vy
					if (crab.y > WATERLINE + 10) {
						splash(crab.x, 0.5)
						show.crabs.splice(show.crabs.indexOf(crab), 1)
					}
					break
			}
		}
		if (decided) return
		// Everyone and the crabs: bounced on, knocked off; walked into, snipped.
		racers.forEach((racer, i) => {
			if (!onTop().includes(racer)) return
			const b = racer.body
			const c = clawOf(racer)
			for (const crab of show.crabs) {
				if (crab.stage !== 'walk' && crab.stage !== 'leave') continue
				const dx = b.x - crab.x
				if (Math.abs(dx) >= HITBOX_HALF_WIDTH + CRAB_HALF) continue
				const top = crab.y - CRAB_TALL
				if (b.vy > 0 && lastFeet[i] <= top + 4 && b.feetY >= top - 2) {
					// Bonk: off it goes, flipped, flung out into the Sea.
					b.feetY = top
					b.vy = -(racer.controls().up ? STOMP_BOUNCE_HELD : STOMP_BOUNCE)
					b.jumping = false
					b.grounded = false
					crab.stage = 'flung'
					crab.since = tick
					crab.vx = (Math.sign(crab.x - STACK_MIDDLE) || 1) * 6
					crab.vy = -8
					c.bonks++
					say('Bonk!', crab.x, crab.y - 50)
					play('stomp')
					continue
				}
				if (b.grounded && b.feetY > top && t >= c.snipTill && t >= c.safeTill) {
					// Snip! Shoved away from it.
					c.snipTill = t + SNIP_EVERY
					const away = Math.sign(dx) || -crab.facing
					c.knock = away * SNIP_SHOVE
					c.knockedTill = t + 10
					b.vx = c.knock
					b.vy = -2.5
					b.grounded = false
					b.stumble = Math.max(b.stumble, 12)
					say('Snip!', b.x, b.feetY - 80)
					play('pinch')
				}
			}
		})
	}

	/** One tick of `racer`, on top or knocked flying or falling. */
	function stepRacer(racer: Racer) {
		const b = racer.body
		const c = clawOf(racer)
		const t = now()
		if (c.grabbedBy) return
		// Off the edge, going down: no getting back on. Kept out past it, as
		// the engine would land them again on the top if they turned back.
		if (!b.grounded && terrain.inGap(b.x) && b.feetY > STACK_TOP + 0.5) {
			const side = Math.sign(b.x - STACK_MIDDLE) || 1
			const out = stack.half - EDGE_GIVE + 2
			if (Math.abs(b.x - STACK_MIDDLE) < out) b.x = STACK_MIDDLE + side * out
			if (b.vx * side < 0) b.vx = 0
		}
		// Knocked: going the way they were knocked, whatever's held; sliding
		// to a stop, once they're down.
		if (t < c.knockedTill) {
			if (b.grounded) c.knock *= KNOCK_SLIDE
			b.vx = c.knock
		}
	}

	// --- Bots ----------------------------------------------------------------------

	/** Whether each bot's noticed each Move coming, decided once: they miss some, more of the quick ones. */
	const notices = new Map<string, boolean>()
	const noticed = (racer: Racer, m: Move) => {
		const key = `${racer.id}:${m.id}`
		if (!notices.has(key))
			notices.set(key, Math.random() < lerp(0.85, 0.65, rampAt(m.at)))
		return notices.get(key)
	}
	/** Where each bot's wandering to, and till when. */
	const wander = new Map<string, { x: number; until: number }>()

	function bot(racer: Racer): Controls {
		if (inSea(racer)) return waterBot(world, racer)
		if (world.order() || clawOf(racer).grabbedBy) return IDLE
		const b = racer.body
		const t = now()
		// Where it's safe to stand: in from the edge, and off any slice that's wobbling.
		const wobbling = show.wobble.filter(
			(w, i) => w >= 0 && show.fell[i] < 0,
		).length
		const army = show.crabs.some((crab) => crab.stage === 'walk')
		const safe = halfWith(fallen() + wobbling) - (army ? 70 : 34)
		const run = (to: number): Controls => {
			const target = Math.max(
				STACK_MIDDLE - safe,
				Math.min(STACK_MIDDLE + safe, to),
			)
			if (Math.abs(target - b.x) < 8) return { ...IDLE }
			return { ...IDLE, left: target < b.x, right: target > b.x }
		}
		/** Away from `x`, but not off the edge: past it the other way, if that's nearer the middle. */
		const away = (x: number, by: number) => {
			const way = Math.sign(b.x - x) || (x > STACK_MIDDLE ? -1 : 1)
			const there = x + way * by
			if (Math.abs(there - STACK_MIDDLE) > safe) return run(x - way * by)
			return run(there)
		}

		let held: Controls | undefined
		for (const m of show.moves) {
			const at = stageAt(m, t)
			if (!at || !noticed(racer, m)) continue
			const { stage, since, ticks } = at
			if (m.kind === 'grab' && m.prey === racers.indexOf(racer)) {
				if (
					stage === 'rise' ||
					stage === 'follow' ||
					stage === 'lock' ||
					stage === 'plunge'
				)
					held = away(m.x, 140)
			} else if (
				m.kind === 'grab' &&
				(stage === 'lock' || stage === 'plunge')
			) {
				if (Math.abs(b.x - m.x) < GRAB_HALF + 40) held = away(m.x, 100)
			}
			if (m.kind === 'slam' && (stage === 'aim' || stage === 'fall')) {
				const dx = Math.abs(b.x - m.x)
				if (dx < SLAM_HALF + 50) held = away(m.x, SLAM_HALF + 90)
				// Just as it lands, near it: up off the ground, out of the shake.
				else if (dx < SHOCK_REACH && (stage === 'fall' || ticks - since < 6))
					held = { ...IDLE, up: true }
			}
			if (
				(m.kind === 'sweep' || m.kind === 'duck' || m.kind === 'clap') &&
				stage === 'go'
			) {
				for (const claw of clawsAt(m, t)) {
					const ahead = (b.x - claw.x) * claw.facing
					const reach = SWEEP_HALF + HITBOX_HALF_WIDTH + 4
					const soon = m.kind === 'duck' ? 26 : 9
					if (ahead > -reach && ahead < reach + m.speed * soon)
						held =
							m.kind === 'duck'
								? { ...IDLE, down: true }
								: { ...IDLE, up: true }
				}
			}
			if ((m.kind === 'sweep' || m.kind === 'duck') && stage === 'aim' && !held)
				// Waiting for it, not walking off.
				held = { ...IDLE }
		}
		if (held) return held

		// Crabs: hopping one coming at it, over it or onto it; keeping
		// clear of the rest.
		for (const crab of show.crabs) {
			if (crab.stage !== 'walk') continue
			const dx = crab.x - b.x
			const coming = Math.sign(crab.vx) === -Math.sign(dx) || Math.abs(dx) < 20
			if (Math.abs(dx) < 54 && coming && b.grounded)
				return { ...IDLE, up: true, left: dx < 0, right: dx > 0 }
			if (Math.abs(dx) < 70) return away(crab.x, 90)
		}

		// Otherwise wandering a little, and back in from the edge.
		let w = wander.get(racer.id)
		if (!w || t >= w.until || Math.abs(w.x - STACK_MIDDLE) > safe) {
			w = {
				x: STACK_MIDDLE + (Math.random() * 2 - 1) * Math.max(20, safe - 20),
				until: t + 60 + Math.floor(Math.random() * 90),
			}
			wander.set(racer.id, w)
		}
		return run(w.x)
	}

	return {
		id: 'mr-claws',
		ticksLeft,
		// On top: down over the Crab Hat's crab, not over the room its picture
		// keeps for poses this game doesn't use. In the Sea, lying along it,
		// swimming, a lot lower than stood up (or treading water, or
		// hopping): the name comes down to just over them.
		tagRise: (racer) =>
			racers[puffy.rider] === racer
				? -12
				: inSea(racer)
					? 16 - Math.round((racer.body.lie ?? 0) * 120)
					: -32,
		// While it's played, crabs knocked off, or Out; once it's over, how long each lasted on top.
		chip: (racer) => {
			const c = clawOf(racer)
			const ended = endedAt()
			if (ended >= 0) return clock(inSea(racer) ? c.inSeaAt : ended, 'down')
			return inSea(racer) ? 'Out' : String(c.bonks)
		},
		score: (racer) =>
			inSea(racer) ? clawOf(racer).inSeaAt : 1_000_000 + clawOf(racer).bonks,
		placeOf,
		// How long they lasted is in the leaderboard, once it's over.
		timeNote: () => '',
		bot,
		note: (racer) => {
			const c = clawOf(racer)
			if (solo)
				return inSea(racer)
					? `Lasted ${clock(c.inSeaAt, 'down')}`
					: `Survived ${clock(CLAWS_TICKS, 'down')}!`
			const crabs = `${c.bonks} crab${c.bonks === 1 ? '' : 's'} bonked`
			return inSea(racer)
				? `Lasted ${clock(c.inSeaAt, 'down')}, ${crabs}`
				: `Survived, ${crabs}`
		},
		done: (racer) => !!world.order() && !inSea(racer),
		out: inSea,
		// Out, swimming about.
		outMoves: true,
		announce: () => {
			if (world.order()) return undefined
			const t = now()
			if (t < BOSS_RISES + 20) return 'Mr Claws!'
			// What's coming, the newest first.
			for (let i = show.moves.length - 1; i >= 0; i--) {
				const m = show.moves[i]
				const stage = stageAt(m, t)?.stage
				if (m.kind === 'army' && stage === 'call') return 'Crab army!'
				if (
					stage !== 'rise' &&
					stage !== 'aim' &&
					stage !== 'follow' &&
					stage !== 'lock'
				)
					continue
				if (m.kind === 'sweep' || m.kind === 'clap') return 'Jump!'
				if (m.kind === 'duck') return 'Duck!'
				if (m.kind === 'slam') return 'Get clear!'
				if (m.kind === 'grab') return 'Run!'
			}
			return undefined
		},
		step() {
			if (world.phase() !== 'running') return
			const decided = !!world.order()
			const t = now()
			if (!decided) schedule()
			for (const m of show.moves) stepMove(m, decided)
			// Over: gone, back down into the Sea, and its claws back to rest.
			for (const m of [...show.moves]) {
				if (stageAt(m, t + 1)) continue
				if (
					m.kind === 'army' &&
					show.crabs.some((c) => c.stage !== 'fall' && c.stage !== 'flung')
				)
					continue
				for (const side of clawsUsed(m)) show.restFrom[side < 0 ? 0 : 1] = t
				show.moves.splice(show.moves.indexOf(m), 1)
				hit.delete(m.id)
			}
			stepCrabs(decided)
			stepPuffy()
			for (const [i, racer] of racers.entries()) {
				if (puffy.rider === i) {
					ride(racer)
					if (puffy.rider === i) continue
				} else if (landsOnPuffy(racer, i)) {
					mount(racer, i)
					continue
				}
				const b = racer.body
				const under = b.feetY > WATERLINE + 8 && !b.grounded
				if (inSea(racer) || racer.out || under) {
					// Not down out of sight, as down a Gap: in the Sea, floating.
					if (!inSea(racer)) intoSea(racer)
					racer.out ??= 'fallen'
					swim(racer)
					continue
				}
				stepRacer(racer)
				b.celebrating = decided && !inSea(racer)
			}
			racers.forEach((racer, i) => {
				lastFeet[i] = racer.body.feetY
			})
			const tick = world.ticks()
			show.splashes = show.splashes.filter((s) => tick - s.at < SPLASH_TICKS)
			decide()
		},
		frame(): MinigameFrame {
			return {
				claws: racers.map((racer) => {
					const c = clawOf(racer)
					return [c.inSeaAt, c.bonks, c.grabbedBy?.id ?? -1]
				}),
				clawMoves: show.moves.map((m) => [
					m.id,
					MOVE_KINDS.indexOf(m.kind),
					m.side,
					m.at,
					m.aim,
					Math.round(m.speed * 100),
					Math.round(m.x),
					m.follow,
					m.lock,
					m.prey,
					m.got,
					Math.round(m.dropX),
					m.slice,
				]),
				clawCrabs: show.crabs.map((c) => [
					c.id,
					Math.round(c.x),
					Math.round(c.y),
					CRAB_STAGES.indexOf(c.stage),
					c.since,
					c.facing,
				]),
				clawSlices: [...show.wobble, ...show.fell, ...show.restFrom],
				clawSplashes: show.splashes.map((s) => [
					Math.round(s.x),
					s.at,
					Math.round((s.big ?? 1) * 10),
				]),
				clawPuffy: [
					Math.round(puffy.x),
					puffy.facing,
					puffy.side,
					puffy.rider,
					puffy.lookingSince,
					puffy.underSince,
				],
			}
		},
		apply(a, b, share) {
			const slices = a.clawSlices ?? []
			for (let i = 0; i < SLICES; i++) {
				show.wobble[i] = slices[i] ?? -1
				show.fell[i] = slices[SLICES + i] ?? -1
			}
			show.restFrom = [
				slices[SLICES * 2] ?? -999,
				slices[SLICES * 2 + 1] ?? -999,
			]
			stack.half = halfWith(fallen())
			show.moves = (a.clawMoves ?? []).map(
				([
					id,
					kind,
					side,
					at,
					aim,
					speed,
					x,
					follow,
					lock,
					prey,
					got,
					dropX,
					slice,
				]) => {
					// A grab's claw, moving: mixed towards where it'll be.
					const next = b?.clawMoves?.find((n) => n[0] === id)
					return {
						id,
						kind: MOVE_KINDS[kind],
						side: side < 0 ? -1 : 1,
						at,
						aim,
						speed: speed / 100,
						x: next ? lerp(x, next[6], share) : x,
						follow,
						lock,
						prey,
						got,
						dropX,
						slice,
					}
				},
			)
			show.crabs = (a.clawCrabs ?? []).map(
				([id, x, y, stage, since, facing]) => {
					const next = b?.clawCrabs?.find((n) => n[0] === id)
					return {
						id,
						x: next ? lerp(x, next[1], share) : x,
						y: next ? lerp(y, next[2], share) : y,
						vx: 0,
						vy: 0,
						stage: CRAB_STAGES[stage],
						since,
						facing,
						until: 0,
					}
				},
			)
			show.splashes = (a.clawSplashes ?? []).map(([x, at, big]) => ({
				x,
				at,
				big: big / 10,
			}))
			const [x, facing, side, rider, lookingSince, underSince] =
				a.clawPuffy ?? []
			if (x !== undefined) {
				const next = b?.clawPuffy?.[0]
				puffy.x = next !== undefined ? lerp(x, next, share) : x
				puffy.facing = facing < 0 ? -1 : 1
				puffy.side = side < 0 ? -1 : 1
				puffy.rider = rider
				puffy.lookingSince = lookingSince
				puffy.underSince = underSince
			}
			racers.forEach((racer, i) => {
				const c = clawOf(racer)
				const [inSeaAt, bonks, grabbedBy] = a.claws?.[i] ?? []
				c.inSeaAt = inSeaAt ?? -1
				c.bonks = bonks ?? 0
				c.grabbedBy = show.moves.find((m) => m.id === grabbedBy)
				racer.body.celebrating = !!world.order() && !inSea(racer)
				racer.body.hat = { kind: 'crabHat' }
				if (puffy.rider === i) seatRider(world, racer, puffy)
				else if (inSea(racer)) poseInWater(world, racer, WATERLINE)
				else racer.body.standStill = c.grabbedBy ? true : undefined
			})
		},
	}
}
