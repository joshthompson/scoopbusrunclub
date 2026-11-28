/**
 * The runners' animations' strips, their frames side by side, and how many
 * frames each is: however many fit across its picture, not however many
 * the code says. So a frame added in the game's pixel editor (or taken out)
 * plays, here and in the game, without a line of code changing. The
 * pictures' sizes are read as the site's built (see
 * `libs/shared/vite-sprite-size.ts`).
 *
 * The members' runs, zombie runs and tail walks, and the skeletons'. Not the
 * custom runners' template: theirs are drawn from pixel data.
 */

/** A picture's size, in its own pixels. */
export interface PictureSize {
	width: number
	height: number
}

const URLS = import.meta.glob<string>(
	[
		'../assets/runners/*/{run,zombie,tail-walk}.png',
		'!../assets/runners/custom/*',
		'../assets/halloween/skeleton-{run,tail-walk}.png',
	],
	{ eager: true, import: 'default' },
)
const SIZES = import.meta.glob<PictureSize>(
	[
		'../assets/runners/*/{run,zombie,tail-walk}.png',
		'!../assets/runners/custom/*',
		'../assets/halloween/skeleton-{run,tail-walk}.png',
	],
	{ eager: true, query: '?size', import: 'default' },
)
/** Each strip's width, by the URL it's loaded from. */
const WIDTHS = new Map(
	Object.entries(URLS).map(([path, url]) => [url, SIZES[path]?.width]),
)

/**
 * How many frames `width` wide (in the sprite's own pixels) are across the
 * strip at `url`; `otherwise`, if it's not one of the strips here (one drawn
 * in the browser, from a look, is as many as it was drawn).
 */
export function framesAcross(url: string, width: number, otherwise: number) {
	const across = WIDTHS.get(url)
	return typeof across === 'number' && across > 0
		? Math.max(1, Math.round(across / width))
		: otherwise
}
