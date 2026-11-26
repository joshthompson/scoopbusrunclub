import type { JSX } from 'solid-js'
import { ON_COMPUTER } from '../multiplayer/onComputer'
import { Menu, OUTLINED, OUTLINED_FLAT, Panel } from '../ui/Menu'

/**
 * Multi Player: hosting a Room on this screen, or joining someone else's:
 * from a computer, to see it here just as the Host does; from a phone, on
 * the phone's own pages, with the QR code or the Room Code.
 */
export function MultiPlayerScreen(props: {
	onHost: () => void
	/** Joining from this computer. */
	onJoin: () => void
	onBack: () => void
}) {
	return (
		<div style={styles.screen}>
			<div style={styles.title}>Multi Player</div>
			<Panel style={ON_COMPUTER ? styles.panel : styles.phonePanel}>
				<Menu
					items={[
						{ label: 'Create Game', choose: props.onHost },
						{
							label: 'Join Game',
							// A phone's side of a Room is its own, where the QR code takes it.
							choose: ON_COMPUTER
								? props.onJoin
								: () => location.assign(`${import.meta.env.BASE_URL}?pad`),
						},
						{ label: 'Back', choose: props.onBack },
					]}
					onBack={props.onBack}
				/>
			</Panel>
			<div style={ON_COMPUTER ? styles.hint : styles.phoneHint}>
				{ON_COMPUTER
					? 'Create Game starts a Room on this screen. Others join it from another computer, or use a phone as their controller.'
					: // A phone can't be the big screen: it joins one.
						'Join Game: scan the Room’s QR code, or type its code.'}
			</div>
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
		'justify-content': 'center',
		gap: '18px',
	},
	title: { ...OUTLINED, 'font-size': '40px' },
	panel: { width: '420px', padding: '14px 18px' },
	/** On a phone, shrunk to fit: bigger, to tap. */
	phonePanel: { width: '560px', padding: '22px 28px' },
	hint: {
		...OUTLINED_FLAT,
		'font-size': '18px',
		'max-width': '520px',
		'text-align': 'center',
	},
	/** On a phone, shrunk to fit: bigger, to read. */
	phoneHint: {
		...OUTLINED_FLAT,
		'font-size': '28px',
		'max-width': '560px',
		'text-align': 'center',
	},
} satisfies Record<string, JSX.CSSProperties>
