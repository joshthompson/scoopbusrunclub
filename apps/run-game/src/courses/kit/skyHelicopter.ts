import { letterArt } from './pixelArt'

/** Its body, lit along its top; its window, dim; its shade, skids and mast; its blades going round, a blur. */
const BODY = '#2a2438'
const LIT = '#3d3550'
const GLASS = '#4a5878'
const SHADE = '#1a1624'
const BLADES = '#4e4860'
/** The light on its tail, blinking. */
const LIGHT = '#e8503a'

/** Its two frames, as rows, each 20 by 9: blades across, then edge on, its tail light on, then off. */
const frame = (blades: string, light: string) => [
	blades,
	'.........k..........',
	'.....lllllllll...l..',
	`...gggdddddddd...dd${light}`,
	'..ggggdddddddddddddd',
	'..ddddddddddddk..d..',
	'...kddddddddk.......',
	'.....k....k.........',
	'...kkkkkkkkkk.......',
]

/**
 * A helicopter going over the city at night, far off, for `look.skyFlyers`:
 * seen from the side, flying left, nose first and tail behind; its rotor
 * turning (its blades across, then edge on) and the light on its tail
 * blinking. Two 20 by 9 frames, side by side.
 */
export const helicopter = (() => {
	const on = frame('..bbbbbbbbbbbbbb....', 'r')
	const off = frame('......bbbbbb........', 'd')
	return letterArt(
		on.map((row, i) => row + off[i]),
		{ d: BODY, l: LIT, g: GLASS, k: SHADE, b: BLADES, r: LIGHT },
	)
})()
