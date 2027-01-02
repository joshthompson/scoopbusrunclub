import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, createEffect, onCleanup } from 'solid-js'
import { completionUnlocks } from '../game/completion'
import { type Medal as MedalKind, placeMedal } from '../game/medals'
import type { World } from '../game/world'
import {
	type Action,
	type Controls,
	anyControls,
	setTouch,
	touchScreen,
} from '../input'
import { type Minigame, botsFor } from '../minigames'
import { IDLE } from '../minigames/types'
import { minigameUnlocks, playedUnlocks } from '../minigames/unlocks'
import { Medal, ordinal } from '../multiplayer/Medal'
import {
	type Board,
	BoardView,
	boardOf,
	flashClock,
} from '../multiplayer/MinigameBoard'
import { Round } from '../multiplayer/Round'
import { unlockable } from '../runners/bonus'
import { CLUB, type Playable } from '../runners/playable'
import { award, minigameMedalId } from '../saved/medals'
import { soloBots } from '../saved/settings'
import { play } from '../sfx'
import { OUTLINED, Panel } from '../ui/Menu'
import { onHover } from '../ui/hover'
import { SUMMARY_MOVES, TouchControls } from './Game'
import { UnlockReveal } from './UnlockReveal'

/** The four actions, for letting go of them all on the way out. */
const ACTIONS: Action[] = ['left', 'right', 'up', 'down']

/** The players' colours, as a Room gives them: you first, then the bots. */
const COLOURS = [
	'#e8423f',
	'#3f7fe8',
	'#f2c230',
	'#3fb950',
	'#a35de8',
	'#f28c28',
	'#ef6fb4',
	'#2fc6c0',
]

/**
 * A minigame from Single Player: just as it's played in a Room, by you,
 * with the keyboard (or the buttons, on a touch screen), against bots
 * (see `botsFor`), each another of the club at random. Over, where you
 * came and how you did (how long it took, or how long you lasted), and
 * another go, or back to choose another.
 */
export function SoloMinigame(props: {
	minigame: Minigame
	runner: Playable
	onAgain: () => void
	onBack: () => void
	onMenu: () => void
}) {
	let world: World | undefined
	/** The world, once it's made, for what's drawn over it to follow. */
	const [made, setMade] = createSignal<World>()
	/** How it went, once it's over: where you came, and what it says of you. */
	const [result, setResult] = createSignal<{
		place: string
		said: string
		/** Its leaderboard, as it ended. */
		board?: Board
		/** The medal it won, if any. */
		medal?: MedalKind
		/** Whether that medal's your best yet at it. */
		isBest?: boolean
	}>()
	/** Whether it's paused: the pause menu's up. */
	const [paused, setPaused] = createSignal(false)
	/**
	 * Runners it's just unlocked (see `minigames/unlocks.ts`), each shown
	 * off on its own screen, one at a time, before the result, as at the
	 * end of a course; and how many of them have been.
	 */
	const [newRunners, setNewRunners] = createSignal<Playable[]>([])
	const [revealed, setRevealed] = createSignal(0)
	const unlock = () => {
		const runners = result() ? newRunners() : []
		const runner = runners[revealed()]
		return runner
			? { runner, number: revealed() + 1, count: runners.length }
			: undefined
	}
	/**
	 * When the card now up appeared: Enter or Space for the next (or the
	 * result), but not for its first 800 ms, so a jump still held as the
	 * game ends doesn't skip it unseen. Not Esc: that's the pause menu's.
	 */
	let revealShownAt = 0
	createEffect(unlock, (shown) => {
		if (shown) revealShownAt = performance.now()
	})
	const nextUnlock = () => {
		play('select')
		setRevealed((n) => n + 1)
	}
	const onRevealKey = (event: KeyboardEvent) => {
		if (
			unlock() &&
			!event.repeat &&
			performance.now() - revealShownAt > 800 &&
			(event.key === 'Enter' || event.key === ' ')
		) {
			event.preventDefault()
			event.stopImmediatePropagation()
			nextUnlock()
		}
	}
	window.addEventListener('keydown', onRevealKey, true)
	onCleanup(() => window.removeEventListener('keydown', onRevealKey, true))
	/** The bots: the club, but you, at random. */
	const bots = [...CLUB]
		.filter((runner) => runner.id !== props.runner.id)
		.sort(() => Math.random() - 0.5)
		.slice(0, botsFor(props.minigame, soloBots()))
	/** A bot's controls: the minigame's own bot, playing it as them. */
	const botControls = (id: string) => (): Controls => {
		const racer = world?.racers.find((r) => r.id === id)
		return racer && world?.minigame ? world.minigame.bot(racer) : IDLE
	}
	// Nothing left held, from the buttons, for whatever's next.
	onCleanup(() => {
		for (const action of ACTIONS) setTouch(action, false)
	})
	/**
	 * Over the Round: the buttons, an unlock, the result. Made once, here:
	 * in `solo`'s object it'd be made again at every read of `props.solo`
	 * (the leaderboard reads it as the game goes), each copy's buttons
	 * letting go of whatever they held as it's thrown away. A held jump on
	 * a phone came out a hop.
	 */
	const over = (
		<>
			{/* Only while it's played: not under the result or the pause menu. */}
			<Show when={!result() && !paused()}>
				<TouchControls
					inLaneOrder={props.minigame.id === 'lollapascoopza'}
					// Only the buttons the game has for you just now: Lollapascoopza's two arrows, on Easy.
					only={() => {
						const w = made()
						const you = w?.racers.find((r) => r.id === 'solo')
						w?.ticks()
						return you && w?.minigame?.buttons?.(you)
					}}
				/>
			</Show>
			<Show when={unlock()}>
				{(shown) => (
					<UnlockReveal
						runner={shown().runner}
						number={shown().number}
						count={shown().count}
						onContinue={nextUnlock}
					/>
				)}
			</Show>
			<Show when={!unlock() && result()}>
				{(said) => (
					<Result
						place={said().place}
						result={said().said}
						board={said().board}
						medal={said().medal}
						isBest={said().isBest}
						onAgain={props.onAgain}
						onBack={props.onBack}
						onMenu={props.onMenu}
					/>
				)}
			</Show>
		</>
	)
	return (
		<Round
			course={props.minigame.course}
			minigame={props.minigame}
			number={1}
			racers={[
				{
					id: 'solo',
					runner: props.runner,
					controls: anyControls,
					colour: COLOURS[0],
					number: 1,
				},
				...bots.map((runner, i) => ({
					id: `bot-${i}`,
					runner,
					controls: botControls(`bot-${i}`),
					colour: COLOURS[i + 1],
					number: i + 2,
					bot: true,
				})),
			]}
			starter={{
				number: 1,
				colour: '#e8423f',
				name: props.runner.name,
				controls: anyControls,
			}}
			onWorld={(next) => {
				world = next
				setMade(next)
			}}
			onPause={setPaused}
			onOver={(order) => {
				const at = order.findIndex((r) => r.id === 'solo')
				const you = order[at]
				const game = world?.minigame
				// Its own say in where you came: places can be shared.
				const place = you && game?.placeOf?.(you)
				// A team game: won or lost, with the rest of the team.
				const shared = game?.teams ? place : undefined
				// Its medal, for where you came, kept if it's your best yet.
				const medal =
					shared !== undefined
						? placeMedal(shared, 2)
						: at >= 0
							? placeMedal(place ?? at + 1, order.length)
							: undefined
				const isBest = medal
					? award(minigameMedalId(props.minigame.id), medal)
					: false
				// No name over it: you know what you just played.
				const board =
					world && game
						? boardOf(world, game, undefined, undefined, 'solo')
						: undefined
				const teams = board?.teams
				// Anyone it's unlocked, to show off before the result.
				// And played to the end: every minigame played, the Game Master;
				// and, with its medal, everything got, Stick Guy.
				setNewRunners(
					[
						...(world
							? minigameUnlocks(world, props.minigame.id, bots.length, 'solo')
							: []),
						...playedUnlocks(props.minigame.id),
						// Its medal, gold: maybe the last there was to get.
						...completionUnlocks(),
					]
						.map(unlockable)
						.filter((runner): runner is Playable => !!runner),
				)
				setRevealed(0)
				// Everyone first: a draw, though it counts as a win.
				const drew =
					shared !== undefined &&
					order.every((racer) => game?.placeOf?.(racer) === 1)
				setResult({
					place: drew
						? 'A draw'
						: shared !== undefined
							? shared === 1
								? 'You won!'
								: 'You lost'
							: (place ?? at + 1) === 1
								? 'You won!'
								: `${ordinal(place ?? at + 1)} of ${order.length}`,
					// A team game's note is only its score ("Lost 0-8"): the board has it.
					said:
						you && game && !teams ? (game.timeNote(you) ?? game.note(you)) : '',
					board,
					medal,
					isBest,
				})
			}}
			onLobby={props.onBack}
			onEnd={props.onMenu}
			solo={{
				restart: props.onAgain,
				menu: [
					{ label: 'Choose another', choose: props.onBack },
					{ label: 'Main menu', choose: props.onMenu },
				],
				over,
			}}
		/>
	)
}

/**
 * How it went, over the game, top to bottom: where you came and what it
 * says of you, its leaderboard as it ended, bigger than in the corner, and
 * what's next: the arrows or WASD between them, Enter for the picked one,
 * Esc to choose another.
 */
function Result(props: {
	place: string
	result: string
	board?: Board
	medal?: MedalKind
	isBest?: boolean
	onAgain: () => void
	onBack: () => void
	onMenu: () => void
}) {
	const [picked, setPicked] = createSignal(0)
	const yellow = flashClock()
	const buttons = [
		{
			label: 'Play again',
			choose: () => {
				play('select')
				props.onAgain()
			},
		},
		{
			label: 'Choose another',
			choose: () => {
				play('back')
				props.onBack()
			},
		},
		{
			label: 'Main menu',
			choose: () => {
				play('back')
				props.onMenu()
			},
		},
	]
	const onKey = (event: KeyboardEvent) => {
		const move =
			SUMMARY_MOVES[event.key] ?? SUMMARY_MOVES[event.key.toLowerCase()]
		if (move) {
			event.preventDefault()
			const next = Math.max(0, Math.min(buttons.length - 1, picked() + move))
			if (next !== picked()) {
				play('move')
				setPicked(next)
			}
		}
		if (event.key === 'Enter') buttons[picked()].choose()
		if (event.key === 'Escape') buttons[1].choose()
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))
	return (
		<div style={styles.shade}>
			<Panel style={styles.panel}>
				<div style={styles.columns}>
					<div style={styles.how}>
						<div style={styles.title}>
							<Show when={props.medal}>
								{(medal) => <Medal place={MEDAL_PLACE[medal()]} size={3} />}
							</Show>
							<div style={styles.result}>{props.place}</div>
						</div>
						<Show when={props.result}>
							<div style={styles.said}>{props.result}</div>
						</Show>
						<Show when={props.isBest}>
							<div style={styles.best}>New best!</div>
						</Show>
					</div>
					<Show when={props.board}>
						{(board) => (
							<BoardView
								board={board()}
								yellow={yellow()}
								across
								style={styles.board}
							/>
						)}
					</Show>
				</div>
				<div style={styles.buttons}>
					<For each={buttons}>
						{(button, i) => (
							<button
								type="button"
								style={{
									...styles.button,
									...(touchScreen()
										? { padding: '12px 20px', 'font-size': '22px' }
										: {}),
									...(i() === picked()
										? { background: '#ffd23f', color: 'var(--ink)' }
										: {}),
								}}
								onMouseEnter={onHover(() => setPicked(i()))}
								onClick={button.choose}
							>
								{button.label}
								{i() === picked() && !touchScreen() ? ' ↵' : ''}
							</button>
						)}
					</For>
				</div>
			</Panel>
		</div>
	)
}

/** Which of the Medals each is drawn as. */
const MEDAL_PLACE = { gold: 1, silver: 2, bronze: 3 } as const

const styles = {
	shade: {
		position: 'absolute',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		background: 'var(--overlay-black-50)',
		'z-index': 5,
	},
	panel: {
		'align-items': 'center',
		gap: '14px',
		padding: '22px 30px',
		'min-width': '360px',
	},
	/** Where you came over the leaderboard, as a title over its table. */
	columns: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '16px',
		'align-items': 'center',
	},
	how: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '14px',
		'min-width': '220px',
	},
	/** The leaderboard, set in the panel: no frame of its own over the panel's. */
	board: {
		background: 'rgba(255, 255, 255, 0.06)',
		border: '2px solid rgba(255, 255, 255, 0.25)',
		'box-shadow': 'none',
	},
	/** Where you came, the medal it won beside it. */
	title: { display: 'flex', 'align-items': 'center', gap: '12px' },
	result: { ...OUTLINED, color: '#ffd23f', 'font-size': '40px' },
	said: { 'font-size': '20px' },
	best: { 'font-size': '20px', color: '#ffd23f' },
	buttons: {
		display: 'flex',
		'flex-wrap': 'wrap',
		'justify-content': 'center',
		gap: '12px',
		'margin-top': '6px',
	},
	button: {
		padding: '6px 14px',
		background: 'rgba(15, 31, 41, 0.9)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
	},
} satisfies Record<string, JSX.CSSProperties>
