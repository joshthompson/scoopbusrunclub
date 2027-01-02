import type { JSX } from '@solidjs/web'
import { freshStyle } from './freshStyle'

/**
 * A key on a keyboard, wherever one's shown: a white cap with a grey edge
 * under it, its letter or glyph on it. A word on it ("Space", "Esc") is
 * smaller, to fit. `xs` sits in a line of small words (the lobby's help),
 * `sm` beside a list of what each does (How to play), `md` big (the start
 * screen). `accent` is yellow, for a key tied to something yellow: the
 * lobby's choices under the cards. `off` is greyed, for a key that does
 * nothing for now: kept, so what it's in doesn't change size.
 */
export function Key(props: {
	children: string
	size?: 'xs' | 'sm' | 'md'
	tone?: 'plain' | 'accent' | 'off'
}) {
	const size = () => props.size ?? 'sm'
	const wide = () => props.children.length > 1
	return (
		<span
			style={freshStyle({
				...styles.key,
				...SIZES[size()],
				...(wide() ? WIDE[size()] : {}),
				...(props.tone === 'accent' ? styles.accent : {}),
				...(props.tone === 'off' ? styles.off : {}),
			})}
		>
			{props.children}
		</span>
	)
}

const SIZES = {
	xs: {
		'min-width': '17px',
		padding: '2px 4px 1px',
		'border-bottom-width': '3px',
		'font-size': '12px',
		'line-height': 1,
	},
	sm: {
		'min-width': '30px',
		padding: '4px 7px 5px',
		'font-size': '15px',
		'line-height': 1.25,
	},
	md: {
		'min-width': '34px',
		height: '34px',
		padding: '6px 6px 0',
		'font-size': '20px',
	},
} satisfies Record<string, JSX.CSSProperties>

/** A word on it, smaller, to fit. */
const WIDE = {
	xs: { 'font-size': '10px', padding: '3px 5px 2px' },
	sm: { 'font-size': '12px', padding: '6px 8px 7px' },
	md: { 'font-size': '14px', padding: '9px 8px 0' },
} satisfies Record<string, JSX.CSSProperties>

const styles = {
	key: {
		display: 'inline-block',
		'box-sizing': 'border-box',
		background: 'white',
		color: 'var(--ink)',
		'border-bottom': '4px solid #9aa3a8',
		'font-family': 'var(--font-pixel)',
		'text-align': 'center',
		'text-shadow': 'none',
		'white-space': 'nowrap',
	},
	accent: { background: '#ffd23f', 'border-bottom-color': '#c9971c' },
	off: {
		background: '#6b767c',
		color: 'rgba(15, 31, 41, 0.75)',
		'border-bottom-color': '#454f54',
	},
} satisfies Record<string, JSX.CSSProperties>
