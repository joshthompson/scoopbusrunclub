import type { JSX } from '@solidjs/web'
import { type PixelRect, pixelArt } from '../../courses/kit/pixelArt'
import { PixelArt } from '../PixelArt'
import { inkOutline } from '../paint/picture'
import type { CorgiPose } from './corgi'

/**
 * A toilet on wheels, the Sewers' Ride, side on and facing right, in cells
 * twice the size of a screen pixel, as the corgi is: a white porcelain
 * toilet bolted to a plank go-kart. Its cistern is at the back with a chrome
 * flush handle on its end and a scrap of toilet roll streaming off it, the
 * lid stood up against it, the seat down in front of that for a runner to sit
 * on, then the bowl and its pedestal, with a bit of grime on the porcelain.
 * Two small black wheels show, on a wooden plank. Parked, it sits on its
 * wheels; gathered, the plank is squashed down onto them; and in the air the
 * plank is lifted off them, wheels dangling, the lid flapped forward.
 */

const CELL = 2
const COLUMNS = 30
const ROWS = 28

export const TOILET_WIDTH = COLUMNS * CELL
export const TOILET_HEIGHT = ROWS * CELL
/** How tall it is to its cistern's top, parked: what you land on to ride it. */
export const TOILET_BACK = 40
/** How far above its wheels whoever's riding it sits: on its seat. */
export const TOILET_SADDLE = 28

const PORCELAIN = '#eef2f5'
const PORCELAIN_LIT = '#ffffff'
const PORCELAIN_SHADE = '#c0cad6'
const PORCELAIN_DEEP = '#929fb2'
const GRIME = '#b3ac7c'
const CHROME = '#d5dce8'
const CHROME_DARK = '#7d8798'
const WOOD = '#9a6a3c'
const WOOD_LIT = '#c28a52'
const WOOD_SHADE = '#684326'
const BOLT = '#4a4f5c'
const PAPER = '#ffffff'
const PAPER_SHADE = '#d4dae2'
const TYRE = '#2b2b38'
const TYRE_LIT = '#555a70'
const HUB = '#c28a52'

/** A wheel's size across, in cells, and where its left edge is: the rear's, the front's. */
const WHEEL = 5
const REAR = 3
const FRONT = 21
const WHEEL_TOP = ROWS - WHEEL

/** A small wheel: a black tyre, lit along its top, with a wooden hub. */
function wheel(x: number): PixelRect[] {
	return [
		[x + 1, WHEEL_TOP, 3, 1, TYRE_LIT],
		[x, WHEEL_TOP + 1, 5, 3, TYRE],
		[x + 1, WHEEL_TOP + 4, 3, 1, TYRE],
		[x, WHEEL_TOP + 1, 1, 1, TYRE_LIT],
		[x + 2, WHEEL_TOP + 2, 1, 1, HUB],
	]
}

/**
 * The toilet with its plank's top at row `p`, and its lid `flap` cells
 * tipped forward: the lower the plank, the more squashed it is on its wheels.
 */
function toilet(p: number, flap: number) {
	const rects: PixelRect[] = [
		// The toilet roll streaming off the cistern, a scrap flying behind.
		[0, p - 16, 3, 1, PAPER],
		[0, p - 15, 1, 1, PAPER],
		[1, p - 15, 2, 1, PAPER_SHADE],
		[0, p - 14, 2, 1, PAPER],
		// The cistern at the back: a tall, boxy tank with a lip on its lid.
		[3, p - 14, 8, 11, PORCELAIN],
		[2, p - 15, 10, 2, PORCELAIN],
		[2, p - 15, 10, 1, PORCELAIN_LIT],
		[3, p - 14, 1, 11, PORCELAIN_SHADE],
		[3, p - 4, 8, 2, PORCELAIN_SHADE],
		[7, p - 10, 3, 1, GRIME],
		[8, p - 9, 1, 2, GRIME],
		// Its chrome flush handle on the end, with a lever out to the side.
		[1, p - 12, 3, 1, CHROME],
		[1, p - 11, 1, 1, CHROME_DARK],
		[2, p - 13, 1, 1, CHROME],
		// The lid, stood up against the cistern behind the seat, leaning forward.
		[11 + flap, p - 14 - flap, 2, 6, PORCELAIN],
		[11 + flap, p - 14 - flap, 2, 1, PORCELAIN_LIT],
		[12 + flap, p - 13 - flap, 1, 5, PORCELAIN_SHADE],
		// The bowl: short and round, curving in underneath, with a dark gap under the seat.
		[12, p - 7, 12, 1, PORCELAIN_DEEP],
		[11, p - 6, 14, 2, PORCELAIN],
		[11, p - 4, 12, 1, PORCELAIN],
		[12, p - 3, 9, 1, PORCELAIN_SHADE],
		[13, p - 2, 6, 1, PORCELAIN_SHADE],
		[11, p - 6, 1, 3, PORCELAIN_LIT],
		[21, p - 5, 4, 1, PORCELAIN_SHADE],
		[19, p - 4, 4, 1, PORCELAIN_SHADE],
		[17, p - 5, 2, 1, GRIME],
		[14, p - 4, 1, 1, GRIME],
		// The pedestal, narrow, flaring a little to its foot on the plank.
		[14, p - 2, 5, 2, PORCELAIN],
		[14, p - 2, 1, 2, PORCELAIN_LIT],
		[17, p - 2, 2, 2, PORCELAIN_SHADE],
		[12, p - 1, 9, 1, PORCELAIN_SHADE],
		[12, p - 1, 1, 1, BOLT],
		[20, p - 1, 1, 1, BOLT],
		// The seat, down: a thick ring sat on top of the bowl.
		[11, p - 9, 14, 2, PORCELAIN_LIT],
		[11, p - 8, 14, 1, PORCELAIN_SHADE],
		[24, p - 9, 1, 2, PORCELAIN_SHADE],
		// Its plank, wood, bolted through.
		[2, p, 27, 1, WOOD_LIT],
		[2, p + 1, 27, 1, WOOD],
		[2, p + 2, 27, 1, WOOD_SHADE],
		[4, p + 1, 1, 1, BOLT],
		[26, p + 1, 1, 1, BOLT],
		// Its wheels.
		...wheel(REAR),
		...wheel(FRONT),
	]
	return pixelArt(COLUMNS, ROWS, rects)
}

/** Parked, on its wheels. */
const SIT = toilet(23, 0)
/** Gathered: the plank squashed down onto its wheels. */
const CROUCH = toilet(24, 0)
/** In the air, the plank lifted off its wheels, the lid flapped forward. */
const LEAP = toilet(20, 2)

const ART: Record<CorgiPose, string> = { sit: SIT, crouch: CROUCH, leap: LEAP }

/** An ink outline round it, as the corgi has, so it stands out. */
export const TOILET_OUTLINE = inkOutline('#26303b')
const OUTLINE: JSX.CSSProperties = { filter: TOILET_OUTLINE.filter }

/** Its picture in `pose`, for a Draw Hook to paint, outlined. */
export const toiletPicture = (pose: CorgiPose) => ART[pose]

export function ToiletArt(props: { pose: CorgiPose }) {
	return (
		<div style={OUTLINE}>
			<PixelArt
				src={ART[props.pose]}
				width={TOILET_WIDTH}
				height={TOILET_HEIGHT}
			/>
		</div>
	)
}
