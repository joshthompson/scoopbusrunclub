import { type PixelRect, pixelArt } from '../../courses/kit/pixelArt'
import { PixelArt } from '../PixelArt'

/**
 * A gold star: for a course done completely, its gold medal, all its
 * collectables and its special goal.
 */

const COLUMNS = 11
const ROWS = 11
const GOLD = '#f4c430'
const DARK = '#b8861a'
const LIGHT = '#fff1a8'

const SHAPE: PixelRect[] = [
	[5, 0, 1, 2, GOLD],
	[4, 2, 3, 2, GOLD],
	[0, 4, 11, 1, GOLD],
	[1, 5, 9, 1, GOLD],
	[2, 6, 7, 1, GOLD],
	[2, 7, 7, 1, GOLD],
	[1, 8, 3, 1, GOLD],
	[7, 8, 3, 1, GOLD],
	[1, 9, 2, 1, GOLD],
	[8, 9, 2, 1, GOLD],
	[0, 10, 2, 1, DARK],
	[9, 10, 2, 1, DARK],
	// Its shading, and the light on it.
	[6, 5, 4, 1, DARK],
	[6, 6, 3, 2, DARK],
	[4, 3, 1, 2, LIGHT],
	[3, 5, 1, 1, LIGHT],
]
const STAR = pixelArt(COLUMNS, ROWS, SHAPE)
/**
 * The same star, all one colour, a mark on something dark: its top point a
 * pixel longer, so it's an even height, to sit exactly in the middle of a
 * box the same as digits beside it (14 px tall, at 16 px) do.
 */
const PLAIN_ROWS = ROWS + 1
const PLAIN = pixelArt(COLUMNS, PLAIN_ROWS, [
	[5, 0, 1, 1, 'white'],
	...SHAPE.map(([x, y, w, h]): PixelRect => [x, y + 1, w, h, 'white']),
])

/** A star, `scale` px a pixel of it: gold, or all white if `plain`. */
export function StarArt(props: { scale?: number; plain?: boolean }) {
	const scale = () => props.scale ?? 2
	return (
		<div style={{ display: 'inline-block', 'line-height': 0 }}>
			<PixelArt
				src={props.plain ? PLAIN : STAR}
				width={COLUMNS * scale()}
				height={(props.plain ? PLAIN_ROWS : ROWS) * scale()}
			/>
		</div>
	)
}
