import { css } from '@style/css'

/**
 * A replay's controls, as the 2D parkrun replay has them and the live
 * replay too: a notched play button, a parchment slider with the time either
 * side, and a row of speed buttons.
 */
export const replayControls = {
	controls: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.5rem',
		alignItems: 'center',
		padding: '0.5rem 0',
	}),
	playButton: css({
		fontSize: '1.5rem',
		background: 'none',
		border: '2px solid var(--color-black)',
		borderRadius: '4px',
		cornerShape: 'notch',
		width: '48px',
		height: '48px',
		cursor: 'pointer',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		color: 'var(--color-black)',
		dropShadow: '0 6px 0 var(--color-black)',
		_hover: {
			background: 'var(--overlay-white-10)',
		},
	}),
	sliderRow: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.5rem',
		width: '100%',
		maxWidth: '600px',
	}),
	slider: css({
		flex: 1,
		height: '6px',
		appearance: 'none',
		background: 'var(--dirt-parchment)',
		borderRadius: '3px',
		outline: 'none',
		cursor: 'pointer',
		'&::-webkit-slider-thumb': {
			appearance: 'none',
			width: '16px',
			height: '16px',
			borderRadius: '2px',
			background: 'var(--dirt-control)',
			cornerShape: 'notch',
			cursor: 'grab',
			border: '2px solid var(--dirt-control-dark)',
		},
		'&::-moz-range-thumb': {
			width: '16px',
			height: '16px',
			borderRadius: '2px',
			background: 'var(--dirt-control)',
			cornerShape: 'notch',
			cursor: 'grab',
			border: '2px solid var(--dirt-control-dark)',
		},
	}),
	time: css({
		fontSize: '1.75rem',
		color: 'var(--color-black)',
		fontFamily: '"Jersey 10", sans-serif',
		minWidth: '55px',
		textAlign: 'center',
	}),
	/**
	 * A row of choices where one is picked, like the speeds or 2D / 3D: give
	 * it `role="group"`, and each `choice` `aria-pressed`. The pressed one is
	 * white and pushed in.
	 */
	choiceRow: css({
		display: 'flex',
		gap: '0.4rem',
		flexWrap: 'wrap',
		justifyContent: 'center',
	}),
	choice: css({
		fontFamily: '"Jersey 10", sans-serif',
		padding: '0.3rem 0.7rem',
		border: '2px solid var(--color-black)',
		borderRadius: '2px',
		background: 'rgba(255,255,255,0.05)',
		color: 'var(--color-black)',
		cursor: 'pointer',
		cornerShape: 'notch',
		fontSize: '1.25rem',
		fontWeight: 600,
		'&[aria-pressed="false"]:hover': { background: 'var(--overlay-white-15)' },
		'&[aria-pressed="true"]': {
			background: 'var(--color-white)',
			boxShadow: 'inset 0 3px 0 var(--overlay-black-30)',
			cursor: 'default',
		},
	}),
}
