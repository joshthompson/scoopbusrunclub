import { DINO, dinoIsland } from '../courses/dinoIsland'
import { GRAVITY, TICK_MS } from '../game/constants'
import { sunkInLava } from '../game/lava'
import { platformAt } from '../game/platforms'
import { type Racer, type World, startingBody } from '../game/world'
import { CLUB } from '../runners/playable'
import { play } from '../sfx'
import { courseArena, inRandomOrder } from './arena'
import { clock } from './clock'
import {
	IDLE,
	type Minigame,
	type MinigameFrame,
	type MinigameRun,
} from './types'

/**
 * Jump Rope: on the rope bridge over Dino Island's crater, the lava
 * churning far below. Two club members nobody's playing as stand up on
 * stands on the rims either end, turning a long rope, and everyone else is
 * in the middle, jumping it. It just brushes the bridge at the bottom of
 * each turn: not over it as it comes round under you, and you're tripped,
 * knocked off the bridge, down into the crater, and sunk without trace in
 * its lava: out. Each turn's quicker than the last. The last one
 * still jumping wins; or after a minute, whoever still is.
 *
 * Everyone's judged by what they saw: a phone's, playing remotely or as a
 * controller, as far back as it's behind the big screen (`Racer['lag']`),
 * so a little lag doesn't trip anyone. Their feet are looked at that much
 * after the rope's come round, where they'd be had they jumped when they
 * saw it.
 */

/** How long it goes on, at most: a minute. */
export const ROPE_TICKS = Math.round(60_000 / TICK_MS)
/** How long the rope takes to go round, to begin with, and at its quickest. */
const TURN_FIRST = 100
const TURN_QUICKEST = 16
/**
 * How much quicker each turn is than the last: enough to feel it, turn by
 * turn, on down to quicker than anyone can keep up with, so it always ends.
 */
const TURN_SPEEDUP = 0.975
/**
 * Getting going, from "Go!": the rope starts still, lying slack along the
 * bridge, and they wind it up to speed over this long, round the top and
 * down into the first jump, a turn later.
 */
const WIND_UP = 100
/** How much slacker than taut the rope is, lying there, at its middle: less as it's swung up to the top. */
const SLACK = 14
/**
 * How often the worst bot misjudges a jump, to begin with, and how much
 * more often the quicker the rope's going (as its pace to this power).
 */
const BOT_BLUNDERS = 0.05
const BOT_FLUSTERED = 1.5
/** Tripped: how hard they're knocked up, and back, off the bridge, before they fall. */
const KNOCKED_UP = 7
const KNOCKED_BACK = 1.2
/** How quickly they sink into the lava, once they're in it: slowly, a little at a time. */
const LAVA_SINK = 0.35
/**
 * The most anyone's jumps are taken to be behind the big screen, in ticks
 * (see `Racer['lag']`); and never so far that they're still to be judged
 * when the rope's round again, a turn this much short of over.
 */
const MOST_LAG = 30
const LAG_ROOM = 2
/** How far over the rope someone's feet have to be, as it comes under them, to clear it. */
const CLEARANCE = 6
/** How high the holders' hands are, over their feet. */
const HANDS_UP = 30
/** How far in from them their hands are. */
const HANDS_IN = 10
/** How high their stands are, the lower of the two: the other's taller, level with it. */
const STAND_HEIGHT = 44
/**
 * The holders' calling out, in a bubble over one or the other: at most a
 * line this often (just over a second; half that, for someone going
 * down), each up this long.
 */
const SAY_GAP = 70
export const SAY_FOR = 110
/** A good run: a line of encouragement every this many turns nobody trips on. */
const CHEER_EVERY = 3
/** How barely over the rope their feet are, to have had a close one, in px. */
const CLOSE_CALL = 5
/** How many jumps apart a player's milestones are. */
const MILESTONE = 5
/** How long of a name they'll say: the rest's cut off, for the bubble's room. */
const NAME_MOST = 8
/** A count of jumps: "1 jump", "2 jumps". */
const jumpsOf = (n: number) => `${n} ${n === 1 ? 'jump' : 'jumps'}`
/**
 * What they call out. `{n}` and `{m}` are players' names, `{j}` a number of
 * jumps and `{c}` a count of people: a line with one is only said when
 * there's someone to put in it. Keep each to a bubble: about 26 letters,
 * names and all.
 */
const CHEERS = [
	'Nice rhythm!',
	'Keep it up!',
	'Quick feet!',
	'Look at you go!',
	'Bounce, bounce, bounce!',
	'Spring in your step!',
	'Smooth as butter',
	'Like a field of kangaroos',
	'Textbook jumping!',
	'Don’t look down!',
	'Lovely hops!',
	'Keep those knees bent',
	'Boing, boing, boing!',
	'Still in it!',
	'That’s the way!',
	'Ooh, tidy!',
	'Properly bouncy, this',
	'So springy!',
	'Not a scorch mark yet',
	'Like clockwork, this',
]
/** Fondly sarcastic, for someone jumping on their own: only in a solo game. */
const ALONE = [
	'All on your own, then?',
	'Big turnout today',
	'Nobody to beat but you',
	'Just you today, is it?',
	'We’re all very impressed',
	'Riveting, this solo stuff',
	'Don’t trip, no one’s watching',
	'Lonely at the top, eh?',
]
const KNOCKED = [
	'Down you go, {n}!',
	'Ooh, {n}!',
	'Rope got {n}!',
	'Bye bye, {n}!',
	'Mind the lava, {n}!',
	'{n} is toast!',
	'Warm down there, {n}?',
	'Oof. Sorry, {n}!',
	'{n} took a dip!',
	'Hot stuff, {n}!',
	'Not {n}! Oh dear',
	'Tripped up, {n}?',
	'Rope wins that one!',
	'And {n} is out!',
	'Lava’s lovely, {n}!',
]
/** Someone going down without a single jump, and after a good run. */
const EARLY_OUT = [
	'Not even one, {n}?',
	'Warm up first, {n}!',
	'{n}! That was quick',
	'Was {n} even ready?',
	'{n} blinked, didn’t they?',
]
const LATE_OUT = [
	'Great run, {n}!',
	'{n} gave it a good go',
	'Respect, {n}!',
	'Well jumped, {n}!',
	'{n} will be missed',
]
/** More than one going down: how many, in `{c}`. */
const MANY_OUT = [
	'{c} tripped!',
	'{c} gone in one go!',
	'Ooh, {c} at once!',
	'Wipeout! That’s {c}',
	'{c} down, rope’s winning',
]
/** Over the rope, but only just. */
const CLOSE_CALLS = [
	'Phew, close one {n}!',
	'That was close, {n}!',
	'{n} felt that breeze!',
	'Hair’s breadth, {n}!',
	'Scraped it, {n}!',
	'Cutting it fine, {n}!',
	'{n} nearly lost a sock!',
]
/** A compliment, for someone still jumping. */
const COMPLIMENTS = [
	'Nice jumping, {n}!',
	'{n} is a natural',
	'Go on, {n}!',
	'{n} makes it look easy',
	'{n}’s on fire! Not lava',
	'Lovely form, {n}',
	'Great socks, {n}',
	'Very graceful, {n}',
	'{n} is bouncing nicely',
	'Strong hops, {n}!',
	'Is {n} a kangaroo?',
	'Tireless, {n}!',
	'{n} has springs for legs',
	'Look at {n} go!',
]
/** Every few jumps someone's done: `{j}` of them. */
const MILESTONES = [
	'{j} jumps for {n}!',
	'{n}: {j} and counting',
	'{j}! Go on, {n}!',
	'{n} hits {j} jumps!',
	'{j} already, {n}?',
]
/** Down to the last two: both their names. */
const DUEL = [
	'{n} versus {m}!',
	'It’s {n} or {m}!',
	'{n} and {m} left!',
	'Final two! {n}, {m}',
	'{n} v {m}: who cracks?',
]
/** The rope getting quicker, as it passes one pace and then the next. */
const FASTER = [
	'Faster now!',
	'Picking up speed!',
	'Hold on to your hats!',
	'Here comes the quick bit',
	'Wheee!',
	'Getting spicy!',
	'My arm’s going to fall off',
	'Is that as fast as it goes?',
]
/** How quick the rope's turns are, in ticks, to say so at, slowest first. */
const FASTER_AT = [75, 50, 34, 24]
const FLAVOUR = [
	'Lovely day for it',
	'Mind the rope!',
	'Higher!',
	'Still going?',
	'Don’t trip now!',
	'Knees, knees, knees!',
	'Land softly!',
	'Long way down, mind',
	'Hot down there!',
	'Is the bridge wobbling?',
	'Smells like sulphur',
	'Keep going, keep going!',
	'Time it right!',
	'One more turn!',
	'Rope’s getting quicker',
	'Don’t blink!',
	'Eyes on the rope!',
	'Bridge is holding, just',
	'Whose idea was this?',
	'Wait for it...',
]
const OFF_TOPIC = [
	'Did you feed the cat?',
	'I left the oven on',
	'Is it Tuesday already?',
	'Nice shoes',
	'{n}, did you lock the car?',
	'{n} owes me a fiver',
	'{n} took my sandwich',
	'{n}, your tea’s going cold',
	'Is {n} up for parkrun?',
	'{n} has great hair today',
	'Is it lunch yet?',
	'I could murder a bun',
	'Anyone for fika?',
	'About that bus, {n}...',
	'My arms are tired',
	'Did I hear a dog?',
	'Where did I park?',
	'Remind me why we’re here',
	'Do you smell toast?',
	'Who left the lava on?',
	'Was that a cow?',
	'{n} should run for mayor',
	'Is it Friday, {n}?',
	'Is {n} wearing new shoes?',
	'Never trust {n} with rope',
	'{n}, got any biscuits?',
	'{n} reminds me of Gran',
	'Has anyone seen my hat?',
	'Is {n} from round here?',
	'{n} and {m} look shifty',
	'{n} cheats at Monopoly',
	'{n}, your sock’s showing',
	'{m} says hi, {n}',
	'Is {n} secretly a goat?',
	'Does {n} like jam?',
	'I’m due a nap, {n}',
]
/** The longest of them, for the bubble's room: a name as long as `NAME_MOST`. */
export const SAYS_MOST = Math.max(
	...[
		CHEERS,
		ALONE,
		KNOCKED,
		EARLY_OUT,
		LATE_OUT,
		MANY_OUT,
		CLOSE_CALLS,
		COMPLIMENTS,
		MILESTONES,
		DUEL,
		FASTER,
		FLAVOUR,
		OFF_TOPIC,
	]
		.flat()
		.map(
			(line) =>
				line
					.replace(/\{[nm]\}/g, 'x'.repeat(NAME_MOST))
					.replace(/\{[jc]\}/g, '99').length,
		),
)

/**
 * Lines come out of a shuffled bag, each once before any comes round again,
 * and not the same as the last line out of a bag as the next bag's first.
 * Kept across games, so one Round doesn't open with the line the one before
 * it did.
 */
const bags = new Map<readonly string[], { bag: string[]; last?: string }>()
function fromBag(lines: readonly string[]) {
	let held = bags.get(lines)
	if (!held) {
		held = { bag: [] }
		bags.set(lines, held)
	}
	if (!held.bag.length) {
		held.bag = inRandomOrder([...lines])
		const top = held.bag.length - 1
		if (top > 0 && held.bag[top] === held.last)
			[held.bag[0], held.bag[top]] = [held.bag[top], held.bag[0]]
	}
	held.last = held.bag.pop()
	return held.last as string
}

const { CRATER } = DINO
/** Where the holders stand: on the rims, either end of the bridge. */
const HOLDERS_AT = [CRATER.from - 34, CRATER.to + 26] as const
/** The bridge's deck, level with the rims: the floor everyone's jumping on. */
const FLOOR = dinoIsland.terrain.groundY(CRATER.from - 1)
/** The tops of their stands, level, and so their hands. */
const STAND_TOP =
	Math.min(...HOLDERS_AT.map((x) => dinoIsland.terrain.groundY(x))) -
	STAND_HEIGHT
const HANDS_Y = STAND_TOP - HANDS_UP
/**
 * How far the rope swings out from between their hands, at its middle:
 * just down to the bridge, brushing it at the bottom of each turn, not
 * lying along it.
 */
export const ROPE_SWING = FLOOR - HANDS_Y + 2
/** The rope's middle, and how far it is to either end, between their hands. */
const ROPE_MIDDLE = (HOLDERS_AT[0] + HOLDERS_AT[1]) / 2
const ROPE_HALF = (HOLDERS_AT[1] - HOLDERS_AT[0]) / 2 - HANDS_IN
/**
 * How far out along the rope anyone can go, as a share of the way to its
 * end: in where it still swings down low, under knee height.
 */
const REACH = 0.6
/**
 * How it's seen: zoomed in on the bridge, the holders either end still on
 * the screen; its deck this far down the screen, the crater's lava under it.
 */
const ZOOM = 0.75
const FLOOR_ON_SCREEN = 310

/** What it is, on its start card and for its course: one wording, both. */
const BLURB =
	'Press up, or tap the up button, to jump. The rope keeps getting faster.'

const place = courseArena(dinoIsland, 'jump-rope', 'Jump Rope', BLURB, {
	middle: ROPE_MIDDLE,
	walls: {
		left: ROPE_MIDDLE - ROPE_HALF * REACH,
		right: ROPE_MIDDLE + ROPE_HALF * REACH,
	},
	// Zoomed in on the bridge, everyone bigger; and up the screen, so the
	// lava in the crater shows under it.
	zoom: ZOOM,
	floorOnScreen: FLOOR_ON_SCREEN,
})

/**
 * Its bridge kept rigid, not giving under whoever's on it: everyone jumping
 * at once, coming down hard as it springs back up, would go through it.
 */
const course = {
	...place.course,
	platforms: place.course.platforms?.map(({ rope, ...platform }) => platform),
}

export const jumpRope: Minigame = {
	id: 'jump-rope',
	name: 'Jump Rope',
	tagline: 'Don’t trip on the rope',
	blurb: BLURB,
	goals: ['Jump the rope every time it comes round', 'Last one jumping wins'],
	// Dino Island's volcano: over its crater, the lava churning below.
	tune: 'dino-island:volcano',
	collectables: [],
	course,
	arena: place.arena,
	start: startJumpRope,
}

/**
 * How far down from between the holders' hands the rope is at `x`, at
 * angle `turn`: all of its swing at the middle, none at their hands,
 * downwards at the bottom of its turn (`turn` 0), up over the top at half.
 * Slack to begin with, lying along the bridge, till it's swung up taut.
 */
export function ropeDrop(x: number, turn: number) {
	const u = (x - ROPE_MIDDLE) / ROPE_HALF
	const slack = SLACK * Math.max(0, 1 - turn / Math.PI)
	return (ROPE_SWING * Math.cos(turn) + slack) * Math.max(0, 1 - u * u)
}

/**
 * Two club members to hold the rope: nobody anyone's playing as, picked by
 * who's playing, so every screen picks the same two.
 */
function pickHolders(racers: Racer[]) {
	const playing = new Set(racers.map((r) => r.runner.id))
	const free = CLUB.filter((m) => !playing.has(m.id))
	const seed = racers
		.map((r) => r.id)
		.join('')
		.split('')
		.reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)
	const first = free[seed % free.length]
	const second = free.filter((m) => m !== first)[(seed * 7) % (free.length - 1)]
	return [first, second]
}

/** What's to be drawn of a game of Jump Rope: its holders, its rope and its hands. */
export interface RopeShow {
	holders: Racer[]
	/** What they're stood on: each stand's middle, top and the ground under it. */
	stands: { x: number; top: number; ground: number }[]
	/** The bridge's deck, which the rope comes down to. */
	floor: number
	/** How far round the rope is: 0 at the bottom of each turn, on up and round from there. */
	turn: number
	hands: { left: number; right: number; y: number }
	/** What one of them's calling out: which (0 left, 1 right), the words, and when they began, by the race's ticks. */
	says?: { who: number; text: string; at: number }
}
const shows = new WeakMap<World, RopeShow>()

/** `world`'s game of Jump Rope, for drawing, if it's one. */
export const ropeOf = (world: World) => shows.get(world)

function startJumpRope(world: World): MinigameRun {
	const { racers, terrain } = world
	const { walls } = place.arena
	// The holders, either end, facing in, stood still: not racers, just there.
	const holders = pickHolders(racers).map((runner, i): Racer => {
		const x = HOLDERS_AT[i]
		const body = startingBody(terrain, x)
		// Up on their stands.
		body.feetY = STAND_TOP
		body.floor = STAND_TOP
		body.facing = i === 0 ? 1 : -1
		return {
			id: `holder-${i}`,
			runner,
			body,
			controls: () => ({ left: false, right: false, up: false, down: false }),
			outAt: 0,
		}
	})
	const show: RopeShow = {
		holders,
		stands: HOLDERS_AT.map((x) => ({
			x,
			top: STAND_TOP,
			ground: terrain.groundY(x),
		})),
		floor: FLOOR,
		// Lying slack along the bridge to begin with, to be wound up on "Go!".
		turn: 0,
		hands: {
			left: HOLDERS_AT[0] + HANDS_IN,
			right: HOLDERS_AT[1] - HANDS_IN,
			y: HANDS_Y,
		},
	}
	shows.set(world, show)

	// Everyone on the bridge, spread out between the walls.
	// Spread out along it, in no particular order.
	inRandomOrder(racers).forEach((racer, i) => {
		const b = racer.body
		b.trippedAt = undefined
		const x =
			walls.left +
			20 +
			((walls.right - walls.left - 40) * (i + 0.5)) / racers.length
		b.x = Math.round(x)
		// Stood on the bridge, not hanging over the crater above it till "Go!".
		const bridge = world.platforms.findIndex(
			(p) => b.x >= p.x && b.x <= p.x + p.width,
		)
		b.feetY =
			bridge >= 0
				? platformAt(terrain, world.platforms[bridge], 0).top
				: terrain.groundY(b.x)
		b.on = bridge >= 0 ? bridge : undefined
		b.grounded = true
		b.floor = b.feetY
		b.facing = x < ROPE_MIDDLE ? 1 : -1
	})

	/** Who's gone into the lava, by id: a splash, the once. */
	const sunk = new Set<string>()
	/** How many times each's jumped it, by id. */
	const jumps = new Map<string, number>()
	const jumped = (racer: Racer) => jumps.get(racer.id) ?? 0
	const ticksLeft = () => Math.max(0, ROPE_TICKS - world.raceTicks())
	const tripped = (racer: Racer) =>
		racer.body.trippedAt !== undefined || !!racer.out
	const jumping = () => racers.filter((r) => !tripped(r))
	const solo = racers.length === 1
	/** How long a turn takes now: quicker every time it comes round. */
	let turnTicks = TURN_FIRST

	/**
	 * One of the holders calling `text` out, taking turns: not too soon
	 * after the last line, so they never pile up; someone going down
	 * (`news`) sooner.
	 */
	let lastSay = Number.NEGATIVE_INFINITY
	let nextHolder = 0
	function say(text: string, news = false) {
		const now = world.raceTicks()
		if (now - lastSay < (news ? SAY_GAP / 2 : SAY_GAP)) return
		lastSay = now
		show.says = { who: nextHolder, text, at: now }
		nextHolder = 1 - nextHolder
	}
	/** A name to call someone, cut short for the bubble. */
	const called = (racer: Racer) => racer.runner.name.slice(0, NAME_MOST).trim()
	/**
	 * A line from `lines`, its blanks filled in: `who` for `{n}` (anyone, if
	 * not said), someone else for `{m}`, and `numbers` for `{j}` and `{c}`.
	 */
	function line(
		lines: readonly string[],
		who?: Racer,
		numbers = '',
		also?: Racer,
	) {
		const text = fromBag(lines)
		const first = who ?? inRandomOrder(racers)[0]
		const other = also ?? inRandomOrder(racers.filter((r) => r !== first))[0]
		// On your own, nobody to be `{m}`: someone from the club will do.
		const stranger = other ?? holders[0]
		return text
			.replace('{n}', called(first))
			.replace('{m}', called(stranger))
			.replace('{j}', numbers)
			.replace('{c}', numbers)
	}
	/** Someone still jumping, at random. */
	const someone = () => inRandomOrder(jumping())[0]
	/** How many turns in a row nobody's tripped on. */
	let cleanTurns = 0
	/** Whether the last two's been called out, and how fast the rope's been said to be. */
	let duelled = false
	let hurried = 0
	/**
	 * What they call out after a turn: `fell` tripped on it, `close` someone
	 * who only just cleared it, `milestone` someone who's reached a round
	 * number of jumps.
	 */
	function remark(fell: Racer[], close?: Racer, milestone?: Racer) {
		if (fell.length >= 2) {
			cleanTurns = 0
			say(line(MANY_OUT, undefined, `${fell.length}`), true)
		} else if (fell.length === 1) {
			cleanTurns = 0
			// On your own, the popup says how long you lasted.
			if (solo) return
			const [racer] = fell
			const n = jumped(racer)
			// Mostly said plainly, now and then it's about how it went.
			const lines =
				Math.random() < 0.4
					? KNOCKED
					: n === 0
						? EARLY_OUT
						: n >= 8
							? LATE_OUT
							: KNOCKED
			say(line(lines, racer), true)
		} else {
			cleanTurns++
			const left = jumping()
			if (!solo && !duelled && left.length === 2) {
				// The last two, once.
				duelled = true
				say(line(DUEL, left[0], '', left[1]), true)
			} else if (
				hurried < FASTER_AT.length &&
				turnTicks <= FASTER_AT[hurried]
			) {
				hurried++
				say(line(FASTER))
			} else if (close) say(line(CLOSE_CALLS, close))
			else if (milestone)
				say(line(MILESTONES, milestone, `${jumped(milestone)}`))
			else if (cleanTurns % CHEER_EVERY === 0) {
				// Going well: something nice, or else a bit of flavour, and
				// every now and then, something else altogether.
				const roll = Math.random()
				const who = someone()
				if (roll < 0.2) say(line(OFF_TOPIC))
				else if (roll < 0.4) say(line(FLAVOUR))
				else if (roll < 0.65 && who) say(line(COMPLIMENTS, who))
				else say(line(solo && Math.random() < 0.5 ? ALONE : CHEERS))
			}
		}
	}

	/** Tripped by the rope as it came round under them, at `at` (by the race's ticks), when they're judged. */
	function trip(racer: Racer, at = world.raceTicks()) {
		const b = racer.body
		b.trippedAt = at
		// Knocked up and back off the bridge, to fall down into the crater:
		// out, and falling, as anyone down a Gap is, nothing to stop them
		// but the lava (see `step`). Phones are sent it with everyone else.
		racer.out = 'fallen'
		racer.outAt = world.ticks()
		b.on = undefined
		b.grounded = false
		b.ducking = false
		b.vx = -b.facing * KNOCKED_BACK
		b.vy = -KNOCKED_UP
		world.popup(
			solo ? `Lasted ${clock(b.trippedAt, 'down')}` : 'Tripped!',
			b.x,
			b.feetY - 90,
		)
		play('stumble')
	}

	/** Over: one left jumping (or none, on your own), or time's up. */
	function decide() {
		if (world.order()) return
		const left = jumping().length
		const over =
			ticksLeft() <= 0 || left === 0 || (racers.length > 1 && left <= 1)
		if (!over) return
		// Still jumping first, then whoever lasted longest, then the most jumps.
		const order = [...racers].sort(
			(a, b) =>
				(b.body.trippedAt ?? Number.POSITIVE_INFINITY) -
					(a.body.trippedAt ?? Number.POSITIVE_INFINITY) ||
				jumped(b) - jumped(a),
		)
		world.setOrder(order)
		world.decidedAt = world.ticks()
		const winner = order[0]
		world.popup(
			solo
				? tripped(winner)
					? `${jumpsOf(jumped(winner))}!`
					: 'Jumped the minute!'
				: `${winner.runner.name} wins!`,
			winner.body.x,
			winner.body.feetY - 120,
		)
		play('finished')
	}

	const done = (racer: Racer) => !!world.order() && !tripped(racer)

	/**
	 * How far behind the big screen `racer`'s jumps are, in ticks (see
	 * `Racer['lag']`), never more than `MOST_LAG` nor so much they're still
	 * to be judged when it's round again. A bot's, or a keyboard's, none.
	 */
	const lagOf = (racer: Racer) =>
		Math.round(
			Math.max(0, Math.min(MOST_LAG, turnTicks - LAG_ROOM, racer.lag?.() ?? 0)),
		)
	/**
	 * The rope's last time round under everyone, still being judged: when it
	 * came round (by the race's ticks), when each of them is to be, by id,
	 * their lag after it, and how it's gone so far.
	 */
	let judging:
		| {
				at: number
				due: Map<string, number>
				fell: Racer[]
				close?: Racer
				milestone?: Racer
		  }
		| undefined
	/**
	 * Everyone due to be judged by now, as they saw the rope come round:
	 * anyone whose feet aren't up over it, where they are, tripped; anyone's
	 * that are has jumped it. Lowest in the middle, so out towards the ends
	 * it takes less of a jump. Once they all have been, it's said how it went.
	 */
	function judge() {
		const j = judging
		if (!j) return
		const now = world.raceTicks()
		for (const racer of racers) {
			const due = j.due.get(racer.id)
			if (due === undefined || due > now) continue
			j.due.delete(racer.id)
			// Out some other way meanwhile: nothing to judge.
			if (tripped(racer)) continue
			// At the bottom, a turn on: taut.
			const under = HANDS_Y + ropeDrop(racer.body.x, Math.PI * 2)
			// How far over it their feet are, to clear it.
			const clear = under - CLEARANCE - racer.body.feetY
			if (clear < 0) {
				trip(racer, j.at)
				j.fell.push(racer)
			} else {
				const n = jumped(racer) + 1
				jumps.set(racer.id, n)
				if (clear < CLOSE_CALL && n > 1) j.close = racer
				if (n % MILESTONE === 0) j.milestone = racer
			}
		}
		if (j.due.size) return
		judging = undefined
		remark(j.fell, j.close, j.milestone)
		// Everyone over it: a little chime, once, however many are in.
		if (!j.fell.length && jumping().length) play('ropeClear')
	}

	/** How early each bot jumps this turn, before the rope comes round under them: never, a blunder. */
	const leads = new Map<string, { turn: number; by: number }>()
	/** How good each bot is, this game, 0 to 1: some hopeless, some hard to beat. */
	const skills = new Map<string, number>()
	const skillOf = (racer: Racer) => {
		let skill = skills.get(racer.id)
		if (skill === undefined) {
			skill = Math.random()
			skills.set(racer.id, skill)
		}
		return skill
	}

	return {
		id: 'jump-rope',
		ticksLeft,
		// "Out" while it's played; once it's over, everyone's jumps, tripped
		// or not, for the leaderboard on the end screen.
		chip: (racer) =>
			tripped(racer) && !world.order() ? 'Out' : `${jumped(racer)}`,
		// Still jumping; then most jumps.
		score: (racer) => (tripped(racer) ? 0 : 1e6) + jumped(racer),
		timeNote: (racer) => {
			const at = racer.body.trippedAt
			const n = jumpsOf(jumped(racer))
			return at === undefined ? n : `Lasted ${clock(at, 'down')} · ${n}`
		},
		// A bot: jumping as the rope comes round, each turn a little early
		// or late, by a different amount; quick enough, it misses. And occasionally
		// it misjudges one altogether, and doesn't jump: the worse
		// it is, the more often, and more often the quicker it's going.
		bot: (racer) => {
			if (tripped(racer)) return IDLE
			const turn = Math.floor(show.turn / (Math.PI * 2))
			let lead = leads.get(racer.id)
			if (!lead || lead.turn !== turn) {
				const pace = TURN_FIRST / turnTicks
				const blunders =
					(1 - skillOf(racer)) * BOT_BLUNDERS * pace ** BOT_FLUSTERED
				lead = {
					turn,
					by:
						Math.random() < blunders
							? Number.NEGATIVE_INFINITY
							: 0.7 + Math.random() * 0.9,
				}
				leads.set(racer.id, lead)
			}
			const round = show.turn - turn * Math.PI * 2
			return { ...IDLE, up: round > Math.PI * 2 - lead.by }
		},
		note: (racer) => {
			const n = jumped(racer)
			const at = racer.body.trippedAt
			if (solo)
				return at === undefined
					? `Jumped the minute! · ${jumpsOf(n)}`
					: `Lasted ${clock(at, 'down')} · ${jumpsOf(n)}`
			if (world.order()?.[0] === racer) return `Last jumping · ${jumpsOf(n)}`
			return at !== undefined
				? `Tripped · ${jumpsOf(n)}`
				: `Still jumping · ${n}`
		},
		done,
		out: tripped,
		step() {
			if (world.phase() !== 'running') return
			// Nobody off the bridge but anyone tripped, falling into the lava,
			// and once they're in it, sinking slowly out of sight.
			for (const racer of racers) {
				const b = racer.body
				// Out some other way, off the bridge: as good as tripped.
				if (racer.out && b.trippedAt === undefined)
					b.trippedAt = world.raceTicks()
				if (b.trippedAt !== undefined) {
					if (sunkInLava(world, b) > 0) {
						if (!sunk.has(racer.id)) {
							sunk.add(racer.id)
							play('splash')
						}
						// Stopped, then down a little each tick: gravity's undone
						// as the engine adds it (see `stepRunner`'s fallen).
						b.vx = 0
						b.vy = LAVA_SINK - GRAVITY
					}
					continue
				}
				if (b.x < walls.left) {
					b.x = walls.left
					b.vx = Math.max(0, b.vx)
				} else if (b.x > walls.right) {
					b.x = walls.right
					b.vx = Math.min(0, b.vx)
				}
				b.celebrating = done(racer)
			}

			// Round it goes, quicker and quicker.
			const was = show.turn
			// Wound up from still, to begin with.
			const windUp = Math.min(1, (world.raceTicks() + 1) / WIND_UP)
			const speed = ((Math.PI * 2) / turnTicks) * windUp
			if (world.order()) {
				// Decided: it lies still along the bottom, not through the
				// winner. Decided as it came round under them (someone's
				// tripped), or just after, judged by what they saw, it settles
				// back down there; otherwise it finishes the turn it's on,
				// slowing.
				const back = Math.floor(was / (Math.PI * 2)) * Math.PI * 2
				if (was - back < Math.PI) show.turn = Math.max(back, was - speed)
				else {
					const rest = back + Math.PI * 2
					show.turn = Math.min(
						was + speed * Math.max(0.3, Math.min(1, (rest - was) / Math.PI)),
						rest,
					)
				}
			} else show.turn += speed
			const turns = Math.floor(show.turn / (Math.PI * 2))
			/** How many times it's been up over the top, by `turn`: half a turn before each time it's down. */
			const tops = (turn: number) =>
				Math.floor((turn - Math.PI) / (Math.PI * 2))
			if (tops(show.turn) > tops(was) && !world.order()) play('ropeSwish')
			if (turns > Math.floor(was / (Math.PI * 2)) && !world.order()) {
				// Under everyone: each of them judged as they see it come round,
				// their lag from now (see `judge`).
				play('ropeSlap')
				turnTicks = Math.max(TURN_QUICKEST, turnTicks * TURN_SPEEDUP)
				const at = world.raceTicks()
				judging = {
					at,
					due: new Map(jumping().map((r) => [r.id, at + lagOf(r)])),
					fell: [],
				}
			}
			judge()
			// Said and done with: gone.
			if (show.says && world.raceTicks() - show.says.at > SAY_FOR)
				show.says = undefined
			// Not while anyone's still to be judged on the rope's last time round.
			if (!judging) decide()
		},
		frame(): MinigameFrame {
			return {
				rope: Math.round(show.turn * 1000) / 1000,
				tripped: racers.map((r) => r.body.trippedAt ?? -1),
				jumps: racers.map(jumped),
				says: show.says && [show.says.who, show.says.text, show.says.at],
			}
		},
		apply(a, b, share) {
			const from = a.rope ?? show.turn
			const to = b?.rope ?? from
			show.turn = from + (to - from) * share
			show.says = a.says && { who: a.says[0], text: a.says[1], at: a.says[2] }
			racers.forEach((racer, i) => {
				const at = a.tripped?.[i] ?? -1
				racer.body.trippedAt = at < 0 ? undefined : at
				jumps.set(racer.id, a.jumps?.[i] ?? 0)
				racer.body.celebrating = done(racer)
			})
		},
	}
}
