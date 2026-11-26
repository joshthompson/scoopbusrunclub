import { letterArt } from './pixelArt'

/**
 * Pigeons on the city's roofs, in place of the geese: short and round,
 * blue-grey with two dark bars on the wing, a green and purple sheen on the
 * neck and pink feet, facing whoever's coming. Stood with the head up, then
 * bobbed forward to peck; and flying off, wings up and down. Each pose is
 * the geese's size (18 by 16 stood, 18 by 14 flying), for the same hazard.
 */

const COLOURS = {
	// The head, its eye and beak, and the white over the beak.
	H: '#5c6070',
	E: '#1d1d1d',
	B: '#2e2e34',
	C: '#e8e4dc',
	// The sheen on its neck.
	N: '#5f8a74',
	P: '#7e6a94',
	// Its body: grey, lit along the back, shade under it.
	G: '#8a8f9c',
	L: '#a8adb9',
	S: '#6a6f7c',
	// The bars on its wing, and its tail.
	W: '#3e4250',
	T: '#4a4e5c',
	// Its feet.
	F: '#d8706a',
}

/** Stood, its head up. */
const up = letterArt(
	[
		'..................',
		'..................',
		'..................',
		'....HHH...........',
		'..BCHEHH..........',
		'....HHHH..........',
		'....NPPN..........',
		'....NNPNLLL.......',
		'...SPPGGGGGLL.....',
		'...SGGGGGWGGGL....',
		'...SGGGGGGWGGGTT..',
		'....SGGGGGGWWTTTT.',
		'.....SSGGGGGSTTT..',
		'......SSSSSS......',
		'.......F..F.......',
		'......FF.FF.......',
	],
	COLOURS,
)

/** Bobbed forward, its head down to peck. */
const down = letterArt(
	[
		'..................',
		'..................',
		'..................',
		'..................',
		'..................',
		'..................',
		'..HHH.............',
		'BCHEHHN.LLL.......',
		'..HHHNPGGGGLL.....',
		'....SPGGGGWGGGL...',
		'...SGGGGGGGWGGTT..',
		'....SGGGGGGGWWTTT.',
		'.....SSGGGGGSTTT..',
		'......SSSSSS......',
		'.......F..F.......',
		'......FF.FF.......',
	],
	COLOURS,
)

/** Flying, its wing up over its back. */
const wingsUp = letterArt(
	[
		'........WL........',
		'.......WGL........',
		'......WGGL........',
		'.....WGGLL........',
		'....WGGGL.........',
		'..HHHGGGL.........',
		'BCHEHNGGGGGLLTT...',
		'..HHNPGGGGGGGTTTT.',
		'....SSGGGGGGSTTT..',
		'.....SSSSSSS......',
		'..................',
		'..................',
		'..................',
		'..................',
	],
	COLOURS,
)

/** Flying, its wing down under it. */
const wingsDown = letterArt(
	[
		'..................',
		'..................',
		'..................',
		'..................',
		'..HHH.............',
		'BCHEHN.LLLLL......',
		'..HHNPGGGGGGLTT...',
		'....SGGGGGGGGTTTT.',
		'.....SGWWGGGSTTT..',
		'......GWWGSS......',
		'......WGGG........',
		'.......WGG........',
		'.......WG.........',
		'........W.........',
	],
	COLOURS,
)

/** Every pose, as the geese have them. */
export const pigeons = { up, down, wingsUp, wingsDown }
