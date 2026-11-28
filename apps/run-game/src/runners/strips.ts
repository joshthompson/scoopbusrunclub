import { RUNNER_SCALE } from '../game/constants'

/**
 * Animations' strips, their frames side by side, and how many frames each
 * is: however many fit across its picture, not however many the code says.
 * So a frame added in the pixel editor (or taken out) plays, without a line
 * of code changing. The pictures' sizes are read as the game's built (see
 * `libs/shared/vite-sprite-size.ts`).
 *
 * Every strip the game has of its own: the members' swims, dances and
 * rests, and the bonus runners' runs, dances, rests, swims, Eddie's
 * soaring, the Captain's panic and Fish Beard's throw. The members' runs,
 * zombie runs and tail walks, and the skeleton's, are the website's, and
 * counted the same way there (see `apps/web/src/utils/strips.ts`).
 */

/** A picture's size, in its own pixels. */
export interface PictureSize {
	width: number
	height: number
}

const URLS = import.meta.glob<string>(
	[
		'../assets/{swim,dance,rest}/*.png',
		'../assets/runners/*/{run,dance,rest,swim,jump-ski,jump-board,panic,throw}.png',
	],
	{ eager: true, import: 'default' },
)
const SIZES = import.meta.glob<PictureSize>(
	[
		'../assets/{swim,dance,rest}/*.png',
		'../assets/runners/*/{run,dance,rest,swim,jump-ski,jump-board,panic,throw}.png',
	],
	{ eager: true, query: '?size', import: 'default' },
)
/** Each strip's width, by the URL it's loaded from. */
const WIDTHS = new Map(
	Object.entries(URLS).map(([path, url]) => [url, SIZES[path]?.width]),
)

/**
 * How many frames `width` wide (in the sprite's own pixels) are across the
 * strip at `url`; `otherwise`, if it's not one of the strips here, as one
 * drawn in the browser (from a look) isn't: that's as many as it was drawn.
 */
export function framesAcross(url: string, width: number, otherwise: number) {
	const across = WIDTHS.get(url)
	if (!across) {
		if (import.meta.env.DEV && !url.startsWith('data:'))
			console.warn(`Not a strip of frames: ${url}`)
		return otherwise
	}
	return Math.max(1, Math.round(across / width))
}

/**
 * A strip's frames, first to last, as the engine takes them: each `width`
 * by `height` (in the sprite's own pixels), as many as fit across it.
 */
export function stripFrames(
	strip: string,
	width: number,
	height: number,
	otherwise: number,
) {
	const count = framesAcross(strip, width, otherwise)
	return Array.from(
		{ length: count },
		(_, n) =>
			`${strip}#${-width * RUNNER_SCALE * n},0,${width * count},${height}`,
	)
}
