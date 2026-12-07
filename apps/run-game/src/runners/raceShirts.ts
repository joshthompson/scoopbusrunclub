import { runners } from '@/data/runners'
import { createSignal } from 'solid-js'
import { TEAM_COLOURS } from '../game/teams'
import { BONUS_RUNNERS } from './bonus'
import { type Swap, partOf, swapAll, swapsFor } from './colourParts'
import type { Avatar } from './looks'
import { MEMBERS, type Playable, lookSprite } from './playable'
import { inTeamColour, plainPicture, teamColourOf } from './teamMark'

/**
 * Everyone in one colour on their T-shirt (or whatever each of them wears
 * that's theirs to colour, see `colourParts.ts`): a race's own, as at
 * Midnattsloppet, where everyone runs in the same one (see
 * `Course['raceShirt']`), or each runner's team's, in a team game (see
 * `game/teams.ts`, and `Racer['team']`). A team's wins over the race's.
 *
 * Anyone made from a look (custom runners, guests, some members) is drawn
 * again in it (`inShirt`). Everyone else, drawn by hand, has their part's
 * colours swapped as they're drawn: every picture they race in (their run,
 * their duck, stood, on skis or a board, swimming, diving, dancing, at
 * rest) made again once, before the race, in its colour, and shown instead
 * through the Scene's `resolveAsset` (see `dressedIn` and `resolvePicture`).
 *
 * A race's colour is the same for everyone, so the Scene swaps every
 * picture it's asked for. A team's isn't: so a team's runner's pictures are
 * marked with their team's colour in their URLs (`?team=d23a3a`, see
 * `inTeamColour`), and only those are swapped, for that colour. Left as
 * they are, a marked URL loads the picture as it is, the mark ignored.
 */

/** `look`, in a race's T-shirt, `colour`. */
export const inShirt = (look: Avatar, colour: string): Avatar => ({
	...look,
	topType: 'tshirt',
	topColor: colour,
})

/**
 * The look `runner`'s made from, if they are (a member's own, if they're
 * one), in a race's T-shirt, `colour`.
 */
export function shirtLook(
	runner: Pick<Playable, 'look' | 'member'>,
	colour: string,
): Avatar | undefined {
	const look =
		runner.look ?? (runner.member && runners[runner.member][0]().look)
	return look ? inShirt(look, colour) : undefined
}

type Sprite = Playable['sprite']

/** Every picture of `sprite`'s (a strip's frames, or a picture's of its own), marked for a team. */
function markedSprite(sprite: Sprite, colour: string): Sprite {
	const mark = (url: string) => inTeamColour(url, colour)
	const some = (url?: string) => url && mark(url)
	const all = (urls: string[]) => urls.map(mark)
	return {
		...sprite,
		run: all(sprite.run),
		sit: some(sprite.sit),
		stand: some(sprite.stand),
		ski: some(sprite.ski),
		skiTuck: some(sprite.skiTuck),
		snowboard: some(sprite.snowboard),
		pogo: some(sprite.pogo),
		dive: some(sprite.dive),
		face: some(sprite.face),
		swim: sprite.swim && { ...sprite.swim, frames: all(sprite.swim.frames) },
		dance: sprite.dance && {
			...sprite.dance,
			frames: all(sprite.dance.frames),
		},
		rest: sprite.rest && {
			...sprite.rest,
			frames: all(sprite.rest.frames),
			strip: mark(sprite.rest.strip),
		},
		soar: sprite.soar && {
			...sprite.soar,
			ski: all(sprite.soar.ski),
			board: all(sprite.soar.board),
		},
	}
}

/**
 * `runner`, dressed for a race, in its T-shirt, `raceShirt`, if it has one,
 * or for a team, in their `team`'s colour, which wins: drawn again from
 * their look, if they're made from one. Anyone drawn by hand is as they
 * are, their pictures marked for their team's colour (see `inTeamColour`),
 * or recoloured as they're drawn for a race's (see `resolvePicture`).
 * Their own `look` stays theirs: their head, as a score's icon.
 */
export function dressed(
	runner: Playable,
	raceShirt: string | undefined,
	team?: number,
): Playable {
	const colour = (team !== undefined && TEAM_COLOURS[team]) || raceShirt
	if (!colour) return runner
	const look = shirtLook(runner, colour)
	if (look) return { ...runner, sprite: lookSprite(look) }
	if (colour === raceShirt || !partOf(runner.id)) return runner
	// Their pictures made in it now, if no race has yet (see `dressRace`): so
	// dressed late, once the race is on, they follow when it's done.
	void dressedIn(colour, [runner])
	return { ...runner, sprite: markedSprite(runner.sprite, colour) }
}

/** What's needed of a sprite's pictures to find them: any of `Playable['sprite']`. */
const picturesOf = (sprite: Sprite) => [
	...sprite.run,
	sprite.sit,
	sprite.stand,
	sprite.ski,
	sprite.skiTuck,
	sprite.snowboard,
	sprite.pogo,
	sprite.dive,
	sprite.face,
	...(sprite.swim?.frames ?? []),
	...(sprite.dance?.frames ?? []),
	...(sprite.rest?.frames ?? []),
	sprite.rest?.strip,
	...(sprite.soar?.ski ?? []),
	...(sprite.soar?.board ?? []),
]

/**
 * Every picture a runner can show in a race or a minigame, as the Scene
 * loads it (a strip's, not each frame's): all of them, in every pose, from
 * the strips of frames to the pictures of their own; as they're drawn, any
 * team's mark off.
 */
function racingPictures({ sprite }: Playable) {
	return [
		...new Set(
			picturesOf(sprite)
				.filter((f): f is string => !!f && !f.startsWith('data:'))
				.map((f) => plainPicture(f.split('#')[0])),
		),
	]
}

/** A picture, recoloured by `swaps`, as a data URL. */
async function recoloured(url: string, swaps: Swap[]) {
	const image = new Image()
	image.src = url
	await image.decode()
	const canvas = document.createElement('canvas')
	canvas.width = image.naturalWidth
	canvas.height = image.naturalHeight
	const ctx = canvas.getContext('2d', { willReadFrequently: true })
	if (!ctx) return url
	ctx.drawImage(image, 0, 0)
	const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
	swapAll(pixels, swaps)
	ctx.putImageData(pixels, 0, 0)
	return canvas.toDataURL('image/png')
}

/** Each picture recoloured, by its URL, in each colour, once made. */
const [made, setMade] = createSignal(new Map<string, Map<string, string>>())
/** Making a runner's, once a colour each. */
const making = new Map<string, Promise<void>>()

/**
 * `runners`' racing pictures (every hand-drawn runner's, if none are said)
 * made again in `colour`, a race's T-shirt or a team's: once each,
 * whichever race asks first. Done when they all are; one that can't be
 * made is shown as it is. Anyone with no part of their own drawn by hand
 * (see `colourParts.ts`) isn't.
 */
export function dressedIn(colour: string, runners?: Playable[]) {
	return Promise.all(
		(runners ?? [...MEMBERS, ...BONUS_RUNNERS]).map((runner) => {
			const part = partOf(runner.id)
			if (!part) return undefined
			const id = `${colour} ${runner.id}`
			let done = making.get(id)
			if (!done) {
				const swaps = swapsFor(part, colour)
				done = Promise.all(
					racingPictures(runner).map(async (url) => {
						const made = await recoloured(url, swaps).catch(() => url)
						return [url, made] as const
					}),
				).then((pictures) => {
					setMade((all) =>
						new Map(all).set(
							colour,
							new Map([...(all.get(colour) ?? []), ...pictures]),
						),
					)
				})
				making.set(id, done)
			}
			return done
		}),
	).then(() => undefined)
}

/**
 * A world's racers dressed for it, before they're seen: a race's T-shirt,
 * on everyone (and the pack), if it has one, and each team's colour on
 * their runners. Done when they all are (see `dressedIn`).
 */
export function dressRace(
	racers: { runner: Playable; team?: number }[],
	raceShirt?: string,
) {
	const teams = [
		...new Set(racers.map((r) => r.team).filter((t) => t !== undefined)),
	]
	return Promise.all([
		raceShirt ? dressedIn(raceShirt) : undefined,
		...teams.flatMap((team) => {
			const colour = TEAM_COLOURS[team]
			return colour
				? [
						dressedIn(
							colour,
							racers.filter((r) => r.team === team).map((r) => r.runner),
						),
					]
				: []
		}),
	]).then(() => undefined)
}

/**
 * `runner`'s part's colours swapped for `colour` in a picture's pixels, in
 * place, as `dressedIn` swaps theirs. Undefined for anyone with no part of
 * their own drawn by hand. For the dev pages: the pixel editor's previews,
 * redrawn as it's drawn on.
 */
export function shirtSwap(runner: Playable, colour: string) {
	const part = partOf(runner.id)
	if (!part) return undefined
	const swaps = swapsFor(part, colour)
	return (pixels: ImageData) => swapAll(pixels, swaps)
}

/**
 * For any picture of `runner`'s, not only the ones they race in: it in
 * `colour`, swapped as `dressedIn` swaps theirs, as a data URL. Undefined
 * for anyone with no part of their own drawn by hand. For the character
 * explorer, to see everyone in it, every pose.
 */
export function shirtSwapper(runner: Playable, colour: string) {
	const part = partOf(runner.id)
	if (!part) return undefined
	const swaps = swapsFor(part, colour)
	return (url: string) => recoloured(url, swaps).catch(() => url)
}

/**
 * The picture to show for `url` in a Scene: a team's runner's, in their
 * team's colour, once it's made (see `dressedIn`); anyone else's in a
 * race's T-shirt, `raceShirt`, if it has one, if they're drawn by hand.
 * Until it's made, as it is, any mark off. For the Scene's `resolveAsset`:
 * it's a signal, so sprites follow.
 */
export function resolvePicture(raceShirt: string | undefined, url: string) {
	const team = teamColourOf(url)
	if (team) {
		const plain = plainPicture(url)
		return made().get(team)?.get(plain) ?? plain
	}
	return raceShirt ? (made().get(raceShirt)?.get(url) ?? url) : url
}

/**
 * For anywhere that shows a runner's picture on its own, in the page and
 * not the Scene (a Podium, a name tag): `url`, a frame's too, its team's
 * mark taken off, and in their team's colour once it's made (see
 * `resolvePicture`). A signal, so what shows it follows.
 */
export function teamPicture(url: string) {
	const [file, ...crop] = url.split('#')
	const shown = resolvePicture(undefined, file)
	return crop.length ? `${shown}#${crop.join('#')}` : shown
}

/**
 * `runner` in their `team`'s colour, for anywhere that shows them in the
 * page rather than a Scene (the Standings, the Podium): dressed for it (see
 * `dressed`), each of the pictures they're shown in as `teamPicture` has
 * it. As they are with no team. Read in a memo, it follows as the pictures
 * are made.
 */
export function inTeamPictures(runner: Playable, team?: number): Playable {
	if (team === undefined) return runner
	const { sprite } = inTeam(runner, team)
	const some = (url?: string) => url && teamPicture(url)
	return {
		...runner,
		sprite: {
			...sprite,
			run: sprite.run.map(teamPicture),
			sit: some(sprite.sit),
			stand: some(sprite.stand),
			dance: sprite.dance && {
				...sprite.dance,
				frames: sprite.dance.frames.map(teamPicture),
			},
		},
	}
}

/**
 * `runner` dressed for their `team` (see `dressed`), their pictures marked
 * with its colour: for whatever draws them a frame at a time, each frame
 * shown through `teamPicture`, so they're in it as soon as it's made. As
 * they are with no team.
 */
export const inTeam = (runner: Playable, team?: number): Playable =>
	team === undefined ? runner : dressed(runner, undefined, team)
