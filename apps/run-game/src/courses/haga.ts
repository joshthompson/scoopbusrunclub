import flower1 from '@/assets/misc/flower1.png'
import flower2 from '@/assets/misc/flower2.png'
import shrub1 from '@/assets/misc/shrub1.png'
import shrub2 from '@/assets/misc/shrub2.png'
import type { RunnerName } from '@/data/runners'
import copperTents from '../assets/scenery/copper-tents.png'
import tree1 from '../assets/scenery/tree1.png'
import tree2 from '../assets/scenery/tree2.png'
import {
	DEPTH_SLANT,
	PATH_BACK,
	PATH_FRONT,
	PX_PER_M,
	START_X,
} from '../game/constants'
import { FIKA_ITEMS } from '../game/fika'
import { createTerrain } from '../game/terrain'
import { HAGA_GRASS, HAGA_TRAIL, texturedGround } from './kit/groundTextures'
import { STEP_M, heights } from './kit/haga-profile'
import {
	FUNNEL_FRAMES,
	HAGA_GATE,
	HAGA_GATEHOUSE,
	birchLeft,
	birchRight,
	birchTall,
	brunnsviken,
	buffaloStatues,
	echoTemple,
	finishFunnel,
	lilacBush,
	parkBench,
	parkLamp,
	picnicBlanket,
} from './kit/hagaScenery'
import { withHat } from './kit/hats'
import { seeded } from './kit/seeded'
import type { Boost, Course, CourseDefinition, Obstacle } from './types'

/** Members with a volunteer sprite to stand and cheer in: the cheerers. */
const CHEERERS: RunnerName[] = [
	'lyra',
	'anna',
	'rick',
	'august',
	'keith',
	'josh',
	'eline',
]

/** A parkrun is 5 km. Haga's GPS track came out at 5.03. */
const terrain = createTerrain(heights, STEP_M, 5000)

function layOut(): Pick<Course, 'obstacles' | 'boosts' | 'scenery'> {
	const random = seeded(5032)
	const obstacles: Obstacle[] = []
	const boosts: Boost[] = []
	let fika = 0
	// A clear run off the start, and a clear run-in to the finish.
	let x = START_X + 700
	while (x < terrain.finishX - 500) {
		const roll = random()
		// No mud at Haga: rocks and branches.
		if (roll < 0.42) obstacles.push({ kind: 'rock', x })
		else if (roll < 0.72) obstacles.push({ kind: 'branch', x })
		else if (roll < 0.88)
			boosts.push({
				kind: 'fika',
				x,
				height: random() < 0.5 ? 26 : 95,
				// Each in turn: picking at random would reshuffle the rest of the course.
				item: FIKA_ITEMS[fika++ % FIKA_ITEMS.length],
			})
		else
			boosts.push({
				kind: 'cheer',
				x,
				member: CHEERERS[Math.floor(random() * CHEERERS.length)],
			})
		// Further apart early on, closer together towards the end.
		const progress = (x - START_X) / terrain.length
		x += 380 + random() * (520 - progress * 260)
	}

	addGeese(obstacles, boosts)

	const scenery: Course['scenery'] = []
	const assets = [tree1, tree2, tree1, shrub1, shrub2, flower1, flower2]
	for (let at = -400; at < terrain.finishX + 900; at += 90 + random() * 260) {
		// Nothing in front of the Copper Tents.
		if (Math.abs(at - TENTS_X) < TENTS_ROOM) continue
		scenery.push({
			x: Math.round(at),
			asset: assets[Math.floor(random() * assets.length)],
		})
	}
	// Haga's gate, just off the start, clear of what's around it.
	for (let i = scenery.length - 1; i >= 0; i--)
		if (Math.abs(scenery[i].x - GATE_MIDDLE) < GATE_ROOM) scenery.splice(i, 1)
	scenery.push(...hagaGate())
	// The finish arch, with nothing stood behind it, nor where the funnel
	// stands past it.
	for (let i = scenery.length - 1; i >= 0; i--)
		if (byFinish(scenery[i].x)) scenery.splice(i, 1)
	// The finish funnel, just back of the path past the arch, so whoever
	// carries on over the line runs on in front of it.
	scenery.push({
		x: terrain.finishX + FUNNEL_X,
		asset: finishFunnel,
		scale: 2,
		setBack: 12,
		onFloor: true,
		strip: { count: FUNNEL_FRAMES },
		frameTicks: CLAP_TICKS,
	})
	// Ekotemplet, the Echo Temple, with nothing stood in front of it.
	for (let i = scenery.length - 1; i >= 0; i--)
		if (Math.abs(scenery[i].x - TEMPLE_X) < TEMPLE_ROOM) scenery.splice(i, 1)
	scenery.push({ x: TEMPLE_X, asset: echoTemple, scale: 2 })
	// Brunnsviken, glimpsed on the run-in, with nothing stood in front of it.
	for (let i = scenery.length - 1; i >= 0; i--)
		if (Math.abs(scenery[i].x - WATER_X) < WATER_ROOM) scenery.splice(i, 1)
	scenery.push({ x: WATER_X, asset: brunnsviken, scale: 2 })
	// The buffalo statues, out on the lawn, with nothing stood in front of them.
	for (let i = scenery.length - 1; i >= 0; i--)
		if (Math.abs(scenery[i].x - BUFFALO_X) < BUFFALO_ROOM) scenery.splice(i, 1)
	scenery.push({ x: BUFFALO_X, asset: buffaloStatues, scale: 2 })
	scenery.push(...parkScenery())
	const onPath = [...obstacles, ...boosts]
	// A picnic in the grass in front of the path, just before the buffalo,
	// along a little from anything on the path, and down clear of its edge.
	let blanketX = BLANKET_X
	while (onPath.some((o) => Math.abs(o.x - blanketX) < BLANKET_ROOM))
		blanketX -= 20
	scenery.push(...foreground(onPath, blanketX))
	scenery.push({
		x: blanketX,
		asset: picnicBlanket,
		scale: 2,
		front: true,
		setBack: -(PATH_BACK + PATH_FRONT + 14 + BLANKET_DOWN),
	})
	// Koppartälten, the Copper Tents, at the top of the hill, levelled on it.
	scenery.push({
		x: TENTS_X,
		asset: copperTents,
		scale: TENTS_SCALE,
		footing: true,
	})
	return { obstacles, boosts, scenery }
}

/** Where Haga's gate stands, its near post: just past the start. */
const GATE_X = START_X + 380
/** The middle of it all, gatehouses and all, and half its width and a little more. */
const GATE_MIDDLE = GATE_X + 32
const GATE_ROOM = 130 + 30

/** Half the finish arch's width, about 110 px, and a little more: nothing stands behind it. */
const FINISH_ROOM = 90
/** How far past the finish the funnel's middle is: it starts just past the arch's far post and goes about 180 px on. */
const FUNNEL_X = 160
/** How far past the finish nothing else stands: the funnel's far end, and a little more. */
const FUNNEL_ROOM = FUNNEL_X + 92 + 30
/** How long the funnel's crowd hold each clap. */
const CLAP_TICKS = 9

/** Whether `x` is by the finish: in front of the arch, or behind the funnel past it. */
const byFinish = (x: number) =>
	x > terrain.finishX - FINISH_ROOM && x < terrain.finishX + FUNNEL_ROOM

/**
 * Haga's gate, going back across the path, as a gateway does: its far
 * post and gatehouse behind the path, and its near post and the arch over
 * the path in front of whoever's going through, the bus and all. Its
 * gatehouses stand in line with its posts, on the one line back across
 * the path: the near one down in the grass in front of the path, the far
 * one up behind it, inside the park.
 */
function hagaGate(): Course['scenery'] {
	const gate = HAGA_GATE
	const house = HAGA_GATEHOUSE
	const far = GATE_X + gate.across
	/** How far along a px back across the path leans. */
	const lean = DEPTH_SLANT / (PATH_BACK + PATH_FRONT)
	/**
	 * A gatehouse `setBack` back, its middle on the line the posts stand
	 * on, going back across the path from `far` (where it crosses the
	 * path's back edge): where its picture's middle goes.
	 */
	const inLine = (setBack: number) =>
		Math.round(
			far +
				setBack * lean -
				(house.nearLeft + house.nearRight) / 2 +
				house.width / 2,
		)
	/** The near gatehouse all clear of the path's near edge, the far one back from the far post. */
	const nearSetBack = -(PATH_BACK + PATH_FRONT + 2 + house.depth)
	const farSetBack = 10
	return [
		{
			x: inLine(farSetBack),
			asset: house.right,
			scale: 2,
			setBack: farSetBack,
		},
		{
			x: far - gate.post + gate.backWidth / 2,
			asset: gate.back,
			scale: 2,
			setBack: 0,
			onFloor: true,
		},
		{
			x: GATE_X - gate.post + gate.frontWidth / 2,
			asset: gate.front,
			scale: 2,
			setBack: -(PATH_BACK + PATH_FRONT),
			front: true,
			onFloor: true,
		},
		{
			x: inLine(nearSetBack),
			asset: house.left,
			scale: 2,
			setBack: nearSetBack,
			front: true,
		},
	]
}

/** Where Ekotemplet stands: on the flat, a little under 4 km in. */
const TEMPLE_X = START_X + 3870 * PX_PER_M
/** Half the Echo Temple's width, and a little more: no trees in front of it. */
const TEMPLE_ROOM = 64 + 40

/** Where Brunnsviken comes into sight: down in the dip on the run-in, 4.55 km in. */
const WATER_X = START_X + 4550 * PX_PER_M
/** Half Brunnsviken's width, and a little more: no trees in front of it. */
const WATER_ROOM = 300 + 40

/** Where the pair of buffalo statues stand: out on the open lawn mid-course. */
const BUFFALO_X = START_X + 2400 * PX_PER_M
/** Half the statues' width, and a little more: no trees in front of them. */
const BUFFALO_ROOM = 76 + 40
/** Where the picnic blanket lies: in the grass in front of the path, just before the buffalo. */
const BLANKET_X = START_X + 2350 * PX_PER_M
/** Half the blanket's width, and a little more: no foreground plant on it, and nothing on the path over it. */
const BLANKET_ROOM = 31 + 30
/** How far down the grass the blanket lies, so its basket's clear of the path's edge. */
const BLANKET_DOWN = 16

/**
 * Haga's own: birches, lilacs, and the park's benches and lamps, in among
 * the oaks and pines. Their own random numbers, so the rest of the course is
 * laid out the same as ever.
 */
function parkScenery(): Course['scenery'] {
	const random = seeded(1786)
	const trees = [birchLeft, birchRight, birchTall, lilacBush, lilacBush]
	const scenery: Course['scenery'] = []
	for (let at = -200; at < terrain.finishX + 900; at += 160 + random() * 340) {
		const x = Math.round(at)
		if (Math.abs(x - TENTS_X) < TENTS_ROOM) continue
		if (Math.abs(x - TEMPLE_X) < TEMPLE_ROOM) continue
		if (Math.abs(x - WATER_X) < WATER_ROOM) continue
		if (Math.abs(x - GATE_MIDDLE) < GATE_ROOM) continue
		if (byFinish(x)) continue
		if (Math.abs(x - BUFFALO_X) < BUFFALO_ROOM) continue
		const roll = random()
		// Occasionally a bench, with a lamp beside it.
		if (roll < 0.12) {
			scenery.push({ x, asset: parkBench, scale: 2 })
			scenery.push({ x: x + 34, asset: parkLamp, scale: 2 })
		} else
			scenery.push({
				x,
				asset: trees[Math.floor(random() * trees.length)],
				scale: 2,
			})
	}
	return scenery
}

/** How far a shrub in front of the path keeps from a hazard or boost on it. */
const FOREGROUND_ROOM = 60

/**
 * A shrub, a patch of flowers, a lilac or a bench every so often in the grass in front
 * of the path, below its front edge, so the near field isn't bare. None
 * before a landmark, nor by anything on the path. Its own random numbers, so
 * the rest of the course is laid out the same as ever.
 */
function foreground(
	onPath: { x: number }[],
	blanketX: number,
): Course['scenery'] {
	const random = seeded(4417)
	const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
	// The PNGs have their cells baked in at 2 by 2; the lilac's and the
	// bench's drawn a cell a pixel. The lilac, the biggest, three times as
	// likely, and now and then a bench.
	const kinds = [
		{ asset: shrub1, scale: 1, height: 14 },
		{ asset: shrub2, scale: 1, height: 14 },
		{ asset: flower1, scale: 1, height: 14 },
		{ asset: flower2, scale: 1, height: 11 },
		{ asset: lilacBush, scale: 2, height: 18 * 2 },
		{ asset: lilacBush, scale: 2, height: 18 * 2 },
		{ asset: lilacBush, scale: 2, height: 18 * 2 },
		{ asset: parkBench, scale: 2, height: 10 * 2 },
	]
	const scenery: Course['scenery'] = []
	/** Where the last one went: none closer than 40 px to it. */
	let last = Number.NEGATIVE_INFINITY
	for (let at = 100; at < terrain.finishX + 600; at += 110 + random() * 170) {
		const x = Math.round(at)
		const { asset, scale, height } = pick(kinds)
		const down = Math.round(random() * 60)
		if (Math.abs(x - TENTS_X) < TENTS_ROOM) continue
		if (Math.abs(x - TEMPLE_X) < TEMPLE_ROOM) continue
		if (Math.abs(x - GATE_MIDDLE) < GATE_ROOM) continue
		if (Math.abs(x - terrain.finishX) < FINISH_ROOM) continue
		if (Math.abs(x - BUFFALO_X) < BUFFALO_ROOM) continue
		if (Math.abs(x - blanketX) < BLANKET_ROOM) continue
		if (onPath.some((o) => Math.abs(o.x - x) < FOREGROUND_ROOM)) continue
		if (x - last < 40) continue
		last = x
		scenery.push({
			x,
			asset,
			scale,
			front: true,
			// Below the path's front edge, and further the taller it is.
			setBack: -(PATH_BACK + PATH_FRONT + height / 2 + down),
		})
	}
	return scenery
}

/** How far short of the top the Copper Tents stand. */
const TENTS_SHORT = 160
/**
 * Where the Copper Tents stand, back from the path: just short of where the
 * course is highest, on the field, not out past its brow where the field
 * behind falls away.
 */
const TENTS_X = (() => {
	let top = START_X
	for (let x = START_X; x < terrain.finishX; x += 10)
		if (terrain.groundY(x) < terrain.groundY(top)) top = x
	return top - TENTS_SHORT
})()
/** How big the Copper Tents are drawn: twice their pixel size. */
const TENTS_SCALE = 2
/** Half the Copper Tents' width, and a little more: no trees in front of them. */
const TENTS_ROOM = 120 * TENTS_SCALE + 30

/** Room either side of geese, to see them fly off clear of whatever's next. */
const GEESE_ROOM = 320

/**
 * Geese, off Brunnsviken, standing about in the wider gaps between
 * everything else. Their own random numbers, so the rest of the course is
 * laid out the same as ever.
 */
function addGeese(obstacles: Obstacle[], boosts: Boost[]) {
	const random = seeded(1957)
	const placed: Obstacle[] = []
	const everything = [...obstacles, ...boosts].sort((a, b) => a.x - b.x)
	for (let i = 1; i < everything.length; i++) {
		const before = everything[i - 1]
		const after = everything[i]
		const behind = before.x + ('width' in before ? before.width / 2 : 30)
		const ahead = after.x - ('width' in after ? after.width / 2 : 30)
		if (ahead - behind < GEESE_ROOM * 2 || random() > 0.5) continue
		placed.push({
			kind: 'geese',
			x: Math.round((behind + ahead) / 2),
			count: 1 + Math.floor(random() * 3),
		})
	}
	obstacles.push(...placed)
	obstacles.sort((a, b) => a.x - b.x)
}

/** How many flocks fly over, spread round the course. */
const FLYOVERS = 6

/**
 * Geese flying over from behind, occasionally: their own random numbers
 * too, to leave everything else where it was.
 */
function flyOvers(): NonNullable<Course['flyovers']> {
	const random = seeded(2024)
	const from = START_X + 1200
	const spacing = (terrain.finishX - 900 - from) / FLYOVERS
	return Array.from({ length: FLYOVERS }, (_, i) => ({
		x: Math.round(from + spacing * (i + random() * 0.6)),
		count: 1 + Math.floor(random() * 3),
	}))
}

/**
 * Everything along it: and a crown of midsummer flowers, high over the
 * path a while after the geese have flown over, too high to jump for, but
 * not to be carried up to on a goose, or to bounce up to off someone's
 * head.
 */
const LAID_OUT = withHat(layOut(), 'flowerCrown', () => ({
	x: flyOvers()[2].x + 700,
	height: 160,
}))

/**
 * How far round the football's left lying: a little past the 1 km sign,
 * not on it; and how far it's kept from anything in the way.
 */
const FOOTBALL_AT = 1025 * PX_PER_M
const FOOTBALL_ROOM = 200

/** Where the football is: about a kilometre in, clear of anything in the way. */
const FOOTBALL = (() => {
	let x = START_X + FOOTBALL_AT
	while (
		[...LAID_OUT.obstacles, ...LAID_OUT.boosts].some(
			(o) => Math.abs(o.x - x) < FOOTBALL_ROOM,
		)
	)
		x += 20
	return x
})()

export const haga: CourseDefinition = {
	id: 'haga',
	name: 'Haga',
	blurb: 'The home course. Rocks, branches, and geese to catch a ride on.',
	parkrun: true,
	// Its grass in tufts, a daisy or a buttercup in it, and grit and
	// pebbles on its path.
	look: {
		ground: texturedGround('haga-grass', 'haga-trail'),
		groundDefs: HAGA_GRASS + HAGA_TRAIL,
	},
	terrain,
	runDirectors: ['claire', 'eline'],
	cheerers: CHEERERS,
	...LAID_OUT,
	flyovers: flyOvers(),
	football: FOOTBALL,
	// The football, dribbled all 4 km to the line, and over it.
	special: {
		goal: 'Score a goal',
		done: (run) => (run.counts.football ?? 0) > 0,
	},
}
