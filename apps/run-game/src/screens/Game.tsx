import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, createEffect, onCleanup, untrack } from 'solid-js'
import { COURSES } from '../courses'
import {
	ENDLESS,
	ENDLESS_MEDAL_COURSES,
	endlessMedalFor,
} from '../courses/endless'
import type { Course } from '../courses/types'
import { RaceCanvas, createRaceScene } from '../draw/RaceView'
import { LANE_COLOURS } from '../draw/lollapascoopza'
import { cheats } from '../game/cheats'
import { COLLECTABLES } from '../game/collectables'
import { completionUnlocks } from '../game/completion'
import { PX_PER_M, VIEW_HEIGHT, VIEW_WIDTH } from '../game/constants'
import { stillFollowed } from '../game/followers'
import type { Hat } from '../game/hats'
import { longJumpMetres } from '../game/longJump'
import { type Medal, medalFor, medalScores } from '../game/medals'
import { busParkedFor } from '../game/space'
import { POPUP_RISE, POPUP_TICKS, onScreen, stepWorld } from '../game/step'
import { type World, createWorld } from '../game/world'
import { type Action, anyControls, setTouch, touchScreen } from '../input'
import {
	type Tally,
	addTallies,
	beatsOwn,
	courseTally,
	endlessRun,
	fetchTable,
	startRun,
	submitScore,
	wouldPlace,
} from '../online/runScores'
import {
	BONNIE_BOTTLE,
	BUSHY,
	DERI,
	DET_MUNCH,
	unlockable,
} from '../runners/bonus'
import type { Playable } from '../runners/playable'
import { hasCollected } from '../saved/collected'
import { courseFinished, markFinished } from '../saved/finished'
import { markSpecialDone } from '../saved/goals'
import { record, today, topScore } from '../saved/highScores'
import { named } from '../saved/identity'
import { award, bestMedal } from '../saved/medals'
import { reach } from '../saved/progress'
import { unlockRunner } from '../saved/unlocked'
import { play } from '../sfx'
import { ArrowPad } from '../ui/ArrowPad'
import { CourseProgress } from '../ui/CourseProgress'
import {
	ControlKeys,
	RaceStartOverlay,
	createRaceStart,
	startPrompt,
} from '../ui/RaceStart'
import { Stage } from '../ui/Stage'
import { IdentityEditor } from './IdentityEditor'
import {
	MEDAL_NAMES,
	MedalReveal,
	type MedalSlot,
	type MedalWon,
} from './MedalReveal'
import { PauseMenu, SOUND_ITEMS } from './PauseMenu'
import {
	type OnlineOffer,
	type Placing,
	Summary,
	type SummaryAction,
} from './Summary'
import { UnlockReveal } from './UnlockReveal'

/**
 * - `practice`: one course, on its own
 * - `endless`: every course in turn, the score carried on from one to the
 *   next, until the bus gets you, or the last of them's done: then it's
 *   over, and there's another go to have. No summary between courses: it
 *   goes dark, and on into the next. One, at the end, for the whole run.
 */
export type Mode =
	| { kind: 'practice' }
	| {
			kind: 'endless'
			/** Courses got round already this run. */
			cleared: number
			/** The run's points so far, carried on from the last course. */
			startScore: number
			/** Which run this is, for its one entry in the Endless table. */
			runId: string
			/** The hat they've still got on from the last course, if any. */
			hat?: Hat
			/** The run so far, for its summary at the end. */
			run: EndlessRun
	  }

/**
 * An Endless run so far, carried on from course to course for its one
 * summary at the end: each course's points, and the runners unlocked on
 * the way, by id, to be shown off then.
 */
export interface EndlessRun {
	courses: EndlessCourse[]
	unlocked: string[]
}

/**
 * A course in an Endless run, for its breakdown at the end: its points,
 * the medal they got, and whether they were its best yet (and its best
 * before, if they weren't).
 */
export interface EndlessCourse {
	name: string
	score: number
	medal?: Medal
	newBest: boolean
	bestBefore: number
}

/**
 * Thousands, as points are shown: made once, as `toLocaleString` makes one
 * each time, and the HUD's score is shown again each metre run.
 */
const thousands = new Intl.NumberFormat('en')

/** What's shown off at the end, before the summary: a new medal, or a new runner. */
const points = (score: number) => `${thousands.format(score)} pts`

/** A course's medal, got for the first time scoring `score`, to show off. */
const courseWon = (
	course: Course,
	medal: Medal,
	score: number,
	before?: Medal,
): MedalWon => ({
	slot: 'course',
	medal,
	where: course.name,
	before,
	got: points(score),
	takes: `${MEDAL_NAMES[medal]} at ${points(medalScores(course)[medal])}`,
})

/** Endless's medal, got for the first time getting through `cleared` courses, to show off. */
const endlessWon = (
	medal: Medal,
	cleared: number,
	before?: Medal,
): MedalWon => ({
	slot: 'endless',
	medal,
	where: 'Endless',
	before,
	got: `${cleared} ${cleared === 1 ? 'course' : 'courses'}`,
	takes: `${MEDAL_NAMES[medal]} at ${ENDLESS_MEDAL_COURSES[medal]} courses`,
})
const metres = (px: number) => `${Math.max(0, Math.round(px / PX_PER_M))} m`

export function Game(props: {
	course: Course
	runner: Playable
	mode: Mode
	/**
	 * On to the next course: in Endless, with the score so far, the hat
	 * they've got on, and the run so far; practising, the next to practise.
	 */
	onNext: (score: number, hat?: Hat, run?: EndlessRun) => void
	/** The same again: in Endless, the run from the start. */
	onRetry: () => void
	onQuit: () => void
	/** Back to picking a course. */
	onCourses: () => void
	/** Back to the title screen. */
	onMenu: () => void
	/**
	 * A restart: straight into the countdown once it's ready, rather than
	 * its start screen first.
	 */
	restart?: boolean
}) {
	const { mode } = props
	const world = createWorld(
		props.course,
		[
			{
				id: 'solo',
				runner: props.runner,
				controls: anyControls,
				hat: mode.kind === 'endless' ? mode.hat : undefined,
			},
		],
		{ startScore: mode.kind === 'endless' ? mode.startScore : 0 },
	)
	/** In Endless, whether this is the last course: done, the run's over. */
	const lastCourse =
		mode.kind === 'endless' && mode.cleared + 1 >= COURSES.length
	/**
	 * In Endless, finished, and not the last course: moving on, with no
	 * summary, the run so far to carry on with; and, after a moment to see
	 * the finish, going dark, and then on into the next.
	 */
	const [passing, setPassing] = createSignal<EndlessRun>()
	/** At the end of an Endless run, its table of each course's points, open. */
	const [breakdown, setBreakdown] = createSignal(false)
	const [fading, setFading] = createSignal(false)
	const timers: ReturnType<typeof setTimeout>[] = []
	onCleanup(() => {
		for (const timer of timers) clearTimeout(timer)
	})
	const passOn = (run: EndlessRun) => {
		setPassing(run)
		timers.push(
			setTimeout(() => setFading(true), FINISH_BEAT),
			setTimeout(
				() => props.onNext(world.score(), world.body.hat, run),
				FINISH_BEAT + FADE_MS,
			),
		)
	}
	/** The course after this one, if there is one: unlocked by finishing this one. */
	const index = COURSES.findIndex((course) => course.id === props.course.id)
	const following = index + 1 < COURSES.length ? index + 1 : undefined

	// Online, a ticket for this course's table as it starts, and in Endless
	// the run's, the first time it's seen.
	const courseTicket = startRun(props.course.id)
	const endless = mode.kind === 'endless' ? endlessRun(mode.runId) : undefined

	/** A score that could go on an online table, and how sending it's going. */
	const [offer, setOffer] = createSignal<OnlineOffer>()
	/** Still finding out, at the end of a course, whether its scores would go online. */
	const [checkingOnline, setCheckingOnline] = createSignal(false)
	/** Choosing a name and runner, before sending. */
	const [naming, setNaming] = createSignal(false)

	/** Sends them, each with its ticket: where each came, or why not. */
	async function send(scores: OnlineOffer['scores']) {
		setOffer((was) => was && { ...was, state: 'sending' })
		const ranks: Record<string, number> = {}
		let problem: string | undefined
		for (const score of scores) {
			try {
				const ticket = await score.ticket
				if (!ticket) {
					problem = 'Couldn’t reach the high score tables'
					continue
				}
				const result = await submitScore({ ...score, ticket, date: today() })
				if (result.error) problem = result.error
				else if (result.rank !== undefined) ranks[score.table] = result.rank
			} catch {
				// Never left sending: it just didn't go.
				problem = 'Couldn’t reach the high score tables'
			}
		}
		setOffer(
			(was) =>
				was && {
					...was,
					state: Object.keys(ranks).length ? 'sent' : 'failed',
					ranks,
					problem,
				},
		)
	}

	/**
	 * The end of a course, online: whichever of its scores would go on an
	 * online table, offered to be sent. An Endless run that's been sent once
	 * is sent again as it goes on, without asking.
	 */
	async function offerOnline(courseScore: number, tally: Tally) {
		setCheckingOnline(true)
		try {
			await findOffer(courseScore, tally)
		} catch {
			// The tables can't be got at: the scores stay in this browser.
		} finally {
			setCheckingOnline(false)
		}
	}
	async function findOffer(courseScore: number, tally: Tally) {
		const scores: OnlineOffer['scores'] = []
		const candidates: OnlineOffer['scores'] = [
			{
				table: props.course.id,
				label: props.course.name,
				score: courseScore,
				tally,
				ticket: courseTicket,
			},
		]
		if (endless) {
			endless.tally = addTallies(endless.tally, tally)
			const run = {
				table: 'endless',
				label: 'Endless',
				score: world.score(),
				tally: endless.tally,
				ticket: endless.ticket,
			}
			candidates.push(run)
		}
		// With a High Score Name, every score better than their own goes, on
		// its own. Without one yet, they're asked, if it'd make a table.
		const auto = named()
		for (const candidate of candidates) {
			if (!(await candidate.ticket)) continue
			const table = await fetchTable(candidate.table)
			if (!table) continue
			if (
				auto
					? beatsOwn(table, candidate.score)
					: wouldPlace(table, candidate.score)
			)
				scores.push(candidate)
		}
		if (!scores.length) return
		setOffer({ scores, state: 'ready' })
		if (auto) send(scores)
	}

	// The end of a course: its points go in its table, and in Endless the
	// run so far goes in Endless's. Finished, in Endless or practising, the
	// course after it is unlocked for practice.
	const [placing, setPlacing] = createSignal<Placing>()
	/**
	 * The new runners already shown off, at the end: each, one at a time, on
	 * its own screen before the summary (see `UnlockReveal`).
	 */
	const [revealed, setRevealed] = createSignal(0)
	/** The new runner being shown off, if there's one still to show. */
	const unlock = () => {
		const runners = world.result() ? (placing()?.newRunners ?? []) : []
		const runner = runners[revealed()]
		return runner
			? { runner, number: revealed() + 1, count: runners.length }
			: undefined
	}
	/**
	 * Then the new medals shown off on the summary, flown out of their places
	 * in it (see `MedalReveal`): how many have been, whether the one out is
	 * flying back, and which it is, if there's one still to show.
	 */
	const [medalsShown, setMedalsShown] = createSignal(0)
	const [medalLeaving, setMedalLeaving] = createSignal(false)
	/** A medal tapped in the summary once the new ones have been: out again, to spin about. */
	const [againMedal, setAgainMedal] = createSignal<MedalWon>()
	const newMedalOut = () => {
		const medals = world.result() && !unlock() ? placing()?.newMedals : []
		const won = medals?.[medalsShown()]
		return won && { won, more: medalsShown() + 1 < (medals?.length ?? 0) }
	}
	const medalOut = () => {
		const again = world.result() && !unlock() ? againMedal() : undefined
		return newMedalOut() ?? (again && { won: again, more: false })
	}
	/**
	 * The summary's medal in `slot`, tapped or clicked: out of its place
	 * again, as it was shown off, had before or not. Not while another's out.
	 */
	const showMedal = (slot: MedalSlot) => {
		const p = placing()
		if (!p || medalOut() || unlock()) return
		const won =
			slot === 'course'
				? p.medal && courseWon(props.course, p.medal, world.courseScore())
				: p.endless?.medal && endlessWon(p.endless.medal, p.endless.cleared)
		if (!won) return
		play('select')
		setAgainMedal({ ...won, again: true })
	}
	/**
	 * When the card or medal now up appeared, so a jump tap still going as
	 * the run ends doesn't skip it (see `onKey`). Reset for every one, the
	 * next of several too.
	 */
	let revealShownAt = 0
	createEffect(
		() => unlock() || medalOut()?.won,
		(shown) => {
			if (shown) revealShownAt = performance.now()
		},
	)
	const nextUnlock = () => {
		play('select')
		setRevealed((n) => n + 1)
	}
	/** The medal out back to its place; once it's there, the next, or the summary's own. */
	const putMedalBack = () => {
		if (medalLeaving()) return
		play('select')
		setMedalLeaving(true)
	}
	const medalBack = () => {
		setMedalLeaving(false)
		if (newMedalOut()) setMedalsShown((n) => n + 1)
		else setAgainMedal(undefined)
	}
	// `testMedal()`: straight to the finish, for its medal (see `debug.ts`).
	if (cheats.testMedal) cheats.toFinish = true
	/**
	 * `testMedal()`'s end of a course: `medal` new on it, or in Endless, the
	 * run's, over; nothing else, and nothing saved.
	 */
	const testPlacing = (medal: Medal): Placing => {
		const courseBestBefore = topScore(props.course.id)
		const placing: Placing = {
			courseBestBefore,
			newRunners: [],
			newMedals: [],
		}
		if (mode.kind === 'endless') {
			const cleared = mode.cleared + 1
			placing.endless = { cleared, medal, newMedal: true }
			placing.run = {
				courses: [
					...mode.run.courses,
					{
						name: props.course.name,
						score: world.courseScore(),
						newBest: false,
						bestBefore: courseBestBefore,
					},
				],
			}
			placing.newMedals.push(endlessWon(medal, cleared))
		} else {
			placing.medal = medal
			placing.newMedal = true
			placing.newMedals.push(
				courseWon(props.course, medal, world.courseScore()),
			)
		}
		return placing
	}
	createEffect(
		() => world.result(),
		(result) => {
			if (!result) return
			// `testMedal()`'s: its medal, new, and nothing saved or sent.
			const test = cheats.testMedal
			if (test) {
				cheats.testMedal = undefined
				setPlacing(testPlacing(test))
				return
			}
			offerOnline(world.courseScore(), courseTally(world))
			const finished = result.kind === 'finished'
			const entry = { runner: props.runner.name, date: today() }
			const courseBestBefore = topScore(props.course.id)
			const placing: Placing = {
				courseBestBefore,
				newRunners: [],
				newMedals: [],
			}
			// A bonus runner unlocked, finding them on the way: shown off.
			const found = world.body.unlocked && unlockable(world.body.unlocked)
			if (found) placing.newRunners.push(found)
			// Finished: and with that, every course finished, Deri's theirs.
			if (finished) {
				markFinished(props.course.id)
				if (
					COURSES.every((course) => courseFinished(course.id)) &&
					unlockRunner(DERI.id)
				)
					placing.newRunners.push(DERI)
				// Haga finished as Deri: Bushy's theirs.
				if (
					props.course.id === 'haga' &&
					props.runner.id === DERI.id &&
					unlockRunner(BUSHY.id)
				)
					placing.newRunners.push(BUSHY)
			}
			if (world.courseScore() > 0)
				placing.coursePlace = record(props.course.id, {
					...entry,
					id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
					score: world.courseScore(),
					metres: world.metres(),
					finished,
				})
			if (mode.kind === 'endless') {
				const cleared = mode.cleared + (finished ? 1 : 0)
				if (world.score() > 0)
					placing.endlessPlace = record('endless', {
						...entry,
						id: mode.runId,
						score: world.score(),
						courses: cleared,
					})
				// Endless's own goals: a medal for how many courses this run's
				// got through; gold, every one of them, and its bonus runner.
				placing.endless = { cleared, medal: endlessMedalFor(cleared) }
				const medal = placing.endless.medal
				const before = bestMedal(ENDLESS)
				if (medal) placing.endless.newMedal = award(ENDLESS, medal)
				// Shown off at the end of the run, from its summary.
				if (medal && placing.endless.newMedal)
					placing.newMedals.push(endlessWon(medal, cleared, before))
				if (medal === 'gold' && unlockRunner(BONNIE_BOTTLE.id))
					placing.newRunners.push(BONNIE_BOTTLE)
			}
			// Every collectable there is, had: Det. Munch is theirs.
			if (COLLECTABLES.every(hasCollected) && unlockRunner(DET_MUNCH.id))
				placing.newRunners.push(DET_MUNCH)
			if (finished && following !== undefined && reach(following))
				placing.unlocked = COURSES[following].name
			// A medal, for the points: its score goal. Shown off, the first time
			// it's got here, from the summary: not in Endless, whose summary
			// hasn't the course's medal on it.
			placing.medal = medalFor(props.course, world.courseScore())
			const medalBefore = bestMedal(props.course.id)
			if (placing.medal)
				placing.newMedal = award(props.course.id, placing.medal)
			if (placing.medal && placing.newMedal && mode.kind !== 'endless')
				placing.newMedals.push(
					courseWon(
						props.course,
						placing.medal,
						world.courseScore(),
						medalBefore,
					),
				)
			// Its special goal, if it has one, done this go.
			const { special } = props.course
			if (
				special?.done({
					finished,
					counts: Object.fromEntries(
						Object.entries(world.bonuses).map(([kind, b]) => [kind, b.count]),
					),
					hat: world.body.hat?.kind,
					longJump: longJumpMetres(world),
					rodeWearing: world.body.rodeWearing,
					toppedTower: world.body.toppedTower,
					germsPopped: world.body.germsPopped,
					freedPrisoner: world.body.freedPrisoner,
					foundSecret: world.body.foundSecret,
					metFound: world.body.metFound,
					brokeBridge: world.body.brokeBridge,
					ghost: world.body.ghost,
					crocodiles: world.body.crocBest,
					followerHome: finished && stillFollowed(world, world.racers[0]),
					savedCaptain: world.body.savedCaptain,
				})
			) {
				placing.special = true
				placing.newSpecial = markSpecialDone(props.course.id)
				// And a bonus runner, if it unlocks one: the first time, shown off.
				const earned = special.unlocks && unlockable(special.unlocks)
				if (earned && unlockRunner(earned.id)) placing.newRunners.push(earned)
			}
			// Everything got so far: gold on every course, Scoopy; 100%, Stick Guy.
			for (const id of completionUnlocks()) {
				const runner = unlockable(id)
				if (runner) placing.newRunners.push(runner)
			}
			if (mode.kind === 'endless') {
				// The run so far, this course too.
				const run: EndlessRun = {
					courses: [
						...mode.run.courses,
						{
							name: props.course.name,
							score: world.courseScore(),
							medal: placing.medal,
							newBest: placing.coursePlace === 0,
							bestBefore: placing.courseBestBefore,
						},
					],
					unlocked: [
						...mode.run.unlocked,
						...placing.newRunners.map((runner) => runner.id),
					],
				}
				// Finished, with more to go: straight on, no summary.
				if (finished && !lastCourse) {
					passOn(run)
					return
				}
				// Over: the whole run's summary, everyone unlocked on the way
				// shown off first.
				placing.run = run
				placing.newRunners = run.unlocked.flatMap((id) => {
					const runner = unlockable(id)
					return runner ? [runner] : []
				})
			}
			setPlacing(placing)
		},
	)

	/** Sending a score online, the first time, once there's one to send. */
	const sending = (): SummaryAction[] => {
		const ready = offer()
		if (ready?.state !== 'ready') return []
		// Only ever there the first time: after that, they go on their own.
		return [
			{ label: 'Send high score', choose: () => setNaming(true), send: true },
		]
	}

	// After the rest, so the likeliest next thing is picked to begin with.
	const actions = (): SummaryAction[] => [...runActions(), ...sending()]
	const runActions = (): SummaryAction[] => {
		const result = world.result()
		// In Endless, the run's over, however it ended: another go; or a
		// look at each course's points first.
		if (mode.kind === 'endless')
			return [
				{ label: 'Go again', choose: props.onRetry },
				{
					label: breakdown() ? 'Hide course scores' : 'Course scores',
					choose: () => setBreakdown((open) => !open),
				},
				{ label: 'Change course', choose: props.onCourses },
				{ label: 'Menu', choose: props.onMenu },
			]
		// Practising, finished: on to the next course, now it's unlocked.
		const next =
			result?.kind === 'finished' && following !== undefined
				? [
						{
							label: `Next: ${COURSES[following].name}`,
							choose: () => props.onNext(world.score()),
						},
					]
				: []
		return [
			...next,
			{ label: 'Run again', choose: props.onRetry },
			{ label: 'Change course', choose: props.onCourses },
			{ label: 'Menu', choose: props.onMenu },
		]
	}

	// Held, the world not moving on, while it's got ready and on its start
	// screen; the Scene ticking all the same, so everything on it is placed.
	const scene = createRaceScene(world, (w) => {
		if (!start.holding()) stepWorld(w)
	})
	// Covered while it's got ready, then its start screen, the first time:
	// held till they press any key but the pause menu's. Their jump doesn't
	// jump at the start.
	const start = createRaceStart({
		world,
		scene,
		intro: !props.restart,
		starter: anyControls,
		startsOn: (event) => !paused() && !PAUSE_KEYS.includes(event.key),
		onGo: () => {
			world.body.wasUp = true
		},
	})

	const [paused, setPaused] = createSignal(false)
	/**
	 * In Endless, the pause menu asking first whether to throw the whole run
	 * away, by restarting it or leaving it: what it asks, and where yes goes.
	 */
	const [leaving, setLeaving] = createSignal<{
		title: string
		yes: string
		go: () => void
	}>()
	/**
	 * On its start screen, or under way; not while it's got ready, and over
	 * once the result's up: there's nothing to pause.
	 */
	const canPause = () => !world.result() && start.stage() !== 'loading'
	/** In Endless, under "Restart run?" or "Leave the run?": what it'd throw away. */
	const restartCost = () => {
		if (mode.kind !== 'endless') return undefined
		const score = world.score()
		if (mode.cleared === 0 && score < 1000) return "You'd lose the run so far"
		// Each number kept with its word, if the line wraps.
		return `You'd lose ${mode.cleared}\u00a0${mode.cleared === 1 ? 'course' : 'courses'} and ${points(score).replace(' ', '\u00a0')}`
	}
	const resume = () => {
		// Jumping with Space to pick "Resume" shouldn't jump on the way back in.
		world.body.wasUp = true
		setLeaving(undefined)
		setPaused(false)
	}
	// Pausing is the engine's: with a modal up, the scene stops ticking and
	// every sprite stops animating. The modal it draws is only the dimmed
	// backdrop; the menu itself is drawn over it, in the HUD.
	createEffect(paused, (on) => {
		scene.modal.set(on ? document.createElement('span') : undefined)
	})
	// Pause on switching away from the game, so the bus doesn't catch up meanwhile.
	const pauseOnLeave = () => canPause() && !start.holding() && setPaused(true)
	window.addEventListener('blur', pauseOnLeave)
	onCleanup(() => window.removeEventListener('blur', pauseOnLeave))

	/** Which of the summary's buttons is picked: the first, to begin with. */
	const [picked, setPicked] = createSignal(0)
	const onKey = (event: KeyboardEvent) => {
		// Typing a name: the editor's keys, not the summary's.
		if (naming()) return
		// A new runner shown off: Enter (or Space, or Esc) for the next, or the
		// summary. Not for its first 800 ms (the pop is 0.5 s): Space is also
		// jump, so a tap still going as the run ends would skip it unseen.
		if (unlock()) {
			if (
				!event.repeat &&
				performance.now() - revealShownAt > 800 &&
				(event.key === 'Enter' || event.key === ' ' || event.key === 'Escape')
			) {
				event.preventDefault()
				nextUnlock()
			}
			return
		}
		// A medal out of the summary, shown off: the same, back to its place.
		if (medalOut()) {
			if (
				!event.repeat &&
				performance.now() - revealShownAt > 800 &&
				(event.key === 'Enter' || event.key === ' ' || event.key === 'Escape')
			) {
				event.preventDefault()
				putMedalBack()
			}
			return
		}
		// Moving on to the next course: nothing to choose.
		if (passing()) return
		if (world.result()) {
			const count = actions().length
			const move = SUMMARY_MOVES[event.key]
			if (move) {
				const next = Math.max(0, Math.min(count - 1, picked() + move))
				if (next !== picked()) {
					play('move')
					setPicked(next)
				}
				event.preventDefault()
			}
			if (event.key === 'Enter') {
				play('select')
				actions()[picked()]?.choose()
			}
			// Esc for the way out: the last of the buttons.
			if (event.key === 'Escape') {
				play('back')
				actions().at(-1)?.choose()
			}
			return
		}
		if (PAUSE_KEYS.includes(event.key)) {
			if (paused()) resume()
			else if (canPause()) setPaused(true)
		}
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	const padUnder = createPadUnder()
	const press = (action: Action, down: boolean) => {
		if (down) navigator.vibrate?.(8)
		setTouch(action, down)
	}
	// Gone mid-press, to the menu, say: nothing left held for the next race.
	onCleanup(() => {
		for (const action of ACTIONS) setTouch(action, false)
	})

	return (
		<div style={styles.screen}>
			<Stage style={padUnder() ? styles.raceAbovePad : undefined}>
				<RaceCanvas
					world={world}
					scene={scene}
					overlay={
						<>
							<Hud
								world={world}
								mode={mode}
								actions={actions()}
								picked={picked()}
								onPick={setPicked}
								placing={placing()}
								unlock={unlock()}
								onContinue={nextUnlock}
								medal={medalOut()}
								medalLeaving={medalLeaving()}
								onMedalContinue={putMedalBack}
								onMedalBack={medalBack}
								onMedal={showMedal}
								online={offer()}
								checkingOnline={checkingOnline()}
								onPause={() => canPause() && setPaused(true)}
								buttons={!padUnder()}
								passing={!!passing()}
								fading={fading()}
								breakdown={breakdown()}
							/>
							<Show when={naming()}>
								<div style={styles.naming}>
									<IdentityEditor
										runner={props.runner}
										saveLabel="Save and send"
										onSave={() => {
											setNaming(false)
											const ready = offer()
											if (ready?.state === 'ready') send(ready.scores)
										}}
										onCancel={() => setNaming(false)}
									/>
								</div>
							</Show>
							<RaceStartOverlay
								start={start}
								title={
									props.course.parkrun
										? `${props.course.name} parkrun`
										: props.course.name
								}
								kicker={
									mode.kind === 'endless'
										? `Endless · course ${mode.cleared + 1} of ${COURSES.length}`
										: undefined
								}
								prompt={startPrompt()}
							>
								<ControlKeys />
							</RaceStartOverlay>
							<Show when={paused()}>
								{/* In Endless, Restart and the ways out throw the whole run away: asked first, "No" picked. */}
								<Show
									when={leaving()}
									fallback={
										<PauseMenu
											dim
											note={
												mode.kind === 'endless'
													? `Endless · course ${mode.cleared + 1} of ${COURSES.length}`
													: undefined
											}
											groups={
												mode.kind === 'endless'
													? [
															[
																{ label: 'Resume', choose: resume },
																{
																	label: 'Restart run',
																	choose: () =>
																		setLeaving({
																			title: 'Restart run?',
																			yes: 'Yes, restart the run',
																			go: props.onRetry,
																		}),
																},
															],
															SOUND_ITEMS,
															// No one course to change to, in a run of them all.
															[
																{
																	label: 'Change runner',
																	choose: () =>
																		setLeaving({
																			title: 'Leave the run?',
																			yes: 'Yes, change runner',
																			go: props.onQuit,
																		}),
																},
															],
															[
																{
																	label: 'Main menu',
																	choose: () =>
																		setLeaving({
																			title: 'Leave the run?',
																			yes: 'Yes, go to the main menu',
																			go: props.onMenu,
																		}),
																},
															],
														]
													: [
															[
																{ label: 'Resume', choose: resume },
																{ label: 'Restart', choose: props.onRetry },
															],
															SOUND_ITEMS,
															[
																{
																	label: 'Change course',
																	choose: props.onCourses,
																},
																{
																	label: 'Change runner',
																	choose: props.onQuit,
																},
															],
															[{ label: 'Main menu', choose: props.onMenu }],
														]
											}
										/>
									}
								>
									{(ask) => (
										<PauseMenu
											dim
											title={ask().title}
											note={restartCost()}
											hint="Esc to keep running"
											groups={[
												[
													{ label: 'No, keep running', choose: resume },
													{ label: ask().yes, choose: ask().go },
												],
											]}
										/>
									)}
								</Show>
							</Show>
						</>
					}
				/>
			</Stage>
			<Show when={padUnder()}>
				<div style={styles.padRoom}>
					<ArrowPad press={press} />
				</div>
			</Show>
		</div>
	)
}

const ACTIONS: Action[] = ['left', 'right', 'up', 'down']

/**
 * In Endless, between courses: how long the finish is there to see before
 * it goes dark, and how long going dark takes, in ms. The next course
 * comes up out of the dark as it's ready (see `createRaceStart`).
 */
const FINISH_BEAT = 1400
const FADE_MS = 700

/** The keys for the pause menu: not for starting the race, on its start screen. */
const PAUSE_KEYS = ['Escape', 'p', 'P']

/**
 * Room under the race for the buttons, at least, on a phone held upright:
 * with the notch and the home bar's room taken off too.
 */
const PAD_ROOM = 220

/**
 * Whether the buttons go under the race, rather than over it: on a touch
 * screen with room under it, as on a phone held upright. Held sideways,
 * the race fills the screen and they're over it.
 */
function createPadUnder() {
	const roomUnder = () =>
		window.innerHeight - (window.innerWidth * VIEW_HEIGHT) / VIEW_WIDTH
	const [room, setRoom] = createSignal(roomUnder())
	const resize = () => setRoom(roomUnder())
	window.addEventListener('resize', resize)
	onCleanup(() => window.removeEventListener('resize', resize))
	return () => touchScreen() && room() >= PAD_ROOM
}

/** The keys that move between the summary's buttons, and which way. */
export const SUMMARY_MOVES: Record<string, number> = {
	ArrowLeft: -1,
	ArrowUp: -1,
	a: -1,
	w: -1,
	ArrowRight: 1,
	ArrowDown: 1,
	d: 1,
	s: 1,
}

function Hud(props: {
	world: World
	mode: Mode
	actions: SummaryAction[]
	picked: number
	onPick: (i: number) => void
	placing: Placing | undefined
	/** A new runner to show off before the summary, if there's one still to show. */
	unlock?: { runner: Playable; number: number; count: number }
	/** On from it: to the next, or the summary. */
	onContinue: () => void
	/** Then a new medal to show off on the summary, if there's one still to show; whether it's going back. */
	medal?: { won: MedalWon; more: boolean }
	medalLeaving: boolean
	/** Back to its place with it; and there. */
	onMedalContinue: () => void
	onMedalBack: () => void
	/** A medal tapped in the summary: shown off again. */
	onMedal: (slot: MedalSlot) => void
	online: OnlineOffer | undefined
	/** Still finding out whether there's anything to send online. */
	checkingOnline?: boolean
	onPause: () => void
	/** The on-screen buttons, over the race: not if they're under it. */
	buttons: boolean
	/** In Endless, finished, moving on to the next course: no summary. */
	passing?: boolean
	/** And going dark, on the way. */
	fading?: boolean
	/** At the end of an Endless run, its table of each course's points, open. */
	breakdown?: boolean
}) {
	const { world } = props
	const runner = () => world.runner
	const busGap = () => world.playerX() - world.busX()
	/** The bus is off the left of the screen, so say how far back it is instead. */
	const busOffScreen = () => world.busX() < world.camera()
	/** Shut in with a boss, the bus waiting outside: no "← bus" to worry about. */
	const busParked = () => world.ticks() >= 0 && busParkedFor(world)
	/**
	 * On the cliff top, or just off it, with the gliders still on screen (The
	 * Cliff's the only course with a sea): the label goes up over them, out of
	 * their way. They're all parked behind the cliff's edge, so it drops once
	 * that's scrolled off the left of the screen.
	 */
	const onCliffTop = () =>
		!!world.course.sea && world.camera() < world.course.sea.from
	/** In Endless, on the course that's just earned a medal: which. */
	const passMedal = () => {
		if (props.mode.kind !== 'endless') return undefined
		const cleared = props.mode.cleared + 1
		const reached = endlessMedalFor(cleared)
		return reached && ENDLESS_MEDAL_COURSES[reached] === cleared
			? reached
			: undefined
	}

	return (
		<div style={styles.hud}>
			{/* Gone once an Endless run's summary is up: it'd sit half under the
			    panel, saying the score the panel already does. */}
			<Show when={!(props.mode.kind === 'endless' && world.result())}>
				<div style={styles.topLeft}>
					<div style={{ 'font-size': '18px', opacity: 0.8 }}>
						{props.mode.kind === 'endless'
							? `Endless ${props.mode.cleared + 1}/${COURSES.length} · ${world.course.name}`
							: world.course.parkrun
								? `${world.course.name} parkrun`
								: world.course.name}
					</div>
					<div style={styles.score}>{points(world.score())}</div>
					{/* How far round: their head along a bar to the finish, from the
					    course's loading, before they're off. */}
					<Show
						when={world.phase() === 'countdown' || world.phase() === 'running'}
					>
						<CourseProgress world={world} />
					</Show>
				</div>
			</Show>
			{/* On a touch screen, the pause button: with a keyboard, it's Esc or P. */}
			<div style={styles.topRight}>
				<Show when={!world.result() && touchScreen()}>
					<button
						type="button"
						aria-label="Pause"
						style={styles.pauseButton}
						onClick={props.onPause}
					>
						II
					</button>
				</Show>
			</div>

			<Show
				when={world.phase() === 'running' && busOffScreen() && !busParked()}
			>
				<div
					style={{
						...styles.busWarning,
						top: onCliffTop() ? '110px' : styles.busWarning.top,
						background: busGap() < 500 ? 'var(--bus-red)' : 'var(--ink)',
					}}
				>
					← bus {metres(busGap())}
				</div>
			</Show>

			<For each={world.popups()}>
				{(popup) => {
					// Where it is on the screen, however far up the camera's
					// looking: up a mountain, or a building.
					const at = () => onScreen(world, popup.x, popup.y)
					return (
						<div
							style={{
								...styles.popup,
								// Pushed in off the edges, so a word by one is whole.
								transform: `translate(clamp(70px, ${at().x}px, calc(100cqw - 70px)), ${at().y - 24 - (world.ticks() - popup.born) * POPUP_RISE}px) translateX(-50%)`,
								opacity: 1 - (world.ticks() - popup.born) / POPUP_TICKS,
							}}
						>
							{/* Its first line; any under it, smaller: how far along a count is. */}
							{popup.text.split('\n')[0]}
							<For each={popup.text.split('\n').slice(1)}>
								{(line) => <div style={styles.popupUnder}>{line}</div>}
							</For>
						</div>
					)
				}}
			</For>

			{/* In Endless, the course just finished, and where next: under the dark, so it goes with it. */}
			<Show when={props.passing}>
				<div style={styles.passBanner}>
					<div>{world.course.name} cleared!</div>
					<Show
						when={
							COURSES[
								COURSES.findIndex((course) => course.id === world.course.id) + 1
							]
						}
					>
						{(next) => <div style={styles.passNext}>Next: {next().name}</div>}
					</Show>
					<Show when={passMedal()}>
						{(medal) => (
							<div style={styles.passMedal}>
								{MEDAL_NAMES[medal()]} medal reached!
							</div>
						)}
					</Show>
				</div>
			</Show>

			{/* In Endless, on to the next course: dark, and in. */}
			<div
				style={{
					...styles.fade,
					opacity: props.fading ? 1 : 0,
					transition: `opacity ${FADE_MS}ms ease-in`,
				}}
			/>

			<Show when={!props.passing && world.result()}>
				{(result) => (
					<Show
						when={props.unlock}
						keyed
						fallback={
							<>
								<Summary
									world={world}
									mode={props.mode}
									result={result()}
									placing={props.placing}
									online={props.online}
									checkingOnline={props.checkingOnline}
									actions={props.actions}
									picked={props.picked}
									onPick={props.onPick}
									breakdown={props.breakdown}
									medalOut={props.medal?.won.slot}
									onMedal={props.onMedal}
								/>
								{/* Keyed: each its own, flying out afresh. */}
								<Show when={props.medal?.won} keyed>
									{(won) => (
										<MedalReveal
											won={won}
											more={props.medal?.more}
											leaving={props.medalLeaving}
											onContinue={props.onMedalContinue}
											onGone={props.onMedalBack}
										/>
									)}
								</Show>
							</>
						}
					>
						{(unlock) => (
							<UnlockReveal
								runner={unlock.runner}
								number={unlock.number}
								count={unlock.count}
								onContinue={props.onContinue}
							/>
						)}
					</Show>
				)}
			</Show>

			{/* Not once it's over: there's nothing left for them to do. */}
			<Show when={props.buttons && !world.result()}>
				<TouchControls />
			</Show>
		</div>
	)
}

/** On-screen buttons, on touch screens only. */
/** On a touch screen, the four buttons along the bottom: single player's, and a minigame's on your own. */
export function TouchControls(props: {
	/** In the order the lanes run, ← ↓ ↑ →, each its lane's colour: Lollapascoopza's. */
	inLaneOrder?: boolean
	/** Which buttons there are just now, if not all four (see `MinigameRun['buttons']`). */
	only?: () => Action[] | undefined
}) {
	const coarse = touchScreen()
	const has = (action: Action) => {
		const only = props.only?.()
		return !only || only.includes(action)
	}
	const button = (action: Action, label: string, place: JSX.CSSProperties) => (
		<Show when={has(action)}>
			<TouchButton action={action} label={label} place={place} />
		</Show>
	)
	return (
		<Show when={coarse}>
			<Show
				when={props.inLaneOrder}
				fallback={
					<>
						{button('left', '←', { left: '16px' })}
						{button('right', '→', { left: '112px' })}
						{button('down', '↓', { right: '112px' })}
						{button('up', '↑', { right: '16px' })}
					</>
				}
			>
				{button('left', '←', { left: '16px', background: LANE_COLOURS[0][0] })}
				{button('down', '↓', { left: '112px', background: LANE_COLOURS[1][0] })}
				{button('up', '↑', { right: '112px', background: LANE_COLOURS[2][0] })}
				{button('right', '→', {
					right: '16px',
					background: LANE_COLOURS[3][0],
				})}
			</Show>
		</Show>
	)
}

/** One of the touch buttons: held for as long as a finger's on it, and let go of if it's taken away under one. */
function TouchButton(props: {
	action: Action
	label: string
	place: JSX.CSSProperties
}) {
	// Held, it's less see-through than at rest, so it reads as pressed.
	const [held, setHeld] = createSignal(false)
	const hold = (down: boolean) => {
		setHeld(down)
		setTouch(props.action, down)
	}
	onCleanup(() => setTouch(props.action, false))
	return (
		<button
			type="button"
			style={{
				...styles.touchButton,
				...(held() ? styles.touchButtonHeld : {}),
				...props.place,
			}}
			onPointerDown={(event) => {
				event.currentTarget.setPointerCapture(event.pointerId)
				hold(true)
			}}
			onPointerUp={() => hold(false)}
			onPointerCancel={() => hold(false)}
			// Held a while, a press would bring up the browser's menu and
			// cancel itself: letting go of duck mid-slide, under a branch.
			onContextMenu={(event) => event.preventDefault()}
		>
			{props.label}
		</button>
	)
}

const styles = {
	/** The race, and on a phone held upright, the buttons under it. */
	screen: {
		width: '100%',
		height: '100%',
		display: 'flex',
		'flex-direction': 'column',
	},
	/** As wide as the screen, at the top, out from under the notch. */
	raceAbovePad: {
		flex: 'none',
		height: `calc(100vw * ${VIEW_HEIGHT / VIEW_WIDTH})`,
		'margin-top': 'env(safe-area-inset-top)',
	},
	/** The rest of the screen, under the race: as on a phone in Remote Play. */
	padRoom: {
		flex: 1,
		'min-height': 0,
		display: 'flex',
		'flex-direction': 'column',
		background:
			'linear-gradient(to bottom, var(--sky-blue-top), var(--sky-blue-bottom))',
		'border-top': '4px solid var(--ink)',
		'padding-bottom': 'env(safe-area-inset-bottom)',
	},
	/** Over the summary, choosing a name to send a score under. */
	naming: {
		position: 'absolute',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		background: 'rgba(15, 31, 41, 0.6)',
		'pointer-events': 'auto',
	},
	/** Dark over everything, between Endless's courses: as dark as the next one's cover, as it's got ready. */
	fade: {
		position: 'absolute',
		inset: 0,
		background: 'var(--ink)',
		'pointer-events': 'none',
	},
	/** In Endless, between courses: the one just cleared, over the finish. */
	passBanner: {
		position: 'absolute',
		left: 0,
		right: 0,
		top: '38%',
		'text-align': 'center',
		'font-size': '44px',
		color: '#ffd23f',
		'text-shadow':
			'2px 0 var(--ink), -2px 0 var(--ink), 0 2px var(--ink), 0 -2px var(--ink), 0 4px 0 var(--ink)',
	},
	/** Under it, the course coming up. */
	passNext: {
		'margin-top': '8px',
		'font-size': '24px',
		color: '#fff',
		'text-shadow':
			'2px 0 var(--ink), -2px 0 var(--ink), 0 2px var(--ink), 0 -2px var(--ink)',
	},
	/** Under that, on the course that earns one, the medal the run's reached. */
	passMedal: {
		'margin-top': '8px',
		'font-size': '24px',
		color: '#ffd23f',
		'text-shadow':
			'2px 0 var(--ink), -2px 0 var(--ink), 0 2px var(--ink), 0 -2px var(--ink)',
	},
	/**
	 * Its size the screen's, whatever's in it: so what changes in it, each
	 * Tick, is laid out again on its own, not with the page (and `cqw` is
	 * its width, for a popup's place).
	 */
	hud: {
		position: 'absolute',
		inset: 0,
		'container-type': 'size',
		'pointer-events': 'none',
		color: 'var(--ink)',
		'font-family': 'var(--font-pixel)',
		'line-height': 1,
	},
	/** The words over the sky: in the course's own ink over a dark one, and only them. */
	topLeft: {
		position: 'absolute',
		top: '16px',
		left: '20px',
		// The score, a metre at a time: laid out again on its own.
		contain: 'layout',
		color: 'var(--hud-ink, var(--ink))',
		'text-shadow': 'var(--hud-shadow, none)',
	},
	score: {
		'margin-top': '6px',
		'font-size': '22px',
	},
	topRight: {
		position: 'absolute',
		top: '16px',
		right: '20px',
		display: 'flex',
		'align-items': 'center',
		gap: '14px',
		'font-size': '32px',
	},
	pauseButton: {
		'pointer-events': 'auto',
		width: '60px',
		height: '60px',
		padding: '6px 0 0',
		background: 'rgba(255, 255, 255, 0.6)',
		border: '3px solid var(--ink)',
		color: 'var(--ink)',
		'font-size': '24px',
		'line-height': 1,
	},
	busWarning: {
		position: 'absolute',
		left: '12px',
		top: '230px',
		// How far back, a metre at a time: laid out again on its own.
		contain: 'layout',
		color: 'white',
		padding: '6px 10px',
		'font-size': '20px',
	},
	/** Moved by its `transform`, not laid out again as it rises. */
	popup: {
		position: 'absolute',
		left: 0,
		top: 0,
		contain: 'layout',
		color: 'white',
		'font-size': '22px',
		'text-shadow':
			'2px 0 var(--ink), -2px 0 var(--ink), 0 2px var(--ink), 0 -2px var(--ink)',
		'white-space': 'nowrap',
	},
	/** A popup's line under its first: how far along a count is, "3/20". */
	popupUnder: {
		'font-size': '14px',
		'text-align': 'center',
		'margin-top': '-2px',
	},
	touchButton: {
		position: 'absolute',
		// Low, and see-through at rest: on a phone held sideways they sit
		// over the start line, the pack and the bus.
		bottom: '8px',
		width: '80px',
		height: '80px',
		'pointer-events': 'auto',
		background: 'rgba(255, 255, 255, 0.3)',
		border: '3px solid var(--ink)',
		color: 'var(--ink)',
		'font-size': '36px',
		'touch-action': 'none',
		// No selecting it, or its callout, held down.
		'user-select': 'none',
		'-webkit-user-select': 'none',
		'-webkit-touch-callout': 'none',
	},
	/** A touch button while a finger's on it (Lollapascoopza's lane colours win over it). */
	touchButtonHeld: { background: 'rgba(255, 255, 255, 0.7)' },
} satisfies Record<string, JSX.CSSProperties>
