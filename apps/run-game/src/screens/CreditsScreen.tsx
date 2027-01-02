import type { JSX } from '@solidjs/web'
import { For } from 'solid-js'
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
			'Maria Shendyapina',
			'Roman Baev',
		],
	},
]

export function CreditsScreen(props: { onBack: () => void }) {
	return (
		<div style={styles.screen}>
			<Panel
				title="Credits"
				style={{
					'max-width': 'calc(100% - 32px)',
					'max-height': 'calc(100% - 32px)',
					'align-items': 'center',
				}}
			>
				{/* Small enough that every name fits on one screen, with no scrolling. */}
				<div style={styles.list}>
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
										{(name, i) => (
											<div
												style={{
													...styles.name,
													// Two columns meet at a gutter down the middle.
													'justify-self':
														credit.names.length > 2
															? i() % 2 === 0
																? 'end'
																: 'start'
															: 'center',
													...(credit.big ? { 'font-size': '28px' } : {}),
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
				</div>
				{/* Coffee over Back. Starts on Back, so a quick Enter doesn't open a tab. */}
				<div style={styles.buttons}>
					<Menu
						items={[
							{
								label: 'Buy me a coffee',
								external: true,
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
		// One fixed cell, so the panel's max-height is measured against the picture.
		'grid-template': '100% / 100%',
		'place-items': 'center',
	},
	list: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		'align-self': 'stretch',
		gap: '10px',
		'min-height': 0,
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
		'column-gap': '28px',
		'row-gap': '2px',
	},
	name: {
		'font-size': '20px',
		'white-space': 'nowrap',
		color: 'white',
		'text-shadow': '2px 2px 0 var(--bus-red)',
	},
} satisfies Record<string, JSX.CSSProperties>
