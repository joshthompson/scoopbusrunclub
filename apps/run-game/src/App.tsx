import { createSignal } from 'scoopjs'
import {
	Loading,
	Match,
	Switch,
	createEffect,
	lazy,
	onCleanup,
	onSettled,
	untrack,
} from 'solid-js'
import { COURSES } from './courses'
import type { Course } from './courses/types'
import { highScoreTests, medalTest, podiumTests, unlockTest } from './debug'
import type { Hat } from './game/hats'
import type { Minigame } from './minigames'
import { playMenu, playTune, unlockMusic } from './music/music'
import type { CustomRunner } from './runners/customRunners'
import { CLUB, type Playable } from './runners/playable'
import {
	lastRun,
	lastRunner,
	rememberRun,
	rememberRunner,
} from './saved/settings'
import { CharacterSelect } from './screens/CharacterSelect'
import { CollectablesScreen } from './screens/CollectablesScreen'
import { CourseSelect, type RunChoice } from './screens/CourseSelect'
import { CreditsScreen } from './screens/CreditsScreen'
import { type EndlessRun, Game, type Mode } from './screens/Game'
import { HighScoresScreen } from './screens/HighScoresScreen'
import { InstructionsScreen } from './screens/InstructionsScreen'
import { MultiPlayerScreen } from './screens/MultiPlayerScreen'
import { OptionsScreen } from './screens/OptionsScreen'
import { RunnerEditor } from './screens/RunnerEditor'
import { SoloMinigame } from './screens/SoloMinigame'
import { TestUnlock } from './screens/TestUnlock'
import { TitleScreen } from './screens/TitleScreen'
import { MenuBackdrop } from './ui/MenuBackdrop'
import { Stage } from './ui/Stage'

type MenuScreen =
	| 'title'
	| 'select'
	| 'highScores'
	| 'instructions'
	| 'options'
	| 'credits'
	| 'collectables'
	| 'multi'

type Screen =
	| { kind: MenuScreen }
	| { kind: 'edit'; runner?: CustomRunner }
	| { kind: 'courses'; runner: Playable }
	| {
			kind: 'play'
			runner: Playable
			course: Course
			mode: Mode
			/** Another go at it: no start screen this time. */
			restart?: boolean
	  }
	/** A minigame on your own, from Single Player: `again`, another go at it, so a new one. */
	| { kind: 'minigame'; runner: Playable; minigame: Minigame; again?: number }
	| { kind: 'party' }
	/** Joined to someone else's Room, from this computer: `code`, if it came with one. */
	| { kind: 'join'; code?: string }
	/** A Podium to try out, from the console: the `test`th (see `testPodium()`). */
	| { kind: 'testPodium'; test: number }
	/** New runners to show off, from the console (see `testUnlock()`). */
	| { kind: 'testUnlock'; runners: Playable[] }

type Play = Extract<Screen, { kind: 'play' }>

/** Multi Player, in a chunk of its own: trystero and all only load if it's picked. */
const Party = lazy(() => import('./multiplayer/Party'))
/** And joining someone else's, from a computer. */
const Joined = lazy(() => import('./multiplayer/Joined'))
/** A Podium to try out, from the console: with Multi Player's chunk. */
const TestPodium = lazy(() => import('./multiplayer/TestPodium'))

export function App(props: {
	/** Opened from a Room's link on a computer: joining it, with its code. */
	join?: string
}) {
	const [screen, setScreen] = createSignal<Screen>(
		props.join === undefined
			? { kind: 'title' }
			: { kind: 'join', code: props.join },
	)
	/** Whoever was picked last, so coming back to the list starts on them. */
	const [selectedId, setSelectedId] = createSignal<string | undefined>(
		lastRunner(),
	)
	/** And whichever run, Endless to begin with. */
	const [runChoice, setRunChoice] = createSignal<RunChoice>(
		(lastRun() as RunChoice | undefined) ?? 'endless',
	)
	/** Where the title menu was left, so coming back to it starts there. */
	const [titleItem, setTitleItem] = createSignal(0)
	const go = (kind: MenuScreen) => () => setScreen({ kind })
	// `testPodium()` in the console: straight to one.
	createEffect(podiumTests, (test) => {
		if (test) setScreen({ kind: 'testPodium', test })
	})
	// `testHighScores()`: straight to the High scores, made up.
	createEffect(highScoreTests, (tests) => {
		if (tests) setScreen({ kind: 'highScores' })
	})
	// `testUnlock()`: straight to new runners shown off, over the menus.
	createEffect(unlockTest, (test) => {
		if (test) setScreen({ kind: 'testUnlock', runners: test.runners })
	})
	// `testMedal()`: straight into a course (in Endless, near the end of a
	// run), to its finish, as whoever was last picked.
	createEffect(medalTest, (test) => {
		if (!test) return
		const runner = CLUB.find((r) => r.id === selectedId()) ?? CLUB[0]
		setScreen({
			kind: 'play',
			runner,
			course: test.course,
			restart: true,
			mode: test.endless
				? {
						kind: 'endless',
						cleared: test.endless.cleared,
						startScore: 0,
						run: { courses: [], unlocked: [] },
						runId: 'test-medal',
					}
				: { kind: 'practice' },
		})
	})

	// The music: a course's tune while it's run, and in the menus, the menus'
	// own till a course has been run, then whatever was last on. Multi
	// Player picks its own.
	createEffect(screen, (now) => {
		if (now.kind === 'play') playTune(now.course.id)
		else if (now.kind === 'minigame') playTune(now.minigame.tune)
		else if (now.kind !== 'party' && now.kind !== 'join') playMenu()
	})
	// It can only start once something's been pressed or tapped.
	onSettled(() => {
		const unlock = () => unlockMusic()
		window.addEventListener('keydown', unlock)
		window.addEventListener('pointerdown', unlock)
		return () => {
			window.removeEventListener('keydown', unlock)
			window.removeEventListener('pointerdown', unlock)
		}
	})

	/** Endless from the first course, with nothing yet. */
	const endless = (runner: Playable): Play => ({
		kind: 'play',
		runner,
		course: COURSES[0],
		mode: {
			kind: 'endless',
			cleared: 0,
			startScore: 0,
			run: { courses: [], unlocked: [] },
			runId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
		},
	})
	/**
	 * The next course: practising, the next to practise; in Endless, the
	 * next along, straight into its countdown, the run carried on. Never
	 * past the last: there, the run's over.
	 */
	const next = (
		was: Play,
		score: number,
		hat?: Hat,
		run?: EndlessRun,
	): Play => {
		const play = { ...was, restart: false }
		// Practising: the next course along, to practise.
		if (play.mode.kind !== 'endless') {
			const index = COURSES.findIndex((course) => course.id === play.course.id)
			const course = COURSES[index + 1] ?? play.course
			rememberRun(course.id)
			return { ...play, course }
		}
		const cleared = play.mode.cleared + 1
		return {
			...play,
			course: COURSES[Math.min(cleared, COURSES.length - 1)],
			// Gone dark, and straight on into it.
			restart: true,
			// Whatever they've got on their head, still on it.
			mode: {
				...play.mode,
				cleared,
				startScore: score,
				hat,
				run: run ?? play.mode.run,
			},
		}
	}
	/** The same again, as a new object so the game's rebuilt: Endless from the start. */
	const retry = (play: Play): Play => ({
		...(play.mode.kind === 'endless' ? endless(play.runner) : play),
		restart: true,
	})

	return (
		<Switch>
			{/*
			 * The menus share one stage and one scene behind them, which keeps
			 * running from screen to screen rather than starting over each time.
			 */}
			<Match when={screen().kind === 'party'}>
				<Loading>
					<Party onLeave={go('title')} />
				</Loading>
			</Match>
			<Match
				when={screen().kind === 'testPodium' && (screen() as { test: number })}
				keyed
			>
				<Stage>
					<Loading>
						<TestPodium onLeave={go('title')} />
					</Loading>
				</Stage>
			</Match>
			<Match when={screen().kind === 'join' && screen()}>
				{(join) => (
					<Loading>
						<Joined
							code={(join() as { code?: string }).code}
							onLeave={go('multi')}
						/>
					</Loading>
				)}
			</Match>
			{/* Keyed: another go is a whole new game. */}
			<Match when={screen().kind === 'minigame' && screen()} keyed>
				{(now) => {
					const solo = now as Extract<Screen, { kind: 'minigame' }>
					return (
						<SoloMinigame
							minigame={solo.minigame}
							runner={solo.runner}
							onAgain={() =>
								setScreen({ ...solo, again: (solo.again ?? 0) + 1 })
							}
							onBack={() => setScreen({ kind: 'courses', runner: solo.runner })}
							onMenu={go('title')}
						/>
					)
				}}
			</Match>
			<Match when={screen().kind !== 'play'}>
				<Stage>
					<MenuBackdrop />
					<Switch>
						<Match when={screen().kind === 'title'}>
							<TitleScreen
								onSinglePlayer={go('select')}
								onMultiPlayer={go('multi')}
								onHighScores={go('highScores')}
								onInstructions={go('instructions')}
								onOptions={go('options')}
								onCollectables={go('collectables')}
								onCredits={go('credits')}
								initial={titleItem()}
								onChange={setTitleItem}
							/>
						</Match>
						<Match when={screen().kind === 'select'}>
							<CharacterSelect
								selectedId={selectedId()}
								onSelect={setSelectedId}
								onPick={(runner) => {
									rememberRunner(runner.id)
									setScreen({ kind: 'courses', runner })
								}}
								onEdit={(runner) => setScreen({ kind: 'edit', runner })}
								onBack={go('title')}
							/>
						</Match>
						<Match when={screen().kind === 'courses' && screen()}>
							{(courses) => (
								<CourseSelect
									runner={(courses() as { runner: Playable }).runner}
									selected={runChoice()}
									onSelect={setRunChoice}
									onEndless={() => {
										rememberRun('endless')
										setScreen(
											endless((courses() as { runner: Playable }).runner),
										)
									}}
									onPractice={(course) => {
										rememberRun(course.id)
										setScreen({
											kind: 'play',
											runner: (courses() as { runner: Playable }).runner,
											course,
											mode: { kind: 'practice' },
										})
									}}
									onMinigame={(minigame) => {
										rememberRun(`minigame:${minigame.id}`)
										setScreen({
											kind: 'minigame',
											runner: (courses() as { runner: Playable }).runner,
											minigame,
										})
									}}
									onBack={go('select')}
								/>
							)}
						</Match>
						<Match when={screen().kind === 'multi'}>
							<MultiPlayerScreen
								onHost={() => setScreen({ kind: 'party' })}
								onJoin={() => setScreen({ kind: 'join' })}
								onBack={go('title')}
							/>
						</Match>
						<Match when={screen().kind === 'highScores'}>
							<HighScoresScreen onBack={go('title')} />
						</Match>
						<Match when={screen().kind === 'instructions'}>
							<InstructionsScreen onBack={go('title')} />
						</Match>
						<Match when={screen().kind === 'options'}>
							<OptionsScreen onBack={go('title')} />
						</Match>
						<Match when={screen().kind === 'credits'}>
							<CreditsScreen onBack={go('title')} />
						</Match>
						{/* Keyed: another `testUnlock()` starts over. */}
						<Match
							when={
								screen().kind === 'testUnlock' &&
								(screen() as Extract<Screen, { kind: 'testUnlock' }>)
							}
							keyed
						>
							{(test) => (
								<TestUnlock runners={test.runners} onLeave={go('title')} />
							)}
						</Match>
						<Match when={screen().kind === 'collectables'}>
							<CollectablesScreen onBack={go('title')} />
						</Match>
						<Match when={screen().kind === 'edit' && screen()}>
							{(edit) => (
								<RunnerEditor
									runner={(edit() as { runner?: CustomRunner }).runner}
									onSave={(runner) => {
										setSelectedId(`custom:${runner.id}`)
										setScreen({ kind: 'select' })
									}}
									onCancel={go('select')}
									onDelete={() => {
										setSelectedId(undefined)
										setScreen({ kind: 'select' })
									}}
								/>
							)}
						</Match>
					</Switch>
				</Stage>
			</Match>
			{/* Keyed: a new course, or another go, is a whole new game. */}
			<Match when={screen().kind === 'play' && (screen() as Play)} keyed>
				{(play) => (
					<Game
						course={play.course}
						runner={play.runner}
						mode={play.mode}
						onNext={(score, hat, run) => setScreen(next(play, score, hat, run))}
						onRetry={() => setScreen(retry(play))}
						onQuit={go('select')}
						onCourses={() =>
							setScreen({ kind: 'courses', runner: play.runner })
						}
						onMenu={go('title')}
						restart={play.restart}
					/>
				)}
			</Match>
		</Switch>
	)
}
