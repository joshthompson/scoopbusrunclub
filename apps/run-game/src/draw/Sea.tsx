import { For } from 'solid-js'
import { svgUrl } from '../courses/kit/pixelArt'
import { seeded } from '../courses/kit/seeded'
import {
	PATH_BACK,
	PATH_FRONT,
	VERGE,
	VIEW_HEIGHT,
	VIEW_WIDTH,
} from '../game/constants'
import type { View } from './Backdrop'

/**
 * A course's sea, out from the foot of its cliff: its water, the island out
 * in it, sand and a path over its top, and the surf where they meet. Drawn
 * in with the Ground, in its own coordinates (`from` its left edge, world
 * y), over the Ground's own layers, which run on over the island; and its
 * waves in front of everyone (`createSeaFront`), so what's in it is in it.
 */

const STEP = 4
/**
 * How far out from the island's shore its beach starts coming up out of
 * the sea: a long run, so it shelves in gently rather than as a ramp.
 */
const SHORE = 200
/** How high up the sand it's wet, over the sea's surface: damp sand between the dry and the foam. */
const WET = 12
/** How far down in front of the path its waves in front of everything start. */
export const FRONT_WAVES = PATH_FRONT - 4

/**
 * Columns `STEP` wide from `from` to `to` along, from `span`'s top to its
 * bottom in each, as one path, in the drawing's own x from `left`.
 */
function columns(
	left: number,
	from: number,
	to: number,
	span: (x: number) => [number, number] | undefined,
) {
	let d = ''
	for (let x = from; x < to; x += STEP) {
		const range = span(x + STEP / 2)
		if (!range || range[1] <= range[0]) continue
		const top = Math.round(range[0] / 2) * 2
		const bottom = Math.round(range[1] / 2) * 2
		d += ` M${x - left},${top} H${x - left + STEP} V${bottom} H${x - left} Z`
	}
	return d
}

/** The sea, and the island in it, with the Ground. */
export function SeaGround(props: { world: View; left: number; right: number }) {
	const { sea } = props.world.course
	const look = props.world.course.look?.sea
	if (!sea || !look) return null
	const { groundY } = props.world.terrain
	const { level } = sea
	const { left, right } = props
	/**
	 * How high the beach is coming up out of the sea, at `x` before the
	 * shore: flat out of the water, so it shelves in gently, and flat again
	 * into the island's top.
	 */
	const beach = (x: number) => {
		const t = Math.max(0, Math.min(1, (x - (sea.to - SHORE)) / SHORE))
		const top = groundY(sea.to + 1) - PATH_BACK - VERGE
		return level - (level - top) * t * t * (3 - 2 * t)
	}
	const island = (x: number) => x >= sea.to
	/** The sand's top at `x`: the island's, or the beach's, coming up out of the sea. */
	const sandTop = (x: number) =>
		island(x) ? groundY(x) - PATH_BACK - VERGE : beach(x)
	/** The path's top and bottom at `x`: on the beach's slope, as far under its top as on the island. */
	const path = (x: number): [number, number] => {
		const top = island(x) ? groundY(x) - PATH_BACK : beach(x) + VERGE
		return [
			top,
			island(x) ? groundY(x) + PATH_FRONT : top + PATH_BACK + PATH_FRONT,
		]
	}
	const parts = {
		// Out from the cliff, behind and in front of the line across it, the
		// crag in front of it; in front of the island, from its shore down.
		// Behind the island's beach too, the sand over it, so it runs up under
		// the beach's slope.
		water: columns(left, sea.from, right, () => [
			level - PATH_BACK - 4,
			VIEW_HEIGHT,
		]),
		// The beach, coming up out of the sea, and the island's sand.
		sand: columns(left, sea.to - SHORE, right, (x) => [sandTop(x), level + 2]),
		// The path, from where the beach comes up out of the sea, down its
		// slope with the sand and on into the water, thinning as it goes.
		path: columns(left, sea.to - SHORE, right, (x) => {
			const [top, bottom] = path(x)
			return [Math.min(level + 2, top), Math.min(level + 2, bottom)]
		}),
		edge: columns(left, sea.to - SHORE, right, (x) => {
			const [, bottom] = path(x)
			return [Math.min(level + 2, bottom), Math.min(level + 2, bottom + 2)]
		}),
		// Damp sand along the waterline, no higher than the sand itself
		// where the beach is only just out of the sea.
		wet: columns(left, sea.to - SHORE, right, (x) => [
			Math.max(level - WET, sandTop(x)),
			level + 2,
		]),
		// Surf at the cliff's foot, hugging its crags, and along the shore.
		foam: [
			cragSurf(
				props.world,
				left,
				level - PATH_BACK - 6,
				level + PATH_FRONT + 6,
			),
			columns(left, sea.to - SHORE, right, (x) =>
				Math.floor(x / STEP) % 5 ? [level + 1, level + 4] : [level, level + 5],
			),
		].join(''),
	}
	return (
		<>
			<defs>
				<SeaPattern id="sea-ripples" water={look.water} light={look.light} />
				<linearGradient id="sea-deep" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color={look.deep} stop-opacity="0" />
					<stop offset="1" stop-color={look.deep} stop-opacity="0.7" />
				</linearGradient>
				<CliffRock id="cliff-rock" />
				{/* Patches of shade, over the rock, on a beat of their own, so
				    the rock's doesn't show. */}
				<CliffMottle id="cliff-mottle" />
				{/* Darker, down the cliff, away from the light: from its top, and
				    on down, however far down the camera shows, without starting
				    over anywhere. */}
				<linearGradient
					id="cliff-shade"
					gradientUnits="userSpaceOnUse"
					x1="0"
					y1={props.world.terrain.groundY(sea.from - 1) + PATH_FRONT}
					x2="0"
					y2={VIEW_HEIGHT}
				>
					<stop offset="0" stop-color="#2a2118" stop-opacity="0" />
					<stop offset="1" stop-color="#2a2118" stop-opacity="0.4" />
				</linearGradient>
			</defs>
			<path d={parts.water} fill="url(#sea-ripples)" />
			<path d={parts.water} fill="url(#sea-deep)" />
			<Crag world={props.world} left={left} />
			<path d={parts.sand} fill={look.sand} />
			{/* Under the path, so it runs on down into the water over it. */}
			<path d={parts.wet} fill={look.wet} />
			<path d={parts.path} fill={look.path} />
			<path d={parts.edge} fill={look.wet} />
			<path d={parts.foam} fill={look.foam} />
		</>
	)
}

/**
 * How far out the cliff's face juts, `down` px below its top: not at all at
 * the top, where the path ends at its edge, and more and more, unevenly,
 * the further down, in crags and ledges, to its foot in the sea.
 */
function jut(down: number, drop: number) {
	const t = Math.max(0, Math.min(1, down / drop))
	const rough =
		Math.sin(down * 0.11) * 7 +
		Math.sin(down * 0.043 + 1.7) * 10 +
		Math.sin(down * 0.27) * 3
	return Math.max(
		0,
		Math.round((t ** 0.9 * 70 + rough * Math.min(1, t * 4)) / 4) * 4,
	)
}

/** How tall each crag down the cliff's face is. */
const CRAG_ROW = 8

/** How the cliff's face goes down, from its top to the sea's surface. */
function cragDrop(world: View) {
	const { sea } = world.course
	const top =
		Math.round(world.terrain.groundY((sea?.from ?? 0) - 1)) + PATH_FRONT
	return { top, drop: (sea?.level ?? top) + PATH_FRONT - top }
}

/**
 * How far out the cliff's face is at `y`, from its top's edge: a crag's,
 * row by row, down to the sea's surface, and its foot's under it.
 */
function cragOut(world: View, y: number) {
	const { top, drop } = cragDrop(world)
	const down = Math.floor((y - top) / CRAG_ROW) * CRAG_ROW
	const last = Math.floor((drop - 1) / CRAG_ROW) * CRAG_ROW
	return jut(Math.max(0, Math.min(down, last)), drop)
}

/**
 * The surf against the cliff, from `from` to `to` down: a few pixels of it
 * out from each crag, wherever its face is at that height.
 */
function cragSurf(world: View, left: number, from: number, to: number) {
	const sea = world.course.sea
	if (!sea) return ''
	let d = ''
	for (let y = Math.round(from / 2) * 2; y < to; y += 2) {
		const x = sea.from + cragOut(world, y) - left
		d += ` M${x},${y} H${x + 8} V${y + 2} H${x} Z`
	}
	return d
}

/**
 * The cliff's edge, side on: its face jutting out unevenly further down, in
 * crags, each ledge's top catching the light, its outer edge in shadow;
 * grass hanging over its top, and darker, all down it, the lower it goes.
 */
function Crag(props: { world: View; left: number }) {
	const { sea } = props.world.course
	if (!sea) return null
	const x0 = sea.from - props.left
	const { top, drop } = cragDrop(props.world)
	const ROW = CRAG_ROW
	let face = ''
	let shadow = ''
	let lit = ''
	let last = 0
	for (let down = 0; down < drop; down += ROW) {
		const out = jut(down, drop)
		const y = top + down
		if (out > 0) {
			face += ` M${x0},${y} H${x0 + out} V${y + ROW} H${x0} Z`
			shadow += ` M${x0 + out - 8},${y} H${x0 + out} V${y + ROW} H${x0 + out - 8} Z`
		}
		// A ledge, where it juts further out than above: its top in the light.
		if (out > last)
			lit += ` M${x0 + last},${y} H${x0 + out} V${y + 4} H${x0 + last} Z`
		last = out
	}
	// And on down under the sea, at its foot, as far as the camera looks.
	const under = top + Math.ceil(drop / ROW) * ROW
	face += ` M${x0},${under} H${x0 + last} V${VIEW_HEIGHT} H${x0} Z`
	shadow += ` M${x0 + last - 8},${under} H${x0 + last} V${VIEW_HEIGHT} H${x0 + last - 8} Z`
	// The face behind the field's path, the field's own rock: shaded down it
	// too, right to the bottom of it, past where the sea's in front of it.
	const shade = `M${x0 - 4000},${top + 12} H${x0} V${VIEW_HEIGHT} H${x0 - 4000} Z ${face}`
	// Grass and earth hanging over its top edge, and crumbling off it.
	const lip = [
		[0, -2, 6, 4, '#4e9a36'],
		[0, 2, 4, 6, '#7a5a35'],
		[-14, 12, 10, 4, '#7a5a35'],
		[2, 8, 2, 4, '#4e9a36'],
	] as const
	return (
		<>
			<path d={face} fill="url(#cliff-rock)" />
			<path d={shade} fill="url(#cliff-mottle)" />
			<path d={shade} fill="url(#cliff-shade)" />
			<path d={shadow} fill="rgba(30, 22, 14, 0.45)" />
			<path d={lit} fill="#cfc1a6" />
			<For each={lip}>
				{([dx, dy, w, h, fill]) => (
					<rect x={x0 + dx} y={top + dy} width={w} height={h} fill={fill} />
				)}
			</For>
		</>
	)
}

/**
 * The cliff's rock's pixels: this big, and how many to a tile, across and
 * down. Big, so zoomed out to the whole cliff, it doesn't show as tiles.
 */
const ROCK_CELL = 4
const ROCK_ACROSS = 60
const ROCK_DOWN = 45
const ROCK_SHADES = ['#867560', '#9a896f', '#ab9a7f', '#bcab8f']
const ROCK_DARK = '#5f5141'
const ROCK_LIT = '#d2c4a8'

/**
 * How light the rock is at each cell, 0 to 1: random lumps of it, lighter
 * and darker, smoothed into one another, wrapping round a tile's edges so
 * the tiles meet unseen, and nothing lined up.
 */
const ROCK_LIGHT = (() => {
	const random = seeded(2024)
	let grid = Array.from({ length: ROCK_DOWN }, () =>
		Array.from({ length: ROCK_ACROSS }, () => random()),
	)
	const at = (i: number, j: number) =>
		grid[(j + ROCK_DOWN) % ROCK_DOWN][(i + ROCK_ACROSS) % ROCK_ACROSS]
	for (let pass = 0; pass < 2; pass++)
		grid = grid.map((row, j) =>
			row.map((_, i) => {
				let sum = 0
				for (let dj = -1; dj <= 1; dj++)
					for (let di = -1; di <= 1; di++) sum += at(i + di, j + dj)
				return sum / 9
			}),
		)
	const all = grid.flat()
	const lo = Math.min(...all)
	const hi = Math.max(...all)
	return grid.map((row) => row.map((v) => (v - lo) / (hi - lo)))
})()
const rockLight = (i: number, j: number) =>
	ROCK_LIGHT[(j + ROCK_DOWN) % ROCK_DOWN][(i + ROCK_ACROSS) % ROCK_ACROSS]

/**
 * The rock's tile, as a path for each colour, painted in order, so it's a
 * handful of shapes, not thousands of cells.
 */
const ROCK_TILE = (() => {
	const paths = new Map<string, string>()
	const cell = (i: number, j: number, fill: string) => {
		const x = ((i + ROCK_ACROSS) % ROCK_ACROSS) * ROCK_CELL
		const y = ((j + ROCK_DOWN) % ROCK_DOWN) * ROCK_CELL
		paths.set(
			fill,
			`${paths.get(fill) ?? ''}M${x},${y}h${ROCK_CELL}v${ROCK_CELL}h${-ROCK_CELL}z`,
		)
	}
	for (const fill of [...ROCK_SHADES, ROCK_LIT, ROCK_DARK]) paths.set(fill, '')
	for (let j = 0; j < ROCK_DOWN; j++)
		for (let i = 0; i < ROCK_ACROSS; i++) {
			const shade = Math.min(
				ROCK_SHADES.length - 1,
				Math.floor(rockLight(i, j) * ROCK_SHADES.length),
			)
			cell(i, j, ROCK_SHADES[shade])
		}
	// The light catching the tops of its lumps: a lighter cell over a darker.
	for (let j = 0; j < ROCK_DOWN; j++)
		for (let i = 0; i < ROCK_ACROSS; i++)
			if (rockLight(i, j) > 0.78 && rockLight(i, j + 1) < 0.62)
				cell(i, j, ROCK_LIT)
	// Cracks, stepping down through it, here and there.
	const random = seeded(808)
	for (let c = 0; c < 14; c++) {
		const i = Math.floor(random() * ROCK_ACROSS)
		const j = Math.floor(random() * ROCK_DOWN)
		const steps = 3 + Math.floor(random() * 3)
		const lean = random() < 0.5 ? 1 : -1
		for (let k = 0; k < steps; k++)
			cell(i + lean * Math.floor(k / 2), j + k, ROCK_DARK)
	}
	return [...paths].filter(([, d]) => d)
})()

/**
 * Rock, in pixels: lumps of it lighter and darker, the light catching their
 * tops, and cracks stepping down through it. No layers across it: lined
 * up, tile after tile, they look like bricks.
 */
function CliffRock(props: { id: string }) {
	return (
		<pattern
			id={props.id}
			patternUnits="userSpaceOnUse"
			width={ROCK_ACROSS * ROCK_CELL}
			height={ROCK_DOWN * ROCK_CELL}
		>
			<For each={ROCK_TILE}>{([fill, d]) => <path d={d} fill={fill} />}</For>
		</pattern>
	)
}

/**
 * Blocks of shade, in the rock's own pixels, on a beat of their own, so
 * the rock's doesn't show; and big, so neither does its own.
 */
const MOTTLE_WIDTH = 148 * 3
const MOTTLE_HEIGHT = 108 * 3
function CliffMottle(props: { id: string }) {
	const random = seeded(311)
	const blocks = Array.from({ length: 70 }, () => ({
		x: Math.floor((random() * (MOTTLE_WIDTH - 24)) / ROCK_CELL) * ROCK_CELL,
		y: Math.floor((random() * (MOTTLE_HEIGHT - 12)) / ROCK_CELL) * ROCK_CELL,
		w: (2 + Math.floor(random() * 5)) * ROCK_CELL,
		h: (1 + Math.floor(random() * 3)) * ROCK_CELL,
		fill: random() < 0.6 ? 'rgba(40,30,20,0.16)' : 'rgba(255,245,225,0.12)',
	}))
	return (
		<pattern
			id={props.id}
			patternUnits="userSpaceOnUse"
			width={MOTTLE_WIDTH}
			height={MOTTLE_HEIGHT}
		>
			<For each={blocks}>
				{(b) => <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={b.fill} />}
			</For>
		</pattern>
	)
}

/** Ripples on the water, light and dark. */
function SeaPattern(props: { id: string; water: string; light: string }) {
	return (
		<pattern id={props.id} patternUnits="userSpaceOnUse" width={64} height={18}>
			<rect width={64} height={18} fill={props.water} />
			<rect x={4} y={3} width={14} height={2} fill={props.light} />
			<rect x={34} y={9} width={10} height={2} fill={props.light} />
			<rect x={22} y={14} width={18} height={2} fill="rgba(0,20,40,0.2)" />
			<rect x={50} y={5} width={8} height={2} fill="rgba(0,20,40,0.15)" />
		</pattern>
	)
}

/**
 * Streaks of wind across the sky, where the headwind blows (see `windAt`):
 * more of them, and plainer, the higher up, where it's strongest. Across
 * the screen, wherever the camera is, and as wide as it gets zoomed out.
 */
export const WIND = (() => {
	const random = seeded(77)
	return Array.from({ length: 26 }, () => {
		const up = Math.sqrt(random())
		return {
			x: Math.round(random() * VIEW_WIDTH * 1.5),
			height: Math.round(260 + up * 360),
			width: Math.round(30 + random() * 60),
			opacity: (0.15 + up * 0.45).toFixed(2),
			seconds: (0.5 + random() * 0.4).toFixed(2),
			delay: (-random()).toFixed(2),
		}
	})
})()

/** A tile of the waves' crests: this wide and tall, and how far into it the water's up to. */
export const CREST_WIDTH = 64
export const CREST_HEIGHT = 16
export const CREST_SINK = 6

/**
 * The waves' crests, in pixels: rolling up and down along, foam along their
 * tops, the light under it, and the water on down to the tile's foot.
 */
export const crests = (look: {
	water: string
	light: string
	foam: string
}) => {
	const cells: string[] = []
	for (let x = 0; x < CREST_WIDTH; x += 4) {
		const wave = Math.sin((x / CREST_WIDTH) * Math.PI * 2)
		const top = 6 + Math.round(wave * 2) * 2
		cells.push(
			`<rect x="${x}" y="${top + 2}" width="4" height="${CREST_HEIGHT - top - 2}" fill="${look.water}"/>`,
		)
		// Foam on the crest's front, where it's breaking; the light under it.
		if (wave < 0.4)
			cells.push(
				`<rect x="${x}" y="${top}" width="4" height="2" fill="${look.foam}"/>`,
			)
		else
			cells.push(
				`<rect x="${x}" y="${top}" width="4" height="2" fill="${look.water}"/>`,
			)
		if (wave > -0.6 && wave < 0.6)
			cells.push(
				`<rect x="${x}" y="${top + 4}" width="4" height="2" fill="${look.light}"/>`,
			)
	}
	return svgUrl(CREST_WIDTH, CREST_HEIGHT, cells.join(''))
}
