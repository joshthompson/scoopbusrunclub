import type { JSX } from '@solidjs/web'
import { type PixelRect, pixelArt } from '../../courses/kit/pixelArt'
import { PixelArt } from '../PixelArt'
import { pictureShadow } from '../paint/picture'

/**
 * A hang glider, The Cliff's Ride, side on and facing right, in cells
 * twice the size of a screen pixel: its wing, striped, over its frame, and
 * the bar at the bottom of that, which its rider hangs on to. Parked, its
 * bar's on the ground.
 */

const CELL = 2
const COLUMNS = 42
const ROWS = 22

export const GLIDER_WIDTH = COLUMNS * CELL
export const GLIDER_HEIGHT = ROWS * CELL

const STRIPES = ['#f7d117', '#7b3fb5', '#f7d117', '#e8613c']
const EDGE = '#2b2b2b'
const TUBE = '#9aa3ad'
const BAR = '#4a4f57'

/** Whether a cell's middle is inside `points`. */
function inside(points: [number, number][], x: number, y: number) {
	let into = false
	for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
		const [xi, yi] = points[i]
		const [xj, yj] = points[j]
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
			into = !into
	}
	return into
}

/** A straight line of cells, from one to the other. */
function line(
	[x0, y0]: [number, number],
	[x1, y1]: [number, number],
	colour: string,
): PixelRect[] {
	const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
	const cells: PixelRect[] = []
	for (let i = 0; i <= steps; i++) {
		const t = steps ? i / steps : 0
		cells.push([
			Math.round(x0 + (x1 - x0) * t),
			Math.round(y0 + (y1 - y0) * t),
			1,
			1,
			colour,
		])
	}
	return cells
}

/** Its wing, seen from a little below: swept back from its nose, on the right. */
const WING: [number, number][] = [
	[1, 7],
	[18, 1],
	[41, 4],
	[21, 9],
]

function wing(): PixelRect[] {
	const cells: PixelRect[] = []
	for (let y = 0; y < 11; y++)
		for (let x = 0; x < COLUMNS; x++) {
			if (!inside(WING, x + 0.5, y + 0.5)) continue
			// Stripes across it, front to back.
			const band = Math.floor((x + y * 1.4) / 7) % STRIPES.length
			cells.push([x, y, 1, 1, STRIPES[band]])
		}
	return [
		...cells,
		// Its leading edge, and its keel down the middle.
		...line([18, 1], [41, 4], EDGE),
		...line([1, 7], [18, 1], EDGE),
		...line([3, 7], [38, 5], '#5b2c87'),
	]
}

const GLIDER = pixelArt(COLUMNS, ROWS, [
	...wing(),
	// Its frame: down from where it hangs to the bar, and the bar.
	...line([21, 7], [16, 20], TUBE),
	...line([21, 7], [27, 20], TUBE),
	...line([21, 7], [21, 12], TUBE),
	[15, 20, 13, 2, BAR],
	[14, 20, 1, 1, EDGE],
	[28, 20, 1, 1, EDGE],
])

/** An ink outline round its wing, as the corgi has, so it stands out against the sky. */
export const GLIDER_SHADOW = pictureShadow(
	'rgba(0, 0, 0, 0.25)',
	[[0, 2]],
	'drop-shadow(0 2px 0 rgba(0, 0, 0, 0.25))',
)
const OUTLINE: JSX.CSSProperties = { filter: GLIDER_SHADOW.filter }

/** Its picture, for a Draw Hook to paint, shadowed. */
export const gliderPicture = () => GLIDER

export function GliderArt() {
	return (
		<div style={OUTLINE}>
			<PixelArt src={GLIDER} width={GLIDER_WIDTH} height={GLIDER_HEIGHT} />
		</div>
	)
}

/**
 * Fish Beard's pirate glider, that he throws you back up into the air on,
 * off his wreck: the same shape, but a black sail, ragged at the back and
 * hemmed in red, a skull and crossbones on it, gilded along its front, on
 * a ship's timbers rather than tubes, its bar bound in rope.
 */
const SAIL = ['#2b2633', '#1e1a25']
const HEM = '#b3262d'
const GILT = '#e8b93c'
const BONE = '#f1e8d2'
const TIMBER = '#8a5a2b'
const TIMBER_DARK = '#5b3a1a'
const ROPE = '#d2b277'
/** Where its back edge is torn: a notch out of it, or a tatter hanging off it. */
const NOTCHED = new Set([5, 12, 27, 33])
const TATTERED = new Set([3, 9, 16, 30, 36])
/** Its skull and crossbones, from its top left corner (`#` bone). */
const JOLLY_ROGER = [
	'#.###.#',
	'.#####.',
	'.#.#.#.',
	'..###..',
	'.#.#.#.',
	'#.....#',
]

function pirateSail(): PixelRect[] {
	const cells: PixelRect[] = []
	for (let x = 0; x < COLUMNS; x++) {
		const rows: number[] = []
		for (let y = 0; y < 11; y++)
			if (inside(WING, x + 0.5, y + 0.5)) rows.push(y)
		const bottom = rows.at(-1)
		if (bottom === undefined) continue
		for (const y of rows) {
			// Hemmed in red along its back; torn out of it, here and there.
			if (y === bottom) {
				if (!NOTCHED.has(x)) cells.push([x, y, 1, 1, HEM])
				continue
			}
			// Panels across it, front to back.
			const panel = Math.floor((x + y * 1.4) / 5) % SAIL.length
			cells.push([x, y, 1, 1, SAIL[panel]])
		}
		if (TATTERED.has(x)) cells.push([x, bottom + 1, 1, 1, SAIL[0]])
	}
	JOLLY_ROGER.forEach((row, y) =>
		[...row].forEach((cell, x) => {
			if (cell === '#') cells.push([20 + x, 2 + y, 1, 1, BONE])
		}),
	)
	return [
		...cells,
		// Gilded along its front.
		...line([18, 1], [41, 4], GILT),
		...line([1, 7], [18, 1], GILT),
	]
}

const PIRATE_GLIDER = pixelArt(COLUMNS, ROWS, [
	...pirateSail(),
	// Its timbers: down from where it hangs to the bar, and the bar, roped.
	...line([21, 8], [16, 20], TIMBER),
	...line([22, 8], [17, 20], TIMBER_DARK),
	...line([21, 8], [27, 20], TIMBER),
	...line([21, 8], [21, 12], TIMBER_DARK),
	[15, 20, 13, 2, TIMBER_DARK],
	[17, 20, 2, 2, ROPE],
	[24, 20, 2, 2, ROPE],
	[14, 20, 1, 2, GILT],
	[28, 20, 1, 2, GILT],
])

/** Its picture, for a Draw Hook to paint, shadowed as the glider is. */
export const pirateGliderPicture = () => PIRATE_GLIDER

export function PirateGliderArt() {
	return (
		<div style={OUTLINE}>
			<PixelArt
				src={PIRATE_GLIDER}
				width={GLIDER_WIDTH}
				height={GLIDER_HEIGHT}
			/>
		</div>
	)
}

/**
 * The Scoop Bus's own glider, for going off a cliff after everyone: a great
 * wing in its own yellow and black, hazard stripes across it, a red keel,
 * and the club's roundel, on struts bolted to its roof. 150 by 34 cells.
 */
const BUS_COLUMNS = 150
const BUS_ROWS = 34
export const BUS_GLIDER_WIDTH = BUS_COLUMNS * CELL
export const BUS_GLIDER_HEIGHT = BUS_ROWS * CELL

const BUS_WING: [number, number][] = [
	[2, 15],
	[64, 1],
	[149, 7],
	[74, 21],
]
const HAZARD = ['#f7d117', '#f7d117', '#1d1d1d']

export const busGlider = (() => {
	const cells: PixelRect[] = []
	for (let y = 0; y < 23; y++)
		for (let x = 0; x < BUS_COLUMNS; x++) {
			if (!inside(BUS_WING, x + 0.5, y + 0.5)) continue
			const band = Math.floor((x - y * 1.5) / 4) % HAZARD.length
			cells.push([x, y, 1, 1, HAZARD[(band + HAZARD.length) % HAZARD.length]])
		}
	// The club's roundel, on the wing: red, a white ring, yellow in the middle.
	const roundel: PixelRect[] = [
		[94, 6, 10, 8, '#d22b2b'],
		[93, 7, 12, 6, '#d22b2b'],
		[95, 7, 8, 6, '#f6f7f8'],
		[96, 8, 6, 4, '#d22b2b'],
		[97, 9, 4, 2, '#f7d117'],
	]
	return pixelArt(BUS_COLUMNS, BUS_ROWS, [
		...cells,
		...roundel,
		// Its leading edge, its trailing edge, and its keel.
		...line([64, 1], [149, 7], EDGE),
		...line([2, 15], [64, 1], EDGE),
		...line([2, 15], [74, 21], EDGE),
		...line([4, 15], [146, 8], '#d22b2b'),
		// Struts, down to the roof, and their feet, bolted on.
		...line([60, 18], [44, 33], BAR),
		...line([61, 18], [45, 33], BAR),
		...line([84, 18], [100, 33], BAR),
		...line([85, 18], [101, 33], BAR),
		...line([72, 20], [72, 33], BAR),
		[40, 32, 10, 2, EDGE],
		[96, 32, 10, 2, EDGE],
		[68, 32, 9, 2, EDGE],
	])
})()
