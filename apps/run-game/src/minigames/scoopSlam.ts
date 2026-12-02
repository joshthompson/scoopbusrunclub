import type { PlatformDefinition } from '../courses/types'
import type { Collectable } from '../game/collectables'
import { HITBOX_HALF_WIDTH, START_X, TICK_MS } from '../game/constants'
import type { Hat } from '../game/hats'
import { STOMPED_GUARD } from '../game/pack'
import { type Racer, type World, bodyHeight } from '../game/world'
import type { Controls } from '../input'
import { collect } from '../saved/collected'
import { play } from '../sfx'
import {
	ARENA_LEFT,
	ARENA_WALLS,
	PLAIN_ARENA,
	arenaCourse,
	inRandomOrder,
} from './arena'
import { clock } from './clock'
import { TANNOY_FOR, type TannoyKind, createTannoy } from './slamTannoy'
export { TANNOY_FOR }
import {
	IDLE,
	type Minigame,
	type MinigameFrame,
	type MinigameRun,
} from './types'

/**
 * Scoop Slam: a wrestling ring under the lights, in an arena packed with a
 * crowd you can only make out as rows of silhouettes in the dark, bluer
 * and darker the further back they are. Everyone starts with 100 HP.
 * Bounce on someone's head, or clothesline them, running flat out; grab
 * the power-ups thrown into the ring (fika for HP, a hammer hat that
 * swings both ways, a metal helmet, a boxing glove, spring shoes, an
 * energy drink, a bubble shield, a short sword hat that hurts whoever
 * bounces on you, not you), watch for the banana peels, the bucket
 * that goes over your head and the buckets of ice, and dodge the bombs,
 * the lights that fall off the rigging when someone jumps up onto it, and El Pingüino, a
 * penguin in a lucha libre mask, sliding across the ring on his belly.
 * The ropes are elastic: run into them, push, and let go, and they sling
 * you back across the ring. The lower someone's HP, the further a hit
 * throws them, and thrown hard enough, over the top rope, they're out of
 * the ring. At 0 HP, they're KO'd. Last one standing wins; or after a
 * minute and a half, whoever's got the most HP left. The ring's up on a
 * stage, and two commentators sit at a table on the floor in front of it,
 * their backs to us, facing it, calling it all (see `slamTannoy`), their
 * words over their heads, under the stage.
 */

/**
 * How far up the screen the ring's raised, in px, over a plain arena's
 * floor: the camera looking that much lower, leaving room under the stage
 * for the commentators' table, and their words, clear of the clock up top.
 */
export const STAGE_RAISE = 96

/** How long it goes on, at most: a minute and a half. */
export const SLAM_TICKS = Math.round(90_000 / TICK_MS)
/** Everyone's HP, to start with, and at most. */
export const HP_MAX = 100

// --- The ring ------------------------------------------------------------

/** Where the ropes are, either side, across the world. */
export const ROPE_LEFT = ARENA_WALLS.left
export const ROPE_RIGHT = ARENA_WALLS.right
/** How high each rope is over the mat, bottom to top: over the top one, and out. */
export const ROPE_HEIGHTS = [26, 52, 78]
export const TOP_ROPE = ROPE_HEIGHTS[ROPE_HEIGHTS.length - 1]
/**
 * How the ropes give: pushed into, they pull back this much a tick for
 * each px they're stretched, and much harder past `ROPE_SOFT`; stretched
 * no further than `ROPE_MOST`.
 */
const ROPE_PULL = 0.0045
const ROPE_SOFT = 30
const ROPE_STIFF = 0.03
export const ROPE_MOST = 46
/**
 * Let go of, stretched at least `SLING_FROM`, they sling whoever was in
 * them back out across the ring, faster the further they were stretched,
 * up to `SLING_MOST`.
 */
const SLING_FROM = 10
const SLING_BASE = 3
const SLING_PER_PX = 0.14
const SLING_MOST = 9.6
/** Thrown out over the ropes: how near the screen's edge they come to rest, clear of the corner posts. */
const OUTSIDE_IN = 30
/**
 * Thrown out after the first on that side: down on the floor in front of
 * the stage, how far from the screen's edge the first lies, how far apart
 * (a body's length, lying flat), and how many fit before the commentators'
 * table.
 */
const FLOOR_FROM = 40
const FLOOR_APART = 76
const FLOOR_FITS = 4

// --- Where it's played: gantries and rigging --------------------------------

/**
 * The platforms, by where they are across the screen: a steel gantry
 * either side, low, a wide one over the middle, higher, its ends over
 * theirs, and the lighting rig, the highest, right across, got onto from
 * the middle one.
 */
export const GANTRY_SPOTS = [
	{ from: 170, width: 170, height: 84 },
	{ from: 620, width: 170, height: 84 },
	{ from: 310, width: 340, height: 160 },
	{ from: 110, width: 740, height: 236 },
]
/** Which of them is the lighting rig. */
export const RIG = 3
const PLATFORMS: PlatformDefinition[] = GANTRY_SPOTS.map((g) => ({
	x: ARENA_LEFT + g.from,
	width: g.width,
	height: g.height,
	unseen: true,
}))
/** How deep the rig's truss is, under its top: the lights hang from its bottom. */
export const RIG_DEEP = 20

/** The loose lights, by where they hang across the screen, under the rig. */
export const LIGHT_SPOTS = [140, 480, 820]
/** How big a light is, hanging. */
export const LIGHT_WIDE = 24
export const LIGHT_TALL = 22
/**
 * How likely someone landing on the rig shakes a light loose; how long it
 * shakes before it falls; how fast it falls; and how long it lies smashed
 * before another's hung in its place.
 */
const LOOSENS = 0.45
export const SHAKES_FOR = 50
const LIGHT_GRAVITY = 0.5
export const REHUNG_AFTER = Math.round(18_000 / TICK_MS)

// --- What's thrown in --------------------------------------------------------

/**
 * What's thrown into the ring: fika, the two hats, bombs, and the newer
 * things: a boxing glove, banana peel, a bucket for your head, spring
 * shoes, an energy drink, a bucket of ice and a shield. Frames send a kind as its place here.
 */
export const SLAM_ITEMS = [
	'fika',
	'hammer',
	'helmet',
	'bomb',
	'glove',
	'banana',
	'bucket',
	'spring',
	'turbo',
	'ice',
	'shield',
	'chair',
	'sword',
] as const
export type SlamItemKind = (typeof SLAM_ITEMS)[number]
/** What can be had, worn for a while: the picked-up things. A frame sends one as its place here, plus one. */
export const SLAM_POWERS = [
	'hammer',
	'helmet',
	'glove',
	'spring',
	'turbo',
	'shield',
	'bucket',
	'chair',
	'sword',
] as const
export type SlamPower = (typeof SLAM_POWERS)[number]
/** How long each lasts (the shield, till it's hit). */
export const POWER_TICKS: Record<SlamPower, number> = {
	hammer: 420,
	helmet: 480,
	glove: 450,
	spring: 480,
	turbo: 360,
	shield: 720,
	bucket: 240,
	chair: Math.round(5_000 / TICK_MS),
	sword: 480,
}
/** What's said on picking each up. */
const POWER_SAYS: Record<SlamPower, string> = {
	hammer: 'Hammer time!',
	helmet: 'Metal helmet!',
	glove: 'Boxing glove!',
	spring: 'Spring shoes!',
	turbo: 'Turbo!',
	shield: 'Shield up!',
	bucket: 'Bucket head!',
	chair: 'Wooden chair!',
	sword: 'En garde!',
}
/** The collectable each is had as, picked up (see `game/collectables`). */
export const POWER_COLLECTABLE = {
	hammer: 'hat:hammerHat',
	helmet: 'hat:metalHelmet',
	bucket: 'hat:slamBucket',
	sword: 'hat:slamSword',
	glove: 'item:boxingGlove',
	spring: 'item:springShoes',
	turbo: 'item:turboDrink',
	shield: 'item:bubbleShield',
	chair: 'item:woodenChair',
} as const satisfies Record<SlamPower, Collectable>
const POWER_TANNOY: Record<SlamPower, TannoyKind> = {
	hammer: 'pickHammer',
	helmet: 'pickHelmet',
	glove: 'pickGlove',
	spring: 'pickSpring',
	turbo: 'pickTurbo',
	shield: 'pickShield',
	bucket: 'pickBucket',
	chair: 'pickChair',
	sword: 'pickSword',
}
/** The boxing glove: how fast to be running to punch, how far in front it reaches, how hard it hits and throws, how long between punches on one person. */
const GLOVE_SPEED = 2.5
const GLOVE_REACH = 32
const GLOVE_HURTS = 12
const GLOVE_THROWS = 9
const GLOVE_GUARD = 45
/** Spring shoes: how much higher a jump goes, at most. */
const SPRING_JUMP = 1.3
const SPRING_MOST = 13
/** The energy drink: how much further each step takes them, running. */
const TURBO_EXTRA = 0.45
/** A banana peel's slip: how fast it takes them, how long they're down. */
const SLIP_SPEED = 8.5
const SLIP_DOWN = 50
/** A bucket over the head: how much of their speed they keep each tick, on the ground, plodding about. */
const BUCKET_SLOW = 0.85
/** A spilled bucket of ice: how far it spreads either side of where it landed, and how long it lasts. */
export const ICE_HALF = 70
export const ICE_LASTS = 480
/** How fast things fall, thrown in, and how fast at most. */
const ITEM_GRAVITY = 0.32
const ITEM_FASTEST = 9
/**
 * The wooden chair: thrown in at some point in each of `CHAIR_WINDOWS` (by
 * how many seconds are left: from, to), so up to twice a game, each time
 * if there are at least `CHAIR_FIGHTING` still standing; how near someone
 * has to come, holding it, to smack them with it; how long it blinks
 * before it's gone, unused; and how long someone smacked flies at the
 * screen before they hit it.
 */
const CHAIR_WINDOWS: [from: number, to: number][] = [
	[65, 55],
	[35, 25],
]
const CHAIR_FIGHTING = 3
const CHAIR_REACH = 30
export const CHAIR_BLINKS = Math.round(2_000 / TICK_MS)
export const SMACK_FLIES = 30
/** How long the crack's on the screen, all told, and how long of that it's fading away. */
export const CRACK_LASTS = Math.round(10_000 / TICK_MS)
export const CRACK_FADES = Math.round(2_000 / TICK_MS)
/** How long something lies in the ring before it's gone, and blinks first. */
export const ITEM_LIES = 600
export const ITEM_BLINKS = 120
/** How many can be lying about at once. */
const MOST_ITEMS = 6
/**
 * How long between things thrown in, at first and by the end, give or
 * take a fifth; and how likely each is a bomb, at first and by the end.
 */
const ITEM_EVERY_FIRST = 210
const ITEM_EVERY_LAST = 110
const BOMBS_FIRST = 0.2
const BOMBS_LAST = 0.42
/** How near someone has to come to pick something up, or set a bomb off. */
const REACH = 20
/** How much HP a fika gives back. */
const FIKA_HP = 30
/** How long each hat lasts. */
export const HAMMER_TICKS = 420
export const HELMET_TICKS = 480
/** A bomb's fuse, landed: it goes off this long after, or as soon as anyone touches it. */
export const FUSE_TICKS = 150
/** How far a blast reaches, and how hard it hits at its middle. */
const BLAST_REACH = 92
const BLAST_HURTS = 30
/** How long a blast's drawn for. */
export const BLAST_TICKS = 40

// --- Hits --------------------------------------------------------------------

/** Bounced on, on the head: how much it hurts. */
const STOMP_HURTS = 15
/** Bouncing on someone in the sword hat: how much it hurts you, instead. */
const SWORD_HURTS = 15
/** How fast someone has to be running to clothesline someone, and how near. */
const CLOTHESLINE_SPEED = 5.6
const CLOTHESLINE_REACH = 24
const CLOTHESLINE_HURTS = 12
const CLOTHESLINE_PER_SPEED = 4
/** How long between one clothesline and the next on the same person, by the same person. */
const CLOTHESLINE_GUARD = 40
/** How long a clothesline leaves someone flat on their back. */
const CLOTHESLINE_DOWN = 45
/** How the hammer swings: a round trip, how far over each way (degrees), its handle's length, and how far down each side it hits. */
export const HAMMER_SWING = 34
export const HAMMER_ARC = 105
export const HAMMER_ARM = 30
const HAMMER_HITS_PAST = 62
const HAMMER_HURTS = 10
const HAMMER_GUARD = 30
/** A falling light: how much it hurts and how long it lays someone out. */
const LIGHT_HURTS = 30
const LIGHT_DOWN = 70
/** El Pingüino: how much he hurts, how long he lays someone out, how fast he slides. */
const PENGUIN_HURTS = 12
const PENGUIN_DOWN = 60
export const PENGUIN_SLIDE = 7
/** How near his middle someone has to be, and how low, to be bowled over. */
const PENGUIN_REACH = 22
const PENGUIN_TALL = 18
/** When he first comes, and how long between, at first and by the end, give or take a fifth. */
const PENGUIN_FIRST = Math.round(15_000 / TICK_MS)
const PENGUIN_EVERY_FIRST = 900
const PENGUIN_EVERY_LAST = 420
/** How long "El Pingüino!" is up as he comes. */
const PENGUIN_ANNOUNCED = 90
/**
 * How much harder everything hits as it goes on, by the end; how much
 * further a hit throws someone at no HP than at full; and with the metal
 * helmet on, how much of a hit and its throw they take.
 */
const HURTS_MORE = 0.6
const THROWN_MORE = 2.1
const HELMET_HURT = 0.35
const HELMET_THROWN = 0.45
/**
 * The commentators' wrap-up after the bell (see `wrapUp`): how long after
 * the bell it starts, so whatever's just been said is seen; how long each
 * line's given to be said, and how long after the last the Round's held
 * for it to be heard out; and how few HP a win on the bell is "by a
 * whisker".
 */
const WRAP_FIRST = 45
const WRAP_EVERY = 200
const WRAP_HOLD = 200
const CLOSE_HP = 5

/** A time, `ticks` long, as it's said out loud: "45 seconds", "1 minute 20". */
function spokenTime(ticks: number) {
	const seconds = Math.round((ticks * TICK_MS) / 1000)
	if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`
	const minutes = Math.floor(seconds / 60)
	const rest = seconds % 60
	return `${minutes} minute${minutes === 1 ? '' : 's'}${rest ? ` ${rest}` : ''}`
}

/** Hit, how long they can't steer, and how long after a throw it can still take them out over the ropes. */
const HIT_STUMBLE = 30
const FLUNG_TICKS = 70
/** How far down someone lying out flat is drawn: turned about their middle, they'd float. */
const LYING_DOWN = 16
/** How long after someone hits someone it counts as their knockout, if they go out. */
const KO_CREDIT = 360

/** Something thrown into the ring: falling till it's landed, then lying there. */
export interface SlamItem {
	id: number
	kind: SlamItemKind
	x: number
	/** Where its bottom is. */
	y: number
	vy: number
	/** Where it'll land: the top of the mat, or a platform. */
	floor: number
	/** When it landed, by the race's ticks: -1 still falling. */
	landedAt: number
}

/** A blast, a bomb gone off: where, and when (the race's ticks). */
export interface SlamBlast {
	x: number
	y: number
	at: number
}

/** A loose light: hanging, shaking loose, falling or smashed, since when (the race's ticks); its top, and where it's coming down. */
export interface SlamLight {
	x: number
	state: 'hanging' | 'shaking' | 'falling' | 'smashed'
	since: number
	y: number
	vy: number
	floor: number
	/** Who it's hit already, falling: once each. */
	hit: Set<string>
}
const LIGHT_STATES: SlamLight['state'][] = [
	'hanging',
	'shaking',
	'falling',
	'smashed',
]

/** El Pingüino, sliding across the ring on his belly: his middle, which way, since when (the race's ticks). */
export interface SlamPenguin {
	x: number
	vx: number
	since: number
	/** Who he's bowled over already: once each. */
	hit: Set<string>
}

/** How each player's doing: their HP, when they went out and how, and the hat they've got on. */
export interface Wrestler {
	hp: number
	outAt: number
	how?: 'ko' | 'thrown'
	power?: SlamPower
	/** When their power came on, and till when it lasts. */
	powerFrom: number
	powerTill: number
	/** When they were last hurt: they flash. */
	hurtAt: number
	/** When they were smacked with the chair, into the screen: -1 not. */
	smackedAt: number
	/** Where they come to rest once thrown out: x across the world, and the floor's y (the apron's, or the stage-front floor's). Not set, where they fell. */
	rest?: { x: number; y: number }
}

/** A bucket of ice spilled onto the mat: its middle, and when. */
export interface SlamIce {
	x: number
	at: number
}

/** What the commentators are saying: the words, when it began, and which of them said it (0 the left, 1 the right). */
export interface SlamSays {
	text: string
	at: number
	who: number
}

/**
 * Someone smacked with the chair, into the screen: who (their place in the
 * racers), when, where on the screen they flew from, and where they hit it,
 * cracking it (the crack drawn from `seed`).
 */
export interface SlamSmack {
	who: number
	at: number
	fromX: number
	fromY: number
	x: number
	y: number
	seed: number
}

/** The chair, used and fallen apart: where it was swung (x across the world, the floor under it), when, and how its pieces fell (from `seed`). Its pieces lie there to the end. */
export interface SlamWreck {
	x: number
	y: number
	at: number
	seed: number
}

/** What's to be drawn of a game of Scoop Slam. */
export interface SlamShow {
	racers: Racer[]
	wrestlers: Map<string, Wrestler>
	items: SlamItem[]
	blasts: SlamBlast[]
	lights: SlamLight[]
	penguin?: SlamPenguin
	ice: SlamIce[]
	says?: SlamSays
	/** When the crowd last went wild, by the race's ticks: a big hit, someone out. */
	roarAt: number
	/** The last one smacked with the chair, into the screen, cracking it. */
	smack?: SlamSmack
	/** The chair, used and fallen apart, in pieces on the floor. */
	wrecks: SlamWreck[]
	/** For testing (see `DebugMenu`): the chair, straight into `racer`'s hands, if they're still in it. */
	giveChair?: (racer: Racer) => void
	/** The top of the mat. */
	mat: number
}
const shows = new WeakMap<World, SlamShow>()

/** `world`'s game of Scoop Slam, for drawing, if it's one. */
export const slamOf = (world: World) => shows.get(world)

/** The top of `platform` `index`, or the mat's (`-1`). */
const topOf = (mat: number, index: number) =>
	index < 0 ? mat : mat - GANTRY_SPOTS[index].height
/** The span of floor `index` across the world: a platform's, or the mat's, between the ropes. */
const spanOf = (index: number) =>
	index < 0
		? { from: ROPE_LEFT, to: ROPE_RIGHT }
		: {
				from: ARENA_LEFT + GANTRY_SPOTS[index].from,
				to: ARENA_LEFT + GANTRY_SPOTS[index].from + GANTRY_SPOTS[index].width,
			}
/** The highest floor under `y` at `x`, not counting the rig: what something falling from there lands on. */
function floorUnder(mat: number, x: number, y: number) {
	let floor = mat
	GANTRY_SPOTS.forEach((_, i) => {
		if (i === RIG) return
		const span = spanOf(i)
		const top = topOf(mat, i)
		if (x >= span.from && x <= span.to && top >= y && top < floor) floor = top
	})
	return floor
}

/** How far through its swing a hammer is, `since` ticks on: -1 right back, 1 right forward. */
export const hammerSwing = (since: number) =>
	Math.sin((since * Math.PI * 2) / HAMMER_SWING)

export const scoopSlam: Minigame = {
	id: 'scoop-slam',
	name: 'Scoop Slam',
	tagline: 'Knock them out of the ring',
	voiced: true,
	blurb:
		'The ropes sling you back into the fight. The lower your HP, the further you fly: over the top rope and you’re out.',
	goals: [
		'Bounce on heads and run into people',
		'Knock them out, or out of the ring',
		'Last one standing wins',
	],
	tune: 'karolinska',
	collectables: ['fika:kanelbulle', ...Object.values(POWER_COLLECTABLE)],
	course: {
		...arenaCourse(
			'scoop-slam',
			'Scoop Slam',
			'Knock everyone out of the ring. Last one standing wins!',
			// An arena in the dark: all drawn (see `draw/scoopSlam`).
			{
				palette: {
					'--sky-blue-top': '#03050c',
					'--sky-blue-bottom': '#0a1226',
					'--grass-green': '#060a16',
				},
				far: [],
				near: [],
				horizonTrees: false,
				ground: [],
			},
		),
		platforms: PLATFORMS,
	},
	// Its stage raised up the screen (see `STAGE_RAISE`).
	arena: { ...PLAIN_ARENA, cameraY: STAGE_RAISE },
	start: startScoopSlam,
}

function startScoopSlam(world: World): MinigameRun {
	const { racers } = world
	const solo = racers.length === 1
	const mat = world.terrain.groundY(START_X)
	const wrestlers = new Map<string, Wrestler>(
		racers.map((r) => [
			r.id,
			{
				hp: HP_MAX,
				outAt: -1,
				powerFrom: -1,
				powerTill: -1,
				hurtAt: -1,
				smackedAt: -1,
			},
		]),
	)
	const show: SlamShow = {
		racers,
		wrestlers,
		items: [],
		blasts: [],
		ice: [],
		wrecks: [],
		lights: LIGHT_SPOTS.map((x) => ({
			x: ARENA_LEFT + x,
			state: 'hanging',
			since: 0,
			y: topOf(mat, RIG) + RIG_DEEP,
			vy: 0,
			floor: mat,
			hit: new Set(),
		})),
		roarAt: -999,
		mat,
	}
	shows.set(world, show)
	/** The ice spilled on the mat is the course's ice, to slip on. */
	const syncIce = () => {
		world.course.ice = show.ice.map((i) => ({
			from: i.x - ICE_HALF,
			to: i.x + ICE_HALF,
		}))
	}
	syncIce()
	const w = (racer: Racer) => wrestlers.get(racer.id) as Wrestler
	/** The hat each had on, put by while a power-up's on them, by id. */
	const putBy = new Map<string, Hat>()
	/** Who last hurt each, and when, for the knockout. */
	const lastHit = new Map<string, { by: string; at: number }>()
	/** Each one's knockouts. */
	const kos = new Map<string, number>()
	/** The commentators' wrap-up after the bell, still to say; when its next line's due, and when its last was said. */
	let wrap: string[] = []
	let wrapNext = 0
	let wrapLast = -WRAP_HOLD
	/** How far down off the stage's front each thrown out onto the floor has fallen: their feet. */
	const dropped = new Map<string, number>()
	/** Till when each's been thrown: over the ropes, then, they're out. */
	const flungTill = new Map<string, number>()
	/** How far each's stretched the ropes, this time in them; and which Platform each was on last tick. */
	const stretched = new Map<string, number>()
	const wasOn = new Map<string, number | undefined>()
	/** When each last clotheslined, or hammered, each other: `${by}>${them}`. */
	const guards = new Map<string, number>()
	let itemId = 0
	let nextItem = 120
	let nextPenguin = PENGUIN_FIRST
	/** When the chair's still to be thrown in, by the race's ticks, soonest first: somewhere in each of its windows. */
	const chairsDue =
		racers.length >= CHAIR_FIGHTING
			? CHAIR_WINDOWS.map(([from, to]) => {
					const first = SLAM_TICKS - Math.round((from * 1000) / TICK_MS)
					const last = SLAM_TICKS - Math.round((to * 1000) / TICK_MS)
					return first + Math.floor(Math.random() * (last - first))
				})
			: []
	let rang = false
	const tannoy = createTannoy()
	let wasLeader: string | undefined
	let toldLastTwo = false
	let toldStart = false
	const toldTime = new Set<number>()
	const toldLow = new Set<string>()
	/** Whether each was on the ground last tick: a jump's the leaving it. */
	const wasGrounded = new Map<string, boolean>()

	// Everyone spread out across the ring, in no particular order, facing in.
	inRandomOrder(racers).forEach((racer, i) => {
		const b = racer.body
		const left = ROPE_LEFT + 50
		const right = ROPE_RIGHT - 50
		const x = left + ((right - left) * (i + 0.5)) / racers.length
		b.x = Math.round(x)
		b.feetY = mat
		b.floor = mat
		b.facing = x < START_X ? 1 : -1
		b.ducking = false
	})

	const now = () => world.raceTicks()
	const ticksLeft = () => Math.max(0, SLAM_TICKS - now())
	const progress = () => Math.min(1, now() / SLAM_TICKS)
	const out = (racer: Racer) => w(racer).outAt >= 0
	const standing = () => racers.filter((r) => !out(r))
	const powerOf = (racer: Racer) =>
		w(racer).powerTill > now() ? w(racer).power : undefined
	/** How high `racer`'s feet are over the mat. */
	const up = (racer: Racer) => mat - racer.body.feetY
	/** Whether a did better than b: standing over out; standing, more HP; out, out later. */
	const ahead = (a: Racer, b: Racer) =>
		out(a) !== out(b)
			? !out(a)
			: !out(a)
				? w(a).hp > w(b).hp
				: w(a).outAt > w(b).outAt
	/** Where they came: shared with anyone who did just as well. */
	const placeOf = (racer: Racer) =>
		1 + racers.filter((r) => r !== racer && ahead(r, racer)).length

	/**
	 * Picked up, kept as a collectable: by a Player, not a bot, and not in a
	 * preview. Only the Host steps the ring, so it's kept on the Host's
	 * screen, as Bomb Hat's bombs are.
	 */
	function keep(racer: Racer, id: Collectable) {
		if (world.preview || racer.bot || racer.id.startsWith('bot-')) return
		collect(id)
	}

	/** A hat on: their own put by till it's off. */
	function wear(racer: Racer, power: SlamPower) {
		const b = racer.body
		const was = w(racer)
		if (was.power) unwear(racer)
		// The hats take the hat they've got off, the rest are carried.
		if (
			power === 'hammer' ||
			power === 'helmet' ||
			power === 'bucket' ||
			power === 'sword'
		) {
			if (b.hat && !putBy.has(racer.id)) putBy.set(racer.id, b.hat)
			b.hat = undefined
		}
		was.power = power
		was.powerFrom = now()
		was.powerTill = now() + POWER_TICKS[power]
	}
	function unwear(racer: Racer) {
		const was = w(racer)
		was.power = undefined
		was.powerTill = -1
		const hat = putBy.get(racer.id)
		if (hat) racer.body.hat = hat
		putBy.delete(racer.id)
	}

	show.giveChair = (racer) => {
		if (world.phase() !== 'running' || world.order() || out(racer)) return
		wear(racer, 'chair')
		world.popup(POWER_SAYS.chair, racer.body.x, racer.body.feetY - 90)
		play('pop')
		say('pickChair', racer)
	}

	/** How many lines they've said: one each, turn and turn about. */
	let lines = 0
	/** One of the commentators says it, each in turn. */
	function said(text: string | undefined) {
		if (!text) return
		show.says = { text, at: now(), who: lines++ % 2 }
	}
	/** Say something of `kind` about `a` and `b`, if it's time. */
	function say(kind: TannoyKind, a?: Racer, b?: Racer) {
		// Once it's over, only the wrap-up (see `wrapUp`).
		if (world.order()) return
		said(tannoy.say(now(), kind, a?.runner.name, b?.runner.name))
	}

	/** Out: KO'd, or thrown out of the ring; whoever last hurt them, lately, gets the knockout. */
	function goOut(racer: Racer, how: 'ko' | 'thrown', line?: TannoyKind) {
		const was = w(racer)
		if (was.outAt >= 0) return
		was.outAt = now()
		was.how = how
		if (how === 'thrown') {
			// Somewhere of their own to lie, not in a heap in the corner: the
			// first out on each side on the apron, by the barrier; the rest
			// down on the floor in front of the stage, a body apart.
			const left = racer.body.x < START_X
			const n = racers.filter(
				(r) =>
					r !== racer &&
					w(r).outAt >= 0 &&
					w(r).how === 'thrown' &&
					r.body.x < START_X === left,
			).length
			const edge = left ? ARENA_LEFT : ARENA_LEFT + 960
			const inward = left ? 1 : -1
			const k = n - 1
			was.rest =
				n === 0
					? { x: edge + inward * (OUTSIDE_IN + 4), y: mat }
					: {
							x:
								edge +
								inward *
									(FLOOR_FROM +
										(k % FLOOR_FITS) * FLOOR_APART +
										Math.floor(k / FLOOR_FITS) * (FLOOR_APART / 2)),
							y: mat + STAGE_RAISE - 6,
						}
		}
		if (was.power) unwear(racer)
		const hit = lastHit.get(racer.id)
		if (hit && now() - hit.at < KO_CREDIT && hit.by !== racer.id)
			kos.set(hit.by, (kos.get(hit.by) ?? 0) + 1)
		const credit =
			hit && now() - hit.at < KO_CREDIT && hit.by !== racer.id
				? racers.find((r) => r.id === hit.by)
				: undefined
		say(
			line ??
				(how === 'ko'
					? credit
						? 'ko'
						: 'koSolo'
					: credit
						? 'thrown'
						: 'thrownSolo'),
			racer,
			credit,
		)
		show.roarAt = now()
		const b = racer.body
		// Over where they went, but on the screen: under the clock and
		// scoreboard, and in from either edge by half a long word.
		const px = Math.min(Math.max(b.x, ARENA_LEFT + 110), ARENA_LEFT + 850)
		const py = Math.max(b.feetY - 110, 150)
		world.popup(
			solo
				? `Lasted ${clock(now(), 'down')}`
				: how === 'ko'
					? 'K.O.!'
					: 'Out of the ring!',
			px,
			py,
		)
		play(how === 'ko' ? 'groan' : 'whoosh')
		play('cheer')
	}

	/**
	 * `racer` hurt, `amount` before the helmet and how far in it is, by
	 * `by` if anyone; thrown `knock` that way, `power` hard, up `lift` (as
	 * hard, if not said), the harder the less HP they've left; and laid out
	 * flat `down` ticks.
	 */
	function hurt(
		racer: Racer,
		amount: number,
		{
			by,
			knock,
			down,
		}: {
			by?: Racer
			knock?: { dir: number; power: number; lift?: number }
			down?: number
		},
	) {
		if (out(racer) || world.order()) return 0
		const was = w(racer)
		if (was.power === 'shield' && was.powerTill > now()) {
			// The bubble takes it, and pops.
			unwear(racer)
			world.popup('Blocked!', racer.body.x, racer.body.feetY - 90)
			play('pop')
			say('shieldBlock', racer)
			return 0
		}
		const helmet = powerOf(racer) === 'helmet'
		const hurts = Math.max(
			1,
			Math.round(
				amount * (1 + HURTS_MORE * progress()) * (helmet ? HELMET_HURT : 1),
			),
		)
		was.hp = Math.max(0, was.hp - hurts)
		was.hurtAt = now()
		if (by && by !== racer) {
			lastHit.set(racer.id, { by: by.id, at: now() })
		}
		const b = racer.body
		if (knock) {
			const thrown =
				(1 + THROWN_MORE * (1 - was.hp / HP_MAX)) * (helmet ? HELMET_THROWN : 1)
			const dir = knock.dir || (Math.random() < 0.5 ? -1 : 1)
			b.vx = dir * knock.power * thrown
			b.vy = -(knock.lift ?? knock.power * 0.75) * thrown
			b.grounded = false
			b.on = undefined
			b.jumping = false
			b.airBase = b.vx
			b.stumble = Math.max(b.stumble, HIT_STUMBLE)
			flungTill.set(racer.id, now() + FLUNG_TICKS)
		}
		if (down) b.knockedDown = Math.max(b.knockedDown, helmet ? 2 : down)
		if (was.hp <= 0) goOut(racer, 'ko')
		else {
			if (hurts >= 20) show.roarAt = now()
			if (was.hp <= 15 && !toldLow.has(racer.id)) {
				toldLow.add(racer.id)
				say('low', racer)
			} else if (hurts >= 20) say('heavy', racer)
			else if (hurts >= 12)
				say(by && by !== racer ? 'hit' : 'hitSolo', racer, by)
		}
		return hurts
	}

	/** Over: one left standing (or none, on your own), or time's up. */
	function decide() {
		if (world.order()) return
		const left = standing().length
		const over =
			ticksLeft() <= 0 || left === 0 || (racers.length > 1 && left <= 1)
		if (!over) return
		const order = [...racers].sort((a, b) => {
			const wa = w(a)
			const wb = w(b)
			if (out(a) !== out(b)) return out(a) ? 1 : -1
			if (!out(a)) return wb.hp - wa.hp
			return wb.outAt - wa.outAt
		})
		world.setOrder(order)
		world.decidedAt = world.ticks()
		const winner = order[0]
		// The last two out together, or level on HP at the bell: first place shared.
		const tied = order.filter((r) => placeOf(r) === 1)
		const shared = tied.length > 1
		for (const racer of racers) if (w(racer).power) unwear(racer)
		world.popup(
			solo
				? out(winner)
					? `Lasted ${clock(w(winner).outAt, 'down')}`
					: 'Still standing!'
				: shared
					? tied.every(out)
						? 'Double K.O.!'
						: 'A draw!'
					: `${winner.runner.name} wins!`,
			shared
				? tied.reduce((n, r) => n + r.body.x, 0) / tied.length
				: winner.body.x,
			winner.body.feetY - 120,
		)
		show.roarAt = now()
		play('bell')
		play('finished')
		wrap = wrapUp(order)
		wrapNext = now() + WRAP_FIRST
	}

	/**
	 * What the commentators say after the bell: just who's won, and how (the
	 * last one standing, the last to go when everyone's out, the judges'
	 * decision when time ran out, by a whisker or not; or a draw, first
	 * place shared). On your own, how long you lasted.
	 */
	function wrapUp(order: Racer[]): string[] {
		const winner = order[0]
		const won = w(winner)
		const a = winner.runner.name
		if (solo)
			return [
				won.outAt >= 0
					? tannoy.line('soloLasted', { a, t: spokenTime(won.outAt) })
					: tannoy.line('soloStanding', { a }),
			]
		const second = order[1]
		const b = second?.runner.name
		/** How far ahead of whoever's second they are, both still standing at the bell. */
		const margin =
			second && !out(second) ? won.hp - w(second).hp : Number.POSITIVE_INFINITY
		// First place shared: nobody named the winner.
		const shared = order.filter((r) => placeOf(r) === 1).length > 1
		return [
			shared
				? tannoy.line('draw', {})
				: out(winner)
					? tannoy.line('winnerLastOut', { a })
					: standing().length <= 1
						? tannoy.line('winnerStanding', { a, b })
						: margin <= CLOSE_HP
							? tannoy.line('winnerClose', { a, b })
							: tannoy.line('winnerPoints', { a }),
		]
	}

	/** The ropes: stretched, pulling back, and slinging whoever's let go of them back across; or over the top, out. */
	function ropes(racer: Racer) {
		const b = racer.body
		const side = b.x < ROPE_LEFT ? -1 : b.x > ROPE_RIGHT ? 1 : 0
		const into = side < 0 ? ROPE_LEFT - b.x : side > 0 ? b.x - ROPE_RIGHT : 0
		const was = stretched.get(racer.id) ?? 0
		if (side === 0) {
			// Just out of them, stretched: slung back across the ring.
			if (was >= SLING_FROM) {
				const dir = b.x < START_X ? 1 : -1
				const sling = Math.min(SLING_MOST, SLING_BASE + was * SLING_PER_PX)
				if (b.vx * dir < sling) b.vx = dir * sling
				b.airBase = b.vx
				b.facing = dir as 1 | -1
				play('boing')
			}
			stretched.delete(racer.id)
			return
		}
		const flung = (flungTill.get(racer.id) ?? -1) > now()
		if (up(racer) > TOP_ROPE + 4) {
			// Over the top rope, thrown: out of the ring. Otherwise, the
			// corner post's in the way.
			if (flung) {
				goOut(racer, 'thrown')
				return
			}
			b.x = side < 0 ? ROPE_LEFT : ROPE_RIGHT
			if (b.vx * side > 0) b.vx = 0
			return
		}
		// In the ropes: pulled back, harder the further in.
		const pull =
			ROPE_PULL * into +
			(into > ROPE_SOFT ? ROPE_STIFF * (into - ROPE_SOFT) : 0)
		b.vx -= side * pull
		if (into > ROPE_MOST) {
			b.x = side < 0 ? ROPE_LEFT - ROPE_MOST : ROPE_RIGHT + ROPE_MOST
			if (b.vx * side > 0) b.vx = 0
		}
		stretched.set(racer.id, Math.max(was, Math.min(into, ROPE_MOST)))
	}

	/**
	 * Bounced on, this tick: whoever did it, as near as can be told. In the
	 * sword hat, it's them that's hurt, landing on its point, not whoever's
	 * wearing it, who stays on their feet.
	 */
	function stomps() {
		for (const racer of racers) {
			const b = racer.body
			if (out(racer) || b.stomped !== STOMPED_GUARD) continue
			const by = racers
				.filter(
					(r) =>
						r !== racer &&
						r.body.vy < 0 &&
						Math.abs(r.body.x - b.x) < HITBOX_HALF_WIDTH * 3,
				)
				.sort((p, q) => Math.abs(p.body.x - b.x) - Math.abs(q.body.x - b.x))[0]
			if (powerOf(racer) === 'sword') {
				// Not sat down by it: the bounce's knock undone.
				b.stumble = 0
				b.knockedDown = 0
				if (!by) continue
				hurt(by, SWORD_HURTS, { by: racer })
				world.popup('Ouch! Pointy!', by.body.x, by.body.feetY - 90)
				play('pound')
				say('swordPoke', by, racer)
				continue
			}
			hurt(racer, STOMP_HURTS, { by })
		}
	}

	/** Anyone running flat out into someone stood on the same floor: clotheslined, flat on their back. */
	function clotheslines() {
		const fighting = standing()
		for (const racer of fighting) {
			const b = racer.body
			// An energy drink's feet are quicker than they look.
			const speed = Math.abs(b.vx) * (powerOf(racer) === 'turbo' ? 1.35 : 1)
			if (!b.grounded || speed < CLOTHESLINE_SPEED || b.knockedDown > 0)
				continue
			const dir = Math.sign(b.vx)
			for (const other of fighting) {
				const o = other.body
				if (other === racer || o.knockedDown > 0) continue
				const dx = o.x - b.x
				if (Math.abs(dx) > CLOTHESLINE_REACH) continue
				if (Math.abs(dx) > 6 && Math.sign(dx) !== dir) continue
				if (Math.abs(o.feetY - b.feetY) > 20) continue
				const key = `${racer.id}>${other.id}`
				if (now() - (guards.get(key) ?? -999) < CLOTHESLINE_GUARD) continue
				// Head on, both flat out: the faster wins; as fast, both go down.
				const theirs = o.vx * -dir
				if (theirs >= CLOTHESLINE_SPEED && theirs > speed - 0.5) {
					if (theirs > speed + 0.5) continue
					guards.set(key, now())
					guards.set(`${other.id}>${racer.id}`, now())
					const hurts = (CLOTHESLINE_HURTS * 2) / 3
					hurt(racer, hurts, {
						by: other,
						knock: { dir: -dir, power: 3 },
						down: CLOTHESLINE_DOWN,
					})
					hurt(other, hurts, {
						by: racer,
						knock: { dir, power: 3 },
						down: CLOTHESLINE_DOWN,
					})
					world.popup('Double clothesline!', (b.x + o.x) / 2, b.feetY - 90)
					play('pound')
					break
				}
				guards.set(key, now())
				hurt(
					other,
					CLOTHESLINE_HURTS +
						(speed - CLOTHESLINE_SPEED) * CLOTHESLINE_PER_SPEED,
					{
						by: racer,
						knock: { dir, power: 2.5 + speed * 0.55 },
						down: CLOTHESLINE_DOWN,
					},
				)
				b.vx *= 0.75
				world.popup('Clothesline!', o.x, o.feetY - 90)
				play('pound')
			}
		}
	}

	/** The hammer hats, swinging: anyone low enough on either side, as it comes down, bonked. */
	function hammers() {
		for (const racer of racers) {
			const was = w(racer)
			if (!was.power) continue
			if (was.powerTill <= now() || out(racer)) {
				if (was.power === 'chair' && !out(racer)) say('chairGone', racer)
				unwear(racer)
				continue
			}
			if (was.power !== 'hammer') continue
			const b = racer.body
			const swing = hammerSwing(now() - was.powerFrom)
			const angle = (swing * HAMMER_ARC * Math.PI) / 180
			if (Math.abs(swing * HAMMER_ARC) < HAMMER_HITS_PAST) continue
			const tall = racer.runner.sprite.height * 2 * (bodyHeight(b) / 52)
			const pivotY = b.feetY - tall + 4
			const headX = b.x + b.facing * Math.sin(angle) * HAMMER_ARM
			const headY = pivotY - Math.cos(angle) * HAMMER_ARM
			const side = Math.sign(headX - b.x)
			for (const other of standing()) {
				if (other === racer) continue
				const o = other.body
				const dx = o.x - b.x
				if (Math.sign(dx) !== side || Math.abs(dx) > HAMMER_ARM + 22) continue
				const otherTall = other.runner.sprite.height * 2 * (bodyHeight(o) / 52)
				if (headY < o.feetY - otherTall - 14 || headY > o.feetY + 6) continue
				const key = `${racer.id}>${other.id}`
				if (now() - (guards.get(key) ?? -999) < HAMMER_GUARD) continue
				guards.set(key, now())
				hurt(other, HAMMER_HURTS, {
					by: racer,
					knock: { dir: side, power: 5.5 },
					down: 20,
				})
				world.popup('Bonk!', o.x, o.feetY - 90)
				play('pound')
			}
		}
	}

	/** The boxing gloves: anyone running into someone, glove first, punches them a long way off. */
	function gloves() {
		for (const racer of standing()) {
			if (powerOf(racer) !== 'glove') continue
			const b = racer.body
			if (!b.grounded || b.knockedDown > 0 || Math.abs(b.vx) < GLOVE_SPEED)
				continue
			const dir = Math.sign(b.vx)
			for (const other of standing()) {
				const o = other.body
				if (other === racer || o.knockedDown > 0) continue
				const dx = o.x - b.x
				if (Math.sign(dx) !== dir || Math.abs(dx) > GLOVE_REACH) continue
				if (Math.abs(o.feetY - b.feetY) > 20) continue
				const key = `${racer.id}G${other.id}`
				if (now() - (guards.get(key) ?? -999) < GLOVE_GUARD) continue
				guards.set(key, now())
				hurt(other, GLOVE_HURTS, {
					by: racer,
					knock: { dir, power: GLOVE_THROWS, lift: 5 },
					down: 45,
				})
				b.vx *= 0.5
				show.roarAt = now()
				world.popup(Math.random() < 0.5 ? 'Biff!' : 'Pow!', o.x, o.feetY - 90)
				play('pound')
			}
		}
	}

	/**
	 * The wooden chair, held over the head: the first still standing they
	 * come close to smacked with it, knocked out in one, flying off at the
	 * screen and cracking it. It falls apart, then, used or blocked.
	 */
	function chairs() {
		for (const racer of standing()) {
			if (powerOf(racer) !== 'chair') continue
			const b = racer.body
			if (b.knockedDown > 0) continue
			const other = standing()
				.filter(
					(o) =>
						o !== racer &&
						Math.abs(o.body.x - b.x) < CHAIR_REACH &&
						Math.abs(o.body.feetY - b.feetY) < 30,
				)
				.sort((p, q) => Math.abs(p.body.x - b.x) - Math.abs(q.body.x - b.x))[0]
			if (!other) continue
			unwear(racer)
			// Used once, and it falls apart, its pieces left lying where it was swung.
			show.wrecks.push({
				x: Math.round(b.x + b.facing * 10),
				y: Math.round(b.feetY),
				at: now(),
				seed: Math.floor(Math.random() * 1e6),
			})
			const o = other.body
			const was = w(other)
			world.popup('THWACK!', o.x, o.feetY - 90)
			play('timber')
			if (was.power === 'shield' && was.powerTill > now()) {
				// The bubble takes even that, and pops; the chair's still in pieces.
				hurt(other, 1, { by: racer })
				continue
			}
			lastHit.set(other.id, { by: racer.id, at: now() })
			was.hp = 0
			was.hurtAt = now()
			was.smackedAt = now()
			// Off at the screen, from where they stood, to somewhere on it.
			show.smack = {
				who: racers.indexOf(other),
				at: now(),
				fromX: Math.round(o.x - ARENA_LEFT),
				fromY: Math.round(o.feetY - STAGE_RAISE - 30),
				x: Math.round(180 + Math.random() * 600),
				y: Math.round(90 + Math.random() * 260),
				seed: Math.floor(Math.random() * 1e6),
			}
			goOut(other, 'ko', 'chairSmack')
		}
	}

	/** The chair, thrown in when it's due, if enough are still fighting, as far from all of them as it can be. */
	function throwChair() {
		const t = now()
		if (!chairsDue.length || t < chairsDue[0] || world.order()) return
		chairsDue.shift()
		const fighting = standing()
		if (fighting.length < CHAIR_FIGHTING) return
		let best = START_X
		let room = -1
		for (let x = ROPE_LEFT + 40; x <= ROPE_RIGHT - 40; x += 8) {
			const near = Math.min(...fighting.map((r) => Math.abs(r.body.x - x)))
			if (near > room) {
				room = near
				best = x
			}
		}
		show.items.push({
			id: itemId++,
			kind: 'chair',
			x: best,
			y: STAGE_RAISE - 20,
			vy: 0,
			floor: mat,
			landedAt: -1,
		})
		play('whoosh')
		say('chairIn')
	}

	/** Spring shoes and energy drinks, as they're worn: a jump springs higher, a run goes further. */
	function boots(racer: Racer) {
		const b = racer.body
		const power = powerOf(racer)
		const grounded = wasGrounded.get(racer.id) ?? true
		wasGrounded.set(racer.id, b.grounded)
		const flung = (flungTill.get(racer.id) ?? -1) > now()
		if (
			power === 'spring' &&
			grounded &&
			!b.grounded &&
			!flung &&
			b.vy < -4 &&
			b.vy > -SPRING_MOST
		)
			b.vy = Math.max(-SPRING_MOST, b.vy * SPRING_JUMP)
		if (power === 'turbo' && b.grounded && Math.abs(b.vx) > 3)
			b.x += b.vx * TURBO_EXTRA
		// A bucket over the head: plodding. Not when they're flung: a hit
		// throws them as far as ever.
		if (power === 'bucket' && b.grounded && !flung) b.vx *= BUCKET_SLOW
	}

	/** A bomb going off at `x`, `y`: everyone near enough hurt, and thrown away from it. */
	function blast(x: number, y: number) {
		show.blasts.push({ x, y, at: now() })
		play('bombBlast')
		say('bombBlast')
		for (const racer of standing()) {
			const b = racer.body
			const dx = b.x - x
			const dy = b.feetY - 26 - y
			const d = Math.hypot(dx, dy)
			if (d > BLAST_REACH) continue
			hurt(racer, Math.max(10, BLAST_HURTS * (1 - d / (BLAST_REACH * 1.4))), {
				knock: { dir: Math.sign(dx), power: 5, lift: 6 },
				down: 30,
			})
		}
	}

	/** What's thrown in that isn't fika or a bomb: not one of a kind already lying there, the dangerous ones less often. */
	function pickOther(): SlamItemKind {
		const weights: [SlamItemKind, number][] = [
			['hammer', 2],
			['helmet', 2],
			['glove', 2],
			['spring', 2],
			['turbo', 2],
			['shield', 2],
			['sword', 2],
			['banana', 2],
			['bucket', 1.5],
			['ice', 1.5],
		]
		const open = weights.filter(([k]) => !show.items.some((i) => i.kind === k))
		const pool = open.length ? open : weights
		let roll = Math.random() * pool.reduce((n, [, wt]) => n + wt, 0)
		for (const [kind, wt] of pool) {
			roll -= wt
			if (roll <= 0) return kind
		}
		return pool[0][0]
	}

	/** Things thrown into the ring: falling, landing, picked up, going off, gone. */
	function stepItems() {
		const t = now()
		if (!world.order() && t >= nextItem) {
			nextItem =
				t +
				Math.round(
					(ITEM_EVERY_FIRST +
						(ITEM_EVERY_LAST - ITEM_EVERY_FIRST) * progress()) *
						(0.8 + Math.random() * 0.4),
				)
			if (show.items.length < MOST_ITEMS) {
				const bombs = BOMBS_FIRST + (BOMBS_LAST - BOMBS_FIRST) * progress()
				const roll = Math.random()
				// Fika the more, the more hurt everyone is.
				const hurting =
					standing().reduce((n, r) => n + (HP_MAX - w(r).hp), 0) /
					Math.max(1, standing().length) /
					HP_MAX
				const fika = (1 - bombs) * (0.3 + 0.25 * hurting)
				const kind: SlamItemKind =
					roll < bombs ? 'bomb' : roll < bombs + fika ? 'fika' : pickOther()
				// Onto the mat, mostly, or a platform; a bucket of ice onto the mat.
				const floors = [-1, -1, -1, 0, 1, 2]
				const floor =
					kind === 'ice'
						? -1
						: floors[Math.floor(Math.random() * floors.length)]
				const span = spanOf(floor)
				const x = Math.round(
					span.from + 24 + Math.random() * (span.to - span.from - 48),
				)
				show.items.push({
					id: itemId++,
					kind,
					x,
					// From over the top of the screen, raised as it is.
					y: STAGE_RAISE - 20,
					vy: 0,
					floor: floorUnder(mat, x, topOf(mat, floor) - 1),
					landedAt: -1,
				})
			}
		}
		for (let i = show.items.length - 1; i >= 0; i--) {
			const item = show.items[i]
			if (item.landedAt < 0) {
				item.vy = Math.min(ITEM_FASTEST, item.vy + ITEM_GRAVITY)
				item.y += item.vy
				if (item.y >= item.floor) {
					item.y = item.floor
					item.landedAt = t
					if (item.kind === 'bomb') {
						play('fuseLit')
						say('bombLit')
					}
					if (item.kind === 'ice') {
						// The bucket tips over: ice all across the mat.
						show.items.splice(i, 1)
						show.ice.push({ x: item.x, at: t })
						syncIce()
						world.popup('Brrr!', item.x, mat - 50)
						play('smash')
						say('iceSpill')
						continue
					}
				}
			}
			const touched = standing().find(
				(r) =>
					Math.abs(r.body.x - item.x) < REACH &&
					r.body.feetY >= item.y - 34 &&
					r.body.feetY - r.runner.sprite.height * 2 <= item.y,
			)
			if (item.kind === 'bomb') {
				const fused = item.landedAt >= 0 && t - item.landedAt >= FUSE_TICKS
				if (fused || touched) {
					show.items.splice(i, 1)
					blast(item.x, item.y - 8)
				}
				continue
			}
			if (touched && !world.order() && item.landedAt >= 0) {
				show.items.splice(i, 1)
				const b = touched.body
				if (item.kind === 'fika') {
					const was = w(touched)
					const low = was.hp <= 35
					const gained = Math.min(FIKA_HP, HP_MAX - was.hp)
					was.hp += gained
					keep(touched, 'fika:kanelbulle')
					world.popup(`+${gained} HP`, b.x, b.feetY - 90)
					play('fika')
					say(low ? 'comeback' : 'pickFika', touched)
				} else if (item.kind === 'banana') {
					// Slipped: off along the floor, flat on their back.
					const dir = Math.sign(b.vx) || b.facing
					hurt(touched, 6, {
						knock: { dir, power: SLIP_SPEED * 0.45, lift: 3 },
						down: SLIP_DOWN,
					})
					b.vx = dir * SLIP_SPEED
					b.airBase = b.vx
					world.popup('Slipped!', b.x, b.feetY - 90)
					play('stumble')
					say('banana', touched)
				} else if (item.kind !== 'ice') {
					wear(touched, item.kind)
					keep(touched, POWER_COLLECTABLE[item.kind])
					world.popup(POWER_SAYS[item.kind], b.x, b.feetY - 90)
					play('pop')
					say(POWER_TANNOY[item.kind], touched)
				}
				continue
			}
			if (item.landedAt >= 0 && t - item.landedAt > ITEM_LIES)
				show.items.splice(i, 1)
		}
		show.blasts = show.blasts.filter((b) => t - b.at < BLAST_TICKS)
		if (show.ice.some((i) => t - i.at >= ICE_LASTS)) {
			show.ice = show.ice.filter((i) => t - i.at < ICE_LASTS)
			syncIce()
		}
	}

	/** The loose lights: shaken loose by someone landing on the rig, falling on whoever's under them, smashed, hung again. */
	function stepLights() {
		const t = now()
		const rigTop = topOf(mat, RIG)
		for (const racer of racers) {
			const b = racer.body
			const landed = b.on === RIG && b.grounded && wasOn.get(racer.id) !== RIG
			wasOn.set(racer.id, b.grounded ? b.on : undefined)
			if (!landed || out(racer) || world.order()) continue
			if (Math.random() >= LOOSENS) continue
			const light = show.lights
				.filter((l) => l.state === 'hanging')
				.sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0]
			if (!light) continue
			light.state = 'shaking'
			light.since = t
			play('rubble')
			say('lightLoose')
		}
		for (const light of show.lights) {
			if (light.state === 'shaking' && t - light.since >= SHAKES_FOR) {
				light.state = 'falling'
				light.since = t
				light.vy = 0
				light.floor = floorUnder(mat, light.x, light.y + LIGHT_TALL)
				light.hit.clear()
				play('whoosh')
			} else if (light.state === 'falling') {
				light.vy += LIGHT_GRAVITY
				light.y += light.vy
				for (const racer of standing()) {
					const b = racer.body
					if (light.hit.has(racer.id)) continue
					if (Math.abs(b.x - light.x) > LIGHT_WIDE / 2 + HITBOX_HALF_WIDTH)
						continue
					const top = b.feetY - racer.runner.sprite.height * 2
					if (light.y + LIGHT_TALL < top || light.y > b.feetY) continue
					light.hit.add(racer.id)
					hurt(racer, LIGHT_HURTS, { down: LIGHT_DOWN })
					world.popup('Crash!', b.x, b.feetY - 100)
					say('lightCrash', racer)
				}
				if (light.y + LIGHT_TALL >= light.floor) {
					light.y = light.floor - LIGHT_TALL
					light.state = 'smashed'
					light.since = t
					play('smash')
				}
			} else if (light.state === 'smashed' && t - light.since > REHUNG_AFTER) {
				light.state = 'hanging'
				light.since = t
				light.y = rigTop + RIG_DEEP
			}
		}
	}

	/** El Pingüino: out from under the ropes every so often, sliding right across, bowling over anyone on the mat in his way. */
	function stepPenguin() {
		const t = now()
		if (!show.penguin && !world.order() && t >= nextPenguin) {
			const from = Math.random() < 0.5 ? -1 : 1
			show.penguin = {
				x: from < 0 ? ARENA_LEFT - 30 : ARENA_LEFT + 960 + 30,
				vx: -from * PENGUIN_SLIDE,
				since: t,
				hit: new Set(),
			}
			nextPenguin =
				t +
				Math.round(
					(PENGUIN_EVERY_FIRST +
						(PENGUIN_EVERY_LAST - PENGUIN_EVERY_FIRST) * progress()) *
						(0.8 + Math.random() * 0.4),
				)
			play('honk')
			say('penguin')
		}
		const p = show.penguin
		if (!p) return
		p.x += p.vx
		for (const racer of standing()) {
			const b = racer.body
			if (p.hit.has(racer.id)) continue
			if (Math.abs(b.x - p.x) > PENGUIN_REACH) continue
			if (b.feetY < mat - PENGUIN_TALL) continue
			p.hit.add(racer.id)
			hurt(racer, PENGUIN_HURTS, {
				knock: { dir: Math.sign(p.vx), power: 4, lift: 4 },
				down: PENGUIN_DOWN,
			})
			world.popup('Pingüino’d!', b.x, b.feetY - 90 - p.hit.size * 22)
			say('penguinHit', racer)
			play('stomp')
		}
		if (p.x < ARENA_LEFT - 60 || p.x > ARENA_LEFT + 960 + 60)
			show.penguin = undefined
	}

	const done = (racer: Racer) => !!world.order() && !out(racer)

	/** The tannoy's own news each tick: the start, the lead changing, the clock, the last two; or, in a lull, filler. */
	function talk() {
		const t = now()
		// Over: the wrap-up, a line at a time, each left up to be heard.
		if (world.order()) {
			if (wrap.length && t >= wrapNext) {
				said(wrap.shift())
				wrapNext = t + WRAP_EVERY
				wrapLast = t
			}
			return
		}
		if (!toldStart && t >= 40) {
			toldStart = true
			say('start')
		}
		const fighting = standing()
		const ranked = [...fighting].sort((p, q) => w(q).hp - w(p).hp)
		const leader = ranked[0]
		const second = ranked[1]
		if (t % 30 === 0 && leader && fighting.length > 1) {
			if (
				wasLeader !== undefined &&
				leader.id !== wasLeader &&
				second &&
				w(leader).hp - w(second).hp >= 10 &&
				t > 600
			)
				say('lead', leader)
			if (wasLeader === undefined || leader.id !== wasLeader)
				if (
					!second ||
					w(leader).hp - w(second).hp >= 10 ||
					wasLeader === undefined
				)
					wasLeader = leader.id
		}
		for (const [mark, kind] of [
			[3600, 'time60'],
			[1800, 'time30'],
			[600, 'time10'],
		] as const)
			if (ticksLeft() <= mark && !toldTime.has(mark) && racers.length > 1) {
				toldTime.add(mark)
				if (leader) say(kind, leader)
			}
		if (!toldLastTwo && racers.length > 2 && fighting.length === 2) {
			toldLastTwo = true
			say('lastTwo')
		}
		if (show.says && t - show.says.at > TANNOY_FOR) show.says = undefined
		said(
			tannoy.tick(t, () => {
				const names = inRandomOrder(fighting).map((r) => r.runner.name)
				return {
					a: names[0],
					pair: names[1] ? [names[0], names[1]] : undefined,
				}
			}),
		)
	}

	/**
	 * What each bot's decided to do, and till when: it only looks
	 * occasionally. And what it's in the middle of, against someone on its
	 * own floor: backing off for a run-up (`runUp`), charging at them flat
	 * out, through them, to clothesline them (`charge`), or after that, now
	 * and then, a breather, circling off somewhere else in the ring
	 * (`circle`).
	 */
	const plans = new Map<
		string,
		{
			x: number
			up: boolean
			down: boolean
			jumpTill: number
			until: number
			move?: {
				kind: 'runUp' | 'charge' | 'circle'
				at: string
				dir: 1 | -1
				/** Where a run-up's backing off to, or it's circling off to. */
				x: number
				till: number
			}
		}
	>()
	/** Whether each bot's noticed each penguin. */
	const noticed = new Map<string, boolean>()

	/** Where a bot heads for `x` on floor `floor` from where it is: there, or on its way up. */
	function wayTo(racer: Racer, x: number, floor: number) {
		const b = racer.body
		const mine = b.grounded ? (b.on ?? -1) : -1
		const myHeight = mat - topOf(mat, mine)
		const theirHeight = mat - topOf(mat, floor)
		if (theirHeight > myHeight + 10) {
			// Up: the next platform up it can jump to, over where it's stood,
			// nearest to where it's going.
			const mySpan = spanOf(mine)
			const steps = GANTRY_SPOTS.map((g, i) => ({ g, i }))
				.filter(
					({ g }) => g.height > myHeight + 10 && g.height - myHeight <= 92,
				)
				.map(({ i }) => {
					const span = spanOf(i)
					return {
						i,
						from: Math.max(span.from, mySpan.from) + 12,
						to: Math.min(span.to, mySpan.to) - 12,
					}
				})
				.filter((s) => s.to > s.from)
				.sort(
					(p, q) =>
						Math.abs((p.from + p.to) / 2 - x) -
						Math.abs((q.from + q.to) / 2 - x),
				)
			const step = steps[0]
			if (step) {
				const spot = Math.max(step.from, Math.min(step.to, x))
				return { x: spot, up: Math.abs(spot - b.x) < 14, down: false }
			}
		}
		// Down: dropping through where it's stood, if that's on the way.
		if (theirHeight < myHeight - 10 && Math.abs(x - b.x) < 160)
			return { x, up: false, down: true }
		return { x, up: false, down: false }
	}

	function bot(racer: Racer): Controls {
		if (out(racer) || world.order()) return IDLE
		const b = racer.body
		const t = world.ticks()
		const was = w(racer)
		// El Pingüino coming at it: jumped, if it's noticed him.
		const p = show.penguin
		if (p && b.feetY > mat - 4) {
			const key = `${racer.id}:${p.since}`
			if (!noticed.has(key)) noticed.set(key, Math.random() < 0.7)
			const coming =
				Math.sign(b.x - p.x) === Math.sign(p.vx) &&
				Math.abs(b.x - p.x) < 90 &&
				Math.abs(b.x - p.x) > 30
			if (coming && noticed.get(key) && b.grounded)
				return { left: false, right: false, up: true, down: false }
		}
		const plan = plans.get(racer.id)
		if (!plan || t >= plan.until) {
			const others = standing().filter((r) => r !== racer)
			const floorOf = (r: Racer) => (r.body.grounded ? (r.body.on ?? -1) : -1)
			// A lit bomb near it, or a peel or a bucket: away from it.
			const bomb = show.items.find(
				(i) =>
					(i.kind === 'bomb' || i.kind === 'banana' || i.kind === 'bucket') &&
					i.landedAt >= 0 &&
					Math.abs(i.x - b.x) < (i.kind === 'bomb' ? 90 : 60) &&
					Math.abs(i.y - b.feetY) < 40,
			)
			let goal: { x: number; floor: number } | undefined
			let jump = false
			let move: NonNullable<typeof plan>['move']
			if (bomb) {
				const away = b.x < bomb.x ? -1 : 1
				goal = { x: b.x + away * 140, floor: floorOf(racer) }
			} else {
				// Fika, hurt; a hat near enough, by fits and starts.
				const fika =
					was.hp <= 60 &&
					show.items.find((i) => i.kind === 'fika' && i.landedAt >= 0)
				const hat =
					!was.power &&
					Math.random() < 0.6 &&
					show.items.find(
						(i) =>
							(SLAM_POWERS as readonly string[]).includes(i.kind) &&
							i.kind !== 'bucket' &&
							i.landedAt >= 0 &&
							Math.abs(i.x - b.x) < 300,
					)
				const item = fika || hat
				if (item)
					goal = {
						x: item.x,
						floor: GANTRY_SPOTS.findIndex(
							(_, i) =>
								i !== RIG &&
								topOf(mat, i) === item.floor &&
								item.x >= spanOf(i).from &&
								item.x <= spanOf(i).to,
						),
					}
				else {
					// After the nearest still standing, and at them; whoever's
					// already flat on their back only if there's nobody else
					// (a clothesline goes straight over them).
					const far = (r: Racer) =>
						Math.hypot(r.body.x - b.x, r.body.feetY - b.feetY) +
						(r.body.knockedDown > 0 ? 400 : 0)
					const target = others.sort((p, q) => far(p) - far(q))[0]
					if (target) {
						const o = target.body
						goal = { x: o.x, floor: floorOf(target) }
						const near = Math.abs(o.x - b.x)
						const level = Math.abs(o.feetY - b.feetY) < 16
						// Which way they are: if right on top of them, back towards
						// the middle of the ring.
						const toward: 1 | -1 =
							near > 4 ? (o.x > b.x ? 1 : -1) : b.x < START_X ? 1 : -1
						const last = plan?.move
						const still = last && last.at === target.id && t < last.till
						// The hammer swings and the chair smacks whoever's near:
						// just get close.
						const closeIn = was.power === 'hammer' || was.power === 'chair'
						if (level && !closeIn) {
							if (still && last.kind === 'charge' && last.dir === toward) {
								// Charging: on, through them, flat out.
								move = last
							} else if (
								still &&
								last.kind === 'circle' &&
								Math.abs(last.x - b.x) > 14
							) {
								move = last
							} else if (last?.kind === 'charge' && Math.random() < 0.4) {
								// Charged, through them or not: a breather, off
								// somewhere else in the ring a moment.
								move = {
									kind: 'circle',
									at: target.id,
									dir: toward,
									x:
										ROPE_LEFT +
										60 +
										Math.random() * (ROPE_RIGHT - ROPE_LEFT - 120),
									till: t + 40 + Math.floor(Math.random() * 40),
								}
							} else if (
								still &&
								last.kind === 'runUp' &&
								last.dir === -toward &&
								Math.abs(last.x - b.x) > 14
							) {
								move = last
							} else if (
								(still && last.kind === 'runUp') ||
								b.vx * toward > 3.5 ||
								near > 240
							) {
								// Run up, or going their way fast already, or a good
								// way off: at them.
								move = {
									kind: 'charge',
									at: target.id,
									dir: toward,
									x: o.x,
									till: t + 150,
								}
							} else if (
								near < 70 &&
								b.grounded &&
								powerOf(target) !== 'sword' &&
								Math.random() < 0.45
							) {
								// Close and too slow to clothesline: up, to come down
								// on their head; not on a sword's point.
								jump = true
							} else {
								// Back off for a run-up, some way: far enough, and
								// they'll come back fast enough to clothesline them;
								// not, and it's only a shove. Into the ropes behind, if
								// they're in the way, but only leaning on them, not
								// stretching them to be slung back at a terrible lick.
								const back = b.x - toward * (80 + Math.random() * 200)
								move = {
									kind: 'runUp',
									at: target.id,
									dir: -toward as 1 | -1,
									x: Math.max(ROPE_LEFT - 12, Math.min(ROPE_RIGHT + 12, back)),
									till: t + 150,
								}
							}
							if (move?.kind === 'charge')
								goal = { x: o.x + toward * 140, floor: floorOf(target) }
							else if (move) goal = { x: move.x, floor: floorOf(racer) }
						}
					}
				}
			}
			const way = goal
				? wayTo(racer, goal.x, goal.floor)
				: { x: b.x, up: false, down: false }
			plans.set(racer.id, {
				x: way.x,
				up: way.up || jump,
				down: way.down,
				jumpTill: way.up || jump ? t + 16 : 0,
				until: t + 10 + Math.floor(Math.random() * 14),
				move,
			})
		}
		const chosen = plans.get(racer.id)
		if (!chosen) return IDLE
		const off = chosen.x - b.x
		const go = Math.abs(off) < 8 ? 0 : Math.sign(off)
		const jumping = t < chosen.jumpTill && (b.grounded || b.vy < 0)
		return {
			left: go < 0,
			right: go > 0,
			up: jumping,
			down: chosen.down && b.grounded,
		}
	}

	return {
		id: 'scoop-slam',
		ticksLeft,
		placeOf,
		chip: (racer) => {
			const was = w(racer)
			if (was.outAt >= 0) return was.how === 'ko' ? 'KO' : 'Out'
			return `${was.hp}HP`
		},
		score: (racer) => {
			const was = w(racer)
			return was.outAt >= 0 ? was.outAt / SLAM_TICKS : 1 + was.hp
		},
		// Out, lying flat, turned about their middle: drawn down on the floor.
		shift: (racer) => ({ x: 0, y: out(racer) ? LYING_DOWN : 0 }),
		// Over the HP bar over their head.
		tagRise: (racer) =>
			out(racer)
				? 0
				: powerOf(racer) === 'hammer'
					? 46
					: powerOf(racer) === 'chair'
						? 34
						: powerOf(racer) === 'sword'
							? 38
							: powerOf(racer) === 'helmet' || powerOf(racer) === 'bucket'
								? 18
								: 10,
		timeNote: (racer) => {
			const was = w(racer)
			if (was.outAt >= 0) return `Lasted ${clock(was.outAt, 'down')}`
			return world.order() ? `${was.hp} HP left` : undefined
		},
		note: (racer) => {
			const was = w(racer)
			const ko = kos.get(racer.id) ?? 0
			const kosNote = ko ? ` · ${ko} KO${ko > 1 ? 's' : ''}` : ''
			if (solo)
				return was.outAt >= 0
					? `Lasted ${clock(was.outAt, 'down')}`
					: `Still standing, ${was.hp} HP`
			if (world.order() && !out(racer) && placeOf(racer) === 1)
				return `Champion!${kosNote}`
			if (was.outAt < 0) return `Standing, ${was.hp} HP${kosNote}`
			return `${was.how === 'ko' ? 'KO’d' : 'Thrown out'}${kosNote}`
		},
		done,
		out,
		bot,
		announce: () => {
			if (world.order()) return undefined
			const p = show.penguin
			if (p && now() - p.since < PENGUIN_ANNOUNCED) return '¡El Pingüino!'
			return undefined
		},
		announceColour: () => '#ff5fb4',
		// The commentators' wrap-up, said to the end.
		holding: () => wrap.length > 0 || now() - wrapLast < WRAP_HOLD,
		step() {
			if (world.phase() !== 'running') return
			const t = now()
			if (!rang && t >= 0) {
				rang = true
				play('bell')
			}
			const decided = !!world.order()
			for (const racer of racers) {
				const b = racer.body
				const was = w(racer)
				if (was.outAt >= 0) {
					// Out: flat on their back where they came down, nothing they
					// press doing anything. Not knocked down: that ducks them, and
					// their sat-down picture turned over lies head down.
					b.held = 2
					b.knockedDown = 0
					b.tilt = -90 * b.facing
					const rest = was.rest
					if (was.smackedAt >= 0) {
						// Smacked into the screen: gone from the ring (see `SlamSmack`).
						if (now() === was.smackedAt + SMACK_FLIES) play('smash')
						b.feetY = mat + 2000
						b.vx = 0
						b.vy = 0
						b.grounded = true
					} else if (rest) {
						// Thrown out: come down, then eased over to their own spot,
						// on the apron, or off the stage's front onto the floor, kept
						// there (the floor under them isn't the world's).
						const fell = dropped.get(racer.id)
						if (b.feetY >= mat - 1 || fell !== undefined) {
							b.x += (rest.x - b.x) * 0.2
							b.vx = 0
							if (rest.y > mat) {
								const y = Math.min(rest.y, (fell ?? mat) + 8)
								dropped.set(racer.id, y)
								b.feetY = y
								b.vy = 0
								b.grounded = true
							}
						} else if (Math.abs(rest.x - b.x) > 2)
							b.vx = Math.max(-6, Math.min(6, (rest.x - b.x) * 0.08))
					} else {
						b.x = Math.max(ROPE_LEFT, Math.min(ROPE_RIGHT, b.x))
					}
					continue
				}
				b.tilt = undefined
				b.celebrating = done(racer)
				if (decided) {
					b.vx *= 0.85
					b.x = Math.max(ROPE_LEFT, Math.min(ROPE_RIGHT, b.x))
					continue
				}
				boots(racer)
				ropes(racer)
			}
			if (!decided) {
				stomps()
				clotheslines()
				gloves()
				chairs()
				hammers()
				throwChair()
			}
			stepItems()
			stepLights()
			stepPenguin()
			talk()
			decide()
		},
		frame(): MinigameFrame {
			const round = (n: number) => Math.round(n * 10) / 10
			return {
				slam: racers.map((r) => {
					const was = w(r)
					return [
						was.hp,
						was.outAt,
						was.how === 'thrown' ? 1 : 0,
						was.power ? SLAM_POWERS.indexOf(was.power) + 1 : 0,
						was.powerFrom,
						was.powerTill,
						was.hurtAt,
					]
				}),
				slamItems: show.items.map((i) => [
					i.id,
					SLAM_ITEMS.indexOf(i.kind),
					i.x,
					round(i.y),
					i.landedAt,
				]),
				slamBlasts: show.blasts.map((b) => [
					Math.round(b.x),
					Math.round(b.y),
					b.at,
				]),
				slamLights: show.lights.map((l) => [
					LIGHT_STATES.indexOf(l.state),
					l.since,
					round(l.y),
				]),
				slamPenguin: show.penguin
					? [round(show.penguin.x), show.penguin.vx, show.penguin.since]
					: undefined,
				slamRoar: show.roarAt,
				slamIce: show.ice.map((i) => [Math.round(i.x), i.at]),
				slamSays: show.says && [show.says.text, show.says.at, show.says.who],
				slamWrecks: show.wrecks.map((k) => [k.x, k.y, k.at, k.seed]),
				slamSmack: show.smack && [
					show.smack.who,
					show.smack.at,
					show.smack.fromX,
					show.smack.fromY,
					show.smack.x,
					show.smack.y,
					show.smack.seed,
				],
			}
		},
		apply(a, b, share) {
			const mix = (x: number, y: number) => x + (y - x) * share
			racers.forEach((racer, i) => {
				const s = a.slam?.[i]
				if (!s) return
				const was = w(racer)
				was.hp = s[0]
				was.outAt = s[1]
				was.how = s[1] < 0 ? undefined : s[2] === 1 ? 'thrown' : 'ko'
				was.power = s[3] > 0 ? SLAM_POWERS[s[3] - 1] : undefined
				was.powerFrom = s[4]
				was.powerTill = s[5]
				was.hurtAt = s[6]
				racer.body.tilt = was.outAt >= 0 ? -90 * racer.body.facing : undefined
				racer.body.celebrating = done(racer)
			})
			const next = new Map((b?.slamItems ?? []).map((i) => [i[0], i]))
			show.items = (a.slamItems ?? []).map((i) => ({
				id: i[0],
				kind: SLAM_ITEMS[i[1]],
				x: i[2],
				y: mix(i[3], next.get(i[0])?.[3] ?? i[3]),
				vy: 0,
				floor: mat,
				landedAt: i[4],
			}))
			show.blasts = (a.slamBlasts ?? []).map(([x, y, at]) => ({ x, y, at }))
			const lightsTo = b?.slamLights
			show.lights.forEach((light, i) => {
				const l = a.slamLights?.[i]
				if (!l) return
				light.state = LIGHT_STATES[l[0]]
				light.since = l[1]
				const to = lightsTo?.[i]
				light.y = to && to[0] === l[0] ? mix(l[2], to[2]) : l[2]
			})
			const p = a.slamPenguin
			const q = b?.slamPenguin
			show.penguin = p
				? {
						x: q && q[2] === p[2] ? mix(p[0], q[0]) : p[0],
						vx: p[1],
						since: p[2],
						hit: new Set(),
					}
				: undefined
			show.roarAt = a.slamRoar ?? show.roarAt
			show.ice = (a.slamIce ?? []).map(([x, at]) => ({ x, at }))
			syncIce()
			show.wrecks = (a.slamWrecks ?? []).map(([x, y, at, seed]) => ({
				x,
				y,
				at,
				seed,
			}))
			const smack = a.slamSmack
			show.smack = smack && {
				who: smack[0],
				at: smack[1],
				fromX: smack[2],
				fromY: smack[3],
				x: smack[4],
				y: smack[5],
				seed: smack[6],
			}
			show.says = a.slamSays && {
				text: a.slamSays[0],
				at: a.slamSays[1],
				who: a.slamSays[2] ?? 0,
			}
		},
	}
}
