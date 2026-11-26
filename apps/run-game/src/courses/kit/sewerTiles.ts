import type { CaveTiles } from '../types'
import { type PixelRect, pixelCircle, rectsMarkup, svgUrl } from './pixelArt'

/**
 * The Sewers' brick, as Cave tiles (see `CaveTiles`), each lined up with
 * the world from its top left, so what's in it is always at the same
 * height: its bricks over the sewer, the street's sewer main and cables
 * running on through them; its back wall, pipes running along
 * it high up, a vent, damp streaks and a lamp; and its front, the slab
 * under the street, a sewer main and a cable run buried in it, the street's
 * drain down into the main, and an old culvert, bricked up.
 *
 * Every tile is whole bricks (32 by 20, as the Ground's `BrickPattern`
 * lays them), so they line up with the bricks drawn elsewhere: the hole
 * the bus bores, the proper sewers under the channels.
 */

/** The sewer's bricks, their mortar, and the light catching their top edges. */
export const BRICK = '#7a4a36'
export const MORTAR = '#3b2a22'
export const BRICK_LIT = '#93604a'
/** Its back wall: the same brick, in shadow. */
export const WALL = '#4a2c20'

/** Iron pipes: their body, lit along the top, shadowed under, and their flanges. */
const PIPE = '#3e4246'
const PIPE_LIT = '#5a5e62'
const PIPE_SHADE = '#2c2f32'
const FLANGE = '#33373a'
/** Damp down the bricks, and moss where it gathers. */
const DAMP = 'rgba(30, 36, 18, 0.28)'
const MOSS = 'rgba(78, 106, 36, 0.7)'
const MOSS_LIT = 'rgba(122, 154, 58, 0.6)'

/**
 * Bricks, laid in courses, each half a brick along from the last: as the
 * Ground's `BrickPattern` lays them, `id` a pattern for the tile to fill with.
 */
function bricks(id: string, brick: string, mortar: string, lit: string) {
	const rects: PixelRect[] = [
		[0, 0, 32, 20, brick],
		[0, 0, 32, 20, mortar],
		[0, 0, 14, 8, brick],
		[16, 0, 14, 8, brick],
		[-8, 10, 14, 8, brick],
		[8, 10, 14, 8, brick],
		[24, 10, 14, 8, brick],
		[0, 0, 14, 2, lit],
		[16, 0, 14, 2, lit],
		[8, 10, 14, 2, lit],
		[24, 10, 8, 2, lit],
		[0, 10, 6, 2, lit],
	]
	return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="32" height="20">${rectsMarkup(rects)}</pattern>`
}

/** A tile `width` by `height`, bricks all over, and `over` drawn on them. */
function brickTile(
	width: number,
	height: number,
	brick: [brick: string, mortar: string, lit: string],
	over: string,
) {
	return svgUrl(
		width,
		height,
		`<defs>${bricks('b', ...brick)}</defs><rect width="${width}" height="${height}" fill="url(#b)"/>${over}`,
	)
}

/** An iron pipe, `thick` deep, along from `x` to `x + w` at `y`: lit along its top, shadowed under. */
const pipe = (x: number, y: number, w: number, thick: number): PixelRect[] => [
	[x, y, w, thick, PIPE],
	[x, y, w, 2, PIPE_LIT],
	[x, y + thick - 2, w, 2, PIPE_SHADE],
]

/** A flange round a pipe at `x`, `y` its top and `thick` deep: a collar of iron, lit on top. */
const flange = (x: number, y: number, thick: number): PixelRect[] => [
	[x, y - 2, 4, thick + 4, FLANGE],
	[x, y - 2, 4, 2, PIPE_LIT],
]

/**
 * An arch, `r` round its top, its middle `cx` and its top `top`, its sides
 * going on down `legs` px: a row of cells at a time, so a see-through fill
 * is laid once.
 */
function arch(
	cx: number,
	top: number,
	r: number,
	legs: number,
	fill: string,
): PixelRect[] {
	const rows: PixelRect[] = []
	for (let y = top; y < top + r + legs; y += 2) {
		const up = top + r - (y + 1)
		const half =
			up > 0 ? Math.round(Math.sqrt(Math.max(0, r * r - up * up)) / 2) * 2 : r
		if (half) rows.push([cx - half, y, half * 2, 2, fill])
	}
	return rows
}

/** A damp streak down from `x`, `y`, `long` px, a tuft of moss at its foot. */
const damp = (x: number, y: number, long: number): PixelRect[] => [
	[x, y, 6, long, DAMP],
	[x + 2, y + long - 20, 2, 16, DAMP],
	[x - 2, y + long, 10, 4, MOSS],
	[x, y + long - 2, 4, 2, MOSS_LIT],
	[x - 4, y + long + 4, 14, 2, 'rgba(78, 106, 36, 0.45)'],
]

/**
 * The back wall, 768 by 800, its `y` the world's: high up, where only a
 * cavern or a hall reaches, a cable run, and a pair of pipes all along it,
 * a flange every 48 px and a bracket every 192; an arched vent, a valve on
 * a pipe dropping down from them, a caged lamp, glowing; and damp streaks
 * down from the pipes, moss at their feet. All in the wall's own shadow,
 * so it stays behind whatever's in front.
 */
function wallTile() {
	const width = 768
	const height = 800
	const rects: PixelRect[] = []
	// A cable run, up near the roof, clipped to the bricks.
	rects.push([0, 36, width, 2, '#262626'], [0, 40, width, 2, '#33261e'])
	for (let x = 20; x < width; x += 96) rects.push([x, 34, 2, 10, PIPE_SHADE])
	// The pipes: a big one, and a smaller under it.
	rects.push(...pipe(0, 96, width, 12), ...pipe(0, 116, width, 8))
	for (let x = 24; x < width; x += 48)
		rects.push(...flange(x, 96, 12), ...flange(x + 24, 116, 8))
	// Brackets, holding them to the wall.
	for (let x = 84; x < width; x += 192)
		rects.push([x, 124, 4, 10, PIPE_SHADE], [x - 4, 132, 12, 2, PIPE_SHADE])
	// Damp, down from the pipes.
	rects.push(
		...damp(40, 126, 84),
		...damp(318, 126, 60),
		...damp(612, 134, 104),
	)
	// A pipe dropping down from the big one, a valve wheel on it, into the wall.
	rects.push(
		[684, 108, 8, 124, PIPE],
		[684, 108, 2, 124, PIPE_LIT],
		[690, 108, 2, 124, PIPE_SHADE],
		[680, 226, 16, 8, FLANGE],
		[680, 226, 16, 2, PIPE_LIT],
		// The wheel, rusted red, and its spindle.
		[676, 170, 24, 2, '#6b2e22'],
		[676, 180, 24, 2, '#6b2e22'],
		[676, 170, 2, 12, '#6b2e22'],
		[698, 170, 2, 12, '#6b2e22'],
		[686, 172, 4, 8, '#8a3a2a'],
	)
	// A vent, arched, dark inside, its bars across.
	const vent = { x: 136, y: 164, w: 32, h: 38 }
	const ventArch = (inset: number, fill: string) =>
		arch(
			vent.x + vent.w / 2,
			vent.y + inset,
			vent.w / 2 - inset,
			vent.h - vent.w / 2 - inset,
			fill,
		)
	const ventBars: PixelRect[] = [
		[vent.x + 8, vent.y + 6, 2, vent.h - 8, '#2a2d30'],
		[vent.x + 15, vent.y + 4, 2, vent.h - 6, '#2a2d30'],
		[vent.x + 22, vent.y + 6, 2, vent.h - 8, '#2a2d30'],
		// A sill under it, and a stain down from it.
		[vent.x - 2, vent.y + vent.h, vent.w + 4, 2, PIPE_SHADE],
		[vent.x + 10, vent.y + vent.h + 2, 10, 30, DAMP],
	]
	// A lamp, caged, on a bracket: a glow round it, the lamp, and its cage.
	const lamp = { x: 450, y: 196 }
	const glow = [64, 46, 28]
		.map((r) =>
			pixelCircle(lamp.x + 8, lamp.y + 10, r, 'rgba(255, 215, 106, 0.035)'),
		)
		.join('')
	const lampRects: PixelRect[] = [
		// Its bracket, out from the wall.
		[lamp.x + 6, lamp.y - 8, 4, 8, PIPE_SHADE],
		[lamp.x + 2, lamp.y - 2, 12, 2, PIPE_SHADE],
		// Its glass, lit, brightest in the middle; its cage across it.
		[lamp.x, lamp.y, 16, 20, PIPE_SHADE],
		[lamp.x + 2, lamp.y + 2, 12, 16, '#ffcf6a'],
		[lamp.x + 4, lamp.y + 6, 8, 8, '#fff1b0'],
		[lamp.x + 2, lamp.y + 8, 12, 2, PIPE_SHADE],
		[lamp.x + 6, lamp.y + 2, 4, 16, 'rgba(44, 47, 50, 0.5)'],
		[lamp.x + 2, lamp.y + 18, 12, 2, PIPE],
	]
	return brickTile(
		width,
		height,
		[WALL, 'rgba(0,0,0,0.4)', 'rgba(255,255,255,0.06)'],
		[
			rectsMarkup(rects),
			rectsMarkup([...ventArch(0, PIPE_LIT), ...ventArch(2, '#0e0a08')]),
			rectsMarkup(ventBars),
			glow,
			rectsMarkup(lampRects),
		].join(''),
	)
}

/**
 * The slab under the street, 768 by 1000, its `y` the world's: a sewer
 * main buried 60 px down, a flange every 96 px; a cable bundle under it,
 * clipped; the street's drain, a pipe down into the main; and lower down,
 * an old culvert, bricked up. Under the sewer's floor, plain brick.
 * Without the `culvert`, the crust over the sewer: the main and the
 * cables running on over it, past the manhole, where a cavern's roof,
 * sloping up, could cut through a culvert.
 */
function frontTile(culvert: boolean) {
	const width = 768
	const height = 1000
	/** The world's `y`, up over the street, in the tile. */
	const y = (world: number) => world + height
	/** The street's slab, from under its kerb. */
	const slab = y(-188)
	const main = slab + 60
	const cable = slab + 90
	const rects: PixelRect[] = [...pipe(0, main, width, 12)]
	for (let x = 40; x < width; x += 96) rects.push(...flange(x, main, 12))
	// The cables: black, red and blue, clipped every so often.
	rects.push(
		[0, cable, width, 2, '#262626'],
		[0, cable + 2, width, 2, '#6b2a22'],
		[0, cable + 4, width, 2, '#2a3a6b'],
	)
	for (let x = 12; x < width; x += 96)
		rects.push([x, cable - 2, 2, 10, PIPE_LIT])
	// The street's drain, down from under its gully to the main.
	rects.push(
		[204, slab, 8, main - slab, PIPE],
		[204, slab, 2, main - slab, PIPE_LIT],
		[210, slab, 2, main - slab, PIPE_SHADE],
		[200, main - 4, 16, 20, FLANGE],
		[200, main - 4, 16, 2, PIPE_LIT],
	)
	// An old culvert, bricked up: an arch of darker voussoirs, the bricks
	// inside it in shadow.
	const cx = 532
	const top = slab + 128
	const r = 40
	const arched = [
		...arch(cx, top, r, 24, '#5a3424'),
		...arch(cx, top + 6, r - 6, 24, 'rgba(0, 0, 0, 0.3)'),
	]
	// Its keystone, and the joints between its voussoirs.
	const joints: PixelRect[] = [
		[cx - 4, top - 2, 8, 8, '#6b4030'],
		[cx - 30, top + 12, 4, 4, MORTAR],
		[cx + 26, top + 12, 4, 4, MORTAR],
		[cx - 40, top + 40, 6, 2, MORTAR],
		[cx + 34, top + 40, 6, 2, MORTAR],
	]
	return brickTile(
		width,
		height,
		[BRICK, MORTAR, BRICK_LIT],
		rectsMarkup(culvert ? [...rects, ...arched, ...joints] : rects),
	)
}

export const SEWER_TILES: CaveTiles = {
	rock: { asset: frontTile(false), width: 768, height: 1000 },
	front: { asset: frontTile(true), width: 768, height: 1000 },
	wall: { asset: wallTile(), width: 768, height: 800 },
}
