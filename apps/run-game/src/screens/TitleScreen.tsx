import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { onCleanup } from 'solid-js'
import { play } from '../sfx'
import { Logo, Menu, OUTLINED_FLAT, Panel } from '../ui/Menu'
import { onHover } from '../ui/hover'

export function TitleScreen(props: {
	onSinglePlayer: () => void
	onMultiPlayer: () => void
	onHighScores: () => void
	onInstructions: () => void
	onOptions: () => void
	onCollectables: () => void
	onCredits: () => void
	/** The item to start on: whichever was last chosen. */
	initial: number
	onChange: (index: number) => void
}) {
	const items = [
		{ label: 'Single Player', choose: props.onSinglePlayer },
		{ label: 'Multi Player', choose: props.onMultiPlayer },
		{ label: 'High Scores', choose: props.onHighScores },
		{ label: 'Collectables', choose: props.onCollectables },
		{ label: 'Instructions', choose: props.onInstructions },
		{ label: 'Options', choose: props.onOptions },
	]
	/** The website's own page, from its corner. */
	const SITE = 'https://scoopbus.run'
	// Off the menu's bottom, or its top: on to the corners, Credits first.
	// Left and right go between the two, round and round; down goes on round
	// to the menu's top, up back to its bottom.
	const [corner, setCorner] = createSignal<'credits' | 'site' | null>(null)
	const [index, setIndex] = createSignal(props.initial)
	const leaveCorner = (to: number) => {
		setCorner(null)
		setIndex(to)
		play('move')
	}
	const pickCorner = (which: 'credits' | 'site') => {
		if (corner() === which) return
		setCorner(which)
		play('move')
	}
	// Registered before the Menu's own, so the keys taken here never reach it:
	// up from Credits would otherwise also move it up from Options.
	const onKey = (event: KeyboardEvent) => {
		const at = corner()
		if (!at) return
		const take = () => {
			event.preventDefault()
			event.stopImmediatePropagation()
		}
		if (['ArrowUp', 'w', 'W'].includes(event.key)) {
			take()
			leaveCorner(items.length - 1)
		} else if (['ArrowDown', 's', 'S'].includes(event.key)) {
			take()
			leaveCorner(0)
		} else if (
			['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(event.key)
		) {
			take()
			pickCorner(at === 'credits' ? 'site' : 'credits')
		} else if (event.key === 'Enter' || event.key === ' ') {
			take()
			play('select')
			if (at === 'credits') props.onCredits()
			else window.open(SITE, '_blank', 'noopener,noreferrer')
		}
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	return (
		<div style={styles.screen}>
			<div
				style={{
					animation: 'title-in 0.7s cubic-bezier(0.2, 1.4, 0.4, 1) both',
				}}
			>
				<Logo size={76} />
			</div>
			<div style={styles.tagline}>Run for your life. Don’t get scooped.</div>
			<Panel
				style={{ width: '300px', 'margin-top': '10px', padding: '14px 18px' }}
			>
				<Menu
					initial={props.initial}
					selected={index()}
					onChange={(i) => {
						setIndex(i)
						props.onChange(i)
					}}
					active={!corner()}
					onLeave={() => pickCorner('credits')}
					// The mouse back on the menu, off a corner it picked.
					onPoint={() => setCorner(null)}
					items={items}
				/>
			</Panel>
			{/* Credits, down in the corner, as the website's link is in the other. */}
			<button
				type="button"
				style={{
					...styles.credits,
					...(corner() === 'credits'
						? { ...styles.cornerPicked, 'transform-origin': 'left bottom' }
						: {}),
				}}
				onMouseEnter={onHover(() => pickCorner('credits'))}
				onClick={props.onCredits}
			>
				Credits
			</button>
			<a
				href={SITE}
				target="_blank"
				rel="noopener noreferrer"
				style={{
					...styles.footer,
					...(corner() === 'site'
						? { ...styles.cornerPicked, 'transform-origin': 'right bottom' }
						: {}),
				}}
				onMouseEnter={onHover(() => pickCorner('site'))}
			>
				scoopbus.run
			</a>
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
		'padding-top': '22px',
	},
	tagline: {
		...OUTLINED_FLAT,
		'margin-top': '10px',
		'font-size': '20px',
		'white-space': 'nowrap',
	},
	credits: {
		...OUTLINED_FLAT,
		position: 'absolute',
		// A big padding round small text, for a finger on a phone, and moved
		// out by it so the text stays in its place.
		left: '6px',
		bottom: '-2px',
		'font-size': '16px',
		background: 'none',
		border: 'none',
		padding: '12px 10px',
		cursor: 'pointer',
		transition: 'transform 0.12s ease-out',
	},
	// Picked: not a menu item's yellow box, as they're links off in the
	// corners, not the menu's own. Yellow, grown up and out of its corner.
	cornerPicked: {
		color: '#ffd23f',
		transform: 'scale(1.35)',
	},
	footer: {
		...OUTLINED_FLAT,
		position: 'absolute',
		right: '6px',
		bottom: '-2px',
		'font-size': '16px',
		padding: '12px 10px',
		display: 'inline-block',
		'text-decoration': 'none',
		transition: 'transform 0.12s ease-out',
	},
} satisfies Record<string, JSX.CSSProperties>
