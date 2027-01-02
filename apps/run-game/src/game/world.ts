import type { RunnerName } from '@/data/runners'
import { createSignal } from 'scoopjs'
import type { Accessor } from 'solid-js'
import type { Boost, Course, Obstacle } from '../courses/types'
import type { FruitKind } from '../draw/art/fruit'
import type { BusRide } from '../draw/busRide'
import { rideLook } from '../draw/rideLook'
import type { Controls } from '../input'
import { PLAIN_ARENA } from '../minigames/arena'
import type { Minigame, MinigameRun } from '../minigames/types'
import type { Avatar } from '../runners/looks'
import type { Playable } from '../runners/playable'
import { dressed } from '../runners/raceShirts'
import { createCarts } from './carts'
import { createCoffin } from './coffin'
import {
	BUS_START_X,
	DUCK_HEIGHT,
	GROUND_Y,
	PACK_SIZE,
	SQUASHED,
	STAND_HEIGHT,
	START_LEAD,
	START_X,
	VIEW_WIDTH,
} from './constants'
import type { Follower } from './followers'
import { createFootball } from './football'
import type { Hat } from './hats'
import { createLifeboat } from './lifeboat'
import { createBeast } from './manBearPig'
import { lineUp } from './pack'
import { racePlatforms } from './platforms'
import type { PortalRun } from './portals'
import { createRopeBridges } from './ropeBridge'
import type { SharkSwim } from './sharks'
import { createSpace } from './space'
import type { Terrain } from './terrain'

/**
 * - `countdown`: the run director's "3, 2, 1", nobody moving yet
 * - `running`: "Go!", and the bus is coming
 * - `scooped`: the bus caught up
 * - `fallen`: down a Gap
 * - `finished`: over the line ahead of it
 */
export type Phase = 'countdown' | 'running' | 'scooped' | 'fallen' | 'finished'

/**
 * Out of the race: caught by the bus, down a Gap, or over the line. Someone
 * still running when a multiplayer Round's decided isn't out: they won it.
 */
export type Out = 'scooped' | 'fallen' | 'finished'

/** Out, and not by finishing: Scooped or Fallen, which count the same. */
export const isCaught = (out: Out | undefined) =>
	out === 'scooped' || out === 'fallen'

/**
 * One runner in the race, steered by a person: the only one in single player,
 * or each of a Room's Players in a Round.
 */
export interface Racer {
	/** In a Round, the Player's seat. */
	id: string
	runner: Playable
	body: Body
	/** What they're holding, read once a tick. */
	controls: () => Controls
	/** Their colour and Player number in a Round, for telling them apart. */
	colour?: string
	number?: number
	/** Played by the game, not a Player: a robot on their name tag. */
	bot?: boolean
	/**
	 * Their team, in a Room played in Team Mode: 0 red, 1 blue (see
	 * `game/teams.ts`), their T-shirt (or a part of their costume) in its
	 * colour. Teammates' scores are added up, they don't bonk each other's
	 * heads, and they can share a Ride. None, playing for themselves.
	 */
	team?: number
	/**
	 * How far behind the Host's screen their presses are, in ticks, about:
	 * a phone's, the time its presses take to get here, and playing
	 * remotely, the race's time to get to it too. For a rhythm game to judge
	 * them by what they saw (Lollapascoopza). None, if not said.
	 */
	lag?: () => number
	/** Plain state, like the body: why they stopped, and the tick they did. */
	out?: Out
	outAt: number
	/** Over the line: where they slow to a stop, to dance. */
	danceX?: number
	/** The tick they started dancing, stopped there; undefined till they have. */
	dancingSince?: number
}

/**
 * Who's racing, as the game's given them: and the hat they've still got on
 * from the course before, in Endless, or the Round before.
 */
export type RacerEntry = Pick<
	Racer,
	'id' | 'runner' | 'controls' | 'colour' | 'number' | 'bot' | 'lag' | 'team'
> & { hat?: Hat }

/** The runner, as the physics sees them: `x` is the middle of their feet. */
/** How tall someone is, for running into things: ducking or not, squashed or not. */
export const bodyHeight = (b: Body) =>
	(b.ducking ? DUCK_HEIGHT : STAND_HEIGHT) * (b.squashed > 0 ? SQUASHED : 1)

/** A Baby Mode bubble floating someone back after a fall: see `Body['bubble']`. */
export interface FloatBack {
	from: { x: number; y: number }
	to: { x: number; y: number }
	at: number
	ticks: number
	glide: boolean
	/** Carried by the course's rescuer (see `Course['rescuer']`), not a bubble: slower. */
	rescue?: boolean
}

export interface Body {
	x: number
	feetY: number
	vx: number
	vy: number
	grounded: boolean
	ducking: boolean
	/** How fast they went into the Tunnel they're in: they go through it no slower. */
	tunnelSpeed?: number
	/** Ticks left of a stumble, during which they can't speed up. */
	stumble: number
	/** Ticks left of being squashed by a furby: half their height, and slower. */
	squashed: number
	/** Ticks left of being held still by a Swamp Man. */
	held: number
	muddy: boolean
	/** The hat they're wearing, if any: a Pumpkin, a helmet (see `hats`). */
	hat?: Hat
	/** The last one knocked off, flying, and when. */
	lostHat?: { hat: Hat; at: number }
	/** Which way they last ran: 1 right, -1 left. */
	facing: 1 | -1
	/** Up was held last tick, so holding it doesn't keep jumping. */
	wasUp: boolean
	/** And left, right and down, on skis: a trick's each pressed in the air, not held into it. */
	wasLeft: boolean
	wasRight: boolean
	wasDown: boolean
	/** On the way up from a jump of their own: letting go of up cuts it short. */
	jumping: boolean
	/** Floating down, holding jump, in a propeller beanie. */
	floating?: boolean
	/** Degrees, while flying out of the scoop. */
	spin: number
	/** Heads bounced off since last on the ground, for doubling the points. */
	combo: number
	/** Ticks left riding a corgi. */
	mount: number
	/**
	 * Sat behind a teammate on their Ride, in Team Mode: its id (see
	 * `Corgi['passenger']`). Carried along with it; duck to get off.
	 */
	passengerOn?: number
	/** The mine cart they're riding, by its index, in The Caves (see `carts`). */
	cart?: number
	/** In the lifeboat, along the water, out of a Secret's hole (see `lifeboat.ts`). */
	lifeboat?: boolean
	/** In the coffin, down its hill, into a Secret (see `coffin.ts`). */
	coffin?: boolean
	/** On one of a Secret's ladders, by where it is along: climbing up out of it (see `Secret['ladders']`). */
	ladder?: number
	/**
	 * Caught on a shipwreck's deck, gliding low over it: ticks left till its
	 * pirate throws them back up, and none, once he has (see `wreck.ts`).
	 */
	wreck?: number

	/**
	 * On a glider, out over the sea, steering it up and down, until it comes
	 * down on the island.
	 */
	gliding: boolean
	/**
	 * Swimming, under the sea, off the land into it, till they're up on the
	 * shore the far side (see `swim.ts`).
	 */
	swimming?: boolean
	/**
	 * Swimming along the surface, out of a minigame, in its water: drawn
	 * lying along, head first, in their swim pose, as under the sea (see
	 * `minigames/treadWater`).
	 */
	paddling?: boolean
	/**
	 * In a minigame's water: how far over they're turned, from 0, stood up
	 * treading water, to 1, lying along swimming; between, turning over from
	 * one to the other (see `minigames/treadWater`). Not in it, not said.
	 */
	lie?: number
	/**
	 * Baby Mode, fallen: floated back in a bubble, `from` where they fell
	 * `to` where they're put back (see `respawn`), from the tick `at`, for
	 * `ticks`; on a glider, `glide`, back up in the sky over the sea.
	 */
	bubble?: FloatBack
	/** Ticks left being carried by a flying goose. */
	carried: number
	/**
	 * Caught by a condor, falling off a Leap, here: being carried down from
	 * it, along its way down to the valley floor (see `rideCondor`).
	 */
	condorFrom?: { x: number; y: number }
	/**
	 * Down a Secret's Gap (see `Secret`): `in` its cavern, its floor their
	 * Ground, or on down its shaft to it; or `flung`, thrown back up out of
	 * it, flying, till they're up over the course again (see `secret.ts`).
	 */
	secret?: 'in' | 'flung'
	/** Ticks before another Player can bounce on their head again. */
	stomped: number
	/** Ticks left sat down on the ground, bounced on: no running, no jumping, till they're up. */
	knockedDown: number
	/**
	 * Knocked down by a boulder: sliding back down the slope on their back
	 * till they're at this x, at its foot (see `Obstacle`'s `boulder`).
	 */
	tumble?: number
	/** The Platform they're stood on, by its index: on the Ground if none. */
	on?: number
	/**
	 * Or the deck of the cyclist they're stood on, being wheeled along: by
	 * its index in the world's obstacles, where its left end was last tick,
	 * and how high, to tell they're still on it (see `deckAt`).
	 */
	bed?: { index: number; left: number; top: number }
	/** Ticks left of dropping through `on`'s Platform, ducked off it. */
	dropping: number
	/** Which one that is. */
	droppingFrom?: number
	/** The height they last stood at: what the camera follows, not every jump. */
	floor: number
	/**
	 * On skis or a snowboard, the whole way down The Slopes: which of the
	 * rack's they took, from 1 (see `BOARDS`); 0, on foot.
	 */
	board: number
	/** The trick they're in the middle of, in the air, if any, and how far through it, in ticks. */
	trick?: TrickKind
	trickTicks: number
	/** How far round they've turned in it, in degrees: what it's drawn by. */
	turn: number
	/** The tricks done since leaving the snow, to be scored on landing. */
	airTricks: TrickKind[]
	/** The Rail they're grinding along, by its index, if any; and for how long. */
	grind?: number
	grindTicks: number
	/** Ticks left lying in the snow after a wipeout. */
	wipeout: number
	/**
	 * Where they took off from, if it was the ski jump, or the long jump's
	 * board: for how far they flew.
	 */
	launchX?: number
	/** Had their go at the long jump, this course: one each. */
	longJumped?: boolean
	/** Where they landed in its sand, if they did: their mark in it. */
	longJumpMark?: number
	/** The hats they had on getting onto a Ride, by kind: one each time. */
	rodeWearing?: string[]
	/** Been up on top of a guard tower: the Great Wall's special goal. */
	toppedTower?: boolean
	/** Germs popped, landing on them: Karolinska's special goal. */
	germsPopped?: number
	/** Dropped the cage the prisoner was in, setting them free: Rocket Launch's special goal. */
	freedPrisoner?: boolean
	/** Waited in the lifeboat for its captain, and saved him: Scoop Cruises' special goal. */
	savedCaptain?: boolean
	/**
	 * Shaken off whatever they were up on by the boss's stomp: down through
	 * every Platform in the way, to the floor.
	 */
	flungDown?: boolean
	/**
	 * How many of a River's crocodiles they're on, bouncing in turn from the
	 * first, without touching down; and the most they've managed, every one
	 * of them the Pyramids' special goal.
	 */
	crocChain?: number
	crocBest?: number
	/**
	 * How fast they were going as they left the ground, or last bounced off
	 * something: steering in the air goes no further off it than
	 * `AIR_STEER_ON` and `AIR_STEER_BACK`. None, on the ground.
	 */
	airBase?: number
	/** In a River, wading, last tick: to splash in only on the way in. */
	wading?: boolean
	/**
	 * Wading a minigame's flood (Jughead's): no faster than this, the next
	 * tick. Set by the minigame every tick they're in it, and used up.
	 */
	wadeTop?: number
	/** Been down a Secret, and thrown back up out of it: Everest's special goal. */
	foundSecret?: boolean
	/** Called out to, coming up to whoever's at a Secret's far end (see `Secret['greets']`). */
	greeted?: boolean
	/** Caught by ManBearPig, not the bus: smashed, flying, and out. */
	smashed?: boolean
	/** The bonus runner they unlocked on this course, by runner id, if they did: for the finish screen. */
	unlocked?: string
	/** Got to the course's hidden bonus runner, this go (see `Course['found']`). */
	metFound?: boolean
	/**
	 * A bonus runner freed (Rocket Launch's prisoner), by id: theirs to run
	 * as once they're over the finish line, and not if they're not.
	 */
	freeing?: string
	/** How many of the course's hunted fika they've picked up, this go (see `Course['hunt']`). */
	hunted?: number
	/** How many times running they've jumped off a rope bridge that `breaks`: on the ground, back to none. */
	bridgeJumps?: number
	/**
	 * Hanging on to the end of one half of a rope bridge they've broken,
	 * Platform `index`'s, `near` or `far`, swinging down with it, and then
	 * hanging there, till they jump up out (see `breakBridge`).
	 */
	hanging?: { index: number; side: 'near' | 'far' }
	/**
	 * Jumped up out of the gorge off it, `dir` the bank's way: straight up
	 * the bank's side till they're up over its top, at `top`, then on onto it.
	 */
	climbing?: { dir: number; top: number }
	/** Broke a rope bridge, jumping on it: Machu Picchu's special goal. */
	brokeBridge?: boolean
	/**
	 * In a haunted house's monster's clutches, since tick `at`: `caught`, up
	 * in its attic, held there; then `rising`, up out of a grave past the
	 * house (see `haunted.ts`).
	 */
	haunt?: { stage: 'caught' | 'rising'; at: number }
	/** Killed by its monster, and come back a ghost: Halloween Town's special goal. */
	ghost?: boolean
	/** Fruit Kebab: the fruit skewered on their sword, the first at the bottom. */
	skewered?: FruitKind[]
	/** Fruit Kebab: the tick the latest piece went on, so it can slide down. */
	skewerAt?: number
	/**
	 * Done all there is to do in a minigame (see `MinigameRun['done']`):
	 * stood still, they dance, as over the line.
	 */
	celebrating?: boolean
	/**
	 * Their miner's lamp drawn unlit, its beam left off: Haunted House casts
	 * every lamp's light itself, blocked by walls, off its mirror, and only
	 * while its battery lasts (see `minigames/hauntedHouse`).
	 */
	lampOff?: boolean
	/**
	 * Potato Rain: hit by a potato, and knocked into the ground up to the
	 * waist, stuck there, from this race tick on (see `minigames/potatoRain`).
	 */
	buriedAt?: number
	/** Jump Rope: tripped by the rope, sat down out of it, from this race tick on. */
	trippedAt?: number
	/** Drawn stood up straight, whatever they're doing: on a pogo stick, say. */
	standStill?: boolean
	/** On a pogo stick: drawn in their pogo pose, if they've one (see `Playable['sprite']['pogo']`). */
	pogo?: boolean
	/** Drawn tipped this far, in degrees, clockwise, about their middle: a minigame's say. */
	tilt?: number
	/** Drawn at this share of their size: half, in Red Light, Green Light. Full size, if not said. */
	scale?: number
	/**
	 * On their feet on ice (see `game/ice`): `stand`, holding nothing, stood
	 * up, sliding; or `run`, holding a way, running that way, legs going,
	 * whichever way they're sliding.
	 */
	icePose?: 'stand' | 'run'
	/**
	 * Stood on a skateboard, as Skate Jam has them: drawn on it in their
	 * snowboard stance, their feet on its deck wherever they are on the
	 * ramp, turned `turn` degrees; `across` their width, 1 to -1 and back,
	 * spun round; curled up in a trick, or in a heap, wiped out; and the
	 * board, in a kickflip, turning over under them, which of its frames
	 * (`SKATEBOARD_FLIP`), if it is; or in a shove-it, turning round flat
	 * (`SKATEBOARD_SHOVE`). `over`: degrees more they're turned over, about
	 * their middle, not their feet, in a flip. `superdude`: flat out in the
	 * air in their dive pose, the board out ahead on their hands (drawn by
	 * Skate Jam), not under their feet.
	 */
	skate?: {
		turn: number
		across: number
		crouched: boolean
		flip?: number
		shove?: number
		over?: number
		superdude?: boolean
	}
}

/**
 * A trick in the air, on skis or a snowboard: spun round, flipped back or
 * forward, or a grab.
 */
export type TrickKind = 'spin' | 'backflip' | 'frontflip' | 'grab'
export const TRICK_KINDS: TrickKind[] = [
	'spin',
	'backflip',
	'frontflip',
	'grab',
]

/**
 * Someone else out running: anyone at all, or occasionally a club member.
 * Like the runner's body, `x` is the middle of their feet.
 */
export interface Pacer {
	id: number
	name: string
	member?: RunnerName
	/** One of the club's guests, by their `Playable`'s id. */
	guest?: string
	/** Anyone else's look, made up for them. */
	look?: Avatar
	/** Not anyone at all: a skeleton, running with you. */
	skeleton?: boolean
	sprite: Playable['sprite']
	x: number
	feetY: number
	vx: number
	vy: number
	grounded: boolean
	/** How fast they go, left to it. */
	pace: number
	/** Ticks left of being dazed, after being bounced on. */
	dazed: number
	/** Flying out of the scoop, spinning `spin` degrees. */
	scooped: boolean
	spin: number
	/** The Platform they're stood on, by its index: on the Ground if none. */
	on?: number
	/** How fast they went into the Tunnel they're in: they go through it no slower. */
	tunnelSpeed?: number
	/** Down, sliding, under a low branch or a tall hurdle, or down a hill, as anyone: see `duckUnder`. */
	ducking?: boolean
	/** Ticks left of sliding down the hill they're on, for the fun of it: see `slideDownhill`. */
	hillSlide?: number
	/** Ticks since they got into a shrink ray, being shrunk away on its plate: see `PACER_SHRINK`. */
	shrink?: number
	/** On a glider, out over the sea, as anyone: see `flyPacer`. */
	gliding?: boolean
	/** Swimming, under the sea, as anyone: see `swimPacer`. */
	swimming?: boolean
	/** On skis or a snowboard, down The Slopes, as anyone: see `skiPacer`. */
	board?: number
	/** A trick they're doing in the air, and how far round they've turned in it. */
	trick?: TrickKind
	trickTicks?: number
	turn?: number
	/** The Rail they're grinding along, if any. */
	grind?: number
	/** Caught by a condor, off a Leap, here: being carried down from it, as anyone. */
	condorFrom?: { x: number; y: number }
}

/**
 * - `hopping`: hopping about the path, at you if you're near
 * - `riding`: on your head
 * - `dazed`: bounced on, and can't be again for a moment
 * - `scooped`: flying out of the scoop
 */
export type FurbyState = 'hopping' | 'riding' | 'dazed' | 'scooped'

/** A furby on the course, in Furby Fields. `x` is the middle of its feet. */
export interface Furby {
	id: number
	asset: string
	/** Where it hops about. */
	home: number
	x: number
	feetY: number
	vx: number
	vy: number
	grounded: boolean
	facing: 1 | -1
	state: FurbyState
	/** Ticks left of resting before the next hop, riding, or being dazed. */
	timer: number
	/** Ticks since it last landed, for its squash. */
	landed: number
	/** Degrees, while flying out of the scoop. */
	spin: number
	/** Whose head it's on, while `riding`. */
	rider?: string
}

/**
 * - `waiting`: sat on the path, barking for you to hop on when you're near
 * - `ridden`: galloping along with you on its back
 * - `tired`: had enough, and sat down where you got off, spent (see `SpentLook`), for good: only a waiting one is ridden
 * - `scooped`: flying out of the scoop
 */
export type CorgiState = 'waiting' | 'ridden' | 'tired' | 'scooped'

/**
 * A Ride, a corgi or whatever the course's are, waiting to be ridden. `x` is
 * the middle of its feet; a glider's, the middle of its control bar.
 */
export interface Corgi {
	id: number
	x: number
	/** How high over the Ground it waits, up on a ledge, if it's not on the Ground. */
	up?: number
	feetY: number
	vx: number
	vy: number
	facing: 1 | -1
	state: CorgiState
	barking: boolean
	/** Degrees, while flying out of the scoop. */
	spin: number
	/** Who's on its back, while `ridden`. */
	rider?: string
	/** And a teammate sat behind them, in Team Mode, if one's hopped on too. */
	passenger?: string
	/** The rarer one of them, if the course's Rides have one: see `RideLook`. */
	rare?: boolean
	/** A glider's, flying off with no one on it: how long it's been going. */
	adrift?: number
	/** Up off the ground under its rider, last tick: for a trick, as it leaves it. */
	aloft?: boolean
}

/**
 * - `flying`: over the course, from behind, low enough to jump into
 * - `swooping`: a condor, in to catch whoever's falling off a Leap
 * - `carrying`: someone, hanging on underneath
 * - `leaving`: let them go, and off up and away
 */
export type FlyerState = 'flying' | 'swooping' | 'carrying' | 'leaving'

/** A goose flying over the course, at Haga. `feetY` is the bottom of it. */
export interface Flyer {
	id: number
	x: number
	feetY: number
	/** How high it flies, its feet off the ground. */
	altitude: number
	/** Where its feet are, flying along, before it bobs: gliding to `altitude` over what's below. */
	cruise: number
	/** Climbing away, once it's let go. */
	vy: number
	state: FlyerState
	/** Who it's carrying, or swooping in to catch. */
	rider?: string
	/** Or which Pacer, by their id. */
	pacer?: number
}

export interface Bus {
	/** The front of the scoop. */
	frontX: number
	speed: number
	/** Ticks left of the scoop's flick, after scooping someone. */
	scooping: number
	/** How far behind the runner it's allowed to get: see `BUS_LEASH_FULL`. */
	leash: number
	/**
	 * How far up its Scoop Arm reaches, from the Ground's line, for someone
	 * up on a Platform or a rooftop: negative is down.
	 */
	reach: number
	/** How it's drawn going up and down: see `rideBus`. */
	ride?: BusRide
}

/**
 * An obstacle and what's happened to it. Some are there for everyone: a rock
 * trips up each racer who runs into it, once. Others are used up by the first
 * to get to it: a hurdle knocked over, geese flown off.
 */
export interface ObstacleState {
	obstacle: Obstacle
	/** Used up for everyone: by the first racer, or by the bus. */
	used: boolean
	/** Which racers it's had its go at, for the ones that are there for everyone. */
	hit: Set<string>
	/** Scooped up by the bus, when, and how fast it flew off: rocks, and children. */
	scooped?: { at: number; vx: number; x?: number }
	/**
	 * Geese, disturbed: when they took off (see `gooseTakeoff`). A Steam
	 * Vent: when it last puffed. A Zombie: when it woke, by the race's
	 * clock (see `wakeZombies`).
	 */
	flown?: number
	/** A cyclist riding round a loop: how many times round it's been. */
	lap?: number
	/** A shark: where it is, swimming, and what it's after (see `sharks.ts`). */
	swim?: SharkSwim
}

/**
 * A boost and what's happened to it. A fika's had by the first to get to it;
 * a cheerer cheers on everyone who passes, once each.
 */
export interface BoostState {
	boost: Boost
	/** Had, by the first racer to it. */
	used: boolean
	/** Which racers it's cheered on. */
	hit: Set<string>
	/** Ticks left of a cheerer's "Go!" bubble. */
	cheering: Accessor<number>
	setCheering: (ticks: number) => void
	/** Who they're cheering on: whoever passed them. */
	cheered: string
}

/** Words popping up over the runner: "Ouch!", "Fika!". */
export interface Popup {
	id: number
	text: string
	x: number
	y: number
	born: number
	/** Its colour, if not the usual white: Skate Jam's specials, pink. */
	colour?: string
}

/**
 * What bonus points are for, on top of a point a metre, and what loses
 * them: `hazards`, whose points are negative.
 */
export type BonusKind =
	| 'heads'
	| 'fika'
	| 'cheers'
	| 'corgis'
	/** The Caves' mine carts: rides too, but not the course's Ride. */
	| 'carts'
	| 'cones'
	/** Haga's football, kicked all the way over the finish line. */
	| 'football'
	| 'geese'
	| 'pumpkins'
	| 'hats'
	| 'barcodes'
	| 'rings'
	| 'tricks'
	| 'grinds'
	| 'gates'
	| 'jumps'
	| 'speed'
	| 'hazards'

export interface Result {
	kind: 'scooped' | 'fallen' | 'finished'
	/** Scooped, not by the bus but smashed by ManBearPig (see `manBearPig.ts`). */
	smashed?: boolean
	/** How far the runner got, in world pixels from the start line. */
	distance: number
	/** For a finish, how far back the bus was. */
	busGap: number
}

export interface WorldOptions {
	/** Points carried on from earlier courses, in Endless. */
	startScore?: number
	/**
	 * A multiplayer Round: the camera frames everyone, nobody scores, and it's
	 * decided when one Player's left.
	 */
	round?: boolean
	/**
	 * A Round in Baby Mode: no bus, a fall's not out (back on your feet just
	 * past the Gap), and anyone left behind is carried along faster.
	 */
	baby?: boolean
	/**
	 * A Round that's a minigame, not a race: played in its arena, the camera
	 * kept still on it, no bus and nobody else about, and decided by it.
	 */
	minigame?: Minigame
	/**
	 * Only a preview, on the menu: played by bots, silently (see `hush`),
	 * and nothing in it counts, so nothing's collected by it.
	 */
	preview?: boolean
}

/** Where the bus is in Baby Mode: parked well out of the way, off the course. */
export const BABY_BUS_PARKED = -100_000

/** A body on the start line at `x`. */
export function startingBody(terrain: Terrain, x: number): Body {
	return {
		x,
		feetY: terrain.groundY(x),
		vx: 0,
		vy: 0,
		grounded: true,
		ducking: false,
		stumble: 0,
		squashed: 0,
		held: 0,
		muddy: false,
		facing: 1,
		wasUp: false,
		wasLeft: false,
		wasRight: false,
		wasDown: false,
		jumping: false,
		spin: 0,
		combo: 0,
		mount: 0,
		gliding: false,
		carried: 0,
		stomped: 0,
		knockedDown: 0,
		dropping: 0,
		floor: terrain.groundY(x),
		board: 0,
		trickTicks: 0,
		turn: 0,
		airTricks: [],
		grindTicks: 0,
		wipeout: 0,
	}
}

/** How far apart Players line up on the start line, one behind the other. */
export const START_GAP = 26

/**
 * Everything about one attempt at a course. The physics is plain mutable state,
 * stepped once a tick by the game controller; the signals are what the HUD and
 * the sprites follow.
 *
 * Everyone in `entries` races; the first of them is who single player's HUD,
 * score and summary are about.
 */
export function createWorld(
	course: Course,
	entries: RacerEntry[],
	options: WorldOptions = {},
) {
	const {
		startScore = 0,
		round = false,
		baby = false,
		minigame,
		preview = false,
	} = options
	const terrain: Terrain = course.terrain
	const racers: Racer[] = entries.map(({ hat, ...entry }, i) => ({
		...entry,
		// In their team's colour, if they're on one, or the race's own T-shirt,
		// if it has one (see `raceShirts.ts`).
		runner: dressed(entry.runner, course.raceShirt, entry.team),
		body: { ...startingBody(terrain, START_X - i * START_GAP), hat },
		outAt: 0,
	}))
	const runner = racers[0].runner
	/** Nobody's out cheering or directing who's running. */
	const running = new Set(racers.map((r) => r.runner.member).filter(Boolean))
	const [phase, setPhase] = createSignal<Phase>('countdown')
	const [ticks, setTicks] = createSignal(0)
	const [raceTicks, setRaceTicks] = createSignal(0)
	const [camera, setCamera] = createSignal(START_X - VIEW_WIDTH * START_LEAD)
	/**
	 * How far up the camera's looking, from where the course's lowest is:
	 * negative is up. Starting at the top of a mountain, off the top of the
	 * screen, looking up at the start line from the first tick, as at the
	 * foot of any other course.
	 */
	const startY = terrain.groundY(START_X)
	const [cameraY, setCameraY] = createSignal(
		startY < 0 ? Math.round(startY - GROUND_Y) : 0,
	)
	const [playerX, setPlayerX] = createSignal(START_X)
	const [busX, setBusX] = createSignal(BUS_START_X)
	const [popups, setPopups] = createSignal<Popup[]>([])
	const [scoops, setScoops] = createSignal(0)
	const [result, setResult] = createSignal<Result>()
	/** How far round they've got, in whole metres: a point each. */
	const [metres, setMetres] = createSignal(0)
	const [bonus, setBonus] = createSignal(0)
	/** Each kind of bonus, how many and for how much, for the summary. */
	const bonuses: Record<BonusKind, { count: number; points: number }> = {
		heads: { count: 0, points: 0 },
		fika: { count: 0, points: 0 },
		cheers: { count: 0, points: 0 },
		corgis: { count: 0, points: 0 },
		carts: { count: 0, points: 0 },
		cones: { count: 0, points: 0 },
		football: { count: 0, points: 0 },
		geese: { count: 0, points: 0 },
		pumpkins: { count: 0, points: 0 },
		hats: { count: 0, points: 0 },
		barcodes: { count: 0, points: 0 },
		rings: { count: 0, points: 0 },
		tricks: { count: 0, points: 0 },
		grinds: { count: 0, points: 0 },
		gates: { count: 0, points: 0 },
		jumps: { count: 0, points: 0 },
		speed: { count: 0, points: 0 },
		hazards: { count: 0, points: 0 },
	}
	const addBonus = (kind: BonusKind, points: number) => {
		bonuses[kind].count++
		bonuses[kind].points += points
		setBonus(bonus() + points)
	}
	/** This course's points: a point a metre, and the bonuses, less the hazards. Never below 0. */
	const courseScore = () => Math.max(0, metres() + bonus())

	const body = racers[0].body
	const bus: Bus = {
		frontX: baby || minigame ? BABY_BUS_PARKED : BUS_START_X,
		speed: 0,
		scooping: 0,
		leash: START_X - BUS_START_X,
		reach: 0,
	}
	/** How far across the screen the camera keeps the runner, swinging round as they turn. */
	const view = { lead: START_LEAD }

	const runDirector =
		course.runDirectors.find((member) => !running.has(member)) ??
		course.runDirectors[0]
	/**
	 * Nobody's out cheering for themselves, they're the one running; nor
	 * the run director, who's at the start, counting everyone down.
	 */
	const busy = (member: RunnerName) =>
		running.has(member) || member === runDirector
	const notRunner = (member: RunnerName) => {
		if (!busy(member)) return member
		const { cheerers } = course
		const at = cheerers.indexOf(member)
		for (let i = 1; i <= cheerers.length; i++) {
			const next = cheerers[(at + i) % cheerers.length]
			if (!busy(next)) return next
		}
		return member
	}

	/**
	 * Which of the course's Rides is the rarer one, this time, if its Rides
	 * have one and it's turned up: occasionally, one in place of any of them.
	 * A Remote Player's is the Host's, sent with the rest (see `Mirror`).
	 */
	const share = rideLook(course).rare?.share ?? 0
	const rides = course.corgis?.length ?? 0
	const rareAt =
		rides && Math.random() < share ? Math.floor(Math.random() * rides) : -1

	const obstacles: ObstacleState[] = course.obstacles.map((obstacle) => ({
		obstacle,
		used: false,
		hit: new Set<string>(),
	}))
	const boosts: BoostState[] = course.boosts.map((placed) => {
		const boost =
			placed.kind === 'cheer'
				? { ...placed, member: notRunner(placed.member) }
				: placed
		const [cheering, setCheering] = createSignal(0)
		return {
			boost,
			used: false,
			hit: new Set<string>(),
			cheering,
			setCheering,
			cheered: '',
		}
	})

	let popupId = 0
	const popup = (text: string, x: number, y: number, colour?: string) =>
		setPopups((all) => [
			...all,
			{
				id: popupId++,
				text,
				x,
				y,
				born: ticks(),
				...(colour ? { colour } : {}),
			},
		])

	/** How much of the course the camera shows: 1, or up to `MAX_ZOOM` zoomed out to frame a Round (more, with someone down a Secret). */
	const [zoom, setZoom] = createSignal(1)
	/** Who's won a Round, and in what order everyone came, once it's decided. */
	const [order, setOrder] = createSignal<Racer[]>()

	const world = {
		course,
		/** Single player's runner, and their body: the first racer's. */
		runner,
		racers,
		round,
		/** Baby Mode: see `WorldOptions`. */
		baby: round && baby,
		/** Only a preview, on the menu: see `WorldOptions`. */
		preview,
		/** The minigame being played, if it's one: see `WorldOptions`. Set once it's made. */
		minigame: undefined as MinigameRun | undefined,
		runDirector,
		terrain,
		body,
		bus,
		view,
		obstacles,
		boosts,
		phase,
		setPhase,
		/** Ticks since the course loaded. */
		ticks,
		setTicks,
		/** Ticks since "Go!". */
		raceTicks,
		setRaceTicks,
		camera,
		setCamera,
		cameraY,
		setCameraY,
		zoom,
		setZoom,
		/** How wide the camera's view is, in world pixels. */
		viewWidth: () => VIEW_WIDTH * zoom(),
		order,
		setOrder,
		/** The tick a Round was decided. */
		decidedAt: 0,
		/** Since when only one Player's been left running, if only one is. */
		aloneSince: undefined as number | undefined,
		/** The body's and the bus's positions, as signals, for the HUD. */
		playerX,
		setPlayerX,
		busX,
		setBusX,
		popups,
		/**
		 * How many Obstacles the bus has scooped: a signal, as an Obstacle's
		 * `scooped` isn't, for what draws them to know (see `scoopObstacle`).
		 */
		scoops,
		setScoops,
		setPopups,
		popup,
		result,
		setResult,
		/** How far back the bus was as they crossed the line, for the summary once they've run off. */
		finish: { busGap: 0, ahead: 0 },
		/** Everyone else on the path. Plain state, like the body. */
		pack: [] as Pacer[],
		/** At most this many of them: in a Round, fewer the more Players there are. */
		packSize: minigame
			? 0
			: round
				? Math.max(0, PACK_SIZE - racers.length)
				: PACK_SIZE,
		/** Who's next to join the pack, and when. */
		packState: { nextId: 0, nextJoin: 0 },
		metres,
		setMetres,
		bonuses,
		addBonus,
		courseScore,
		/** The points so far, with any carried on from earlier courses in Endless. */
		score: () => startScore + courseScore(),
		/** The course's furbies and corgis, if it has any. Plain state, like the body. */
		furbies: (course.furbies ?? []).map(
			({ x, asset }, id): Furby => ({
				id,
				asset,
				home: x,
				x,
				feetY: terrain.groundY(x),
				vx: 0,
				vy: 0,
				grounded: true,
				facing: -1,
				state: 'hopping',
				// Not all hopping in step.
				timer: (id * 13) % 40,
				landed: 99,
				spin: 0,
			}),
		),
		/** Geese flying over, and which of the course's flyovers is next. Plain state. */
		flyers: [] as Flyer[],
		flyerState: { next: 0, nextId: 0 },
		/** The course's mine carts, if it has a mine. Plain state, like the body. */
		carts: createCarts({ course, terrain }),
		/** Its Secret's lifeboat, if it has one: see `SecretLifeboat`. Plain state, like the body. */
		lifeboat: createLifeboat(course),
		/** Its Secret's coffin, if it has one: see `SecretCoffin`. Plain state, like the body. */
		coffin: createCoffin(course),
		/** Its football, if it has one: see `Football`. Plain state, like the body. */
		ball: createFootball({
			football: course.football,
			// An egg's as a football's kicked, in a Round too.
			egg: course.egg,
			terrain,
		}),
		/** Whoever's following anyone along: see `Follower`. Plain state. */
		followers: [] as Follower[],
		/** The course's Platforms, which move with the tick: see `platformAt`. */
		platforms: racePlatforms(course.platforms ?? []),
		/** Its rope bridges, sagging under whoever's on them: see `ropeBridge`. Plain state. */
		ropeBridges: createRopeBridges(course.platforms ?? []),
		/** A Portal at work, if one is: see `portals`. Plain state, like the body. */
		portal: undefined as PortalRun | undefined,
		/**
		 * When a bad mushroom was last eaten, if one has been: the whole screen
		 * goes funny for `TRIP_TICKS` after. Plain state.
		 */
		trippedAt: undefined as number | undefined,
		/**
		 * When the course's harvester started on its tree, if it has (see
		 * `stepHarvester`). Plain state: drawn from it, by the tick.
		 */
		harvesterAt: undefined as number | undefined,
		/**
		 * The course's hidden bonus runner's own hat, stolen off their head
		 * (see `Course['found']`'s `hat`): gone from it for the rest of the
		 * race. Plain state.
		 */
		foundHatStolen: false,
		/**
		 * Whether the course's rescuer has carried anyone over a fall yet this
		 * run (see `Course['rescuer']`): only the once. Plain state.
		 */
		rescued: false,
		/** The course's Portals that have gone off, and let everyone through, by index. */
		portalsDone: new Set<number>(),
		/** Rocket Launch's plasma bolts, its cage and its boss: see `space.ts`. */
		space: createSpace(course),
		/**
		 * Huddinge's wild boar, and what it turns into, jumped on: see
		 * `manBearPig.ts`. Plain state, like the body.
		 */
		beast: createBeast(course),
		/**
		 * A haunted house's bats, when they burst out of its door, and its
		 * window, when it was smashed, if they have been (see `haunted.ts`).
		 * Plain state: the sounds only. What's drawn goes by where everyone is.
		 */
		house: {
			batsAt: undefined as number | undefined,
			smashedAt: undefined as number | undefined,
		},
		corgis: (course.corgis ?? []).map(
			(x, id): Corgi => ({
				id,
				x,
				up: course.corgisUp?.[id],
				feetY: terrain.groundY(x) - (course.corgisUp?.[id] ?? 0),
				vx: 0,
				vy: 0,
				facing: -1,
				state: 'waiting',
				barking: false,
				spin: 0,
				rare: id === rareAt || undefined,
			}),
		),
	}
	lineUp(world)
	if (minigame) {
		// Kept still on the arena, from the first tick.
		const arena = minigame.arena ?? PLAIN_ARENA
		world.setCamera(arena.left)
		world.setCameraY(arena.cameraY)
		world.setZoom(arena.zoom ?? 1)
		world.minigame = minigame.start(world)
	}
	return world
}

export type World = ReturnType<typeof createWorld>

/**
 * `state`'s Obstacle scooped up by the bus, `scooped`: and the World's
 * `scoops` counted up, for what draws it to know.
 */
export function scoopObstacle(
	world: Pick<World, 'setScoops'>,
	state: ObstacleState,
	scooped: NonNullable<ObstacleState['scooped']>,
) {
	state.scooped = scooped
	world.setScoops((n) => n + 1)
}
