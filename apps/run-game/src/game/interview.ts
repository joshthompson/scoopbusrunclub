import { CLUB } from '../runners/playable'
import { CAMERA_PAST_FINISH } from './constants'
import { droneOf, replayTimes } from './drone'
import { type Racer, type World, startingBody } from './world'

/**
 * Kristineberg's interview (see `CourseLook['bigScreen']`): once someone's
 * over the line first, a reporter (a club member who's not racing) runs in
 * from the right with a microphone, stops beside them, asks them a
 * question, and they answer it, dancing. The drone's filming, so it's on
 * the big screen. Then, round and round for as long as it's on, the long
 * jump's replay on the big screen (if there was one), and back to them for
 * another question, and another: every one of `TALKS`, in an order shuffled
 * for whoever won. The race's result waits for the first question's answer
 * (see `interviewing`), not the rest.
 *
 * All of it's worked out from where everyone is and when the winner got
 * in, a tick at a time, wherever it's drawn, so a Remote Player's screen
 * has it too, and the questions' order is picked from who won.
 */

/**
 * How long after the winner's in the reporter sets off, and how fast they
 * run; and, the long jump's replay on the big screen, how long before it
 * ends they set off, so it's not missed: about how long they take to get there.
 */
const SETS_OFF = 40
const RUNS = 5
const BEFORE_REPLAY_ENDS = 30
/** The most it can hold a Round or a race's result up for, whatever happens: from the winner getting in. */
const HOLDS_MOST = 900
/**
 * Round the loop: how long after an answer the long jump's replay starts,
 * and how long back live after it before the next question; or, with no
 * replay to show, how long between an answer and the next question.
 */
const REPLAY_AFTER_ANSWER = 20
const BACK_LIVE = 40
const NO_REPLAY_PAUSE = 60
/** Where the reporter starts: off the right of the screen; and stands: this far right of the winner. */
const STARTS_PAST = 40
const STANDS_BY = 46
/** Stood there: how long till they ask, how long the question's up, and the answer. */
const SETTLES = 8
const ASKING = 100
const ANSWERING = 120
const TALK = ASKING + ANSWERING
/** The most ticks it catches up on at once. */
const CATCH_UP = 600

/**
 * What the reporter asks, and what the winner says back: 28 letters each
 * at most, a bubble's most (`SAYS_MOST` in `draw/interview`).
 */
type Talk = [question: string, answer: string]
const TALKS: Talk[] = [
	['How does it feel?', 'My legs are jelly!'],
	['What a run! The secret?', 'Kanelbullar. Lots of them.'],
	['Any words for the fans?', 'Hi Mum!'],
	['Did you see the bus?', 'I just didn’t look back!'],
	['What’s next for you?', 'Same time next Saturday!'],
	['Who do you run for?', 'Scoop Bus forever!'],
	['How was the course?', 'Hilly. Very, very hilly.'],
	['Any regrets?', 'That second fika.'],
	['Were you nervous?', 'Only of the bus!'],
	['How did you train?', 'Running for the tunnelbana.'],
	['Sum it up for us?', 'Fast. Then faster!'],
	['Who inspires you?', 'Whoever’s got the snacks.'],
	['Plans for tonight?', 'Sauna, then sleep.'],
	['Did you hear the crowd?', 'I heard my lungs, mostly.'],
	['Was that a PB?', 'I forgot to press start!'],
	['How will you celebrate?', 'With a cinnamon bun!'],
	['How are the legs?', 'Ask me tomorrow.'],
	['A word for the bus?', 'See you next week, bus!'],
	['Where’s that pace from?', 'I’m late for brunch!'],
	['Is this a dream?', 'If it is, don’t wake me!'],
	['One word for today?', 'Lagom.'],
	['What was on your mind?', 'Mostly the bus.'],
	['Any tips for beginners?', 'Start slow. Then run!'],
	['What did you have today?', 'Porridge and pure hope.'],
	['Who’s the hardest rival?', 'Me, a week ago.'],
]
/** Asked, among the rest, of a winner who had the long jump the drone filmed. */
const JUMP_TALKS: Talk[] = [
	['And that long jump?', 'I flew like a goose!'],
	['How did you jump so far?', 'Eyes shut, feet first!'],
	['Any sand left in the pit?', 'Not after me!'],
	['What a leap! Planned?', 'Not one bit!'],
]

/**
 * An interview, as of tick `at`: its reporter; who won and when they got
 * in; when the reporter got to them; what's asked and answered, in the
 * order it is; and how long the long jump's replay is, between each, if
 * there's one (worked out as the reporter gets there: 0 if not).
 */
export interface Interview {
	reporter: Racer
	at: number
	winner?: Racer
	wonAt: number
	arrivedAt?: number
	talks: Talk[]
	replay: number
}
const interviews = new WeakMap<World, Interview>()

/** A number from `text`, the same on every screen. */
const hash = (text: string) =>
	[...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)

/** `items`, shuffled from `seed`: the same order on every screen. */
function shuffled<T>(items: T[], seed: number) {
	const out = [...items]
	let s = seed
	for (let i = out.length - 1; i > 0; i--) {
		s = (Math.imul(s, 1664525) + 1013904223) >>> 0
		const j = s % (i + 1)
		;[out[i], out[j]] = [out[j], out[i]]
	}
	return out
}

/** A club member who's not racing: the same on every screen. */
function pickReporter(world: World) {
	const racing = new Set(world.racers.map((r) => r.runner.id))
	const free = CLUB.filter((m) => !racing.has(m.id))
	const seed = hash(world.racers.map((r) => r.id).join('') + world.course.id)
	return free[seed % free.length] ?? CLUB[0]
}

/** Where the reporter stands, parked, off the right of the screen. */
const parkedAt = (world: World) =>
	world.terrain.finishX + CAMERA_PAST_FINISH + STARTS_PAST

/** Tick `t` of it: who won, the reporter running in to them, and stood by them. */
function step(world: World, iv: Interview, t: number) {
	if (!iv.winner) {
		const winner = world.racers
			.filter((r) => r.out === 'finished')
			.sort((a, b) => a.outAt - b.outAt)[0]
		if (!winner) return
		iv.winner = winner
		iv.wonAt = t
		// What's asked, and said, in what order: about the long jump too, if
		// they had it.
		const jumped = droneOf(world)?.jump?.racer === winner.id
		iv.talks = shuffled(
			jumped ? [...TALKS, ...JUMP_TALKS] : TALKS,
			hash(winner.id + world.course.id),
		)
		return
	}
	const b = iv.reporter.body
	const to = iv.winner.body.x + STANDS_BY
	b.facing = -1
	b.feetY = world.terrain.groundY(b.x)
	b.floor = b.feetY
	if (t < setsOff(world, iv)) return
	if (iv.arrivedAt === undefined && b.x - to > RUNS) {
		b.vx = -RUNS
		b.x -= RUNS
		return
	}
	if (iv.arrivedAt === undefined) {
		iv.arrivedAt = t
		// The long jump's replay, between questions, if there's one to show.
		const drone = droneOf(world)
		if (drone?.jump && drone.state !== 'down') {
			const { start, end } = replayTimes(drone.jump)
			iv.replay = end - start
		}
	}
	b.vx = 0
	b.x = to
}

/** When the reporter sets off: a moment after the winner's in, and not till the long jump's replay's nearly done, if it's on. */
function setsOff(world: World, iv: Interview) {
	const at = iv.wonAt + SETS_OFF
	const drone = droneOf(world)
	if (!drone?.jump || drone.state === 'down') return at
	return Math.max(at, replayTimes(drone.jump).end - BEFORE_REPLAY_ENDS)
}

/** `world`'s interview, if its course has a big screen, brought up to its tick. */
export function interviewOf(world: World) {
	if (!world.course.look?.bigScreen) return undefined
	const now = world.ticks()
	let iv = interviews.get(world)
	if (!iv || now < iv.at) {
		const body = startingBody(world.terrain, parkedAt(world))
		body.facing = -1
		iv = {
			reporter: {
				id: 'reporter',
				runner: pickReporter(world),
				body,
				controls: () => ({ left: false, right: false, up: false, down: false }),
				outAt: 0,
			},
			// A tick behind, so it's stepped this one: who's won, if anyone has.
			at: now - 1,
			wonAt: 0,
			talks: TALKS,
			replay: 0,
		}
		interviews.set(world, iv)
	}
	const from = Math.max(iv.at, now - CATCH_UP)
	for (let t = from + 1; t <= now; t++) step(world, iv, t)
	iv.at = now
	return iv
}

/**
 * The time round the loop it is at `now`, once the reporter's there and
 * settled: which (`lap`, from 0), when it started; when its answer's done;
 * and when its replay is, if there's one. Each is a question and its
 * answer, and then the replay and back live a moment, or a pause.
 */
export function lapAt(iv: Interview, now: number) {
	if (iv.arrivedAt === undefined || !iv.winner) return undefined
	const first = iv.arrivedAt + SETTLES
	if (now < first) return undefined
	const length =
		TALK +
		(iv.replay ? REPLAY_AFTER_ANSWER + iv.replay + BACK_LIVE : NO_REPLAY_PAUSE)
	const lap = Math.floor((now - first) / length)
	const start = first + lap * length
	const talkEnds = start + TALK
	const replayStarts = talkEnds + REPLAY_AFTER_ANSWER
	return {
		lap,
		start,
		talkEnds,
		/** Back live, before this lap's question, after the last lap's replay: or, the first, as it started. */
		liveFrom: lap > 0 && iv.replay ? start - BACK_LIVE : first,
		replay: iv.replay
			? { start: replayStarts, end: replayStarts + iv.replay }
			: undefined,
	}
}

/** What's being said just now, and by whom, if anything. */
export function saying(iv: Interview, now: number) {
	const lap = lapAt(iv, now)
	if (!lap || !iv.winner) return undefined
	const [question, answer] = iv.talks[lap.lap % iv.talks.length]
	const since = now - lap.start
	if (since < ASKING) return { who: iv.reporter, text: question, since }
	if (since < TALK)
		return { who: iv.winner, text: answer, since: since - ASKING }
	return undefined
}

/** A tick of the world, for its interview: stepped with it, on the Host, whether or not it's drawn. */
export function stepInterview(world: World) {
	interviewOf(world)
}

/** When the first question's done with, once the reporter's got there: its answer given. */
export const interviewEnds = (iv: Interview) =>
	iv.arrivedAt === undefined ? undefined : iv.arrivedAt + SETTLES + TALK

/** Whether `racer`'s won and still being interviewed, or about to be: the result waits. */
export function interviewing(world: World, racer: Racer) {
	const iv = interviewOf(world)
	return !!iv && iv.winner === racer && underway(world, iv)
}

/** Whether a winner's still being interviewed, or about to be: a Round waits, its winner's interview not cut off. */
export function interviewUnderway(world: World) {
	const iv = interviewOf(world)
	return !!iv?.winner && underway(world, iv)
}

/**
 * The long jump's replay, again, round the loop after a question (see
 * `lapAt`), at tick `now`, if there's one: when it starts and ends, and,
 * played back, the first tick shown, and when the landing is.
 */
export function loopReplayAt(world: World, now: number) {
	const iv = interviewOf(world)
	const drone = droneOf(world)
	if (!iv || !drone?.jump || drone.state === 'down') return undefined
	const replay = lapAt(iv, now)?.replay
	if (!replay) return undefined
	const first = replayTimes(drone.jump)
	return {
		from: first.from,
		start: replay.start,
		end: replay.end,
		landing: replay.start + (first.landing - first.start),
	}
}

/** Whether the first question's still to come, or being asked or answered: never for longer than `HOLDS_MOST`. */
function underway(world: World, iv: Interview) {
	const now = world.ticks()
	if (now - iv.wonAt > HOLDS_MOST) return false
	const ends = interviewEnds(iv)
	return ends === undefined || now < ends
}
