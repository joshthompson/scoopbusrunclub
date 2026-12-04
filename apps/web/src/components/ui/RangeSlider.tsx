import { css, cx } from '@style/css'

/**
 * A slider with two thumbs, for picking a stretch of whole steps from `min` to
 * `max`, in the same wooden style as the site's single sliders. The thumbs
 * can't pass each other: there's always `minGap` steps between them.
 *
 * `onInput` fires as either thumb moves; `onChange` once it's let go.
 */
export function RangeSlider(props: {
	min: number
	max: number
	value: [number, number]
	minGap?: number
	onInput: (value: [number, number]) => void
	onChange?: (value: [number, number]) => void
	/** What each thumb picks, for screen readers. */
	labels?: [string, string]
	class?: string
}) {
	const gap = () => props.minGap ?? 1
	const span = () => Math.max(1, props.max - props.min)
	const fraction = (value: number) => (value - props.min) / span()

	const pick = (index: 0 | 1, raw: number): [number, number] => {
		const [from, to] = props.value
		if (index === 0) return [Math.min(raw, to - gap()), to]
		return [from, Math.max(raw, from + gap())]
	}

	const thumb = (index: 0 | 1) => (
		<input
			type="range"
			class={styles.input}
			min={props.min}
			max={props.max}
			step="1"
			value={props.value[index]}
			aria-label={props.labels?.[index]}
			// Pulled together at the top end, the first thumb has to be the one
			// on top, or it could never be dragged back down.
			style={{
				'z-index':
					index === 0 && props.value[0] > props.max - gap() * 2 ? 2 : 1,
			}}
			onInput={(event) => {
				const value = pick(index, Number(event.currentTarget.value))
				// Held at the other thumb, the input still shows where it was
				// dragged to unless it's put back.
				event.currentTarget.value = String(value[index])
				props.onInput(value)
			}}
			onChange={() => props.onChange?.(props.value)}
		/>
	)

	return (
		<div
			class={cx(styles.slider, props.class)}
			style={{
				'--from': `${fraction(props.value[0])}`,
				'--to': `${fraction(props.value[1])}`,
			}}
		>
			{thumb(0)}
			{thumb(1)}
		</div>
	)
}

const thumbStyle = {
	appearance: 'none',
	width: 'var(--thumb)',
	height: '24px',
	boxSizing: 'border-box',
	background: 'var(--dirt-control)',
	border: '2px solid var(--dirt-control-dark)',
	borderRadius: '2px',
	cornerShape: 'notch',
	boxShadow: 'inset 0 -4px 0 var(--dirt-control-dark)',
	cursor: 'grab',
	// The inputs let the pointer through; only their thumbs catch it.
	pointerEvents: 'auto',
} as const

const styles = {
	slider: css({
		'--thumb': '18px',
		position: 'relative',
		width: '100%',
		height: '14px',
		border: '2px solid var(--dirt-darker-brown)',
		borderRadius: '3px',
		cornerShape: 'notch',
		boxSizing: 'border-box',
		// The fill runs between the thumbs' centres, which sit half a thumb in
		// from each end of the track.
		background: `linear-gradient(
			to right,
			var(--dirt-parchment) 0 calc(var(--thumb) / 2 + var(--from) * (100% - var(--thumb))),
			var(--dirt-dark-brown) 0 calc(var(--thumb) / 2 + var(--to) * (100% - var(--thumb))),
			var(--dirt-parchment) 0
		)`,
	}),
	input: css({
		position: 'absolute',
		inset: '-2px',
		width: 'calc(100% + 4px)',
		height: 'calc(100% + 4px)',
		margin: 0,
		appearance: 'none',
		background: 'transparent',
		pointerEvents: 'none',
		outline: 'none',
		'&::-webkit-slider-thumb': thumbStyle,
		'&::-moz-range-thumb': thumbStyle,
		'&::-moz-range-track': { background: 'transparent' },
		_focusVisible: {
			'&::-webkit-slider-thumb': {
				outline: '2px solid var(--dirt-darker-brown)',
				outlineOffset: '2px',
			},
			'&::-moz-range-thumb': {
				outline: '2px solid var(--dirt-darker-brown)',
				outlineOffset: '2px',
			},
		},
	}),
}
