import type { CaveTiles } from '../types'
import {
	type PixelRect,
	paintedArt,
	pixelArt,
	pixelText,
	pixelTextWidth,
	svgUrl,
	tile,
} from './pixelArt'
import { seeded } from './seeded'

/**
 * The Caves' art, drawn in code: its rock, in layers, pebbled and seamed,
 * flecked with crystal; its back wall, dark and cracked; and what's about
 * in there: the mine's timbers holding its roof up, its lamps, glowing
 * toadstools, stalagmites, a miner's things left lying about, and the sign
 * over the way into the mine.
 */

export const ROCK = '#5a4639'
export const ROCK_DARK = '#4c3b30'
export const ROCK_DARKER = '#413228'
export const ROCK_LIT = '#674f40'
export const ROCK_LIGHTEST = '#8a6f5b'
export const SEAM = '#2f241e'
export const WALL = '#2b2019'

/** A rock tile's colours: its body, its strata, its pebbles' tops and shadows, and its specks. */
type RockPalette = {
	body: string
	dark: string
	darker: string
	lit: string
	lightest: string
	seam: string
	/** How many cracks wander across it. */
	cracks: number
	/** Specks set in it, a 2 by 2 cell each: crystal, or ore. */
	specks: string[]
}

const CAVE_ROCK: RockPalette = {
	body: ROCK,
	dark: ROCK_DARK,
	darker: ROCK_DARKER,
	lit: ROCK_LIT,
	lightest: ROCK_LIGHTEST,
	seam: SEAM,
	cracks: 6,
	specks: ['#6fe3d4', '#e48ad8', '#9fd0ff'],
}

/**
 * Rock, 192 by 144, to tile: strata running along it, a little wavy, pebbles
 * set in it, lit along their tops and shadowed under, cracks, and occasionally
 * a fleck of crystal (or ore), all in `palette`'s colours. Big, and its lower
 * half's strata unlike its upper half's, so that over a tunnel, where it
 * fills half the screen, it doesn't come round again like wallpaper.
 */
function rockTile(palette: RockPalette) {
	const width = 192
	const height = 144
	const t = tile(width, height)
	const random = seeded(31337)
	t.rect(0, 0, width, height, palette.body)
	// Strata, a band at a time, darker and lighter by turns.
	const bands: [number, number, string][] = [
		[4, 8, palette.dark],
		[22, 6, palette.lit],
		[36, 10, palette.dark],
		[54, 5, palette.lit],
		[64, 6, palette.darker],
		[76, 6, palette.lit],
		[94, 8, palette.dark],
		[108, 6, palette.lit],
		[124, 10, palette.dark],
		[136, 6, palette.darker],
	]
	for (const [y, h, fill] of bands)
		for (let x = 0; x < width; x += 8) {
			const wave = Math.round(Math.sin((x / width) * Math.PI * 2 + y) * 2) * 2
			t.rect(x, y + wave, 8, h, fill)
		}
	// Pebbles, lit on top, shadowed under.
	for (let i = 0; i < 64; i++) {
		const x = Math.floor(random() * (width / 2)) * 2
		const y = Math.floor(random() * (height / 2)) * 2
		const w = 4 + Math.floor(random() * 3) * 2
		const h = 2 + Math.floor(random() * 2) * 2
		t.rect(x, y, w, h, random() < 0.5 ? palette.lit : palette.dark)
		t.rect(x, y, w, 2, palette.lightest)
		t.rect(x, y + h, w, 2, palette.seam)
	}
	// Cracks.
	for (let i = 0; i < palette.cracks * 4; i++) {
		let x = Math.floor(random() * (width / 2)) * 2
		let y = Math.floor(random() * (height / 2)) * 2
		for (let step = 0; step < 5; step++) {
			t.rect(x, y, 4, 2, palette.seam)
			x += 4
			y += random() < 0.5 ? 2 : -2
		}
	}
	// A fleck of crystal (or ore) occasionally.
	const { specks } = palette
	for (let i = 0; i < 12; i++) {
		const x = Math.floor(random() * (width / 2)) * 2
		const y = Math.floor(random() * (height / 2)) * 2
		t.rect(x, y, 2, 2, specks[i % specks.length])
	}
	return t.url()
}

/** A back wall's colours: its body, its four strata, its boulders, its cracks and its glints. */
type WallPalette = {
	body: string
	strata: [string, string, string, string]
	boulder: string
	boulderLit: string
	boulderShadow: string
	crack: string
	glint: [string, string]
}

const CAVE_WALL: WallPalette = {
	body: WALL,
	strata: ['#33261e', '#271d17', '#32251d', '#261c16'],
	boulder: '#3a2c23',
	boulderLit: '#46362b',
	boulderShadow: '#18120f',
	crack: '#15100d',
	glint: ['#3c4a5a', '#2e3a48'],
}

/**
 * A cave's back wall, far off in the dark, 128 by 96 to tile: faint
 * strata, wavy, running along it; boulders set in it, just caught along
 * their tops by the lamps and shadowed under; cracks; and once in a while
 * a glint of crystal. All kept dim, never busier than what's in front.
 */
function wallTile(palette: WallPalette) {
	const width = 128
	const height = 96
	const t = tile(width, height)
	const random = seeded(4242)
	t.rect(0, 0, width, height, palette.body)
	// Strata, a band at a time, stepping up and down along it.
	const bases = [10, 38, 62, 84]
	bases.forEach((base, i) => {
		let y = base
		for (let x = 0; x < width; x += 8) {
			t.rect(x, y, 8, 6, palette.strata[i])
			y += random() < 0.5 ? 2 : -2
			y = Math.max(base - 4, Math.min(base + 4, y))
		}
	})
	// Boulders, lit along their tops, shadowed under.
	for (let i = 0; i < 9; i++) {
		const x = Math.floor(random() * 64) * 2
		const y = Math.floor(random() * 48) * 2
		const w = 6 + Math.floor(random() * 5) * 2
		t.rect(x, y, w, 4, palette.boulder)
		t.rect(x + 2, y, w - 4, 2, palette.boulderLit)
		t.rect(x, y + 4, w, 2, palette.boulderShadow)
	}
	// Cracks, wandering.
	for (let i = 0; i < 6; i++) {
		let x = Math.floor(random() * 64) * 2
		let y = Math.floor(random() * 48) * 2
		for (let step = 0; step < 5; step++) {
			t.rect(x, y, 4, 2, palette.crack)
			x += 4
			y += random() < 0.5 ? 2 : -2
		}
	}
	// A glint of crystal, occasionally.
	for (let i = 0; i < 2; i++) {
		const x = Math.floor(random() * 64) * 2
		const y = Math.floor(random() * 48) * 2
		t.rect(x, y, 2, 2, palette.glint[0])
		t.rect(x + 2, y + 2, 2, 2, palette.glint[1])
	}
	return t.url()
}

export const CAVE_TILES: CaveTiles = {
	rock: { asset: rockTile(CAVE_ROCK), width: 192, height: 144 },
	wall: { asset: wallTile(CAVE_WALL), width: 128, height: 96 },
}

/**
 * The old mine's rock: grey slate, more cracked, flecked with ore; and its
 * wall a step darker than the cave's.
 */
export const MINE_TILES: CaveTiles = {
	rock: {
		asset: rockTile({
			body: '#4a4a50',
			dark: '#3c3c42',
			darker: '#3c3c42',
			lit: '#56565c',
			lightest: '#6a6a70',
			seam: '#2a2a2e',
			cracks: 10,
			specks: ['#d9a441'],
		}),
		width: 192,
		height: 144,
	},
	wall: {
		asset: wallTile({
			body: '#221d1c',
			strata: ['#29231f', '#1e1918', '#28221f', '#1d1817'],
			boulder: '#302926',
			boulderLit: '#3a322e',
			boulderShadow: '#141110',
			crack: '#100d0c',
			glint: ['#5a4a2a', '#433820'],
		}),
		width: 128,
		height: 96,
	},
}

/** Deeper in: reddish rock, and a reddish wall behind. */
export const DEEP_TILES: CaveTiles = {
	rock: {
		asset: rockTile({
			...CAVE_ROCK,
			body: '#6a4034',
			dark: '#54322a',
			darker: '#54322a',
			lit: '#7a4a3a',
			lightest: '#94604a',
			seam: '#2a1a17',
		}),
		width: 192,
		height: 144,
	},
	wall: {
		asset: wallTile({
			...CAVE_WALL,
			body: '#2a1a17',
			strata: ['#34201c', '#24160f', '#33201b', '#231512'],
			boulder: '#3c2520',
			boulderLit: '#4a2e27',
			boulderShadow: '#170e0c',
			crack: '#140c0a',
		}),
		width: 128,
		height: 96,
	},
}

/** The same rock, as a CSS background, for its shelves' faces. */
export const ROCK_FACE = `url("${CAVE_TILES.rock.asset}")`

const TIMBER = '#8a5a32'
const TIMBER_DARK = '#5e3a1e'
const TIMBER_LIT = '#b07a44'
const IRON = '#3a3a3e'

/**
 * A pair of timber props and the beam across them, holding up the roof of
 * a tunnel: 30 by 50, iron brackets at its corners.
 */
export const timberFrame = pixelArt(30, 50, [
	// The beam.
	[0, 0, 30, 4, TIMBER],
	[0, 0, 30, 1, TIMBER_LIT],
	[0, 4, 30, 1, TIMBER_DARK],
	[6, 2, 2, 1, TIMBER_DARK],
	[19, 1, 3, 1, TIMBER_DARK],
	// The props.
	...[2, 25].flatMap((x): PixelRect[] => [
		[x, 5, 3, 45, TIMBER],
		[x, 5, 1, 45, TIMBER_LIT],
		[x + 2, 5, 1, 45, TIMBER_DARK],
		[x + 1, 18, 1, 3, TIMBER_DARK],
		[x + 1, 34, 1, 2, TIMBER_DARK],
	]),
	// Brackets, bolted on.
	[1, 4, 5, 3, IRON],
	[24, 4, 5, 3, IRON],
	[3, 5, 1, 1, '#9a9a9a'],
	[26, 5, 1, 1, '#9a9a9a'],
])

/** A glow of light: rings round `cx`, `cy`, fainter outwards. */
function glow(cx: number, cy: number, r: number, colour: string) {
	return (x: number, y: number) => {
		const d = Math.hypot(x - cx, y - cy) / r
		if (d > 1) return undefined
		return `${colour}${d > 0.66 ? '18' : d > 0.33 ? '30' : '48'}`
	}
}

/** A lamp on a post, lit, its glow round it: 20 by 40. */
export const lampPost = paintedArt(20, 40, (x, y) => {
	const lamp = x > 7 && x < 13 && y > 5 && y < 13
	if (lamp) {
		if (y < 7 || y > 11.5) return '#3a3a3a'
		return x > 8.5 && x < 11.5 ? '#ffe9a0' : '#f2b13c'
	}
	if (y < 5.5 && y > 4 && x > 8 && x < 12) return '#3a3a3a'
	if (x > 9 && x < 11 && y > 13) return y > 38 ? TIMBER_DARK : TIMBER
	return glow(10, 9, 10, '#ffd76a')(x, y)
})

/** Toadstools glowing in the dark, a clump of them: 16 by 10. */
export function glowShrooms(cap: string, spots: string) {
	return paintedArt(16, 10, (x, y) => {
		const caps: [number, number, number][] = [
			[4, 5, 3],
			[10, 3, 4],
			[13.5, 6.5, 2],
		]
		for (const [cx, cy, r] of caps) {
			// Its cap: a dome, spotted.
			if (
				y < cy &&
				y > cy - r &&
				Math.abs(x - cx) < r * (1 - (cy - y) / (r * 1.4))
			)
				return Math.round(x + y) % 3 === 0 && y < cy - 1 ? spots : cap
			// Its stem.
			if (y >= cy && Math.abs(x - cx) < 1 && y < 10) return '#e9e2cf'
		}
		return glow(9, 4, 8, cap.slice(0, 7))(x, y)
	})
}

/** Stalagmites up off the floor, a clump of them: 18 by 16. */
export const stalagmites = paintedArt(18, 16, (x, y) => {
	const spikes: [number, number, number][] = [
		[4, 6, 3],
		[9, 0, 4],
		[14, 7, 2.5],
	]
	for (const [cx, top, half] of spikes) {
		const across = half * ((y - top) / (16 - top))
		if (y >= top && Math.abs(x - cx) < across)
			return x < cx - across / 3
				? ROCK_LIT
				: x > cx + across / 2
					? ROCK_DARK
					: ROCK
	}
	return undefined
})

/** A miner's things, left lying about: a barrel, and a pickaxe leant on it. 24 by 16. */
export const minersKit = pixelArt(24, 16, [
	// The barrel, hooped.
	[2, 2, 10, 14, TIMBER],
	[1, 4, 12, 10, TIMBER],
	[3, 2, 1, 14, TIMBER_LIT],
	[2, 3, 10, 1, IRON],
	[1, 8, 12, 1, IRON],
	[2, 13, 10, 1, IRON],
	[10, 3, 1, 12, TIMBER_DARK],
	// The pickaxe: its handle, leant on it, and its head.
	...Array.from(
		{ length: 10 },
		(_, i): PixelRect => [13 + i, 15 - i, 1, 1, TIMBER],
	),
	[19, 3, 6, 2, '#8e939b'],
	[18, 2, 2, 2, '#8e939b'],
	[24, 5, 1, 1, '#c3c8cf'],
])

/** The sign over the way into the mine: a plank, its words burnt into it, on two posts. */
export const mineSign = (() => {
	const words = 'SCOOP MINE'
	const cell = 1
	const textWidth = pixelTextWidth(words, cell)
	const width = textWidth + 8
	const height = 30
	const body = [
		`<rect x="2" y="9" width="2" height="21" fill="${TIMBER_DARK}"/>`,
		`<rect x="${width - 4}" y="9" width="2" height="21" fill="${TIMBER_DARK}"/>`,
		`<rect x="0" y="0" width="${width}" height="11" fill="${TIMBER}"/>`,
		`<rect x="0" y="0" width="${width}" height="1" fill="${TIMBER_LIT}"/>`,
		`<rect x="0" y="10" width="${width}" height="1" fill="${TIMBER_DARK}"/>`,
		pixelText(words, 4, 2, cell, '#2a1a0e'),
	].join('')
	return { asset: svgUrl(width, height, body), width, height }
})()
