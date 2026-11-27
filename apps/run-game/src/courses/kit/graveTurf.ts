import { tile } from './pixelArt'
import { seeded } from './seeded'

/**
 * Halloween Town's turf, under the path: the graveyard's grass, dark and
 * mottled, worn darker in patches, a few pale flecks of dead leaf, and here
 * and there a tuft of dead grass. Fully opaque, its base the old flat fill,
 * so it sits where that was; quiet, so the runners and the graves stay
 * busier than it.
 */

const TURF = '#2c3427'
const MOTTLE = 'rgba(32, 39, 28, 0.5)'
const FLECK = 'rgba(94, 110, 84, 0.25)'
const DEAD_GRASS = '#12170f'

const even = (n: number) => Math.round(n / 2) * 2

/** The graveyard's turf, 240 by 120: its tile, to draw on a canvas too. */
export const GRAVE_TURF_TILE = (() => {
	const random = seeded(3666)
	const width = 240
	const height = 120
	const turf = tile(width, height)
	const { rect } = turf
	turf.rect(0, 0, width, height, TURF)
	// Worn patches, darker, ragged at their ends: a wide middle with a
	// narrower row over and under it.
	for (let n = 0; n < 18; n++) {
		const w = even(20 + random() * 30)
		const h = even(6 + random() * 4)
		const x = even(random() * width)
		const y = even(random() * (height - h))
		rect(x, y + 2, w, h - 4, MOTTLE)
		rect(x + 4, y, w - 8, 2, MOTTLE)
		rect(x + 2, y + h - 2, w - 6, 2, MOTTLE)
	}
	// Flecks of dead leaf, pale.
	for (let n = 0; n < 60; n++)
		rect(even(random() * width), even(random() * height), 2, 2, FLECK)
	// Tufts of dead grass, 3 cells wide and 4 tall: a blade either side
	// leaning out, the middle one tallest.
	for (let n = 0; n < 12; n++) {
		const x = even(random() * (width - 6))
		const y = even(random() * (height - 8))
		rect(x + 2, y, 2, 8, DEAD_GRASS)
		rect(x, y + 4, 2, 4, DEAD_GRASS)
		rect(x + 4, y + 2, 2, 6, DEAD_GRASS)
	}
	return turf
})()

/** The graveyard's turf, as the pattern `grave-turf`. */
export const GRAVE_TURF = GRAVE_TURF_TILE.pattern('grave-turf')
