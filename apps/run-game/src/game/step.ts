import type { Obstacle } from '../courses/types'
import { BOULDER_SIZE } from '../draw/art/boulder'
import { geeseWidth } from '../draw/art/geese'
import { KIDS_REACH_UP, kidsWidth } from '../draw/art/kids'
import { STALACTITE_HEIGHT } from '../draw/art/stalactite'
import { TOURISTS_HEIGHT, touristsWidth } from '../draw/art/tourists'
import { TALL_HURDLE_CLEAR, TALL_HURDLE_HEIGHT } from '../draw/art/track'
import { flyerLook } from '../draw/flyerLook'
import { rideLook } from '../draw/rideLook'
import { bonusRunner } from '../runners/bonus'
import { collect } from '../saved/collected'
import { runnerUnlocked, unlockRunner } from '../saved/unlocked'
import { play } from '../sfx'
import {
	GERM_GIVE,
	GERM_REACH,
	GERM_SIZE,
	germHeight,
	onValve,
	stepHeart,
} from './body'
import { bouldersAt } from './boulders'
import { boardCarts, rideCart, stepCarts } from './carts'
import { alongCave, ceilingAt, inTunnel, rockOver } from './cave'
import { cheats } from './cheats'
import { intoCoffin, rideCoffin, stepCoffin } from './coffin'
import { PICKUP_WORD, courseHat } from './collectables'
import {
	AIR_STEER,
	AIR_STEER_BACK,
	AIR_STEER_ON,
	BARCODE_BOOST,
	BARCODE_POINTS,
	BARCODE_TALL,
	BARCODE_WIDTH,
	BUS_HILL_PULL,
	BUS_HOLD_TICKS,
	BUS_LEASH_FULL,
	BUS_LEASH_GROWTH,
	BUS_LEASH_LATE_GROWTH,
	BUS_LEASH_MAX,
	BUS_RAMP_TICKS,
	BUS_START_SPEED,
	BUS_START_X,
	BUS_TOP_SPEED,
	CAMERA_LEAD,
	CAMERA_PAST_FINISH,
	CAMERA_TURN,
	CHEER_BOOST,
	CHEER_POINTS,
	COAST_KEEP,
	CONE_POINTS,
	CORGI_GALLOP,
	CORGI_GRIP,
	COUNTDOWN_STEP_TICKS,
	DRAGON_LEAP,
	DUCK_HEIGHT,
	FIKA_BOOST,
	FIKA_POINTS,
	GATE_BOOST,
	GATE_POINTS,
	GLIDER_KNOCK_DROP,
	GLIDER_KNOCK_SPEED,
	GLIDER_WING,
	GOOSE_CARRY_HEIGHT,
	GOOSE_CARRY_SPEED,
	GRAVITY,
	HAT_POINTS,
	HAT_REACH,
	HAZARD_POINTS,
	HILL_PULL,
	HITBOX_HALF_WIDTH,
	JUMP_CUT,
	JUMP_SPEED,
	LEFT_EDGE,
	LET_GO_KEEP,
	MUD_TOP_SPEED,
	PATH_FRONT,
	PUMPKIN_BOOST,
	PUMPKIN_POINTS,
	PX_PER_M,
	RIDE_LEAP,
	RING_BOOST,
	RING_POINTS,
	ROUND_BUS_LEASH_MAX,
	RUN_GRIP,
	RUN_LEAST,
	RUN_STILL,
	RUN_TOP_SPEED,
	SLIDE_KEEP,
	SPEED_POINTS,
	SQUASHED_TOP_SPEED,
	STAND_HEIGHT,
	START_LEAD,
	START_X,
	STUMBLE_SPEED,
	STUMBLE_TICKS,
	TURN_GRIP,
	VIEW_HEIGHT,
	VIEW_WIDTH,
	hillPull,
	topSpeed,
} from './constants'
import { MUMMY_HEIGHT } from './constants'
import { scoopCorgis, stepCorgis } from './corgis'
import { cyclistAt, deckAt, deckUnder } from './cyclists'
import { danceAndSit } from './decided'
import { stepDrone } from './drone'
import { soundEruption } from './eruptionSounds'
import { FIKA_SIZE, type FikaItem } from './fika'
import {
	CONDOR_SPEED,
	carryHeight,
	catchLine,
	glide,
	rideCondor,
	stepFlyers,
} from './flyers'
import { stepFollowers } from './followers'
import { stepFootball } from './football'
import { scoopFurbies, stepFurbies } from './furbies'
import { atSea, glidingBox, stepGliding } from './gliders'
import { DRAWN_FROM } from './groundColumns'
import { stepHarvester } from './harvester'
import { HAT_RULES, type Hat, WORN_FIKA, sameHat } from './hats'
import { hearHouse, stepHaunt } from './haunted'
import { ICE_COAST_KEEP, ICE_GRIP, ICE_SLIDE, iceAt } from './ice'
import { interviewUnderway, interviewing, stepInterview } from './interview'
import {
	BELL_UP,
	JELLYFISH_REACH,
	TENTACLE_DOWN,
	TENTACLE_REACH,
	jellyfishHeight,
} from './jellyfish'
import {
	dropOut,
	lifeboatView,
	overSide,
	rideLifeboat,
	stepLifeboat,
} from './lifeboat'
import { stepLightning } from './lightning'
import { callOut, landLongJump, longJumpTakeOff, sandDrag } from './longJump'
import { beastCamera, beastHolding, stepBeast } from './manBearPig'
import { MOLE_HOP, burrowing, onMole } from './moles'
import { mummyAt } from './mummies'
import { bounceOff, scoopPack, stepPack } from './pack'
import {
	landingOn,
	platformAt,
	platformMove,
	setOffPlatforms,
} from './platforms'
import { busHeld, isHeld, portalCamera, stepPortals } from './portals'
import {
	RIVER_BUS_PACE,
	WADE_TOP_SPEED,
	bounceOnCrocodile,
	inRiver,
	touchedDown,
	wading,
} from './river'
import { brokenHalf, sagOf, stepRopeBridges } from './ropeBridge'
import { sandHeap, sandOver, wakeSandfalls } from './sandfalls'
import {
	atLaunch,
	climbLadder,
	comingAtLaunch,
	dropsIn,
	dropsThrough,
	fling,
	flyOut,
	goingIn,
	inPit,
	inSludge,
	intoWell,
	keepIn,
	ontoLadder,
	secretCeiling,
	secretRoof,
	underground,
} from './secret'
import {
	HANDS_HOLD,
	HANDS_REACH,
	SEWAGE_FALL,
	SEWAGE_REACH,
	SWAMP_HEIGHT,
	SWAMP_REACH,
	sewageAt,
	swampManAt,
} from './sewer'
import { sharkBites, sharkDone, sharkSwim, stepSharks } from './sharks'
import { stepSkiing } from './skis'
import {
	GULL_HEIGHT,
	GULL_WIDTH,
	RING_ROOM,
	balloonAt,
	gullsAt,
	overlap,
	stormAt,
	turbineAt,
	turbineHits,
	whaleAt,
} from './sky'
import {
	asteroidHeight,
	asteroidReach,
	bossArena,
	bossFighting,
	busSlowAt,
	foundFree,
	gravityAt,
	intoAlien,
	liftAt,
	stepSpace,
	stompAlien,
} from './space'
import { spiderAt, spiderLook } from './spiders'
import { soundSplashes } from './splashes'
import { soundStalactites, stalactiteAt, wakeStalactites } from './stalactites'
import { steamFires } from './steam'
import {
	diveIn,
	inDeepWater,
	stepSwimming,
	surfaceFloor,
	swimmingBox,
	underwater,
} from './swim'
import { TOWER_DOOR, TOWER_HEIGHT, towerSpan } from './towers'
import {
	BABY_BUS_PARKED,
	type Body,
	type BoostState,
	type ObstacleState,
	type Racer,
	type World,
	bodyHeight,
	isCaught,
	scoopObstacle,
} from './world'
import { heldOnWreck, landOnWreck } from './wreck'
import { wakeZombies, zombieAt } from './zombies'

/** How far into a spider's head or back someone can come down, a tick, and still bounce off it. */
const SPIDER_GIVE = 14
/** How long a popup stays up. */
export const POPUP_TICKS = 45
/** How far a popup floats up the screen, a tick. */
export const POPUP_RISE = 0.8
/** How long a cheerer's bubble stays up. */
const CHEER_TICKS = 70
/** How long a Ring stays lit up, flown through. */
const RING_GLOW_TICKS = 30
/** Speed bleeds back down to top speed this much slower than it builds, so a boost lasts. */
export const OVERSPEED_GRIP = 0.008
/** Running on over the finish line, and off the right of the screen. */
const RUN_OFF_SPEED = 6
/** How far past the right of the screen they get before the summary comes up. */
const RUN_OFF_PAST = 60
/**
 * Over the line, how far past it the first one in slows to a stop, to dance:
 * in front of the bus, parked behind them, and in view. Everyone in after
 * them stops `DANCE_APART` further back, down to `DANCE_NEAREST`.
 */
const DANCE_PAST = 340
const DANCE_APART = 40
const DANCE_NEAREST = 120
/** How hard they slow down to stop there, a tick: they ease off from about 250px out. */
const DANCE_BRAKE = 0.07
/** How long they dance before the summary comes up. */
const DANCE_TICKS = 100
/** However they've got on over the line, how long before the summary comes up anyway. */
const FINISHED_MOST_TICKS = 420
/** How long the runner flies after being scooped before the result shows. */
const SCOOPED_TICKS = 70
/** How fast a boulder sends whoever it hits sliding back down its slope, and how long they sit at its foot. */
const TUMBLE_SPEED = 6
const TUMBLE_SAT = 24
/** How high a heap of sand has to be under someone to bog them down. */
const SAND_BOGS = 4
/** How far down a Gap, below the Ground's line, a runner's Fallen. */
const FALL_DEPTH = 160
/**
 * How fast down someone lands for it to be a hard landing, with a stomp: a
 * fall of about 360 px or more (an ordinary jump lands at about 9.5).
 */
const HARD_LANDING = 18
/** How long the runner falls before the result shows. */
const FALLEN_TICKS = 60
/**
 * How far into the Ground someone still going up can get, a hop up a steep
 * slope, and be put on it, landed: any further, it's not a slope they've
 * hopped up, it's a wall, and that's not theirs to land on.
 */
const SLOPE_CATCH = 24

/** How long ducking drops through a Platform for, before it can be landed on again. */
export const DROP_TICKS = 14
/**
 * How far below the top of a Wall a runner's feet can be and still get up
 * onto it, rather than run into it.
 */
const WALL_STEP = 10
/** How fast a Wall throws a runner back. */
const WALL_BOUNCE = 1
/** How fast into a Wall a runner has to be going for it to throw them back. */
const WALL_BOUNCE_SPEED = 4
/** How far a step down the Ground can be before running off it is a drop, not a step. */
const STEP_DOWN = 12

/**
 * One tick of the whole game, in order: the phase, the runner, everyone else,
 * the furbies, corgis and flying geese, what they hit, the bus, the camera.
 */
export function stepWorld(world: World) {
	world.setTicks(world.ticks() + 1)
	if (cheats.toFinish && world.phase() === 'running') toFinish(world)
	// A Portal going off: everything stopped still till it's done.
	const frozen = stepPortals(world)
	// Or ManBearPig's cut scene: everything held but it, changing and roaring.
	const held = beastHolding(world)
	stepPhase(world, frozen || held)
	if (held) stepBeast(world)
	else if (!frozen) {
		// A lift waiting for someone, set off by whoever's stood on it.
		setOffPlatforms(world)
		for (const racer of world.racers)
			if (!isHeld(world, racer)) {
				const wasX = racer.body.x
				stepRunner(world, racer)
				hearHouse(world, racer, wasX)
			}
		for (const racer of world.racers) noteDancing(world, racer)
		stepPack(world)
		stepFurbies(world)
		stepCorgis(world)
		boardCarts(world)
		stepCarts(world)
		stepLifeboat(world)
		stepCoffin(world)
		stepFootball(world)
		stepFollowers(world)
		stepSharks(world)
		soundEruption(world)
		stepLightning(world)
		soundSplashes(world)
		stepHarvester(world)
		stepFlyers(world)
		wakeZombies(world)
		wakeStalactites(world)
		soundStalactites(world)
		wakeSandfalls(world)
		for (const racer of world.racers)
			if (!isHeld(world, racer)) collide(world, racer)
		// Huddinge's wild boar, out on the path; or ManBearPig, after someone.
		stepBeast(world)
		// Kristineberg's drone, after everyone's moved: bumping heads, or knocked out of the sky.
		stepDrone(world)
		// Its reporter, interviewing whoever wins.
		stepInterview(world)
		// A minigame: its own goings-on, and no bus.
		world.minigame?.step()
		// Decided: the winner dances, everyone else sits, till it ends.
		danceAndSit(world)
		startleGeese(world)
		if (!busHeld(world) && !world.minigame) stepBus(world)
		// Rocket Launch's aliens' bolts, its cage and its boss; the bus
		// waiting outside its room.
		stepSpace(world)
	}
	// Everyone else out running isn't stopped, though: on into the shrink
	// ray after the Players, and shrunk away themselves, as it goes off.
	else stepPack(world, true)
	stepHeart(world)
	// Rope bridges, giving under whoever's on them, Pacers too.
	if (world.ropeBridges.length)
		stepRopeBridges(
			world.ropeBridges,
			world.platforms,
			world.terrain,
			world.ticks(),
			[
				...world.racers
					.filter((r) => !r.out)
					.map((r) => ({ x: r.body.x, y: r.body.feetY })),
				...world.pack.map((p) => ({ x: p.x, y: p.feetY })),
			],
		)
	// A minigame decides its own Round, its arena kept still on the screen.
	if (world.round && !world.minigame) decideRound(world)
	// The camera on the Portal going off, if one is, or ManBearPig's cut
	// scene; or as usual.
	if (!world.minigame && !portalCamera(world) && !beastCamera(world)) {
		if (world.round) frameEveryone(world)
		else stepCamera(world)
	}
	// Anyone left behind off the screen in Baby Mode: floated back onto it.
	// Not while ManBearPig's cut scene has the camera, everyone held still.
	if (!beastHolding(world)) rescueLost(world)

	// Not while flying out of the scoop: how far they got is where it got them.
	if (!isCaught(world.racers[0].out)) world.setPlayerX(world.body.x)
	// A point a metre, for the furthest they've got round.
	const metres = Math.floor(
		Math.min(world.terrain.length, world.playerX() - START_X) / PX_PER_M,
	)
	if (metres > world.metres()) world.setMetres(metres)
	world.setBusX(world.bus.frontX)
	const now = world.ticks()
	if (world.popups().some((p) => now - p.born > POPUP_TICKS))
		world.setPopups((all) => all.filter((p) => now - p.born <= POPUP_TICKS))
}

function stepPhase(world: World, frozen = false) {
	const phase = world.phase()
	if (phase === 'countdown') {
		// A beep for each of "3", "2", "1", then a higher one for "Go!".
		if ((world.ticks() - 1) % COUNTDOWN_STEP_TICKS === 0) play('count')
		if (world.ticks() >= COUNTDOWN_STEP_TICKS * 3) {
			world.setPhase('running')
			play('go')
		}
		return
	}
	if (phase === 'running') {
		// Not while a Portal's going off: the clock stops, the bus with it.
		// Nor while everyone's shut in with a boss, the bus waiting outside.
		if (!frozen && !bossFighting(world))
			world.setRaceTicks(world.raceTicks() + 1)
		for (const racer of world.racers) {
			if (racer.out || racer.body.x < world.terrain.finishX) continue
			const ahead = world.racers.filter((r) => r.out === 'finished').length
			racer.out = 'finished'
			racer.outAt = world.ticks()
			freedHome(world, racer)
			racer.danceX =
				world.terrain.finishX +
				Math.max(DANCE_NEAREST, DANCE_PAST - ahead * DANCE_APART)
			play('finished')
			if (racer === world.racers[0] && !world.round) {
				world.setPhase('finished')
				world.finish.busGap = racer.body.x - world.bus.frontX
				speedBonus(world, racer)
			}
		}
		return
	}
	if (world.round) return
	// Over the line: the summary once they've stopped and danced a while
	// (or, if they've somehow not, run off the screen, or long enough).
	const player = world.racers[0]
	if (
		phase === 'finished' &&
		!world.result() &&
		((player.dancingSince !== undefined &&
			world.ticks() - player.dancingSince > DANCE_TICKS &&
			// Kristineberg's reporter, still asking them how it was.
			!interviewing(world, player)) ||
			world.body.x > world.camera() + VIEW_WIDTH + RUN_OFF_PAST ||
			(player.out === 'finished' &&
				world.ticks() - player.outAt > FINISHED_MOST_TICKS &&
				!interviewing(world, player)))
	)
		world.setResult({
			kind: 'finished',
			distance: world.terrain.length,
			busGap: world.finish.busGap,
		})
	if (phase === 'scooped' && !world.result() && world.body.spin > SCOOPED_TICKS)
		world.setResult({
			kind: 'scooped',
			distance: Math.max(0, world.playerX() - START_X),
			busGap: 0,
			...(world.body.smashed ? { smashed: true } : {}),
		})
	if (
		phase === 'fallen' &&
		!world.result() &&
		world.ticks() - world.racers[0].outAt > FALLEN_TICKS
	)
		world.setResult({
			kind: 'fallen',
			distance: Math.max(0, world.playerX() - START_X),
			busGap: 0,
		})
}

/**
 * How long the bus takes to drive from where it starts to the finish, at
 * its own pace, held at the start, then speeding up, as it does when nobody's
 * so far ahead it's pulled along: the time to beat.
 */
function busTicksToFinish(world: World) {
	let x = BUS_START_X
	let ticks = BUS_HOLD_TICKS
	while (x < world.terrain.finishX) {
		const ramp = Math.min(1, (ticks - BUS_HOLD_TICKS) / BUS_RAMP_TICKS)
		const pace = Math.max(
			BUS_START_SPEED + (BUS_TOP_SPEED - BUS_START_SPEED) * ramp,
			seaPace(world, x),
		)
		// Its own pace, as it goes up and down: on a ski slope, quicker down
		// it, up to the most anyone can go.
		// Through the sea, under it, slower.
		const swum = inDeepWater(world, x - BUS_MIDDLE_BEHIND)
			? (world.course.deepWater?.busPace ?? 1)
			: 1
		x += world.course.busDownhill
			? Math.min(pace * busHill(world, x), topSpeed(world) - ROUND_SEA_SLACK)
			: pace * swum * busSlowAt(world.course, x)
		ticks++
	}
	return ticks
}

/**
 * How fast the bus goes out at sea, at `x`, at least: none, on land. In a
 * Round, a little under its top speed, whatever the sea's, so a Player
 * going all out can still keep ahead of it.
 */
function seaPace(world: World, x: number) {
	const { sea } = world.course
	if (!sea || !atSea(world, x)) return 0
	return Math.min(sea.busSpeed, topSpeed(world) - ROUND_SEA_SLACK)
}
/** How much slower than anyone can go the bus goes at sea, in a Round. */
const ROUND_SEA_SLACK = 0.6

/**
 * Over the line: points for how much quicker round than the bus they were,
 * so the quicker the better, not just getting there.
 */
function speedBonus(world: World, racer: Racer) {
	const ahead = busTicksToFinish(world) - world.raceTicks()
	world.finish.ahead = ahead
	if (ahead <= 0) return
	const points = Math.round(ahead * SPEED_POINTS)
	world.addBonus('speed', points)
	world.popup(`Speedy! +${points}`, racer.body.x, racer.body.feetY - 90)
}

/**
 * How long the Round's winner runs on, and the last of anyone scooped flies,
 * before the Round's over.
 */
const WINNER_RUN_TICKS = 150

/**
 * How long the last Player left running has to stay up, once everyone else
 * is out, to win: half a second. Scooped or fallen before then, and they're
 * out too, last out, so they still win, but they have to earn it.
 */
const LAST_STANDING_TICKS = 30
/**
 * In Baby Mode, nobody's ever out but over the line: how long after the
 * first's in that the Round's called anyway, wherever the rest have got to.
 */
const BABY_CALLED_TICKS = 30 * 60

/**
 * A Round's decided once nobody's left running, or only one Player is (and
 * has been for `LAST_STANDING_TICKS`) and nobody's beaten the bus to the
 * line: they've outlasted everyone. In Baby Mode, once everyone's over the
 * line, or a while after the first. In order, then: over the line first,
 * then whoever was still running, furthest along first, then the scooped,
 * the last to go first.
 *
 * Whoever's still running once it's decided runs on as before, under their
 * own steam, the bus and all as it was, while the Round's wrapped up.
 */
function decideRound(world: World) {
	const { racers } = world
	if (world.phase() !== 'running' || world.order()) return
	const running = racers.filter((r) => !r.out)
	const someoneFinished = racers.some((r) => r.out === 'finished')
	const alone =
		!world.baby && racers.length > 1 && running.length === 1 && !someoneFinished
	if (!alone) world.aloneSince = undefined
	else world.aloneSince ??= world.ticks()
	const lastStanding =
		alone && world.ticks() - (world.aloneSince ?? 0) >= LAST_STANDING_TICKS
	const firstIn = Math.min(
		...racers.map((r) =>
			r.out === 'finished' ? r.outAt : Number.POSITIVE_INFINITY,
		),
	)
	const called = world.baby && world.ticks() - firstIn > BABY_CALLED_TICKS
	if (running.length > 0 && !lastStanding && !called) return

	const rank = (r: Racer) =>
		r.out === 'finished' ? 0 : isCaught(r.out) ? 2 : 1
	world.setOrder(
		[...racers].sort(
			(a, b) =>
				rank(a) - rank(b) ||
				(a.out === 'finished'
					? a.outAt - b.outAt
					: isCaught(a.out)
						? b.outAt - a.outAt
						: 0) ||
				b.body.x - a.body.x,
		),
	)
	world.decidedAt = world.ticks()
	// Everyone's out: it's over, the bus pulling up. Anyone still running
	// keeps on as they were.
	if (!running.length) world.setPhase('finished')
	if (lastStanding) {
		play('finished')
		world.popup(
			`${running[0].runner.name} wins!`,
			running[0].body.x,
			running[0].body.feetY - 90,
		)
	}
}

/**
 * Over the line, slowing down to stop where they're to dance (`danceX`):
 * `vx` kept down to what stops them there, braking evenly, and never
 * backwards, down a hill or not.
 */
export function slowToDance(racer: Racer, vx: number) {
	if (racer.out !== 'finished' || racer.danceX === undefined) return vx
	const left = Math.max(0, racer.danceX - racer.body.x)
	return Math.max(0, Math.min(vx, Math.sqrt(2 * DANCE_BRAKE * left)))
}

/**
 * Over the line and stood still, on their feet: dancing, from the tick they
 * stopped (`dancingSince`). Not up in the air, on a glider, or on anything.
 */
function noteDancing(world: World, racer: Racer) {
	const b = racer.body
	const dancing =
		racer.out === 'finished' &&
		b.grounded &&
		!b.gliding &&
		!b.swimming &&
		b.mount === 0 &&
		b.carried === 0 &&
		Math.abs(b.vx) < DANCING_STILL
	if (!dancing) racer.dancingSince = undefined
	else racer.dancingSince ??= world.ticks()
}
/** How much speed a minigame's winner keeps a tick, off ice: stopping quickly, to dance. */
const CELEBRATING_KEEP = 0.85
/** How slow someone has to be going to be stood still, dancing. */
export const DANCING_STILL = 0.3

/** Whether a decided Round's done with: the winner's run on, and the last scooped landed. */
export function roundOver(world: World) {
	return (
		!!world.order() &&
		world.ticks() - world.decidedAt > WINNER_RUN_TICKS &&
		// Kristineberg's winner, still being interviewed.
		!interviewUnderway(world) &&
		// A minigame still finishing off: Scoop Slam's commentators.
		!world.minigame?.holding?.()
	)
}

/** The countdown's word, if one's being said: "3", "2", "1", then "Go!" for a moment after. */
export function countdownWord(world: World) {
	const step = Math.floor(world.ticks() / COUNTDOWN_STEP_TICKS)
	return ['3', '2', '1', 'Go!'][step]
}

function stepRunner(world: World, racer: Racer) {
	const { terrain } = world
	const b = racer.body
	const phase = world.phase()

	if (racer.out === 'scooped') {
		b.x += b.vx
		b.feetY += b.vy
		b.vy += GRAVITY
		b.spin += 1
		return
	}
	if (racer.out === 'fallen') {
		// On down, out of sight.
		b.vx *= 0.9
		b.x += b.vx
		b.vy = Math.min(b.vy + GRAVITY, 14)
		b.feetY += b.vy
		return
	}

	// On the start line until "Go!": Haga climbs from the start, and the hill
	// would otherwise pull them back down it.
	if (phase === 'countdown') return

	const racing = phase === 'running' && !racer.out
	// Over the line, or the last one standing: running on.
	const finished = !racing
	// Held by a Swamp Man: nothing they press does anything till he lets go.
	const grabbed = racing && b.held > 0
	if (grabbed) b.held--
	// A minigame's own say on what holding them does.
	const pressed = racing && !grabbed ? racer.controls() : undefined
	const held =
		pressed && world.minigame?.controls
			? world.minigame.controls(racer, pressed)
			: pressed
	const right = !!held?.right
	const left = !!held?.left
	const up = !!held?.up
	const down = !!held?.down
	// Baby Mode: left behind, carried along faster, holding on or not.
	const catchUp = racing ? babyCatchUp(world, racer) : 0
	if (!racing) {
		b.mount = 0
		b.carried = 0
		b.condorFrom = undefined
	}
	if (b.bubble) {
		// Fallen, in Baby Mode: floating back in a bubble, nothing to do but
		// wait till it pops.
		floatBack(world, racer)
		b.wasUp = up
		return
	}
	if (b.stomped > 0) b.stomped--
	// A stumble knocks a Pumpkin off, or a helmet.
	if (b.stumble > 0 && b.hat && HAT_RULES[b.hat.kind].fallsOff)
		loseHat(world, b)
	if (b.dropping > 0) b.dropping--
	// A Ride wears out as it goes, leaping too, so it's only ever a while:
	// worn out in the air, they're off it, from its saddle, falling. A
	// mole's not till it's out of the rock: it won't leave you in it.
	if (b.mount > 0 && racing) {
		if (b.mount > 1 || !burrowing(world, b)) b.mount--
		if (b.mount === 0 && !b.grounded) b.feetY -= rideLook(world.course).saddle
	}
	/** On a mole: hopping along, and digging on through any rock in the way. */
	const mole = onMole(world, b)

	// Jumped into a Secret's coffin, coming down into it from over it.
	if (racing && !b.grounded && intoCoffin(world, racer, b.feetY - b.vy)) {
		b.wasUp = up
		return
	}
	// Onto a ladder up out of a Secret, holding up, off the floor or jumped
	// into it, and up it.
	if (racing && ontoLadder(world, b, up)) {
		b.wasUp = up
		return
	}
	if (b.ladder !== undefined) {
		if (climbLadder(world, b, up)) {
			world.popup('Out!', b.x, b.feetY - 80)
			play('jump')
		}
		b.wasUp = up
		return
	}
	if (b.coffin) {
		// In the coffin: sat up in it, down the hill, and into the ground.
		rideCoffin(world, racer)
		b.wasUp = up
		return
	}
	// Down out of the hole in a Secret's floor: into its lifeboat, if it's
	// still there; if it's gone, into the sea.
	if (racing && !b.lifeboat && dropOut(world, racer)) {
		fall(world, racer)
		b.wasUp = up
		return
	}
	if (b.lifeboat) {
		// In the lifeboat: along the water as whoever's at the tiller holds
		// right, or hopping a wave.
		rideLifeboat(world, racer, up && !b.wasUp, right)
		b.wasUp = up
		return
	}

	if (b.cart !== undefined) {
		// In a mine cart: down the line, holding on, or jumping it.
		rideCart(world, racer, up && !b.wasUp, down)
		b.wasUp = up
		return
	}

	if (b.carried > 0 && b.condorFrom) {
		// On a condor's back, off a Leap: nothing to do but hold on, till
		// it's down on the valley floor and lets go.
		b.grounded = false
		b.ducking = false
		b.facing = 1
		if (rideCondor(world, b)) {
			b.carried = 0
			b.on = undefined
			land(b)
			b.floor = b.feetY
		}
		b.wasUp = up
		return
	}
	if (racing && stepHaunt(world, racer)) {
		// In a haunted house's monster's clutches, or coming back up out of
		// a grave as a ghost: nothing to do but wait.
		b.wasUp = up
		return
	}
	if (b.secret === 'flung') {
		// Thrown up out of a Secret: nothing to do but fly, till they're up
		// over the course again.
		if (flyOut(world, b)) cameOut(world, racer)
		b.wasUp = up
		return
	}
	if (b.hanging) {
		// Hanging on to the end of a rope bridge they've broken, swinging
		// down with it: nothing to do but hold on, till they jump up out.
		hang(world, racer, up)
		b.wasUp = up
		return
	}
	if (b.carried > 0 && up && !b.wasUp) {
		// Jumping off a goose: up off it, as off the ground. Off a dragon's
		// back, pushing off it, higher: high enough, just before a guard
		// tower, to come down on its roof.
		b.carried = 0
		jump(b, flyerLook(world.course).seat ? DRAGON_LEAP : JUMP_SPEED)
		b.wasUp = up
		return
	}
	if (b.carried > 0) {
		// Carried by a goose: up and on, whatever's held, until it lets go,
		// or they do, with down. Out over Deep Water, a pterodactyl lets go,
		// past the diving point: down into it they drop.
		b.carried = down || pastDivingPoint(world, b.x) ? 0 : b.carried - 1
		b.grounded = false
		b.ducking = false
		b.facing = 1
		b.vx += (GOOSE_CARRY_SPEED - b.vx) * CORGI_GRIP
		// Up over whatever's coming, as a goose flies; through a tower's
		// doorway, low, on a dragon.
		b.vy = glide(b.feetY, carryHeight(world, b.x), CARRY_LIFT)
		const carriedFrom = b.x
		b.x += b.vx
		// Carried into a tower's side: knocked off, and down. Not on a
		// dragon: it takes you through.
		if (racing && !flyerLook(world.course).seat)
			hitTower(world, racer, carriedFrom)
		b.feetY += b.vy
		// Let go: falling from here, not still rising.
		if (b.carried === 0) b.vy = Math.max(0, b.vy)
		b.wasUp = up
		return
	}
	if (heldOnWreck(world, racer) || (racing && landOnWreck(world, racer))) {
		// Down on a shipwreck's deck, gliding low over it: held there by its
		// pirate, till he throws them back up into the air.
		b.wasUp = up
		return
	}
	if (b.gliding) {
		// On a glider: up and down as they steer it, till it comes down.
		const crashed = stepGliding(world, racer, { up, down, left, right })
		b.wasUp = up
		if (crashed && racing) fall(world, racer)
		return
	}
	if (b.swimming) {
		// Under the sea: swimming, till they're up on the shore.
		stepSwimming(world, racer, { up, down, left, right }, racing)
		b.wasUp = up
		return
	}
	if (b.board) {
		// On skis or a snowboard: down the hill, the whole way.
		const fell = stepSkiing(world, racer, { up, down, left, right }, racing)
		b.wasUp = up
		b.wasLeft = left
		b.wasRight = right
		b.wasDown = down
		if (fell) fall(world, racer)
		return
	}

	// Ducking on a Secret's stairs: down through them, to the floor that
	// goes on along under them.
	if (racing && dropsThrough(world, b, down)) {
		b.secret = 'in'
		b.grounded = false
		b.jumping = false
		b.ducking = false
		b.vy = 1
		play('whoosh')
		world.popup('Below decks!', b.x, b.feetY - 80)
	}

	// Ducking on a Platform: down through it, unless it's solid rock.
	if (
		b.grounded &&
		b.on !== undefined &&
		!world.platforms[b.on].solid &&
		down &&
		b.mount === 0
	) {
		b.droppingFrom = b.on
		b.dropping = DROP_TICKS
		b.on = undefined
		b.grounded = false
		b.vy = 1
	}

	// On ice, stood still or running against the slide: worked out below, on their feet.
	b.icePose = undefined
	if (b.grounded) {
		b.airBase = undefined
		// Platforms are flat, and so's a bed.
		const slope =
			b.on === undefined && !b.bed && !b.secret ? terrain.slope(b.x) : 0
		// In a Tunnel: kept down in it, ducking or not, and going through it
		// no slower than they went in.
		const low = inTunnel(world, b.x, b.feetY)
		if (!low) b.tunnelSpeed = undefined
		else b.tunnelSpeed ??= Math.abs(b.vx)
		// Knocked down by a boulder: sliding on back down the slope on their
		// back, to its foot, and sat there a moment.
		if (b.tumble !== undefined) {
			if (b.x > b.tumble) {
				b.knockedDown = Math.max(b.knockedDown, 2)
				b.vx = Math.min(b.vx, -TUMBLE_SPEED)
			} else {
				b.tumble = undefined
				b.vx = 0
				b.knockedDown = TUMBLE_SAT
			}
		}
		// Bounced on: sat down on the ground till they're up again.
		const knockedDown = b.knockedDown > 0
		if (knockedDown) b.knockedDown--
		// On a Slide: sat down sliding, whatever's held.
		b.ducking = down || low || onSlide(world, b.x) || knockedDown
		if (b.stumble > 0) b.stumble--
		if (b.squashed > 0) b.squashed--
		// Won, or done all there is in a minigame: stopped, dancing, whatever's held.
		const canDrive = b.stumble === 0 && !b.celebrating
		// Ducking, off a Ride: slid off its back, going as fast as it was.
		// Not off a mole in the rock, though.
		if (b.mount > 0 && down && !burrowing(world, b)) b.mount = 0

		if (b.mount > 0) {
			// On a corgi: galloping on, whatever's held.
			b.ducking = false
			b.facing = 1
			b.vx +=
				((rideLook(world.course).speed ?? CORGI_GALLOP) - b.vx) * CORGI_GRIP
		} else if (knockedDown) {
			// Sat down, bounced on: coming to a stop, sliding on any ice.
			b.vx *=
				COAST_KEEP + (ICE_COAST_KEEP - COAST_KEEP) * iceAt(world.course, b.x)
			b.vx += hillPull(slope) * HILL_PULL
		} else if (b.ducking) {
			// A slide: hardly slows on the flat, and gathers speed downhill.
			b.vx *= SLIDE_KEEP
			b.vx += hillPull(slope) * HILL_PULL * (slope > 0 ? 2 : 1)
			// Holding a way too: crawling along that way, slowly, if they're
			// not sliding any faster.
			const crawl = canDrive ? Number(right) - Number(left) : 0
			if (crawl && b.vx * crawl < CRAWL_SPEED)
				b.vx += (crawl * CRAWL_SPEED - b.vx) * CRAWL_GRIP
			if (b.tunnelSpeed !== undefined) {
				// Through a Tunnel no slower than they went in, and holding a
				// way, pushing on slowly up to a fair pace, however slowly
				// they started.
				if (crawl && b.tunnelSpeed < TUNNEL_PUSH_TO)
					b.tunnelSpeed = Math.min(TUNNEL_PUSH_TO, b.tunnelSpeed + TUNNEL_PUSH)
				b.vx = (b.vx < 0 ? -1 : 1) * Math.max(Math.abs(b.vx), b.tunnelSpeed)
			}
		} else {
			// Bogged down in mud, or wading a River, or a minigame's flood.
			const slowTo = b.muddy
				? MUD_TOP_SPEED
				: wading(world, b) || inSludge(world, b)
					? WADE_TOP_SPEED
					: b.wadeTop
			b.wadeTop = undefined
			const running =
				slowTo ?? RUN_TOP_SPEED + (b.hat ? HAT_RULES[b.hat.kind].speed : 0)
			// Squashed by a furby: slower, till they spring back up.
			const top =
				(b.squashed > 0 ? Math.min(running, SQUASHED_TOP_SPEED) : running) +
				catchUp
			// Holding both is standing still. Left behind in Baby Mode, on
			// regardless, unless they're holding back.
			const drive = canDrive
				? Number(right) - Number(left) || (catchUp > 0 ? 1 : 0)
				: 0
			// On ice: slow to get going, sliding on, and down any slope.
			const ice = iceAt(world.course, b.x)
			const icy = ice > 0
			/** Turned round to a standstill this tick: held there, this tick. */
			let stoppedShort = false
			if (finished) b.vx += (RUN_OFF_SPEED - b.vx) * RUN_GRIP * 2
			else if (drive) {
				const target = drive * top
				// Boosted past top speed the way they're going: let it last.
				const boosted = b.vx * drive > top
				// Holding against the way they're going: digging in, turning
				// round quickly, not slowing gradually to a stop first.
				const turning = b.vx * drive < 0
				b.vx +=
					(target - b.vx) *
					(boosted ? OVERSPEED_GRIP : turning ? TURN_GRIP : RUN_GRIP) *
					(1 + (ICE_GRIP - 1) * ice)
				// Dug in hard enough to go past a standstill: stopped there, this
				// tick, and off the other way from it at a run's pace. A tap the
				// other way, to stop short, stops them; it doesn't fling them
				// backwards (Red Light, Green Light's bots drifted back so).
				// Not pushed back off it by a hill, the same tick: turning to go
				// up one, they'd be stopped again every tick, and never get going.
				if (turning && b.vx * drive > 0) {
					b.vx = 0
					stoppedShort = true
				}
			}
			// Let go of: stopping, quickly, unless it's ice.
			else
				b.vx *= icy
					? LET_GO_KEEP + (ICE_COAST_KEEP - LET_GO_KEEP) * ice
					: b.celebrating
						? CELEBRATING_KEEP
						: LET_GO_KEEP
			// On ice: holding a way, running that way, legs going, whichever
			// way they're sliding; holding nothing, stood, sliding.
			if (ice > 0.5 && !finished) {
				b.icePose = drive ? 'run' : 'stand'
				if (drive) b.facing = drive > 0 ? 1 : -1
			}
			if (!stoppedShort)
				b.vx += hillPull(slope) * HILL_PULL * (1 + (ICE_SLIDE - 1) * ice)
			// Holding a way from a standstill, on their feet: off that way at
			// once, whatever the hill (see `RUN_LEAST`).
			if (
				drive &&
				!finished &&
				b.grounded &&
				!icy &&
				slowTo === undefined &&
				b.squashed <= 0 &&
				!b.celebrating &&
				// Stopped, or going that way: not mid-turn, so a tap the
				// other way still only stops them (Red Light, Green Light).
				!stoppedShort &&
				b.vx * drive >= 0 &&
				b.vx * drive < RUN_STILL
			)
				b.vx = drive * Math.min(RUN_LEAST, top)
			if (slowTo !== undefined && Math.abs(b.vx) > slowTo) b.vx *= 0.93
			if (b.squashed > 0 && Math.abs(b.vx) > SQUASHED_TOP_SPEED) b.vx *= 0.95
			b.vx = slowToDance(racer, b.vx)
		}

		// Through a long jump's sand: slowed down in it.
		sandDrag(world, b)

		if (
			up &&
			!b.wasUp &&
			!low &&
			!knockedDown &&
			!b.celebrating &&
			// Sat behind a teammate on their Ride: it's theirs to leap.
			b.passengerOn === undefined
		) {
			// Off a rope bridge that breaks: one more jump it's taken.
			if (b.on !== undefined && world.platforms[b.on].rope?.breaks)
				b.bridgeJumps = (b.bridgeJumps ?? 0) + 1
			// On a Ride, it leaps, with them on its back; otherwise, a jump.
			// In low gravity, floatier: slower, higher.
			jump(
				b,
				(b.mount > 0 ? RIDE_LEAP : JUMP_SPEED) * liftAt(world.course, b.x),
			)
			b.ducking = false
			b.on = undefined
			// Off the long jump's board, to be measured.
			if (racing) longJumpTakeOff(world, b)
		}
		// A mole hops again as soon as it's down, by itself.
		if (mole && b.grounded) {
			b.vy = -MOLE_HOP
			b.grounded = false
			b.jumping = false
			b.on = undefined
		}
	} else {
		// Ducking off a Ride, even with it in the air: from its saddle, falling.
		// Not off a mole in the rock, though.
		if (down && b.mount > 0 && !burrowing(world, b)) {
			b.feetY -= rideLook(world.course).saddle
			b.mount = 0
		}
		b.vy += GRAVITY * gravityAt(world.course, b.x)
		// Let go of jump on the way up: cut short, a hop. Held: the whole jump.
		const cut = JUMP_CUT * liftAt(world.course, b.x)
		if (b.jumping && !up && b.vy < -cut) b.vy = -cut
		if (b.vy >= 0) b.jumping = false
		if (mole) {
			// A mole's always in the air, hopping: on at a gallop, whatever's held.
			b.facing = 1
			b.vx +=
				((rideLook(world.course).speed ?? CORGI_GALLOP) - b.vx) * CORGI_GRIP
		} else if (b.climbing) {
			// Up out of the gorge: straight up the bank's side till they're
			// up over its top, then on, onto it.
			if (b.feetY < b.climbing.top - CLIMB_OVER) {
				b.vx = b.climbing.dir * CLIMB_ON
				b.climbing = undefined
			} else b.vx = 0
		} else if (b.launchX === undefined) {
			// Steering, a little on or a good deal back, off how fast they
			// took off, the way they're facing. Not on a measured jump, a long
			// jump's or off a ski jump: that's how far their run-up took them.
			b.airBase ??= b.vx
			const forward = b.airBase < 0 ? -1 : 1
			const on = forward > 0 ? right && !left : left && !right
			const back = forward > 0 ? left && !right : right && !left
			const most = b.airBase + forward * AIR_STEER_ON
			const least = b.airBase - forward * AIR_STEER_BACK
			if (on)
				b.vx =
					forward > 0
						? Math.max(b.vx, Math.min(most, b.vx + AIR_STEER))
						: Math.min(b.vx, Math.max(most, b.vx - AIR_STEER))
			if (back)
				b.vx =
					forward > 0
						? Math.min(b.vx, Math.max(least, b.vx - AIR_STEER))
						: Math.max(b.vx, Math.min(least, b.vx + AIR_STEER))
		}
		// A propeller beanie: holding jump on the way down, floating down.
		// Only on its own course, where it's found: Furby Fields' floats
		// are what it's for. Worn on into Endless's next, it's just a hat.
		b.floating =
			!mole &&
			up &&
			b.vy > FLOAT_FALL &&
			!!b.hat &&
			!!HAT_RULES[b.hat.kind].floats &&
			courseHat(world.course)?.kind === b.hat.kind
		if (b.floating) b.vy = FLOAT_FALL
	}
	if (b.grounded) b.floating = false
	b.wasUp = up
	// Facing the way they're going; on ice, the way they're running, or as they were.
	if (!b.icePose) {
		if (b.vx > 0.5) b.facing = 1
		else if (b.vx < -0.5) b.facing = -1
	}

	const top = topSpeed(world) + catchUp
	b.vx = grabbed ? 0 : Math.max(-top, Math.min(top, b.vx))

	// Carried along by a Moving Platform.
	const ticks = world.ticks()
	if (b.grounded && b.on !== undefined)
		b.x += platformMove(terrain, world.platforms[b.on], ticks).x
	// Or an escalator, its steps carrying whoever's stood on them.
	else if (b.grounded && !b.bed && !b.secret)
		b.x += escalatorCarry(world.course, b.x)
	// Or a bed, wheeled along, as far as it's gone since last tick, turned
	// round with it at the end of its way. Not if they're off it since, up
	// in the air or put somewhere else.
	if (b.bed && (!b.grounded || b.on !== undefined || b.feetY !== b.bed.top))
		b.bed = undefined
	const deck = b.bed && deckAt(world, b.bed.index)
	if (b.bed && deck) {
		b.x += deck.left - b.bed.left
		b.bed.left = deck.left
	}

	// The bus is in the way long before this, but the ground runs out here.
	const from = b.x
	b.x = Math.max(LEFT_EDGE, b.x + b.vx)
	// Down a Secret's Gap, past its lip: on the way into it, not falling.
	if (racing && goingIn(world, b)) {
		b.secret = 'in'
		// Through its bridge, ducking on it.
		if (world.course.secret?.bridged) {
			play('whoosh')
			world.popup('Down you go!', b.x, b.feetY - 80)
		}
	}
	// Or come down onto a well: down it, feet first.
	else if (racing && dropsIn(world, b)) {
		b.secret = 'in'
		b.grounded = false
		b.jumping = false
		b.vy = Math.max(0, b.vy)
		play('whoosh')
		world.popup('Into the well!', b.x, b.feetY - 80)
	}
	// Or over the edge of a drop that's meant: told so, going over.
	else if (
		racing &&
		world.course.drop &&
		from < world.course.drop.x &&
		b.x >= world.course.drop.x
	) {
		play('whoosh')
		world.popup(world.course.drop.says, b.x, b.feetY - 80)
	}
	// And in it, kept in it: nothing on the course over it in the way.
	if (b.secret) keepIn(world, b, bodyHeight(b))
	else if (racing) {
		callOut(world, b, from)
		hitWall(world, racer, from)
		hitTower(world, racer, from)
		// A mole digs on through the rock, rather than running into it.
		if (!mole) hitRockFace(world, racer, from)
	}

	// Down in a Secret, its floor's their Ground, with no Gap in it.
	const secret = b.secret ? world.course.secret : undefined
	// Or up on a heap of sand, poured down onto it.
	const ground = secret
		? secret.floor
		: terrain.groundY(b.x) - sandOver(world, b.x)
	// Or a pit in its floor, under a coaster's leap.
	const overGap = secret ? inPit(world, b.x) : terrain.inGap(b.x)
	if (b.grounded) {
		if (b.on !== undefined) {
			const platform = world.platforms[b.on]
			const at = platformAt(terrain, platform, ticks)
			// Run off the end of it: off a solid shelf's corner once they're
			// all off it (see `landingOn`).
			const edge = platform.solid ? HITBOX_HALF_WIDTH : 0
			if (platform.broken || b.x < at.left - edge || b.x > at.right + edge)
				leaveFooting(b)
			else b.feetY = at.top + sagOf(world.ropeBridges, b.on, b.x)
		} else if (b.bed) {
			// Off the end of the bed, or the bus has scooped it out from under them.
			if (!deck || b.x < deck.left || b.x > deck.right) leaveFooting(b)
			else b.feetY = b.bed.top = deck.top
		} else if (overGap || stepsDown(world, from, b.x, ground - b.feetY))
			leaveFooting(b)
		else b.feetY = ground
	}
	if (!b.grounded) {
		const wasFeetY = b.feetY
		b.feetY += b.vy
		// Up into a Ceiling: a bump on the head, and no higher. Not on a
		// mole: up into the rock it digs.
		if (b.vy < 0 && !mole) {
			const height = bodyHeight(b)
			const over = secret
				? secretCeiling(world, b.x)
				: ceilingAt(world, b.x, wasFeetY - height)
			// And the Cave's Ceiling over their front: under a roof sloping
			// down ahead, a Tunnel's mouth, it's their front that bumps it,
			// rather than rising on into the rock.
			const ahead = secret
				? undefined
				: world.course.cave?.ceiling(b.x + b.facing * HITBOX_HALF_WIDTH)
			const ceiling =
				ahead !== undefined && ahead <= wasFeetY - height + 1
					? Math.max(ahead, over ?? ahead)
					: over
			if (ceiling !== undefined && b.feetY - height < ceiling) {
				b.feetY = ceiling + height
				b.vy = 0
				b.jumping = false
			}
		}
		const platform =
			b.vy >= 0 && !b.flungDown
				? landingOn(
						terrain,
						world.platforms,
						ticks,
						b.x,
						wasFeetY,
						b.feetY,
						b.dropping > 0 ? b.droppingFrom : undefined,
						HITBOX_HALF_WIDTH,
						(index, x) => sagOf(world.ropeBridges, index, x),
					)
				: undefined
		// Or onto a bed, wheeled along.
		const bed =
			!platform && b.vy >= 0
				? deckUnder(world, b.x, wasFeetY, b.feetY)
				: undefined
		if (platform && (overGap || platform.top <= ground)) {
			b.feetY = platform.top
			b.on = platform.index
			land(b)
			if (world.platforms[platform.index].tower) b.toppedTower = true
			if (racing) bounceOnBridge(world, racer, platform.index)
		} else if (bed && (overGap || bed.top <= ground)) {
			b.feetY = bed.top
			b.on = undefined
			land(b)
			b.bed = { index: bed.index, left: bed.left, top: bed.top }
		} else if (
			!overGap &&
			(b.vy >= 0
				? b.feetY >= ground
				: // Or still going up, but slower than the ground they're over
					// is, a hop up a steep slope (a pyramid's side): onto it,
					// not on up inside it.
					!mole && b.feetY > ground && b.feetY - ground < SLOPE_CATCH)
		) {
			b.feetY = ground
			b.on = undefined
			b.bridgeJumps = 0
			if (racing && b.vy >= HARD_LANDING) play('stomp')
			land(b)
		} else if (
			racing &&
			!b.climbing &&
			b.feetY > ground + (atSea(world, b.x) ? 0 : FALL_DEPTH)
		)
			// Down a Gap, out of sight; into the sea, as they hit it.
			fall(world, racer)
		// Down into the sea, to swim: diving in.
		else if (underwater(world, b.x, b.feetY)) {
			diveIn(world, b)
			play('splash')
		}
	}
	if (b.grounded) {
		b.floor = b.feetY
		b.climbing = undefined
		b.flungDown = undefined
	}
	// Coming up to whoever's at a Secret's far end: they call out.
	if (racing && !b.greeted && comingAtLaunch(world, b)) {
		b.greeted = true
		const sound = world.course.secret?.greets?.sound
		if (sound) play(sound)
	}
	// At a Secret's far end: thrown back up out of it.
	if (racing && atLaunch(world, b)) thrownOut(world, racer)
	// Up to whoever's hiding on the course.
	if (racing) meetFound(world, racer)
	// Down from the long jump: how far.
	if (b.grounded && b.launchX !== undefined) landLongJump(world, racer)
}

/** How far out over Deep Water, past where it starts, a flyer lets go of whoever it's carrying. */
const DROP_OUT = 140

/** Whether `x` is out over Deep Water, far enough to be let go of into it. */
const pastDivingPoint = (world: World, x: number) => {
	const { deepWater } = world.course
	return !!deepWater && x >= deepWater.from + DROP_OUT && inDeepWater(world, x)
}

/** A hat knocked off someone's head, flying. */
export function loseHat(world: World, b: Body) {
	if (!b.hat) return
	b.lostHat = { hat: b.hat, at: world.ticks() }
	b.hat = undefined
}

/** On someone's head, in place of whatever was: that's knocked off, flying. */
function wearHat(world: World, b: Body, hat: Hat) {
	loseHat(world, b)
	b.hat = hat
}

/**
 * About to stumble, or wipe out: a helmet takes the knock for them, and
 * comes off doing it, if they've one on. Whether it did.
 */
export function shielded(world: World, b: Body) {
	const rules = b.hat && HAT_RULES[b.hat.kind]
	if (!rules?.shield) return false
	loseHat(world, b)
	play('stomp')
	world.popup(rules.saved ?? 'Saved!', b.x, b.feetY - STAND_HEIGHT - 10)
	return true
}

/**
 * A jump, off the ground or off a goose, or a Ride's leap with them on it,
 * `speed` up: a tap's a hop, held it's the whole jump.
 */
function jump(b: Body, speed = JUMP_SPEED) {
	b.vy = -speed
	b.jumping = true
	b.grounded = false
	play('jump')
}

/** Off whatever they were stood on, and falling. */
function leaveFooting(b: Body) {
	b.on = undefined
	b.bed = undefined
	b.grounded = false
	b.vy = 0
}

function land(b: Body) {
	b.vy = 0
	b.grounded = true
	b.jumping = false
}

/** Whether going from `from` to `to` crosses a step down in the Ground more than `drop` deep. */
function stepsDown(world: World, from: number, to: number, drop: number) {
	if (drop <= STEP_DOWN) return false
	const [lo, hi] = from < to ? [from, to] : [to, from]
	return world.terrain.walls.some((w) => w > lo && w <= hi)
}

/**
 * Run into a Wall going from `from`: the side of higher Ground, or the far
 * side of a Gap they've dropped into. Thrown back off it, stumbling; or, a
 * Ledge, just stopped.
 */
function hitWall(world: World, racer: Racer, from: number) {
	const { terrain } = world
	const b = racer.body
	const dir = Math.sign(b.x - from)
	if (!dir) return
	const front = (x: number) => x + dir * HITBOX_HALF_WIDTH
	const [lo, hi] =
		dir > 0 ? [front(from), front(b.x)] : [front(b.x), front(from)]
	for (const w of terrain.walls) {
		if (w <= lo || w > hi) continue
		// The Ground just past it, if there is any.
		const beyond = w + dir
		if (terrain.inGap(beyond)) continue
		if (b.feetY <= terrain.groundY(beyond) + WALL_STEP) continue
		// A Ledge just stops them against it, to jump up.
		if (terrain.ledges?.includes(w)) {
			b.x = w - dir * (HITBOX_HALF_WIDTH + 1)
			b.vx = 0
		} else thud(world, b, dir, w)
		return
	}
}

/**
 * Into something solid at `edge`, going `dir`: stopped against it, and at a
 * run thrown back off it, stumbling. Off whatever was carrying them, too.
 */
function thud(world: World, b: Body, dir: number, edge: number) {
	b.x = edge - dir * (HITBOX_HALF_WIDTH + 1)
	b.carried = 0
	// Walked into, it just stops them: only at a run does it throw them back.
	const fast = Math.abs(b.vx) >= WALL_BOUNCE_SPEED
	b.vx = fast ? -dir * WALL_BOUNCE : 0
	if (fast && b.stumble === 0 && !shielded(world, b)) {
		play('stumble')
		b.stumble = STUMBLE_TICKS
		world.addBonus('hazards', -HAZARD_POINTS)
		world.popup(
			scored(world, 'Thud!', `-${HAZARD_POINTS}`),
			b.x,
			b.feetY - STAND_HEIGHT,
		)
	}
}

/**
 * A guard tower's walls: solid, all but its doorways. Into its side above
 * the doorway, it stops them as a Wall does; jumping inside it, they hit
 * their head on the top of the doorway. Over its top, nothing: its roof is a
 * Platform (see `towerRoof`).
 */
function hitTower(world: World, racer: Racer, from: number) {
	const b = racer.body
	const head = b.feetY - bodyHeight(b)
	const dir = Math.sign(b.x - from)
	for (const x of world.course.towers ?? []) {
		const { left, right } = towerSpan(x)
		const line = world.terrain.groundY(x)
		const doorTop = line - TOWER_DOOR
		const top = line + PATH_FRONT - TOWER_HEIGHT
		if (b.feetY < top || head >= doorTop) continue
		const front = b.x + dir * HITBOX_HALF_WIDTH
		const was = from + dir * HITBOX_HALF_WIDTH
		if (dir > 0 && was <= left && front > left) return thud(world, b, 1, left)
		if (dir < 0 && was >= right && front < right)
			return thud(world, b, -1, right)
		// In it, jumping: the top of the doorway. (Carried, they're flown up
		// over it, not into it.)
		if (b.x > left && b.x < right && b.vy < 0 && b.carried === 0) {
			b.feetY = doorTop + (b.feetY - head)
			b.vy = 0
			play('stumble')
		}
	}
}

/**
 * Into a Cave's rock lower than their head, going along: a Tunnel's mouth,
 * run into standing up, or the rock over it, jumped into. Ducking, they go
 * on under it.
 */
function hitRockFace(world: World, racer: Racer, from: number) {
	const cave = world.course.cave
	const b = racer.body
	const dir = Math.sign(b.x - from)
	if (!cave || !dir) return
	const height = bodyHeight(b)
	// Where their front was: under the rock, or outside the Cave altogether.
	const was = from + dir * HITBOX_HALF_WIDTH
	const wasCeiling = cave.ceiling(was)
	const wasUnder = wasCeiling !== undefined && wasCeiling <= b.feetY + 1
	const wasOutside = !alongCave(cave, was)
	// Or up on top of it: on the Sphinx's porch roof, say, its chest ahead.
	const wasTop = cave.surface(was)
	const wasOnTop = wasTop !== undefined && b.feetY <= wasTop + 1
	/** Whether, at `x`, their front's into the rock. */
	const into = (x: number) => {
		const front = x + dir * HITBOX_HALF_WIDTH
		const feet =
			b.grounded && b.on === undefined ? world.terrain.groundY(front) : b.feetY
		const rock = rockOver(world, front, feet)
		if (rock !== undefined && rock > feet - height + 1) return true
		// Their feet up over the Ceiling here, but its rock still lower than
		// their head: they'd be in the rock, which is solid on up from its
		// Ceiling. Jumped at a Tunnel's mouth from under the rock before it,
		// it's its face, however high they jump; from outside the Cave, or up
		// on top of its rock, its face up to its top. (Not up over it from
		// inside the Cave: on a street over a sewer, say.)
		const ceiling = cave.ceiling(front)
		if (ceiling === undefined || ceiling <= feet - height + 1) return false
		if (wasUnder) return true
		const top = cave.surface(front)
		return (
			(wasOutside || wasOnTop) &&
			alongCave(cave, front) &&
			top !== undefined &&
			feet > top + 1
		)
	}
	if (into(from) || !into(b.x)) return
	let edge = from
	while (!into(edge + dir)) edge += dir
	const face = edge + dir * (HITBOX_HALF_WIDTH + 1)
	// The side of a shelf of rock, rather than the Cave's own rock: no
	// bonking on that (see `sideOfShelf`).
	const ceiling = cave.ceiling(face)
	const caveRock = ceiling !== undefined && ceiling > b.feetY - height + 1
	if (!caveRock && sideOfShelf(world, b, dir, edge, face)) return
	if (caveRock && downTheSlope(world, b, dir, height)) return
	thud(world, b, dir, face)
}

/** How fast someone floats down, holding jump, in a propeller beanie. */
const FLOAT_FALL = 2.3

/** How far down a sloping roof can push someone in a tick: any steeper, it's a wall. */
const SLOPE_PUSH = 24
/** How much of their speed they keep, pushed down one. */
const SLOPE_KEEP = 0.9

/**
 * In the air, into the Cave's roof sloping down ahead of them, `height`
 * tall: rather than a bonk, pushed down under it, the way it slopes, and
 * on down to the floor, still going. Not into a wall, nor a Tunnel's mouth,
 * with no room to stand under it. Whether they were.
 */
function downTheSlope(world: World, b: Body, dir: number, height: number) {
	if (b.grounded) return false
	const front = b.x + dir * HITBOX_HALF_WIDTH
	const roof = world.course.cave?.ceiling(front)
	if (roof === undefined) return false
	const push = roof + height + 1 - b.feetY
	if (push <= 0 || push > SLOPE_PUSH) return false
	if (world.terrain.groundY(front) - roof < height) return false
	b.feetY += push
	b.vy = Math.max(b.vy, push)
	b.vx *= SLOPE_KEEP
	b.jumping = false
	return true
}

/**
 * How far under the top of a shelf of rock someone can be, going into its
 * side, and still step up onto it: a kerb's worth, no more, or it's a jump
 * up onto it they never made.
 */
const MANTLE = 16
/** And how far over its underside their head can be and still be slipped under it. */
const SLIP_UNDER = 26

/**
 * Into the side of a solid shelf of rock at `face`, going `dir`, their
 * middle at `edge` once they're up against it: never a bonk. Near enough
 * its top, they're up onto it, going on as they were; just under its
 * corner, they're slipped under it; otherwise they're stopped against it,
 * or in the air, slide down it, still going. Along the ground, a Tunnel
 * under it, it's that Tunnel's mouth, and a bonk, as any is. Whether it
 * was a shelf, and dealt with.
 */
function sideOfShelf(
	world: World,
	b: Body,
	dir: number,
	edge: number,
	face: number,
) {
	const ticks = world.ticks()
	const height = bodyHeight(b)
	let shelf: { index: number; top: number; under: number } | undefined
	world.platforms.forEach((platform, index) => {
		if (!platform.solid || platform.broken) return
		const at = platformAt(world.terrain, platform, ticks)
		if (face < at.left - 1 || face > at.right + 1) return
		const under = at.top + platform.solid
		if (at.top >= b.feetY - 1 || under <= b.feetY - height + 1) return
		if (!shelf || at.top < shelf.top) shelf = { index, top: at.top, under }
	})
	if (!shelf) return false
	if (b.feetY - shelf.top <= MANTLE && !b.ducking) {
		b.feetY = shelf.top
		b.on = shelf.index
		land(b)
		b.floor = b.feetY
		return true
	}
	// At a run along the ground, a Tunnel under it: its mouth, as any
	// Tunnel's is, to duck into, or bonk.
	if (b.grounded && b.feetY - shelf.under >= DUCK_HEIGHT) return false
	// Coming down past its corner, their head only just over its underside,
	// with room under it to stand: under it, going on as they were.
	const below = shelf.under + height - b.feetY
	if (
		!b.grounded &&
		below <= SLIP_UNDER &&
		world.terrain.groundY(face) - shelf.under >= height
	) {
		b.feetY = shelf.under + height
		b.vy = Math.max(0, b.vy)
		return true
	}
	// Up against it: on the ground, stopped; in the air, sliding down it,
	// still going, to go on under it, or along, as soon as they're down.
	b.x = edge
	if (b.grounded && b.vx * dir > 0) b.vx = 0
	return true
}

/** From the last jump a rope bridge that breaks takes, how many it creaks for, first. */
const CREAKS = 2
/** How far in from either bank a rope bridge snaps, at the nearest. */
const SNAP_IN = 40

/**
 * Down on a Platform from a jump. On a rope bridge that `breaks`, from yet
 * another jump off it: creaking, near the end; and at the end, snapping
 * under them. Not in a Round, where it'd leave everyone behind nothing to
 * cross by.
 */
function bounceOnBridge(world: World, racer: Racer, index: number) {
	const b = racer.body
	const breaks = world.platforms[index].rope?.breaks
	if (!breaks || world.round) {
		b.bridgeJumps = 0
		return
	}
	const jumps = b.bridgeJumps ?? 0
	if (jumps >= breaks) breakBridge(world, racer, index)
	else if (jumps >= breaks - CREAKS)
		world.popup('Creak!', b.x, b.feetY - STAND_HEIGHT - 10)
}

/**
 * A rope bridge snapping under someone, where they are: its two halves
 * swing down to hang from the banks, and they hang on to the end of the
 * one ahead of them, swinging down with it (see `hang`).
 */
function breakBridge(world: World, racer: Racer, index: number) {
	const b = racer.body
	const platform = world.platforms[index]
	const x = Math.max(
		platform.x + SNAP_IN,
		Math.min(platform.x + platform.width - SNAP_IN, b.x),
	)
	platform.broken = { x, at: world.ticks() }
	b.hanging = { index, side: b.facing < 0 ? 'near' : 'far' }
	b.brokeBridge = true
	b.bridgeJumps = 0
	b.on = undefined
	b.grounded = false
	b.vx = 0
	b.vy = 0
	play('stomp')
	world.popup('Snap!', x, b.feetY - STAND_HEIGHT - 10)
}

/** How far out from the end of a hanging half of a bridge whoever's on it is: off the bank's side. */
const HANG_OUT = 18
/** How high over the bank's top they jump, out of the gorge, to come down on it. */
const CLIMB_CLEAR = 30
/** Up over the bank's top by this much, they're on, onto it, this fast. */
const CLIMB_OVER = 8
const CLIMB_ON = 4

/**
 * Hanging on to the end of half a broken bridge, by their hands, under it:
 * swinging down with it, then hanging from it, against the bank. Up, once
 * it's still, and they jump up out of the gorge, high enough to be up over
 * the bank's top (see `climbing`).
 */
function hang(world: World, racer: Racer, up: boolean) {
	const b = racer.body
	if (!b.hanging) return
	const { index, side } = b.hanging
	const half = brokenHalf(
		world.terrain,
		world.platforms[index],
		side,
		world.ticks(),
	)
	const dir = side === 'far' ? 1 : -1
	b.x = half.end.x - dir * HANG_OUT * Math.abs(Math.sin(half.angle))
	b.feetY = half.end.y + bodyHeight(b)
	b.vx = 0
	b.vy = 0
	b.grounded = false
	b.jumping = false
	b.ducking = false
	b.on = undefined
	b.facing = dir
	if (!half.settled || !up || b.wasUp) return
	const top = world.terrain.groundY(half.pivot + dir * 20)
	b.hanging = undefined
	b.climbing = { dir, top }
	b.vy = -Math.sqrt(2 * GRAVITY * (b.feetY - top + CLIMB_CLEAR))
	play('whoosh')
}

/** Down a Gap, and out: or in Baby Mode, back on their feet past it. */
function fall(world: World, racer: Racer) {
	// Into the sea, they've hit the water: a splash, not a whistle falling
	// away. Over a ship's side, too, out of a Secret's hole, its lifeboat gone.
	const wet = atSea(world, racer.body.x) || overSide(world, racer.body)
	const sound = wet ? 'splash' : 'fallen'
	if (rescued(world, racer)) return
	if (world.baby) return respawn(world, racer, sound)
	const b = racer.body
	const crashed = b.gliding
	b.mount = 0
	b.carried = 0
	b.gliding = false
	b.ducking = false
	b.trick = undefined
	b.turn = 0
	b.grind = undefined
	racer.out = 'fallen'
	racer.outAt = world.ticks()
	if (!world.round) world.setPhase('fallen')
	play(sound)
	world.popup(
		crashed
			? `Splash! ${racer.runner.name} crashed!`
			: wet
				? `Splash! ${racer.runner.name} fell in!`
				: `${racer.runner.name} fell!`,
		b.x,
		// Down a Secret, down a pit in its floor: there, not up on the course.
		(b.secret
			? (world.course.secret?.floor ?? b.feetY)
			: world.terrain.groundY(b.x)) - 80,
	)
}

/**
 * At a Secret's far end: thrown back up out of it, high over the course,
 * by whoever's waiting there. The first time, whoever that is is theirs to
 * run as, if they're a bonus runner.
 */
function thrownOut(world: World, racer: Racer) {
	const b = racer.body
	fling(world, b)
	b.foundSecret = true
	play('whoosh')
	world.popup(
		world.course.secret?.thrownSays ??
			(world.course.secret?.duct ? 'Whoosh!' : 'Wheee!'),
		b.x,
		b.feetY - 90,
	)
}

/**
 * Out of a Secret, thrown, at the top of their flight over the course: the
 * first time, whoever threw them is theirs to run as, if they're a bonus
 * runner. Said here, where they can see it, rather than down in the rock.
 */
function cameOut(world: World, racer: Racer) {
	const b = racer.body
	const unlocks = world.course.secret?.unlocks
	const bonus = unlocks && bonusRunner(unlocks)
	if (bonus && unlockRunner(bonus.id)) {
		b.unlocked = bonus.id
		play('cheer')
		world.popup(`${bonus.name} unlocked!`, b.x, b.feetY - 90)
	}
}

/** How near someone has to get to a hidden bonus runner, along and up or down, to have found them. */
const FOUND_REACH = 24
const FOUND_HEIGHT = 40

/**
 * Got to the course's hidden bonus runner (see `Course['found']`): hello,
 * and the first time, they're theirs to run as.
 */
function meetFound(world: World, racer: Racer) {
	const { found } = world.course
	const b = racer.body
	if (!found || b.metFound || !foundFree(world)) return
	if (
		Math.abs(b.x - found.x) > FOUND_REACH ||
		b.feetY > found.y + FOUND_HEIGHT ||
		b.feetY < found.y - (found.over ?? FOUND_HEIGHT)
	)
		return
	greetFound(world, racer)
}

/** Over the line with a bonus runner they freed: theirs to run as, now. */
function freedHome(world: World, racer: Racer) {
	const b = racer.body
	const bonus = b.freeing && bonusRunner(b.freeing)
	b.freeing = undefined
	if (!bonus || !unlockRunner(bonus.id)) return
	b.unlocked = bonus.id
	play('cheer')
	world.popup(`${bonus.name} unlocked!`, b.x, b.feetY - 110)
}

/**
 * Hello from the course's hidden bonus runner, and the first time, they're
 * `racer`'s to run as. `quiet`: what they say has been said already (out
 * of a cage, "I'm free!").
 */
export function greetFound(
	world: World,
	racer: Racer,
	quiet = false,
	untilFinish = false,
) {
	const { found } = world.course
	const b = racer.body
	if (!found || b.metFound) return
	const bonus = bonusRunner(found.runner)
	if (!bonus) return
	b.metFound = true
	// Waiting, they've said it already, stood up as they came. To anyone
	// running as them, something else.
	const says = (racer.runner.id === found.runner && found.toSelf) || found.says
	if (says && !found.waiting && !quiet) world.popup(says, found.x, found.y - 80)
	// Freed, theirs once they're home: over the finish line with them.
	if (untilFinish && !runnerUnlocked(bonus.id)) {
		b.freeing = bonus.id
		play('cheer')
		world.popup(`Get ${bonus.name} home!`, b.x, b.feetY - 110)
	} else if (unlockRunner(bonus.id)) {
		b.unlocked = bonus.id
		play('cheer')
		world.popup(`${bonus.name} unlocked!`, b.x, b.feetY - 110)
	} else if (found.hat && !world.foundHatStolen) {
		// Already theirs to run as: their own hat, then, off their head.
		world.foundHatStolen = true
		collect(`hat:${found.hat}`)
		wearHat(world, b, { kind: found.hat })
		world.addBonus('hats', HAT_POINTS)
		play('fika')
		world.popup(
			scored(world, PICKUP_WORD[`hat:${found.hat}`], `+${HAT_POINTS}`),
			b.x,
			b.feetY - 110,
		)
		if (found.robbed) world.popup(found.robbed, found.x, found.y - 120)
	} else play('scan')
}

/**
 * Picked up a fika: if it's the one the course has to hunt down (see
 * `Course['hunt']`), one more of them, and how many there are to go, said;
 * and with every one of them had, the first time, its bonus runner's
 * theirs to run as.
 */
function hunted(world: World, racer: Racer, item: FikaItem) {
	const { hunt } = world.course
	if (hunt?.item !== item) return
	const b = racer.body
	const of = world.course.boosts.filter(
		(o) => o.kind === 'fika' && o.item === item,
	).length
	b.hunted = (b.hunted ?? 0) + 1
	world.popup(`${b.hunted}/${of}`, b.x, b.feetY - 110)
	if (b.hunted < of) return
	const bonus = bonusRunner(hunt.runner)
	if (bonus && unlockRunner(bonus.id)) {
		b.unlocked = bonus.id
		play('cheer')
		world.popup(`${bonus.name} unlocked!`, b.x, b.feetY - 130)
	}
}

/** How far past a Gap someone's put back on their feet in Baby Mode. */
const RESPAWN_PAST = 60
/** And how long they're stumbling, getting going again. */
const RESPAWN_STUMBLE = 24
/**
 * Into the sea off a glider, in Baby Mode: put back up on it how far along
 * from where they went in, and how far up between the sea and the sky.
 */
const RESPAWN_GLIDE_ON = 80
const RESPAWN_GLIDE_UP = 0.5

/**
 * Baby Mode's fall: not out, but floated back in a bubble (see `floatBack`)
 * to just past the Gap they fell down, on their feet; or, crashed into the
 * sea off a glider, back up on it, halfway up the sky, where they were.
 */
function respawn(
	world: World,
	racer: Racer,
	sound: 'fallen' | 'splash' | 'whoosh',
	rescue = false,
) {
	const b = racer.body
	const { terrain } = world
	const { sea, sky } = world.course
	const from = { x: b.x, y: b.feetY }
	let to: { x: number; y: number }
	const glide = !!sea && atSea(world, b.x) && b.gliding
	if (glide && sea) {
		const x = Math.min(b.x + RESPAWN_GLIDE_ON, sea.to - 200)
		const top = sky ?? sea.level - 560
		to = { x, y: sea.level - (sea.level - top) * RESPAWN_GLIDE_UP }
	} else {
		const gap = terrain.gaps.find((g) => g.to > b.x - 120 && g.from < b.x + 120)
		let x =
			(sea && atSea(world, b.x) ? sea.to : (gap?.to ?? b.x)) + RESPAWN_PAST
		while (x < terrain.finishX && (terrain.inGap(x) || atSea(world, x))) x += 20
		to = { x, y: terrain.groundY(x) }
		// Over a ship's side, out of a Secret's hole: up out of the sea onto
		// the deck over it, out of the Secret.
		if (overSide(world, b)) b.secret = undefined
		// Down a pit in a Secret's floor: back up past it, on its floor.
		const pit = b.secret && world.course.secret?.coaster?.leap?.pit
		if (pit && world.course.secret)
			to = { x: pit[1] + RESPAWN_PAST, y: world.course.secret.floor }
	}
	floatTo(world, racer, from, to, glide, rescue)
	play(sound)
	if (!rescue)
		world.popup(`${racer.runner.name} fell!`, b.x, Math.min(b.feetY, to.y) - 80)
}

/**
 * The first fall of a run on your own, on a course with a rescuer (see
 * `Course['rescuer']`): carried on over it by them, slowly, as Baby Mode's
 * bubble does, rather than out. Never in a Round, nor a preview. The
 * first time ever, they're yours to run as. Whether they were.
 */
function rescued(world: World, racer: Racer) {
	const rescuer = world.course.rescuer && bonusRunner(world.course.rescuer)
	if (!rescuer || world.rescued || world.round || world.preview) return false
	world.rescued = true
	const b = racer.body
	respawn(world, racer, 'whoosh', true)
	world.popup(`${rescuer.name} to the rescue!`, b.x, b.feetY - 120)
	if (unlockRunner(rescuer.id)) {
		b.unlocked = rescuer.id
		play('cheer')
		world.popup(`${rescuer.name} unlocked!`, b.x, b.feetY - 150)
	}
	return true
}

/**
 * Into a Baby Mode bubble, `from` where they are, to be floated `to`
 * there (see `floatBack`): off whatever they were on, or in, and still.
 */
function floatTo(
	world: World,
	racer: Racer,
	from: { x: number; y: number },
	to: { x: number; y: number },
	glide = false,
	rescue = false,
) {
	const b = racer.body
	// Out of a cart, if they were in one: it goes on down the line without
	// them, rather than pulling them back into it, wherever it's got to,
	// once the bubble's popped.
	if (b.cart !== undefined) {
		const cart = world.carts[b.cart]
		if (cart?.rider === racer.id) cart.rider = undefined
		b.cart = undefined
	}
	b.mount = 0
	b.carried = 0
	b.condorFrom = undefined
	b.gliding = glide
	b.ducking = false
	b.trick = undefined
	b.turn = 0
	b.grind = undefined
	b.launchX = undefined
	b.vx = 0
	b.vy = 0
	b.grounded = false
	b.jumping = false
	b.floating = false
	b.on = undefined
	b.bed = undefined
	b.combo = 0
	const far = Math.hypot(to.x - from.x, to.y - from.y)
	const ticks = Math.max(
		BUBBLE_FEWEST,
		Math.min(BUBBLE_MOST, BUBBLE_FORM + far / 4),
	)
	b.bubble = {
		from,
		to,
		at: world.ticks(),
		// Carried by a rescuer: slower, flapping all the way.
		ticks: Math.round(rescue ? ticks * RESCUE_SLOWER : ticks),
		glide,
		rescue,
	}
}

/**
 * Baby Mode: this far off the left of the screen (past its edge, out of
 * sight), for this long, and someone's lost, stuck somewhere or just too
 * far behind for the camera to keep them in, everyone else gone on.
 */
const LOST_PAST = 40
const LOST_TICKS = 60
/** How far into the screen from its left edge they're floated back to, of its width. */
const LOST_BACK_TO = 0.15
/** How long each of them has been lost for, so far. */
const lostFor = new WeakMap<Body, number>()

/**
 * Baby Mode: anyone lost off the left of the screen (see `LOST_TICKS`)
 * floated back in a bubble, as after a fall, onto the Ground just inside
 * it, wherever they were: in a cart, down a Secret, swimming. Not while
 * a Portal's holding anyone: everyone's waited for there.
 */
function rescueLost(world: World) {
	if (!world.baby || world.phase() !== 'running' || world.portal) return
	const left = world.camera()
	const width = VIEW_WIDTH * world.zoom()
	const { terrain } = world
	for (const racer of world.racers) {
		const b = racer.body
		const lost =
			!racer.out &&
			!b.bubble &&
			!b.haunt &&
			b.secret !== 'flung' &&
			b.x < left - LOST_PAST
		const ticks = lost ? (lostFor.get(b) ?? 0) + 1 : 0
		lostFor.set(b, ticks)
		if (ticks < LOST_TICKS) continue
		lostFor.set(b, 0)
		let x = left + width * LOST_BACK_TO
		while (
			x < terrain.finishX &&
			(terrain.inGap(x) || atSea(world, x) || inDeepWater(world, x))
		)
			x += 20
		const from = { x: b.x, y: b.feetY }
		b.secret = undefined
		b.swimming = false
		b.lifeboat = false
		b.ladder = undefined
		b.climbing = undefined
		b.hanging = undefined
		b.held = 0
		floatTo(world, racer, from, { x, y: terrain.groundY(x) })
		play('pop')
		world.popup(
			`Back you come, ${racer.runner.name}!`,
			x,
			terrain.groundY(x) - 120,
		)
	}
}

/** How long a bubble takes to float someone back, at the least and the most, and to form round them first. */
const BUBBLE_FEWEST = 70
const BUBBLE_MOST = 170
const BUBBLE_FORM = 24
/** How much slower a rescuer carries someone back than a bubble floats them. */
const RESCUE_SLOWER = 1.15
/** How far over where they're put back it pops, for them to drop the last of the way. */
export const BUBBLE_POP_OVER = 18

/**
 * Along a bubble's way, `u` of the time it takes: slow to set off, quickest
 * early on, and a long, slow ease in at the end, `lead` (higher) further
 * along sooner. A cubic Bézier's ease, from rest.
 */
const bubbleEase = (u: number, lead: number) => {
	const t = Math.max(0, Math.min(1, u))
	const a = 0.15 + lead
	return 3 * t * (1 - t) ** 2 * a + 3 * t ** 2 * (1 - t) + t ** 3
}

/**
 * A tick in a Baby Mode bubble (see `respawn`): bobbing a moment where they
 * fell as it forms round them, then floated back, up sooner than along, so
 * on a curve, easing in slowly; and over where they're put back, it pops,
 * and they drop the last little way onto it. On a glider, back on it.
 */
function floatBack(world: World, racer: Racer) {
	const b = racer.body
	const bubble = b.bubble
	if (!bubble) return
	const { from, to, at, ticks } = bubble
	const t = world.ticks() - at
	const over = to.y - BUBBLE_POP_OVER
	const wasX = b.x
	const wasY = b.feetY
	if (t < BUBBLE_FORM) {
		// Forming round them: held where they fell, bobbing up a little.
		b.x = from.x
		b.feetY = from.y - 12 * Math.sin(((t / BUBBLE_FORM) * Math.PI) / 2)
	} else {
		const u = (t - BUBBLE_FORM) / (ticks - BUBBLE_FORM)
		const startY = from.y - 12
		b.x = from.x + (to.x - from.x) * bubbleEase(u, 0)
		b.feetY = startY + (over - startY) * bubbleEase(u, 0.6)
	}
	b.vx = b.x - wasX
	b.vy = 0
	b.grounded = false
	b.floor = b.feetY
	b.facing = to.x >= from.x ? 1 : -1
	if (t < ticks) return
	// Popped: dropping the last of the way.
	b.bubble = undefined
	b.x = to.x
	b.feetY = over
	b.vx = 0
	b.vy = 0
	b.facing = 1
	b.stumble = RESPAWN_STUMBLE
	if (bubble.glide) b.vy = 1
	// Let go of, by a rescuer: off you go. Or the bubble, popped.
	if (bubble.rescue) {
		play('whoosh')
		world.popup('Off you go!', b.x, b.feetY - 90)
		return
	}
	play('pop')
	world.popup('Pop!', b.x, b.feetY - 90)
}

/** Baby Mode: this far behind whoever's furthest along, and you're carried along faster... */
const CATCH_UP_FROM = 360
/** ...faster the further back, up to this much over top speed this much further back. */
const CATCH_UP_MAX = 3
const CATCH_UP_OVER = 600
/** How hard that carries them along, of what it was at first: it pulled too hard. */
const CATCH_UP_STRENGTH = 0.5

/**
 * How much faster than top speed someone can go, left behind in Baby Mode.
 * Not while everyone's shut in with a boss: it's a fight, not a race.
 */
function babyCatchUp(world: World, racer: Racer) {
	if (!world.baby || bossFighting(world)) return 0
	let front = Number.NEGATIVE_INFINITY
	for (const r of world.racers)
		if (r !== racer) front = Math.max(front, r.body.x)
	const { finishX } = world.terrain
	const behind = Math.min(front, finishX) - racer.body.x
	// Someone's in: everyone else carried on in to the line too.
	const home = front >= finishX && behind > 0
	if (behind <= CATCH_UP_FROM && !home) return 0
	return (
		CATCH_UP_STRENGTH *
		Math.min(
			CATCH_UP_MAX,
			0.5 +
				(Math.max(0, behind - CATCH_UP_FROM) / CATCH_UP_OVER) * CATCH_UP_MAX,
		)
	)
}

/** How quickly a goose lifts whoever it's carrying up to its height, a share a tick. */
const CARRY_LIFT = 0.05

/** `speed` faster the way they're going, up to the top speed (lower in a Round). */
export function boost(world: World, vx: number, facing: 1 | -1, speed: number) {
	const along = Math.max(0, vx * facing)
	return facing * Math.min(topSpeed(world), along + speed)
}

/**
 * A popup's words, with the points on the end, unless it's a Round: nobody
 * scores in one.
 */
export const scored = (world: World, words: string, points: string) =>
	world.round ? words : words ? `${words} ${points}` : points

/**
 * Of all the course's cones, or its Rings, how many they've had so far, for
 * its popup to show, on a line of its own under the rest: "3/20". With its
 * points, so not in a Round, where the counts are everyone's.
 */
function tally(world: World, kind: 'cones' | 'rings') {
	const total =
		kind === 'cones'
			? world.obstacles.filter((s) => s.obstacle.kind === 'cone').length
			: world.boosts.filter((s) => s.boost.kind === 'ring').length
	return `${world.bonuses[kind].count}/${total}`
}

/** How far either side of its rider's middle a Ride bursts the Germs it touches. */
const RIDE_GERM_REACH = 24

/**
 * Onto a Steam Vent: it puffs, and fires them up into the air, as from a
 * jump, but much higher; on a Ride, it and them. A Giant Vent, on too, out
 * of the sewer.
 */
function fireOffVent(
	world: World,
	b: Body,
	state: ObstacleState,
	o: Extract<Obstacle, { kind: 'steam' }>,
) {
	const fires = steamFires(o)
	if (!b.grounded || Math.abs(b.x - o.x) >= fires.reach) return
	state.flown = world.ticks()
	b.vy = -fires.up * liftAt(world.course, b.x)
	if (fires.on) {
		b.vx = Math.max(b.vx, fires.on)
		b.facing = 1
	}
	b.grounded = false
	b.jumping = false
	b.on = undefined
	play('whoosh')
}

/** What a Ride leaps of its own accord, coming up to it on the ground: whatever's low, to be jumped. */
const LEAPT: ReadonlySet<Obstacle['kind']> = new Set([
	'rock',
	'cone',
	'hurdle',
	'cyclist',
	'tourists',
	'geese',
	'pothole',
	'mud',
	'snowman',
	'tombstone',
	'kids',
	'zombie',
	'mummy',
	'hands',
])
/** How far ahead of it a Ride leaps something, from its middle: in time to clear it. */
const LEAP_FROM = 70
const LEAP_TO = 20

/**
 * On a Ride, what's in the way's nothing to them, but it's leapt all the
 * same, of its own accord, as they come up to it, as if they'd jumped; and
 * a vent or a valve fires them up, Ride and all, as it would anyone.
 */
function rideOver(world: World, racer: Racer) {
	const b = racer.body
	if (!b.grounded) return
	for (const state of world.obstacles) {
		const o = state.obstacle
		if (o.kind === 'steam') fireOffVent(world, b, state, o)
		else if (o.kind === 'valve') {
			if (onValve(world, b, o.x)) state.flown = world.ticks()
		} else if (LEAPT.has(o.kind) && !state.scooped) {
			const at =
				o.kind === 'cyclist'
					? cyclistAt(world, { ...state, obstacle: o }).x
					: o.kind === 'zombie'
						? zombieAt(world, { ...state, obstacle: o }).x
						: o.kind === 'mummy'
							? mummyAt(world, { ...state, obstacle: o }).x
							: o.x
			const ahead = (at - b.x) * (b.facing || 1)
			if (ahead > LEAP_TO && ahead < LEAP_FROM) {
				jump(b, RIDE_LEAP)
				b.on = undefined
				return
			}
		}
		if (!b.grounded) return
	}
}

/**
 * Germs touched by someone riding, from `top`, the top of their head up
 * on their Ride, down to its feet: each one bursts, counted as popped.
 */
function burstGerms(world: World, racer: Racer, top: number) {
	const b = racer.body
	for (const state of world.obstacles) {
		const o = state.obstacle
		if (o.kind !== 'germ' || state.used || state.scooped) continue
		if (Math.abs(o.x - b.x) > GERM_REACH + RIDE_GERM_REACH) continue
		const bottom = world.terrain.groundY(o.x) - germHeight(o, world.ticks())
		if (bottom - GERM_SIZE > b.feetY || bottom < top) continue
		state.used = true
		state.flown = world.ticks()
		b.germsPopped = (b.germsPopped ?? 0) + 1
		play('pop')
		world.popup('Pop!', o.x, bottom - GERM_SIZE)
	}
}

/** Whether `x` is on one of the course's Slides (see `Course['slides']`). */
/** How far an escalator's steps carry whoever's stood on them at `x`, a tick: none off one. */
const escalatorCarry = (course: World['course'], x: number) =>
	course.escalators?.find((e) => x >= e.from && x < e.to)?.speed ?? 0

export const onSlide = (world: Pick<World, 'course'>, x: number) =>
	!!world.course.slides?.some((slide) => x >= slide.from && x < slide.to)

/** The `toFinish` cheat: everyone just short of the finish, running at it. */
function toFinish(world: World) {
	cheats.toFinish = false
	const x = world.terrain.finishX - 20
	for (const { body } of world.racers) {
		body.x = x
		body.feetY = world.terrain.groundY(x)
		body.floor = body.feetY
		body.grounded = true
		body.on = undefined
		body.vx = 6.5
		body.vy = 0
	}
	world.bus.frontX = Math.min(world.bus.frontX, x - 600)
	// The camera on them there, settled, as running there would have it: it's
	// left where it is once they're over the line, a few ticks on, so eased
	// only those few it'd be looking at wherever they were before.
	for (let i = 0; i < CAMERA_SETTLE_TICKS; i++) {
		if (world.round) frameEveryone(world)
		else stepCamera(world)
	}
}
/** Ticks of the camera run straight off by `toFinish`: enough for its slowest ease, the zoom. */
const CAMERA_SETTLE_TICKS = 150

/** What a racer's run into this tick, and what it does to them. */
function collide(world: World, racer: Racer) {
	const { terrain } = world
	const b = racer.body
	if (world.phase() !== 'running' || racer.out) return
	// Held by a monster, or coming up out of a grave: nor then. Nor floating
	// back in a bubble, in Baby Mode.
	if (b.haunt || b.bubble) return

	// On a glider: lying along under its wing, it over them. Swimming:
	// lying along in the water.
	const box = b.gliding
		? glidingBox(b)
		: b.swimming
			? swimmingBox(b)
			: {
					left: b.x - HITBOX_HALF_WIDTH,
					right: b.x + HITBOX_HALF_WIDTH,
					top: b.feetY - bodyHeight(b),
					bottom: b.feetY,
				}
	const { top } = box
	/** Where they were last tick. */
	const wasAt = b.x - b.vx
	const overlaps = (x0: number, x1: number, y0: number, y1: number) =>
		box.right > x0 && box.left < x1 && box.bottom > y0 && box.top < y1

	const stumble = (word: string) => {
		// A helmet takes the knock: no stumble, and it's off.
		if (shielded(world, b)) return
		play('stumble')
		b.stumble = STUMBLE_TICKS
		if (b.gliding) {
			// Knocked about on a glider: slowed, and down a little, but flying on.
			b.vx = Math.min(b.vx, GLIDER_KNOCK_SPEED)
			b.vy += GLIDER_KNOCK_DROP
		} else b.vx = Math.sign(b.vx) * Math.min(Math.abs(b.vx), STUMBLE_SPEED)
		world.addBonus('hazards', -HAZARD_POINTS)
		world.popup(scored(world, word, `-${HAZARD_POINTS}`), b.x, top)
	}

	b.muddy = false
	// Into a River, off its bank or down off a crocodile: a splash, once,
	// on the way in.
	touchedDown(b)
	const wet = wading(world, b)
	if (wet && !b.wading) {
		play('splash')
		world.popup('Splash!', b.x, top)
	}
	b.wading = wet
	/** On a corgi, over rocks, under branches and through the mud. Or carried over them, or in a cart. */
	const riding =
		b.mount > 0 ||
		b.carried > 0 ||
		b.cart !== undefined ||
		!!b.lifeboat ||
		!!b.coffin
	/**
	 * Not yet had its go at them. A rock, a branch, a pothole, mud and the
	 * children are there for everyone, once each; a hurdle only for whoever
	 * gets to it first (see `firstTo`). Either way, not
	 * once the bus has been through.
	 */
	const freshFor = (state: ObstacleState) =>
		!state.used && !state.hit.has(racer.id)
	const hits = (state: ObstacleState | BoostState) => state.hit.add(racer.id)
	// Into the side of a well, not up over it: tripped on it.
	if (!riding && b.stumble === 0 && intoWell(world, b, wasAt)) stumble('Clonk!')
	// Riding (a red blood cell, through an artery): any Germ it or its rider
	// so much as touches bursts, as a Germ stomped on does, no bounce.
	if (b.mount > 0) {
		burstGerms(world, racer, top - rideLook(world.course).saddle)
		// And, riding, over what's coming, and off a vent or a valve.
		rideOver(world, racer)
	}
	// Down in a Secret, under it all: nothing on the course to run into.
	for (const state of riding || b.secret ? [] : world.obstacles) {
		const o = state.obstacle
		// Only what's near enough to touch: where it is now, for a cyclist,
		// a Zombie or a Mummy on the move.
		const at =
			o.kind === 'cyclist'
				? cyclistAt(world, { ...state, obstacle: o }).x
				: o.kind === 'zombie'
					? zombieAt(world, { ...state, obstacle: o }).x
					: o.kind === 'mummy'
						? mummyAt(world, { ...state, obstacle: o }).x
						: o.kind === 'spider'
							? spiderAt(world, { ...state, obstacle: o }).x
							: o.kind === 'shark'
								? sharkSwim(world, { ...state, obstacle: o }).x
								: o.x
		if (Math.abs(at - b.x) > 200) continue
		const ground = terrain.groundY(o.x)

		switch (o.kind) {
			case 'rock':
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					overlaps(o.x - 20, o.x + 20, ground - 22, ground)
				) {
					hits(state)
					stumble('Ouch!')
				}
				break
			case 'branch':
				if (
					!state.scooped &&
					freshFor(state) &&
					b.stumble === 0 &&
					// Only where its limb crosses the line everyone runs along:
					// either side of that, it's nearer or further than them.
					overlaps(o.x - 16, o.x + 16, ground - 62, ground - 34)
				) {
					hits(state)
					stumble('Bonk!')
				}
				break
			case 'snowman':
				// Into one: it bursts, and it's gone, for everyone.
				if (
					!state.used &&
					!state.scooped &&
					b.stumble === 0 &&
					overlaps(o.x - 13, o.x + 13, ground - SNOWMAN_HEIGHT, ground)
				) {
					state.used = true
					state.flown = world.ticks()
					play('squelch')
					stumble('Poof!')
				}
				break
			case 'cone': {
				// Into it: knocked over, flat, and on its way, costing a few
				// points and a little speed. Not a stumble: no hat comes off.
				// As big as the course's own, if it has one in its place.
				const base = ground - (o.height ?? 0)
				const own = world.course.look?.cone
				const half = own ? own.width / 2 : CONE_HALF
				const tall = own?.height ?? CONE_TALL
				if (
					!state.used &&
					overlaps(o.x - half, o.x + half, base - tall, base)
				) {
					hits(state)
					state.used = true
					state.flown = world.ticks()
					b.vx *= CONE_KEEP
					world.addBonus('cones', -CONE_POINTS)
					world.popup(
						scored(
							world,
							own?.word ?? 'Bonk!',
							`-${CONE_POINTS}\n${tally(world, 'cones')}`,
						),
						b.x,
						top,
					)
					// A sandcastle's a soft thing to run into.
					play(own?.crumbled ? 'squelch' : 'stomp')
				}
				break
			}
			case 'vent':
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					overlaps(o.x - 18, o.x + 18, ground - 26, ground)
				) {
					hits(state)
					stumble('Clang!')
				}
				break
			case 'tombstone':
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					overlaps(o.x - 16, o.x + 16, ground - 48, ground)
				) {
					hits(state)
					stumble('Clunk!')
				}
				break
			case 'steam':
				fireOffVent(world, b, state, o)
				break
			case 'swampman': {
				// Up out of his sludge, he grabs whoever's in reach, once a
				// round, and holds them still till he sinks back.
				const man = swampManAt(o.x, world.ticks())
				if (man.round !== (state.lap ?? 0)) {
					state.lap = man.round
					state.hit.clear()
				}
				if (
					man.grabs &&
					freshFor(state) &&
					b.held === 0 &&
					overlaps(
						o.x - SWAMP_REACH,
						o.x + SWAMP_REACH,
						ground - SWAMP_HEIGHT * man.rise,
						ground,
					)
				) {
					hits(state)
					play('groan')
					b.held = man.hold
					b.vx = 0
					b.ducking = false
					b.stumble = 0
					world.addBonus('hazards', -HAZARD_POINTS)
					world.popup(scored(world, 'Gotcha!', `-${HAZARD_POINTS}`), b.x, top)
				}
				break
			}
			case 'hands':
				// Stepped on: they burst up and grab their ankles, once each.
				if (
					b.grounded &&
					b.on === undefined &&
					b.held === 0 &&
					freshFor(state) &&
					Math.abs(b.x - o.x) < HANDS_REACH
				) {
					hits(state)
					state.flown = world.ticks()
					play('groan')
					b.held = HANDS_HOLD
					// Pulled into their grip, between them.
					b.x = o.x
					b.vx = 0
					b.ducking = false
					b.stumble = 0
					world.addBonus('hazards', -HAZARD_POINTS)
					world.popup(scored(world, 'Grabbed!', `-${HAZARD_POINTS}`), b.x, top)
				}
				break
			case 'sewage': {
				// Under it while it's pouring, anywhere from the grate down:
				// splattered, once a wave.
				const drain = sewageAt(o.x, world.ticks())
				if (drain.wave !== (state.lap ?? 0)) {
					state.lap = drain.wave
					state.hit.clear()
				}
				// From its grate, as far down as the pour's got.
				const grate = world.course.cave?.ceiling(o.x) ?? ground - 400
				const reached = Math.min(
					ground,
					grate + (drain.poured + 1) * SEWAGE_FALL,
				)
				if (
					drain.pouring &&
					freshFor(state) &&
					b.stumble === 0 &&
					overlaps(o.x - SEWAGE_REACH, o.x + SEWAGE_REACH, grate, reached)
				) {
					hits(state)
					play('squelch')
					// A tentacle on their head: it slides off it.
					if (b.hat && HAT_RULES[b.hat.kind].splatProof)
						world.popup('Boing!', b.x, top)
					else stumble('Splat!')
				}
				break
			}
			case 'tourists': {
				const half = touristsWidth(o.count) / 2 - 4
				if (
					freshFor(state) &&
					!state.scooped &&
					b.stumble === 0 &&
					overlaps(o.x - half, o.x + half, ground - TOURISTS_HEIGHT, ground)
				) {
					hits(state)
					stumble('Excuse me!')
				}
				break
			}
			case 'cyclist': {
				const cyclist = cyclistAt(world, { ...state, obstacle: o })
				// Round again: there to be run into again.
				if (cyclist.lap !== (state.lap ?? 0)) {
					state.lap = cyclist.lap
					state.hit.clear()
				}
				const at = terrain.groundY(cyclist.x)
				// One with a deck, a bed: only into its side, below that. On
				// top of it, they're wheeled along on it.
				const deck = deckAt(world, world.obstacles.indexOf(state))
				if (
					freshFor(state) &&
					!state.scooped &&
					b.stumble === 0 &&
					!(deck && b.bed?.index === deck.index) &&
					overlaps(
						cyclist.x - 20,
						cyclist.x + 20,
						deck ? deck.top + 6 : at - 40,
						at,
					)
				) {
					hits(state)
					play('honk')
					stumble('Ding ding!')
				}
				break
			}
			case 'zombie': {
				const zombie = zombieAt(world, { ...state, obstacle: o })
				const zombieGround = terrain.groundY(zombie.x)
				if (
					freshFor(state) &&
					!state.scooped &&
					b.stumble === 0 &&
					overlaps(
						zombie.x - 12,
						zombie.x + 12,
						zombieGround - 52,
						zombieGround,
					)
				) {
					hits(state)
					play('groan')
					stumble('Braaains!')
				}
				break
			}
			case 'mummy': {
				const mummy = mummyAt(world, { ...state, obstacle: o })
				const floor = terrain.groundY(mummy.x)
				if (
					freshFor(state) &&
					!state.scooped &&
					b.stumble === 0 &&
					overlaps(mummy.x - 12, mummy.x + 12, floor - MUMMY_HEIGHT, floor)
				) {
					hits(state)
					play('groan')
					stumble('Mmmf!')
				}
				break
			}
			case 'gulls':
				// Into a flock: they scatter, for whoever comes after too.
				if (
					!state.used &&
					b.stumble === 0 &&
					gullsAt(o, ground, world.ticks()).some((g) =>
						overlaps(
							g.x - GULL_WIDTH / 2 + 3,
							g.x + GULL_WIDTH / 2 - 3,
							g.y - GULL_HEIGHT / 2,
							g.y + GULL_HEIGHT / 2,
						),
					)
				) {
					state.used = true
					state.flown = world.ticks()
					play('honk')
					stumble('Squawk!')
				}
				break
			case 'balloon':
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					balloonAt(o, ground, world.ticks()).parts.some((part) =>
						overlap(part, box),
					)
				) {
					hits(state)
					stumble('Bump!')
				}
				break
			case 'storm': {
				// Its cloud, and a bolt out of it as it strikes: once a strike.
				const storm = stormAt(o, ground, world.ticks())
				if (storm.round !== (state.lap ?? 0)) {
					state.lap = storm.round
					state.hit.clear()
				}
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					storm.parts.some((part) => overlap(part, box))
				) {
					hits(state)
					play('zap')
					stumble('Zap!')
				}
				break
			}
			case 'turbine':
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					turbineHits(turbineAt(o, ground, world.ticks()), box)
				) {
					hits(state)
					play('clash')
					stumble('Clang!')
				}
				break
			case 'whale': {
				// Its spout, as it blows: once a spout.
				const whale = whaleAt(o, ground, world.ticks())
				if (whale.round !== (state.lap ?? 0)) {
					state.lap = whale.round
					state.hit.clear()
				}
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					whale.parts.some((part) => overlap(part, box))
				) {
					hits(state)
					play('squelch')
					stumble('Splosh!')
				}
				break
			}
			case 'hurdle':
				// Solid all the way down: over it, not under it. A tall one's
				// board stops short: under it, sliding. Knocked over by whoever
				// runs into it first, and lying flat for the rest.
				if (
					!state.used &&
					b.stumble === 0 &&
					(o.tall
						? overlaps(
								o.x - 14,
								o.x + 14,
								ground - TALL_HURDLE_HEIGHT,
								ground - TALL_HURDLE_CLEAR,
							)
						: overlaps(o.x - 14, o.x + 14, ground - 40, ground))
				) {
					state.used = true
					stumble('Clonk!')
				}
				break
			case 'kids': {
				const half = kidsWidth(o.count) / 2 - 6
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					overlaps(o.x - half, o.x + half, ground - KIDS_REACH_UP, ground)
				) {
					hits(state)
					stumble('Oof!')
				}
				break
			}
			case 'pothole':
				// Only underfoot, a little way in from its edges.
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					b.grounded &&
					b.on === undefined &&
					Math.abs(b.x - o.x) < o.width / 2 - 4
				) {
					hits(state)
					stumble('Ouch!')
				}
				break
			case 'germ': {
				if (state.used || state.scooped) break
				const bottom = ground - germHeight(o, world.ticks())
				const head = bottom - GERM_SIZE
				if (!overlaps(o.x - GERM_REACH, o.x + GERM_REACH, head + 4, bottom - 2))
					break
				// Down onto the top of it: popped, and a bounce off it, as off a
				// head.
				if (b.vy > 0 && b.feetY - b.vy <= head + GERM_GIVE) {
					state.used = true
					state.flown = world.ticks()
					b.germsPopped = (b.germsPopped ?? 0) + 1
					play('pop')
					bounceOff(world, racer, head, o.x)
					break
				}
				if (!freshFor(state) || b.stumble > 0) break
				hits(state)
				// A head mirror: it bounces right off it.
				if (b.hat && HAT_RULES[b.hat.kind].germProof) {
					play('stomp')
					world.popup('Reflected!', b.x, top)
				} else stumble(world.course.look?.germ?.word ?? 'Atishoo!')
				break
			}
			case 'valve':
				if (onValve(world, b, o.x)) state.flown = world.ticks()
				break
			case 'stalactite': {
				// Under it, or into it, before it's smashed on the floor: a
				// knock on the head, and a little speed lost, as running into
				// a traffic cone. Not a stumble. Smashed, only rubble, to run over.
				const at = stalactiteAt(world, { ...state, obstacle: o })
				if (
					at.phase !== 'smashed' &&
					freshFor(state) &&
					overlaps(o.x - 8, o.x + 8, at.tip - STALACTITE_HEIGHT + 10, at.tip)
				) {
					hits(state)
					b.vx *= CONE_KEEP
					world.popup('Bonk!', b.x, top)
					play('stomp')
				}
				break
			}
			case 'spider': {
				if (state.scooped) break
				const spider = spiderAt(world, { ...state, obstacle: o })
				const look = spiderLook(world.course)
				const left = spider.x - look.width / 2
				/** A part of it, from its picture's left, as it's facing: turned round going right. */
				const span = (part: { from: number; to: number }) =>
					spider.facing === -1
						? [left + part.from, left + part.to]
						: [left + look.width - part.to, left + look.width - part.from]
				// Down onto its head or its back: a bounce off it, as off a
				// head, and it's squashed down for a moment.
				const landed = [look.head, look.body].find((part) => {
					const [from, to] = span(part)
					const top = ground - part.top
					return (
						b.vy > 0 &&
						b.x > from - 4 &&
						b.x < to + 4 &&
						b.feetY >= top - 2 &&
						b.feetY - b.vy <= top + SPIDER_GIVE
					)
				})
				if (landed) {
					state.flown = world.ticks()
					bounceOff(world, racer, ground - landed.top, b.x)
					break
				}
				// Into its legs or its face: bitten.
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					overlaps(
						left + 8,
						left + look.width - 8,
						ground - look.bite.top,
						ground,
					)
				) {
					hits(state)
					stumble(look.word ?? 'Eek!')
				}
				break
			}
			case 'shark': {
				// Its jaws on them, swimming: a bite, and it's done with.
				if (state.used || !b.swimming) break
				const shark = sharkSwim(
					world,
					state as ObstacleState & { obstacle: typeof o },
				)
				if (b.stumble === 0 && sharkBites(shark, b)) {
					hits(state)
					state.used = true
					sharkDone(shark)
					stumble('Chomp!')
					play('stomp')
				}
				break
			}
			case 'alien': {
				// Down onto its head: knocked out. Into it, still up: a stumble.
				if (state.used || state.scooped) break
				if (stompAlien(world, racer, state)) break
				if (freshFor(state) && b.stumble === 0 && intoAlien(world, b, o)) {
					hits(state)
					stumble('Zap!')
				}
				break
			}
			case 'asteroid': {
				// Swum into: knocked about.
				const reach = asteroidReach(o)
				const middle = ground - asteroidHeight(o, Math.max(0, world.ticks()))
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					overlaps(
						o.x - reach.along,
						o.x + reach.along,
						middle - reach.across,
						middle + reach.across,
					)
				) {
					hits(state)
					stumble(o.satellite ? 'Clang!' : 'Thunk!')
				}
				break
			}
			case 'jellyfish': {
				// Into its bell, or its tentacles under it: stung.
				const bottom = ground - jellyfishHeight(o, Math.max(0, world.ticks()))
				if (
					freshFor(state) &&
					b.stumble === 0 &&
					(overlaps(
						o.x - JELLYFISH_REACH,
						o.x + JELLYFISH_REACH,
						bottom - BELL_UP,
						bottom,
					) ||
						overlaps(
							o.x - TENTACLE_REACH,
							o.x + TENTACLE_REACH,
							bottom,
							bottom + TENTACLE_DOWN,
						))
				) {
					hits(state)
					stumble('Stung!')
				}
				break
			}
			case 'crocodile':
				// Down onto its back: a bounce. Missed, there's nothing to run
				// into: it's under the water, and they wade on past it.
				bounceOnCrocodile(world, racer, state)
				break
			case 'boulder': {
				// Into one rolling down at them: knocked down, and sliding back
				// down the slope to its foot. Not while they're already going.
				if (b.tumble !== undefined || b.knockedDown > 0) break
				const half = BOULDER_SIZE / 2 - 4
				const hit = bouldersAt(world, o).some(
					(boulder) =>
						boulder.phase === 'rolling' &&
						overlaps(
							boulder.x - half,
							boulder.x + half,
							boulder.y - half,
							boulder.y + half + 4,
						),
				)
				if (!hit || shielded(world, b)) break
				play('stumble')
				b.tumble = o.pit
				b.vx = -TUMBLE_SPEED
				b.vy = Math.max(b.vy, 0)
				b.jumping = false
				world.addBonus('hazards', -HAZARD_POINTS)
				world.popup(scored(world, 'Boulder!', `-${HAZARD_POINTS}`), b.x, top)
				break
			}
			case 'sandfall':
				// Up on its heap: wading up and over it, bogged down, and costing
				// each of them once.
				if (
					b.grounded &&
					b.on === undefined &&
					sandHeap(world, state).height > 0 &&
					sandOver(world, b.x) > SAND_BOGS
				) {
					if (!b.muddy && freshFor(state)) {
						hits(state)
						world.addBonus('hazards', -HAZARD_POINTS)
						world.popup(scored(world, 'Sand!', `-${HAZARD_POINTS}`), b.x, top)
						play('squelch')
					}
					b.muddy = true
				}
				break
			case 'mud':
				// Bogging everyone down, and costing each of them once.
				if (
					b.grounded &&
					b.on === undefined &&
					Math.abs(b.x - o.x) < o.width / 2
				) {
					if (!b.muddy && freshFor(state)) {
						hits(state)
						world.addBonus('hazards', -HAZARD_POINTS)
						world.popup(
							scored(
								world,
								world.course.look?.mudWord ?? 'Squelch!',
								`-${HAZARD_POINTS}`,
							),
							b.x,
							top,
						)
						play('squelch')
					}
					b.muddy = true
				}
				break
		}
	}

	for (const state of world.boosts) {
		const o = state.boost
		if (Math.abs(o.x - b.x) > 200) continue
		// Down in a Secret, only what's down there with them: fika, under
		// the Ground (a tavern's ale).
		if (b.secret && (o.kind !== 'fika' || o.height >= 0)) continue
		const ground = terrain.groundY(o.x)
		switch (o.kind) {
			case 'fika': {
				const { width, height } = FIKA_SIZE[o.item]
				const y = ground - o.height
				// A little bigger than the art, so grabbing it isn't fiddly.
				const reach = width / 2 + 4
				// Had already: by anyone, or, if it's there for everyone, by them.
				const had = o.everyone ? state.hit.has(racer.id) : state.used
				if (!had && overlaps(o.x - reach, o.x + reach, y - height - 2, y)) {
					if (o.everyone) {
						hits(state)
						// Gone, once everyone racing's had theirs.
						state.used = world.racers.every((r) => state.hit.has(r.id))
					} else state.used = true
					collect(`fika:${o.item}`)
					// A hat too: on their head.
					const worn = WORN_FIKA[o.item]
					if (worn) wearHat(world, b, { kind: worn })
					// A bad mushroom: the screen goes funny (see `TRIP_TICKS`).
					if (o.item === 'badMushroom') world.trippedAt = world.ticks()
					b.vx = boost(world, b.vx, b.facing, FIKA_BOOST)
					world.addBonus('fika', FIKA_POINTS)
					world.popup(
						scored(world, PICKUP_WORD[`fika:${o.item}`], `+${FIKA_POINTS}`),
						b.x,
						top,
					)
					play('fika')
					hunted(world, racer, o.item)
				}
				break
			}
			case 'barcode': {
				const y = ground - o.height
				const reach = BARCODE_WIDTH / 2 + 4
				// Everyone's, once each, as at a real parkrun: gone once
				// everyone racing's had theirs scanned.
				if (
					!state.hit.has(racer.id) &&
					overlaps(o.x - reach, o.x + reach, y - BARCODE_TALL - 2, y)
				) {
					hits(state)
					state.used = world.racers.every((r) => state.hit.has(r.id))
					collect('barcode')
					b.vx = boost(world, b.vx, b.facing, BARCODE_BOOST)
					world.addBonus('barcodes', BARCODE_POINTS)
					world.popup(
						scored(world, PICKUP_WORD.barcode, `+${BARCODE_POINTS}`),
						b.x,
						top,
					)
					play('scan')
				}
				break
			}
			case 'pumpkin':
				// Only with no Pumpkin on your head already.
				if (
					!state.used &&
					b.hat?.kind !== 'pumpkin' &&
					b.stumble === 0 &&
					overlaps(o.x - 16, o.x + 16, ground - 30, ground)
				) {
					state.used = true
					collect('pumpkin')
					wearHat(world, b, { kind: 'pumpkin', carving: o.carving })
					b.vx = boost(world, b.vx, b.facing, PUMPKIN_BOOST)
					world.addBonus('pumpkins', PUMPKIN_POINTS)
					world.popup(
						scored(world, PICKUP_WORD.pumpkin, `+${PUMPKIN_POINTS}`),
						b.x,
						top,
					)
					play('fika')
				}
				break
			case 'hat': {
				// Into it, wherever it's sat: on their head, unless one like
				// it's on there already.
				const hat: Hat = { kind: o.hat }
				const y = ground - o.height
				if (
					!state.used &&
					!sameHat(b.hat, hat) &&
					overlaps(o.x - HAT_REACH, o.x + HAT_REACH, y - HAT_REACH * 2, y)
				) {
					state.used = true
					collect(`hat:${o.hat}`)
					wearHat(world, b, hat)
					world.addBonus('hats', HAT_POINTS)
					world.popup(
						scored(world, PICKUP_WORD[`hat:${o.hat}`], `+${HAT_POINTS}`),
						b.x,
						top,
					)
					play('fika')
				}
				break
			}
			case 'ring': {
				// Through it, either way, their middle through its: faster,
				// once each. It lights up.
				const middle = ground - o.height
				if (
					!state.hit.has(racer.id) &&
					b.x - o.x !== 0 &&
					b.x - o.x > 0 !== wasAt - o.x > 0 &&
					Math.abs(b.feetY - bodyHeight(b) / 2 - middle) < RING_ROOM
				) {
					hits(state)
					state.setCheering(RING_GLOW_TICKS)
					b.vx = boost(world, b.vx, b.facing, RING_BOOST)
					world.addBonus('rings', RING_POINTS)
					world.popup(
						scored(world, 'Ring!', `+${RING_POINTS}\n${tally(world, 'rings')}`),
						b.x,
						top,
					)
					play('scan')
				}
				break
			}
			case 'gate':
				// Through it, either way, on the snow or over it: faster, once
				// each. Its flag flaps.
				if (
					!state.hit.has(racer.id) &&
					b.x - o.x !== 0 &&
					b.x - o.x > 0 !== wasAt - o.x > 0 &&
					b.feetY > ground - GATE_HEIGHT
				) {
					hits(state)
					state.setCheering(GATE_FLAP_TICKS)
					b.vx = boost(world, b.vx, b.facing, GATE_BOOST)
					world.addBonus('gates', GATE_POINTS)
					world.popup(
						scored(
							world,
							world.course.look?.gate?.word ?? 'Gate!',
							`+${GATE_POINTS}`,
						),
						b.x,
						top,
					)
					play('scan')
				}
				break
			case 'cheer':
				// Passing them, either way: they cheer on everyone, once each.
				if (
					!state.hit.has(racer.id) &&
					b.x - o.x !== 0 &&
					b.x - o.x > 0 !== wasAt - o.x > 0
				) {
					hits(state)
					state.cheered = racer.runner.name
					state.setCheering(CHEER_TICKS)
					play('cheer')
					b.vx = boost(world, b.vx, b.facing, CHEER_BOOST)
					world.addBonus('cheers', CHEER_POINTS)
					world.popup(
						scored(world, world.round ? 'Go!' : '', `+${CHEER_POINTS}`),
						b.x,
						top,
					)
				}
				break
		}
	}
}

/** How far behind the scoop's front the middle of the bus is, where it feels the hill. */
const BUS_MIDDLE_BEHIND = 145

/** Over the line ahead of it, how far past the finish the bus pulls up, its scoop's front. */
const BUS_PARKS_PAST = 220
/** And how quickly it slows to a stop there: a share of the way left, a tick. */
const BUS_PARKING = 0.05

/** How wide a traffic cone is either side of its middle, and how tall; and how much speed's kept, knocking one over. */
const CONE_HALF = 8
const CONE_TALL = 22
const CONE_KEEP = 0.65

/** How tall a snowman is, to ski into. */
export const SNOWMAN_HEIGHT = 44
/** How tall a slalom gate is: through it, or clean over it. */
export const GATE_HEIGHT = 110
/** How long a slalom gate's flag flaps, gone through. */
export const GATE_FLAP_TICKS = 30

/**
 * How much the hill at `x` changes the bus's pace, out of its own: slowed
 * going up it, as everyone is; and down a ski slope, on skis, faster.
 */
function busHill(world: World, x: number) {
	const slope = world.terrain.slope(x - BUS_MIDDLE_BEHIND)
	const uphill =
		Math.min(0, hillPull(slope)) *
		BUS_HILL_PULL *
		(world.course.busHillPull ?? 1)
	const downhill = Math.max(0, slope) * (world.course.busDownhill ?? 0)
	return Math.max(0.3, 1 + uphill) * (1 + downhill)
}

/** How fast holding a way in a Tunnel gets someone going through it, and how quickly. */
const TUNNEL_PUSH_TO = 4
const TUNNEL_PUSH = 0.04

/** How fast someone crawls, ducking and holding a way, and how quickly they get going. */
export const CRAWL_SPEED = 1.6
export const CRAWL_GRIP = 0.2

function stepBus(world: World) {
	const { bus } = world
	const phase = world.phase()
	if (bus.scooping > 0) bus.scooping--
	// Cheerers' bubbles run down here, once a tick, whoever set them going.
	for (const state of world.boosts)
		if (state.cheering() > 0) state.setCheering(state.cheering() - 1)

	// Baby Mode: no bus, parked well out of the way.
	if (phase === 'countdown' || world.baby) return
	// Or switched off from the console, to test a course slowly; and back on,
	// a leash's length behind whoever's furthest back.
	if (cheats.busOff) {
		bus.frontX = BABY_BUS_PARKED
		bus.speed = 0
		return
	}
	if (bus.frontX === BABY_BUS_PARKED) {
		const back = Math.min(...world.racers.map((r) => r.body.x))
		bus.frontX = back - BUS_LEASH_FULL
	}

	// Parked until a moment after "Go!", but run back into it and it'll still scoop.
	const driving = world.raceTicks() - BUS_HOLD_TICKS
	if (phase === 'finished' && !world.round) {
		// Beaten to the line: it comes on in to the finish anyway, however far
		// back it is, and pulls up just past the line, in view behind the
		// summary, rather than stopping wherever it was.
		const left = world.terrain.finishX + BUS_PARKS_PAST - bus.frontX
		bus.speed = Math.max(
			0,
			Math.min(Math.max(bus.speed, BUS_TOP_SPEED), left * BUS_PARKING),
		)
		bus.frontX += Math.min(left, bus.speed * busHill(world, bus.frontX))
	} else if (driving >= 0) {
		if (phase === 'finished') bus.speed *= 0.97
		else {
			const ramp = Math.min(1, driving / BUS_RAMP_TICKS)
			// Out at sea, it's under full steam, whatever its pace on land.
			bus.speed = Math.max(
				BUS_START_SPEED + (BUS_TOP_SPEED - BUS_START_SPEED) * ramp,
				seaPace(world, bus.frontX),
			)
		}
		// Slowed going uphill, as everyone is: its wheels' slope. Down a ski
		// slope, faster, but never faster than anyone can go. Through a
		// River, slowed down as much as anyone wading it.
		const pace =
			bus.speed *
			busHill(world, bus.frontX) *
			(inRiver(world, bus.frontX) ? RIVER_BUS_PACE : 1) *
			(inDeepWater(world, bus.frontX - BUS_MIDDLE_BEHIND)
				? (world.course.deepWater?.busPace ?? 1)
				: 1) *
			busSlowAt(world.course, bus.frontX)
		// Off a Leap, in a giant condor's talons: no faster than the condors
		// carrying everyone down ahead of it, so it can't catch them while
		// there's nothing they can do about it.
		const { leap } = world.course
		const carried = !!leap && bus.frontX > leap.edge && bus.frontX < leap.land
		bus.frontX += world.course.busDownhill
			? Math.min(pace, topSpeed(world) - ROUND_SEA_SLACK)
			: carried
				? Math.min(pace, CONDOR_SPEED)
				: pace
	}
	scoopPack(world)
	scoopFurbies(world)
	scoopCorgis(world)
	knockOver(world)

	if (phase !== 'running') {
		// Back in, once there's no one to reach for.
		bus.reach *= 1 - ARM_EASE
		return
	}
	const running = world.racers.filter((r) => !r.out)
	if (!running.length) return
	// Never more than its leash behind, however far ahead the runner gets:
	// pulled along at the end of it, which lets it out a little. In a Round,
	// it's the leader that pulls it, and anyone that far back is scooped.
	const leader = Math.max(...running.map((r) => r.body.x))
	if (leader - bus.frontX > bus.leash) {
		bus.leash += leashGrowth(
			bus.leash,
			world.round ? ROUND_BUS_LEASH_MAX : BUS_LEASH_MAX,
		)
		bus.frontX = leader - bus.leash
	}

	reachFor(world, running)
	for (const racer of running) {
		const body = racer.body
		// In a Portal: out of its reach.
		if (isHeld(world, racer)) continue
		if (bus.frontX < body.x - HITBOX_HALF_WIDTH) continue
		scoop(world, racer)
	}
}

/** How far ahead of the bus the Scoop Arm starts reaching for someone. */
const ARM_RANGE = 320
/** How far off the Ground's line someone has to be to be reached for: less, and the scoop gets them as it is. */
const ARM_FROM = 40
/** How quickly the arm stretches or shrinks, a share a tick. */
const ARM_EASE = 0.12

/**
 * The Scoop Arm, reaching up (or down) for the nearest racer ahead of the
 * bus that's off the Ground's line: up on a Platform or a rooftop. The bus
 * scoops whoever it reaches, whatever their height; this is how.
 */
function reachFor(world: World, running: Racer[]) {
	const { bus, terrain } = world
	let target = 0
	let nearest = ARM_RANGE
	for (const racer of running) {
		const ahead = racer.body.x - bus.frontX
		if (ahead < -HITBOX_HALF_WIDTH || ahead > nearest) continue
		const off = (bus.ride?.y ?? terrain.groundY(bus.frontX)) - racer.body.feetY
		nearest = ahead
		target = Math.abs(off) > ARM_FROM ? off : 0
	}
	bus.reach += (target - bus.reach) * ARM_EASE
}

/** Caught by the bus: flung up out of the scoop, and out. */
function scoop(world: World, racer: Racer) {
	const { bus } = world
	bus.scooping = 10
	flungOut(
		world,
		racer,
		Math.max(bus.speed, 2) + 2,
		-15,
		`Scooped ${racer.runner.name}!`,
	)
}

/**
 * Out, flung up and away at `vx`, `vy`, spinning, as out of the bus's
 * scoop: by the bus, or ManBearPig. What's said, `says`.
 */
export function flungOut(
	world: World,
	racer: Racer,
	vx: number,
	vy: number,
	says: string,
) {
	const body = racer.body
	body.mount = 0
	body.carried = 0
	body.gliding = false
	body.swimming = false
	body.grounded = false
	body.ducking = false
	body.trick = undefined
	body.turn = 0
	body.grind = undefined
	body.vx = vx
	body.vy = vy
	body.spin = 0
	racer.out = 'scooped'
	racer.outAt = world.ticks()
	if (!world.round) world.setPhase('scooped')
	play('scooped')
	world.popup(says, body.x, body.feetY - 80)
}

/**
 * What the bus does to what's in the way as its scoop reaches it. Hurdles it
 * knocks over, left lying on the track; rocks and children playing football
 * it scoops up, flying off like anyone else. Either way they're harmless
 * after. Geese have flown off before it gets to them (see `startleGeese`).
 * Potholes, mud and the rest it
 * just drives over. A hurdle here is the
 * runner's lane's; the rest of the row go over as the scoop reaches them
 * (see the hurdle's sprite).
 */
function knockOver(world: World) {
	const { bus } = world
	for (const state of world.obstacles) {
		const o = state.obstacle
		// Zombies walk into it: scooped, where they are, like anyone else.
		if (o.kind === 'cyclist') {
			if (state.scooped) continue
			const cyclist = cyclistAt(world, { ...state, obstacle: o })
			if (bus.frontX < cyclist.x - 16) continue
			state.used = true
			scoopObstacle(world, state, {
				at: world.ticks(),
				vx: Math.max(bus.speed, 2) + 2 + Math.random() * 2,
				x: cyclist.x,
			})
			bus.scooping = 10
			continue
		}
		if (o.kind === 'sandfall') {
			// Its heap, cleared as the bus gets to it.
			if (state.scooped || state.flown === undefined) continue
			const { half } = sandHeap(world, state)
			if (bus.frontX < o.x - half) continue
			scoopObstacle(world, state, { at: world.ticks(), vx: 0 })
			bus.scooping = 10
			continue
		}
		if (o.kind === 'mummy') {
			if (state.scooped) continue
			const mummy = mummyAt(world, { ...state, obstacle: o })
			if (bus.frontX < mummy.x - 12) continue
			state.used = true
			scoopObstacle(world, state, {
				at: world.ticks(),
				vx: Math.max(bus.speed, 2) + 2 + Math.random() * 2,
				x: mummy.x,
			})
			bus.scooping = 10
			continue
		}
		if (o.kind === 'spider') {
			if (state.scooped) continue
			const spider = spiderAt(world, { ...state, obstacle: o })
			if (bus.frontX < spider.x - spiderLook(world.course).width / 2) continue
			state.used = true
			scoopObstacle(world, state, {
				at: world.ticks(),
				vx: Math.max(bus.speed, 2) + 2 + Math.random() * 2,
				x: spider.x,
			})
			bus.scooping = 10
			continue
		}
		if (o.kind === 'zombie') {
			if (state.scooped) continue
			const zombie = zombieAt(world, { ...state, obstacle: o })
			if (bus.frontX < zombie.x - 12) continue
			state.used = true
			scoopObstacle(world, state, {
				at: world.ticks(),
				vx: Math.max(bus.speed, 2) + 2 + Math.random() * 2,
				x: zombie.x,
			})
			bus.scooping = 10
			const camera = world.camera()
			if (zombie.x > camera && zombie.x < camera + world.viewWidth())
				play('whoosh')
			continue
		}
		if (state.scooped || bus.frontX < o.x - 14) continue
		if (o.kind === 'hurdle') state.used = true
		if (
			o.kind === 'rock' ||
			// A low branch's limb, knocked off its tree.
			o.kind === 'branch' ||
			o.kind === 'kids' ||
			o.kind === 'tombstone' ||
			o.kind === 'tourists' ||
			// A snowman, or a traffic cone, still stood up.
			(o.kind === 'snowman' && !state.used) ||
			(o.kind === 'cone' && !state.used) ||
			// A Germ not yet popped.
			(o.kind === 'germ' && !state.used) ||
			// An alien, up or knocked out, if it's in reach, not high up on a
			// Platform.
			(o.kind === 'alien' && o.height < ALIEN_SCOOP_REACH)
		) {
			state.used = true
			scoopObstacle(world, state, {
				at: world.ticks(),
				vx: Math.max(bus.speed, 2) + 2 + Math.random() * 2,
			})
			bus.scooping = 10
			const camera = world.camera()
			if (
				(o.kind === 'kids' || o.kind === 'tourists') &&
				o.x > camera &&
				o.x < camera + VIEW_WIDTH
			)
				play('whoosh')
		}
	}
}

/**
 * Geese on the path, seeing a racer coming, or the bus: they're all off,
 * honking, up and away, before it gets to them. Never in anyone's way:
 * nothing to jump, and nothing to trip on. The pack doesn't bother them, so
 * they're still stood there for whoever's playing.
 */
function startleGeese(world: World) {
	const { bus } = world
	const running = world.phase() === 'running'
	for (const state of world.obstacles) {
		const o = state.obstacle
		if (o.kind !== 'geese' || state.flown !== undefined) continue
		const left = o.x - geeseWidth(o.count) / 2
		const right = o.x + geeseWidth(o.count) / 2
		/** Coming up to them, or among them, from behind or in front. */
		const near = (x: number) => x > left - GEESE_STARTLE && x < right
		const startled =
			bus.frontX > left - GEESE_SCARE ||
			(running && world.racers.some((r) => !r.out && near(r.body.x)))
		if (!startled) continue
		state.used = true
		state.flown = world.ticks()
		const camera = world.camera()
		if (o.x > camera && o.x < camera + world.viewWidth()) play('honk')
	}
}

/** How near the bus gets to geese before they fly off. */
const GEESE_SCARE = 140
/** How near a racer gets to geese before they fly off. */
const GEESE_STARTLE = 70

/** How high up an alien can be stood and still be scooped up by the bus. */
const ALIEN_SCOOP_REACH = 120

/** How fast something scooped is flung up, and how fast it spins, in degrees a tick. */
const SCOOP_FLING = 12
const SCOOP_SPIN = 14

/**
 * Where something scooped up is, `ticks` after: off along the course, up and
 * back down, spinning, from where it was. For drawing it.
 */
export function scoopFlight(scooped: { at: number; vx: number }, now: number) {
	const t = now - scooped.at
	return {
		x: scooped.vx * t,
		y: -SCOOP_FLING * t + (GRAVITY * t * t) / 2,
		spin: t * SCOOP_SPIN,
	}
}

/**
 * How much the leash lets out, a tick, pulled at the end of it: quickly up to
 * `BUS_LEASH_FULL`, then less and less, to nothing at `max` (longer in a Round).
 */
function leashGrowth(leash: number, max: number) {
	if (leash < BUS_LEASH_FULL) return BUS_LEASH_GROWTH
	const range = max - BUS_LEASH_FULL
	const left = Math.max(0, (max - leash) / range)
	// A longer leash lets out faster too, to get there in the same time.
	const faster = range / (BUS_LEASH_MAX - BUS_LEASH_FULL)
	return BUS_LEASH_LATE_GROWTH * faster * left * left
}

/**
 * The camera keeps the height someone last stood at at least this far down
 * from the top of the screen, looking up once they're higher: and their feet
 * this far up from the bottom, looking down.
 */
export const CAMERA_HEADROOM = 230
export const CAMERA_FOOTROOM = 40
/** How quickly the camera looks up or down, a share a tick. */
const CAMERA_LIFT = 0.08
/**
 * How far over where they last stood someone can be in the air before the
 * camera looks up after them, rather than at where they stood: higher than
 * any jump, or a Steam Vent, goes; up a Giant Vent, out of a sewer. Flying
 * that high, it keeps them this far under the top of the screen, as if
 * they were stood this far under where they are.
 */
const CAMERA_FLY_ROOM = 220
const CAMERA_FLY_UNDER = 120
/** How far under where they last stood someone can drop before the camera hurries down after them. */
const CAMERA_DROP_ROOM = 60
/** How quickly it looks up, after someone flying that high: quick enough to keep up. */
const CAMERA_FLY_LIFT = 0.25
/** Whether someone's flying high, over where they last stood: see `CAMERA_FLY_ROOM`. */
const flyingHigh = (b: Body) => b.feetY < b.floor - CAMERA_FLY_ROOM
/**
 * What the camera keeps in view, for someone, highest and lowest: where they
 * last stood, and their feet, falling; or up after them, flying high,
 * leaving where they stood behind.
 */
const lookAt = (b: Body) =>
	flyingHigh(b)
		? { high: b.feetY + CAMERA_FLY_UNDER, low: b.feetY + CAMERA_FLY_UNDER }
		: { high: b.floor, low: Math.max(b.floor, b.feetY) }

/**
 * The highest the Ground goes from `x` to the course's `lookAhead` past it,
 * the way they're facing: up a mountain, what the camera looks up to, so
 * the climb ahead's in view. Where they stood, `high`, otherwise.
 */
function upAhead(world: World, x: number, facing: number, high: number) {
	const ahead = world.course.lookAhead
	if (!ahead) return high
	const { terrain } = world
	let top = high
	for (let along = 40; along <= ahead; along += 40) {
		const at = x + along * facing
		if (!terrain.inGap(at)) top = Math.min(top, terrain.groundY(at))
	}
	return top
}

/**
 * How far below someone the camera looks, at most, down the slope ahead:
 * so they're still well down from the top of the screen.
 */
const LOOK_DOWN_MOST = 330

/**
 * The lowest the Ground goes from `b` to the course's `lookDown` past it,
 * the way they're facing, down a mountain: what the camera looks down to,
 * so the slope ahead's in view, off a ski jump too; but never so far it
 * loses them off the top. `low`, otherwise.
 */
function downAhead(world: World, b: Body, low: number) {
	const ahead = world.course.lookDown
	if (!ahead) return low
	const { terrain } = world
	let bottom = low
	for (let along = 40; along <= ahead; along += 40) {
		const at = b.x + along * b.facing
		if (!terrain.inGap(at)) bottom = Math.max(bottom, terrain.groundY(at))
	}
	return Math.max(low, Math.min(bottom, b.feetY + LOOK_DOWN_MOST))
}

/**
 * How far up the camera wants to look for floors from `high` to `low`, at
 * `zoom`: no further down than where it starts, which is the course's
 * lowest.
 */
function cameraYFor(high: number, low: number, zoom = 1, deep = false) {
	const up = high - CAMERA_HEADROOM - VIEW_HEIGHT * (1 - zoom)
	const down = low + CAMERA_FOOTROOM - VIEW_HEIGHT
	return deep ? Math.max(up, down) : Math.min(0, Math.max(up, down))
}

/**
 * Gone over a Leap's edge, falling and then carried down by a condor: the
 * camera goes down with them, keeping more of what's under them in view
 * than over them, the cloud they're falling into, the condor coming in,
 * and then the valley floor coming up. Above the line the condors catch
 * at, falling, a little less: it's a leap in the dark.
 */
function leapView(world: World, b: Body) {
	const { leap } = world.course
	if (!leap || b.grounded || b.x <= leap.edge || b.x > leap.land + 400)
		return undefined
	const under = b.condorFrom ? 300 : b.feetY < catchLine(world) ? 160 : 240
	return { high: b.feetY - 40, low: b.feetY + under }
}

/**
 * Down a Secret: on the way down its shaft, the camera goes down with them,
 * keeping what's under them in view; and once down in its cavern, the
 * cavern, from over its roof to under its floor.
 */
function secretView(world: World, b: Body) {
	const secret = world.course.secret
	// Out on the water in its lifeboat: the boat, and the ship's side over it.
	const boat = lifeboatView(world, b)
	if (boat) return boat
	if (!secret || !underground(world, b)) return undefined
	if (b.feetY < secretRoof(world))
		return { high: b.feetY - 40, low: b.feetY + 220 }
	// Up round a coaster's loop, them and the cart over them too.
	return {
		high: Math.min(secret.floor - 150, b.feetY - 110),
		low: secret.floor,
	}
}

/** How much sky over a glider's highest, and sea under the surface, the camera shows gliding. */
const GLIDE_SKY_ROOM = 90
const GLIDE_SEA_ROOM = 40

/**
 * Out over the sea on a glider, the whole sky's in view, from the waves up
 * to as high as a glider goes, so whichever way through is open can be
 * seen coming: the highest and lowest a camera looking up from `high` to
 * `low` would show it, zoomed out to fit.
 */
function glideView(world: World) {
	const { sea, sky } = world.course
	if (!sea || sky === undefined) return undefined
	const top = sky - GLIDE_SKY_ROOM
	const bottom = sea.level + GLIDE_SEA_ROOM
	return {
		high: top + CAMERA_HEADROOM,
		low: bottom - CAMERA_FOOTROOM,
		zoom: Math.min(MAX_ZOOM, Math.max(1, (bottom - top) / VIEW_HEIGHT)),
	}
}

/** How much over the surface the camera shows, swimming. */
const SWIM_SKY_ROOM = 70

/**
 * Under the sea, swimming: the surface over them in view, and the seabed
 * under them, as much of the water as fits; following them down, if it's
 * too deep for both.
 */
function swimView(world: World, b: Body) {
	const { deepWater } = world.course
	if (!deepWater || !b.swimming) return undefined
	const bed = world.terrain.groundY(b.x)
	return {
		high:
			Math.min(deepWater.surface - SWIM_SKY_ROOM, b.feetY - 120) +
			CAMERA_HEADROOM,
		low: Math.max(b.feetY + 40, Math.min(bed, b.feetY + 200)),
	}
}

/**
 * Up on the skyline (see `Course['skyline']`): how far up the screen
 * someone's feet are kept, the sky over them, and how far under them it
 * looks.
 */
const SKYLINE_FEET = 400
const SKYLINE_UNDER = 80

/** Up on the skyline: low on the screen, the sky over them. */
function skylineView(world: World, b: Body) {
	const skyline = world.course.skyline?.find((s) => b.x >= s.from && b.x < s.to)
	if (!skyline || b.swimming) return undefined
	// Where they last stood, not every jump: the sky stays put over them.
	return {
		high: b.floor - SKYLINE_FEET + CAMERA_HEADROOM,
		low: Math.max(b.floor, b.feetY) + SKYLINE_UNDER,
	}
}

/** Room kept under someone's feet, finished and dropping: a little more than the least. */
const FINISH_DROP_ROOM = 120

/**
 * Finished, up high and dropping: the camera down after them, eased,
 * with room under them, and never so slow their feet go off its bottom.
 * No lower than the street.
 */
function followDown(world: World, b: Body) {
	const cameraY = world.cameraY()
	const want = Math.min(
		0,
		b.feetY + CAMERA_FOOTROOM + FINISH_DROP_ROOM - VIEW_HEIGHT,
	)
	if (want <= cameraY) return
	const keepFeet = b.feetY + CAMERA_FOOTROOM - VIEW_HEIGHT
	const eased = cameraY + (want - cameraY) * CAMERA_FLY_LIFT
	world.setCameraY(Math.min(0, Math.max(eased, keepFeet)))
}

function stepCamera(world: World) {
	// Left where it is: to watch them fly off, fall, or run off.
	const phase = world.phase()
	if (phase === 'scooped' || phase === 'fallen') return
	const b = world.body
	// Over the line: left where it is, but over it from up high, coming
	// down after them as they drop, never letting them off its bottom.
	if (phase === 'finished') {
		followDown(world, b)
		return
	}
	// Zoomed out to the whole sky, gliding; back in, once down.
	const gliding = b.gliding ? glideView(world) : undefined
	const zoom = world.zoom()
	const wantZoom = gliding?.zoom ?? 1
	if (Math.abs(wantZoom - zoom) > 0.001)
		world.setZoom(zoom + (wantZoom - zoom) * ZOOM_EASE)
	const leaping = gliding
		? undefined
		: (leapView(world, b) ?? secretView(world, b) ?? swimView(world, b))
	// Up on the skyline: kept low on the screen, eased into, and nothing
	// ahead looked up or down to.
	const skyline = gliding || leaping ? undefined : skylineView(world, b)
	const view = gliding ?? leaping ?? skyline ?? lookAt(b)
	// Down a Secret, the camera goes down under the Ground after them, as
	// far as it takes: under Gamla Stan's street, that's under where it
	// ever looks otherwise.
	const deep = !gliding && !!secretView(world, b)
	// Up a mountain, up the climb ahead too; down one, down the slope ahead.
	if (!gliding && !leaping && !skyline && !flyingHigh(b))
		view.high = upAhead(world, b.x, b.facing, view.high)
	// Somewhere tall, looking up at it.
	const up = world.course.lookUp?.find((u) => b.x >= u.from && b.x < u.to)
	if (up && !gliding && !leaping)
		view.high = Math.min(view.high, up.top + CAMERA_HEADROOM)
	if (!gliding && !leaping && !skyline) view.low = downAhead(world, b, view.low)
	const targetY = cameraYFor(view.high, view.low, world.zoom(), deep)
	const cameraY = world.cameraY()
	// Quick after them, flying high, or dropping a long way.
	const dropping = b.feetY > b.floor + CAMERA_DROP_ROOM
	const lift =
		flyingHigh(b) || dropping || leaping ? CAMERA_FLY_LIFT : CAMERA_LIFT
	if (targetY !== cameraY) {
		const eased = cameraY + (targetY - cameraY) * lift
		// And never so slow their feet go off the bottom of the screen.
		const keepFeet = b.feetY + CAMERA_FOOTROOM - VIEW_HEIGHT
		const y = Math.max(eased, keepFeet)
		// Never lower than the street but down a Secret; back up out of one,
		// easing back up to it, rather than jumping.
		world.setCameraY(deep ? y : Math.min(Math.max(0, cameraY), y))
	}
	// More of the screen ahead, whichever way they're running. Through the
	// countdown, the bus parked behind everyone is in view too.
	const lead =
		world.phase() === 'countdown'
			? START_LEAD
			: world.body.facing === 1
				? CAMERA_LEAD
				: 1 - CAMERA_LEAD
	world.view.lead += (lead - world.view.lead) * CAMERA_TURN
	// In a boss's room, the whole of it in view, held still: an arena.
	const arena = bossArena(world, world.body.x)
	const target =
		arena ??
		Math.max(
			CAMERA_LEFTMOST,
			Math.min(
				world.terrain.finishX + CAMERA_PAST_FINISH - VIEW_WIDTH,
				world.body.x - VIEW_WIDTH * world.view.lead,
			),
		)
	const camera = world.camera()
	world.setCamera(camera + (target - camera) * 0.25)
}

/**
 * The furthest left the camera goes: back past the roadblock at the left
 * edge, but no further than the Ground's drawn from, so nobody ever sees
 * past the start of the path.
 */
const CAMERA_LEFTMOST = Math.max(
	DRAWN_FROM,
	LEFT_EDGE - VIEW_WIDTH * CAMERA_LEAD,
)

/** Room the camera keeps behind the last Player in a Round, for the bus coming, and ahead of the first. */
const ROUND_BEHIND = 220
const ROUND_AHEAD = 420
/** The bus is framed too once it's this near the last Player. */
const BUS_IN_VIEW = 520
/** How far the camera zooms out to keep everyone in, at most. */
export const MAX_ZOOM = 3
/**
 * And a little further, to keep in anyone down a Secret, under everyone
 * else, as well as them: someone at the far end of Everest's Yetis' den,
 * with someone else far on up the climb past it, takes about 3.7. No
 * further, though: zoomed right out, there's a lot to draw.
 */
const SECRET_MAX_ZOOM = 3.75
/** How quickly it zooms, a share a tick. */
const ZOOM_EASE = 0.04

/**
 * A Round's camera: everyone still running in view, zoomed out up to
 * `MAX_ZOOM` to fit them all (`SECRET_MAX_ZOOM`, with someone down a Secret), the leader with room ahead. Anyone further
 * back than that, the bus has got (see `ROUND_BUS_LEASH_MAX`). Through the
 * countdown, the bus parked behind is in too.
 */
function frameEveryone(world: World) {
	const running = world.racers.filter((r) => !r.out)
	// Left where it is once everyone's out: to watch the last of them fly off.
	if (!running.length) return
	// Everyone in a boss's room: the whole of it in view, held still, as in
	// single player. An arena.
	const arenas = running.map((r) => bossArena(world, r.body.x))
	const boss = world.course.boss
	if (boss && arenas.every((a) => a !== undefined)) {
		const floor = world.terrain.groundY(boss.x)
		world.setZoom(world.zoom() + (1 - world.zoom()) * ZOOM_EASE * 3)
		const targetY = cameraYFor(floor - boss.height, floor, world.zoom())
		world.setCameraY(
			world.cameraY() + (targetY - world.cameraY()) * CAMERA_LIFT,
		)
		const width = VIEW_WIDTH * world.zoom()
		const target = arenas[0] - (width - VIEW_WIDTH) / 2
		world.setCamera(world.camera() + (target - world.camera()) * 0.25)
		return
	}
	const xs = running.map((r) => r.body.x)
	if (world.phase() === 'countdown' && !world.baby)
		xs.push(world.bus.frontX - 80)
	const last = Math.min(...xs)
	// The bus too, once it's closing in on the last of them: they see it
	// coming. None in Baby Mode.
	const back = world.baby
		? last - ROUND_BEHIND
		: Math.min(
				last - ROUND_BEHIND,
				Math.max(world.bus.frontX - 80, last - BUS_IN_VIEW),
			)
	const front = Math.max(...xs) + ROUND_AHEAD
	// And up and down: from the highest anyone's stood to the lowest; the
	// whole sky, with anyone gliding.
	const glide = running.some((r) => r.body.gliding)
		? glideView(world)
		: undefined
	const high = Math.min(
		glide?.high ?? Number.POSITIVE_INFINITY,
		...running.map(
			(r) =>
				(
					leapView(world, r.body) ??
					secretView(world, r.body) ??
					swimView(world, r.body)
				)?.high ??
				(flyingHigh(r.body)
					? lookAt(r.body).high
					: upAhead(world, r.body.x, r.body.facing, lookAt(r.body).high)),
		),
	)
	const low = Math.max(
		glide?.low ?? Number.NEGATIVE_INFINITY,
		...running.map(
			(r) =>
				(
					leapView(world, r.body) ??
					secretView(world, r.body) ??
					swimView(world, r.body)
				)?.low ??
				downAhead(
					world,
					r.body,
					flyingHigh(r.body) ? lookAt(r.body).low : r.body.floor,
				),
		),
	)
	const tall = (low + CAMERA_FOOTROOM - (high - CAMERA_HEADROOM)) / VIEW_HEIGHT
	// Out further to fit someone down a Secret in too, but no wider for it.
	const deep = running.some((r) => secretView(world, r.body))
	const want = Math.max(
		1,
		Math.min(MAX_ZOOM, (front - back) / VIEW_WIDTH),
		Math.min(deep ? SECRET_MAX_ZOOM : MAX_ZOOM, tall),
	)
	const zoom = world.zoom() + (want - world.zoom()) * ZOOM_EASE
	world.setZoom(zoom)
	const targetY = cameraYFor(high, low, zoom, deep)
	world.setCameraY(world.cameraY() + (targetY - world.cameraY()) * CAMERA_LIFT)
	const width = VIEW_WIDTH * zoom
	// Room to spare goes behind the leader, evenly either side of everyone.
	const spare = Math.max(0, width - (front - back))
	const target = Math.max(
		CAMERA_LEFTMOST,
		Math.min(
			world.terrain.finishX + CAMERA_PAST_FINISH - width,
			front > back + width ? front - width : back - spare / 2,
		),
	)
	const camera = world.camera()
	world.setCamera(camera + (target - camera) * 0.25)
}

/**
 * Where a point in the world is on the screen, with the camera's zoom and
 * how far up it's looking: it zooms out from the bottom left.
 */
export function onScreen(world: World, x: number, y: number) {
	const zoom = world.zoom()
	return {
		x: (x - world.camera()) / zoom,
		y: VIEW_HEIGHT - (VIEW_HEIGHT - (y - world.cameraY())) / zoom,
	}
}
