import type { JSX } from '@solidjs/web'
import { createController, createObjectSignal } from 'scoopjs'
import {
	CRAB_FRAMES,
	CRAB_HEIGHT,
	CRAB_WIDTH,
} from '../courses/kit/beachScenery'
import {
	PUFFIN_LEDGES,
	SEA_STACK_FOAM,
	SEA_STACK_NEAR_WIDTH,
	SEA_STACK_SEA,
	STACK_ART_HEIGHT,
	STACK_ART_TOP,
	STACK_CORE,
	STACK_SLICES_LEFT,
	STACK_SLICES_RIGHT,
} from '../courses/kit/seaStackScenery'
import { RUNNER_SCALE, VIEW_HEIGHT, VIEW_WIDTH } from '../game/constants'
import type { World } from '../game/world'
import { ARENA_LEFT } from '../minigames/arena'
import {
	BOSS_RISES,
	CORE_HALF,
	type ClawAt,
	type ClawsShow,
	GRAB_HALF,
	HIGH_Y,
	REST_RISES,
	REST_Y,
	SLAM_HALF,
	SLICE,
	SLICES,
	SPLASH_TICKS,
	STACK_HALF,
	STACK_MIDDLE,
	STACK_TOP,
	WATERLINE,
	clawsAt,
	clawsOf,
	puffyBob,
	puffyUnder,
	restX,
	sliceSpan,
	stageAt,
} from '../minigames/mrClaws'
import { HORIZON } from './Backdrop'
import {
	BOSS_CALM,
	BOSS_CELL,
	BOSS_EYES,
	BOSS_HEIGHT,
	BOSS_ROAR,
	BOSS_SHOULDERS,
	BOSS_WIDTH,
	EYE,
	EYE_ANGRY,
	EYE_BLINK,
	EYE_HEIGHT,
	EYE_WIDTH,
	PUPIL,
	PUPIL_MIDDLE,
	PUPIL_REACH,
	PUPIL_SIZE,
} from './art/mrClawsBody'
import {
	ARM_KNUCKLE,
	ARM_KNUCKLE_SHADE,
	ARM_KNUCKLE_SIZE,
	CLAW_DOWN_HEIGHT,
	CLAW_DOWN_OPEN,
	CLAW_DOWN_SHUT,
	CLAW_DOWN_WIDTH,
	CLAW_DOWN_WRIST,
	CLAW_SIDE_HEIGHT,
	CLAW_SIDE_OPEN,
	CLAW_SIDE_SHUT,
	CLAW_SIDE_WIDTH,
	CLAW_SIDE_WRIST,
} from './art/mrClawsClaws'
import {
	GULL_FRAMES,
	GULL_HEIGHT,
	GULL_WIDTH,
	PUFFIN_BLINK,
	PUFFIN_FLY,
	PUFFIN_FLY_HEIGHT,
	PUFFIN_FLY_WIDTH,
	PUFFIN_STAND,
	PUFFIN_STAND_HEIGHT,
	PUFFIN_STAND_WIDTH,
	PUFFIN_STRETCH,
	PUFFIN_SWIM,
	PUFFIN_SWIM_HEIGHT,
	PUFFIN_SWIM_WIDTH,
} from './art/puffin'
import {
	PUFFY_AFLOAT_HEIGHT,
	PUFFY_AFLOAT_WATERLINE,
	PUFFY_AFLOAT_WIDTH,
	PUFFY_LOOK,
	PUFFY_MIDDLE,
	PUFFY_PADDLE,
} from './art/puffy'
import { cellBatch, seeThrough } from './paint/cellBatch'
import { paintPicture } from './paint/picture'

/** A pixel, as everything's drawn: 2 px. */
const CELL = 2
/** How see-through the Sea is, over what's under it: the stack's foot, anyone swimming. */
const SEA_OVER = 0.6
/** How many drops a splash throws up. */
const SPLASH_DROPS = 10
/** A slice of the stack, falling: how fast it gathers speed, and how far it's turned outwards a tick. */
const SLICE_GRAVITY = 0.45
const SLICE_TURN = 0.012
/** When a falling slice's top reaches the Sea, ticks after it went: its splash. */
const SLICE_SPLASHES = Math.ceil(
	Math.sqrt((2 * (WATERLINE - STACK_ART_TOP)) / SLICE_GRAVITY),
)
/** How far down he starts, under the Sea, before rising up out of it after "Go!". */
const BOSS_SUNK = 280
/** How far apart his arm's knuckles go along it: they overlap. */
const KNUCKLE_STEP = 22
/** A shadow on the rock, under a claw that's coming down: its colour, darker as it comes. */
const SHADOW = '20, 12, 40'
/** The arrows along the rock showing which way a sweep's coming, and at what height; and the marker over whoever a grab's after. */
const ARROW = '#ffe08a'
const ARROW_SHADE = '#d9a64a'
const MARK = '#ff4a3a'
const MARK_SHADE = '#b8262a'
/** Dust off a slam: its colour, and how long it's up. */
const DUST = '#d8cfe6'
const DUST_TICKS = 24
/**
 * Mr Claws and his arms, behind everything, backlit by the sun going down
 * behind him: darker than his claws, so they stand out in front of him
 * whenever they're over him. His eyes aren't: they're what you watch.
 */
const BACKLIT = 'brightness(0.62) saturate(0.8)'

/**
 * The near horizon band's puffins, stood on its stacks and skerry: where
 * each one's left and top are in the band, in px; the band, drawn this far
 * down the screen, moving this much of the camera's way (see `Backdrop`).
 */
const BAND_PUFFINS = [
	[170, 24],
	[834, 82],
	[858, 82],
]
const NEAR_BAND_TOP = HORIZON - 40
const NEAR_BAND_PARALLAX = 0.16
/** How fast a ledge puffin flies off as its slice starts to wobble, out and up, a tick. */
const FLEE_OUT = 2.4
const FLEE_UP = 1.6
/**
 * Puffins flying in, one every `ARRIVE_EVERY` ticks or so, at `FLY_SPEED`,
 * high over the sea, then swooping down into it, bobbing there a while
 * (`BOB_LEAST` to `BOB_LEAST + BOB_MORE` ticks), then diving under, over
 * `DIVE_TICKS`. Where they come down: the open sea either side of the stack.
 */
const ARRIVE_EVERY = 300
const FLY_SPEED = 2.6
const SWOOP_FROM = 0.55
const BOB_LEAST = 300
const BOB_MORE = 300
const DIVE_TICKS = 16
const OPEN_SEA = [
	[24, 150],
	[810, 936],
]
/** A claw at rest, out of Puffy's way: how much lower it sinks, at most, and over how far he comes up to it, in px. */
const CLAW_MAKES_WAY = 44
const CLAW_MAKES_WAY_RAMP = 40
/** Puffy, going under to swim round to the other side: how far down he goes, at most, in px. */
const PUFFY_SINK = 72
/** How many ticks each of his paddling frames shows: paddling along, and bobbing about. */
const PUFFY_STROKE = 10
const PUFFY_IDLE_STROKE = 26

/** Gulls, far off, crossing the sky: how many. */
const GULLS = 5

/** A number from a seed, the same every time, 0 to 1. */
function hash(n: number) {
	let h = Math.imul(n * 374761393 + 668265263, 1274126177)
	h ^= h >>> 13
	h = Math.imul(h, 1103515245)
	return ((h >>> 0) % 10000) / 10000
}

/**
 * Mr Claws, drawn: Mr Claws himself, risen up behind the sea stack, eyes
 * on what he's up to, his arms reaching out from him to his claws; the
 * sea stack, its edge slices wobbling and breaking off into the Sea as he
 * slams; shadows on its top under a claw coming down, arrows along it
 * for a sweep, and a marker over whoever a grab's after; his crab army;
 * his claws, in front of everyone; the Sea in front, over the stack's
 * foot and anyone in it; and splashes. Nothing, if the world's not a game
 * of it.
 */
export function createMrClaws(world: World) {
	const found = clawsOf(world)
	if (!found) return []
	const show: ClawsShow = found
	/** One picture over the whole arena: `type` says what it's in front of. */
	const layer = (
		id: string,
		type: string,
		paint: (
			ctx: CanvasRenderingContext2D,
			image: Parameters<typeof paintPicture>[1],
			now: number,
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
				paint(ctx, image, world.ticks())
			},
		})

	/** The Sea's edge at `x` across the screen, rippling. */
	const surface = (x: number, now: number) =>
		Math.round(
			(WATERLINE +
				2 * Math.sin(x / 37 + now / 20) +
				Math.sin(x / 13 - now / 11)) /
				CELL,
		) * CELL

	const stack = layer('sea-stack', 'boost', (ctx, image) => {
		const race = world.raceTicks()
		paintPicture(
			ctx,
			image,
			STACK_CORE,
			STACK_MIDDLE - CORE_HALF - ARENA_LEFT,
			STACK_ART_TOP,
			CORE_HALF * 2,
			STACK_ART_HEIGHT,
		)
		for (const side of [-1, 1]) {
			const slices = side < 0 ? STACK_SLICES_LEFT : STACK_SLICES_RIGHT
			for (let i = 0; i < SLICES; i++) {
				const { from } = sliceSpan(side, i)
				const x = from - ARENA_LEFT
				const fell = show.fell[i]
				const since = fell < 0 ? -1 : race - fell
				if (since < 0) {
					// Wobbling, about to go: shaking, quicker as it goes on.
					const wobble = show.wobble[i] < 0 ? -1 : race - show.wobble[i]
					const shake =
						wobble >= 0
							? (Math.floor(race / (wobble > 30 ? 2 : 4)) % 2 ? 1 : -1) * CELL
							: 0
					paintPicture(
						ctx,
						image,
						slices[i],
						x,
						STACK_ART_TOP + shake,
						SLICE,
						STACK_ART_HEIGHT,
					)
					continue
				}
				// Gone: falling, tipping outwards, down into the Sea.
				const drop = 0.5 * SLICE_GRAVITY * since * since
				if (STACK_ART_TOP + drop > VIEW_HEIGHT) continue
				ctx.save()
				ctx.translate(x + (side < 0 ? 0 : SLICE), STACK_ART_TOP + drop)
				ctx.rotate(side * since * SLICE_TURN)
				paintPicture(
					ctx,
					image,
					slices[i],
					side < 0 ? 0 : -SLICE,
					0,
					SLICE,
					STACK_ART_HEIGHT,
				)
				ctx.restore()
			}
		}
	})

	const sea = layer('sea-stack-sea', 'foreground', (ctx, _image, now) => {
		// The Sea, over everything under its edge, see-through; and foam
		// along its edge, broken. Each filled the once: as strips, side by
		// side, they'd show a hairline between each.
		const cells = cellBatch(ctx)
		cells.fillStyle = seeThrough(SEA_STACK_SEA, SEA_OVER)
		for (let x = 0; x < VIEW_WIDTH; x += CELL * 2) {
			const top = surface(x, now)
			cells.fillRect(x, top, CELL * 2, VIEW_HEIGHT - top)
		}
		cells.fillStyle = SEA_STACK_FOAM
		for (let x = 0; x < VIEW_WIDTH; x += CELL * 2)
			if ((x / (CELL * 2) + Math.floor(now / 16)) % 5 !== 0)
				cells.fillRect(x, surface(x, now) - CELL, CELL * 2, CELL)
		cells.flush()
	})

	/** A splash at `x` across the screen, `t` ticks in, `big` for a lump of cliff. */
	function paintSplash(
		ctx: CanvasRenderingContext2D,
		x: number,
		t: number,
		big: number,
	) {
		const fade = 1 - t / SPLASH_TICKS
		ctx.fillStyle = SEA_STACK_FOAM
		// The column, up and falling back.
		if (t < 14) {
			const tall =
				Math.round(((t < 6 ? t * 6 : (14 - t) * 4.5) * big) / CELL) * CELL
			const wide = Math.round((12 * big) / CELL) * CELL
			// Rows narrowing to the top, a cell wider here and there, some
			// missing, and see-through higher up: spray, not a wall.
			for (let row = 0; row < tall; row += CELL * 2) {
				if (hash(row * 3 + t) < 0.25) continue
				const taper = 1 - (row / Math.max(tall, 1)) * 0.6
				const w =
					Math.max(CELL * 2, Math.round((wide * taper) / CELL) * CELL) +
					(hash(row + t) < 0.3 ? CELL : 0)
				ctx.globalAlpha = 0.9 * (1 - (row / Math.max(tall, 1)) * 0.6)
				ctx.fillRect(
					Math.round(x / CELL) * CELL - w / 2,
					WATERLINE - row - CELL * 2,
					w,
					CELL * 2,
				)
			}
		}
		// Drops, flung up and out, and down again.
		ctx.globalAlpha = fade
		for (let k = 0; k < SPLASH_DROPS * big; k++) {
			const out = ((k * 7) % SPLASH_DROPS) / (SPLASH_DROPS - 1) - 0.5
			const up = 5 + ((k * 5) % 4)
			const dx = x + out * 6 * big * t
			const dy = WATERLINE - (up * t - 0.35 * t * t)
			if (dy > WATERLINE) continue
			const size = k % 3 ? CELL : CELL * 2
			ctx.fillRect(
				Math.round(dx / CELL) * CELL,
				Math.round(dy / CELL) * CELL,
				size,
				size,
			)
		}
		// A ring of foam spreading out on the water.
		const ring = Math.round(((12 + t * 1.6) * big) / CELL) * CELL
		ctx.fillRect(Math.round(x / CELL) * CELL - ring - 6, WATERLINE, 8, CELL)
		ctx.fillRect(Math.round(x / CELL) * CELL + ring - 2, WATERLINE, 8, CELL)
		ctx.globalAlpha = 1
	}

	const effects = layer('claws-effects', 'foreground', (ctx, _image, now) => {
		// Splashes: anyone going in, crabs, a slam's spray; and slices of the stack.
		for (const splash of show.splashes) {
			const t = now - splash.at
			if (t < 0 || t >= SPLASH_TICKS) continue
			if (splash.big === 0) continue
			paintSplash(ctx, splash.x - ARENA_LEFT, t, splash.big ?? 1)
		}
		const race = world.raceTicks()
		for (let i = 0; i < SLICES; i++) {
			if (show.fell[i] < 0) continue
			const t = race - show.fell[i] - SLICE_SPLASHES
			if (t < 0 || t >= SPLASH_TICKS) continue
			for (const side of [-1, 1]) {
				const { from } = sliceSpan(side, i)
				paintSplash(ctx, from + SLICE / 2 - ARENA_LEFT + side * 12, t, 1.8)
			}
		}
	})

	/**
	 * A puffin stood up, `seed` its own, fidgeting: turning round every so
	 * often, blinking, and now and again stretching a wing.
	 */
	function idlePuffin(seed: number, now: number) {
		const t = now + Math.floor(hash(seed) * 1000)
		const stretching = t % 640 >= 400 && t % 640 < 436
		const picture = stretching
			? Math.floor(t / 6) % 2
				? PUFFIN_STRETCH
				: PUFFIN_STAND
			: t % 210 < 7
				? PUFFIN_BLINK
				: PUFFIN_STAND
		const flip = Math.floor(t / (360 + seed * 40)) % 2 === 1
		return { picture, flip }
	}

	/** `picture`, `width` by `height`, its top left at `x`, `y`, turned to face right if `flip`. */
	function paintBird(
		ctx: CanvasRenderingContext2D,
		image: Parameters<typeof paintPicture>[1],
		picture: string,
		x: number,
		y: number,
		width: number,
		height: number,
		flip: boolean,
	) {
		const left = Math.round(x / CELL) * CELL
		const top = Math.round(y / CELL) * CELL
		if (!flip) {
			paintPicture(ctx, image, picture, left, top, width, height)
			return
		}
		ctx.save()
		ctx.translate(left + width, top)
		ctx.scale(-1, 1)
		paintPicture(ctx, image, picture, 0, 0, width, height)
		ctx.restore()
	}

	/** A puffin flying in, the `k`th: where it's from, where it comes down, and when. */
	function arrival(k: number) {
		const from = hash(k * 5 + 1) < 0.5 ? -1 : 1
		const lands = hash(k * 5 + 2) < 0.6 ? from : -from
		const [low, high] = OPEN_SEA[lands < 0 ? 0 : 1]
		const landX = low + hash(k * 5 + 3) * (high - low)
		const startX = from < 0 ? -PUFFIN_FLY_WIDTH : VIEW_WIDTH
		const cruise = 140 + hash(k * 5 + 4) * 90
		const start = k * ARRIVE_EVERY + Math.floor(hash(k * 5) * 150)
		const flight = Math.abs(landX - startX) / FLY_SPEED
		const bob = BOB_LEAST + Math.floor(hash(k * 5 + 6) * BOB_MORE)
		return { startX, landX, cruise, start, flight, bob }
	}

	/** The puffins flying in that are about at `now`: each's arrival, and how far it is through its time. */
	function arrivals(now: number) {
		const last = Math.floor(now / ARRIVE_EVERY)
		const about = []
		for (let k = Math.max(0, last - 4); k <= last; k++) {
			const a = arrival(k)
			const t = now - a.start
			if (t >= 0 && t < a.flight + a.bob + DIVE_TICKS) about.push({ k, a, t })
		}
		return about
	}

	/** The near horizon's puffins, and gulls crossing the sky, behind everything. */
	const distant = layer('distant-birds', 'scenery', (ctx, image, now) => {
		const off = Math.round(-world.camera() * NEAR_BAND_PARALLAX)
		BAND_PUFFINS.forEach(([x, y], i) => {
			const { picture, flip } = idlePuffin(i + 11, now)
			for (const wrap of [0, SEA_STACK_NEAR_WIDTH])
				paintBird(
					ctx,
					image,
					picture,
					x + off - wrap,
					NEAR_BAND_TOP + y,
					PUFFIN_STAND_WIDTH,
					PUFFIN_STAND_HEIGHT,
					flip,
				)
		})
		for (let i = 0; i < GULLS; i++) {
			const speed = 0.25 + hash(i * 3 + 40) * 0.35
			const way = hash(i * 3 + 41) < 0.5 ? -1 : 1
			const span = VIEW_WIDTH + GULL_WIDTH * 4
			const across =
				((((hash(i * 3 + 42) * span + now * speed * way) % span) + span) %
					span) -
				GULL_WIDTH * 2
			const y = 70 + hash(i * 7 + 43) * 90 + Math.sin((now + i * 90) / 70) * 4
			// Flapping, wings up, level, down, level; or now and then gliding, level.
			const gliding = Math.floor((now + i * 77) / 90) % 3 === 0
			const flap = [0, 1, 2, 1][Math.floor((now + i * 5) / 6) % 4]
			paintBird(
				ctx,
				image,
				GULL_FRAMES[gliding ? 1 : flap],
				across,
				y,
				GULL_WIDTH,
				GULL_HEIGHT,
				false,
			)
		}
	})

	/** The stack's ledge puffins, and puffins flying in, in front of the stack, behind everyone. */
	const puffins = layer('puffins', 'boost', (ctx, image, now) => {
		const race = world.raceTicks()
		const flapping = Math.floor(now / 5) % 2
		PUFFIN_LEDGES.forEach((ledge, i) => {
			const x = STACK_MIDDLE - STACK_HALF + ledge.left - ARENA_LEFT
			const top = STACK_ART_TOP + ledge.feet - PUFFIN_STAND_HEIGHT
			// On a slice of the stack that's about to go: off it flies, out and up, as it starts to wobble.
			const middle =
				STACK_MIDDLE - STACK_HALF + ledge.left + PUFFIN_STAND_WIDTH / 2
			let flees: { side: number; at: number } | undefined
			for (const side of [-1, 1])
				for (let j = 0; j < SLICES; j++) {
					const { from, to } = sliceSpan(side, j)
					if (middle >= from && middle < to)
						flees = { side, at: show.wobble[j] }
				}
			const gone =
				flees && flees.at >= 0 && race >= flees.at ? race - flees.at : -1
			if (gone < 0) {
				const { picture, flip } = idlePuffin(i + 1, now)
				paintBird(
					ctx,
					image,
					picture,
					x,
					top,
					PUFFIN_STAND_WIDTH,
					PUFFIN_STAND_HEIGHT,
					flip,
				)
				return
			}
			const side = flees?.side ?? 1
			paintBird(
				ctx,
				image,
				PUFFIN_FLY[flapping],
				x + side * gone * FLEE_OUT,
				top - gone * FLEE_UP,
				PUFFIN_FLY_WIDTH,
				PUFFIN_FLY_HEIGHT,
				side > 0,
			)
		})
		for (const { k, a, t } of arrivals(now)) {
			const right = a.landX > a.startX
			if (t < a.flight) {
				// In, high over the sea, flapping; then swooping down to it, wings up.
				const p = t / a.flight
				const x = a.startX + (a.landX - a.startX) * p
				const swoop = Math.max(0, (p - SWOOP_FROM) / (1 - SWOOP_FROM))
				const y =
					a.cruise + (WATERLINE - PUFFIN_FLY_HEIGHT - a.cruise) * swoop * swoop
				paintBird(
					ctx,
					image,
					PUFFIN_FLY[swoop > 0 && swoop < 0.8 ? 0 : flapping],
					x,
					y,
					PUFFIN_FLY_WIDTH,
					PUFFIN_FLY_HEIGHT,
					right,
				)
				continue
			}
			// On the water, bobbing, drifting, turning round now and then; then diving under.
			const on = t - a.flight
			const diving = Math.max(0, on - a.bob)
			const x = a.landX - PUFFIN_SWIM_WIDTH / 2 + Math.sin(on / 90 + k) * 6
			const y =
				WATERLINE +
				2 -
				PUFFIN_SWIM_HEIGHT +
				Math.round(Math.sin(on / 18 + k) * 0.8) * CELL +
				diving * 1.2
			const flip = Math.floor((on + k * 50) / 240) % 2 === 0 ? right : !right
			paintBird(
				ctx,
				image,
				PUFFIN_SWIM,
				x,
				y,
				PUFFIN_SWIM_WIDTH,
				PUFFIN_SWIM_HEIGHT,
				flip,
			)
		}
	})

	/**
	 * Puffy, out in the Sea, behind anyone in it and whoever's on his back:
	 * paddling, quicker going along; stopped, looking through his
	 * telescope; or going down under it and coming up the other side.
	 */
	let puffyWasX = show.puffy.x
	const puffyAfloat = layer('puffy-afloat', 'corgi', (ctx, image, now) => {
		const p = show.puffy
		const going = Math.abs(p.x - puffyWasX) > 0.3 || p.rider >= 0
		puffyWasX = p.x
		const under =
			p.underSince >= 0 ? puffyUnder(world.raceTicks() - p.underSince) : 0
		if (under >= 1) return
		const picture =
			p.lookingSince >= 0
				? PUFFY_LOOK
				: PUFFY_PADDLE[
						Math.floor(now / (going ? PUFFY_STROKE : PUFFY_IDLE_STROKE)) % 2
					]
		paintBird(
			ctx,
			image,
			picture,
			p.x - ARENA_LEFT - PUFFY_MIDDLE,
			WATERLINE -
				PUFFY_AFLOAT_WATERLINE +
				puffyBob(now) +
				Math.round(under * PUFFY_SINK),
			PUFFY_AFLOAT_WIDTH,
			PUFFY_AFLOAT_HEIGHT,
			p.facing > 0,
		)
	})

	/** A splash as each puffin comes down into the sea, and a little one as it dives. */
	const birdSplashes = layer(
		'puffin-splashes',
		'foreground',
		(ctx, _image, now) => {
			for (const { k, a, t } of arrivals(now)) {
				const landed = t - a.flight
				if (landed >= 0 && landed < SPLASH_TICKS)
					paintSplash(ctx, a.landX, landed, 0.5)
				const dived = landed - a.bob
				if (dived >= 0 && dived < SPLASH_TICKS)
					paintSplash(ctx, a.landX + Math.sin(a.bob / 90 + k) * 6, dived, 0.3)
			}
		},
	)

	// --- Mr Claws himself ------------------------------------------------------

	/** `px` snapped to his grid. */
	const snap = (px: number) => Math.round(px / BOSS_CELL) * BOSS_CELL
	/** Where his top left is, on the screen: rising up out of the Sea after "Go!", then bobbing a little. */
	function bossAt(now: number) {
		const race = world.raceTicks()
		const rising = Math.min(1, race / BOSS_RISES)
		const sunk = (1 - rising * rising * (3 - 2 * rising)) * BOSS_SUNK
		const bob = Math.floor(now / 40) % 2 ? BOSS_CELL : 0
		return {
			x: snap(STACK_MIDDLE - ARENA_LEFT - BOSS_WIDTH / 2),
			y: snap(WATERLINE + 8 - BOSS_HEIGHT + sunk) + bob,
		}
	}
	/**
	 * How much lower a claw at rest sits in the Sea, `side`'s, out of
	 * Puffy's way: sunk right down while he's under it, for him and whoever's
	 * riding him to be seen, and back up as he goes.
	 */
	function clawMakesWay(side: number) {
		const p = show.puffy
		const up =
			1 - (p.underSince >= 0 ? puffyUnder(world.raceTicks() - p.underSince) : 0)
		const off = Math.abs(p.x - restX(side)) - CLAW_SIDE_WIDTH / 2 - PUFFY_MIDDLE
		const near = Math.max(0, Math.min(1, 1 - off / CLAW_MAKES_WAY_RAMP))
		return Math.round((near * up * CLAW_MAKES_WAY) / CELL) * CELL
	}
	/** Every claw, as it's drawn just now: those in his Moves, and either not in one, at rest, half sunk at the screen's edge. */
	function allClaws(now: number): ClawAt[] {
		const race = world.raceTicks()
		const out: ClawAt[] = []
		const busy = new Set<number>()
		for (const m of show.moves)
			for (const claw of clawsAt(m, race)) {
				out.push(claw)
				busy.add(claw.side)
			}
		for (const side of [-1, 1]) {
			if (busy.has(side)) continue
			const back = race - show.restFrom[side < 0 ? 0 : 1]
			const rising = Math.max(0, 1 - back / REST_RISES)
			out.push({
				side,
				x: restX(side),
				y:
					REST_Y +
					rising * 140 +
					clawMakesWay(side) +
					(Math.floor((now + (side > 0 ? 30 : 0)) / 36) % 2 ? BOSS_CELL : 0) +
					// Under the Sea till he's up out of it.
					(1 - Math.min(1, race / BOSS_RISES)) * 140,
				look: 'side',
				open: false,
				facing: -side,
			})
		}
		return out
	}
	/** A claw's picture, size and top left on the screen, and its wrist, where its arm joins it. */
	function clawPicture(claw: ClawAt) {
		const side = claw.look === 'side'
		const width = side ? CLAW_SIDE_WIDTH : CLAW_DOWN_WIDTH
		const height = side ? CLAW_SIDE_HEIGHT : CLAW_DOWN_HEIGHT
		const left = snap(claw.x - ARENA_LEFT - width / 2)
		const top = snap(claw.y - height)
		const flip = side && claw.facing < 0
		const wrist = side
			? {
					x: left + (flip ? width - CLAW_SIDE_WRIST.x : CLAW_SIDE_WRIST.x),
					y: top + CLAW_SIDE_WRIST.y,
				}
			: { x: left + CLAW_DOWN_WRIST.x, y: top + CLAW_DOWN_WRIST.y }
		const src = side
			? claw.open
				? CLAW_SIDE_OPEN
				: CLAW_SIDE_SHUT
			: claw.open
				? CLAW_DOWN_OPEN
				: CLAW_DOWN_SHUT
		return { src, width, height, left, top, flip, wrist }
	}
	/** What he's looking at, across and down the screen: whatever's coming, newest first; or the nearest player. */
	function lookingAt(): { x: number; y: number } | undefined {
		const race = world.raceTicks()
		for (let i = show.moves.length - 1; i >= 0; i--) {
			const m = show.moves[i]
			if (m.kind === 'army') {
				const crab = show.crabs[0]
				if (crab) return { x: crab.x - ARENA_LEFT, y: crab.y }
				continue
			}
			const [claw] = clawsAt(m, race)
			if (claw) return { x: claw.x - ARENA_LEFT, y: claw.y - 30 }
		}
		return undefined
	}
	/** Roaring: calling his army, or slamming. */
	function roaring() {
		const race = world.raceTicks()
		return show.moves.some((m) => {
			const stage = stageAt(m, race)?.stage
			return (
				(m.kind === 'army' && stage === 'call') ||
				(m.kind === 'slam' && (stage === 'fall' || stage === 'hold'))
			)
		})
	}

	const boss = layer('mr-claws', 'platform', (ctx, image, now) => {
		const at = bossAt(now)
		ctx.save()
		ctx.filter = BACKLIT
		// His arms first, behind him and everything: knuckle on knuckle, from
		// his shoulder out to each claw's wrist.
		for (const claw of allClaws(now)) {
			const { wrist } = clawPicture(claw)
			const shoulder = BOSS_SHOULDERS[claw.side < 0 ? 0 : 1]
			const sx = at.x + shoulder.x
			const sy = at.y + shoulder.y
			const steps = Math.max(
				1,
				Math.ceil(Math.hypot(wrist.x - sx, wrist.y - sy) / KNUCKLE_STEP),
			)
			for (let k = 0; k <= steps; k++) {
				const p = k / steps
				paintPicture(
					ctx,
					image,
					k % 2 ? ARM_KNUCKLE_SHADE : ARM_KNUCKLE,
					snap(sx + (wrist.x - sx) * p - ARM_KNUCKLE_SIZE / 2),
					snap(sy + (wrist.y - sy) * p - ARM_KNUCKLE_SIZE / 2),
					ARM_KNUCKLE_SIZE,
					ARM_KNUCKLE_SIZE,
				)
			}
		}
		paintPicture(
			ctx,
			image,
			roaring() ? BOSS_ROAR : BOSS_CALM,
			at.x,
			at.y,
			BOSS_WIDTH,
			BOSS_HEIGHT,
		)
		ctx.restore()
		// His eyes: glaring while he's up to something, blinking now and then
		// while he's not, and looking at whatever he's up to.
		const target = lookingAt()
		const angry = show.moves.length > 0 || roaring()
		const blinking = !angry && now % 220 < 7
		BOSS_EYES.forEach((eye, i) => {
			const x = at.x + eye.x
			const y = at.y + eye.y
			if (blinking) {
				paintPicture(ctx, image, EYE_BLINK, x, y, EYE_WIDTH, EYE_HEIGHT)
				return
			}
			if (angry && i === 1) {
				ctx.save()
				ctx.translate(x + EYE_WIDTH, y)
				ctx.scale(-1, 1)
				paintPicture(ctx, image, EYE_ANGRY, 0, 0, EYE_WIDTH, EYE_HEIGHT)
				ctx.restore()
			} else
				paintPicture(
					ctx,
					image,
					angry ? EYE_ANGRY : EYE,
					x,
					y,
					EYE_WIDTH,
					EYE_HEIGHT,
				)
			const middle = { x: x + PUPIL_MIDDLE.x, y: y + PUPIL_MIDDLE.y }
			let dx = 0
			let dy = 0
			if (target) {
				const along = target.x - middle.x
				const down = target.y - middle.y
				const far = Math.hypot(along, down) || 1
				dx = (along / far) * PUPIL_REACH
				// Not up under a glaring lid: level, or down.
				dy = Math.max(angry ? 0 : -PUPIL_REACH, (down / far) * PUPIL_REACH)
			}
			ctx.fillStyle = PUPIL
			ctx.fillRect(
				snap(middle.x + dx - PUPIL_SIZE / 2),
				snap(middle.y + dy - PUPIL_SIZE / 2),
				PUPIL_SIZE,
				PUPIL_SIZE,
			)
		})
	})

	/** His claws, in front of everyone: those in his Moves, and those at rest. */
	const claws = layer('mr-claws-claws', 'flyer', (ctx, image, now) => {
		for (const claw of allClaws(now)) {
			const { src, width, height, left, top, flip } = clawPicture(claw)
			if (top > VIEW_HEIGHT) continue
			if (!flip) {
				paintPicture(ctx, image, src, left, top, width, height)
				continue
			}
			ctx.save()
			ctx.translate(left + width, top)
			ctx.scale(-1, 1)
			paintPicture(ctx, image, src, 0, 0, width, height)
			ctx.restore()
		}
	})

	/**
	 * A shadow on the rock's top, `half` either side of `x` (on the screen),
	 * `dark` 0 to 1; and, `marked`, a red post at either end of it, how far
	 * it'll reach.
	 */
	function paintShadow(
		ctx: CanvasRenderingContext2D,
		x: number,
		half: number,
		dark: number,
		marked = false,
	) {
		// Stepped, an oval seen edge on: narrower top and bottom.
		const rows = [0.55, 0.85, 1, 0.85, 0.55]
		ctx.fillStyle = `rgba(${SHADOW}, ${(0.4 + 0.45 * dark).toFixed(2)})`
		rows.forEach((wide, j) => {
			const w = Math.round((half * 2 * wide) / CELL) * CELL
			ctx.fillRect(
				Math.round((x - w / 2) / CELL) * CELL,
				// On the grass along the top, under everyone's feet.
				STACK_TOP - CELL + j * CELL,
				w,
				CELL,
			)
		})
		if (!marked) return
		for (const side of [-1, 1]) {
			const post = Math.round((x + side * half) / CELL) * CELL
			ctx.fillStyle = MARK
			ctx.fillRect(post - CELL, STACK_TOP - CELL * 6, CELL * 2, CELL * 6)
			ctx.fillStyle = MARK_SHADE
			ctx.fillRect(post - CELL, STACK_TOP - CELL, CELL * 2, CELL)
		}
	}
	/** An arrow head, `size` cells, pointing `way` (1 right, -1 left, 2 down), its point at `x`, `y`. */
	function paintArrow(
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		way: number,
		size: number,
		fill: string,
		shade: string,
	) {
		for (let k = 0; k < size; k++) {
			const reach = size - k
			ctx.fillStyle = k === size - 1 ? shade : fill
			if (way === 2)
				ctx.fillRect(
					Math.round(x / CELL) * CELL - reach * CELL + CELL,
					Math.round(y / CELL) * CELL - (k + 1) * CELL,
					(reach * 2 - 1) * CELL,
					CELL,
				)
			else
				ctx.fillRect(
					Math.round(x / CELL) * CELL - way * (k + 1) * CELL,
					Math.round(y / CELL) * CELL - reach * CELL + CELL,
					CELL,
					(reach * 2 - 1) * CELL,
				)
		}
	}

	/**
	 * What's coming, on the rock, behind everyone: a claw's shadow growing
	 * under it as it's about to come down, a marker over whoever a grab's
	 * after, arrows along the rock, at the height it's coming, for a sweep.
	 */
	const warnings = layer('mr-claws-warnings', 'boost', (ctx, _image, now) => {
		const race = world.raceTicks()
		for (const m of show.moves) {
			const at = stageAt(m, race)
			if (!at) continue
			const { stage, since, ticks } = at
			const p = ticks > 0 ? since / ticks : 1
			const x = m.x - ARENA_LEFT
			if (m.kind === 'slam') {
				if (stage === 'rise') paintShadow(ctx, x, SLAM_HALF * 0.5 * p, 0.2)
				if (stage === 'aim')
					paintShadow(
						ctx,
						x,
						SLAM_HALF * (0.5 + 0.5 * p),
						0.2 + 0.8 * p,
						Math.floor(since / 6) % 2 === 0 || ticks - since < 24,
					)
				if (stage === 'fall') paintShadow(ctx, x, SLAM_HALF, 1, true)
				// Dust thrown up and out either side as it lands.
				if (stage === 'hold' && since < DUST_TICKS) {
					ctx.fillStyle = DUST
					ctx.globalAlpha = 1 - since / DUST_TICKS
					for (let k = 0; k < 6; k++)
						for (const side of [-1, 1]) {
							const out = SLAM_HALF + since * (2 + k * 0.7)
							const up = (4 + k * 3) * since - 0.4 * since * since
							if (up < 0) continue
							ctx.fillRect(
								Math.round((x + side * out) / CELL) * CELL,
								Math.round((STACK_TOP - up - k * 2) / CELL) * CELL,
								k % 2 ? CELL : CELL * 2,
								k % 2 ? CELL : CELL * 2,
							)
						}
					ctx.globalAlpha = 1
				}
			}
			if (m.kind === 'grab') {
				const coming =
					stage === 'rise' ||
					stage === 'follow' ||
					stage === 'lock' ||
					stage === 'plunge'
				if (coming)
					paintShadow(
						ctx,
						x,
						GRAB_HALF,
						stage === 'lock' || stage === 'plunge' ? 1 : 0.5,
						stage === 'lock' || stage === 'plunge',
					)
				// Over whoever it's after: a red arrow, bobbing, flashing as it stops.
				const prey = world.racers[m.prey]
				if (
					prey &&
					(stage === 'rise' || stage === 'follow' || stage === 'lock') &&
					(stage !== 'lock' || Math.floor(since / 4) % 2 === 0)
				) {
					const head =
						prey.body.feetY - prey.runner.sprite.height * RUNNER_SCALE
					paintArrow(
						ctx,
						prey.body.x - ARENA_LEFT,
						head - 60 + (Math.floor(now / 10) % 2 ? CELL : 0),
						2,
						5,
						MARK,
						MARK_SHADE,
					)
				}
			}
			if (
				(m.kind === 'sweep' || m.kind === 'duck' || m.kind === 'clap') &&
				(stage === 'rise' || stage === 'aim') &&
				Math.floor(since / 8) % 2 === 0
			) {
				// Arrows along the rock, from the claw in, the way it'll come,
				// at its height: low for a jump, high for a duck.
				const y = m.kind === 'duck' ? HIGH_Y - 20 : STACK_TOP - 14
				const sides = m.kind === 'clap' ? [-1, 1] : [m.side]
				for (const side of sides) {
					const edge =
						STACK_MIDDLE -
						ARENA_LEFT +
						side * Math.min(STACK_HALF, Math.abs(m.x - STACK_MIDDLE) - 70)
					for (let k = 0; k < 3; k++)
						paintArrow(
							ctx,
							edge - side * (26 + k * 22),
							y,
							-side,
							4,
							ARROW,
							ARROW_SHADE,
						)
				}
			}
		}
	})

	/** His crab army: climbing the cliffs, scuttling about the top, falling off, flung. */
	const crabs = layer('mr-claws-crabs', 'boost', (ctx, image, now) => {
		for (const crab of show.crabs) {
			const moving = crab.stage !== 'fall' && crab.stage !== 'flung'
			const frame =
				CRAB_FRAMES[moving ? Math.floor((now + crab.id * 3) / 5) % 2 : 0]
			const left =
				Math.round((crab.x - ARENA_LEFT - CRAB_WIDTH / 2) / CELL) * CELL
			const top = Math.round((crab.y - CRAB_HEIGHT) / CELL) * CELL
			if (crab.stage === 'flung') {
				// Flipped over, legs up.
				ctx.save()
				ctx.translate(left, top + CRAB_HEIGHT)
				ctx.scale(1, -1)
				paintPicture(ctx, image, frame, 0, 0, CRAB_WIDTH, CRAB_HEIGHT)
				ctx.restore()
				continue
			}
			paintPicture(ctx, image, frame, left, top, CRAB_WIDTH, CRAB_HEIGHT)
		}
	})

	return [
		distant,
		boss,
		stack,
		puffins,
		puffyAfloat,
		warnings,
		crabs,
		claws,
		sea,
		effects,
		birdSplashes,
	]
}
