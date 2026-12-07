import {
	glyphRows,
	pixelText,
	pixelTextWidth,
	svgUrl,
} from '../courses/kit/pixelArt'
import { mixHex } from '../draw/art/hats'

/**
 * The Podium's steps, drawn as pixel art: stone blocks stood on the
 * ground, each its top lit and its front in shade, its edges square (no
 * slanting corners), a plaque with its place on it ("#1"), a trophy on the
 * winner's, and the points they got along its foot. Drawn a cell to
 * `PODIUM_CELL` screen pixels, as big as the runners stood on them.
 */

export const PODIUM_CELL = 3
/** How wide a step is, and how tall each is, 1st to 3rd, in cells. */
export const STEP_COLUMNS = 50
export const STEP_ROWS = [44, 34, 28] as const
/** How far down a step's lit top whoever's on it stands, in cells: on it, not on its back edge. */
export const STEP_STAND = 2

const TOP = '#eef1f4'
const TOP_SHADE = '#cfd5dc'
const EDGE = '#8e959f'
const STONE = '#b9c0c9'
const STONE_LIT = '#cdd3da'
const STONE_SHADE = '#959ca7'
const MORTAR = '#a3aab4'
const FOOT = '#7d848e'
const FOOT_SHADE = '#666d77'
const PLAQUE = '#262a31'
const PLAQUE_RIM = '#4a505a'
const LETTERS = '#ffffff'
const GOLD = '#ffd23f'
const GOLD_SHADE = '#c9921a'
const GOLD_LIT = '#fff3b0'

const rect = (x: number, y: number, w: number, h: number, fill: string) =>
	`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`

/** A trophy, gold, a cup on a stem on a base, 14 by 13, its top left at `x`, `y`. */
function trophy(x: number, y: number) {
	return [
		// Its handles.
		rect(x, y + 1, 2, 4, GOLD_SHADE),
		rect(x + 12, y + 1, 2, 4, GOLD_SHADE),
		rect(x + 1, y + 1, 1, 1, PLAQUE),
		rect(x + 12, y + 1, 1, 1, PLAQUE),
		// Its cup, lit down its left.
		rect(x + 2, y, 10, 6, GOLD),
		rect(x + 3, y + 6, 8, 1, GOLD),
		rect(x + 4, y + 7, 6, 1, GOLD_SHADE),
		rect(x + 3, y + 1, 2, 4, GOLD_LIT),
		rect(x + 10, y + 1, 2, 5, GOLD_SHADE),
		// Its stem and base.
		rect(x + 6, y + 8, 2, 2, GOLD_SHADE),
		rect(x + 4, y + 10, 6, 1, GOLD),
		rect(x + 3, y + 11, 8, 2, GOLD_SHADE),
		rect(x + 4, y + 11, 3, 1, GOLD_LIT),
	].join('')
}

/** `text` in pixel letters, in the middle of a step `w` wide, `y` down. */
const centred = (text: string, y: number, fill: string, w = STEP_COLUMNS) =>
	pixelText(text, Math.floor((w - pixelTextWidth(text, 1)) / 2), y, 1, fill)

/** A step's stone, `w` wide and `rows` tall: its front, its top, edged in `colour`, and its foot. */
function stone(w: number, rows: number, colour: string) {
	const parts: string[] = []
	// Its front, stone, lit down its left, in shade down its right, a
	// course of mortar every so often, the joints staggered.
	parts.push(rect(0, 4, w, rows - 4, STONE))
	parts.push(rect(0, 4, 2, rows - 4, STONE_LIT))
	parts.push(rect(w - 3, 4, 3, rows - 4, STONE_SHADE))
	for (let y = 12, course = 0; y < rows - 5; y += 7, course++) {
		parts.push(rect(2, y, w - 5, 1, MORTAR))
		for (let x = course % 2 ? 9 : 17; x < w - 4; x += 16)
			parts.push(rect(x, y + 1, 1, 6, MORTAR))
	}
	// Its top, lit, its front edge, and a strip of their colour along it.
	parts.push(rect(0, 0, w, 3, TOP))
	parts.push(rect(0, 2, w, 1, TOP_SHADE))
	parts.push(rect(0, 3, w, 1, colour))
	parts.push(rect(0, 4, w, 1, EDGE))
	// Its foot, darker.
	parts.push(rect(0, rows - 4, w, 4, FOOT))
	parts.push(rect(0, rows - 1, w, 1, FOOT_SHADE))
	return parts
}

/** A plaque, `label` on it in `fill`, in the middle of a step `w` wide, its top `y` down. */
function plaque(label: string, y: number, fill: string, w: number) {
	const wide = pixelTextWidth(label, 1) + 8
	const left = Math.floor((w - wide) / 2)
	return [
		rect(left - 1, y, wide + 2, 11, PLAQUE_RIM),
		rect(left, y + 1, wide, 9, PLAQUE),
		centred(label, y + 2, fill, w),
	]
}

/** Their points, on a plaque along the foot of a step `w` wide and `rows` tall. */
function points(score: number, w: number, rows: number) {
	const label = `${score} PTS`
	const wide = pixelTextWidth(label, 1) + 6
	const left = Math.floor((w - wide) / 2)
	return [
		rect(left, rows - 12, wide, 10, PLAQUE_RIM),
		rect(left + 1, rows - 11, wide - 2, 8, PLAQUE),
		centred(label, rows - 10, GOLD, w),
	]
}

/** How wide the winning team's step is, in cells, for each of them stood on it, and at the least. */
export const TEAM_STEP_SLOT = 32
export const teamStepColumns = (count: number) =>
	Math.max(BUNTING_LEAST, count * TEAM_STEP_SLOT)

/**
 * The winning team's step, in Team Mode: one, as tall as first place's,
 * wide enough for all of them, `count`, side by side; its top edged in
 * their `colour`, their team's `name` on its plaque, the trophy, and their
 * points, all told, along its foot. As an image's URL.
 */
export function teamStep(
	count: number,
	colour: string,
	name: string,
	score: number,
) {
	const rows = STEP_ROWS[0]
	const w = teamStepColumns(count)
	const parts = stone(w, rows, colour)
	parts.push(...plaque(name.toUpperCase(), 6, colour, w))
	parts.push(trophy(Math.floor((w - 14) / 2), 18))
	parts.push(...points(score, w, rows))
	return svgUrl(w, rows, parts.join(''))
}

/**
 * The step for `place`, its top edge in the colour of whoever's `on` it, and
 * their points along its foot: as an image's URL. With nobody on it, bare:
 * no place on it, nor points.
 */
export function podiumStep(
	place: 1 | 2 | 3,
	on: { points: number; colour: string } | undefined,
) {
	const rows = STEP_ROWS[place - 1]
	const w = STEP_COLUMNS
	const parts = stone(w, rows, on?.colour ?? TOP_SHADE)
	if (!on) return svgUrl(w, rows, parts.join(''))
	// Its plaque, near the top: its place.
	parts.push(...plaque(`#${place}`, 6, place === 1 ? GOLD : LETTERS, w))
	// The winner's: a trophy, under the plaque.
	if (place === 1) parts.push(trophy(Math.floor((w - 14) / 2), 18))
	// The points, on a plaque along its foot.
	parts.push(...points(on.points, w, rows))
	return svgUrl(w, rows, parts.join(''))
}

/** The word the winning team's bunting spells, a pennant a letter. */
const BUNTING_WORD = 'WINNERS'
/** A pennant's size, in cells: as small as still takes a letter, down to its 7th row. */
const PENNANT_WIDE = 9
const PENNANT_TALL = 13
/** From one pennant's left to the next's. */
const PENNANT_PITCH = 11
/** How far in from each end of the bunting the pennants start: a pole, and a little rope. */
const BUNTING_END = 5
/** How narrow the winning team's step can be: wide enough for the bunting over it. */
const BUNTING_LEAST = BUNTING_WORD.length * PENNANT_PITCH + BUNTING_END * 2
/**
 * How tall the bunting's poles are, in cells, from the step's lit top:
 * its rope up under the Podium's title, clear of the winners' name tags.
 */
export const BUNTING_ROWS = 67
/** How far down the rope hangs, in the middle. */
const BUNTING_SAG = 2

const POLE = '#8a5a33'
const POLE_LIT = '#b07a45'
const POLE_SHADE = '#6a4325'
const ROPE = '#4e3b2e'
const LETTER = '#ffffff'

/**
 * Bunting, over the winning team's step, in Team Mode: a pole stood on each
 * end of its top, a rope hung between them, and on it a pennant in their
 * `colour` for each letter of WINNERS, each hung straight down from it.
 * `columns` wide, as the step, `BUNTING_ROWS` tall. As an image's URL.
 */
export function bunting(columns: number, colour: string) {
	const w = columns
	const rows = BUNTING_ROWS
	const parts: string[] = []
	const lit = mixHex(colour, '#ffffff', 0.3)
	const shade = mixHex(colour, '#000000', 0.35)
	// The poles, lit down their left, a gold knob on each.
	for (const left of [1, w - 3]) {
		parts.push(rect(left, 2, 2, rows - 2, POLE))
		parts.push(rect(left, 2, 1, rows - 2, POLE_LIT))
		parts.push(rect(left + 1, rows - 3, 1, 3, POLE_SHADE))
		parts.push(rect(left - 1, 0, 4, 2, GOLD))
		parts.push(rect(left - 1, 0, 1, 1, GOLD_LIT))
		parts.push(rect(left + 2, 1, 1, 1, GOLD_SHADE))
	}
	// The rope, from the top of one to the other, hanging a little.
	const from = 3
	const to = w - 4
	const ropeAt = (x: number) => {
		const t = (x - from) / (to - from)
		return 3 + Math.round(BUNTING_SAG * 4 * t * (1 - t))
	}
	for (let x = from; x <= to; x++) parts.push(rect(x, ropeAt(x), 1, 1, ROPE))
	// The pennants, a letter each, spread along it, each hung straight down
	// from where it is.
	const spread = (w - BUNTING_END * 2 - PENNANT_PITCH * BUNTING_WORD.length) / 2
	;[...BUNTING_WORD].forEach((letter, i) => {
		const left = Math.round(BUNTING_END + spread + i * PENNANT_PITCH + 1)
		const top = ropeAt(left + Math.floor(PENNANT_WIDE / 2)) + 1
		const half = Math.floor(PENNANT_WIDE / 2)
		for (let r = 0; r < PENNANT_TALL; r++) {
			// Narrowing to a point, an odd width each row, so it's even about
			// its middle.
			const reach = Math.floor((half + 0.5) * (1 - r / PENNANT_TALL))
			const x = left + half - reach
			const wide = reach * 2 + 1
			parts.push(rect(x, top + r, wide, 1, r === 0 ? lit : colour))
			// Its edges, in shade.
			parts.push(rect(x, top + r, 1, 1, shade))
			parts.push(rect(x + wide - 1, top + r, 1, 1, shade))
		}
		// Its letter, in the wide part of it.
		glyphRows(letter).forEach((row, r) => {
			for (let c = 0; c < row.length; c++)
				if (row[c] === '#')
					parts.push(rect(left + 2 + c, top + 1 + r, 1, 1, LETTER))
		})
	})
	return svgUrl(w, rows, parts.join(''))
}
