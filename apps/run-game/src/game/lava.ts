import type { Body, World } from './world'

/** The lava under `x`, if there's any: a volcano's crater (see `CourseLook['lava']`). */
export const lavaUnder = (world: Pick<World, 'course'>, x: number) =>
	world.course.look?.lava?.find((pit) => x >= pit.from && x <= pit.to)

/**
 * How far down into lava `b` has gone, feet first: 0 if they're not in any.
 * Only what's over its surface is drawn (see `createPlayer`).
 */
export function sunkInLava(world: Pick<World, 'course'>, b: Body) {
	const pit = lavaUnder(world, b.x)
	return pit ? Math.max(0, Math.round(b.feetY - pit.level)) : 0
}
