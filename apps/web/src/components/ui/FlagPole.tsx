import { css, cx } from '@style/css'
import type { JSX } from 'solid-js'

/**
 * A pixel flagpole for a flag emoji to fly from: a silver pole, lit down its
 * left, with a gold knob on top. Sized in `em` against its own font size, so
 * set that to the flag's and one of the flag's pixels (a 16th of it) is one of
 * the pole's. Place it, and say how far down it reaches, with `class`.
 *
 * To fly a flag `Emoji` from its top, start it 0.225em down that emoji's box:
 * every flag's art begins two of its sixteen rows down (0.125em), and `Emoji`
 * nudges its picture down a further 0.1em.
 *
 * It sits behind everything else in its stacking context (`z-index: -1`), so
 * the runners stood round it, and the words, come in front of it. `base` stands
 * it on a stone footing, for where its foot is seen.
 */
export function FlagPole(props: {
	class?: string
	style?: JSX.CSSProperties
	base?: boolean
}) {
	return (
		<span
			class={cx(styles.pole, props.base && styles.base, props.class)}
			style={props.style}
			aria-hidden="true"
		/>
	)
}

/** One pixel of a 16-pixel flag. */
const PX = '0.0625em'

const styles = {
	pole: css({
		position: 'absolute',
		zIndex: -1,
		width: `calc(${PX} * 2)`,
		background: `linear-gradient(90deg, #f4f4f5 0 ${PX}, #a1a1aa ${PX})`,
		pointerEvents: 'none',
		// The knob: four pixels wide, two tall, over the top of the pole.
		'&::before': {
			content: '""',
			position: 'absolute',
			left: `calc(${PX} * -1)`,
			top: `calc(${PX} * -2)`,
			width: `calc(${PX} * 4)`,
			height: `calc(${PX} * 2)`,
			background: `linear-gradient(90deg, #fff3a8 0 ${PX}, #f9cf43 ${PX} calc(${PX} * 3), #e09a18 calc(${PX} * 3))`,
		},
	}),
	/** A stone footing, six pixels wide and three tall, lit along its top. */
	base: css({
		'&::after': {
			content: '""',
			position: 'absolute',
			left: `calc(${PX} * -2)`,
			bottom: 0,
			width: `calc(${PX} * 6)`,
			height: `calc(${PX} * 3)`,
			background: `linear-gradient(180deg, #e4e4e7 0 ${PX}, #a1a1aa ${PX} calc(${PX} * 2), #71717a calc(${PX} * 2))`,
		},
	}),
}
