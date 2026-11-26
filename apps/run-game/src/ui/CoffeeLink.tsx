import { letterArt } from '../courses/kit/pixelArt'

/** Josh's Buy Me a Coffee page, opened from the Credits menu. */
export const COFFEE_LINK = 'https://buymeacoffee.com/joshandalisa'

const INK = '#0d0c22'
/** The menus' yellow, not Buy Me a Coffee's, to sit in a picked menu item. */
const YELLOW = '#ffd23f'

/**
 * Buy Me a Coffee's cup, in pixels: its domed lid, a rim wider than the cup,
 * and the cup tapering down, white coffee sloshing in it under the lid. 18
 * by 24, drawn a pixel a cell to fit a menu item's line, in its arrow's place.
 */
export const CUP = letterArt(
	[
		'......KKKKKK......',
		'....KKYYYYYYKK....',
		'...KYYYYYYYYYYK...',
		'..KKKKKKKKKKKKKK..',
		'.KYYYYYYYYYYYYYYK.',
		'.KYYYYYYYYYYYYYYK.',
		'.KKKKKKKKKKKKKKKK.',
		'..KYYYYYYYYYYYYK..',
		'..KYYYYYYYYYYYYK..',
		'..KYYYYYYYYYWWWK..',
		'..KWWWWYYWWWWWWK..',
		'..KWWWWWWWWWWWWK..',
		'...KWWWWWWWWWWK...',
		'...KWWWWWWWWWWK...',
		'...KWWWWWWWWWWK...',
		'...KWWWWWWWWWWK...',
		'...KWWWWWWWWWWK...',
		'...KWWWWWWWWWWK...',
		'....KWWWWWWWWK....',
		'....KWWWWWWWWK....',
		'....KWWWWWWWWK....',
		'....KWWWWWWWWK....',
		'....KWWWWWWWWK....',
		'....KKKKKKKKKK....',
	],
	{ K: INK, Y: YELLOW, W: 'white' },
)
