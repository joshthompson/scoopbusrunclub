import type { JSX } from '@solidjs/web'
import { For, Show, onCleanup } from 'solid-js'
import { Key } from './Key'
import { freshStyle } from './freshStyle'

export interface Tab<T extends string> {
	id: T
	label: string
	/** A letter that goes straight to it, from anywhere on the screen: "R". */
	key?: string
}

/**
 * Tabs along the top of a framed block (a white border, as `Panel`'s and
 * the course list's are), part of its frame: the picked one open to the
 * block under it, in its background, its name white; the rest shut off
 * from it by a white rule as thick as the frame's, lighter, their names
 * dimmer, stood back. Best on a dark block. They share the block's width
 * evenly, a white rule between each, and sit flush inside the frame: give
 * them no padding of their own.
 *
 * Something scrolling under them wants an edge of its own, as nothing else
 * marks where it's cut off: see `CourseSelect`'s list.
 *
 * Tab (and Shift+Tab) go to the next (and the one before), round from the
 * last to the first, from anywhere on the screen: so, while they're shown,
 * nothing else on it can use Tab. Each tab's own `key`, if it has one,
 * goes straight to it. `onSelect` is only called for a change. With
 * `keys`, each shows its key on it, a yellow one, as the lobby's choices
 * have theirs, always, so none moves as they're picked: leave it off on a
 * touch screen.
 */
export function Tabs<T extends string>(props: {
	tabs: Tab<T>[]
	selected: T
	onSelect: (id: T) => void
	/** What they pick between, for a screen reader: "Run type". */
	label: string
	/** The id of what they show, for a screen reader (`role="tabpanel"`). */
	controls?: string
	/** Show each tab's `key` on it. */
	keys?: boolean
	style?: JSX.CSSProperties
}) {
	const at = () => props.tabs.findIndex((tab) => tab.id === props.selected)
	const onKey = (event: KeyboardEvent) => {
		if (event.ctrlKey || event.metaKey || event.altKey) return
		const own = props.tabs.find(
			(tab) => tab.key?.toLowerCase() === event.key.toLowerCase(),
		)
		if (!own && event.key !== 'Tab') return
		event.preventDefault()
		const by = event.shiftKey ? -1 : 1
		const to =
			own ?? props.tabs[(at() + by + props.tabs.length) % props.tabs.length]
		if (to.id !== props.selected) props.onSelect(to.id)
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	return (
		<div
			role="tablist"
			aria-label={props.label}
			style={{ ...styles.tabs, ...props.style }}
		>
			<For each={props.tabs}>
				{(tab, i) => {
					const picked = () => tab.id === props.selected
					return (
						<button
							type="button"
							role="tab"
							aria-selected={picked() ? 'true' : 'false'}
							aria-controls={props.controls}
							// Tab's taken to move between them (above), so none's
							// focused by it.
							tabindex={-1}
							style={freshStyle({
								...styles.tab,
								...(i() > 0 ? styles.after : {}),
								...(picked() ? styles.picked : {}),
							})}
							// Nor by a click: its keys work from anywhere, and focused,
							// it'd get the browser's ring round it.
							onMouseDown={(event) => event.preventDefault()}
							onClick={() => !picked() && props.onSelect(tab.id)}
						>
							<span style={styles.label}>{tab.label}</span>
							<Show when={props.keys && tab.key}>
								{(key) => (
									<Key size="xs" tone="accent">
										{key()}
									</Key>
								)}
							</Show>
						</button>
					)
				}}
			</For>
		</div>
	)
}

/** As thick as the frame round the block: its border. */
const RULE = '4px solid white'

const styles = {
	tabs: {
		display: 'flex',
	},
	tab: {
		flex: '1 1 0',
		'min-width': 0,
		height: '36px',
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		gap: '6px',
		padding: '0 8px 2px',
		'box-sizing': 'border-box',
		// Lighter than the block, over its own background: stood back from it.
		background: 'rgba(255, 255, 255, 0.22)',
		color: 'rgba(255, 255, 255, 0.75)',
		border: 'none',
		'border-bottom': RULE,
		'border-radius': 0,
		// Never focused (see above), but no ring should it be: which is
		// picked is plain enough.
		outline: 'none',
		'font-family': 'var(--font-pixel)',
		'font-size': '16px',
		'line-height': 1,
		'white-space': 'nowrap',
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
		cursor: 'pointer',
	},
	/**
	 * Open to the block: no rule under it, the block's own (dark) background,
	 * and its name white.
	 */
	picked: {
		background: 'none',
		color: 'white',
		// No border at all, its room padding instead: a clear one would meet
		// the rule down its left at a slant, and cut that corner off.
		'border-bottom': 'none',
		'padding-bottom': '6px',
		cursor: 'default',
	},
	/** Cut short, if it has to be, not its key. */
	label: {
		'min-width': 0,
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
	},
	/** A rule between each and the one before it. */
	after: {
		'border-left': RULE,
	},
} satisfies Record<string, JSX.CSSProperties>
