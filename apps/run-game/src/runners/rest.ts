import type { Pixels } from './dance'

/**
 * Rest poses: what everyone does stood still, on the start line, stopped,
 * and on the runner select. Not one stand frame but a few, each drawn by
 * hand for whoever it is, played on a loop that's mostly still: a breath,
 * a blink, a tap of a foot, and now and then something of their own (Eline
 * flicks her ponytail, Josh looks back for the bus, a snowflake lands on
 * the Yeti's nose).
 *
 * The members' and bonus runners' are drawn by hand, as strips
 * (`assets/rest/<member>.png`, `assets/runners/<who>/rest.png`), played by
 * their recipe's `timeline` here. Anyone made from a look (custom runners,
 * guests, David, Mia) has no pictures to draw on, so their rest's drawn
 * from their stand pose by a recipe: their first frame is it, tidied
 * (`base`); each other frame is that, with a few cells changed. They get
 * theirs drawn when they're first seen (`lookRest`, in `resting.ts`).
 */

/** One beat of a rest's timeline: how long a frame's held for at least. */
export const REST_BEAT_MS = 100

/** RGBA, 0 to 255 each. */
export type Colour = [number, number, number, number]

/** Which frame, for how many beats: a rest's timeline, in order, looping. */
export type Timeline = [frame: number, beats: number][]

export interface RestRecipe {
	/** Drawn over the stand pose before anything: frame 0, and under all the others. */
	base?: (c: Cells) => void
	/** The frames after the first, each drawn over a copy of the base. */
	frames: ((c: Cells) => void)[]
	timeline: Timeline
}

/**
 * A picture's cells, to draw on: read, painted, cleared and moved, a cell
 * at a time. Off the edge, there's nothing to read and nothing's painted.
 */
export class Cells {
	readonly width: number
	readonly height: number
	readonly data: Uint8ClampedArray
	constructor(p: Pixels) {
		this.width = p.width
		this.height = p.height
		this.data = new Uint8ClampedArray(p.data)
	}
	copy() {
		return new Cells(this)
	}
	private at(x: number, y: number) {
		return x >= 0 && y >= 0 && x < this.width && y < this.height
			? (y * this.width + x) * 4
			: -1
	}
	/** The colour there, or nothing if it's clear. */
	get(x: number, y: number): Colour | undefined {
		const i = this.at(x, y)
		if (i < 0 || this.data[i + 3] < 128) return undefined
		return [this.data[i], this.data[i + 1], this.data[i + 2], 255]
	}
	set(x: number, y: number, c: Colour | string | undefined) {
		const i = this.at(x, y)
		if (i < 0) return
		const colour = typeof c === 'string' ? hex(c) : c
		if (!colour) {
			this.data.fill(0, i, i + 4)
			return
		}
		this.data.set(colour, i)
	}
	/** A rectangle of cells, `dx` across and `dy` down, leaving clear what it moved off. */
	move(x: number, y: number, w: number, h: number, dx: number, dy: number) {
		const was = this.copy()
		for (let j = 0; j < h; j++)
			for (let i = 0; i < w; i++) this.set(x + i, y + j, undefined)
		for (let j = 0; j < h; j++)
			for (let i = 0; i < w; i++) {
				const c = was.get(x + i, y + j)
				if (c) this.set(x + i + dx, y + j + dy, c)
			}
	}
	/** Every cell of colour `c`, as [x, y]. */
	find(c: Colour) {
		const out: [number, number][] = []
		for (let y = 0; y < this.height; y++)
			for (let x = 0; x < this.width; x++) {
				const at = this.get(x, y)
				if (at && same(at, c)) out.push([x, y])
			}
		return out
	}
	/** Each cell of colour `from` made `to`, within the rows `top` to `bottom`. */
	recolour(from: Colour, to: Colour, top = 0, bottom = this.height - 1) {
		for (const [x, y] of this.find(from))
			if (y >= top && y <= bottom) this.set(x, y, to)
	}
}

export const hex = (h: string): Colour => [
	Number.parseInt(h.slice(1, 3), 16),
	Number.parseInt(h.slice(3, 5), 16),
	Number.parseInt(h.slice(5, 7), 16),
	255,
]
const same = (a: Colour, b: Colour) =>
	a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
/** Lighter (`by` over 0) or darker (under), towards white or black. */
export const tone = (c: Colour, by: number): Colour => {
	const to = by > 0 ? 255 : 0
	const k = Math.abs(by)
	return [
		Math.round(c[0] + (to - c[0]) * k),
		Math.round(c[1] + (to - c[1]) * k),
		Math.round(c[2] + (to - c[2]) * k),
		255,
	]
}
const brightness = (c: Colour) => c[0] + c[1] + c[2]
/** Skin, or near enough: warm, red over green over blue. */
const skinish = (c: Colour | undefined) =>
	!!c && c[0] > 90 && c[0] >= c[1] && c[1] >= c[2]

// --- The club's template ----------------------------------------------------

/**
 * Where everything is on the members' template, 23 cells across and as tall
 * as they are (taller, with hair that stands up): counted up from their
 * feet, so the same whatever's on their heads. Custom runners, guests,
 * David and Mia are drawn on it too.
 */
const template = (c: Cells) => {
	const feet = c.height - 1
	return {
		/** Their shoes' row. */
		feet,
		/** Their legs: from under their shorts down to their shoes. */
		legsTop: feet - 7,
		/** Their shorts: five rows, over their legs. */
		shortsTop: feet - 12,
		shortsBottom: feet - 8,
		/** Their near leg, then their far one: two cells across each. */
		nearLeg: 7,
		farLeg: 12,
	}
}

/**
 * Shorts that read as shorts, not a block: a lit waistband along the top,
 * the far side in shadow, and the two legs apart for their last two rows,
 * the far one in shadow. Black ones made a dark grey, to show their shape.
 * The far leg's skin, and its shoe, in shadow too.
 */
export function tidyShorts(c: Cells) {
	const t = template(c)
	let cloth: Colour | undefined
	for (let x = 7; x <= 13 && !cloth; x++) cloth = c.get(x, t.shortsTop + 2)
	if (!cloth) return
	const base = brightness(cloth) < 60 ? hex('#262626') : cloth
	const lit = brightness(cloth) < 60 ? hex('#4a4a4a') : tone(base, 0.22)
	const shade = brightness(cloth) < 60 ? hex('#0b0b0b') : tone(base, -0.28)
	for (let y = t.shortsTop; y <= t.shortsBottom; y++)
		for (let x = 7; x <= 13; x++) {
			if (!c.get(x, y)) continue
			const far = x === 13 || (y >= t.shortsBottom - 1 && x >= 11)
			c.set(x, y, y === t.shortsTop ? lit : far ? shade : base)
		}
	// Apart at the bottom: a cell between the legs, clear.
	c.set(10, t.shortsBottom, undefined)
	c.set(10, t.shortsBottom - 1, undefined)
	// The far leg and shoe in shadow, behind the near one.
	for (let y = t.legsTop; y <= t.feet; y++)
		for (let x = t.farLeg - 1; x <= t.farLeg + 1; x++) {
			const at = c.get(x, y)
			if (at && x >= 11) c.set(x, y, tone(at, -0.18))
		}
}

/** Breathing out: everything over their shorts down a row, settling. */
export function settle(c: Cells) {
	const t = template(c)
	c.move(0, 0, c.width, t.shortsTop, 0, 1)
}

/**
 * Their eyes shut: each dark cell in their face, skin either side of it,
 * skin, the shade of the skin beside it.
 */
export function blink(c: Cells, top = 0, bottom = template(c).shortsTop - 8) {
	for (let y = top; y <= bottom; y++)
		for (let x = 1; x < c.width - 1; x++) {
			const at = c.get(x, y)
			if (!at || brightness(at) > 80) continue
			const left = c.get(x - 1, y)
			const right = c.get(x + 1, y)
			if (!skinish(left) && !skinish(right)) continue
			const skin = (skinish(left) ? left : right) as Colour
			c.set(x, y, tone(skin, -0.12))
		}
}

/** Their front foot's toe up off the ground, tapping: its front cell a row up. */
export function toeUp(c: Cells) {
	const { feet } = template(c)
	let x = 0
	while (x < c.width && !c.get(x, feet)) x++
	const shoe = c.get(x, feet)
	if (!shoe) return
	c.set(x, feet, undefined)
	c.set(x + 1, feet - 1, c.get(x + 1, feet - 1) ?? shoe)
	c.set(x, feet - 1, shoe)
}

/** Everyone on the template, unless they've their own: tidied, and breathing, blinking, a foot tapping. */
const TEMPLATE_FRAMES = [settle, (c: Cells) => blink(c), toeUp]
const [SETTLE, BLINK, TAP] = [1, 2, 3]

/**
 * A rest's shape, most of it stood still: a breath out, a blink, a few
 * taps of a foot, a double blink, with `fidget` (their own, if they've
 * one) somewhere in the middle. About ten seconds round.
 */
const timeline = (fidget: Timeline = []): Timeline => [
	[0, 22],
	[SETTLE, 7],
	[0, 16],
	[BLINK, 1],
	[0, 14],
	...fidget,
	[0, 12],
	[TAP, 2],
	[0, 2],
	[TAP, 2],
	[0, 2],
	[TAP, 2],
	[0, 16],
	[SETTLE, 7],
	[0, 10],
	[BLINK, 1],
	[0, 3],
	[BLINK, 1],
	[0, 14],
]

/** El Pingüino's colours, as `scripts/draw-el-pinguino.ts` draws him. */
const PINGU = {
	back: '#1d2530',
	lit: '#3a4656',
	pink: '#ff4fa0',
	ink: '#1d1d1d',
	orange: '#f29a2e',
	shade: '#c06a16',
	cape: '#d8343a',
}

/**
 * El Pingüino: a champion's flex now and then, his flipper out and then
 * bent up in a muscle, held; and a flick of his cape's hem.
 */
const EL_PINGUINO: RestRecipe = {
	frames: [
		// Breathing out: all of him over his legs, cape too, down a row.
		(c) => c.move(0, 0, c.width, 25, 0, 1),
		// His eye shut: a dark line inside its yellow ring.
		(c) => {
			for (const x of [6, 7, 8]) {
				c.set(x, 6, PINGU.pink)
				c.set(x, 7, PINGU.ink)
			}
		},
		// His front foot's toe up.
		(c) => {
			c.set(3, 28, undefined)
			c.set(4, 28, undefined)
			c.set(3, 27, PINGU.shade)
			c.set(3, 26, PINGU.orange)
		},
		// The flex, halfway: his flipper out in front of him, level.
		(c) => {
			for (let x = 6; x <= 10; x++) c.set(x, 14, PINGU.back)
			for (let x = 7; x <= 10; x++) c.set(x, 13, PINGU.lit)
		},
		// The flex: his flipper out and bent up, a muscle in it.
		(c) => {
			for (let x = 7; x <= 10; x++) c.set(x, 14, PINGU.back)
			for (let x = 8; x <= 10; x++) c.set(x, 13, PINGU.lit)
			for (let y = 10; y <= 13; y++) {
				c.set(6, y, PINGU.back)
				c.set(7, y, PINGU.lit)
			}
			c.set(8, 12, PINGU.lit)
		},
		// His cape's hem flicked out behind: its bottom three rows out a cell,
		// and over his belt, where it hangs from him, a cell wider to meet
		// them. His back and trunks, in column 15 there, stay where they are.
		(c) => {
			c.move(15, 22, 8, 3, 1, 0)
			c.move(16, 20, 7, 2, 1, 0)
			c.set(16, 20, PINGU.cape)
			c.set(16, 21, PINGU.cape)
		},
	],
	timeline: timeline([
		[4, 2],
		[5, 10],
		[4, 2],
		[0, 8],
		[6, 2],
		[0, 2],
		[6, 2],
	]),
}

/**
 * Puffy: his lookout now and then, the telescope brought up from under his
 * wing to his eye, looking out through it, and tipped up, looking further
 * off; then back under his wing. His frames are drawn by hand, in his
 * strip (`scripts/draw-puffy.ts`), not over his stand pose: here, only how
 * many there are, and his timeline. The first three after his stand are
 * the template's (a breath out, a blink, a toe up), so `timeline` fits.
 */
const PUFFY: RestRecipe = {
	frames: Array.from({ length: 6 }, () => () => {}),
	timeline: timeline([
		[4, 2],
		[5, 14],
		[6, 10],
		[5, 6],
		[4, 2],
	]),
}

/**
 * The Game Master: now and then a card out of her cloak in her glove, its
 * red back to you, turned over a while, the ace of spades, and turned back
 * and away. Her blink's the die's pips rolled over to a three. Her frames
 * are drawn by hand, in her strip (`scripts/draw-game-master.ts`), not over
 * her stand pose: here, only how many there are, and her timeline. The
 * first three after her stand are the template's (a breath out, a blink, a
 * toe up), so `timeline` fits.
 */
const GAME_MASTER: RestRecipe = {
	frames: Array.from({ length: 5 }, () => () => {}),
	timeline: timeline([
		[4, 6],
		[5, 14],
		[4, 4],
	]),
}

/**
 * Scoopy: idling, down a row on his suspension for his breath, his eye
 * shut for a blink, rolled forward a notch for his tap; and now and then
 * a fist up to polish his scoop, and a gleam on it. Drawn by hand, in his
 * strip (`scripts/draw-scoopy.ts`): here, only how many frames there are
 * and his timeline.
 */
const SCOOPY: RestRecipe = {
	frames: Array.from({ length: 5 }, () => () => {}),
	timeline: timeline([
		[4, 3],
		[5, 3],
		[4, 3],
		[5, 6],
	]),
}

/**
 * Stick Guy: a breath out, a nod for a blink (there's nothing in his head
 * to shut), a toe tapping; and now and then a scratch of his head. Drawn
 * by hand, in his strip (`scripts/draw-stick-guy.ts`): here, only how many
 * frames there are and his timeline.
 */
const STICK_GUY: RestRecipe = {
	frames: Array.from({ length: 5 }, () => () => {}),
	timeline: timeline([
		[4, 2],
		[5, 2],
		[4, 2],
		[5, 2],
		[4, 2],
	]),
}

/**
 * Everyone else's, drawn by hand in `scripts/draw-rests.ts` (their frames
 * are cells changed over their own stand pose, one character at a time, and
 * baked to their strip): a breath out (1), a blink (2), a toe tapping (3),
 * and two frames of something of their own (4, 5): the first its start and
 * end, the second its middle, held. Here, only how many there are, and
 * the timeline.
 */
const drawn = (
	fidget: Timeline = [
		[4, 3],
		[5, 10],
		[4, 3],
	],
): RestRecipe => ({
	frames: Array.from({ length: 5 }, () => () => {}),
	timeline: timeline(fidget),
})

// --- Everyone's own -----------------------------------------------------------

export const RESTS: Record<string, RestRecipe> = {
	/**
	 * Eline: her ponytail flicked out behind her, a toss of her head, and
	 * back down.
	 */
	eline: {
		base: tidyShorts,
		frames: [
			...TEMPLATE_FRAMES,
			(c) => {
				// The tail of her ponytail, out and up behind her.
				const hair = c.get(12, 2) as Colour
				for (const [x, y] of [
					[15, 4],
					[15, 5],
					[15, 6],
				])
					c.set(x, y, undefined)
				c.set(15, 3, hair)
				c.set(16, 3, hair)
				c.set(17, 4, hair)
			},
			(c) => {
				// Halfway back down.
				const hair = c.get(12, 2) as Colour
				for (const [x, y] of [
					[15, 5],
					[15, 6],
				])
					c.set(x, y, undefined)
				c.set(16, 4, hair)
				c.set(16, 5, hair)
			},
		],
		timeline: timeline([
			[4, 2],
			[5, 2],
			[0, 3],
			[4, 2],
			[5, 2],
		]),
	},
	/**
	 * Josh: a look back over his shoulder for the bus, his eye at the back
	 * of his head a while, then front again.
	 */
	josh: {
		base: tidyShorts,
		frames: [
			...TEMPLATE_FRAMES,
			(c) => {
				// His eye a cell back, the skin where it was.
				const eye = c.get(9, 5) as Colour
				c.set(9, 5, c.get(8, 5) as Colour)
				c.set(10, 5, eye)
			},
		],
		timeline: timeline([
			[4, 14],
			[0, 4],
			[4, 8],
		]),
	},
	/**
	 * The Yeti: a snowflake drifting down onto its nose, a blink at it, and
	 * gone. Its big front toes wiggle for its tap.
	 */
	'el-pinguino': EL_PINGUINO,
	adam: drawn(),
	alisa: drawn(),
	anna: drawn(),
	august: drawn(),
	claire: drawn(),
	keith: drawn([
		[4, 5],
		[5, 3],
		[0, 3],
		[4, 3],
		[5, 3],
		[4, 5],
	]),
	link: drawn(),
	lyra: drawn(),
	mikael: drawn([
		[4, 3],
		[5, 3],
		[4, 3],
		[5, 3],
		[4, 3],
	]),
	mike: drawn(),
	otherJosh: drawn([
		[4, 3],
		[5, 3],
		[4, 3],
		[5, 3],
		[4, 3],
	]),
	rick: drawn(),
	sophie: drawn([
		[4, 5],
		[5, 3],
		[0, 3],
		[4, 3],
		[5, 3],
		[4, 5],
	]),
	'banana-girl': drawn(),
	'bat-person': drawn(),
	'bonnie-bottle': drawn(),
	bushy: drawn(),
	captain: drawn(),
	coney: drawn(),
	'det-munch': drawn(),
	eddie: drawn(),
	'fish-beard': drawn(),
	'furby-queen': drawn(),
	hatchling: drawn(),
	'inca-kola': drawn(),
	'man-bear-pig': drawn(),
	'ms-crocodile': drawn(),
	panda: drawn(),
	skeleton: drawn(),
	'spirit-of-jazz': drawn(),
	'the-miner': drawn(),
	tina: drawn(),
	viking: drawn(),
	puffy: PUFFY,
	'game-master': GAME_MASTER,
	scoopy: SCOOPY,
	'stick-guy': STICK_GUY,
	yeti: {
		frames: [
			// Breathing out: its hump of shoulders and its head, down a row.
			(c) => c.move(0, 0, c.width, 8, 0, 1),
			// Its one eye shut: its face's blue.
			(c) => c.set(6, 3, c.get(7, 3)),
			// Its front toes up.
			(c) => {
				const foot = c.get(4, 28) as Colour
				c.set(4, 28, undefined)
				c.set(4, 27, foot)
			},
			// A snowflake, coming down in front of its face, three steps.
			(c) => c.set(3, 0, '#ffffff'),
			(c) => c.set(3, 1, '#ffffff'),
			(c) => c.set(4, 2, '#ffffff'),
			// On its nose: its eye shut at it.
			(c) => {
				c.set(4, 3, '#ffffff')
				c.set(6, 3, c.get(7, 3))
			},
		],
		timeline: timeline([
			[4, 5],
			[5, 5],
			[6, 5],
			[7, 8],
			[0, 2],
			[2, 1],
		]),
	},
}

/** Anyone on the template without their own: custom runners, guests. */
export const TEMPLATE_REST: RestRecipe = {
	base: tidyShorts,
	frames: TEMPLATE_FRAMES,
	timeline: timeline(),
}

/** How many frames a rest has: its base, and the rest. */
export const restLength = (recipe: RestRecipe) => recipe.frames.length + 1

/**
 * A rest's frames, side by side: its stand pose, tidied, then each of its
 * own frames over that.
 */
export function restStrip(stand: Pixels, recipe: RestRecipe): Pixels {
	const base = new Cells(stand)
	recipe.base?.(base)
	const frames = [
		base,
		...recipe.frames.map((draw) => {
			const c = base.copy()
			draw(c)
			return c
		}),
	]
	const width = stand.width * frames.length
	const data = new Uint8ClampedArray(width * stand.height * 4)
	frames.forEach((frame, n) => {
		for (let y = 0; y < stand.height; y++)
			data.set(
				frame.data.subarray(y * stand.width * 4, (y + 1) * stand.width * 4),
				(y * width + n * stand.width) * 4,
			)
	})
	return { width, height: stand.height, data }
}

/** Which frame shows on beat `beat` of a timeline, round and round. */
export function restFrameAt(line: Timeline, beat: number) {
	const total = line.reduce((sum, [, beats]) => sum + beats, 0)
	let at = ((beat % total) + total) % total
	for (const [frame, beats] of line) {
		if (at < beats) return frame
		at -= beats
	}
	return 0
}
