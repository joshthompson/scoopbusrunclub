import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, onCleanup, onSettled } from 'solid-js'
import { TEAM_COLOURS, TEAM_NAMES } from '../game/teams'
import type { Controls } from '../input'
import type { Playable } from '../runners/playable'
import { inTeam, inTeamPictures } from '../runners/raceShirts'
import { play } from '../sfx'
import { AutoScroll } from '../ui/AutoScroll'
import { OUTLINED, OUTLINED_FLAT } from '../ui/Menu'
import { RunStrip } from '../ui/RunStrip'
import { Medal, ordinal, pts } from './Medal'
import { NameTag, hatRise, tagOver } from './NameTag'
import { PodiumPlay, type PodiumStart } from './PodiumPlay'
import { PODIUM_BACK, PodiumScene } from './PodiumScene'
import {
	type Placing,
	standingsOf,
	teamStandingsOf,
	winningTeam,
	winningTeamOf,
} from './Results'
import { Worn } from './Worn'
import {
	BUNTING_ROWS,
	PODIUM_CELL,
	STEP_COLUMNS,
	STEP_ROWS,
	STEP_STAND,
	bunting,
	podiumStep,
	teamStep,
	teamStepColumns,
} from './podiumArt'
import { COLOURS, type Seat, seatName, seatPlayable } from './room'

/** The order the steps stand in: 2nd, 1st, 3rd. */
const STEP_ORDER = [1, 0, 2]

/** Frames, 60 a second, as everything on the Podium's stepped. */
const TICK_MS = 1000 / 60
/** How many frames a step takes to rise into place. */
const RISE_TICKS = 30
/** The frame each step starts rising on, by place: third, then second, then first. */
const RISE_FROM = { 3: 0, 2: 12, 1: 24 } as const
/** The last frame of the rise: after it, every step's in place. */
const RISE_END = RISE_FROM[1] + RISE_TICKS

/**
 * How far below its place step `place` still is, `ticks` frames after the
 * Podium opened: at first all of it, hidden in the ground, then rising,
 * slowing as it comes, into place.
 */
function stepSunk(place: 1 | 2 | 3, ticks: number) {
	const t = Math.max(0, Math.min(1, (ticks - RISE_FROM[place]) / RISE_TICKS))
	const eased = 1 - (1 - t) ** 3
	return Math.round((1 - eased) * STEP_ROWS[place - 1] * PODIUM_CELL)
}

/** Confetti: where each bit starts across the screen, how it falls, and its colour. */
const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
	left: Math.random() * 100,
	delay: Math.random() * 1.5,
	fall: 3 + Math.random() * 2.5,
	drift: (Math.random() - 0.5) * 160,
	turn: (Math.random() - 0.5) * 900,
	size: 6 + Math.floor(Math.random() * 3) * 2,
	colour: COLOURS[i % COLOURS.length],
}))

/**
 * The end of a Room's go, out on Haga: the Standings' top three on the
 * Podium, put up on its path, their medals round their necks, everyone
 * else beside it, and the Standings up in the corner, points and all. In
 * Team Mode, won by a team: the whole of it up on one big step, gold
 * medals all round, and the other team down on the ground beside it.
 * Up as long as everyone likes, running about on it: back to the lobby
 * only when the Host, or the Starter, says so.
 */
export function Podium(props: {
	/** How the Room went: Marathon, Backyard Ultra… */
	title: string
	/** Played in Team Mode: the team that won it, said over everything, if one did. */
	teams?: boolean
	rounds: number
	seats: Seat[]
	/** The last Round's, for anyone level on points. */
	placings: Placing[]
	/** Back to the lobby: the Host's, or a joined computer's if it's the Starter's. */
	onLobby?: () => void
	onEnd: () => void
	/** What ending is: the Room, at the Host; leaving it, joined from a computer. */
	endLabel?: string
	/**
	 * Each Player's controls, where they're to hand (at the Host): everyone
	 * runs and jumps about on the Podium with them till it's back to the
	 * lobby. Without them, the top three just run on the spot.
	 */
	controlsFor?: (seat: Seat) => () => Controls
}) {
	const standings = () => standingsOf(props.seats, props.placings)
	const top = () => standings().slice(0, 3)
	/** Team Mode: "Red team wins!", or level, nothing. */
	const winningTeamName = () => {
		const team = winningTeam(props.seats, props.placings)
		return team ? `${team} team wins!` : undefined
	}
	/** Team Mode, won by a team: its number. Level, or not Team Mode, none: the three steps. */
	const won = () =>
		props.teams ? winningTeamOf(props.seats, props.placings) : undefined
	/** The team that won, all of it, in the order they came; and everyone else. */
	const winners = () => standings().filter((s) => (s.team ?? 0) === won())
	const losers = () => standings().filter((s) => (s.team ?? 0) !== won())
	/** Where each starts, run about: the winning team along its step, gold medals all round. */
	const teamStarts = (seat: Seat): PodiumStart | undefined => {
		const at = winners().indexOf(seat)
		return at < 0
			? undefined
			: {
					step: TEAM_STEP,
					along: (at + 0.5) / winners().length,
					place: 1,
					scale: 3,
				}
	}
	/**
	 * Who a seat's Player runs as, called what they go by: "Player 2", by
	 * where they are in the Room, if they've not said (see `seatName`).
	 */
	const named = (seat: Seat) => {
		const runner = seatPlayable(seat)
		const number = props.seats.findIndex((s) => s.id === seat.id) + 1
		// In Team Mode, in their team's colour, as they raced.
		return (
			runner &&
			inTeamPictures(
				{ ...runner, name: seatName(seat, number) },
				props.teams ? (seat.team ?? 0) : undefined,
			)
		)
	}
	/**
	 * As `named`, for running about (see `PodiumPlay`): their pictures marked
	 * for their team, each frame shown in its colour as it's drawn, once
	 * it's made. Its runners are made once, as it starts: off the title, in
	 * a test, before the pictures are.
	 */
	const dressedOf = (seat: Seat) => {
		const runner = seatPlayable(seat)
		const number = props.seats.findIndex((s) => s.id === seat.id) + 1
		return (
			runner &&
			inTeam(
				{ ...runner, name: seatName(seat, number) },
				props.teams ? (seat.team ?? 0) : undefined,
			)
		)
	}
	/** More than 9 in the Standings: wider, for places in two figures ("12th"). */
	const wide = () => standings().length > 9
	const rank = () => ({ ...styles.rank, ...(wide() ? styles.rankWide : {}) })
	/** Whether the `i`th in the Standings is level on points with the one above or below. */
	const level = (i: number) => {
		const all = standings()
		return [all[i - 1], all[i + 1]].some((s) => s?.points === all[i].points)
	}

	onSettled(() => play('cheer'))
	// A crunch of stone as each step starts up out of the ground.
	onSettled(() => {
		// One step, a team's: one crunch.
		const rising = won() === undefined ? ([3, 2, 1] as const) : ([1] as const)
		const rumbles = rising.map((place) =>
			setTimeout(() => play('rubble'), RISE_FROM[place] * TICK_MS),
		)
		return () => {
			for (const rumble of rumbles) clearTimeout(rumble)
		}
	})

	const lobby = props.onLobby && {
		label: 'Back to the lobby ↵',
		choose: () => {
			play('select')
			props.onLobby?.()
		},
	}
	/**
	 * Just the one button, lit: back to the lobby, if there's one to go back
	 * to (the Room's ended from there, after). Without one, a joined computer
	 * that isn't the Starter's, leaving.
	 */
	const button = lobby ?? {
		label: props.endLabel ?? 'End the Room',
		choose: () => {
			play('back')
			props.onEnd()
		},
	}
	let screen: HTMLDivElement | undefined
	let podium: HTMLDivElement | undefined
	/** The top three's steps, by seat, for them to stand on. */
	const steps = new Map<string, HTMLElement>()
	/** And which place each of those is. */
	const placeOf = new Map<string, 1 | 2 | 3>()

	/**
	 * The steps rise into place as it opens, counted in frames from then:
	 * drawn here, and stood on in `PodiumPlay` from the same count, so the
	 * step and whoever's on it go up together.
	 */
	const opened = performance.now()
	const ticksAt = (now: number) => Math.floor((now - opened) / TICK_MS)
	const [ticks, setTicks] = createSignal(0)
	onSettled(() => {
		let raf = 0
		const rise = (now: number) => {
			setTicks(ticksAt(now))
			if (ticksAt(now) <= RISE_END) raf = requestAnimationFrame(rise)
		}
		raf = requestAnimationFrame(rise)
		return () => cancelAnimationFrame(raf)
	})
	/**
	 * The keys: the arrows are for running about, never for the button, and
	 * Enter or Escape is back to the lobby. Without a way back to the lobby
	 * (a joined computer that isn't the Starter's), neither does anything,
	 * so no stray key leaves by surprise: they wait for the Starter.
	 */
	const onKey = (event: KeyboardEvent) => {
		// Space is a jump, not a press of whichever button has the focus.
		if (props.controlsFor && event.key === ' ') event.preventDefault()
		if (event.key === 'Enter' || event.key === 'Escape') {
			event.preventDefault()
			lobby?.choose()
		}
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	return (
		<div style={styles.screen} ref={screen}>
			<PodiumScene />
			<div style={styles.confetti} aria-hidden="true">
				<For each={CONFETTI}>
					{(bit) => (
						<div
							style={{
								...styles.bit,
								left: `${bit.left}%`,
								width: `${bit.size}px`,
								height: `${bit.size / 2}px`,
								background: bit.colour,
								'--drift': `${bit.drift}px`,
								'--turn': `${bit.turn}deg`,
								animation: `confetti-fall ${bit.fall}s linear ${bit.delay}s infinite backwards`,
							}}
						/>
					)}
				</For>
			</div>

			<div style={styles.title}>
				{(props.teams && winningTeamName()) || 'Finished!'}
			</div>
			<div style={styles.subtitle}>
				{props.title} · {props.rounds} Round{props.rounds === 1 ? '' : 's'}
			</div>

			<div style={styles.podium} ref={podium}>
				<Show
					when={won() !== undefined}
					fallback={
						// All three steps, always: one nobody's on, bare, but still
						// there to jump on.
						<For each={STEP_ORDER}>
							{(place) => (
								<Step
									seat={top()[place]}
									named={named}
									place={(place + 1) as 1 | 2 | 3}
									loose={!!props.controlsFor}
									sunk={stepSunk((place + 1) as 1 | 2 | 3, ticks())}
									onStep={(step) => {
										const id = top()[place]?.id ?? `empty:${place + 1}`
										steps.set(id, step)
										placeOf.set(id, (place + 1) as 1 | 2 | 3)
									}}
								/>
							)}
						</For>
					}
				>
					<TeamStep
						team={won() ?? 0}
						winners={winners()}
						losers={losers()}
						named={named}
						loose={!!props.controlsFor}
						sunk={stepSunk(1, ticks())}
						onStep={(step) => {
							steps.set(TEAM_STEP, step)
							placeOf.set(TEAM_STEP, 1)
						}}
					/>
				</Show>
			</div>

			<Show when={props.controlsFor}>
				{(controlsFor) => (
					<PodiumPlay
						standings={standings()}
						starts={won() === undefined ? undefined : teamStarts}
						playableOf={dressedOf}
						still={(now) => ticksAt(now) <= RISE_END}
						controlsFor={controlsFor()}
						steps={() => steps}
						sunk={(id, now) => {
							const place = placeOf.get(id)
							return place ? stepSunk(place, ticksAt(now)) : 0
						}}
						ground={() => podium}
						screen={() => screen}
					/>
				)}
			</Show>

			{/* The Standings, everyone, up in the corner. */}
			<div style={{ ...styles.board, ...(wide() ? styles.boardWide : {}) }}>
				<div style={styles.boardTitle}>Standings</div>
				{/* Team Mode: each team, best first, its points, and who's on it
				    under it, tabbed in, their own (as a team minigame's board).
				    No taller than 8 rows (and the teams'): any more, they scroll. */}
				<AutoScroll
					maxHeight={8 * ROW_HEIGHT + (props.teams ? 2 * TEAM_ROW_HEIGHT : 0)}
				>
					<Show
						when={props.teams}
						fallback={
							<For each={standings()}>
								{(seat, i) => (
									<div style={styles.row}>
										<span style={rank()}>
											<Show when={i() < 3} fallback={ordinal(i() + 1)}>
												<Medal place={(i() + 1) as 1 | 2 | 3} size={1.5} />
											</Show>
										</span>
										<span style={{ ...styles.chip, background: seat.colour }} />
										<span style={styles.rowName}>{named(seat)?.name}</span>
										<span style={styles.rowPoints}>
											{pts(seat.points)}
											<Show when={level(i())}>
												<span title="Level on points: the last Round decided">
													*
												</span>
											</Show>
										</span>
									</div>
								)}
							</For>
						}
					>
						<For each={teamStandingsOf(props.seats, props.placings)}>
							{(team, i) => (
								<div style={i() ? styles.teamNext : undefined}>
									<div style={styles.teamRow}>
										<span style={rank()}>{ordinal(i() + 1)}</span>
										<span
											style={{ ...styles.teamChip, background: team.colour }}
										/>
										<span style={styles.rowName}>{team.name}</span>
										<span style={styles.rowPoints}>{pts(team.points)}</span>
									</div>
									<For each={team.members}>
										{(seat) => (
											<div
												style={{
													...styles.row,
													...styles.member,
													...(wide() ? styles.memberWide : {}),
												}}
											>
												<span
													style={{
														...styles.chip,
														background: seat.colour,
														'box-shadow': `0 0 0 2px ${team.colour}`,
													}}
												/>
												<span style={styles.rowName}>{named(seat)?.name}</span>
												<span style={styles.rowPoints}>{pts(seat.points)}</span>
											</div>
										)}
									</For>
								</div>
							)}
						</For>
					</Show>
				</AutoScroll>
				<Show when={!props.teams && standings().some((_, i) => level(i))}>
					<div style={styles.footnote}>* Level: the last Round decides</div>
				</Show>
			</div>

			<div style={styles.footer}>
				<button type="button" style={styles.button} onClick={button.choose}>
					{button.label}
				</button>
			</div>
		</div>
	)
}

/** A row's height in the Standings, and a team's, with the line over the next. */
const ROW_HEIGHT = 24
const TEAM_ROW_HEIGHT = 26 + 7

/** The winning team's step's id, among the steps (see `PodiumPlay`). */
const TEAM_STEP = 'team'

/**
 * Team Mode, won by a team: the whole of it, side by side, up on one big
 * step, a gold medal round each of their necks; and, unless they're all
 * running about (`loose`, see `PodiumPlay`), the other team stood on the
 * ground either side of it, half each side.
 */
function TeamStep(props: {
	team: number
	/** The winning team, in the order they came; and the other team. */
	winners: Seat[]
	losers: Seat[]
	named: (seat: Seat) => Playable | undefined
	loose?: boolean
	sunk: number
	onStep?: (step: HTMLElement) => void
}) {
	const columns = () => teamStepColumns(props.winners.length)
	const width = () => columns() * PODIUM_CELL
	const points = () => props.winners.reduce((sum, s) => sum + s.points, 0)
	/** How far up from the step's foot its lit top is, stood on. */
	const standsAt = () => (STEP_ROWS[0] - STEP_STAND) * PODIUM_CELL
	const half = () => Math.ceil(props.losers.length / 2)
	const ground = (seats: Seat[]) => (
		<Show when={!props.loose && seats.length}>
			<div style={styles.ground}>
				<For each={seats}>
					{(seat) => <Stood seat={seat} named={props.named} scale={2.5} />}
				</For>
			</div>
		</Show>
	)
	return (
		<>
			{ground(props.losers.slice(0, half()))}
			<div
				style={{
					...styles.column,
					position: 'relative',
					width: `${width()}px`,
					transform: props.sunk ? `translateY(${props.sunk}px)` : undefined,
				}}
			>
				{/* WINNERS, on bunting over them, in their colour: its poles stood
				    on the step's top, coming up out of the ground ahead of it. */}
				<img
					src={bunting(columns(), TEAM_COLOURS[props.team] ?? TEAM_COLOURS[0])}
					alt="Winners"
					class="pixelated"
					style={{
						position: 'absolute',
						left: 0,
						bottom: `${standsAt()}px`,
						width: `${width()}px`,
						height: `${BUNTING_ROWS * PODIUM_CELL}px`,
						'clip-path':
							props.sunk > standsAt()
								? `inset(0 0 ${props.sunk - standsAt()}px 0)`
								: undefined,
					}}
				/>
				<div
					style={{
						display: 'flex',
						'align-items': 'flex-end',
						width: `${width()}px`,
						// Stood on its lit top, in front of the step's back edge.
						'margin-bottom': `${-STEP_STAND * PODIUM_CELL}px`,
						position: 'relative',
						'z-index': 1,
					}}
				>
					<Show when={!props.loose}>
						<For each={props.winners}>
							{(seat) => (
								<div
									style={{
										width: `${width() / props.winners.length}px`,
										display: 'flex',
										'justify-content': 'center',
									}}
								>
									<Stood seat={seat} named={props.named} scale={3} place={1} />
								</div>
							)}
						</For>
					</Show>
				</div>
				<img
					ref={(step) => props.onStep?.(step)}
					src={teamStep(
						props.winners.length,
						TEAM_COLOURS[props.team] ?? TEAM_COLOURS[0],
						TEAM_NAMES[props.team] ?? TEAM_NAMES[0],
						points(),
					)}
					alt={`${TEAM_NAMES[props.team]} team`}
					class="pixelated"
					style={{
						display: 'block',
						width: `${width()}px`,
						height: `${STEP_ROWS[0] * PODIUM_CELL}px`,
						'clip-path': props.sunk
							? `inset(0 0 ${props.sunk}px 0)`
							: undefined,
					}}
				/>
			</div>
			{ground(props.losers.slice(half()))}
		</>
	)
}

/** Someone stood still, running on the spot: their hat on, their medal, if they've one, and their name over them. */
function Stood(props: {
	seat: Seat
	named: (seat: Seat) => Playable | undefined
	scale: number
	place?: 1 | 2 | 3
}) {
	const runner = () => props.named(props.seat)
	return (
		<Show when={runner()}>
			{(r) => (
				<div
					style={{
						position: 'relative',
						width: `${r().sprite.width * props.scale}px`,
						height: `${r().sprite.height * props.scale}px`,
					}}
				>
					<RunStrip
						run={r().sprite.run}
						width={r().sprite.width}
						height={r().sprite.height}
						scale={props.scale}
						stride={props.place ? 0.4 : 0.6}
					/>
					<Worn
						frame={r().sprite.run[0]}
						width={r().sprite.width * props.scale}
						height={r().sprite.height * props.scale}
						scale={props.scale}
						hat={props.seat.hat}
						place={props.place}
						sprite={r().sprite}
					/>
					<NameTag
						colour={props.seat.colour}
						size={11}
						style={tagOver(hatRise(r(), props.seat.hat, props.scale))}
					>
						{r().name}
					</NameTag>
				</div>
			)}
		</Show>
	)
}

/**
 * One Player on their step: them, their medal round their neck, and the
 * step. Or, with nobody for it, the step, bare.
 */
function Step(props: {
	seat: Seat | undefined
	/** Who a seat's Player runs as, called what they go by. */
	named: (seat: Seat) => Playable | undefined
	place: 1 | 2 | 3
	/** Their runner's loose, run about by them (see `PodiumPlay`): only room left for them here. */
	loose?: boolean
	/** How far below its place it still is, rising: whoever's stood on it comes up with it. */
	sunk: number
	onStep?: (step: HTMLElement) => void
}) {
	const runner = () => props.seat && props.named(props.seat)
	const winner = () => props.place === 1
	const scale = () => (winner() ? 3 : 2.5)
	return (
		<div
			style={{
				...styles.column,
				transform: props.sunk ? `translateY(${props.sunk}px)` : undefined,
			}}
		>
			<Show when={runner()}>
				{(r) => (
					<div
						style={{
							position: 'relative',
							width: `${r().sprite.width * scale()}px`,
							height: `${r().sprite.height * scale()}px`,
							// Stood on its lit top, in front of the step's back edge.
							'margin-bottom': `${-STEP_STAND * PODIUM_CELL}px`,
							'z-index': 1,
						}}
					>
						<Show when={!props.loose}>
							<RunStrip
								run={r().sprite.run}
								width={r().sprite.width}
								height={r().sprite.height}
								scale={scale()}
								stride={winner() ? 0.4 : 0.6}
							/>
							<Worn
								frame={r().sprite.run[0]}
								width={r().sprite.width * scale()}
								height={r().sprite.height * scale()}
								scale={scale()}
								hat={props.seat?.hat}
								place={props.place}
								sprite={r().sprite}
							/>
							<NameTag
								colour={props.seat?.colour ?? 'var(--ink)'}
								size={11}
								style={tagOver(hatRise(r(), props.seat?.hat, scale()))}
							>
								{r().name}
							</NameTag>
						</Show>
					</div>
				)}
			</Show>
			{/* Stood on the ground, pixel art, square: their place on it, and
			    their points. */}
			<img
				ref={(step) => props.onStep?.(step)}
				src={podiumStep(props.place, props.seat)}
				alt={`${props.place}`}
				class="pixelated"
				style={{
					display: 'block',
					width: `${STEP_COLUMNS * PODIUM_CELL}px`,
					height: `${STEP_ROWS[props.place - 1] * PODIUM_CELL}px`,
					// Below the podium's foot, rising: hidden, as if in the ground.
					'clip-path': props.sunk ? `inset(0 0 ${props.sunk}px 0)` : undefined,
				}}
			/>
		</div>
	)
}

const styles = {
	screen: {
		position: 'absolute',
		inset: 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		padding: '16px 24px 14px',
		'box-sizing': 'border-box',
		overflow: 'hidden',
	},
	confetti: {
		position: 'absolute',
		inset: 0,
		'pointer-events': 'none',
		overflow: 'hidden',
	},
	bit: { position: 'absolute', top: 0 },
	title: {
		...OUTLINED,
		position: 'relative',
		// In front of everyone running about (`PodiumPlay`'s at 1), tags and all.
		'z-index': 2,
		'font-size': '36px',
		animation: 'title-in 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both',
	},
	subtitle: {
		...OUTLINED_FLAT,
		position: 'relative',
		'z-index': 2,
		'font-size': '18px',
		'margin-top': '4px',
	},
	// Stood on Haga's path, in the middle, at the back of it: everyone runs
	// about along its front, in front of the steps.
	podium: {
		position: 'absolute',
		left: 0,
		right: 0,
		top: 0,
		height: `${PODIUM_BACK}px`,
		width: 'fit-content',
		margin: '0 auto',
		display: 'flex',
		'align-items': 'flex-end',
		'justify-content': 'center',
	},
	column: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		width: '170px',
	},
	/** Team Mode: the other team, stood on the ground beside the winners' step. */
	ground: {
		display: 'flex',
		'align-items': 'flex-end',
		gap: '18px',
		margin: '0 22px',
	},
	chip: {
		display: 'inline-block',
		width: '10px',
		height: '10px',
		border: '2px solid white',
		'vertical-align': 'middle',
	},
	/** The Standings, up in the top right corner. */
	board: {
		position: 'absolute',
		top: '14px',
		right: '16px',
		width: '220px',
		padding: '8px 12px 6px',
		'box-sizing': 'border-box',
		background: 'rgba(15, 31, 41, 0.88)',
		border: '3px solid white',
		'box-shadow': '0 0 0 3px var(--ink), 6px 6px 0 3px rgba(15, 31, 41, 0.35)',
		color: 'white',
		'z-index': 2,
		// In once the steps have risen.
		animation: 'board-in 0.4s ease-out 0.75s both',
	},
	boardTitle: {
		'font-size': '16px',
		color: '#ffd23f',
		'text-align': 'center',
		'margin-bottom': '4px',
	},
	row: {
		display: 'flex',
		'align-items': 'center',
		gap: '6px',
		height: `${ROW_HEIGHT}px`,
		'font-size': '14px',
		'white-space': 'nowrap',
	},
	rank: {
		width: '28px',
		display: 'flex',
		'justify-content': 'center',
		color: '#ffd23f',
	},
	rowName: {
		flex: 1,
		// Cut short, not pushing their points out of the Standings.
		'min-width': 0,
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
	},
	rowPoints: { color: '#ffd23f' },
	/** Team Mode: a team's row, over who's on it. */
	teamRow: {
		display: 'flex',
		'align-items': 'center',
		gap: '6px',
		height: '26px',
		'font-size': '16px',
		'white-space': 'nowrap',
	},
	teamChip: {
		display: 'inline-block',
		width: '12px',
		height: '12px',
		border: '2px solid white',
	},
	/** Someone on a team, under its row: tabbed in, past where the places are. */
	member: { 'padding-left': '34px' },
	/** More than 9: the places wider, and so the board, and how far a team's tabbed in. */
	rankWide: { width: '40px' },
	boardWide: { width: '232px' },
	memberWide: { 'padding-left': '46px' },
	/** The next team down: a line between it and the one over it. */
	teamNext: {
		'border-top': '2px solid rgba(255, 255, 255, 0.25)',
		'margin-top': '3px',
		'padding-top': '2px',
	},
	/** Under the Standings, if anyone's level on points: what put them in order. */
	footnote: {
		'font-size': '11px',
		color: '#9fb0bd',
		'text-align': 'center',
		'margin-top': '2px',
	},
	// Along the grass in front of the path.
	footer: {
		position: 'absolute',
		left: 0,
		right: 0,
		bottom: '14px',
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		gap: '12px',
		'z-index': 2,
	},
	next: {
		...OUTLINED_FLAT,
		'font-size': '18px',
		'line-height': 1.3,
		'white-space': 'nowrap',
		'margin-right': '6px',
	},
	button: {
		padding: '6px 14px',
		background: '#ffd23f',
		color: 'var(--ink)',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
	},
} satisfies Record<string, JSX.CSSProperties>
