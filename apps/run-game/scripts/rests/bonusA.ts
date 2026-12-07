import { type Cells, type RestDraw, at, copy, down, paint } from './kit'

/**
 * Rests for banana-girl, bat-person, bonnie-bottle, bushy, captain, coney,
 * det-munch, eddie, fish-beard and furby-queen: each frame's cells picked
 * out by looking at that character's stand pose (`src/assets/runners/<id>/`).
 */

/** A foot lifted a row, a rectangle of cells (`x`, `y`, `w`, `h`) moved up. */
const lift = (c: Cells, x: number, y: number, w: number, h: number) =>
	c.move(x, y, w, h, 0, -1)

export const bonusA: RestDraw[] = [
	// Banana Girl: her stem nodding over in the wind and drooping.
	{
		id: 'banana-girl',
		frames: {
			settle: (c) => down(c, 21),
			// Her eyes shut: the two black dots, her skin.
			blink: (c) => copy(c, [9, 8], [8, 8], [10, 8]),
			// Her front shoe's toe up.
			tap: (c) => {
				const shoe = at(c, 7, 28)
				paint(c, undefined, [7, 28])
				paint(c, shoe, [7, 27])
			},
			// Her stem leaning over.
			fidgetA: (c) => {
				const stem = at(c, 12, 0)
				paint(c, undefined, [12, 0], [13, 0], [11, 1])
				paint(c, stem, [13, 0], [14, 0], [12, 1], [13, 1])
			},
			// Her stem drooped right over, sideways.
			fidgetB: (c) => {
				const stem = at(c, 12, 0)
				paint(c, undefined, [12, 0], [13, 0], [11, 1])
				paint(c, stem, [12, 1], [13, 1], [14, 1], [15, 1])
			},
		},
	},
	// Bat Person: his ears twitching, a flick, then both laid back.
	{
		id: 'bat-person',
		frames: {
			settle: (c) => down(c, 17),
			// His eyes shut: the two brown cells, his skin.
			blink: (c) => copy(c, [6, 6], [7, 6], [8, 6]),
			tap: (c) => lift(c, 5, 27, 5, 2),
			// His right ear's tip flicked over.
			fidgetA: (c) => {
				const ear = at(c, 11, 0)
				paint(c, undefined, [11, 0])
				paint(c, ear, [12, 0])
			},
			// Both ears laid back flat out to the sides.
			fidgetB: (c) => {
				const ear = at(c, 8, 0)
				paint(c, undefined, [8, 0], [11, 0])
				paint(c, ear, [7, 1], [12, 1])
			},
		},
	},
	// Bonnie Bottle: the fizz at her top bobbing about, to and fro.
	{
		id: 'bonnie-bottle',
		frames: {
			settle: (c) => down(c, 23),
			// Her eye half shut, its upper cell her face's orange.
			blink: (c) => copy(c, [9, 2 + 2], [9, 3]),
			tap: (c) => lift(c, 7, 27, 2, 2),
			fidgetA: (c) => {
				const fizz = at(c, 10, 0)
				paint(c, undefined, [10, 0], [11, 0])
				paint(c, fizz, [11, 0], [12, 0])
			},
			fidgetB: (c) => {
				const fizz = at(c, 10, 0)
				paint(c, undefined, [10, 0], [11, 0])
				paint(c, fizz, [12, 0], [13, 0])
			},
		},
	},
	// Bushy: his leaves puffing up, a ruffle, then right up.
	{
		id: 'bushy',
		frames: {
			settle: (c) => down(c, 20),
			// His eyes shut: a dark line across each, his face above and below.
			blink: (c) => {
				for (const x of [5, 6, 8, 9, 10]) {
					copy(c, [7, 7], [x, 7], [x, 9])
					copy(c, [8, 8], [x, 8])
				}
			},
			tap: (c) => {
				const toe = at(c, 7, 28)
				paint(c, undefined, [7, 28], [8, 28])
				paint(c, toe, [7, 27])
			},
			fidgetA: (c) => {
				for (const x of [9, 10, 13, 14]) copy(c, [x, 1], [x, 0])
			},
			fidgetB: (c) => {
				for (let x = 8; x <= 15; x++) copy(c, [x, 1], [x, 0])
				copy(c, [8, 1], [7, 1])
			},
		},
	},
	// The Captain: the tip of his tail flicking up, and curling.
	{
		id: 'captain',
		frames: {
			settle: (c) => down(c, 20),
			// His eye shut: grey fur where it was.
			blink: (c) => copy(c, [9, 5], [6, 5]),
			tap: (c) => lift(c, 7, 27, 4, 2),
			fidgetA: (c) => {
				const tail = at(c, 21, 16)
				paint(c, undefined, [21, 16], [22, 16])
				paint(c, tail, [21, 15], [22, 15])
			},
			fidgetB: (c) => {
				const tail = at(c, 21, 16)
				paint(c, undefined, [21, 16], [22, 16])
				paint(c, tail, [21, 15], [22, 15], [22, 14])
			},
		},
	},
	// Coney: looking up, then up and over.
	{
		id: 'coney',
		frames: {
			settle: (c) => down(c, 22),
			// His eyes shut: a dark line each, his orange above it.
			blink: (c) => {
				for (const x of [7, 8, 11, 12]) {
					copy(c, [10, 10], [x, 10])
					copy(c, [9, 9], [x, 11])
				}
			},
			tap: (c) => lift(c, 6, 27, 4, 2),
			// Looking up: his pupils a row higher.
			fidgetA: (c) => {
				for (const x of [8, 12]) {
					copy(c, [x, 11], [x, 10])
					copy(c, [7, 10], [x, 11])
				}
			},
			// Looking up and ahead: his pupils at the top, at the front.
			fidgetB: (c) => {
				const white = at(c, 7, 10)
				const pupil = at(c, 8, 11)
				for (const [x, w] of [
					[7, 8],
					[11, 12],
				]) {
					paint(c, pupil, [x, 10])
					paint(c, white, [w, 10], [x, 11], [w, 11])
				}
			},
		},
	},
	// Det Munch: peering through his magnifying glass, held up and then in front of his face.
	{
		id: 'det-munch',
		frames: {
			settle: (c) => down(c, 23),
			// His eye shut: a dark line.
			blink: (c) => {
				copy(c, [10, 2], [13, 2], [14, 2])
				copy(c, [14, 3], [13, 3])
			},
			tap: (c) => lift(c, 8, 27, 4, 2),
			fidgetA: (c) => {
				c.move(2, 10, 4, 5, 0, -1)
				c.move(6, 10, 1, 4, 0, -1)
			},
			fidgetB: (c) => {
				c.move(2, 10, 4, 5, 0, -2)
				c.move(6, 10, 1, 4, 0, -2)
				// His wrist reaching up to its handle.
				copy(c, [6, 14], [6, 13])
			},
		},
	},
	// Eddie: a squawk, his beak open, then wide.
	{
		id: 'eddie',
		frames: {
			settle: (c) => down(c, 16),
			// His eye shut: a lid of its frame's brown.
			blink: (c) => {
				copy(c, [6, 5], [7, 5], [8, 5], [9, 5])
				copy(c, [8, 5], [7, 6])
				copy(c, [9, 6], [7, 6])
			},
			tap: (c) => lift(c, 6, 27, 4, 2),
			fidgetA: (c) => {
				c.move(2, 7, 4, 2, 0, 1)
				copy(c, [6, 5], [3, 7], [4, 7], [5, 7])
			},
			fidgetB: (c) => {
				c.move(2, 7, 4, 2, 0, 2)
				copy(c, [6, 5], [3, 7], [4, 7], [5, 7], [3, 8], [4, 8], [5, 8])
			},
		},
	},
	// Fish Beard: his tail fin flapping once, a stroke, and again.
	{
		id: 'fish-beard',
		frames: {
			settle: (c) => down(c, 19),
			// His eye shut: his teal, with a dark line through it.
			blink: (c) => {
				const ink = at(c, 5, 5)
				const teal = at(c, 9, 5)
				for (const [x, y] of [
					[6, 4],
					[7, 4],
					[7, 5],
					[8, 5],
					[7, 6],
					[8, 6],
					[6, 7],
					[7, 7],
					[5, 5],
					[6, 5],
				])
					paint(c, teal, [x, y])
				paint(c, ink, [5, 6], [6, 6], [7, 6])
			},
			tap: (c) => lift(c, 12, 24, 5, 3),
			fidgetA: (c) => c.move(17, 4, 3, 5, 0, 1),
			fidgetB: (c) => c.move(17, 4, 3, 5, 0, 2),
		},
	},
	// The Furby Queen: her ears twitching, one and then both.
	{
		id: 'furby-queen',
		frames: {
			settle: (c) => down(c, 13),
			// Her eyes shut: pink lids over them, a lash line on each.
			blink: (c) => {
				const lid = at(c, 3, 7)
				const lash = at(c, 4, 6)
				for (let y = 7; y <= 10; y++)
					for (const x of [4, 5, 6, 8, 9, 10, 11, 12, 13]) paint(c, lid, [x, y])
				paint(
					c,
					lash,
					[4, 9],
					[5, 9],
					[6, 9],
					[8, 9],
					[9, 9],
					[10, 9],
					[11, 9],
					[12, 9],
					[13, 9],
				)
			},
			tap: (c) => lift(c, 7, 27, 3, 2),
			fidgetA: (c) => {
				const ear = at(c, 4, 0)
				paint(c, undefined, [4, 0])
				paint(c, ear, [3, 0])
				const right = at(c, 16, 0)
				paint(c, undefined, [16, 0])
				paint(c, right, [17, 0])
			},
			fidgetB: (c) => {
				const ear = at(c, 4, 0)
				paint(c, undefined, [4, 0])
				paint(c, ear, [3, 0], [3, 1])
				const right = at(c, 16, 0)
				paint(c, undefined, [16, 0])
				paint(c, right, [17, 0], [17, 1])
			},
		},
	},
]
