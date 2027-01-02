import type { JSX } from '@solidjs/web'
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
					// A phone can only join a Room: Join Game first, in rows big enough to tap.
					initial={ON_COMPUTER ? 0 : 1}
					rowPad={ON_COMPUTER ? undefined : '14px'}
				/>
			</Panel>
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
} satisfies Record<string, JSX.CSSProperties>
