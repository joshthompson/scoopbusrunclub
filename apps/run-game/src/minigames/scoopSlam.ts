import type { PlatformDefinition } from '../courses/types'
import { HITBOX_HALF_WIDTH, START_X, TICK_MS } from '../game/constants'
import type { Hat } from '../game/hats'
import { STOMPED_GUARD } from '../game/pack'
import { type Racer, type World, bodyHeight } from '../game/world'
import type { Controls } from '../input'
import { play } from '../sfx'
import { ARENA_LEFT, ARENA_WALLS, arenaCourse, inRandomOrder } from './arena'
import { clock } from './clock'
import {
	IDLE,
	type Minigame,
	type MinigameFrame,
	type MinigameRun,
} from './types'

/**
 * Scoop Slam: a wrestling ring under the lights, in an arena packed with a
 * crowd you can only make out as rows of silhouettes in the dark, bluer
 * and darker the further back they are. Everyone starts with 100 HP.
 * Bounce on someone's head, or clothesline them, running flat out; grab
 * the power-ups thrown into the ring (fika for HP, a hammer hat that
 * swings both ways, a metal helmet), and dodge the bombs, the lights that
 * fall off the rigging when someone jumps up onto it, and El Pingüino, a
 * penguin in a lucha libre mask, sliding across the ring on his belly.
 * The ropes are elastic: run into them, push, and let go, and they sling
 * you back across the ring. The lower someone's HP, the further a hit
 * throws them, and thrown hard enough, over the top rope, they're out of
 * the ring. At 0 HP, they're KO'd. Last one standing wins; or after a
 * minute and a half, whoever's got the most HP left.
 */

/** How long it goes on, at most: a minute and a half. */
export const SLAM_TICKS = Math.round(90_000 / TICK_MS)
/** Everyone's HP, to start with, and at most. */
export const HP_MAX = 100

// --- The ring ------------------------------------------------------------

/** Where the ropes are, either side, across the world. */
export const ROPE_LEFT = ARENA_WALLS.left
export const ROPE_RIGHT = ARENA_WALLS.right
/** How high each rope is over the mat, bottom to top: over the top one, and out. */
export const ROPE_HEIGHTS = [26, 52, 78]
export const TOP_ROPE = ROPE_HEIGHTS[ROPE_HEIGHTS.length - 1]
/**
 * How the ropes give: pushed into, they pull back this much a tick for
 * each px they're stretched, and much harder past `ROPE_SOFT`; stretched
 * no further than `ROPE_MOST`.
 */
const ROPE_PULL = 0.0045
const ROPE_SOFT = 30
const ROPE_STIFF = 0.03
export const ROPE_MOST = 46
/**
 * Let go of, stretched at least `SLING_FROM`, they sling whoever was in
 * them back out across the ring, faster the further they were stretched,
 * up to `SLING_MOST`.
 */
const SLING_FROM = 10
const SLING_BASE = 3
const SLING_PER_PX = 0.14
const SLING_MOST = 9.6
/** Thrown out over the ropes: how far out from them they come down, at most, and how near the screen's edge. */
const OUTSIDE_IN = 14

// --- Where it's played: gantries and rigging --------------------------------

/**
 * The platforms, by where they are across the screen: a steel gantry
 * either side, low, a wide one over the middle, higher, its ends over
 * theirs, and the lighting rig, the highest, right across, got onto from
 * the middle one.
 */
export const GANTRY_SPOTS = [
	{ from: 170, width: 170, height: 84 },
	{ from: 620, width: 170, height: 84 },
	{ from: 310, width: 340, height: 160 },
	{ from: 110, width: 740, height: 236 },
]
/** Which of them is the lighting rig. */
export const RIG = 3
const PLATFORMS: PlatformDefinition[] = GANTRY_SPOTS.map((g) => ({
	x: ARENA_LEFT + g.from,
	width: g.width,
	height: g.height,
	unseen: true,
}))
/** How deep the rig's truss is, under its top: the lights hang from its bottom. */
export const RIG_DEEP = 20

/** The loose lights, by where they hang across the screen, under the rig. */
export const LIGHT_SPOTS = [140, 480, 820]
/** How big a light is, hanging. */
export const LIGHT_WIDE = 24
export const LIGHT_TALL = 22
/**
 * How likely someone landing on the rig shakes a light loose; how long it
 * shakes before it falls; how fast it falls; and how long it lies smashed
 * before another's hung in its place.
 */
const LOOSENS = 0.45
export const SHAKES_FOR = 50
const LIGHT_GRAVITY = 0.5
export const REHUNG_AFTER = Math.round(18_000 / TICK_MS)

// --- What's thrown in --------------------------------------------------------

/** What's thrown into the ring: fika, the two hats, and bombs. */
export const SLAM_ITEMS = ['fika', 'hammer', 'helmet', 'bomb'] as const
export type SlamItemKind = (typeof SLAM_ITEMS)[number]
/** How fast things fall, thrown in, and how fast at most. */
const ITEM_GRAVITY = 0.32
const ITEM_FASTEST = 9
/** How long something lies in the ring before it's gone, and blinks first. */
export const ITEM_LIES = 600
export const ITEM_BLINKS = 120
/** How many can be lying about at once. */
const MOST_ITEMS = 5
/**
 * How long between things thrown in, at first and by the end, give or
 * take a fifth; and how likely each is a bomb, at first and by the end.
 */
const ITEM_EVERY_FIRST = 250
const ITEM_EVERY_LAST = 130
const BOMBS_FIRST = 0.2
const BOMBS_LAST = 0.42
/** How near someone has to come to pick something up, or set a bomb off. */
const REACH = 20
/** How much HP a fika gives back. */
const FIKA_HP = 30
/** How long each hat lasts. */
export const HAMMER_TICKS = 420
export const HELMET_TICKS = 480
/** A bomb's fuse, landed: it goes off this long after, or as soon as anyone touches it. */
export const FUSE_TICKS = 150
/** How far a blast reaches, and how hard it hits at its middle. */
const BLAST_REACH = 92
const BLAST_HURTS = 30
/** How long a blast's drawn for. */
export const BLAST_TICKS = 40

// --- Hits --------------------------------------------------------------------

/** Bounced on, on the head: how much it hurts. */
const STOMP_HURTS = 15
/** How fast someone has to be running to clothesline someone, and how near. */
const CLOTHESLINE_SPEED = 5.6
const CLOTHESLINE_REACH = 24
const CLOTHESLINE_HURTS = 12
const CLOTHESLINE_PER_SPEED = 4
/** How long between one clothesline and the next on the same person, by the same person. */
const CLOTHESLINE_GUARD = 40
/** How long a clothesline leaves someone flat on their back. */
const CLOTHESLINE_DOWN = 45
/** How the hammer swings: a round trip, how far over each way (degrees), its handle's length, and how far down each side it hits. */
export const HAMMER_SWING = 34
export const HAMMER_ARC = 105
export const HAMMER_ARM = 30
const HAMMER_HITS_PAST = 62
const HAMMER_HURTS = 10
const HAMMER_GUARD = 30
/** A falling light: how much it hurts and how long it lays someone out. */
const LIGHT_HURTS = 30
const LIGHT_DOWN = 70
/** El Pingüino: how much he hurts, how long he lays someone out, how fast he slides. */
const PENGUIN_HURTS = 12
const PENGUIN_DOWN = 60
export const PENGUIN_SLIDE = 7
/** How near his middle someone has to be, and how low, to be bowled over. */
const PENGUIN_REACH = 22
const PENGUIN_TALL = 18
/** When he first comes, and how long between, at first and by the end, give or take a fifth. */
const PENGUIN_FIRST = Math.round(15_000 / TICK_MS)
const PENGUIN_EVERY_FIRST = 900
const PENGUIN_EVERY_LAST = 420
/** How long "El Pingüino!" is up as he comes. */
const PENGUIN_ANNOUNCED = 90
/**
 * How much harder everything hits as it goes on, by the end; how much
 * further a hit throws someone at no HP than at full; and with the metal
 * helmet on, how much of a hit and its throw they take.
 */
const HURTS_MORE = 0.6
const THROWN_MORE = 2.1
const HELMET_HURT = 0.35
const HELMET_THROWN = 0.45
/** Hit, how long they can't steer, and how long after a throw it can still take them out over the ropes. */
const HIT_STUMBLE = 30
const FLUNG_TICKS = 70
/** How far down someone lying out flat is drawn: turned about their middle, they'd float. */
const LYING_DOWN = 16
/** How long after someone hits someone it counts as their knockout, if they go out. */
const KO_CREDIT = 360

/** Something thrown into the ring: falling till it's landed, then lying there. */
export interface SlamItem {
	id: number
	kind: SlamItemKind
	x: number
	/** Where its bottom is. */
	y: number
	vy: number
	/** Where it'll land: the top of the mat, or a platform. */
	floor: number
	/** When it landed, by the race's ticks: -1 still falling. */
	landedAt: number
}

/** A blast, a bomb gone off: where, and when (the race's ticks). */
export interface SlamBlast {
	x: number
	y: number
	at: number
}

/** A loose light: hanging, shaking loose, falling or smashed, since when (the race's ticks); its top, and where it's coming down. */
export interface SlamLight {
	x: number
	state: 'hanging' | 'shaking' | 'falling' | 'smashed'
	since: number
	y: number
	vy: number
	floor: number
	/** Who it's hit already, falling: once each. */
	hit: Set<string>
}
const LIGHT_STATES: SlamLight['state'][] = [
	'hanging',
	'shaking',
	'falling',
	'smashed',
]

/** El Pingüino, sliding across the ring on his belly: his middle, which way, since when (the race's ticks). */
export interface SlamPenguin {
	x: number
	vx: number
	since: number
	/** Who he's bowled over already: once each. */
	hit: Set<string>
}

/** How each player's doing: their HP, when they went out and how, and the hat they've got on. */
export interface Wrestler {
	hp: number
	outAt: number
	how?: 'ko' | 'thrown'
	power?: 'hammer' | 'helmet'
	/** When their hat came on, and till when it lasts. */
	powerFrom: number
	powerTill: number
	/** When they were last hurt: they flash. */
	hurtAt: number
}

/** What's to be drawn of a game of Scoop Slam. */
export interface SlamShow {
	racers: Racer[]
	wrestlers: Map<string, Wrestler>
	items: SlamItem[]
	blasts: SlamBlast[]
	lights: SlamLight[]
	penguin?: SlamPenguin
	/** When the crowd last went wild, by the race's ticks: a big hit, someone out. */
	roarAt: number
	/** The top of the mat. */
	mat: number
}
const shows = new WeakMap<World, SlamShow>()

/** `world`'s game of Scoop Slam, for drawing, if it's one. */
export const slamOf = (world: World) => shows.get(world)

/** The top of `platform` `index`, or the mat's (`-1`). */
const topOf = (mat: number, index: number) =>
	index < 0 ? mat : mat - GANTRY_SPOTS[index].height
/** The span of floor `index` across the world: a platform's, or the mat's, between the ropes. */
const spanOf = (index: number) =>
	index < 0
		? { from: ROPE_LEFT, to: ROPE_RIGHT }
		: {
				from: ARENA_LEFT + GANTRY_SPOTS[index].from,
				to: ARENA_LEFT + GANTRY_SPOTS[index].from + GANTRY_SPOTS[index].width,
			}
/** The highest floor under `y` at `x`, not counting the rig: what something falling from there lands on. */
function floorUnder(mat: number, x: number, y: number) {
	let floor = mat
	GANTRY_SPOTS.forEach((_, i) => {
		if (i === RIG) return
		const span = spanOf(i)
		const top = topOf(mat, i)
		if (x >= span.from && x <= span.to && top >= y && top < floor) floor = top
	})
	return floor
}

/** How far through its swing a hammer is, `since` ticks on: -1 right back, 1 right forward. */
export const hammerSwing = (since: number) =>
	Math.sin((since * Math.PI * 2) / HAMMER_SWING)

export const scoopSlam: Minigame = {
	id: 'scoop-slam',
	name: 'Scoop Slam',
	tagline: 'Knock them out of the ring',
	blurb:
		'Bounce on heads and clothesline people, running flat out. The ropes sling you back. Low on HP, you fly further: over the top rope and out! Last one standing wins!',
	tune: 'karolinska',
	collectables: [],
	course: {
		...arenaCourse(
			'scoop-slam',
			'Scoop Slam',
			'Knock everyone out of the ring. Last one standing wins!',
			// An arena in the dark: all drawn (see `draw/scoopSlam`).
			{
				palette: {
					'--sky-blue-top': '#03050c',
					'--sky-blue-bottom': '#0a1226',
					'--grass-green': '#060a16',
				},
				far: [],
				near: [],
				horizonTrees: false,
				ground: [],
			},
		),
		platforms: PLATFORMS,
	},
	start: startScoopSlam,
}

function startScoopSlam(world: World): MinigameRun {
	const { racers } = world
	const solo = racers.length === 1
	const mat = world.terrain.groundY(START_X)
	const wrestlers = new Map<string, Wrestler>(
		racers.map((r) => [
			r.id,
			{ hp: HP_MAX, outAt: -1, powerFrom: -1, powerTill: -1, hurtAt: -1 },
		]),
	)
	const show: SlamShow = {
		racers,
		wrestlers,
		items: [],
		blasts: [],
		lights: LIGHT_SPOTS.map((x) => ({
			x: ARENA_LEFT + x,
			state: 'hanging',
			since: 0,
			y: topOf(mat, RIG) + RIG_DEEP,
			vy: 0,
			floor: mat,
			hit: new Set(),
		})),
		roarAt: -999,
		mat,
	}
	shows.set(world, show)
	const w = (racer: Racer) => wrestlers.get(racer.id) as Wrestler
	/** The hat each had on, put by while a power-up's on them, by id. */
	const putBy = new Map<string, Hat>()
	/** Who last hurt each, and when, for the knockout. */
	const lastHit = new Map<string, { by: string; at: number }>()
	/** Each one's knockouts. */
	const kos = new Map<string, number>()
	/** Till when each's been thrown: over the ropes, then, they're out. */
	const flungTill = new Map<string, number>()
	/** How far each's stretched the ropes, this time in them; and which Platform each was on last tick. */
	const stretched = new Map<string, number>()
	const wasOn = new Map<string, number | undefined>()
	/** When each last clotheslined, or hammered, each other: `${by}>${them}`. */
	const guards = new Map<string, number>()
	let itemId = 0
	let nextItem = 120
	let nextPenguin = PENGUIN_FIRST
	let rang = false

	// Everyone spread out across the ring, in no particular order, facing in.
	inRandomOrder(racers).forEach((racer, i) => {
		const b = racer.body
		const left = ROPE_LEFT + 50
		const right = ROPE_RIGHT - 50
		const x = left + ((right - left) * (i + 0.5)) / racers.length
		b.x = Math.round(x)
		b.feetY = mat
		b.floor = mat
		b.facing = x < START_X ? 1 : -1
		b.ducking = false
	})

	const now = () => world.raceTicks()
	const ticksLeft = () => Math.max(0, SLAM_TICKS - now())
	const progress = () => Math.min(1, now() / SLAM_TICKS)
	const out = (racer: Racer) => w(racer).outAt >= 0
	const standing = () => racers.filter((r) => !out(r))
	const powerOf = (racer: Racer) =>
		w(racer).powerTill > now() ? w(racer).power : undefined
	/** How high `racer`'s feet are over the mat. */
	const up = (racer: Racer) => mat - racer.body.feetY

	/** A hat on: their own put by till it's off. */
	function wear(racer: Racer, power: 'hammer' | 'helmet') {
		const b = racer.body
		const was = w(racer)
		if (b.hat && !putBy.has(racer.id)) putBy.set(racer.id, b.hat)
		b.hat = undefined
		was.power = power
		was.powerFrom = now()
		was.powerTill = now() + (power === 'hammer' ? HAMMER_TICKS : HELMET_TICKS)
	}
	function unwear(racer: Racer) {
		const was = w(racer)
		was.power = undefined
		was.powerTill = -1
		const hat = putBy.get(racer.id)
		if (hat) racer.body.hat = hat
		putBy.delete(racer.id)
	}

	/** Out: KO'd, or thrown out of the ring; whoever last hurt them, lately, gets the knockout. */
	function goOut(racer: Racer, how: 'ko' | 'thrown') {
		const was = w(racer)
		if (was.outAt >= 0) return
		was.outAt = now()
		was.how = how
		if (was.power) unwear(racer)
		const hit = lastHit.get(racer.id)
		if (hit && now() - hit.at < KO_CREDIT && hit.by !== racer.id)
			kos.set(hit.by, (kos.get(hit.by) ?? 0) + 1)
		show.roarAt = now()
		const b = racer.body
		world.popup(
			solo
				? `Lasted ${clock(now(), 'down')}`
				: how === 'ko'
					? 'K.O.!'
					: 'Out of the ring!',
			b.x,
			b.feetY - 110,
		)
		play(how === 'ko' ? 'groan' : 'whoosh')
		play('cheer')
	}

	/**
	 * `racer` hurt, `amount` before the helmet and how far in it is, by
	 * `by` if anyone; thrown `knock` that way, `power` hard, up `lift` (as
	 * hard, if not said), the harder the less HP they've left; and laid out
	 * flat `down` ticks.
	 */
	function hurt(
		racer: Racer,
		amount: number,
		{
			by,
			knock,
			down,
		}: {
			by?: Racer
			knock?: { dir: number; power: number; lift?: number }
			down?: number
		},
	) {
		if (out(racer) || world.order()) return 0
		const was = w(racer)
		const helmet = powerOf(racer) === 'helmet'
		const hurts = Math.max(
			1,
			Math.round(
				amount * (1 + HURTS_MORE * progress()) * (helmet ? HELMET_HURT : 1),
			),
		)
		was.hp = Math.max(0, was.hp - hurts)
		was.hurtAt = now()
		if (by && by !== racer) lastHit.set(racer.id, { by: by.id, at: now() })
		const b = racer.body
		if (knock) {
			const thrown =
				(1 + THROWN_MORE * (1 - was.hp / HP_MAX)) * (helmet ? HELMET_THROWN : 1)
			const dir = knock.dir || (Math.random() < 0.5 ? -1 : 1)
			b.vx = dir * knock.power * thrown
			b.vy = -(knock.lift ?? knock.power * 0.75) * thrown
			b.grounded = false
			b.on = undefined
			b.jumping = false
			b.airBase = b.vx
			b.stumble = Math.max(b.stumble, HIT_STUMBLE)
			flungTill.set(racer.id, now() + FLUNG_TICKS)
		}
		if (down) b.knockedDown = Math.max(b.knockedDown, helmet ? 2 : down)
		if (was.hp <= 0) goOut(racer, 'ko')
		else if (hurts >= 20) show.roarAt = now()
		return hurts
	}

	/** Over: one left standing (or none, on your own), or time's up. */
	function decide() {
		if (world.order()) return
		const left = standing().length
		const over =
			ticksLeft() <= 0 || left === 0 || (racers.length > 1 && left <= 1)
		if (!over) return
		const order = [...racers].sort((a, b) => {
			const wa = w(a)
			const wb = w(b)
			if (out(a) !== out(b)) return out(a) ? 1 : -1
			if (!out(a)) return wb.hp - wa.hp
			return wb.outAt - wa.outAt
		})
		world.setOrder(order)
		world.decidedAt = world.ticks()
		const winner = order[0]
		for (const racer of racers) if (w(racer).power) unwear(racer)
		world.popup(
			solo
				? out(winner)
					? `Lasted ${clock(w(winner).outAt, 'down')}`
					: 'Still standing!'
				: `${winner.runner.name} wins!`,
			winner.body.x,
			winner.body.feetY - 120,
		)
		show.roarAt = now()
		play('bell')
		play('finished')
	}

	/** The ropes: stretched, pulling back, and slinging whoever's let go of them back across; or over the top, out. */
	function ropes(racer: Racer) {
		const b = racer.body
		const side = b.x < ROPE_LEFT ? -1 : b.x > ROPE_RIGHT ? 1 : 0
		const into = side < 0 ? ROPE_LEFT - b.x : side > 0 ? b.x - ROPE_RIGHT : 0
		const was = stretched.get(racer.id) ?? 0
		if (side === 0) {
			// Just out of them, stretched: slung back across the ring.
			if (was >= SLING_FROM) {
				const dir = b.x < START_X ? 1 : -1
				const sling = Math.min(SLING_MOST, SLING_BASE + was * SLING_PER_PX)
				if (b.vx * dir < sling) b.vx = dir * sling
				b.airBase = b.vx
				b.facing = dir as 1 | -1
				play('boing')
			}
			stretched.delete(racer.id)
			return
		}
		const flung = (flungTill.get(racer.id) ?? -1) > now()
		if (up(racer) > TOP_ROPE + 4) {
			// Over the top rope, thrown: out of the ring. Otherwise, the
			// corner post's in the way.
			if (flung) {
				goOut(racer, 'thrown')
				return
			}
			b.x = side < 0 ? ROPE_LEFT : ROPE_RIGHT
			if (b.vx * side > 0) b.vx = 0
			return
		}
		// In the ropes: pulled back, harder the further in.
		const pull =
			ROPE_PULL * into +
			(into > ROPE_SOFT ? ROPE_STIFF * (into - ROPE_SOFT) : 0)
		b.vx -= side * pull
		if (into > ROPE_MOST) {
			b.x = side < 0 ? ROPE_LEFT - ROPE_MOST : ROPE_RIGHT + ROPE_MOST
			if (b.vx * side > 0) b.vx = 0
		}
		stretched.set(racer.id, Math.max(was, Math.min(into, ROPE_MOST)))
	}

	/** Bounced on, this tick: whoever did it, as near as can be told. */
	function stomps() {
		for (const racer of racers) {
			const b = racer.body
			if (out(racer) || b.stomped !== STOMPED_GUARD) continue
			const by = racers
				.filter(
					(r) =>
						r !== racer &&
						r.body.vy < 0 &&
						Math.abs(r.body.x - b.x) < HITBOX_HALF_WIDTH * 3,
				)
				.sort((p, q) => Math.abs(p.body.x - b.x) - Math.abs(q.body.x - b.x))[0]
			hurt(racer, STOMP_HURTS, { by })
		}
	}

	/** Anyone running flat out into someone stood on the same floor: clotheslined, flat on their back. */
	function clotheslines() {
		const fighting = standing()
		for (const racer of fighting) {
			const b = racer.body
			const speed = Math.abs(b.vx)
			if (!b.grounded || speed < CLOTHESLINE_SPEED || b.knockedDown > 0)
				continue
			const dir = Math.sign(b.vx)
			for (const other of fighting) {
				const o = other.body
				if (other === racer || o.knockedDown > 0) continue
				const dx = o.x - b.x
				if (Math.abs(dx) > CLOTHESLINE_REACH) continue
				if (Math.abs(dx) > 6 && Math.sign(dx) !== dir) continue
				if (Math.abs(o.feetY - b.feetY) > 20) continue
				const key = `${racer.id}>${other.id}`
				if (now() - (guards.get(key) ?? -999) < CLOTHESLINE_GUARD) continue
				// Head on, both flat out: the faster wins; as fast, both go down.
				const theirs = o.vx * -dir
				if (theirs >= CLOTHESLINE_SPEED && theirs > speed - 0.5) {
					if (theirs > speed + 0.5) continue
					guards.set(key, now())
					guards.set(`${other.id}>${racer.id}`, now())
					const hurts = (CLOTHESLINE_HURTS * 2) / 3
					hurt(racer, hurts, {
						by: other,
						knock: { dir: -dir, power: 3 },
						down: CLOTHESLINE_DOWN,
					})
					hurt(other, hurts, {
						by: racer,
						knock: { dir, power: 3 },
						down: CLOTHESLINE_DOWN,
					})
					world.popup('Double clothesline!', (b.x + o.x) / 2, b.feetY - 90)
					play('pound')
					break
				}
				guards.set(key, now())
				hurt(
					other,
					CLOTHESLINE_HURTS +
						(speed - CLOTHESLINE_SPEED) * CLOTHESLINE_PER_SPEED,
					{
						by: racer,
						knock: { dir, power: 2.5 + speed * 0.55 },
						down: CLOTHESLINE_DOWN,
					},
				)
				b.vx *= 0.75
				world.popup('Clothesline!', o.x, o.feetY - 90)
				play('pound')
			}
		}
	}

	/** The hammer hats, swinging: anyone low enough on either side, as it comes down, bonked. */
	function hammers() {
		for (const racer of racers) {
			const was = w(racer)
			if (!was.power) continue
			if (was.powerTill <= now() || out(racer)) {
				unwear(racer)
				continue
			}
			if (was.power !== 'hammer') continue
			const b = racer.body
			const swing = hammerSwing(now() - was.powerFrom)
			const angle = (swing * HAMMER_ARC * Math.PI) / 180
			if (Math.abs(swing * HAMMER_ARC) < HAMMER_HITS_PAST) continue
			const tall = racer.runner.sprite.height * 2 * (bodyHeight(b) / 52)
			const pivotY = b.feetY - tall + 4
			const headX = b.x + b.facing * Math.sin(angle) * HAMMER_ARM
			const headY = pivotY - Math.cos(angle) * HAMMER_ARM
			const side = Math.sign(headX - b.x)
			for (const other of standing()) {
				if (other === racer) continue
				const o = other.body
				const dx = o.x - b.x
				if (Math.sign(dx) !== side || Math.abs(dx) > HAMMER_ARM + 22) continue
				const otherTall = other.runner.sprite.height * 2 * (bodyHeight(o) / 52)
				if (headY < o.feetY - otherTall - 14 || headY > o.feetY + 6) continue
				const key = `${racer.id}>${other.id}`
				if (now() - (guards.get(key) ?? -999) < HAMMER_GUARD) continue
				guards.set(key, now())
				hurt(other, HAMMER_HURTS, {
					by: racer,
					knock: { dir: side, power: 5.5 },
					down: 20,
				})
				world.popup('Bonk!', o.x, o.feetY - 90)
				play('pound')
			}
		}
	}

	/** A bomb going off at `x`, `y`: everyone near enough hurt, and thrown away from it. */
	function blast(x: number, y: number) {
		show.blasts.push({ x, y, at: now() })
		play('bombBlast')
		for (const racer of standing()) {
			const b = racer.body
			const dx = b.x - x
			const dy = b.feetY - 26 - y
			const d = Math.hypot(dx, dy)
			if (d > BLAST_REACH) continue
			hurt(racer, Math.max(10, BLAST_HURTS * (1 - d / (BLAST_REACH * 1.4))), {
				knock: { dir: Math.sign(dx), power: 5, lift: 6 },
				down: 30,
			})
		}
	}

	/** Things thrown into the ring: falling, landing, picked up, going off, gone. */
	function stepItems() {
		const t = now()
		if (!world.order() && t >= nextItem) {
			nextItem =
				t +
				Math.round(
					(ITEM_EVERY_FIRST +
						(ITEM_EVERY_LAST - ITEM_EVERY_FIRST) * progress()) *
						(0.8 + Math.random() * 0.4),
				)
			if (show.items.length < MOST_ITEMS) {
				const bombs = BOMBS_FIRST + (BOMBS_LAST - BOMBS_FIRST) * progress()
				const roll = Math.random()
				// Fika the more, the more hurt everyone is.
				const hurting =
					standing().reduce((n, r) => n + (HP_MAX - w(r).hp), 0) /
					Math.max(1, standing().length) /
					HP_MAX
				const fika = (1 - bombs) * (0.3 + 0.25 * hurting)
				const kind: SlamItemKind =
					roll < bombs
						? 'bomb'
						: roll < bombs + fika
							? 'fika'
							: Math.random() < 0.5
								? 'hammer'
								: 'helmet'
				// Onto the mat, mostly, or a platform.
				const floors = [-1, -1, -1, 0, 1, 2]
				const floor = floors[Math.floor(Math.random() * floors.length)]
				const span = spanOf(floor)
				const x = Math.round(
					span.from + 24 + Math.random() * (span.to - span.from - 48),
				)
				show.items.push({
					id: itemId++,
					kind,
					x,
					y: -20,
					vy: 0,
					floor: floorUnder(mat, x, topOf(mat, floor) - 1),
					landedAt: -1,
				})
			}
		}
		for (let i = show.items.length - 1; i >= 0; i--) {
			const item = show.items[i]
			if (item.landedAt < 0) {
				item.vy = Math.min(ITEM_FASTEST, item.vy + ITEM_GRAVITY)
				item.y += item.vy
				if (item.y >= item.floor) {
					item.y = item.floor
					item.landedAt = t
					if (item.kind === 'bomb') play('fuseLit')
				}
			}
			const touched = standing().find(
				(r) =>
					Math.abs(r.body.x - item.x) < REACH &&
					r.body.feetY >= item.y - 34 &&
					r.body.feetY - r.runner.sprite.height * 2 <= item.y,
			)
			if (item.kind === 'bomb') {
				const fused = item.landedAt >= 0 && t - item.landedAt >= FUSE_TICKS
				if (fused || touched) {
					show.items.splice(i, 1)
					blast(item.x, item.y - 8)
				}
				continue
			}
			if (touched && !world.order()) {
				show.items.splice(i, 1)
				const b = touched.body
				if (item.kind === 'fika') {
					const was = w(touched)
					const gained = Math.min(FIKA_HP, HP_MAX - was.hp)
					was.hp += gained
					world.popup(`+${gained} HP`, b.x, b.feetY - 90)
					play('fika')
				} else {
					wear(touched, item.kind)
					world.popup(
						item.kind === 'hammer' ? 'Hammer time!' : 'Metal helmet!',
						b.x,
						b.feetY - 90,
					)
					play('pop')
				}
				continue
			}
			if (item.landedAt >= 0 && t - item.landedAt > ITEM_LIES)
				show.items.splice(i, 1)
		}
		show.blasts = show.blasts.filter((b) => t - b.at < BLAST_TICKS)
	}

	/** The loose lights: shaken loose by someone landing on the rig, falling on whoever's under them, smashed, hung again. */
	function stepLights() {
		const t = now()
		const rigTop = topOf(mat, RIG)
		for (const racer of racers) {
			const b = racer.body
			const landed = b.on === RIG && b.grounded && wasOn.get(racer.id) !== RIG
			wasOn.set(racer.id, b.grounded ? b.on : undefined)
			if (!landed || out(racer) || world.order()) continue
			if (Math.random() >= LOOSENS) continue
			const light = show.lights
				.filter((l) => l.state === 'hanging')
				.sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0]
			if (!light) continue
			light.state = 'shaking'
			light.since = t
			play('rubble')
		}
		for (const light of show.lights) {
			if (light.state === 'shaking' && t - light.since >= SHAKES_FOR) {
				light.state = 'falling'
				light.since = t
				light.vy = 0
				light.floor = floorUnder(mat, light.x, light.y + LIGHT_TALL)
				light.hit.clear()
				play('whoosh')
			} else if (light.state === 'falling') {
				light.vy += LIGHT_GRAVITY
				light.y += light.vy
				for (const racer of standing()) {
					const b = racer.body
					if (light.hit.has(racer.id)) continue
					if (Math.abs(b.x - light.x) > LIGHT_WIDE / 2 + HITBOX_HALF_WIDTH)
						continue
					const top = b.feetY - racer.runner.sprite.height * 2
					if (light.y + LIGHT_TALL < top || light.y > b.feetY) continue
					light.hit.add(racer.id)
					hurt(racer, LIGHT_HURTS, { down: LIGHT_DOWN })
					world.popup('Crash!', b.x, b.feetY - 100)
				}
				if (light.y + LIGHT_TALL >= light.floor) {
					light.y = light.floor - LIGHT_TALL
					light.state = 'smashed'
					light.since = t
					play('smash')
				}
			} else if (light.state === 'smashed' && t - light.since > REHUNG_AFTER) {
				light.state = 'hanging'
				light.since = t
				light.y = rigTop + RIG_DEEP
			}
		}
	}

	/** El Pingüino: out from under the ropes every so often, sliding right across, bowling over anyone on the mat in his way. */
	function stepPenguin() {
		const t = now()
		if (!show.penguin && !world.order() && t >= nextPenguin) {
			const from = Math.random() < 0.5 ? -1 : 1
			show.penguin = {
				x: from < 0 ? ARENA_LEFT - 30 : ARENA_LEFT + 960 + 30,
				vx: -from * PENGUIN_SLIDE,
				since: t,
				hit: new Set(),
			}
			nextPenguin =
				t +
				Math.round(
					(PENGUIN_EVERY_FIRST +
						(PENGUIN_EVERY_LAST - PENGUIN_EVERY_FIRST) * progress()) *
						(0.8 + Math.random() * 0.4),
				)
			play('honk')
		}
		const p = show.penguin
		if (!p) return
		p.x += p.vx
		for (const racer of standing()) {
			const b = racer.body
			if (p.hit.has(racer.id)) continue
			if (Math.abs(b.x - p.x) > PENGUIN_REACH) continue
			if (b.feetY < mat - PENGUIN_TALL) continue
			p.hit.add(racer.id)
			hurt(racer, PENGUIN_HURTS, {
				knock: { dir: Math.sign(p.vx), power: 4, lift: 4 },
				down: PENGUIN_DOWN,
			})
			world.popup('Pingüino’d!', b.x, b.feetY - 90 - p.hit.size * 22)
			play('stomp')
		}
		if (p.x < ARENA_LEFT - 60 || p.x > ARENA_LEFT + 960 + 60)
			show.penguin = undefined
	}

	const done = (racer: Racer) => !!world.order() && !out(racer)

	/** What each bot's decided to do, and till when: it only looks occasionally. */
	const plans = new Map<
		string,
		{ x: number; up: boolean; down: boolean; jumpTill: number; until: number }
	>()
	/** Whether each bot's noticed each penguin. */
	const noticed = new Map<string, boolean>()

	/** Where a bot heads for `x` on floor `floor` from where it is: there, or on its way up. */
	function wayTo(racer: Racer, x: number, floor: number) {
		const b = racer.body
		const mine = b.grounded ? (b.on ?? -1) : -1
		const myHeight = mat - topOf(mat, mine)
		const theirHeight = mat - topOf(mat, floor)
		if (theirHeight > myHeight + 10) {
			// Up: the next platform up it can jump to, over where it's stood,
			// nearest to where it's going.
			const mySpan = spanOf(mine)
			const steps = GANTRY_SPOTS.map((g, i) => ({ g, i }))
				.filter(
					({ g }) => g.height > myHeight + 10 && g.height - myHeight <= 92,
				)
				.map(({ i }) => {
					const span = spanOf(i)
					return {
						i,
						from: Math.max(span.from, mySpan.from) + 12,
						to: Math.min(span.to, mySpan.to) - 12,
					}
				})
				.filter((s) => s.to > s.from)
				.sort(
					(p, q) =>
						Math.abs((p.from + p.to) / 2 - x) -
						Math.abs((q.from + q.to) / 2 - x),
				)
			const step = steps[0]
			if (step) {
				const spot = Math.max(step.from, Math.min(step.to, x))
				return { x: spot, up: Math.abs(spot - b.x) < 14, down: false }
			}
		}
		// Down: dropping through where it's stood, if that's on the way.
		if (theirHeight < myHeight - 10 && Math.abs(x - b.x) < 160)
			return { x, up: false, down: true }
		return { x, up: false, down: false }
	}

	function bot(racer: Racer): Controls {
		if (out(racer) || world.order()) return IDLE
		const b = racer.body
		const t = world.ticks()
		const was = w(racer)
		// El Pingüino coming at it: jumped, if it's noticed him.
		const p = show.penguin
		if (p && b.feetY > mat - 4) {
			const key = `${racer.id}:${p.since}`
			if (!noticed.has(key)) noticed.set(key, Math.random() < 0.7)
			const coming =
				Math.sign(b.x - p.x) === Math.sign(p.vx) &&
				Math.abs(b.x - p.x) < 90 &&
				Math.abs(b.x - p.x) > 30
			if (coming && noticed.get(key) && b.grounded)
				return { left: false, right: false, up: true, down: false }
		}
		const plan = plans.get(racer.id)
		if (!plan || t >= plan.until) {
			const others = standing().filter((r) => r !== racer)
			const floorOf = (r: Racer) => (r.body.grounded ? (r.body.on ?? -1) : -1)
			// A lit bomb near it: away from it.
			const bomb = show.items.find(
				(i) =>
					i.kind === 'bomb' &&
					i.landedAt >= 0 &&
					Math.abs(i.x - b.x) < 90 &&
					Math.abs(i.y - b.feetY) < 40,
			)
			let goal: { x: number; floor: number } | undefined
			let jump = false
			if (bomb) {
				const away = b.x < bomb.x ? -1 : 1
				goal = { x: b.x + away * 140, floor: floorOf(racer) }
			} else {
				// Fika, hurt; a hat near enough, by fits and starts.
				const fika =
					was.hp <= 60 &&
					show.items.find((i) => i.kind === 'fika' && i.landedAt >= 0)
				const hat =
					!was.power &&
					Math.random() < 0.6 &&
					show.items.find(
						(i) =>
							(i.kind === 'hammer' || i.kind === 'helmet') &&
							i.landedAt >= 0 &&
							Math.abs(i.x - b.x) < 300,
					)
				const item = fika || hat
				if (item)
					goal = {
						x: item.x,
						floor: GANTRY_SPOTS.findIndex(
							(_, i) =>
								i !== RIG &&
								topOf(mat, i) === item.floor &&
								item.x >= spanOf(i).from &&
								item.x <= spanOf(i).to,
						),
					}
				else {
					// After the nearest still standing, and at them.
					const target = others.sort(
						(p, q) =>
							Math.hypot(p.body.x - b.x, p.body.feetY - b.feetY) -
							Math.hypot(q.body.x - b.x, q.body.feetY - b.feetY),
					)[0]
					if (target) {
						const o = target.body
						goal = { x: o.x, floor: floorOf(target) }
						const near = Math.abs(o.x - b.x)
						const level = Math.abs(o.feetY - b.feetY) < 16
						// Close and too slow to clothesline: up, to come down on
						// their head, now and then.
						if (
							level &&
							near < 70 &&
							near > 14 &&
							Math.abs(b.vx) < 4.5 &&
							b.grounded &&
							was.power !== 'hammer' &&
							Math.random() < 0.55
						)
							jump = true
					}
				}
			}
			const way = goal
				? wayTo(racer, goal.x, goal.floor)
				: { x: b.x, up: false, down: false }
			plans.set(racer.id, {
				x: way.x,
				up: way.up || jump,
				down: way.down,
				jumpTill: way.up || jump ? t + 16 : 0,
				until: t + 10 + Math.floor(Math.random() * 14),
			})
		}
		const chosen = plans.get(racer.id)
		if (!chosen) return IDLE
		const off = chosen.x - b.x
		const go = Math.abs(off) < 8 ? 0 : Math.sign(off)
		const jumping = t < chosen.jumpTill && (b.grounded || b.vy < 0)
		return {
			left: go < 0,
			right: go > 0,
			up: jumping,
			down: chosen.down && b.grounded,
		}
	}

	return {
		id: 'scoop-slam',
		ticksLeft,
		chip: (racer) => {
			const was = w(racer)
			if (was.outAt >= 0) return was.how === 'ko' ? 'KO' : 'Out'
			return `${was.hp}HP`
		},
		score: (racer) => {
			const was = w(racer)
			return was.outAt >= 0 ? was.outAt / SLAM_TICKS : 1 + was.hp
		},
		// Out, lying flat, turned about their middle: drawn down on the floor.
		shift: (racer) => ({ x: 0, y: out(racer) ? LYING_DOWN : 0 }),
		// Over the HP bar over their head.
		tagRise: (racer) =>
			out(racer)
				? 0
				: powerOf(racer) === 'hammer'
					? 46
					: powerOf(racer) === 'helmet'
						? 18
						: 10,
		timeNote: (racer) => {
			const was = w(racer)
			if (was.outAt >= 0) return `Lasted ${clock(was.outAt, 'down')}`
			return world.order() ? `${was.hp} HP left` : undefined
		},
		note: (racer) => {
			const was = w(racer)
			const ko = kos.get(racer.id) ?? 0
			const kosNote = ko ? ` · ${ko} KO${ko > 1 ? 's' : ''}` : ''
			if (solo)
				return was.outAt >= 0
					? `Lasted ${clock(was.outAt, 'down')}`
					: `Still standing, ${was.hp} HP`
			if (world.order()?.[0] === racer) return `Champion!${kosNote}`
			if (was.outAt < 0) return `Standing, ${was.hp} HP${kosNote}`
			return `${was.how === 'ko' ? 'KO’d' : 'Thrown out'}${kosNote}`
		},
		done,
		out,
		bot,
		announce: () => {
			if (world.order()) return undefined
			const p = show.penguin
			if (p && now() - p.since < PENGUIN_ANNOUNCED) return '¡El Pingüino!'
			return undefined
		},
		announceColour: () => '#ff5fb4',
		step() {
			if (world.phase() !== 'running') return
			const t = now()
			if (!rang && t >= 0) {
				rang = true
				play('bell')
			}
			const decided = !!world.order()
			for (const racer of racers) {
				const b = racer.body
				const was = w(racer)
				if (was.outAt >= 0) {
					// Out: lying where they came down, nothing they press doing anything.
					b.held = 2
					b.knockedDown = Math.max(b.knockedDown, 2)
					b.tilt = -80 * b.facing
					if (was.how === 'thrown') {
						// Outside the ropes, on the apron, by the barrier.
						const left = b.x < START_X
						const from = left ? ARENA_LEFT + OUTSIDE_IN : ROPE_RIGHT + 12
						const to = left ? ROPE_LEFT - 12 : ARENA_LEFT + 960 - OUTSIDE_IN
						if (b.x < from || b.x > to) {
							b.x = Math.max(from, Math.min(to, b.x))
							b.vx = 0
						}
					} else {
						b.x = Math.max(ROPE_LEFT, Math.min(ROPE_RIGHT, b.x))
					}
					continue
				}
				b.tilt = undefined
				b.celebrating = done(racer)
				if (decided) {
					b.vx *= 0.85
					b.x = Math.max(ROPE_LEFT, Math.min(ROPE_RIGHT, b.x))
					continue
				}
				ropes(racer)
			}
			if (!decided) {
				stomps()
				clotheslines()
				hammers()
			}
			stepItems()
			stepLights()
			stepPenguin()
			decide()
		},
		frame(): MinigameFrame {
			const round = (n: number) => Math.round(n * 10) / 10
			return {
				slam: racers.map((r) => {
					const was = w(r)
					return [
						was.hp,
						was.outAt,
						was.how === 'thrown' ? 1 : 0,
						was.power === 'hammer' ? 1 : was.power === 'helmet' ? 2 : 0,
						was.powerFrom,
						was.powerTill,
						was.hurtAt,
					]
				}),
				slamItems: show.items.map((i) => [
					i.id,
					SLAM_ITEMS.indexOf(i.kind),
					i.x,
					round(i.y),
					i.landedAt,
				]),
				slamBlasts: show.blasts.map((b) => [
					Math.round(b.x),
					Math.round(b.y),
					b.at,
				]),
				slamLights: show.lights.map((l) => [
					LIGHT_STATES.indexOf(l.state),
					l.since,
					round(l.y),
				]),
				slamPenguin: show.penguin
					? [round(show.penguin.x), show.penguin.vx, show.penguin.since]
					: undefined,
				slamRoar: show.roarAt,
			}
		},
		apply(a, b, share) {
			const mix = (x: number, y: number) => x + (y - x) * share
			racers.forEach((racer, i) => {
				const s = a.slam?.[i]
				if (!s) return
				const was = w(racer)
				was.hp = s[0]
				was.outAt = s[1]
				was.how = s[1] < 0 ? undefined : s[2] === 1 ? 'thrown' : 'ko'
				was.power = s[3] === 1 ? 'hammer' : s[3] === 2 ? 'helmet' : undefined
				was.powerFrom = s[4]
				was.powerTill = s[5]
				was.hurtAt = s[6]
				racer.body.tilt = was.outAt >= 0 ? -80 * racer.body.facing : undefined
				racer.body.celebrating = done(racer)
			})
			const next = new Map((b?.slamItems ?? []).map((i) => [i[0], i]))
			show.items = (a.slamItems ?? []).map((i) => ({
				id: i[0],
				kind: SLAM_ITEMS[i[1]],
				x: i[2],
				y: mix(i[3], next.get(i[0])?.[3] ?? i[3]),
				vy: 0,
				floor: mat,
				landedAt: i[4],
			}))
			show.blasts = (a.slamBlasts ?? []).map(([x, y, at]) => ({ x, y, at }))
			const lightsTo = b?.slamLights
			show.lights.forEach((light, i) => {
				const l = a.slamLights?.[i]
				if (!l) return
				light.state = LIGHT_STATES[l[0]]
				light.since = l[1]
				const to = lightsTo?.[i]
				light.y = to && to[0] === l[0] ? mix(l[2], to[2]) : l[2]
			})
			const p = a.slamPenguin
			const q = b?.slamPenguin
			show.penguin = p
				? {
						x: q && q[2] === p[2] ? mix(p[0], q[0]) : p[0],
						vx: p[1],
						since: p[2],
						hit: new Set(),
					}
				: undefined
			show.roarAt = a.slamRoar ?? show.roarAt
		},
	}
}
