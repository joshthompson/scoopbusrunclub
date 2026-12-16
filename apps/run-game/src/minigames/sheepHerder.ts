import {
	CASTLE_GRASS,
	CASTLE_GRASS_DARK,
	CASTLE_GRASS_SHADE,
	CASTLE_LAWN,
	CASTLE_LAWN_DARK,
	CASTLE_LAWN_SHADE,
	CASTLE_SKY_BOTTOM,
	CASTLE_SKY_TOP,
	CASTLE_WALKS,
	CASTLE_WALL_WALK,
	CURTAIN_SPANS,
} from '../courses/kit/castleScenery'
import {
	HERD_COW_BACK,
	HERD_COW_WIDTH,
	HERD_PIG_BACK,
	HERD_PIG_WIDTH,
	HERD_SHEEP_BACK,
	HERD_SHEEP_SEAT,
	HERD_SHEEP_WIDTH,
} from '../courses/kit/sheepHerderArt'
import { type RideName, rideLookOf } from '../draw/rideLook'
import {
	GROUND_Y,
	HITBOX_HALF_WIDTH,
	JUMP_SPEED,
	RUNNER_SCALE,
	START_X,
	STUMBLE_TICKS,
	TICK_MS,
	VIEW_WIDTH,
} from '../game/constants'
import { type Racer, type World, startingBody } from '../game/world'
import type { Controls } from '../input'
import { CLUB } from '../runners/playable'
import { collect } from '../saved/collected'
import { play } from '../sfx'
import { ARENA_LEFT, type Arena, arenaCourse, inRandomOrder } from './arena'
import { clock } from './clock'
import {
	IDLE,
	type Minigame,
	type MinigameFrame,
	type MinigameRun,
} from './types'

/**
 * Sheep Herder: the green outside a stone Welsh castle, everyone stood
 * together in the middle of it. Sheep run in from both sides, fewer than
 * there are of you (see `sheepFor`), and shy away from anyone on foot. Jump onto a
 * sheep's back to ride it: run about on it with left and right, and jump,
 * and it jumps. Come down on a rider's head and they're knocked off, their
 * sheep bolting.
 *
 * Once every sheep's ridden, or the round's 30 seconds are up, whoever's
 * not on a sheep is out: a sneaky seagull each swoops down, one after
 * another from all over the sky, and carries them off up onto the castle
 * wall, half their size, to run about on it and watch the rest from there.
 * Everyone hops off, the sheep run off, and the next round begins, with
 * fewer sheep: four rounds at most, however many play, the last two
 * fighting over one sheep in the last. Each round the
 * sheep are quicker, warier, see you coming from further, and hop right
 * over you; and from the second, pigs and cows run about among them, to
 * land on by mistake (ridden as a sheep is, but no good for staying in:
 * jump, to leap off it onwards, or down, to hop off) or to run into (a
 * pig trips you up, a cow slows you as you squeeze past). Late in a round the sheep tire, and in the end, puffed out,
 * plod up to whoever's on foot: a last chance to get on.
 *
 * The last one left gets the crown, brought down by the seagull. Four
 * play it at least: bots make it up to four.
 */

/** The fewest it's played by. */
const FEWEST = 4
/** The bots that make it up to four in a Room: their ids, `sheep-bot-0` on, so every screen finds them. */
const HERD_BOT = 'sheep-bot'
const herdBot = (racer: Racer) => racer.id.startsWith(HERD_BOT)

// --- The green ----------------------------------------------------------------
/**
 * The green, kept still on the screen: looked at from a little lower, so
 * the path's up clear of the buttons along the bottom of a phone's screen;
 * its walls out near the screen's edges, the whole green to play on.
 */
const FLOOR_UP = 36
const WALL_IN = 20
const ARENA: Arena = {
	left: ARENA_LEFT,
	cameraY: FLOOR_UP,
	walls: {
		left: ARENA_LEFT + WALL_IN,
		right: ARENA_LEFT + VIEW_WIDTH - WALL_IN,
	},
}
const { left: LEFT, right: RIGHT } = ARENA.walls
/** Off the screen either side: where the animals come in from, and go off to. */
const OFF_LEFT = ARENA_LEFT - 60
const OFF_RIGHT = ARENA_LEFT + VIEW_WIDTH + 60
/** How far in from the walls the animals keep. */
const ANIMAL_ROOM = 24

/**
 * Where the out stand, up on the curtain walls, across the screen: nearest
 * the gate first, a side at a time, out to the corners.
 */
const WALL_SPOTS = (() => {
	const [[l0, l1], [r0, r1]] = CURTAIN_SPANS
	const per = 4
	const left = Array.from(
		{ length: per },
		(_, k) => l1 - 22 - (k * (l1 - l0 - 44)) / (per - 1),
	)
	const right = Array.from(
		{ length: per },
		(_, k) => r0 + 22 + (k * (r1 - r0 - 44)) / (per - 1),
	)
	return left.flatMap((x, k) => [x, right[k]]).map((x) => ARENA_LEFT + x)
})()
/** How big the out are drawn, up on the wall. */
const OUT_SCALE = 0.5
/** Up on the wall: how fast they run, how quickly they get going, how hard they jump, and how fast they come down. Half as big, half as much. */
const WALL_RUN = 3.2
const WALL_GRIP = 0.25
const WALL_JUMP = 7.6
const WALL_FALL = 0.45
/** Up there: how far out from their middle they bump into stone, how near a head has to be to land on, how high it bounces them, and how long whoever's landed on sits. */
const WALL_HALF = 4
const WALL_HEADS = 9
const WALL_BOUNCE = 6
const WALL_SAT = Math.round(700 / TICK_MS)
/** Where there's to stand up on the walls (see `CASTLE_WALKS`), across the arena, and how far that goes. */
const WALKS = CASTLE_WALKS.map((w) => ({
	...w,
	from: ARENA_LEFT + w.from,
	to: ARENA_LEFT + w.to,
}))
const WALKS_FROM = Math.min(...WALKS.map((w) => w.from))
const WALKS_TO = Math.max(...WALKS.map((w) => w.to))
/**
 * How big someone being carried up onto the wall is drawn, `share` of the
 * way there: shrinking from full size to half, as if off into the
 * distance, gently at first and last.
 */
const carriedScale = (share: number) => {
	const u = Math.max(0, Math.min(1, share))
	return 1 - (1 - OUT_SCALE) * u * u * (3 - 2 * u)
}

// --- Its timings ----------------------------------------------------------------
const seconds = (s: number) => Math.round((s * 1000) / TICK_MS)
/** How long apart the animals come in, at a round's start. */
const ENTER_GAP = 10
/**
 * A round: when the sheep start tiring, when they're slowest, and when,
 * puffed out, they plod up to whoever's on foot, a last chance to get on
 * before the clock runs out.
 */
const TIRE_FROM = seconds(12)
const TIRE_TO = seconds(20)
const PUFFED_AT = seconds(22)
/**
 * Past the clock, nobody on a sheep, this long more: a puffed-out sheep
 * that's plodded up to someone stood about has them up on it, so it always
 * ends, whoever's not playing.
 */
const NUDGED_AT = seconds(35)
/** And past this, still nobody on one: whoever's nearest a sheep is put on it, however they're running about. */
const LAST_CALL = seconds(40)
/** How long a round lasts, on its clock: then anyone not on a sheep is out. */
const ROUND_TICKS = seconds(30)
/** What the sheep keep of their speed, as tired as they get. */
const TIRED_SPEED = 0.35
/** The most rounds a game goes on for, however many play: the last, the final two and one sheep. */
const MOST_ROUNDS = 4
/** The seagull: its dive, its carrying someone off to the wall, and its bringing the crown. */
const DIVE_TICKS = 45
/** Several out at once: each seagull this long after the one before. */
const GULL_STAGGER = 9
const CARRY_TICKS = 80
const FETCH_TICKS = 90
/** How long the crown hangs over the winner's head before it's let go onto it. */
const CROWN_HOVER = 20
/** How long the sheep take to run off, and everyone to walk back to the middle, between rounds. */
const SCATTER_TICKS = seconds(1.2)
const REGROUP_TICKS = seconds(1.6)
/** How long "Josh is out!" and "Round 2" are up, big. */
const SAID_FOR = seconds(1.6)
/** How long just up on a sheep, nobody can knock you off. */
const MOUNT_GRACE = 50
/** How long a sheep bolts for, its rider knocked off it. */
const BOLT_TICKS = 50

// --- The animals ---------------------------------------------------------------
/** A sheep, a pig, a cow; or, now and then, a stray ride from the courses (see `STRAYS`). */
export type AnimalKind = 'sheep' | 'pig' | 'cow' | 'ride'
export const ANIMAL_KINDS: AnimalKind[] = ['sheep', 'pig', 'cow', 'ride']
/**
 * The rides from the courses and minigames that can stray onto the green,
 * the ones that go along the ground on their own legs or wheels: ridden as
 * the pigs and cows are, and no more good for staying in.
 */
export const STRAYS = [
	'corgi',
	'llama',
	'camel',
	'deer',
	'unicorn',
	'goat',
	'horse',
	'spaceBuggy',
	'toilet',
] as const satisfies readonly RideName[]
/** What each's called, ridden by mistake: "That's a llama!". */
const STRAY_NAMES: Record<(typeof STRAYS)[number], string> = {
	corgi: 'corgi',
	llama: 'llama',
	camel: 'camel',
	deer: 'deer',
	unicorn: 'unicorn',
	goat: 'goat',
	horse: 'horse',
	spaceBuggy: 'space buggy',
	toilet: 'toilet',
}
/** How likely a stray ride comes in with a round's animals. */
const STRAY_CHANCE = 0.2
/** A stray's look, by its place in `STRAYS`. */
export const strayLook = (a: Pick<Animal, 'ride'>) =>
	rideLookOf(STRAYS[a.ride] ?? 'corgi')
export type AnimalStage = 'in' | 'free' | 'ridden' | 'bolting' | 'off'
export const ANIMAL_STAGES: AnimalStage[] = [
	'in',
	'free',
	'ridden',
	'bolting',
	'off',
]

/** An animal on the green: its middle, how high it's hopped, which way it faces, and what it's up to. */
export interface Animal {
	id: number
	kind: AnimalKind
	x: number
	/** How high off the grass it is, hopping, in px. */
	lift: number
	vx: number
	/** Up, hopping, in px a tick. */
	vy: number
	facing: 1 | -1
	stage: AnimalStage
	/** Since when, by the race's ticks: coming in, it doesn't till then. */
	since: number
	/** Who's riding it, by their place in the racers (-1 nobody). */
	rider: number
	/** How worn out it is, 0 fresh to 1 puffed out: a sheep's. */
	tired: number
	/** Its rarer look: the black sheep of the flock, one in ten; a stray camel's two humps. */
	rare: boolean
	/** A stray ride: which, by its place in `STRAYS` (-1, an animal of the green's own). */
	ride: number
	/** Where it's off to, coming in or wandering. On the Host only. */
	to: number
	/** Till when it's going there, wandering, or grazing. On the Host only. */
	until: number
	/** What it's set on, a sheep: running this fast (and way), or, not said, grazing or wandering to `to`. On the Host only. */
	aim?: number
	/** Which way it's bolting. On the Host only. */
	bolt: number
	/** When it last said anything, so it's not every tick. On the Host only. */
	saidAt: number
}

/** How high an animal's back is, where it's landed on; how far either side of its middle it can be landed on. */
const BACK: Record<Exclude<AnimalKind, 'ride'>, number> = {
	sheep: HERD_SHEEP_BACK,
	pig: HERD_PIG_BACK,
	cow: HERD_COW_BACK,
}
const REACH: Record<Exclude<AnimalKind, 'ride'>, number> = {
	sheep: HERD_SHEEP_WIDTH / 2 - 6,
	pig: HERD_PIG_WIDTH / 2 - 6,
	cow: HERD_COW_WIDTH / 2 - 8,
}
const backOf = (a: Animal) =>
	a.kind === 'ride' ? strayLook(a).back : BACK[a.kind]
export const reachOf = (a: Animal) =>
	a.kind === 'ride' ? strayLook(a).width / 2 - 6 : REACH[a.kind]
/** How high off the grass a rider's feet are, sat on it: down into a fleece, or on a ride's saddle. */
const sitOf = (a: Animal) =>
	a.kind === 'ride' ? strayLook(a).saddle : BACK[a.kind] - SIT_SINK
/** How far down into the fleece a rider sinks. */
const SIT_SINK = 4
/** An animal's hops: how hard up it goes, and how fast it comes down. */
const HOP_UP = 9
const HOP_FALL = 0.45
/**
 * Ridden: how fast each goes, steered, and how hard up it jumps, jump
 * pressed; how quickly it gets going, and how much it's steered in the air.
 */
const RIDDEN_SPEED: Record<AnimalKind, number> = {
	sheep: 5.2,
	pig: 5.8,
	cow: 4.2,
	ride: 6.2,
}
const RIDDEN_HOP: Record<AnimalKind, number> = {
	sheep: 9,
	pig: 8,
	cow: 7.5,
	ride: 9,
}
const RIDDEN_GRIP = 0.12
const RIDDEN_AIR_GRIP = 0.04
/** Jump, on a pig or a cow: leapt off it, onwards, how hard up (of a runner's jump) and how fast on. */
const LEAP_UP = 0.9
const LEAP_ON = 6
/** How fast anyone on foot gets past a cow, squeezing by it. */
const COW_SQUEEZE = 2.2
/** Where on each's back a rider sits, from its middle, towards its tail. */
const SEAT: Record<AnimalKind, number> = {
	sheep: HERD_SHEEP_SEAT,
	pig: 4,
	cow: 8,
	ride: 0,
}
/** How quickly the animals get going, or turn. */
const GRIP = 0.15
/** How fast a sheep wanders, a pig trots and a cow plods, about on its own. */
const WANDER: Record<AnimalKind, number> = {
	sheep: 1.1,
	pig: 3,
	cow: 1.2,
	ride: 2.2,
}
/** How many of the sheep are black sheep. */
const BLACK_SHEEP = 0.1
/** How fast they come in, and run off. */
const ENTER_SPEED = 6
const LEAVE_SPEED = 7

/** How a round's sheep are: how fast they run, how far off they see you, and the tricks they know. */
function sheepIn(round: number) {
	const r = round - 1
	return {
		run: Math.min(5.6, 3.8 + 0.45 * r),
		sees: Math.min(240, 120 + 30 * r),
		/** Cornered, over your head, rather than back past you. */
		hopsOver: round >= 2,
		/** Jumped at, as it thinks, a hop away, this likely. */
		dodges: round >= 3 ? Math.min(0.6, 0.25 * (round - 2)) : 0,
		/** How long it keeps to what it's doing before it thinks again: at least, and at most more, in ticks. */
		thinks: [Math.max(14, 34 - 5 * r), Math.max(24, 50 - 6 * r)] as const,
	}
}
/** The pigs and cows among them, from the second round. */
const pigsIn = (round: number) => Math.min(3, Math.max(0, round - 1))
const cowsIn = (round: number) => Math.min(2, Math.max(0, round - 2))

/**
 * How many sheep a round has, for `players` still in it, so it's over in
 * four rounds whoever plays (`MOST_ROUNDS`): two left, the final, one
 * sheep. The first round takes one out, or two with six or more playing;
 * the rounds after it, the rest between them, down to the final two. With
 * few enough playing, one out a round, as ever.
 */
export function sheepFor(round: number, players: number) {
	if (players <= 2) return 1
	const toGo = players - 2
	const out =
		round <= 1
			? Math.min(players <= 5 ? 1 : 2, toGo)
			: Math.ceil(toGo / Math.max(1, MOST_ROUNDS - round))
	return Math.max(1, players - Math.max(1, out))
}

// --- The sneaky seagull -------------------------------------------------------
export type GullStage = 'diving' | 'carrying' | 'leaving' | 'fetching'
export const GULL_STAGES: GullStage[] = [
	'diving',
	'carrying',
	'leaving',
	'fetching',
]
/** The sneaky seagull: its feet, what it's up to since when (the race's ticks), which way it faces, and what it's holding: someone, by their place in the racers, -1 nothing, -2 the crown. */
export interface Gull {
	/** Its own, to tell it from the others about at once. */
	id: number
	x: number
	y: number
	stage: GullStage
	since: number
	facing: 1 | -1
	holding: number
	/** Its flight, from where to where. On the Host only. */
	from: { x: number; y: number }
	to: { x: number; y: number }
	/** Diving for: someone, by their place in the racers (-1 nobody). On the Host only. */
	target: number
}
/** Holding the crown. */
export const GULL_CROWN = -2

// --- The game -----------------------------------------------------------------
export type HerdStage =
	| 'herding'
	| 'swoop'
	| 'scatter'
	| 'regroup'
	| 'crowning'
	| 'over'
export const HERD_STAGES: HerdStage[] = [
	'herding',
	'swoop',
	'scatter',
	'regroup',
	'crowning',
	'over',
]

/** What's to be drawn of a game of Sheep Herder. */
export interface HerdShow {
	round: number
	stage: HerdStage
	/** Since when, by the race's ticks. */
	since: number
	animals: Animal[]
	/** The seagulls about: one for each going out, and one bringing the crown. */
	gulls: Gull[]
	/** Who's out, by their place in the racers, in the order they went; and the round each went out in. */
	outs: number[]
	outRounds: number[]
	/** What was left on the round's clock as it ended, in ticks: shown till the next. */
	left: number
	/** The winner, crowned, by their place in the racers (-1 not yet). */
	winner: number
}
const shows = new WeakMap<World, HerdShow>()
/** `world`'s game of Sheep Herder, for drawing, if it's one. */
export const herdOf = (world: World) => shows.get(world)

/** How far into its flight the seagull is, 0 to 1. */
export const gullShare = (g: Gull, now: number) => {
	const span =
		g.stage === 'diving'
			? DIVE_TICKS
			: g.stage === 'carrying'
				? CARRY_TICKS
				: g.stage === 'fetching'
					? FETCH_TICKS
					: 1
	return Math.max(0, Math.min(1, (now - g.since) / span))
}

export const sheepHerder: Minigame = {
	id: 'sheep-herder',
	name: 'Sheep Herder',
	tagline: 'Last off a sheep is out',
	blurb:
		'Run and jump on whatever you’re riding. Pigs and cows don’t count: jump to leap off. Each round the sheep are quicker.',
	goals: [
		'Jump onto a sheep’s back to ride it',
		'Not on a sheep when they’re all ridden, or time’s up? You’re out',
		'Final player remaining wins',
	],
	// Huddinge's farm tune: a farmyard chase.
	tune: 'huddinge',
	fewest: FEWEST,
	collectables: [
		'hat:crown',
		'ride:sheep',
		'ride:blackSheep',
		'ride:pig',
		'ride:cow',
	],
	course: arenaCourse(
		'sheep-herder',
		'Sheep Herder',
		'Ride a sheep, or the seagull gets you. Last one left gets the crown!',
		// The green outside a stone Welsh castle, mountains behind (see
		// `arenaSets`).
		{
			palette: {
				'--sky-blue-top': CASTLE_SKY_TOP,
				'--sky-blue-bottom': CASTLE_SKY_BOTTOM,
				'--grass-green': CASTLE_GRASS,
				'--grass-dark-green': CASTLE_GRASS_SHADE,
				'--grass-darker-green': CASTLE_GRASS_DARK,
				'--dirt-brown': CASTLE_LAWN,
				'--dirt-dark-brown': CASTLE_LAWN_SHADE,
				'--dirt-darker-brown': CASTLE_LAWN_DARK,
			},
			far: [],
			near: [],
			horizonTrees: false,
		},
	),
	arena: ARENA,
	start: startSheepHerder,
}

/** A club member not playing, to make it up to four: the same on every screen. */
function pickBot(racers: Racer[]) {
	const playing = new Set(racers.map((r) => r.runner.id))
	const free = CLUB.filter((m) => !playing.has(m.id))
	const seed = racers
		.map((r) => r.id)
		.join('')
		.split('')
		.reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)
	return free[seed % free.length] ?? CLUB[0]
}

/** How tall `racer` is, drawn as big as they are. */
const tallOf = (racer: Racer) =>
	racer.runner.sprite.height * RUNNER_SCALE * (racer.body.scale ?? 1)

function startSheepHerder(world: World): MinigameRun {
	const { racers } = world
	// Four at least, with bots. On a phone, they're there already, sent
	// with everyone else.
	for (let k = 0; racers.length < FEWEST; k++) {
		const id = `${HERD_BOT}-${k}`
		if (racers.some((r) => r.id === id)) continue
		const extra: Racer = {
			id,
			runner: pickBot(racers),
			body: startingBody(world.terrain, START_X),
			controls: () => run.bot(extra),
			colour: '#8a96a0',
			number: racers.length + 1,
			outAt: 0,
			bot: true,
		}
		racers.push(extra)
	}

	const show: HerdShow = {
		round: 1,
		stage: 'herding',
		since: 0,
		animals: [],
		gulls: [],
		outs: [],
		outRounds: [],
		left: ROUND_TICKS,
		winner: -1,
	}
	shows.set(world, show)
	let nextGull = 0
	const now = () => world.raceTicks()
	let nextId = 0
	/** When each went out, by the race's ticks. On the Host only. */
	const outAt = racers.map(() => -1)
	/** Where each's feet were last tick, to tell they've come down onto an animal. */
	const lastFeet = racers.map((r) => r.body.feetY)
	/** How long each racer's been guarded from another bounce, last tick: up, they've just been bounced on. */
	const guarded = racers.map(() => 0)
	/** When each last got off an animal, and which, by its id: not back on that one for a moment. */
	const leftAt = racers.map(() => Number.NEGATIVE_INFINITY)
	const leftFrom = racers.map(() => -1)
	/** How long, got off an animal, before they can get back on it. */
	const REMOUNT_TICKS = 45
	/** When each got up on their sheep, by the race's ticks. */
	const mountedAt = racers.map(() => Number.NEGATIVE_INFINITY)
	/** Whether everyone's still in it with a Player among them, to go on for. */
	const players = racers.filter((r) => !r.bot)
	/** Played with just the one Player: you. */
	const solo = players.length === 1

	const isOut = (i: number) => show.outs.includes(i)
	const alive = () => racers.filter((_, i) => !isOut(i))
	const ridingOf = (i: number) => show.animals.find((a) => a.rider === i)
	/** Riding a sheep: safe, for the round, till they're knocked off. */
	const onSheep = (i: number) => ridingOf(i)?.kind === 'sheep'
	const decided = () => show.stage === 'over'

	// Everyone together in the middle, facing out either way.
	function lineUp(at: Racer[]) {
		const sorted = [...at].sort((a, b) => a.body.x - b.body.x)
		return new Map(
			sorted.map((racer, k) => [
				racer.id,
				START_X + (k - (sorted.length - 1) / 2) * 46,
			]),
		)
	}
	inRandomOrder(racers).forEach((racer, k) => {
		const b = racer.body
		b.x = START_X + (k - (racers.length - 1) / 2) * 46
		b.feetY = GROUND_Y
		b.floor = b.feetY
		b.grounded = true
		b.facing = b.x < START_X ? -1 : 1
		b.scale = undefined
		b.celebrating = false
	})
	let middle = lineUp(racers)

	/** The round's animals, off the screen either side, coming in one after another. */
	function herdIn() {
		const sheep = sheepFor(show.round, alive().length)
		const kinds: AnimalKind[] = [
			...Array.from({ length: sheep }, () => 'sheep' as const),
			...Array.from({ length: pigsIn(show.round) }, () => 'pig' as const),
			...Array.from({ length: cowsIn(show.round) }, () => 'cow' as const),
			...(Math.random() < STRAY_CHANCE ? (['ride'] as const) : []),
		]
		// The sheep first, the rest in among them.
		const order = [
			...kinds.filter((k) => k === 'sheep'),
			...inRandomOrder(kinds.filter((k) => k !== 'sheep')),
		]
		const firstSide = Math.random() < 0.5 ? -1 : 1
		show.animals = order.map((kind, k) => {
			const side = k % 2 ? -firstSide : firstSide
			const x = side < 0 ? OFF_LEFT : OFF_RIGHT
			// Somewhere on its own side of the middle.
			const far = side < 0 ? LEFT + 60 : RIGHT - 60
			const near = side < 0 ? START_X - 120 : START_X + 120
			return {
				id: nextId++,
				kind,
				x,
				lift: 0,
				vx: 0,
				vy: 0,
				facing: side < 0 ? 1 : -1,
				stage: 'in',
				since: now() + Math.floor(k / 2) * ENTER_GAP + (k % 2) * 4,
				rider: -1,
				tired: 0,
				...(() => {
					if (kind === 'sheep')
						return { rare: Math.random() < BLACK_SHEEP, ride: -1 }
					if (kind !== 'ride') return { rare: false, ride: -1 }
					const ride = Math.floor(Math.random() * STRAYS.length)
					const rarer = rideLookOf(STRAYS[ride]).rare
					return { rare: !!rarer && Math.random() < rarer.share, ride }
				})(),
				to: far + Math.random() * (near - far),
				until: 0,
				bolt: 0,
				saidAt: Number.NEGATIVE_INFINITY,
			}
		})
	}
	herdIn()

	const toStage = (stage: HerdStage) => {
		show.stage = stage
		show.since = now()
	}
	/** Whether this is the final: two left, one sheep. */
	const lastRound = () =>
		alive().length <= 2 ? show.round : Number.POSITIVE_INFINITY
	/** How far into this round, in ticks. */
	const into = () => now() - show.since
	/** What the sheep keep of their speed, tiring late in a round; none, puffed out. */
	const pace = () => {
		const t = into()
		if (t >= PUFFED_AT) return 0
		if (t <= TIRE_FROM) return 1
		const share = Math.min(1, (t - TIRE_FROM) / (TIRE_TO - TIRE_FROM))
		return 1 - (1 - TIRED_SPEED) * share
	}

	// --- Riding ---------------------------------------------------------------
	/** `racer` up on `a`'s back, sat, going where it goes. */
	function seat(racer: Racer, a: Animal) {
		const b = racer.body
		b.x = a.x - a.facing * SEAT[a.kind]
		b.feetY = GROUND_Y - a.lift - sitOf(a)
		b.vx = a.vx
		b.vy = 0
		b.grounded = false
		b.ducking = true
		b.facing = a.facing
		// Tripped by a pig just before: done flashing. Sat up there, the
		// engine never counts it down, and they'd stay see-through.
		b.stumble = 0
	}
	function mount(i: number, a: Animal) {
		const racer = racers[i]
		a.stage = 'ridden'
		a.rider = i
		a.since = now()
		mountedAt[i] = now()
		pressed.set(a.id, { up: true, down: true })
		seat(racer, a)
		// Ridden, kept as a collectable: by a Player, not a bot, and not in a preview.
		if (!racer.bot && !world.preview)
			collect(
				a.kind === 'ride'
					? `ride:${a.rare ? (strayLook(a).rare?.kind ?? STRAYS[a.ride]) : STRAYS[a.ride]}`
					: a.rare
						? 'ride:blackSheep'
						: `ride:${a.kind}`,
			)
		if (a.kind === 'sheep') {
			world.popup('Baa!', a.x, GROUND_Y - 110)
			play('bleat')
			return
		}
		// Not a sheep: no good, for staying in. Down, to hop off; off a pig or a cow, jump to leap off onwards.
		say(a, callOf(a))
		world.popup(`That’s a ${nameOf(a)}!`, racer.body.x, racer.body.feetY - 100)
		play(a.kind === 'ride' ? strayLook(a).sound : 'stomp')
	}
	/** Up and down held last tick, by whoever's riding each animal, by its id: a jump, or hopping off, is a fresh press. */
	const pressed = new Map<number, { up: boolean; down: boolean }>()
	/** Off: hopped down, or knocked. */
	function dismount(a: Animal, knocked: boolean) {
		const racer = racers[a.rider]
		const i = a.rider
		a.rider = -1
		if (!racer) return
		// Not straight back on it, coming down from hopping off.
		leftAt[i] = now()
		leftFrom[i] = a.id
		const b = racer.body
		b.ducking = false
		b.grounded = false
		b.vy = knocked ? 0 : -5
		b.vx = -a.facing * 2
	}
	/** What it's called, and what it says. */
	const nameOf = (a: Animal) =>
		a.kind === 'ride'
			? a.rare && STRAYS[a.ride] === 'camel'
				? 'Bactrian camel'
				: STRAY_NAMES[STRAYS[a.ride] ?? 'corgi']
			: a.rare
				? 'black sheep'
				: a.kind
	const callOf = (a: Animal) =>
		a.kind === 'ride'
			? strayLook(a).call
			: a.kind === 'pig'
				? 'Oink!'
				: a.kind === 'cow'
					? 'Moo!'
					: 'Baa!'
	/** An animal says something, over itself, if it's not just said something. */
	function say(a: Animal, text: string) {
		if (world.ticks() - a.saidAt < 40) return
		a.saidAt = world.ticks()
		world.popup(text, a.x, GROUND_Y - backOf(a) - 50)
	}

	// --- The animals, a tick --------------------------------------------------
	/** Whether `racer` is in it, and not on a sheep: someone for a sheep to shy away from. */
	const hunting = (racer: Racer, i: number) =>
		!isOut(i) && !onSheep(i) && racer.body.knockedDown === 0
	const clampIn = (a: Animal) => {
		const lo = LEFT + ANIMAL_ROOM
		const hi = RIGHT - ANIMAL_ROOM
		if (a.x < lo) {
			a.x = lo
			a.vx = Math.max(0, a.vx)
		} else if (a.x > hi) {
			a.x = hi
			a.vx = Math.min(0, a.vx)
		}
	}
	const hop = (a: Animal, vx: number, up = HOP_UP) => {
		if (a.lift > 0) return
		a.vy = up
		a.vx = vx
	}
	function moveAnimal(a: Animal) {
		const t = now()
		const ticks = world.ticks()
		// Hopping: up, and down onto the grass again.
		if (a.lift > 0 || a.vy > 0) {
			a.lift += a.vy
			a.vy -= HOP_FALL
			if (a.lift <= 0) {
				a.lift = 0
				a.vy = 0
			}
		}
		const steer = (target: number, grip = GRIP) => {
			// In the air, no steering: it goes on as it hopped.
			if (a.lift > 0) return
			a.vx += (target - a.vx) * grip
		}
		switch (a.stage) {
			case 'in': {
				if (t < a.since) return
				const off = a.to - a.x
				steer(Math.sign(off) * ENTER_SPEED, 0.3)
				if (Math.abs(off) < 8) {
					a.stage = 'free'
					a.until = ticks + 20 + Math.floor(Math.random() * 40)
				}
				break
			}
			case 'off': {
				const side = a.x < START_X ? -1 : 1
				steer(side * LEAVE_SPEED, 0.2)
				break
			}
			case 'ridden': {
				// Run about on it, left and right; jump, and it jumps. A pig or a
				// cow is only in the way: jump, and leap off it onwards, the way
				// held (or faced). Down, off anything but a sheep.
				const rider = racers[a.rider]
				const held = rider?.controls() ?? IDLE
				const was = pressed.get(a.id) ?? { up: true, down: true }
				pressed.set(a.id, { up: held.up, down: held.down })
				const herding = show.stage === 'herding'
				const way = herding ? Number(held.right) - Number(held.left) : 0
				const target = way * RIDDEN_SPEED[a.kind]
				a.vx += (target - a.vx) * (a.lift > 0 ? RIDDEN_AIR_GRIP : RIDDEN_GRIP)
				if (
					held.up &&
					!was.up &&
					herding &&
					(a.kind === 'pig' || a.kind === 'cow') &&
					rider
				) {
					const b = rider.body
					const on = way || b.facing
					dismount(a, false)
					b.vy = -JUMP_SPEED * LEAP_UP
					b.vx = on * LEAP_ON
					b.jumping = false
					b.facing = on > 0 ? 1 : -1
					a.stage = 'free'
					a.until = world.ticks() + 30
					break
				}
				if (held.up && !was.up && a.lift === 0 && herding)
					hop(a, a.vx, RIDDEN_HOP[a.kind])
				if (
					herding &&
					held.down &&
					!was.down &&
					a.kind !== 'sheep' &&
					a.lift === 0
				) {
					dismount(a, false)
					a.stage = 'free'
					a.until = world.ticks() + 30
				}
				break
			}
			case 'bolting': {
				steer(a.bolt * sheepIn(show.round).run * 1.3, 0.25)
				if (ticks - a.until >= 0) a.stage = 'free'
				break
			}
			case 'free': {
				if (a.kind === 'sheep') moveSheep(a)
				else moveDecoy(a)
				break
			}
		}
		a.x += a.vx
		if (a.stage !== 'in' && a.stage !== 'off') clampIn(a)
		if (Math.abs(a.vx) > 0.3) a.facing = a.vx > 0 ? 1 : -1
	}
	function moveSheep(a: Animal) {
		const ticks = world.ticks()
		const kind = sheepIn(show.round)
		const keep = pace()
		a.tired = 1 - keep
		const steer = (target: number, grip = GRIP) => {
			if (a.lift > 0) return
			a.vx += (target - a.vx) * grip
		}
		// Puffed out: plodding up to whoever's nearest on foot, to be got on.
		if (keep === 0) {
			let near: Racer | undefined
			racers.forEach((racer, i) => {
				if (!hunting(racer, i) || ridingOf(i)) return
				if (!near || Math.abs(racer.body.x - a.x) < Math.abs(near.body.x - a.x))
					near = racer
			})
			const off = near ? near.body.x - a.x : 0
			steer(Math.abs(off) < 4 ? 0 : Math.sign(off) * 0.8, 0.3)
			return
		}
		// Running into a wall on its plan: it thinks again, now.
		const walled =
			a.aim !== undefined &&
			((a.aim < 0 && a.x <= LEFT + ANIMAL_ROOM + 2) ||
				(a.aim > 0 && a.x >= RIGHT - ANIMAL_ROOM - 2))
		if (ticks >= a.until || walled) planSheep(a, kind, keep)
		if (a.aim === undefined) {
			// Grazing, or wandering a few steps.
			const off = a.to - a.x
			steer(Math.abs(off) < 6 ? 0 : Math.sign(off) * WANDER.sheep * keep)
		} else steer(a.aim * keep, 0.2)
	}
	/**
	 * A sheep thinking what to do, now and then, not every moment: away from
	 * whoever's after it, as it sees them just then; cornered, back past
	 * them, or over their heads; jumped at, a hop away; or, nobody near,
	 * grazing or wandering a little. It keeps to that till it thinks again,
	 * a little sooner each round.
	 */
	function planSheep(
		a: Animal,
		kind: ReturnType<typeof sheepIn>,
		keep: number,
	) {
		const ticks = world.ticks()
		a.until =
			ticks + kind.thinks[0] + Math.floor(Math.random() * kind.thinks[1])
		let push = 0
		let nearest: Racer | undefined
		racers.forEach((racer, i) => {
			if (!hunting(racer, i)) return
			const dx = a.x - racer.body.x
			if (Math.abs(dx) > kind.sees) return
			push += (Math.sign(dx) || 1) * (1 - Math.abs(dx) / kind.sees)
			if (!nearest || Math.abs(dx) < Math.abs(a.x - nearest.body.x))
				nearest = racer
		})
		if (!nearest) {
			a.aim = undefined
			a.to =
				Math.random() < 0.5
					? Math.max(
							LEFT + 60,
							Math.min(RIGHT - 60, a.x + (Math.random() - 0.5) * 240),
						)
					: a.x
			return
		}
		const n = nearest.body
		const away = Math.sign(push) || Math.sign(a.x - n.x) || a.facing
		const room = away > 0 ? RIGHT - ANIMAL_ROOM - a.x : a.x - LEFT - ANIMAL_ROOM
		const gap = Math.abs(a.x - n.x)
		// Jumped at, close: a hop away, if it knows to.
		if (
			kind.dodges &&
			!n.grounded &&
			gap < 110 &&
			Math.random() < kind.dodges
		) {
			a.aim = away * kind.run
			hop(a, away * kind.run * 1.3 * keep, HOP_UP * 0.75)
			return
		}
		// Cornered, against a wall with someone coming: over their head, if
		// it knows to, or back past them, quick.
		if (room < 70 && gap < kind.sees * 0.7) {
			a.aim = -away * kind.run * 1.2
			if (kind.hopsOver && gap < 110 && Math.random() < 0.4)
				hop(a, -away * (kind.run + 1.5) * keep)
			return
		}
		// Off away from them, at a run; or, not that bothered yet, a trot.
		a.aim = away * kind.run * (gap < kind.sees * 0.5 ? 1 : 0.6)
	}
	function moveDecoy(a: Animal) {
		const ticks = world.ticks()
		const steer = (target: number) => {
			if (a.lift > 0) return
			a.vx += (target - a.vx) * GRIP
		}
		if (ticks >= a.until) {
			// Off somewhere new: a pig in among the sheep, more often than not; a
			// cow anywhere, or stood grazing.
			const sheep = show.animals.filter(
				(s) => s.kind === 'sheep' && s.stage !== 'off',
			)
			const near =
				a.kind === 'pig' && sheep.length && Math.random() < 0.6
					? sheep[Math.floor(Math.random() * sheep.length)].x
					: LEFT + 60 + Math.random() * (RIGHT - LEFT - 120)
			a.to = a.kind === 'cow' && Math.random() < 0.4 ? a.x : near
			a.until = ticks + 50 + Math.floor(Math.random() * 80)
		}
		const off = a.to - a.x
		steer(Math.abs(off) < 6 ? 0 : Math.sign(off) * WANDER[a.kind])
	}

	// --- Runners and animals meeting -------------------------------------------
	function meet() {
		racers.forEach((racer, i) => {
			if (!hunting(racer, i) || ridingOf(i)) return
			const b = racer.body
			// Come down onto an animal's back: up on it, riding.
			if (!b.grounded && b.vy > 0) {
				const landed = show.animals.find((a) => {
					if (a.rider >= 0 || a.stage === 'off') return false
					if (a.kind !== 'sheep' && into() >= PUFFED_AT) return false
					if (a.id === leftFrom[i] && now() - leftAt[i] < REMOUNT_TICKS)
						return false
					if (a.x < LEFT || a.x > RIGHT) return false
					const top = GROUND_Y - a.lift - backOf(a)
					return (
						Math.abs(b.x - a.x) < reachOf(a) &&
						lastFeet[i] <= top + 4 &&
						b.feetY >= top - 4
					)
				})
				if (landed) {
					mount(i, landed)
					return
				}
			}
			// Stood about, past the clock, nobody on a sheep: up on one that's
			// plodded up to them, so it ends.
			if (b.grounded && into() >= NUDGED_AT) {
				const sheep = show.animals.find(
					(a) =>
						a.kind === 'sheep' &&
						a.rider < 0 &&
						a.stage === 'free' &&
						Math.abs(a.x - b.x) < REACH.sheep,
				)
				if (sheep) {
					mount(i, sheep)
					return
				}
			}
			// Squeeze past a cow, slowly; run into a pig, and it trips you up.
			for (const a of show.animals) {
				// A stray ride: no bother, run past it.
				if (a.kind === 'sheep' || a.kind === 'ride' || a.stage === 'off')
					continue
				const top = GROUND_Y - a.lift - backOf(a)
				if (b.feetY < top + 8) continue
				const dx = b.x - a.x
				if (a.kind === 'cow') {
					if (Math.abs(dx) >= REACH.cow + HITBOX_HALF_WIDTH) continue
					if (Math.abs(b.vx) > COW_SQUEEZE) {
						b.vx = Math.sign(b.vx) * COW_SQUEEZE
						say(a, 'Moo!')
					}
				} else if (Math.abs(dx) < REACH.pig && b.grounded && b.stumble === 0) {
					b.stumble = STUMBLE_TICKS
					b.vx *= 0.3
					say(a, 'Oink!')
					play('stumble')
				}
			}
		})
	}

	// --- The seagull ------------------------------------------------------------
	/** How far under the seagull's feet whoever it's carrying hangs: their feet. */
	const hangs = (racer: Racer) => tallOf(racer) + 8 * (racer.body.scale ?? 1)
	/**
	 * A seagull each for `losers`, one a moment after another, from all
	 * over the sky: in from beyond each of them, the next from the other
	 * side, higher or lower, nearer or further off.
	 */
	function swoopFor(losers: number[]) {
		for (const i of losers) {
			const on = ridingOf(i)
			if (on) {
				dismount(on, false)
				on.stage = 'free'
			}
		}
		// Left to right, so the gulls coming in from either side cross less.
		const sorted = [...losers].sort(
			(a, b) => racers[a].body.x - racers[b].body.x,
		)
		sorted.forEach((i, k) => {
			const b = racers[i].body
			const out = b.x < START_X ? -1 : 1
			const side = k % 2 ? -out : out
			const from = {
				x: b.x + side * (300 + (k % 3) * 110),
				y: -40 - ((k * 37) % 90),
			}
			show.gulls.push({
				id: nextGull++,
				x: from.x,
				y: from.y,
				stage: 'diving',
				since: now() + k * GULL_STAGGER,
				facing: side > 0 ? -1 : 1,
				holding: -1,
				from,
				to: { x: b.x, y: b.feetY - tallOf(racers[i]) - 6 },
				target: i,
			})
			if (k < 3)
				world.popup(
					'Squawk!',
					Math.max(LEFT + 40, Math.min(RIGHT - 40, from.x)),
					60 + k * 24,
				)
		})
		losing = losers
		toStage('swoop')
		play('whoosh')
	}
	/** Where the next out stands, up on the wall: past eight, a step along from one taken. */
	const spotFor = (k: number) =>
		WALL_SPOTS[k % WALL_SPOTS.length] + Math.floor(k / WALL_SPOTS.length) * 10
	/**
	 * Up on the wall, out, half their size: running about along the walls'
	 * walks, and jumping, as they like, the engine's floor nowhere near. Up
	 * a ledge onto a gatehouse tower, over the arch, and down to the other
	 * wall; and onto each other's heads, the one landed on sat down a
	 * moment. On the Host only.
	 */
	const walkers = new Map<
		number,
		{
			x: number
			feet: number
			vx: number
			vy: number
			wasUp: boolean
			/** Stood on something, to jump off. */
			on: boolean
			/** Sat down, landed on, for so many ticks more. */
			sat: number
		}
	>()
	function onWall(racer: Racer, k: number) {
		const i = racers.indexOf(racer)
		let w = walkers.get(i)
		if (!w) {
			w = {
				x: spotFor(k),
				feet: CASTLE_WALL_WALK,
				vx: 0,
				vy: 0,
				wasUp: true,
				on: true,
				sat: 0,
			}
			walkers.set(i, w)
			// Facing in over the green, to start with.
			racer.body.facing = w.x < START_X ? 1 : -1
		}
		if (w.sat > 0) w.sat--
		const held = w.sat > 0 ? IDLE : racer.controls()
		const way = Number(held.right) - Number(held.left)
		w.vx += (way * WALL_RUN - w.vx) * WALL_GRIP
		if (Math.abs(w.vx) < 0.05) w.vx = 0
		if (held.up && !w.wasUp && w.on) {
			w.vy = -WALL_JUMP
			play('jump')
		}
		w.wasUp = held.up
		// Along, as far as the walls go; stopped by a tower's stone, coming
		// at it from beside it, below its top.
		const lastX = w.x
		const lastFeet = w.feet
		let x = Math.max(WALKS_FROM + 6, Math.min(WALKS_TO - 6, w.x + w.vx))
		for (const walk of WALKS) {
			if (!walk.solid || lastFeet <= walk.y) continue
			if (x + WALL_HALF <= walk.from || x - WALL_HALF >= walk.to) continue
			x = lastX <= walk.from ? walk.from - WALL_HALF : walk.to + WALL_HALF
			w.vx = 0
		}
		w.x = x
		w.vy += WALL_FALL
		w.feet += w.vy
		w.on = false
		if (w.vy > 0) {
			// Onto someone's head, coming down on it: bounced up off it, and
			// them sat down.
			for (const [j, o] of walkers) {
				if (j === i || o.sat > 0) continue
				const head = o.feet - tallOf(racers[j])
				if (Math.abs(o.x - w.x) >= WALL_HEADS) continue
				if (lastFeet > head || w.feet < head) continue
				w.feet = head
				w.vy = -WALL_BOUNCE
				o.sat = WALL_SAT
				o.vx = 0
				play('stomp')
				break
			}
		}
		if (w.vy > 0) {
			// Down onto the first walk under them, from above it.
			let land: number | undefined
			for (const walk of WALKS)
				if (
					w.x >= walk.from &&
					w.x <= walk.to &&
					lastFeet <= walk.y &&
					w.feet >= walk.y &&
					(land === undefined || walk.y < land)
				)
					land = walk.y
			if (land !== undefined) {
				w.feet = land
				w.vy = 0
				w.on = true
			}
		}
		const b = racer.body
		b.x = w.x
		b.feetY = w.feet
		b.vx = w.vx
		b.vy = w.vy
		b.held = 2
		b.carried = 0
		b.ducking = w.sat > 0
		b.jumping = !w.on
		b.grounded = w.on
		b.knockedDown = 0
		b.stumble = 0
		b.scale = OUT_SCALE
		if (way) b.facing = way > 0 ? 1 : -1
		b.celebrating = false
	}
	function moveGull(g: Gull) {
		const share = gullShare(g, now())
		const ease = (u: number) => u * u * (3 - 2 * u)
		const along = (u: number) => g.from.x + (g.to.x - g.from.x) * u
		const down = (u: number) => g.from.y + (g.to.y - g.from.y) * u
		switch (g.stage) {
			case 'diving': {
				// Down at them, swept back, faster the further down.
				g.x = along(share)
				g.y = down(Math.sin((share * Math.PI) / 2))
				if (share >= 1) {
					const i = g.target
					const racer = racers[i]
					if (!racer) break
					// Its spot: after everyone up there, and anyone on the way.
					const k =
						show.outs.length +
						show.gulls.filter((o) => o.stage === 'carrying').length
					g.stage = 'carrying'
					g.since = now()
					g.holding = i
					g.from = { x: g.x, y: g.y }
					const spot = spotFor(k)
					g.to = { x: spot, y: CASTLE_WALL_WALK - hangsAt(racer, OUT_SCALE) }
					g.facing = spot > g.x ? 1 : -1
					world.popup('Squawk!', g.x, g.y - 30)
					play('honk')
				}
				break
			}
			case 'carrying': {
				// Up and over, onto the wall: higher in the middle of it.
				const u = ease(share)
				g.x = along(u)
				g.y = down(u) - Math.sin(share * Math.PI) * 90
				const racer = racers[g.holding]
				if (racer) {
					const b = racer.body
					b.scale = carriedScale(share)
					b.carried = 2
					b.held = 2
					b.x = g.x
					b.feetY = g.y + hangs(racer)
					b.vx = 0
					b.vy = 0
					b.grounded = false
					b.ducking = false
					b.knockedDown = 0
					b.stumble = 0
					b.facing = g.facing
				}
				if (share >= 1 && racer) {
					// Let go, up on the wall: out.
					const i = g.holding
					show.outs.push(i)
					show.outRounds.push(show.round)
					outAt[i] = now()
					onWall(racer, show.outs.length - 1)
					g.holding = -1
					leave(g)
					play('groan')
					// The last of them up there: on.
					if (
						!show.gulls.some(
							(o) => o.stage === 'diving' || o.stage === 'carrying',
						)
					)
						afterOut()
				}
				break
			}
			case 'fetching': {
				const u = ease(share)
				const winner = racers[show.winner]
				if (winner) {
					// Keeping over their head, wherever they are.
					g.to = {
						x: winner.body.x,
						y: winner.body.feetY - tallOf(winner) - CROWN_HANG,
					}
				}
				g.x = along(u)
				g.y = down(u) - Math.sin(share * Math.PI) * 40
				if (now() - g.since >= FETCH_TICKS + CROWN_HOVER && winner) {
					// Let go: the crown on their head.
					winner.body.hat = { kind: 'crown' }
					g.holding = -1
					leave(g)
					world.popup(
						solo && !winner.bot ? 'You win!' : `${winner.runner.name} wins!`,
						winner.body.x,
						winner.body.feetY - 130,
					)
					play('finished')
					decide()
				}
				break
			}
			case 'leaving': {
				g.x += g.facing * 6
				g.y -= 4
				if (g.y < -80) show.gulls = show.gulls.filter((o) => o !== g)
				break
			}
		}
	}
	/** How far under the seagull's feet someone hangs, drawn `scale` their size. */
	const hangsAt = (racer: Racer, scale: number) =>
		(racer.runner.sprite.height * RUNNER_SCALE + 8) * scale
	const leave = (g: Gull) => {
		g.stage = 'leaving'
		g.since = now()
	}
	/** How far over the winner's head the crown hangs from the seagull's feet. */
	const CROWN_HANG = 26

	/** Who's not on a sheep at the end of the round, to be carried off. */
	let losing: number[] = []

	/** Someone's gone up on the wall: on to the next round, or it's over. */
	function afterOut() {
		toStage('scatter')
		// Everyone hops off, and the animals run off.
		for (const a of show.animals) {
			if (a.rider >= 0) dismount(a, false)
			a.stage = 'off'
		}
	}
	/** After the animals have gone: a winner crowned, or it's ended, or the next round. */
	function nextRound() {
		// Last one standing: played on to the end, whoever's out.
		// Nobody left, all out together at the last: nobody crowned.
		const left = alive()
		if (left.length <= 1) {
			show.winner = left[0] ? racers.indexOf(left[0]) : -1
			toStage('crowning')
			fetchCrown()
			return
		}
		show.round++
		middle = lineUp(left)
		toStage('regroup')
	}
	function fetchCrown() {
		const winner = racers[show.winner]
		if (!winner) {
			decide()
			return
		}
		const b = winner.body
		const side = b.x < START_X ? 1 : -1
		const from = { x: b.x + side * 600, y: 120 }
		show.gulls.push({
			id: nextGull++,
			x: from.x,
			y: from.y,
			stage: 'fetching',
			since: now(),
			facing: side > 0 ? -1 : 1,
			holding: GULL_CROWN,
			from,
			to: { x: b.x, y: b.feetY - tallOf(winner) - CROWN_HANG },
			target: -1,
		})
		world.popup('Squawk!', b.x, 80)
		play('whoosh')
	}
	function decide() {
		if (world.order()) return
		show.stage = 'over'
		// The winner (or whoever's still in), then the out, the last out first.
		const order = [
			...alive(),
			...show.outs
				.map((i, k) => ({ i, round: show.outRounds[k] ?? 0, k }))
				.sort((a, b) => b.round - a.round || b.k - a.k)
				.map(({ i }) => racers[i]),
		].filter((r) => !herdBot(r))
		world.setOrder(order)
		world.decidedAt = world.ticks()
		const winner = racers[show.winner]
		if (winner && !winner.bot && !world.preview) collect('hat:crown')
	}

	// --- Places -----------------------------------------------------------------
	/** Which round `racer` went out in (0 not). */
	const outIn = (i: number) => {
		const k = show.outs.indexOf(i)
		return k < 0 ? 0 : (show.outRounds[k] ?? 0)
	}
	/**
	 * Where `racer` came: anyone still in at the end shares first; the out,
	 * by the round they went out in, sharing it with whoever went with them.
	 */
	function placeOf(racer: Racer) {
		const round = outIn(racers.indexOf(racer))
		if (!round) return 1
		const better = racers.filter((_, j) => {
			const theirs = outIn(j)
			return !theirs || theirs > round
		}).length
		return better + 1
	}

	// --- The bot -----------------------------------------------------------------
	const skills = new Map<string, number>()
	const skillOf = (racer: Racer) => {
		let skill = skills.get(racer.id)
		if (skill === undefined) {
			skill = 0.3 + Math.random() * 0.7
			skills.set(racer.id, skill)
		}
		return skill
	}
	/** What each bot's after, and till when it thinks again, by the world's ticks: a little late, as people are. */
	const plans = new Map<
		string,
		{ target: number; head: boolean; until: number }
	>()
	/** Till when each bot's holding jump. */
	const jumps = new Map<string, number>()
	/** How long, about, from a jump to coming down onto a sheep's back, and onto a sat rider's head. */
	const TO_BACK = 36
	const TO_HEAD = 28

	/** Where each bot up on the wall's strolling to, and when it next thinks of somewhere else. */
	const strolls = new Map<string, { to: number; at: number }>()
	/** Up on the wall, a bot: stood watching, now and then off along it a bit. */
	function stroll(racer: Racer): Controls {
		const ticks = world.ticks()
		const b = racer.body
		let s = strolls.get(racer.id)
		if (!s || ticks >= s.at) {
			// Somewhere near, mostly; now and then over the gatehouse, to the
			// other wall.
			const r = Math.random()
			s = {
				to:
					r < 0.4
						? b.x
						: r < 0.85
							? b.x + (Math.random() - 0.5) * 120
							: WALKS_FROM + Math.random() * (WALKS_TO - WALKS_FROM),
				at: ticks + 120 + Math.floor(Math.random() * 180),
			}
			strolls.set(racer.id, s)
		}
		const dx = s.to - b.x
		// Up, a fresh press now and then, against stone, to get up it.
		const stuck = Math.abs(dx) > 4 && Math.abs(b.vx) < 0.5
		return {
			...IDLE,
			left: dx < -4,
			right: dx > 4,
			up: stuck && ticks % 24 < 12,
		}
	}

	function bot(racer: Racer): Controls {
		if (isOut(racers.indexOf(racer))) return stroll(racer)
		if (world.order() || show.stage !== 'herding') return IDLE
		const i = racers.indexOf(racer)
		if (isOut(i)) return stroll(racer)
		const b = racer.body
		const ticks = world.ticks()
		const skill = skillOf(racer)
		const riding = ridingOf(i)
		// On a pig or a cow by mistake: leap off it, towards the nearest sheep,
		// pressing jump now and then.
		if (riding && riding.kind !== 'sheep') {
			const sheep = show.animals
				.filter((a) => a.kind === 'sheep' && a.rider < 0 && a.stage !== 'off')
				.sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0]
			const go = sheep ? Math.sign(sheep.x - b.x) : 0
			const press = Math.floor(ticks / (6 + 10 * (1 - skill))) % 2 === 0
			// A stray ride jumps with them: down, off it, instead.
			const stray = riding.kind === 'ride'
			return {
				...IDLE,
				left: go < 0,
				right: go > 0,
				up: press && !stray,
				down: press && stray,
			}
		}
		if (riding) {
			// Riding: away from anyone on foot coming, and back past them,
			// cornered; jumping, as they jump at it.
			let near: Racer | undefined
			racers.forEach((r, k) => {
				if (!hunting(r, k)) return
				if (!near || Math.abs(r.body.x - b.x) < Math.abs(near.body.x - b.x))
					near = r
			})
			if (!near || Math.abs(near.body.x - b.x) > 120 + 120 * skill) return IDLE
			const away = Math.sign(b.x - near.body.x) || 1
			const room = away > 0 ? RIGHT - b.x : b.x - LEFT
			const way = room < 80 ? -away : away
			const n = near.body
			const leap =
				!n.grounded &&
				n.vy < 0 &&
				Math.abs(n.x - b.x) < 90 &&
				Math.random() < 0.15 * skill
			return { ...IDLE, left: way < 0, right: way > 0, up: leap }
		}
		const jump = (hold = 20) => {
			if (b.grounded && ticks > (jumps.get(racer.id) ?? 0) + 4)
				jumps.set(racer.id, ticks + hold)
		}
		let plan = plans.get(racer.id)
		const targetOf = (p: { target: number; head: boolean }) =>
			show.animals.find((a) => a.id === p.target)
		const stale =
			!plan ||
			ticks >= plan.until ||
			(() => {
				const a = plan && targetOf(plan)
				return !a || (plan?.head ? a.rider < 0 : a.rider >= 0)
			})()
		if (stale) {
			// The nearest sheep nobody's on; none, a rider to knock off.
			const free = show.animals.filter(
				(a) =>
					a.kind === 'sheep' &&
					a.rider < 0 &&
					a.stage !== 'off' &&
					a.x > LEFT &&
					a.x < RIGHT,
			)
			const ridden = show.animals.filter(
				(a) =>
					a.kind === 'sheep' &&
					a.rider >= 0 &&
					now() - mountedAt[a.rider] > MOUNT_GRACE,
			)
			const pick = (among: Animal[]) =>
				among.reduce<Animal | undefined>(
					(best, a) =>
						!best ||
						Math.abs(a.x - b.x) + Math.random() * 60 * (1 - skill) <
							Math.abs(best.x - b.x)
							? a
							: best,
					undefined,
				)
			const target = pick(free) ?? pick(ridden)
			plan = {
				target: target?.id ?? -1,
				head: !free.length,
				until: ticks + 6 + Math.random() * 10 + (1 - skill) * 20,
			}
			plans.set(racer.id, plan)
		}
		const target = plan && targetOf(plan)
		if (!target || !plan) return IDLE
		const lead = plan.head ? TO_HEAD : TO_BACK
		const landsAt = target.x + target.vx * lead
		// Jump when they'd come down on it, give or take.
		if (b.grounded) {
			const miss = landsAt - (b.x + b.vx * lead)
			// Not if there's something else where they'd come down: they'd be
			// on that instead. The sharper they are, the likelier they see it.
			const landing = b.x + b.vx * lead
			const inTheWay = show.animals.some(
				(a) =>
					a !== target &&
					a.kind !== 'sheep' &&
					a.stage !== 'off' &&
					Math.abs(a.x + a.vx * lead - landing) < reachOf(a) + 6,
			)
			if (
				Math.abs(miss) < 16 + (1 - skill) * 30 &&
				Math.abs(target.x - b.x) < 260 &&
				!(inTheWay && Math.random() < 0.4 + 0.6 * skill)
			)
				jump()
		}
		const dx = (b.grounded ? landsAt : target.x + target.vx * 6) - b.x
		const go = Math.abs(dx) > 6 ? Math.sign(dx) : 0
		return {
			left: go < 0,
			right: go > 0,
			up: ticks < (jumps.get(racer.id) ?? 0),
			down: false,
		}
	}

	const run: MinigameRun = {
		id: 'sheep-herder',
		// The round's clock, read from the race's ticks every time, so it's
		// kept up with whatever stage it's at: counting down while it's
		// herded, stopped where it got to as the round ends, and full again
		// for the next.
		ticksLeft: () => {
			const t = into()
			if (show.stage === 'herding')
				return Math.max(0, Math.min(ROUND_TICKS, ROUND_TICKS - t))
			return show.stage === 'regroup' ? ROUND_TICKS : show.left
		},
		chip: (racer) => {
			const i = racers.indexOf(racer)
			if (isOut(i)) return 'Out'
			if (show.winner === i) return 'Winner'
			const riding = ridingOf(i)
			return !riding
				? 'On foot'
				: riding.kind === 'sheep'
					? 'Riding'
					: `On a ${nameOf(riding)}`
		},
		score: (racer) => {
			const i = racers.indexOf(racer)
			if (isOut(i)) return outIn(i)
			return 1000 + (show.winner === i ? 2 : onSheep(i) ? 1 : 0)
		},
		// Not on anyone out, or a rider just up; and only while there are sheep to be had.
		bounces: (racer, other) => {
			const i = racers.indexOf(racer)
			const k = racers.indexOf(other)
			if (show.stage !== 'herding' || isOut(i) || isOut(k)) return false
			if (ridingOf(i)) return false
			return !(ridingOf(k) && now() - mountedAt[k] < MOUNT_GRACE)
		},
		note: (racer) => {
			const i = racers.indexOf(racer)
			const k = outIn(i)
			const lasted = clock(k ? outAt[i] : now(), 'down')
			if (show.winner === i)
				return solo ? `Won the crown · ${lasted}` : 'Won the crown'
			if (k) return solo ? `Out in round ${k} · ${lasted}` : `Out in round ${k}`
			return decided() ? `Still in, round ${show.round}` : `Round ${show.round}`
		},
		timeNote: (racer) => {
			const i = racers.indexOf(racer)
			const k = outIn(i)
			if (show.winner === i) return 'Won the crown'
			if (k) return `Out in round ${k}`
			return decided() ? `Still in, round ${show.round}` : undefined
		},
		placeOf,
		done: (racer) => show.winner === racers.indexOf(racer) && decided(),
		out: (racer) => isOut(racers.indexOf(racer)),
		// Out, running and jumping about up on the wall.
		outMoves: true,
		announce: () => {
			const t = now() - show.since
			if (
				show.stage === 'herding' &&
				show.round === 1 &&
				t >= 0 &&
				t < SAID_FOR
			)
				return 'Ride a sheep!'
			if (show.stage === 'regroup' && t < SAID_FOR)
				return show.round === lastRound()
					? 'Final round!'
					: `Round ${show.round}`
			// The clock run out with nobody on a sheep: the first on stays in.
			if (
				show.stage === 'herding' &&
				t >= ROUND_TICKS &&
				t < ROUND_TICKS + SAID_FOR * 2
			)
				return 'First on a sheep stays in!'
			// The clock run out, the seagulls coming.
			if (show.stage === 'swoop' && show.left === 0 && t < SAID_FOR)
				return 'Time’s up!'
			if (show.stage === 'scatter' && t < SAID_FOR) {
				// Everyone out this round: by name, as many as fit.
				const gone = show.outs
					.filter((_, k) => show.outRounds[k] === show.round)
					.map((i) => racers[i])
				if (!gone.length) return undefined
				if (solo && gone.some((r) => !r.bot)) return 'You’re out!'
				if (gone.length === 1) return `${gone[0].runner.name} is out!`
				if (gone.length === 2)
					return `${gone[0].runner.name} and ${gone[1].runner.name} are out!`
				return `${gone.length} are out!`
			}
			return undefined
		},
		controls: (racer, held) => {
			const i = racers.indexOf(racer)
			if (isOut(i)) return IDLE
			// Between rounds: back to the middle, to start again together.
			if (show.stage === 'regroup') {
				const to = middle.get(racer.id)
				if (to === undefined) return IDLE
				const dx = to - racer.body.x
				return {
					...IDLE,
					left: dx < -4,
					right: dx > 4,
				}
			}
			// The seagull swooping, or bringing the crown: everyone stood watching.
			if (show.stage === 'swoop' || show.stage === 'crowning') return IDLE
			return held
		},
		bot,
		step() {
			if (world.phase() !== 'running') return
			const t = now()
			// Nobody past the walls.
			racers.forEach((racer, i) => {
				if (isOut(i)) return
				const b = racer.body
				if (b.x < LEFT) {
					b.x = LEFT
					b.vx = Math.max(0, b.vx)
				} else if (b.x > RIGHT) {
					b.x = RIGHT
					b.vx = Math.min(0, b.vx)
				}
			})

			if (!decided()) {
				// Bounced on, riding: knocked off, the sheep bolting.
				racers.forEach((racer, i) => {
					const bounced = racer.body.stomped > guarded[i]
					guarded[i] = racer.body.stomped
					const a = ridingOf(i)
					if (!bounced || !a || show.stage !== 'herding') return
					dismount(a, true)
					a.stage = 'bolting'
					a.bolt = Math.random() < 0.5 ? -1 : 1
					a.until = world.ticks() + BOLT_TICKS
					world.popup('Knocked off!', racer.body.x, racer.body.feetY - 90)
					say(a, 'Baa!')
					play('bleat')
				})
			}

			for (const a of show.animals) moveAnimal(a)
			if (show.stage === 'herding') meet()
			// Gone off the screen: gone.
			show.animals = show.animals.filter(
				(a) =>
					a.stage !== 'off' || (a.x > OFF_LEFT - 20 && a.x < OFF_RIGHT + 20),
			)
			// Riders, up on their sheep.
			for (const a of show.animals)
				if (a.rider >= 0) {
					const racer = racers[a.rider]
					if (racer) seat(racer, a)
				}
			for (const g of [...show.gulls]) moveGull(g)
			// The out, up on the wall.
			show.outs.forEach((i, k) => {
				const racer = racers[i]
				if (racer) onWall(racer, k)
			})

			switch (show.stage) {
				case 'herding': {
					// Every sheep ridden, or the clock's run out: whoever's not on
					// a sheep is out.
					const sheep = show.animals.filter((a) => a.kind === 'sheep')
					const ridden = sheep.length > 0 && sheep.every((a) => a.rider >= 0)
					// Long past the clock, still nobody on a sheep, everyone
					// running rings round them: whoever's nearest one is put on it.
					if (
						into() >= LAST_CALL &&
						!racers.some((_, i) => !isOut(i) && onSheep(i))
					) {
						let best: { i: number; a: Animal; gap: number } | undefined
						for (const a of sheep) {
							if (a.rider >= 0 || a.stage === 'off') continue
							racers.forEach((r, i) => {
								if (isOut(i) || ridingOf(i)) return
								const gap = Math.abs(r.body.x - a.x)
								if (!best || gap < best.gap) best = { i, a, gap }
							})
						}
						if (best) mount(best.i, best.a)
					}
					// Time up, and nobody at all on a sheep: not everyone out, so
					// there's always someone left. It goes on till someone's on
					// one, the rest out then.
					const timeUp =
						into() >= ROUND_TICKS &&
						racers.some((_, i) => !isOut(i) && onSheep(i))
					if (into() === PUFFED_AT)
						for (const a of sheep) if (a.rider < 0) say(a, 'Puffed out!')
					// The sheep puffed out: anything else ridden shakes its rider
					// off, and won't be got on again, so they're after a sheep.
					if (into() >= PUFFED_AT)
						for (const a of show.animals)
							if (a.kind !== 'sheep' && a.rider >= 0) {
								say(a, callOf(a))
								dismount(a, false)
								a.stage = 'free'
							}
					if (ridden || timeUp) {
						show.left = Math.max(0, ROUND_TICKS - into())
						const losers = racers.flatMap((_, i) =>
							!isOut(i) && !onSheep(i) ? [i] : [],
						)
						for (const a of show.animals)
							if (a.stage !== 'ridden') {
								a.to = a.x
								a.until = world.ticks() + 999
							}
						if (losers.length) swoopFor(losers)
						else afterOut()
						if (timeUp) play('red')
					}
					break
				}
				case 'swoop': {
					// The losers, stood still for it, each waiting for their
					// seagull; everyone else, sat where they are.
					for (const i of losing) {
						const racer = racers[i]
						if (!racer || isOut(i)) continue
						const g = show.gulls.find((o) => o.target === i)
						if (g && g.stage !== 'diving') continue
						racer.body.held = 2
						racer.body.vx = 0
						// Diving at wherever they've got to.
						if (g)
							g.to = {
								x: racer.body.x,
								y: racer.body.feetY - tallOf(racer) - 6,
							}
					}
					for (const a of show.animals) if (a.stage !== 'off') a.vx *= 0.8
					break
				}
				case 'scatter': {
					if (t - show.since >= SCATTER_TICKS && !show.animals.length)
						nextRound()
					break
				}
				case 'regroup': {
					if (t - show.since >= REGROUP_TICKS) {
						toStage('herding')
						herdIn()
						for (const racer of alive())
							racer.body.facing = racer.body.x < START_X ? -1 : 1
					}
					break
				}
			}
			racers.forEach((racer, i) => {
				racer.body.celebrating = show.winner === i && decided()
				lastFeet[i] = racer.body.feetY
			})
		},
		frame(): MinigameFrame {
			const r1 = (n: number) => Math.round(n * 10) / 10
			return {
				herd: [
					show.round,
					HERD_STAGES.indexOf(show.stage),
					show.since,
					show.winner,
					show.left,
				],
				herdAnimals: show.animals.map((a) => [
					a.id,
					ANIMAL_KINDS.indexOf(a.kind),
					r1(a.x),
					r1(a.lift),
					r1(a.vx),
					a.facing,
					ANIMAL_STAGES.indexOf(a.stage),
					a.rider,
					Math.round(a.tired * 100),
					a.rare ? 1 : 0,
					a.ride,
				]),
				herdGulls: show.gulls.map((g) => [
					g.id,
					r1(g.x),
					r1(g.y),
					GULL_STAGES.indexOf(g.stage),
					g.since,
					g.facing,
					g.holding,
				]),
				herdOuts: [...show.outs],
				herdOutRounds: [...show.outRounds],
			}
		},
		apply(a, b, share) {
			if (a.herd) {
				const [round, stage, since, winner, left] = a.herd
				show.round = round
				show.stage = HERD_STAGES[stage] ?? 'herding'
				show.since = since
				show.winner = winner
				show.left = left ?? ROUND_TICKS
			}
			if (a.herdAnimals) {
				const next = new Map((b?.herdAnimals ?? []).map((n) => [n[0], n]))
				show.animals = a.herdAnimals.map((n) => {
					const to = next.get(n[0])
					const mix = (k: number) => (to ? n[k] + (to[k] - n[k]) * share : n[k])
					return {
						id: n[0],
						kind: ANIMAL_KINDS[n[1]] ?? 'sheep',
						x: mix(2),
						lift: mix(3),
						vx: n[4],
						vy: 0,
						facing: n[5] > 0 ? 1 : -1,
						stage: ANIMAL_STAGES[n[6]] ?? 'free',
						since: 0,
						rider: n[7],
						tired: n[8] / 100,
						rare: n[9] === 1,
						ride: n[10] ?? -1,
						to: n[2],
						until: 0,
						bolt: 0,
						saidAt: 0,
					}
				})
			}
			if (a.herdGulls) {
				const next = new Map((b?.herdGulls ?? []).map((n) => [n[0], n]))
				show.gulls = a.herdGulls.map(
					([id, x, y, stage, since, facing, holding]) => {
						const to = next.get(id)
						const mix = (from: number, k: number) =>
							to && to[3] === stage ? from + (to[k] - from) * share : from
						return {
							id,
							x: mix(x, 1),
							y: mix(y, 2),
							stage: GULL_STAGES[stage] ?? 'leaving',
							since,
							facing: facing > 0 ? 1 : -1,
							holding,
							from: { x, y },
							to: { x, y },
							target: -1,
						}
					},
				)
			}
			if (a.herdOuts) show.outs = [...a.herdOuts]
			if (a.herdOutRounds) show.outRounds = [...a.herdOutRounds]
			// Drawn as big as they are: half, up on the wall; shrinking, carried up there.
			racers.forEach((racer, i) => {
				const g = show.gulls.find(
					(o) => o.stage === 'carrying' && o.holding === i,
				)
				racer.body.scale = isOut(i)
					? OUT_SCALE
					: g
						? carriedScale(gullShare(g, now()))
						: undefined
				racer.body.celebrating = show.winner === i && decided()
			})
		},
	}
	return run
}
