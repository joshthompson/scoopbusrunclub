import type { RunnerName } from '@/data/runners'
import wallFar from '../assets/horizons/great-wall-far.png'
import wallNear from '../assets/horizons/great-wall-near.png'
import pandaStand from '../assets/runners/panda/stand.png'
import lantern from '../assets/scenery/lantern.png'
import {
	DEPTH_SLANT,
	PATH_BACK,
	PATH_FRONT,
	PX_PER_M,
	START_X,
} from '../game/constants'
import { GREAT_WALL_FIKA } from '../game/fika'
import {
	type Gap,
	type Terrain,
	createTerrain,
	withGaps,
} from '../game/terrain'
import { TOWER_HEIGHT, towerRoof, towerSpan } from '../game/towers'
import { PANDA } from '../runners/bonus'
import {
	BAMBOO_BUNDLE,
	GREAT_WALL_BRICKS,
	GREAT_WALL_PAVING,
	GREAT_WALL_SHRUBS,
	HILLSIDE,
	HILL_RIM,
	HILL_SHADE,
	WALL,
	WALL_DARKER,
	WALL_FOOT,
	bambooScaffold,
	breach,
	dragonBanner,
	greatWallBirds,
	mingCannon,
	wallBushes,
	wallForest,
	wallTuft,
	wallWoods,
} from './kit/greatWallScenery'
import { nearGap, scatter } from './kit/scatter'
import { seeded } from './kit/seeded'
import type { Course, CourseDefinition, PlatformDefinition } from './types'

/**
 * The Great Wall of China, a placeholder: along the top of the wall, up and
 * down the mountains it follows. Rubble to jump, and gaps where it's
 * crumbled away.
 */

const CHEERERS: RunnerName[] = [
	'lyra',
	'josh',
	'keith',
	'anna',
	'rick',
	'eline',
	'august',
]

const STEP_M = 10
const DISTANCE_M = 5000
/** Made up: long climbs and drops, as the wall goes over the mountains. */
const heights = Array.from({ length: DISTANCE_M / STEP_M + 1 }, (_, i) => {
	const m = i * STEP_M
	const rise = Math.min(1, m / 400, (DISTANCE_M - m) / 300)
	return (12 + 11 * Math.sin(m / 520 - 1.6) + 3 * Math.sin(m / 140)) * rise
})

/** Where the course finishes: as `createTerrain` puts it. */
const FINISH_X = START_X + DISTANCE_M * PX_PER_M

/** Where a guard tower could stand, over the walkway: every so often. */
const TOWER_SPOTS = (() => {
	const random = seeded(1421)
	const at: number[] = []
	for (let x = START_X + 1400; x < FINISH_X - 900; ) {
		at.push(Math.round(x))
		x += 2200 + random() * 1600
	}
	return at
})()

/**
 * The staircase: steps too high to run up, hopped one at a time. Each is a
 * Ledge: it stops you, but never throws you back.
 */
const STAIRS = 11
const TREAD = 44
const RISER = 20
/** Flat at the top, past the tower, then easing back down to the wall's line over this far. */
const TOP_PAST_TOWER = 260
const EASE_DOWN = 1600

/** The tower the staircase leads up to: the fourth, two and a half km in. */
const STAIR_TOWER: number | undefined = TOWER_SPOTS[3]
/**
 * Kept clear of gaps: round each tower, and the staircase's run-up, its top,
 * and the way back down.
 */
const NO_GAPS = [
	...TOWER_SPOTS.map((x) => ({ from: x - 300, to: x + 300 })),
	...(STAIR_TOWER === undefined
		? []
		: [
				{
					from: STAIR_TOWER - 220 - STAIRS * TREAD - 300,
					to: STAIR_TOWER + TOP_PAST_TOWER + EASE_DOWN + 300,
				},
			]),
]

/**
 * Where the wall's crumbled away: a gap to jump, every so often, but never
 * by a tower or on the staircase: one there goes just past it instead.
 */
function crumble(): Gap[] {
	const random = seeded(221)
	const gaps: Gap[] = []
	for (let x = START_X + 2600; x < FINISH_X - 1500; ) {
		const width = Math.round(80 + random() * 60)
		for (const keep of NO_GAPS)
			if (x + width > keep.from && x < keep.to) x = keep.to
		gaps.push({ from: x, to: x + width })
		x += 1900 + random() * 1700
	}
	return gaps
}

/** The wall over the mountains, before its staircase is built into it. */
const hills = createTerrain(heights, STEP_M, DISTANCE_M, {
	bumps: false,
	gaps: crumble(),
})

/** Where the guard towers stand: their spots clear of the gaps. */
const TOWERS = TOWER_SPOTS.filter((x) => !nearGap(hills, x, 300))

/**
 * One of the wall's super-steep staircases, as it has at points, built in
 * before a tower, at the top, as the towers are: up from just before it,
 * flat round it, and easing back down after.
 */
function withStaircase(ground: Terrain, tower: number): Terrain {
	const top = tower + TOP_PAST_TOWER
	const end = tower - 220
	const start = end - STAIRS * TREAD
	const eased = top + EASE_DOWN
	const foot = ground.groundY(start)
	const summit = foot - STAIRS * RISER
	const groundY = (x: number) => {
		if (x < start || x >= eased) return ground.groundY(x)
		if (x < end) return foot - (Math.floor((x - start) / TREAD) + 1) * RISER
		if (x < top) return summit
		const t = (x - top) / EASE_DOWN
		return summit + (ground.groundY(x) - summit) * t * t * (3 - 2 * t)
	}
	const slope = (x: number) =>
		x < start || x >= eased
			? ground.slope(x)
			: x < top
				? 0
				: (groundY(x + 4) - groundY(x - 4)) / 8
	const steps = Array.from({ length: STAIRS }, (_, k) => start + k * TREAD)
	return withGaps(
		{ length: ground.length, finishX: ground.finishX, groundY, slope },
		ground.gaps,
		[],
		steps,
	)
}

const terrain = STAIR_TOWER ? withStaircase(hills, STAIR_TOWER) : hills
/** Kept clear of anything in the way: the staircase, and the top of it. */
const onStairs = (x: number) =>
	!!STAIR_TOWER &&
	x > STAIR_TOWER - 220 - STAIRS * TREAD - 160 &&
	x < STAIR_TOWER + TOP_PAST_TOWER
/**
 * Up on the staircase's tower, Mei the panda, sat on a bundle of bamboo,
 * munching: the one roof that can be got up to on foot, up bamboo
 * scaffolding lashed against its side, a stage at a time. Get to her and
 * she's yours to run as.
 */
const PANDA_TOWER = STAIR_TOWER
/**
 * The scaffolding's stages: how far before the tower's side each starts,
 * how wide it is, and how high over the walkway. The top one's right up
 * against the tower, a hop under its roof.
 */
const SCAFFOLD = [
	{ before: 150, width: 70, height: 80 },
	{ before: 90, width: 80, height: 160 },
]
const scaffolding = (): PlatformDefinition[] =>
	PANDA_TOWER === undefined
		? []
		: SCAFFOLD.map(({ before, width, height }) => ({
				x: Math.round(towerSpan(PANDA_TOWER).left - before),
				width,
				height,
				art: bambooScaffold(width, height),
			}))
/** Mei's middle, on the tower's roof, halfway back across it as everyone stands, and her feet. */
const PANDA_X =
	PANDA_TOWER === undefined ? 0 : PANDA_TOWER + DEPTH_SLANT / 2 + 20
const PANDA_FEET =
	PANDA_TOWER === undefined ? 0 : terrain.groundY(PANDA_TOWER) - TOWER_HEIGHT

/** Dragons flying over, occasionally, one at a time. */
function dragons(): NonNullable<Course['flyovers']> {
	const random = seeded(1949)
	const from = START_X + 1800
	const spacing = (terrain.finishX - 1200 - from) / 4
	return Array.from({ length: 4 }, (_, i) => ({
		x: Math.round(from + spacing * (i + random() * 0.6)),
		count: 1,
	}))
}

/** In a guard tower, or near enough that nothing in the way should be. */
const inTower = (x: number) =>
	TOWERS.some((t) => {
		const { left, right } = towerSpan(t)
		return x > left - 120 && x < right + 120
	})

/** Room either side of a tower, kept clear of lanterns. */
const nearTower = (x: number) => TOWERS.some((t) => Math.abs(t - x) < 120)

/** Half the finish arch's width, about 110 px, and a little more: nothing stands behind it. */
const FINISH_ROOM = 110

function layOut(): Pick<Course, 'obstacles' | 'boosts' | 'scenery'> {
	const random = seeded(1368)
	let fika = 0
	const { obstacles, boosts } = scatter({
		terrain,
		random,
		clear: (x) => !nearGap(terrain, x) && !onStairs(x) && !inTower(x),
		pick: (x) => {
			const roll = random()
			if (roll < 0.3) return { kind: 'rock', x }
			if (roll < 0.55)
				return { kind: 'tourists', x, count: 2 + Math.floor(random() * 2) }
			if (roll < 0.82)
				return {
					kind: 'fika',
					x,
					height: random() < 0.5 ? 26 : 95,
					item: GREAT_WALL_FIKA[fika++ % GREAT_WALL_FIKA.length],
				}
			return {
				kind: 'cheer',
				x,
				member: CHEERERS[Math.floor(random() * CHEERERS.length)],
			}
		},
	})
	// A bamboo hat (dǒulì), blown along the walkway past the second tower: jump for it.
	for (
		let x = (TOWERS[1] ?? START_X + 2400) + 300;
		x < terrain.finishX - 600;
		x += 40
	)
		if (!nearGap(terrain, x) && !onStairs(x) && !inTower(x) && !nearTower(x)) {
			const clear = (o: { x: number }) => Math.abs(o.x - x) > 140
			obstacles.splice(0, obstacles.length, ...obstacles.filter(clear))
			boosts.splice(0, boosts.length, ...boosts.filter(clear))
			boosts.push({ kind: 'hat', x, height: 64, hat: 'bambooHat' })
			boosts.sort((a, b) => a.x - b.x)
			break
		}
	// Red lanterns along the walkway, and in between them dragon banners,
	// occasionally an old cannon at the parapet, and grass in the cracks.
	const scenery: Course['scenery'] = []
	let n = 0
	for (let at = -300; at < terrain.finishX + 900; at += 260 + random() * 200) {
		if (nearTower(at) || Math.abs(at - terrain.finishX) < FINISH_ROOM) continue
		const x = Math.round(at)
		const which = n++ % 6
		if (which === 1 || which === 4)
			scenery.push({ x, asset: dragonBanner, scale: 2 })
		else if (which === 3) scenery.push({ x, asset: mingCannon, scale: 2 })
		else scenery.push({ x, asset: lantern })
		if (which % 2 === 0) scenery.push({ x: x + 90, asset: wallTuft, scale: 2 })
	}
	// Where it's crumbled away, a breach in it, the bushes grown up round the heap.
	terrain.gaps.forEach((gap, i) => {
		scenery.push(...breach(terrain, gap, 1600 + i))
	})
	return { obstacles, boosts, scenery }
}

/** The battlements' brick, a little darker than the wall's, so they stand out; and their tops, catching the light. */
const PARAPET_DIM = 'rgba(36, 28, 20, 0.24)'
const PARAPET_CAP = 'rgba(255, 250, 232, 0.3)'

export const greatWall: CourseDefinition = {
	id: 'great-wall',
	name: 'Great Wall of China',
	blurb:
		'Along the top of the wall, over the mountains: rubble, and gaps where it has crumbled.',
	terrain,
	towers: TOWERS,
	// Their roofs, to stand on: up there, off a dragon, the special goal.
	platforms: [...TOWERS.map((x) => towerRoof(terrain, x)), ...scaffolding()],
	...(PANDA_TOWER !== undefined && {
		found: {
			runner: PANDA.id,
			x: PANDA_X,
			y: PANDA_FEET,
			waiting: {
				seat: BAMBOO_BUNDLE,
				sink: 6,
				up: pandaStand,
				near: 140,
				says: ['Ni hao!', 'Bamboo?', 'Nice view!'],
			},
			toSelf: 'Another panda?!',
		},
	}),
	special: {
		goal: 'On top of a tower',
		done: (run) => !!run.toppedTower,
	},
	// A dragon occasionally, flying over from behind: jump into it for a ride.
	flyer: 'dragon',
	flyovers: dragons(),
	runDirectors: ['lyra', 'josh'],
	cheerers: CHEERERS,
	look: {
		palette: {
			'--sky-blue-top': '#bfe1ee',
			'--sky-blue-bottom': '#f3eedf',
			'--grass-green': '#4d7548',
		},
		horizon: {
			far: wallFar,
			near: wallNear,
			fill: '#86ab95',
			// The wooded hills just behind the wall.
			nearer: [
				wallWoods(1501, {
					leaves: '#557f48',
					lit: '#6f9a58',
					shade: '#40683a',
				}),
				// And the forest on down the slope, to the wall's foot.
				wallForest(
					1502,
					{
						leaves: '#4c7641',
						lit: '#5a8549',
						shade: '#406a39',
						deep: '#35592f',
					},
					// 30 px higher than a second band's usual place (`NEARER_STEP`
					// under the first), up under the woods' treetops.
					306,
				),
			],
		},
		horizonTrees: false,
		// The odd bird drifting across the sky, far off.
		skyFlyers: [
			{
				asset: greatWallBirds,
				width: 20,
				height: 6,
				frames: 2,
				scale: 2,
				count: 2,
				seconds: 48,
				bob: 10,
				band: [40, 150],
			},
		],
		// The parapet behind, the walkway, the parapet in front, and the
		// wall's face on down, in brick; the bushes round its foot, and the
		// hill on down.
		ground: [
			// The parapet behind: brick, as its merlons are, a little darker, lit along its top.
			[-PATH_BACK - 10, 'url(#great-wall-bricks)'],
			[-PATH_BACK - 10, PARAPET_DIM],
			[-PATH_BACK - 10, PARAPET_CAP],
			[-PATH_BACK - 8, 'url(#great-wall-bricks)'],
			[-PATH_BACK - 8, PARAPET_DIM],
			[-PATH_BACK, WALL.walkway],
			[-PATH_BACK, 'url(#great-wall-paving)'],
			[PATH_FRONT - 2, WALL.dark],
			[PATH_FRONT + 8, WALL.coping],
			[PATH_FRONT + 12, WALL.shadow],
			[PATH_FRONT + 14, 'url(#great-wall-bricks)'],
			// Darker toward its foot.
			[PATH_FRONT + WALL_DARKER, 'rgba(40, 34, 26, 0.08)'],
			[PATH_FRONT + WALL_FOOT - 4, HILL_RIM, true, wallBushes],
			[PATH_FRONT + WALL_FOOT - 2, HILLSIDE, true, wallBushes],
			[PATH_FRONT + WALL_FOOT - 2, 'url(#great-wall-shrubs)', true, wallBushes],
			...HILL_SHADE.map(([offset, fill]): [number, string, boolean] => [
				PATH_FRONT + offset,
				fill,
				true,
			]),
		],
		groundDefs: GREAT_WALL_BRICKS + GREAT_WALL_PAVING + GREAT_WALL_SHRUBS,
		// See-through: where it's crumbled, the hill behind it, through the breach.
		gap: 'none',
		// In brick, a little darker than the wall, their tops catching the light.
		battlements: {
			stone: WALL.parapet,
			shade: WALL.dark,
			brick: {
				fill: 'url(#great-wall-bricks)',
				dim: PARAPET_DIM,
				shade: 'rgba(30, 24, 18, 0.36)',
			},
			cap: PARAPET_CAP,
			roof: WALL.walkway,
		},
	},
	...layOut(),
}
