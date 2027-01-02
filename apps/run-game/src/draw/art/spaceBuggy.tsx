import type { JSX } from '@solidjs/web'
import { type PixelRect, pixelArt } from '../../courses/kit/pixelArt'
import { PixelArt } from '../PixelArt'
import { inkOutline } from '../paint/picture'
import type { CorgiPose } from './corgi'

/**
 * A space buggy, Rocket Launch's Ride, side on and facing right, in cells
 * twice the size of a screen pixel, as the corgi is: a little moon buggy
 * for one, an open frame of teal paint with a rocket-red stripe, a purple
 * bucket seat with a runner's room in front of it, a yellow headlamp, and a
 * whip aerial on the back flying a little red flag. Two big chunky
 * wire-mesh wheels, knobbly tyres, on long suspension arms. Parked, it
 * sits on its wheels; gathered, mid-bound, its suspension is squashed down
 * flat; and in the air its arms are stretched out, wheels hanging below.
 */

const CELL = 2
const COLUMNS = 32
const ROWS = 24

export const SPACE_BUGGY_WIDTH = COLUMNS * CELL
export const SPACE_BUGGY_HEIGHT = ROWS * CELL
/** How tall it is to its seat's back, parked: what you land on to ride it. */
export const SPACE_BUGGY_BACK = 32
/** How far above its wheels whoever's riding it sits: on its seat. */
export const SPACE_BUGGY_SADDLE = 28

const PAINT = '#3fc9b4'
const PAINT_LIT = '#8ff0de'
const PAINT_SHADE = '#25917f'
const SEAT = '#8e4fb0'
const SEAT_LIT = '#c86ae0'
const STRIPE = '#d8453a'
const FLAG = '#d8453a'
const FLAG_LIT = '#ee6a52'
const LAMP = '#ffd23f'
const STEEL = '#aab3c4'
const STEEL_LIT = '#d5dce8'
const STEEL_DARK = '#6c7280'
const TYRE = '#2b2b38'
const TYRE_LIT = '#555a70'
const HUB = '#25917f'

/** A wheel's size across, in cells, and where they are: the rear's left, the front's. */
const WHEEL = 9
const REAR = 1
const FRONT = 21
const WHEEL_TOP = ROWS - WHEEL

/**
 * A wheel: a knobbly tyre round a wire mesh of spokes, you can see
 * through, and a teal hub. `x` is its left edge; `turn` swaps its
 * spokes' plus for a cross, as it goes round.
 */
function wheel(x: number, turn: boolean): PixelRect[] {
	const rects: PixelRect[] = []
	const mid = (WHEEL - 1) / 2
	for (let dy = -mid; dy <= mid; dy++)
		for (let dx = -mid; dx <= mid; dx++) {
			const r = Math.hypot(dx, dy)
			if (r > 4.6) continue
			const cx = x + mid + dx
			const cy = WHEEL_TOP + mid + dy
			if (r > 3.2) {
				const lit = (cx + cy) % 2 === 0 || dy < -3
				rects.push([cx, cy, 1, 1, lit ? TYRE_LIT : TYRE])
			} else if (r <= 1.1) {
				rects.push([cx, cy, 1, 1, r === 0 ? STEEL_LIT : HUB])
			} else {
				const spoke = turn
					? Math.abs(dx) === Math.abs(dy)
					: dx === 0 || dy === 0
				if (spoke) rects.push([cx, cy, 1, 1, dy < 0 ? STEEL_LIT : STEEL])
			}
		}
	return rects
}

/** A 1-cell-thick line of cells, from one cell to another. */
function arm(x0: number, y0: number, x1: number, y1: number): PixelRect[] {
	const rects: PixelRect[] = []
	const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
	for (let i = 0; i <= steps; i++) {
		const t = steps === 0 ? 0 : i / steps
		rects.push([
			Math.round(x0 + (x1 - x0) * t),
			Math.round(y0 + (y1 - y0) * t),
			1,
			1,
			STEEL_DARK,
		])
	}
	return rects
}

/**
 * The buggy with its floor at row `p`: the lower it is, the flatter its
 * suspension arms run out to the wheels' hubs.
 */
function buggy(p: number, turn: boolean) {
	const hub = WHEEL_TOP + (WHEEL - 1) / 2
	const rects: PixelRect[] = [
		// Its aerial, a whip up off the back, with a little red flag flying behind.
		[7, p - 10, 1, 5, STEEL_DARK],
		[7, p - 10, 1, 1, LAMP],
		[3, p - 10, 4, 3, FLAG],
		[3, p - 10, 4, 1, FLAG_LIT],
		// The battery box at the back, a vent and a stripe down its side.
		[4, p - 5, 7, 7, PAINT],
		[4, p - 5, 7, 1, PAINT_LIT],
		[4, p + 1, 7, 1, PAINT_SHADE],
		[4, p - 2, 7, 1, STRIPE],
		[6, p - 4, 4, 1, PAINT_SHADE],
		[6, p - 3, 4, 1, PAINT_SHADE],
		// Its floor between the wheels: a deep tray, the rocket's red stripe along it.
		[10, p, 11, 3, PAINT],
		[10, p, 11, 1, PAINT_LIT],
		[10, p + 2, 11, 1, PAINT_SHADE],
		[10, p + 1, 11, 1, STRIPE],
		// Its seat: a high back, and a thick cushion in front of it, purple.
		[11, p - 7, 3, 7, SEAT],
		[11, p - 7, 1, 7, SEAT_LIT],
		[11, p - 7, 3, 1, SEAT_LIT],
		[11, p - 3, 8, 3, SEAT],
		[11, p - 3, 8, 1, SEAT_LIT],
		// Its steering post, with a bar across the top.
		[20, p - 6, 1, 6, STEEL],
		[19, p - 7, 3, 1, STEEL_LIT],
		// Its nose, bonnet and bumper, the headlamp lit.
		[21, p - 2, 6, 4, PAINT],
		[21, p - 2, 6, 1, PAINT_LIT],
		[21, p + 1, 6, 1, STRIPE],
		[21, p + 2, 6, 1, PAINT_SHADE],
		[27, p - 1, 2, 4, PAINT_SHADE],
		[28, p - 1, 1, 1, LAMP],
		// Its wheels, and the suspension arms out to their hubs.
		...wheel(REAR, turn),
		...wheel(FRONT, !turn),
		...arm(9, p + 1, REAR + 4, hub - 1),
		...arm(20, p + 1, FRONT + 4, hub - 1),
	]
	return pixelArt(COLUMNS, ROWS, rects)
}

/** Parked, on its wheels, its suspension at rest. */
const SIT = buggy(13, false)
/** Gathered, mid-bound: its suspension squashed down, floor low between the wheels. */
const CROUCH = buggy(14, true)
/** In the air, its arms stretched out, wheels hanging down. */
const LEAP = buggy(10, true)

const ART: Record<CorgiPose, string> = { sit: SIT, crouch: CROUCH, leap: LEAP }

/** An ink outline round it, as the corgi has, so it stands out. */
export const SPACE_BUGGY_OUTLINE = inkOutline('#14302b')
const OUTLINE: JSX.CSSProperties = { filter: SPACE_BUGGY_OUTLINE.filter }

/** Its picture in `pose`, for a Draw Hook to paint, outlined. */
export const spaceBuggyPicture = (pose: CorgiPose) => ART[pose]

export function SpaceBuggyArt(props: { pose: CorgiPose }) {
	return (
		<div style={OUTLINE}>
			<PixelArt
				src={ART[props.pose]}
				width={SPACE_BUGGY_WIDTH}
				height={SPACE_BUGGY_HEIGHT}
			/>
		</div>
	)
}
