import busEmoji from '@/assets/emoji/bus.png'
import type { JSX } from '@solidjs/web'
import { For } from 'solid-js'
import mudAsset from '../assets/obstacles/mud.png'
import mummyAsset from '../assets/obstacles/mummy.png'
import { ROCK } from '../courses/kit/rock'
import { CollectableArt } from '../draw/art/collectable'
import type { Collectable } from '../game/collectables'
import { touchScreen } from '../input'
import { Key } from '../ui/Key'
import { Menu, Panel } from '../ui/Menu'

const CONTROLS: { keys: string[]; does: string }[] = [
	{ keys: ['→', 'D'], does: 'Run' },
	{ keys: ['←', 'A'], does: 'Run back' },
	{ keys: ['↑', 'W', 'Space'], does: 'Jump (hold to go higher)' },
	{ keys: ['↓', 'S'], does: 'Duck, slide, drop down' },
	{ keys: ['Esc', 'P'], does: 'Pause' },
]

/** The on-screen buttons a touch screen gets in place of the keys. */
const TOUCH_CONTROLS: { keys: string[]; does: string }[] = [
	{ keys: ['→'], does: 'Run' },
	{ keys: ['←'], does: 'Run back' },
	{ keys: ['↑'], does: 'Jump (hold to go higher)' },
	{ keys: ['↓'], does: 'Duck, slide, drop down' },
	{ keys: ['II'], does: 'Pause' },
]

/** A few of a kind, side by side, to stand for all of them. */
function Examples(props: { children: JSX.Element; zoom?: number }) {
	return (
		<div style={{ ...styles.examples, zoom: props.zoom ?? 1 }}>
			{props.children}
		</div>
	)
}

/** Fika and rides, as they're seen on the course. */
function Pictures(props: { ids: Collectable[]; zoom?: number }) {
	return (
		<Examples zoom={props.zoom}>
			<For each={props.ids}>{(id) => <CollectableArt id={id} />}</For>
		</Examples>
	)
}

/**
 * How to play: the controls and what's on a course, in
 * kinds (Obstacles, Boosts, Rides) rather than one by one: there are too many
 * of each to go through.
 */
export function InstructionsScreen(props: { onBack: () => void }) {
	const onTouch = touchScreen()
	const course: { icon: JSX.Element; text: string }[] = [
		{
			// Facing right, as it comes after you in the game.
			icon: (
				<img
					src={busEmoji}
					alt=""
					style={{ width: '48px', transform: 'scaleX(-1)' }}
				/>
			),
			text: "The Scoop Bus is right behind you. Get scooped, or fall down a gap, and you're out of the race.",
		},
		{
			icon: (
				<Examples zoom={0.85}>
					<img
						src={ROCK.asset}
						alt=""
						class="pixelated"
						style={{ height: '22px' }}
					/>
					<img
						src={mudAsset}
						alt=""
						class="pixelated"
						style={{ height: '14px' }}
					/>
					{/* Its first frame: the sheet has two, side by side. */}
					<div
						style={{
							width: '27px',
							height: '43.5px',
							background: `url("${mummyAsset}") 0 0 / 54px 43.5px no-repeat`,
							'image-rendering': 'pixelated',
						}}
					/>
				</Examples>
			),
			text: 'Obstacles: jump over them or duck under them. Hit one and you stumble.',
		},
		{
			icon: <Pictures ids={['fika:kanelbulle']} zoom={1.5} />,
			text: 'Boosts, like fika, give you a burst of speed.',
		},
		{
			icon: (
				<Pictures
					ids={['ride:corgi', 'ride:goose', 'ride:llama']}
					zoom={0.75}
				/>
			),
			text: 'Rides: run or jump into one to climb on. Duck to get off.',
		},
	]

	return (
		<div style={styles.screen}>
			<Panel title="How to play" style={{ width: '880px' }}>
				<div style={styles.goal}>
					<span style={styles.goalTag}>Goal</span>
					Make it to the end of the course without the Scoop Bus catching you!
				</div>
				<div style={styles.columns}>
					<div style={styles.column}>
						<div style={styles.heading}>Controls</div>
						<For each={onTouch ? TOUCH_CONTROLS : CONTROLS}>
							{(control) => (
								<div style={styles.row}>
									<div
										style={{
											...styles.keys,
											...(onTouch ? { width: '44px' } : {}),
										}}
									>
										<For each={control.keys}>{(key) => <Key>{key}</Key>}</For>
									</div>
									<span>{control.does}</span>
								</div>
							)}
						</For>
						<div style={styles.note}>
							{onTouch
								? 'These buttons appear on screen as you run.'
								: 'Or a gamepad: stick to run, A to jump, B to duck.'}
						</div>
					</div>
					<div style={styles.column}>
						<div style={styles.heading}>On the course</div>
						<For each={course}>
							{(thing) => (
								<div style={styles.row}>
									<div style={styles.icon}>{thing.icon}</div>
									<span>{thing.text}</span>
								</div>
							)}
						</For>
					</div>
				</div>
				<div
					style={{
						width: '200px',
						'align-self': 'center',
						'margin-top': '8px',
					}}
				>
					<Menu
						items={[{ label: 'Back', choose: props.onBack }]}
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
	goal: {
		'align-self': 'center',
		display: 'flex',
		'align-items': 'baseline',
		gap: '8px',
		'max-width': '680px',
		'text-align': 'center',
		padding: '4px 16px',
		background: 'rgba(255, 210, 63, 0.12)',
		border: '2px solid rgba(255, 210, 63, 0.5)',
		'font-family': '"Cabin", sans-serif',
		'font-size': '16px',
		color: 'white',
	},
	goalTag: {
		'font-family': 'var(--font-pixel)',
		'font-size': '14px',
		color: '#ffd23f',
		'flex-shrink': 0,
	},
	columns: {
		display: 'grid',
		'grid-template-columns': '340px 1fr',
		gap: '28px',
	},
	column: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '6px',
	},
	heading: {
		'font-size': '20px',
		color: '#ffd23f',
		'margin-bottom': '2px',
	},
	row: {
		display: 'flex',
		'align-items': 'center',
		gap: '14px',
		'min-height': '38px',
		'font-family': '"Cabin", sans-serif',
		'font-size': '16px',
		'line-height': 1.25,
	},
	keys: {
		display: 'flex',
		gap: '5px',
		width: '136px',
		'flex-shrink': 0,
	},
	note: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '16px',
		opacity: 0.85,
		'margin-top': '6px',
	},
	icon: {
		width: '120px',
		'flex-shrink': 0,
		display: 'flex',
		'justify-content': 'center',
		'align-items': 'center',
		'image-rendering': 'pixelated',
	},
	examples: {
		display: 'flex',
		gap: '8px',
		'align-items': 'flex-end',
	},
} satisfies Record<string, JSX.CSSProperties>
