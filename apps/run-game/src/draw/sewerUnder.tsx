import { createController } from 'scoopjs'
import {
	SLUDGE,
	SLUDGE_DEEP,
	SLUDGE_GLOW,
	SLUDGE_SCUM,
	SLUDGE_SHINE,
	UNDER_DARK,
} from '../courses/kit/sewerUnder'
import type { Secret, SecretLook } from '../courses/types'
import { DEPTH_SLANT, PATH_BACK, PATH_FRONT } from '../game/constants'
import type { World } from '../game/world'
import type { Painting } from './secret'

/**
 * The proper sewers, under The Sewers' second cavern (see
 * `Secret['sludge']`): a brick tunnel cut through the same brick as the
 * caverns over it, in the course's own perspective. Its back wall in the
 * caverns' brick in shadow, dark up in its arches; its floor, sewage, a
 * sickly green glow off it; its left end a wall going back into the
 * scene at the slant everything going back is drawn at, a grate in it
 * the sewage pours in through; and at its right end, the brick it's cut
 * through, its far end wall out of sight round the corner, the sewage
 * flowing out through a culvert's grate low in the back wall. And the
 * sewage itself, over everyone's feet, in front of them.
 */

/** The brick it's cut through, as the caverns' own: brick, mortar, and lit along each brick's top. */
const MASS: Bricks = ['#7a4a36', '#3b2a22', '#93604a']
/** Its back wall: the same brick, in shadow, as a brick Cave's back wall. */
const WALL: Bricks = ['#4a2c20', '#2c1a13', '#553427']
/** Its left end wall, going back: in deeper shadow. */
const SIDE: Bricks = ['#3a2218', '#22140e', '#46291d']
/** How far down its arches come at the ends of each bay, and how long a bay is. */
const ARCH = 40
const BAY = 260
/**
 * How far its brick goes on past either end, and down under its floor:
 * further than the camera ever looks, a Round zoomed right out to
 * `SECRET_MAX_ZOOM` (3.75) with someone down here included. Its widest
 * view's 960 × 3.75 = 3600 px, so with someone down at either end it
 * reaches 1800 px on past it.
 */
const BEYOND = 2000
const UNDER_FOOT = 1000
/** How deep its floor goes back, up the screen, and how far along it leans doing so. */
const DEPTH = PATH_BACK + PATH_FRONT
const SLANT = DEPTH_SLANT
/** Its grates' iron: lit down their near side. */
const IRON = '#2f2c2a'
const IRON_LIT = '#5a554f'
const BEYOND_DARK = '#0d0907'
/** How deep its sewage is, over its floor. */
export const SLUDGE_DEPTH = 18

/** Brick, mortar, and the light along each brick's top. */
type Bricks = [brick: string, mortar: string, lit: string]

/** How far the arch drops, `x` along a bay. */
const archDrop = (from: number, x: number) => {
	const t = (((x - from) % BAY) + BAY) % BAY
	const u = (t - BAY / 2) / (BAY / 2)
	return Math.round((ARCH * u * u) / 2) * 2
}

/** Where its hollow's painted: its brick all round it, on past either end and down under it. */
export function sewerBounds(secret: Secret, roof: number) {
	return {
		left: secret.from - BEYOND,
		right: secret.to + BEYOND,
		top: roof - 2,
		bottom: secret.floor + UNDER_FOOT,
	}
}

/**
 * Brick, laid as a brick Cave's is (see `BrickPattern`), over `x`, `y`,
 * `w` by `h`: courses 10 high, bricks 14 long, lined up with the world's
 * own, so it joins up with the caverns' brick round it.
 */
function bricks(
	painting: Painting,
	x: number,
	y: number,
	w: number,
	h: number,
	[brick, mortar, lit]: Bricks,
) {
	const { rect } = painting
	rect(x, y, w, h, mortar)
	const clipped = (
		bx: number,
		by: number,
		bw: number,
		bh: number,
		c: string,
	) => {
		const l = Math.max(bx, x)
		const r = Math.min(bx + bw, x + w)
		const t = Math.max(by, y)
		const b = Math.min(by + bh, y + h)
		if (r > l && b > t) rect(l, t, r - l, b - t, c)
	}
	for (let row = Math.floor(y / 10) * 10; row < y + h; row += 10) {
		const offset = Math.abs(row / 10) % 2 === 1 ? 8 : 0
		for (
			let bx = Math.floor((x - offset) / 16) * 16 + offset;
			bx < x + w;
			bx += 16
		) {
			clipped(bx, row, 14, 8, brick)
			clipped(bx, row, 14, 2, lit)
		}
	}
}

/** The foot of its left end wall, `t` of the way back across its floor, a y. */
const sideFoot = (floor: number, t: number) => floor + PATH_FRONT - DEPTH * t

/**
 * The tunnel, painted: the brick it's cut through, all round; its back
 * wall, dark in its arches; its floor; its left end wall going back, a
 * grate in it; a culvert's grate in its back wall at its right end; the
 * dark way down from each channel over it; and the glow off its sewage.
 */
export function paintSewer(painting: Painting) {
	const { secret, roof, floor, rect, glow, random } = painting
	const { from, to } = secret
	const back = floor - PATH_BACK
	// The brick it's cut through, all round it.
	bricks(
		painting,
		from - BEYOND,
		roof,
		to - from + BEYOND * 2,
		UNDER_FOOT + floor - roof,
		MASS,
	)
	// Its back wall, from its left end wall's far edge to its right end.
	bricks(painting, from + SLANT, roof, to - from - SLANT, back - roof, WALL)
	// Dark up in its arches.
	for (let x = from + SLANT; x < to; x += 4) {
		const drop = archDrop(from, x)
		rect(x, roof, Math.min(4, to - x), ARCH - drop + 4, UNDER_DARK)
	}
	// Its floor, from the back wall to its near edge.
	rect(from, back, to - from, DEPTH, SLUDGE_DEEP)
	// Its left end wall, going back: from its near edge, at its left, to the
	// back wall, its foot rising as it goes, its courses slanting with it.
	for (let x = from; x < from + SLANT; x += 2) {
		const t = (x - from) / SLANT
		const foot = Math.round(sideFoot(floor, t) / 2) * 2
		const lift = Math.round((DEPTH * t) / 2) * 2
		rect(x, roof, 2, foot - roof, SIDE[0])
		// Its courses, every 10, slanting up as it goes back.
		for (let y = roof + 10 - lift; y < foot; y += 10) {
			if (y < roof) continue
			rect(x, y - 2, 2, 2, SIDE[1])
			rect(x, y, 2, 2, SIDE[2])
		}
		// Its joints, every other brick, along each course.
		if (Math.round(x / 2) % 8 === 0)
			for (let y = roof + 10 - lift; y < foot; y += 20)
				if (y >= roof) rect(x, y, 2, 8, SIDE[1])
	}
	sideGrate(painting)
	culvert(painting, to - 120)
	// The way in from each channel over it: dark, where it's come down through.
	for (const gap of secret.gaps ?? [secret.gap]) {
		rect(gap.from, roof, gap.to - gap.from, 30, UNDER_DARK)
		rect(gap.from, roof + 30, gap.to - gap.from, 4, SLUDGE_DEEP)
	}
	// A green glow off the sewage, low down, all along it.
	for (let x = from + 80; x < to; x += 160 + Math.round(random() * 6) * 10)
		glow(x, floor - 30, 84, SLUDGE_GLOW)
}

/** Its left end wall's grate: how far back across it, and how tall, at its highest. */
const GRATE_FROM = 0.14
const GRATE_TO = 0.86
const GRATE_TALL = 58
const GRATE_BARS = [0.26, 0.4, 0.54, 0.68]

/**
 * The grate in its left end wall, going back with it: an arched opening,
 * dark beyond it, iron bars down it, the sewage pouring in through its foot.
 */
function sideGrate(painting: Painting) {
	const { secret, floor, rect } = painting
	const { from } = secret
	const tall = (t: number) => {
		const u = (t - (GRATE_FROM + GRATE_TO) / 2) / ((GRATE_TO - GRATE_FROM) / 2)
		return Math.round((GRATE_TALL - 16 * u * u) / 2) * 2
	}
	for (let x = from; x < from + SLANT; x += 2) {
		const t = (x - from) / SLANT
		if (t < GRATE_FROM || t > GRATE_TO) continue
		const foot = Math.round(sideFoot(floor, t) / 2) * 2
		const top = foot - tall(t)
		// Its arch, brick, lit along its underside; dark through it.
		rect(x, top - 4, 2, 4, SIDE[2])
		rect(x, top, 2, foot - top, BEYOND_DARK)
		// The sewage, pouring in through its foot.
		rect(x, foot - 8, 2, 8, SLUDGE)
		rect(x, foot - 8, 2, 2, SLUDGE_SCUM)
	}
	for (const t of GRATE_BARS) {
		const x = Math.round((from + SLANT * t) / 2) * 2
		const foot = Math.round(sideFoot(floor, t) / 2) * 2
		const top = foot - tall(t)
		rect(x, top, 2, foot - top, IRON)
		rect(x, top, 1, foot - top, IRON_LIT)
	}
	// A rail across it, slanting back with the wall.
	for (let x = from; x < from + SLANT; x += 2) {
		const t = (x - from) / SLANT
		if (t < GRATE_FROM || t > GRATE_TO) continue
		const rail = Math.round((sideFoot(floor, t) - 30) / 2) * 2
		rect(x, rail, 2, 2, IRON)
	}
}

/** The culvert at its right end, in its back wall: how wide, how tall. */
const CULVERT = 60
const CULVERT_TALL = 50

/**
 * A culvert in the back wall, from `x`, at the foot of it: an arched
 * opening, dark beyond it, iron bars down it, the sewage flowing out
 * through it.
 */
function culvert(painting: Painting, x: number) {
	const { floor, rect } = painting
	const back = floor - PATH_BACK
	for (let i = 0; i < CULVERT; i += 2) {
		const u = (i - CULVERT / 2) / (CULVERT / 2)
		const arch = Math.round((14 * u * u) / 2) * 2
		const top = back - CULVERT_TALL + arch
		rect(x + i, top - 4, 2, 4, WALL[2])
		rect(x + i, top, 2, back - top, BEYOND_DARK)
	}
	for (let i = 6; i < CULVERT - 4; i += 8) {
		const u = (i - CULVERT / 2) / (CULVERT / 2)
		const arch = Math.round((14 * u * u) / 2) * 2
		const top = back - CULVERT_TALL + arch
		rect(x + i, top, 2, back - top, IRON)
		rect(x + i, top, 1, back - top, IRON_LIT)
	}
	rect(x, back - 30, CULVERT, 2, IRON)
}

/**
 * The sewage along the tunnel's floor, in front of whoever's wading
 * through it: over their feet, scum along its top, the light catching its
 * ripples, sliding along by the tick, towards the culvert. At its left
 * end, only out from the foot of the end wall going back.
 */
export function createSludge(world: World, secret: Secret, art: SecretLook) {
	if (art.walls !== 'sewer' || !secret.sludge) return []
	const { from, to, floor } = secret
	const top = floor - SLUDGE_DEPTH
	const height = SLUDGE_DEPTH + 4
	return [
		createController({
			init: () => ({
				id: 'sewer-sludge',
				type: 'hazard-front',
				x: () => from,
				y: () => top,
				width: () => to - from,
				height: () => height,
			}),
			draw: ({ ctx, $scene }) => {
				const view = $scene.canvas.get()
				const left = Math.max(0, view.x() - from)
				const right = Math.min(to - from, left + view.width())
				if (right <= left) return
				const now = Math.max(0, world.ticks())
				ctx.save()
				for (let x = left - (left % 2); x < right; x += 2) {
					// Out from the foot of the left end wall, going back.
					const t = x / SLANT
					const foot = t < 1 ? sideFoot(floor, t) - top : 0
					const from = Math.max(0, Math.round(foot / 2) * 2)
					if (from >= height) continue
					ctx.globalAlpha = 0.9
					ctx.fillStyle = SLUDGE
					ctx.fillRect(x, from + 2, 2, height - from - 2)
					ctx.globalAlpha = 1
					ctx.fillStyle = SLUDGE_SCUM
					ctx.fillRect(x, from, 2, 2)
					// Ripples, sliding along, towards the culvert.
					const at = (x - now / 3 + 4800) % 48
					if (at < 10 && from <= 4) {
						ctx.fillStyle = SLUDGE_SHINE
						ctx.fillRect(x, 4, 2, 2)
					}
					if (at >= 22 && at < 28 && from <= 9) {
						ctx.fillStyle = SLUDGE_SHINE
						ctx.fillRect(x, 9, 2, 2)
					}
				}
				ctx.restore()
			},
		}),
	]
}

/** Spray thrown up off the sewage: its drops, lit and murky, and the foam. */
const SPRAY = ['#d8d39a', SLUDGE_SHINE, SLUDGE_SCUM]
const FOAM = '#e4e2b8'
/** How the drops fall back. */
const SPRAY_FALL = 0.32
/** How fast a toilet has to be going to throw any up. */
const SPRAY_FROM = 1.5

/**
 * A toilet on wheels, driven through the sewage (see `Secret['sludge']`):
 * a bow wave pushed up off its front wheel, a rooster tail thrown up and
 * back off its back one, the faster the higher, and foam left behind it on
 * the surface. Each drop's where it would be, flung off the wheel `age`
 * ticks ago and falling since, by the tick and where the toilet is, so
 * it's the same on every screen.
 */
export function createToiletSpray(world: World) {
	const secret = world.course.secret
	if (!secret?.sludge || world.course.ride !== 'toilet') return []
	const { floor } = secret
	const surface = floor - SLUDGE_DEPTH + 2
	/** Each toilet's speed, from how far it went last frame. */
	const was = new Map<number, number>()
	return [
		createController({
			init: () => ({
				id: 'toilet-spray',
				type: 'hazard-front',
				x: () => secret.from,
				y: () => floor - 160,
				width: () => secret.to - secret.from,
				height: () => 180,
			}),
			draw: ({ ctx }) => {
				const now = Math.max(0, world.ticks())
				const left = secret.from
				const top = floor - 160
				for (const c of world.corgis) {
					const last = was.get(c.id) ?? c.x
					was.set(c.id, c.x)
					const speed = Math.max(0, Math.min(12, c.x - last))
					if (c.state !== 'ridden' || speed < SPRAY_FROM) continue
					// Only in the sewage, on its wheels.
					if (Math.abs(c.feetY - floor) > 6) continue
					const power = Math.min(1, speed / 8)
					const drop = (x: number, y: number, w: number, colour: string) => {
						if (y > surface) return
						ctx.fillStyle = colour
						ctx.fillRect(
							Math.round((x - left) / 2) * 2,
							Math.round((y - top) / 2) * 2,
							w,
							2,
						)
					}
					// Foam behind it, on the surface, thinning out.
					for (let k = 0; k < 10; k++) {
						const x = c.x - 34 - k * speed * 2.2
						ctx.globalAlpha = (1 - k / 10) * 0.8
						drop(x, surface - 1, Math.max(4, 14 - k), FOAM)
					}
					ctx.globalAlpha = 1
					// The bow wave, heaped up in front of its front wheel, a sheet
					// of it thrown up and forward off it.
					drop(c.x + 20, surface - 2, 12, FOAM)
					drop(c.x + 24, surface - 4, 8, FOAM)
					drop(c.x + 28, surface - 6, 4, SPRAY[0])
					for (let i = 0; i < 12; i++) {
						const age = (now + i * 3) % 12
						const up = (2.2 + (i % 4) * 0.7) * power
						// Carried on with it, and a little ahead.
						const x = c.x + 22 + (i % 3) * 2 + speed * 0.25 * age
						const y = surface - 2 - up * age + (SPRAY_FALL * age * age) / 2
						drop(x, y, i % 4 === 0 ? 4 : 2, SPRAY[i % SPRAY.length])
					}
					// The rooster tail off its back wheel: thrown up and back, but
					// carried on most of the way with it, so it fans out close
					// behind, a dense plume, thinning at its top.
					for (let i = 0; i < 40; i++) {
						const age = (now + i) % 18
						const up = (2.6 + (i % 6) * 0.55) * power
						const back = speed * (0.4 + (i % 5) * 0.06)
						const x = c.x - 22 - back * age
						const y = surface - up * age + (SPRAY_FALL * age * age) / 2
						ctx.globalAlpha = age < 12 ? 1 : 1 - (age - 12) / 6
						drop(x, y, i % 3 === 0 ? 4 : 2, SPRAY[i % SPRAY.length])
					}
					ctx.globalAlpha = 1
					// Churned up white right behind the wheel.
					drop(c.x - 30, surface - 2, 14, FOAM)
					drop(c.x - 26, surface - 4, 8, SPRAY[0])
				}
			},
		}),
	]
}
