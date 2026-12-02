import type { Lane } from '../../minigames/lollapascoopza'

/**
 * Lollapascoopza's arrows, as they come down everyone's track: each lane's
 * colours and its arrow's cells. Here on their own, so a phone's buttons
 * can be drawn as the arrows are (see `ArrowPad`), without the stage.
 */

/** Each arrow's colours: base, lit, shade. Left, down, up, right. */
export const LANE_COLOURS: [string, string, string][] = [
	['#f04fd0', '#ff9cec', '#a8278e'],
	['#36c4f8', '#a0e8ff', '#1d78b8'],
	['#5cd858', '#b4f59c', '#2c903a'],
	['#ffa22c', '#ffd88c', '#c0660e'],
]
/** Arrows, `size` cells square, for each lane: their cells, by what they're painted. */
export type ArrowCells = {
	body: number[][]
	lit: number[][]
	shade: number[][]
	edge: number[][]
}
const arrowSets = new Map<number, ArrowCells[]>()

/**
 * Each lane's arrow, `size` cells square: a left arrow, its head to its
 * tip at the left and a shaft out right, turned each way; lit along its
 * top edges and shaded along its bottom ones, the same lit from above
 * whichever way it points.
 */
export function arrowsOf(size: number): ArrowCells[] {
	const found = arrowSets.get(size)
	if (found) return found
	const half = Math.floor(size / 2)
	const left = Array.from({ length: size }, (_, y) =>
		Array.from({ length: size }, (_, x) => {
			const fromMiddle = Math.abs(y - (size - 1) / 2)
			const head = x <= half && x >= Math.floor(fromMiddle)
			const shaft = x > half && fromMiddle < size * 0.22
			return head || shaft
		}),
	)
	const has = (lane: Lane, x: number, y: number) => {
		if (x < 0 || y < 0 || x >= size || y >= size) return false
		switch (lane) {
			case 0:
				return left[y][x]
			case 3:
				return left[y][size - 1 - x]
			case 2:
				return left[x][y]
			default:
				return left[x][size - 1 - y]
		}
	}
	const sets = ([0, 1, 2, 3] as Lane[]).map((lane) => {
		const cells: ArrowCells = { body: [], lit: [], shade: [], edge: [] }
		for (let y = 0; y < size; y++)
			for (let x = 0; x < size; x++) {
				if (!has(lane, x, y)) continue
				const open = (dx: number, dy: number) => !has(lane, x + dx, y + dy)
				if (open(0, -1)) cells.lit.push([x, y])
				else if (open(0, 1) || open(1, 0)) cells.shade.push([x, y])
				else cells.body.push([x, y])
				if (open(0, -1) || open(0, 1) || open(1, 0) || open(-1, 0))
					cells.edge.push([x, y])
			}
		return cells
	})
	arrowSets.set(size, sets)
	return sets
}
