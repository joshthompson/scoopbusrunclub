import { HAGA_GRASS, HAGA_TRAIL } from '../../courses/kit/groundTextures'
import { svgUrl } from '../../courses/kit/pixelArt'

/**
 * Haga's path, side on, for the menus to run along: the same path as the
 * race's (`texturedGround`), its layers and its textures, only nearer, so
 * wider. A strip of grass behind it, its dark back edge, the trail with its
 * grit and pebbles, its front edge, and grass in front. As an image's URL,
 * `HAGA_PATH_WIDTH` wide, to repeat along a band.
 */

/** Wide enough for whole tiles of the grass (360) and the trail (180), so it wraps. */
export const HAGA_PATH_WIDTH = 360
export const HAGA_PATH_HEIGHT = 68

// The game's own grass and dirt (`styles.css`): CSS variables don't reach
// into an image.
const GRASS = '#77a15d'
const GRASS_DARK = '#61864a'
const DIRT = '#d1a671'
const DIRT_DARK = '#ad855a'

/** Its layers, top to bottom: where each starts, px, and what it's filled with. */
const LAYERS: [number, string][] = [
	[0, GRASS],
	[0, 'url(#haga-grass)'],
	[8, DIRT_DARK],
	[12, DIRT],
	[12, 'url(#haga-trail)'],
	[58, GRASS_DARK],
	[60, GRASS],
	[60, 'url(#haga-grass)'],
]

export const hagaPath = svgUrl(
	HAGA_PATH_WIDTH,
	HAGA_PATH_HEIGHT,
	`<defs>${HAGA_GRASS}${HAGA_TRAIL}</defs>${LAYERS.map(([top, fill], i) => {
		// Down to where the next one that isn't a texture over it starts.
		const next = LAYERS.slice(i + 1).find(([at]) => at > top)
		const bottom = next ? next[0] : HAGA_PATH_HEIGHT
		return `<rect x="0" y="${top}" width="${HAGA_PATH_WIDTH}" height="${bottom - top}" fill="${fill}"/>`
	}).join('')}`,
)
