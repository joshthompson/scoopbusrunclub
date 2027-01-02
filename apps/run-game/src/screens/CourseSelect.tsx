import busEmoji from '@/assets/emoji/bus.png'
import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, createEffect, onCleanup, onSettled } from 'solid-js'
import { COURSES } from '../courses'
import { levelCollectables } from '../courses/collectables'
import { ENDLESS, ENDLESS_GOALS } from '../courses/endless'
import type { Course } from '../courses/types'
import {
	COLLECTABLES_ICON,
	type GoalIcon,
	GoalIconArt,
	SpecialGoalArt,
} from '../draw/art/goals'
import { HatPicture, hatArt } from '../draw/art/hats'
import { MedalArt } from '../draw/art/medal'
import { StarArt } from '../draw/art/star'
import { courseHat } from '../game/collectables'
import { MEDALS, type Medal, medalScores, nextMedal } from '../game/medals'
import { touchScreen } from '../input'
import {
	FEWEST_BOTS,
	MINIGAMES,
	MOST_BOTS,
	type Minigame,
	botsFor,
} from '../minigames'
import type { Playable } from '../runners/playable'
import { hasCollected } from '../saved/collected'
import { specialDone } from '../saved/goals'
import { type TableId, table, topScore } from '../saved/highScores'
import { bestMedal, minigameMedalId } from '../saved/medals'
import { isUnlocked } from '../saved/progress'
import { setSoloBots, soloBots } from '../saved/settings'
import { play } from '../sfx'
import { CoursePreview } from '../ui/CoursePreview'
import { Goals } from '../ui/Goals'
import { OUTLINED_FLAT, OUTLINED_SHORT, Panel } from '../ui/Menu'
import { MinigamePreview } from '../ui/MinigamePreview'
import { type Tab, Tabs } from '../ui/Tabs'
import { onHover } from '../ui/hover'

/** What's picked: Endless, a course's id, to practise it, or `minigame:` a minigame's. */
export type RunChoice = string

/** The minigame a choice is, if it's one. */
const minigameOf = (choice: RunChoice) =>
	MINIGAMES.find((m) => `minigame:${m.id}` === choice)

/**
 * Whether each course's blurb is shown under its name: hidden for now, the
 * preview taking its room. Every course still has one (`Course['blurb']`).
 */
const SHOW_BLURBS = false

/** The preview's least height, and its border, top and bottom, round that. */
const PREVIEW_LEAST = 110
const PREVIEW_BORDER = 6

/** The list's two tabs: the races, Endless and every course, and the minigames. */
type RunTab = 'races' | 'minigames'
const TABS: Tab<RunTab>[] = [
	{ id: 'races', label: 'Races', key: 'R' },
	{ id: 'minigames', label: 'Minigames', key: 'M' },
]

/** What's in each tab's list, top to bottom. */
const CHOICES: Record<RunTab, RunChoice[]> = {
	races: ['endless', ...COURSES.map((course) => course.id)],
	minigames: MINIGAMES.map((m) => `minigame:${m.id}`),
}

/** The tab a choice is in. */
const tabOf = (choice: RunChoice): RunTab =>
	minigameOf(choice) ? 'minigames' : 'races'

/**
 * Endless, at the top of the list and picked to begin with, then every course
 * under it to practise on its own: each locked, if courses are (see
 * `progress`), until Endless has got as far as it. Whichever's picked is
 * shown off on the right.
 */
export function CourseSelect(props: {
	runner: Playable
	selected: RunChoice
	onSelect: (choice: RunChoice) => void
	onEndless: () => void
	onPractice: (course: Course) => void
	/** A minigame, played on your own against bots. */
	onMinigame: (minigame: Minigame) => void
	onBack: () => void
}) {
	const tab = () => tabOf(props.selected)
	/** The tab's list, and where in it what's picked is. */
	const shown = () => CHOICES[tab()]
	const index = () => Math.max(0, shown().indexOf(props.selected))
	/**
	 * What was last picked in each tab: back to it on going back to that tab,
	 * or its first, if nothing's been picked in it yet.
	 */
	const last: Record<RunTab, RunChoice> = {
		races: CHOICES.races[0],
		minigames: CHOICES.minigames[0],
	}
	createEffect(
		() => [tab(), props.selected] as const,
		([tab, selected]) => {
			last[tab] = selected
		},
	)
	const switchTab = (to: RunTab) => {
		if (to !== tab()) select(last[to])
	}
	const picked = () => COURSES.find((course) => course.id === props.selected)
	const pickedGame = () => minigameOf(props.selected)

	/**
	 * Endless picked: its preview goes through every course that's open, one
	 * after another, since it's every course in turn. Locked ones are left
	 * out, as their own previews are.
	 */
	const TOUR_EVERY = 3000
	const [tour, setTour] = createSignal(0)
	const touring = () => COURSES.filter((_, i) => isUnlocked(i))
	createEffect(
		() => props.selected,
		(selected) => {
			if (selected !== 'endless') return
			// From the first again, each time it's picked.
			setTour(0)
			const timer = setInterval(() => setTour((n) => n + 1), TOUR_EVERY)
			return () => clearInterval(timer)
		},
	)
	const toured = () => {
		const shown = touring()
		return shown.length ? shown[tour() % shown.length] : COURSES[0]
	}

	/** How tall the preview can be, measured off the room it's been left. */
	const [windowHeight, setWindowHeight] = createSignal(165)
	let observer: ResizeObserver | undefined
	const measure = (el: HTMLDivElement) => {
		observer = new ResizeObserver(() =>
			setWindowHeight(
				Math.max(PREVIEW_LEAST, Math.floor(el.clientHeight - PREVIEW_BORDER)),
			),
		)
		observer.observe(el)
	}
	onCleanup(() => observer?.disconnect())

	/** A locked course chosen: its Locked box shakes, so it's plain why nothing happened. */
	const [shaking, setShaking] = createSignal(false)
	const shake = () => {
		if (shaking()) return
		setShaking(true)
		setTimeout(() => setShaking(false), 250)
	}
	const open = (choice: RunChoice) =>
		choice === 'endless' ||
		// Minigames are always there to play.
		!!minigameOf(choice) ||
		isUnlocked(COURSES.findIndex((course) => course.id === choice))

	const choose = (choice: RunChoice) => {
		if (!open(choice)) {
			shake()
			return play('back')
		}
		play('select')
		const practise = COURSES.find((course) => course.id === choice)
		const game = minigameOf(choice)
		if (practise) props.onPractice(practise)
		else if (game) props.onMinigame(game)
		else props.onEndless()
	}
	const select = (choice: RunChoice) => {
		if (choice === props.selected) return
		play('move')
		props.onSelect(choice)
	}
	/**
	 * A row clicked: with a mouse, that one's run. Tapped, on a touch screen,
	 * it's only picked, to see it first; tapped again, or Run, and it's run.
	 */
	const tap = (choice: RunChoice) => {
		if (touchScreen() && choice !== props.selected) select(choice)
		else choose(choice)
	}
	const back = () => {
		play('back')
		props.onBack()
	}
	/** A minigame picked: how many bots it's played against, and one more or fewer, `by`, between the fewest and most there can be. */
	const bots = (game: Minigame) => botsFor(game, soloBots())
	const changeBots = (by: number) => {
		const game = pickedGame()
		if (!game) return
		// Played in even teams, it goes up and down two at a time.
		const one = botsFor(game, bots(game) + by)
		const next = one === bots(game) ? botsFor(game, bots(game) + by * 2) : one
		if (next === bots(game)) return play('back')
		play('move')
		setSoloBots(next)
	}

	const rows: HTMLElement[] = []
	/** Whether the list's scrolled down at all: rows going under the tabs. */
	const [scrolled, setScrolled] = createSignal(false)
	// Keep the picked row in view as the keyboard moves down a long list.
	createEffect(index, (at) => {
		rows[at]?.scrollIntoView({ block: 'nearest' })
	})

	const onKey = (event: KeyboardEvent) => {
		const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
		const move = { ArrowUp: -1, w: -1, ArrowDown: 1, s: 1 }[key]
		// A minigame picked: left and right for fewer or more bots.
		const more = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[key]
		if (more && pickedGame()) {
			event.preventDefault()
			changeBots(more)
		}
		if (move) {
			event.preventDefault()
			// Round from the bottom to the top, and back, in the tab's list.
			const list = shown()
			select(list[(index() + move + list.length) % list.length])
		}
		if (key === 'Enter' || key === ' ') {
			event.preventDefault()
			choose(props.selected)
		}
		if (key === 'Escape') back()
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	/**
	 * How many of a course's own collectables have been had, of how many
	 * it has: only those not on a course before it (see `levelCollectables`).
	 */
	const found = (course: Course) => {
		const all = levelCollectables(course)
		return { had: all.filter(hasCollected).length, of: all.length }
	}

	/** Whether every one of a course's collectables has been had. */
	const allFound = (course: Course) => {
		const { had, of } = found(course)
		return had === of
	}

	/**
	 * Whether a course is all done: its gold medal, every one of its
	 * collectables, and its special goal, if it has one.
	 */
	const allDone = (course: Course) =>
		bestMedal(course.id) === 'gold' &&
		allFound(course) &&
		(!course.special || specialDone(course.id))

	/**
	 * A course's score goal, said: the medal got, and the points the next
	 * one up takes, if there's one.
	 */
	const scoreGoal = (course: Course) => {
		const best = bestMedal(course.id)
		const next = nextMedal(best)
		const got = best ? `${MEDAL_NAMES[best]} score!` : 'No medal yet'
		if (!next) return { got }
		const points = medalScores(course)[next].toLocaleString('en')
		return { got, next: `(${points} for ${MEDAL_NAMES[next]})` }
	}

	/** The course before one, which has to be finished to unlock it. */
	const before = (course: Course) => COURSES[course.number - 2]?.name

	/**
	 * A row of the list: `mark` (its number, a star, the bus) in a box at its
	 * top left, beside its name, with `detail` under both, and `end` (its
	 * medal) at its right.
	 */
	const row = (
		choice: RunChoice,
		i: number,
		row: {
			mark: JSX.Element
			name: string
			/** Called in the row, so it keeps up: a best score, Locked. */
			detail: () => string
			end?: JSX.Element
		},
	) => (
		<button
			type="button"
			ref={(el) => {
				rows[i] = el
			}}
			style={{
				...styles.row,
				...(open(choice) ? {} : styles.locked),
				...(props.selected === choice ? styles.rowSelected : {}),
			}}
			onMouseEnter={onHover(() => !touchScreen() && select(choice))}
			onClick={() => tap(choice)}
		>
			<span style={styles.rowText}>
				<span style={styles.rowTitle}>
					{row.mark}
					<RowName name={row.name} />
				</span>
				<span style={styles.rowDetail}>{row.detail()}</span>
			</span>
			{row.end}
		</button>
	)

	return (
		<div style={styles.screen}>
			<div style={styles.top}>
				<button
					type="button"
					class="back-button"
					style={styles.back}
					onMouseEnter={onHover(() => play('move'))}
					onClick={back}
				>
					← Runners
				</button>
				<div style={styles.title}>Choose your run</div>
			</div>

			{/* The tabs over the list, in its frame: the races, or the minigames. */}
			<div style={styles.browser}>
				<Tabs
					tabs={TABS}
					selected={tab()}
					onSelect={switchTab}
					label="Run type"
					controls="run-list"
					keys={!touchScreen()}
					style={styles.tabs}
				/>
				<div
					id="run-list"
					role="tabpanel"
					class="flush-scrollbar"
					style={{ ...styles.list, ...(scrolled() ? styles.listUnder : {}) }}
					onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
				>
					<Show
						when={tab() === 'races'}
						fallback={
							<For each={MINIGAMES}>
								{(game, i) =>
									row(`minigame:${game.id}`, i(), {
										mark: (
											<span style={{ ...styles.mark, ...styles.markPicture }}>
												<StarArt plain scale={1} />
											</span>
										),
										name: game.name,
										detail: () => game.tagline,
										// Its best medal, as a course's is: a shadow of one till
										// it's been got.
										end: (
											<span style={styles.rowMedal}>
												<MedalArt
													medal={bestMedal(minigameMedalId(game.id))}
													scale={1.5}
												/>
											</span>
										),
									})
								}
							</For>
						}
					>
						{row('endless', 0, {
							mark: (
								<span style={{ ...styles.mark, ...styles.busMark }}>
									<img
										src={busEmoji}
										alt=""
										class="pixelated"
										style={styles.busIcon}
									/>
								</span>
							),
							name: 'Endless',
							detail: () =>
								topScore('endless')
									? `Best ${topScore('endless').toLocaleString('en')} pts`
									: 'Every course in turn',
							// Its best medal, as a course's is.
							end: (
								<span style={styles.rowMedal}>
									<MedalArt medal={bestMedal(ENDLESS)} scale={1.5} />
								</span>
							),
						})}
						<div style={styles.section}>Courses</div>
						<For each={COURSES}>
							{(course, i) =>
								row(course.id, i() + 1, {
									mark: <span style={styles.mark}>{course.number}</span>,
									name: course.name,
									detail: () =>
										!open(course.id)
											? 'Locked'
											: topScore(course.id)
												? `Best ${topScore(course.id).toLocaleString('en')} pts`
												: 'No runs yet',
									// Its best medal, at the row's end: empty till there's
									// one, and a star, once it's all done.
									end: (
										<Show when={open(course.id)}>
											<span style={styles.rowMedal}>
												<Show
													when={allDone(course)}
													fallback={
														<MedalArt
															medal={bestMedal(course.id)}
															scale={1.5}
														/>
													}
												>
													<StarArt scale={1.5} />
												</Show>
											</span>
										</Show>
									),
								})
							}
						</For>
					</Show>
				</div>
			</div>

			<Panel style={styles.preview}>
				<div ref={measure} style={styles.window}>
					{/* Rebuilt for each: a whole other course. None of one that's
					    still locked: no seeing it till it's been got to. */}
					<Show
						when={
							open(props.selected) && !pickedGame() && (picked() ?? toured())
						}
						keyed
					>
						{(course) => (
							<CoursePreview
								course={course}
								width={538}
								height={windowHeight()}
							/>
						)}
					</Show>
					{/* A minigame: the whole of its arena, still, played by bots,
					    four of them, however many are picked to play it with. */}
					<Show when={pickedGame()} keyed>
						{(game) => (
							<MinigamePreview
								minigame={game}
								width={538}
								height={windowHeight()}
							/>
						)}
					</Show>
					<Show
						when={open(props.selected)}
						fallback={
							<div
								style={{
									...styles.lock,
									...(shaking() ? { animation: 'shake 0.25s' } : {}),
								}}
							>
								<span>Locked</span>
								<span style={styles.lockedNote}>
									Finish {before(picked() as Course)} to unlock{' '}
									{(picked() as Course).name}
								</span>
							</div>
						}
					>
						<button
							type="button"
							style={styles.go}
							onClick={() => choose(props.selected)}
						>
							{touchScreen()
								? pickedGame()
									? 'Play ▶'
									: 'Run ▶'
								: pickedGame()
									? 'Play Minigame'
									: 'Run Course'}
						</button>
					</Show>
				</div>

				<div style={styles.heading}>
					<span style={styles.name}>
						{picked()?.name ?? pickedGame()?.name ?? 'Endless'}
					</span>
					<span style={styles.headingDetail}>
						<Show
							when={picked()}
							fallback={
								<Show
									when={pickedGame()}
									fallback={`All ${COURSES.length} courses, in one go`}
								>
									{(game) => <MinigameMedal id={game().id} />}
								</Show>
							}
						>
							{(course) => <>Course {course().number}</>}
						</Show>
					</span>
				</div>
				<Show when={SHOW_BLURBS}>
					<div style={styles.blurb}>
						{picked()?.blurb ??
							'Every course in turn, your points carried on, until the bus gets you.'}
					</div>
				</Show>
				{/* Down one side, its medals, each and what it takes, in colour
				    once got, and how many of its collectables have been found;
				    down the other, the top scores on it. */}
				<Show
					when={pickedGame()}
					fallback={
						<div style={styles.lower}>
							<Show
								when={picked()}
								fallback={
									// Endless's three goals, each its medal's: in colour once
									// it's got.
									<div style={styles.stats}>
										<div style={styles.scoresLabel}>Your goals</div>
										<For each={ENDLESS_GOALS}>
											{({ medal, goal }) => (
												<div style={styles.goalLine}>
													<span style={styles.goalText}>{goal}</span>
													<span style={styles.goalIcon}>
														<MedalArt
															medal={
																got(bestMedal(ENDLESS), medal)
																	? medal
																	: undefined
															}
															scale={1}
														/>
													</span>
												</div>
											)}
										</For>
									</div>
								}
							>
								{(course) => (
									<div style={styles.stats}>
										<div style={styles.scoresLabel}>Your goals</div>
										{/* The medal it's got, and the points for the next. */}
										<div style={styles.goalLine}>
											<span style={styles.goalText}>
												{scoreGoal(course()).got}{' '}
												<span style={styles.nextGoal}>
													{scoreGoal(course()).next}
												</span>
											</span>
											<span style={styles.goalIcon}>
												<MedalArt medal={bestMedal(course().id)} scale={1} />
											</span>
										</div>
										{/* Its collectables found, and its own hat: a shadow of it
								    till they all are. */}
										<div style={styles.goalLine}>
											<span style={styles.goalText}>
												{found(course()).had}/{found(course()).of} Collectables
											</span>
											<span style={styles.goalIcon}>
												<GoalHat
													course={course()}
													done={allFound(course())}
													size={GOAL_ICON}
												/>
											</span>
										</div>
										{/* Its special goal, if it has one, and its picture: a
								    shadow of it till it's done. */}
										<Show when={course().special}>
											{(special) => (
												<div style={styles.goalLine}>
													<span style={styles.goalText}>{special().goal}</span>
													<span style={styles.goalIcon}>
														<SpecialGoalArt
															course={course().id}
															done={specialDone(course().id)}
															size={GOAL_ICON}
														/>
													</span>
												</div>
											)}
										</Show>
									</div>
								)}
							</Show>
							<TopScores id={props.selected} />
						</div>
					}
				>
					{/* A minigame: how it's played, and who with. */}
					{(game) => (
						<div style={styles.lower}>
							<div style={styles.stats}>
								<div style={styles.scoresLabel}>How to play</div>
								{/* The goal at a glance, then the rest of it, smaller. */}
								<div style={styles.goals}>
									<Goals goals={game().goals} size={15} />
								</div>
								<div style={styles.howToPlay}>{game().blurb}</div>
								{/* How many bots, fewer or more: the buttons, or left and right. */}
								<div style={styles.bots}>
									<span>You play with</span>
									<button
										type="button"
										aria-label="Fewer bots"
										style={{
											...styles.botsButton,
											opacity:
												bots(game()) <= botsFor(game(), FEWEST_BOTS) ? 0.35 : 1,
										}}
										disabled={bots(game()) <= botsFor(game(), FEWEST_BOTS)}
										onClick={() => changeBots(-1)}
									>
										◀
									</button>
									<span style={styles.botsCount}>{bots(game())}</span>
									<button
										type="button"
										aria-label="More bots"
										style={{
											...styles.botsButton,
											opacity:
												bots(game()) >= botsFor(game(), MOST_BOTS) ? 0.35 : 1,
										}}
										disabled={bots(game()) >= botsFor(game(), MOST_BOTS)}
										onClick={() => changeBots(1)}
									>
										▶
									</button>
									<span>{bots(game()) === 1 ? 'bot' : 'bots'}</span>
								</div>
							</div>
						</div>
					)}
				</Show>
			</Panel>
		</div>
	)
}

const MEDAL_NAMES: Record<Medal, string> = {
	bronze: 'Bronze',
	silver: 'Silver',
	gold: 'Gold',
}

/**
 * A minigame's heading detail: its best medal (a shadow if none), and which.
 * Not "Minigame" too: beside Red Light, Green Light it'd run off the panel.
 */
function MinigameMedal(props: { id: string }) {
	const best = () => bestMedal(minigameMedalId(props.id))
	const words = () => {
		const medal = best()
		return medal ? `${MEDAL_NAMES[medal]} medal` : 'No medal yet'
	}
	return (
		<>
			<MedalArt medal={best()} scale={1} />
			{words()}
		</>
	)
}

/** The top three in a table, with a word if it's empty. */
/** How many of the top scores are shown: room's kept for all of them. */
const SHOWN_SCORES = 3

/**
 * The top few scores, always in room for all of them, the rows there are no
 * scores for kept but not shown: so the panel's laid out the same, and the
 * preview's the same height, for every course.
 */
function TopScores(props: { id: TableId }) {
	const rows = () =>
		Array.from({ length: SHOWN_SCORES }, (_, i) => table(props.id)[i])
	return (
		<div style={styles.scores}>
			<div style={styles.scoresLabel}>Your Top scores</div>
			<For each={rows()}>
				{(entry, i) => (
					<div
						style={{
							...styles.score,
							visibility: entry ? 'visible' : 'hidden',
						}}
					>
						<span style={{ width: '18px' }}>{i() + 1}</span>
						<span style={styles.scoreRunner}>{entry?.runner ?? '-'}</span>
						<span style={styles.scorePoints}>
							{entry?.score.toLocaleString('en') ?? '0'}
						</span>
					</div>
				)}
			</For>
			<Show when={!table(props.id).length}>
				<div style={styles.noScores}>No runs yet</div>
			</Show>
		</div>
	)
}

/**
 * A name in the list, on its one line: every one the same size, as big as
 * the Great Wall of China's fits; smaller only if it still doesn't fit.
 */
const ROW_NAME = 16

/** The smallest a name goes in the list, to fit. */
const ROW_NAME_MIN = 12

/**
 * A name, in the list, at `ROW_NAME`: and a pixel smaller at a time, if
 * that's too wide for its row, till it fits. Fitted again whenever its
 * row's room changes (a medal in at its end), and once the font's in, as
 * the font's own width is what counts: one browser's draws it a little
 * wider than another's.
 */
function fitRowName(el: HTMLElement) {
	const fit = () => {
		let px = ROW_NAME
		el.style.fontSize = `${px}px`
		while (el.scrollWidth > el.clientWidth && px > ROW_NAME_MIN)
			el.style.fontSize = `${--px}px`
	}
	const watch = new ResizeObserver(fit)
	watch.observe(el)
	document.fonts.ready.then(fit)
	return () => watch.disconnect()
}

/** A row's name, fitted to it (see `fitRowName`) once it's on the page. */
function RowName(props: { name: string }) {
	let el: HTMLSpanElement | undefined
	onSettled(() => (el ? fitRowName(el) : undefined))
	return (
		<span ref={el} style={styles.rowName}>
			{props.name}
		</span>
	)
}

/** Whether `best`, a medal got, is `medal` or better. */
const got = (best: Medal | undefined, medal: Medal) =>
	!!best && MEDALS.indexOf(best) >= MEDALS.indexOf(medal)

/**
 * The box at a row's top left, its number or a star in it: as tall as the
 * name beside it, its 16 px digits, with a little room round them; wide
 * enough for two of them. Its height even, as the digits' (14 px) and the
 * star's (11 by 12) are, and its width odd, as the star's is, so each sits
 * in its very middle, whole pixels each side; Endless's bus (24 by 16)
 * very nearly.
 */
const MARK = { width: 27, height: 22 }
/** Between the box and the name beside it. */
const MARK_GAP = 8

/** How wide the list's scrollbar is: `.flush-scrollbar`'s, in styles.css. */
const SCROLLBAR = 18

/** How far the list's rows fade, at its top, scrolled under the tabs: in three steps. */
const FADE = 12

/** How far a picked row's yellow outline reaches out round it (`rowSelected`). */
const ROW_OUTLINE = 3

/** How big each goal's picture is, at most, beside it. */
const GOAL_ICON = 16
/** A minigame's How to play: how many lines it has room for, and each's height. */
const GOAL_LINES = 3
const GOAL_LINE = 18
/** A minigame's goals' room, in px: three bullets, a line each. */
const GOALS_TALL = 66

const styles = {
	screen: {
		position: 'absolute',
		inset: 0,
	},
	/** The back button and title, as the runner select has them: in a row over the panels, clear of them. */
	top: {
		position: 'absolute',
		left: '24px',
		right: '24px',
		top: '6px',
		height: '28px',
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
	},
	/**
	 * ← Runners, as ← Menu is on the runner select: its edge in line with
	 * the panels' ink outline, 4 px out past their white border. Remi Pop
	 * sits a pixel low in its line: a pixel more under it than over it.
	 */
	back: {
		position: 'absolute',
		left: '-4px',
		padding: '3px 10px 4px',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'font-size': '15px',
		'line-height': 1,
	},
	title: {
		...OUTLINED_SHORT,
		'font-size': '28px',
		'line-height': 1,
		'white-space': 'nowrap',
		animation: 'title-in 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both',
	},
	/**
	 * The tabs and the list under them, in one frame, as dark as the panel
	 * beside it (`Panel`'s): the open tab and the list one block. Its background's the list's too, so that fades
	 * only the rows, not it, as they scroll (`listUnder`).
	 */
	browser: {
		position: 'absolute',
		left: '24px',
		top: '44px',
		width: '300px',
		// To 532, as the runner select's sections: 540 less 8.
		height: '488px',
		display: 'flex',
		'flex-direction': 'column',
		'box-sizing': 'border-box',
		background: 'rgba(15, 31, 41, 0.92)',
		border: '4px solid white',
		'box-shadow': '0 0 0 4px var(--ink)',
		animation: 'panel-in 0.35s cubic-bezier(0.2, 1.4, 0.4, 1) both',
	},
	/** Along the top of the frame, part of it: see `Tabs`. */
	tabs: { flex: '0 0 auto' },
	list: {
		flex: '1 1 0',
		'min-height': 0,
		display: 'flex',
		'flex-direction': 'column',
		gap: '6px',
		padding: '8px',
		// Scrolled to with the padding, so the first and last rows reach the
		// ends; at the top, clear of the fade under the tabs (`listUnder`),
		// and of a picked row's outline over its top, so neither's faded.
		'scroll-padding': `${FADE + ROW_OUTLINE + 1}px 8px 8px`,
		'box-sizing': 'border-box',
		overflow: 'hidden auto',
	},
	/**
	 * Scrolled: the rows fade out in three hard steps as they go up under
	 * the open tab, there being no rule under it to cut them off at. Not
	 * the scrollbar, down the right (`.flush-scrollbar`'s 18 px): it's
	 * left whole.
	 */
	listUnder: {
		'mask-image': `linear-gradient(transparent ${FADE / 3}px, rgba(0, 0, 0, 0.25) ${FADE / 3}px ${(FADE * 2) / 3}px, rgba(0, 0, 0, 0.6) ${(FADE * 2) / 3}px ${FADE}px, black ${FADE}px), linear-gradient(black, black)`,
		'mask-size': `calc(100% - ${SCROLLBAR}px) 100%, ${SCROLLBAR}px 100%`,
		'mask-position': 'left top, right top',
		'mask-repeat': 'no-repeat',
	},
	row: {
		display: 'flex',
		'align-items': 'center',
		gap: '10px',
		'flex-shrink': 0,
		height: '54px',
		// Less on the left: its box up in the top left corner.
		padding: '4px 10px 4px 4px',
		'box-sizing': 'border-box',
		background: 'rgba(255, 255, 255, 0.75)',
		color: 'var(--ink)',
		border: '3px solid transparent',
		'font-family': 'var(--font-pixel)',
		'text-align': 'left',
	},
	rowSelected: {
		background: 'white',
		border: '3px solid var(--ink)',
		'box-shadow': `0 0 0 ${ROW_OUTLINE}px #ffd23f, 2px 2px 0 ${ROW_OUTLINE}px #b33a2a`,
	},
	locked: {
		background: 'rgba(255, 255, 255, 0.35)',
		color: 'rgba(15, 31, 41, 0.6)',
	},
	/** A row's box, its number or a star in its very middle. */
	mark: {
		width: `${MARK.width}px`,
		height: `${MARK.height}px`,
		display: 'grid',
		'place-items': 'center',
		// Its digits sit low in their 16 px line, and a pixel in from its
		// right: lifted and nudged right, so they're 4 px from its top and
		// its bottom, and as far from either side, give or take a pixel for
		// how wide each is (measured, in a screenshot).
		'line-height': 1,
		'padding-bottom': '1px',
		'padding-left': '1px',
		'box-sizing': 'border-box',
		background: 'var(--ink)',
		color: 'white',
		'font-size': `${ROW_NAME}px`,
		'flex-shrink': 0,
	},
	/** A picture in it, not digits: nothing to lift. */
	markPicture: { padding: 0 },
	/** Endless's: its bus, no box. */
	busMark: { padding: 0, background: 'none' },
	/** Pixel art, 24 by 16: at its own size, so as wide as the box near enough. */
	busIcon: {
		width: '24px',
		height: '16px',
		transform: 'scaleX(-1)',
	},
	/** Its name, and its detail under its box and name both. */
	rowText: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '2px',
		flex: 1,
		'min-width': 0,
	},
	/** Its box, and its name beside it. */
	rowTitle: {
		display: 'flex',
		'align-items': 'center',
		gap: `${MARK_GAP}px`,
		'min-width': 0,
	},
	rowName: {
		flex: 1,
		'min-width': 0,
		'font-size': `${ROW_NAME}px`,
		'line-height': 1,
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
		'white-space': 'nowrap',
	},
	/** Medals and collectables down one side, the top scores down the other. */
	lower: {
		display: 'flex',
		gap: '16px',
		// As tall as what's in it: the preview has the rest.
		flex: '0 0 auto',
		'min-height': 0,
		'padding-top': '6px',
		'border-top': '2px solid rgba(255, 255, 255, 0.2)',
	},
	/** A course's medals, and its collectables found. */
	stats: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '3px',
		flex: 1.3,
		'min-width': 0,
	},
	/** A row's medal, or its star, at its end, as wide whichever it is. */
	rowMedal: {
		display: 'grid',
		'place-items': 'center',
		width: '18px',
		'flex-shrink': 0,
	},
	/** Each of a course's goals: how it's doing, and its icon at the end. */
	goalLine: {
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'space-between',
		gap: '10px',
		// As tall as a top score's line, alongside.
		'min-height': '18px',
		'font-size': '15px',
	},
	goalText: { opacity: 0.9 },
	/**
	 * A minigame's How to play: three lines' room, however short it is, so
	 * the preview's the same height for every one; cut short with "…" should
	 * one ever run longer (keep `Minigame['blurb']` to three).
	 */
	/** A minigame's goals: three bullets' room, however few it has, so the preview's the same height for every one. */
	goals: { height: `${GOALS_TALL}px` },
	howToPlay: {
		opacity: 0.85,
		'font-size': '14px',
		'line-height': `${GOAL_LINE}px`,
		height: `${GOAL_LINES * GOAL_LINE}px`,
		display: '-webkit-box',
		'-webkit-box-orient': 'vertical',
		'-webkit-line-clamp': GOAL_LINES,
		overflow: 'hidden',
	},
	/** Each goal's picture, in a box as big as any's, so they all line up. */
	goalIcon: {
		display: 'inline-grid',
		'place-items': 'center',
		width: `${GOAL_ICON}px`,
		height: `${GOAL_ICON}px`,
		'flex-shrink': 0,
		'line-height': 0,
	},
	/** What the next medal up takes: quieter than the medal got. */
	nextGoal: { color: 'rgba(255, 255, 255, 0.5)' },
	/** A minigame's bots: how many, between a button for fewer and one for more. */
	bots: {
		display: 'flex',
		'align-items': 'center',
		gap: '10px',
		'margin-top': '4px',
	},
	botsButton: {
		padding: '0 14px',
		background: 'var(--ink)',
		color: 'white',
		border: '2px solid white',
		'font-size': '16px',
		'line-height': '30px',
	},
	botsCount: {
		...OUTLINED_FLAT,
		color: '#ffd23f',
		'font-size': '20px',
		'min-width': '14px',
		'text-align': 'center',
	},
	rowDetail: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '13px',
		'line-height': 1.2,
		// In line with the name, over it, not the box.
		'padding-left': `${MARK.width + MARK_GAP}px`,
		opacity: 0.85,
		'white-space': 'nowrap',
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
	},
	section: {
		...OUTLINED_FLAT,
		'margin-top': '6px',
		'padding-left': '4px',
		'font-size': '16px',
	},
	/**
	 * The preview's window: whatever room's left once the rest has had its
	 * say, down to a least.
	 */
	window: {
		position: 'relative',
		flex: '1 1 0',
		'min-height': `${PREVIEW_LEAST + PREVIEW_BORDER}px`,
	},
	preview: {
		position: 'absolute',
		left: '352px',
		right: '24px',
		top: '44px',
		// To 532, as the runner select's sections: 540 less 8.
		height: '488px',
		display: 'flex',
		'flex-direction': 'column',
		overflow: 'hidden',
		'box-sizing': 'border-box',
		padding: '14px 16px 16px',
		gap: '8px',
		// Its ink outline, as the list's beside it, and no drop shadow behind.
		'box-shadow': '0 0 0 4px var(--ink)',
	},
	lock: {
		position: 'absolute',
		inset: 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		'justify-content': 'center',
		gap: '8px',
		// Nothing behind it: no preview of a course that's still locked.
		background: 'rgb(15, 31, 41)',
		border: '3px solid white',
		color: 'white',
		'font-size': '30px',
	},
	heading: {
		display: 'flex',
		'align-items': 'baseline',
		'justify-content': 'space-between',
		gap: '12px',
		'margin-top': '4px',
	},
	name: {
		color: '#ffd23f',
		'font-size': '32px',
		'line-height': 1,
		'white-space': 'nowrap',
		'text-shadow': '3px 3px 0 #b33a2a',
	},
	headingDetail: {
		display: 'flex',
		'align-items': 'center',
		gap: '6px',
		'font-size': '15px',
		opacity: 0.85,
		'white-space': 'nowrap',
	},
	/** Two lines' room, however short it is: the same for every course. */
	blurb: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '15px',
		'line-height': 1.3,
		'min-height': '2.6em',
		opacity: 0.85,
	},
	/**
	 * At the bottom of the panel, room for three, however many there are, so
	 * the preview's the same height for every course. Scrolling, rather than
	 * spilling out, should it ever not fit.
	 */
	scores: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '3px',
		position: 'relative',
		flex: 1,
		'min-height': 0,
		'overflow-y': 'auto',
	},
	scoresLabel: {
		'font-size': '12px',
		opacity: 0.6,
	},
	score: {
		display: 'flex',
		gap: '10px',
		'font-size': '15px',
	},
	scoreRunner: {
		flex: 1,
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
		'white-space': 'nowrap',
	},
	scorePoints: {
		color: '#ffd23f',
	},
	/** Over the first, empty, row. */
	noScores: {
		position: 'absolute',
		left: 0,
		top: '26px',
		'font-family': '"Cabin", sans-serif',
		'font-size': '14px',
		opacity: 0.7,
	},
	/** Run! Big enough for a thumb, and still: the yellow's enough to show it's what to press. */
	go: {
		position: 'absolute',
		right: '10px',
		bottom: '10px',
		padding: '6px 14px',
		background: '#ffd23f',
		color: 'var(--ink)',
		border: '3px solid var(--ink)',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
		'box-shadow': '2px 2px 0 #b33a2a',
	},
	lockedNote: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '14px',
		opacity: 0.85,
	},
} satisfies Record<string, JSX.CSSProperties>

/**
 * A course's own hat, for its collectables goal, made to fit in `size` px:
 * a shadow of it, till all of them are found.
 */
function GoalHat(props: { course: Course; done: boolean; size: number }) {
	const hat = () => courseHat(props.course)
	// Or something else in its place, where it's the special goal's picture.
	const instead = () => COLLECTABLES_ICON[props.course.id]
	return (
		<Show
			when={!instead()}
			fallback={
				<GoalIconArt
					icon={instead() as GoalIcon}
					done={props.done}
					size={props.size}
				/>
			}
		>
			<span
				style={{
					position: 'relative',
					display: 'inline-block',
					width: `${props.size}px`,
					height: `${props.size}px`,
					'flex-shrink': 0,
					filter: props.done ? undefined : 'brightness(0) opacity(0.35)',
				}}
			>
				<Show when={hat()}>
					{(on) => {
						const art = () => hatArt(on())
						const fit = () =>
							Math.min(1, props.size / Math.max(art().width, art().height))
						// In the middle of the box, whatever its size: shrinking it
						// doesn't shrink the room it takes up, so a hat wider than
						// the box would overflow it to the right, off the middle.
						return (
							<span
								style={{
									position: 'absolute',
									left: '50%',
									top: '50%',
									width: `${art().width}px`,
									height: `${art().height}px`,
									transform: `translate(-50%, -50%) scale(${fit()})`,
								}}
							>
								<HatPicture hat={on()} still />
							</span>
						)
					}}
				</Show>
			</span>
		</Show>
	)
}
