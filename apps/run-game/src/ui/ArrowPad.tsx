import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, onCleanup } from 'solid-js'
import { LANE_COLOURS, arrowsOf } from '../draw/art/rockArrows'
import type { Action } from '../input'
import { freshStyle } from './freshStyle'

/** Every button, in the order they're laid out. */
const ALL: Action[] = ['up', 'left', 'down', 'right']
/** Where each goes: up on its own on top, and left, down and right in a row under it. */
const PLACES: Record<Action, string> = {
	up: '1 / 2',
	left: '2 / 1',
	down: '2 / 2',
	right: '2 / 3',
}
/** Only left and right: side by side, a row of two. */
const PAIR_PLACES: Partial<Record<Action, string>> = {
	left: '1 / 1',
	right: '1 / 2',
}
const LABELS: Record<Action, string> = {
	up: '↑',
	left: '←',
	down: '↓',
	right: '→',
}
/** Each button's lane, in Lollapascoopza: left, down, up, right. */
const LANE_OF: Record<Action, 0 | 1 | 2 | 3> = {
	left: 0,
	down: 1,
	up: 2,
	right: 3,
}

/**
 * The four buttons, laid out like a keyboard's arrow keys: up on its own on
 * top, and left, down and right in a row under it. As big as fits the room
 * it's given. A phone's Remote Play buttons, and single player's under the
 * race, on a phone held upright. Only some of them, if a minigame says so
 * (Lollapascoopza's two arrows, on Easy): just left and right, the two side
 * by side, bigger.
 */
export function ArrowPad(props: {
	press: (action: Action, down: boolean) => void
	/** At the bottom, where thumbs are, clear of the home bar: a phone that's only the pad. */
	bottom?: boolean
	/** Which buttons there are, if not all four. */
	only?: Action[]
	/** Drawn as a minigame's own arrows are: Lollapascoopza's. */
	look?: 'rock'
}) {
	const shown = () => ALL.filter((a) => !props.only || props.only.includes(a))
	/** Just left and right: a row of two. */
	const pair = () => shown().every((a) => a === 'left' || a === 'right')
	return (
		<div
			style={freshStyle({
				...styles.arrowRoom,
				...(props.bottom ? styles.arrowRoomBottom : {}),
			})}
		>
			<div style={{ ...styles.arrows, ...(pair() ? styles.arrowsPair : {}) }}>
				<For each={shown()}>
					{(action) => (
						<div
							style={{
								'grid-area':
									(pair() ? PAIR_PLACES[action] : undefined) ?? PLACES[action],
							}}
						>
							<PadButton
								label={LABELS[action]}
								action={action}
								press={props.press}
								look={props.look}
							/>
						</div>
					)}
				</For>
			</div>
		</div>
	)
}

/** One of the four buttons: held for as long as a finger's on it. */
function PadButton(props: {
	label: string
	action: Action
	press: (action: Action, down: boolean) => void
	look?: 'rock'
}) {
	const [down, setDown] = createSignal(false)
	const set = (next: boolean) => {
		if (next === down()) return
		setDown(next)
		props.press(props.action, next)
	}
	// Gone while it's held (the Round over under a finger, or a minigame
	// taking the button away): let go of, or it's still held next time.
	onCleanup(() => {
		if (down()) props.press(props.action, false)
	})
	const lane = () => LANE_COLOURS[LANE_OF[props.action]]
	const style = () =>
		props.look === 'rock'
			? {
					...styles.padButton,
					...styles.rockButton,
					'border-color': lane()[0],
					...(down()
						? {
								...styles.padButtonDown,
								background: lane()[2],
								'border-color': '#ffffff',
							}
						: {}),
				}
			: { ...styles.padButton, ...(down() ? styles.padButtonDown : {}) }
	return (
		<button
			type="button"
			aria-label={props.label}
			// Not passive, so it can be stopped: no selecting, magnifying glass
			// or zooming in, a thumb held on it or tapping fast.
			ref={(el) =>
				el.addEventListener('touchstart', (event) => event.preventDefault(), {
					passive: false,
				})
			}
			style={freshStyle(style())}
			onPointerDown={(event) => {
				event.preventDefault()
				event.currentTarget.setPointerCapture(event.pointerId)
				set(true)
			}}
			onPointerUp={() => set(false)}
			onPointerCancel={() => set(false)}
			onContextMenu={(event) => event.preventDefault()}
		>
			<Show when={props.look === 'rock'} fallback={props.label}>
				<RockArrow lane={LANE_OF[props.action]} lit={down()} />
			</Show>
		</button>
	)
}

/** How many cells square a button's arrow is. */
const ARROW_CELLS = 14

/**
 * Lollapascoopza's arrow for `lane`, as it comes down the track: its cells,
 * lit along the top and shaded along the bottom, in its lane's colours.
 * Pressed, it's lit up, white, as a note's played.
 */
function RockArrow(props: { lane: 0 | 1 | 2 | 3; lit: boolean }) {
	const cells = arrowsOf(ARROW_CELLS)[props.lane]
	const colours = () => {
		const [base, lit, shade] = LANE_COLOURS[props.lane]
		return props.lit ? ['#ffffff', '#ffffff', lit] : [base, lit, shade]
	}
	return (
		<svg
			viewBox={`0 0 ${ARROW_CELLS} ${ARROW_CELLS}`}
			shape-rendering="crispEdges"
			style={styles.rockArrow}
			aria-hidden="true"
		>
			<For
				each={
					[
						[0, cells.body],
						[1, cells.lit],
						[2, cells.shade],
					] as const
				}
			>
				{([shade, list]) => (
					<For each={list}>
						{([x, y]) => (
							<rect
								x={x}
								y={y}
								width={1.02}
								height={1.02}
								fill={colours()[shade]}
							/>
						)}
					</For>
				)}
			</For>
		</svg>
	)
}

const styles = {
	arrowRoom: {
		flex: 1,
		'min-height': 0,
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		padding: '12px',
		'container-type': 'size',
	},
	/**
	 * Clear of the home bar under it on a phone held upright (28px), but on
	 * its side, where height's short, no smaller than before (12px).
	 */
	arrowRoomBottom: {
		'align-items': 'flex-end',
		'padding-bottom': 'max(12px, min(28px, 100vh - 100vw))',
	},
	arrows: {
		display: 'grid',
		// minmax(0, …): a plain 1fr can't shrink below its button, so short on room (a phone on its side, under the small race) the grid would run off the screen.
		'grid-template-columns': 'repeat(3, minmax(0, 1fr))',
		'grid-template-rows': 'repeat(2, minmax(0, 1fr))',
		gap: '10px',
		// Three buttons wide and two high, square, as big as fits.
		width: 'min(100cqw, 150cqh, 560px)',
		height: 'min(100cqh, 66.67cqw, 373px)',
	},
	/** Two buttons, side by side, square, as big as fits. */
	arrowsPair: {
		'grid-template-columns': 'repeat(2, minmax(0, 1fr))',
		'grid-template-rows': 'minmax(0, 1fr)',
		width: 'min(100cqw, 200cqh, 560px)',
		height: 'min(100cqh, 50cqw, 280px)',
	},
	padButton: {
		width: '100%',
		height: '100%',
		background: 'rgba(255, 255, 255, 0.7)',
		color: 'var(--ink)',
		border: '4px solid var(--ink)',
		'box-shadow': '6px 6px 0 rgba(15, 31, 41, 0.45)',
		'font-family': 'var(--font-pixel)',
		// Shrinking with a short button, so it never props it up taller than its room.
		'font-size': 'min(48px, 30cqh)',
		'line-height': 1,
		'min-height': 0,
		overflow: 'hidden',
		'touch-action': 'none',
		'user-select': 'none',
		'-webkit-user-select': 'none',
		'-webkit-touch-callout': 'none',
	},
	padButtonDown: {
		background: '#ffd23f',
		transform: 'translate(4px, 4px)',
		'box-shadow': '2px 2px 0 rgba(15, 31, 41, 0.45)',
	},
	/** Lollapascoopza's: the track's dark panel, edged in the arrow's colour. */
	rockButton: {
		background: '#130e28',
		border: '4px solid',
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		padding: '0',
	},
	rockArrow: {
		width: '70%',
		height: '70%',
		'max-width': '160px',
		'max-height': '160px',
		'pointer-events': 'none',
	},
} satisfies Record<string, JSX.CSSProperties>
