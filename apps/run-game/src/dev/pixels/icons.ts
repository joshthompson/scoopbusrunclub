/**
 * The pixel editor's tool icons, drawn by hand, a pixel at a time: 16 by 16,
 * one letter a pixel (`.` empty), each letter a colour from `COLOURS`. `k`,
 * the outline, is `currentColor`: the page's line colour, dark on light
 * and light on dark. Shown as SVG, a square a pixel, crisp at any size.
 */

const COLOURS: Record<string, string> = {
	k: 'currentColor',
	p: '#f48aa8',
	P: '#d4607f',
	y: '#f7c843',
	Y: '#d99a1e',
	t: '#f0c99a',
	T: '#c99a66',
	g: '#4a4f57',
	m: '#c9d1d9',
	M: '#8f9aa5',
	b: '#4f8fe8',
	B: '#2f64b8',
	w: '#ffffff',
	c: '#3d8bff',
	C: '#2563c9',
	d: '#6b727c',
	D: '#454b53',
	G: '#9cc9e0',
	l: '#dff3ff',
	a: '#f2558a',
	A: '#c23866',
}

/**
 * - brush: a pencil. eraser: a rubber in its sleeve. fill: a paint can,
 *   spilling. pick: an eyedropper, its rubber bulb and glass. select: marching
 *   ants. recolour: one colour's square to another's. labels: the tools'
 *   names shown or not.
 */
const ICONS = {
	brush: [
		'................',
		'................',
		'...........kkk..',
		'..........kpppk.',
		'.........kmmPk..',
		'........kymMk...',
		'.......kyyYk....',
		'......kyyYk.....',
		'.....kyyYk......',
		'....kyyYk.......',
		'...ktyYk........',
		'..kttTk.........',
		'.kgtTk..........',
		'.kgk............',
		'.kk.............',
		'................',
	],
	eraser: [
		'................',
		'................',
		'................',
		'................',
		'.........kkkkk..',
		'........kbbbbBk.',
		'.......kbbbbBk..',
		'......kbbbbBk...',
		'.....kpwbbBk....',
		'....kpppwBk.....',
		'...kppppPk......',
		'..kppppPk.......',
		'.kppppPk........',
		'..kkkkk.........',
		'................',
		'................',
	],
	fill: [
		'................',
		'................',
		'......kkkk......',
		'.....k....k.....',
		'....k......k....',
		'...kkkkkkkkkk...',
		'...kcccccccccc..',
		'...kmmmmmmmMkcC.',
		'...kmmmmmmmMkcC.',
		'....kmmmmmMk.cC.',
		'....kmmmmmMk..C.',
		'....kmmmmmMk....',
		'....kkkkkkkk.cC.',
		'.............cC.',
		'................',
		'................',
	],
	pick: [
		'................',
		'...........kkk..',
		'..........kdddk.',
		'.........kdddDk.',
		'.........kdDDk..',
		'.......kmmmMk...',
		'......kmmmMk....',
		'......klGk......',
		'.....klGk.......',
		'....klGk........',
		'...klGk.........',
		'..klGk..........',
		'..kGk...........',
		'..k.............',
		'................',
		'................',
	],
	select: [
		'................',
		'................',
		'..k.k.k.k.k.k...',
		'................',
		'..k.........k...',
		'................',
		'..k.........k...',
		'................',
		'..k.........k...',
		'................',
		'..k.........k...',
		'................',
		'..k.k.k.k.k.k...',
		'................',
		'................',
		'................',
	],
	recolour: [
		'................',
		'.kkkkkk.........',
		'.kaaaAk.........',
		'.kaaaAk.kkkk....',
		'.kaaaAk....k....',
		'.kAAAAk....k....',
		'.kkkkkk..kkkkk..',
		'..........kkk...',
		'...........k....',
		'.........kkkkkk.',
		'.........kbbbBk.',
		'.........kbbbBk.',
		'.........kbbbBk.',
		'.........kBBBBk.',
		'.........kkkkkk.',
		'................',
	],
	labels: [
		'................',
		'................',
		'................',
		'................',
		'...kk...kk......',
		'....kk...kk.....',
		'.....kk...kk....',
		'......kk...kk...',
		'.....kk...kk....',
		'....kk...kk.....',
		'...kk...kk......',
		'................',
		'................',
		'................',
		'................',
		'................',
	],
} satisfies Record<string, string[]>

export type IconName = keyof typeof ICONS

/** An icon as SVG markup: a rect a pixel, runs of one colour along a row as one. */
export function icon(name: IconName) {
	const rects: string[] = []
	ICONS[name].forEach((row, y) => {
		for (let x = 0; x < row.length; ) {
			const ch = row[x]
			let end = x + 1
			while (row[end] === ch) end++
			if (ch !== '.')
				rects.push(
					`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${COLOURS[ch]}"/>`,
				)
			x = end
		}
	})
	return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${rects.join('')}</svg>`
}
