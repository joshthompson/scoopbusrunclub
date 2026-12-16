import type { BeastFrame } from '../game/manBearPig'
import type { Phase } from '../game/world'
import type { Action } from '../input'
import type { MinigameFrame } from '../minigames/types'
import type { CustomRunner } from '../runners/customRunners'
import type { Avatar } from '../runners/looks'
import type { Sound } from '../sfx'
import type { Placing } from './Results'
import type { Seat } from './room'

/**
 * What the Host and the phones in its Room say to each other, over trystero.
 * A phone only ever sends its Player's controls and choices; the Host tells
 * it what to show, and a phone playing remotely, the race itself. The Host
 * runs the only race (see docs/adr/0001-host-sends-state-not-inputs.md).
 */

/** The same as the 3D game's, so both games' Rooms are one family. */
export const APP_ID = 'scoopbus-run-club'

/** A Room's trystero room: its code, kept apart from the 3D game's. */
export const trysteroRoom = (code: string) => `run-game:${code}`

/** Room Codes: no I, L, O or 0 and 1, which get mixed up read off a screen. */
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'
export const CODE_LENGTH = 4

export function newRoomCode() {
	let code = ''
	for (let i = 0; i < CODE_LENGTH; i++)
		code += CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]
	return code
}

/** Tidied up as typed: upper case, and nothing that can't be in one. */
export const cleanCode = (typed: string) =>
	typed
		.toUpperCase()
		.split('')
		.filter((char) => CODE_LETTERS.includes(char))
		.join('')
		.slice(0, CODE_LENGTH)

/**
 * The link a phone opens to join the Room: this page's, or under
 * `pnpm dev:phones`, this computer's on the local network, so the Host can be
 * on localhost and phones still reach it.
 */
export const padLink = (code: string) =>
	`${import.meta.env.VITE_PHONE_ORIGIN ?? location.origin}${import.meta.env.BASE_URL}?pad=${code}`

/** The Room Code in a scanned QR code: a Room's link, or just the code. */
export function codeFromScan(text: string) {
	try {
		const code = new URL(text).searchParams.get('pad')
		if (code) return cleanCode(code)
	} catch {
		// Not a link.
	}
	const code = cleanCode(text.trim())
	return code.length === CODE_LENGTH ? code : ''
}

/**
 * How far behind the newest frame it's sent a Remote Player's phone plays
 * the race back, in ticks: two frames, so there's always one to head for.
 */
export const PLAYBACK_BEHIND_TICKS = 4

/** The longest name a Player can go by: long enough, and still fits over their head. */
export const MAX_PLAYER_NAME = 12

/** A Player's name, tidied: one line, no runs of spaces, and not too long. */
export const cleanPlayerName = (typed: string) =>
	typed.replace(/\s+/g, ' ').trim().slice(0, MAX_PLAYER_NAME)

/**
 * How a phone plays:
 * - `controller`: a Phone Controller, the race on the big screen
 * - `remote`: a Remote Player, the race on the phone too
 */
export type PadMode = 'controller' | 'remote'

/**
 * How a Room goes, as its Starter chooses in the lobby. Its courses are
 * always chosen at random, and shuffled:
 * - `parkrun`: five of them
 * - `half`: a Half Marathon, ten of them
 * - `marathon`: every course, once
 * - `backyard`: a Backyard Ultra, every course and round again, till the
 *   Starter (or the Host) calls it after a Round
 * - `pick`: Pick and Choose, as long as a Backyard Ultra, but before each
 *   Round, someone at random picks its course, someone new each time (see
 *   `Choosing`)
 */
export type RoomMode = 'parkrun' | 'half' | 'marathon' | 'backyard' | 'pick'

/**
 * How its Rounds are raced, as its Starter chooses in the lobby too:
 * - `scoop`: the bus coming, scooping up the last; fall down a Gap and
 *   you're out. Last one standing wins.
 * - `baby`: no bus; fall, and you're back on your feet past the Gap; left
 *   behind, and you're carried along faster. First over the line wins.
 */
export type GameMode = 'scoop' | 'baby'

/**
 * What its Rounds are, as its Starter chooses in the lobby too:
 * - `races`: courses, raced
 * - `minigames`: minigames, each played in its arena (see `minigames`),
 *   any that are for too many Players left out
 * - `mixup`: a race, then a minigame, and so on
 */
export type RoundKind = 'races' | 'minigames' | 'mixup'

/**
 * Whom its Players play for, as its Starter chooses in the lobby too:
 * - `free`: Free For All, everyone for themselves
 * - `teams`: Team Mode, red against blue (see `game/teams.ts`). Each
 *   team's points are added up; teammates don't bonk each other's heads,
 *   and can share a Ride; a minigame in teams keeps them together.
 */
export type TeamPlay = 'free' | 'teams'

/** Phone → Host, on the `pad` action. Its controls go on `input`, as packed bits. */
export type PadMessage =
	/**
	 * Hello, or hello again: the same device gets the same seat back.
	 * `screen`: a computer, showing the Room just as the Host does, so it's
	 * sent the whole Room (see `RoomView`), not just its own Player.
	 */
	| {
			type: 'hello'
			device: string
			mode: PadMode
			screen?: boolean
			/** What they go by, if they've said (see `cleanPlayerName`). */
			name?: string
	  }
	/** What they go by, whoever they run as: blank, their runner's name. */
	| { type: 'name'; name: string }
	/** Switching between playing on the big screen and on the phone. */
	| { type: 'mode'; mode: PadMode }
	/** Who they'll run as. A custom runner comes with its look, which only the phone has. */
	| { type: 'pick'; character: string; custom?: CustomRunner }
	| { type: 'ready'; ready: boolean }
	| { type: 'leave' }
	/** The Starter, choosing how the Room goes. */
	| { type: 'roomMode'; mode: RoomMode }
	/** The Starter, choosing how its Rounds are raced. */
	| { type: 'gameMode'; mode: GameMode }
	/** The Starter, choosing what its Rounds are: races, minigames, or both. */
	| { type: 'roundKind'; kind: RoundKind }
	/** The Starter, choosing Free For All or Team Mode. */
	| { type: 'teamPlay'; play: TeamPlay }
	/** Over to the other team, in Team Mode, in the lobby. */
	| { type: 'team'; team: number }
	/**
	 * Playing remotely, and there's a Round on that this phone's not been
	 * sent the start of, or has lost: sent again, please.
	 */
	| { type: 'resync' }
	/** The Starter, starting the first Round. */
	| { type: 'start' }
	/** The Starter, stopping the countdown to it. */
	| { type: 'cancel' }
	/** The Starter, between Rounds of a Backyard Ultra: that's enough, to the Podium. */
	| { type: 'finish' }
	/** The Starter, at the Podium: back to the lobby for another go. */
	| { type: 'lobby' }
	/** The Starter, between Rounds: on to the next now, not waiting. */
	| { type: 'next' }
	/** The Starter, pausing a Round, or carrying on. */
	| { type: 'pause'; paused: boolean }
	/** The Starter, from the pause menu on their phone: what they picked (see `PauseItem`). */
	| { type: 'menu'; item: PauseItem }
	/** Whoever's picking the next course, in Pick and Choose: this one, by its index. */
	| { type: 'choose'; course: number }
	/** And in a Mixup, which they're picking from: races, minigames, or (none) asked again. */
	| { type: 'chooseKind'; kind?: PlayKind }
	/** Watching a Round, not in it (or not any more): how they feel about it (see `Reaction`). */
	| { type: 'react'; reaction: Reaction }

/**
 * What a Player watching a Round can send up the big screen: having joined
 * while it was on, or out of it while others race on. A laugh, a cheer, a
 * poo, a heart, a skull and crossbones, a mind blown, a scream, or a cry.
 */
export type Reaction =
	| 'laugh'
	| 'cheer'
	| 'poop'
	| 'heart'
	| 'skull'
	| 'mindBlown'
	| 'shock'
	| 'sad'
export const REACTIONS: Reaction[] = [
	'laugh',
	'cheer',
	'poop',
	'heart',
	'skull',
	'mindBlown',
	'shock',
	'sad',
]

/**
 * A reaction on its way up the big screen: who sent it (their colour and
 * name), when, by the Round's tick, and how far across it goes up, 0 to 1.
 */
export interface ShownReaction {
	id: number
	reaction: Reaction
	colour: string
	name: string
	born: number
	across: number
}

/**
 * The pause menu's items, on the Starter's phone, as on the big screen: the
 * Host's sound effects and music, on or off; its Voice, in a minigame with
 * any (Scoop Slam's commentators); its Markers, arrows or names; back to
 * the lobby; and ending the Room. Resuming is `pause`.
 */
export type PauseItem =
	| 'effects'
	| 'music'
	| 'voice'
	| 'markers'
	| 'lobby'
	| 'end'

/**
 * Pick and Choose: who's picking the next course, and how long they've got
 * left, in seconds, as everyone sees it (`seat` is their seat's id). Or,
 * `ahead`, picking it on their phone before this Round's over, done with
 * it themselves: no hurry, the course they've `picked` so far theirs to
 * change till the next Round starts.
 */
/** A Round's course: raced, or a minigame's arena. */
export type PlayKind = 'race' | 'minigame'

export interface Choosing {
	seat: string
	number: number
	name: string
	colour: string
	secondsLeft?: number
	ahead?: boolean
	picked?: number
	/** The course they're on, by its index, picking on the big screen. */
	cursor: number
	/**
	 * A Mixup's pool, races and minigames both: which they're picking from,
	 * asked first so it's not one long list. None, not said yet.
	 */
	kind?: PlayKind
	/** How many times each course has been raced this go, by its index. */
	played: number[]
	/**
	 * Which can be picked, by index (see `PLAYS`): races, minigames, or
	 * both, as the Room's set; no minigame that's for fewer Players.
	 */
	pool: number[]
}

/**
 * Where the Room's got to:
 * - `lobby`: Players joining, and picking who they'll be
 * - `starting`: everyone's ready, and the first Round's about to start
 * - `round`: a Round's on
 * - `results`: between Rounds, the Standings up
 * - `choosing`: Pick and Choose, someone picking the next Round's course
 * - `podium`: all done, the top three on the Podium
 */
export type RoomStage =
	| 'lobby'
	| 'starting'
	| 'choosing'
	| 'round'
	| 'results'
	| 'podium'

/**
 * How a Player's doing, for their phone:
 * - `picking`: hasn't picked who they'll be yet
 * - `waiting`: joined while a Round was on, and in from the next
 */
export type PlayerStatus =
	| 'picking'
	| 'waiting'
	| 'ready'
	| 'racing'
	| 'scooped'
	| 'fallen'
	| 'finished'
	| 'won'
	/** Out of a minigame, still being played: buried, in Potato Rain. */
	| 'out'

/** Host → Phone, on the `view` action: everything its screen shows, but the race. */
export interface PadView {
	/** The Room's full: there's no seat for them. */
	full?: boolean
	/** The Room's been ended at the big screen, or by its Starter: gone for good. */
	ended?: boolean
	/**
	 * Reactions to send up the big screen: watching the Round and not in it
	 * (joined while it was on, or out of it while others race on), or
	 * anyone, between Rounds.
	 */
	canReact?: boolean
	/**
	 * Out of a minigame whose out still move about (see `MinigameRun`'s
	 * `outMoves`): their arrows still, with the reactions.
	 */
	stillMoves?: boolean
	mode: PadMode
	/** Their Player number, from 1, and colour. */
	number: number
	colour: string
	character?: string
	/** What they go by, as the Host has it: none, their runner's name. */
	name?: string
	ready: boolean
	/** Who's been picked by someone else. */
	taken: string[]
	/**
	 * Who's unlocked on the big screen, by runner id: for picking from as
	 * well as anyone unlocked on the device that's joined.
	 */
	unlocked?: string[]
	/**
	 * The big screen's own custom runners, for picking too: by their id
	 * there, `custom:<id>`.
	 */
	hostRunners?: CustomRunner[]
	stage: RoomStage
	status: PlayerStatus
	/** In the last Round, out of how many; at the Podium, overall. */
	place?: number
	of?: number
	/** Their Standings. */
	points: number
	/** The Round on, or just had, if it's a minigame: its name. */
	minigame?: string
	/** And what to do in it, in a line ("Pick tulips, dodge potatoes"). */
	minigameHint?: string
	/** And how it's played (its `goals`), while it waits for its Starter: for the start card on every screen, not only the big one. */
	minigameGoals?: string[]
	/** In a minigame, the buttons they've to play with just now, if not all four (see `MinigameRun['buttons']`). */
	buttons?: Action[]
	/** And how they're drawn, if not plainly (see `Minigame['arrowLook']`). */
	arrowLook?: 'rock'
	paused: boolean
	/**
	 * A Round on its start screen, held till its Starter presses anything: the
	 * Starter's Player number. Not, once it's under way.
	 */
	waitingForStarter?: number
	/** Between Rounds, as the big screen counts down to it: what's next, and in how many seconds. */
	next?: string
	nextIn?: number
	course: string
	/** How the Room's set to go, and how its Rounds are raced, for everyone to see. */
	roomMode: RoomMode
	gameMode: GameMode
	roundKind: RoundKind
	/** Free For All or Team Mode; and in Team Mode, their team (see `Seat['team']`). */
	teamPlay?: TeamPlay
	team?: number
	/** Whether they're the Starter, whatever the stage. */
	isStarter: boolean
	/** Which Round the Room's on, or just had, and out of how many, unless it's a Backyard Ultra. */
	round: number
	rounds?: number
	/**
	 * In the lobby, if they're the Starter: how the Room's set to go, and
	 * whether it can start yet, and if not, why.
	 */
	starter?: {
		roomMode: RoomMode
		gameMode: GameMode
		roundKind: RoundKind
		teamPlay?: TeamPlay
		canStart: boolean
		why: string
	}
	/** If someone else is the Starter, their Player number. */
	starterNumber?: number
	/**
	 * The Starter's, through a Round: the Host's sound effects and music,
	 * on or not, its Voice, on or not, only in a minigame with any (see
	 * `Minigame['voiced']`), and whether its Markers are arrows (or names),
	 * for the pause menu on their phone.
	 */
	sound?: { effects: boolean; music: boolean; voice?: boolean; arrows: boolean }
	/**
	 * Pick and Choose, someone picking the next course: who, and whether it's
	 * them, and so the courses to pick from, by name, in order, and which
	 * of them are minigames, by index.
	 */
	choosing?: Choosing & {
		you: boolean
		courses?: string[]
		minigames?: number[]
	}
	/** Joined from a computer: the whole Room, to show it as the Host does. */
	room?: RoomView
}

/**
 * Everything the Host's own screens show, but the race and how to join:
 * for a computer that's joined, to show the same.
 */
export interface RoomView {
	/** Everyone in the Room, in seat order: all but which device and peer they are. */
	seats: Seat[]
	/** Team Mode's bots, making up a team a Player short (see `createRoom`'s `bots`): any benched with their points. */
	bots?: Seat[]
	/** The Starter's seat. */
	starter?: string
	canStart: boolean
	/** Seconds until the first Round, once the Starter's started it. */
	startingIn?: number
	/** Why it isn't starting yet. */
	waitingFor: string
	/** The last Round's. */
	placings: Placing[]
	/** Between Rounds: what's next, and in how long. */
	next: string
	nextIn: number
	/** Pick and Choose: who's picking the next course. */
	choosing?: Choosing
	/**
	 * At the Podium: the Standings as they were at the end, fixed, with
	 * anyone who's left since, or left during it, still on it.
	 */
	podium?: Seat[]
	/** Between Rounds: reactions on their way up the screen, from anyone. */
	reactions?: ShownReaction[]
}

/** A racer in a Round, for a remote phone to draw them. */
export interface RacerIntro {
	id: string
	/** A `Playable`'s id, and a custom runner's look, which the phone may not have. */
	character: string
	custom?: CustomRunner
	/** What they go by, if not their runner's name. */
	name?: string
	colour: string
	number: number
	/** Played by the game, not a Player: a robot on their name tag. */
	bot?: true
	/** In Team Mode, their team: in its colour (see `Racer['team']`). */
	team?: number
}

/** Someone in the pack: a club member, one of its guests, or anyone with a look. */
export interface PacerIntro {
	id: number
	name: string
	member?: string
	guest?: string
	look?: Avatar
	skeleton?: boolean
}

/**
 * Host → remote phones, on the `race` action: a Round's begun (or a phone's
 * joined it part way), and what it needs to draw it. The frames follow.
 */
export interface RaceStart {
	round: number
	/** Raced in Baby Mode: no bus. */
	baby?: boolean
	/** A minigame, not a race: its id, `course` its arena. */
	minigame?: string
	/** The course's id. */
	course: string
	racers: RacerIntro[]
	/** Who's in the pack so far. Anyone joining later comes in a frame. */
	pack: PacerIntro[]
}

/**
 * [x, feetY, vx, flags (see `RACER_FLAGS`), stumble, spin, out (0 running,
 * 1 scooped, 2 finished, 3 fallen), outAt], and down The Slopes, on skis:
 * their ski state (see `skiState`), and how far round a trick they are.
 */
export type RacerState = [
	number,
	number,
	number,
	number,
	number,
	number,
	number,
	number,
	ski?: number,
	turn?: number,
]
export const RACER_FLAGS = {
	grounded: 1,
	ducking: 2,
	mounted: 4,
	left: 8,
	carried: 16,
	/** Stood on a Platform, which is flat, rather than on the Ground. */
	platform: 32,
	/** Squashed by a furby. */
	squashed: 64,
	/** On a glider. */
	gliding: 128,
	/** In a mine cart. */
	cart: 256,
	/** Killed by a haunted house's monster, and come back as a ghost. */
	ghost: 512,
	/** Fallen, in Baby Mode, and floating back in a bubble. */
	bubble: 1024,
	/** On ice, stood still, sliding (see `Body['icePose']`). */
	iceStand: 2048,
	/** On ice, running, whichever way they're sliding. */
	iceRun: 4096,
}
/** The hat a racer's wearing, as its `hatCode`, is the flags over this. */
export const HAT_FLAG = 8192
/**
 * [id, x, feetY, vx, flags (1 grounded, 2 scooped, 4 gliding, 8 ducking,
 * 16 being shrunk), dazed, spin (or being shrunk, how far into it: never
 * both)], and on skis, their ski state and trick's turn
 */
export type PacerState = [
	number,
	number,
	number,
	number,
	number,
	number,
	number,
	ski?: number,
	turn?: number,
]

/**
 * Someone's skis, in a number: which board they're on (0 none), whether
 * they're grinding (16), the trick they're in (its place in `TRICK_KINDS`,
 * from 1, times 32), and whether they've wiped out (512).
 */
export function skiState(
	s: {
		board?: number
		grind?: number
		trick?: string
		wipeout?: number
	},
	tricks: readonly string[],
) {
	const trick = s.trick ? tricks.indexOf(s.trick) + 1 : 0
	return (
		(s.board ?? 0) +
		(s.grind !== undefined ? 16 : 0) +
		trick * 32 +
		((s.wipeout ?? 0) > 0 ? 512 : 0)
	)
}

/** A ski state, back as what it says. */
export function fromSkiState(state: number, tricks: readonly string[]) {
	return {
		board: state % 16,
		grinding: !!(state & 16),
		trick: tricks[(Math.floor(state / 32) % 16) - 1],
		wipedOut: !!(state & 512),
	}
}
/** [x, feetY, facing, state, spin, landed, timer] */
export type FurbyStateFrame = [
	number,
	number,
	number,
	number,
	number,
	number,
	number,
]
/** [x, feetY, facing, state, barking, spin, rare (1 if it's the rarer one)] */
export type CorgiStateFrame = [
	number,
	number,
	number,
	number,
	number,
	number,
	number,
]
/** [id, x, feetY, state (0 flying, 1 carrying, 2 leaving)] */
export type FlyerFrame = [number, number, number, number]
/**
 * [index, used, flown (-1 if not), scooped at (-1 if not), scooped vx,
 * scooped where (a Zombie's)]
 */
export type ObstacleFrame = [number, number, number, number, number, number?]
/** [index, used, cheering, cheered] */
export type BoostFrame = [number, number, number, string]

/**
 * Host → remote phones, on the `frame` action, every other tick: where
 * everything is. Only what can be seen changing: the course itself the phone
 * already has.
 */
export interface RaceFrame {
	round: number
	ticks: number
	raceTicks: number
	phase: Phase
	camera: number
	/** How far up the camera's looking. */
	cameraY: number
	zoom: number
	/** [front, scooping, the Scoop Arm's reach] */
	bus: [number, number, number]
	/** In the same order as the `RaceStart`'s. */
	racers: RacerState[]
	pack: PacerState[]
	/** Who's joined the pack since the last frame. */
	joined: PacerIntro[]
	furbies: FurbyStateFrame[]
	corgis: CorgiStateFrame[]
	/** The Caves' mine carts, if there are any: [x, rail y, state, spin], its state by `CART_STATES`. */
	carts?: [number, number, number, number][]
	/**
	 * Scoop Cruises' lifeboat, if there is one: [x, waterline y, state,
	 * tilt], its state by `LIFEBOAT_STATES`; then its captain's, if it has
	 * one, [x, feet y, state, facing], by `CAPTAIN_STATES`.
	 */
	lifeboat?: LifeboatFrame
	/** Halloween Town's coffin, if there is one: [x, ground y, state, sunk, tilt], its state by `COFFIN_STATES`. */
	coffin?: [number, number, number, number, number]
	/**
	 * When each Platform that waits was set off, in order, if the course has
	 * any: -1, still waiting (see `setOffPlatforms`).
	 */
	lifts?: number[]
	/**
	 * Haga's football, or Dino Island's egg, if there is one: [x, y, spin,
	 * out: 0 no, 1 home, 2 scooped, 3 hatched, how cracked an egg is].
	 */
	ball?: [number, number, number, number, number?]
	/**
	 * Whoever's following anyone (Dino Island's hatchling, out of its egg):
	 * [x, feetY, facing, grounded and carried (1, 2), how far it's run, out:
	 * 0 no, 1 home, 2 scooped, spin].
	 */
	followers?: [number, number, number, number, number, number, number][]
	/** Geese flying over. */
	flyers: FlyerFrame[]
	/** Every obstacle that's been used, scooped or flown off. */
	obstacles: ObstacleFrame[]
	/** Every boost that's been had or is cheering. */
	boosts: BoostFrame[]
	popups: {
		id: number
		text: string
		x: number
		y: number
		born: number
		colour?: string
	}[]
	/** Reactions on their way up the screen, from whoever's watching. */
	reactions?: ShownReaction[]
	/** Racers' ids in the order they came, once the Round's decided. */
	order?: string[]
	/**
	 * A Portal at work, if one is (see `PortalRun`): which, when the first
	 * got in, when it went off (-1, still waiting), how far back the bus
	 * was, and who's in it: [racer index, when they got in, their slot].
	 */
	portal?: [
		index: number,
		firstAt: number,
		zappedAt: number,
		busGap: number,
		held: [number, number, number][],
	]
	/**
	 * Rocket Launch's goings-on, if it has any (see `SpaceRun`): every
	 * plasma bolt in flight, [id, x, y, vx, vy, big: 1 or 0]; the boss,
	 * [awake, hp, max, hurtAt, stompAt, downAt], -1 for any not yet, or 0
	 * if there isn't one; and the cage, dropped, [when, by racer index],
	 * or 0, still hanging; and when the rocket blew up, -1 if it hasn't.
	 */
	space?: [
		bolts: [number, number, number, number, number, number][],
		boss: [number, number, number, number, number, number] | 0,
		cage: [number, number] | 0,
		boom: number,
	]
	/** A minigame's own goings-on, if it's one (see `MinigameFrame`). */
	minigame?: MinigameFrame
	/** When a bad mushroom was last eaten, if one has been: see `trippedAt`. */
	trippedAt?: number
	/** When the course's harvester started on its tree, if it has: see `harvesterAt`. */
	harvesterAt?: number
	/** Huddinge's wild boar, or ManBearPig, once it's out of the trees: see `beastFrame`. */
	beast?: BeastFrame
	/** What was heard since the last frame. */
	sounds: Sound[]
}

/** The lifeboat, in a frame: see `RaceFrame['lifeboat']`. */
export type LifeboatFrame =
	| [number, number, number, number]
	| [number, number, number, number, number, number, number, number]
