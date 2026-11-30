import { For } from 'solid-js'

/**
 * A hand-drawn 13×13 pixel star. `o` outline, `y` fill, `h` highlight,
 * `s` shade, `.` empty.
 */
const STAR = [
	'......o......',
	'.....oyo.....',
	'.....oho.....',
	'....oyhyo....',
	'ooooohhyyoooo',
	'oyyhhhyyyyyso',
	'.oyyyyyyyyso.',
	'..oyyyyyyso..',
	'...oyyyyyo...',
	'...oyysyyo...',
	'..oyso.osyo..',
	'.oyso...osyo.',
	'.ooo.....ooo.',
]

const COLOURS = {
	on: { o: '#7a4300', y: '#ffc927', h: '#fff4a8', s: '#e88f00' },
	off: { o: '#8c8c8c', y: '#d6d6d6', h: '#f2f2f2', s: '#b8b8b8' },
}

type Pixel = 'o' | 'y' | 'h' | 's'

const PIXELS = STAR.flatMap((row, y) =>
	[...row].flatMap((cell, x) =>
		cell === '.' ? [] : [{ x, y, cell: cell as Pixel }],
	),
)

export function PixelStar(props: {
	/** Grey and unlit, for a star that hasn't been picked */
	off?: boolean
	/** Size of one pixel, in CSS pixels */
	scale?: number
	class?: string
}) {
	const size = () => STAR.length * (props.scale ?? 2)
	return (
		<svg
			viewBox={`0 0 ${STAR[0].length} ${STAR.length}`}
			width={size()}
			height={size()}
			shape-rendering="crispEdges"
			aria-hidden="true"
			class={props.class}
		>
			<For each={PIXELS}>
				{(pixel) => (
					<rect
						x={pixel.x}
						y={pixel.y}
						width={1}
						height={1}
						fill={COLOURS[props.off ? 'off' : 'on'][pixel.cell]}
					/>
				)}
			</For>
		</svg>
	)
}
