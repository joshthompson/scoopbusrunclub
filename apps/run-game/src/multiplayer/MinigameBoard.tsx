import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, createMemo, onCleanup } from 'solid-js'
import { TICK_MS } from '../game/constants'
import type { Racer, World } from '../game/world'
import { touchScreen } from '../input'
import type { MinigameRun } from '../minigames/types'
import { AutoScroll } from '../ui/AutoScroll'
import { Medal, ordinal } from './Medal'
import { RobotIcon } from './NameTag'

/** How big it's shown in the corner, against the Podium's Standings: half, so it hides little of the game. */
const BOARD_SCALE = 0.5
/** On a touch screen, three-quarters: at half, a phone's rows are too small to read. */
const TOUCH_BOARD_SCALE = 0.75
/** How long a winner's row stays yellow, then white, flashing: slowly, 0.6 seconds each. */
const FLASH_TICKS = 36
/** Rows shown at once, at most: any more, and they scroll (see `AutoScroll`). */
const ROWS_SHOWN = 8
/** A row's height, and a team's (with the line over it), at a `textScale` of 1. */
const ROW_HEIGHT = 24
const TEAM_HEIGHT = 30 + 6
/** A winner's row's two colours, by turns. */
const FLASH = ['#ffd23f', 'white'] as const

/** Someone on a leaderboard, as it stands: plain values, kept once the game's gone. */
export interface BoardRow {
	name: string
	colour: string
	bot: boolean
	/** How they're doing: "34%", "Out". */
	chip?: string
	/** Their place, ranked: none, on a team. */
	place?: number
	/** Done all there is to do: flashing. */
	done: boolean
	/** Their name's colour, a team's: white, if not said. */
	nameColour?: string
	/** The one playing, on your own against bots: shaded, and tagged YOU. */
	isYou?: boolean
}

/** A team on a leaderboard, as it stands: see `MinigameRun['teams']`. */
export interface BoardTeam {
	name: string
	colour: string
	score: string
	members: BoardRow[]
}

/**
 * A minigame's leaderboard, as it stands: its name, the Round, and everyone,
 * best first; or a team game's teams, each with who's on it. For the corner
 * while it's played, and kept for the screens after it.
 */
export interface Board {
	/** Over it, its name: none, where everyone knows what was just played. */
	title?: string
	kicker?: string
	rows: BoardRow[]
	teams?: BoardTeam[]
}

/**
 * `minigame`'s leaderboard, as it stands now, called `title`, with `kicker`
 * over it, and `youId`'s row marked as yours.
 */
export function boardOf(
	world: World,
	minigame: MinigameRun,
	title?: string,
	kicker?: string,
	youId?: string,
): Board {
	const row = (racer: Racer, chip?: string, place?: number): BoardRow => ({
		name: racer.runner.name,
		colour: racer.colour ?? 'var(--ink)',
		bot: !!racer.bot,
		chip,
		place,
		done: minigame.done(racer),
		nameColour: minigame.nameColour?.(racer),
		isYou: youId !== undefined && racer.id === youId,
	})
	const teams = minigame.teams?.()
	if (teams)
		return {
			title,
			kicker,
			rows: [],
			teams: teams.map((team) => ({
				name: team.name,
				colour: team.colour,
				score: team.score,
				members: team.members.map((m) => row(m.racer, m.chip)),
			})),
		}
	const score = (r: Racer) => minigame.score?.(r) ?? 0
	return {
		title,
		kicker,
		rows: [...world.racers]
			.sort((a, b) => score(b) - score(a))
			// Placed as the minigame places them, if it says: level, a medal shared.
			.map((racer, i) =>
				row(racer, minigame.chip(racer), minigame.placeOf?.(racer) ?? i + 1),
			),
	}
}

/**
 * Whether winners are yellow just now, flashing by the clock: for a board
 * shown once the game's over, with no ticks to go by.
 */
export function flashClock() {
	const [yellow, setYellow] = createSignal(true)
	const timer = window.setInterval(
		() => setYellow((was) => !was),
		FLASH_TICKS * TICK_MS,
	)
	onCleanup(() => window.clearInterval(timer))
	return yellow
}

/**
 * A minigame's leaderboard, in the top right corner while it's played, as
 * the Podium's Standings are: shrunk to half, so it hides little of the
 * game, under any pause button. Every minigame has one, so there's always
 * somewhere to see the score. Winners flash by the tick, so it stops with
 * the game and is the same on every screen.
 */
export function MinigameBoard(props: {
	world: World
	minigame: MinigameRun
	/** Over it: the minigame's name, "Bomb Hat". */
	title: string
	/** Small over the title: "Round 2 of 5". */
	kicker?: string
	/** Text bigger or smaller, as the rest of the HUD's. */
	textScale?: number
	/** How far down from the top it starts: under a pause button. */
	top?: number
	/** Your racer's id, on your own: your row shaded and tagged YOU. */
	youId?: string
}) {
	/** As it stands. Read with the tick, so it keeps up. */
	const board = createMemo(() => {
		props.world.ticks()
		return boardOf(
			props.world,
			props.minigame,
			props.title,
			props.kicker,
			props.youId,
		)
	})
	return (
		<BoardView
			board={board()}
			textScale={props.textScale}
			yellow={Math.floor(props.world.ticks() / FLASH_TICKS) % 2 === 0}
			style={{
				...styles.corner,
				top: `${props.top ?? 14}px`,
				transform: `scale(${touchScreen() ? TOUCH_BOARD_SCALE : BOARD_SCALE})`,
			}}
		/>
	)
}

/**
 * A leaderboard: its title, the Round over it, and everyone, best first, a
 * medal for the top three, their colour, their name and their chip
 * ("34%"); or each team and its score, and who's on it under it. Anyone
 * done all there is to do flashing yellow and white. As wide as its title
 * (or, with none, its longest name), and at least `260` px times `textScale`.
 */
export function BoardView(props: {
	board: Board
	/** Its text, bigger or smaller. */
	textScale?: number
	/** Whether winners are yellow just now, or white. */
	yellow: boolean
	/** A team game's teams side by side, not one over the other: half as tall. */
	across?: boolean
	style?: JSX.CSSProperties
}) {
	const size = (px: number) => `${px * (props.textScale ?? 1)}px`
	/** A winner's colour just now; nothing, for anyone else. */
	const flash = (row: BoardRow) =>
		row.done ? FLASH[props.yellow ? 0 : 1] : undefined
	/** No taller than 8 rows, and each team's own row over them: any more, and they scroll. */
	const tallest = () => {
		const teams = props.board.teams?.length ?? 0
		const headers = props.across ? Math.min(teams, 1) : teams
		return (
			(ROWS_SHOWN * ROW_HEIGHT + headers * TEAM_HEIGHT) * (props.textScale ?? 1)
		)
	}
	/** A name's room: what's left beside a title, or, with none, its own width. */
	const name = (): JSX.CSSProperties =>
		props.board.title ? styles.name : { ...styles.name, width: 'auto' }

	/** Someone's row: their place, if ranked, their colour, name and chip. */
	const Row = (p: { row: BoardRow }) => (
		<div
			style={{
				...styles.row,
				height: size(24),
				'font-size': size(14),
				...(p.row.isYou ? styles.you : {}),
			}}
		>
			<span
				style={{
					...styles.rank,
					// Wider for a place in two figures: "12th".
					width: size(props.board.rows.length > 9 ? 40 : 28),
					color: flash(p.row) ?? styles.rank.color,
				}}
			>
				<Show when={p.row.place}>
					{(place) => (
						<Show when={place() <= 3} fallback={ordinal(place())}>
							<Medal
								place={place() as 1 | 2 | 3}
								size={1.5 * (props.textScale ?? 1)}
							/>
						</Show>
					)}
				</Show>
			</span>
			<span style={{ ...styles.chip, background: p.row.colour }} />
			<span style={{ ...name(), color: flash(p.row) ?? p.row.nameColour }}>
				<Show when={p.row.bot}>
					<RobotIcon />
				</Show>
				{p.row.name}
			</span>
			<Show when={p.row.isYou}>
				<span style={{ ...styles.youTag, 'font-size': size(10) }}>YOU</span>
			</Show>
			<span
				style={{ ...styles.score, color: flash(p.row) ?? styles.score.color }}
			>
				{p.row.chip}
			</span>
		</div>
	)

	return (
		<div
			style={{
				...styles.board,
				// At least this wide, room for "Other Josh", YOU and "12 · Out" in a
				// row; and wider for a long title: "Red Light, Green Light".
				'min-width': size(260),
				...props.style,
			}}
		>
			<Show when={props.board.kicker}>
				<div style={{ ...styles.kicker, 'font-size': size(13) }}>
					{props.board.kicker}
				</div>
			</Show>
			<Show when={props.board.title}>
				<div style={{ ...styles.title, 'font-size': size(22) }}>
					{props.board.title}
				</div>
			</Show>
			<AutoScroll maxHeight={tallest()}>
				<Show
					when={props.board.teams}
					fallback={
						<For each={props.board.rows} keyed={false}>
							{(row) => <Row row={row()} />}
						</For>
					}
				>
					{(teams) => (
						<div style={props.across ? styles.across : undefined}>
							<For each={teams()} keyed={false}>
								{(team, i) => (
									<div
										style={
											props.across
												? {
														...styles.acrossTeam,
														...(i ? styles.acrossNext : {}),
													}
												: styles.team
										}
									>
										<div
											style={{
												...styles.teamRow,
												height: size(30),
												'font-size': size(20),
											}}
										>
											<span
												style={{
													...styles.teamChip,
													width: size(14),
													height: size(14),
													background: team().colour,
												}}
											/>
											<span style={name()}>{team().name}</span>
											<span style={styles.score}>{team().score}</span>
										</div>
										<For each={team().members} keyed={false}>
											{(member) => <Row row={member()} />}
										</For>
									</div>
								)}
							</For>
						</div>
					)}
				</Show>
			</AutoScroll>
		</div>
	)
}

const styles = {
	/** In the corner, while it's played: over the name tags, shrunk from its top right. */
	corner: {
		position: 'absolute',
		right: '16px',
		'z-index': 2,
		'transform-origin': 'top right',
	},
	board: {
		// As wide as its title: the rows' names give way (see `name`), not the title.
		width: 'min-content',
		padding: '8px 12px 6px',
		'box-sizing': 'border-box',
		background: 'rgba(15, 31, 41, 0.88)',
		border: '3px solid white',
		'box-shadow': '0 0 0 3px var(--ink), 6px 6px 0 3px rgba(15, 31, 41, 0.35)',
		color: 'white',
	},
	kicker: {
		opacity: 0.8,
		'text-align': 'center',
		'margin-bottom': '3px',
	},
	title: {
		color: '#ffd23f',
		'text-align': 'center',
		'margin-bottom': '6px',
		'white-space': 'nowrap',
	},
	row: {
		display: 'flex',
		'align-items': 'center',
		gap: '6px',
		'white-space': 'nowrap',
	},
	rank: {
		display: 'flex',
		'justify-content': 'center',
		color: '#ffd23f',
	},
	/** A team: its row, and who's on it, a line between it and the next. */
	team: {
		'border-top': '2px solid rgba(255, 255, 255, 0.25)',
		'padding-top': '2px',
		'margin-top': '2px',
	},
	/** Teams side by side, each as wide as its longest name, a line between them. */
	across: { display: 'flex', gap: '12px' },
	acrossTeam: { flex: '1 0 auto' },
	acrossNext: {
		'border-left': '2px solid rgba(255, 255, 255, 0.25)',
		'padding-left': '12px',
	},
	teamRow: {
		display: 'flex',
		'align-items': 'center',
		gap: '8px',
		'white-space': 'nowrap',
	},
	teamChip: {
		display: 'inline-block',
		'flex-shrink': 0,
		border: '2px solid white',
	},
	chip: {
		display: 'inline-block',
		width: '10px',
		height: '10px',
		border: '2px solid white',
		'vertical-align': 'middle',
	},
	/** No width of its own, so a long name never widens the board: it's cut short in what's there. */
	name: {
		flex: 1,
		width: 0,
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
	},
	score: { color: '#ffd23f' },
	/** Your own row, on your own against bots: shaded, so it's found among a tie. */
	you: { background: 'rgba(255, 255, 255, 0.14)' },
	youTag: { opacity: 0.8, 'flex-shrink': 0 },
} satisfies Record<string, JSX.CSSProperties>
