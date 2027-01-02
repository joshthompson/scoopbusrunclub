import type { JSX } from '@solidjs/web'
import {
	type DrawPainting,
	createController,
	createObjectSignal,
} from 'scoopjs'
import {
	CASTLE_HEIGHT,
	CASTLE_PARAPETS,
	CASTLE_WIDTH,
	paintCastle,
} from '../courses/kit/castleScenery'
import {
	HERD_BLACK_SHEEP,
	HERD_COW,
	HERD_COW_HEIGHT,
	HERD_COW_WIDTH,
	HERD_PIG,
	HERD_PIG_HEIGHT,
	HERD_PIG_WIDTH,
	HERD_SHEEP,
	HERD_SHEEP_HEIGHT,
	HERD_SHEEP_WIDTH,
} from '../courses/kit/sheepHerderArt'
import { GROUND_Y, VIEW_HEIGHT, VIEW_WIDTH } from '../game/constants'
import type { World } from '../game/world'
import { ARENA_LEFT } from '../minigames/arena'
import {
	type Animal,
	GULL_CROWN,
	type Gull,
	herdOf,
	strayLook,
} from '../minigames/sheepHerder'
import type { CorgiPose } from './art/corgi'
import { SEAGULL, SEAGULL_HEIGHT, SEAGULL_WIDTH } from './art/fikaRaiders'
import { hatArt } from './art/hats'
import { cachedArt } from './canvasArt'
import { cellBatch } from './paint/cellBatch'
import { type PictureShadow, paintPicture } from './paint/picture'

/** A pixel, as everything's drawn: 2 px. */
const CELL = 2
const snap = (n: number) => Math.round(n / CELL) * CELL

/** How often a tired sheep pants a puff of breath, and how long each takes to fade. */
const PANT_EVERY = 14
const PANT_FOR = 20
/** How fast the seagull flaps. */
const FLAP = 6

/**
 * Sheep Herder, drawn: the sheep, running, hopping, stood or puffed out,
 * panting; the pigs and cows among them; a shadow on the grass under
 * anything up in the air; the parapets along the castle's walls, over
 * whoever's out, stood up on them; and the sneaky seagull, diving, carrying someone
 * off up onto the wall, or bringing the crown. Nothing, if the world's not
 * a game of it.
 */
export function createSheepHerder(world: World) {
	if (world.minigame?.id !== 'sheep-herder') return []
	const show = herdOf(world)
	if (!show) return []

	/** One picture over the whole screen, in the world's own x and y. */
	const layer = (
		id: string,
		type: string,
		paint: (
			ctx: CanvasRenderingContext2D,
			now: number,
			image: DrawPainting['image'],
		) => void,
	) =>
		createController({
			init: () => ({
				id,
				type,
				...createObjectSignal(ARENA_LEFT, 'x'),
				...createObjectSignal(0, 'y'),
				...createObjectSignal({} as JSX.CSSProperties, 'style'),
				width: () => VIEW_WIDTH,
				height: () => VIEW_HEIGHT,
			}),
			draw({ ctx, image }) {
				// Read the tick, so it's painted again every one.
				const now = world.ticks()
				ctx.save()
				ctx.translate(-ARENA_LEFT, 0)
				paint(ctx, now, image)
				ctx.restore()
			},
		})

	/** A picture, its bottom middle at `x`, `y`; facing right, turned round (they all face left). */
	const sprite = (
		ctx: CanvasRenderingContext2D,
		image: DrawPainting['image'],
		src: string,
		x: number,
		y: number,
		w: number,
		h: number,
		facing: number,
	) => {
		ctx.save()
		ctx.translate(snap(x), snap(y))
		if (facing > 0) ctx.scale(-1, 1)
		paintPicture(ctx, image, src, -w / 2, -h, w, h)
		ctx.restore()
	}

	/**
	 * What `a` looks like just now, and how big; and, facing right in its
	 * picture (a stray ride, as the courses' rides do), so, and the outline
	 * it's painted with.
	 */
	const look = (
		a: Animal,
		now: number,
	): {
		src: string
		w: number
		h: number
		facesRight?: boolean
		shadow?: PictureShadow
	} => {
		const speed = Math.abs(a.vx)
		/** A frame of `frames`, quicker the faster it's going. */
		const step = <T>(frames: readonly T[]) =>
			frames[Math.floor(now / Math.max(3, 9 - speed * 1.2)) % frames.length]
		switch (a.kind) {
			case 'sheep': {
				const art = a.rare ? HERD_BLACK_SHEEP : HERD_SHEEP
				return {
					src:
						a.lift > 0
							? art.hop
							: a.tired > 0.5 && speed < 1.2 && a.rider < 0
								? art.tired
								: speed > 0.4
									? step(art.run)
									: art.stand,
					w: HERD_SHEEP_WIDTH,
					h: HERD_SHEEP_HEIGHT,
				}
			}
			case 'pig':
				return {
					src: speed > 0.3 ? step(HERD_PIG.run) : HERD_PIG.stand,
					w: HERD_PIG_WIDTH,
					h: HERD_PIG_HEIGHT,
				}
			case 'cow':
				return {
					src: speed > 0.3 ? step(HERD_COW.run) : HERD_COW.stand,
					w: HERD_COW_WIDTH,
					h: HERD_COW_HEIGHT,
				}
			case 'ride': {
				// Galloping, as on its course; up in its leap off the ground; or
				// sat waiting. On wheels, rolling: sat, but in the air.
				const ride = strayLook(a)
				const rarer = a.rare ? ride.rare : undefined
				const pose: CorgiPose =
					a.lift > 0
						? 'leap'
						: speed > 0.4 && !ride.rolls
							? Math.floor(now / 6) % 2
								? 'leap'
								: 'crouch'
							: 'sit'
				return {
					src: (rarer ?? ride).picture(pose),
					w: ride.width,
					h: ride.height,
					facesRight: true,
					shadow: (rarer ?? ride).shadow,
				}
			}
		}
	}

	const behind = layer('sheep-herder-animals', 'boost', (ctx, now, image) => {
		const cells = cellBatch(ctx)
		const rect = (x: number, y: number, w: number, h: number, c: string) => {
			cells.fillStyle = c
			cells.fillRect(snap(x), snap(y), snap(w), snap(h))
		}
		// Shadows on the grass: under a hopping sheep, smaller the higher it
		// is; under the seagull, coming down.
		for (const a of show.animals) {
			if (a.lift <= 0) continue
			const w = Math.max(16, 44 - a.lift * 0.3)
			rect(a.x - w / 2, GROUND_Y - 2, w, 4, 'rgba(29,29,29,0.25)')
		}
		for (const g of show.gulls) {
			if (g.stage === 'leaving' || g.y <= 0) continue
			const near = Math.max(0, Math.min(1, 1 - (GROUND_Y - g.y) / 300))
			const w = 20 + near * 30
			rect(
				g.x - w / 2,
				GROUND_Y - 2,
				w,
				4,
				`rgba(29,29,29,${0.1 + near * 0.25})`,
			)
		}
		cells.flush()

		// The cows at the back, then the pigs and any stray rides, then the sheep.
		const order = { cow: 0, pig: 1, ride: 1, sheep: 2 }
		const animals = [...show.animals].sort(
			(a, b) => order[a.kind] - order[b.kind],
		)
		for (const a of animals) {
			const { src, w, h, facesRight, shadow } = look(a, now)
			const y = GROUND_Y - a.lift + 2
			if (!shadow) {
				sprite(ctx, image, src, a.x, y, w, h, a.facing)
				continue
			}
			ctx.save()
			ctx.translate(snap(a.x), snap(y))
			if ((facesRight ? -1 : 1) * a.facing > 0) ctx.scale(-1, 1)
			paintPicture(ctx, image, src, -w / 2, -h, w, h, shadow)
			ctx.restore()
		}

		// Puffed: a tired sheep's breath, puffing out in front of its nose.
		for (const a of show.animals) {
			if (a.kind !== 'sheep' || a.tired < 0.5 || a.rider >= 0) continue
			const t = (now + a.id * 5) % PANT_EVERY
			if (t >= PANT_FOR) continue
			const share = t / PANT_FOR
			const x = a.x + a.facing * (HERD_SHEEP_WIDTH / 2 + 4 + share * 12)
			const y = GROUND_Y - a.lift - 22 - share * 8
			const s = share < 0.5 ? 6 : 4
			rect(x - s / 2, y - s / 2, s, s, 'rgba(255,255,255,0.75)')
		}
		cells.flush()
	})

	// The walls' parapets, again, over anyone up on them: the curtain walls',
	// the gatehouse towers' and the block's between, over the arch. Stood a
	// little down behind the merlons, their feet hidden, and showing through
	// the gaps.
	const parapet = layer('sheep-herder-parapet', 'furby', (ctx) => {
		if (!show.outs.length && !show.gulls.some((g) => g.stage === 'carrying'))
			return
		const castle = cachedArt(
			'castle',
			CASTLE_WIDTH,
			CASTLE_HEIGHT,
			paintCastle,
			1,
		)
		for (const { from, to, top, bottom } of CASTLE_PARAPETS)
			ctx.drawImage(
				castle,
				from,
				top,
				to - from,
				bottom - top,
				ARENA_LEFT + from,
				top,
				to - from,
				bottom - top,
			)
	})

	const front = layer('sheep-herder-gull', 'furby', (ctx, now, image) => {
		for (const g of show.gulls) paintGull(ctx, now, image, g)
	})
	/** A seagull, flapping, and whatever it's holding hanging from its feet: the crown. */
	function paintGull(
		ctx: CanvasRenderingContext2D,
		now: number,
		image: DrawPainting['image'],
		g: Gull,
	) {
		if (g.holding === GULL_CROWN) {
			const art = hatArt({ kind: 'crown' })
			paintPicture(
				ctx,
				image,
				art.src,
				snap(g.x - art.width / 2),
				snap(g.y - 2),
				art.width,
				art.height,
			)
		}
		const flap = Math.floor(now / FLAP) % 2
		const src =
			g.stage === 'diving'
				? SEAGULL.dive
				: g.holding !== -1
					? flap
						? SEAGULL.carryUp
						: SEAGULL.carryDown
					: flap
						? SEAGULL.up
						: SEAGULL.down
		sprite(ctx, image, src, g.x, g.y, SEAGULL_WIDTH, SEAGULL_HEIGHT, g.facing)
	}

	return [behind, parapet, front]
}
