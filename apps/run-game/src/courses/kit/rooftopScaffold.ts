import { type PixelRect, pixelArt } from './pixelArt'

/**
 * Scaffolding up the side of a high wall on City Rooftop: a plank to stand
 * on, in the course's Platform colours, on a steel frame of two poles and
 * cross-braces going all the way down to the roof. Open between them, so
 * what's behind (a Steam Vent, the city) shows through. Drawn at scale 2.
 */

/** How wide it is, in cells: a plank's 96 px. */
const WIDTH = 48
/** How deep its plank is, in cells: the course's Platforms' 16 px. */
const PLANK = 8
/** A pole's width, and how far apart the braces cross, down it. */
const POLE = 3
const BRACE_EVERY = 24

/** The plank, as the course's Platforms are: a lit top, a striped face, a dark underside. */
const PLANK_TOP = '#f0b52a'
const PLANK_FACE = '#d69a1c'
const PLANK_STRIPE = '#7a5410'
const PLANK_EDGE = '#4a3208'
/** The steel, as the washing line's poles: a lit edge, and the braces in shade, further back. */
const STEEL = '#4a4e58'
const STEEL_LIT = '#6a6e78'
const BRACE = '#3a3e48'

const frames = new Map<number, string>()

/** A plank on a steel frame, `cells` tall: one picture for each height, kept. */
export function scaffoldFrame(cells: number) {
	const kept = frames.get(cells)
	if (kept) return kept
	const rects: PixelRect[] = []
	const inner = WIDTH - POLE * 2
	// The braces first, behind the poles: a diagonal one way, then the other,
	// in each bay, stepped a cell at a time.
	for (let bay = PLANK; bay < cells; bay += BRACE_EVERY) {
		const rows = Math.min(BRACE_EVERY, cells - bay)
		const leftToRight = ((bay - PLANK) / BRACE_EVERY) % 2 === 0
		for (let r = 0; r < rows; r += 1) {
			const along = Math.floor((r * inner) / BRACE_EVERY)
			const x = leftToRight ? POLE + along : WIDTH - POLE - along - 2
			rects.push([x, bay + r, 2, 1, BRACE])
		}
		// A rail across, under each bay's top.
		rects.push([POLE, bay, inner, 1, BRACE])
	}
	// The two poles, down to the roof, lit along their left.
	for (const x of [0, WIDTH - POLE]) {
		rects.push([x, PLANK, POLE, cells - PLANK, STEEL])
		rects.push([x, PLANK, 1, cells - PLANK, STEEL_LIT])
	}
	// The plank over them: its lit top, its striped face, its dark underside.
	rects.push([0, 0, WIDTH, PLANK, PLANK_FACE])
	// Its stripes slanting, as the Platforms' do.
	for (let y = 2; y < PLANK - 1; y++)
		for (let x = (PLANK - y) % 5; x < WIDTH; x += 5)
			rects.push([x, y, 1, 1, PLANK_STRIPE])
	rects.push([0, 0, WIDTH, 2, PLANK_TOP])
	rects.push([0, PLANK - 1, WIDTH, 1, PLANK_EDGE])
	const art = pixelArt(WIDTH, cells, rects)
	frames.set(cells, art)
	return art
}
