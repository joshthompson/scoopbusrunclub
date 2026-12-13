import { createSignal } from 'solid-js'
import { COURSES } from './courses'
import { ENDLESS, ENDLESS_MEDAL_COURSES } from './courses/endless'
import type { Course } from './courses/types'
import { cheats } from './game/cheats'
import { MEDALS, type Medal } from './game/medals'
import {
	MOST_MAX_PLAYERS,
	OFFICIAL_MAX_PLAYERS,
	setMaxPlayers,
} from './multiplayer/maxPlayers'
import {
	type OnlineEntry,
	type OnlineTable,
	showMadeUpTables,
} from './online/runScores'
import { UNLOCKABLES } from './runners/bonus'
import { CLUB, type Playable } from './runners/playable'
import { lockAll, unlockUpTo } from './saved/progress'
import { unlockRunner } from './saved/unlocked'

/**
 * Debug tools, run from the browser's console:
 *
 * - `unlockAll()`: every course unlocked for practice, and everyone there
 *   is to run as
 * - `lockAll()`: courses locked in this browser, back to only the first,
 *   each opened by finishing the one before
 * - `busOff()`: no bus, to take a course slowly, till `busOn()` or a reload
 * - `busOn()`: the bus back, a little way behind
 * - `toFinish()`: everyone just short of the course's finish, running at it,
 *   to see what comes after one (Endless's next course, a summary)
 * - `testPodium()`: straight to a Podium on Haga, 4 to 8 made-up Players,
 *   you on the arrows (WASD for someone else), the rest running about;
 *   `testPodium(2)`, say, for that many (1 to 32: past
 *   8 needs no `setMaxPlayers`); `testPodium(6, { teams:
 *   true })` in Team Mode, Red and Blue in turn; `still: true` with nobody
 *   running about, as a joined computer that isn't the Starter's has it
 * - `testHighScores()`: every high score table filled with made-up scores
 *   (club members, a long name, yours somewhere), and straight to them.
 *   Nothing's sent or saved; a reload brings the real ones back
 * - `testUnlock()`: straight to a new runner unlocked, as at the end of a
 *   course: someone random; `testUnlock(3)` for that many in a row,
 *   `testUnlock('Deri')` for them (a name or id). Nobody's really unlocked
 * - `testMedal()`: Haga, straight to its finish, and a gold got there for
 *   the first time, flying out of its summary; `testMedal('silver',
 *   'karolinska')` for another (a course's id or name, or `'endless'` for
 *   the end of an Endless run). Nothing's really got, saved or sent
 * - `setMaxPlayers(20)`: Multi Player Rooms hosted in this tab take that
 *   many Players (up to 32), not 8: unofficial, to try out a big group. The
 *   lobby's boxes get smaller past 8, always with one more to join in. Kept
 *   through a reload, till the tab's closed; `setMaxPlayers()` for 8 again
 */
declare global {
	interface Window {
		unlockAll: () => string
		lockAll: () => string
		busOff: () => string
		busOn: () => string
		toFinish: () => string
		testPodium: (
			players?: number,
			options?: { teams?: boolean; still?: boolean },
		) => string
		testHighScores: () => string
		testUnlock: (who?: number | string) => string
		testMedal: (medal?: Medal, course?: string) => string
		setMaxPlayers: (players?: number) => string
	}
}

/** Each time `testPodium()` is called, one more: the App shows a test Podium for it (see `TestPodium`). */
export const [podiumTests, setPodiumTests] = createSignal(0)
/** How many Players the test Podium has, if `testPodium` was told: 4 to 8 if not. */
export let podiumPlayers: number | undefined
/** And whether it's in Team Mode, and nobody's running about on it. */
export let podiumOptions: { teams?: boolean; still?: boolean } = {}

window.unlockAll = () => {
	unlockUpTo(COURSES.length - 1)
	for (const runner of UNLOCKABLES) unlockRunner(runner.id)
	return `All ${COURSES.length} courses and ${UNLOCKABLES.length} characters unlocked`
}
window.lockAll = () => {
	lockAll()
	return 'Every course locked but the first'
}
window.busOff = () => {
	cheats.busOff = true
	return 'Bus off: take your time (busOn() to bring it back)'
}
window.busOn = () => {
	cheats.busOff = false
	return 'Bus on: it’s coming'
}
window.toFinish = () => {
	cheats.toFinish = true
	return 'Off to the finish: just short of it, running'
}
window.testPodium = (players, options = {}) => {
	podiumOptions = options
	podiumPlayers =
		players === undefined
			? undefined
			: Math.max(1, Math.min(MOST_MAX_PLAYERS, Math.round(players)))
	setPodiumTests((n) => n + 1)
	return 'On the podium: arrows to run, up to jump, down to slide or drop off a step (WASD for a second player)'
}

/** Each time `testHighScores()` is called, one more: the App goes to the High scores for it. */
export const [highScoreTests, setHighScoreTests] = createSignal(0)

/** A name as long as names go, with no face: for how the tables take one. */
const LONG_NAME = 'Bartholomew Pike'

/** A whole number from `low` up to `high`. */
const between = (low: number, high: number) =>
	low + Math.floor(Math.random() * (high - low + 1))

/** A day in the last few months, as YYYY-MM-DD. */
function someDay() {
	const day = new Date(Date.now() - between(0, 120) * 86_400_000)
	const pad = (n: number) => String(n).padStart(2, '0')
	return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

/**
 * A made-up table: ten scores best first, from `score()`, under club
 * members' names and heads, sometimes the long name, with yours either in
 * it or further down.
 */
function madeUpTable(
	score: () => number,
	extra: (score: number, rank: number) => Partial<OnlineEntry>,
): OnlineTable {
	const scores = Array.from({ length: 10 }, score).sort((a, b) => b - a)
	const long = Math.random() < 0.5 ? between(0, 9) : -1
	const yours = Math.random() < 0.5 ? between(0, 9) : -1
	const entry = (score: number, rank: number): OnlineEntry => {
		const member = CLUB[between(0, CLUB.length - 1)]
		return {
			score,
			name: rank === long ? LONG_NAME : member.name,
			icon:
				rank === long || !member.member ? undefined : { member: member.member },
			date: someDay(),
			mine: rank === yours,
			...extra(score, rank),
		}
	}
	const entries = scores.map(entry)
	if (yours >= 0) return { entries }
	const low = scores[9]
	const rank = between(10, 40)
	return {
		entries,
		mine: {
			rank,
			entry: { ...entry(between(1, low), rank), mine: true },
		},
	}
}

window.testHighScores = () => {
	const made: Record<string, OnlineTable> = {
		endless: madeUpTable(
			() => between(2_000, 120_000),
			(score) => ({ courses: Math.max(1, Math.round(score / 7_000)) }),
		),
		'all-levels': madeUpTable(
			() => between(3_000, 90_000),
			(score) => ({
				courses: Math.min(
					COURSES.length,
					Math.max(1, Math.round(score / 4_500)),
				),
			}),
		),
	}
	for (const course of COURSES) {
		// The best few got to the end; the rest, part of the way.
		const finishers = between(2, 6)
		made[course.id] = madeUpTable(
			() => between(200, 9_000),
			(_, rank) =>
				rank < finishers
					? { finished: true, metres: 5_000 }
					: { finished: false, metres: between(4, 48) * 100 },
		)
	}
	showMadeUpTables(made)
	setHighScoreTests((n) => n + 1)
	return `Made-up scores on all ${COURSES.length + 2} tables (← → to change table). Reload for the real ones`
}

/**
 * Who `testUnlock()` was last asked to show off, each call a new list so the
 * App shows them afresh (see `TestUnlock`).
 */
export const [unlockTest, setUnlockTest] = createSignal<{
	runners: Playable[]
}>()

window.testUnlock = (who?: number | string) => {
	let runners: Playable[]
	if (typeof who === 'string') {
		const wanted = who.trim().toLowerCase()
		const runner = UNLOCKABLES.find(
			(r) => r.id.toLowerCase() === wanted || r.name.toLowerCase() === wanted,
		)
		if (!runner) return `Nobody to unlock called “${who}”`
		runners = [runner]
	} else {
		const count = Math.max(
			1,
			Math.min(UNLOCKABLES.length, Math.round(who ?? 1)),
		)
		runners = [...UNLOCKABLES].sort(() => Math.random() - 0.5).slice(0, count)
	}
	setUnlockTest({ runners })
	return `Unlocked (not really): ${runners.map((r) => r.name).join(', ')}. Enter for the next, then the title`
}

/**
 * Where `testMedal()` was last asked to go, each call a new one so the App
 * starts it afresh: a course, practised, or Endless.
 */
export const [medalTest, setMedalTest] = createSignal<{
	course: Course
	endless?: { cleared: number }
}>()

window.testMedal = (medal: Medal = 'gold', course = 'haga') => {
	if (!MEDALS.includes(medal))
		return `No “${medal}” medal: ${MEDALS.join(', ')}`
	const wanted = course.trim().toLowerCase()
	const name = medal[0].toUpperCase() + medal.slice(1)
	if (wanted === ENDLESS) {
		cheats.testMedal = medal
		// Its last course for that medal: the courses before it got through.
		const cleared = ENDLESS_MEDAL_COURSES[medal] - 1
		setMedalTest({
			course: COURSES[cleared % COURSES.length],
			endless: { cleared },
		})
		return `${name} on Endless (not really): off to the finish`
	}
	const found = COURSES.find(
		(c) => c.id.toLowerCase() === wanted || c.name.toLowerCase() === wanted,
	)
	if (!found)
		return `No course called “${course}”: ${COURSES.map((c) => c.id).join(', ')}, or endless`
	cheats.testMedal = medal
	setMedalTest({ course: found })
	return `${name} on ${found.name} (not really): off to the finish`
}

window.setMaxPlayers = (players?: number) => {
	const most = setMaxPlayers(players)
	return most > OFFICIAL_MAX_PLAYERS
		? `Rooms hosted here take up to ${most} Players (unofficial; most ${MOST_MAX_PLAYERS}). setMaxPlayers() for ${OFFICIAL_MAX_PLAYERS} again`
		: `Rooms take up to ${OFFICIAL_MAX_PLAYERS} Players, as usual`
}
