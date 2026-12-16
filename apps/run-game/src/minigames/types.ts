import type { Course } from '../courses/types'
import type { Collectable } from '../game/collectables'
import type { Racer, World } from '../game/world'
import type { Action, Controls } from '../input'
import type { Arena } from './arena'

/**
 * Minigames: Multi Player Rounds that aren't races. Everyone on one screen,
 * running and jumping as on any course, on each other's heads too, but at
 * something else: catching fruit on a sword, so far. A Room plays them
 * instead of its courses, or mixed in with them (see `RoundKind`).
 */

export type MinigameId =
	| 'fruit-kebab'
	| 'potato-rain'
	| 'jump-rope'
	| 'pogo-sticks'
	| 'iceberg-bump'
	| 'beach-volleyball'
	| 'red-light-green-light'
	| 'memory-dunk'
	| 'paintbrush'
	| 'hungry-goose'
	| 'bomb-hat'
	| 'lollapascoopza'
	| 'mr-claws'
	| 'fika-defence'
	| 'skate-jam'
	| 'jughead'
	| 'scoop-slam'
	| 'feed-me'
	| 'haunted-house'
	| 'sheep-herder'

export interface Minigame {
	id: MinigameId
	name: string
	/**
	 * What `goals` leave out, shown under them: a control, a tip, a twist or a
	 * bit of flavour. Never a bullet again, nor how it's won. Three lines at
	 * most, where it's picked.
	 */
	blurb: string
	/**
	 * What you do, in two to three short bullets, the last how it's won:
	 * "Catch flying fruit on the sword on your head", "First to 6 fruit
	 * wins". Shown over `blurb`, wherever it is, to see the goal at a glance.
	 */
	goals: [string, string] | [string, string, string]
	/** It in a few words, under its name in Single Player's list. */
	tagline: string
	/**
	 * Whether anything in it's said out loud (Scoop Slam's commentators): its
	 * pause menus have Voice in them, to switch it off, as Options does.
	 */
	voiced?: boolean
	/** The most Players it's for: any more, and it's left out. Any, if not said. */
	maxPlayers?: number
	/**
	 * Its phones' buttons, and Single Player's on a touch screen, drawn as
	 * its own arrows are: Lollapascoopza's, each its lane's colour. Plain,
	 * if not said.
	 */
	arrowLook?: 'rock'
	/**
	 * Played in two even teams, by at least this many: bots make it up to
	 * that, and to an even number, if there aren't (see Jughead, Beach
	 * Volleyball, Fika Defence and Hungry Goose). Played on your own, against
	 * as many bots as make it so: Single Player's bots go up and down two at
	 * a time.
	 */
	evenTeamsOf?: number
	/**
	 * The fewest it's played by: bots make it up to that, on your own and in
	 * a Room (see Sheep Herder, which knocks one out a round). Any, if not said.
	 */
	fewest?: number
	/** One of the courses' tunes, to play it to. */
	tune: string
	/** What's to be had playing it, for the Collectables screen to say so. */
	collectables: Collectable[]
	/** Where it's played: an arena, kept still on the screen (see `arenaCourse`, `courseArena`). */
	course: Course
	/** Where on `course` the screen's kept: a plain arena's, if not said (see `PLAIN_ARENA`). */
	arena?: Arena
	/** It, under way in `world`: its own goings-on on top of everyone running about. */
	start(world: World): MinigameRun
}

/**
 * A minigame being played. The world's physics moves everyone; this does the
 * rest, a tick at a time, after them, and decides the Round, setting its
 * order (`world.setOrder`) when it's over.
 */
/** A team, as its game's leaderboard shows it: see `MinigameRun['teams']`. */
export interface Team {
	name: string
	colour: string
	/** The team's score, as its board in the arena says it: "2", "34%". */
	score: string
	/** Who's on it, and what each's done for it, if that's worth saying: "12%". */
	members: { racer: Racer; chip?: string }[]
}

export interface MinigameRun {
	id: MinigameId
	/** A tick of it, after everyone's moved. On the Host only. */
	step(): void
	/**
	 * How much higher than usual `racer`'s name tag goes, in px: over
	 * whatever the game's put on their head (Bomb Hat's bomb). None, if not said.
	 */
	tagRise?(racer: Racer): number
	/**
	 * How far from where `racer` is they're drawn, in px, their name tag
	 * too: Red Light, Green Light's lanes, one behind another up the floor.
	 * Only drawn so, never moved. Right where they are, if not said.
	 */
	shift?(racer: Racer): { x: number; y: number }
	/**
	 * What `racer` holding `held` comes to, for running about. As held, if
	 * not said. On the Host only.
	 */
	controls?(racer: Racer, held: Controls): Controls
	/**
	 * Which of the four buttons `racer` has to play with just now, for their
	 * phone, or the touch screen, to show only those: Lollapascoopza's, its
	 * two arrows on Easy. All four, if not said.
	 */
	buttons?(racer: Racer): Action[]
	/** Ticks left on its clock, which starts on "Go!", by the race's ticks. */
	ticksLeft(): number
	/** How `racer`'s doing, in a word or two, on the HUD: "2/4", "Out". */
	chip(racer: Racer): string
	/**
	 * A team game's teams, for its leaderboard to show in place of everyone
	 * ranked: each team's name, colour and score, and who's on it. In their
	 * own order, red first, as their boards in the arena are.
	 */
	teams?(): Team[]
	/** How `racer`'s doing, as a number, for ranking them on the leaderboard: more is better. In the order they're in, if not said. */
	score?(racer: Racer): number
	/** The colour of `racer`'s name on the leaderboard: their team's, in a team game. White, if not said. */
	nameColour?(racer: Racer): string | undefined
	/** Whether `racer` can bounce on `other`'s head, coming down on it: not a teammate's, in Jughead. Anyone's, if not said. */
	bounces?(racer: Racer, other: Racer): boolean
	/** What `racer` did, in a few words, for the Results: "3 fruit". */
	note(racer: Racer): string
	/** Whether `racer`'s done all there is to do: they dance, stood still. */
	done(racer: Racer): boolean
	/** Whether `racer`'s out of it, still to see it through: buried, in Potato Rain. */
	out(racer: Racer): boolean
	/**
	 * Whether the out still move about with their own buttons: up on the
	 * castle wall, in Sheep Herder; swimming, in the sea. Their phones keep
	 * the arrows, as well as reactions. Not, if not said: they're held still.
	 */
	outMoves?: boolean
	/**
	 * Decided, but still with something to finish before the Round's over:
	 * Scoop Slam's commentators, wrapping it up. The Round's held on till
	 * it's false, its winner dancing. On the Host only.
	 */
	holding?(): boolean
	/**
	 * Something big to say across the screen just now, if anything: "Penguins!".
	 * Worked out from what every screen has, the race's ticks, so phones say it too.
	 */
	announce?(): string | undefined
	/** The colour of what `announce` says, if not the usual yellow. */
	announceColour?(): string | undefined
	/** How far down the screen the big words sit, as a CSS length: 22% if not said. */
	announceTop?: string
	/**
	 * A bot's controls, playing it as `racer`: not that good, but trying.
	 * For Single Player, where you play against them. On the Host only.
	 */
	bot(racer: Racer): Controls
	/**
	 * How long `racer` took, or lasted, if that's said: "Lasted 0:37", for
	 * the Single Player result. `''` to say nothing at all, as it's in the
	 * leaderboard; `note`, if not said.
	 */
	timeNote(racer: Racer): string | undefined
	/**
	 * Where `racer` came, 1 the first, in a game where places are shared: a
	 * team game's, everyone on the winning team first. Their place in the
	 * order, if not said.
	 */
	placeOf?(racer: Racer): number
	/** Its state, for Remote Players' screens, and put back from it there. */
	frame(): MinigameFrame
	apply(a: MinigameFrame, b: MinigameFrame | undefined, share: number): void
}

/** What's sent of a minigame to Remote Players, a frame at a time. */
export interface MinigameFrame {
	/**
	 * Fruit Kebab's fruit in the air: [id, kind (its place in
	 * `FRUIT_KINDS`), x, y, spin, splatted at (-1 not)].
	 */
	fruit?: [number, number, number, number, number, number][]
	/** Each racer's skewered fruit, in order, by kind, and when each finished (-1 not). */
	skewers?: number[][]
	doneAt?: number[]
	/** When each cannon, left and right, last fired. */
	fired?: [number, number]
	/** Potato Rain's potatoes: [id, x, shown at, lands at, landed at (-1 not)]. */
	potatoes?: [number, number, number, number, number][]
	/** When each racer was buried, by the race's ticks (-1 not). */
	buried?: number[]
	/** Potato Rain's tulips: [id, x, planted at, colour]. */
	tulips?: [number, number, number, number][]
	/** How many tulips each racer's picked. */
	picked?: number[]
	/** When Potato Rain's last one standing's bonus ends, by the race's ticks (-1 not begun). */
	bonusEnd?: number
	/** Jump Rope's rope, how far round it is; when each racer tripped (-1 not), and their jumps. */
	rope?: number
	tripped?: number[]
	jumps?: number[]
	/** What a holder's saying: [who (0 left, 1 right), the words, when they began, by the race's ticks]. */
	says?: [number, string, number]
	/** Pogo Sticks: each racer's [x, y, lean, squash, fell at (-1 not), fell to]. */
	pogos?: [number, number, number, number, number, number][]
	/** Iceberg Bump: the iceberg's [tilt, bob], and when each racer went in the sea (-1 not). */
	berg?: [number, number]
	inSea?: number[]
	/** Its snow: a digit a cell across the top, 9 fresh to 0 melted. */
	snow?: string
	/** Its penguins: [id, x, y, vx, vy, stage (0 leaping, 1 sliding, 2 diving), emperor (1), scale]; and splashes, [x, at]. */
	penguins?: [
		number,
		number,
		number,
		number,
		number,
		number,
		number?,
		number?,
	][]
	splashes?: [number, number][]
	/**
	 * Beach Volleyball's ball, [x, y, radius, spin]; each team's points; each
	 * racer's team; when the point began; and who scored it, and when ([-1, -1]
	 * not yet).
	 */
	ball?: [number, number, number, number]
	points?: [number, number]
	teams?: number[]
	pointAt?: number
	scored?: [number, number]
	/** Beach Volleyball's puffs of snow, where the ball was hit or came down: [x, y, at, big (1 or 0)]. */
	puffs?: [number, number, number, number][]
	// Red Light, Green Light's fields, below this line.
	/** Red Light, Green Light's balls: [who it's after (their place in the racers), when it was fired (the race's ticks), how long it flies for, what it did (0 on its way, 1 hit, 2 passed under)]. */
	spots?: [number, number, number, number][]
	/** Red Light, Green Light: the furthest each racer's got, by their place in the racers: [metres, when they first got there (the race's ticks)]. */
	furthest?: [number, number][]
	// Memory Dunk's fields, below this line.
	/** Memory Dunk: the sequence's seed; the tick its timeline stopped at once decided (-1 not); and where each racer fell (round * 1000 + shape, -1 not). */
	dunkSeed?: number
	dunkEnd?: number
	dunkFell?: number[]
	// Paintbrush's fields, below this line.
	/**
	 * Paintbrush: the tick this frame was made, and its brush strokes from
	 * `strokesFrom` on, [tick, racer (their place in the racers), x0, y0, x1,
	 * y1 (px across and down the wall), kind (0 a dab, 1 a big brush's, 2 a
	 * burst off a head, at x1, y1, its x0 how many heads in a row)], in the order they were
	 * painted; and occasionally the whole wall, [tick, its cells run-length
	 * coded], for a screen that's missed some.
	 */
	paintAt?: number
	strokesFrom?: number
	strokes?: [number, number, number, number, number, number, number][]
	wall?: [number, string]
	/** Its paint cans, [id, x, y, since]; till when each racer has a big brush; each rotten plank's [stood on since, gone at] (-1 not); and bursts of paint off heads, [whose, x, y, at, how many heads in a row]. */
	paintCans?: [number, number, number, number][]
	bigUntil?: number[]
	planks?: [number, number][]
	splats?: [number, number, number, number, number][]
	// Hungry Hungry Goose's fields, below this line.
	/**
	 * Its eggs, in the nests too: [id, x, y, spin, carried by (their place
	 * in the racers, -1 not), golden (1)]; each nest's eggs, worth and all;
	 * when the goose last laid, and which way she faced; and who won (a
	 * team, -1 a draw, -2 not yet).
	 */
	eggs?: [number, number, number, number, number, number][]
	nests?: [number, number]
	laidAt?: [number, number]
	winner?: number
	/** Who's stealing from the other team's nest: [their place in the racers, since when]. */
	stealing?: [number, number][]
	// Bomb Hat's fields, below this line.
	/**
	 * Bomb Hat's bomb: [on whose head (their place in the racers, -1 none),
	 * lit at, which creature, passed from (-1 nobody), passed at, how many
	 * lit, the next lit at (-1 not due)], by the race's ticks; when each
	 * racer was blown up (-1 not), and how many times they've passed it on;
	 * and its blasts, [x, y, at, creature].
	 */
	bomb?: [number, number, number, number, number, number, number]
	blown?: number[]
	tags?: number[]
	blasts?: [number, number, number, number][]
	// Lollapascoopza's fields, below this line.
	/**
	 * Lollapascoopza: each racer's [track and podium x, Rock Meter (out of
	 * 1000), points, notes hit, notes there were, combo, booed off at (-1
	 * not), last grade, graded at, last arrow pressed, pressed at, hold step,
	 * hold end, hold state, then from the 15th number on, their level in
	 * each section so far, the last their current], by the
	 * race's ticks; the steps of the notes each has played lately; which
	 * song it is (its place in `SONGS`); and when it was decided (-1 not yet).
	 */
	rock?: number[][]
	rockHits?: number[][]
	rockSong?: number
	rockEnd?: number
	// Mr Claws' fields, below this line.
	/**
	 * Mr Claws: each racer's [in the Sea at (-1 not), crabs knocked off, up
	 * in the claw of (a Move's id, -1 not)], by the race's ticks; his Moves,
	 * [id, kind (its place in `MOVE_KINDS`), side, begun at, aim, speed (out
	 * of 100), x, follow, lock, prey, got, drop x, slice] (see `Move`); his
	 * army's crabs, [id, x, y, stage (its place in `CRAB_STAGES`), since (the
	 * world's ticks), facing]; when each slice began wobbling, then when each
	 * fell, then when each claw came back to rest; splashes, [x, at, how
	 * big (out of 10)]; and Puffy, out in the Sea, [x, facing, side, his
	 * rider (their place in the racers, -1 nobody), looking through his
	 * telescope since, under the water since (each by the race's ticks, -1
	 * not)].
	 */
	claws?: number[][]
	clawMoves?: number[][]
	clawCrabs?: [number, number, number, number, number, number][]
	clawSlices?: number[]
	clawSplashes?: [number, number, number][]
	clawPuffy?: number[]
	// Fika Defence's fields, below this line.
	/** Fika Defence: each table's places, what's on each (its place in `SPREAD`, -1 nothing). */
	fikaTables?: [number[], number[]]
	/**
	 * Its raiders: [id, kind (its place in `RAIDER_KINDS`), x, y, stage (its
	 * place in `RAIDER_STAGES`), since (the world's ticks), facing, what it's
	 * carrying off (-1 nothing), how shoved a moose is].
	 */
	fikaRaiders?: [
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
	][]
	/** Fika dropped, or being carried: [id, what (its place in `SPREAD`), x, y, carried by (their place in the racers, -1 not)]. */
	fikaLoose?: [number, number, number, number, number][]
	/**
	 * The sneaky seagull, if it's about: [id, x, y, stage (its place in
	 * `SEAGULL_STAGES`), since (the world's ticks), facing, who it's after
	 * or has got (their place in the racers)].
	 */
	fikaSeagull?: [number, number, number, number, number, number, number]
	/** What each racer's done, by their place in the racers: [thieves seen off, fika carried home, of it the other team's, times carried off by the seagull]. */
	fikaDone?: [number, number, number, number][]
	// Skate Jam's fields, below this line.
	/**
	 * Skate Jam: each racer's [x, y, in the air (1), turned in the air,
	 * facing, board trick (its place in `SKATE_TRICKS`; -1 none), ticks
	 * into it, wipeout ticks left, grinding since (-1 not), points banked,
	 * combo's points, combo's times, last landed at, won and dancing (1),
	 * grabbing till, in a manual (0; -999 not in one), on its nose (1)],
	 * by the world's ticks.
	 */
	skaters?: number[][]
	/** Skate Jam's park: the rail on the flat, each 15 seconds in turn, by their places in `RAIL_KINDS`. */
	skatePark?: number[]
	/** And where its hoop's hung, each 15 seconds in turn (places in `HOOP_SPOTS`), then when it was last flown through, by the world's ticks. */
	skateHoops?: number[]
	// Jughead's fields, below this line.
	/** Jughead: each racer's jug, [how full (out of 1000), its surface's tilt (out of 1000), being sucked empty into their team's tank (1), how much they've poured into it, all told, in jugs (out of 1000)]; and how full each team's tank is, in jugs (out of 1000). Its teams and who won in Hungry Goose's and Beach Volleyball's fields. */
	jugs?: [number, number, number, number][]
	tanks?: [number, number]
	/** Each team's sucker: [whose jug its hose is in (their place in the racers, -1 nobody's), how far down (out of 100), letting go (1)]. */
	docks?: [number, number, number][]
	/** Its jets of water, [id, kind (its place in `JET_KINDS`), x, y, vx and vy (out of 100), from, until, strength (out of 100), what's said (its place in `MISHAPS`, -1 nothing)]. */
	jets?: [
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
	][]
	/** Jughead: how deep the floor's flooded, in px (out of 100). */
	flood?: number
	// Scoop Slam's fields, below this line.
	/**
	 * Scoop Slam: each racer's [HP, out at (-1 not), how (0 KO'd, 1 thrown
	 * out), power (0 none, else its place in `SLAM_POWERS`, plus one), on
	 * since, till, last hurt at (-1 not)], by the race's ticks.
	 */
	slam?: number[][]
	/** Its things thrown in: [id, kind (its place in `SLAM_ITEMS`), x, y, landed at (-1 still falling)]. */
	slamItems?: [number, number, number, number, number][]
	/** Its blasts, [x, y, at]; its loose lights, [state (its place in `LIGHT_STATES`), since, top]. */
	slamBlasts?: [number, number, number][]
	slamLights?: [number, number, number][]
	/** El Pingüino, if he's out: [x, vx, since]; and when the crowd last roared. */
	slamPenguin?: [number, number, number]
	slamRoar?: number
	/** Buckets of ice spilled on its mat, [x, at]; and what the commentators are saying, [words, when it began, which of them (0 the left, 1 the right)]. */
	slamIce?: [number, number][]
	slamSays?: [string, number, number?]
	/** The last one smacked with the chair, into the screen: [who, at, from x, from y, x, y, seed] (see `SlamSmack`). */
	slamSmack?: [number, number, number, number, number, number, number]
	/** The chair's pieces, once it's been used: [x, floor, at, seed] (see `SlamWreck`). */
	slamWrecks?: [number, number, number, number][]
	// Feed Me's fields, below this line.
	/** Feed Me's food: [id, kind (its place in `FOOD_KINDS`), x, y, spin, carried by (their place in the racers, -1 not), how long it's lain still]. */
	feedFoods?: [number, number, number, number, number, number, number][]
	/** What's in each oven cooking, [kind, since, whose (their place in the racers)] after another; and when each basket was last jumped into. */
	feedOvens?: number[][]
	feedBaskets?: number[]
	/** What this game's stands are stocked with (places in `FOOD_KINDS`). */
	feedStock?: number[]
	/** What it wants: [kind (or -2 chefs, -1 nothing), since, until (-1 till the end), what it wanted before]. */
	feedCraving?: [number, number, number, number]
	/** What it's eating, [kind, by, at, from x, from y, wanted (1)] after another; and the last thing it ate, those and when. */
	feedEating?: number[]
	feedLast?: number[]
	/** What it's been fed that it wanted; each racer's points, and when each was eaten (-1 not); what it last said, when, what of it's shown, and whether it's said out loud (1); and when the camera started down to the party (-1 not). Over, or not, in `winner` (1, or -2). */
	feedFed?: number[]
	feedScores?: number[]
	feedEatenAt?: number[]
	feedSays?: [string, number, string, number]
	feedPartyAt?: number
	/** When its cap was last blown off. */
	feedErupted?: number
	// Haunted House's fields, below this line.
	/** Haunted House: each racer's battery (out of 1000), and when each was got (-1 not), by the race's ticks. */
	hauntCharge?: number[]
	hauntCaught?: number[]
	/** Its ghosts: [id, x, y, stage (its place in `GHOST_STAGES`), since, facing, how long it's been lit, who it's after (their place in the racers, -1 nobody), got someone (1), whose it is, haunting (their place in the racers, -1 the house's)]. */
	hauntGhosts?: number[][]
	/** What's stirring in the furniture, [which (its place in `HAUNTS`), since]; its batteries, [id, x, floor, turned up at]; and how far open each door is (out of 100). */
	hauntStirs?: [number, number][]
	hauntBatteries?: [number, number, number, number][]
	hauntDoors?: number[]
	/** Its shadows: [id, x, storey, stage (its place in `SHADE_STAGES`), since, facing, who it's after (-1 nobody), reaching since (-1 not), how long lit, last lit at]. */
	hauntShades?: number[][]
	/** The thing in the attic: [x, stage (its place in `BEAST_STAGES`), since, facing, last lit at]; and how many each haunter's got. */
	hauntBeast?: [number, number, number, number, number]
	hauntHaunted?: number[]
	/** When the crawlspace's trap door gave, by the race's ticks (-1 shut). */
	hauntTrap?: number
	// Sheep Herder's fields, below this line.
	/** Sheep Herder: [round, stage (its place in `HERD_STAGES`), since (the race's ticks), the winner (their place in the racers, -1 not yet), what was left on the round's clock as it ended (ticks)]. */
	herd?: [number, number, number, number, number]
	/** Its animals: [id, kind (its place in `ANIMAL_KINDS`), x, how high it's hopped, vx, facing, stage (its place in `ANIMAL_STAGES`), rider (their place in the racers, -1 nobody), how tired (out of 100), its rarer look (1: a black sheep, a stray Bactrian camel), which stray ride (its place in `STRAYS`, -1 none)]. */
	herdAnimals?: [
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
		number,
	][]
	/** The sneaky seagulls about: each [id, x, y, stage (its place in `GULL_STAGES`), since, facing, holding (their place in the racers, -1 nothing, -2 the crown)]. */
	herdGulls?: [number, number, number, number, number, number, number][]
	/** Who's out, by their place in the racers, in the order they went; and the round each went out in. */
	herdOuts?: number[]
	herdOutRounds?: number[]
}

/** Nothing held: what a bot holds with nothing to do. */
export const IDLE: Controls = {
	left: false,
	right: false,
	up: false,
	down: false,
}
