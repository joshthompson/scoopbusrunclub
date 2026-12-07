import { Cells, type Colour, hex } from '../../src/runners/rest'

/**
 * What the hand-drawn rests are made of (see `scripts/draw-rests.ts`): each
 * character's frames are cells changed over their own stand pose, picked
 * out by looking at that pose's pixels, one cell at a time. Nothing guesses.
 * Colours are always ones their stand pose already has (read from a cell of
 * it, never mixed), so a recolour by colour treats the rest as it does the
 * stand.
 */
export { Cells, type Colour, hex }

/** One frame: its changes, over a copy of the stand pose. */
export type Frame = (c: Cells) => void

/**
 * A character's rest: five frames after their stand, in the order
 * `RESTS` in `src/runners/rest.ts` plays them.
 */
export interface RestDraw {
	/** Their key in `RESTS`, `src/assets/stand/<id>.png` for a member's, `src/assets/runners/<id>/stand.png` for a bonus runner's. */
	id: string
	frames: {
		/** 1. Breathing out: their top half down a row. */
		settle: Frame
		/** 2. Their eyes shut. */
		blink: Frame
		/** 3. A toe up, tapping. */
		tap: Frame
		/** 4. Their own fidget: how it starts, and how it ends. */
		fidgetA: Frame
		/** 5. Their own fidget: its middle, held. */
		fidgetB: Frame
	}
}

/** Rows `0` to `rows - 1`, and everything in them, down `by` rows: a breath out. */
export const down = (c: Cells, rows: number, by = 1) =>
	c.move(0, 0, c.width, rows, 0, by)

/** Cells set to one colour: `paint(c, '#ff0000', [x, y], [x, y]…)`, or `undefined` to clear. */
export const paint = (
	c: Cells,
	colour: Colour | string | undefined,
	...at: [number, number][]
) => {
	for (const [x, y] of at) c.set(x, y, colour)
}

/** A cell's colour; it's an error to ask for one that's clear, so a frame never paints with nothing. */
export const at = (c: Cells, x: number, y: number): Colour => {
	const got = c.get(x, y)
	if (!got) throw new Error(`No colour at ${x},${y}`)
	return got
}

/** A cell made the colour of another: `copy(c, [from x, y], [to x, y]…)`. */
export const copy = (
	c: Cells,
	from: [number, number],
	...to: [number, number][]
) => paint(c, at(c, from[0], from[1]), ...to)
