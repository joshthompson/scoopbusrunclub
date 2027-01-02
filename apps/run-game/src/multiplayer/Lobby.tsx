import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, onCleanup, onSettled } from 'solid-js'
import { paintedArt } from '../courses/kit/pixelArt'
import { TEAM_COLOURS, TEAM_NAMES } from '../game/teams'
import { touchScreen } from '../input'
import { play } from '../sfx'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { Key } from '../ui/Key'
import { OUTLINED, OUTLINED_FLAT, Panel } from '../ui/Menu'
import { RunStrip } from '../ui/RunStrip'
import { nameSize } from '../ui/RunnerStage'
import { NameDialog, typing } from './NameDialog'
import { QrCode } from './QrCode'
import { createLocalPlayers } from './localPlayers'
import { OFFICIAL_MAX_PLAYERS, maxPlayers } from './maxPlayers'
import {
	type GameMode,
	type RoomMode,
	type RoundKind,
	type TeamPlay,
	padLink,
} from './protocol'
import {
	type HostRoom,
	type Seat,
	seatLabel,
	seatName,
	seatPlayable,
} from './room'
import {
	GAME_MODES,
	ROOM_MODES,
	ROUND_KINDS,
	TEAM_PLAYS,
	roomModeAbout,
	roomModeNote,
} from './roomModes'

/** A pencil's size, in cells, drawn at 2 px a cell. */
const PENCIL_CELLS = 9

/**
 * A pencil, slanted, its point down to the left: lead and bare wood at its
 * point, yellow along it (shaded on its underside), a metal band, and a pink
 * eraser. Beside your name in the lobby, to change it.
 */
const PENCIL = paintedArt(PENCIL_CELLS, PENCIL_CELLS, (x, y) => {
	const end = PENCIL_CELLS - 0.5
	// How far along it from its point, bottom left, and how far off its middle.
	const along = (x - 0.5 - (y - end)) / 2
	const across = (x - 0.5 + (y - end)) / 2
	// Sharpened to a point.
	if (Math.abs(across) > Math.min(1, along * 0.6 + 0.2)) return undefined
	if (along < 1) return '#1d1d1d'
	if (along < 2.5) return '#f2c9a0'
	if (along < 6) return across > 0.4 ? '#c9971c' : '#ffd23f'
	if (along < 7) return '#c9d0d8'
	return '#ef6fb4'
})

/** What "How to race" says when it's all minigames: nothing's raced, so there's no Baby Mode to pick. */
const NOT_RACED = { label: 'No racing', note: 'Minigames only' }

/** How a Room can go, for the Starter to choose: M to go through them, or click. */
const MODES = ROOM_MODES

/**
 * Where a Room fills up: its Room Code and QR code for phones, and a card for
 * each Player as they join and pick who they'll be. The first to join is the
 * Starter: they choose how it goes, and start it once everyone else who's
 * picked is ready. At the big screen, that's here; on a phone, on theirs.
 */
export function Lobby(props: {
	room: HostRoom
	/** How the Room goes, chosen by its Starter. */
	mode: RoomMode
	/** How it goes, chosen here before anyone's joined. */
	onMode: (mode: RoomMode) => void
	/** How its Rounds are raced, and choosing it here before anyone's joined. */
	gameMode: GameMode
	onGameMode: (mode: GameMode) => void
	/** What its Rounds are, and choosing it here before anyone's joined. */
	roundKind: RoundKind
	onRoundKind: (kind: RoundKind) => void
	/** Free For All or Team Mode, and choosing it here before anyone's joined. */
	teamPlay: TeamPlay
	onTeamPlay: (play: TeamPlay) => void
	/** Whether the Starter can start it: everyone else who's picked is ready. */
	canStart: boolean
	/** Seconds until the first Round, once the Starter's started it. */
	startingIn: number | undefined
	/** Why it isn't starting yet. */
	waitingFor: string
	onLeave: () => void
}) {
	const { room } = props
	const local = createLocalPlayers(
		room,
		() => props.mode,
		() => props.teamPlay === 'teams',
	)
	/**
	 * Whether how it goes can be chosen here: the Starter's at the big screen,
	 * or nobody's joined yet. A Starter on a phone chooses on theirs.
	 */
	const choosesHere = () => room.starter()?.kind !== 'phone'
	const chooseMode = (mode: RoomMode) => {
		const starter = room.starter()
		if (!starter) return props.onMode(mode)
		room.chooseModeAs(starter.id, mode)
	}
	const chooseGameMode = (mode: GameMode) => {
		const starter = room.starter()
		if (!starter) return props.onGameMode(mode)
		room.chooseGameModeAs(starter.id, mode)
	}
	const chooseRoundKind = (kind: RoundKind) => {
		const starter = room.starter()
		if (!starter) return props.onRoundKind(kind)
		room.chooseRoundKindAs(starter.id, kind)
	}
	const chooseTeamPlay = (play: TeamPlay) => {
		const starter = room.starter()
		if (!starter) return props.onTeamPlay(play)
		room.chooseTeamPlayAs(starter.id, play)
	}
	const coarse = touchScreen()
	const link = padLink(room.code)
	/** Asking before the Room's closed, with others in it: they'd all be dropped. */
	const [confirming, setConfirming] = createSignal(false)
	/** Back to the menu: at once with nobody else here, or once it's asked. */
	const leave = () => {
		if (room.seats.filter((s) => !s.dropped).length < 2) return props.onLeave()
		setConfirming(true)
	}
	/** How the Room goes is set once it's counting down: see `OptionPicker`'s `locked`. */
	const choosable = () => choosesHere() && props.startingIn === undefined

	const onKey = (event: KeyboardEvent) => {
		// Typing a name: its letters aren't the lobby's keys.
		if (typing()) return
		// Asking (its own keys, while it has focus): nothing under it changes.
		if (confirming()) return
		if (event.key === 'Escape') {
			play('back')
			// Counting down to the first Round: stopped, not the Room left.
			const starter = room.starter()
			if (props.startingIn !== undefined && starter) room.cancelAs(starter.id)
			else leave()
		}
		// M, for mode: the next one along.
		if ((event.key === 'm' || event.key === 'M') && choosable()) {
			play('move')
			chooseMode(nextMode(props.mode))
		}
		// G, for game: Scoop Mode or Baby Mode. Not for minigames, which aren't raced.
		if (
			(event.key === 'g' || event.key === 'G') &&
			choosable() &&
			props.roundKind !== 'minigames'
		) {
			play('move')
			chooseGameMode(nextGameMode(props.gameMode))
		}
		// R, for Rounds: races, minigames, or a mixup.
		if ((event.key === 'r' || event.key === 'R') && choosable()) {
			play('move')
			chooseRoundKind(nextRoundKind(props.roundKind))
		}
		// T, for teams: Free For All or Team Mode.
		if ((event.key === 't' || event.key === 'T') && choosable()) {
			play('move')
			chooseTeamPlay(nextTeamPlay(props.teamPlay))
		}
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	return (
		<>
			<LobbyView
				canJoinHere
				seats={room.seats}
				bots={room.bots().filter((b) => !b.benched)}
				starter={room.starter()?.id}
				mode={props.mode}
				choosesHere={choosesHere()}
				onMode={chooseMode}
				gameMode={props.gameMode}
				onGameMode={chooseGameMode}
				roundKind={props.roundKind}
				onRoundKind={chooseRoundKind}
				teamPlay={props.teamPlay}
				onTeamPlay={chooseTeamPlay}
				onTeam={(seat, team) => {
					play('move')
					room.switchTeam(seat.id, team)
				}}
				canStart={props.canStart}
				startingIn={props.startingIn}
				waitingFor={props.waitingFor}
				leaveLabel="← Menu"
				onLeave={leave}
				here={(seat) => seat.kind !== 'phone'}
				onStart={() => {
					const starter = room.starter()
					if (starter) play(room.startAs(starter.id) ? 'select' : 'back')
				}}
				onCycle={(seat, by) => {
					play('move')
					local.cycle(seat, by)
				}}
				onReady={(seat) => {
					play('select')
					room.setReady(seat.id, !seat.ready)
				}}
				onCancel={() => {
					const starter = room.starter()
					if (starter) room.cancelAs(starter.id)
				}}
				onRename={(seat, name) => {
					room.update(seat.id, (s) => {
						s.name = name || undefined
					})
					room.tellPhones()
				}}
				side={
					<Panel style={SIDE_PANEL}>
						<div style={styles.joinLabel}>Room</div>
						<div style={styles.code}>{room.code}</div>
						<div style={styles.qr}>
							<QrCode text={link} size={104} />
						</div>
						<div style={styles.joinHint}>Scan to join</div>
						<div style={styles.keysHint}>
							Another computer:
							<br />
							Multi Player › Join Game
						</div>
						{/* On a touch screen, its button in place of the keys: both don't fit, on the fixed stage. */}
						<Show
							when={coarse}
							fallback={
								<div style={styles.keysHint}>
									Join here: <Key size="xs">W</Key> or <Key size="xs">↑</Key>
									<br />
									or <Key size="xs">A</Key> on a gamepad
									<br />
									<Key size="xs">S</Key> or <Key size="xs">↓</Key> leaves your
									seat
								</div>
							}
						>
							<Show when={!room.seats.some((s) => s.id === 'touch')}>
								<button
									type="button"
									style={styles.touchJoin}
									onClick={() => local.joinOnTouch()}
								>
									Play on this screen
								</button>
							</Show>
						</Show>
					</Panel>
				}
			/>
			<Show when={confirming()}>
				<ConfirmDialog
					title="Close the Room?"
					text="Everyone playing will be dropped."
					confirm="Close Room"
					onConfirm={props.onLeave}
					onCancel={() => setConfirming(false)}
				/>
			</Show>
		</>
	)
}

/**
 * The panel down the lobby's left, for whatever's put there: over Teams,
 * as tall as there's room for, and flat, its outline only (a Panel's drop
 * shadow, so big beside the cards, is left off).
 */
export const SIDE_PANEL: JSX.CSSProperties = {
	flex: 1,
	'min-height': 0,
	'align-items': 'center',
	'justify-content': 'center',
	gap: '4px',
	padding: '10px 10px',
	'box-shadow': '0 0 0 4px var(--ink)',
}

/** The other way of racing, for G to switch between them. */
export const nextGameMode = (mode: GameMode) =>
	GAME_MODES[
		(GAME_MODES.findIndex((m) => m.mode === mode) + 1) % GAME_MODES.length
	].mode

/** What a Room's Rounds can be after `kind`, for R to go through them. */
export const nextRoundKind = (kind: RoundKind) =>
	ROUND_KINDS[
		(ROUND_KINDS.findIndex((k) => k.mode === kind) + 1) % ROUND_KINDS.length
	].mode

/** Free For All, or Team Mode, after `play`: for T to switch between them. */
export const nextTeamPlay = (play: TeamPlay) =>
	TEAM_PLAYS[
		(TEAM_PLAYS.findIndex((t) => t.mode === play) + 1) % TEAM_PLAYS.length
	].mode

/** The way a Room can go after `mode`, for M to go through them. */
export const nextMode = (mode: RoomMode) =>
	MODES[(MODES.findIndex((m) => m.mode === mode) + 1) % MODES.length].mode

/**
 * The lobby as the Host shows it, and so as a computer that's joined the
 * Room shows it too: every Player's card, how the Room's going, and why it
 * isn't starting yet, with `side` down the left. Only the seats it's told
 * are `here` can be changed from it.
 */
export function LobbyView(props: {
	seats: Seat[]
	/** Team Mode's bots, making up a team a Player short: in the boxes after the Players'. */
	bots?: Seat[]
	/** Whether someone can join from this screen's keyboard: the Host, not a computer that's already joined. */
	canJoinHere?: boolean
	/** The Starter's seat. */
	starter: string | undefined
	mode: RoomMode
	/** Whether how it goes can be chosen here. */
	choosesHere: boolean
	onMode: (mode: RoomMode) => void
	gameMode: GameMode
	onGameMode: (mode: GameMode) => void
	roundKind: RoundKind
	onRoundKind: (kind: RoundKind) => void
	teamPlay: TeamPlay
	onTeamPlay: (play: TeamPlay) => void
	/** A Player here over to `team`, in Team Mode: none, if nobody can be from this screen. */
	onTeam?: (seat: Seat, team: number) => void
	canStart: boolean
	startingIn: number | undefined
	waitingFor: string
	leaveLabel: string
	onLeave: () => void
	/** Down the left: how to join, at the Host; how you're playing, joined. */
	side: JSX.Element
	/** Whether a seat's Player is here, to pick and get ready with it. */
	here: (seat: Seat) => boolean
	/** This computer's own seat, joined: marked as theirs. */
	you?: string
	onStart: () => void
	onCycle: (seat: Seat, by: number) => void
	onReady: (seat: Seat) => void
	/** What a Player here goes by, changed: blank, "Player 2" (see `seatName`). */
	onRename: (seat: Seat, name: string) => void
	/** Stopping the countdown to the first Round: here if its Starter is (see `choosesHere`). */
	onCancel: () => void
}) {
	/** On a touch screen: no keys to name, as it's tapped. */
	const touch = touchScreen()
	/** Whose name's being changed, in its dialog, if anyone's. */
	const [naming, setNaming] = createSignal<string>()
	const namingSeat = () => props.seats.find((s) => s.id === naming())
	/** The keys still free to join with, for the next empty box: none if both halves are taken. */
	const joinKeys = () => {
		const w = !props.seats.some((s) => s.id === 'wasd')
		const up = !props.seats.some((s) => s.id === 'arrows')
		if (w && up)
			return (
				<>
					<Key size="xs">W</Key> or <Key size="xs">↑</Key>
				</>
			)
		if (w) return <Key size="xs">W</Key>
		if (up) return <Key size="xs">↑</Key>
		return undefined
	}
	/**
	 * How many boxes: 8, till they're all taken, and then one more than are
	 * taken, so there's always one to join in, if the Room takes more (see
	 * `setMaxPlayers`). A joined computer, not knowing, has none spare past 8.
	 */
	const boxes = () => {
		const taken = props.seats.length + (props.bots?.length ?? 0)
		if (taken < OFFICIAL_MAX_PLAYERS) return OFFICIAL_MAX_PLAYERS
		return taken < maxPlayers() ? taken + 1 : taken
	}
	/** The boxes' space, measured: they're laid out to be as big as they'll fit in it. */
	const [space, setSpace] = createSignal({ width: 0, height: 0 })
	let slots: HTMLDivElement | undefined
	onSettled(() => {
		if (!slots) return
		const measure = () =>
			slots &&
			setSpace({ width: slots.clientWidth, height: slots.clientHeight })
		measure()
		const watch = new ResizeObserver(measure)
		watch.observe(slots)
		return () => watch.disconnect()
	})
	const grid = () => gridFor(boxes(), space())
	/** Who chooses how it goes, if it's not chosen here: the Starter, wherever they are. */
	const chosenBy = () => {
		if (props.choosesHere) return undefined
		const at = props.seats.findIndex((s) => s.id === props.starter)
		return at < 0 ? 'Starter picks' : `P${at + 1} picks`
	}
	return (
		<div style={styles.screen}>
			<div style={styles.top}>
				<button
					type="button"
					style={styles.back}
					onClick={() => {
						play('back')
						props.onLeave()
					}}
				>
					{props.leaveLabel}
				</button>
				<div style={styles.title}>Multi Player</div>
			</div>

			<div style={styles.body}>
				{/* How to join, or how you're playing; and under it, whom everyone plays for. */}
				<div style={styles.left}>
					{props.side}
					<OptionPicker
						caption="Teams"
						keyName={touch ? undefined : 'T'}
						options={TEAM_PLAYS}
						value={props.teamPlay}
						onPick={props.onTeamPlay}
						chosenBy={chosenBy()}
						locked={props.startingIn !== undefined}
					/>
				</div>

				<div style={styles.right}>
					<div
						ref={slots}
						style={{
							...styles.slots,
							'grid-template-columns': `repeat(${grid().columns}, 1fr)`,
							'grid-template-rows': `repeat(${grid().rows}, 1fr)`,
							gap: `${grid().gap}px`,
							'--box-zoom': grid().zoom,
						}}
					>
						<For each={Array.from({ length: boxes() }, (_, i) => i)}>
							{(i) => (
								<Show
									// Dropped: an empty box, as far as anyone can see.
									when={!props.seats[i]?.dropped && props.seats[i]}
									fallback={
										<Show
											when={props.bots?.[i - props.seats.length]}
											fallback={
												<div style={styles.emptySlot}>
													P{i + 1}
													{/* The next free box: how to get into it, by whichever keys are still free. */}
													<Show
														when={
															props.canJoinHere &&
															!touch &&
															i === props.seats.length
														}
													>
														<Show when={joinKeys()}>
															{(keys) => (
																<div style={styles.joinSlotHint}>
																	Press {keys()} to join
																</div>
															)}
														</Show>
													</Show>
												</div>
											}
										>
											{(bot) => <BotCard bot={bot()} number={i + 1} />}
										</Show>
									}
								>
									{(seat) => (
										<SeatCard
											seat={seat()}
											number={i + 1}
											here={props.here(seat())}
											you={props.you === seat().id}
											starter={props.starter === seat().id}
											canStart={props.canStart}
											starting={props.startingIn !== undefined}
											team={
												props.teamPlay === 'teams'
													? (seat().team ?? 0)
													: undefined
											}
											onTeam={
												props.onTeam &&
												props.here(seat()) &&
												props.startingIn === undefined
													? () =>
															props.onTeam?.(
																seat(),
																(seat().team ?? 0) === 0 ? 1 : 0,
															)
													: undefined
											}
											onStart={props.onStart}
											onCycle={(by) => props.onCycle(seat(), by)}
											onReady={() => props.onReady(seat())}
											onRename={() => {
												play('select')
												setNaming(seat().id)
											}}
										/>
									)}
								</Show>
							)}
						</For>
					</div>

					<div style={styles.options}>
						<OptionPicker
							caption="What to play"
							keyName={touch ? undefined : 'R'}
							options={ROUND_KINDS}
							value={props.roundKind}
							onPick={props.onRoundKind}
							chosenBy={chosenBy()}
							locked={props.startingIn !== undefined}
						/>
						<OptionPicker
							caption="How far"
							keyName={touch ? undefined : 'M'}
							options={MODES.map((m) => ({
								...m,
								note: roomModeNote(m, props.roundKind),
								about: roomModeAbout(m, props.roundKind),
							}))}
							value={props.mode}
							onPick={props.onMode}
							chosenBy={chosenBy()}
							locked={props.startingIn !== undefined}
						/>
						<OptionPicker
							caption="How to race"
							keyName={touch ? undefined : 'G'}
							options={GAME_MODES}
							value={props.gameMode}
							onPick={props.onGameMode}
							chosenBy={chosenBy()}
							locked={props.startingIn !== undefined}
							off={props.roundKind === 'minigames' ? NOT_RACED : undefined}
						/>
					</div>

					<div style={styles.status}>
						<Show
							when={props.startingIn !== undefined}
							fallback={props.waitingFor}
						>
							<span>Starting in {props.startingIn}…</span>
							{/* Whoever started it, here, can stop it: Esc does too. */}
							<Show when={props.choosesHere}>
								<button
									type="button"
									style={styles.cancel}
									onClick={() => {
										play('back')
										props.onCancel()
									}}
								>
									{touch ? 'Cancel' : 'Cancel (Esc)'}
								</button>
							</Show>
						</Show>
					</div>
				</div>
			</div>
			<Show when={namingSeat()}>
				{(seat) => (
					<NameDialog
						who={`P${props.seats.indexOf(seat()) + 1}`}
						colour={seat().colour}
						name={seat().name ?? ''}
						placeholder={`Player ${props.seats.indexOf(seat()) + 1}`}
						onName={(name) => props.onRename(seat(), name)}
						onClose={() => setNaming(undefined)}
					/>
				)}
			</Show>
		</div>
	)
}

/** A box's size as it's drawn with 8 of them, in two rows of four: anything less, it's zoomed out to fit. */
const BOX_WIDTH = 165
const BOX_HEIGHT = 150
const BOX_GAP = 10

/**
 * How `boxes` are laid out in `space`: in as many columns (four or more)
 * as makes them biggest, each zoomed out from its usual size to fit. Two
 * rows of four, as it's always been, for 8.
 */
function gridFor(boxes: number, space: { width: number; height: number }) {
	if (boxes <= OFFICIAL_MAX_PLAYERS || !space.width || !space.height)
		return { columns: 4, rows: 2, gap: BOX_GAP, zoom: 1 }
	let best = { columns: 4, rows: 2, gap: BOX_GAP, zoom: 0 }
	for (let columns = 4; columns <= boxes; columns++) {
		const rows = Math.ceil(boxes / columns)
		// Spaced less, as they get smaller.
		const fit = (gap: number) =>
			Math.min(
				(space.width - gap * (columns - 1)) / columns / BOX_WIDTH,
				(space.height - gap * (rows - 1)) / rows / BOX_HEIGHT,
				1,
			)
		const gap = Math.max(4, Math.round(BOX_GAP * fit(BOX_GAP)))
		const zoom = fit(gap)
		if (zoom > best.zoom + 0.001) best = { columns, rows, gap, zoom }
	}
	return { ...best, zoom: Math.floor(best.zoom * 100) / 100 }
}

/**
 * An arrow, in pixels, pointing the way it goes: `facing` 1 right, -1 left.
 * Drawn, not a letter, so it's square in the middle of its button.
 */
function PixelArrow(props: { facing: 1 | -1 }) {
	return (
		<svg
			width={10}
			height={18}
			viewBox="0 0 5 9"
			shape-rendering="crispEdges"
			aria-hidden="true"
			style={{
				display: 'block',
				transform: props.facing < 0 ? 'scaleX(-1)' : undefined,
			}}
		>
			<For each={[0, 1, 2, 3, 4]}>
				{(x) => <rect x={x} y={x} width={1} height={9 - 2 * x} fill="white" />}
			</For>
		</svg>
	)
}

/** One of what a setting can be: in a word, a few more under it, and all about it in its dialog. */
interface PickerOption<M extends string> {
	mode: M
	label: string
	note: string
	about: string
}

/**
 * One of how the Room's set, under the cards: what it's on, with arrows
 * either side to go through the rest (or its key), and a pip for each.
 * Tapped in the middle, every one of them, big, to pick from: the arrows
 * are small on a phone. Only its Starter can change it: anywhere else, it
 * just says who does.
 */
function OptionPicker<M extends string>(props: {
	caption: string
	/** The key that goes to the next one: none on a touch screen. */
	keyName?: string
	options: PickerOption<M>[]
	value: M
	onPick: (mode: M) => void
	/** Who chooses it instead, if it can't be chosen here. */
	chosenBy?: string
	/** Set, for now: counting down to the first Round. Dimmed, with no arrows, like `chosenBy`. */
	locked?: boolean
	/** What it says instead, if it doesn't count for now: greyed out, and nobody can change it. */
	off?: { label: string; note: string }
}) {
	const [open, setOpen] = createSignal(false)
	/** Not to be changed here: by someone else, or by nobody. */
	const fixed = () =>
		props.chosenBy !== undefined || props.off !== undefined || !!props.locked
	const at = () =>
		Math.max(
			0,
			props.options.findIndex((o) => o.mode === props.value),
		)
	const current = () => props.options[at()]
	const step = (by: 1 | -1) => {
		play('move')
		const count = props.options.length
		props.onPick(props.options[(at() + by + count) % count].mode)
	}
	const arrow = (by: 1 | -1) => (
		<Show when={!fixed()}>
			<button
				type="button"
				class="seat-arrow"
				aria-label={`${by < 0 ? 'Previous' : 'Next'}: ${props.caption}`}
				style={styles.optionArrow}
				onClick={() => step(by)}
			>
				<PixelArrow facing={by} />
			</button>
		</Show>
	)
	return (
		<div
			style={{
				...styles.option,
				...(props.chosenBy || props.locked ? styles.optionLocked : {}),
				...(props.off ? styles.optionOff : {}),
			}}
		>
			<div style={styles.optionCaption}>
				{props.caption}
				{/* Who picks it, if not here; or its key, in yellow, like the
				    choices' row: greyed, while it's off, but kept, so the
				    caption's no shorter. */}
				<Show
					when={!props.off && props.chosenBy}
					fallback={
						<Show when={props.keyName}>
							{(key) => (
								<Key size="xs" tone={props.off ? 'off' : 'accent'}>
									{key()}
								</Key>
							)}
						</Show>
					}
				>
					{(by) => <span style={styles.chosenBy}>{by()}</span>}
				</Show>
			</div>
			<Show when={!props.off}>
				<div style={styles.optionPips}>
					<For each={props.options}>
						{(o) => (
							<span
								style={{
									...styles.pip,
									...(o.mode === props.value ? styles.pipOn : {}),
								}}
							/>
						)}
					</For>
				</div>
			</Show>
			{arrow(-1)}
			<Show
				when={!fixed()}
				fallback={
					<div
						style={{
							...styles.optionValue,
							...(props.off ? styles.optionValueOff : {}),
						}}
					>
						<span style={styles.optionLabel}>
							{(props.off ?? current()).label}
						</span>
						<span style={styles.optionNote}>
							{(props.off ?? current()).note}
						</span>
					</div>
				}
			>
				<button
					type="button"
					aria-label={`${props.caption}: ${current().label}. Choose`}
					style={{ ...styles.optionValue, ...styles.optionOpen }}
					onClick={() => {
						play('select')
						setOpen(true)
					}}
				>
					<span style={styles.optionLabel}>{current().label}</span>
					<span style={styles.optionNote}>{current().note}</span>
				</button>
			</Show>
			{arrow(1)}
			<Show when={open()}>
				<OptionDialog
					caption={props.caption}
					options={props.options}
					value={props.value}
					onPick={(mode) => {
						play('select')
						props.onPick(mode)
						setOpen(false)
					}}
					onClose={() => {
						play('back')
						setOpen(false)
					}}
				/>
			</Show>
		</div>
	)
}

/**
 * Every one of a setting's options, big, over the lobby: tap one (or
 * ↑ ↓ and Enter) to pick it, or off it (or Esc) to leave it as it is.
 * Its keys are its own: none of them gets to the lobby.
 */
function OptionDialog<M extends string>(props: {
	caption: string
	options: PickerOption<M>[]
	value: M
	onPick: (mode: M) => void
	onClose: () => void
}) {
	let list: HTMLDivElement | undefined
	const buttons = () => [...(list?.querySelectorAll('button') ?? [])]
	// The one it's on, focused, for the keys.
	onSettled(() => {
		buttons()[
			Math.max(
				0,
				props.options.findIndex((o) => o.mode === props.value),
			)
		]?.focus()
	})
	const move = (by: number) => {
		const all = buttons()
		const at = all.indexOf(document.activeElement as HTMLButtonElement)
		play('move')
		all[(at + by + all.length) % all.length]?.focus()
	}
	return (
		// Fixed to the stage, which is scaled (and so holds it): over the whole lobby.
		<div
			style={styles.dialogBack}
			onClick={(event) => {
				if (event.target === event.currentTarget) props.onClose()
			}}
			onKeyDown={(event) => {
				// Kept from the lobby, whose keys these all are too.
				event.stopPropagation()
				if (event.key === 'Escape') props.onClose()
				if (event.key === 'ArrowUp' || event.key === 'w') move(-1)
				if (event.key === 'ArrowDown' || event.key === 's') move(1)
			}}
		>
			<Panel style={styles.dialog}>
				<div style={styles.dialogTitle}>{props.caption}</div>
				<div ref={list} style={styles.dialogList}>
					<For each={props.options}>
						{(o) => (
							<button
								type="button"
								class="seat-arrow"
								aria-pressed={o.mode === props.value ? 'true' : 'false'}
								style={{
									...styles.dialogOption,
									...(o.mode === props.value ? styles.dialogOptionOn : {}),
								}}
								onClick={() => props.onPick(o.mode)}
							>
								<span style={styles.dialogLabel}>{o.label}</span>
								<span style={styles.dialogAbout}>{o.about}</span>
							</button>
						)}
					</For>
				</div>
				<button
					type="button"
					style={styles.dialogClose}
					onClick={() => props.onClose()}
				>
					Close
				</button>
			</Panel>
		</div>
	)
}

/**
 * A Player's team, in Team Mode, on their card, in its colour: a button,
 * over to the other, if they can change it here.
 */
function TeamTag(props: { team: number; onSwitch?: () => void }) {
	const style = () => ({
		...styles.teamTag,
		background: TEAM_COLOURS[props.team] ?? TEAM_COLOURS[0],
	})
	const name = () => TEAM_NAMES[props.team] ?? TEAM_NAMES[0]
	return (
		<Show
			when={props.onSwitch}
			fallback={<span style={style()}>{name()}</span>}
		>
			{(onSwitch) => (
				<button
					type="button"
					class="seat-arrow"
					title={`Over to ${TEAM_NAMES[props.team === 0 ? 1 : 0]}`}
					aria-label={`Team ${name()}: over to ${TEAM_NAMES[props.team === 0 ? 1 : 0]}`}
					style={{ ...style(), cursor: 'pointer' }}
					onClick={() => onSwitch()()}
				>
					{name()} ⇄
				</button>
			)}
		</Show>
	)
}

/**
 * A bot, in Team Mode, making up a team a Player short: who it's playing
 * as, and its team, in a Player's box. Nothing to pick or ready: it's
 * ready, and gone again when a Player joins its team in its place.
 */
function BotCard(props: { bot: Seat; number: number }) {
	const runner = () => seatPlayable(props.bot)
	const name = () => seatName(props.bot, props.number)
	return (
		<div style={{ ...styles.card, 'border-color': '#ffd23f' }}>
			<div style={{ ...styles.cardTop, background: props.bot.colour }}>
				<span>P{props.number}</span>
				<span style={{ 'font-size': '13px' }}>{seatLabel(props.bot)}</span>
			</div>
			<div style={styles.cardRunner}>
				<TeamTag team={props.bot.team ?? 0} />
				<Show when={runner()}>
					{(runner) => (
						<RunStrip
							run={runner().sprite.run}
							width={runner().sprite.width}
							height={runner().sprite.height}
							scale={2}
							stride={0.4}
						/>
					)}
				</Show>
			</div>
			<div
				style={{
					...styles.cardName,
					'font-size': `${nameSize(name(), [20, 16, 13])}px`,
				}}
			>
				<span style={styles.cardNameText}>{name()}</span>
			</div>
			<div style={styles.cardState}>Evening the teams</div>
		</div>
	)
}

/** A Player: who they are, how they're playing, and whether they're ready. */
function SeatCard(props: {
	seat: Seat
	number: number
	/** Whether they're here, to pick and get ready on this card. */
	here: boolean
	/** This computer's own, joined. */
	you: boolean
	/** Whether they're the Starter: they start the Room, here or from their phone. */
	starter: boolean
	canStart: boolean
	/** Counting down to the first Round. */
	starting: boolean
	/** Their team, in Team Mode; and, if they can change it here, over to the other. */
	team?: number
	onTeam?: () => void
	onStart: () => void
	onCycle: (by: number) => void
	onReady: () => void
	/** Opening the dialog to change what they go by. */
	onRename: () => void
}) {
	const runner = () => seatPlayable(props.seat)
	/** What they go by: "Player 2", if they've not said. */
	const name = () => seatName(props.seat, props.number)
	const local = () => props.here
	/** Whether they can still change their name here: here, and not ready yet (or, the Starter, not starting). */
	const canRename = () =>
		local() && (props.starter ? !props.starting : !props.seat.ready)
	return (
		<div
			style={{
				...styles.card,
				'border-color': props.seat.ready ? '#ffd23f' : 'white',
			}}
		>
			<div style={{ ...styles.cardTop, background: props.seat.colour }}>
				<span>P{props.number}</span>
				<Show when={props.starter}>
					<span style={styles.starterBadge}>Starter</span>
				</Show>
				<Show
					when={props.you}
					fallback={
						<span style={{ 'font-size': '13px' }}>{seatLabel(props.seat)}</span>
					}
				>
					<span style={styles.youBadge}>You</span>
				</Show>
			</div>
			<div style={styles.cardRunner}>
				<Show
					when={
						local() && (props.starter ? !props.starting : !props.seat.ready)
					}
				>
					<For each={[-1, 1] as const}>
						{(by) => (
							<button
								type="button"
								class="seat-arrow"
								aria-label={by < 0 ? 'Previous runner' : 'Next runner'}
								style={{
									...styles.cardArrow,
									background: props.seat.colour,
									...(by < 0 ? { left: '6px' } : { right: '6px' }),
								}}
								onClick={() => props.onCycle(by)}
							>
								<PixelArrow facing={by} />
							</button>
						)}
					</For>
				</Show>
				{/* Their team, in Team Mode: clicked, over to the other, if they're here. */}
				<Show when={props.team !== undefined}>
					<TeamTag team={props.team ?? 0} onSwitch={props.onTeam} />
				</Show>
				<Show
					when={runner()}
					fallback={<div style={styles.picking}>Picking…</div>}
				>
					{(runner) => (
						<RunStrip
							run={runner().sprite.run}
							width={runner().sprite.width}
							height={runner().sprite.height}
							scale={2}
							stride={props.seat.ready ? 0.4 : 0.9}
						/>
					)}
				</Show>
			</div>
			<div
				style={{
					...styles.cardName,
					'font-size': `${nameSize(name(), [20, 16, 13])}px`,
				}}
			>
				<span style={styles.cardNameText}>{name()}</span>
				<Show when={canRename() && runner()}>
					<button
						type="button"
						class="seat-arrow"
						aria-label="Change your name"
						title="Change your name"
						style={styles.renameButton}
						onClick={props.onRename}
					>
						<img src={PENCIL} alt="" class="pixelated" style={styles.pencil} />
					</button>
				</Show>
			</div>
			<Show
				when={!props.seat.lostAt}
				fallback={<div style={styles.cardState}>Reconnecting…</div>}
			>
				<Show
					when={local()}
					fallback={
						<div style={styles.cardState}>
							{props.starter
								? props.starting
									? 'Starting…'
									: 'Starts it'
								: props.seat.ready
									? 'Ready!'
									: props.seat.kind === 'phone'
										? 'Not ready yet'
										: 'At the big screen'}
						</div>
					}
				>
					<Show
						when={!props.starter}
						fallback={
							<button
								type="button"
								disabled={!props.canStart || props.starting}
								style={{
									...styles.ready,
									...(props.canStart || props.starting
										? styles.readyOn
										: styles.startOff),
								}}
								onClick={props.onStart}
							>
								{props.starting
									? 'Starting…'
									: props.seat.kind === 'touch'
										? 'Tap: start'
										: 'Jump: start'}
							</button>
						}
					>
						<button
							type="button"
							style={{
								...styles.ready,
								...(props.seat.ready ? styles.readyOn : {}),
							}}
							onClick={props.onReady}
						>
							{props.seat.ready
								? 'Ready!'
								: props.seat.kind === 'touch'
									? 'Tap: ready'
									: 'Jump: ready'}
						</button>
					</Show>
				</Show>
			</Show>
		</div>
	)
}

const styles = {
	/** How the Room's set, side by side under the cards: one short row. */
	/** On the same columns as the cards over them: two each, edge to edge with them. */
	options: {
		display: 'grid',
		'grid-template-columns': 'repeat(6, 1fr)',
		gap: '10px',
		'margin-top': '12px',
		'flex-shrink': 0,
	},
	option: {
		position: 'relative',
		'grid-column': 'span 2',
		'min-width': 0,
		display: 'flex',
		'align-items': 'center',
		// Three in a row: as little room round its words as will do.
		gap: '4px',
		height: '52px',
		padding: '4px 5px',
		'box-sizing': 'border-box',
		background: 'rgba(15, 31, 41, 0.92)',
		border: '3px solid white',
		'box-shadow': '0 0 0 3px var(--ink)',
	},
	optionLocked: { border: '3px solid rgba(255, 255, 255, 0.5)' },
	/** Not counting for now: faded right back. */
	optionOff: { border: '3px solid rgba(255, 255, 255, 0.35)' },
	/** Its words, faded: the box behind them stays solid, so the scenery doesn't show through. */
	optionValueOff: { opacity: 0.5 },
	/** What it is, sat on its top edge, and the key that changes it. */
	optionCaption: {
		position: 'absolute',
		// Up off the box's top edge, clear of the words in it.
		top: '-20px',
		left: '10px',
		display: 'flex',
		'align-items': 'center',
		gap: '6px',
		padding: '2px 6px',
		background: 'var(--ink)',
		color: 'white',
		border: '2px solid white',
		'font-size': '12px',
		'line-height': 1,
		'white-space': 'nowrap',
	},
	/** Who picks it, in its caption, when it's not picked here. */
	chosenBy: {
		padding: '1px 4px 2px',
		// The caption's text sits high to look centred; the key's box mustn't.
		position: 'relative',
		top: '1px',
		background: '#ffd23f',
		color: 'var(--ink)',
		'font-size': '11px',
	},
	/** Which of them it's on: a pip each, top right. */
	optionPips: {
		position: 'absolute',
		top: '-5px',
		right: '10px',
		display: 'flex',
		gap: '3px',
		padding: '0 4px',
		background: 'var(--ink)',
	},
	pip: {
		width: '6px',
		height: '6px',
		background: 'rgba(255, 255, 255, 0.35)',
	},
	pipOn: { background: '#ffd23f' },
	optionArrow: {
		width: '26px',
		height: '30px',
		'flex-shrink': 0,
		padding: 0,
		display: 'grid',
		'place-items': 'center',
		background: 'var(--bus-red)',
		border: '3px solid white',
		'box-shadow': '3px 3px 0 var(--ink)',
	},
	optionValue: {
		flex: 1,
		'min-width': 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '3px',
		'white-space': 'nowrap',
		overflow: 'hidden',
	},
	/** The middle, as a button: what it's on, tapped for all of them. */
	optionOpen: {
		'align-self': 'stretch',
		'justify-content': 'center',
		padding: 0,
		background: 'transparent',
		color: 'white',
		border: 'none',
		'font-family': 'var(--font-pixel)',
		cursor: 'pointer',
	},
	/** A setting's options, big, over the whole lobby. */
	dialogBack: {
		position: 'fixed',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		background: 'var(--overlay-black-50)',
		'z-index': 10,
	},
	dialog: { width: '520px', gap: '10px', padding: '14px 20px' },
	dialogTitle: { 'font-size': '24px' },
	dialogList: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '7px',
		'align-self': 'stretch',
	},
	dialogOption: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'flex-start',
		gap: '5px',
		'min-height': '56px',
		padding: '7px 14px',
		'box-sizing': 'border-box',
		background: 'rgba(255, 255, 255, 0.08)',
		color: 'white',
		border: '3px solid rgba(255, 255, 255, 0.6)',
		'box-shadow': '3px 3px 0 var(--ink)',
		'font-family': 'var(--font-pixel)',
		'text-align': 'left',
		cursor: 'pointer',
	},
	dialogOptionOn: {
		background: 'var(--bus-red)',
		border: '3px solid #ffd23f',
	},
	dialogLabel: { color: '#ffd23f', 'font-size': '22px', 'line-height': 1 },
	dialogAbout: { 'font-size': '15px', 'line-height': 1.2, opacity: 0.9 },
	dialogClose: {
		'align-self': 'flex-end',
		padding: '6px 14px',
		background: 'transparent',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
	},
	optionLabel: {
		color: '#ffd23f',
		'font-size': '15px',
		'line-height': 1,
	},
	optionNote: {
		'font-size': '12px',
		'line-height': 1,
		opacity: 0.95,
	},
	starterBadge: {
		padding: '2px 6px 0',
		background: '#ffd23f',
		color: 'var(--ink)',
		border: '2px solid var(--ink)',
		'font-size': '12px',
		'text-shadow': 'none',
		'white-space': 'nowrap',
	},
	youBadge: {
		padding: '2px 6px 0',
		background: 'white',
		color: 'var(--ink)',
		border: '2px solid var(--ink)',
		'font-size': '12px',
		'text-shadow': 'none',
	},
	startOff: { opacity: 0.5 },
	screen: {
		position: 'absolute',
		inset: 0,
		display: 'flex',
		'flex-direction': 'column',
		padding: '14px 20px 12px',
		'box-sizing': 'border-box',
	},
	top: {
		position: 'relative',
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		height: '40px',
	},
	back: {
		position: 'absolute',
		left: 0,
		padding: '4px 10px',
		background: 'rgba(15, 31, 41, 0.85)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '16px',
	},
	title: { ...OUTLINED, 'font-size': '34px' },
	body: {
		display: 'flex',
		gap: '18px',
		'margin-top': '12px',
		flex: 1,
		'min-height': 0,
	},
	/** Down the left: how to join (or how you're playing), and Teams under it. */
	left: {
		width: '210px',
		'flex-shrink': 0,
		display: 'flex',
		'flex-direction': 'column',
		// Teams' caption sits up off its top edge, clear of the panel.
		gap: '24px',
		'min-height': 0,
		// Teams level with the options beside it: the status line's under them.
		'padding-bottom': '36px',
	},
	/** A Player's team, in Team Mode, in the bottom corner of their card's runner, clear of them. */
	teamTag: {
		position: 'absolute',
		bottom: '4px',
		left: '4px',
		'z-index': 1,
		padding: '1px 6px 2px',
		color: 'white',
		border: '2px solid white',
		'box-shadow': '0 0 0 2px var(--ink)',
		'font-family': 'var(--font-pixel)',
		'font-size': '12px',
		'line-height': 1.2,
		'white-space': 'nowrap',
		'text-shadow': '1px 1px 0 var(--ink)',
	},
	joinLabel: { 'font-size': '16px', opacity: 0.75 },
	code: {
		'font-size': '40px',
		'letter-spacing': '6px',
		color: '#ffd23f',
		'text-shadow': '3px 3px 0 #b33a2a',
		'line-height': 1,
	},
	qr: { padding: '4px', background: 'white', 'margin-top': '4px' },
	joinHint: { 'font-size': '15px', 'text-align': 'center' },
	keysHint: {
		// Into the panel's padding a little: its key caps make each line wider.
		margin: '0 -6px',
		'font-size': '13px',
		'text-align': 'center',
		opacity: 0.9,
		'line-height': 1.45,
	},
	touchJoin: {
		'margin-top': '4px',
		padding: '6px 10px',
		background: '#ffd23f',
		color: 'var(--ink)',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '16px',
	},
	right: {
		flex: 1,
		display: 'flex',
		'flex-direction': 'column',
		gap: '10px',
		'min-width': 0,
	},
	slots: {
		display: 'grid',
		flex: 1,
		'min-height': 0,
		'min-width': 0,
	},
	emptySlot: {
		// Zoomed out to fit, past 8 (see `gridFor`).
		zoom: 'var(--box-zoom, 1)',
		display: 'grid',
		'place-items': 'center',
		'align-content': 'center',
		gap: '8px',
		border: '3px dashed rgba(255, 255, 255, 0.6)',
		background: 'rgba(15, 31, 41, 0.35)',
		color: 'white',
		'font-size': '22px',
	},
	joinSlotHint: {
		'font-size': '13px',
		'text-align': 'center',
		color: 'white',
		padding: '0 8px',
		'line-height': 1.6,
	},
	card: {
		// Zoomed out to fit, past 8 (see `gridFor`).
		zoom: 'var(--box-zoom, 1)',
		position: 'relative',
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		background: 'rgba(15, 31, 41, 0.92)',
		border: '3px solid white',
		'box-shadow': '0 0 0 3px var(--ink)',
		overflow: 'hidden',
		animation: 'panel-in 0.3s cubic-bezier(0.2, 1.4, 0.4, 1) both',
	},
	cardTop: {
		display: 'flex',
		'justify-content': 'space-between',
		'align-items': 'center',
		'align-self': 'stretch',
		padding: '2px 6px 3px',
		'font-size': '16px',
		color: 'white',
		'text-shadow': '2px 2px 0 var(--ink)',
	},
	cardRunner: {
		position: 'relative',
		display: 'flex',
		'align-items': 'flex-end',
		'justify-content': 'center',
		'align-self': 'stretch',
		// What's left of the card, after its name and button.
		flex: 1,
		'min-height': '56px',
		// Stood in the grass, not at its bottom edge, with the horizon up behind them.
		'padding-bottom': '14px',
		'box-sizing': 'border-box',
		background:
			'linear-gradient(to bottom, var(--sky-blue-top), var(--sky-blue-bottom) 62%, var(--grass-green) 62%)',
	},
	/** Either side of the runner: in the Player's colour, an arrow in it. */
	cardArrow: {
		position: 'absolute',
		top: '50%',
		'margin-top': '-19px',
		width: '30px',
		height: '36px',
		padding: 0,
		display: 'grid',
		'place-items': 'center',
		border: '3px solid white',
		'box-shadow': '3px 3px 0 var(--ink)',
		'z-index': 1,
	},
	picking: {
		'align-self': 'center',
		color: 'var(--ink)',
		'font-size': '16px',
	},
	cardName: {
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		'align-self': 'stretch',
		height: '28px',
		padding: '2px 4px 0',
		'flex-shrink': 0,
		'white-space': 'nowrap',
		overflow: 'hidden',
		'line-height': 1,
	},
	cardNameText: {
		'min-width': 0,
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
	},
	/** Beside their name, to change it: a pencil. */
	renameButton: {
		'flex-shrink': 0,
		'margin-left': '4px',
		padding: '0 2px',
		background: 'transparent',
		color: 'white',
		border: 'none',
		'line-height': 0,
		cursor: 'pointer',
	},
	pencil: {
		display: 'block',
		width: `${PENCIL_CELLS * 2}px`,
		height: `${PENCIL_CELLS * 2}px`,
	},
	cardState: {
		display: 'flex',
		'align-items': 'center',
		height: '30px',
		'margin-bottom': '6px',
		'flex-shrink': 0,
		'font-size': '14px',
		opacity: 0.85,
	},
	ready: {
		height: '30px',
		'flex-shrink': 0,
		'margin-bottom': '6px',
		padding: '3px 8px 4px',
		background: 'transparent',
		color: 'white',
		border: '2px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '14px',
	},
	readyOn: {
		background: '#ffd23f',
		color: 'var(--ink)',
	},
	/** Beside the countdown, placed from the middle, so the words stay where the line's always are. */
	cancel: {
		position: 'absolute',
		left: 'calc(50% + 110px)',
		top: '-4px',
		padding: '2px 10px 3px',
		background: 'rgba(15, 31, 41, 0.9)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '16px',
		'text-shadow': 'none',
		'vertical-align': 'middle',
	},
	status: {
		...OUTLINED_FLAT,
		position: 'relative',
		'text-align': 'center',
		'font-size': '22px',
		height: '26px',
	},
} satisfies Record<string, JSX.CSSProperties>
