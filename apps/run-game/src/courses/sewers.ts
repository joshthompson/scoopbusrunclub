import type { RunnerName } from '@/data/runners'
import oldTownFar from '../assets/horizons/old-town-far.png'
import oldTownNear from '../assets/horizons/old-town-near.png'
import lamp from '../assets/scenery/lamp.png'
import {
	GROUND_Y,
	PATH_BACK,
	PATH_FRONT,
	PX_PER_M,
	START_X,
	VERGE,
} from '../game/constants'
import { SEWER_FINDS } from '../game/fika'
import { type Gap, type Terrain, withGaps } from '../game/terrain'
import { CONEY } from '../runners/bonus'
import { withHat } from './kit/hats'
import { scatter } from './kit/scatter'
import { seeded } from './kit/seeded'
import {
	DUCK_SIGN_HEIGHT,
	DUCK_SIGN_WIDTH,
	ROAD_BLOCK_HEIGHT,
	ROAD_BLOCK_WIDTH,
	archway,
	catwalkLeg,
	catwalkTruss,
	crates,
	drumFire,
	duckSign,
	grimeStreak,
	houses,
	lanternPole,
	manholeShaft,
	outflowPipe,
	pipes,
	roadBlock,
	roadworksSign,
	scaffolding,
	sewageSplat,
	shack,
	stall,
	tallShack,
	ventShaft,
} from './kit/sewerScenery'
import {
	BRICK,
	BRICK_LIT,
	MORTAR,
	SEWER_TILES,
	TOWN_TILES,
	WALL,
} from './kit/sewerTiles'
import { sewerLadder } from './kit/sewerUnder'
import { swing } from './kit/swing'
import type {
	Boost,
	Cave,
	Course,
	CourseDefinition,
	Obstacle,
	PlatformDefinition,
	Secret,
	SecretProp,
} from './types'

/**
 * The Sewers: along a street on a bright day, till a road block, and the
 * only way on is down an open manhole, the bus digging down through the road
 * after you. Under the street, the sewer's tunnels, Tunnels to slide
 * through, and then the caverns: a building site and a whole town gone underground, catwalks to
 * run along at different levels, girders swinging across on cables, Swamp
 * Men rising out of the sludge to grab you, and Sewage Drains pouring what's
 * washed down off the street, in waves. Out of it at last up a Giant Vent,
 * which fires you back up onto the road to the finish.
 */

const CHEERERS: RunnerName[] = [
	'august',
	'lyra',
	'keith',
	'anna',
	'rick',
	'eline',
	'josh',
]

const DISTANCE_M = 5000
const FINISH = START_X + DISTANCE_M * PX_PER_M

/**
 * The sewer's floor, the lowest the course goes, and the street, this far
 * over it: deep enough that, down there, the street's out of sight overhead.
 */
const FLOOR = GROUND_Y
const DEPTH = 700
const STREET = FLOOR - DEPTH

/** The manhole: where the street drops away, and how wide it's open. */
const MANHOLE = START_X + 1200
const HOLE = 220
/** Where the sewer starts, the far side of the manhole, under the road block. */
const MOUTH = MANHOLE + HOLE
/** How thick the street is, at its thinnest, over the sewer. */
const CRUST = 44

/** How high the rock is over the floor: in a tunnel, a Tunnel, and in a cavern. */
const TUNNEL = 240
const SLIDE = 30
const CAVERN = 560
/** Right up under the street, under the manhole and before the Giant Vent. */
const HALL = DEPTH - CRUST
/** How far a cavern's roof takes to rise from a tunnel's, and fall back. */
const CAVERN_RAMP = 260
/**
 * Under the manhole, how long its hall stays high, for falling into, before
 * it comes down to a tunnel's; and how long that takes, there and back up
 * before the Giant Vent.
 */
const LANDING = 500
const HALL_RAMP = 400

type Kind = 'hall' | 'tunnel' | 'slide' | 'cavern'
interface Section {
	kind: Kind
	from: number
	to: number
}

/** The sewer, one stretch after another, from under the manhole to the Giant Vent. */
const SECTIONS: Section[] = (() => {
	const plan: [Kind, number][] = [
		['hall', LANDING + HALL_RAMP],
		['tunnel', 900],
		['slide', 320],
		['tunnel', 800],
		['cavern', 4600],
		['tunnel', 700],
		['slide', 420],
		['tunnel', 700],
		['cavern', 5200],
		['tunnel', 900],
		['hall', HALL_RAMP + 100],
	]
	let at = MOUTH
	return plan.map(([kind, length]) => {
		const from = at
		at += length
		return { kind, from, to: at }
	})
})()
const sectionAt = (x: number) => SECTIONS.find((s) => x >= s.from && x < s.to)
const [CAVERN_A, CAVERN_B] = SECTIONS.filter((s) => s.kind === 'cavern')

/** Where the sewer ends: its last hall opening into the Giant Vent's shaft. */
const SEWER_END = SECTIONS[SECTIONS.length - 1].to
/** The Giant Vent, and the street's edge it fires you up and over. */
const VENT = SEWER_END + 160
const EXIT = VENT + 400

/**
 * Channels of sludge across the second cavern's floor: one to jump, two
 * too wide to, with a girder swinging across each, or ways over them up on
 * the catwalks.
 */
const CHANNELS: Gap[] = [
	[700, 140],
	[1500, 380],
	[3000, 400],
].map(([at, width]) => ({
	from: CAVERN_B.from + at,
	to: CAVERN_B.from + at + width,
}))

/**
 * The street, flat, and the sewer's floor, flat, under it: the manhole a
 * drop down, and the street's edge past the Giant Vent a Wall up.
 */
const terrain: Terrain = withGaps(
	{
		length: FINISH - START_X,
		finishX: FINISH,
		groundY: (x) => (x < MANHOLE || x >= EXIT ? STREET : FLOOR),
		slope: () => 0,
	},
	CHANNELS,
	[MANHOLE, EXIT],
)

const ease = (t: number) => {
	const c = Math.max(0, Math.min(1, t))
	return c * c * (3 - 2 * c)
}

/** How high the rock is over the floor at `x`: none outside the sewer. */
function headroom(x: number) {
	const section = sectionAt(x)
	if (!section) return undefined
	const { kind, from, to } = section
	if (kind === 'slide') return SLIDE
	// Brick, level all the way.
	if (kind === 'tunnel') return TUNNEL
	if (kind === 'hall') {
		// Under the manhole, down to a tunnel's; before the Giant Vent, up from it.
		const t =
			from === MOUTH
				? (x - from - LANDING) / HALL_RAMP
				: 1 - (x - from) / HALL_RAMP
		return Math.round((HALL - (HALL - TUNNEL) * ease(t)) / 4) * 4
	}
	const rise = Math.min(x - from, to - x) / CAVERN_RAMP
	return Math.round((TUNNEL + (CAVERN - TUNNEL) * ease(rise)) / 8) * 8
}

/** The road over the sewer: its pavement, its road, and its kerb, as the street's own. */
const PAVEMENT = '#a7a49b'
const ROAD_EDGE = '#3d3f45'
const ROAD = '#55585f'
const KERB = '#c2c0b8'

/** The street lamp's size: its picture's own, as Scenery draws it. */
const LAMP_WIDTH = 30
const LAMP_HEIGHT = 110

/**
 * The street over the sewer, as it is either side (see `scenery`): its
 * houses shoulder to shoulder, from past the road block to short of the
 * Giant Vent's shaft, and its lamps in front of them, every 420 px as
 * before the manhole. Stood on the Cave's surface, the back of its
 * pavement, as Scenery can't: that stands on the sewer's floor, down here.
 * Only ever seen in a Round zoomed out.
 */
const streetOverSewer = (() => {
	const features: NonNullable<Cave['features']> = []
	let h = 0
	for (let x = MOUTH + ROAD_BLOCK_WIDTH + 20; ; ) {
		const { asset, width, height } = houses[h++ % houses.length]
		if (x + width * 2 > SEWER_END) break
		// Its middle: width cells is half its width in px.
		features.push({
			asset,
			x: x + width,
			width: width * 2,
			height: height * 2,
			on: 'surface',
			// Its foot on the path's back edge, as the street's houses' are.
			sink: VERGE,
		})
		x += width * 2
	}
	// On in step with the street's lamps, every 420 px from -300.
	const first = MOUTH + ROAD_BLOCK_WIDTH + 60
	for (
		let x = -300 + Math.ceil((first + 300) / 420) * 420;
		x <= SEWER_END - 60;
		x += 420
	)
		features.push({
			asset: lamp,
			x,
			width: LAMP_WIDTH,
			height: LAMP_HEIGHT,
			on: 'surface',
			// On the pavement's edge, by the road, as the street's lamps are.
			sink: VERGE + 2,
		})
	return features
})()

const sewer: Cave = {
	from: MOUTH,
	to: SEWER_END,
	ceiling: (x) => {
		const room = headroom(x)
		return room === undefined ? undefined : FLOOR - room
	},
	// The street over it, the back of its pavement.
	surface: (x) =>
		x >= MOUTH && x < SEWER_END ? STREET - PATH_BACK - VERGE : undefined,
	// Brick all the way down in front of it: on down to the bottom of the
	// proper sewers' own (`UNDER_FOOT` in sewerUnder.tsx), for a Round zoomed
	// out with someone down there.
	foot: (x) => (x >= MOUTH && x < SEWER_END ? FLOOR + 1000 : undefined),
	features: [
		// The road block across the street, just past the manhole.
		{
			asset: roadBlock,
			x: MOUTH + ROAD_BLOCK_WIDTH / 2 + 10,
			width: ROAD_BLOCK_WIDTH,
			height: ROAD_BLOCK_HEIGHT,
			sink: VERGE + PATH_BACK,
		},
		// Down the manhole: brick, and a ladder.
		{
			asset: manholeShaft(HOLE, DEPTH),
			x: MANHOLE + HOLE / 2,
			width: HOLE,
			height: DEPTH,
			on: 'behind',
		},
		// Up the Giant Vent: a great duct, up to the street.
		{
			asset: ventShaft(EXIT - SEWER_END, DEPTH),
			x: (SEWER_END + EXIT) / 2,
			width: EXIT - SEWER_END,
			height: DEPTH,
			on: 'behind',
		},
		// Over each Tunnel's way in: a striped lintel and a sign, DUCK!
		...SECTIONS.filter((s) => s.kind === 'slide').map((slide) => ({
			asset: duckSign(SLIDE + PATH_FRONT),
			x: slide.from + DUCK_SIGN_WIDTH / 2,
			width: DUCK_SIGN_WIDTH,
			height: DUCK_SIGN_HEIGHT,
			on: 'path' as const,
		})),
		...streetOverSewer,
	],
}

/**
 * Where the bus digs its own way: down through the road from just past the
 * start, after whoever's about to go down the manhole, its drill on; and
 * back up through it again past the Giant Vent.
 */
const DIG_FROM = START_X - 100
const DIG_DOWN = MANHOLE + 60
const DIG_UP = 1400
function busFloor(x: number) {
	if (x >= DIG_FROM && x < MOUTH)
		return STREET + DEPTH * ease((x - DIG_FROM) / (DIG_DOWN - DIG_FROM))
	if (x >= EXIT && x < EXIT + DIG_UP)
		return FLOOR - DEPTH * ease((x - EXIT) / DIG_UP)
	return undefined
}

/**
 * How high each catwalk is over the floor, one over another: near enough
 * together to jump up from one onto the next.
 */
const LEVEL = 80
const LEVEL_1 = LEVEL
const LEVEL_2 = LEVEL * 2
const LEVEL_3 = LEVEL * 3
const LEVEL_4 = LEVEL * 4
const LEVEL_5 = LEVEL * 5
/** A girder, swinging across a gap, and a lift, going up and down. */
const GIRDER = 160
const LIFT = 110
/**
 * How long a girder takes to swing across and back, or a lift up and down;
 * quicker just over the floor, where there's no other way across.
 */
const SWING = 190
const LOW_SWING = 150

/** A catwalk, `height` over the floor, from `from` to `to`. */
const catwalk = (
	from: number,
	to: number,
	height: number,
): PlatformDefinition => ({ x: from, width: to - from, height })
/** A girder swinging across from `from` to `to`, `height` up, timed for whoever's coming. */
const girder = (
	from: number,
	to: number,
	height: number,
): PlatformDefinition => ({
	x: from,
	width: GIRDER,
	height,
	move: swing(
		from,
		{ x: to - from - GIRDER },
		height < LEVEL_1 / 2 ? LOW_SWING : SWING,
	),
})
/** A lift at `x`, from `from` up to `to`, and down again, timed for whoever's coming. */
const lift = (x: number, from: number, to: number): PlatformDefinition => ({
	x,
	width: LIFT,
	height: from,
	move: swing(x, { y: to - from + 6 }, SWING),
})

/**
 * The first cavern, a building site: the floor, with its Swamp Men and
 * Sewage Drains; or up off it onto the catwalks, a jump at a time, five
 * high, staggered so there's always one to jump up onto, or drop down to. A
 * girder swinging across a gap in the lowest, and a lift up two at once.
 */
function cavernA(at: number): PlatformDefinition[] {
	return [
		catwalk(at + 300, at + 1500, LEVEL_1),
		girder(at + 1500, at + 1900, LEVEL_1),
		catwalk(at + 1900, at + 2900, LEVEL_1),
		lift(at + 2900, LEVEL_1, LEVEL_3),
		catwalk(at + 700, at + 1300, LEVEL_2),
		catwalk(at + 2100, at + 2700, LEVEL_2),
		catwalk(at + 3010, at + 3900, LEVEL_2),
		catwalk(at + 1100, at + 1900, LEVEL_3),
		catwalk(at + 2500, at + 3400, LEVEL_3),
		catwalk(at + 1500, at + 2300, LEVEL_4),
		catwalk(at + 3100, at + 3700, LEVEL_4),
		// Right up at the top, where the fika is.
		catwalk(at + 1900, at + 2700, LEVEL_5),
	]
}

/**
 * The second cavern, a town underground: channels of sludge across its
 * floor, girders swinging across the wide ones level with it; or up over
 * them, a jump at a time onto the catwalks, and a girder swinging high over
 * the second; or up the scaffolding to one lower down.
 */
function cavernB(at: number): PlatformDefinition[] {
	const [, second, third] = CHANNELS
	return [
		// Low, across the channels, level with the floor: onto one while
		// it's there, or wait for it.
		girder(second.from, second.to, 0),
		girder(third.from, third.to, 0),
		// Up over the first wide one, and on up.
		catwalk(at + 1300, at + 2300, LEVEL_1),
		catwalk(at + 1700, at + 2600, LEVEL_2),
		catwalk(at + 2200, third.from, LEVEL_3),
		// High over the second.
		girder(third.from, third.to + 160, LEVEL_3),
		catwalk(third.to + 160, third.to + 900, LEVEL_3),
		// Or up the scaffolding, a plank at a time, and across it lower down.
		catwalk(third.from - 340, third.from - 240, LEVEL_1),
		catwalk(third.from - 230, third.from - 120, LEVEL_2),
		girder(third.from - 110, third.to + 10, LEVEL_2),
		catwalk(third.to + 10, third.to + 520, LEVEL_2),
	]
}

const PLATFORMS = [...cavernA(CAVERN_A.from), ...cavernB(CAVERN_B.from)]

/**
 * The proper sewers, under the second cavern (see `Secret['sludge']`):
 * down any of its channels of sludge, not a fall but a way down, into an
 * old brick tunnel under it all, sewage along its floor to wade through,
 * slowly, and ladders up out of it every so often, back up onto the
 * cavern's floor.
 */
const UNDER_FLOOR = FLOOR + 230
const UNDER: Secret = {
	gap: CHANNELS[0],
	gaps: CHANNELS,
	from: CHANNELS[0].from - 200,
	to: CHANNELS[2].to + 700,
	floor: UNDER_FLOOR,
	room: 190,
	// No-one throws you out: up a ladder you go. Past its far end, never got to.
	launch: CHANNELS[2].to + 900,
	peak: 0,
	land: CHANNELS[2].to + 1000,
	sludge: true,
	// Clear of the Swamp Men and the Sewage Drains on the floor over it.
	ladders: [1160, 2240, 3560, 4020].map((at) => CAVERN_B.from + at),
}
/** Each ladder, up from the tunnel's floor through the cavern's, its top poking up over it. */
const LADDER = sewerLadder(UNDER_FLOOR - FLOOR + 30)
const LADDER_PROP: SecretProp = {
	frames: [LADDER.asset],
	width: LADDER.width,
	height: LADDER.height,
}

/** The first cavern's Swamp Men and Sewage Drains, along its floor; and the second's. */
const SWAMP_MEN = [
	...[700, 1300, 2100, 2700, 3400, 4000].map((x) => CAVERN_A.from + x),
	...[400, 1000, 2450, 3750, 4250, 4750].map((x) => CAVERN_B.from + x),
]
const DRAINS = [
	...[1100, 2400, 3200, 4200].map((x) => CAVERN_A.from + x),
	...[2050, 3650, 4500].map((x) => CAVERN_B.from + x),
]

/** On the street, before the roadworks or after the Giant Vent, clear of both. */
const onStreet = (x: number) =>
	x < MANHOLE - 420 || (x > EXIT + 400 && x < FINISH - 400)

/** In a plain tunnel, well clear of a Tunnel's mouth and the caverns either end. */
const inTunnel = (x: number) => {
	const section = sectionAt(x)
	if (section?.kind !== 'tunnel') return false
	// Further from a Tunnel coming up: jumping something at speed, they'd
	// come down in its mouth, too low to stand in.
	const next = SECTIONS[SECTIONS.indexOf(section) + 1]
	const before = next?.kind === 'slide' ? 480 : 220
	return x > section.from + 220 && x < section.to - before
}

/** How many traffic cones there are, about, and how far apart a group's are. */
const CONES = 23
const CONE_GROUP_GAP = 34
/** How far apart cones up on the catwalks are, so each can be got to from the last. */
const PLATFORM_CONES_APART = 700
/** How far a cone's kept from anything else in the way. */
const CONE_ROOM = 80

/**
 * Where there's only the one way along, so every cone can be knocked over
 * in one go: on the street, in the hall under the manhole once down in it,
 * along the plain tunnels, across the caverns' floors where there's no
 * catwalk over them to go along instead, and in the hall up to the Giant
 * Vent.
 */
function oneWay(x: number) {
	if (x > START_X + 500 && x < MANHOLE - 30) return true
	if (x > EXIT + 300 && x < FINISH - 300) return true
	if (inTunnel(x)) return true
	const section = sectionAt(x)
	// A cavern's floor, where there's nothing over it to go along instead,
	// clear of its sludge, its Swamp Men and its drains.
	if (section?.kind === 'cavern')
		return (
			x > section.from + 300 &&
			x < section.to - 300 &&
			!terrain.inGap(x) &&
			!CHANNELS.some((c) => x > c.from - 120 && x < c.to + 120) &&
			!PLATFORMS.some((p) => {
				const reach = Math.abs(p.move?.x ?? 0) + 160
				return x > p.x - reach && x < p.x + p.width + reach
			})
		)
	if (section?.kind !== 'hall') return false
	return section.from === MOUTH
		? x > section.from + LANDING + 60 && x < section.to - 60
		: x > section.from + 60 && x < section.to - 100
}

/**
 * Traffic cones, out in the way, there to be knocked over: every one of
 * them, the special goal. A few up on the catwalks, to go up for; a row
 * of them at the roadworks before the manhole; then on along wherever
 * there's only the one way, occasionally two or three together, clear of
 * whatever else is there.
 */
function trafficCones(
	random: () => number,
	there: { x: number }[],
): Obstacle[] {
	const cones: Obstacle[] = []
	const clear = (x: number) =>
		oneWay(x) &&
		there.every((o) => Math.abs(o.x - x) > CONE_ROOM) &&
		cones.every((c) => Math.abs(c.x - x) >= CONE_GROUP_GAP)
	// Up on the catwalks: one on each wide one that stays put, on the
	// first two levels, well apart. Nothing's on the floor under a
	// catwalk, so going up for these misses none down there.
	for (const p of PLATFORMS) {
		if (p.move || p.width < 500 || p.height > LEVEL * 2) continue
		const x = Math.round(p.x + p.width * 0.3)
		if (cones.some((c) => Math.abs(c.x - x) < PLATFORM_CONES_APART)) continue
		if (there.some((o) => Math.abs(o.x - x) < CONE_ROOM)) continue
		cones.push({ kind: 'cone', x, height: p.height })
	}
	// The roadworks' row, along the road to the manhole.
	for (let x = MANHOLE - 300; x < MANHOLE - 30; x += 70)
		if (clear(x)) cones.push({ kind: 'cone', x })
	// The rest, along the one way, spread out over all of it.
	let length = 0
	for (let x = START_X; x < FINISH; x += 20) if (oneWay(x)) length += 20
	// A little further apart than evenly, to leave room for the groups.
	const every = (length / (CONES - cones.length)) * 1.25
	let along = 0
	for (
		let x = START_X + 500;
		x < FINISH - 300 && cones.length < CONES;
		x += 20
	) {
		if (!oneWay(x)) continue
		along += 20
		if (along < every * (0.6 + random() * 0.8) || !clear(x)) continue
		along = 0
		// Occasionally, two or three together.
		const group = random() < 0.3 ? 2 + Math.floor(random() * 2) : 1
		for (let i = 0; i < group && cones.length < CONES; i++) {
			const at = x + i * CONE_GROUP_GAP
			if (clear(at)) cones.push({ kind: 'cone', x: at })
		}
	}
	return cones
}

function layOut(): Pick<Course, 'obstacles' | 'boosts' | 'scenery'> {
	const random = seeded(1984)
	let fika = 0
	// Not fika down here: what's been lost down the drains.
	const nextFika = () => SEWER_FINDS[fika++ % SEWER_FINDS.length]
	const cheer = (x: number): Boost => ({
		kind: 'cheer',
		x,
		member: CHEERERS[Math.floor(random() * CHEERERS.length)],
	})
	const { obstacles, boosts } = scatter({
		terrain,
		random,
		clear: (x) => onStreet(x) || inTunnel(x),
		pick: (x): Obstacle | Boost => {
			const roll = random()
			if (onStreet(x)) {
				if (roll < 0.28)
					return { kind: 'pothole', x, width: 50 + Math.round(random() * 30) }
				if (roll < 0.44)
					return { kind: 'geese', x, count: 2 + Math.floor(random() * 3) }
				if (roll < 0.56) {
					// Round and round the street they're on, never down the manhole.
					const [from, to] =
						x < MANHOLE ? [START_X + 300, MANHOLE - 200] : [EXIT + 200, FINISH]
					return {
						kind: 'cyclist',
						x,
						loop: [Math.max(from, x - 700), Math.min(to, x + 400)],
					}
				}
				// Steam off the sewers, up through a grate.
				if (roll < 0.66) return { kind: 'steam', x }
				if (roll < 0.86)
					return {
						kind: 'fika',
						x,
						height: random() < 0.5 ? 26 : 95,
						item: nextFika(),
					}
				return cheer(x)
			}
			// Rubble, puddles of sludge, and occasionally a Swamp Man.
			if (roll < 0.34) return { kind: 'rock', x }
			if (roll < 0.58)
				return { kind: 'mud', x, width: 70 + Math.round(random() * 50) }
			if (roll < 0.68) return { kind: 'swampman', x }
			if (roll < 0.88) return { kind: 'fika', x, height: 26, item: nextFika() }
			return cheer(x)
		},
	})

	for (const x of SWAMP_MEN) obstacles.push({ kind: 'swampman', x })
	for (const x of DRAINS) obstacles.push({ kind: 'sewage', x })
	obstacles.push({ kind: 'steam', x: VENT, giant: true })
	obstacles.push(...trafficCones(random, [...obstacles, ...boosts]))
	obstacles.sort((a, b) => a.x - b.x)

	// Fika up on the catwalks, for whoever goes the high way; and down in the
	// market, and the folk who live down here out cheering.
	for (const p of PLATFORMS)
		if (!p.move && p.width >= 600 && p.height >= LEVEL_2)
			boosts.push({
				kind: 'fika',
				x: Math.round(p.x + p.width / 2),
				height: p.height + 26,
				item: nextFika(),
			})
	for (const x of [2000, 3000].map((x) => CAVERN_A.from + x))
		boosts.push(cheer(x))
	for (const x of [3500, 3850].map((x) => CAVERN_B.from + x))
		boosts.push(cheer(x))
	boosts.push({
		kind: 'fika',
		x: CAVERN_B.from + 3600,
		height: 26,
		item: nextFika(),
	})
	// Down in the proper sewers: a couple of odd bits washed down into the
	// sludge. A punishment, not a reward trail.
	for (const at of [1000, 2800])
		boosts.push({
			kind: 'fika',
			x: CAVERN_B.from + at,
			height: FLOOR - UNDER_FLOOR + 26,
			item: nextFika(),
			everyone: true,
		})
	boosts.sort((a, b) => a.x - b.x)

	// Scenery's kept clear of every Swamp Man and Sewage Drain, the
	// scattered ones too.
	const hazards = obstacles
		.filter((o) => o.kind === 'swampman' || o.kind === 'sewage')
		.map((o) => o.x)
	return { obstacles, boosts, scenery: scenery(random, hazards) }
}

/**
 * Lamps along the street, and roadworks before the manhole. Down below,
 * pipes and crates along the tunnels; in the caverns, the building site's
 * clutter, and the town: shacks, stalls, fires in drums, lanterns.
 */
/** Where each km sign stands (see `createKmSigns`), and how far either side of it to keep clear. */
const KM = (km: number) => START_X + km * 1000 * PX_PER_M
const KM_SIGN_ROOM = 110

/** How far apart a catwalk's legs are, at most, and how far in from its ends. */
const LEG_EVERY = 360
const LEG_IN = 30
/** How wide what's on the floor is, either side of its middle: a leg's kept out of it. */
const BULKY: [string, number][] = [
	[scaffolding, 32],
	[shack, 40],
	[tallShack, 44],
	[stall, 36],
	[archway, 60],
]

function scenery(random: () => number, hazards: number[]): Course['scenery'] {
	const pieces: Course['scenery'] = []
	/** Stood on the floor, against the sewer's wall. */
	const below = (x: number, asset: string, scale = 2) =>
		pieces.push({ x: Math.round(x), asset, scale, setBack: -2, onFloor: true })
	// The street's houses, shoulder to shoulder, behind the pavement; not
	// over the manhole, nor the Giant Vent's shaft (a house at the edge may
	// overhang it).
	let h = 0
	for (let x = -700; x < FINISH + 900; ) {
		const { asset, width: cells } = houses[h++ % houses.length]
		const width = cells * 2
		const middle = x + width / 2
		if (x < MANHOLE || x + width > EXIT)
			pieces.push({ x: middle, asset, scale: 2, setBack: 0 })
		x += width
	}
	// The street's lamps.
	for (let x = -300; x < FINISH + 900; x += 420)
		if (x < MANHOLE - 60 || x > EXIT + 60)
			// Stood on the pavement's edge, by the road: in front of the houses.
			pieces.push({ x, asset: lamp, setBack: -2 })
	// Roadworks, before the manhole: a sign. Its cones are out in the road
	// (see `trafficCones`).
	pieces.push({ x: MANHOLE - 520, asset: roadworksSign, scale: 2, setBack: -2 })
	// Under the street.
	const tunnelBits = [
		pipes,
		outflowPipe,
		archway,
		grimeStreak,
		crates,
		pipes,
		outflowPipe,
		lanternPole,
		archway,
		grimeStreak,
	]
	const site = [
		scaffolding,
		crates,
		pipes,
		lanternPole,
		scaffolding,
		drumFire,
		archway,
	]
	const town = [
		shack,
		stall,
		tallShack,
		drumFire,
		lanternPole,
		archway,
		stall,
		tallShack,
		crates,
	]
	let n = 0
	const under = pieces.length
	for (let at = MOUTH + 120; at < SEWER_END - 100; ) {
		const x = at
		const section = sectionAt(x)
		// Busier in the caverns.
		at +=
			section?.kind === 'cavern' ? 110 + random() * 120 : 170 + random() * 220
		if (!section || section.kind === 'slide') continue
		const pick =
			section === CAVERN_A ? site : section === CAVERN_B ? town : tunnelBits
		// Not over a channel of sludge; nor by a Tunnel's way in, where an
		// archway would look like the way in.
		if (CHANNELS.some((g) => x > g.from - 60 && x < g.to + 60)) continue
		const slides = SECTIONS.filter((s) => s.kind === 'slide')
		if (slides.some((s) => x > s.from - 260 && x < s.to + 120)) continue
		// Nor behind a km sign, hidden by it.
		if ([1, 2, 3, 4].some((km) => Math.abs(x - KM(km)) < KM_SIGN_ROOM)) continue
		// Nor where a Swamp Man or a Sewage Drain stands, drawn over it.
		if (hazards.some((h) => Math.abs(x - h) < 90)) continue
		// Nor where a ladder comes up out of the proper sewers.
		if ((UNDER.ladders ?? []).some((l) => Math.abs(x - l) < 70)) continue
		below(x, pick[n++ % pick.length])
	}
	// Under the long catwalks, legs, so they're not hanging in the air:
	// down to the catwalk under, or to the floor, clear of the shacks and
	// scaffolding there. Before the rest, so they're behind it.
	const legs: Course['scenery'] = []
	const fixed = PLATFORMS.filter((p) => !p.move && p.height > 0)
	for (const p of fixed) {
		if (p.width < 400) continue
		const span = p.width - LEG_IN * 2
		const count = Math.ceil(span / LEG_EVERY) + 1
		for (let i = 0; i < count; i++) {
			let x = Math.round(p.x + LEG_IN + (span * i) / (count - 1))
			// What it stands on: the highest catwalk under it, or the floor.
			const base = fixed
				.filter(
					(q) => q.height < p.height && x > q.x + 10 && x < q.x + q.width - 10,
				)
				.reduce((high, q) => Math.max(high, q.height), 0)
			if (!base) {
				if (CHANNELS.some((g) => x > g.from - 16 && x < g.to + 16)) continue
				// Moved the far side of a Swamp Man or a Sewage Drain, towards the
				// catwalk's middle, rather than left out.
				const near = hazards.find((h) => Math.abs(x - h) < 50)
				if (near !== undefined) x = near + (x > p.x + p.width / 2 ? -50 : 50)
				// Clear of a ladder up out of the proper sewers.
				if ((UNDER.ladders ?? []).some((l) => Math.abs(x - l) < 30)) continue
				const bulky = pieces
					.slice(under)
					.some(({ x: at, asset }) =>
						BULKY.some(
							([a, half]) => a === asset && Math.abs(x - at) < half + 10,
						),
					)
				if (bulky) continue
			}
			// Up into its face, under its top; down into the face of the one
			// under, or onto the floor, 2 px in from its back edge.
			const top = p.height - 6
			const bottom = base ? base - 12 : PATH_BACK - 2
			legs.push({
				x,
				asset: catwalkLeg((top - bottom) / 2),
				scale: 2,
				setBack: bottom - PATH_BACK,
				onFloor: true,
				overGap: base > 0,
			})
		}
	}
	pieces.splice(under, 0, ...legs)
	// Under each Sewage Drain, a splat of sludge where it pours down: a
	// little warning it drips there. The Swamp Men rise from it, and drop
	// nothing.
	for (const x of DRAINS)
		pieces.splice(under, 0, {
			x,
			asset: sewageSplat,
			scale: 2,
			setBack: -6,
			onFloor: true,
		})
	return pieces
}

/**
 * Everything along it: and a purple tentacle hat, up on a high shelf in
 * the first cavern, up four of them to it.
 */
const LAID_OUT = withHat(layOut(), 'tentacle', () => {
	const shelf =
		PLATFORMS.find((p) => p.height === 320 && !p.move) ?? PLATFORMS[0]
	return { x: shelf.x + shelf.width / 2, height: shelf.height + 10 }
})
/** How many traffic cones there are, all told. */
const CONE_COUNT = LAID_OUT.obstacles.filter((o) => o.kind === 'cone').length

export const sewers: CourseDefinition = {
	id: 'sewers',
	name: 'The Sewers',
	blurb:
		'Down the manhole and through the sewers: catwalks and swinging girders, Swamp Men in the sludge, and sewage pouring down in waves.',
	terrain,
	cave: sewer,
	platforms: PLATFORMS,
	secret: UNDER,
	// Toilets on wheels, waiting down in the proper sewers: one under the
	// far side of each channel, for whoever's come down it.
	ride: 'toilet',
	// Over the manhole's edge, the course's big drop: told so, with a whoosh.
	drop: { x: MANHOLE, says: 'Down you go!' },
	corgis: CHANNELS.map((g) => g.to + 90),
	corgisUp: CHANNELS.map(() => FLOOR - UNDER_FLOOR),
	busFloor,
	runDirectors: ['august', 'lyra'],
	cheerers: CHEERERS,
	look: {
		palette: {
			// A bright day up on the street: the sky's Haga's own.
			'--grass-green': '#a49a8e',
			'--grass-dark-green': '#857b70',
			'--grass-darker-green': '#5e564d',
			// Light words, outlined, to read against the sky and the sewer both.
			'--hud-ink': '#fff4e6',
			'--hud-shadow':
				'2px 0 #2b1d16, -2px 0 #2b1d16, 0 2px #2b1d16, 0 -2px #2b1d16',
		},
		horizon: {
			far: oldTownFar,
			near: oldTownNear,
			fill: '#b98a5a',
		},
		horizonTrees: false,
		// The street: its pavement, its road, its kerb, and the brick under it.
		ground: [
			[-PATH_BACK - VERGE, PAVEMENT],
			[-PATH_BACK, ROAD_EDGE],
			[-PATH_BACK + 5, ROAD],
			[PATH_FRONT, KERB],
			// The sewer's own bricks (see `cave`), laid under the street too:
			// its front tile, a sewer main and cables buried in it.
			[PATH_FRONT + 4, 'url(#cave-tile-front)'],
		],
		cave: {
			bricks: true,
			// Its wall's pipes, vents and damp, and the slab under the street's.
			tiles: SEWER_TILES,
			// The town's own wall, from under the tunnel's roof before it, where
			// only the foot of the wall shows, the same in both; and back to
			// the pipes under the tunnel's after it.
			zones: [
				{ from: CAVERN_B.from - CAVERN_RAMP, tiles: TOWN_TILES },
				{ from: CAVERN_B.to + CAVERN_RAMP, tiles: SEWER_TILES },
			],
			rock: BRICK,
			seam: MORTAR,
			edge: BRICK_LIT,
			// Its back wall: the same brick, in shadow.
			wall: WALL,
			grass: PAVEMENT,
			road: [
				[VERGE, PAVEMENT],
				[5, ROAD_EDGE],
				[PATH_BACK + PATH_FRONT - 5, ROAD],
				[4, KERB],
			],
		},
		// Down a channel: its brick going on down into the dark, slime
		// running down it, and the sludge, glinting, a long way down.
		gap: 'linear-gradient(to bottom, #4a2c20, #2a1912 60px, #0c0806 140px)',
		pit: {
			wall: BRICK,
			shade: '#5a3424',
			seams: 'rgba(0, 0, 0, 0.35)',
			slime: { drip: '#6f9a2a', sludge: '#1f2c0e', shine: '#7fae34' },
		},
		// Puddles of sludge, green, not mud.
		mud: 'hue-rotate(55deg) saturate(1.2) brightness(0.8)',
		// Rubble, not rocks.
		rock: 'grayscale(0.7) brightness(0.7)',
		// Potholes in the road: broken asphalt, rain lying in them.
		pothole: {
			rim: '#7a7d84',
			hole: '#2a2b30',
			deep: '#17181b',
			water: '#4d6a7e',
			shine: '#9fc7de',
		},
		// Pigeons, not geese.
		geese: 'grayscale(1) brightness(0.9)',
		// Girders, painted steel, on cables: bright against the brick. Deep
		// enough to stand on, a truss along their faces.
		platform: {
			top: '#6fb3ad',
			face: catwalkTruss,
			edge: '#173634',
			depth: 24,
			cable: '#262626',
		},
		bus: {
			drill: true,
			drillFrom: DIG_FROM + 160,
		},
		// The proper sewers, under the channels, and their ladders.
		secret: {
			walls: 'sewer',
			furnishings: (UNDER.ladders ?? []).map((x) => ({ x, prop: LADDER_PROP })),
		},
	},
	...LAID_OUT,
	// Every traffic cone knocked over.
	special: {
		goal: 'Knock over every traffic cone',
		done: (run) => (run.counts.cones ?? 0) >= CONE_COUNT,
		// And with that, Coney's yours to run as.
		unlocks: CONEY.id,
	},
}
