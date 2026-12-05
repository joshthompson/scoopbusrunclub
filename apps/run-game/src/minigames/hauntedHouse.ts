import batAsset from '@/assets/halloween/bat.png'
import ghost1 from '@/assets/halloween/ghost1.png'
import ghost3 from '@/assets/halloween/ghost3.png'
import { fullMoon } from '../courses/kit/fullMoon'
import { DUCK_HEIGHT, RUNNER_SCALE, START_X, TICK_MS } from '../game/constants'
import type { Body, Racer, World } from '../game/world'
import type { Controls } from '../input'
import { play } from '../sfx'
import { type Arena, arenaCourse, inRandomOrder } from './arena'
import {
	BEAM_REACH,
	CRAWL_END,
	DOORS,
	DOOR_TALL,
	FLOORS,
	G0,
	G2,
	HAUNTS,
	IN_L,
	IN_R,
	KNEE,
	LOOK_DOWN,
	type Lamp,
	MIDDLE,
	PLATFORMS,
	SEEN_LEFT,
	SEEN_WIDTH,
	STAIRS,
	STAIR_A,
	STAIR_B,
	STEPS,
	type Segment,
	TRAP,
	TRAP_DOOR,
	WALLS,
	ZOOM,
	ceilingOver,
	doorSegment,
	flightOf,
	inCrawlspace,
	litBy,
	roofUnder,
	stepAt,
	storeyOf,
	terrain,
} from './hauntedHouseMap'
import {
	IDLE,
	type Minigame,
	type MinigameFrame,
	type MinigameRun,
} from './types'

/**
 * Haunted House: everyone in a miner's helmet, its lamp lit, in a haunted
 * house at night, its front off like a doll's house: the hall and the
 * parlour, the landing and the bedroom over them, and the attic. It's dark
 * but for the lamps, and ghosts come up out of the furniture, more and
 * more of them, floating through walls and floors at whoever's nearest.
 * They can't stand light: shine a lamp on one and it flees down the beam,
 * and kept in it long enough it's gone for good. But a lamp's battery runs
 * down, and batteries turn up, glowing, about the house, to be grabbed.
 * A ghost that gets right up to someone rears up, "Boo!", and a moment
 * later has them, unless they've run or turned their light on it: they're
 * a ghost themselves then, out. Stairs go up, against the back wall; down
 * drops through a floor; and a mirror in the hall throws a beam up the
 * stairwell. Last one left wins; or after two minutes, whoever's left.
 */

/** How long it goes on, at most: two minutes. */
export const HAUNT_TICKS = Math.round(120_000 / TICK_MS)

// --- Lamps and batteries ------------------------------------------------------------

/** How long a full battery lasts, lit: in ticks. */
const BATTERY_TICKS = Math.round(15_000 / TICK_MS)
/** How much a battery picked up puts back, of a full one. */
const BATTERY_GIVES = 0.6
/** Under this much, a lamp flickers, going. */
export const LOW_BATTERY = 0.05
/** Under this much, a lamp's dimmer and shorter, the less there's left, the more so. */
export const DIM_BATTERY = 0.3
/** How bright, and how far its beam reaches, out of full, with nothing left. */
const DIMMEST = 0.2
const SHORTEST = 0.4
/**
 * How often a battery turns up somewhere, to begin with and by the end, in
 * ticks; never more lying about than one, and one for every two still in.
 */
const BATTERY_EVERY_FIRST = 180
const BATTERY_EVERY_LAST = 330
/** How close someone has to get to a battery to pick it up: across, and from its floor. */
const BATTERY_REACH = 26
const BATTERY_FLOOR_REACH = 26
/** Never put down nearer than this to anyone still in, on its floor. */
const BATTERY_CLEAR = 70

/**
 * Where a lamp's lens is, by its wearer: up at the front of their helmet,
 * a little over their forehead. How tall they are, from their picture.
 */
const LAMP_AHEAD = 10
const LAMP_DOWN = 6
const tallOf = (b: Body, racer: Racer) =>
	racer.runner.sprite.height * RUNNER_SCALE * (b.scale ?? 1)
/** How tall they are just now: crouched, much less. */
const heightOf = (b: Body, racer: Racer) =>
	b.ducking ? DUCK_HEIGHT : tallOf(b, racer)

/** Whether a lamp `index`, low, is off this tick, flickering: worked out from the tick, so every screen agrees. */
export function flickering(charge: number, index: number, tick: number) {
	if (charge >= LOW_BATTERY) return false
	const n =
		Math.sin(Math.floor(tick / 4) * 12.9898 + index * 78.233) * 43758.5453
	return n - Math.floor(n) < 0.12 + 0.35 * (1 - charge / LOW_BATTERY)
}

// --- Ghosts -------------------------------------------------------------------------

/**
 * A ghost's stages: `rising` up out of the furniture, harmless yet;
 * `hunting` whoever's nearest; `scared`, fleeing a lamp; `lunging`, reared
 * up at someone, "Boo!", about to get them; and `banished`, kept in the
 * light till it's burst, or got someone and gone.
 */
export const GHOST_STAGES = [
	'rising',
	'hunting',
	'scared',
	'lunging',
	'banished',
] as const
export type GhostStage = (typeof GHOST_STAGES)[number]

export interface Ghost {
	id: number
	/** Its middle. */
	x: number
	y: number
	vx: number
	vy: number
	stage: GhostStage
	/** When it got to its stage, by the race's ticks. */
	since: number
	/** Who it's after, by their place in the racers (-1 nobody). */
	target: number
	facing: 1 | -1
	/** How long it's been in the light, near enough, all told: burst at `BURNS_FOR`. */
	burn: number
	/** When it was last in a lamp's light. */
	litAt: number
	/** Got someone, rather than burst: gone happy. */
	fed?: boolean
	/** Someone who's been got, haunting the rest as this ghost: by their place in the racers. */
	owner?: number
}

/** How long something stirs in the furniture before a ghost's up out of it, and how long it takes to come up. */
export const STIR_TICKS = 110
export const RISE_TICKS = 45
/** How long a ghost takes to burst, kept in the light. */
export const BURNS_FOR = 90
/** How long a burst ghost's puff of mist lasts. */
export const BANISHED_FOR = 40
/** How fast ghosts drift, to begin with and by the end; how fast they flee light. */
const GHOST_SPEED_FIRST = 1.1
const GHOST_SPEED_LAST = 3
const FLEE_SPEED = 3.4
/** How long a ghost keeps fleeing once it's out of the light. */
const SCARED_FOR = 50
/** How near it gets before it rears up at them; how long it rears; how near they have to still be. */
const LUNGE_REACH = 56
export const LUNGE_TICKS = 12
const CATCH_REACH = 60
/** Rearing up at someone, it dashes at them this much faster; and this close, it has them there and then. */
const LUNGE_DASH = 1.8
const GRAB_REACH = 22
/** How much faster monsters come at someone in the dark (their torch dead), or with their back turned. */
const DARK_BOOST = 1.7
const BACK_BOOST = 1.35
/** How long, after missing, before it'll rear up again. */
const LUNGE_AGAIN = 40
/** How close ghosts get to each other before they drift apart. */
const GHOST_APART = 44
/** How many ghosts there are, at most, wanted: one, then another every so often; never more than some. */
const GHOST_EVERY = Math.round(15_000 / TICK_MS)
const STIR_GAP = 120
const FIRST_STIR = 50
/** Never stirring where someone's this close. */
const STIR_CLEAR = 90

// --- Haunting -----------------------------------------------------------------------

/** How fast someone who's been got flies about, haunting; and how long they're gone, banished, before they're back. */
const HAUNTER_SPEED = 3.2
const HAUNTER_GONE = 150
/** How long a haunter stays scared off, out of the light: less than a ghost of the house's. */
const HAUNTER_SCARED_FOR = 24
/** Where a haunter's put while they're banished: off the screen, out of it. */
const BANISHED_X = -2000

// --- Shadows ------------------------------------------------------------------------

/**
 * A shadow's stages: `lurking` on the back wall, only to be seen where a
 * lamp lights it, and still while it is; `peeling` off the wall at someone
 * who's stood still by it; `out`, off it, a figure of black, walking after
 * them; and `sinking` back into the wall.
 */
export const SHADE_STAGES = ['lurking', 'peeling', 'out', 'sinking'] as const
export type ShadeStage = (typeof SHADE_STAGES)[number]
export interface Shade {
	id: number
	x: number
	/** Which storey's wall it's on, and walks. */
	storey: number
	stage: ShadeStage
	since: number
	facing: 1 | -1
	/** Who it's after, by their place in the racers (-1 nobody). */
	target: number
	/** How long it's been lit, off the wall: back into it at `SHADE_BURNS`. */
	burn: number
	litAt: number
	/** When it reached for someone, off the wall (-1 not). */
	lungeAt: number
	/** How long it's been with nobody on its storey. */
	alone: number
}
/** How fast a shadow creeps along the wall, unseen; and walks, off it, and lit. */
const SHADE_CREEP = 1.6
const SHADE_WALK = 3.1
const SHADE_WALK_LIT = 0.7
/** Stood still this long, this near one, and it comes off the wall at you, taking this long to. */
const PEEL_NEAR = 64
const PAUSE_TICKS = 40
export const PEEL_TICKS = 60
/** How long it's off the wall at most; how long lit before it's back in it; how long it takes to sink. */
const SHADE_OUT_FOR = 480
const SHADE_BURNS = 50
export const SINK_TICKS = 40
/** How near it gets before it reaches for them, how long it takes to, and how near they have to still be. */
const SHADE_REACH = 34
export const SHADE_LUNGE = 10
const SHADE_CATCH = 56
/** When the shadows come: the first, the second, and a third with plenty playing. */
export const SHADES_AT = [25, 70, 100].map((s) =>
	Math.round((s * 1000) / TICK_MS),
)
/** Nobody on its storey this long, and it goes looking for someone. */
const SHADE_ALONE = 240

// --- The thing in the attic -----------------------------------------------------------

/**
 * The thing in the attic's stages: `sleeping` till a minute in; `prowling`
 * the attic floor after whoever's up there; `blinded` by a lamp, still;
 * and `lunging`, reared up, about to swipe.
 */
export const BEAST_STAGES = [
	'sleeping',
	'prowling',
	'blinded',
	'lunging',
] as const
export type BeastStage = (typeof BEAST_STAGES)[number]
export interface Beast {
	x: number
	stage: BeastStage
	since: number
	facing: 1 | -1
	litAt: number
}
/** When it wakes. */
export const BEAST_WAKES = Math.round(60_000 / TICK_MS)
/** How fast it prowls; how near it gets before it rears up; how long it rears; how far its swipe reaches, in front. */
const BEAST_SPEED = 1.3
const BEAST_REACH = 70
export const BEAST_LUNGE = 24
const BEAST_CATCH = 86
/** How long it stays blinded once the light's off it. */
const BEAST_BLIND = 50
/** Where on the attic floor it can go. */
export const BEAST_FROM = KNEE + 60
export const BEAST_TO = STAIR_B.top - 40
/** Its head, over its feet, for a lamp to catch its eyes. */
const BEAST_HEAD = 64

/** How long someone has to be on the crawlspace's trap door before it gives, and how long it hangs open. */
const TRAP_GIVES = 30
/** How long someone dropping through it falls before anything can catch them: as ducking through a Platform. */
const DROP_TICKS = 14
const TRAP_OPEN_FOR = 100
/** How likely a battery is to turn up in the crawlspace, rather than out on a floor. */
const CRAWL_BATTERY = 0.15

/** How long what's said across the screen stays up. */
const ANNOUNCED_FOR = 150

// --- Doors --------------------------------------------------------------------------

/** How near someone has to be for a door to open for them, and how long it stays open after. */
const DOOR_NEAR = 50
const DOOR_HOLDS = 100
/** How much of the way a door opens a tick, and shuts. */
const DOOR_OPENS = 0.05
const DOOR_SHUTS = 0.08
/** Opened at least this far, light gets past. */
export const DOOR_LETS_LIGHT = 0.35

// --- Stairs -------------------------------------------------------------------------

/** How far under a step someone's feet can be, going up, to be put on it; and over, coming down. */
const STEP_UP = 14
const STEP_DOWN = 14
/** And how far under one their feet can be, hopping on, for it to catch them: the steep attic stairs rise as fast as a jump does. */
const HOP_UP = 28

// --- The minigame ---------------------------------------------------------------------

const ARENA: Arena = {
	left: SEEN_LEFT,
	cameraY: LOOK_DOWN,
	walls: { left: IN_L + 12, right: IN_R - 12 },
	zoom: ZOOM,
}

export const hauntedHouse: Minigame = {
	id: 'haunted-house',
	name: 'Haunted House',
	tagline: 'Don’t let the ghosts get you',
	blurb:
		'Ghosts float through walls and floors, so watch your back. Jump onto the stairs to climb them. The mirror bounces your light.',
	goals: [
		'Shine your torch at ghosts to scare them',
		'Grab batteries before your torch dies',
		'Last one standing wins',
	],
	// Halloween Town's: a graveyard creep, up to the house on its hill.
	tune: 'halloween-town',
	collectables: [],
	course: {
		...arenaCourse(
			'haunted-house',
			'Haunted House',
			'Keep the ghosts in your light. Last one standing wins!',
			// Under Halloween Town's blood moon, in a storm: the house and the
			// graveyard round it all drawn (see `draw/hauntedHouseGame`).
			{
				palette: {
					'--sky-blue-top': '#0a0617',
					'--sky-blue-bottom': '#41122d',
					'--grass-green': '#2c3427',
					'--grass-dark-green': '#20271c',
					'--grass-darker-green': '#12170f',
					'--dirt-brown': '#5e4938',
					'--dirt-dark-brown': '#413126',
					'--dirt-darker-brown': '#231a12',
					'--hud-ink': '#f3e9ff',
					'--hud-shadow':
						'2px 0 #1b1530, -2px 0 #1b1530, 0 2px #1b1530, 0 -2px #1b1530',
				},
				hills: [
					'brightness(0.28) saturate(0.6) hue-rotate(230deg)',
					'brightness(0.24) saturate(0.6) hue-rotate(260deg)',
					'brightness(0.33) saturate(0.45)',
				],
				// A blood moon, full, glowing; bats and ghosts across the sky.
				sunAsset: fullMoon,
				sunScale: 2,
				sun: 'brightness(0.62) sepia(1) saturate(9) hue-rotate(-42deg) drop-shadow(0 0 10px #ff2a12)',
				clouds: 'brightness(0.3) saturate(0.5)',
				lightning: true,
				skyFlyers: [
					{
						asset: batAsset,
						width: 13,
						height: 9,
						frames: 2,
						scale: 2,
						count: 6,
						seconds: 11,
						bob: 14,
						band: [20, 120],
					},
					...[ghost1, ghost3].map((asset) => ({
						asset,
						width: 32,
						height: 50,
						count: 1,
						seconds: 34,
						bob: 18,
						band: [10, 90] as [number, number],
						opacity: 0.6,
					})),
				],
				far: [],
				near: [],
				horizonTrees: false,
				ground: [],
			},
		),
		terrain,
		platforms: PLATFORMS,
	},
	arena: ARENA,
	start: startHauntedHouse,
}

/** A battery, lying on a floor, glowing: where, and when it turned up. */
export interface Battery {
	id: number
	x: number
	floor: number
	at: number
}
/** Something in the furniture stirring, a ghost on its way up out of it: which (its place in `HAUNTS`), and since when. */
export interface Stir {
	spot: number
	at: number
}

/** What's to be drawn of a game of Haunted House. */
export interface HauntShow {
	ghosts: Ghost[]
	stirs: Stir[]
	batteries: Battery[]
	/** Each racer's battery, by their place in the racers, out of 1. */
	charge: number[]
	/** When each racer was got, by the race's ticks (-1 not). */
	caughtAt: number[]
	/** How far open each door is, out of 1. */
	doors: number[]
	/** When each door last had someone near it. */
	doorNear: number[]
	/** Which way each door swings, away from whoever pushed it open: 1 into the room on its right. */
	doorSide: number[]
	/** The shadows on the walls, and off them. */
	shades: Shade[]
	/** The thing in the attic. */
	beast: Beast
	/** How many each has got, haunting, once they've been got themselves. */
	haunted: number[]
	/** The crawlspace's trap door: when it gave (-1 shut), and how long someone's been on it. */
	trapAt: number
	trapStood: number
}
const shows = new WeakMap<World, HauntShow>()

/** `world`'s game of Haunted House, for drawing, if it's one. */
export const hauntOf = (world: World) => shows.get(world)

/** What stops light, just now: the walls, and each door that's shut. */
export function wallsNow(show: HauntShow): Segment[] {
	const shut = DOORS.filter((_, i) => show.doors[i] < DOOR_LETS_LIGHT).map(
		doorSegment,
	)
	return shut.length ? [...WALLS, ...shut] : WALLS
}

/** Each lamp that's lit just now, by its wearer's place in the racers. */
export function lampsNow(world: World, show: HauntShow) {
	const tick = world.raceTicks()
	const lamps: (Lamp | undefined)[] = world.racers.map((racer, i) => {
		const b = racer.body
		if (show.caughtAt[i] >= 0 || show.charge[i] <= 0) return undefined
		const charge = show.charge[i]
		if (flickering(charge, i, tick)) return undefined
		const lamp = lampOf(racer)
		if (charge >= DIM_BATTERY) return lamp
		// Going: weaker and weaker, the less there's left.
		const left = charge / DIM_BATTERY
		return {
			...lamp,
			bright: DIMMEST + (1 - DIMMEST) * left,
			reach: BEAM_REACH * (SHORTEST + (1 - SHORTEST) * left),
		}
	})
	return lamps
}

/** Where `racer`'s lamp is, and which way it's shining. */
export function lampOf(racer: Racer): Lamp {
	const b = racer.body
	const facing = b.facing < 0 ? -1 : 1
	return {
		x: b.x + facing * LAMP_AHEAD,
		y: b.feetY - heightOf(b, racer) + LAMP_DOWN,
		facing,
	}
}

function startHauntedHouse(world: World): MinigameRun {
	const { racers } = world
	const solo = racers.length === 1
	const show: HauntShow = {
		ghosts: [],
		stirs: [],
		batteries: [],
		charge: racers.map(() => 1),
		caughtAt: racers.map(() => -1),
		doors: DOORS.map(() => 0),
		doorNear: DOORS.map(() => -999),
		doorSide: DOORS.map(() => 1),
		shades: [],
		beast: {
			x: MIDDLE - 80,
			stage: 'sleeping',
			since: 0,
			facing: 1,
			litAt: -999,
		},
		haunted: racers.map(() => 0),
		trapAt: -1,
		trapStood: 0,
	}
	shows.set(world, show)
	let nextId = 1
	let lastStir = -999
	let lastBattery = 0
	/** Whether each was on a flight of stairs last tick, and which: to keep them on it, coming down. */
	const onStairs = racers.map((): number | undefined => undefined)
	/** Whether each has dropped off a flight, and is on their way down to the floor under it. */
	const offStairs = racers.map(() => false)
	/** Whether each has been told their lamp's dead. */
	const toldDead = racers.map(() => false)
	/** How long each has stood still, for a shadow to come off the wall at them. */
	const stillFor = racers.map(() => 0)

	// Everyone on the ground floor, in a miner's helmet, spread out across
	// the hall and the parlour in no particular order, facing in.
	const from = STAIR_A.foot + 40
	const to = IN_R - 50
	inRandomOrder(racers).forEach((racer, i) => {
		const b = racer.body
		const x = from + ((to - from) * (i + 0.5)) / racers.length
		b.x = Math.round(x)
		b.feetY = G0
		b.floor = G0
		b.grounded = true
		b.facing = x < START_X ? 1 : -1
		b.hat = { kind: 'miner' }
		b.lampOff = true
	})

	const indexOf = (racer: Racer) => racers.indexOf(racer)
	const caught = (racer: Racer) => show.caughtAt[indexOf(racer)] >= 0
	const still = () => racers.filter((r) => !caught(r))
	const ticksLeft = () => Math.max(0, HAUNT_TICKS - world.raceTicks())
	const progress = () => Math.min(1, world.raceTicks() / HAUNT_TICKS)
	const middleOf = (racer: Racer) => ({
		x: racer.body.x,
		y: racer.body.feetY - tallOf(racer.body, racer) / 2,
	})
	const faceOf = (racer: Racer) => ({
		x: racer.body.x,
		y: racer.body.feetY - heightOf(racer.body, racer) + 16,
	})
	/** In the dark: their torch dead, or flickering off. */
	const inDark = (racer: Racer) => {
		const i = indexOf(racer)
		return (
			show.charge[i] <= 0 || flickering(show.charge[i], i, world.raceTicks())
		)
	}
	/** How much faster a monster at `x` comes at `racer`: in the dark, or with their back to it. */
	const boldness = (racer: Racer, x: number) =>
		inDark(racer)
			? DARK_BOOST
			: (x - racer.body.x) * racer.body.facing < 0
				? BACK_BOOST
				: 1

	/**
	 * Got: a ghost themselves, rising up where they stood, to haunt the rest;
	 * and whoever got them, if they were haunting, one more to their name.
	 */
	function getCaught(racer: Racer, by?: Ghost) {
		const i = indexOf(racer)
		const now = world.raceTicks()
		// Too late, the night's over; or got already.
		if (show.caughtAt[i] >= 0 || world.order()) return
		show.caughtAt[i] = now
		racer.body.ghost = true
		if (by?.owner !== undefined) show.haunted[by.owner]++
		const face = faceOf(racer)
		show.ghosts.push({
			id: nextId++,
			x: face.x,
			y: face.y,
			vx: 0,
			vy: 0,
			stage: 'rising',
			since: now,
			target: -1,
			facing: racer.body.facing < 0 ? -1 : 1,
			burn: 0,
			litAt: -999,
			owner: i,
		})
		play('boo')
		world.popup(
			`${racer.runner.name}’s a ghost!`,
			racer.body.x,
			racer.body.feetY - 100,
		)
	}

	/** Over: one left (or none, on your own), or time's up. */
	function decide() {
		if (world.order()) return
		const left = still().length
		const over = ticksLeft() <= 0 || left === 0 || (!solo && left <= 1)
		if (!over) return
		const at = (r: Racer) => {
			const t = show.caughtAt[indexOf(r)]
			return t < 0 ? Number.POSITIVE_INFINITY : t
		}
		const order = [...racers].sort((a, b) => at(b) - at(a))
		world.setOrder(order)
		world.decidedAt = world.ticks()
		const winner = order[0]
		world.popup(
			solo
				? caught(winner)
					? 'Ghost!'
					: 'Survived!'
				: left > 1
					? 'Morning! Survivors win!'
					: `${winner.runner.name} wins!`,
			winner.body.x,
			winner.body.feetY - 120,
		)
		play('finished')
		// Every ghost, gone with the dawn.
		for (const g of show.ghosts)
			if (g.stage !== 'banished' && g.owner === undefined) {
				g.stage = 'banished'
				g.since = world.raceTicks()
			}
		show.stirs = []
		for (const shade of show.shades)
			if (shade.stage !== 'lurking') {
				shade.stage = 'sinking'
				shade.since = world.raceTicks()
			}
	}

	/**
	 * Keeping everyone in the house: between its walls, in under the attic's
	 * knee wall, and their heads under the ceiling; and on the stairs, up
	 * them going that way at their foot, and down them, kept on.
	 */
	function keepIn(racer: Racer, i: number) {
		const b = racer.body
		const tall = heightOf(b, racer)
		// Dropped off a flight, crouching on it: right on down to the floor
		// under it, past any step on the way, till they're on their feet.
		if (b.dropping > 0 && flightOf(b.droppingFrom) !== undefined)
			offStairs[i] = true
		if (offStairs[i]) {
			const step = flightOf(b.on) !== undefined ? b.on : undefined
			if (b.grounded && step === undefined) offStairs[i] = false
			else if (step !== undefined) {
				b.on = undefined
				b.grounded = false
				b.dropping = DROP_TICKS
				b.droppingFrom = step
			}
		}
		// On the stairs: going up from the foot, or on, a step at a time.
		let on: number | undefined
		if (!(b.dropping > 0) && !offStairs[i]) {
			for (const [n, s] of STAIRS.entries()) {
				const step = stepAt(n, b.x)
				if (!step) continue
				const under = b.feetY - step.top
				// Kept on a flight once they're on it, a step at a time, up or down,
				// unless they've jumped off it: got onto it by hopping on, or
				// stepping off the floor at its top; never walked onto from its
				// foot, so its foot's no trap.
				const was = onStairs[i] === n
				// Hopped on: in the air, their feet passing a step, going up or
				// coming down (the attic's stairs are steeper than a jump).
				const hopped = !was && !b.grounded
				const fits =
					under >= -STEP_DOWN &&
					((was && b.vy >= 0 && under <= STEP_UP) ||
						(hopped && under <= HOP_UP))
				if (!fits) continue
				// Not the floor at the top, from under it: only off the last step.
				if (step.k >= STEPS && !was && under > 0.5) continue
				b.feetY = step.top
				b.floor = step.top
				b.vy = 0
				b.grounded = true
				b.jumping = false
				b.on = step.index
				on = n
				break
			}
		}
		// Stood on a step, the engine's way: on the stairs too.
		if (on === undefined && b.grounded) on = flightOf(b.on)
		onStairs[i] = on
		// Between the walls; in the attic, in from its knee wall, unless
		// they're crouched, through its crawl hole, as far as the crawlspace goes.
		const attic = b.feetY < G2 + 30 && b.feetY > G2 - 40
		const left = !attic ? ARENA.walls.left : b.ducking ? CRAWL_END : KNEE + 12
		if (b.x < left) {
			b.x = left
			b.vx = Math.max(0, b.vx)
		}
		if (b.x > ARENA.walls.right) {
			b.x = ARENA.walls.right
			b.vx = Math.min(0, b.vx)
		}
		// Heads under the ceiling.
		const ceiling = ceilingOver(b.x, b.feetY)
		if (b.feetY - tall < ceiling) {
			b.feetY = ceiling + tall
			if (b.vy < 0) b.vy = 0
			b.jumping = false
		}
	}

	/**
	 * The crawlspace's trap door: stay on it a moment and it gives, creaking,
	 * and down they go into the stairwell; it hangs open a while, dropping
	 * anyone else onto it, and swings shut.
	 */
	function trapDoor() {
		const now = world.raceTicks()
		const on = still().filter((r) => r.body.grounded && r.body.on === TRAP_DOOR)
		if (show.trapAt < 0) {
			show.trapStood = on.length ? show.trapStood + 1 : 0
			if (show.trapStood >= TRAP_GIVES) {
				show.trapAt = now
				play('creak')
			}
			return
		}
		for (const r of on) {
			const b = r.body
			b.on = undefined
			b.grounded = false
			b.vy = 1
			b.dropping = DROP_TICKS
			b.droppingFrom = TRAP_DOOR
			world.popup('Whoa!', b.x, b.feetY - 60)
		}
		if (now - show.trapAt >= TRAP_OPEN_FOR) {
			show.trapAt = -1
			show.trapStood = 0
			play('slam')
		}
	}

	/** The doors: open for anyone near, shut again a while after. */
	function swingDoors() {
		const now = world.raceTicks()
		DOORS.forEach((d, i) => {
			const near = still().find(
				(r) =>
					Math.abs(r.body.x - d.x) < DOOR_NEAR &&
					r.body.feetY > d.floor - DOOR_TALL &&
					r.body.feetY <= d.floor + 4,
			)
			if (near) show.doorNear[i] = now
			const was = show.doors[i]
			if (now - show.doorNear[i] < DOOR_HOLDS) {
				show.doors[i] = Math.min(1, was + DOOR_OPENS)
				// Pushed open, away from whoever's pushing it.
				if (was === 0) {
					if (near) show.doorSide[i] = near.body.x < d.x ? 1 : -1
					play('creak')
				}
			} else if (was > 0) {
				show.doors[i] = Math.max(0, was - DOOR_SHUTS)
				if (show.doors[i] === 0) play('slam')
			}
		})
	}

	/** Lamps running down, batteries picked up, and more put about. */
	function batteries() {
		const now = world.raceTicks()
		racers.forEach((racer, i) => {
			if (show.caughtAt[i] >= 0) return
			const was = show.charge[i]
			show.charge[i] = Math.max(0, was - 1 / BATTERY_TICKS)
			if (show.charge[i] === 0 && !toldDead[i]) {
				toldDead[i] = true
				world.popup('Torch dead!', racer.body.x, racer.body.feetY - 100)
				play('groan')
			}
			const b = racer.body
			const got = show.batteries.find(
				(bat) =>
					Math.abs(bat.x - b.x) < BATTERY_REACH &&
					Math.abs(bat.floor - b.feetY) < BATTERY_FLOOR_REACH,
			)
			if (!got) return
			show.batteries = show.batteries.filter((bat) => bat !== got)
			show.charge[i] = Math.min(1, show.charge[i] + BATTERY_GIVES)
			toldDead[i] = false
			play('battery')
			world.popup('Battery!', b.x, b.feetY - 100)
		})
		const most = Math.max(1, Math.ceil(still().length / 2))
		const every =
			BATTERY_EVERY_FIRST +
			(BATTERY_EVERY_LAST - BATTERY_EVERY_FIRST) * progress()
		if (show.batteries.length >= most || now - lastBattery < every) return
		const wide = FLOORS.map((f) => f.to - f.from)
		const total = wide.reduce((a, b) => a + b, 0)
		// Now and then, in the crawlspace, clear of its trap door.
		if (Math.random() < CRAWL_BATTERY) {
			const x = Math.round(TRAP.to + 8 + Math.random() * (KNEE - TRAP.to - 24))
			if (!show.batteries.some((bat) => bat.floor === G2 && bat.x < KNEE)) {
				show.batteries.push({ id: nextId++, x, floor: G2, at: now })
				lastBattery = now
				return
			}
		}
		for (let tries = 0; tries < 12; tries++) {
			// A storey, the wider the likelier, and somewhere along it.
			let pick = Math.random() * total
			let floor = FLOORS[0]
			for (const [i, f] of FLOORS.entries()) {
				floor = f
				pick -= wide[i]
				if (pick < 0) break
			}
			const x = Math.round(floor.from + Math.random() * (floor.to - floor.from))
			const crowded = still().some(
				(r) =>
					Math.abs(r.body.x - x) < BATTERY_CLEAR &&
					Math.abs(r.body.feetY - floor.y) < 40,
			)
			const onOne = show.batteries.some(
				(bat) => bat.floor === floor.y && Math.abs(bat.x - x) < 60,
			)
			if (crowded || onOne) continue
			show.batteries.push({ id: nextId++, x, floor: floor.y, at: now })
			lastBattery = now
			break
		}
	}

	/** More ghosts the longer it goes on, each stirring in the furniture first. */
	function haunt() {
		const now = world.raceTicks()
		// Up out of the furniture, once it's stirred long enough.
		for (const stir of show.stirs.filter((s) => now - s.at >= STIR_TICKS)) {
			const spot = HAUNTS[stir.spot]
			show.ghosts.push({
				id: nextId++,
				x: spot.x,
				y: spot.y,
				vx: 0,
				vy: -0.6,
				stage: 'rising',
				since: now,
				target: -1,
				facing: spot.x > START_X ? -1 : 1,
				burn: 0,
				litAt: -999,
			})
			play('ghostRise')
		}
		show.stirs = show.stirs.filter((s) => now - s.at < STIR_TICKS)
		show.ghosts = show.ghosts.filter(
			(g) =>
				g.owner !== undefined ||
				g.stage !== 'banished' ||
				now - g.since < BANISHED_FOR,
		)
		if (now < FIRST_STIR || now - lastStir < STIR_GAP) return
		const most = 3 + Math.ceil(racers.length / 2)
		const wanted = Math.min(most, 1 + Math.floor(now / GHOST_EVERY))
		const about =
			show.ghosts.filter((g) => g.stage !== 'banished' && g.owner === undefined)
				.length + show.stirs.length
		if (about >= wanted) return
		const free = HAUNTS.map((_, i) => i).filter(
			(i) =>
				!show.stirs.some((s) => s.spot === i) &&
				!still().some(
					(r) =>
						Math.hypot(
							middleOf(r).x - HAUNTS[i].x,
							middleOf(r).y - HAUNTS[i].y,
						) < STIR_CLEAR,
				),
		)
		if (!free.length) return
		show.stirs.push({
			spot: free[Math.floor(Math.random() * free.length)],
			at: now,
		})
		lastStir = now
	}

	/** Each ghost, a tick: after someone, or fleeing the light, or rearing up at someone. */
	function ghosts() {
		const now = world.raceTicks()
		const walls = wallsNow(show)
		const lamps = lampsNow(world, show)
		const speed =
			GHOST_SPEED_FIRST +
			(GHOST_SPEED_LAST - GHOST_SPEED_FIRST) * progress() ** 1.3
		const live = still()
		for (const g of show.ghosts) {
			if (g.stage === 'banished') {
				g.vx *= 0.9
				g.vy *= 0.9
				// A haunter, back again, up out of the furniture somewhere away from everyone.
				if (
					g.owner !== undefined &&
					now - g.since >= HAUNTER_GONE &&
					!world.order()
				) {
					const spot = farthestHaunt()
					g.x = spot.x
					g.y = spot.y
					g.vx = 0
					g.vy = 0
					g.burn = 0
					g.stage = 'rising'
					g.since = now
					play('ghostRise')
				}
				continue
			}
			// In a lamp's light: which way it's going, there.
			let light: { x: number; y: number } | undefined
			for (const lamp of lamps) {
				if (!lamp) continue
				light = litBy(lamp, g.x, g.y, walls)
				if (light) break
			}
			if (g.stage === 'rising') {
				g.vy = -0.5
				g.vx = 0
				if (now - g.since >= RISE_TICKS) {
					g.stage = 'hunting'
					g.since = now
				}
			} else if (light) {
				g.litAt = now
				g.burn++
				if (g.stage !== 'scared') {
					g.stage = 'scared'
					g.since = now
				}
				g.vx += (light.x * FLEE_SPEED - g.vx) * 0.3
				g.vy += (light.y * FLEE_SPEED - g.vy) * 0.3
				if (g.burn >= BURNS_FOR) {
					g.stage = 'banished'
					g.since = now
					play('poof')
					world.popup('Banished!', g.x, g.y - 50)
					continue
				}
			} else {
				g.burn = Math.max(0, g.burn - 0.5)
				if (g.stage === 'scared') {
					g.vx *= 0.96
					g.vy *= 0.96
					if (
						now - g.litAt >
						(g.owner === undefined ? SCARED_FOR : HAUNTER_SCARED_FOR)
					) {
						g.stage = 'hunting'
						g.since = now
					}
				}
			}
			// Someone haunting: where they steer it, and at whoever it's on.
			if (
				g.owner !== undefined &&
				(g.stage === 'hunting' || g.stage === 'lunging')
			) {
				haunting(g, live, now)
				continue
			}
			// After whoever's nearest, those with no light the more so.
			if (g.stage === 'hunting' || g.stage === 'lunging') {
				if (
					g.target < 0 ||
					show.caughtAt[g.target] >= 0 ||
					(g.stage === 'hunting' && (now + g.id * 7) % 40 === 0)
				) {
					let best = Number.POSITIVE_INFINITY
					g.target = -1
					for (const r of live) {
						const i = indexOf(r)
						const m = middleOf(r)
						const far =
							Math.hypot(m.x - g.x, m.y - g.y) / boldness(r, g.x) ** 2 +
							(show.charge[i] > 0 ? 0 : -40)
						if (far < best) {
							best = far
							g.target = i
						}
					}
				}
				const target = g.target >= 0 ? racers[g.target] : undefined
				if (!target) {
					g.vx *= 0.95
					g.vy *= 0.95
				} else {
					// At their face.
					const m = faceOf(target)
					const dx = m.x - g.x
					const dy = m.y - g.y
					const far = Math.hypot(dx, dy) || 1
					const lunging = g.stage === 'lunging'
					const pace =
						speed * boldness(target, g.x) * (lunging ? LUNGE_DASH : 1)
					const grip = lunging ? 0.3 : 0.05
					g.vx += ((dx / far) * pace - g.vx) * grip
					g.vy += ((dy / far) * pace - g.vy) * grip
					// Right on them: theirs, there and then.
					if (g.stage === 'hunting' && far < GRAB_REACH) {
						getCaught(target, g)
						g.stage = 'banished'
						g.fed = true
						g.since = now
					} else if (
						g.stage === 'hunting' &&
						far < LUNGE_REACH &&
						now - g.since > LUNGE_AGAIN
					) {
						g.stage = 'lunging'
						g.since = now
						play('boo')
					} else if (
						g.stage === 'lunging' &&
						(far < GRAB_REACH || now - g.since >= LUNGE_TICKS)
					) {
						if (far < CATCH_REACH) {
							getCaught(target, g)
							g.stage = 'banished'
							g.fed = true
						} else g.stage = 'hunting'
						g.since = now
					}
				}
			}
		}
		// Drifting apart from each other, and kept in the house.
		const about = show.ghosts.filter(
			(g) => g.stage !== 'banished' && g.owner === undefined,
		)
		for (let i = 0; i < about.length; i++)
			for (let j = i + 1; j < about.length; j++) {
				const a = about[i]
				const b = about[j]
				const dx = b.x - a.x
				const dy = b.y - a.y
				const far = Math.hypot(dx, dy)
				if (far >= GHOST_APART || far === 0) continue
				const push = ((GHOST_APART - far) / GHOST_APART) * 0.4
				a.vx -= (dx / far) * push
				a.vy -= (dy / far) * push
				b.vx += (dx / far) * push
				b.vy += (dy / far) * push
			}
		for (const g of show.ghosts) {
			if (g.stage === 'banished' && g.owner !== undefined) continue
			g.x += g.vx
			g.y += g.vy
			const left = IN_L + 18
			const right = IN_R - 18
			if (g.x < left || g.x > right) {
				g.x = Math.max(left, Math.min(right, g.x))
				g.vx = 0
			}
			const top = roofUnder(g.x) + 24
			const bottom = G0 - 22
			if (g.y < top || g.y > bottom) {
				g.y = Math.max(top, Math.min(bottom, g.y))
				g.vy = 0
			}
			if (Math.abs(g.vx) > 0.3) g.facing = g.vx > 0 ? 1 : -1
		}
		placeHaunters()
	}

	/** The spot in the furniture furthest from anyone still in. */
	function farthestHaunt() {
		let best: (typeof HAUNTS)[number] = HAUNTS[0]
		let bestFar = -1
		for (const spot of HAUNTS) {
			const far = Math.min(
				...still().map((r) =>
					Math.hypot(faceOf(r).x - spot.x, faceOf(r).y - spot.y),
				),
				9999,
			)
			if (far > bestFar) {
				bestFar = far
				best = spot
			}
		}
		return best
	}

	/**
	 * A haunter's ghost, a tick: flown where they steer it, not so fast as
	 * the living run; and right by someone's face, it rears up at them by
	 * itself, "Boo!", and has them unless they get away or light it up.
	 */
	function haunting(g: Ghost, live: Racer[], now: number) {
		const owner = racers[g.owner ?? 0]
		const held = world.order() ? IDLE : owner.controls()
		let wantX = (Number(!!held.right) - Number(!!held.left)) * HAUNTER_SPEED
		let wantY = (Number(!!held.down) - Number(!!held.up)) * HAUNTER_SPEED
		// Reared up: dashing at them, of its own accord.
		const prey = g.stage === 'lunging' ? racers[g.target] : undefined
		if (prey) {
			const face = faceOf(prey)
			const far = Math.hypot(face.x - g.x, face.y - g.y) || 1
			wantX = ((face.x - g.x) / far) * HAUNTER_SPEED * LUNGE_DASH
			wantY = ((face.y - g.y) / far) * HAUNTER_SPEED * LUNGE_DASH
		}
		g.vx += (wantX - g.vx) * (prey ? 0.3 : 0.18)
		g.vy += (wantY - g.vy) * (prey ? 0.3 : 0.18)
		if (g.stage === 'hunting') {
			// Right on someone: theirs, there and then.
			for (const r of live) {
				const face = faceOf(r)
				if (Math.hypot(face.x - g.x, face.y - g.y) < GRAB_REACH) {
					getCaught(r, g)
					return
				}
			}
			if (now - g.since <= LUNGE_AGAIN) return
			let best = LUNGE_REACH
			for (const r of live) {
				const face = faceOf(r)
				const far = Math.hypot(face.x - g.x, face.y - g.y)
				if (far < best) {
					best = far
					g.target = indexOf(r)
				}
			}
			if (best < LUNGE_REACH) {
				g.stage = 'lunging'
				g.since = now
				play('boo')
			}
			return
		}
		const target = g.target >= 0 ? racers[g.target] : undefined
		const face = target && faceOf(target)
		const far = face ? Math.hypot(face.x - g.x, face.y - g.y) : 999
		if (far >= GRAB_REACH && now - g.since < LUNGE_TICKS) return
		if (target && show.caughtAt[g.target] < 0 && far < CATCH_REACH)
			getCaught(target, g)
		g.stage = 'hunting'
		g.since = now
	}

	/** Everyone haunting, their bodies where their ghosts are: gone, banished. */
	function placeHaunters() {
		for (const g of show.ghosts) {
			if (g.owner === undefined) continue
			const racer = racers[g.owner]
			const b = racer.body
			const gone = g.stage === 'banished'
			b.x = gone ? BANISHED_X : g.x
			b.feetY = gone ? G0 : g.y + tallOf(b, racer) - 16
			b.facing = g.facing
			b.vx = 0
			b.vy = 0
			b.grounded = false
			b.jumping = false
			b.on = undefined
			b.held = 2
		}
	}

	/** Whether a point's in any lamp's light. */
	function lit(
		x: number,
		y: number,
		lamps: (Lamp | undefined)[],
		walls: Segment[],
	) {
		return lamps.some((lamp) => lamp && litBy(lamp, x, y, walls))
	}

	/** Each still in, on storey `storey`. */
	const onStorey = (storey: number) =>
		still().filter((r) => storeyOf(r.body.feetY) === storey)

	/** The nearest of `among` to `x`, along. */
	function nearestAlong(among: Racer[], x: number) {
		let best: Racer | undefined
		for (const r of among)
			if (!best || Math.abs(r.body.x - x) < Math.abs(best.body.x - x)) best = r
		return best
	}

	/** The shadows: more as it goes on, each on a wall, creeping, and off it at anyone who stops by one. */
	function shadows() {
		const now = world.raceTicks()
		const walls = wallsNow(show)
		const lamps = lampsNow(world, show)
		const wanted = SHADES_AT.filter(
			(at, n) => now >= at && (n < 2 || racers.length > 4),
		).length
		if (show.shades.length < wanted && !world.order()) {
			const spot = shadeSpot()
			show.shades.push({
				id: nextId++,
				x: spot.x,
				storey: spot.storey,
				stage: 'lurking',
				since: now,
				facing: 1,
				target: -1,
				burn: 0,
				litAt: -999,
				lungeAt: -1,
				alone: 0,
			})
		}
		for (const shade of show.shades) {
			const floor = FLOORS[shade.storey]
			const isLit =
				lit(shade.x, floor.y - 30, lamps, walls) ||
				lit(shade.x, floor.y - 70, lamps, walls)
			if (isLit) shade.litAt = now
			const here = onStorey(shade.storey)
			const target = nearestAlong(here, shade.x)
			shade.target = target ? indexOf(target) : -1
			const toward = target ? Math.sign(target.body.x - shade.x) || 1 : 0
			if (shade.stage === 'lurking') {
				if (world.order()) continue
				shade.alone = here.length ? 0 : shade.alone + 1
				// Nobody about: off along the walls, after someone elsewhere.
				if (shade.alone > SHADE_ALONE) {
					const spot = shadeSpot()
					shade.x = spot.x
					shade.storey = spot.storey
					shade.alone = 0
					continue
				}
				// Seen, it's still. Unseen, it creeps up on them.
				if (!isLit && target && Math.abs(target.body.x - shade.x) > 18) {
					shade.x += toward * SHADE_CREEP * boldness(target, shade.x)
					shade.facing = toward < 0 ? -1 : 1
				}
				// Someone stood still right by it: it comes off the wall at them.
				const paused = here.find(
					(r) =>
						Math.abs(r.body.x - shade.x) < PEEL_NEAR &&
						(stillFor[indexOf(r)] >= PAUSE_TICKS || inDark(r)),
				)
				if (paused) {
					shade.stage = 'peeling'
					shade.since = now
					shade.target = indexOf(paused)
					shade.facing = paused.body.x < shade.x ? -1 : 1
					play('peel')
				}
			} else if (shade.stage === 'peeling') {
				if (now - shade.since >= PEEL_TICKS) {
					shade.stage = 'out'
					shade.since = now
					shade.burn = 0
				}
			} else if (shade.stage === 'out') {
				if (isLit) shade.burn++
				else shade.burn = Math.max(0, shade.burn - 0.3)
				if (
					shade.burn >= SHADE_BURNS ||
					now - shade.since > SHADE_OUT_FOR ||
					!target
				) {
					shade.stage = 'sinking'
					shade.since = now
					shade.lungeAt = -1
					continue
				}
				const dx = target.body.x - shade.x
				if (shade.lungeAt >= 0) {
					// Reaching for them, still coming: the light makes it think better of it.
					shade.x += Math.sign(dx) * Math.min(Math.abs(dx), SHADE_WALK)
					if (isLit) shade.lungeAt = -1
					else if (
						Math.abs(dx) < GRAB_REACH ||
						now - shade.lungeAt >= SHADE_LUNGE
					) {
						if (Math.abs(target.body.x - shade.x) < SHADE_CATCH)
							getCaught(target)
						shade.lungeAt = -1
					}
					continue
				}
				const pace = isLit
					? SHADE_WALK_LIT
					: SHADE_WALK * Math.min(1.4, boldness(target, shade.x))
				shade.x += Math.sign(dx) * Math.min(Math.abs(dx), pace)
				shade.facing = dx < 0 ? -1 : 1
				if (Math.abs(dx) < SHADE_REACH && !isLit) {
					shade.lungeAt = now
					play('boo')
				}
			} else if (now - shade.since >= SINK_TICKS) {
				shade.stage = 'lurking'
				shade.since = now
				shade.burn = 0
			}
			shade.x = Math.max(floor.from, Math.min(floor.to, shade.x))
		}
	}

	/** Somewhere on a wall for a shadow: on the storey of someone still in, away from them. */
	function shadeSpot() {
		const live = still()
		const who = live[Math.floor(Math.random() * live.length)]
		const storey = who ? storeyOf(who.body.feetY) : 0
		const floor = FLOORS[storey]
		let best = floor.from
		let bestFar = -1
		for (let tries = 0; tries < 10; tries++) {
			const x = floor.from + Math.random() * (floor.to - floor.from)
			const far = Math.min(
				...onStorey(storey).map((r) => Math.abs(r.body.x - x)),
				9999,
			)
			if (far > bestFar) {
				bestFar = far
				best = x
			}
		}
		return { x: Math.round(best), storey }
	}

	/** The thing in the attic: asleep, then after whoever's up there, blinded by light. */
	function attic() {
		const now = world.raceTicks()
		const beast = show.beast
		if (beast.stage === 'sleeping') {
			if (now >= BEAST_WAKES && !world.order()) {
				beast.stage = 'prowling'
				beast.since = now
				play('roar')
			}
			return
		}
		if (world.order()) return
		const walls = wallsNow(show)
		const lamps = lampsNow(world, show)
		const isLit =
			lit(beast.x, G2 - BEAST_HEAD, lamps, walls) ||
			lit(beast.x, G2 - 30, lamps, walls)
		if (isLit) beast.litAt = now
		const up = onStorey(2)
		const target = nearestAlong(up, beast.x)
		if (isLit && beast.stage !== 'blinded') {
			beast.stage = 'blinded'
			beast.since = now
			return
		}
		if (beast.stage === 'blinded') {
			if (now - beast.litAt > BEAST_BLIND) {
				beast.stage = 'prowling'
				beast.since = now
			}
			return
		}
		if (beast.stage === 'lunging') {
			if (now - beast.since < BEAST_LUNGE) return
			// Its swipe: anyone in front of it, up here.
			for (const r of up) {
				const ahead = (r.body.x - beast.x) * beast.facing
				if (ahead > -20 && ahead < BEAST_CATCH) getCaught(r)
			}
			beast.stage = 'prowling'
			beast.since = now
			return
		}
		// Prowling: after whoever's up here; nobody, to and fro.
		if (target) {
			const dx = target.body.x - beast.x
			beast.facing = dx < 0 ? -1 : 1
			if (Math.abs(dx) < BEAST_REACH && now - beast.since > 20) {
				beast.stage = 'lunging'
				beast.since = now
				play('roar')
				return
			}
			beast.x +=
				Math.sign(dx) *
				Math.min(Math.abs(dx), BEAST_SPEED * boldness(target, beast.x))
		} else {
			if (beast.x <= BEAST_FROM) beast.facing = 1
			if (beast.x >= BEAST_TO) beast.facing = -1
			beast.x += beast.facing * BEAST_SPEED * 0.5
		}
		beast.x = Math.max(BEAST_FROM, Math.min(BEAST_TO, beast.x))
	}

	const done = (racer: Racer) => !!world.order() && !caught(racer)

	// --- Bots --------------------------------------------------------------------
	/** What each bot's after, and how it's going about it, decided every so often. */
	const plans = new Map<
		string,
		{ at: number; held: Controls; goal?: { floor: number; x: number } }
	>()

	/** Holding the way to `goal`, on its storey or by the stairs. */
	function headFor(b: Body, goal: { floor: number; x: number }): Controls {
		const here = storeyOf(b.feetY)
		const way = (x: number, near = 10): Controls =>
			Math.abs(x - b.x) < near
				? IDLE
				: { ...IDLE, left: x < b.x, right: x > b.x }
		// On a flight: on up it, or back down it, for where they're going.
		const n = flightOf(b.on)
		if (n !== undefined) {
			if (goal.floor !== here || goal.floor > n) {
				const s = STAIRS[n]
				const up = goal.floor > n
				return { ...IDLE, right: up === s.dir > 0, left: up !== s.dir > 0 }
			}
		}
		// In the attic, to or from the crawlspace: crouched, through its hole.
		if (
			here === 2 &&
			goal.floor === 2 &&
			(goal.x < KNEE || b.x < KNEE + 4) &&
			b.x < KNEE + 70
		)
			return { ...way(goal.x), down: true }
		if (here === goal.floor) return way(goal.x)
		// Down: to the top of the stairs down, and on down them.
		if (goal.floor < here) {
			const s = here === 1 ? STAIR_A : STAIR_B
			return { ...IDLE, left: s.dir > 0, right: s.dir < 0 }
		}
		// Up: to its first steps, and a hop on; then on up them.
		const s = here === 0 ? STAIR_A : STAIR_B
		const on = flightOf(b.on) !== undefined
		if (on) return { ...IDLE, left: s.dir < 0, right: s.dir > 0 }
		const board = s.foot + s.dir * 20
		if (Math.abs(b.x - board) > 8) return way(board, 8)
		return {
			...IDLE,
			left: s.dir < 0,
			right: s.dir > 0,
			up: (world.raceTicks() >> 4) % 2 === 0,
		}
	}

	/** A bot that's been got, haunting: after whoever's nearest, round behind them, those in the dark first. */
	function haunterBot(racer: Racer): Controls {
		const g = show.ghosts.find((ghost) => ghost.owner === indexOf(racer))
		if (!g || g.stage === 'banished' || g.stage === 'rising') return IDLE
		let best: Racer | undefined
		let bestFar = Number.POSITIVE_INFINITY
		for (const r of still()) {
			const face = faceOf(r)
			const far =
				Math.hypot(face.x - g.x, face.y - g.y) *
				(show.charge[indexOf(r)] > 0 ? 1 : 0.5)
			if (far < bestFar) {
				bestFar = far
				best = r
			}
		}
		if (!best) return IDLE
		const face = faceOf(best)
		const x =
			Math.abs(face.x - g.x) < 40 ? face.x : face.x - best.body.facing * 36
		return {
			left: x < g.x - 6,
			right: x > g.x + 6,
			up: face.y < g.y - 6,
			down: face.y > g.y + 6,
		}
	}

	/** A living bot, not stood still by a shadow on the wall: on, away from it. */
	function notBy(b: Body, held: Controls): Controls {
		if (held.left || held.right) return held
		const here = storeyOf(b.feetY)
		const shade = show.shades.find(
			(sh) =>
				sh.stage === 'lurking' &&
				sh.storey === here &&
				Math.abs(sh.x - b.x) < PEEL_NEAR + 30,
		)
		if (!shade) return held
		const away = shade.x > b.x ? -1 : 1
		return { ...held, left: away < 0, right: away > 0 }
	}

	function botPlan(racer: Racer): Controls {
		return notBy(racer.body, livingBot(racer))
	}

	function livingBot(racer: Racer): Controls {
		const i = indexOf(racer)
		const b = racer.body
		const m = middleOf(racer)
		const now = world.raceTicks()
		// The nearest ghost coming at anyone: not one that's fleeing.
		let threat: Ghost | undefined
		let threatFar = 240
		for (const g of show.ghosts) {
			if (g.stage !== 'hunting' && g.stage !== 'lunging') continue
			const far = Math.hypot(g.x - m.x, g.y - m.y)
			if (far < threatFar) {
				threat = g
				threatFar = far
			}
		}
		const charge = show.charge[i]
		const plan = plans.get(racer.id)
		const here = storeyOf(b.feetY)
		// A shadow off the wall, or the thing in the attic, on their storey:
		// light on it, or away.
		const walker = show.shades.find(
			(sh) =>
				(sh.stage === 'out' || sh.stage === 'peeling') &&
				sh.storey === here &&
				Math.abs(sh.x - b.x) < 220,
		)
		const beast =
			here === 2 &&
			show.beast.stage !== 'sleeping' &&
			Math.abs(show.beast.x - b.x) < 240
				? show.beast
				: undefined
		const big = walker ?? beast
		if (big) {
			const toward = big.x > b.x ? 1 : -1
			if (charge > 0 && !(walker?.stage === 'peeling')) {
				if (b.facing !== toward)
					return { ...IDLE, left: toward < 0, right: toward > 0 }
				return IDLE
			}
			if (here > 0) return headFor(b, { floor: here - 1, x: b.x })
			return { ...IDLE, left: toward > 0, right: toward < 0 }
		}
		// Low, and nothing right on them: the nearest battery.
		const fetching =
			show.batteries.length &&
			(charge < 0.45
				? !threat || threat.stage !== 'lunging' || threatFar > 70
				: charge < 0.7 && !threat)
		if (fetching) {
			const here = storeyOf(b.feetY)
			const best = [...show.batteries].sort(
				(a, c) =>
					Math.abs(a.x - b.x) +
					Math.abs(storeyOf(a.floor) - here) * 500 -
					(Math.abs(c.x - b.x) + Math.abs(storeyOf(c.floor) - here) * 500),
			)[0]
			return headFor(b, { floor: storeyOf(best.floor), x: best.x })
		}
		if (threat && charge > 0 && Math.abs(threat.y - m.y) < 90) {
			// Turned to face it, a little late: a step its way.
			const toward = threat.x > b.x ? 1 : -1
			if (b.facing !== toward)
				return { ...IDLE, left: toward < 0, right: toward > 0 }
			// Facing it: stood still, keeping it in the light.
			return IDLE
		}
		if (threat && charge <= 0) {
			// No light: away from it, up or down the house if it's right on them.
			const away = threat.x > b.x ? -1 : 1
			const cornered =
				(away < 0 && b.x < IN_L + 80) || (away > 0 && b.x > IN_R - 80)
			if (cornered && storeyOf(b.feetY) > 0)
				return headFor(b, { floor: storeyOf(b.feetY) - 1, x: b.x })
			return { ...IDLE, left: away < 0, right: away > 0 }
		}
		// Otherwise, about the house: somewhere new every so often.
		let goal = plan?.goal
		if (!goal || Math.random() < 0.004 || now - (plan?.at ?? 0) > 400) {
			const floor = Math.floor(Math.random() * FLOORS.length)
			const f = FLOORS[floor]
			goal = { floor, x: f.from + Math.random() * (f.to - f.from) }
			plans.set(racer.id, { at: now, held: IDLE, goal })
		}
		return headFor(b, goal)
	}

	return {
		id: 'haunted-house',
		ticksLeft,
		// Alive or a ghost: their battery's on their back, to be seen there.
		chip: (racer) => (caught(racer) ? 'Ghost' : 'Alive'),
		score: (racer) => {
			const at = show.caughtAt[indexOf(racer)]
			return at < 0 ? Number.POSITIVE_INFINITY : at
		},
		// Two ends to it: survived, or a ghost.
		timeNote: (racer) => {
			if (caught(racer)) return 'Ghost'
			return world.order() ? 'Survived' : undefined
		},
		note: (racer) => (caught(racer) ? 'Ghost' : 'Survived'),
		// Everyone still in at the end shares first place; then whoever lasted longest.
		placeOf: (racer) => {
			const at = show.caughtAt[indexOf(racer)]
			if (at < 0) return 1
			return 1 + show.caughtAt.filter((other) => other < 0 || other > at).length
		},
		done,
		// Got, they're still in it, haunting, their buttons theirs to fly with:
		// out only once it's over.
		out: (racer) => caught(racer) && !!world.order(),
		// Nobody bounces off a ghost, nor a ghost off anyone.
		bounces: (racer, other) => !caught(racer) && !caught(other),
		// A ghost's flown by the game, not run.
		// No dropping through the floors: only the stairs go between them.
		// Down crouches, on a floor; never drops anyone through a step.
		// In the crawlspace, there's no room but to crawl.
		controls: (racer, held) => {
			if (caught(racer)) return IDLE
			const b = racer.body
			if (inCrawlspace(b.x, b.feetY)) return { ...held, up: false, down: true }
			return held
		},
		announce: () => {
			const t = world.raceTicks()
			if (world.phase() !== 'running') return undefined
			if (t < 90) return 'Lights out!'
			if (t >= SHADES_AT[0] && t < SHADES_AT[0] + ANNOUNCED_FOR)
				return 'Shadows on the walls!'
			if (t >= BEAST_WAKES && t < BEAST_WAKES + ANNOUNCED_FOR)
				return 'Something woke up in the attic!'
			return undefined
		},
		// A bot: decides every few ticks, a little late, and holds that.
		bot: (racer) => {
			if (world.order()) return IDLE
			if (caught(racer)) return haunterBot(racer)
			const now = world.raceTicks()
			const plan = plans.get(racer.id) ?? { at: -99, held: IDLE }
			if (now - plan.at < 10) return plan.held
			const held = botPlan(racer)
			plans.set(racer.id, { ...(plans.get(racer.id) ?? plan), at: now, held })
			return held
		},
		step() {
			for (const [i, racer] of racers.entries()) {
				const b = racer.body
				b.lampOff = true
				b.hat ??= { kind: 'miner' }
				if (show.caughtAt[i] >= 0) {
					b.ghost = true
					b.held = 2
				} else
					stillFor[i] = b.grounded && Math.abs(b.vx) < 0.8 ? stillFor[i] + 1 : 0
				b.celebrating = done(racer)
			}
			if (world.phase() !== 'running') return
			for (const [i, racer] of racers.entries())
				if (show.caughtAt[i] < 0) keepIn(racer, i)
			swingDoors()
			trapDoor()
			if (!world.order()) {
				batteries()
				haunt()
			}
			ghosts()
			shadows()
			attic()
			decide()
		},
		frame(): MinigameFrame {
			return {
				hauntCharge: show.charge.map((c) => Math.round(c * 1000)),
				hauntCaught: [...show.caughtAt],
				hauntGhosts: show.ghosts.map((g) => [
					g.id,
					Math.round(g.x * 10) / 10,
					Math.round(g.y * 10) / 10,
					GHOST_STAGES.indexOf(g.stage),
					g.since,
					g.facing,
					Math.round(g.burn),
					g.target,
					g.fed ? 1 : 0,
					g.owner ?? -1,
				]),
				hauntShades: show.shades.map((sh) => [
					sh.id,
					Math.round(sh.x * 10) / 10,
					sh.storey,
					SHADE_STAGES.indexOf(sh.stage),
					sh.since,
					sh.facing,
					sh.target,
					sh.lungeAt,
					Math.round(sh.burn),
					sh.litAt,
				]),
				hauntBeast: [
					Math.round(show.beast.x * 10) / 10,
					BEAST_STAGES.indexOf(show.beast.stage),
					show.beast.since,
					show.beast.facing,
					show.beast.litAt,
				],
				hauntHaunted: [...show.haunted],
				hauntTrap: show.trapAt,
				hauntStirs: show.stirs.map((s) => [s.spot, s.at]),
				hauntBatteries: show.batteries.map((bat) => [
					bat.id,
					bat.x,
					bat.floor,
					bat.at,
				]),
				// Signed by which way it swings.
				hauntDoors: show.doors.map(
					(d, i) => Math.max(1, Math.round(d * 100)) * show.doorSide[i],
				),
			}
		},
		apply(a, b, share) {
			const mix = (from: number, to: number) => from + (to - from) * share
			if (a.hauntCharge) show.charge = a.hauntCharge.map((c) => c / 1000)
			if (a.hauntCaught) {
				show.caughtAt = [...a.hauntCaught]
				racers.forEach((racer, i) => {
					racer.body.ghost = show.caughtAt[i] >= 0
					racer.body.lampOff = true
					racer.body.hat ??= { kind: 'miner' }
				})
			}
			if (a.hauntGhosts) {
				const next = new Map(b?.hauntGhosts?.map((g) => [g[0], g]))
				show.ghosts = a.hauntGhosts.map((g) => {
					const to = next.get(g[0]) ?? g
					return {
						id: g[0],
						x: mix(g[1], to[1]),
						y: mix(g[2], to[2]),
						vx: to[1] - g[1],
						vy: to[2] - g[2],
						stage: GHOST_STAGES[g[3]] ?? 'hunting',
						since: g[4],
						facing: g[5] < 0 ? -1 : 1,
						burn: g[6],
						litAt: -999,
						target: g[7],
						fed: g[8] === 1,
						owner: g[9] >= 0 ? g[9] : undefined,
					}
				})
			}
			if (a.hauntShades) {
				const next = new Map(b?.hauntShades?.map((sh) => [sh[0], sh]))
				show.shades = a.hauntShades.map((sh) => {
					const to = next.get(sh[0]) ?? sh
					return {
						id: sh[0],
						x: to[2] === sh[2] ? mix(sh[1], to[1]) : sh[1],
						storey: sh[2],
						stage: SHADE_STAGES[sh[3]] ?? 'lurking',
						since: sh[4],
						facing: sh[5] < 0 ? -1 : 1,
						target: sh[6],
						lungeAt: sh[7],
						burn: sh[8],
						litAt: sh[9],
						alone: 0,
					}
				})
			}
			if (a.hauntBeast) {
				const to = b?.hauntBeast ?? a.hauntBeast
				show.beast = {
					x: mix(a.hauntBeast[0], to[0]),
					stage: BEAST_STAGES[a.hauntBeast[1]] ?? 'sleeping',
					since: a.hauntBeast[2],
					facing: a.hauntBeast[3] < 0 ? -1 : 1,
					litAt: a.hauntBeast[4],
				}
			}
			if (a.hauntHaunted) show.haunted = [...a.hauntHaunted]
			if (a.hauntTrap !== undefined) show.trapAt = a.hauntTrap
			if (a.hauntStirs)
				show.stirs = a.hauntStirs.map(([spot, at]) => ({ spot, at }))
			if (a.hauntBatteries)
				show.batteries = a.hauntBatteries.map(([id, x, floor, at]) => ({
					id,
					x,
					floor,
					at,
				}))
			if (a.hauntDoors) {
				const to = b?.hauntDoors ?? a.hauntDoors
				show.doors = a.hauntDoors.map((d, i) => {
					const open = Math.abs(d) <= 1 ? 0 : Math.abs(d)
					const next = Math.abs(to[i] ?? d) <= 1 ? 0 : Math.abs(to[i] ?? d)
					return mix(open, next) / 100
				})
				show.doorSide = a.hauntDoors.map((d) => (d < 0 ? -1 : 1))
			}
		},
	}
}
