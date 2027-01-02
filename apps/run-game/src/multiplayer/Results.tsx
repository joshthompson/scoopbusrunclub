import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, createMemo, onCleanup } from 'solid-js'
import { TEAM_COLOURS, TEAM_NAMES } from '../game/teams'
import { inTeamPictures } from '../runners/raceShirts'
import { play } from '../sfx'
import { AutoScroll } from '../ui/AutoScroll'
import { OUTLINED, OUTLINED_FLAT, Panel } from '../ui/Menu'
import { RunStrip } from '../ui/RunStrip'
import { onHover } from '../ui/hover'
import { ordinal } from './Medal'
import { type Board, BoardView, flashClock } from './MinigameBoard'
import { type Seat, seatName, seatPlayable } from './room'

/** One Player's place in a Round, and the points it got them. */
export interface Placing {
	seatId: string
	place: number
	points: number
	/**
	 * `running`: still going when a Round in Baby Mode was called. `played`:
	 * in a minigame, and not its winner.
	 */
	how: 'won' | 'finished' | 'scooped' | 'fallen' | 'running' | 'played'
	/** What they did in a minigame, in a few words: "3 fruit". */
	note?: string
}

/**
 * Joined while the last Round was on, and in from the next: not in it, and
 * nothing to their name yet, so not in the Standings.
 */
const joining = (seat: Seat, placings: Placing[]) =>
	!seat.dropped &&
	seat.waiting &&
	seat.points === 0 &&
	!placings.some((p) => p.seatId === seat.id)

/**
 * Everyone who's picked, most points first; level on points, whoever did
 * better in the last Round. The Podium goes by this too. Not anyone who's
 * only just joined (see `joiningOf`), nor anyone dropped who hadn't scored.
 */
export function standingsOf(seats: Seat[], placings: Placing[]) {
	const place = (seat: Seat) =>
		placings.find((p) => p.seatId === seat.id)?.place ??
		Number.POSITIVE_INFINITY
	return (
		[...seats]
			// Not anyone dropped with nothing to their name: they're gone.
			.filter(
				(s) =>
					s.character &&
					!joining(s, placings) &&
					!(s.dropped && s.points === 0),
			)
			.sort((a, b) => b.points - a.points || place(a) - place(b))
	)
}

/**
 * Team Mode's Standings: each team's points, everyone's on it added up, and
 * what the last Round got it; the most first. Level, Red first.
 */
export function teamStandingsOf(seats: Seat[], placings: Placing[]) {
	const everyone = standingsOf(seats, placings)
	return TEAM_COLOURS.map((colour, team) => {
		const on = everyone.filter((s) => (s.team ?? 0) === team)
		return {
			team,
			name: TEAM_NAMES[team],
			colour,
			/** Who's on it, as they stand. */
			members: on,
			points: on.reduce((sum, s) => sum + s.points, 0),
			gained: on.reduce(
				(sum, s) =>
					sum + (placings.find((p) => p.seatId === s.id)?.points ?? 0),
				0,
			),
		}
	}).sort((a, b) => b.points - a.points || a.team - b.team)
}

/**
 * The team that's won it, in Team Mode, by its name: none, level on points.
 */
export function winningTeam(seats: Seat[], placings: Placing[]) {
	const team = winningTeamOf(seats, placings)
	return team === undefined ? undefined : TEAM_NAMES[team]
}

/** The team that's won it, in Team Mode, by its number: none, level on points. */
export function winningTeamOf(seats: Seat[], placings: Placing[]) {
	const [first, second] = teamStandingsOf(seats, placings)
	return first && first.points > (second?.points ?? -1) ? first.team : undefined
}

/** Everyone who joined while the last Round was on, in from the next, in seat order. */
export const joiningOf = (seats: Seat[], placings: Placing[]) =>
	seats.filter((s) => s.character && joining(s, placings))

/** The keys that move between the buttons, and which way. */
const MOVES: Record<string, number> = {
	ArrowLeft: -1,
	ArrowUp: -1,
	a: -1,
	w: -1,
	ArrowRight: 1,
	ArrowDown: 1,
	d: 1,
	s: 1,
}

/**
 * Between Rounds: the Standings so far, with what each Player got in the
 * last one. What's next (the next Round, or the Podium after the last)
 * comes by itself, or straight away with Enter. A Backyard Ultra can be
 * finished here, and only here. On a computer that's joined the Room, only
 * the Starter's button is there: the rest are the Host's.
 */
export function Results(props: {
	round: number
	/** How many Rounds there are, if it isn't a Backyard Ultra. */
	of?: number
	course: string
	/** What's next, and in how long: the next course, or the Podium. */
	next: string
	nextIn: number
	/** The button for going straight on. */
	nextLabel?: string
	placings: Placing[]
	seats: Seat[]
	/** A minigame's leaderboard, as it ended: beside the Standings. */
	board?: Board
	/** Raced in Baby Mode: no bus to beat. */
	baby?: boolean
	/** Played in Team Mode: each team's points, added up, over everyone's. */
	teams?: boolean
	/** Anyone the Round's just unlocked on this big screen, by name. */
	unlocked?: string[]
	onNext?: () => void
	/** Finishing a Backyard Ultra here: to the Podium. */
	onFinish?: () => void
	onLobby?: () => void
}) {
	const placing = (seat: Seat) =>
		props.placings.find((p) => p.seatId === seat.id)
	/** A seat's Player number, by where they are in the Room, not where they placed. */
	const numberOf = (seat: Seat) =>
		props.seats.findIndex((s) => s.id === seat.id) + 1
	const standings = () => standingsOf(props.seats, props.placings)
	const newcomers = () => joiningOf(props.seats, props.placings)
	/** The runners' column: as wide as the widest of them, so every name lines up. */
	const strip = () =>
		Math.max(
			STRIP_WIDTH,
			...[...standings(), ...newcomers()].map(
				(seat) => seatPlayable(seat)?.sprite.width ?? 0,
			),
		)

	/** Someone's row in the Standings, `lead` before them: their place, or, under their team, nothing. */
	const standing = (seat: Seat, lead: string) => (
		<Row
			seat={seat}
			number={numberOf(seat)}
			lead={lead}
			strip={strip()}
			team={props.teams ? (seat.team ?? 0) : undefined}
		>
			<Show when={placing(seat)}>
				{(p) => (
					<span style={styles.how}>
						{ordinal(p().place)}
						{/* Beside a leaderboard, it says how they did: just the place. */}
						<Show when={!props.board}>
							{' '}
							·{' '}
							{p().note ??
								(p().how === 'won'
									? 'Last standing'
									: p().how === 'finished'
										? props.baby
											? 'Finished'
											: 'Beat the bus'
										: p().how === 'running'
											? 'Still going'
											: p().how === 'fallen'
												? 'Fell'
												: 'Scooped')}
						</Show>
					</span>
				)}
			</Show>
			<span style={styles.points}>
				{seat.points}
				<span style={styles.gained}> (+{placing(seat)?.points ?? 0})</span>
			</span>
		</Row>
	)

	/** Which button's picked: going on, to begin with. */
	const [picked, setPicked] = createSignal(0)
	const yellow = flashClock()
	const lobby = props.onLobby && {
		label: 'Back to the lobby',
		choose: () => {
			play('back')
			props.onLobby?.()
		},
	}
	const buttons = [
		...(props.onNext
			? [
					{
						label: props.nextLabel ?? 'Go now',
						choose: () => {
							play('select')
							props.onNext?.()
						},
					},
				]
			: []),
		...(props.onFinish
			? [
					{
						label: 'Finish here',
						choose: () => {
							play('select')
							props.onFinish?.()
						},
					},
				]
			: []),
		...(lobby ? [lobby] : []),
	]
	const onKey = (event: KeyboardEvent) => {
		const move = MOVES[event.key]
		if (move) {
			const next = Math.max(0, Math.min(buttons.length - 1, picked() + move))
			if (next !== picked()) {
				play('move')
				setPicked(next)
			}
			event.preventDefault()
		}
		if (event.key === 'Enter') buttons[picked()]?.choose()
		if (event.key === 'Escape') lobby?.choose()
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	return (
		<div style={styles.screen}>
			<div style={styles.title}>
				Round {props.round}
				{props.of ? ` of ${props.of}` : ''} · {props.course}
			</div>
			<Show when={props.unlocked?.length}>
				<div style={styles.unlocked}>
					New runner unlocked: {props.unlocked?.join(', ')}!
				</div>
			</Show>
			<div style={styles.columns}>
				<Panel
					title="Standings"
					style={{
						...styles.panel,
						...(props.board ? styles.panelBeside : {}),
					}}
				>
					{/* No taller than 8 rows (and the teams'): any more, they scroll. */}
					<AutoScroll
						maxHeight={
							STANDINGS_PADDING +
							8 * ROW_HEIGHT +
							7 * ROW_GAP +
							(props.teams ? 2 * (TEAM_HEIGHT + ROW_GAP) : 0)
						}
						style={styles.standings}
					>
						{/* Team Mode: what counts, each team's points, best first, and
						    under each, who's on it, as they stand, their own points. */}
						<Show
							when={props.teams}
							fallback={
								<For each={standings()}>
									{(seat, i) => standing(seat, `${i() + 1}.`)}
								</For>
							}
						>
							<For each={teamStandingsOf(props.seats, props.placings)}>
								{(team, i) => (
									<>
										<div
											style={{
												...styles.teamScore,
												background: team.colour,
												...(i() === 0 ? styles.teamLead : {}),
											}}
										>
											<span>
												{i() + 1}. {team.name}
											</span>
											<span>
												{team.points}
												<span style={styles.gained}> (+{team.gained})</span>
											</span>
										</div>
										<div style={styles.members}>
											<For each={team.members}>
												{(seat) => standing(seat, '')}
											</For>
										</div>
									</>
								)}
							</For>
						</Show>
						<Show when={newcomers().length}>
							<div style={styles.section}>In from the next Round</div>
							<For each={newcomers()}>
								{(seat) => (
									<Row
										seat={seat}
										number={numberOf(seat)}
										lead=""
										strip={strip()}
										team={props.teams ? (seat.team ?? 0) : undefined}
									>
										<span style={styles.how}>Just joined</span>
									</Row>
								)}
							</For>
						</Show>
					</AutoScroll>
				</Panel>
				<Show when={props.board}>
					{(board) => (
						<BoardView board={board()} yellow={yellow()} style={styles.board} />
					)}
				</Show>
			</div>
			<div style={styles.next}>
				{props.next} in {props.nextIn}…
			</div>
			<div style={styles.buttons}>
				<For each={buttons}>
					{(button, i) => (
						<button
							type="button"
							style={{
								...styles.button,
								...(i() === picked()
									? { background: '#ffd23f', color: 'var(--ink)' }
									: {}),
							}}
							onMouseEnter={onHover(() => setPicked(i()))}
							onClick={button.choose}
						>
							{button.label}
							{i() === picked() ? ' ↵' : ''}
						</button>
					)}
				</For>
			</div>
		</div>
	)
}

/** The runners' column, wide enough for anyone on foot. */
const STRIP_WIDTH = 40

function Row(props: {
	seat: Seat
	/** Their Player number, for what they go by if they've not said. */
	number: number
	lead: string
	/** How wide the runners' column is. */
	strip: number
	/** Their team, in Team Mode. */
	team?: number
	children: JSX.Element
}) {
	// In Team Mode, in their team's colour, as they raced.
	const runner = createMemo(() => {
		const runner = seatPlayable(props.seat)
		return runner && inTeamPictures(runner, props.team)
	})
	return (
		<div style={styles.row}>
			<span style={styles.lead}>{props.lead}</span>
			<span
				style={{
					...styles.chip,
					background: props.seat.colour,
					// Team Mode: edged in their team's colour.
					...(props.team !== undefined
						? {
								'box-shadow': `0 0 0 3px ${TEAM_COLOURS[props.team] ?? TEAM_COLOURS[0]}`,
							}
						: {}),
				}}
			/>
			<Show when={runner()}>
				{(r) => (
					<span style={{ ...styles.strip, width: `${props.strip}px` }}>
						<RunStrip
							run={r().sprite.run}
							width={r().sprite.width}
							height={r().sprite.height}
							scale={1}
							stride={0.5}
						/>
					</span>
				)}
			</Show>
			<span style={styles.name}>{seatName(props.seat, props.number)}</span>
			{props.children}
		</div>
	)
}

/** A row's height in the Standings, the gap between rows, and a team's row (with its margin). */
const ROW_HEIGHT = 28
const ROW_GAP = 4
const TEAM_HEIGHT = 44
/** Over and under the rows: room for runners a few pixels taller than a row. */
const STANDINGS_PADDING = 4

const styles = {
	screen: {
		position: 'absolute',
		inset: 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		padding: '18px 24px 14px',
		'box-sizing': 'border-box',
		gap: '10px',
	},
	title: { ...OUTLINED, 'font-size': '34px' },
	/** Team Mode: a team's row, its points, over who's on it. */
	teamScore: {
		display: 'flex',
		'flex-shrink': 0,
		'margin-top': '4px',
		'justify-content': 'space-between',
		padding: '4px 10px 5px',
		color: 'white',
		border: '3px solid rgba(255, 255, 255, 0.6)',
		'font-size': '20px',
		'text-shadow': '2px 2px 0 var(--ink)',
	},
	teamLead: { border: '3px solid #ffd23f' },
	/** Who's on a team, under its row: tabbed in from it. */
	members: { 'padding-left': '18px', 'margin-bottom': '2px' },
	unlocked: { ...OUTLINED, 'font-size': '22px', color: '#ffd23f' },
	/**
	 * The Standings, and a minigame's leaderboard beside them: no wider
	 * than leaves the corner clear for how to join, and up to as tall as
	 * there's room for: 8 Players' rows, and more scroll by themselves.
	 */
	columns: {
		display: 'flex',
		'justify-content': 'center',
		'align-items': 'flex-start',
		gap: '14px',
		flex: 1,
		'min-height': 0,
		width: '100%',
		'max-width': '720px',
	},
	/** Only as tall as its rows need, from a sensible minimum. */
	panel: {
		width: '600px',
		'flex-shrink': 0,
		'min-height': '200px',
		'max-height': '100%',
		'box-sizing': 'border-box',
		gap: '4px',
		// 2px less than it looks top and bottom: the Standings have it, for their runners.
		padding: '12px 18px',
		overflow: 'hidden',
	},
	/** Beside a leaderboard: what's left of the width. */
	panelBeside: { width: 'auto', flex: 1, 'min-width': 0, 'flex-shrink': 1 },
	/** A minigame's leaderboard, at the top beside the Standings. */
	board: { 'align-self': 'flex-start' },
	/**
	 * The rows, in an `AutoScroll` 8 rows tall at most: past that, scrolling
	 * by itself. Its padding has room for runners a few pixels taller than a
	 * row, so they're never clipped.
	 */
	standings: {
		display: 'flex',
		'flex-direction': 'column',
		gap: `${ROW_GAP}px`,
		padding: `${STANDINGS_PADDING / 2}px 0`,
	},
	row: {
		display: 'flex',
		'align-items': 'center',
		gap: '8px',
		height: `${ROW_HEIGHT}px`,
		'flex-shrink': 0,
		'font-size': '18px',
	},
	lead: { width: '38px', color: '#ffd23f' },
	chip: {
		width: '12px',
		height: '12px',
		border: '2px solid white',
		'flex-shrink': 0,
	},
	/** One width for everyone in the Standings, a runner or a ride, so the names line up. */
	strip: {
		'flex-shrink': 0,
		display: 'flex',
		'justify-content': 'center',
	},
	/** Never squeezed below 96px by what's beside it. */
	name: {
		flex: '1 0 96px',
		'white-space': 'nowrap',
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
	},
	how: { 'font-size': '13px', opacity: 0.8, 'white-space': 'nowrap' },
	/** Over anyone who's only just joined, under the Standings. */
	section: {
		'margin-top': '10px',
		'padding-top': '8px',
		'border-top': '2px solid rgba(255, 255, 255, 0.3)',
		'font-size': '14px',
		color: '#ffd23f',
		'flex-shrink': 0,
	},
	points: { width: '80px', 'text-align': 'right', 'white-space': 'nowrap' },
	gained: { color: '#ffd23f', 'font-size': '15px' },
	next: { ...OUTLINED_FLAT, 'font-size': '22px' },
	buttons: { display: 'flex', gap: '12px' },
	button: {
		padding: '6px 14px',
		background: 'rgba(15, 31, 41, 0.9)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
	},
} satisfies Record<string, JSX.CSSProperties>
