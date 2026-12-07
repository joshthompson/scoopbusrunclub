import { letterArt } from '../../courses/kit/pixelArt'

/**
 * Puffy afloat, out in the Sea round Mr Claws' island: the puffin who's
 * Puffy (see `PUFFY` in `runners/bonus.ts`), bigger than the little ones
 * bobbing about there, big enough to ride. Side on, facing left, at a cell
 * a pixel, so drawn at twice his size: his head up, the striped beak out
 * in front, his back long and low along the water, his tail up behind;
 * the telescope tucked under his folded wing, sticking out behind him. The
 * bottom rows, his white front and his feet paddling under him, are under
 * the water (`PUFFY_AFLOAT_WATERLINE`), drawn for the Sea to be seen over.
 * Paddling, two frames, his feet going; and stopped, his lookout: the
 * telescope up to his eye, his wing holding it, looking out through it.
 */

/** His colours, as `scripts/draw-puffy.ts` draws him to run. */
const COLOURS = {
	k: '#3d3d55',
	K: '#22222f',
	W: '#f6f2ec',
	w: '#cdc9d6',
	G: '#e2e0e8',
	g: '#a9a6ba',
	E: '#1d1d1d',
	B: '#5f7f9c',
	Y: '#f5c33b',
	O: '#f28a2e',
	R: '#e0442a',
	F: '#f2802e',
	f: '#bf5a1a',
	d: '#8f4212',
	T: '#e3b341',
	t: '#a77a1f',
	H: '#fff3ad',
	L: '#6e3b1d',
}

/** Paddling: his near foot forward, his far one back; and the other way. */
const PADDLE_A = [
	'.........kkkkkk.......................',
	'.......kkKKKKKKkk.....................',
	'......kKKKKKKKKKKk....................',
	'.....kKKKKKKKKKKKKK...................',
	'.....YGGGGGGgKKKKKK...................',
	'...OOYBGGGEgggGKKKKK..................',
	'..ROOYBGGGGGGGGKKKKK..................',
	'.RROOYBGGGGGGGGKKKKK..................',
	'RRROOYBGGGGGGGGKKKKK..................',
	'RRROOYBGGGGGGGgKKKKKK.................',
	'.RRROYBgGGGGGGgKKKKKKk................',
	'..RRRYBggGGGGggKKKKKKKkkkkkkkkkkk.....',
	'....RYKKgggggKKKKKKKKKKKKKKKKKKKKkkk..',
	'......KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKk.',
	'.....WWWWWkkkkkkkkkkkkkKKKKKKKKKKKKKKk',
	'....WWWWWWkkkkkkkkkkkkkkkKKKKKKKKKKKK.',
	'....WWWWTTkkkkkkkkkkkkkkkkTLTTTTTTTTH.',
	'....wWWWttWkkkkkkkkkkkkkkktLttttttttt.',
	'.....wWWWWWWWWWWWWWWWWWWKKKKKKK.......',
	'......wwWWWWWWWWWWWWWWWWKKKKK.........',
	'.........wwwwwwwwwwwwwwwKKK...........',
	'..........FF........ff................',
	'.........FFF.........ff...............',
	'..........ff.........dd...............',
]

const PADDLE_B = [
	'.........kkkkkk.......................',
	'.......kkKKKKKKkk.....................',
	'......kKKKKKKKKKKk....................',
	'.....kKKKKKKKKKKKKK...................',
	'.....YGGGGGGgKKKKKK...................',
	'...OOYBGGGEgggGKKKKK..................',
	'..ROOYBGGGGGGGGKKKKK..................',
	'.RROOYBGGGGGGGGKKKKK..................',
	'RRROOYBGGGGGGGGKKKKK..................',
	'RRROOYBGGGGGGGgKKKKKK.................',
	'.RRROYBgGGGGGGgKKKKKKk................',
	'..RRRYBggGGGGggKKKKKKKkkkkkkkkkkk.....',
	'....RYKKgggggKKKKKKKKKKKKKKKKKKKKkkk..',
	'......KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKk.',
	'.....WWWWWkkkkkkkkkkkkkKKKKKKKKKKKKKKk',
	'....WWWWWWkkkkkkkkkkkkkkkKKKKKKKKKKKK.',
	'....WWWWTTkkkkkkkkkkkkkkkkTLTTTTTTTTH.',
	'....wWWWttWkkkkkkkkkkkkkkktLttttttttt.',
	'.....wWWWWWWWWWWWWWWWWWWKKKKKKK.......',
	'......wwWWWWWWWWWWWWWWWWKKKKK.........',
	'.........wwwwwwwwwwwwwwwKKK...........',
	'...........FF......ff.................',
	'............FFF...fff.................',
	'.............ff...dd..................',
]

/** His lookout: the telescope up to his eye, out over his beak, his wing up holding it. */
const LOOK = [
	'.........kkkkkk.......................',
	'.......kkKKKKKKkk.....................',
	'......kKKKKKKKKKKk....................',
	'THHT.kKKKKKKKKKKKKK...................',
	'TTTTTTLTTGGGgKKKKKK...................',
	'tttttttttTEggGKKKKKK..................',
	'ttttOYBGGGGkKGGKKKKK..................',
	'.RROOYBGGGGkKGGKKKKK..................',
	'RRROOYBGGGGkKGGKKKKK..................',
	'RRROOYBGGGGkKGgKKKKKK.................',
	'.RRROYBgGGGkKGgKKKKKKk................',
	'..RRRYBggGGkKggKKKKKKKkkkkkkkkkkk.....',
	'....RYKKgggkKKKKKKKKKKKKKKKKKKKKkkk...',
	'......KKKKKkkKKKKKKKKKKKKKKKKKKKKKKk..',
	'.....WWWWWWWWWWWWWWWWWKKKKKKKKKKKKKKKk',
	'....WWWWWWWWWWWWWWWWWWWKKKKKKKKKKKKK..',
	'....WWWWWWWWWWWWWWWWWWWWKKKKKKKKKKKK..',
	'....wWWWWWWWWWWWWWWWWWWWKKKKKKKKK.....',
	'.....wWWWWWWWWWWWWWWWWWWKKKKKKK.......',
	'......wwWWWWWWWWWWWWWWWWKKKKK.........',
	'.........wwwwwwwwwwwwwwwKKK...........',
	'..........FF........ff................',
	'.........FFF.........ff...............',
	'..........ff.........dd...............',
]

const art = (rows: string[]) => letterArt(rows, COLOURS)

/** Paddling, two frames, and his lookout. */
export const PUFFY_PADDLE = [art(PADDLE_A), art(PADDLE_B)]
export const PUFFY_LOOK = art(LOOK)
/** His size, drawn, in px. */
export const PUFFY_AFLOAT_WIDTH = PADDLE_A[0].length * 2
export const PUFFY_AFLOAT_HEIGHT = PADDLE_A.length * 2
/** How far down him the Sea's surface comes, in px: his back and head over it, his front and feet under. */
export const PUFFY_AFLOAT_WATERLINE = 18 * 2
/** Where a rider sits on his back, in px: how far along from his left, and down from his top. */
export const PUFFY_SEAT = { x: 25 * 2, y: 11 * 2 }
/** His head's middle, in px from his left: what he's turned about. */
export const PUFFY_MIDDLE = 19 * 2
