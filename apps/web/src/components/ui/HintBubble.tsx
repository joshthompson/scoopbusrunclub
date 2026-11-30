import { css, cx } from '@style/css'
import type { JSX } from 'solid-js'

/**
 * A little black speech bubble that bobs above whatever it's placed in (which
 * needs `position: relative`), with a stepped pixel arrow pointing down at it.
 *
 * `align="start"` lines its left edge up with the thing it points at, for
 * anything near the left of a phone, where a centred bubble would go off
 * screen.
 */
export function HintBubble(props: {
	children: JSX.Element
	align?: 'center' | 'start'
	class?: string
}) {
	return (
		<span
			class={cx(
				styles.hint,
				props.align === 'start' ? styles.start : styles.center,
				props.class,
			)}
			aria-hidden="true"
		>
			<span class={styles.bubble}>{props.children}</span>
			<span class={styles.arrow} />
		</span>
	)
}

const styles = {
	hint: css({
		position: 'absolute',
		bottom: 'calc(100% + 8px)',
		zIndex: 2,
		display: 'flex',
		flexDirection: 'column',
		pointerEvents: 'none',
		// One shadow under the bubble and its arrow together
		filter: 'drop-shadow(0 2px 0 var(--overlay-black-25))',
		animation: 'profileHintBounce 0.8s ease-in-out infinite alternate',
	}),
	center: css({
		left: '50%',
		transform: 'translateX(-50%)',
		alignItems: 'center',
	}),
	start: css({
		left: 0,
		alignItems: 'flex-start',
		// Lined up under the middle of a 32px button
		'& > :last-child': { ml: '10px' },
	}),
	bubble: css({
		background: 'var(--color-black)',
		color: 'var(--color-white)',
		borderRadius: '4px',
		cornerShape: 'notch',
		padding: '4px 8px',
		fontSize: '12px',
		lineHeight: 1.3,
		fontWeight: 'bold',
		letterSpacing: 'normal',
		textTransform: 'none',
		whiteSpace: 'nowrap',
	}),
	/** A stepped pixel triangle pointing down */
	arrow: css({
		display: 'block',
		width: '12px',
		height: '6px',
		background: 'var(--color-black)',
		clipPath:
			'polygon(0 0, 12px 0, 12px 2px, 10px 2px, 10px 4px, 8px 4px, 8px 6px, 4px 6px, 4px 4px, 2px 4px, 2px 2px, 0 2px)',
	}),
}
