import * as runnerAssets from '@/data/runner-assets'
import { RUNNER_SIZE, type RunnerName } from '@/data/runners'
import { isHalloween } from '@/utils/halloween'
import { createController } from 'scoopjs'

/**
 * The head-and-shoulders slice of a runner's run strip (its first frame), in the
 * sprite's own pixels: enough of them to pop out of the pram, none of the legs
 * the buggy would hide anyway. Cut for the club's standard 23-wide runners, whose
 * heads all sit in about the same spot.
 */
const CROP = { x: 6, y: 0, w: 11, h: 11 }

/**
 * Where that slice sits in August's 50-wide box, in the sprite's own pixels:
 * down in the pram's seat, ahead of August. The pram holds still in his box —
 * only his arms animate — so a fixed spot keeps the rider pinned to it.
 */
const SEAT = { x: 12, y: 5 }

/**
 * A runner riding in August's pram: on a Saturday August runs but they're away,
 * they're brought along in the buggy, head and shoulders popping out the top.
 * Cropped straight from their run sprite and attached to August the same way a
 * Christmas hat is, so it moves with him — but behind the pram (a negative
 * `z-index`), so the buggy's own dark rim draws over their shoulders and they
 * read as sitting *in* it rather than blending into it. Away for Halloween, when
 * the whole club is out running the zombie game instead.
 */
export function createPramRiderController(id: string, riderId: RunnerName) {
	const asset = (runnerAssets as Record<string, string>)[`${riderId}Run`]
	const width = CROP.w * RUNNER_SIZE
	const height = CROP.h * RUNNER_SIZE

	return createController({
		frames: asset ? [asset] : [],
		init: () => ({
			id: `${id}-pram-rider`,
			type: 'pram-rider',
			x: () => SEAT.x * RUNNER_SIZE,
			y: () => SEAT.y * RUNNER_SIZE,
			width: () => width,
			height: () => height,
			// Behind the pram, and gone for Halloween.
			style: () => ({
				'z-index': -1,
				display: isHalloween() ? 'none' : 'block',
			}),
		}),
		// Paint just the cropped slice of the strip, rather than the whole frame
		// stretched to the box, which is what the default draw would do.
		draw({ ctx, image }) {
			if (!asset) return
			// `image` runs the scene's asset resolver, so the seasonal look follows.
			const loaded = image(asset)
			if (!loaded) return
			ctx.imageSmoothingEnabled = false
			ctx.drawImage(
				loaded.image,
				CROP.x,
				CROP.y,
				CROP.w,
				CROP.h,
				0,
				0,
				width,
				height,
			)
		},
	})
}
