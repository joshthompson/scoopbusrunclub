import { type Cells, type RestDraw, at, copy, down, paint } from './kit'

/**
 * Rests for the members drawn by hand and without one till now (Eline's and
 * Josh's are `rest/eline.png` and `rest/josh.png`, from `RESTS`'s recipes in
 * `src/runners/rest.ts`): each one's frames are cells picked out by hand over
 * their own stand pose (see `kit.ts`). They're all on the club's template,
 * 23 cells across, with their eyes at about the same place, but each one's
 * hair, hands and clothes are somewhere else, so each is looked at and drawn
 * on its own.
 */

/** A front toe up off the ground, tapping: its cell a row up, beside the leg. */
const toe = (c: Cells, x: number, feet: number) => {
	copy(c, [x, feet], [x, feet - 1])
	paint(c, undefined, [x, feet])
}

/** The whole of someone a row up off the ground, bar the bottom row (a hop). */
const hop = (c: Cells) => c.move(0, 0, c.width, c.height, 0, -1)

export const members: RestDraw[] = [
	// Adam: a hand up to rub his head, the arm straight up beside it.
	{
		id: 'adam',
		frames: {
			settle: (c) => down(c, 17),
			blink: (c) => copy(c, [9, 4], [9, 5]),
			tap: (c) => toe(c, 6, 30),
			// His front hand up to his shoulder, elbow out.
			fidgetA: (c) => {
				paint(c, undefined, [6, 13], [7, 13])
				copy(c, [8, 4], [7, 12], [7, 11], [7, 10], [7, 9])
			},
			// And up to his head.
			fidgetB: (c) => {
				paint(c, undefined, [6, 13], [7, 13])
				copy(
					c,
					[8, 4],
					[7, 12],
					[7, 11],
					[7, 10],
					[7, 9],
					[7, 8],
					[7, 7],
					[7, 6],
				)
			},
		},
	},
	// Alisa: her ponytail swung out behind her, and back.
	{
		id: 'alisa',
		frames: {
			settle: (c) => down(c, 16),
			blink: (c) => copy(c, [9, 5], [10, 5]),
			tap: (c) => toe(c, 6, 28),
			fidgetA: (c) => {
				const hair = at(c, 15, 6)
				paint(c, undefined, [15, 7], [15, 6])
				paint(c, hair, [16, 6], [16, 5])
			},
			fidgetB: (c) => {
				const hair = at(c, 15, 6)
				paint(c, undefined, [15, 7], [15, 6], [15, 5])
				paint(c, hair, [16, 4], [17, 4], [17, 5])
			},
		},
	},
	// Anna: her hair, falling down her back, tossed out to the side, and back.
	{
		id: 'anna',
		frames: {
			settle: (c) => down(c, 16),
			blink: (c) => copy(c, [9, 5], [9, 6]),
			tap: (c) => toe(c, 6, 28),
			fidgetA: (c) => {
				const hair = at(c, 13, 6)
				paint(c, undefined, [13, 7], [13, 6])
				paint(c, hair, [14, 6], [14, 5])
			},
			fidgetB: (c) => {
				const hair = at(c, 13, 6)
				paint(c, undefined, [13, 7], [13, 6], [13, 5])
				paint(c, hair, [14, 5], [15, 4], [15, 5], [14, 4])
			},
		},
	},
	// August: pushes the pram on a step, and brings it back.
	{
		id: 'august',
		frames: {
			settle: (c) => c.move(30, 0, 20, 18, 0, 1),
			blink: (c) => copy(c, [32, 5], [33, 5]),
			// His front shoe's toe up.
			tap: (c) => {
				paint(c, undefined, [29, 29])
				copy(c, [30, 29], [30, 28])
			},
			// The pram rolled on a cell, his arm out after it.
			fidgetA: (c) => {
				c.move(0, 9, 29, 21, -1, 0)
				copy(c, [26, 11], [28, 11], [29, 11])
			},
			// Two cells.
			fidgetB: (c) => {
				c.move(0, 9, 29, 21, -2, 0)
				copy(c, [26, 11], [27, 11], [28, 11], [29, 11])
			},
		},
	},
	// Claire: bows her head to look at her shoes, a little more, held.
	{
		id: 'claire',
		frames: {
			settle: (c) => down(c, 16),
			blink: (c) => copy(c, [9, 5], [9, 6]),
			tap: (c) => toe(c, 6, 28),
			fidgetA: (c) => down(c, 8),
			fidgetB: (c) => c.move(0, 0, c.width, 8, -1, 1),
		},
	},
	// Keith: a hop on the spot, a dip first, to warm up.
	{
		id: 'keith',
		frames: {
			settle: (c) => down(c, 16),
			// His eye shut: skin over it, in the dark of his beard.
			blink: (c) => copy(c, [10, 4], [8, 4]),
			tap: (c) => toe(c, 6, 28),
			fidgetA: (c) => down(c, 16),
			fidgetB: hop,
		},
	},
	// Link, the corgi: wags his tail, up a little and then up straight.
	{
		id: 'link',
		frames: {
			// His head down a row, between his paws.
			settle: (c) => c.move(0, 16, 7, 6, 0, 1),
			// His eyes shut: his face's orange, where they were.
			blink: (c) => copy(c, [2, 19], [3, 19], [5, 19]),
			// His front paw's toe up.
			tap: (c) => {
				copy(c, [2, 27], [2, 26])
				paint(c, undefined, [2, 27])
			},
			fidgetA: (c) => {
				const fur = at(c, 15, 25)
				paint(c, undefined, [16, 26], [17, 26])
				paint(c, fur, [16, 24], [17, 23])
			},
			fidgetB: (c) => {
				const fur = at(c, 15, 25)
				paint(c, undefined, [16, 25], [16, 26], [17, 26])
				paint(c, fur, [16, 24], [16, 23], [17, 22])
			},
		},
	},
	// Lyra: swings her long hair out behind her, and back.
	{
		id: 'lyra',
		frames: {
			settle: (c) => down(c, 25),
			// A nod, in place of a blink (her face has no eyes to shut at this size): her head down a row.
			blink: (c) => c.move(0, 11, c.width, 5, 0, 1),
			// Her front shoe's toe up.
			tap: (c) => {
				copy(c, [7, 28], [7, 27])
				paint(c, undefined, [7, 28])
			},
			fidgetA: (c) => {
				const hair = at(c, 11, 16)
				paint(c, undefined, [11, 17], [12, 16])
				paint(c, hair, [13, 16], [13, 17])
			},
			fidgetB: (c) => {
				const hair = at(c, 11, 16)
				paint(c, undefined, [11, 17], [12, 16], [12, 15])
				paint(c, hair, [13, 15], [14, 15], [14, 16], [13, 14])
			},
		},
	},
	// Mikael: a wave, his front hand up and out, and up straight.
	{
		id: 'mikael',
		frames: {
			settle: (c) => down(c, 16),
			blink: (c) => copy(c, [9, 6], [10, 6]),
			tap: (c) => toe(c, 6, 28),
			fidgetA: (c) => {
				paint(c, undefined, [6, 13], [7, 13])
				copy(c, [9, 5], [7, 12], [7, 11], [6, 10], [6, 9])
			},
			fidgetB: (c) => {
				paint(c, undefined, [6, 13], [7, 13])
				copy(c, [9, 5], [7, 12], [7, 11], [7, 10], [7, 9])
			},
		},
	},
	// Mike: looks up at the sky, his eye and then his head back.
	{
		id: 'mike',
		frames: {
			settle: (c) => down(c, 17),
			blink: (c) => copy(c, [9, 4], [9, 5]),
			tap: (c) => toe(c, 6, 30),
			fidgetA: (c) => {
				const eye = at(c, 9, 5)
				copy(c, [9, 4], [9, 5])
				paint(c, eye, [9, 4])
			},
			fidgetB: (c) => {
				const eye = at(c, 9, 5)
				copy(c, [9, 4], [9, 5])
				paint(c, eye, [9, 4])
				c.move(0, 0, c.width, 7, 1, 0)
			},
		},
	},
	// Other Josh: a wave, his front hand up beside his head, and out.
	{
		id: 'otherJosh',
		frames: {
			settle: (c) => down(c, 16),
			blink: (c) => copy(c, [9, 4], [9, 5]),
			tap: (c) => toe(c, 6, 28),
			fidgetA: (c) => {
				paint(c, undefined, [6, 13], [7, 13])
				copy(c, [8, 4], [7, 12], [7, 11], [6, 10], [6, 9])
			},
			fidgetB: (c) => {
				paint(c, undefined, [6, 13], [7, 13])
				copy(c, [8, 4], [7, 12], [7, 11], [7, 10], [7, 9])
			},
		},
	},
	// Rick: bows his cap to look at his shoes, and a little more, held.
	{
		id: 'rick',
		frames: {
			settle: (c) => down(c, 16),
			blink: (c) => copy(c, [9, 6], [10, 6]),
			tap: (c) => toe(c, 6, 28),
			fidgetA: (c) => down(c, 8),
			fidgetB: (c) => c.move(0, 0, c.width, 8, -1, 1),
		},
	},
	// Sophie: a hop on the spot, a dip first, to warm up.
	{
		id: 'sophie',
		frames: {
			settle: (c) => down(c, 16),
			blink: (c) => copy(c, [9, 5], [10, 5]),
			tap: (c) => toe(c, 6, 28),
			fidgetA: (c) => down(c, 16),
			fidgetB: hop,
		},
	},
]
