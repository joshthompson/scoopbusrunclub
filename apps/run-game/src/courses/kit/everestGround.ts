import { tile } from './pixelArt'
import { seeded } from './seeded'

/**
 * Textures for Everest's ground, as patterns for the course's `groundDefs`
 * (`url(#id)` over a layer's colour): the wind-blown snow of the face, the
 * hard blue ice of the Lhotse Face, and the worn paths, dirt and gravel on
 * the trek and moraine, a boot-packed track in the snow. Laid over the course's own colours, see-through, so they go
 * with them: a suggestion of texture, a few things at a time, and the
 * runners stay the busiest thing on screen.
 */

// --- Colours ---------------------------------------------------------------------

const SNOW_SHADOW = 'rgba(100,135,180,0.42)'
const SNOW_SHADOW_DEEP = 'rgba(100,135,180,0.55)'
const SNOW_LIT = 'rgba(255,255,255,0.9)'
const SNOW_GLINT = 'rgba(255,255,255,0.95)'
const ROCK_DARK = 'rgba(60,58,62,0.62)'
const ROCK_DARKER = 'rgba(60,58,62,0.7)'
const ROCK_LIT = 'rgba(150,146,150,0.6)'

const ICE_LENS = 'rgba(90,150,215,0.24)'
const ICE_LENS_DEEP = 'rgba(90,150,215,0.3)'
const ICE_CRACK = 'rgba(40,80,140,0.35)'
const ICE_GLINT = 'rgba(255,255,255,0.7)'

const GRIT = 'rgba(40,30,20,0.18)'
const TUFT = 'rgba(30,60,20,0.3)'
const TUFT_LIT = 'rgba(190,225,130,0.28)'
const STONE_SHADE = 'rgba(40,30,20,0.26)'
const STONE_GLINT = 'rgba(255,255,255,0.2)'
const FLAGSTONE = 'rgba(40,30,20,0.12)'

const BOOT = 'rgba(90,120,170,0.2)'
const CRAMPON = 'rgba(90,120,170,0.24)'

/** A whole number of 2-px cells, nearest to `n`. */
const even = (n: number) => Math.round(n / 2) * 2

// --- Snow ------------------------------------------------------------------------

/**
 * The snow face, wind-blown, over its white: sastrugi, long low ripples
 * the wind has cut, each a streak of pale blue shadow with a lit row above
 * part of it; a few drift scallops, short curves of stepped shadow; single
 * glints; and half a dozen dark tips of rock poking through, each with a
 * lit edge and a cap of snow. Big, so it doesn't look tiled, and mostly
 * the snow's own colour.
 */
export const EVEREST_SNOW = (() => {
	const random = seeded(8101)
	const width = 480
	const height = 360
	const snow = tile(width, height)
	const x = () => even(random() * width)
	const y = () => even(random() * height)

	// Sastrugi.
	for (let i = 0; i < 70; i++) {
		const px = x()
		const py = y()
		const long = even(12 + random() * 36)
		snow.rect(px, py, long, 2, random() < 0.3 ? SNOW_SHADOW_DEEP : SNOW_SHADOW)
		if (random() < 0.7) {
			const from = even(random() * long * 0.4)
			snow.rect(
				px + from,
				py - 2,
				even(Math.max(4, (long - from) * (0.4 + random() * 0.4))),
				2,
				SNOW_LIT,
			)
		}
		// A shorter, broken tail further along the same ripple.
		if (long > 28 && random() < 0.5)
			snow.rect(px + long + 4, py, 6, 2, SNOW_SHADOW)
	}

	// Drift scallops: a curve of stepped shadow, a lit row over its crest.
	for (let i = 0; i < 9; i++) {
		const px = x()
		const py = y()
		const steps = 2 + Math.floor(random() * 2)
		for (let s = 0; s < steps; s++) {
			snow.rect(px + s * 4, py + s * 2, 4, 2, SNOW_SHADOW_DEEP)
			snow.rect(px + s * 4, py + s * 2 - 2, 4, 2, SNOW_LIT)
		}
		for (let s = 0; s < steps; s++)
			snow.rect(
				px + (steps + s) * 4,
				py + (steps - 1 - s) * 2,
				4,
				2,
				SNOW_SHADOW_DEEP,
			)
	}

	// Glints.
	for (let i = 0; i < 44; i++) snow.rect(x(), y(), 2, 2, SNOW_GLINT)

	// Rock tips: stepped triangles, a lit edge on the left, snow on top.
	for (let i = 0; i < 12; i++) {
		const px = x()
		const py = y()
		const rows = 2 + Math.floor(random() * 3)
		const lean = even(random() * 2)
		for (let r = 0; r < rows; r++) {
			const w = 4 + r * 4
			const left = px - r * 2 + (r === 0 ? lean : 0)
			snow.rect(left, py + r * 2, w, 2, r % 2 ? ROCK_DARKER : ROCK_DARK)
			if (r > 0) snow.rect(left, py + r * 2, 2, 2, ROCK_LIT)
		}
		// The snow cap on the tip, and a shadow in the snow beside the foot.
		snow.rect(px + lean, py - 2, 4, 2, SNOW_LIT)
		snow.rect(px + 4 + rows * 2, py + rows * 2, 8, 2, SNOW_SHADOW_DEEP)
	}
	return snow.pattern('everest-snow')
})()

// --- Blue ice --------------------------------------------------------------------

/**
 * The Lhotse Face's hard blue ice, over the snow face on its steepest
 * stretch: stepped lenses of see-through blue, wider than they are tall,
 * with a white glint along some tops and the odd dark crack across them.
 * Restrained: the snow shows between.
 */
export const EVEREST_BLUE_ICE = (() => {
	const random = seeded(8207)
	const width = 320
	const height = 240
	const ice = tile(width, height)
	const x = () => even(random() * width)
	const y = () => even(random() * height)

	for (let i = 0; i < 16; i++) {
		const px = x()
		const py = y()
		const wide = even(28 + random() * 60)
		const rows = 2 + Math.floor(random() * 2)
		let left = 0
		let right = 0
		for (let r = 0; r < rows; r++) {
			const w = Math.max(8, wide - left - right)
			// Narrow at the top and foot, fullest in the middle.
			const trim = r === 0 || r === rows - 1 ? 6 : 0
			ice.rect(
				px + left + trim,
				py + r * 2,
				Math.max(4, w - trim * 2),
				2,
				r === 1 ? ICE_LENS_DEEP : ICE_LENS,
			)
			left += even(random() * 4)
			right += even(random() * 4)
		}
		if (random() < 0.65)
			ice.rect(
				px + 8,
				py - 2,
				even(Math.max(4, wide * (0.2 + random() * 0.3))),
				2,
				ICE_GLINT,
			)
		// A crack, stepping down through the lens.
		if (random() < 0.45) {
			const cx = px + even(wide * (0.2 + random() * 0.6))
			ice.rect(cx, py, 2, 2, ICE_CRACK)
			ice.rect(cx + 2, py + 2, 4, 2, ICE_CRACK)
		}
	}
	// A few lone glints.
	for (let i = 0; i < 14; i++) ice.rect(x(), y(), 2, 2, ICE_GLINT)
	return ice.pattern('everest-blue-ice')
})()

// --- Trail -----------------------------------------------------------------------

/**
 * The worn trail on the trek and moraine, over the path's dirt and then its
 * gravel: grit, single dark cells; small stones, a shadow under each and a
 * glint on top; and a flagstone occasionally, set flat in the ground.
 * Sparse.
 */
export const EVEREST_TRAIL = (() => {
	const random = seeded(8419)
	const width = 192
	const height = 48
	const trail = tile(width, height)
	const x = () => even(random() * width)
	const y = () => even(random() * height)

	for (let i = 0; i < 34; i++) trail.rect(x(), y(), 2, 2, GRIT)
	for (let i = 0; i < 7; i++) {
		const px = x()
		const py = y()
		if (random() < 0.5) {
			// 4 by 2: shadow under, glint on top.
			trail.rect(px, py + 2, 4, 2, STONE_SHADE)
			trail.rect(px, py, 4, 2, STONE_GLINT)
		} else {
			// 6 by 4.
			trail.rect(px, py + 2, 6, 2, STONE_SHADE)
			trail.rect(px + 2, py, 4, 2, STONE_GLINT)
			trail.rect(px, py, 2, 2, STONE_SHADE)
		}
	}
	for (let i = 0; i < 2; i++) {
		const px = x()
		const py = y()
		trail.rect(px, py, 14, 6, FLAGSTONE)
		trail.rect(px + 2, py, 10, 2, STONE_GLINT)
	}
	return trail.pattern('everest-trail')
})()

// --- Grass -----------------------------------------------------------------------

/**
 * The trek's grassy hillside below the path: tufts, a dark base with two
 * blades up out of it, every third with a lit blade between; and a few
 * small flowers, white and yellow. Sparse, so it's a hillside, not a lawn.
 */
export const EVEREST_GRASS = (() => {
	const random = seeded(8203)
	const width = 480
	const height = 360
	const grass = tile(width, height)
	const x = () => even(random() * width)
	const y = () => even(random() * height)

	for (let i = 0; i < 70; i++) {
		const px = x()
		const py = y()
		grass.rect(px, py + 2, 6, 2, TUFT)
		grass.rect(px, py, 2, 2, TUFT)
		grass.rect(px + 4, py, 2, 2, TUFT)
		if (i % 3 === 0) grass.rect(px + 2, py, 2, 2, TUFT_LIT)
	}
	for (let i = 0; i < 16; i++)
		grass.rect(
			x(),
			y(),
			2,
			2,
			random() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(255,225,120,0.5)',
		)
	return grass.pattern('everest-grass')
})()

// --- Track -----------------------------------------------------------------------

/**
 * The boot-packed track through the snow, over the path: pairs of boot
 * prints, small pale blue shadows, staggered left and right like footsteps
 * along it, and the odd scratch from a crampon. Sparse.
 */
export const EVEREST_TRACK = (() => {
	const random = seeded(8527)
	const width = 160
	const height = 40
	const track = tile(width, height)

	// Footsteps: a print every 20 px, left foot high, right foot low.
	for (let step = 0; step < 8; step++) {
		const px = step * 20 + even(random() * 4)
		const py = step % 2 ? 24 : 10
		track.rect(px, py + even(random() * 4), 4, 2, BOOT)
		track.rect(px + 6, py + 2 + even(random() * 4), 4, 2, BOOT)
	}
	// Crampon scratches.
	for (let i = 0; i < 5; i++) {
		const px = even(random() * width)
		const py = even(random() * height)
		track.rect(px, py, 6, 2, CRAMPON)
		track.rect(px + 6, py + 2, 2, 2, CRAMPON)
	}
	return track.pattern('everest-track')
})()
