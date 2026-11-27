import { paintedArt } from '../../courses/kit/pixelArt'

/**
 * A boulder, rolling down the Pyramids' last pyramid's passage at whoever's
 * climbing it (see `Obstacle`'s `boulder`): a round block of sandstone, lit
 * along its upper left, in shadow down its lower right, its seams and chips
 * turning as it rolls to the left. Four frames, a third of a turn between
 * them all told (its seams come three to a turn, so the fourth runs on into
 * the first), each a separate picture. In cells twice the size of a screen
 * pixel.
 */

const CELL = 2
const CELLS = 18

export const BOULDER_SIZE = CELLS * CELL

/** Sandstone, as the sphinx's: lit, base, shade, and the darks of its seams. */
const LIT = '#f0d293'
const STONE = '#e2bd7a'
const SHADE = '#c99b55'
const DEEP = '#a87b3c'
const SEAM = '#7d5a2a'

/** How far round the boulder turns between frames, in radians: a third of a turn over the four. */
const STEP = (Math.PI * 2) / 3 / 4

function boulder(frame: number) {
	// Rolling left turns it anticlockwise on screen: its seams are where they were, turned back.
	const turned = frame * STEP
	const cos = Math.cos(turned)
	const sin = Math.sin(turned)
	return paintedArt(CELLS, CELLS, (px, py) => {
		const dx = px - CELLS / 2
		const dy = py - CELLS / 2
		const d = Math.hypot(dx, dy)
		if (d > CELLS / 2 - 0.1) return undefined
		// Where this cell is on the boulder itself, before it turned.
		const x = dx * cos + dy * sin
		const y = -dx * sin + dy * cos
		const r = Math.hypot(x, y)
		const angle = Math.atan2(y, x)
		// Three seams, a third of a turn apart, running out from near its middle.
		const third = (Math.PI * 2) / 3
		let off = ((angle % third) + third) % third
		if (off > third / 2) off -= third
		if (
			r > 2.6 &&
			r < 7.8 &&
			Math.abs(off) < 0.5 &&
			r * Math.abs(Math.sin(off)) < 0.7
		)
			return SEAM
		// Three chips, between the seams: a dark pit with a lit cell above it.
		for (let i = 0; i < 3; i++) {
			const at = third / 2 + i * third
			const cx = Math.cos(at) * 5.8
			const cy = Math.sin(at) * 5.8
			if (Math.hypot(x - cx, y - cy) < 0.95) return SEAM
			if (Math.hypot(x - cx + 1, y - cy + 1) < 0.9) return LIT
		}
		// Round, lit from the upper left, in shadow at the lower right: this stays put.
		const lit = -(dx + dy) / (d * 1.41 || 1)
		if (d > 8.2 && lit < -0.15) return DEEP
		if (lit > 0.55 && d < 7.2) return LIT
		if (lit > 0.1) return STONE
		if (lit > -0.45) return SHADE
		return DEEP
	})
}

export const BOULDER_FRAMES: string[] = [0, 1, 2, 3].map(boulder)
