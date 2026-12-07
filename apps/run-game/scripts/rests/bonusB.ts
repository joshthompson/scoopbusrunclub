import { type RestDraw, at, copy, down, paint } from './kit'

/**
 * Rests for hatchling, inca-kola, man-bear-pig, ms-crocodile, panda,
 * skeleton, spirit-of-jazz, the-miner, tina and viking: each character's
 * frames are cells picked out by hand over their own stand pose (see
 * `kit.ts`).
 */
export const bonusB: RestDraw[] = [
	// The Hatchling: an egg on vine legs. Rocks from side to side now and then.
	{
		id: 'hatchling',
		frames: {
			// The egg settling down onto its vines a row.
			settle: (c) => down(c, 15),
			// Its crack sealed up: the dark cells along it, shell.
			blink: (c) => {
				copy(c, [10, 3], [10, 4])
				copy(c, [11, 4], [11, 5])
				copy(c, [13, 5], [12, 6])
			},
			// A vine foot, up off the ground.
			tap: (c) => {
				paint(c, undefined, [3, 28])
				copy(c, [4, 28], [4, 27])
			},
			// The wobble: the top of the egg a cell to the right...
			fidgetA: (c) => c.move(0, 3, c.width, 13, 1, 0),
			// ...and a cell to the left.
			fidgetB: (c) => c.move(0, 3, c.width, 13, -1, 0),
		},
	},
	// Inca Kola: a can. Pops its tab and lets a little fizz out.
	{
		id: 'inca-kola',
		frames: {
			// His can settling a row onto his legs.
			settle: (c) => down(c, 21),
			// Eyes squinting: the top cell of each.
			blink: (c) => {
				copy(c, [8, 7], [7, 7], [10, 7])
			},
			// His front foot up.
			tap: (c) => c.move(7, 27, 3, 2, 0, -1),
			// The tab lifts.
			fidgetA: (c) => c.move(8, 2, 4, 1, 0, -1),
			// The tab up, and bubbles over it.
			fidgetB: (c) => {
				c.move(8, 2, 4, 1, 0, -1)
				const fizz = at(c, 18, 16)
				paint(c, fizz, [8, 0], [11, 0], [13, 1])
			},
		},
	},
	// Man-Bear-Pig: the red-masked one. Pants with his tongue out.
	{
		id: 'man-bear-pig',
		frames: {
			// His head dropping a row onto his shoulders.
			settle: (c) => c.move(0, 0, 12, 6, 0, 1),
			// His yellow eye shut: dark red.
			blink: (c) => copy(c, [6, 5], [7, 5]),
			// A little foot, up.
			tap: (c) => {
				const foot = at(c, 9, 28)
				paint(c, undefined, [9, 28])
				paint(c, foot, [9, 27])
			},
			// His tongue out a row.
			fidgetA: (c) => copy(c, [6, 8], [6, 9], [7, 9]),
			// And down another.
			fidgetB: (c) => copy(c, [6, 8], [6, 9], [7, 9], [6, 10], [7, 10]),
		},
	},
	// Ms Crocodile: a swish of her tail.
	{
		id: 'ms-crocodile',
		frames: {
			// Her head down a row onto her top.
			settle: (c) => down(c, 8),
			// Her eye shut: the yellow, her green.
			blink: (c) => copy(c, [8, 2], [9, 2]),
			// Her front shoe up.
			tap: (c) => c.move(7, 27, 2, 2, 0, -1),
			// Her tail's tip up a row.
			fidgetA: (c) => c.move(16, 20, 4, 3, 0, -1),
			// And curled up two.
			fidgetB: (c) => c.move(16, 20, 4, 3, 0, -2),
		},
	},
	// The Panda: gnaws her bamboo down.
	{
		id: 'panda',
		frames: {
			// All of her down a row onto her legs.
			settle: (c) => down(c, 20),
			// Her eyes shut: the white of each, the patch's black.
			blink: (c) => copy(c, [5, 5], [6, 5], [12, 5]),
			// Her front foot's toe up.
			tap: (c) => c.move(5, 27, 2, 2, 0, -1),
			// The end of the bamboo nibbled off.
			fidgetA: (c) => paint(c, undefined, [0, 6], [0, 7], [0, 8], [0, 9]),
			// And its leaves, eaten.
			fidgetB: (c) =>
				paint(
					c,
					undefined,
					[0, 6],
					[0, 7],
					[1, 7],
					[0, 8],
					[1, 8],
					[2, 8],
					[0, 9],
					[1, 9],
				),
		},
	},
	// The Skeleton: its jaw clacks, and its skull tips back as it does.
	{
		id: 'skeleton',
		frames: {
			// Its skull and ribs, down a row.
			settle: (c) => down(c, 17),
			// A nod, for a blink: its skull down a row, onto its neck.
			blink: (c) => c.move(0, 0, c.width, 5, 0, 1),
			// A foot's toe up.
			tap: (c) => {
				copy(c, [8, 27], [7, 27])
				paint(c, undefined, [7, 28])
			},
			// Its jaw dropped a row.
			fidgetA: (c) => {
				paint(c, undefined, [9, 5], [10, 5])
				copy(c, [10, 6], [9, 6])
			},
			// The jaw open, its skull tipped to the left a cell.
			fidgetB: (c) => {
				paint(c, undefined, [9, 5], [10, 5])
				copy(c, [10, 6], [9, 6])
				c.move(8, 0, 4, 5, -1, 0)
			},
		},
	},
	// The Spirit of Jazz: his hair swinging.
	{
		id: 'spirit-of-jazz',
		frames: {
			// His head and hair down a row.
			settle: (c) => down(c, 9),
			// His red eyes shut: black.
			blink: (c) => copy(c, [9, 4], [9, 5], [11, 5]),
			// A shoe's toe up: its front cell gone from the bottom row.
			tap: (c) => paint(c, undefined, [7, 28]),
			// His hair's end swung out.
			fidgetA: (c) => c.move(15, 10, 1, 2, 1, 0),
			// More of it.
			fidgetB: (c) => c.move(15, 8, 1, 4, 1, 0),
		},
	},
	// The Miner: both of them, one looking back at the other.
	{
		id: 'the-miner',
		frames: {
			// Both heads down a row onto the coat.
			settle: (c) => down(c, 10),
			// Both eyes shut.
			blink: (c) => {
				copy(c, [8, 7], [9, 7])
				copy(c, [22, 7], [23, 7])
			},
			// A toe up on each.
			tap: (c) => {
				c.move(7, 27, 2, 2, 0, -1)
				c.move(21, 27, 2, 2, 0, -1)
			},
			// The left one's eye turned halfway round.
			fidgetA: (c) => {
				const eye = at(c, 9, 7)
				copy(c, [10, 7], [9, 7])
				paint(c, eye, [10, 7])
			},
			// And right round.
			fidgetB: (c) => {
				const eye = at(c, 9, 7)
				copy(c, [10, 7], [9, 7])
				paint(c, eye, [11, 7])
			},
		},
	},
	// Tina: hangs in her cage. Her bow flicks, her feet swing.
	{
		id: 'tina',
		frames: {
			// Her head nodding down a row.
			settle: (c) => down(c, 13),
			// Eyes shut: their top and bottom cells, her green; the glints gone.
			blink: (c) => {
				const green = at(c, 9, 6)
				for (const x of [6, 7, 8, 11, 12, 13]) paint(c, green, [x, 6], [x, 8])
				copy(c, [7, 7], [6, 7], [11, 7])
			},
			// Her feet swung forward a cell.
			tap: (c) => c.move(6, 27, 7, 2, 1, 0),
			// Her bow, a cell to the right.
			fidgetA: (c) => c.move(10, 1, 5, 2, 1, 0),
			// And to the left.
			fidgetB: (c) => c.move(10, 1, 5, 2, -1, 0),
		},
	},
	// The Viking: heft his axe.
	{
		id: 'viking',
		frames: {
			// His head and beard down a row.
			settle: (c) => down(c, 9),
			// His eye shut: skin.
			blink: (c) => copy(c, [5, 4], [6, 4]),
			// A boot's toe up.
			tap: (c) => c.move(7, 27, 2, 2, 0, -1),
			// His axe's blade up a row along its shaft.
			fidgetA: (c) => c.move(1, 13, 3, 6, 0, -1),
			// And up two.
			fidgetB: (c) => c.move(1, 13, 3, 6, 0, -2),
		},
	},
]
