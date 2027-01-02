import type { JSX } from '@solidjs/web'
import { onSettled } from 'solid-js'
import { play } from '../sfx'
import { Panel } from './Menu'

/**
 * "Are you sure?", over the screen, before something that can't be taken
 * back: what it is, what it'll do, and a button for each way. Enter (or
 * `confirm`'s button) goes ahead; Esc (or Cancel, or clicking off it)
 * doesn't. Its keys are its own: none of them gets to the screen under it.
 */
export function ConfirmDialog(props: {
	title: string
	text: string
	/** The button that goes ahead: "Close Room", say. */
	confirm: string
	onConfirm: () => void
	onCancel: () => void
}) {
	let yes: HTMLButtonElement | undefined
	// Focused, so its keys come here: not to the screen under it.
	onSettled(() => yes?.focus())
	const cancel = () => {
		play('back')
		props.onCancel()
	}
	const confirm = () => {
		play('select')
		props.onConfirm()
	}
	return (
		// Fixed to the stage, which is scaled (and so holds it): over all of it.
		<div
			style={styles.back}
			onClick={(event) => {
				if (event.target === event.currentTarget) cancel()
			}}
			onKeyDown={(event) => {
				// Kept from the screen under it, whose keys these may be too.
				event.stopPropagation()
				if (event.key === 'Enter') {
					// Not the focused button's click as well.
					event.preventDefault()
					confirm()
				}
				if (event.key === 'Escape') cancel()
			}}
		>
			<Panel style={styles.panel}>
				<div style={styles.title}>{props.title}</div>
				<div style={styles.text}>{props.text}</div>
				<div style={styles.buttons}>
					<button type="button" style={styles.button} onClick={cancel}>
						Cancel
					</button>
					<button
						ref={yes}
						type="button"
						style={{ ...styles.button, ...styles.yes }}
						onClick={confirm}
					>
						{props.confirm} ↵
					</button>
				</div>
			</Panel>
		</div>
	)
}

const styles = {
	back: {
		position: 'fixed',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		background: 'var(--overlay-black-50)',
		'z-index': 10,
	},
	panel: { width: '380px', gap: '12px', padding: '18px 22px' },
	title: { 'font-size': '24px' },
	text: { 'font-size': '16px', 'text-align': 'center', 'line-height': 1.3 },
	buttons: {
		display: 'flex',
		gap: '10px',
		'justify-content': 'flex-end',
		'align-self': 'stretch',
		'margin-top': '4px',
	},
	button: {
		padding: '6px 14px',
		background: 'transparent',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
	},
	yes: { background: 'var(--bus-red)', 'border-color': '#ffd23f' },
} satisfies Record<string, JSX.CSSProperties>
