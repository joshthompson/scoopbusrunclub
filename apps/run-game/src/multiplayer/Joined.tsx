import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import {
	Loading,
	Match,
	Show,
	Switch,
	createEffect,
	createMemo,
	createStore,
	onCleanup,
	onSettled,
	untrack,
} from 'solid-js'
import { COURSES } from '../courses'
import { VIEW_HEIGHT, VIEW_WIDTH } from '../game/constants'
import { NOTHING_HELD, actionOfKey, anyControls } from '../input'
import { MINIGAMES } from '../minigames'
import { playMenu, playTune } from '../music/music'
import type { Playable } from '../runners/playable'
import { lastRunner } from '../saved/settings'
import { PauseMenu, SOUND_ITEMS, VOICE_ITEM } from '../screens/PauseMenu'
import { play } from '../sfx'
import { Goals } from '../ui/Goals'
import { Key } from '../ui/Key'
import { OUTLINED, OUTLINED_FLAT, Panel } from '../ui/Menu'
import { MenuBackdrop } from '../ui/MenuBackdrop'
import { RaceStartOverlay, type createRaceStart } from '../ui/RaceStart'
import { Stage } from '../ui/Stage'
import { CoursePick } from './CoursePick'
import {
	LobbyView,
	SIDE_PANEL,
	nextGameMode,
	nextMode,
	nextRoundKind,
	nextTeamPlay,
} from './Lobby'
import Mirror from './Mirror'
import { typing } from './NameDialog'
import { Podium } from './Podium'
import { Results } from './Results'
import {
	isPicked,
	joinAfresh,
	joinAsGuest,
	joinedCharacters,
	joiningMessage,
	lastMode,
	rememberMode,
	savePlayerName,
	savedPlayerName,
	showRoomInAddress,
} from './guest'
import {
	CODE_LENGTH,
	type PadMode,
	type PadView,
	REACTIONS,
	type Reaction,
	cleanCode,
} from './protocol'
import { LiveReactionsLayer, ReactionBar } from './reactions'
import type { Seat } from './room'
import { roomModeInfo } from './roomModes'
import { statusText } from './status'

/**
 * A start card held up for good: here, the Round's only ever waiting on its
 * Starter, at the big screen, to say go; it goes when the big screen says.
 */
const WAITING: ReturnType<typeof createRaceStart> = {
	stage: () => 'waiting',
	progress: () => 1,
	holding: () => true,
	go: () => {},
}
/**
 * Multi Player, joined from a computer: the Room shown just as its Host
 * shows it, but for how to join. Its lobby, with this computer's own
 * Player picked and readied with the keyboard, like a Local Player's; each
 * Round, the race itself, played with the keyboard; the Standings between
 * them; and the Podium. Or, watching the big screen, the keyboard's just
 * their controls. Phones join on their own pages instead (see `Pad`).
 */

/** How this computer played last time, under this, to start on next time. */
const MODE_KEY = 'screen-mode'

/** The keys, for saying so. */
const KEYS_HINT = '← → to run · ↑, W or space to jump · ↓ to duck'

export default function Joined(props: {
	/** A Room Code to join straight away: from a Room's link. */
	code?: string
	onLeave: () => void
}) {
	const given = cleanCode(props.code ?? '')
	const [code, setCode] = createSignal(
		given.length === CODE_LENGTH ? given : '',
	)
	createEffect(code, (code) => {
		if (!code) playMenu()
	})
	// In its address, so reloading goes straight back into the Room; out of
	// it, back to the game's menus, once they've left.
	createEffect(
		() => code() || undefined,
		(code) => showRoomInAddress(code),
	)
	onCleanup(() => showRoomInAddress(undefined))
	return (
		<Show
			when={code()}
			keyed
			fallback={
				<Stage>
					<MenuBackdrop />
					<CodeEntry onCode={setCode} onBack={props.onLeave} />
				</Stage>
			}
		>
			{(joined) => (
				<InRoom
					code={joined}
					onLeave={props.onLeave}
					onAnother={() => setCode('')}
					// From scratch, as a new page: the same seat, by this computer.
					onRejoin={() => joinAfresh(joined)}
				/>
			)}
		</Show>
	)
}

/** Typing in the Room Code from the big screen. */
function CodeEntry(props: {
	onCode: (code: string) => void
	onBack: () => void
}) {
	const [typed, setTyped] = createSignal('')
	/** A short code entered: the box shakes, for why nothing happened. */
	const [shaking, setShaking] = createSignal(false)
	/** Why it didn't work, in words: a short code entered, or a key it won't take. */
	const [note, setNote] = createSignal(false)
	let box: HTMLInputElement | undefined
	onSettled(() => {
		box?.focus()
	})
	const join = () => {
		if (typed().length !== CODE_LENGTH) {
			play('back')
			setNote(true)
			setShaking(true)
			setTimeout(() => setShaking(false), 300)
			// Clicking Join takes the typing away: give it back, to finish the code.
			box?.focus()
			return
		}
		play('select')
		props.onCode(typed())
	}
	const back = () => {
		play('back')
		props.onBack()
	}
	const onKey = (event: KeyboardEvent) => {
		if (event.key === 'Escape') back()
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))
	return (
		<div style={styles.centre}>
			<div style={styles.title}>Join Game</div>
			<Panel style={styles.codePanel}>
				<div style={styles.panelText}>
					{`Type the ${CODE_LENGTH}-letter Room Code from the big screen`}
				</div>
				<input
					ref={box}
					class="code-box"
					placeholder={'·'.repeat(CODE_LENGTH)}
					style={{
						...styles.codeInput,
						...(shaking() ? { animation: 'shake 0.3s' } : {}),
					}}
					value={typed()}
					autocomplete="off"
					spellcheck="false"
					onInput={(event) => {
						// Written back, so a key it won't take never shows (or fills the box).
						const raw = event.currentTarget.value
						const clean = cleanCode(raw)
						event.currentTarget.value = clean
						setTyped(clean)
						if (clean.length === CODE_LENGTH) setNote(false)
						else if (raw.length > clean.length) setNote(true)
					}}
					onKeyDown={(event) => {
						if (event.key === 'Enter') join()
					}}
				/>
				<div
					style={{
						...styles.panelWarn,
						visibility: note() ? 'visible' : 'hidden',
					}}
				>
					{`Room Codes are ${CODE_LENGTH} letters, never I, L or O`}
				</div>
				<button
					type="button"
					style={{
						...styles.button,
						...(typed().length === CODE_LENGTH ? styles.on : styles.off),
					}}
					aria-disabled={typed().length !== CODE_LENGTH ? 'true' : 'false'}
					onClick={join}
				>
					Join ↵
				</button>
				<div style={styles.panelHint}>
					On a phone? Scan the QR code on the big screen instead.
				</div>
			</Panel>
			<button type="button" style={styles.button} onClick={back}>
				← Back
			</button>
		</div>
	)
}

function InRoom(props: {
	code: string
	onLeave: () => void
	onAnother: () => void
	/** Lost touch with the Room: trying again, from scratch. */
	onRejoin: () => void
}) {
	const [mode, setMode] = createSignal<PadMode>(lastMode(MODE_KEY, 'remote'))
	/**
	 * The menu, over the race. The race goes on: it's the Host's to pause.
	 * Only ever open while the race is shown here, so the keys aren't kept
	 * from the race by a menu that isn't there.
	 */
	const [menuWanted, setMenu] = createSignal(false)
	const menu = () => menuWanted() && !!racingHere()
	const link = joinAsGuest({
		code: props.code,
		mode,
		screen: true,
		// What this computer's Player goes by, saved, as a phone's is.
		name: savedPlayerName,
		// Nothing, with the menu open or typing a name.
		held: () => (menu() || typing() ? NOTHING_HELD : anyControls()),
	})
	const { view, gone, ended, reconnecting, start, feed, send } = link
	/** Still not found after a while: the words say so, before it gives up. */
	const [slow, setSlow] = createSignal(false)
	const slowTimer = setTimeout(() => setSlow(true), 8000)
	onCleanup(() => clearTimeout(slowTimer))
	const joining = () => joiningMessage(props.code, link, slow())
	const tryAgain = () => {
		play('select')
		props.onRejoin()
	}
	const room = () => view()?.room
	/**
	 * Everyone in the Room, the same objects from one view to the next, so
	 * their cards and rows aren't drawn afresh each time it's sent. A derived
	 * store, not one set from an effect: up to date before any effect reads it.
	 */
	const [seats] = createStore<Seat[]>(() => room()?.seats, [], { key: 'id' })
	/** Team Mode's bots, as the Host has them: playing, and benched with points to their name. */
	const bots = () => room()?.bots ?? []
	/** Everyone for the Standings: the Players, and the bots. */
	const standing = () => [...seats, ...bots()]
	const me = (): Seat | undefined => {
		const v = view()
		return v ? seats[v.number - 1] : undefined
	}
	const stage = () => view()?.stage
	/** The Round, shown here: on now, raced on this screen, and caught up with. */
	const racingHere = () =>
		!gone() && !ended() && stage() === 'round' && mode() === 'remote' && start()

	/**
	 * Watching the Round and not in it: joined while it was on, or out of it
	 * while others race on. Reactions to send up the big screen.
	 */
	const spectating = () => !!view()?.canReact
	const react = (reaction: Reaction) => send({ type: 'react', reaction })

	const switchMode = (next: PadMode) => {
		if (next === mode()) return
		play('select')
		rememberMode(MODE_KEY, next)
		setMenu(false)
		setMode(next)
		link.switchMode(next)
	}
	const leave = () => {
		play('back')
		link.leave()
		props.onLeave()
	}

	// The course's tune through its Round and its results, as at the Host;
	// the menus' otherwise.
	const tune = createMemo(() => {
		const v = view()
		if (v?.stage !== 'round' && v?.stage !== 'results') return 'menu'
		const game = MINIGAMES.find((m) => m.name === v.minigame)
		if (game) return game.tune
		return COURSES.find((c) => c.name === v.course)?.id ?? 'menu'
	})
	createEffect(tune, (tune) => {
		if (tune === 'menu') playMenu()
		else playTune(tune)
	})
	/** Over its name on its start card: "Round 2 of 5 · Minigame", say. */
	const roundKicker = () => {
		const v = view()
		if (!v) return undefined
		return `Round ${v.round}${v.rounds ? ` of ${v.rounds}` : ''}${v.minigame ? ' · Minigame' : ''}`
	}
	/** Voice, in the menus, in a minigame with any said out loud (Scoop Slam's commentators): this phone's own, as its sound is. */
	const voiceItems = () => {
		const v = view()
		const game = MINIGAMES.find((m) => m.name === v?.minigame)
		return v?.stage === 'round' && game?.voiced ? [VOICE_ITEM] : []
	}
	createEffect(stage, (stage) => {
		if (stage !== 'round') setMenu(false)
	})
	/**
	 * The Starter's pause menu, as the big screen has it: the Room paused,
	 * from here, with Esc or P, and the menu over it till it carries on.
	 */
	const starterMenu = () =>
		!!racingHere() && !!view()?.isStarter && !!view()?.paused
	/** Whether the Starter can pause the Round from here: in it and under way. */
	const canPause = () => {
		const v = view()
		return !!v?.isStarter && v.status !== 'waiting' && !v.waitingForStarter
	}
	const pauseRoom = (paused: boolean) => {
		play(paused ? 'select' : 'back')
		send({ type: 'pause', paused })
	}

	/** Their own runners first, then the club: who they can be. */
	const taken = () => view()?.taken ?? []
	const free = (runner: Playable) => !taken().includes(runner.id)
	/** Who they last asked to be, which the Host may not have said yet. */
	let asked: string | undefined
	const pick = (runner: Playable) => {
		asked = runner.id
		send({ type: 'pick', character: runner.id, custom: runner.custom })
	}
	// Straight in as someone: who they last ran as, if they're free, or the
	// first who is. Changed with left and right, like a Local Player.
	createEffect(
		() => {
			const v = view()
			if (!v || v.full || v.character) return undefined
			const all = joinedCharacters(view())
			return all.find((c) => c.id === lastRunner() && free(c)) ?? all.find(free)
		},
		(runner) => {
			if (runner && runner.id !== asked) pick(runner)
		},
	)
	const cycle = (by: number) => {
		const current = asked ?? view()?.character
		const all = joinedCharacters(view())
		const at = Math.max(
			0,
			all.findIndex((c) => isPicked(c, current)),
		)
		for (let i = 1; i <= all.length; i++) {
			const next = all[(((at + by * i) % all.length) + all.length) % all.length]
			if (!free(next)) continue
			if (!isPicked(next, current)) {
				play('move')
				pick(next)
			}
			return
		}
	}
	const toggleReady = () => {
		const seat = me()
		if (!seat?.character) return
		play(seat.ready ? 'back' : 'select')
		send({ type: 'ready', ready: !seat.ready })
	}
	const startIt = () => {
		play(room()?.canStart ? 'select' : 'back')
		send({ type: 'start' })
	}

	// The keys, as a Local Player's at the Host: left and right to pick,
	// jump to be ready (or, the Starter, to start it), duck to change your
	// mind (or stop it starting). M for how far, G for Scoop or Baby Mode,
	// Esc to leave.
	const onKey = (event: KeyboardEvent) => {
		// Typing a name: its letters aren't the game's keys.
		if (event.repeat || typing()) return
		const v = view()
		if (!v || gone() || ended() || v.full) {
			if (event.key === 'Escape') leave()
			// Not joined: Enter tries again (a button that's focused says itself).
			const onButton = document.activeElement instanceof HTMLButtonElement
			if (event.key === 'Enter' && !v && joining().failed && !onButton)
				tryAgain()
			return
		}
		// 1 to 4: a reaction, watching the Round, or between Rounds.
		const reaction = REACTIONS[Number(event.key) - 1]
		if (reaction && spectating()) react(reaction)
		if (v.stage === 'round') {
			const key = event.key
			if (racingHere() && (key === 'Escape' || key === 'p' || key === 'P')) {
				if (starterMenu()) pauseRoom(false)
				else if (canPause() && !menu()) pauseRoom(true)
				else setMenu(!menu())
			}
			return
		}
		if (v.stage !== 'lobby' && v.stage !== 'starting') return
		if (event.key === 'Escape') {
			// Counting down, started from here: stopped, not the Room left.
			if (v.stage === 'starting' && v.isStarter) {
				play('back')
				return send({ type: 'cancel' })
			}
			return leave()
		}
		const seat = me()
		if (!seat) return
		const starting = v.stage === 'starting'
		if ((event.key === 'm' || event.key === 'M') && v.isStarter && !starting) {
			play('move')
			send({ type: 'roomMode', mode: nextMode(v.roomMode) })
		}
		// Not for minigames, which aren't raced.
		if (
			(event.key === 'g' || event.key === 'G') &&
			v.isStarter &&
			!starting &&
			v.roundKind !== 'minigames'
		) {
			play('move')
			send({ type: 'gameMode', mode: nextGameMode(v.gameMode) })
		}
		if ((event.key === 'r' || event.key === 'R') && v.isStarter && !starting) {
			play('move')
			send({ type: 'roundKind', kind: nextRoundKind(v.roundKind) })
		}
		if ((event.key === 't' || event.key === 'T') && v.isStarter && !starting) {
			play('move')
			send({ type: 'teamPlay', play: nextTeamPlay(v.teamPlay ?? 'free') })
		}
		const action = actionOfKey(event.key)
		if (action === 'left' || action === 'right') {
			// Ready, in Team Mode: left for Red, right for Blue.
			if (seat.ready && v.teamPlay === 'teams' && !starting) {
				const team = action === 'right' ? 1 : 0
				if (seat.team !== team) {
					play('move')
					send({ type: 'team', team })
				}
			} else if (!seat.ready && !(v.isStarter && starting))
				cycle(action === 'right' ? 1 : -1)
		}
		if (action === 'up') {
			if (v.isStarter) {
				if (!starting) startIt()
			} else if (!seat.ready) toggleReady()
		}
		if (action === 'down') {
			if (v.isStarter) {
				if (starting) {
					play('back')
					send({ type: 'cancel' })
				}
			} else if (seat.ready) toggleReady()
		}
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	const keysHint = () => (
		<div style={styles.keysHint}>
			<Key size="xs">←</Key> <Key size="xs">→</Key> pick a runner
			<br />
			{view()?.isStarter ? (
				<>
					<Key size="xs">↑</Key> or <Key size="xs">Space</Key>: start
					<br />
					<Key size="xs">M</Key>: how far · <Key size="xs">G</Key>: Scoop or
					Baby
				</>
			) : (
				<>
					<Key size="xs">↑</Key> or <Key size="xs">Space</Key>: ready ·{' '}
					<Key size="xs">↓</Key>: not yet
				</>
			)}
		</div>
	)

	return (
		<Switch>
			{/* The race, as if it were run right here. */}
			<Match when={racingHere()} keyed>
				{(round) => (
					<Stage>
						<Loading>
							<Mirror
								start={round}
								feed={feed}
								width={VIEW_WIDTH}
								height={VIEW_HEIGHT}
								textScale={1}
							/>
						</Loading>
						<Show when={view()?.status === 'waiting'}>
							<div style={styles.banner}>
								Watching: you’re in from the next Round
							</div>
						</Show>
						<Show when={spectating() && !menu()}>
							<div style={styles.reactionsOver}>
								<ReactionBar onReact={react} />
							</div>
						</Show>
						{/* Its start card, as on the big screen: what it is, and in a
						    minigame, how it's played, while its Starter gets ready. */}
						<Show when={!menu() && view()?.waitingForStarter}>
							{(number) => (
								<RaceStartOverlay
									start={WAITING}
									title={view()?.minigame ?? view()?.course ?? ''}
									kicker={roundKicker()}
									prompt={
										view()?.isStarter
											? 'Press any key to start'
											: `Waiting for P${number()} to start`
									}
								>
									<Show when={view()?.minigameGoals}>
										{(goals) => (
											<div style={styles.howTo}>
												<Goals goals={goals()} size={20} />
											</div>
										)}
									</Show>
								</RaceStartOverlay>
							)}
						</Show>
						<Show when={view()?.paused && !menu() && !starterMenu()}>
							<div style={styles.paused}>Paused at the big screen</div>
						</Show>
						<Show when={reconnecting() && !menu()}>
							<Reconnecting onLeave={leave} />
						</Show>
						<Show when={starterMenu() && !menu()}>
							<PauseMenu
								hint="Esc or P to resume"
								groups={[
									[{ label: 'Resume', choose: () => pauseRoom(false) }],
									[
										...SOUND_ITEMS,
										...voiceItems(),
										{
											label: 'Markers',
											value: () =>
												view()?.sound?.arrows ? 'Arrows' : 'Labels',
											choose: () => send({ type: 'menu', item: 'markers' }),
										},
									],
									[
										{
											label: 'Back to the lobby',
											choose: () => send({ type: 'menu', item: 'lobby' }),
										},
										{
											label: 'End the Room',
											choose: () => send({ type: 'menu', item: 'end' }),
										},
									],
									[
										{
											label: 'Watch the big screen',
											choose: () => switchMode('controller'),
										},
										{ label: 'Leave the Room', choose: leave },
									],
								]}
							/>
						</Show>
						<Show when={menu()}>
							<PauseMenu
								title="Menu"
								hint="Esc to go back · the race goes on"
								groups={[
									[{ label: 'Back to the race', choose: () => setMenu(false) }],
									[...SOUND_ITEMS, ...voiceItems()],
									[
										{
											label: 'Watch the big screen',
											choose: () => switchMode('controller'),
										},
										{ label: 'Leave the Room', choose: leave },
									],
								]}
							/>
						</Show>
					</Stage>
				)}
			</Match>
			<Match when={true}>
				<Stage>
					<MenuBackdrop />
					<Show when={reconnecting() && !gone()}>
						<Reconnecting onLeave={leave} />
					</Show>
					<Switch>
						<Match when={ended()}>
							<Message title="The Room's ended" text="Thanks for playing!">
								<button
									type="button"
									style={{ ...styles.button, ...styles.on }}
									onClick={props.onAnother}
								>
									Join another
								</button>
								<button type="button" style={styles.button} onClick={leave}>
									← Menu
								</button>
							</Message>
						</Match>
						<Match when={gone()}>
							<Message
								title="Lost the big screen"
								text="It's not answering: the Room may have closed. Your seat and points are kept for a while."
							>
								<button
									type="button"
									style={{ ...styles.button, ...styles.on }}
									onClick={props.onRejoin}
								>
									Rejoin
								</button>
								<button
									type="button"
									style={styles.button}
									onClick={props.onAnother}
								>
									Join another
								</button>
								<button type="button" style={styles.button} onClick={leave}>
									← Menu
								</button>
							</Message>
						</Match>
						<Match when={view()?.full}>
							<Message
								title="The Room's full"
								text="Eight Players already: next time!"
							>
								<button
									type="button"
									style={{ ...styles.button, ...styles.on }}
									onClick={props.onAnother}
								>
									Join another
								</button>
								<button type="button" style={styles.button} onClick={leave}>
									← Menu
								</button>
							</Message>
						</Match>
						<Match when={!view() || !room()}>
							<Message
								title={
									<>
										{joining().title}
										<Show when={!joining().failed}>
											<Dots />
										</Show>
									</>
								}
								text={joining().text}
							>
								<Show when={joining().failed}>
									<button
										type="button"
										style={{ ...styles.button, ...styles.on }}
										onClick={tryAgain}
									>
										Try again
									</button>
									<button
										type="button"
										style={styles.button}
										onClick={props.onAnother}
									>
										Try another code
									</button>
								</Show>
								<button type="button" style={styles.button} onClick={leave}>
									← Menu
								</button>
							</Message>
						</Match>
						<Match when={stage() === 'round' && view()}>
							{(v) => (
								<Message
									title={
										v().status === 'waiting'
											? 'In from the next Round'
											: v().waitingForStarter
												? (v().minigame ?? v().course)
												: statusText(v())
									}
									goals={
										v().status !== 'waiting' ? v().minigameGoals : undefined
									}
									text={
										mode() === 'remote'
											? 'Catching up with the race…'
											: v().paused
												? 'Paused at the big screen'
												: v().waitingForStarter
													? v().isStarter
														? 'Press any key to start'
														: `Waiting for P${v().waitingForStarter} to start`
													: 'Watch the race on the big screen'
									}
								>
									<Show when={spectating()}>
										<div style={styles.reactions}>
											<ReactionBar
												title="Cheer them on: or press 1 to 4"
												onReact={react}
											/>
										</div>
									</Show>
									<Show when={mode() === 'controller'}>
										<div style={styles.hint}>{KEYS_HINT}</div>
										<button
											type="button"
											style={styles.button}
											onClick={() => switchMode('remote')}
										>
											Race on this screen instead
										</button>
									</Show>
								</Message>
							)}
						</Match>
						<Match when={stage() === 'results' && view() && room()}>
							{(r) => {
								const v = () => view() as PadView
								return (
									<Results
										round={v().round}
										of={v().rounds}
										course={v().course}
										next={r().next}
										nextIn={r().nextIn}
										placings={r().placings}
										seats={standing()}
										teams={v().teamPlay === 'teams'}
										onNext={
											v().isStarter ? () => send({ type: 'next' }) : undefined
										}
										onFinish={
											v().isStarter && roomModeInfo(v().roomMode).repeats
												? () => send({ type: 'finish' })
												: undefined
										}
									/>
								)
							}}
						</Match>
						<Match when={stage() === 'choosing' && room()?.choosing}>
							{(choosing) => {
								const mine = () => choosing().seat === me()?.id
								/** Picking here: the one they're on, theirs; or the Host's, watching. */
								const [cursor, setCursor] = createSignal(
									untrack(() => choosing().cursor),
								)
								return (
									<CoursePick
										choosing={choosing()}
										cursor={mine() ? cursor() : choosing().cursor}
										onCursor={mine() ? setCursor : undefined}
										onPick={
											mine()
												? (course) => send({ type: 'choose', course })
												: undefined
										}
										onKind={
											mine()
												? (kind) => send({ type: 'chooseKind', kind })
												: undefined
										}
										controls={mine() ? anyControls : undefined}
									/>
								)
							}}
						</Match>
						<Match when={stage() === 'podium' && view() && room()}>
							{(r) => {
								const v = () => view() as PadView
								return (
									<Podium
										title={roomModeInfo(v().roomMode).label}
										teams={v().teamPlay === 'teams'}
										rounds={v().round}
										seats={r().podium ?? standing()}
										placings={r().placings}
										onLobby={
											v().isStarter ? () => send({ type: 'lobby' }) : undefined
										}
										onEnd={leave}
										endLabel="Leave the Room"
									/>
								)
							}}
						</Match>
						<Match when={view() && room()}>
							{(r) => {
								const v = () => view() as PadView
								return (
									<LobbyView
										seats={seats}
										bots={bots().filter((b) => !b.benched)}
										starter={r().starter}
										mode={v().roomMode}
										choosesHere={v().isStarter}
										onMode={(next) => send({ type: 'roomMode', mode: next })}
										gameMode={v().gameMode}
										onGameMode={(next) =>
											send({ type: 'gameMode', mode: next })
										}
										onCancel={() => send({ type: 'cancel' })}
										roundKind={v().roundKind}
										onRoundKind={(next) =>
											send({ type: 'roundKind', kind: next })
										}
										teamPlay={v().teamPlay ?? 'free'}
										onTeamPlay={(next) =>
											send({ type: 'teamPlay', play: next })
										}
										onTeam={(_, team) => {
											play('move')
											send({ type: 'team', team })
										}}
										canStart={r().canStart}
										startingIn={r().startingIn}
										waitingFor={r().waitingFor}
										leaveLabel="← Leave"
										onLeave={leave}
										here={(seat) => seat.id === me()?.id}
										onRename={(_, name) => {
											savePlayerName(name)
											link.rename(name)
										}}
										you={me()?.id}
										onStart={startIt}
										onCycle={(_, by) => cycle(by)}
										onReady={toggleReady}
										side={
											<Panel style={SIDE_PANEL}>
												<div style={styles.roomLabel}>Room</div>
												<div style={styles.code}>{props.code}</div>
												<WatchChoice mode={mode()} onMode={switchMode} />
												{keysHint()}
											</Panel>
										}
									/>
								)
							}}
						</Match>
					</Switch>
					{/* Between Rounds: everyone's reactions, and theirs to send. */}
					<Show when={stage() === 'results' || stage() === 'choosing'}>
						<LiveReactionsLayer reactions={room()?.reactions ?? []} />
						<Show when={spectating()}>
							<div style={styles.reactionsOver}>
								<ReactionBar onReact={react} />
							</div>
						</Show>
					</Show>
				</Stage>
			</Match>
		</Switch>
	)
}

/**
 * Where the race is watched, plain to see: right here, as if it were run
 * on this computer, or on the big screen, with the keyboard just the
 * Player's controls.
 */
function WatchChoice(props: {
	mode: PadMode
	onMode: (mode: PadMode) => void
}) {
	const option = (mode: PadMode, label: string, about: string) => {
		const on = () => props.mode === mode
		return (
			<button
				type="button"
				aria-pressed={on() ? 'true' : 'false'}
				style={{ ...styles.watchOption, ...(on() ? styles.on : {}) }}
				onClick={() => props.onMode(mode)}
			>
				<span style={styles.mark}>
					<Show when={on()}>
						<span style={styles.dot} />
					</Show>
				</span>
				<span style={styles.watchWords}>
					<span style={{ 'font-size': '16px' }}>{label}</span>
					<span style={styles.watchAbout}>{about}</span>
				</span>
			</button>
		)
	}
	return (
		<div style={styles.watch}>
			<div style={styles.watchLabel}>Watch the race</div>
			{option('remote', 'On this screen', 'Race right here')}
			{option('controller', 'On the big screen', 'Just use the keys here')}
		</div>
	)
}

/** Dots that come and go, one to three: still trying. */
function Dots() {
	const [n, setN] = createSignal(1)
	const timer = setInterval(() => setN((n) => (n % 3) + 1), 400)
	onCleanup(() => clearInterval(timer))
	return (
		<span
			style={{ display: 'inline-block', width: '3ch', 'text-align': 'left' }}
		>
			{'.'.repeat(n())}
		</span>
	)
}

function Message(props: {
	title: JSX.Element | string
	text: string
	/** A minigame's, waiting to start: how it's played, under its name. */
	goals?: string[]
	children?: JSX.Element
}) {
	return (
		<div style={styles.centre}>
			<div style={styles.title}>{props.title}</div>
			<Show when={props.goals}>
				{(goals) => (
					<div style={{ ...styles.howTo, ...OUTLINED_FLAT }}>
						<Goals goals={goals()} size={20} />
					</div>
				)}
			</Show>
			<div style={styles.hint}>{props.text}</div>
			{props.children}
		</div>
	)
}

/**
 * Lost touch with the Room for a moment: said, blinking, and, as it may not
 * come back (a Room paused at the big screen says nothing new), a way out.
 */
function Reconnecting(props: { onLeave: () => void }) {
	return (
		<div style={styles.reconnecting}>
			<div style={styles.reconnectingWords}>Reconnecting…</div>
			<button type="button" style={styles.button} onClick={props.onLeave}>
				Leave the Room
			</button>
		</div>
	)
}

const styles = {
	centre: {
		position: 'absolute',
		inset: 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		'justify-content': 'center',
		gap: '16px',
		'text-align': 'center',
	},
	title: { ...OUTLINED, 'font-size': '40px' },
	hint: { ...OUTLINED_FLAT, 'font-size': '18px', 'max-width': '560px' },
	codePanel: {
		width: '420px',
		'align-items': 'center',
		gap: '14px',
		padding: '18px',
	},
	panelText: { 'font-size': '18px' },
	panelHint: { 'font-size': '16px', opacity: 0.9, 'max-width': '360px' },
	panelWarn: { 'font-size': '16px', color: '#ffd23f' },
	codeInput: {
		width: '220px',
		padding: '10px 0 6px',
		'font-family': 'var(--font-pixel)',
		'font-size': '44px',
		'letter-spacing': '8px',
		'text-align': 'center',
		'text-transform': 'uppercase',
		color: 'var(--ink)',
		background: 'white',
		border: '4px solid var(--ink)',
		'box-shadow': '0 0 0 3px white',
		'user-select': 'text',
		'-webkit-user-select': 'text',
	},
	button: {
		padding: '6px 16px',
		background: 'rgba(15, 31, 41, 0.9)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
	},
	on: { background: '#ffd23f', color: 'var(--ink)' },
	off: { opacity: 0.5 },
	roomLabel: { 'font-size': '16px', opacity: 0.75 },
	code: {
		'font-size': '40px',
		'letter-spacing': '6px',
		color: '#ffd23f',
		'text-shadow': '3px 3px 0 #b33a2a',
		'line-height': 1,
	},
	watch: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '8px',
		'align-self': 'stretch',
		'margin-top': '10px',
	},
	watchLabel: { 'font-size': '15px', 'text-align': 'center' },
	watchOption: {
		display: 'flex',
		'align-items': 'center',
		gap: '10px',
		padding: '7px 10px',
		background: 'rgba(15, 31, 41, 0.9)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'text-align': 'left',
		cursor: 'pointer',
	},
	watchWords: { display: 'flex', 'flex-direction': 'column', gap: '3px' },
	watchAbout: { 'font-size': '12px', opacity: 0.8 },
	/** A square that's filled in when it's the one. */
	mark: {
		display: 'grid',
		'place-items': 'center',
		width: '20px',
		height: '20px',
		'flex-shrink': 0,
		border: '3px solid currentColor',
		'box-sizing': 'border-box',
		'margin-bottom': '3px',
	},
	dot: { width: '8px', height: '8px', background: 'currentColor' },
	keysHint: {
		'margin-top': 'auto',
		'font-size': '12px',
		'text-align': 'center',
		opacity: 0.8,
		'line-height': 1.8,
	},
	/** Watching, over the race: the reaction buttons, in the bottom right. */
	reactionsOver: {
		position: 'absolute',
		right: '16px',
		bottom: '60px',
		width: '240px',
		'pointer-events': 'auto',
		// Over the Standings, and the reactions going up.
		'z-index': 5,
	},
	/** Watching, with the race on the big screen: the reaction buttons. */
	reactions: { width: '320px', margin: '8px 0' },
	banner: {
		position: 'absolute',
		bottom: '16px',
		left: '50%',
		transform: 'translateX(-50%)',
		padding: '6px 14px',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
		'white-space': 'nowrap',
	},
	/** Out of touch with the big screen a moment: getting back in. */
	/** Lost touch for a moment: saying so, and a way out if it doesn't come back. */
	reconnecting: {
		position: 'absolute',
		left: '50%',
		top: '12px',
		transform: 'translateX(-50%)',
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '8px',
		'z-index': 4,
	},
	reconnectingWords: {
		padding: '6px 14px 7px',
		background: 'var(--bus-red)',
		color: 'white',
		border: '3px solid var(--ink)',
		'font-size': '18px',
		'white-space': 'nowrap',
		animation: 'blink 1.2s steps(2) infinite',
	},
	/** A Round on its start screen: who's to start it, over the top, leaving the buttons to press. */
	/** The goals on a minigame's start card, as the big screen's. */
	howTo: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '14px',
		'max-width': '480px',
	},
	paused: {
		position: 'absolute',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		background: 'rgba(15, 31, 41, 0.6)',
		color: 'white',
		'font-family': 'var(--font-pixel)',
		'font-size': '40px',
	},
} satisfies Record<string, JSX.CSSProperties>
