import { createController, createObjectSignal } from 'scoopjs'
import {
	COFFIN,
	COFFIN_HEIGHT,
	COFFIN_WIDTH,
	CRYPT_FLOOR,
	CRYPT_GLOW,
	CRYPT_SEAM,
	CRYPT_STONE,
	CRYPT_STONE_LIT,
	CRYPT_STONE_SHADE,
} from '../courses/kit/halloweenCrypt'
import type { Secret, SecretLook } from '../courses/types'
import { PATH_FRONT, TICK_MS } from '../game/constants'
import { underground, underside } from '../game/secret'
import type { World } from '../game/world'
import { COVER_FADE_MS } from './Backdrop'
import { paintPicture } from './paint/picture'
import type { Painting } from './secret'

/**
 * Halloween Town's coffin, and the vampire's crypt it sinks into (see
 * `SecretCoffin`): the coffin, on its hill, sliding, sinking; the crypt's
 * stone, its vaults and its pillars, lit red low down; the earth over it,
 * hiding it till anyone's down there; and its cave mouth at the foot of
 * the drop, always to be seen into.
 */

/** How far apart the crypt's pillars are, and how wide, and how far down its vaults spring from. */
const BAY = 220
const PILLAR = 16
const SPRING = 50
/** Its stone, in courses of blocks this tall, and this long. */
const COURSE = 16
const BLOCK = 32

/** How far its vault drops, `x` along a bay from its start: an arch, low at the pillars. */
const archDrop = (from: number, x: number) => {
	const t = (((x - from) % BAY) + BAY) % BAY
	const u = (t - BAY / 2) / (BAY / 2)
	return Math.round((SPRING * u * u) / 2) * 2
}

/**
 * The crypt: dark stone, in courses of blocks, each lit along its top;
 * pointed vaults sprung from pillars along it; a red glow low down along
 * its floor; and its floor, old stone flags. Only as far as its cave
 * mouth: past that, the course's own.
 */
export function paintCrypt(painting: Painting, art: SecretLook) {
	const { secret, roof, floor, random, rect, glow } = painting
	const from = secret.from
	const to = art.mouth?.x ?? secret.to
	// The wall, in courses of blocks, every other course stepped half a block.
	rect(from, roof, to - from, floor - roof, CRYPT_STONE)
	for (let y = roof; y < floor; y += COURSE) {
		const step = ((y - roof) / COURSE) % 2 ? BLOCK / 2 : 0
		rect(from, y, to - from, 2, CRYPT_STONE_LIT)
		rect(from, y + COURSE - 2, to - from, 2, CRYPT_SEAM)
		for (let x = from - step; x < to; x += BLOCK)
			if (x > from) rect(x, y, 2, COURSE, CRYPT_SEAM)
	}
	// Its vaults, darker up in them, between its pillars.
	for (let x = from; x < to; x += 4) {
		const drop = archDrop(from, x)
		rect(x, roof, 4, SPRING - drop + 6, CRYPT_STONE_SHADE)
		rect(x, roof + SPRING - drop + 6, 4, 2, CRYPT_SEAM)
	}
	// Its pillars.
	for (let x = from + BAY; x < to - BAY / 3; x += BAY) {
		rect(x - PILLAR / 2, roof, PILLAR, floor - roof, CRYPT_STONE_LIT)
		rect(x - PILLAR / 2 + 4, roof, PILLAR - 8, floor - roof, CRYPT_STONE)
		rect(x + PILLAR / 2 - 2, roof, 2, floor - roof, CRYPT_STONE_SHADE)
		rect(x - PILLAR / 2 - 2, floor - 8, PILLAR + 4, 8, CRYPT_STONE_LIT)
	}
	// A red glow, low down, all along it.
	for (let x = from + 60; x < to; x += 120 + Math.round(random() * 4) * 10)
		glow(x, floor - 20, 90, CRYPT_GLOW)
	// Its floor: stone flags, their joints.
	rect(from, floor, to - from, 2, CRYPT_STONE_LIT)
	rect(from, floor + 2, to - from, PATH_FRONT + 4, CRYPT_FLOOR)
	for (let x = from + 18; x < to; x += 28 + Math.round(random() * 4) * 6)
		rect(x, floor + 2, 2, PATH_FRONT + 4, CRYPT_SEAM)
}

/** Where the crypt's hollow is to be painted: only under the course, up to its cave mouth. */
export function cryptBounds(secret: Secret, art: SecretLook, roof: number) {
	return {
		left: secret.from,
		right: art.mouth?.x ?? secret.to,
		top: roof - 2,
		bottom: secret.floor + PATH_FRONT + 6,
	}
}

/**
 * Over the crypt: the earth under the course, hiding it till anyone's
 * down in it, then fading away, as a Cave's cover does; and its cave
 * mouth, at the foot of the drop, always there to see into, the vampire
 * waiting just inside it.
 */
export function createCryptCover(
	world: World,
	secret: Secret,
	art: SecretLook,
) {
	const mouth = art.mouth
	if (!mouth) return []
	const from = secret.from
	const to = mouth.x - mouth.width
	const bottom = secret.floor + PATH_FRONT + 6
	const top = Math.min(underside(world, from), underside(world, to)) - 2
	/** The tick it opened on, as a Cave's cover fades: held, paused. */
	let openedAt: number | undefined
	const opened = () => {
		if (openedAt !== undefined) return true
		if (!world.racers.some(({ body }) => underground(world, body))) return false
		openedAt = Math.max(0, world.ticks())
		return true
	}
	const shape = new Path2D()
	for (let x = from; x < to; x += 4) {
		const y = underside(world, x)
		shape.rect(x - from, y - top, 4, bottom - y)
	}
	/** Its turf, one path a colour, in the cover's own coordinates. */
	const turf = new Map<string, Path2D>()
	for (const [x, y, w, h, fill] of mouth.coverRects ?? []) {
		const path = turf.get(fill) ?? new Path2D()
		turf.set(fill, path)
		path.rect(x - from, y - top, w, h)
	}
	const cover = createController({
		init: () => ({
			id: 'crypt-cover',
			type: 'secret-cover',
			x: () => from,
			y: () => top,
			width: () => to - from,
			height: () => bottom - top,
		}),
		draw: ({ ctx }) => {
			opened()
			const shown =
				openedAt === undefined
					? 1
					: 1 -
						((Math.max(0, world.ticks()) - openedAt) * TICK_MS) / COVER_FADE_MS
			if (shown <= 0) return
			ctx.save()
			ctx.globalAlpha = shown
			ctx.fillStyle = mouth.cover
			ctx.fill(shape)
			if (turf.size) {
				ctx.save()
				ctx.clip(shape)
				for (const [fill, path] of turf) {
					ctx.fillStyle = fill
					ctx.fill(path)
				}
				ctx.restore()
			}
			ctx.restore()
		},
	})
	const arch = createController({
		init: () => ({
			id: 'crypt-mouth',
			type: 'secret-cover',
			x: () => mouth.x - mouth.width,
			y: () => secret.floor + 4 - mouth.height,
			width: () => mouth.width,
			height: () => mouth.height,
		}),
		draw: ({ ctx, image }) =>
			paintPicture(ctx, image, mouth.asset, 0, 0, mouth.width, mouth.height),
	})
	return [cover, arch]
}

/** Dirt kicked up round the coffin as it sinks: earth, lit and in shadow, and the turf torn up with it. */
const EARTH = '#5e4938'
const EARTH_LIT = '#6e5642'
const EARTH_DARK = '#413126'
const TURF = '#2c3427'
const EARTH_DEEP = '#2b2018'
const DIRT = [EARTH_DEEP, TURF, EARTH_DARK, EARTH_LIT]
/** How many clods are flying off each end at once, and how long each flies. */
const CLODS = 7
const CLOD_TICKS = 16
/** How far its box reaches past the coffin's ends, and up over the ground, for them. */
const DIRT_REACH = 28
const DIRT_HIGH = 34

/**
 * The ground round the coffin as it sinks (see `SecretCoffin`): a few
 * clods of dirt kicked up off either end of it as it grinds down into the
 * ground, and a little heaped against its ends. In front of it.
 */
function createCoffinEarth(world: World) {
	const coffin = world.coffin
	if (!coffin) return []
	const width = COFFIN_WIDTH + DIRT_REACH * 2
	return [
		createController({
			init: () => ({
				id: 'coffin-earth',
				type: 'cart',
				...createObjectSignal(coffin.x - width / 2, 'x'),
				...createObjectSignal(coffin.y - DIRT_HIGH, 'y'),
				width: () => width,
				height: () => DIRT_HIGH + 4,
			}),
			draw: ({ ctx }) => {
				if (coffin.state !== 'sinking') return
				const now = Math.max(0, world.ticks())
				const ground = DIRT_HIGH
				for (const side of [-1, 1]) {
					const end = width / 2 + (side * COFFIN_WIDTH) / 2
					// A little heaped against its end, pushed up as it goes down.
					ctx.fillStyle = EARTH_DARK
					ctx.fillRect(Math.round(end - 3), ground - 2, 6, 2)
					ctx.fillStyle = EARTH_LIT
					ctx.fillRect(Math.round(end - 1 + side), ground - 4, 2, 2)
					// Clods flying off it, out and up, and falling back.
					for (let i = 0; i < CLODS; i++) {
						const age = (now + i * 3 + (side > 0 ? 7 : 0)) % CLOD_TICKS
						const out = 0.7 + (i % 3) * 0.45
						const up = 2.8 + (i % 3) * 0.6
						const x = end + side * (2 + out * age)
						const y = ground - 2 - up * age + 0.28 * age * age
						if (y > ground) continue
						ctx.fillStyle = DIRT[i % DIRT.length]
						ctx.fillRect(
							Math.round(x / 2) * 2,
							Math.round(y / 2) * 2,
							i % 2 ? 2 : 4,
							i % 3 === 0 ? 4 : 2,
						)
					}
				}
			},
			onEnterFrame({ $ }) {
				$.setX(Math.round(coffin.x - width / 2))
				$.setY(Math.round(coffin.y - DIRT_HIGH))
			},
		}),
	]
}

/**
 * The coffin (see `SecretCoffin`): open on the brow of its hill, waiting;
 * sliding down it, lying along it; sinking into the ground at the bottom,
 * only what's above the ground showing; and gone. In front of whoever's
 * in it, sat up inside it, its side over their legs.
 */
export function createCoffinRide(world: World) {
	const coffin = world.coffin
	if (!coffin) return []
	return [
		createController({
			init: () => ({
				id: 'coffin',
				type: 'cart',
				...createObjectSignal(coffin.x - COFFIN_WIDTH / 2, 'x'),
				...createObjectSignal(coffin.y - COFFIN_HEIGHT, 'y'),
				...createObjectSignal(0, 'rotation'),
				width: () => COFFIN_WIDTH,
				height: () => COFFIN_HEIGHT,
				origin: () => ({ x: COFFIN_WIDTH / 2, y: COFFIN_HEIGHT }),
			}),
			draw: ({ ctx, image }) => {
				if (coffin.state === 'sunk') return
				const sunk = Math.min(COFFIN_HEIGHT, coffin.sunk)
				ctx.save()
				ctx.beginPath()
				// Only what's above the ground: the bottom of its box.
				ctx.rect(0, -COFFIN_HEIGHT, COFFIN_WIDTH, COFFIN_HEIGHT * 2)
				ctx.clip()
				paintPicture(
					ctx,
					image,
					COFFIN.asset,
					0,
					sunk,
					COFFIN_WIDTH,
					COFFIN_HEIGHT,
				)
				ctx.restore()
			},
			onEnterFrame({ $ }) {
				$.setX(Math.round(coffin.x - COFFIN_WIDTH / 2))
				$.setY(Math.round(coffin.y - COFFIN_HEIGHT))
				$.setRotation(coffin.tilt)
			},
		}),
		// The ground heaving up round it, in front of it and whoever's in it.
		...createCoffinEarth(world),
	]
}
