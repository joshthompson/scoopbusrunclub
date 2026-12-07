/**
 * A team's runner's pictures, marked with their team's colour in their URLs
 * (`?team=d23a3a`), so the Scene can tell them from the same picture on
 * someone else, and show each in its own colour (see `raceShirts.ts`). A
 * marked URL loads the same picture as the plain one, the mark ignored;
 * what loads one itself, rather than through the Scene, takes the mark off
 * first (`plainPicture`), to find it as it was drawn.
 */

/** `url` as a picture of a team's runner: marked with the team's `colour`, before any `#crop`. A picture drawn in the browser (a data URL) can't be, so isn't. */
export function inTeamColour(url: string, colour: string) {
	if (url.startsWith('data:')) return url
	// Marked already, for another team (or this one): marked again, not twice.
	const plain = plainPicture(url)
	const cut = plain.indexOf('#')
	const file = cut < 0 ? plain : plain.slice(0, cut)
	const crop = cut < 0 ? '' : plain.slice(cut)
	return `${file}${file.includes('?') ? '&' : '?'}team=${colour.slice(1)}${crop}`
}

const MARK = /([?&])team=([0-9a-f]{6})/

/** The team colour a picture is marked with (see `inTeamColour`), if it is. */
export const teamColourOf = (url: string) => {
	const hex = MARK.exec(url)?.[2]
	return hex && `#${hex}`
}

/** `url` as it's loaded from: its team's mark (see `inTeamColour`) taken off. */
export const plainPicture = (url: string) =>
	url.replace(/\?team=[0-9a-f]{6}&/, '?').replace(/[?&]team=[0-9a-f]{6}/, '')
