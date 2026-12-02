import { type PixelRect, pixelArt } from '../../courses/kit/pixelArt'
import { PixelArt } from '../PixelArt'
import type { CorgiPose } from './corgi'

/**
 * A skateboard, Midnattsloppet's Ride: side on, facing right, lying on the
 * road waiting for someone to step on; its deck kicked up at the nose and
 * tail, black grip tape on top, the race's blue on its underside, two
 * trucks and their wheels. Jumped on, it kickflips: turning over under its
 * rider's feet (`SKATEBOARD_FLIP`), and back the right way up to land on.
 * In cells twice the size of a screen pixel, as the corgi is.
 */

const CELL = 2
const COLUMNS = 18
const ROWS = 7

export const SKATEBOARD_WIDTH = COLUMNS * CELL
export const SKATEBOARD_HEIGHT = ROWS * CELL
/** How tall it is to its deck's top: what's stepped onto, to ride it. */
export const SKATEBOARD_BACK = 10
/** How far above its wheels' feet its rider stands, on its deck. */
export const SKATEBOARD_SADDLE = 10

const GRIP = '#222226'
const GRAIN = '#3a3a42'
const WOOD = '#c9874a'
const WOOD_SHADE = '#9a6232'
const BLUE = '#1f6bff'
const BLUE_LIT = '#5a93ff'
const STRIPE = '#e8eef8'
const TRUCK = '#9aa0aa'
const TRUCK_SHADE = '#6c7280'
const WHEEL = '#f2efe4'
const WHEEL_SHADE = '#c8c2b0'

/** The right way up: grip on top, then the deck's edge, trucks, wheels. */
const FLAT: PixelRect[] = [
	// The deck, its tail and nose kicked up.
	[1, 2, 16, 1, GRIP],
	[0, 1, 1, 1, GRIP],
	[17, 1, 1, 1, GRIP],
	[1, 3, 16, 1, WOOD],
	[0, 2, 1, 1, WOOD_SHADE],
	[17, 2, 1, 1, WOOD_SHADE],
	// A glint of grain on the grip.
	[5, 2, 2, 1, GRAIN],
	[11, 2, 1, 1, GRAIN],
	// The trucks, and a wheel under each.
	[3, 4, 3, 1, TRUCK],
	[12, 4, 3, 1, TRUCK],
	[3, 5, 2, 2, WHEEL],
	[3, 6, 2, 1, WHEEL_SHADE],
	[13, 5, 2, 2, WHEEL],
	[13, 6, 2, 1, WHEEL_SHADE],
]

/** A quarter turn over: its underside to you, the race's blue, wheels sticking out top and bottom. */
const UNDERSIDE: PixelRect[] = [
	[2, 1, 14, 5, BLUE],
	[1, 2, 1, 3, BLUE],
	[16, 2, 1, 3, BLUE],
	[2, 1, 14, 1, BLUE_LIT],
	[2, 3, 14, 1, STRIPE],
	// The trucks, across it, and their wheels at either end.
	[4, 2, 1, 3, TRUCK_SHADE],
	[13, 2, 1, 3, TRUCK_SHADE],
	[3, 0, 3, 1, WHEEL],
	[3, 6, 3, 1, WHEEL_SHADE],
	[12, 0, 3, 1, WHEEL],
	[12, 6, 3, 1, WHEEL_SHADE],
]

/** Upside down: wheels in the air, the grip underneath. */
const UPSIDE_DOWN: PixelRect[] = [
	[3, 0, 2, 2, WHEEL],
	[3, 0, 2, 1, WHEEL_SHADE],
	[13, 0, 2, 2, WHEEL],
	[13, 0, 2, 1, WHEEL_SHADE],
	[3, 2, 3, 1, TRUCK],
	[12, 2, 3, 1, TRUCK],
	[1, 3, 16, 1, BLUE],
	[1, 4, 16, 1, GRIP],
	[0, 5, 1, 1, GRIP],
	[17, 5, 1, 1, GRIP],
	[0, 4, 1, 1, BLUE],
	[17, 4, 1, 1, BLUE],
]

/** Three quarters over: its grip tape to you, black, grained. */
const GRIP_SIDE: PixelRect[] = [
	[2, 1, 14, 5, GRIP],
	[1, 2, 1, 3, GRIP],
	[16, 2, 1, 3, GRIP],
	[4, 2, 1, 1, GRAIN],
	[8, 4, 2, 1, GRAIN],
	[12, 2, 1, 1, GRAIN],
	[14, 4, 1, 1, GRAIN],
	[2, 5, 14, 1, WOOD_SHADE],
]

const flat = pixelArt(COLUMNS, ROWS, FLAT)
/** Side on, the right way up: held out on their hands, or at the end of a trick. */
export const SKATEBOARD_FLAT = flat

/**
 * Its kickflip, a frame at a time, from leaving the ground: over, upside
 * down, over again, and the right way up, to be landed on.
 */
export const SKATEBOARD_FLIP = [
	pixelArt(COLUMNS, ROWS, UNDERSIDE),
	pixelArt(COLUMNS, ROWS, UPSIDE_DOWN),
	pixelArt(COLUMNS, ROWS, GRIP_SIDE),
	flat,
]
/** Flat out in Skate Jam's Superdude: how far over where their feet were, on the board, their middle is. */
export const SUPERDUDE_UP = 30

/** How many ticks each of those is shown for. */
export const SKATEBOARD_FLIP_TICKS = 4

/**
 * An eighth of a turn round, flat, its nose come round towards you on the
 * right: shorter, seen from a little above, its grip tape a strip stepping
 * down to the near end, both wheels of the near truck showing, splayed,
 * and the far truck's tucked in behind.
 */
const THREE_QUARTER: PixelRect[] = [
	// The far end, up at the back, its tail kicked up.
	[2, 0, 1, 1, GRIP],
	[3, 1, 6, 1, GRIP],
	[2, 1, 1, 1, WOOD_SHADE],
	[3, 2, 6, 1, WOOD],
	// Stepping down to the near end, nearer, a little wider, its nose kicked up.
	[9, 1, 6, 2, GRIP],
	[15, 0, 1, 1, GRIP],
	[15, 1, 1, 2, WOOD_SHADE],
	[9, 3, 6, 1, WOOD],
	[5, 1, 1, 1, GRAIN],
	[11, 2, 2, 1, GRAIN],
	// The far truck, tucked up under the back, its wheels in shade.
	[4, 3, 3, 1, TRUCK_SHADE],
	[3, 4, 2, 1, WHEEL_SHADE],
	[6, 4, 2, 1, WHEEL_SHADE],
	// The near truck, and its two wheels, splayed out either side.
	[10, 4, 4, 1, TRUCK],
	[9, 5, 2, 2, WHEEL],
	[9, 6, 2, 1, WHEEL_SHADE],
	[13, 5, 2, 2, WHEEL],
	[13, 6, 2, 1, WHEEL_SHADE],
]

/**
 * Turned a quarter round, its nose straight at you: the deck end on, as
 * wide as it is across, its nose kicked up in front showing its blue
 * underside, a truck's hanger across under it, a wheel either end.
 */
const END_ON: PixelRect[] = [
	// The nose, kicked up in front of the deck, rounded off at its top.
	[6, 0, 6, 1, WOOD],
	[5, 1, 8, 2, BLUE],
	[5, 1, 8, 1, BLUE_LIT],
	[8, 2, 2, 1, STRIPE],
	// The deck, end on: its grip either side of the nose, its edge under.
	[4, 2, 1, 1, GRIP],
	[13, 2, 1, 1, GRIP],
	[4, 3, 10, 1, WOOD],
	[4, 3, 1, 1, WOOD_SHADE],
	[13, 3, 1, 1, WOOD_SHADE],
	// The truck: its baseplate, then its hanger, right across.
	[8, 4, 2, 1, TRUCK_SHADE],
	[5, 4, 8, 1, TRUCK],
	// A wheel at either end of it, end on: narrow and tall.
	[3, 4, 2, 3, WHEEL],
	[3, 6, 2, 1, WHEEL_SHADE],
	[13, 4, 2, 3, WHEEL],
	[13, 6, 2, 1, WHEEL_SHADE],
]

/** A picture's rects, the other way round: left for right. */
const mirrored = (rects: PixelRect[]): PixelRect[] =>
	rects.map(([x, y, w, h, colour]) => [COLUMNS - x - w, y, w, h, colour])

/**
 * Its pop shove-it, a frame at a time: turned round flat under its rider's
 * feet, half a turn, an eighth round, end on, the other eighth, and side on
 * again, the other end at the front, to be landed on.
 */
export const SKATEBOARD_SHOVE = [
	pixelArt(COLUMNS, ROWS, THREE_QUARTER),
	pixelArt(COLUMNS, ROWS, END_ON),
	pixelArt(COLUMNS, ROWS, mirrored(THREE_QUARTER)),
	flat,
]

/** Its picture in `pose`: lying waiting, rolling, or in the air, all the right way up. */
export const skateboardPicture = (_pose: CorgiPose) => flat

export function SkateboardArt(_props: { pose: CorgiPose }) {
	return (
		<PixelArt src={flat} width={SKATEBOARD_WIDTH} height={SKATEBOARD_HEIGHT} />
	)
}
