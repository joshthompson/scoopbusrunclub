import { type JSX, createSignal, onCleanup } from 'solid-js'
import { play } from '../sfx'
import { Logo, Menu, OUTLINED_FLAT, Panel } from '../ui/Menu'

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
	// Down off the bottom of the menu: on to Credits, in its corner.
	const [onCredits, setOnCredits] = createSignal(false)
	// Registered before the Menu's own, so the keys taken here never reach it:
	// up from Credits would otherwise also move it up from Options.
	const onKey = (event: KeyboardEvent) => {
		if (!onCredits()) return
		if (['ArrowUp', 'w', 'W'].includes(event.key)) {
			event.preventDefault()
			event.stopImmediatePropagation()
			setOnCredits(false)
			play('move')
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault()
			event.stopImmediatePropagation()
			play('select')
			props.onCredits()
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
				style={{ width: '360px', 'margin-top': '10px', padding: '14px 18px' }}
			>
				<Menu
					initial={props.initial}
					onChange={props.onChange}
					active={!onCredits()}
					onLeave={(way) => {
						if (way === 1) {
							setOnCredits(true)
							play('move')
						}
					}}
					items={[
						{ label: 'Single Player', choose: props.onSinglePlayer },
						{ label: 'Multi Player', choose: props.onMultiPlayer },
						{ label: 'High Scores', choose: props.onHighScores },
						{ label: 'Collectables', choose: props.onCollectables },
						{ label: 'Instructions', choose: props.onInstructions },
						{ label: 'Options', choose: props.onOptions },
					]}
				/>
			</Panel>
			{/* Credits, down in the corner, as the website's link is in the other. */}
			<button
				type="button"
				style={{
					...styles.credits,
					...(onCredits() ? styles.creditsSelected : {}),
				}}
				onClick={props.onCredits}
			>
				Credits
			</button>
			<a
				href="https://scoopbus.run"
				target="_blank"
				rel="noopener noreferrer"
				style={styles.footer}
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
	},
	// Picked with the keys: the yellow of a picked menu item.
	creditsSelected: {
		background: '#ffd23f',
		color: 'var(--ink)',
		'text-shadow': 'none',
		'box-shadow': '2px 2px 0 #b33a2a',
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
	},
} satisfies Record<string, JSX.CSSProperties>
