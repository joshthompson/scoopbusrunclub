/**
 * Wrapped's wrapping paper: a tiny pixel cross and dot repeated, white over a
 * colour. Drawn at 1 unit per pixel and shown doubled (`PAPER_SIZE`), so it
 * matches the 2x pixel art beside it.
 *
 * It's set in an inline style, not `css()`: Panda reads styles out of the
 * source as it builds, and can't run `encodeURIComponent` to get at it.
 */
export const PAPER = `url("data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" shape-rendering="crispEdges" fill="white" fill-opacity="0.14"><rect x="2" y="1" width="1" height="3"/><rect x="1" y="2" width="3" height="1"/><rect x="8" y="8" width="1" height="1"/></svg>',
)}")`

export const PAPER_SIZE = '24px 24px'

/** The first year whose story, and its shared pictures, are on the paper. */
export const FIRST_PAPERED_YEAR = 2026

/** A year's story backdrop: on the paper from {@link FIRST_PAPERED_YEAR}. */
export const storyBackground = (colour: string, year: number) =>
	year >= FIRST_PAPERED_YEAR ? papered(colour) : colour

/** `colour` (any CSS background: a colour or a gradient) with the paper over it. */
export const papered = (colour: string) =>
	`${PAPER} 0 0 / ${PAPER_SIZE}, ${colour}`
