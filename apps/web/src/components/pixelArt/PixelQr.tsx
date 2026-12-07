import { qrCode } from '@/utils/qr'
import { css, cx } from '@style/css'
import { createEffect } from 'solid-js'

/** Modules of plain margin round a QR code, as scanners want. */
const QUIET = 2

/**
 * `text` as a QR code, drawn a canvas pixel to a module and blown up crisp:
 * dark on a light card, for any phone camera to read.
 */
export function PixelQr(props: {
	text: string
	label: string
	dark?: string
	light?: string
	/** CSS pixels to a module. */
	scale?: number
	class?: string
}) {
	let canvas: HTMLCanvasElement | undefined

	createEffect(() => {
		if (!canvas) return
		const modules = qrCode(props.text)
		const size = modules.length + QUIET * 2
		canvas.width = size
		canvas.height = size
		canvas.style.width = `${size * (props.scale ?? 4)}px`
		const ctx = canvas.getContext('2d')
		if (!ctx) return
		ctx.fillStyle = props.light ?? '#fffaf0'
		ctx.fillRect(0, 0, size, size)
		ctx.fillStyle = props.dark ?? '#1a1208'
		modules.forEach((row, y) =>
			row.forEach((dark, x) => {
				if (dark) ctx.fillRect(x + QUIET, y + QUIET, 1, 1)
			}),
		)
	})

	return (
		<canvas
			ref={canvas}
			class={cx(styles.canvas, props.class)}
			role="img"
			aria-label={props.label}
		/>
	)
}

const styles = {
	canvas: css({
		display: 'block',
		aspectRatio: '1',
		imageRendering: 'pixelated',
	}),
}
