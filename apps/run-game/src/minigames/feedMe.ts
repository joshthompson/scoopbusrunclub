import {
	GROUND_Y,
	HITBOX_HALF_WIDTH,
	PATH_BACK,
	RUNNER_SCALE,
	STAND_HEIGHT,
	START_X,
	TICK_MS,
	VIEW_HEIGHT,
	VIEW_WIDTH,
} from '../game/constants'
import type { Terrain } from '../game/terrain'
import { type Racer, type World, bodyHeight } from '../game/world'
import type { Controls } from '../input'
import { collect } from '../saved/collected'
import { play } from '../sfx'
import { type Arena, arenaCourse, inRandomOrder } from './arena'
import { isBot } from './teams'
import {
	IDLE,
	type Minigame,
	type MinigameFrame,
	type MinigameRun,
} from './types'

/**
 * Feed Me: a valley, seen zoomed out, a giant mountain in the middle of it
 * with a face, and a cave for a mouth at the top of the hill at its foot.
 * It's hungry. Everyone's a chef, for themselves.
 *
 * "FEED ME!", it shouts, and a thought bubble comes up over its head: what
 * it wants just now. Bring it that, as many as you can, and each is a point
 * to whoever fed it; anything else, and it's disgusted, and spits it back
 * out down the hill. Every 20 seconds or so it changes its mind, and wants
 * something else, though what it wanted still counts a few seconds more.
 * Everything's vegan, and some of it's a mountain's own food. Either side
 * of the hill, a stand, the same as the other: each game, six foods picked
 * at random, four that cook and two that don't, in baskets, hung under an
 * awning, and an oven. Jump up into a basket to get what's in it. What it
 * wants is one of them, or one of them cooked: corn into popcorn, a rock
 * into a lava rock, dough into pizza; cooked, it's worth two. Come down on the head of someone carrying
 * something, and they drop it, to roll back down the hill. Press down to
 * put down what you've got, or to pick up what's lying at your feet.
 *
 * The last 15 seconds, it wants chefs: anyone who walks into its mouth
 * themselves is eaten, worth five, one gulp at a time, while everyone
 * else tries to bounce them back off the hill. At the clock,
 * the most points wins; and if anyone was eaten, the camera goes down under
 * the mountain, into the cave there, where everyone eaten is having a party,
 * with balloons and everything it was fed.
 */

/** How long it goes on; and from when it wants chefs, not food. */
export const FEED_TICKS = Math.round(90_000 / TICK_MS)
export const CHEFS_FROM = Math.round(75_000 / TICK_MS)
/** How long it wants each thing for, at least and at most, before it changes its mind. */
const CRAVE_LEAST = Math.round(18_000 / TICK_MS)
const CRAVE_MOST = Math.round(22_000 / TICK_MS)
/** How many of the things it asks for each game are cooked: always this many, the rest as they come. */
const COOKED_ASKS = 2
/** How long what it wanted before still counts, once it's changed its mind: anyone on their way with it isn't caught out. */
export const GRACE_TICKS = Math.round(5_000 / TICK_MS)
/** How long "FEED ME!", and the other big words, are up. */
const ANNOUNCED_FOR = 110
/**
 * How long it thinks before it wants the next thing: loading, in its
 * bubble. What it wanted before still counts all the while (see `welcome`).
 * Its first, it thinks of under "FEED ME!".
 */
export const THINK_TICKS = 90

// --- The valley ----------------------------------------------------------------
/** How far zoomed out it's seen: twice as wide. */
const ZOOM = 2
export const SEEN_WIDTH = VIEW_WIDTH * ZOOM
export const SEEN_HEIGHT = VIEW_HEIGHT * ZOOM
/** How far further down the world the camera looks: the valley floor lifted off the screen's bottom, a band of ground under it. */
export const LOOK_DOWN = 180
/** The screen's left edge and its top, along and up the world: the mountain in its middle. */
export const FIELD_LEFT = START_X - SEEN_WIDTH / 2
export const FIELD_TOP = VIEW_HEIGHT * (1 - ZOOM) + LOOK_DOWN
/** The middle of it all: the mountain, and its mouth. */
export const MIDDLE = START_X
const ARENA: Arena = {
	left: FIELD_LEFT,
	cameraY: LOOK_DOWN,
	walls: { left: FIELD_LEFT + 90, right: FIELD_LEFT + SEEN_WIDTH - 90 },
	zoom: ZOOM,
}
export const { left: LEFT, right: RIGHT } = ARENA.walls

/** The hill up to the mouth: flat across the top this far either side of the middle, then down to the valley floor over this far, from this high. */
export const PLATEAU = 70
const SLOPE_RUN = 430
export const HILL_HIGH = 64
/** Where the hill meets the valley floor, either side of the middle. */
export const HILL_FOOT = PLATEAU + SLOPE_RUN
export function groundY(x: number) {
	const d = Math.abs(x - MIDDLE)
	if (d <= PLATEAU) return GROUND_Y - HILL_HIGH
	if (d >= HILL_FOOT) return GROUND_Y
	return (
		GROUND_Y -
		(HILL_HIGH * (1 + Math.cos((Math.PI * (d - PLATEAU)) / SLOPE_RUN))) / 2
	)
}
const slopeAt = (x: number) => (groundY(x + 2) - groundY(x - 2)) / 4
/** The top of the hill: where the mouth's floor is. */
export const TOP = GROUND_Y - HILL_HIGH

/** The valley, as the engine sees it: the hill, and no further than it need be. */
const terrain: Terrain = {
	length: 2000,
	finishX: START_X + 2000,
	groundY,
	slope: slopeAt,
	gaps: [],
	inGap: () => false,
	walls: [],
}

/** A side of the mountain, -1 the left, 1 the right; and `x` on the left mirrored onto `side`. */
export const onSide = (side: number, x: number) =>
	side < 0 ? x : 2 * MIDDLE - x

// --- The food ---------------------------------------------------------------------
/**
 * Every food there is, by its place here, all of it vegan, some of it a
 * mountain's own: what's raw, then what's cooked. New ones only on the end,
 * so each keeps its place, as phones are sent it.
 */
export const FOOD_KINDS = [
	'banana',
	'watermelon',
	'corn',
	'bread',
	'rock',
	'snowball',
	'pineCone',
	'popcorn',
	'toast',
	'lavaRock',
	'burntBanana',
	'grilledWatermelon',
	'burntPineCone',
	'potato',
	'mushroom',
	'apple',
	'chestnut',
	'dough',
	'coal',
	'pepper',
	'pumpkin',
	'crystal',
	'icicle',
	'cloud',
	'goldNugget',
	'bakedPotato',
	'grilledMushroom',
	'bakedApple',
	'roastChestnuts',
	'pizza',
	'hotCoal',
	'roastPepper',
	'pumpkinPie',
] as const
export type FoodKind = (typeof FOOD_KINDS)[number]
/**
 * What it asks for, out loud, as much of it as it can get: "Feed me
 * snowballs!" (no "a"; what there's no more than one of, as it is: "Feed
 * me pizza!").
 */
const FOOD_WANTED: Record<FoodKind, string> = {
	banana: 'bananas',
	watermelon: 'watermelon',
	corn: 'corn',
	bread: 'bread',
	rock: 'rocks',
	snowball: 'snowballs',
	pineCone: 'pine cones',
	popcorn: 'popcorn',
	toast: 'toast',
	lavaRock: 'lava rocks',
	burntBanana: 'burnt bananas',
	grilledWatermelon: 'grilled watermelon',
	burntPineCone: 'burnt pine cones',
	potato: 'potatoes',
	mushroom: 'mushrooms',
	apple: 'apples',
	chestnut: 'chestnuts',
	dough: 'dough',
	coal: 'coal',
	pepper: 'peppers',
	pumpkin: 'pumpkins',
	crystal: 'crystals',
	icicle: 'icicles',
	cloud: 'clouds',
	goldNugget: 'gold nuggets',
	bakedPotato: 'baked potatoes',
	grilledMushroom: 'grilled mushrooms',
	bakedApple: 'baked apples',
	roastChestnuts: 'roast chestnuts',
	pizza: 'pizza',
	hotCoal: 'hot coals',
	roastPepper: 'roast peppers',
	pumpkinPie: 'pumpkin pie',
}
/** What one of each is called, out loud, brought it and disgusted: "Ewww, a snowball!" */
const FOOD_SAID: Record<FoodKind, string> = {
	banana: 'a banana',
	watermelon: 'watermelon',
	corn: 'corn',
	bread: 'bread',
	rock: 'a rock',
	snowball: 'a snowball',
	pineCone: 'a pine cone',
	popcorn: 'popcorn',
	toast: 'toast',
	lavaRock: 'a lava rock',
	burntBanana: 'a burnt banana',
	grilledWatermelon: 'grilled watermelon',
	burntPineCone: 'a burnt pine cone',
	potato: 'a potato',
	mushroom: 'a mushroom',
	apple: 'an apple',
	chestnut: 'a chestnut',
	dough: 'dough',
	coal: 'coal',
	pepper: 'a pepper',
	pumpkin: 'a pumpkin',
	crystal: 'a crystal',
	icicle: 'an icicle',
	cloud: 'a cloud',
	goldNugget: 'a gold nugget',
	bakedPotato: 'a baked potato',
	grilledMushroom: 'a grilled mushroom',
	bakedApple: 'a baked apple',
	roastChestnuts: 'roast chestnuts',
	pizza: 'pizza',
	hotCoal: 'a hot coal',
	roastPepper: 'a roast pepper',
	pumpkinPie: 'pumpkin pie',
}
const kindOf = (name: FoodKind) => FOOD_KINDS.indexOf(name)
const kindsOf = (names: FoodKind[]) => names.map(kindOf)
/** What each raw food cooks into, by their places in `FOOD_KINDS`. */
export const COOKS_TO = new Map(
	(
		[
			['corn', 'popcorn'],
			['bread', 'toast'],
			['rock', 'lavaRock'],
			['banana', 'burntBanana'],
			['watermelon', 'grilledWatermelon'],
			['pineCone', 'burntPineCone'],
			['potato', 'bakedPotato'],
			['mushroom', 'grilledMushroom'],
			['apple', 'bakedApple'],
			['chestnut', 'roastChestnuts'],
			['dough', 'pizza'],
			['coal', 'hotCoal'],
			['pepper', 'roastPepper'],
			['pumpkin', 'pumpkinPie'],
		] as [FoodKind, FoodKind][]
	).map(([raw, cooked]) => [kindOf(raw), kindOf(cooked)]),
)
/** And what each cooked one's cooked from. */
export const COOKED_FROM = new Map(
	[...COOKS_TO].map(([raw, cooked]) => [cooked, raw]),
)
/** What can't be cooked: a mountain's own, mostly. */
const UNCOOKABLE = kindsOf([
	'snowball',
	'icicle',
	'crystal',
	'cloud',
	'goldNugget',
])
/** What goes into an oven and doesn't come out: a snowball, an icicle, melted away. */
export const MELTS = new Set(kindsOf(['snowball', 'icicle']))
/** Whether `kind` goes in an oven: anything that cooks, or melts. */
export const cookable = (kind: number) => COOKS_TO.has(kind) || MELTS.has(kind)
/** Cooked, but never asked for. They're still cooked, and still spat out. */
const NEVER_WANTED = new Set(kindsOf(['grilledWatermelon', 'burntPineCone']))
/** How many of each a game's stands are stocked with, picked at random: so many that cook, so many that don't. */
const STOCK_COOKABLE = 4
const STOCK_UNCOOKABLE = 2
/** A chef, not food: what it wants at the end. And nothing, between chefs. */
export const CHEF = -2
export const NOTHING = -1
/** What each food's worth, fed to it when it wants it. */
export const worthOf = (kind: number) => (COOKED_FROM.has(kind) ? 2 : 1)
/** What a chef's worth, eaten, by how many have been before them: the first five, the next four, the rest three. */
export const chefWorth = (before: number) => [5, 4][before] ?? 3
/** How many chefs it's eaten. */
export const chefsEaten = (show: FeedShow) =>
	show.eatenAt.filter((at) => at >= 0).length

/** How big a food is, as the physics has it: round, this far across from its middle. */
export const FOOD_R = 12
/** How food falls, bounces off the ground, and rolls (what it keeps of its speed along it, a tick). */
const FALL = 0.4
const GROUND_BOUNCE = 0.25
const ROLL_KEEP = 0.96
/** How far over a carrier's head food's held: clear over their chef's hat. */
export const HELD_OVER = 32
/** How fast anyone carrying food can go. */
const CARRY_SPEED = 5.2
/** How long food lies still on the ground before it's gone, and how long it blinks for first. */
export const LIE_TICKS = 600
export const BLINK_TICKS = 150
/** How much further than touching it food can be, to be picked up. */
const PICK_REACH = 10
/** The most food lying about at once: the oldest goes, past it. */
const LOOSE_MOST = 30

/** A food: where it is, how fast it's going and how far it's turned; who's carrying it, if anyone; how long it's lain still. */
export interface Food {
	id: number
	kind: number
	x: number
	y: number
	vx: number
	vy: number
	spin: number
	/** Who's carrying it, by their place in the racers. */
	carrier?: number
	/** How long it's lain still, in ticks. */
	still: number
}

// --- The kitchen and the larder -----------------------------------------------------
/**
 * Either side of the mountain, a stand, the same as the other: an awning
 * with a basket of each of this game's foods hung under it, raw, what's to
 * be cooked nearest its oven, by the wall.
 */
export const PANTRIES = [{ side: -1 }, { side: 1 }]
/** How far in from the wall each oven is, and how far its sides are from its middle. */
const OVEN_IN = 46
export const OVEN_HALF = 34
export const ovenX = (pantry: number) =>
	onSide(PANTRIES[pantry].side, LEFT + OVEN_IN)
/** How long food takes to cook, and how much an oven holds at once. */
export const COOK_TICKS = 120
const OVEN_HOLDS = 3
/** How near its oven someone has to be, when what they put in's done, for it to jump back to them. */
const NEAR_OVEN = 220
const BASKET_FIRST = LEFT + 104
const BASKET_GAP = 48
/** How wide a basket is, from its middle, and how far up off the ground its bottom hangs: a jump up, to reach. */
export const BASKET_HALF = 16
export const BASKET_UP = 92
/** Every basket, for a game stocked with `stock`, each pantry's in turn: which pantry, what's in it, and where. */
export const basketsOf = (stock: number[]) =>
	PANTRIES.flatMap((pantry, p) =>
		stock.map((kind, i) => ({
			pantry: p,
			kind,
			x: onSide(pantry.side, BASKET_FIRST + i * BASKET_GAP),
		})),
	)
/** How long someone has to wait to get another out of the same basket, after one. */
const BASKET_AGAIN = 16

// --- The mouth ----------------------------------------------------------------------
/** How far either side of the middle someone has to be to be at its mouth. */
export const MOUTH_REACH = 34
/** How long it takes to eat anything: flown in, and chewed. */
export const EAT_TICKS = 32
/** How long food takes to fly in, of that. */
export const FLY_IN = 12
/**
 * A chef, eaten: how long they take to jump into its mouth, how long it
 * chews them (three chomps), and from how long after they jumped they're
 * gone, swallowed, its jaw shut on them the first time; and how high they
 * hop, in, over the floor of its mouth.
 */
export const CHEF_JUMP = 24
export const CHEF_CHEW = 36
export const CHEF_GONE = CHEF_JUMP + 9
const CHEF_HOP = 56
/** How long it takes to eat `kind`: a chef, longer, jumping in. */
const eatFor = (kind: number) =>
	kind === CHEF ? CHEF_JUMP + CHEF_CHEW : EAT_TICKS
/** How long it's pleased, or disgusted, for, after eating something. */
export const MOOD_TICKS = 70
/** Disgusted, it erupts a little: its frozen cap blown off the top, up, and back down on top after this long. */
export const CAP_FLIGHT = 56
/** And how long it bounces, landed, before it's settled. */
export const CAP_SETTLE = 14

// --- The party ------------------------------------------------------------------------
/** The party, under the mountain: the floor of its cave, and how far down the camera goes to see it. */
export const PARTY_FLOOR = GROUND_Y + 840
export const PAN_BY = 760
/** How long after it's decided the camera starts down; how long it takes to get there; and how long it's there before the Round's over. */
export const PAN_AFTER = 80
export const PAN_TICKS = 170
const PARTY_TICKS = 300
/** Where in the party everyone eaten dances: across its floor, from the middle, in turn. */
export const PARTY_SPOTS = [-150, 150, -230, 230, -60, 60, -310, 310]

/** What it wants just now. */
export interface Craving {
	/** A place in `FOOD_KINDS`, `CHEF`, or `NOTHING`. */
	kind: number
	/** When it started wanting it, and till when, by the world's ticks. */
	since: number
	until: number
	/** What it wanted before it, which still counts a while (see `GRACE_TICKS`). */
	before: number
}

/** Something it's eating: what, who fed it, when, and where from; and whether it was what it wanted, when it was fed. */
export interface Eating {
	kind: number
	by: number
	at: number
	fromX: number
	fromY: number
	wanted: boolean
}

/** What's to be drawn of a game of Feed Me. */
export interface FeedShow {
	/** What this game's stands are stocked with, raw: what cooks first. */
	stock: number[]
	foods: Food[]
	/** What's in each pantry's oven, cooking, since when, and whose it is. */
	ovens: [number, number, number][][]
	/** When each basket was last jumped into. */
	baskets: number[]
	craving: Craving
	/** What it's eating; and the last thing it ate, once eaten, and when. */
	eating: Eating[]
	last?: Eating & { judgedAt: number }
	/** Everything it's been fed that it wanted, in turn, for the party. */
	fed: number[]
	/** Each racer's points, and when each was eaten (-1 not), by their place in the racers. */
	scores: number[]
	eatenAt: number[]
	/** What it last said out loud, what of it's shown big, and when. */
	says?: { text: string; shown: string; at: number; loud: boolean }
	/** When the camera started down to the party (-1 not). */
	partyAt: number
	/** When its cap was last blown off, erupting (see `CAP_FLIGHT`): on its own clock, whatever else it's doing. */
	eruptedAt: number
}
const shows = new WeakMap<World, FeedShow>()
/** `world`'s game of Feed Me, for drawing, if it's one. */
export const feedOf = (world: World) => shows.get(world)

/** What it wants just now: a place in `FOOD_KINDS`, `CHEF`, or `NOTHING`. */
export function wanted(show: FeedShow, now: number) {
	return now < show.craving.since ? NOTHING : show.craving.kind
}

/** Whether it'll still have `kind`, as it is now: what it wants, or, only just changed its mind, what it wanted before. */
export const welcome = (show: FeedShow, kind: number, now: number) =>
	kind === wanted(show, now) ||
	(kind === show.craving.before && now - show.craving.since < GRACE_TICKS)

/** Where the food `racer` carries is held: up over their head. */
export function heldAt(racer: Racer) {
	const b = racer.body
	const tall =
		racer.runner.sprite.height * RUNNER_SCALE * (b.ducking ? 0.55 : 1)
	return { x: b.x, y: b.feetY - tall - HELD_OVER }
}

/** How far the camera's gone down to the party, 0 to 1, eased in and out. */
export function panned(show: FeedShow, now: number) {
	if (show.partyAt < 0) return 0
	const t = Math.max(0, Math.min(1, (now - show.partyAt) / PAN_TICKS))
	return t * t * (3 - 2 * t)
}

export const feedMe: Minigame = {
	id: 'feed-me',
	name: 'Feed Me!',
	tagline: 'Cook for a hungry mountain',
	blurb:
		'Jump into a basket to grab its food. Press down to pick food up off the ground, or put yours down. Bounce on a carrier to make them drop it.',
	goals: [
		'Feed the mountain whatever it wants',
		'Jump into a basket for food. Some things need to be cooked',
		'Most points wins',
	],
	voiced: true,
	// Up Everest: its own snowy mountain.
	tune: 'everest',
	collectables: ['hat:chefHat'],
	course: {
		...arenaCourse(
			'feed-me',
			'Feed Me',
			'The mountain is hungry. Feed it whatever it wants!',
			{
				palette: {
					'--sky-blue-top': '#8fc4e8',
					'--sky-blue-bottom': '#d4ecf4',
					'--grass-green': '#7cb84e',
					'--grass-dark-green': '#5d9a3c',
					'--grass-darker-green': '#4c8432',
					'--dirt-brown': '#c49a64',
					'--dirt-dark-brown': '#9c7448',
					'--dirt-darker-brown': '#7c5a36',
				},
				far: [],
				near: [],
				horizonTrees: false,
			},
		),
		terrain,
	},
	arena: ARENA,
	start: startFeedMe,
}

/** A food, a tick, on its own: falling, bouncing off the ground and rolling down the hill, off the walls. */
function move(food: Food) {
	food.vy += FALL
	food.x += food.vx
	food.y += food.vy
	const pen = food.y + FOOD_R - groundY(food.x)
	if (pen > 0) {
		const s = slopeAt(food.x)
		const len = Math.hypot(s, 1)
		const nx = s / len
		const ny = -1 / len
		food.y -= pen
		const into = food.vx * nx + food.vy * ny
		if (into < 0) {
			food.vx -= (1 + GROUND_BOUNCE) * into * nx
			food.vy -= (1 + GROUND_BOUNCE) * into * ny
		}
		food.vx *= ROLL_KEEP
		food.spin += food.vx / FOOD_R
		const still = Math.abs(food.vx) < 0.25 && Math.abs(food.vy) < 1
		food.still = still ? food.still + 1 : 0
	} else food.still = 0
	for (const [at, side] of [
		[LEFT, 1],
		[RIGHT, -1],
	]) {
		if ((food.x - at) * side < FOOD_R) {
			food.x = at + side * FOOD_R
			food.vx = side * Math.abs(food.vx) * 0.5
		}
	}
}

function startFeedMe(world: World): MinigameRun {
	const { racers } = world
	/** The chef's hat kept, by whoever's playing it: on the Host, on the first tick; on a phone, once it's told. */
	let hatKept = false
	const keepHat = () => {
		if (hatKept) return
		hatKept = true
		if (!world.preview && racers.some((r) => !isBot(r, '')))
			collect('hat:chefHat')
	}

	// Each in the kitchen or the larder, by turns, spread out along it,
	// facing the mountain, in a chef's hat.
	inRandomOrder(racers).forEach((racer, i) => {
		const side = i % 2 ? 1 : -1
		const b = racer.body
		b.x = Math.round(onSide(side, BASKET_FIRST + 10 + Math.floor(i / 2) * 44))
		b.feetY = groundY(b.x)
		b.floor = b.feetY
		b.grounded = true
		b.facing = side < 0 ? 1 : -1
		b.hat = { kind: 'chefHat' }
		b.celebrating = false
	})

	const now = () => world.ticks()
	// This game's food, picked at random: so many that cook, so many that don't.
	const stock = [
		...inRandomOrder([...COOKS_TO.keys()]).slice(0, STOCK_COOKABLE),
		...inRandomOrder(UNCOOKABLE).slice(0, STOCK_UNCOOKABLE),
	]
	const show: FeedShow = {
		stock,
		foods: [],
		ovens: PANTRIES.map(() => []),
		baskets: basketsOf(stock).map(() => -999),
		craving: { kind: NOTHING, since: 0, until: 0, before: NOTHING },
		eating: [],
		fed: [],
		scores: racers.map(() => 0),
		eatenAt: racers.map(() => -1),
		partyAt: -1,
		eruptedAt: Number.NEGATIVE_INFINITY,
	}
	shows.set(world, show)
	let nextId = 0
	/** When each last got something out of a basket, by the world's ticks, and which. */
	const lastBasket = racers.map(() => ({ at: -999, basket: -1 }))
	/** Whether each racer was holding down last tick, and whether they've just pressed it. */
	const downs = racers.map(() => false)
	const pressed = racers.map(() => false)
	/** How long each racer's been guarded from another bounce, last tick: up, they've just been bounced on. */
	const guarded = racers.map(() => 0)
	/** When each racer was last told an oven won't take what they've got. */
	const refusedAt = racers.map(() => -999)
	/** Whether it's over: the order set, its points final. And whether it's wanted chefs yet. */
	let over = false
	let chefsBegun = false

	const solo = racers.filter((r) => !isBot(r, '')).length === 1
	const ticksLeft = () => Math.max(0, FEED_TICKS - world.raceTicks())
	const eaten = (i: number) => show.eatenAt[i] >= 0
	const holding = (i: number) => show.foods.find((f) => f.carrier === i)
	const scoreOf = (racer: Racer) => show.scores[racers.indexOf(racer)] ?? 0
	/** Where `racer` came: one more than how many have more points. */
	const placeOf = (racer: Racer) =>
		1 + racers.filter((r) => scoreOf(r) > scoreOf(racer)).length
	const points = (n: number) => `${n} point${n === 1 ? '' : 's'}`
	/** Says `text` out loud, and `shown` of it up over its head. */
	const say = (text: string, shown = text, loud = false) => {
		show.says = { text, shown, at: now(), loud }
	}
	const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]

	function addFood(kind: number, x: number, y: number, vx = 0, vy = 0) {
		const food: Food = { id: nextId++, kind, x, y, vx, vy, spin: 0, still: 0 }
		show.foods.push(food)
		const loose = show.foods.filter((f) => f.carrier === undefined)
		if (loose.length > LOOSE_MOST) {
			const oldest = loose[0]
			show.foods = show.foods.filter((f) => f !== oldest)
		}
		return food
	}

	/** Everything it's asked for so far this game, so it never asks again. */
	const asked = new Set<number>()

	/** How many cooked things it's asked for so far this game. */
	let cookedAsked = 0

	/**
	 * How many more things it'll ask for at the fewest, after one that ends
	 * at `ends`, before it wants chefs at `chefsAt`: each wanted as long as
	 * it ever wants anything.
	 */
	const fewestAfter = (ends: number, chefsAt: number) => {
		let more = 0
		let at = ends
		for (;;) {
			const since = at + THINK_TICKS
			if (chefsAt - since < CRAVE_LEAST / 2) return more
			more++
			at = since + CRAVE_MOST
		}
	}

	/**
	 * What it wants next: something to fetch, early on; something cooked,
	 * more likely later, and always `COOKED_ASKS` of those a game, saved
	 * for its last asks if they haven't come up. Never anything it's asked
	 * for before.
	 */
	function crave() {
		const t = world.raceTicks()
		const share = Math.min(1, t / CHEFS_FROM)
		// Thinking first: its first, all through "FEED ME!".
		const since = now() + (t < ANNOUNCED_FOR ? ANNOUNCED_FOR - t : THINK_TICKS)
		const chefsAt = world.ticks() - t + CHEFS_FROM
		// Too little time left before it wants chefs to want anything else
		// in: what it wants now, wanted till then.
		if (chefsAt - since < CRAVE_LEAST / 2 && show.craving.kind >= 0) {
			show.craving.until = chefsAt
			return
		}
		const ends = Math.min(
			chefsAt,
			since +
				CRAVE_LEAST +
				Math.floor(Math.random() * (CRAVE_MOST - CRAVE_LEAST)),
		)
		// Cooked, if it still owes more than it can be sure of asking for
		// after this; otherwise now and then, more often later.
		const owed = COOKED_ASKS - cookedAsked
		const cooked =
			owed > 0 &&
			(owed > fewestAfter(ends, chefsAt) || Math.random() < 0.5 * share)
		// Nothing it's asked for already this game: from the other kind, if
		// it's had all of this one.
		const fresh = (kinds: number[]) => kinds.filter((k) => !asked.has(k))
		// What it can want: this game's food, as it is, worth a point; and,
		// cooked, worth two, all but what it never wants.
		const raw = show.stock
		const done = raw
			.map((k) => COOKS_TO.get(k))
			.filter((k): k is number => k !== undefined && !NEVER_WANTED.has(k))
		const from = fresh(cooked ? done : raw)
		const kind = pick(from.length ? from : fresh([...raw, ...done]))
		asked.add(kind)
		if (done.includes(kind)) cookedAsked++
		show.craving = {
			kind,
			since,
			until: ends,
			before: show.craving.kind,
		}
		// Its first, thought of all through "FEED ME!": just asking to be
		// fed, as the game starts, till it's thought what; then, thinking.
		if (show.craving.before === NOTHING) say('Feed me!', 'Feed me!', true)
		else say('Hmm...')
	}

	/** Thought of what it wants next: asked for, out loud. */
	function asks() {
		const { kind, since } = show.craving
		if (kind < 0 || now() !== since) return
		say(`Feed me ${FOOD_WANTED[FOOD_KINDS[kind]]}!`, 'Feed me!', true)
		play('rumble')
	}

	/** What `racer` is carrying, let go of: dropped where they are, flying a little, if they've been bounced on. */
	function letGo(i: number, bounced: boolean) {
		const food = holding(i)
		if (!food) return
		const b = racers[i].body
		food.carrier = undefined
		food.still = 0
		if (bounced) {
			const at = heldAt(racers[i])
			food.x = at.x
			food.y = at.y
			food.vx = (Math.random() - 0.5) * 5
			food.vy = -4
		} else {
			// Put down in front of them.
			food.x = b.x + b.facing * (HITBOX_HALF_WIDTH + FOOD_R)
			food.y = groundY(food.x) - FOOD_R - 2
			food.vx = b.facing * 0.8
			food.vy = 0
		}
	}

	/** Someone at the mouth: their food in it goes; or, the chef it wants, they do. */
	function feed(i: number) {
		const b = racers[i].body
		const want = wanted(show, now())
		// A chef, wanted: in they go, one gulp at a time; anyone else
		// waiting their turn. Whatever they're holding never goes in: it
		// isn't food it's after, so it's not fed it, wrong.
		if (want === CHEF) {
			if (show.eating.some((e) => e.kind === CHEF)) return
			letGo(i, true)
			show.eating.push({
				kind: CHEF,
				by: i,
				at: now(),
				fromX: b.x,
				fromY: b.feetY,
				wanted: true,
			})
			const worth = chefWorth(chefsEaten(show))
			show.eatenAt[i] = now()
			show.scores[i] += worth
			world.popup(`+${worth}`, b.x, b.feetY - 110)
			play('chomp')
			say(`Delicious ${racers[i].runner.name}!`, 'Burp!')
			play('burp')
			return
		}
		const food = holding(i)
		if (!food) return
		const at = heldAt(racers[i])
		show.foods = show.foods.filter((f) => f !== food)
		const good = welcome(show, food.kind, now())
		show.eating.push({
			kind: food.kind,
			by: i,
			at: now(),
			fromX: at.x,
			fromY: at.y,
			wanted: good,
		})
		if (good) {
			show.scores[i] += worthOf(food.kind)
			world.popup(`+${worthOf(food.kind)}`, b.x, b.feetY - 110)
		}
		play('whoosh')
	}

	/** What it's eating, chewed and swallowed: delighted; or disgusted, spat back out the way it came. */
	function judge(eating: Eating) {
		show.last = { ...eating, judgedAt: now() }
		if (eating.kind === CHEF) return
		if (eating.wanted) {
			show.fed.push(eating.kind)
			say(pick(['Mmm!', 'Delicious!', 'Yum yum!', 'More!']))
			play('chomp')
			play('yum')
			return
		}
		const side = eating.fromX < MIDDLE ? -1 : 1
		addFood(
			eating.kind,
			MIDDLE + side * 20,
			TOP - 40,
			side * (4 + Math.random() * 2.5),
			-6 - Math.random() * 2,
		)
		// Disgusted, out loud, the food named, often: big, what fits.
		const said = FOOD_SAID[FOOD_KINDS[eating.kind]] ?? 'that'
		const bare = said.replace(/^(a|an) /, '')
		// What it wants, but raw: told to cook it.
		const cooked = COOKS_TO.get(eating.kind)
		const raw = cooked !== undefined && welcome(show, cooked, now())
		// What it wants, but cooked: it wanted it as it was.
		const uncooked = COOKED_FROM.get(eating.kind)
		const overdone = uncooked !== undefined && welcome(show, uncooked, now())
		const wantedRaw = overdone ? FOOD_WANTED[FOOD_KINDS[uncooked]] : ''
		const [text, shown] = pick<[string, string?]>(
			overdone
				? [
						[`Not ${said}?! I wanted uncooked ${wantedRaw}!`, 'Not cooked!'],
						[
							`${bare[0].toUpperCase()}${bare.slice(1)}?! I wanted raw ${wantedRaw}!`,
							'I wanted it raw!',
						],
						[
							`Why did you cook it?! I wanted raw ${wantedRaw}!`,
							'Why cook it?!',
						],
						['I wanted it raw!'],
					]
				: raw
					? [
							[`You need to cook the ${bare}!`, 'Cook it!'],
							[`Cook the ${bare} first!`, 'Cook it first!'],
							[`Raw ${bare}?! Cook it!`, 'Cook it!'],
							[`Put that ${bare} in the oven!`, 'In the oven!'],
							['I wanted it cooked!', 'Cook it!'],
						]
					: [
							[`Ewww, ${said}!`, 'Ewww!'],
							[`Ewww! ${bare[0].toUpperCase()}${bare.slice(1)}?!`, 'Ewww!'],
							[`Not ${said}!`, 'Not that!'],
							[`Who brings me ${said}?!`, 'What the heck?!'],
							[`I hate ${bare}!`, 'I hate it!'],
							[`Get that ${bare} away!`, 'Get it away!'],
							['Gross!'],
							['Yuck!'],
							['Bleurgh!'],
							['Disgusting!'],
							['Revolting!'],
							['Absolutely not!'],
						],
		)
		say(text, shown ?? text, true)
		// Erupting, a little: its cap blown off (see `CAP_FLIGHT`), unless
		// it's still up in the air from the last time.
		play('yuck')
		if (now() - show.eruptedAt > CAP_FLIGHT + CAP_SETTLE) {
			show.eruptedAt = now()
			play('blorp')
		}
	}

	function decide() {
		if (over) return
		over = true
		const order = [...racers].sort((a, b) => scoreOf(b) - scoreOf(a))
		world.setOrder(order)
		world.decidedAt = world.ticks()
		const best = scoreOf(order[0])
		const winners = order.filter((r) => scoreOf(r) === best)
		const said =
			winners.length > 1
				? 'It’s a tie!'
				: solo && !isBot(order[0], '')
					? 'You win!'
					: `${order[0].runner.name} wins!`
		world.popup(said, MIDDLE, TOP - 230)
		play('finished')
		// Anyone eaten: down to the party, after a moment.
		if (show.eatenAt.some((at) => at >= 0))
			show.partyAt = world.ticks() + PAN_AFTER
	}

	/** Food lying about, by `i`'s feet, picked up, as they press down with their hands free: the nearest. */
	function pickUp(i: number) {
		const b = racers[i].body
		const top = b.feetY - STAND_HEIGHT - 8
		const food = show.foods
			.filter(
				(f) =>
					f.carrier === undefined &&
					Math.abs(f.x - b.x) < HITBOX_HALF_WIDTH + FOOD_R + PICK_REACH &&
					f.y + FOOD_R > top &&
					f.y - FOOD_R < b.feetY + 4,
			)
			.sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0]
		if (!food) return
		food.carrier = i
		play('fika')
	}

	/** Anyone jumping up into a basket, head first: its food, if their hands are free. */
	function baskets() {
		racers.forEach((racer, i) => {
			const b = racer.body
			if (eaten(i) || b.grounded || b.vy >= 0) return
			const head = b.feetY - bodyHeight(b)
			basketsOf(show.stock).forEach((basket, k) => {
				const bottom = groundY(basket.x) - BASKET_UP
				if (Math.abs(b.x - basket.x) > BASKET_HALF + HITBOX_HALF_WIDTH * 0.5)
					return
				if (head > bottom + 6 || head < bottom - 26) return
				const last = lastBasket[i]
				if (last.basket === k && now() - last.at < BASKET_AGAIN) return
				// Bumped: up it swings, and they come back down.
				show.baskets[k] = now()
				lastBasket[i] = { at: now(), basket: k }
				b.vy = Math.max(b.vy, 1)
				// What they had, swapped for it: put back in, raw; cooked, too
				// good to waste, dropped.
				const had = holding(i)
				if (had?.kind === basket.kind) {
					play('stomp')
					return
				}
				if (had && COOKED_FROM.has(had.kind)) letGo(i, true)
				else if (had) show.foods = show.foods.filter((f) => f !== had)
				addFood(basket.kind, b.x, bottom).carrier = i
				play('fika')
			})
		})
	}

	/** The ovens: raw food put in by anyone carrying it into one, cooked, and popped out, toward the mountain. */
	function ovens() {
		PANTRIES.forEach((pantry, p) => {
			const x = ovenX(p)
			const oven = show.ovens[p]
			const done = oven.filter(([, since]) => now() - since >= COOK_TICKS)
			for (const [raw, , by] of done) {
				if (MELTS.has(raw)) {
					world.popup('Melted!', x, groundY(x) - 130)
					play('splashOther')
					continue
				}
				const out = -pantry.side
				const cooked = addFood(
					COOKS_TO.get(raw) ?? raw,
					x + out * (OVEN_HALF - 6),
					groundY(x) - 40,
					out * (2.5 + Math.random()),
					-6,
				)
				// Whoever put it in, still about, hands free: back to them.
				const cook = racers[by]
				if (
					cook &&
					!eaten(by) &&
					!holding(by) &&
					Math.abs(cook.body.x - x) < NEAR_OVEN
				)
					cooked.carrier = by
				world.popup('Ding!', x, groundY(x) - 130)
				play('ding')
			}
			show.ovens[p] = oven.filter(([, since]) => now() - since < COOK_TICKS)
			for (const [i, racer] of racers.entries()) {
				const food = holding(i)
				if (!food) continue
				if (Math.abs(racer.body.x - x) > OVEN_HALF + HITBOX_HALF_WIDTH) continue
				// Won't go in: said so, over the oven, once as they get there.
				const refused = !cookable(food.kind)
					? 'Can’t cook that!'
					: show.ovens[p].length >= OVEN_HOLDS
						? 'Oven’s full!'
						: undefined
				if (refused) {
					if (now() - refusedAt[i] > 120)
						world.popup(refused, x, groundY(x) - 130)
					refusedAt[i] = now()
					continue
				}
				show.foods = show.foods.filter((f) => f !== food)
				show.ovens[p].push([food.kind, now(), i])
				play('squelch')
			}
		})
	}

	// --- The bot ----------------------------------------------------------------
	const skills = new Map<string, number>()
	const skillOf = (racer: Racer) => {
		let skill = skills.get(racer.id)
		if (skill === undefined) {
			skill = 0.25 + Math.random() * 0.65
			skills.set(racer.id, skill)
		}
		return skill
	}
	/** Till when each bot's jumping, and dawdling, by the world's ticks. */
	const jumps = new Map<string, number>()
	const dawdles = new Map<string, number>()
	const stuck = new Map<string, { x: number; ticks: number }>()
	/**
	 * What each bot makes of the craving that began `since`: when they
	 * notice it's changed (till then, still after what it wanted before,
	 * like someone who hasn't looked up), and what they think it wants,
	 * muddled now and then (the raw food for a dish, forgetting to cook it,
	 * or another food altogether), till it's spat back at them.
	 */
	const minds = new Map<
		string,
		{ since: number; noticeAt: number; thinks: number; fedAt: number }
	>()
	function mindOf(racer: Racer, skill: number) {
		const c = show.craving
		let mind = minds.get(racer.id)
		if (!mind || mind.since !== c.since) {
			const slow = c.kind === CHEF ? 0.4 : 1
			let thinks = c.kind
			if (c.kind >= 0 && Math.random() < 0.08 + (1 - skill) * 0.3) {
				const cooked = COOKED_FROM.get(c.kind)
				const others = show.stock.filter((k) => k !== c.kind)
				thinks =
					cooked !== undefined && Math.random() < 0.6
						? cooked
						: (pick(others) ?? c.kind)
			}
			mind = {
				since: c.since,
				noticeAt:
					c.since +
					Math.round(slow * (90 + (1 - skill) * 210 + Math.random() * 120)),
				thinks,
				fedAt: mind?.fedAt ?? -1,
			}
			minds.set(racer.id, mind)
		}
		return mind
	}

	function bot(racer: Racer): Controls {
		const i = racers.indexOf(racer)
		if (world.order() || eaten(i)) return IDLE
		const b = racer.body
		const t = now()
		const skill = skillOf(racer)
		const jump = (hold = 16) => {
			if (b.grounded && t > (jumps.get(racer.id) ?? 0) + 3)
				jumps.set(racer.id, t + hold)
		}
		const mind = mindOf(racer, skill)
		// Just fed it: a breather, pleased (or put out), before the next.
		const last = show.last
		if (last && last.by === i && last.judgedAt > mind.fedAt) {
			mind.fedAt = last.judgedAt
			// Spat back: they'll look again at what it wants.
			if (!last.wanted) mind.thinks = show.craving.kind
			dawdles.set(
				racer.id,
				t + Math.round((90 + Math.random() * 150) * (1.4 - skill)),
			)
		}
		// Now and then, a moment's dither, more the less they're any good.
		if (t < (dawdles.get(racer.id) ?? 0)) return IDLE
		if (Math.random() < 0.01 * (1.5 - skill))
			dawdles.set(racer.id, t + 20 + Math.floor(Math.random() * 50))

		// Not looked up yet: still after what it wanted before, a while, if anything.
		const want =
			t < mind.noticeAt
				? t - show.craving.since < GRACE_TICKS * 2
					? show.craving.before
					: NOTHING
				: wanted(show, t) === NOTHING
					? NOTHING
					: mind.thinks
		const raw = COOKED_FROM.get(want) ?? want
		const held = holding(i)
		let aim = MIDDLE + (b.x < MIDDLE ? -120 : 120)
		let down = false
		let under: number | undefined
		/** The nearest of `xs` to them. */
		const nearest = (xs: number[]) =>
			xs.sort((a, c) => Math.abs(a - b.x) - Math.abs(c - b.x))[0]

		if (want === CHEF) {
			// Up and in; and anyone else nearer it, bounced off on the way.
			if (held) down = true
			else {
				aim = MIDDLE
				const rival = racers.find(
					(r, j) =>
						j !== i &&
						!eaten(j) &&
						Math.abs(r.body.x - MIDDLE) < Math.abs(b.x - MIDDLE) &&
						Math.abs(r.body.x - b.x) < 40 + skill * 40,
				)
				if (rival && Math.random() < skill * 0.2) jump()
			}
		} else if (held) {
			if (held.kind === want) aim = MIDDLE
			else if (held.kind === raw && raw !== want)
				aim = nearest(PANTRIES.map((_, p) => ovenX(p)))
			else down = true
		} else if (want !== NOTHING) {
			const loose = show.foods
				.filter(
					(f) =>
						f.carrier === undefined &&
						(f.kind === want || (f.kind === raw && raw !== want)),
				)
				.sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0]
			// Something cooking for it: waiting by that oven, for it to come out.
			const cooking = PANTRIES.findIndex((_, p) =>
				show.ovens[p].some(([k]) => k === raw && raw !== want),
			)
			if (loose && Math.abs(loose.x - b.x) < 500 + skill * 400) {
				aim = loose.x
				// There: down, to pick it up.
				if (Math.abs(loose.x - b.x) < 14) down = true
			} else if (cooking >= 0 && skill > 0.6)
				aim = ovenX(cooking) - PANTRIES[cooking].side * (OVEN_HALF + 30)
			else {
				under = nearest(
					basketsOf(show.stock)
						.filter((k) => k.kind === raw)
						.map((k) => k.x),
				)
				if (under !== undefined) aim = under
			}
		}
		const dx = aim - b.x
		const near = under !== undefined ? 4 : 8
		const go = Math.abs(dx) > near ? Math.sign(dx) : 0
		if (under !== undefined && Math.abs(dx) <= 10 + (1 - skill) * 6) jump(18)
		// Up against something: over it.
		const was = stuck.get(racer.id)
		if (go && was && Math.abs(b.x - was.x) < 0.5) {
			was.ticks++
			if (was.ticks > 6) jump()
		} else stuck.set(racer.id, { x: b.x, ticks: 0 })
		if (was) was.x = b.x
		return {
			left: go < 0,
			right: go > 0,
			up: t < (jumps.get(racer.id) ?? 0),
			// Pressed, and let go, and pressed: each press does it once.
			down: down && b.grounded && t % 8 < 4,
		}
	}

	/** Everyone eaten, at the party: dancing, each in their spot, out of everyone's way. */
	function partyOn() {
		let n = 0
		racers.forEach((racer, i) => {
			if (!eaten(i)) return
			const b = racer.body
			const spot = PARTY_SPOTS[n++ % PARTY_SPOTS.length]
			// Just eaten: hopping up into its mouth, and in it as it shuts on
			// them (its jaw drawn over them, see `draw/feedMe`).
			const since = world.ticks() - show.eatenAt[i]
			const jumped = show.eating.find((e) => e.kind === CHEF && e.by === i)
			if (jumped && since < CHEF_GONE) {
				const u = Math.min(1, since / CHEF_JUMP)
				const inside = TOP - PATH_BACK + 2
				b.x = jumped.fromX + (MIDDLE - jumped.fromX) * u
				b.feetY =
					jumped.fromY +
					(inside - jumped.fromY) * u -
					Math.sin(u * Math.PI) * CHEF_HOP
				b.floor = b.feetY
				b.vx = 0
				b.vy = u < 0.5 ? -4 : 4
				b.grounded = u >= 1
				b.ducking = false
				b.knockedDown = 0
				b.celebrating = false
				return
			}
			b.x = MIDDLE + spot
			b.feetY = PARTY_FLOOR
			b.floor = PARTY_FLOOR
			b.vx = 0
			b.vy = 0
			b.grounded = true
			b.ducking = false
			b.knockedDown = 0
			b.held = 2
			b.facing = b.x < MIDDLE ? 1 : -1
			b.celebrating = true
		})
	}

	const run: MinigameRun = {
		id: 'feed-me',
		ticksLeft,
		// Just their points: nearly everyone's eaten, by the end, so it
		// isn't news.
		chip: (racer) => `${scoreOf(racer)} ${scoreOf(racer) === 1 ? 'pt' : 'pts'}`,
		score: scoreOf,
		controls: (racer, held) => {
			const i = racers.indexOf(racer)
			if (eaten(i)) return IDLE
			// Down, just pressed, not held: for picking up and putting down.
			if (held.down && !downs[i]) pressed[i] = true
			downs[i] = held.down
			return held
		},
		note: (racer) => points(scoreOf(racer)),
		timeNote: (racer) => points(scoreOf(racer)),
		placeOf,
		done: (racer) =>
			eaten(racers.indexOf(racer)) || (over && placeOf(racer) === 1),
		out: () => false,
		// Nobody bounces on anyone eaten, and nobody eaten, hopping into its
		// mouth, on anyone.
		bounces: (racer, other) =>
			!eaten(racers.indexOf(racer)) && !eaten(racers.indexOf(other)),
		// Their arrow over what they're carrying, not on it: over the
		// tallest food, held over their head, whatever their hat (the arrow
		// goes over that too, as much as it stands up).
		tagRise: (racer) => (holding(racers.indexOf(racer)) ? HELD_OVER + 18 : 0),
		holding: () =>
			show.partyAt >= 0 &&
			world.ticks() < show.partyAt + PAN_TICKS + PARTY_TICKS,
		announce: () => {
			const t = world.raceTicks()
			// Down at the party, for a moment, as the camera gets there.
			if (world.order()) {
				const there = world.ticks() - show.partyAt - PAN_TICKS
				return show.partyAt >= 0 && there >= 0 && there < ANNOUNCED_FOR
					? 'Party time!'
					: undefined
			}
			// Not over the countdown's numbers: from "Go!".
			if (world.phase() !== 'running') return undefined
			if (t < ANNOUNCED_FOR) return 'FEED ME!'
			const into = t - CHEFS_FROM
			if (into >= 0 && into < ANNOUNCED_FOR) return 'Chefs on the menu!'
			return undefined
		},
		bot,
		step() {
			keepHat()
			// Eaten: at the party, from the moment they're swallowed.
			partyOn()
			// Down to the party, once it's decided, anyone having been eaten.
			if (show.partyAt >= 0)
				world.setCameraY(LOOK_DOWN + PAN_BY * panned(show, world.ticks()))
			if (world.phase() !== 'running') return
			// Nobody past the walls; anyone carrying food, slowed by it.
			racers.forEach((racer, i) => {
				if (eaten(i)) return
				const b = racer.body
				if (b.x < LEFT) {
					b.x = LEFT
					b.vx = Math.max(0, b.vx)
				} else if (b.x > RIGHT) {
					b.x = RIGHT
					b.vx = Math.min(0, b.vx)
				}
				if (holding(i))
					b.vx = Math.max(-CARRY_SPEED, Math.min(CARRY_SPEED, b.vx))
				b.celebrating = over && placeOf(racer) === 1
			})

			if (!over) {
				// What it wants: a change of mind, every so often; then chefs.
				const t = world.raceTicks()
				if (t >= CHEFS_FROM) {
					if (!chefsBegun) {
						chefsBegun = true
						show.craving = {
							kind: CHEF,
							since: now(),
							until: Number.POSITIVE_INFINITY,
							before: show.craving.kind,
						}
						say('Now... feed me chefs!', 'Feed me!', true)
						play('rumble')
					}
				} else {
					if (now() >= show.craving.until) crave()
					asks()
				}

				racers.forEach((racer, i) => {
					if (eaten(i)) return
					const b = racer.body
					// Bounced on: whatever they're carrying, dropped.
					const bounced = b.stomped > guarded[i]
					guarded[i] = b.stomped
					if (bounced && holding(i)) {
						letGo(i, true)
						world.popup('Dropped it!', b.x, b.feetY - 110)
						play('stomp')
					}
					// Down pressed: what they've got, put down; or, their hands
					// free, whatever's by their feet, picked up.
					else if (pressed[i] && b.knockedDown === 0) {
						if (holding(i)) {
							letGo(i, false)
							play('pop')
						} else pickUp(i)
					}
					pressed[i] = false
				})
				baskets()
				ovens()
				// At its mouth.
				racers.forEach((racer, i) => {
					if (eaten(i) || racer.body.knockedDown > 0) return
					if (Math.abs(racer.body.x - MIDDLE) < MOUTH_REACH) feed(i)
				})
			}
			// Its cap, blown off, coming back down on top.
			if (now() - show.eruptedAt === CAP_FLIGHT) play('rubble')
			// Chewed and swallowed, or spat out.
			const chewed = show.eating.filter((e) => now() - e.at >= eatFor(e.kind))
			show.eating = show.eating.filter((e) => now() - e.at < eatFor(e.kind))
			for (const e of chewed) judge(e)

			// Every food: carried, held over their head; or loose, moving, and
			// gone, if it's lain about too long.
			for (const food of show.foods) {
				if (food.carrier === undefined) {
					move(food)
					continue
				}
				const at = heldAt(racers[food.carrier])
				food.x = at.x
				food.y = at.y
				food.vx = racers[food.carrier].body.vx
				food.vy = 0
				food.still = 0
			}
			const gone = show.foods.filter((f) => f.still > LIE_TICKS)
			if (gone.length)
				show.foods = show.foods.filter((f) => f.still <= LIE_TICKS)

			// Over at the clock, or once everyone's been eaten.
			if (
				!over &&
				(world.raceTicks() >= FEED_TICKS || racers.every((_, i) => eaten(i)))
			)
				decide()
		},
		frame(): MinigameFrame {
			const l = show.last
			const c = show.craving
			return {
				feedFoods: show.foods.map((f) => [
					f.id,
					f.kind,
					Math.round(f.x * 10) / 10,
					Math.round(f.y * 10) / 10,
					Math.round(f.spin * 10) / 10,
					f.carrier ?? -1,
					f.still,
				]),
				feedOvens: show.ovens.map((oven) => oven.flat()),
				feedBaskets: [...show.baskets],
				feedStock: [...show.stock],
				feedCraving: [
					c.kind,
					c.since,
					Number.isFinite(c.until) ? c.until : -1,
					c.before,
				],
				feedEating: show.eating.flatMap((e) => [
					e.kind,
					e.by,
					e.at,
					e.fromX,
					e.fromY,
					e.wanted ? 1 : 0,
				]),
				feedLast: l
					? [l.kind, l.by, l.at, l.fromX, l.fromY, l.wanted ? 1 : 0, l.judgedAt]
					: [],
				feedFed: [...show.fed],
				feedScores: [...show.scores],
				feedEatenAt: [...show.eatenAt],
				feedSays: show.says
					? [
							show.says.text,
							show.says.at,
							show.says.shown,
							show.says.loud ? 1 : 0,
						]
					: undefined,
				feedPartyAt: show.partyAt,
				feedErupted: Number.isFinite(show.eruptedAt) ? show.eruptedAt : -1e9,
				winner: over ? 1 : -2,
			}
		},
		apply(a, b, share) {
			const next = new Map((b?.feedFoods ?? []).map((f) => [f[0], f]))
			show.foods = (a.feedFoods ?? []).map(
				([id, kind, x, y, spin, carrier, still]) => {
					const to = next.get(id)
					const mix = (from: number, i: number) =>
						to ? from + ((to[i] as number) - from) * share : from
					return {
						id,
						kind,
						x: mix(x, 2),
						y: mix(y, 3),
						vx: 0,
						vy: 0,
						spin: mix(spin, 4),
						carrier: carrier < 0 ? undefined : carrier,
						still,
					}
				},
			)
			if (a.feedOvens)
				show.ovens = a.feedOvens.map((flat) => {
					const oven: [number, number, number][] = []
					for (let i = 0; i + 2 < flat.length; i += 3)
						oven.push([flat[i], flat[i + 1], flat[i + 2]])
					return oven
				})
			if (a.feedBaskets) show.baskets = [...a.feedBaskets]
			if (a.feedStock) show.stock = [...a.feedStock]
			const c = a.feedCraving
			if (c)
				show.craving = {
					kind: c[0],
					since: c[1],
					until: c[2] < 0 ? Number.POSITIVE_INFINITY : c[2],
					before: c[3],
				}
			const e = a.feedEating ?? []
			show.eating = []
			for (let i = 0; i + 5 < e.length; i += 6)
				show.eating.push({
					kind: e[i],
					by: e[i + 1],
					at: e[i + 2],
					fromX: e[i + 3],
					fromY: e[i + 4],
					wanted: e[i + 5] === 1,
				})
			const l = a.feedLast
			show.last = l?.length
				? {
						kind: l[0],
						by: l[1],
						at: l[2],
						fromX: l[3],
						fromY: l[4],
						wanted: l[5] === 1,
						judgedAt: l[6],
					}
				: undefined
			if (a.feedFed) show.fed = [...a.feedFed]
			if (a.feedScores) show.scores = [...a.feedScores]
			if (a.feedEatenAt) show.eatenAt = [...a.feedEatenAt]
			show.says = a.feedSays
				? {
						text: a.feedSays[0],
						at: a.feedSays[1],
						shown: a.feedSays[2],
						loud: a.feedSays[3] === 1,
					}
				: undefined
			show.partyAt = a.feedPartyAt ?? -1
			show.eruptedAt = a.feedErupted ?? Number.NEGATIVE_INFINITY
			keepHat()
			over = a.winner !== undefined && a.winner > -2
			racers.forEach((racer, i) => {
				racer.body.celebrating = eaten(i) || (over && placeOf(racer) === 1)
			})
		},
	}
	return run
}
