/**
 * Makes the people in Kristineberg's crowd at the finish who get up
 * (see `src/draw/Stadium.tsx`): `src/assets/stadium/cheers.png`, a strip
 * of them, each one's bit of `grandstand.png` with them in it cheering,
 * and `src/draw/stadiumCheers.ts`, where each goes in the stand and where
 * it is in the strip. Most put their arms up; a few wave a flag, and a few
 * who already have their arms up hold a scarf up between them. The stand
 * shows each over itself on its own time, so they're never all up at once.
 *
 * Everyone in the stand is the same shape: a row of hair, a head 3 across,
 * and a shirt 5 across, a row of them every 8 px down. Their arms, up,
 * are a sleeve a pixel wide either side of their head, a hand on top.
 *
 * Usage: pnpm --filter @scoopbus/run-game make-crowd
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'

const src = path.resolve(import.meta.dirname, '../src')
const stand = PNG.sync.read(
	readFileSync(path.join(src, 'assets/stadium/grandstand.png')),
)

/** The top of each row's shirts, down from the stand's top. */
const ROWS = [119, 127, 135, 143, 151, 159]
/** How many get up: arms, flags, scarves. */
const COUNTS = { arms: 44, flag: 12, scarf: 14 }
/**
 * How far along the stand they're picked from: its near end, the part in
 * view at the finish (about 320 px, more on a wider screen); the rest is
 * off past the screen's right edge.
 */
const IN_VIEW = 480
/** Room between one and the next, so two never cover each other. */
const GAP = 2

/** The benches themselves, the pillars and stairs through them, and the wall behind. */
const BENCH = new Set(['#a0683a', '#4f2f17'])
const NOT_PEOPLE = new Set([
	...BENCH,
	'#4f7590',
	'#3a586d',
	'#c9cdd0',
	'#9aa1a6',
	'#e8e7e2',
	'',
])

/** Scarves, held up: two colours, striped. */
const SCARVES: [string, string][] = [
	['#3a6fd8', '#f0c419'],
	['#1c1410', '#f0c419'],
	['#2f9e5a', '#f4f1ea'],
	['#d8443a', '#f4f1ea'],
]
const POLE = '#3a2616'
/** Flags, 5 by 3: Sweden's, and one red and white. */
const FLAGS = [
	['BYBBB', 'YYYYY', 'BYBBB'],
	['RRRRR', 'WWWWW', 'RRRRR'],
]
const FLAG_COLOURS: Record<string, string> = {
	B: '#3a6fd8',
	Y: '#f0c419',
	R: '#d8443a',
	W: '#f4f1ea',
}

/** What's in the stand at `x`, `y` down from its top. */
const was = (x: number, y: number) => {
	if (x < 0 || x >= stand.width || y < 0 || y >= stand.height) return ''
	const i = (y * stand.width + x) * 4
	const d = stand.data
	if (d[i + 3] === 0) return ''
	return `#${[d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/** The same every time it's made. */
let seed = 11
const random = () => {
	seed = (seed * 16807) % 2147483647
	return seed / 2147483647
}

/** Everyone sat in the stand: where their shirt's top left is, its colour, their skin's. */
interface Person {
	x: number
	y: number
	shirt: string
	skin: string
	armsUp: boolean
}
const people: Person[] = []
for (const y of ROWS)
	for (let x = 0; x + 5 <= stand.width; ) {
		const shirt = was(x, y)
		const isShirt =
			!NOT_PEOPLE.has(shirt) &&
			[0, 1, 2, 3, 4].every(
				(i) => was(x + i, y) === shirt && was(x + i, y + 1) === shirt,
			) &&
			was(x + 1, y - 1) !== shirt
		if (!isShirt) {
			x++
			continue
		}
		const sleeve = (side: number) =>
			was(side, y - 3) === shirt && was(side, y - 4) === shirt
		people.push({
			x,
			y,
			shirt,
			skin: was(x + 2, y - 2),
			armsUp: sleeve(x - 1) && sleeve(x + 5),
		})
		x += 5
	}

/** A box in the stand, and the pixels to paint in it. */
interface Cheer {
	x: number
	y: number
	width: number
	height: number
	pixels: [number, number, string][]
}

/** Over the benches, not a pillar or the stairs: room for an arm. */
const free = (x: number, y: number) => BENCH.has(was(x, y))
const roomFor = (x: number, p: Person) => free(x, p.y - 2) && free(x, p.y - 3)
const arm = (x: number, p: Person): Cheer['pixels'] => [
	[x, p.y - 6, p.skin],
	...[5, 4, 3, 2].map((up): [number, number, string] => [x, p.y - up, p.shirt]),
]
/** Each kind's cheer for `p`, if there's room for it. */
const KINDS: Record<keyof typeof COUNTS, (p: Person) => Cheer | undefined> = {
	arms: (p) =>
		!p.armsUp && roomFor(p.x - 1, p) && roomFor(p.x + 5, p)
			? {
					x: p.x - 1,
					y: p.y - 6,
					width: 7,
					height: 5,
					pixels: [...arm(p.x - 1, p), ...arm(p.x + 5, p)],
				}
			: undefined,
	flag: (p) => {
		if (p.armsUp || !roomFor(p.x + 5, p) || p.y - 11 < 112) return undefined
		const flag = FLAGS[Math.floor(random() * FLAGS.length)]
		return {
			x: p.x + 5,
			y: p.y - 11,
			width: 6,
			height: 10,
			pixels: [
				...arm(p.x + 5, p),
				...[11, 10, 9, 8, 7].map((up): [number, number, string] => [
					p.x + 5,
					p.y - up,
					POLE,
				]),
				...flag.flatMap((row, j) =>
					[...row].map((c, i): [number, number, string] => [
						p.x + 6 + i,
						p.y - 11 + j,
						FLAG_COLOURS[c],
					]),
				),
			],
		}
	},
	scarf: (p) => {
		if (!p.armsUp) return undefined
		const [a, b] = SCARVES[Math.floor(random() * SCARVES.length)]
		return {
			x: p.x,
			y: p.y - 6,
			width: 5,
			height: 1,
			pixels: [0, 1, 2, 3, 4].map((i): [number, number, string] => [
				p.x + i,
				p.y - 6,
				i % 2 ? b : a,
			]),
		}
	},
}

/** Spread along the stand: taken in a shuffled order, none touching another. */
const shuffled = people
	.filter((p) => p.x + 10 < IN_VIEW)
	.map((p) => ({ p, order: random() }))
	.sort((a, b) => a.order - b.order)
	.map(({ p }) => p)
const cheers: Cheer[] = []
const clear = (c: Cheer) =>
	cheers.every(
		(o) =>
			c.x + c.width + GAP <= o.x ||
			o.x + o.width + GAP <= c.x ||
			c.y + c.height + GAP <= o.y ||
			o.y + o.height + GAP <= c.y,
	)
const kinds = Object.keys(COUNTS) as (keyof typeof COUNTS)[]
const made = { arms: 0, flag: 0, scarf: 0 }
for (const kind of kinds) {
	let left = COUNTS[kind]
	for (const p of shuffled) {
		if (left === 0) break
		const cheer = KINDS[kind](p)
		if (cheer && clear(cheer)) {
			cheers.push(cheer)
			made[kind]++
			left--
		}
	}
}
cheers.sort((a, b) => a.x - b.x || a.y - b.y)

// The strip: each one's box of the stand, side by side, with them up in it.
const strip = new PNG({
	width: cheers.reduce((w, c) => w + c.width, 0),
	height: Math.max(...cheers.map((c) => c.height)),
})
let into = 0
const placed = cheers.map((c) => {
	const set = (x: number, y: number, colour: string) => {
		const i = ((y - c.y) * strip.width + into + x - c.x) * 4
		strip.data[i] = Number.parseInt(colour.slice(1, 3), 16)
		strip.data[i + 1] = Number.parseInt(colour.slice(3, 5), 16)
		strip.data[i + 2] = Number.parseInt(colour.slice(5, 7), 16)
		strip.data[i + 3] = 255
	}
	for (let y = c.y; y < c.y + c.height; y++)
		for (let x = c.x; x < c.x + c.width; x++) {
			const colour = was(x, y)
			if (colour) set(x, y, colour)
		}
	for (const [x, y, colour] of c.pixels) set(x, y, colour)
	const at = into
	into += c.width
	return `\t[${c.x}, ${c.y}, ${c.width}, ${c.height}, ${at}],`
})

writeFileSync(
	path.join(src, 'assets/stadium/cheers.png'),
	PNG.sync.write(strip),
)
writeFileSync(
	path.join(src, 'draw/stadiumCheers.ts'),
	`/**
 * The people in Kristineberg's crowd at the finish who get up, made by
 * \`scripts/make-crowd.ts\` with \`cheers.png\`: each one's box in the
 * grandstand, \`[x, y, width, height]\` down from its top left, and where
 * along the strip it is.
 */
export const STAND_CHEERS: [number, number, number, number, number][] = [
${placed.join('\n')}
]
`,
)
console.log(
	`${people.length} people, ${cheers.length} who get up: ${kinds.map((k) => `${made[k]} ${k}`).join(', ')}`,
)
