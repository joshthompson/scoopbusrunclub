import { type PixelRect, rectsMarkup, svgUrl } from '../../courses/kit/pixelArt'

/**
 * The sun, over the menus and every course that hasn't a moon: a disc of
 * yellow stepped round, lit along its top left, deeper towards its bottom
 * right, with a glint, and a glow round it in two steps, see-through, as a
 * lamp's is. 60 by 60, as the website's sun and moons are, so it sits where
 * that did and takes a course's `sun` filter and `sunScale` the same.
 */

/** How big its cells are, px: a runner's. */
const CELL = 2
/** Across, in cells. */
const SIZE = 30

const LIT = '#fff3a0'
const FACE = '#ffd84a'
const SHADE = '#f7b938'
const GLOW = 'rgba(255, 232, 120, 0.45)'
const GLOW_FAR = 'rgba(255, 240, 170, 0.22)'

/** The disc's radius, and the glow's two steps out from it, in cells. */
const DISC = 12.5
const GLOW_NEAR = 13.9
const GLOW_OUT = 15

/** Its glint, up and left of its middle: cells [x, y]. */
const GLINT: [number, number][] = [
	[9, 8],
	[10, 8],
	[8, 9],
	[8, 10],
]

export const sun = (() => {
	const rects: PixelRect[] = []
	const middle = SIZE / 2
	for (let y = 0; y < SIZE; y++)
		for (let x = 0; x < SIZE; x++) {
			const dx = x + 0.5 - middle
			const dy = y + 0.5 - middle
			const out = Math.hypot(dx, dy)
			let colour: string | undefined
			if (out >= GLOW_OUT) continue
			if (out >= GLOW_NEAR) colour = GLOW_FAR
			else if (out >= DISC) colour = GLOW
			else if (GLINT.some(([gx, gy]) => gx === x && gy === y)) colour = LIT
			// Its rim, lit round the top left and deeper round the bottom right.
			else if (out >= DISC - 2 && dx + dy < -7) colour = LIT
			else if (out >= DISC - 2.5 && dx + dy > 6) colour = SHADE
			else colour = FACE
			rects.push([x * CELL, y * CELL, CELL, CELL, colour])
		}
	return svgUrl(SIZE * CELL, SIZE * CELL, rectsMarkup(rects))
})()
