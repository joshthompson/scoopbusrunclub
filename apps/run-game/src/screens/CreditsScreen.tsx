import { For, type JSX } from 'solid-js'
import { COFFEE_LINK, CUP } from '../ui/CoffeeLink'
import { Menu, Panel } from '../ui/Menu'

/** `big` sets a credit's names a step larger: the maker, over the helpers. */
const CREDITS: { role: string; names: string[]; big?: boolean }[] = [
	{ role: 'Made by', names: ['Josh Thompson'], big: true },
	{
		role: 'Play Testing',
		names: [
			'Alisa Vasileva',
			'Olesia Vasileva',
			'Jack Thompson',
			'Owen Pickering',
			'Olga Drochkova',
			'Melvin Valster',
		],
	},
]

export function CreditsScreen(props: { onBack: () => void }) {
	return (
		<div style={styles.screen}>
			<Panel
				title="Credits"
				style={{ 'max-width': 'calc(100vw - 32px)', 'align-items': 'center' }}
			>
				<For each={CREDITS}>
					{(credit) => (
						<div style={styles.credit}>
							<div style={styles.role}>{credit.role}</div>
							<div
								style={{
									...styles.names,
									// A long list goes in two columns, to fit the screen's height.
									'grid-template-columns':
										credit.names.length > 2 ? 'repeat(2, auto)' : 'auto',
								}}
							>
								<For each={credit.names}>
									{(name) => (
										<div
											style={{
												...styles.name,
												...(credit.big ? { 'font-size': '36px' } : {}),
											}}
										>
											{name}
										</div>
									)}
								</For>
							</div>
						</div>
					)}
				</For>
				{/* Coffee over Back. Starts on Back, so a quick Enter doesn't open a tab. */}
				<div style={styles.buttons}>
					<Menu
						items={[
							{
								label: 'Buy me a coffee',
								icon: CUP,
								choose: () =>
									window.open(COFFEE_LINK, '_blank', 'noopener,noreferrer'),
							},
							{ label: 'Back', choose: props.onBack },
						]}
						initial={1}
						onBack={props.onBack}
					/>
				</div>
			</Panel>
		</div>
	)
}

const styles = {
	screen: {
		position: 'absolute',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
	},
	buttons: {
		'min-width': '260px',
		'margin-top': '6px',
	},
	credit: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '2px',
		'margin-bottom': '8px',
	},
	role: {
		'font-size': '16px',
		opacity: 0.9,
		'letter-spacing': '0.1em',
	},
	names: {
		display: 'grid',
		'column-gap': '36px',
		'row-gap': '2px',
		'justify-items': 'center',
	},
	name: {
		'font-size': '28px',
		'white-space': 'nowrap',
		color: 'white',
		'text-shadow': '3px 3px 0 var(--bus-red)',
	},
} satisfies Record<string, JSX.CSSProperties>
