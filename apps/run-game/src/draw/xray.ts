import skeletonRun from '@/assets/halloween/skeleton-run.png'
import skeletonSit from '@/assets/halloween/skeleton-sit.png'
import { RUNNER_SCALE } from '../game/constants'
import { xrayAt } from '../game/lightning'
import type { World } from '../game/world'
import { SKELETON_SPRITE } from '../runners/skeleton'
import { headTop } from './heads'
import type { ImageOf } from './paint/bands'

/**
 * Lightning in a storm (see `game/lightning.ts`): for a moment, everyone
 * lit up and seen through to their bones, a skeleton in place of each of
 * them, the website's Halloween skeleton, running as they are. As tall as
 * they are, to the top of their head: so Lyra's a little one, and Link's
 * a little one, low down.
 */

/** A frame of the skeleton's run, in its own pixels. */
const FRAME_WIDTH = 23
const FRAME_HEIGHT = 29
const FRAMES = 4
/** How many ticks each frame of its run is up. */
const RUN_TICKS = 5
/** Drawn as big as a runner is. */
const WIDTH = FRAME_WIDTH * RUNNER_SCALE
const HEIGHT = FRAME_HEIGHT * RUNNER_SCALE
/** How small or big a skeleton can be, to fit someone. */
const SMALLEST = 0.45
const BIGGEST = 1.3

/** Whether everyone's to be seen as a skeleton, this tick. */
export const xrayed = (world: Pick<World, 'course' | 'ticks'>) =>
	xrayAt(world, world.ticks())

/**
 * A skeleton, in place of someone drawn in `frame`, `width` by `height`,
 * in their box: stood on its floor, in its middle, as tall as they are to
 * the top of their head; running, if they are.
 */
export function paintXray(
	ctx: CanvasRenderingContext2D,
	image: ImageOf,
	who: {
		frame: string | undefined
		width: number
		height: number
		running: boolean
		/** Sat down, ducking or riding: the skeleton sat down too. */
		sitting?: boolean
		now: number
	},
) {
	if (who.sitting) {
		paintSat(ctx, image, who)
		return
	}
	const strip = image(skeletonRun)
	if (!strip) return
	const theirs = who.frame
		? headTop(who.frame, who.width, who.height)
		: undefined
	const its = headTop(SKELETON_SPRITE.run[0], WIDTH, HEIGHT)
	const scale =
		theirs && its
			? Math.max(
					SMALLEST,
					Math.min(BIGGEST, (who.height - theirs.y) / (HEIGHT - its.y)),
				)
			: who.height / HEIGHT
	const w = Math.round(WIDTH * scale)
	const h = Math.round(HEIGHT * scale)
	const n = who.running
		? Math.floor(Math.max(0, who.now) / RUN_TICKS) % FRAMES
		: 0
	ctx.save()
	ctx.imageSmoothingEnabled = false
	ctx.drawImage(
		strip.image,
		n * FRAME_WIDTH,
		0,
		FRAME_WIDTH,
		FRAME_HEIGHT,
		Math.round((who.width - w) / 2),
		who.height - h,
		w,
		h,
	)
	ctx.restore()
}

/** The skeleton sat down: its picture's size, in its own pixels. */
const SIT_WIDTH = 21
const SIT_HEIGHT = 28

/**
 * A skeleton sat down, in place of someone sat or ducking: on their box's
 * floor, in its middle, as tall as they are sat, to the top of their head.
 */
function paintSat(
	ctx: CanvasRenderingContext2D,
	image: ImageOf,
	who: { frame: string | undefined; width: number; height: number },
) {
	const sat = image(skeletonSit)
	if (!sat) return
	const theirs = who.frame
		? headTop(who.frame, who.width, who.height)
		: undefined
	const tall = who.height - (theirs?.y ?? who.height * 0.4)
	const scale = Math.max(
		SMALLEST,
		Math.min(BIGGEST, tall / (SIT_HEIGHT * RUNNER_SCALE)),
	)
	const w = Math.round(SIT_WIDTH * RUNNER_SCALE * scale)
	const h = Math.round(SIT_HEIGHT * RUNNER_SCALE * scale)
	ctx.save()
	ctx.imageSmoothingEnabled = false
	ctx.drawImage(
		sat.image,
		0,
		0,
		SIT_WIDTH,
		SIT_HEIGHT,
		Math.round((who.width - w) / 2),
		who.height - h,
		w,
		h,
	)
	ctx.restore()
}
