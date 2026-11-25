import { type PixelRect, rectsMarkup, svgUrl } from '../../courses/kit/pixelArt'

/**
 * Fair-weather clouds, for the sky behind every course and the menus: a
 * cumulus's puffs heaped up along a flat bottom, lit white along their
 * tops, and shaded blue-grey underneath where the sun doesn't get. The
 * Cliff's Storm Clouds (`sky.tsx`) on a good day. No outline: they read
 * against the sky blue by their shape.
 */

/** How big their cells are, px: a runner's. */
const CELL = 2

const LIT = '#ffffff'
const CLOUD = '#f1f6fa'
const SHADE = '#d6dfeb'
const UNDERSIDE = '#b9c4d6'

/** A puff, [x, y, radius] in cells. */
type Puff = [number, number, number]

/**
 * A cloud `width` by `height` cells, its `puffs` cut off flat along its
 * bottom row: as an image's URL, drawn a cell `CELL` px, so it's the size
 * it's shown at.
 */
function cumulus(width: number, height: number, puffs: Puff[]) {
	// A slab along its bottom from its first puff's middle to its last's,
	// so it's flat all along, not scalloped.
	const left = puffs[0][0]
	const right = puffs[puffs.length - 1][0]
	const inside = (x: number, y: number) =>
		y < height &&
		((y >= height - 4 && x >= left && x <= right) ||
			puffs.some(([px, py, r]) => (x - px) ** 2 + (y - py) ** 2 < r * r))
	/**
	 * Which puff a cell's on: the lowest of those it's in, since the lower
	 * ones are heaped in front of the higher.
	 */
	const puffAt = (x: number, y: number) => {
		let front: Puff | undefined
		for (const puff of puffs) {
			const [px, py, r] = puff
			if ((x - px) ** 2 + (y - py) ** 2 < r * r && (!front || py > front[1]))
				front = puff
		}
		return front
	}
	const rects: PixelRect[] = []
	for (let y = 0; y < height; y++)
		for (let x = 0; x < width; x++) {
			const mx = x + 0.5
			const my = y + 0.5
			if (!inside(mx, my)) continue
			// On its slab, there's no puff's rim to light or shade.
			const [px, py, r] = puffAt(mx, my) ?? [mx, my, Number.POSITIVE_INFINITY]
			const dx = mx - px
			const dy = my - py
			const rim = Math.hypot(dx, dy) >= r - 1.6
			let colour = CLOUD
			// Its flat bottom, in its own shade.
			if (y === height - 1) colour = UNDERSIDE
			else if (y >= height - 3) colour = SHADE
			// Each puff lit round its top and its left, and wherever there's sky over it.
			else if (
				(rim && dy < -r * 0.15 && dx < r * 0.45) ||
				!inside(mx, my - 1.5)
			)
				colour = LIT
			// And shaded down its right, away from the sun.
			else if (rim && dx > r * 0.4 && dy > -r * 0.4) colour = SHADE
			rects.push([x * CELL, y * CELL, CELL, CELL, colour])
		}
	return svgUrl(width * CELL, height * CELL, rectsMarkup(rects))
}

/** A little one: two puffs and a bump. */
export const smallCloud = cumulus(26, 11, [
	[7, 8, 5],
	[14, 5.5, 6],
	[20.5, 8, 4.5],
])

/** A middling one, highest a little left of its middle. */
export const cloud = cumulus(38, 14, [
	[7.5, 10.5, 5.5],
	[16, 7, 7.5],
	[26, 7.5, 6.5],
	[32.5, 10.5, 4.5],
])

/** A big one, heaped up in the middle, tailing off to the right. */
export const bigCloud = cumulus(52, 16, [
	[7, 12.5, 5.5],
	[16.5, 8.5, 8],
	[28, 6.5, 8.5],
	[38.5, 9.5, 7],
	[46, 12.5, 4.5],
])
