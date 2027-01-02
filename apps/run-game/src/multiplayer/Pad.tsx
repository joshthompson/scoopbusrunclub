import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import {
	For,
	Loading,
	Match,
	Show,
	Switch,
	createEffect,
	createMemo,
	lazy,
	onCleanup,
	onSettled,
	untrack,
} from 'solid-js'
import { TEAM_COLOURS, TEAM_NAMES } from '../game/teams'
import { type Action, anyControls } from '../input'
import { unlockedRunners } from '../runners/bonus'
import { type CustomRunner, customRunners } from '../runners/customRunners'
import { CLUB, type Playable, customPlayable } from '../runners/playable'
import { ArrowPad } from '../ui/ArrowPad'
import { Goals } from '../ui/Goals'
import { RunStrip } from '../ui/RunStrip'
import { nameSize } from '../ui/RunnerStage'
import { freshStyle } from '../ui/freshStyle'
import { Medal, ordinal, pts } from './Medal'
import { PadRunnerEditor } from './PadRunnerEditor'
import { Scanner } from './Scanner'
import {
	hostPlayable,
	isPicked,
	joinAfresh,
	joinAsGuest,
	joiningMessage,
	lastMode,
	lastRoom,
	rememberMode,
	rememberRoom,
	savePlayerName,
	savedPlayerName,
	showRoomInAddress,
} from './guest'
import {
	CODE_LENGTH,
	type GameMode,
	MAX_PLAYER_NAME,
	type PadMode,
	type PadView,
	type PauseItem,
	type PlayKind,
	type Reaction,
	type RoomMode,
	type RoundKind,
	type TeamPlay,
	cleanCode,
	cleanPlayerName,
} from './protocol'
import { ReactionBar } from './reactions'
import {
	GAME_MODES,
	ROOM_MODES,
	ROUND_KINDS,
	TEAM_PLAYS,
	playedNote,
	roomModeAbout,
	roomModeInfo,
} from './roomModes'
import { statusText } from './status'
import { keepScreenAwake } from './wakeLock'

/** The race on the phone, for Remote Play: the game itself, so only loaded then. */
const Mirror = lazy(() => import('./Mirror'))

/** How this phone played last time, under this, to start on next time. */
const MODE_KEY = 'pad-mode'
/** The Room this phone was last in, under this, to go straight back into (see `lastRoom`). */
const ROOM_KEY = 'pad-room'

/**
 * A phone in a Room: joined with the QR code (scanned with the camera app,
 * or in here) or the Room Code, as a Phone Controller, being one Player's
 * buttons while the race is on the big screen, or as a Remote Player, with
 * the race on the phone too.
 */
export default function Pad() {
	const fromLink = cleanCode(
		new URLSearchParams(location.search).get('pad') ?? '',
	)
	/**
	 * The Room it was last in, if it was lately. Its QR code scanned again, or
	 * the page reloaded, and it's straight back in, its seat and all, without
	 * being asked how it's watching again.
	 */
	const last = lastRoom(ROOM_KEY)
	const [code, setCode] = createSignal(
		fromLink.length === CODE_LENGTH ? fromLink : '',
	)
	/**
	 * How it plays: as it did in this Room, if it's coming back, or as it
	 * last played anywhere (the big screen, the first time). Never asked
	 * first: the lobby's Watch the Race switches it.
	 */
	const [mode, setMode] = createSignal<PadMode>(
		last && last.code === code() ? last.mode : lastMode(MODE_KEY, 'controller'),
	)
	/**
	 * Whether they're asked their name once they're in: joined with the QR
	 * code (opened from the camera app, or scanned in here), not coming back
	 * to the Room they were last in. A typed code asks it alongside.
	 */
	const [askName, setAskName] = createSignal(!!code() && last?.code !== code())
	// In its address, so reloading goes straight back into the Room.
	createEffect(code, (code) => showRoomInAddress(code))
	const choose = (next: PadMode) => {
		rememberMode(MODE_KEY, next)
		setMode(next)
	}
	const leave = () => {
		rememberRoom(ROOM_KEY, undefined)
		setCode('')
	}
	/** Joining again, from scratch, as a new page: the same seat, by this device, and played the same way. */
	const again = () => {
		rememberRoom(ROOM_KEY, { code: code(), mode: mode() })
		joinAfresh(code())
	}
	const screens = () => (
		<Switch>
			<Match when={!code()}>
				<CodeEntry
					rejoin={last?.code}
					onCode={(next, named) => {
						const back = !!last && next === last.code
						if (last && back) setMode(last.mode)
						setAskName(!named && !back)
						setCode(next)
					}}
				/>
			</Match>
			<Match when={code()} keyed>
				{(joined) => (
					<Controller
						code={joined}
						askName={askName()}
						mode={mode()}
						onMode={choose}
						onJoined={() =>
							rememberRoom(ROOM_KEY, { code: code(), mode: mode() })
						}
						onLeave={leave}
						onRejoin={again}
					/>
				)}
			</Match>
		</Switch>
	)
	return <div style={styles.page}>{screens()}</div>
}

function CodeEntry(props: {
	/** The Room it was last in, lately: one tap back in. */
	rejoin?: string
	/** `named`: their name was asked with it, so it's not asked again. */
	onCode: (code: string, named: boolean) => void
}) {
	const [typed, setTyped] = createSignal('')
	/** What they'll go by, asked with the code: as they went last time, to start with. */
	const [named, setNamed] = createSignal(cleanPlayerName(savedPlayerName()))
	const [scanning, setScanning] = createSignal(false)
	let codeInput: HTMLInputElement | undefined
	const join = () => {
		if (typed().length !== CODE_LENGTH) return
		// Saved first: the Room's joined with whatever's saved (see `Controller`).
		savePlayerName(cleanPlayerName(named()))
		props.onCode(typed(), true)
	}
	return (
		<Show
			when={!scanning()}
			fallback={
				<Scanner
					onCode={(code) => props.onCode(code, false)}
					onCancel={() => setScanning(false)}
				/>
			}
		>
			<div style={styles.centre}>
				<div style={styles.heading}>Join Game</div>
				<Show when={props.rejoin}>
					{(code) => (
						<button
							type="button"
							style={{ ...styles.bigButton, ...styles.readyOn }}
							onClick={() => props.onCode(code(), false)}
						>
							Back to Room {code()}
						</button>
					)}
				</Show>
				<button
					type="button"
					style={styles.bigButton}
					onClick={() => setScanning(true)}
				>
					Scan the QR code
				</button>
				<div style={styles.text}>Or type the code on the big screen:</div>
				<div style={styles.entry}>
					<NameBox
						value={named()}
						onInput={setNamed}
						enterkeyhint="next"
						onEnter={() => {
							if (typed().length === CODE_LENGTH) join()
							else codeInput?.focus()
						}}
					/>
					<label style={styles.nameField}>
						<span style={styles.nameLabel}>Room Code</span>
						<input
							ref={codeInput}
							class="pad-name"
							style={styles.codeInput}
							placeholder="ABCD"
							value={typed()}
							maxlength={CODE_LENGTH}
							autocapitalize="characters"
							autocomplete="off"
							enterkeyhint="go"
							onInput={(event) =>
								setTyped(cleanCode(event.currentTarget.value))
							}
							onKeyDown={(event) => {
								if (event.key === 'Enter') join()
							}}
						/>
					</label>
				</div>
				<button
					type="button"
					style={{
						...styles.bigButton,
						...(typed().length === CODE_LENGTH
							? styles.readyOn
							: styles.startOff),
					}}
					disabled={typed().length !== CODE_LENGTH}
					onClick={join}
				>
					Join
				</button>
				<a href={import.meta.env.BASE_URL} style={styles.homeLink}>
					← Back to the game
				</a>
			</div>
		</Show>
	)
}

/** Their name, to type in before they're in, or as they get in: kept as typed till they go on. */
function NameBox(props: {
	value: string
	onInput: (name: string) => void
	onEnter: () => void
	enterkeyhint: 'next' | 'done'
	autofocus?: boolean
}) {
	let box: HTMLInputElement | undefined
	onSettled(() => {
		if (untrack(() => props.autofocus)) box?.focus()
	})
	return (
		<label style={styles.nameField}>
			<span style={styles.nameLabel}>Your name</span>
			<input
				ref={box}
				type="text"
				class="pad-name"
				style={styles.nameInput}
				value={props.value}
				maxlength={MAX_PLAYER_NAME}
				autocomplete="nickname"
				autocapitalize="words"
				spellcheck="false"
				enterkeyhint={props.enterkeyhint}
				onInput={(event) => props.onInput(event.currentTarget.value)}
				onKeyDown={(event) => {
					if (event.key === 'Enter') props.onEnter()
				}}
			/>
		</label>
	)
}

/** In, from the QR code: what they'll go by, as they went last time to start with. */
function NameAsk(props: {
	code: string
	name: string
	onName: (name: string) => void
}) {
	const [typed, setTyped] = createSignal(props.name)
	const done = () => props.onName(cleanPlayerName(typed()))
	return (
		<div style={styles.centre}>
			<div style={styles.heading}>In Room {props.code}!</div>
			<div style={styles.text}>What’s your name?</div>
			<div style={styles.entry}>
				<NameBox
					value={typed()}
					onInput={setTyped}
					enterkeyhint="done"
					onEnter={done}
					autofocus
				/>
			</div>
			<button
				type="button"
				style={{ ...styles.bigButton, ...styles.readyOn }}
				onClick={done}
			>
				Next
			</button>
		</div>
	)
}

/** Where the race is watched, big and plain to see: on the big screen, or on this phone. */
function WatchToggle(props: {
	mode: PadMode
	onMode: (mode: PadMode) => void
	/** Ready: not to be changed till they're not. */
	disabled?: boolean
}) {
	const option = (mode: PadMode, label: string) => {
		const on = () => props.mode === mode
		return (
			<button
				type="button"
				aria-pressed={on() ? 'true' : 'false'}
				disabled={props.disabled}
				style={{ ...styles.watchOption, ...(on() ? styles.readyOn : {}) }}
				onClick={() => {
					if (on() || props.disabled) return
					navigator.vibrate?.(8)
					props.onMode(mode)
				}}
			>
				<span style={styles.modeMark}>
					<Show when={on()}>
						<span style={styles.modeDot} />
					</Show>
				</span>
				{label}
			</button>
		)
	}
	return (
		<div style={{ ...styles.watch, ...(props.disabled ? styles.locked : {}) }}>
			<div style={styles.watchLabel}>Watch the race</div>
			<div style={styles.watchOptions}>
				{option('controller', 'Big screen')}
				{option('remote', 'This phone')}
			</div>
		</div>
	)
}

function Controller(props: {
	code: string
	/** Asked their name once they're in (see `NameAsk`). */
	askName: boolean
	mode: PadMode
	onMode: (mode: PadMode) => void
	/** In the Room: remembered, for coming straight back to. */
	onJoined: () => void
	onLeave: () => void
	/** Lost touch with the Room: trying again, from scratch. */
	onRejoin: () => void
}) {
	// The buttons, and the keyboard too, for trying it out on a computer.
	const [touched, setTouched] = createSignal<Set<Action>>(new Set())
	const held = () => {
		const keys = anyControls()
		const touch = touched()
		return {
			left: keys.left || touch.has('left'),
			right: keys.right || touch.has('right'),
			up: keys.up || touch.has('up'),
			down: keys.down || touch.has('down'),
		}
	}
	/** What they go by: kept on the phone, and said to the Host whenever it changes. */
	const [name, setName] = createSignal(cleanPlayerName(savedPlayerName()))
	const link = joinAsGuest({
		code: props.code,
		mode: () => props.mode,
		name,
		held,
	})
	const { view, gone, ended, reconnecting, start, feed, send } = link
	const joining = () => joiningMessage(props.code, link)
	const rename = (next: string) => {
		const clean = cleanPlayerName(next)
		if (clean === name()) return
		setName(clean)
		savePlayerName(clean)
		link.rename(clean)
	}
	const inRoom = () => !!view() && !view()?.full
	createEffect(
		() => inRoom(),
		(inRoom) => {
			if (inRoom) props.onJoined()
		},
	)

	/** Changing who they'll be, after picking. */
	const [choosing, setChoosing] = createSignal(false)
	/** Making a runner of their own, or changing one: `runner` is the one being changed. */
	const [editing, setEditing] = createSignal<{ runner?: CustomRunner }>()
	/** Changing their name, from the bar along the top, whenever. */
	const [naming, setNaming] = createSignal(false)
	/** Still to be asked their name, now they're in. */
	const [asking, setAsking] = createSignal(untrack(() => props.askName))

	const switchMode = (mode: PadMode) => {
		props.onMode(mode)
		link.switchMode(mode)
	}
	/** How much room the race gets, playing remotely: the phone's width, and about half its height. */
	const size = () => ({ width: window.innerWidth, height: window.innerHeight })
	const [screen, setScreen] = createSignal(size())
	const resize = () => setScreen(size())
	window.addEventListener('resize', resize)
	onCleanup(() => window.removeEventListener('resize', resize))
	const watching = () =>
		props.mode === 'remote' && view()?.stage === 'round' && start()
	/** The room the small race gets, watching on this phone: and how tall it comes out, 16:9 in that. */
	const mirrorRoom = () => ({
		width: screen().width,
		height: Math.max(140, screen().height * 0.5 - 40),
	})
	const mirrorHeight = () =>
		Math.round(Math.min((mirrorRoom().width * 9) / 16, mirrorRoom().height))
	// Kept awake: a phone that locks drops out of the Room.
	keepScreenAwake()

	const leave = () => {
		link.leave()
		props.onLeave()
	}

	// Who they can be, in groups. Each made again only when it changes, not
	// every time the Host says anything (four times a second): made again,
	// every card would be, and its runner stop running.
	const own = createMemo(() => customRunners().map(customPlayable).reverse())
	const hostRunners = createMemo(() => view()?.hostRunners ?? [], {
		equals: sameJson,
	})
	const hostUnlocked = createMemo(() => view()?.unlocked ?? [], {
		equals: sameJson,
	})
	const theirs = createMemo(() => hostRunners().map(hostPlayable))
	const unlocked = createMemo(() => unlockedRunners(hostUnlocked()))
	/** Their own, the big screen's, the club, then anyone unlocked here or there. */
	const groups = createMemo((): PickerGroup[] => [
		{ title: 'Yours', make: true, runners: own() },
		{ title: 'From the big screen', runners: theirs() },
		{ title: 'The club', runners: CLUB },
		{ title: 'Unlocked', runners: unlocked() },
	])
	const characters = () => groups().flatMap((group) => group.runners)
	const mine = () => {
		const v = view()
		if (!v?.character) return undefined
		return characters().find((c) => isPicked(c, v.character))
	}
	/** What they go by: their own name, or "Player 2", as the big screen has it (see `seatName`). */
	const playerName = () => {
		const v = view()
		return v ? `Player ${v.number}` : ''
	}
	const shownName = () => name() || playerName()
	/** Ready in the lobby: nothing about them to change till they're not. */
	const lockedIn = () => {
		const v = view()
		return v?.stage === 'lobby' && v.ready && !v.starter
	}
	const pick = (runner: Playable) => {
		if (view()?.taken.includes(runner.id)) return
		navigator.vibrate?.(15)
		send({
			type: 'pick',
			character: runner.id,
			custom: runner.custom,
		})
		setChoosing(false)
	}

	/**
	 * Watching the Round and not in it: joined while it was on, or out of it
	 * while others race on. Reactions to send up the big screen, instead of
	 * buttons to run with.
	 */
	const spectating = () => !!view()?.canReact
	/**
	 * Pick and Choose: picking the next course ahead, done with this Round
	 * before it's over, or with the Standings up: the courses, instead of
	 * buttons to run with, or to react with.
	 */
	const pickingAhead = () => {
		const choosing = view()?.choosing
		return choosing?.you && choosing.ahead ? choosing : undefined
	}
	/**
	 * A minigame on its start screen, its Starter yet to say go, and this
	 * Player in it: how it's played, as the big screen's start card shows, in
	 * the sky over the arrows (over them, under the small race, watching).
	 */
	const goalsShown = () => {
		const v = view()
		return v?.stage === 'round' &&
			v.status !== 'waiting' &&
			!spectating() &&
			!pickingAhead()
			? v.minigameGoals
			: undefined
	}
	const pickCourse = (course: number) => {
		navigator.vibrate?.(15)
		send({ type: 'choose', course })
	}
	/** In a Mixup, a race or a minigame: for the big screen to show the same. */
	const pickKind = (kind?: PlayKind) => send({ type: 'chooseKind', kind })
	const react = (reaction: Reaction) => send({ type: 'react', reaction })

	const press = (action: Action, down: boolean) => {
		if (down) navigator.vibrate?.(8)
		setTouched((all) => {
			const next = new Set(all)
			if (down) next.add(action)
			else next.delete(action)
			return next
		})
	}
	// Nothing's held while the buttons aren't up: between Rounds, nothing
	// pressed as the last ended carries over into the next.
	createEffect(
		() => {
			const stage = view()?.stage
			const buttonsUp =
				stage === 'round' || stage === 'starting' || stage === 'podium'
			return !buttonsUp && touched().size > 0
		},
		(held) => {
			if (held) setTouched(new Set<Action>())
		},
	)

	return (
		<Switch>
			<Match when={ended()}>
				<Message title="The Room's ended" text="Thanks for playing!">
					<button
						type="button"
						style={styles.bigButton}
						onClick={props.onLeave}
					>
						Join another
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
						style={styles.bigButton}
						onClick={props.onRejoin}
					>
						Rejoin
					</button>
					<button
						type="button"
						style={styles.smallButton}
						onClick={props.onLeave}
					>
						Join another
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
						style={styles.bigButton}
						onClick={props.onLeave}
					>
						Join another
					</button>
				</Message>
			</Match>
			<Match when={!view()}>
				<Message
					title={joining().failed ? joining().title : `${joining().title}…`}
					text={joining().text}
				>
					<Show
						when={joining().failed}
						fallback={
							<button
								type="button"
								style={styles.smallButton}
								onClick={props.onLeave}
							>
								Cancel
							</button>
						}
					>
						<button
							type="button"
							style={{ ...styles.bigButton, ...styles.readyOn }}
							onClick={props.onRejoin}
						>
							Try again
						</button>
						<button
							type="button"
							style={styles.smallButton}
							onClick={props.onLeave}
						>
							Try another code
						</button>
					</Show>
				</Message>
			</Match>
			<Match when={asking()}>
				<NameAsk
					code={props.code}
					name={name()}
					onName={(next) => {
						navigator.vibrate?.(15)
						rename(next)
						setAsking(false)
					}}
				/>
			</Match>
			<Match when={editing()}>
				{(edit) => (
					<PadRunnerEditor
						runner={edit().runner}
						suggestedName={name()}
						onSave={(runner) => {
							setEditing(undefined)
							// Running as them straight away, or, changed, as they now look.
							pick(customPlayable(runner))
						}}
						onCancel={() => setEditing(undefined)}
						onDelete={() => setEditing(undefined)}
					/>
				)}
			</Match>
			<Match when={!view()?.character || choosing()}>
				<Picker
					groups={groups()}
					taken={view()?.taken ?? []}
					mine={mine()?.id}
					colour={view()?.colour ?? 'white'}
					onPick={pick}
					onMake={() => setEditing({})}
					onEdit={(runner) => setEditing({ runner })}
					onCancel={view()?.character ? () => setChoosing(false) : undefined}
				/>
			</Match>
			<Match when={view()}>
				{(v) => (
					<div style={styles.controller}>
						<div style={{ ...styles.bar, background: v().colour }}>
							<Show when={mine()}>
								{(runner) => (
									<RunStrip
										run={runner().sprite.run}
										width={runner().sprite.width}
										height={runner().sprite.height}
										scale={1.5}
										stride={v().status === 'racing' ? 0.4 : 0.9}
									/>
								)}
							</Show>
							<button
								type="button"
								style={styles.who}
								aria-label="Change your name"
								disabled={lockedIn()}
								onClick={() => setNaming(true)}
							>
								<span style={styles.whoTop}>
									P{v().number} · Room {props.code}
								</span>
								<span
									style={{
										...styles.whoName,
										'font-size': `${nameSize(shownName(), [24, 20, 16])}px`,
									}}
								>
									{shownName()}
									<Show when={!lockedIn()}>
										<span style={styles.pencil}>✎</span>
									</Show>
								</span>
							</button>
							<div style={styles.status}>{statusText(v())}</div>
							{/* The Starter's: pausing the Round, for the whole menu. */}
							<Show
								when={
									v().isStarter &&
									v().stage === 'round' &&
									v().status !== 'waiting' &&
									!v().waitingForStarter &&
									!v().paused
								}
							>
								<button
									type="button"
									aria-label="Pause"
									style={styles.pauseButton}
									onClick={() => {
										navigator.vibrate?.(8)
										send({ type: 'pause', paused: true })
									}}
								>
									II
								</button>
							</Show>
						</div>

						<Show when={watching()} keyed>
							{(round) => (
								<div style={styles.mirror}>
									<Loading>
										<Mirror
											start={round}
											feed={feed}
											width={mirrorRoom().width}
											height={mirrorRoom().height}
										/>
									</Loading>
								</div>
							)}
						</Show>

						<Show
							when={
								(v().stage === 'round' || v().stage === 'starting') &&
								v().status !== 'waiting'
							}
							fallback={
								<Switch>
									<Match when={v().stage === 'lobby'}>
										<LobbyScreen
											view={v()}
											runner={mine()}
											name={name()}
											onName={rename}
											mode={props.mode}
											onMode={switchMode}
											onChangeRunner={() => setChoosing(true)}
											onReady={(ready) => {
												navigator.vibrate?.(ready ? 15 : 8)
												send({ type: 'ready', ready })
											}}
											onRoomMode={(mode) => {
												navigator.vibrate?.(8)
												send({ type: 'roomMode', mode })
											}}
											onGameMode={(mode) => {
												navigator.vibrate?.(8)
												send({ type: 'gameMode', mode })
											}}
											onRoundKind={(kind) => {
												navigator.vibrate?.(8)
												send({ type: 'roundKind', kind })
											}}
											onTeamPlay={(play) => {
												navigator.vibrate?.(8)
												send({ type: 'teamPlay', play })
											}}
											onTeam={(team) => {
												navigator.vibrate?.(8)
												send({ type: 'team', team })
											}}
											onStart={() => {
												navigator.vibrate?.(15)
												send({ type: 'start' })
											}}
											onLeave={leave}
											short={screen().height < 500}
										/>
									</Match>
									<Match when={v().stage === 'choosing' && v().choosing}>
										{(choosing) => (
											<ChoosingScreen
												choosing={choosing()}
												onPick={pickCourse}
												onKind={pickKind}
												onReact={spectating() ? react : undefined}
											/>
										)}
									</Match>
									<Match when={v().stage === 'podium'}>
										<div style={styles.podium}>
											<Show
												when={
													v().place && (v().place as number) <= 3
														? (v().place as 1 | 2 | 3)
														: undefined
												}
											>
												{(place) => <Medal place={place()} size={5} />}
											</Show>
											<div style={styles.heading}>
												{v().place === 1
													? 'You won!'
													: v().place
														? `${ordinal(v().place as number)} of ${v().of}`
														: 'All done!'}
											</div>
											<div style={styles.text}>
												{roomModeInfo(v().roomMode).label} finished ·{' '}
												{pts(v().points)}
											</div>
											<Show when={v().isStarter}>
												<button
													type="button"
													style={styles.bigButton}
													onClick={() => send({ type: 'lobby' })}
												>
													Back to the lobby
												</button>
											</Show>
											<button
												type="button"
												style={styles.smallButton}
												onClick={leave}
											>
												Leave the Room
											</button>
										</div>
										{/* Running about on the Podium, on the big screen. */}
										<ArrowPad press={press} bottom />
									</Match>
									<Match when={true}>
										{/* Between Rounds, or waiting for the next one. Picking the next
										course ahead, its list scrolls, the Starter's buttons kept in view. */}
										<div style={styles.lobby}>
											<Show
												when={pickingAhead()}
												fallback={
													// Side by side if there's room (a phone on its side), stacked if not.
													<div style={styles.betweenTop}>
														<div style={styles.heading}>
															{betweenHeading(v())}
														</div>
														<div style={styles.text}>{betweenText(v())}</div>
													</div>
												}
											>
												{(choosing) => (
													<ChoosingScreen
														choosing={choosing()}
														onPick={pickCourse}
														onKind={pickKind}
													/>
												)}
											</Show>
											<Show when={spectating() && !pickingAhead()}>
												<div style={styles.reactions}>
													<ReactionBar
														wide={screen().height < 500}
														title={
															v().stage === 'round'
																? 'Cheer them on'
																: undefined
														}
														onReact={react}
													/>
												</div>
											</Show>
											{/* The Starter's: on now, not waiting for the timer. */}
											<Show when={v().stage === 'results' && v().isStarter}>
												<button
													type="button"
													style={styles.bigButton}
													onClick={() => {
														navigator.vibrate?.(15)
														send({ type: 'next' })
													}}
												>
													{nextLabel(v())}
												</button>
											</Show>
											<Show
												when={
													v().stage === 'results' &&
													v().isStarter &&
													roomModeInfo(v().roomMode).repeats
												}
											>
												<FinishButton
													onFinish={() => {
														navigator.vibrate?.(15)
														send({ type: 'finish' })
													}}
												/>
												<div
													style={{
														...styles.text,
														'text-align': 'center',
													}}
												>
													{v().nextIn
														? `Or in ${v().nextIn} second${v().nextIn === 1 ? '' : 's'}, by itself`
														: 'Or the next Round starts by itself'}
												</div>
											</Show>
										</div>
									</Match>
								</Switch>
							}
						>
							<Show
								when={pickingAhead()}
								fallback={
									<Show
										when={spectating()}
										fallback={
											<>
												{/* A minigame: which, and what to do, in the sky over the arrows (the small race says, watching). */}
												<Show
													when={
														v().stage === 'round' &&
														(!watching() || goalsShown()) &&
														v().minigame
													}
												>
													{(game) => (
														<div
															style={{
																...styles.minigameHint,
																// On its side, the arrows get the room: only as much as the words need.
																flex: screen().height < 500 ? '0 0 auto' : 1,
															}}
														>
															<div style={styles.heading}>{game()}</div>
															<Show
																when={goalsShown()}
																fallback={
																	<Show when={v().minigameHint}>
																		{(hint) => (
																			<div style={styles.text}>{hint()}</div>
																		)}
																	</Show>
																}
															>
																{(goals) => (
																	<>
																		<Goals
																			goals={goals()}
																			size={screen().height < 500 ? 14 : 16}
																			style={{ 'max-width': '340px' }}
																		/>
																		<div style={styles.prompt}>
																			{v().isStarter
																				? 'Press any button to start'
																				: `Waiting for P${v().waitingForStarter} to start`}
																		</div>
																	</>
																)}
															</Show>
														</div>
													)}
												</Show>
												{/* A minigame's buttons, if it's not all four: Lollapascoopza's arrows, its own colours. */}
												<ArrowPad
													press={press}
													bottom
													only={v().stage === 'round' ? v().buttons : undefined}
													look={
														v().stage === 'round' ? v().arrowLook : undefined
													}
												/>
											</>
										}
									>
										{/* Out, but still moving about in it (up on Sheep Herder's
										    wall, swimming): the reactions in a row, and the arrows
										    under them. Otherwise, just the reactions. */}
										<Show
											when={v().stillMoves}
											fallback={
												<div style={{ ...styles.lobby, ...styles.reactions }}>
													<ReactionBar
														title="Cheer them on"
														wide={screen().height < 500}
														onReact={react}
													/>
												</div>
											}
										>
											<div
												style={{
													...styles.lobby,
													...styles.reactions,
													flex: screen().height < 500 ? '0 0 auto' : 1,
												}}
											>
												<ReactionBar
													title="Out! Run about, or cheer them on"
													wide
													onReact={react}
												/>
											</div>
											<ArrowPad press={press} bottom />
										</Show>
									</Show>
								}
							>
								{(choosing) => (
									<ChoosingScreen
										choosing={choosing()}
										onPick={pickCourse}
										onKind={pickKind}
									/>
								)}
							</Show>
						</Show>

						{/* Counting down to the first Round: its Starter can stop it. */}
						<Show when={v().stage === 'starting' && v().isStarter}>
							<div style={styles.starting}>
								<button
									type="button"
									style={styles.smallButton}
									onClick={() => {
										navigator.vibrate?.(8)
										send({ type: 'cancel' })
									}}
								>
									Cancel the start
								</button>
							</div>
						</Show>
						{/* Not on a phone watching on its side: no room under the small race, it'd cover the up arrow, and the red bar says it. */}
						<Show
							when={
								v().waitingForStarter &&
								!goalsShown() &&
								!(watching() && screen().height < 500)
							}
						>
							{(number) => (
								<div
									style={
										watching()
											? {
													...styles.starting,
													// Under the small race (under the bar, as tall as it came out), not over its words.
													top: `${mirrorHeight() + 96}px`,
												}
											: styles.starting
									}
								>
									{v().isStarter
										? 'Press any button to start'
										: `Waiting for P${number()} to start`}
								</div>
							)}
						</Show>
						<Show when={v().paused}>
							<Show
								when={v().isStarter && v().stage === 'round'}
								fallback={<div style={styles.paused}>Paused</div>}
							>
								<PauseSheet
									view={v()}
									onResume={() => {
										navigator.vibrate?.(8)
										send({ type: 'pause', paused: false })
									}}
									onItem={(item) => {
										navigator.vibrate?.(8)
										send({ type: 'menu', item })
									}}
								/>
							</Show>
						</Show>
						<Show when={reconnecting()}>
							<div style={styles.reconnecting}>
								<div style={styles.reconnectingWords}>Reconnecting…</div>
								<button
									type="button"
									style={styles.smallButton}
									onClick={leave}
								>
									Leave the Room
								</button>
							</div>
						</Show>
						<Show when={naming()}>
							<NameSheet
								name={name()}
								placeholder={playerName()}
								onName={rename}
								onClose={() => setNaming(false)}
							/>
						</Show>
					</div>
				)}
			</Match>
		</Switch>
	)
}

/**
 * The lobby, on the phone: who they are (their name, to change, and their
 * runner), where they'll watch, and for the Starter, how the Room goes. At
 * the bottom, always in reach, whether they're ready, or for the Starter,
 * Start.
 */
function LobbyScreen(props: {
	view: PadView
	runner: Playable | undefined
	name: string
	onName: (name: string) => void
	mode: PadMode
	onMode: (mode: PadMode) => void
	onChangeRunner: () => void
	onReady: (ready: boolean) => void
	onRoomMode: (mode: RoomMode) => void
	onGameMode: (mode: GameMode) => void
	onRoundKind: (kind: RoundKind) => void
	onTeamPlay: (play: TeamPlay) => void
	/** Over to `team`, in Team Mode. */
	onTeam: (team: number) => void
	onStart: () => void
	onLeave: () => void
	/** A short screen (a phone on its side): the footer slimmed, its note left out, for more of the lobby. */
	short?: boolean
}) {
	/** Ready: who they are and where they'll watch kept as they are, till they're not. */
	const locked = () => props.view.ready && !props.view.starter
	/** Scrolled to the bottom, or all of it fits: no more to say there's more. */
	const [atEnd, setAtEnd] = createSignal(false)
	let scroller: HTMLDivElement | undefined
	const measure = () => {
		if (scroller)
			setAtEnd(
				scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 8,
			)
	}
	onSettled(() => {
		if (!scroller) return
		// The phone turned, or a list grown or gone: measured again.
		const observer = new ResizeObserver(measure)
		observer.observe(scroller)
		if (scroller.firstElementChild) observer.observe(scroller.firstElementChild)
		return () => observer.disconnect()
	})
	return (
		<>
			<div style={styles.scrollRoom}>
				<div ref={scroller} style={styles.scroll} onScroll={measure}>
					<div style={styles.scrolled}>
						<div style={styles.youCard}>
							<button
								type="button"
								style={styles.youRunner}
								aria-label="Change runner"
								disabled={locked()}
								onClick={props.onChangeRunner}
							>
								<Show when={props.runner}>
									{(runner) => (
										<RunStrip
											run={runner().sprite.run}
											width={runner().sprite.width}
											height={runner().sprite.height}
											scale={2.5}
											stride={0.9}
											// Centred if it fits; if not, its front (on the left) kept.
											style={{
												'margin-bottom': '8px',
												'margin-inline': 'auto',
											}}
										/>
									)}
								</Show>
							</button>
							{/* Ready: their runner kept bright, only the things to change greyed. */}
							<div
								style={{
									...styles.youWords,
									...(locked() ? styles.locked : {}),
								}}
							>
								<NameField
									name={props.name}
									placeholder={`Player ${props.view.number}`}
									onName={props.onName}
									disabled={locked()}
								/>
								<div style={styles.runsAs}>
									Running as {props.runner?.name ?? '…'}
								</div>
								<button
									type="button"
									style={styles.outlineButton}
									disabled={locked()}
									onClick={props.onChangeRunner}
								>
									Change runner
								</button>
							</div>
						</div>

						<WatchToggle
							mode={props.mode}
							onMode={props.onMode}
							disabled={locked()}
						/>

						{/* Team Mode: theirs, Red or Blue, to swap any time in the lobby. */}
						<Show when={props.view.teamPlay === 'teams'}>
							<TeamChoice team={props.view.team ?? 0} onTeam={props.onTeam} />
						</Show>

						<Show when={props.view.starter}>
							{(starter) => (
								<Starter
									starter={starter()}
									onMode={props.onRoomMode}
									onGameMode={props.onGameMode}
									onRoundKind={props.onRoundKind}
									onTeamPlay={props.onTeamPlay}
								/>
							)}
						</Show>

						<button
							type="button"
							style={styles.leaveLink}
							onClick={props.onLeave}
						>
							Leave the Room
						</button>
					</div>
				</div>
				{/* The Starter's lists run on past Start: saying so, till they're seen. */}
				<Show when={props.view.starter && !atEnd()}>
					<div style={styles.moreBelow}>
						<span style={styles.moreBelowTag}>More below ↓</span>
					</div>
				</Show>
			</div>

			<div
				style={{ ...styles.footer, ...(props.short ? styles.footerShort : {}) }}
			>
				<Show
					when={props.view.starter}
					fallback={
						<>
							<ReadyToggle
								ready={props.view.ready}
								onToggle={() => props.onReady(!props.view.ready)}
								short={props.short}
							/>
							<div
								style={{
									...styles.footerNote,
									...(props.short ? { display: 'none' } : {}),
								}}
							>
								{props.view.ready
									? props.view.starterNumber
										? `P${props.view.starterNumber} starts the race · tap to change anything`
										: 'Tap again to change anything'
									: 'Tap when you’re ready to race'}
							</div>
						</>
					}
				>
					{(starter) => (
						<>
							<button
								type="button"
								style={{
									...styles.footerButton,
									...(props.short ? styles.footerButtonShort : {}),
									...(starter().canStart ? styles.readyOn : styles.startOff),
								}}
								disabled={!starter().canStart}
								onClick={props.onStart}
							>
								{starter().roundKind === 'races' ? 'Start the race' : 'Start'}
							</button>
							{/* Short, only why it can't start yet: nothing else says so. */}
							<div
								style={{
									...styles.footerNote,
									...(props.short && starter().canStart
										? { display: 'none' }
										: {}),
								}}
							>
								{starter().canStart ? 'Everyone’s ready' : starter().why}
							</div>
						</>
					)}
				</Show>
			</div>
		</>
	)
}

/** Ready or not, as a switch: tapped to say so, and tapped again to take it back. */
function ReadyToggle(props: {
	ready: boolean
	onToggle: () => void
	short?: boolean
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={props.ready ? 'true' : 'false'}
			style={{
				...styles.footerButton,
				...(props.short ? styles.footerButtonShort : {}),
				...(props.ready ? styles.readyOn : {}),
			}}
			onClick={props.onToggle}
		>
			<span
				style={{
					...styles.switchTrack,
					...(props.ready ? styles.switchTrackOn : {}),
				}}
			>
				<span
					style={{
						...styles.switchKnob,
						...(props.ready ? styles.switchKnobOn : {}),
					}}
				/>
			</span>
			Ready
		</button>
	)
}

/**
 * Their name, to type in: kept as typed until they're done (Enter, or
 * tapping away), then tidied and sent. Blank, they go by "Player 2".
 */
function NameField(props: {
	name: string
	placeholder: string
	onName: (name: string) => void
	autofocus?: boolean
	onDone?: () => void
	disabled?: boolean
}) {
	const [typed, setTyped] = createSignal(props.name)
	// Changed elsewhere (or tidied): shown as it now is.
	createEffect(
		() => props.name,
		(name) => {
			setTyped(name)
		},
	)
	const done = () => {
		const clean = cleanPlayerName(typed())
		setTyped(clean)
		props.onName(clean)
		props.onDone?.()
	}
	let box: HTMLInputElement | undefined
	onSettled(() => {
		if (untrack(() => props.autofocus)) box?.focus()
	})
	return (
		<label style={styles.nameField}>
			<span style={styles.nameLabel}>Your name</span>
			<input
				ref={box}
				type="text"
				class="pad-name"
				style={styles.nameInput}
				value={typed()}
				disabled={props.disabled}
				maxlength={MAX_PLAYER_NAME}
				placeholder={props.placeholder || 'Your name'}
				autocomplete="nickname"
				autocapitalize="words"
				spellcheck="false"
				enterkeyhint="done"
				onInput={(event) => setTyped(event.currentTarget.value)}
				onBlur={done}
				onKeyDown={(event) => {
					if (event.key === 'Enter') event.currentTarget.blur()
				}}
			/>
		</label>
	)
}

/** Changing their name from anywhere, over whatever's on: at the top, clear of the keyboard. */
function NameSheet(props: {
	name: string
	placeholder: string
	onName: (name: string) => void
	onClose: () => void
}) {
	return (
		<div
			style={styles.sheetBack}
			onClick={(event) => {
				if (event.target === event.currentTarget) props.onClose()
			}}
			onKeyDown={(event) => {
				if (event.key === 'Escape') props.onClose()
			}}
		>
			<div style={styles.sheet}>
				<NameField
					name={props.name}
					placeholder={props.placeholder}
					onName={props.onName}
					autofocus
					onDone={props.onClose}
				/>
				<button type="button" style={styles.sheetDone} onClick={props.onClose}>
					Done
				</button>
			</div>
		</div>
	)
}

/** Team Mode: which team they're on, Red or Blue, a button each, in its colour. */
function TeamChoice(props: { team: number; onTeam: (team: number) => void }) {
	return (
		<>
			<div style={styles.sectionTitle}>Your team</div>
			<div style={styles.teamRow}>
				<For each={[...TEAM_NAMES]}>
					{(name, team) => {
						const on = () => props.team === team()
						return (
							<button
								type="button"
								aria-pressed={on() ? 'true' : 'false'}
								style={{
									...styles.teamButton,
									background: TEAM_COLOURS[team()],
									opacity: on() ? 1 : 0.45,
									'border-color': on() ? '#ffd23f' : 'white',
								}}
								onClick={() => !on() && props.onTeam(team())}
							>
								{name}
							</button>
						)
					}}
				</For>
			</div>
		</>
	)
}

/**
 * The Starter's own: how its Rounds are raced and how far the Room goes,
 * one big button each. Start's at the bottom (see `LobbyScreen`).
 */
function Starter(props: {
	starter: NonNullable<PadView['starter']>
	onMode: (mode: RoomMode) => void
	onGameMode: (mode: GameMode) => void
	onRoundKind: (kind: RoundKind) => void
	onTeamPlay: (play: TeamPlay) => void
}) {
	return (
		<>
			<div style={styles.sectionTitle}>Teams?</div>
			<div style={styles.modeList}>
				<For each={TEAM_PLAYS}>
					{(t) => {
						const on = () => (props.starter.teamPlay ?? 'free') === t.mode
						return (
							<button
								type="button"
								aria-pressed={on() ? 'true' : 'false'}
								style={{ ...styles.modeCard, ...(on() ? styles.readyOn : {}) }}
								onClick={() => !on() && props.onTeamPlay(t.mode)}
							>
								<span style={styles.modeMark}>
									<Show when={on()}>
										<span style={styles.modeDot} />
									</Show>
								</span>
								<span style={styles.modeWords}>
									<span style={styles.modeLabel}>{t.label}</span>
									<span style={styles.modeAbout}>{t.about}</span>
								</span>
							</button>
						)
					}}
				</For>
			</div>
			<div style={styles.sectionTitle}>What to play?</div>
			<div style={styles.modeList}>
				<For each={ROUND_KINDS}>
					{(k) => {
						const on = () => props.starter.roundKind === k.mode
						return (
							<button
								type="button"
								aria-pressed={on() ? 'true' : 'false'}
								style={{ ...styles.modeCard, ...(on() ? styles.readyOn : {}) }}
								onClick={() => !on() && props.onRoundKind(k.mode)}
							>
								<span style={styles.modeMark}>
									<Show when={on()}>
										<span style={styles.modeDot} />
									</Show>
								</span>
								<span style={styles.modeWords}>
									<span style={styles.modeLabel}>{k.label}</span>
									<span style={styles.modeAbout}>{k.about}</span>
								</span>
							</button>
						)
					}}
				</For>
			</div>
			{/* Only races are raced: minigames have no Scoop Mode or Baby Mode. */}
			<Show when={props.starter.roundKind !== 'minigames'}>
				<div style={styles.sectionTitle}>How to race?</div>
				<div style={styles.modeList}>
					<For each={GAME_MODES}>
						{(m) => {
							const on = () => props.starter.gameMode === m.mode
							return (
								<button
									type="button"
									aria-pressed={on() ? 'true' : 'false'}
									style={{
										...styles.modeCard,
										...(on() ? styles.readyOn : {}),
									}}
									onClick={() => !on() && props.onGameMode(m.mode)}
								>
									<span style={styles.modeMark}>
										<Show when={on()}>
											<span style={styles.modeDot} />
										</Show>
									</span>
									<span style={styles.modeWords}>
										<span style={styles.modeLabel}>{m.label}</span>
										<span style={styles.modeAbout}>{m.about}</span>
									</span>
								</button>
							)
						}}
					</For>
				</div>
			</Show>
			<div style={styles.sectionTitle}>How far?</div>
			<div style={styles.modeList}>
				<For each={ROOM_MODES}>
					{(m) => {
						const on = () => props.starter.roomMode === m.mode
						return (
							<button
								type="button"
								aria-pressed={on() ? 'true' : 'false'}
								style={{ ...styles.modeCard, ...(on() ? styles.readyOn : {}) }}
								onClick={() => !on() && props.onMode(m.mode)}
							>
								<span style={styles.modeMark}>
									<Show when={on()}>
										<span style={styles.modeDot} />
									</Show>
								</span>
								<span style={styles.modeWords}>
									<span style={styles.modeLabel}>{m.label}</span>
									<span style={styles.modeAbout}>
										{roomModeAbout(m, props.starter.roundKind)}
									</span>
								</span>
							</button>
						)
					}}
				</For>
			</div>
		</>
	)
}

/** The Starter's button between Rounds, going on now: to what. */
function nextLabel(view: PadView) {
	if (roomModeInfo(view.roomMode).picks)
		return view.choosing?.picked !== undefined
			? 'Next Round now'
			: 'Pick the next course'
	if (view.rounds && view.round >= view.rounds) return 'To the Podium'
	return 'Next Round now'
}

/**
 * The Starter's pause menu, on their phone, as the big screen has it:
 * carrying on, the Host's sound effects and music, its Voice in a minigame
 * with any, its Markers, back to the
 * lobby, and ending the Room, which takes a second tap to be sure.
 */
function PauseSheet(props: {
	view: PadView
	onResume: () => void
	onItem: (item: PauseItem) => void
}) {
	const [ending, setEnding] = createSignal(false)
	const onOff = (on: boolean | undefined) => (on ? 'On' : 'Off')
	return (
		<div style={styles.pauseSheet}>
			<div style={styles.heading}>Paused</div>
			<button type="button" style={styles.bigButton} onClick={props.onResume}>
				Resume
			</button>
			<div style={styles.pauseItems}>
				<button
					type="button"
					style={styles.pauseItem}
					onClick={() => props.onItem('effects')}
				>
					<span>Sound effects</span>
					<span>{onOff(props.view.sound?.effects)}</span>
				</button>
				<button
					type="button"
					style={styles.pauseItem}
					onClick={() => props.onItem('music')}
				>
					<span>Music</span>
					<span>{onOff(props.view.sound?.music)}</span>
				</button>
				<Show when={props.view.sound?.voice !== undefined}>
					<button
						type="button"
						style={styles.pauseItem}
						onClick={() => props.onItem('voice')}
					>
						<span>Voice</span>
						<span>{onOff(props.view.sound?.voice)}</span>
					</button>
				</Show>
				<button
					type="button"
					style={styles.pauseItem}
					onClick={() => props.onItem('markers')}
				>
					<span>Markers</span>
					<span>{props.view.sound?.arrows ? 'Arrows' : 'Labels'}</span>
				</button>
				<button
					type="button"
					style={styles.pauseItem}
					onClick={() => props.onItem('lobby')}
				>
					Back to the lobby
				</button>
				<button
					type="button"
					style={{
						...styles.pauseItem,
						...(ending() ? { background: 'var(--bus-red)' } : {}),
					}}
					onClick={() => (ending() ? props.onItem('end') : setEnding(true))}
				>
					{ending() ? 'Tap again to end it' : 'End the Room'}
				</button>
			</div>
		</div>
	)
}

/**
 * Pick and Choose, between Rounds: whoever's picking the next course, and
 * how long they've got. To them, every course, to tap one; in a Mixup,
 * races and minigames both, asked which first, so it's not one long list.
 */
function ChoosingScreen(props: {
	choosing: NonNullable<PadView['choosing']>
	onPick: (course: number) => void
	/** Races or minigames, in a Mixup (none: asked again), for the big screen to show the same. */
	onKind: (kind?: PlayKind) => void
	/** Waiting on someone else to pick: a reaction to send up the big screen. */
	onReact?: (reaction: Reaction) => void
}) {
	const who = () => props.choosing.name || `P${props.choosing.number}`
	const isMinigame = (i: number) => !!props.choosing.minigames?.includes(i)
	const ofKind = (kind: PlayKind) =>
		props.choosing.pool.filter((i) => isMinigame(i) === (kind === 'minigame'))
	/** Races and minigames both on offer: asked which first. */
	const mixed = () => ofKind('race').length > 0 && ofKind('minigame').length > 0
	/**
	 * Which they're picking from: theirs, here, so it's straight there; to
	 * start with, as the big screen has it, or what they've picked already.
	 */
	const [kind, setKind] = createSignal<PlayKind | undefined>(
		untrack(() => {
			const picked = props.choosing.picked
			if (props.choosing.kind) return props.choosing.kind
			if (picked === undefined) return undefined
			return isMinigame(picked) ? 'minigame' : 'race'
		}),
	)
	const choose = (next?: PlayKind) => {
		navigator.vibrate?.(15)
		setKind(next)
		props.onKind(next)
	}
	const asking = () => mixed() && !kind()
	const list = () => {
		const k = kind()
		return mixed() && k ? ofKind(k) : props.choosing.pool
	}
	const picking = () =>
		asking()
			? 'A race, or a minigame?'
			: mixed() && kind() === 'minigame'
				? 'Pick the next minigame'
				: 'Pick the next course'
	const theirs = () => {
		const k = props.choosing.kind
		return k ? ` a ${k}` : ''
	}
	return (
		<div style={styles.choosing}>
			<div style={styles.heading}>
				{props.choosing.you ? picking() : `${who()} is picking${theirs()}…`}
			</div>
			<div style={styles.text}>
				{props.choosing.ahead
					? props.choosing.picked !== undefined
						? 'Picked! Change it till the next Round starts'
						: 'For after this Round · take your time'
					: `${props.choosing.secondsLeft ?? 0}s left${
							props.choosing.you
								? ' · one of the least raced if time runs out'
								: ''
						}`}
			</div>
			<Show when={props.choosing.you && asking()}>
				<div style={styles.kindList}>
					<For each={['race', 'minigame'] as const}>
						{(k) => {
							const count = () => ofKind(k).length
							return (
								<button
									type="button"
									style={styles.kindButton}
									onClick={() => choose(k)}
								>
									<span style={styles.kindName}>
										{k === 'race' ? 'Race' : 'Minigame'}
									</span>
									<span style={styles.courseNote}>
										{count()} {k === 'race' ? 'course' : 'minigame'}
										{count() === 1 ? '' : 's'}
									</span>
								</button>
							)
						}}
					</For>
				</div>
			</Show>
			<Show when={props.choosing.you && !asking() && props.choosing.courses}>
				{(courses) => (
					<div style={styles.courseList}>
						<Show when={mixed()}>
							<button
								type="button"
								style={{ ...styles.courseButton, ...styles.courseBack }}
								onClick={() => choose(undefined)}
							>
								← {kind() === 'race' ? 'Minigames instead' : 'Races instead'}
							</button>
						</Show>
						<For each={list()}>
							{(i) => {
								const name = courses()[i]
								const played = () => playedNote(props.choosing.played, i)
								const mine = () => props.choosing.picked === i
								return (
									<button
										type="button"
										style={{
											...styles.courseButton,
											...(played().dim && !mine() ? { opacity: 0.6 } : {}),
											...(mine() ? styles.coursePicked : {}),
										}}
										onClick={() => props.onPick(i)}
									>
										{name}
										<Show when={mine() ? '✓ Picked' : played().note}>
											{(note) => (
												<span style={styles.courseNote}>{note()}</span>
											)}
										</Show>
									</button>
								)
							}}
						</For>
					</div>
				)}
			</Show>
			<Show when={!props.choosing.you && props.onReact}>
				{(react) => (
					<div style={styles.reactions}>
						<ReactionBar title="While you wait" onReact={react()} />
					</div>
				)}
			</Show>
		</div>
	)
}

/**
 * Between Rounds, the big words: how they did in a race ("Beat the bus!"),
 * with the bar over it saying where they came, so it isn't said twice.
 */
function betweenHeading(view: PadView) {
	if (view.stage === 'results' && view.status === 'finished' && !view.minigame)
		return view.gameMode === 'baby' ? 'Finished!' : 'Beat the bus!'
	return statusText(view)
}

/** Between Rounds: their points, and what's next, counting down to it as the big screen does. */
function betweenText(view: PadView) {
	if (view.stage !== 'results') return `${pts(view.points)} · next Round soon`
	if (view.next && view.nextIn)
		return `${pts(view.points)} · ${view.next} in ${view.nextIn}…`
	const last = view.rounds && view.round >= view.rounds
	const done = view.rounds
		? `Round ${view.round} of ${view.rounds} done`
		: `Round ${view.round} done`
	return `${pts(view.points)} · ${last ? 'the Podium’s next' : done}`
}

/**
 * The Starter's, between Rounds of a go that repeats: ending it for
 * everyone. Small, under Next Round now, and a second tap to be sure.
 */
function FinishButton(props: { onFinish: () => void }) {
	const [sure, setSure] = createSignal(false)
	return (
		<button
			type="button"
			style={{
				...styles.smallButton,
				...(sure() ? { background: 'var(--bus-red)' } : {}),
			}}
			onClick={() => (sure() ? props.onFinish() : setSure(true))}
		>
			{sure() ? 'Tap again to finish' : 'Finish here'}
		</button>
	)
}

/** Runners to pick from, under a heading: and, for their own, making one. */
interface PickerGroup {
	title: string
	runners: Playable[]
	make?: boolean
}

/** Whether two things from the Host are the same, whether or not they're the same object. */
const sameJson = <T,>(a: T, b: T) => JSON.stringify(a) === JSON.stringify(b)

function Picker(props: {
	groups: PickerGroup[]
	taken: string[]
	mine: string | undefined
	colour: string
	onPick: (runner: Playable) => void
	/** Making a runner of their own. */
	onMake: () => void
	/** Changing one of theirs. */
	onEdit: (runner: CustomRunner) => void
	onCancel?: () => void
}) {
	return (
		<div style={styles.picker}>
			<div style={{ ...styles.pickerTop, background: props.colour }}>
				<span>Select Character</span>
				<Show when={props.onCancel}>
					<button
						type="button"
						style={styles.smallButton}
						onClick={props.onCancel}
					>
						Back
					</button>
				</Show>
			</div>
			<div style={styles.grid}>
				<For each={props.groups} keyed={false}>
					{(group) => (
						<Show when={group().make || group().runners.length}>
							<div style={styles.groupTitle}>{group().title}</div>
							<Show when={group().make}>
								<div style={styles.cardWrap}>
									<button
										type="button"
										style={{ ...styles.card, ...styles.makeCard }}
										onClick={props.onMake}
									>
										<div style={{ ...styles.cardRunner, ...styles.makePlus }}>
											+
										</div>
										<span style={styles.cardName}>Make your own</span>
									</button>
								</div>
							</Show>
							<For each={group().runners}>
								{(runner) => (
									<PickerCard
										runner={runner}
										// Someone else's custom runners have their phone's id in
										// theirs, so only the club's, the unlocked and the big
										// screen's can be taken from under you.
										taken={props.taken.includes(runner.id)}
										mine={props.mine === runner.id}
										onPick={() => props.onPick(runner)}
										onEdit={props.onEdit}
									/>
								)}
							</For>
						</Show>
					)}
				</For>
			</div>
		</div>
	)
}

/** One runner to pick, running: tapped, it's them. */
function PickerCard(props: {
	runner: Playable
	taken: boolean
	mine: boolean
	onPick: () => void
	onEdit: (runner: CustomRunner) => void
}) {
	return (
		<div style={styles.cardWrap}>
			<button
				type="button"
				style={freshStyle({
					...styles.card,
					...(props.taken ? styles.cardTaken : {}),
					...(props.mine ? { 'border-color': '#ffd23f' } : {}),
				})}
				disabled={props.taken}
				onClick={props.onPick}
			>
				<div style={styles.cardRunner}>
					<RunStrip
						run={props.runner.sprite.run}
						width={props.runner.sprite.width}
						height={props.runner.sprite.height}
						scale={1.5}
						stride={0.9}
					/>
				</div>
				<span style={styles.cardName}>{props.runner.name}</span>
				<Show when={props.taken}>
					<span style={styles.takenTag}>Taken</span>
				</Show>
			</button>
			<Show when={props.runner.custom}>
				{(custom) => (
					<button
						type="button"
						aria-label={`Change ${props.runner.name}`}
						style={styles.editTag}
						onClick={() => props.onEdit(custom())}
					>
						Edit
					</button>
				)}
			</Show>
		</div>
	)
}

function Message(props: {
	title: string
	text: string
	children?: JSX.Element
}) {
	return (
		<div style={styles.centre}>
			<div style={styles.heading}>{props.title}</div>
			<div style={styles.text}>{props.text}</div>
			{props.children}
		</div>
	)
}

const styles = {
	page: {
		position: 'fixed',
		inset: 0,
		display: 'flex',
		'flex-direction': 'column',
		background:
			'linear-gradient(to bottom, var(--sky-blue-top), var(--sky-blue-bottom))',
		color: 'var(--ink)',
		'font-family': 'var(--font-pixel)',
		'padding-top': 'env(safe-area-inset-top)',
		'padding-bottom': 'env(safe-area-inset-bottom)',
	},
	centre: {
		flex: 1,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		// In the middle if it fits, and scrolled from the top if not (sideways, or the keyboard up).
		'justify-content': 'safe center',
		'overflow-y': 'auto',
		'min-height': 0,
		gap: '14px',
		padding: '20px',
		'text-align': 'center',
	},
	heading: { 'font-size': '30px' },
	text: { 'font-size': '18px', opacity: 0.8, 'max-width': '320px' },
	/** Their name and the Room Code, asked together. */
	entry: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '12px',
		width: '100%',
		'max-width': '260px',
		'text-align': 'left',
	},
	codeInput: {
		width: '100%',
		'box-sizing': 'border-box',
		background: 'white',
		color: 'var(--ink)',
		padding: '10px 0 6px',
		'font-family': 'var(--font-pixel)',
		'font-size': '40px',
		'letter-spacing': '8px',
		'text-align': 'center',
		'text-transform': 'uppercase',
		border: '4px solid var(--ink)',
		'user-select': 'text',
		'-webkit-user-select': 'text',
	},
	bigButton: {
		padding: '12px 26px',
		background: 'var(--ink)',
		color: 'white',
		border: '4px solid white',
		'box-shadow': '0 0 0 4px var(--ink)',
		'font-family': 'var(--font-pixel)',
		'font-size': '24px',
	},
	readyOn: { background: '#ffd23f', color: 'var(--ink)' },
	startOff: { opacity: 0.45 },
	/** Round the lobby's scrolling part: room for the strip saying there's more. */
	scrollRoom: {
		position: 'relative',
		flex: 1,
		'min-height': 0,
		display: 'flex',
		'flex-direction': 'column',
	},
	/** Over the bottom of the lobby, above Start: there's more down there. */
	moreBelow: {
		position: 'absolute',
		left: 0,
		right: 0,
		bottom: 0,
		height: '36px',
		display: 'flex',
		'align-items': 'flex-end',
		// To the right, clear of the lists' titles on the left.
		'justify-content': 'flex-end',
		'padding-right': '24px',
		'padding-bottom': '6px',
		'box-sizing': 'border-box',
		'pointer-events': 'none',
		background:
			'linear-gradient(to bottom, transparent, rgba(15, 31, 41, 0.35))',
	},
	/** On a tag of its own, so it doesn't read as part of a list's title. */
	moreBelowTag: {
		padding: '3px 10px 4px',
		background: 'var(--ink)',
		color: 'white',
		border: '2px solid white',
		'font-size': '14px',
	},
	/** The lobby: scrolled, if it doesn't fit, and in the middle if it does. */
	scroll: {
		flex: 1,
		'min-height': 0,
		display: 'flex',
		'flex-direction': 'column',
		'overflow-y': 'auto',
		'touch-action': 'pan-y',
	},
	scrolled: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '18px',
		width: '100%',
		'max-width': '480px',
		margin: '0 auto',
		padding: '16px 16px 20px',
		'box-sizing': 'border-box',
	},
	/** Who they are: their runner, to tap to change, and their name. */
	youCard: {
		display: 'flex',
		'align-items': 'stretch',
		gap: '14px',
		width: '100%',
		padding: '12px',
		'box-sizing': 'border-box',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'box-shadow': '0 0 0 3px var(--ink)',
	},
	/**
	 * Their runner, cropped to the box: one too wide for it (August and his
	 * pram) keeps its front, the runner, and loses the back.
	 */
	youRunner: {
		display: 'flex',
		'align-items': 'flex-end',
		width: '96px',
		'min-height': '120px',
		'flex-shrink': 0,
		overflow: 'hidden',
		padding: 0,
		border: '3px solid white',
		background:
			'linear-gradient(to bottom, var(--sky-blue-top), var(--sky-blue-bottom) 80%, var(--grass-green) 80%)',
	},
	youWords: {
		flex: 1,
		'min-width': 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'flex-start',
		gap: '8px',
	},
	runsAs: { 'font-size': '14px', opacity: 0.75 },
	/** Team Mode: Red and Blue, side by side. */
	teamRow: {
		display: 'flex',
		gap: '12px',
		width: 'min(100%, 560px)',
	},
	teamButton: {
		flex: 1,
		'min-height': '48px',
		color: 'white',
		border: '3px solid white',
		'box-shadow': '0 0 0 3px var(--ink)',
		'font-family': 'var(--font-pixel)',
		'font-size': '20px',
		'text-shadow': '2px 2px 0 var(--ink)',
	},
	outlineButton: {
		'min-height': '40px',
		padding: '4px 12px 5px',
		background: 'transparent',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '16px',
	},
	nameField: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '5px',
		width: '100%',
	},
	nameLabel: { 'font-size': '13px', opacity: 0.75 },
	nameInput: {
		width: '100%',
		height: '46px',
		padding: '4px 10px 0',
		'box-sizing': 'border-box',
		background: 'white',
		color: 'var(--ink)',
		border: '3px solid #ffd23f',
		outline: 'none',
		'border-radius': 0,
		'font-family': 'var(--font-pixel)',
		// 16px or more, or iOS zooms in on it.
		'font-size': '20px',
		'user-select': 'text',
		'-webkit-user-select': 'text',
	},
	sectionTitle: {
		'align-self': 'flex-start',
		'font-size': '18px',
		'margin-bottom': '-8px',
	},
	leaveLink: {
		padding: '6px 12px 7px',
		background: 'none',
		border: 'none',
		color: 'var(--ink)',
		'font-family': 'var(--font-pixel)',
		'font-size': '15px',
		'text-decoration': 'underline',
		opacity: 0.8,
	},
	/** Always in reach, under the lobby: ready or not, or Start. */
	footer: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '6px',
		padding: '12px 16px 10px',
		background: 'rgba(15, 31, 41, 0.12)',
		'border-top': '4px solid var(--ink)',
	},
	footerButton: {
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		gap: '14px',
		width: 'min(100%, 448px)',
		'min-height': '60px',
		padding: '8px 16px',
		background: 'var(--ink)',
		color: 'white',
		border: '4px solid white',
		'box-shadow': '0 0 0 4px var(--ink)',
		'font-family': 'var(--font-pixel)',
		'font-size': '24px',
	},
	/** On a short screen (a phone on its side): thinner, for more of the lobby. */
	footerShort: { padding: '5px 16px' },
	footerButtonShort: { 'min-height': '44px', padding: '2px 16px' },
	footerNote: {
		'font-size': '14px',
		opacity: 0.8,
		'text-align': 'center',
	},
	/** The ready switch: a knob that's left, off, or right, on. */
	switchTrack: {
		position: 'relative',
		width: '48px',
		height: '26px',
		'flex-shrink': 0,
		'box-sizing': 'border-box',
		border: '3px solid currentColor',
		'margin-bottom': '4px',
	},
	switchTrackOn: { background: '#3fb950' },
	switchKnob: {
		position: 'absolute',
		top: '2px',
		left: '2px',
		width: '16px',
		height: '16px',
		background: 'currentColor',
		transition: 'left 0.12s steps(3)',
	},
	switchKnobOn: { left: '24px', background: 'white' },
	/** Changing their name, over everything: dimmed behind. */
	sheetBack: {
		position: 'absolute',
		inset: 0,
		'z-index': 5,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		padding: '70px 16px 0',
		background: 'rgba(15, 31, 41, 0.6)',
	},
	sheet: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'stretch',
		gap: '10px',
		width: 'min(100%, 420px)',
		padding: '14px',
		'box-sizing': 'border-box',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
	},
	sheetDone: {
		'min-height': '48px',
		padding: '6px 16px',
		background: '#ffd23f',
		color: 'var(--ink)',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '20px',
	},
	/** The ways a Room can go: one under another on a phone, two by two on a computer. */
	modeList: {
		display: 'grid',
		'grid-template-columns': 'repeat(auto-fit, minmax(250px, 1fr))',
		gap: '12px',
		width: 'min(100%, 560px)',
		padding: '3px',
		'box-sizing': 'border-box',
	},
	modeCard: {
		display: 'flex',
		'align-items': 'center',
		gap: '12px',
		'min-height': '60px',
		padding: '7px 12px 8px',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'box-shadow': '0 0 0 3px var(--ink)',
		'font-family': 'var(--font-pixel)',
		'text-align': 'left',
	},
	/** A square that's filled in when it's the one. */
	modeMark: {
		display: 'grid',
		'place-items': 'center',
		width: '22px',
		height: '22px',
		'flex-shrink': 0,
		border: '3px solid currentColor',
		'box-sizing': 'border-box',
		'margin-bottom': '3px',
	},
	modeDot: { width: '10px', height: '10px', background: 'currentColor' },
	modeWords: {
		flex: 1,
		'min-width': 0,
		display: 'flex',
		'flex-direction': 'column',
		gap: '3px',
	},
	modeLabel: { 'font-size': '20px', 'line-height': 1 },
	modeAbout: { 'font-size': '13px', opacity: 0.8 },
	/** Where the race is watched: two halves of one switch. */
	watch: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '6px',
		width: '100%',
	},
	watchLabel: { 'font-size': '18px' },
	watchOptions: {
		display: 'grid',
		'grid-template-columns': '1fr 1fr',
		width: '100%',
		border: '3px solid white',
		'box-shadow': '0 0 0 3px var(--ink)',
		background: 'var(--ink)',
	},
	watchOption: {
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		gap: '8px',
		'min-height': '48px',
		padding: '6px 8px 7px',
		background: 'transparent',
		color: 'white',
		border: 'none',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
	},
	homeLink: {
		'margin-top': '8px',
		color: 'var(--ink)',
		'font-size': '16px',
	},
	smallButton: {
		padding: '6px 12px 7px',
		background: 'rgba(15, 31, 41, 0.85)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '15px',
	},
	controller: {
		position: 'relative',
		flex: 1,
		display: 'flex',
		'flex-direction': 'column',
		'min-height': 0,
	},
	bar: {
		display: 'flex',
		'align-items': 'center',
		gap: '12px',
		padding: '8px 14px',
		color: 'white',
		'text-shadow': '2px 2px 0 var(--ink)',
		'border-bottom': '4px solid var(--ink)',
	},
	/** Their number and name: tapped, to change their name. */
	who: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'flex-start',
		gap: '2px',
		'min-width': 0,
		padding: 0,
		background: 'none',
		border: 'none',
		color: 'inherit',
		'text-shadow': 'inherit',
		'font-family': 'var(--font-pixel)',
		'text-align': 'left',
	},
	whoTop: { 'font-size': '13px' },
	whoName: { 'white-space': 'nowrap', 'line-height': 1.1 },
	pencil: { 'margin-left': '6px', 'font-size': '0.75em', opacity: 0.85 },
	/** Tight enough that two lines ("Not ready yet") fit the bar's height, so it stays put as it changes. */
	status: {
		'margin-left': 'auto',
		'font-size': '20px',
		'line-height': 1.1,
		'text-align': 'right',
	},
	/** Between Rounds, the heading and their points: side by side if there's room, stacked if not. */
	betweenTop: {
		display: 'flex',
		'flex-wrap': 'wrap',
		'justify-content': 'center',
		'align-items': 'baseline',
		gap: '4px 16px',
		'padding-inline': '16px',
		'text-align': 'center',
	},
	/** A minigame's name and what to do in it, in the sky over the arrows. */
	minigameHint: {
		'min-height': 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		'justify-content': 'center',
		gap: '8px',
		padding: '12px 16px 0',
		'text-align': 'center',
	},
	/** Between Rounds: in the middle if it fits, and scrolled from the top if not (a phone on its side). */
	lobby: {
		flex: 1,
		'min-height': 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		'justify-content': 'safe center',
		gap: '16px',
		'padding-block': '12px',
		'box-sizing': 'border-box',
		'overflow-y': 'auto',
		'touch-action': 'pan-y',
	},
	/** At the Podium: how it went, over the buttons to run about with. */
	podium: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '8px',
		padding: '10px 0',
	},
	/** Watching: the reaction buttons, across the phone. */
	reactions: { width: '100%', padding: '0 16px', 'box-sizing': 'border-box' },
	mirror: {
		display: 'flex',
		'justify-content': 'center',
		'border-bottom': '4px solid var(--ink)',
		background: 'var(--ink)',
	},
	/** Out of touch with the big screen a moment: getting back in. */
	/** Lost touch for a moment: saying so, and a way out if it doesn't come back. */
	reconnecting: {
		position: 'absolute',
		left: '50%',
		top: '140px',
		transform: 'translateX(-50%)',
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '10px',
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
	/** Ready: settings shown as they are, greyed, not to be changed till they're not. */
	locked: {
		opacity: 0.45,
		filter: 'grayscale(0.7)',
		cursor: 'not-allowed',
	},
	/** A Round on its start screen: who's to start it, over the top, leaving the buttons to press. */
	/** Who's to start it, on a minigame's goals card: as `starting`, but in with them. */
	prompt: {
		padding: '6px 14px 7px',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '16px',
		'white-space': 'nowrap',
	},
	starting: {
		position: 'absolute',
		// Under the bar along the top, not over their name.
		top: '84px',
		left: '50%',
		transform: 'translateX(-50%)',
		padding: '6px 14px 7px',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
		'white-space': 'nowrap',
		'pointer-events': 'none',
		'z-index': 3,
	},
	pauseButton: {
		width: '48px',
		height: '48px',
		'flex-shrink': 0,
		padding: '4px 0 0',
		background: 'rgba(255, 255, 255, 0.85)',
		border: '3px solid var(--ink)',
		color: 'var(--ink)',
		'font-family': 'var(--font-pixel)',
		'font-size': '22px',
		'line-height': 1,
		'text-shadow': 'none',
	},
	pauseSheet: {
		position: 'absolute',
		inset: 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		'justify-content': 'center',
		gap: '18px',
		padding: '20px',
		background: 'rgba(15, 31, 41, 0.92)',
		color: 'white',
		'z-index': 5,
	},
	pauseItems: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '10px',
		width: '100%',
		'max-width': '320px',
	},
	pauseItem: {
		display: 'flex',
		'justify-content': 'space-between',
		gap: '12px',
		padding: '10px 14px',
		background: 'rgba(15, 31, 41, 0.85)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
	},
	choosing: {
		flex: 1,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '10px',
		padding: '16px 14px',
		'min-height': 0,
	},
	courseList: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '8px',
		width: '100%',
		'max-width': '360px',
		'overflow-y': 'auto',
		'min-height': 0,
		flex: 1,
	},
	courseButton: {
		display: 'flex',
		'justify-content': 'space-between',
		'align-items': 'center',
		gap: '10px',
		'flex-shrink': 0,
		padding: '12px 14px',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
		'text-align': 'left',
	},
	courseNote: { 'font-size': '12px', opacity: 0.8, 'white-space': 'nowrap' },
	/** Picked ahead, for after this Round. */
	coursePicked: { background: '#ffd23f', color: 'var(--ink)' },
	/** Back to asking races or minigames. */
	courseBack: { 'font-size': '15px', background: 'rgba(15, 31, 41, 0.6)' },
	/** Asked first, in a Mixup: races, or minigames. */
	kindList: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '14px',
		width: '100%',
		'max-width': '360px',
		flex: 1,
		'justify-content': 'center',
	},
	kindButton: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '8px',
		padding: '28px 14px',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
	},
	kindName: { 'font-size': '30px' },
	paused: {
		position: 'absolute',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		background: 'rgba(15, 31, 41, 0.6)',
		color: 'white',
		'font-size': '40px',
	},
	picker: {
		flex: 1,
		display: 'flex',
		'flex-direction': 'column',
		'min-height': 0,
	},
	pickerTop: {
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'space-between',
		padding: '8px 14px',
		color: 'white',
		'font-size': '22px',
		'text-shadow': '2px 2px 0 var(--ink)',
		'border-bottom': '4px solid var(--ink)',
	},
	grid: {
		flex: 1,
		'overflow-y': 'auto',
		'touch-action': 'pan-y',
		display: 'grid',
		'grid-template-columns': 'repeat(auto-fill, minmax(78px, 1fr))',
		gap: '8px',
		padding: '12px',
		'align-content': 'start',
	},
	card: {
		position: 'relative',
		flex: 1,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '4px',
		padding: '0 0 6px',
		background: 'rgba(15, 31, 41, 0.9)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		overflow: 'hidden',
	},
	cardTaken: { opacity: 0.4 },
	cardWrap: { position: 'relative', display: 'flex' },
	makeCard: {
		background: 'rgba(15, 31, 41, 0.6)',
		'border-style': 'dashed',
	},
	/** Where the runner would be, on Make Your Own. */
	makePlus: {
		'align-items': 'center',
		background: 'none',
		'font-size': '36px',
		'line-height': 1,
	},
	/** A runner's name, under them: up to two lines, the same height on every card. */
	cardName: {
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		height: '2.3em',
		padding: '0 4px',
		'font-size': '11px',
		'line-height': 1.1,
		'text-align': 'center',
		'overflow-wrap': 'anywhere',
	},
	/** Over each group of runners, the whole way across. */
	groupTitle: {
		'grid-column': '1 / -1',
		'margin-top': '4px',
		color: 'white',
		'font-size': '15px',
		'text-shadow': '2px 2px 0 var(--ink)',
	},
	editTag: {
		position: 'absolute',
		top: '4px',
		left: '4px',
		padding: '2px 5px',
		background: 'var(--ink)',
		color: 'white',
		border: '2px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '11px',
	},
	cardRunner: {
		display: 'flex',
		'align-items': 'flex-end',
		'justify-content': 'center',
		'align-self': 'stretch',
		height: '56px',
		background:
			'linear-gradient(to bottom, var(--sky-blue-top), var(--sky-blue-bottom) 75%, var(--grass-green) 75%)',
	},
	takenTag: {
		position: 'absolute',
		top: '4px',
		right: '4px',
		padding: '2px 4px 0',
		background: 'var(--bus-red)',
		'font-size': '11px',
	},
} satisfies Record<string, JSX.CSSProperties>
