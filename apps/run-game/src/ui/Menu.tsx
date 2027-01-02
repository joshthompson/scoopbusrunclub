import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, createEffect, onCleanup } from 'solid-js'
import { letterArt } from '../courses/kit/pixelArt'
import { play } from '../sfx'
import { onHover } from './hover'

/** A framed pixel panel, the menus' and the pause menu's look. */
export function Panel(props: {
	title?: string
	children: JSX.Element
	style?: JSX.CSSProperties
}) {
	return (
		<div style={{ ...styles.panel, ...props.style }}>
			<Show when={props.title}>
				<div style={styles.panelTitle}>{props.title}</div>
			</Show>
			{props.children}
		</div>
	)
}

export interface MenuItem {
	label: string
	/** Shown on the right of the item: an option's setting, say. */
	value?: string
	/** Shown greyed out, with `tag` stuck on it, and can't be picked. */
	disabled?: boolean
	tag?: string
	/** A pixel image (a data URL) shown in the cursor slot, in place of the arrow. */
	icon?: string
	/** Opens a site: an external-link mark on its right, shown while it's picked. */
	external?: boolean
	choose?: () => void
}

/**
 * The external-link mark: a box with an arrow out of its top corner, in ink
 * to sit on a picked item's yellow. 10 by 10, drawn two pixels a cell.
 */
const EXTERNAL = letterArt(
	[
		'.....KKKKK',
		'........KK',
		'.......K.K',
		'KKKK..K..K',
		'K....K....',
		'K...K....K',
		'K........K',
		'K........K',
		'K........K',
		'KKKKKKKKKK',
	],
	{ K: '#0f1f29' },
)

/**
 * A list to pick from: up and down (or W and S), Enter or Space to pick, Esc
 * to go back. Or point and click.
 */
export function Menu(props: {
	items: MenuItem[]
	onBack?: () => void
	/** Starts on this item. */
	initial?: number
	/** Told whenever the selection moves, for coming back to the same place. */
	onChange?: (index: number) => void
	/**
	 * Whether the keys are the menu's: not while they're moving about
	 * something else on the screen, a grid over it. On, if not said.
	 */
	active?: boolean
	/**
	 * Up off its top, or down off its bottom: to whatever's above or below
	 * it on the screen, rather than round to its other end.
	 */
	onLeave?: (way: -1 | 1) => void
	/**
	 * Which item it's on, when that's for the screen round it to say too:
	 * followed whenever it changes, back from somewhere `onLeave` went.
	 */
	selected?: number
	/**
	 * An item pointed at with the mouse, even while the menu's not `active`:
	 * for the screen round it to give the keys back to it, if they're off on
	 * something else, before the item's picked.
	 */
	onPoint?: () => void
	/** The rows' top and bottom padding, for taller rows to tap: 4px, if not said. */
	rowPad?: string
}) {
	const [selected, setSelected] = createSignal(
		props.selected ?? props.initial ?? 0,
	)
	createEffect(
		() => props.selected,
		(index) => {
			if (index !== undefined) setSelected(index)
		},
		{ defer: true },
	)
	createEffect(selected, (index) => {
		props.onChange?.(index)
	})
	// If the list gets shorter, stay on it.
	createEffect(
		() => props.items.length,
		(length) => {
			setSelected((i) => Math.min(i, Math.max(0, length - 1)))
		},
	)

	const move = (by: -1 | 1) => {
		const count = props.items.length
		const off = by < 0 ? selected() === 0 : selected() === count - 1
		if (props.onLeave && off) return props.onLeave(by)
		setSelected((i) => (i + by + count) % count)
		play('move')
	}
	const choose = (item: MenuItem | undefined) => {
		if (!item || item.disabled) return play('back')
		play('select')
		item.choose?.()
	}

	const onKey = (event: KeyboardEvent) => {
		if (props.active === false) return
		// Typing in a box: W, S and space are letters, not moves.
		const typing = event.target instanceof HTMLInputElement
		if (typing && event.key.length === 1) return
		if (['ArrowUp', 'w', 'W'].includes(event.key)) {
			event.preventDefault()
			move(-1)
		}
		if (['ArrowDown', 's', 'S'].includes(event.key)) {
			event.preventDefault()
			move(1)
		}
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault()
			choose(props.items[selected()])
		}
		if (event.key === 'Escape' && props.onBack) {
			play('back')
			props.onBack()
		}
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	return (
		<div style={styles.menu}>
			<For each={props.items}>
				{(item, i) => {
					const isSelected = () => props.active !== false && selected() === i()
					return (
						<button
							type="button"
							style={{
								...styles.item,
								padding: `${props.rowPad ?? '4px'} 16px ${props.rowPad ?? '4px'} 8px`,
								...(isSelected() ? styles.itemSelected : {}),
								...(item.disabled ? styles.itemDisabled : {}),
								...(item.disabled && isSelected()
									? styles.itemSelectedDisabled
									: {}),
							}}
							onMouseEnter={onHover(() => {
								props.onPoint?.()
								if (!isSelected()) {
									setSelected(i())
									play('move')
								}
							})}
							onClick={() => choose(item)}
						>
							<span
								style={{
									...styles.cursor,
									visibility: isSelected() ? 'visible' : 'hidden',
								}}
							>
								<Show when={item.icon} fallback={'→'}>
									<img
										src={item.icon}
										alt=""
										width={18}
										height={24}
										class="pixelated"
										draggable="false"
										style={{ display: 'block', margin: '0 auto' }}
									/>
								</Show>
							</span>
							<span style={{ flex: 1, 'text-align': 'left' }}>
								{item.label}
							</span>
							<Show when={item.value}>
								<span style={styles.value}>{item.value}</span>
							</Show>
							{/* Its room kept when hidden, so the row doesn't change width. */}
							<Show when={item.external}>
								<img
									src={EXTERNAL}
									alt="Opens a site"
									width={20}
									height={20}
									class="pixelated"
									draggable="false"
									style={{
										display: 'block',
										visibility: isSelected() ? 'visible' : 'hidden',
									}}
								/>
							</Show>
							<Show when={item.tag}>
								<span style={styles.tag}>{item.tag}</span>
							</Show>
						</button>
					)
				}}
			</For>
		</div>
	)
}

/**
 * The logo's letters bounce in a Mexican wave: each up and down quickly,
 * 0.4s, the next just after, so two or three are up at a time; then the
 * whole name still a while before the next wave, every 2.6s. The bounce's
 * share of the cycle is in `logo-bounce`'s keyframes (styles.css).
 */
const LOGO_STAGGER = 0.08
const LOGO_CYCLE = 2.6

/** The game's name, each letter bouncing in turn. */
export function Logo(props: { size?: number }) {
	/** Each word's letters, and how far into the whole name each one is, for its bounce's delay. */
	let at = 0
	const words = ['Scoop', 'Bus', 'Run'].map((word) =>
		[...word].map((char) => ({ char, index: at++ })),
	)
	return (
		<h1
			style={{
				...styles.logo,
				'font-size': `${props.size ?? 88}px`,
			}}
		>
			<For each={words}>
				{(letters) => (
					<span style={{ display: 'inline-block', margin: '0 0.18em' }}>
						<For each={letters}>
							{(letter) => (
								<span
									style={{
										display: 'inline-block',
										animation: `logo-bounce ${LOGO_CYCLE}s ${letter.index * LOGO_STAGGER}s ease-in-out infinite`,
									}}
								>
									{letter.char}
								</span>
							)}
						</For>
					</span>
				)}
			</For>
		</h1>
	)
}

/** The ink outline round white text, 3 px all round. */
const INK_OUTLINE = [
	'3px 0 var(--ink)',
	'-3px 0 var(--ink)',
	'0 3px var(--ink)',
	'0 -3px var(--ink)',
	'3px 3px var(--ink)',
	'-3px 3px var(--ink)',
	'3px -3px var(--ink)',
	'-3px -3px var(--ink)',
]

/** Text with the ink outline and drop shadow the titles use. */
export const OUTLINED: JSX.CSSProperties = {
	color: 'white',
	'text-shadow': [...INK_OUTLINE, '5px 7px 0 rgba(15, 31, 41, 0.45)'].join(
		', ',
	),
}

/**
 * A title's ink outline and drop shadow, the shadow shorter: for a title
 * just over a panel (the runner and run selects'), so its shadow stops
 * short of the panel's outline under it.
 */
export const OUTLINED_SHORT: JSX.CSSProperties = {
	color: 'white',
	'text-shadow': [...INK_OUTLINE, '3px 4px 0 rgba(15, 31, 41, 0.45)'].join(
		', ',
	),
}

/**
 * Text with the ink outline only, no drop shadow: small text (hints,
 * subtitles, statuses) straight on a backdrop, where a shadow reads as a
 * blurred copy. Titles keep `OUTLINED`.
 */
export const OUTLINED_FLAT: JSX.CSSProperties = {
	color: 'white',
	'text-shadow': INK_OUTLINE.join(', '),
}

const styles = {
	panel: {
		position: 'relative',
		display: 'flex',
		'flex-direction': 'column',
		gap: '10px',
		padding: '22px 26px',
		background: 'rgba(15, 31, 41, 0.92)',
		color: 'white',
		border: '4px solid white',
		'box-shadow':
			'0 0 0 4px var(--ink), 10px 10px 0 4px rgba(15, 31, 41, 0.45)',
		animation: 'panel-in 0.35s cubic-bezier(0.2, 1.4, 0.4, 1) both',
	},
	panelTitle: {
		'font-size': '34px',
		color: '#ffd23f',
		'text-align': 'center',
		'margin-bottom': '6px',
		'text-shadow': '3px 3px 0 #b33a2a',
	},
	menu: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '3px',
	},
	item: {
		position: 'relative',
		display: 'flex',
		'align-items': 'center',
		gap: '10px',
		width: '100%',
		padding: '4px 16px 4px 8px',
		background: 'transparent',
		color: 'white',
		border: '3px solid transparent',
		'font-family': 'var(--font-pixel)',
		'font-size': '24px',
		'line-height': 1,
		'white-space': 'nowrap',
	},
	itemSelected: {
		background: '#ffd23f',
		color: 'var(--ink)',
		border: '3px solid white',
		'box-shadow': '2px 2px 0 #b33a2a',
	},
	itemDisabled: {
		color: 'rgba(255, 255, 255, 0.4)',
	},
	/** Picked but can't be chosen: a faded bar, its words still readable. */
	itemSelectedDisabled: {
		background: 'rgba(255, 210, 63, 0.3)',
		color: 'rgba(255, 255, 255, 0.6)',
		border: '3px solid rgba(255, 255, 255, 0.4)',
		'box-shadow': 'none',
	},
	cursor: {
		width: '22px',
		'text-align': 'center',
		animation: 'cursor-bob 0.6s ease-in-out infinite alternate',
	},
	value: {
		'font-size': '20px',
		opacity: 0.85,
	},
	tag: {
		position: 'absolute',
		right: '-14px',
		top: '-8px',
		padding: '2px 6px 3px',
		background: 'var(--bus-red)',
		color: 'white',
		'font-size': '13px',
		border: '2px solid white',
		transform: 'rotate(8deg)',
	},
	logo: {
		margin: 0,
		'font-family': 'var(--font-pixel)',
		'font-weight': 'normal',
		'line-height': 1,
		'white-space': 'nowrap',
		color: 'var(--bus-red)',
		// A white outline, and the drop shadow behind it.
		'text-shadow': [
			'4px 0 white',
			'-4px 0 white',
			'0 4px white',
			'0 -4px white',
			'4px 4px white',
			'-4px 4px white',
			'4px -4px white',
			'-4px -4px white',
			'8px 10px 0 rgba(15, 31, 41, 0.5)',
		].join(', '),
	},
} satisfies Record<string, JSX.CSSProperties>
