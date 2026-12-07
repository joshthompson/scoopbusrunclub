import { css, cx } from '@style/css'
import { type Palette, drawSprite } from './pixelCanvas'

/** A small hand-drawn sprite, inline, `scale` CSS pixels to each of its own. */
export function PixelSprite(props: {
	rows: readonly string[]
	palette: Palette
	scale?: number
	label?: string
	class?: string
}) {
	const width = () => props.rows[0].length
	const height = () => props.rows.length
	return (
		<canvas
			ref={(canvas) => {
				// Sized here rather than by attribute, which would come after
				// and wipe the drawing.
				canvas.width = width()
				canvas.height = height()
				const ctx = canvas.getContext('2d')
				if (ctx) drawSprite(ctx, props.rows, props.palette, 0, 0)
			}}
			class={cx(styles.sprite, props.class)}
			style={{
				width: `${width() * (props.scale ?? 3)}px`,
				height: `${height() * (props.scale ?? 3)}px`,
			}}
			role={props.label ? 'img' : undefined}
			aria-label={props.label}
			aria-hidden={props.label ? undefined : 'true'}
		/>
	)
}

export const HEART = {
	rows: ['.rr.rr.', 'rhrrrrr', 'rrrrrrr', '.rrrrd.', '..rrd..', '...d...'],
	palette: { r: '#e8322f', h: '#ffb09a', d: '#a81c1f' },
}

export const COIN = {
	rows: [
		'..oooo..',
		'.oyyyyo.',
		'oyhhyyyo',
		'oyhyyyyo',
		'oyyyyyso',
		'oyyyysso',
		'.osssso.',
		'..oooo..',
	],
	palette: { o: '#7a4300', y: '#ffc927', h: '#fff4a8', s: '#e88f00' },
}

export const LOCK = {
	rows: [
		'..ooo..',
		'.o...o.',
		'.o...o.',
		'ooooooo',
		'oyyyyyo',
		'oyyoyyo',
		'oyyoyyo',
		'ooooooo',
	],
	palette: { o: '#3a1a00', y: '#ffc927' },
}

const styles = {
	sprite: css({
		display: 'inline-block',
		imageRendering: 'pixelated',
		verticalAlign: 'middle',
	}),
}
