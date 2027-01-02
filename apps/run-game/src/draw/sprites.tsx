import { type RunnerName, runners, strideFrameInterval } from '@/data/runners'
import { imageSize } from '@/utils/imageSize'
import type { JSX } from '@solidjs/web'
import {
	type DrawPainting,
	type DrawReach,
	createConnectedController,
	createController,
	createObjectSignal,
	createSignal,
} from 'scoopjs'
import { For, Show, createMemo } from 'solid-js'
import barcodeAsset from '../assets/boosts/barcode.png'
import cyclist1Asset from '../assets/obstacles/cyclist-1.png'
import cyclist2Asset from '../assets/obstacles/cyclist-2.png'
import lowBranchLimbAsset from '../assets/obstacles/low-branch-limb.png'
import lowBranchTreeAsset from '../assets/obstacles/low-branch-tree.png'
import mummyAsset from '../assets/obstacles/mummy.png'
import steamVentAsset from '../assets/obstacles/steam-vent.png'
import purpleSignAsset from '../assets/signs/purple-sign.png'
import { GERM_FRAMES, GERM_POPPED, VALVE } from '../courses/kit/bodyScenery'
import { bouncyToadstool } from '../courses/kit/furbyScenery'
import { ROCK, ROCK_BOX_HEIGHT } from '../courses/kit/rock'
import { GEYSER } from '../courses/kit/rocketPlanetScenery'
import {
	ROOFTOP_VENT_FRONT,
	ROOFTOP_VENT_HEIGHT,
	ROOFTOP_VENT_WIDTH,
	rooftopVent,
} from '../courses/kit/rooftopVent'
import { seeded } from '../courses/kit/seeded'
import { cone } from '../courses/kit/sewerScenery'
import type {
	Boost,
	BusLook,
	CourseLook,
	Obstacle,
	PlatformDefinition,
} from '../courses/types'
import { boardOf } from '../game/boards'
import { GERM_SIZE, germHeight } from '../game/body'
import { BOULDER_SMASH, bouldersAt } from '../game/boulders'
import { cartOf } from '../game/carts'
import { alongCave, inTunnel } from '../game/cave'
import { seatOf } from '../game/coaster'
import { sunkIn } from '../game/coffin'
import {
	BARCODE_TALL,
	BARCODE_WIDTH,
	DEPTH_SLANT,
	HITBOX_HALF_WIDTH,
	LEFT_EDGE,
	PATH_BACK,
	PATH_FRONT,
	PX_PER_M,
	RUNNER_SCALE,
	SCENERY_SET_BACK,
	SQUASHED,
	START_X,
	TICK_MS,
	VERGE,
	VIEW_HEIGHT,
} from '../game/constants'
import { CYCLIST_SINK, cyclistAt } from '../game/cyclists'
import { FIKA_SIZE } from '../game/fika'
import { FURBY_HEIGHT, FURBY_WIDTH, furbySquash } from '../game/furbies'
import { DRAWN_FROM } from '../game/groundColumns'
import type { Hat } from '../game/hats'
import { CAUGHT_TICKS, inClutches, risingFromGrave } from '../game/haunted'
import { jellyfishHeight } from '../game/jellyfish'
import { sunkInLava } from '../game/lava'
import { mummyAt } from '../game/mummies'
import { type PlatformAt, platformAt, platformOut } from '../game/platforms'
import { heldLook, pacerShrunk } from '../game/portals'
import { inRiver } from '../game/river'
import { brokenHalf, sagOf } from '../game/ropeBridge'
import { moundAt, sandHeap } from '../game/sandfalls'
import { floorUnder } from '../game/secret'
import { sharkSwim } from '../game/sharks'
import {
	BALLOON_HEIGHT,
	BALLOON_WIDTH,
	GULL_HEIGHT,
	GULL_WIDTH,
	RING_HEIGHT,
	RING_WIDTH,
	STORM_WIDTH,
	TURBINE_BLADE,
	balloonAt,
	gullsAt,
	gullsDrawn,
	stormAt,
	turbineAt,
	whaleAt,
} from '../game/sky'
import { spiderAt, spiderLook } from '../game/spiders'
import { hasWater, otherSplashers, splashWatch } from '../game/splashes'
import { stalactiteAt } from '../game/stalactites'
import {
	DANCING_STILL,
	GATE_FLAP_TICKS,
	countdownWord,
	scoopFlight,
	stepWorld,
} from '../game/step'
import { SWIM_TALL, inDeepWater, underwater } from '../game/swim'
import { tiltAt } from '../game/terrain'
import {
	TOWER_ARCH,
	TOWER_DOOR,
	TOWER_HEIGHT,
	TOWER_MERLON,
	TOWER_PIXEL,
	TOWER_WIDTH,
} from '../game/towers'
import type {
	Body,
	BoostState,
	Corgi,
	Flyer,
	Furby,
	ObstacleState,
	Pacer,
	Racer,
	TrickKind,
	World,
} from '../game/world'
import { zombieAt } from '../game/zombies'
import { volleyOf } from '../minigames/beachVolleyball'
import { swordTipOver } from '../minigames/fruitKebab'
import { buriedDepth } from '../minigames/potatoRain'
import { bonusRunner } from '../runners/bonus'
import { customRunners } from '../runners/customRunners'
import { guests } from '../runners/guests'
import type { Playable } from '../runners/playable'
import { MEMBERS } from '../runners/playable'
import { REST_BEAT_MS, restBeatFrames } from '../runners/resting'
import { zombieSprite } from '../runners/skeleton'
import { play } from '../sfx'
import { WallBricks } from './Backdrop'
import { bubbleReach, paintBubble } from './Bubble'
import { BOULDER_FRAMES, BOULDER_SIZE } from './art/boulder'
import type { JetPart } from './art/busJets'
import { LEGS_HEIGHT, LEGS_OUT, legsWidth, paintBusLegs } from './art/busLegs'
import { type BusStyle, busStyle } from './art/busStyle'
import { CONDOR_CELLS, condorFrame, condorFrames } from './art/condor'
import type { CorgiPose } from './art/corgi'
import { DRILL_HEIGHT, DRILL_POINT, DRILL_WIDTH } from './art/drill'
import { DUCK_NOTE_HEIGHT, DUCK_NOTE_WIDTH, duckNote } from './art/duckNote'
import { fikaPicture } from './art/fika'
import {
	FRUIT_ART,
	FRUIT_SPARKLE,
	type FruitKind,
	SKEWERED_GAP,
	SKEWERED_SCALE,
} from './art/fruit'
import { GEESE_HEIGHT, geeseReach, geeseWidth, paintGeese } from './art/geese'
import {
	FACE_FRONT,
	FACE_HEIGHT,
	FACE_WIDTH,
	paintGiantFurbyFace,
} from './art/giantFurby'
import { BUS_GLIDER_HEIGHT, BUS_GLIDER_WIDTH, busGlider } from './art/glider'
import { HANDS_HEIGHT, HANDS_WIDTH, paintHands } from './art/hands'
import {
	HAT_GLOW_OUT,
	PUMPKINS,
	PUMPKIN_HEIGHT,
	PUMPKIN_WIDTH,
	SWORD_GUARD_DOWN,
	WORN_HAT_REACH,
	hatArt,
	paintHat,
	paintHatGlow,
	paintOwnHat,
} from './art/hats'
import {
	JELLYFISH_BELL,
	JELLYFISH_FRAMES,
	JELLYFISH_HEIGHT,
	JELLYFISH_WIDTH,
} from './art/jellyfish'
import { KIDS_HEIGHT, KIDS_REACH, kidsPainter, kidsWidth } from './art/kids'
import { mudReach, paintMud } from './art/mud'
import { MOUND, MOUND_HEIGHT, MOUND_WIDTH } from './art/potato'
import { ROADBLOCK, ROADBLOCK_HEIGHT, ROADBLOCK_WIDTH } from './art/roadblock'
import { FOOTING_REACH, footingPainter, paintTombstone } from './art/scenery'
import {
	GIANT_VENT_HEIGHT,
	GIANT_VENT_REACH,
	GIANT_VENT_WIDTH,
	SEWAGE_WIDTH,
	SWAMP_DRAWN,
	SWAMP_POOL_HEIGHT,
	SWAMP_POOL_WIDTH,
	paintGiantVent,
	paintSewage,
	paintSwampMan,
} from './art/sewer'
import { SHARK_FRAMES, SHARK_HEIGHT, SHARK_WIDTH } from './art/shark'
import {
	SKATEBOARD_FLIP,
	SKATEBOARD_HEIGHT,
	SKATEBOARD_SADDLE,
	SKATEBOARD_SHOVE,
	SKATEBOARD_WIDTH,
	SUPERDUDE_UP,
	skateboardPicture,
} from './art/skateboard'
import { TOMBSTONE, TOMBSTONE_SINK } from './art/tombstone'

/** How far down off their feet a skateboard's kicked, kickflipping, in Skate Jam: a cell or two. */
const KICKED_DOWN = 4
import {
	STOOD_HEIGHT,
	STOOD_WIDTH,
	UNDER_LIFT,
	goingFor,
	paintBoardUnder,
	paintBusSpray,
	stoodBoardPicture,
} from './art/skis'
import {
	WHALE_HEIGHT,
	WHALE_WIDTH,
	gullPicture,
	paintBalloon,
	paintRing,
	paintStorm,
	paintTurbine,
	paintWhale,
} from './art/sky'
import {
	GATE_HEIGHT,
	GATE_WIDTH,
	SNOWMAN_DRAWN,
	SNOWMAN_WIDTH,
	paintGate,
	paintSnowman,
	railPainter,
} from './art/slopes'
import {
	SPLASH_HEIGHT,
	SPLASH_REACH,
	SPLASH_TICKS,
	SPLASH_UP,
	SPLASH_WIDTH,
	paintSplash,
} from './art/splash'
import {
	DUST_FRAMES,
	DUST_HEIGHT,
	DUST_WIDTH,
	RUBBLE_HEIGHT,
	RUBBLE_WIDTH,
	STALACTITE,
	STALACTITE_CRACKED,
	STALACTITE_HEIGHT,
	STALACTITE_RUBBLE,
	STALACTITE_WIDTH,
} from './art/stalactite'
import {
	TOURISTS_DEPTH_ROOM,
	TOURISTS_HEIGHT,
	touristsPainter,
	touristsWidth,
} from './art/tourists'
import {
	HURDLE_LANES,
	POTHOLE_ABOVE,
	POTHOLE_HEIGHT,
	hurdleReach,
	hurdleSize,
	hurdleTipping,
	paintHurdle,
	paintPothole,
} from './art/track'
import { frontParapet, frontParapetCaps } from './battlements'
import { atSea, onJets, rideBus, startRide } from './busRide'
import { cachedArt, svgArt } from './canvasArt'
import { flyerLook } from './flyerLook'
import { headTop, headTops, scaledFrame, scaledHead } from './heads'
import { filtered, paletteOf } from './paint/css'
import { cssColour } from './paint/cssBackground'
import { flungReach, paintFlung } from './paint/dirtFly'
import { paintHazardStripes } from './paint/hazardStripes'
import { FONT_PIXEL, FONT_SIGN, fillLine, wrapLines } from './paint/lettering'
import { mirrored, paintPicture } from './paint/picture'
import { paintPixelArt } from './paint/pixelArt'
import { paintPanting, paintSpent } from './paint/spent'
import { svgPainter } from './paint/svgPainter'
import {
	STEAM_VENT_HEIGHT,
	STEAM_VENT_REACH,
	STEAM_VENT_WIDTH,
	VALVE_REACH,
	paintBouncer,
	paintSteamVent,
	paintValve,
} from './paint/vents'
import { platformLook, platformPainter } from './platformArt'
import { rideLook } from './rideLook'
import { createCrocodile } from './river'
import { createScoopable } from './scoopable'
import { paintSoapBubble, soapReach } from './soapBubble'
import {
	GEYSER_REACH,
	cagedFeet,
	createAlien,
	createAsteroid,
	isGeyser,
	paintGeyser,
} from './space'
import { paintXray, xrayed } from './xray'

/**
 * Everything in the game is drawn by one of these: engine controllers, the
 * same as the header's runners and bus. None of them work anything out; they
 * draw what `stepWorld` decided, which the first of them runs every tick.
 */

/**
 * Runs the world: `step`s it, which is `stepWorld` unless it's someone else's
 * race being shown (see `Mirror`). Added first, so everything drawn after it
 * this tick is up to date.
 */
export function createGameController(
	world: World,
	step: (world: World) => void = stepWorld,
) {
	return createController({
		init: () => ({
			id: 'game',
			type: 'game',
			x: () => 0,
			y: () => 0,
			width: () => 0,
			height: () => 0,
		}),
		onEnterFrame: () => step(world),
	})
}

/** The size a single-image pose is drawn at: its own size, at runner scale. */
/**
 * Their rest's size, drawn: a frame of its strip, not a run frame. The engine
 * fits a strip to the sprite's height and slides it along by its frames'
 * width, so a rest drawn a row shorter than their run frame (the bonus
 * runners' `RUN_HEIGHT`, a row of headroom to bob into) would be stretched
 * a little wider than that, each frame further off, and show the edge of the
 * one before it.
 */
function restSizeOf(sprite: { rest?: { width: number; height: number } }) {
	return (
		sprite.rest && {
			width: sprite.rest.width * RUNNER_SCALE,
			height: sprite.rest.height * RUNNER_SCALE,
		}
	)
}

function poseSize(
	frame: string | undefined,
	fallback: { width: number; height: number },
) {
	const size = frame ? imageSize(frame) : undefined
	return {
		width: (size?.width ?? fallback.width) * RUNNER_SCALE,
		height: (size?.height ?? fallback.height) * RUNNER_SCALE,
	}
}

/**
 * A member at a volunteer post: run directing at the start, or marshalling
 * along the way, cheering. They all face right.
 */
export function volunteerFrame(
	member: RunnerName,
	post: 'runDirector' | 'marshal',
) {
	return runners[member][0]().frames[post][0]
}

/** How far a Draw Hook paints past its box, for all of `reaches` at once: the most of them, each side. */
function reachOf(
	...reaches: { left?: number; top?: number; right?: number; bottom?: number }[]
) {
	const most = (side: 'left' | 'top' | 'right' | 'bottom') =>
		Math.max(0, ...reaches.map((r) => r[side] ?? 0))
	return {
		left: most('left'),
		top: most('top'),
		right: most('right'),
		bottom: most('bottom'),
	}
}

/** Held in a Portal till everyone's there: what they say, and how big. */
const WAITING_WORD = 'Waiting'
const WAITING_SIZE = 16
/** How far over their head it's lifted in a Round, clear of their name tag. */
const OVER_NAME_TAG = 30
/** How long its dots take to come one by one, and how long they look ahead, then back, for whoever's coming. */
const WAITING_DOT = 20
const WAITING_LOOK = 50
/** Baby Mode's bubble: how long it takes to form round them, and to pop. */
const SOAP_FORM = 14
const SOAP_POP = 12

/**
 * How far before a Gap someone flying off a big jump is soaring, from its
 * near edge (off the kicker before it), and how far past its far edge;
 * and how fast their soaring pose's frames flutter.
 */
const SOAR_BEFORE = 160
const SOAR_AFTER = 80
const SOAR_FLUTTER_MS = 160
/** How far round two heads with a sword turn, a frame, of the 2 from one way to the other: 0.1 s, all told. */
const TWIN_TURN_STEP = 1 / 3
/** `from`, moved toward `to` by `step` at most. */
const approach = (from: number, to: number, step: number) =>
	from + Math.max(-step, Math.min(step, to - from))

export function createPlayer(world: World, racer: Racer = world.racers[0]) {
	/** Up on a corgi's back, or a llama's, riding one: or stood up on a skateboard. */
	const { saddle, stood } = rideLook(world.course)
	/** Riding, sat down on it, rather than stood on it. */
	const sat = (b: Body) => b.mount > 0 && !stood
	/** Sat on a dragon's back, riding it, rather than hanging under a goose. */
	const seated = flyerLook(world.course).seat !== undefined
	const { sprite } = racer.runner
	const run = sprite.run
	const sit = sprite.sit
	const stand = sprite.stand
	const pogo = sprite.pogo
	const skiTuck = sprite.skiTuck
	const skiStance = sprite.ski
	const dance = sprite.dance
	const runSize = {
		width: sprite.width * RUNNER_SCALE,
		height: sprite.height * RUNNER_SCALE,
	}

	const { body } = racer
	/**
	 * Over the line and stopped, on their feet: dancing, if they've a dance.
	 * `body` isn't a signal: reading the tick keeps this up to date.
	 */
	const dancing = () =>
		world.ticks() >= 0 &&
		!!dance &&
		(racer.out === 'finished' || !!body.celebrating) &&
		body.grounded &&
		!body.gliding &&
		body.mount === 0 &&
		body.carried === 0 &&
		// Won a minigame: dancing straight away, still sliding to a stop or not.
		(!!body.celebrating || Math.abs(body.vx) < DANCING_STILL)
	/** Where in their dance they start: anywhere, so nobody's in step. */
	const danceStart = Math.floor(Math.random() * (dance?.frames.length ?? 1))
	let wasDancing = false
	/**
	 * Stood still: their rest, a beat a frame, if they've one (see
	 * `runners/rest.ts`), from anywhere in it, so a line of them aren't in
	 * step.
	 */
	const restFrames = sprite.rest && restBeatFrames(sprite.rest)
	const restSize = restSizeOf(sprite)
	const restStart = Math.floor(Math.random() * (restFrames?.length ?? 1))
	let wasResting = false
	/** On skis or a snowboard: which, if so. `body` isn't a signal: reading the tick keeps this up to date. */
	const board = createMemo(() => (world.ticks() >= 0 ? body.board : 0))
	/** Crouched on them: curled up in a trick, or in a heap, wiped out. */
	const crouched = (b: Body) => curled(b) || b.wipeout > 0
	// Sat down, ducking or riding a corgi; or crouched on skis. `body` isn't
	// a signal: reading the tick keeps this up to date.
	const ducking = () =>
		world.ticks() >= 0 &&
		(body.ducking ||
			sat(body) ||
			(seated && body.carried > 0) ||
			(body.board > 0 && crouched(body)) ||
			!!body.skate?.crouched) &&
		!!sit
	/**
	 * Tucked down on skis, on the snow, or curled up in a trick: in their ski
	 * tuck, poles under their arms, if they've one. On a snowboard, ducked.
	 */
	const tucked = () =>
		world.ticks() >= 0 &&
		!!skiTuck &&
		body.board > 0 &&
		boardOf(body.board).kind === 'skis' &&
		body.wipeout === 0 &&
		(curled(body) || body.ducking)
	/** Stood up on skis, not a snowboard, in their ski pose, if they've one: poles in hand. */
	const onSkis = () =>
		world.ticks() >= 0 && !!stance() && !tucked() && !ducking()
	/** On a pogo stick, in their pose for it, if they've one: hands on its handlebar. */
	const onPogo = () => world.ticks() >= 0 && !!pogo && !!body.pogo
	/**
	 * Flying off a big jump on skis or a board, over one of the course's Gaps,
	 * not in a trick, in their pose for it, if they've one (see `soar`):
	 * Eddie, wings out, as a ski jumper flies. `body` isn't a signal: reading
	 * the tick keeps this up to date.
	 */
	const soaring = () =>
		world.ticks() >= 0 &&
		!!sprite.soar &&
		body.board > 0 &&
		!body.grounded &&
		!body.trick &&
		body.wipeout === 0 &&
		!racer.out &&
		world.terrain.gaps.some(
			(g) => body.x > g.from - SOAR_BEFORE && body.x < g.to + SOAR_AFTER,
		)
	/** Which of their soaring poses: on skis, or a board. */
	const soarFrames = () =>
		sprite.soar &&
		(boardOf(body.board).kind === 'skis' ? sprite.soar.ski : sprite.soar.board)
	/** How they stand on what's under their feet: skis, a snowboard, or a skateboard, in their snowboard stance. */
	const stance = () =>
		body.skate ? sprite.snowboard : stanceOf(sprite, body.board)
	// Stood still, on their feet: on the start line, or stopped.
	const standing = () =>
		world.ticks() >= 0 &&
		!!stand &&
		// Stood still on something, whatever they're doing: a pogo stick;
		// or on ice, holding nothing, sliding.
		(!!body.standStill ||
			body.icePose === 'stand' ||
			(body.icePose !== 'run' &&
				!ducking() &&
				body.grounded &&
				body.carried === 0 &&
				racer.out !== 'scooped' &&
				Math.abs(body.vx) < STILL_SPEED))
	/**
	 * Under the sea, swimming: worked out from where they are, so a Remote
	 * Player's screen draws it too. In their swim frames, or their run
	 * turned over if they've none.
	 */
	const swimming = () =>
		world.ticks() >= 0 &&
		racer.out !== 'scooped' &&
		!body.grounded &&
		// Or along the surface of a minigame's water, out of it.
		(!!body.paddling || underwater(world, body.x, body.feetY))
	const swim = sprite.swim
	const dive = sprite.dive
	/**
	 * Flat out in the air in Skate Jam's Superdude: their dive pose, arms
	 * out ahead, turned to lie along; their stand, if they've no dive.
	 */
	const superdude = () => world.ticks() >= 0 && !!body.skate?.superdude
	const swimSize = swim
		? { width: swim.width * RUNNER_SCALE, height: swim.height * RUNNER_SCALE }
		: runSize
	/**
	 * Off a diving board, falling, on the way down into the sea: their swim
	 * frame turned nose down, arms out ahead, a dive.
	 */
	const diving = () =>
		world.ticks() >= 0 &&
		racer.out !== 'scooped' &&
		!body.grounded &&
		body.carried === 0 &&
		body.vy > 1 &&
		!swimming() &&
		inDeepWater(world, body.x)
	// On a glider, lying along under its wing, head first, legs together:
	// the stand frame, turned over. On skis, stood up on them.
	const lying = () =>
		world.ticks() >= 0 &&
		(body.gliding ||
			body.board > 0 ||
			!!body.skate ||
			(!!stood && body.mount > 0))
	/** In a minigame's water, how far up from their feet their middle is, `lie` of the way from stood up to lying along. */
	const waterMiddle = (lie: number) =>
		runSize.height / 2 + (SWIM_TALL / 2 - runSize.height / 2) * lie
	/** How they're tipped, lying on a glider: nose up climbing, down diving. */
	let was = body.feetY
	let tilt = 0
	/** On skis in the air, how far they're pitched, nose up or down, smoothed. */
	let air = 0
	/**
	 * Two heads and a sword hat, in Fruit Kebab: turned round about the
	 * sword, not their middle (see `onEnterFrame`); and how far round they
	 * are, -1 to 1, as they turn.
	 */
	const swordTwins = () =>
		!!sprite.twoHeads &&
		body.hat?.kind === 'swordHat' &&
		world.course.id === 'fruit-kebab'
	/**
	 * Two heads and a jug on one of them, in Jughead: turned round about the
	 * jug, as about the sword in Fruit Kebab, so it stays put, over their
	 * `x`, and they swing round under it, not it from one side to the other.
	 */
	const jugTwins = () => !!sprite.twoHeads && world.course.id === 'jughead'
	let turnedTo: number | undefined
	const [spray, setSpray] = createSignal(false)
	const [sparks, setSparks] = createSignal(false)
	/** The frame they're drawn in this tick, for where their head is in it. */
	const [shown, setShown] = createSignal<string>()
	/**
	 * Baby Mode's bubble round them, floating them back after a fall: how
	 * far it's formed, or popped; worked out from when they've been in one,
	 * so a Remote Player's screen draws it too.
	 */
	const [soap, setSoap] = createSignal<{ grow?: number; pop?: number }>()
	let bubbledAt: number | undefined
	let poppedAt: number | undefined
	/** In a Portal, waiting for everyone else to get to it: said, in a speech bubble. */
	const [waitWord, setWaitWord] = createSignal<string>()
	/** Floating down in a propeller beanie: its propeller whirring. */
	const [floating, setFloating] = createSignal(false)
	/** How long snow's been spraying off their board, and sparks flying, as it's painted. */
	const sprayFor = goingFor()
	const sparksFor = goingFor()
	const now = () => world.ticks()
	/**
	 * The hat they've on, if any: a paintbrush in their colour. `body` isn't
	 * a signal: reading the tick keeps this up to date.
	 */
	const hat = createMemo(
		() => {
			const worn = world.ticks() >= 0 ? body.hat : undefined
			// A paintbrush, or a chef's hat's band, in their colour.
			if (worn?.kind === 'paintbrush' || worn?.kind === 'chefHat')
				return { ...worn, colour: racer.colour }
			return worn
		},
		{
			equals: (a, b) =>
				a?.kind === b?.kind &&
				a?.carving === b?.carving &&
				a?.colour === b?.colour &&
				// A Crab Hat's claws moving, and its colour fading as its Guard wears out.
				a?.pose === b?.pose &&
				a?.tired === b?.tired,
		},
	)

	return createController({
		frames: [
			...run,
			...(sit ? [sit] : []),
			...(stand ? [stand] : []),
			...(pogo ? [pogo] : []),
			...(skiTuck ? [skiTuck] : []),
			...(skiStance ? [skiStance] : []),
			...(sprite.snowboard ? [sprite.snowboard] : []),
			...(sprite.soar ? [...sprite.soar.ski, ...sprite.soar.board] : []),
			...(dance?.frames ?? []),
			...(sprite.rest?.frames ?? []),
			...(swim?.frames ?? []),
			...(dive ? [dive] : []),
		],
		init() {
			/** Drawn smaller, if they're to be: half size, in Red Light, Green Light. */
			const size = () => {
				const full = fullSize()
				const scale = body.scale ?? 1
				return scale === 1
					? full
					: { width: full.width * scale, height: full.height * scale }
			}
			// Flat out in a Superdude: their dive pose's size, or their stand's.
			const fullSize = () =>
				superdude() ? (dive ? poseSize(dive, sprite) : runSize) : posedSize()
			const posedSize = () =>
				// Stood, as tall and wide as a run frame: a custom runner's stand
				// is one frame of a strip, not a picture of its own.
				dancing() && dance
					? {
							width: dance.width * RUNNER_SCALE,
							height: dance.height * RUNNER_SCALE,
						}
					: soaring() && sprite.soar
						? {
								width: sprite.soar.width * RUNNER_SCALE,
								height: sprite.soar.height * RUNNER_SCALE,
							}
						: diving() && dive
							? poseSize(dive, sprite)
							: swimming() || diving()
								? swimSize
								: tucked()
									? poseSize(skiTuck, sprite)
									: ducking()
										? poseSize(sit, sprite)
										: onSkis()
											? poseSize(stance(), sprite)
											: onPogo()
												? poseSize(pogo, sprite)
												: standing() && restSize
													? restSize
													: runSize
			const posedFrames = () =>
				dancing() && dance
					? dance.frames
					: soaring()
						? (soarFrames() ?? run)
						: diving() && dive
							? [dive]
							: (swimming() || diving()) && swim
								? swim.frames
								: tucked() && skiTuck
									? [skiTuck]
									: ducking() && sit
										? [sit]
										: onSkis()
											? [stance() ?? stand ?? run[0]]
											: onPogo() && pogo
												? [pogo]
												: standing() && restFrames
													? restFrames
													: (standing() || lying()) && stand
														? [stand]
														: run
			return {
				id: `player-${racer.id}`,
				// Beach Volleyball's left team, on the far side of its net as it
				// leans across the sand: drawn behind it (see `RaceView`).
				type:
					volleyOf(world)?.teamOf(racer) === 0 ? 'player-behind-net' : 'player',
				...createObjectSignal(0, 'x'),
				...createObjectSignal(0, 'y'),
				width: () => size().width,
				height: () => size().height,
				frames: () => {
					const shown = superdude() ? [dive ?? stand ?? run[0]] : posedFrames()
					// Drawn smaller: each frame's place along its strip with them.
					const scale = body.scale ?? 1
					return scale === 1
						? shown
						: shown.map((frame) => scaledFrame(frame, scale))
				},
				...createObjectSignal(undefined as number | undefined, 'frame'),
				// Run sprites face left, the way the header's runners run.
				...createObjectSignal(-1, 'xScale'),
				...createObjectSignal(0, 'rotation'),
				...createObjectSignal(100, 'frameInterval'),
				...createObjectSignal('pause' as 'play' | 'pause', 'state'),
				...createObjectSignal({} as JSX.CSSProperties, 'style'),
			}
		},
		// Over them: their skis or snowboard, under their feet; and their hat,
		// on their head, wherever it is in the frame they're drawn in.
		drawReach: reachOf(
			WORN_HAT_REACH,
			soapReach(runSize.width, runSize.height),
			(() => {
				const said = bubbleReach(
					runSize.width,
					WAITING_SIZE,
					WAITING_WORD.length + 3,
				)
				return { ...said, top: said.top + OVER_NAME_TAG }
			})(),
			// Potato Rain's heap of earth round anyone buried, wider than them.
			{
				left: Math.max(0, (MOUND_WIDTH - runSize.width) / 2),
				right: Math.max(0, (MOUND_WIDTH - runSize.width) / 2),
			},
			// Skate Jam's skateboard, under their feet, wider than them.
			{
				left: Math.max(0, (SKATEBOARD_WIDTH - runSize.width) / 2),
				right: Math.max(0, (SKATEBOARD_WIDTH - runSize.width) / 2),
				bottom: SKATEBOARD_SADDLE + KICKED_DOWN,
			},
		),
		draw({ ctx, drawDefault, image, $, $currentFrame }) {
			// Lit up by lightning, in a storm: seen through to their bones. Not a
			// ghost, who has none: still a ghost.
			if (xrayed(world) && racer.out !== 'scooped' && !body.ghost) {
				const frames = $.frames?.() ?? []
				// Only what's above the ground, sinking into it, as they are.
				const under =
					buriedDepth(racer) || sunkIn(world, body) || sunkInLava(world, body)
				ctx.save()
				if (under) {
					ctx.beginPath()
					ctx.rect(
						-$.width(),
						-$.height() * 2,
						$.width() * 3,
						$.height() * 3 - under,
					)
					ctx.clip()
				}
				paintXray(ctx, image, {
					frame: frames[$currentFrame] ?? frames[0],
					width: $.width(),
					height: $.height(),
					running: body.grounded && Math.abs(body.vx) >= STILL_SPEED,
					// Sat in a coffin, on a Ride, or ducking: sat down, its bones too.
					sitting: ducking() || !!body.coffin || !!body.lifeboat,
					now: world.ticks(),
				})
				ctx.restore()
				return
			}
			// Knocked into the ground, in Potato Rain: only what's above it
			// shows, a heap of earth round them where they went in. Or sinking
			// into it in a coffin, or into a volcano's lava, with no heap.
			const buried = buriedDepth(racer)
			const sunk = buried || sunkIn(world, body) || sunkInLava(world, body)
			if (sunk) {
				const ground = $.height() - sunk
				ctx.save()
				ctx.beginPath()
				ctx.rect(
					-$.width(),
					-$.height() * 2,
					$.width() * 3,
					ground + $.height() * 2,
				)
				ctx.clip()
				drawDefault()
				ctx.restore()
				if (buried)
					paintPicture(
						ctx,
						image,
						MOUND,
						Math.round(($.width() - MOUND_WIDTH) / 2),
						ground - MOUND_HEIGHT + 4,
						MOUND_WIDTH,
						MOUND_HEIGHT,
					)
			} else drawDefault()
			// Their skis or snowboard under their feet, and their hat on their head.
			const paintWorn = () => {
				const width = $.width()
				const height = $.height()
				const now = world.ticks()
				const on = board()
				const spraying = sprayFor(!!on && spray(), now)
				const sparking = sparksFor(!!on && sparks(), now)
				// Soaring: their skis or board are in their picture.
				if (on && !soaring())
					paintBoardUnder(ctx, image, {
						board: on,
						width,
						height,
						spray: spraying,
						sparks: sparking,
					})
				// A skateboard, in Skate Jam: its deck under their feet; or in a
				// kickflip, turning over, kicked a little way down off them.
				// Or a shove-it, turning round flat. Not flat out in a Superdude:
				// it's out ahead, on their hands (see `draw/skateJam`).
				else if (body.skate && !body.skate.superdude) {
					const { flip, shove } = body.skate
					const turning = shove ?? flip
					paintPicture(
						ctx,
						image,
						shove !== undefined
							? SKATEBOARD_SHOVE[shove]
							: flip === undefined
								? skateboardPicture('sit')
								: SKATEBOARD_FLIP[flip],
						Math.round((width - SKATEBOARD_WIDTH) / 2),
						height +
							SKATEBOARD_SADDLE -
							SKATEBOARD_HEIGHT +
							(turning === undefined || turning === SKATEBOARD_FLIP.length - 1
								? 0
								: KICKED_DOWN),
						SKATEBOARD_WIDTH,
						SKATEBOARD_HEIGHT,
					)
				}
				const worn = hat()
				// No hat on: their own, if they've one.
				const own = worn ? undefined : sprite.ownHat
				if (!worn && !own) return
				const frames = $.frames?.() ?? []
				const frame = frames[$currentFrame] ?? frames[0]
				// Swimming, or diving, in their swim frames: lying along, head
				// first, so the hat's on the front of their head, turned a
				// quarter round with them, its crown ahead.
				const lying = !!swim && (swimming() || (diving() && !dive))
				const head = frame
					? scaledHead(headTop, frame, width, height, body.scale ?? 1, lying)
					: undefined
				/** Paints a hat `middle` across and `crown` down, on their head. */
				const onHead = (
					middle: number,
					crown: number,
					paint: (x: number, y: number) => void,
				) => {
					// As small as they're drawn.
					const scale = body.scale ?? 1
					ctx.save()
					if (!lying) {
						ctx.translate(head?.x ?? width / 2, head?.y ?? 2)
						ctx.scale(scale, scale)
						paint(-middle, -crown)
						ctx.restore()
						return
					}
					ctx.translate(head?.x ?? 2, head?.y ?? height / 2)
					ctx.rotate(-Math.PI / 2)
					ctx.scale(scale, scale)
					paint(-middle, -crown)
					ctx.restore()
				}
				if (own) {
					onHead(own.middle, own.crown, (x, y) =>
						paintOwnHat(ctx, image, own, x, y, now),
					)
					return
				}
				if (!worn) return
				const art = hatArt(worn)
				/**
				 * Fruit Kebab's sword, on a head `headY` down their picture: its
				 * blade longer, for anyone shorter than the tallest playing, so its
				 * point's as high as theirs (see `swordPoint`). Not lying along.
				 */
				const swordLonger = (headY: number) => {
					if (
						worn.kind !== 'swordHat' ||
						world.course.id !== 'fruit-kebab' ||
						lying
					)
						return 0
					const scale = body.scale ?? 1
					const tip = height - swordTipOver(body, sprite.height * RUNNER_SCALE)
					const over = (headY - art.crown * scale - tip) / scale
					return Math.max(0, Math.round(over / 2) * 2)
				}
				// Two heads: a hat on each, the same.
				const both =
					sprite.twoHeads && frame
						? scaledHead(headTops, frame, width, height, body.scale ?? 1, lying)
						: undefined
				if (both && both.length > 1) {
					// The sword hat: the one sword, always on the same twin's head,
					// so it never jumps from one to the other as they turn round.
					// In Fruit Kebab they turn about it, too (see `swordTwins`).
					const heads = worn.kind === 'swordHat' ? [both[0]] : both
					for (const one of heads) {
						const paint = (x: number, y: number) => {
							paintHat(ctx, image, worn, x, y, {
								lit: !body.lampOff,
								whirring: floating(),
								now,
								longer: swordLonger(one.y),
							})
							if (worn.kind === 'swordHat')
								paintSkewered(
									ctx,
									image,
									body.skewered ?? [],
									x + art.middle,
									y,
									now - (body.skewerAt ?? -999),
								)
						}
						if (!lying) paint(one.x - art.middle, one.y - art.crown)
						else {
							ctx.save()
							ctx.translate(one.x, one.y)
							ctx.rotate(-Math.PI / 2)
							paint(-art.middle, -art.crown)
							ctx.restore()
						}
					}
					return
				}
				onHead(art.middle, art.crown, (x, y) => {
					paintHat(ctx, image, worn, x, y, {
						lit: !body.lampOff,
						whirring: floating(),
						now,
						longer: swordLonger(head?.y ?? 2),
					})
					// Fruit Kebab's sword hat: whatever's skewered on it, slid down
					// its blade to its guard, one on another.
					if (worn.kind === 'swordHat')
						paintSkewered(
							ctx,
							image,
							body.skewered ?? [],
							x + art.middle,
							y,
							now - (body.skewerAt ?? -999),
						)
				})
			}
			// Not once their head's gone under, sinking in a coffin.
			if (sunk < $.height() - 16) paintWorn()
			// Baby Mode's bubble round them; waiting in a Portal, saying so.
			const width = $.width()
			const height = $.height()
			const mirrored = $.xScale() < 0
			const bubble = soap()
			if (bubble)
				paintSoapBubble(ctx, {
					width,
					height,
					...bubble,
					mirrored,
					now: world.ticks(),
				})
			const word = waitWord()
			if (word) {
				ctx.save()
				// In a Round, over their name tag, not on it.
				if (world.round) ctx.translate(0, -OVER_NAME_TAG)
				paintBubble(ctx, word, { width, size: WAITING_SIZE, mirrored })
				ctx.restore()
			}
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $, $currentFrame }) {
			const { body } = racer
			const width = $.width()
			const frames = $.frames?.() ?? []
			setShown(frames[$currentFrame] ?? frames[0])
			setFloating(!!body.floating)
			// Back in their lane, in Red Light, Green Light.
			const shift = world.minigame?.shift?.(racer)
			$.setX(body.x + (shift?.x ?? 0) - width / 2)
			// Up on a corgi's back, riding one; or on their skis.
			// Or down in the ground, buried in Potato Rain.
			$.setY(
				body.feetY +
					(shift?.y ?? 0) -
					$.height() -
					(body.mount > 0 ? saddle : 0) -
					(body.board > 0 ? UNDER_LIFT : 0) +
					buriedDepth(racer),
			)

			if (racer.out === 'scooped') {
				$.setRotation(body.spin * 14)
				$.setState('pause')
				$.setStyle({ 'z-index': SCOOPED_OVER })
				return
			}
			const xScale = body.facing === 1 ? -1 : 1
			const dy = body.feetY - was
			was = body.feetY
			tilt += (Math.max(-12, Math.min(12, dy * 3)) - tilt) * 0.2
			if (body.board > 0) {
				const pose = skiPose(world, body, air)
				air = pose.air
				$.setXScale(xScale * pose.xScale)
				$.setRotation(pose.rotation)
				setSpray(pose.spray)
				setSparks(pose.sparks)
			} else if (body.skate) {
				// On a skateboard, in Skate Jam: turned as it says, about their
				// middle, so put where their feet, on its deck, are on the ramp.
				// Flipping over, turned further, about their middle.
				const { turn, across, over = 0 } = body.skate
				const turned = (turn * Math.PI) / 180
				const half = $.height() / 2 + SKATEBOARD_SADDLE
				$.setXScale(xScale * across)
				$.setRotation(turn + over)
				$.setX(body.x + half * Math.sin(turned) - width / 2)
				$.setY(body.feetY - half * Math.cos(turned) - $.height() / 2)
			} else {
				$.setXScale(xScale)
				$.setRotation(
					body.gliding
						? (sprite.glideLean ?? GLIDING_LEAN) + tilt
						: runnerLean(world, body),
				)
			}
			// Tipped over as a minigame says: off balance on a pogo stick, or fallen off it.
			if (body.tilt !== undefined) $.setRotation(body.tilt)
			// In a minigame's water, stood up, turning over: tipped on over
			// toward lying along, about their middle, lower the further over.
			if (body.lie !== undefined && !body.paddling) {
				$.setRotation(body.lie * 90 * body.facing + (body.tilt ?? 0))
				$.setY(body.feetY - waterMiddle(body.lie) - $.height() / 2)
			}
			// In a cart: turned with it, sat in it, tipped up the secret line
			// and round a coaster's loop. Turned about their middle, so that
			// put where it is turned, their feet on its seat.
			const cart = cartOf(world, body)
			if (cart) {
				const turned = (cart.spin * Math.PI) / 180
				const seat = seatOf(cart.x, cart.feetY, cart.spin)
				const half = $.height() / 2
				$.setRotation(cart.spin)
				$.setX(seat.x + half * Math.sin(turned) - width / 2)
				$.setY(seat.y - half * Math.cos(turned) - half)
			}
			// Sat down, the one sit frame: switching to it from a run frame
			// would otherwise leave the engine on a frame it doesn't have. In
			// the air, legs out in one stride.
			const sitting =
				(body.ducking || sat(body) || (seated && body.carried > 0)) && !!sit
			const isDancing = dancing()
			if (isDancing && dance) {
				// Dancing: upright, facing the way they were, from wherever in
				// it they start, and on through it from there.
				$.setXScale(xScale)
				$.setRotation(0)
				$.setFrame(wasDancing ? undefined : danceStart)
				$.setState('play')
				$.setFrameInterval(dance.interval)
			} else if (standing() && restFrames) {
				// Stood still, at rest: on through it from wherever they were.
				$.setFrame(wasResting ? undefined : restStart)
				$.setState('play')
				$.setFrameInterval(REST_BEAT_MS)
			} else {
				// Stood still: the one stand frame.
				$.setFrame(
					sitting || standing() || (lying() && stand)
						? 0
						: body.grounded && !body.board
							? undefined
							: 1,
				)
				// On ice, running against the slide: legs going, however
				// slow they're going.
				const running = body.icePose === 'run'
				const speed = running
					? Math.max(4, Math.abs(body.vx))
					: Math.abs(body.vx)
				$.setState(
					running ||
						(body.grounded &&
							!body.board &&
							speed > 0.3 &&
							body.icePose !== 'stand')
						? 'play'
						: 'pause',
				)
				$.setFrameInterval(
					strideFrameInterval(Math.max(45, 190 - speed * 22), run.length),
				)
			}
			wasDancing = isDancing
			wasResting = !isDancing && standing() && !!restFrames
			// Soaring off a big jump: level, the pose leans as a ski jumper
			// does, its wings fluttering.
			if (soaring()) {
				$.setRotation(0)
				$.setFrame(undefined)
				$.setState('play')
				$.setFrameInterval(SOAR_FLUTTER_MS)
			}
			if (superdude()) {
				// Flat out in the air, head first the way they face, arms out
				// ahead, belly down, their middle over where their board was.
				$.setXScale(xScale)
				$.setRotation(90 * body.facing)
				$.setX(body.x - $.width() / 2)
				$.setY(body.feetY - SUPERDUDE_UP - $.height() / 2)
				$.setFrame(0)
				$.setState('pause')
			} else if (diving() && dive) {
				// Diving in: stood tall, arms up, turned over head first, and
				// on down head first the faster they fall.
				$.setXScale(xScale)
				$.setRotation(
					(90 + Math.max(0, Math.min(80, body.vy * 9))) * body.facing,
				)
				$.setY(body.feetY - DIVE_MIDDLE - $.height() / 2)
				$.setFrame(0)
				$.setState('pause')
			} else if (swimming() || diving()) {
				// Lying along, head first, in the middle of the water they're in;
				// or diving, nose down. Their run, turned over, if they've no
				// swim of their own.
				const lean = swim ? 0 : 90
				// Pointing the way they're going: nose down diving, up rising.
				const steer = Math.max(
					-STEEPEST_SWIM,
					Math.min(
						STEEPEST_SWIM,
						(Math.atan2(body.vy, Math.max(Math.abs(body.vx), 1.2)) * 180) /
							Math.PI,
					),
				)
				const dive = diving() ? Math.min(70, 20 + body.vy * 6) : 0
				$.setXScale(xScale)
				$.setRotation((lean + steer + dive) * body.facing)
				$.setY(body.feetY - SWIM_TALL / 2 - $.height() / 2)
				if (body.lie !== undefined) {
					// In a minigame's water: turning over from stood up, the rest
					// of the way to lying along; and nose up or down, as it says.
					$.setRotation(
						(lean + (body.lie - 1) * 90) * body.facing + (body.tilt ?? 0),
					)
					$.setY(body.feetY - waterMiddle(body.lie) - $.height() / 2)
				}
				$.setState('pause')
				// Stroke and kick, by the tick, quicker the faster they swim.
				const strokes = Math.abs(body.vx) > 0.5 || diving()
				$.setFrame(
					diving()
						? 0
						: strokes
							? Math.floor(Math.max(0, world.ticks()) / 14) %
								(swim?.frames.length ?? 2)
							: 0,
				)
			}
			const { sea } = world.course
			const haunted = hauntLook(world, racer, now())
			if (haunted.shake) $.setX($.x() + haunted.shake)
			$.setStyle({
				opacity: String(
					(body.stumble > 0 && body.stumble % 8 < 4 ? 0.4 : 1) *
						haunted.opacity,
				),
				filter: haunted.filter,
				// Fallen into the sea: gone under.
				visibility:
					racer.out === 'fallen' && sea && body.feetY > sea.level + 30
						? 'hidden'
						: undefined,
				// Squashed by a furby: half as tall, from their feet.
				...(body.squashed > 0
					? {
							transform: `scale(${xScale}, ${SQUASHED})`,
							'transform-origin': '50% 100%',
						}
					: {}),
			})
			// In a Portal: shrinking, or growing as they're sneezed out, from
			// their feet; or out of sight, waiting their turn the other side.
			const portal = heldLook(world, racer)
			// Waiting in it for everyone else: saying so, and occasionally
			// looking back for them.
			const held = world.portal?.held.get(racer.id)
			if (portal && 'waiting' in portal && held) {
				const t = Math.max(0, now() - held.at)
				setWaitWord(WAITING_WORD + '.'.repeat(Math.floor(t / WAITING_DOT) % 4))
				if (Math.floor(t / WAITING_LOOK) % 2) $.setXScale(1)
			} else setWaitWord(undefined)
			// Baby Mode's bubble: forming round them, or just popped.
			const tick = now()
			// A rescuer's carrying them, not a bubble: see `createRescue`.
			if (body.bubble && !body.bubble.rescue) {
				bubbledAt ??= tick
				poppedAt = undefined
				setSoap({ grow: Math.min(1, (tick - bubbledAt) / SOAP_FORM) })
			} else {
				if (bubbledAt !== undefined) poppedAt = tick
				bubbledAt = undefined
				const since =
					poppedAt === undefined ? Number.POSITIVE_INFINITY : tick - poppedAt
				setSoap(since < SOAP_POP ? { pop: since / SOAP_POP } : undefined)
			}
			if (portal?.hidden) $.setStyle({ visibility: 'hidden' })
			else if (portal && portal.scale !== 1) {
				$.setX(portal.x - width / 2)
				$.setY(portal.feetY - $.height())
				$.setState('pause')
				$.setStyle({
					transform: `scale(${xScale * portal.scale}, ${portal.scale})`,
					'transform-origin': '50% 100%',
				})
			}
			// Fruit Kebab's two-headed runners, the Miner Twins: turned round
			// about their one sword, not about their middle, quickly, through
			// side on, so the sword stays put over where fruit's caught (their
			// `x`: see `swordPoint`) and they swing round under it.
			// In Jughead, the same about their jug, on the head it's found on
			// (see `jugFootOf`).
			if (swordTwins() || jugTwins()) {
				const facing = $.xScale()
				turnedTo = approach(turnedTo ?? facing, facing, TWIN_TURN_STEP)
				$.setXScale(turnedTo)
				const pivot = swordTwins()
					? headTops(frames[0] ?? shown() ?? '', width, $.height())?.[0]
					: headTop(frames[0] ?? shown() ?? '', width, $.height())
				if (pivot)
					$.setX(
						body.x +
							(shift?.x ?? 0) -
							width / 2 -
							(pivot.x - width / 2) * turnedTo,
					)
			} else turnedTo = undefined
			// Where their head is, as they're drawn: for a hat knocked off it
			// to fly off from.
			const height = $.height()
			const frame = shown()
			const head = frame
				? scaledHead(headTop, frame, width, height, body.scale ?? 1)
				: undefined
			const across = ((head?.x ?? width / 2) - width / 2) * $.xScale()
			const down = (head?.y ?? 0) - height / 2
			const turned = ($.rotation() * Math.PI) / 180
			const drawn = {
				x:
					$.x() +
					width / 2 +
					across * Math.cos(turned) -
					down * Math.sin(turned),
				y:
					$.y() +
					height / 2 +
					across * Math.sin(turned) +
					down * Math.cos(turned),
			}
			headAt.set(body, drawn)
			headFromFeet.set(body, {
				x: drawn.x - body.x,
				y: drawn.y - body.feetY,
			})
		},
	})
}

/** Where each racer's head was last drawn, in the world: see `createPlayer`. */
const headAt = new WeakMap<Body, { x: number; y: number }>()

/**
 * Where a flyer carrying someone has its feet, under it, if it's hanging
 * on to them: on the top of their head, as it was last drawn, found from
 * their picture, so it's on everyone's head whatever their picture's like.
 * Kept as how far their head is from their feet, and put by where they are
 * now, so it doesn't lag a frame behind them, flying along.
 */
function carriedBy(world: World, goose: Flyer) {
	if (goose.state !== 'carrying' || goose.rider === undefined) return undefined
	const look = flyerLook(world.course)
	if (look.seat) return undefined
	const body = world.racers.find((r) => r.id === goose.rider)?.body
	const head = body && headFromFeet.get(body)
	if (!body || !head) return undefined
	return { x: body.x + head.x, feetY: body.feetY + head.y + look.grip }
}
/** How far from their feet each racer's head was last drawn. */
const headFromFeet = new WeakMap<Body, { x: number; y: number }>()
/**
 * How far from `body`'s feet the top of their head was last drawn, its
 * middle, as they bob through their run: for something sat on it, a jug
 * (see `draw/jughead`), to sit on it. Undefined till they've been drawn.
 */
export const headFromFeetOf = (body: Body) => headFromFeet.get(body)

/** When each racer was first seen in a haunted house's monster's clutches, on this screen. */
const caughtSince = new WeakMap<Body, number>()
/** A ghost, as drawn: as white as they'll go, and see-through. */
const GHOST_FILTER = 'grayscale(1) brightness(2.6)'
const GHOST_OPACITY = 0.6
/** How long before they're gone that someone in the monster's clutches starts fading away. */
const CAUGHT_FADE = 30

/**
 * How someone looks, by what a haunted house has done to them (see
 * `haunted.ts`), going by where they are, so a Remote Player's screen
 * draws the same: in its monster's clutches, shaking, and fading away as
 * it finishes them; a ghost, whiter and see-through, and fading in as
 * they come up out of the grave.
 */
function hauntLook(world: World, racer: Racer, now: number) {
	const { body } = racer
	if (!racer.out && inClutches(world, body)) {
		const since = now - (caughtSince.get(body) ?? now)
		if (!caughtSince.has(body)) caughtSince.set(body, now)
		const left = CAUGHT_TICKS - since
		return {
			shake: since % 6 < 3 ? -2 : 2,
			opacity: Math.max(0, Math.min(1, left / CAUGHT_FADE)),
			filter: undefined,
		}
	}
	caughtSince.delete(body)
	if (!body.ghost) return { shake: 0, opacity: 1, filter: undefined }
	const rising = risingFromGrave(world, body)
	return {
		shake: 0,
		opacity: GHOST_OPACITY * (rising ?? 1),
		filter: GHOST_FILTER,
	}
}

/** How far over a glider's rider is turned, lying along under it, head first: unless their sprite says otherwise. */
const GLIDING_LEAN = 80

/** Tucked, faster than this, snow sprays off the back of them. */
const TUCK_SPRAY_SPEED = 3
/** Faster than this on skis, snow sprays off the back of them. */
const SPRAY_SPEED = 7
/** How far over someone wiped out lies, in a heap in the snow. */
const WIPEOUT_LEAN = 84

/**
 * How someone on skis or a snowboard is drawn, from how they're going:
 * along the snow under them, its slope; in the air, pitched with how
 * they're flying, smoothed from `air` as it was, and turned round in a
 * trick, flipped over or spun about (`xScale` through 0 and back);
 * wiped out, lying in the snow. Snow sprays off the back at speed, and
 * sparks off a rail.
 */
function skiPose(
	world: World,
	b: Pick<
		Body,
		| 'x'
		| 'vx'
		| 'vy'
		| 'grounded'
		| 'grind'
		| 'trick'
		| 'turn'
		| 'wipeout'
		| 'ducking'
	>,
	air: number,
) {
	// On a rail, grinding it; not along a roof.
	const grinding =
		b.grind !== undefined && world.course.rails?.[b.grind]?.look !== 'roof'
	const slope = (Math.atan(tiltAt(world.terrain, b.x)) * 180) / Math.PI
	const flying = Math.max(
		-30,
		Math.min(
			40,
			(Math.atan2(b.vy, Math.max(2, Math.abs(b.vx))) * 180) / Math.PI,
		),
	)
	const pitch = b.grounded ? slope : flying
	const smoothed = air + (pitch - air) * (b.grounded ? 0.5 : 0.15)
	const spinning = b.trick === 'spin'
	const turn = b.turn * (Math.PI / 180)
	const along = Math.cos(turn)
	return {
		air: smoothed,
		rotation:
			b.wipeout > 0
				? WIPEOUT_LEAN
				: smoothed +
					(b.trick === 'backflip' || b.trick === 'frontflip' ? b.turn : 0) +
					(b.trick === 'grab' ? -18 : 0),
		// Spun round: narrower, and through 0 to the other way, and back.
		xScale: spinning
			? Math.sign(along || 1) * Math.max(0.15, Math.abs(along))
			: 1,
		spray:
			b.grounded &&
			!grinding &&
			b.wipeout === 0 &&
			// Tucked down, sooner: snow flying off them, to see it.
			Math.abs(b.vx) > (b.ducking ? TUCK_SPRAY_SPEED : SPRAY_SPEED),
		sparks: b.grounded && grinding,
	}
}

/**
 * How someone stands on their `board`, in their own pose for it, if they've
 * one: their ski stance on skis, their snowboard stance on a snowboard.
 */
const stanceOf = (sprite: Playable['sprite'], board: number | undefined) =>
	board
		? boardOf(board).kind === 'skis'
			? sprite.ski
			: sprite.snowboard
		: undefined

/** Curled up in a trick, in the air: grabbing their board, or rolling forward. */
const curled = (b: { trick?: TrickKind }) =>
	b.trick === 'grab' || b.trick === 'frontflip'

/** Slower than this, on their feet, someone's stood still, not running. */
const STILL_SPEED = 0.3

/**
 * How far a runner leans with the hill, in degrees, running up or down it:
 * upright stood still, on a Platform, which is flat, and in the air.
 */
function runnerLean(world: World, body: Body) {
	return body.grounded &&
		body.on === undefined &&
		!body.bed &&
		Math.abs(body.vx) >= STILL_SPEED
		? leanOn(world, body.x)
		: 0
}

/** The most a runner leans with a hill: up a mountain, into it, not over with it. */
const MOST_LEAN = 16

/** How far someone running up or down the hill at `x` leans with it, in degrees. */
const leanOn = (world: World, x: number) =>
	Math.max(
		-MOST_LEAN,
		Math.min(MOST_LEAN, (Math.atan(tiltAt(world.terrain, x)) * 180) / Math.PI),
	)

/**
 * Someone in the pack, drawn the way the runner is, and kept on the scene for
 * as long as they're in the pack (see `createPack`).
 */
function createPacer(world: World, p: Pacer) {
	const { sprite } = p
	const runSize = {
		width: sprite.width * RUNNER_SCALE,
		height: sprite.height * RUNNER_SCALE,
	}
	const sit = sprite.sit
	const stand = sprite.stand
	/** Stood still: their rest, a beat a frame, if they've one, from anywhere in it. */
	const restFrames = sprite.rest && restBeatFrames(sprite.rest)
	const restSize = restSizeOf(sprite)
	const restStart = Math.floor(Math.random() * (restFrames?.length ?? 1))
	let wasResting = false
	const skiTuck = sprite.skiTuck
	const skiStance = sprite.ski
	/**
	 * Curled up on skis, in a trick: in their ski tuck, poles under their
	 * arms, if they've one. `p` isn't a signal: reading the tick keeps this
	 * up to date.
	 */
	const tucked = () =>
		world.ticks() >= 0 &&
		!!skiTuck &&
		!!p.board &&
		boardOf(p.board).kind === 'skis' &&
		curled(p)
	/** Stood up on skis, not a snowboard, in their ski pose, if they've one: poles in hand. */
	const onSkis = () =>
		world.ticks() >= 0 && !!stanceOf(sprite, p.board) && !tucked()
	/** Ducked down, going through a Tunnel or under a branch, or curled up in a trick. `p` isn't a signal: reading the tick keeps this up to date. */
	const ducked = () =>
		world.ticks() >= 0 &&
		!!sit &&
		((p.grounded && (!!p.ducking || inTunnel(world, p.x, p.feetY))) ||
			(!!p.board && curled(p)) ||
			// Sat on a condor's back, carried down off a Leap.
			!!p.condorFrom)
	/** Stood still, on the start line or stopped. */
	const standing = () =>
		world.ticks() >= 0 &&
		!!stand &&
		!ducked() &&
		p.grounded &&
		!p.scooped &&
		Math.abs(p.vx) < STILL_SPEED
	/** Under the sea, swimming, as a Player does: worked out from where they are. */
	const swim = sprite.swim
	const swimming = () =>
		world.ticks() >= 0 &&
		!p.scooped &&
		!p.grounded &&
		underwater(world, p.x, p.feetY)
	const size = () =>
		swimming() && swim
			? {
					width: swim.width * RUNNER_SCALE,
					height: swim.height * RUNNER_SCALE,
				}
			: tucked()
				? poseSize(skiTuck, sprite)
				: ducked()
					? poseSize(sit, sprite)
					: onSkis()
						? poseSize(stanceOf(sprite, p.board), sprite)
						: standing() && restSize
							? restSize
							: runSize
	/** On a glider, lying along under it, as a racer does; or stood up on skis. */
	const lying = () => world.ticks() >= 0 && (!!p.gliding || !!p.board)
	let was = p.feetY
	let tilt = 0
	/** On skis, which, and how they're pitched in the air; snow spraying, sparks flying. */
	const board = createMemo(() => (world.ticks() >= 0 ? (p.board ?? 0) : 0))
	let air = 0
	const [spray, setSpray] = createSignal(false)
	const [sparks, setSparks] = createSignal(false)
	/** How long snow's been spraying off their board, and sparks flying, as it's painted. */
	const sprayFor = goingFor()
	const sparksFor = goingFor()
	const { sea } = world.course
	return createController({
		frames: [
			...sprite.run,
			...(sit ? [sit] : []),
			...(stand ? [stand] : []),
			...(skiTuck ? [skiTuck] : []),
			...(skiStance ? [skiStance] : []),
			...(sprite.snowboard ? [sprite.snowboard] : []),
			...(sprite.rest?.frames ?? []),
			...(swim?.frames ?? []),
		],
		randomStartFrame: true,
		init: () => ({
			id: `pacer-${p.id}`,
			type: 'pacer',
			...createObjectSignal(p.x - runSize.width / 2, 'x'),
			...createObjectSignal(p.feetY - runSize.height, 'y'),
			width: () => size().width,
			height: () => size().height,
			frames: () =>
				swimming() && swim
					? swim.frames
					: tucked() && skiTuck
						? [skiTuck]
						: ducked() && sit
							? [sit]
							: onSkis()
								? [stanceOf(sprite, p.board) ?? stand ?? sprite.run[0]]
								: standing() && restFrames
									? restFrames
									: (standing() || lying()) && stand
										? [stand]
										: sprite.run,
			...createObjectSignal(undefined as number | undefined, 'frame'),
			// Facing right, the way they're running.
			...createObjectSignal(0, 'rotation'),
			...createObjectSignal(150, 'frameInterval'),
			...createObjectSignal('pause' as 'play' | 'pause', 'state'),
			...createObjectSignal({} as JSX.CSSProperties, 'style'),
			...createObjectSignal(-1, 'xScale'),
		}),
		// Their skis or snowboard, under their feet.
		draw({ ctx, drawDefault, image, $, $currentFrame }) {
			// Lit up by lightning, in a storm: seen through to their bones.
			if (xrayed(world) && !p.scooped) {
				const frames = $.frames?.() ?? []
				paintXray(ctx, image, {
					frame: frames[$currentFrame] ?? frames[0],
					width: $.width(),
					height: $.height(),
					running: p.grounded && Math.abs(p.vx) >= STILL_SPEED,
					sitting: ducked(),
					now: world.ticks(),
				})
				return
			}
			drawDefault()
			const on = board()
			const now = world.ticks()
			const spraying = sprayFor(!!on && spray(), now)
			const sparking = sparksFor(!!on && sparks(), now)
			if (on)
				paintBoardUnder(ctx, image, {
					board: on,
					width: $.width(),
					height: $.height(),
					spray: spraying,
					sparks: sparking,
				})
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			$.setX(p.x - $.width() / 2)
			$.setY(p.feetY - $.height() - (p.board ? UNDER_LIFT : 0))
			if (p.scooped) {
				$.setRotation(p.spin * 14)
				$.setState('pause')
				$.setStyle({
					'z-index': SCOOPED_OVER,
				})
				return
			}
			if (p.board) {
				const pose = skiPose(
					world,
					{
						x: p.x,
						vx: p.vx,
						vy: p.vy,
						grounded: p.grounded,
						grind: p.grind,
						trick: p.trick,
						turn: p.turn ?? 0,
						wipeout: 0,
						ducking: false,
					},
					air,
				)
				air = pose.air
				$.setXScale(-pose.xScale)
				$.setRotation(pose.rotation)
				setSpray(pose.spray)
				setSparks(pose.sparks)
				$.setFrame(ducked() || (lying() && stand) ? 0 : 1)
				$.setState('pause')
				$.setStyle({
					opacity: p.dazed > 0 && p.dazed % 8 < 4 ? '0.4' : '1',
				})
				return
			}
			$.setXScale(-1)
			// Under the sea: lying along, head first, stroke and kick; their
			// run turned over, if they've no swim.
			if (swimming()) {
				$.setRotation(swim ? 0 : 90)
				$.setY(p.feetY - SWIM_TALL / 2 - $.height() / 2)
				$.setFrame(
					Math.floor((Math.max(0, world.ticks()) + p.id * 5) / 16) %
						(swim?.frames.length ?? 2),
				)
				$.setState('pause')
				$.setStyle({})
				return
			}
			// On a shrink ray's plate: stood still, shrinking down to
			// nothing from their feet, as a Player does.
			if (p.shrink !== undefined) {
				const s = pacerShrunk(p.shrink)
				$.setRotation(0)
				$.setFrame(stand ? 0 : undefined)
				$.setState('pause')
				$.setStyle({
					transform: `scale(${-s}, ${s})`,
					'transform-origin': '50% 100%',
				})
				return
			}
			// Leaning with the hill, running; upright, stood still; lying
			// along under a glider, tipped as it climbs and dives.
			const dy = p.feetY - was
			was = p.feetY
			tilt += (Math.max(-12, Math.min(12, dy * 3)) - tilt) * 0.2
			$.setRotation(
				p.gliding
					? (sprite.glideLean ?? GLIDING_LEAN) + tilt
					: p.grounded && !standing()
						? leanOn(world, p.x)
						: 0,
			)
			// Ducked through a Tunnel: the one sit frame. Stood still: their
			// rest, if they've one, or the one stand frame.
			const down = ducked()
			const resting = !down && standing() && !!restFrames
			if (resting) {
				$.setFrame(wasResting ? undefined : restStart)
				$.setState('play')
				$.setFrameInterval(REST_BEAT_MS)
			} else {
				$.setFrame(
					down || standing() || (lying() && stand)
						? 0
						: p.grounded
							? undefined
							: 1,
				)
				const speed = Math.abs(p.vx)
				$.setState(p.grounded && !down && speed > 0.3 ? 'play' : 'pause')
				$.setFrameInterval(
					strideFrameInterval(
						Math.max(45, 190 - speed * 22),
						sprite.run.length,
					),
				)
			}
			wasResting = resting
			// Flashing while they're dazed, and can't be bounced on again.
			$.setStyle({
				opacity: p.dazed > 0 && p.dazed % 8 < 4 ? '0.4' : '1',
				// Off the cliff into the sea: gone under.
				visibility:
					sea && !p.scooped && p.feetY > sea.level + 30 ? 'hidden' : undefined,
			})
		},
	})
}

/**
 * The pack, on the scene: whoever's on the start line to begin with, and
 * then everyone joining and leaving it, added and taken away as they do.
 */
export function createPack(world: World) {
	const shown = new Set(world.pack.map((p) => p.id))
	const keeper = createController({
		init: () => ({
			id: 'pack',
			type: 'game',
			x: () => 0,
			y: () => 0,
			width: () => 0,
			height: () => 0,
		}),
		onEnterFrame({ $scene }) {
			for (const p of world.pack) {
				if (shown.has(p.id)) continue
				shown.add(p.id)
				$scene.addController(createPacer(world, p))
			}
			for (const id of shown) {
				if (world.pack.some((p) => p.id === id)) continue
				shown.delete(id)
				$scene.removeController(`pacer-${id}`)
			}
		},
	})
	return [keeper, ...world.pack.map((p) => createPacer(world, p))]
}

/** How many ticks of a flyer's frames are asked for up front: every one of them, a dragon's ripple and a condor's beat included. */
const FLYER_WARM_TICKS = 200

/** A goose flying over, kept on the scene for as long as it's about (see `createFlyers`). */
function createFlyer(world: World, goose: Flyer) {
	const {
		width: FLYING_GOOSE_WIDTH,
		height: FLYING_GOOSE_HEIGHT,
		picture,
		mirrored: turned,
	} = flyerLook(world.course)
	let warmed = false
	/** The frame it last showed. */
	let shown: string | undefined
	return createController({
		init: () => ({
			id: `flyer-${goose.id}`,
			type: 'flyer',
			...createObjectSignal(goose.x - FLYING_GOOSE_WIDTH / 2, 'x'),
			...createObjectSignal(goose.feetY - FLYING_GOOSE_HEIGHT, 'y'),
			width: () => FLYING_GOOSE_WIDTH,
			height: () => FLYING_GOOSE_HEIGHT,
		}),
		draw({ ctx, image }) {
			// Every frame it has, asked for at once, the first time it's seen:
			// a picture's only drawn once it's loaded, so one at a time, the
			// first dragon would flicker, a frame missing for each new one.
			if (!warmed) {
				warmed = true
				for (let now = 0; now < FLYER_WARM_TICKS; now++)
					for (const carrying of [false, true]) image(picture(now, carrying))
			}
			const wanted = picture(
				world.ticks() + goose.id * 3,
				goose.state === 'carrying',
			)
			// And any not in yet, the last one it showed held in its place.
			const src = image(wanted) ? wanted : shown
			if (!src) return
			shown = src
			const paint = () =>
				paintPicture(
					ctx,
					image,
					src,
					0,
					0,
					FLYING_GOOSE_WIDTH,
					FLYING_GOOSE_HEIGHT,
				)
			if (turned) mirrored(ctx, FLYING_GOOSE_WIDTH, paint)
			else paint()
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			const at = carriedBy(world, goose) ?? goose
			$.setX(at.x - FLYING_GOOSE_WIDTH / 2)
			$.setY(at.feetY - FLYING_GOOSE_HEIGHT)
		},
	})
}

/** Geese flying over, added to the scene as they come and taken away once they've gone. */
export function createFlyers(world: World) {
	const shown = new Set<number>()
	return createController({
		init: () => ({
			id: 'flyers',
			type: 'game',
			x: () => 0,
			y: () => 0,
			width: () => 0,
			height: () => 0,
		}),
		onEnterFrame({ $scene }) {
			for (const goose of world.flyers) {
				if (shown.has(goose.id)) continue
				shown.add(goose.id)
				$scene.addController(createFlyer(world, goose))
			}
			for (const id of shown) {
				if (world.flyers.some((goose) => goose.id === id)) continue
				shown.delete(id)
				$scene.removeController(`flyer-${id}`)
			}
		},
	})
}

/**
 * Splashes, as anyone goes into the water: off the cliff with no glider,
 * crashed into the sea on one, diving in to swim, or into a River, missing
 * its crocodiles; the pack, the egg and the hatchling, too. Seen from
 * where they are, so the same on every screen; each added as it happens,
 * and gone once it's over.
 */
export function createSplashes(world: World) {
	if (!hasWater(world)) return []
	const watch = splashWatch(world)
	const live: { id: string; at: number }[] = []
	let next = 0
	return [
		createController({
			init: () => ({
				id: 'splashes',
				type: 'game',
				x: () => 0,
				y: () => 0,
				width: () => 0,
				height: () => 0,
			}),
			onEnterFrame({ $scene }) {
				const now = world.ticks()
				/** Into the water, this tick, at `x`, not flying over it. */
				const into = (
					key: string,
					x: number,
					feetY: number,
					flying: boolean,
				) => {
					const level = watch(key, x, feetY, flying)
					if (level === undefined) return
					const id = `splash-${next++}`
					live.push({ id, at: now })
					$scene.addController(createSplash(world, id, x, now, level))
				}
				for (const r of world.racers)
					into(
						r.id,
						r.body.x,
						r.body.feetY,
						r.body.gliding || r.out === 'scooped',
					)
				for (const o of otherSplashers(world))
					into(o.key, o.x, o.feetY, o.flying)
				while (live.length && now - live[0].at > SPLASH_TICKS) {
					const done = live.shift()
					if (done) $scene.removeController(done.id)
				}
			},
		}),
	]
}

function createSplash(
	world: World,
	id: string,
	x: number,
	at: number,
	surface: number,
) {
	return createController({
		init: () => ({
			id,
			type: 'flyer',
			x: () => x - SPLASH_WIDTH / 2,
			y: () => surface + 6 - SPLASH_UP,
			width: () => SPLASH_WIDTH,
			height: () => SPLASH_HEIGHT,
		}),
		draw: ({ ctx }) => paintSplash(ctx, world.ticks() - at),
		drawReach: SPLASH_REACH,
	})
}

/** How near anyone gets to a Giant Furby's mouth before it opens wide. */
const GIANT_OPENS = 520
/** How often it blinks, and for how long. */
const GIANT_BLINKS = 230
const GIANT_BLINK = 9

/**
 * A Giant Furby's face, on the front of its head: its beak swung open as
 * anyone, or the bus, comes near its mouth, and shut again once they've
 * all gone through; its eye on whoever's nearest coming, blinking occasionally.
 * All from where everyone is, so the same on every screen.
 */
export function createGiantFurby(world: World) {
	const giant = world.course.giantFurby
	if (!giant) return []
	const ground = world.terrain.groundY(giant.x)
	const [open, setOpen] = createSignal(0)
	const [blink, setBlink] = createSignal(false)
	const [look, setLook] = createSignal({ x: -1, y: 0 })
	let said = false
	return [
		createController({
			init: () => ({
				id: 'giant-furby',
				// Behind everyone going in at its mouth.
				type: 'scenery',
				x: () => giant.x - FACE_FRONT,
				y: () => Math.round(ground - FACE_HEIGHT),
				width: () => FACE_WIDTH,
				height: () => FACE_HEIGHT,
			}),
			draw: ({ ctx }) =>
				paintGiantFurbyFace(ctx, {
					open: open(),
					blink: blink(),
					look: look(),
				}),
			onEnterFrame() {
				const now = Math.max(0, world.ticks())
				const coming = [
					...world.racers.filter((r) => !r.out).map((r) => r.body),
					...world.pack.filter((p) => !p.scooped),
				]
				const near =
					world.bus.frontX > giant.x - GIANT_OPENS &&
					world.bus.frontX < giant.to
				const anyone = coming.some(
					(b) => b.x > giant.x - GIANT_OPENS && b.x < giant.to,
				)
				const target = near || anyone ? 1 : 0
				const next = open() + (target - open()) * 0.12
				if (Math.abs(next - open()) > 0.001) setOpen(next)
				// Heard, opening up, the first time.
				if (!said && next > 0.5 && world.ticks() >= 0) {
					said = true
					play('furby')
				}
				setBlink(now % GIANT_BLINKS < GIANT_BLINK)
				// On whoever's nearest, coming.
				const watched = world.racers
					.filter((r) => !r.out && r.body.x < giant.x)
					.sort((a, b) => b.body.x - a.body.x)[0]?.body
				const dx = watched ? watched.x - giant.x : -400
				const dy = watched ? watched.feetY - (ground - 285) : 0
				setLook({
					x: Math.max(-1, Math.min(0.3, dx / 400)),
					y: Math.max(-0.6, Math.min(1, dy / 260)),
				})
			},
		}),
	]
}

/** The course's corgis, if it has any. */
export function createCorgis(world: World) {
	if (world.course.ride === 'glider')
		return world.corgis.map((c) => createGlider(world, c))
	if (world.course.ride === 'skis')
		return world.corgis.map((c) => createStoodBoard(world, c))
	return world.corgis.map((c) => createCorgi(world, c))
}

/**
 * A glider: parked on the cliff top, nose down; flying, over whoever's
 * hanging on under it, nose up climbing and down diving; or come down with
 * no one on it, off and away.
 */
function createGlider(world: World, c: Corgi) {
	const ride = rideLook(world.course)
	const { width, height } = ride
	/** Where it was last tick, for which way it's going, and how far it's tipped. */
	let was = c.feetY
	let tilt = 0
	/** Fish Beard's: on a Remote Player's screen, known once the Host says. */
	const [rare, setRare] = createSignal(!!c.rare)
	return createController({
		init: () => ({
			id: `corgi-${c.id}`,
			// In front of its rider, hanging on to its bar.
			type: 'flyer',
			...createObjectSignal(c.x - width / 2, 'x'),
			...createObjectSignal(c.feetY - height, 'y'),
			width: () => width,
			height: () => height,
			...createObjectSignal(0, 'rotation'),
		}),
		draw({ ctx, image }) {
			// Fish Beard's pirate glider, once he's thrown someone up on it.
			const look = (rare() && ride.rare) || ride
			paintPicture(
				ctx,
				image,
				look.picture('sit'),
				0,
				0,
				width,
				height,
				look.shadow,
			)
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			$.setX(c.x - width / 2)
			$.setY(c.feetY - height)
			setRare(!!c.rare)
			if (c.state === 'scooped') {
				$.setRotation(c.spin * 14)
				return
			}
			const dy = c.feetY - was
			was = c.feetY
			tilt += (Math.max(-12, Math.min(12, dy * 3)) - tilt) * 0.2
			$.setRotation(c.state === 'waiting' ? 6 : tilt)
		},
	})
}

/**
 * A pair of skis, or a snowboard, stood up in the snow at the top: gone
 * once someone's taken them, onto their feet; flying, scooped.
 */
function createStoodBoard(world: World, c: Corgi) {
	return createController({
		init: () => ({
			id: `corgi-${c.id}`,
			type: 'corgi',
			...createObjectSignal(c.x - STOOD_WIDTH / 2, 'x'),
			...createObjectSignal(c.feetY - STOOD_HEIGHT + 4, 'y'),
			width: () => STOOD_WIDTH,
			height: () => STOOD_HEIGHT,
			...createObjectSignal(0, 'rotation'),
			...createObjectSignal({} as JSX.CSSProperties, 'style'),
		}),
		draw({ ctx, image }) {
			paintPicture(
				ctx,
				image,
				stoodBoardPicture(c.id + 1),
				0,
				0,
				STOOD_WIDTH,
				STOOD_HEIGHT,
			)
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			$.setX(c.x - STOOD_WIDTH / 2)
			$.setY(c.feetY - STOOD_HEIGHT + 4)
			$.setRotation(c.state === 'scooped' ? c.spin * 14 : 0)
			$.setStyle({
				visibility: c.state === 'ridden' ? 'hidden' : 'visible',
				'z-index': c.state === 'scooped' ? SCOOPED_OVER : undefined,
			})
		},
	})
}

function createCorgi(world: World, c: Corgi) {
	const ride = rideLook(world.course)
	const { width: CORGI_WIDTH, height: CORGI_HEIGHT, call } = ride
	const { rare: rarer } = rideLook(world.course)
	const [pose, setPose] = createSignal<CorgiPose>('sit')
	const [facing, setFacing] = createSignal<1 | -1>(c.facing)
	const [barking, setBarking] = createSignal(false)
	/** The rarer one: on a Remote Player's screen, known once the Host says. */
	const [rare, setRare] = createSignal(!!c.rare)
	/** Its trick, in the air under its rider, if it does one: how far through it it is. */
	const [trickFrame, setTrickFrame] = createSignal<string>()
	/** When it left the ground under them, if it's off it. */
	let leftAt: number | undefined
	/** Worn out and left sat on the track, not still coming down off its rider. */
	const [spent, setSpent] = createSignal(false)
	/** Where its feet were last tick: dropping to the ground, it's not yet spent. */
	let was = c.feetY
	return createController({
		init: () => ({
			id: `corgi-${c.id}`,
			type: 'corgi',
			...createObjectSignal(c.x - CORGI_WIDTH / 2, 'x'),
			...createObjectSignal(c.feetY - CORGI_HEIGHT, 'y'),
			width: () => CORGI_WIDTH,
			height: () => CORGI_HEIGHT,
			// The art faces right.
			xScale: facing,
			...createObjectSignal(0, 'rotation'),
		}),
		// Barking, in a bubble over it.
		// Panting, when it's spent: puffs off its face, past its front.
		drawReach: (() => {
			const said = bubbleReach(CORGI_WIDTH, 16, call.length)
			return { ...said, right: Math.max(said.right, 16) }
		})(),
		draw({ ctx, image }) {
			const look = (rare() && rarer) || ride
			const spentLook = spent() ? ride.spent : undefined
			if (spentLook)
				paintSpent(
					ctx,
					image,
					look.picture('sit'),
					0,
					0,
					CORGI_WIDTH,
					CORGI_HEIGHT,
					spentLook,
					look.shadow,
				)
			else
				paintPicture(
					ctx,
					image,
					trickFrame() ?? look.picture(pose()),
					0,
					0,
					CORGI_WIDTH,
					CORGI_HEIGHT,
					look.shadow,
				)
			if (spentLook) paintPanting(ctx, spentLook, world.ticks())
			if (barking())
				paintBubble(ctx, call, {
					width: CORGI_WIDTH,
					size: 16,
					mirrored: facing() === -1,
				})
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			$.setX(c.x - CORGI_WIDTH / 2)
			$.setY(c.feetY - CORGI_HEIGHT)
			setFacing(c.facing)
			setRare(!!c.rare)
			// Barking on and off, rather than one long bark.
			setBarking(c.barking && world.ticks() % 50 < 30)
			/** Up off the ground: leaping, with someone on its back, or coming down after. */
			const floor =
				c.state === 'waiting'
					? world.terrain.groundY(c.x) - (c.up ?? 0)
					: floorUnder(world, c.x, c.feetY)
			const dropping = c.feetY - was > 2
			was = c.feetY
			// Spent once it's down: on the ground or a Platform, it doesn't look
			// up off it (a bridge sags under it, so go by it moving, not where).
			setSpent(c.state === 'tired' && !dropping)
			const airborne = c.state === 'tired' ? dropping : c.feetY < floor - 2
			// Jumped on, ridden: its trick, from leaving the ground, the last
			// frame held till it's down.
			const { trick } = ride
			if (trick && c.state === 'ridden' && airborne) {
				leftAt ??= world.ticks()
				const step = Math.floor((world.ticks() - leftAt) / trick.ticks)
				setTrickFrame(trick.frames[Math.min(step, trick.frames.length - 1)])
			} else {
				leftAt = undefined
				setTrickFrame(undefined)
			}
			setPose(
				c.state === 'scooped' || airborne
					? 'leap'
					: c.state === 'ridden' && !ride.rolls
						? // Galloping.
							Math.floor(world.ticks() / 6) % 2
							? 'leap'
							: 'crouch'
						: 'sit',
			)
			$.setRotation(
				c.state === 'scooped'
					? c.spin * 14
					: airborne
						? 0
						: (Math.atan(tiltAt(world.terrain, c.x)) * 180) / Math.PI,
			)
		},
	})
}

/**
 * The rails, boxes and logs down The Slopes, to grind along: each along the
 * snow at its height, following it down, its legs into the snow.
 */
export function createRails(world: World) {
	const { groundY } = world.terrain
	// Roofs are drawn as what they're the roof of: see `createHut`.
	return (world.course.rails ?? []).flatMap((rail, i) => {
		if (rail.look === 'roof') return []
		const xs: number[] = []
		for (let x = rail.from; x < rail.to; x += 8) xs.push(x)
		xs.push(rail.to)
		const top = Math.min(...xs.map((x) => groundY(x) - rail.height)) - 4
		const bottom = Math.max(...xs.map((x) => groundY(x))) + 8
		const left = rail.from - 4
		const tops = xs.map((x): [number, number] => [
			x - left,
			groundY(x) - rail.height - top,
		])
		const feet = xs.map((x): [number, number] => [x - left, groundY(x) - top])
		const width = rail.to - rail.from + 8
		const height = bottom - top
		const paint = railPainter({ rail, width, tops, feet })
		return createController({
			draw: ({ ctx }) => paint(ctx),
			init: () => ({
				id: `rail-${i}`,
				type: 'platform',
				x: () => left,
				y: () => top,
				width: () => width,
				height: () => height,
			}),
		})
	})
}

/**
 * The hut the course runs through, if it has one: its inside behind
 * whoever's in it, its front over them, lifted away while someone racing's
 * inside, under its roof, to see them in there (see `Hut`).
 */
export function createHut(world: World) {
	const hut = world.course.hut
	if (!hut) return []
	const width = hut.to - hut.from
	const height = hut.above + hut.height + PATH_FRONT
	const top = world.terrain.groundY(hut.from) - hut.height - hut.above
	/** Whether someone racing's inside it, in under its roof: not up on it. */
	const inside = () =>
		world.racers.some(
			({ body, out }) =>
				!out &&
				body.x > hut.from &&
				body.x < hut.to &&
				body.feetY > world.terrain.groundY(body.x) - hut.height + 2,
		)
	/** How far its front's shown, faded a tick at a time. */
	const [shown, setShown] = createSignal(1)
	const fade = TICK_MS / 250
	const part = (id: string, type: string, src: string, front: boolean) =>
		createController({
			draw: ({ ctx, image }) => {
				const picture = image(src)
				if (picture) ctx.drawImage(picture.image, 0, 0, width, height)
			},
			onEnterFrame: front
				? () => {
						const to = world.ticks() >= 0 && inside() ? 0 : 1
						const now = shown()
						if (now !== to)
							setShown(
								to > now ? Math.min(to, now + fade) : Math.max(to, now - fade),
							)
					}
				: undefined,
			init: () => ({
				id,
				type,
				x: () => hut.from,
				y: () => top,
				width: () => width,
				height: () => height,
				// Its front, lifted away while someone's inside.
				style: front ? () => ({ opacity: shown() }) : undefined,
			}),
		})
	return [
		part('hut-back', 'platform', hut.back, false),
		part('hut-front', 'foreground', hut.front, true),
	]
}

/** The course's furbies, if it has any. */
export function createFurbies(world: World) {
	return world.furbies.map((f) => createFurby(world, f))
}

function createFurby(world: World, f: Furby) {
	const [squash, setSquash] = createSignal(0)
	const [facing, setFacing] = createSignal<1 | -1>(f.facing)
	return createController({
		init: () => ({
			id: `furby-${f.id}`,
			type: 'furby',
			...createObjectSignal(f.x - FURBY_WIDTH / 2, 'x'),
			...createObjectSignal(f.feetY - FURBY_HEIGHT, 'y'),
			width: () => FURBY_WIDTH,
			height: () => FURBY_HEIGHT,
			xScale: facing,
			...createObjectSignal(0, 'rotation'),
			...createObjectSignal({} as JSX.CSSProperties, 'style'),
		}),
		// As wide as it is, standing on its feet, squashed down onto them.
		draw({ ctx, image }) {
			const art = image(f.asset)
			if (!art) return
			const height = (FURBY_WIDTH * art.height) / art.width
			ctx.translate(FURBY_WIDTH / 2, FURBY_HEIGHT)
			ctx.scale(1 + squash() * 0.6, 1 - squash())
			ctx.drawImage(art.image, -FURBY_WIDTH / 2, -height, FURBY_WIDTH, height)
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			$.setX(f.x - FURBY_WIDTH / 2)
			$.setY(f.feetY - FURBY_HEIGHT)
			setFacing(f.facing)
			setSquash(furbySquash(f))
			$.setRotation(f.state === 'scooped' ? f.spin * 14 : 0)
			// Flashing while dazed, and can't be bounced on again.
			$.setStyle({
				opacity: f.state === 'dazed' && f.timer % 8 < 4 ? '0.4' : '1',
				'z-index': f.state === 'scooped' ? SCOOPED_OVER : undefined,
			})
		},
	})
}

/** The giant condor carrying the bus off a Leap: px a cell. */
const BUS_CONDOR_CELL = 4
/** How far past the edge it beats its wings, taking the bus's weight, before it soars. */
const BUS_CONDOR_BEATING = 260
/** How long it takes, once it's let go of the bus, to fly off up and away out of sight. */
const BUS_CONDOR_FLY_OFF = 150
/** How many ticks its scoop takes to flick up, or back down: 60ms. */
const SCOOP_FLICK = 60 / TICK_MS
/** How long a bit of rock takes to fly off the drill, and the bits: up and back over the roof, or down ahead onto the floor. */
const DIRT_SECONDS = 0.5
const DIRT = [
	{ to: { x: -90, y: -120 }, size: 8, shade: 0, delay: 0 },
	{ to: { x: -40, y: -96 }, size: 6, shade: 1, delay: 0.06 },
	{ to: { x: 26, y: 46 }, size: 6, shade: 2, delay: 0.12 },
	{ to: { x: -130, y: -110 }, size: 6, shade: 0, delay: 0.19 },
	{ to: { x: -64, y: -134 }, size: 8, shade: 1, delay: 0.25 },
	{ to: { x: 40, y: 40 }, size: 8, shade: 0, delay: 0.31 },
	{ to: { x: -110, y: -80 }, size: 6, shade: 2, delay: 0.38 },
	{ to: { x: -20, y: -118 }, size: 6, shade: 0, delay: 0.44 },
]

/**
 * Rock flying off the drill as the bus bores through a Cave: bits flung up
 * and back over its roof, along the hole it's making, and a few dropping
 * ahead onto the floor, over and over, while there's rock in its way.
 */
export function createBusDirt(world: World) {
	const look = world.course.look
	const rock = look?.cave
	if (!look?.bus?.drill || !world.course.cave || !rock) return []
	const style = busStyle()
	/** Where the drill's tip is, down from the line the bus runs along. */
	const tipDown = style.drill().at.y + DRILL_POINT.y - style.wheelBottom
	const shades = [rock.edge, rock.rock, '#9a8270']
	const bits = DIRT.map((bit) => ({
		x: -bit.size / 2,
		y: -bit.size / 2,
		size: bit.size,
		colour: shades[bit.shade],
		to: bit.to,
		delay: bit.delay,
	}))
	return [
		createController({
			init: () => ({
				id: 'bus-dirt',
				type: 'bus-dirt',
				...createObjectSignal(0, 'x'),
				...createObjectSignal(0, 'y'),
				width: () => 0,
				height: () => 0,
				...createObjectSignal({} as JSX.CSSProperties, 'style'),
			}),
			// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
			sleeps: false,
			onEnterFrame({ $ }) {
				const ride = world.bus.ride
				const front = world.bus.frontX
				$.setX(front - 4)
				$.setY((ride?.y ?? world.terrain.groundY(front)) + tipDown)
				$.setStyle({
					visibility:
						world.ticks() >= 0 && drilling(world, front) ? 'visible' : 'hidden',
				})
			},
			draw: ({ ctx }) =>
				paintFlung(ctx, world.ticks(), bits, {
					seconds: DIRT_SECONDS,
					steps: 8,
				}),
			// Its box is the drill's tip: the rock flies up and back off it.
			drawReach: flungReach(bits, 0, 0),
		}),
	]
}

/** Whether the drill, at `front`, is boring through rock: a Cave's, or a shelf in it, lower than the bus's roof. */
function drilling(world: World, front: number) {
	const { cave } = world.course
	if (!cave) return false
	const x = front - 6
	const terrain = world.terrain.groundY(x)
	const dug = world.course.busFloor?.(x)
	// Under the Ground, digging its own way.
	if (dug !== undefined && dug > terrain + 1) return true
	const ground = dug ?? terrain
	const roof = ground - BORE_HEIGHT
	const ceiling = cave.ceiling(x)
	if (ceiling !== undefined && ceiling > roof) return true
	return (world.course.platforms ?? []).some(
		(p) =>
			x >= p.x &&
			x < p.x + p.width &&
			world.terrain.groundY(p.x) - p.height + (p.depth ?? 0) > roof,
	)
}

/** Which of its looks the bus has here: the course's own, or the yellow one. */
const busLook = (world: World): BusLook => world.course.look?.bus ?? {}

/** The bus's pictures for that look, in the artwork picked in Options. */
const busLooks = (style: BusStyle, look: BusLook) =>
	look.spooky ? style.spooky : style.plain

export function createBus(world: World) {
	const look = busLook(world)
	const style = busStyle()
	const { width: busWidth, height: busHeight, wheelBottom, scoopFront } = style
	const art = busLooks(style, look)
	const drill = look.drill ? style.drill() : undefined
	/** Whether it's got its drill on yet: from the start, or once it's got to where it goes on. */
	const drillOn = () =>
		!!drill &&
		(look.drillFrom === undefined || world.bus.frontX >= look.drillFrom)
	/**
	 * A drill reaches further out than a scoop: its point this far past the
	 * scoop's front. The bus is that much further back, its tip where it scoops.
	 */
	const drillOut = () =>
		drill && drillOn() ? drill.at.x + DRILL_POINT.x - scoopFront : 0
	/** Its floor's slope, at `x`: digging its own way, or the Ground's. */
	const slope = (x: number) => {
		const dug = world.course.busFloor
		const here = dug?.(x)
		if (here === undefined) return tiltAt(world.terrain, x)
		return ((dug?.(x + 4) ?? here) - (dug?.(x - 4) ?? here)) / 8
	}
	/**
	 * How far its scoop's flicked up, after scooping someone, 0 to 1: eased
	 * there and back over `SCOOP_FLICK` ticks, rather than jumping.
	 */
	const [flick, setFlick] = createSignal(0)
	const bus = createController({
		// The classic bus's back, seen through its windows; a sleigh has none.
		frames: style.back && !look.sleigh ? [style.back] : [],
		init: () => ({
			id: 'bus',
			type: 'bus',
			width: () => busWidth,
			height: () => busHeight,
			...createObjectSignal(world.bus.frontX - scoopFront - drillOut(), 'x'),
			...createObjectSignal(0, 'y'),
			...createObjectSignal(0, 'rotation'),
		}),
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $, $age }) {
			const flicked = world.ticks() >= 0 && world.bus.scooping > 0 ? 1 : 0
			setFlick((f) =>
				f < flicked
					? Math.min(flicked, f + 1 / SCOOP_FLICK)
					: Math.max(flicked, f - 1 / SCOOP_FLICK),
			)
			const middle = world.bus.frontX - scoopFront - drillOut() + busWidth / 2
			world.bus.ride ??= startRide(world, middle)
			const ride = world.bus.ride
			rideBus(world, ride, middle)
			$.setX(world.bus.frontX - scoopFront - drillOut())
			// Off a Leap, hanging in a giant condor's talons: swaying a little,
			// nose a little down, not driving down the air.
			const { leap } = world.course
			const hanging =
				!!leap &&
				middle > leap.edge &&
				world.course.busFloor?.(middle) !== undefined
			// Its engine rumbling it about, a little; a sleigh glides, smooth.
			const rumbles = ride.grounded && !look.sleigh && !hanging
			const flying = onJets(world, middle)
			$.setY(ride.y - wheelBottom + (rumbles ? Math.cos(10 + $age / 2) : 0))
			// Nose up as it jumps, down as it drops; with the hill, on it.
			$.setRotation(
				// On its jets, rocking gently as it floats, nose up as it climbs.
				flying
					? Math.sin($age / 34) * 2 + Math.max(-8, Math.min(8, ride.vy * 2.5))
					: hanging
						? Math.max(
								-8,
								Math.min(8, (Math.atan(slope(middle)) * 180) / Math.PI / 5),
							) +
							Math.sin($age / 18) * 2.5
						: ride.grounded
							? (Math.atan(slope(middle)) * 180) / Math.PI +
								(rumbles ? (Math.random() - 0.5) * 0.8 : 0)
							: Math.max(-14, Math.min(14, ride.vy * 1.4)),
			)
		},
	})

	const part = (
		type: string,
		asset: string,
		width: number,
		height: number,
		offset: Vector,
		extra: Partial<Parameters<typeof createConnectedController>[0]> = {},
	) =>
		bus.attach(
			createConnectedController({
				type,
				base: bus,
				frames: [asset],
				width: () => width,
				height: () => height,
				offset,
				...extra,
			}),
		)

	const bounce =
		(phase: number) =>
		(_: unknown, $age: number): number =>
			Math.cos(10 + $age / 2 + phase) * -1
	/** Whether it's on its jets now (see `CourseLook['busJets']`), flying. */
	const jetting = () =>
		world.ticks() >= 0 &&
		onJets(world, world.bus.frontX - scoopFront - drillOut() + busWidth / 2)
	/** Its wheels, tucked away on its jets. */
	const wheelStyle = (): JSX.CSSProperties => ({
		visibility: jetting() ? 'hidden' : 'visible',
	})
	/** Its wings and jets, out only on them. */
	const jetStyle = (): JSX.CSSProperties => ({
		'image-rendering': 'pixelated',
		visibility: jetting() ? 'visible' : 'hidden',
	})
	/** One of its wings and jets, out only on them; turning, if it's a sheet of frames. */
	const jet = (type: string, jetPart: JetPart) =>
		part(type, jetPart.asset, jetPart.width, jetPart.height, jetPart.at, {
			...(jetPart.frames && {
				frames: jetPart.frames,
				frame: () => Math.floor(Math.max(0, world.ticks()) / 3) % 3,
			}),
			style: jetStyle,
		})
	const { jets } = style
	if (world.course.look?.busJets) {
		// Behind it, attached before its body: its flame, roaring; or under
		// the sea, its turbine's propeller, turning, and the bubbles churned
		// out behind it; its booster; and on the classic bus, its fin.
		const turbine = !!world.course.look.busJets.turbine
		for (const out of turbine ? [jets.bubbles, jets.propeller] : [jets.flame])
			jet('bus-glider', out)
		jet('bus-glider', jets.booster)
		if (!jets.finOver) jet('bus-glider', jets.fin)
	}

	/**
	 * Its legs, in place of its wheels, up a mountain: the far side's behind
	 * it, where its wheels go, and the near side's over it, once it's drawn.
	 * Stepping with every tick, so they're drawn again every tick.
	 */
	const legs = (type: string, far: boolean) => {
		if (!look.legs) return
		const legsLook = look.legs
		bus.attach(
			createConnectedController({
				type,
				base: bus,
				draw: ({ ctx }) =>
					paintBusLegs(ctx, style.legs, legsLook, world.bus.frontX, far),
				width: () => legsWidth(style.legs),
				height: () => LEGS_HEIGHT,
				offset: { x: -LEGS_OUT, y: 0 },
			}),
		)
	}
	// Its far legs, behind it.
	if (look.legs) legs('bus-legs-far', true)
	/**
	 * Its wheels, bouncing, each in its own time: the new bus's in its
	 * arches, over its body; the classic bus's behind it.
	 */
	const wheels = () => {
		if (look.legs || look.sleigh) return
		art.wheels.forEach((wheel, i) =>
			part(
				`bus-wheel${i + 1}`,
				wheel.asset,
				wheel.width,
				wheel.height,
				{ x: wheel.x, y: wheel.y },
				{ y: bounce(i * 5), style: wheelStyle },
			),
		)
	}
	if (!style.wheelsOver) wheels()
	// The classic bus's windows, see-through, over its back.
	if (art.windows && !look.sleigh)
		part(
			'bus-window',
			art.windows.asset,
			art.windows.width,
			art.windows.height,
			art.windows,
			{ style: () => ({ opacity: 0.75 }) },
		)
	// Its body, or a sleigh in place of it, its runners where its wheels touch.
	if (look.sleigh) {
		const { sleigh } = style
		part('bus-body', sleigh.asset, sleigh.width, sleigh.height, sleigh)
	} else {
		// On its legs, its arches skirted over, with no wheels in them.
		const { closed } = art
		const body = look.legs ? (closed ?? art.body) : art.body
		part('bus-body', body, busWidth, busHeight, { x: 0, y: 0 })
		// And on its jets, its wheels tucked away, skirted over too.
		if (closed && !look.legs && world.course.look?.busJets)
			part(
				'bus-body',
				closed,
				busWidth,
				busHeight,
				{ x: 0, y: 0 },
				{
					style: () => ({ visibility: jetting() ? 'visible' : 'hidden' }),
				},
			)
	}
	if (style.wheelsOver) wheels()
	legs('bus-legs', false)
	// Its near wing, out of its side, and on the new bus its fin, up off its
	// roof, on its jets: attached after its body, so drawn over it.
	if (world.course.look?.busJets) {
		if (jets.finOver) jet('bus-spray', jets.fin)
		jet('bus-spray', jets.wing)
	}
	// Snow sprayed off the back of its sleigh's runners, as it goes, from
	// the start.
	const sprayFor = goingFor()
	if (look.sleigh)
		bus.attach(
			createConnectedController({
				type: 'bus-spray',
				base: bus,
				draw: ({ ctx }) =>
					paintBusSpray(ctx, sprayFor(true, world.ticks()) ?? 0),
				width: () => 0,
				height: () => 0,
				offset: style.spray,
			}),
		)
	// Its own glider, bolted to its roof, out over the sea.
	if (world.course.sea)
		part(
			'bus-glider',
			busGlider,
			BUS_GLIDER_WIDTH,
			BUS_GLIDER_HEIGHT,
			{
				x: style.glider.x - BUS_GLIDER_WIDTH / 2,
				y: style.glider.y - BUS_GLIDER_HEIGHT,
			},
			{
				style: () => ({
					'image-rendering': 'pixelated',
					visibility:
						world.ticks() >= 0 &&
						atSea(world, world.bus.frontX - scoopFront + busWidth / 2)
							? 'visible'
							: 'hidden',
				}),
			},
		)
	// Off a Leap: carried down in a giant condor's talons, by its roof.
	const { leap } = world.course
	if (leap) {
		const middle = () => world.bus.frontX - scoopFront + busWidth / 2
		const carried = () =>
			world.ticks() >= 0 &&
			middle() > leap.edge &&
			world.course.busFloor?.(middle()) !== undefined
		const { width, height, body } = CONDOR_CELLS
		/**
		 * When it let go, the bus down on the valley floor, and how long
		 * since: flying off, up and away ahead, rather than gone at once.
		 */
		let letGoAt: number | undefined
		const flown = () => {
			const ticks = world.ticks()
			if (carried()) letGoAt = undefined
			else if (letGoAt === undefined && middle() > leap.edge) letGoAt = ticks
			return letGoAt === undefined ? undefined : ticks - letGoAt
		}
		const gripping = condorFrames(true)
		part(
			'bus-glider',
			gripping[0],
			width * BUS_CONDOR_CELL,
			height * BUS_CONDOR_CELL,
			{
				// Its talons on the middle of the roof.
				x: style.condor.x - 45 * BUS_CONDOR_CELL,
				y: style.condor.y - (body + 19) * BUS_CONDOR_CELL,
			},
			{
				// Gripping the bus, then its talons drawn up, let go.
				frames: [...gripping, ...condorFrames(false)],
				// Beating its wings, just off the edge, taking the weight; then
				// soaring; then beating them again, climbing away.
				frame: () => {
					const since = flown()
					if (since !== undefined)
						return gripping.length + condorFrame(world.ticks(), true)
					return condorFrame(
						world.ticks(),
						middle() < leap.edge + BUS_CONDOR_BEATING,
					)
				},
				style: () => {
					const since = flown()
					const away = since !== undefined && since < BUS_CONDOR_FLY_OFF
					return {
						'image-rendering': 'pixelated',
						visibility: carried() || away ? 'visible' : 'hidden',
						// Up and on ahead of the bus, climbing steeper as it goes.
						...(away && {
							transform: `translate(${since * 4}px, ${-(since * 1.5 + since * since * 0.03)}px)`,
						}),
					}
				},
			},
		)
	}
	/**
	 * The scoop, or a drill in place of it, turning as it goes: `drill`, which
	 * this is. `scooping` and `reach` aren't signals: reading the tick redraws
	 * it every tick. Gone up the Scoop Arm while that's out.
	 */
	const { scoop } = style
	const front = (isDrill: boolean) => {
		const width = isDrill ? DRILL_WIDTH : scoop.width
		part(
			'bus-scoop',
			drill && isDrill ? drill.frames[0] : art.scoop,
			width,
			isDrill ? DRILL_HEIGHT : scoop.height,
			drill && isDrill ? drill.at : scoop.at,
			{
				...(drill &&
					isDrill && {
						frames: drill.frames,
						frame: () => Math.floor(Math.max(0, world.ticks()) / 2) % 2,
					}),
				style: () => ({
					// Lifted about its top front corner.
					'transform-origin': `${width}px 0px`,
					visibility:
						world.ticks() >= 0 && (armOut(world) || drillOn() !== isDrill)
							? 'hidden'
							: 'visible',
					transform: `translateY(${-45 * flick()}px) rotate(${-10 * flick()}deg)`,
				}),
			},
		)
	}
	if (drill) front(true)
	// The scoop, till the drill goes on, if it doesn't from the start.
	if (!drill || look.drillFrom !== undefined) front(false)

	return bus
}

/** How high the bus bores its hole through a Cave's rock: as tall as it is, to its roof. */
const BORE_HEIGHT = 150

/**
 * The hole the bus bores through a Cave's rock, drilling through it, from
 * the Cave's mouth to just behind its drill: its back wall showing through,
 * shelves cut through, and a rough edge of broken rock along its top where
 * it's cut the rock back, bigger than the space was: not in a chamber.
 */
export function createBusBore(world: World) {
	const { cave } = world.course
	const look = world.course.look?.cave
	if (!cave || !look || look.bore === false) return []
	const { groundY } = world.terrain
	const { busFloor } = world.course
	const random = seeded(4404)
	const columns: { x: number; top: number; bottom: number; rim: boolean }[] = []
	/** From the Cave's mouth, or from where the drill goes on, if that's sooner. */
	const start = Math.min(
		cave.from,
		world.course.look?.bus?.drillFrom ?? cave.from,
	)
	for (let x = start; x < world.terrain.finishX; x += 4) {
		const ground = groundY(x)
		// Digging its own way, down under the Ground: through the street, and
		// the earth under it.
		const dug = busFloor?.(x)
		const under = dug !== undefined && dug > ground + 1
		if (!under && !alongCave(cave, x)) continue
		const floor = under ? dug : ground
		const rough = Math.round((floor - BORE_HEIGHT + random() * 6) / 2) * 2
		// No higher than the rock goes: over a low hill, or the Sphinx's
		// haunches, the bus is out in the open, not boring a hole. Nor up
		// out of the street it's digging down through.
		const surface = under ? ground - PATH_BACK : cave.surface(x)
		const top = surface === undefined ? rough : Math.max(rough, surface + 2)
		const bottom = Math.round(under ? floor + 2 : ground - PATH_BACK + 1)
		if (top >= bottom) continue
		const ceiling = cave.ceiling(x)
		columns.push({
			x: x - start,
			top,
			bottom,
			// Only where it's cut the Cave's rock back: bigger than the space
			// was, and under the hill's top, not along it.
			rim: ceiling !== undefined && ceiling > top && top === rough,
		})
	}
	const highest = Math.min(...columns.map((c) => c.top)) - 4
	const lowest = Math.max(...columns.map((c) => c.bottom))
	const width = Math.max(...columns.map((c) => c.x)) + 4
	const band = (
		part: (c: (typeof columns)[number]) => [number, number] | undefined,
	) =>
		columns
			.map((c) => {
				const span = part(c)
				return span
					? `M${c.x},${span[0] - highest}h4V${span[1] - highest}h-4Z`
					: ''
			})
			.join('')
	const hole = band((c) => [c.top, c.bottom])
	const rim = band((c) => (c.rim ? [c.top - 4, c.top] : undefined))
	const [shown, setShown] = createSignal(0)
	const art = () => (
		<svg
			width={width}
			height={lowest - highest}
			shape-rendering="crispEdges"
			aria-hidden="true"
			style={{ display: 'block' }}
		>
			{/* The Cave's back wall, through it: brick, its courses in
			    line with the wall's, where it's laid in brick. */}
			<Show when={look.bricks}>
				<defs>
					<WallBricks
						id="bus-bore-bricks"
						wall={look.wall}
						x={start}
						y={highest}
					/>
				</defs>
			</Show>
			<path d={hole} fill={look.bricks ? 'url(#bus-bore-bricks)' : look.wall} />
			<path d={rim} fill={look.seam} />
		</svg>
	)
	const paint = svgPainter(`bus-bore:${world.course.id}`, art)
	return [
		createController({
			init: () => ({
				id: 'bus-bore',
				type: 'bus-bore',
				x: () => start,
				y: () => highest,
				width: () => shown(),
				height: () => lowest - highest,
			}),
			// Bored as far as the bus has got, and painted only where it's in view.
			draw: ({ ctx, image, $scene }) => {
				const view = $scene.canvas.get()
				const from = Math.max(0, view.x() - start)
				const to = Math.min(shown(), view.x() + view.width() - start)
				if (to <= from) return
				ctx.beginPath()
				ctx.rect(0, 0, shown(), lowest - highest)
				ctx.clip()
				paint(ctx, image, from, to)
			},
			// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
			sleeps: false,
			onEnterFrame() {
				setShown(Math.max(0, Math.min(width, world.bus.frontX - 40 - start)))
			},
		}),
	]
}

/** The Scoop Arm's out, reaching for someone up off the Ground's line. */
const armOut = (world: World) => Math.abs(world.bus.reach) > ARM_SHOWS

/** How far the arm has to reach before it's drawn at all. */
const ARM_SHOWS = 6
/**
 * How thick each section of the arm is, from the tip in: telescoping, so
 * each pokes out of the thicker one below it, and the thickest is drawn
 * last, over the others' feet.
 */
const ARM_SECTIONS = [6, 10, 14]

/**
 * The Scoop Arm: a telescoping pole out of the front of the bus, with the
 * scoop on the end of it, stretched up to whoever it's reaching for (or
 * down). It starts where the bus's own scoop would be, on the Ground's line.
 */
export function createScoopArm(world: World) {
	const style = busStyle()
	const { scoop } = busLooks(style, busLook(world))
	const { width: SCOOP_WIDTH, height: SCOOP_HEIGHT, tip, armX } = style.scoop
	/** The scoop's bottom edge, where it scoops from, from the top of its art. */
	const SCOOP_LIP = tip.y
	const [reach, setReach] = createSignal(0)
	const [scooping, setScooping] = createSignal(false)
	const length = () => Math.abs(reach())
	const up = () => reach() >= 0
	return createController({
		init: () => ({
			id: 'bus-arm',
			type: 'bus-arm',
			...createObjectSignal(0, 'x'),
			...createObjectSignal(0, 'y'),
			width: () => SCOOP_WIDTH,
			height: () => length() + SCOOP_HEIGHT,
		}),
		// Each section of the arm, thinnest first, from the bus end (the
		// bottom, reaching up); then the scoop on the end.
		draw: ({ ctx, image }) => {
			if (length() <= ARM_SHOWS) return
			const height = length() + SCOOP_HEIGHT
			ARM_SECTIONS.forEach((thickness, i) => {
				const long =
					(length() * (ARM_SECTIONS.length - i)) / ARM_SECTIONS.length
				const bottom = height - (SCOOP_HEIGHT - SCOOP_LIP)
				paintHazardStripes(
					ctx,
					armX - thickness / 2,
					up() ? bottom - long : 0,
					thickness,
					long,
				)
			})
			const art = image(scoop)
			if (!art) return
			const top = up() ? 0 : height - SCOOP_HEIGHT
			if (scooping()) {
				ctx.translate(SCOOP_WIDTH / 2, top + SCOOP_HEIGHT / 2)
				ctx.rotate((20 * Math.PI) / 180)
				ctx.translate(-SCOOP_WIDTH / 2, -(top + SCOOP_HEIGHT / 2))
			}
			ctx.drawImage(art.image, 0, top, SCOOP_WIDTH, SCOOP_HEIGHT)
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			setReach(world.bus.reach)
			setScooping(world.bus.scooping > 0)
			/** The scoop's lip, with the arm in: where the bus's wheels are. */
			const lip = world.bus.ride?.y ?? world.terrain.groundY(world.bus.frontX)
			$.setX(world.bus.frontX - tip.x)
			$.setY(up() ? lip - reach() - SCOOP_LIP : lip - SCOOP_LIP)
		},
	})
}

/** How far over a girder its crane's hook hangs, its slings fanning out from it. */
const SLING_HEIGHT = 34

/** The course's Platforms, drawn where they are each tick. */
export function createPlatforms(world: World) {
	const look = platformLook(world.course)
	const { cave } = world.course
	/**
	 * How long a girder's cable is, `at` where it is: up out of sight, or in
	 * a Cave, up to its rock.
	 */
	const cableTo = (platform: PlatformDefinition, at: PlatformAt) => {
		if (platform.hook !== undefined)
			return Math.max(0, at.top - SLING_HEIGHT - platform.hook)
		const ceiling = cave?.ceiling(at.left + platform.width / 2)
		return ceiling === undefined
			? 1400
			: Math.max(0, at.top - SLING_HEIGHT - ceiling)
	}
	// A guard tower's roof is drawn as the tower.
	return world.platforms.flatMap((platform, i) => {
		if (platform.tower || platform.unseen) return []
		const { width } = platform
		const start = platformAt(world.terrain, platform, world.ticks())
		const [cable, setCable] = createSignal(cableTo(platform, start))
		const depth = platform.depth ?? look.depth
		const { art } = platform
		const paintArt = art
			? undefined
			: platformPainter(look, { solid: !!platform.solid, width, depth })
		const cableColour =
			platform.move && look.cable ? cssColour(look.cable) : undefined
		/** Its crane's cable at its longest, through a swing. */
		const { move } = platform
		const longest =
			move && cableColour
				? Math.max(
						...Array.from({ length: 65 }, (_, k) =>
							cableTo(platform, platformOut(world.terrain, platform, k / 64)),
						),
					)
				: 0
		/** Its own picture, if it's wider or deeper, and its cable, up out of sight. */
		const overhang = art ? Math.max(0, (art.width - width) / 2) : 0
		/** A rope bridge's, as far down as it sags. */
		const sags = platform.rope ? Math.ceil(platform.rope.give * 2) : 0
		/** One that breaks, its halves hanging down from the banks, as long as it is, and turned. */
		const hangs = platform.rope?.breaks ? platform.width : 0
		const turned = hangs && art ? art.height : 0
		const drawReach = {
			left: overhang + turned,
			right: overhang + turned,
			top: Math.max(art?.top ?? 0, cableColour ? SLING_HEIGHT + longest : 0),
			bottom: art
				? Math.max(0, art.height - art.top - depth) + sags + hangs
				: 0,
		}
		/** How far down it's sagged `dx` across its picture: a rope bridge's, bent under whoever's on it. */
		const sagUnder = (dx: number) =>
			platform.rope
				? Math.round(
						sagOf(
							world.ropeBridges,
							i,
							platform.x + (width - (art?.width ?? width)) / 2 + dx,
						) / 2,
					) * 2
				: 0
		/** Its picture, or its near side's: bent, a rope bridge's, under whoever's on it. */
		const paintPicture = (
			ctx: CanvasRenderingContext2D,
			picture: { image: CanvasImageSource; width: number },
		) => {
			if (!art) return
			const x0 = (width - art.width) / 2
			if (platform.broken) {
				// Anything but a rope bridge, broken, is gone: crumbled away.
				if (platform.rope) paintBroken(ctx, picture, x0)
				return
			}
			if (!platform.rope) {
				ctx.drawImage(picture.image, x0, -art.top, art.width, art.height)
				return
			}
			// In strips, each down as far as it's sagged in its middle.
			const scale = picture.width / art.width
			for (let dx = 0; dx < art.width; dx += BRIDGE_STRIP) {
				const w = Math.min(BRIDGE_STRIP, art.width - dx)
				ctx.drawImage(
					picture.image,
					dx * scale,
					0,
					w * scale,
					art.height * scale,
					x0 + dx,
					-art.top + sagUnder(dx + w / 2),
					w,
					art.height,
				)
			}
		}
		/**
		 * A broken rope bridge's picture: its posts still standing on the
		 * banks, and either half of it, from its bank to where it broke,
		 * swung down from there (see `brokenHalf`).
		 */
		const paintBroken = (
			ctx: CanvasRenderingContext2D,
			picture: { image: CanvasImageSource; width: number },
			x0: number,
		) => {
			if (!art) return
			const scale = picture.width / art.width
			/** Its picture from `from` to `to`, across, at `dx` along, as it is. */
			const strip = (from: number, to: number, dx: number) =>
				ctx.drawImage(
					picture.image,
					from * scale,
					0,
					(to - from) * scale,
					art.height * scale,
					dx,
					-art.top,
					to - from,
					art.height,
				)
			const bank = -x0
			const cut = (platform.broken?.x ?? platform.x) - platform.x + bank
			strip(0, bank, x0)
			strip(width + bank, art.width, width + x0 + bank)
			for (const side of ['near', 'far'] as const) {
				const half = brokenHalf(world.terrain, platform, side, world.ticks())
				const pivot = side === 'near' ? 0 : width
				ctx.save()
				ctx.translate(pivot, 0)
				ctx.rotate(half.angle)
				if (side === 'near') strip(bank, cut, 0)
				else strip(cut, width + bank, cut - bank - width)
				ctx.restore()
			}
		}
		// A rope bridge's near side, its handrail, in front of whoever's on it.
		const front = art?.front
		const nearSide = front
			? [
					createController({
						drawReach,
						draw: ({ ctx, image }) => {
							const picture = image(front)
							if (picture) paintPicture(ctx, picture)
						},
						init: () => ({
							id: `platform-front-${i}`,
							type: 'foreground',
							...createObjectSignal(start.left, 'x'),
							...createObjectSignal(start.top, 'y'),
							width: () => platform.width,
							height: () => platform.depth ?? look.depth,
						}),
					}),
				]
			: []
		const slab = createController({
			drawReach,
			draw: ({ ctx, image }) => {
				if (art) {
					const picture = image(art.asset)
					if (picture) paintPicture(ctx, picture)
				} else paintArt?.(ctx, image)
				if (!cableColour) return
				// The crane's cable, down to its hook, 34 px over it; from the
				// hook, a sling out to either end of it.
				ctx.fillStyle = cableColour
				ctx.fillRect(width / 2 - 2, -SLING_HEIGHT - cable(), 4, cable())
				ctx.beginPath()
				ctx.moveTo(6, 0)
				ctx.lineTo(width / 2, 4 - SLING_HEIGHT - 6)
				ctx.lineTo(width - 6, 0)
				ctx.strokeStyle = cableColour
				ctx.lineWidth = 3
				ctx.lineJoin = 'miter'
				ctx.miterLimit = 4
				ctx.stroke()
				ctx.fillRect(width / 2 - 5, -SLING_HEIGHT - 6, 10, 8)
			},
			init: () => ({
				id: `platform-${i}`,
				type: 'platform',
				...createObjectSignal(start.left, 'x'),
				...createObjectSignal(start.top, 'y'),
				width: () => platform.width,
				height: () => platform.depth ?? look.depth,
			}),
			onEnterFrame: platform.move
				? ({ $ }) => {
						const at = platformAt(world.terrain, platform, world.ticks())
						$.setX(at.left)
						$.setY(at.top)
						// Up into a Cave's rock, or up to its own hook: as long as it
						// needs to be, wherever it's swung to.
						if (cave || platform.hook !== undefined)
							setCable(cableTo(platform, at))
					}
				: undefined,
		})
		return [slab, ...nearSide]
	})
}

/** How wide each strip of a rope bridge's picture is, bent to it: two of its cells. */
const BRIDGE_STRIP = 4

/** Something that stays put, drawn standing on the ground at `x`. */
function createFixture(options: {
	id: string
	type: string
	x: number
	/** How far its bottom goes into the ground. */
	sink?: number
	width: number
	height: number
	world: World
	frames?: string[]
	/** Its Draw Hook, painting it: see `draw`. */
	draw?: (painting: DrawPainting) => void
	/** How far its Draw Hook paints past its box: see `drawReach`. */
	drawReach?: DrawReach
	style?: () => JSX.CSSProperties
	/** Pixels up from where it would stand, every tick. */
	lift?: (age: number) => number
	/** -1 to draw it turned round. */
	xScale?: number
}) {
	const ground = options.world.terrain.groundY(options.x)
	const top = ground - options.height + (options.sink ?? 0)
	return createController({
		frames: options.frames,
		draw: options.draw,
		drawReach: options.drawReach,
		init: () => ({
			id: options.id,
			type: options.type,
			x: () => options.x - options.width / 2,
			...createObjectSignal(top, 'y'),
			width: () => options.width,
			height: () => options.height,
			style: options.style,
			xScale: () => options.xScale ?? 1,
		}),
		onEnterFrame: options.lift
			? ({ $, $age }) => $.setY(top - (options.lift?.($age) ?? 0))
			: undefined,
	})
}

/** A course's own slalom gate (see `CourseLook['gate']`): its back, and its front over whoever's in it. */
function createOwnGate(
	world: World,
	o: Extract<Boost, { kind: 'gate' }>,
	id: string,
	own: NonNullable<CourseLook['gate']>,
) {
	const part = (frames: string[], front: boolean) =>
		createFixture({
			id: `${id}-${front ? 'front' : 'back'}`,
			type: front ? 'banner-front' : 'banner',
			x: o.x,
			sink: front ? PATH_FRONT - 4 : 4 - PATH_BACK,
			width: own.width,
			height: own.height,
			world,
			frames: [frames[0]],
			draw: paintFrames(world, frames, own.frameTicks, own),
		})
	return own.front
		? [part(own.asset, false), part(own.front, true)]
		: [part(own.asset, false)]
}

/**
 * A Draw Hook painting `frames` in turn, each for `ticks` of the race's
 * tick, at `size`: so the same frame's on every screen. Reading the tick
 * keeps it painting.
 */
function paintFrames(
	world: World,
	frames: string[],
	ticks: number | undefined,
	size:
		| { width: number; height: number }
		| (() => { width: number; height: number }),
) {
	return ({ ctx, image }: DrawPainting) => {
		const frame =
			frames[Math.floor(world.ticks() / (ticks ?? 12)) % frames.length]
		const loaded = image(frame)
		if (!loaded) return
		const { width, height } = typeof size === 'function' ? size() : size
		ctx.drawImage(loaded.image, 0, 0, width, height)
	}
}

/**
 * A Draw Hook painting a strip of `count` frames side by side, `asset`, a
 * frame at a time, each for `ticks` of the race's tick, starting `from`
 * frames in: the same frame on every screen, as `paintFrames`.
 */
function paintStrip(
	world: World,
	asset: string,
	{ count, from = 0 }: { count: number; from?: number },
	ticks: number | undefined,
	size: () => { width: number; height: number },
) {
	return ({ ctx, image }: DrawPainting) => {
		const loaded = image(asset)
		if (!loaded) return
		const frame = (Math.floor(world.ticks() / (ticks ?? 12)) + from) % count
		const cell = loaded.width / count
		const { width, height } = size()
		ctx.drawImage(
			loaded.image,
			frame * cell,
			0,
			cell,
			loaded.height,
			0,
			0,
			width,
			height,
		)
	}
}

/** A cyclist, riding towards you, or scooped and flying. */
function createCyclist(
	world: World,
	state: ObstacleState,
	o: Extract<Obstacle, { kind: 'cyclist' }>,
	id: string,
) {
	// Or the course's own: a hospital bed, wheeled along by a porter.
	const own = world.course.look?.cyclist
	const WIDTH = own?.width ?? 56
	const HEIGHT = own?.height ?? 48
	return createController({
		frames: own?.frames ?? [cyclist1Asset, cyclist2Asset],
		init: () => ({
			id,
			type: 'zombie',
			...createObjectSignal(o.x - WIDTH / 2, 'x'),
			...createObjectSignal(world.terrain.groundY(o.x) - HEIGHT, 'y'),
			width: () => WIDTH,
			height: () => HEIGHT,
			...createObjectSignal(0, 'rotation'),
			...createObjectSignal(110, 'frameInterval'),
			...createObjectSignal('pause' as 'play' | 'pause', 'state'),
			// Drawn riding left: turned round, riding the other way.
			...createObjectSignal(1, 'xScale'),
		}),
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			const cyclist = cyclistAt(world, { ...state, obstacle: o })
			$.setXScale(-(cyclist.facing ?? -1))
			const ground = world.terrain.groundY(cyclist.x)
			if (state.scooped) {
				const flight = scoopFlight(state.scooped, world.ticks())
				$.setX(cyclist.x - WIDTH / 2 + flight.x)
				$.setY(ground - HEIGHT + flight.y)
				$.setRotation(flight.spin)
				$.setState('pause')
				return
			}
			$.setX(cyclist.x - WIDTH / 2)
			$.setY(ground - HEIGHT + CYCLIST_SINK)
			$.setState(cyclist.riding ? 'play' : 'pause')
		},
	})
}

/** How often something that hops does, and how high. */
const HOP_EVERY = 110
const HOP_TICKS = 18
const HOP_HEIGHT = 16

export function createScenery(world: World) {
	const { groundY } = world.terrain
	// Drawn at their own size (times `scale`), once it's known. Nothing
	// stands over a Gap. Names carved on any tombstones: runners', in a
	// shuffled order.
	const names = gravestoneNames()
	// Not stood over a Gap: but in front of the path, a bridge's near side,
	// can be, and what's meant to be, a breach in a wall.
	const standing = world.course.scenery.filter(
		({ x, front, overGap }) => front || overGap || !world.terrain.inGap(x),
	)
	let carvings = 0
	return standing.map((piece, i) => {
		const { x, asset, scale = 1, filter, hops, carved, footing } = piece
		const setBack = piece.setBack ?? (footing ? VERGE : SCENERY_SET_BACK)
		const name = carved ? names[carvings++ % names.length] : undefined
		// One frame's width, if it's a strip of them.
		const width = () =>
			((imageSize(asset)?.width ?? 0) * scale) / (piece.strip?.count ?? 1)
		const height = () => (imageSize(asset)?.height ?? 0) * scale
		/**
		 * The path's back edge at its highest under it, so a slope doesn't run
		 * into its foot; or on the floor, where its middle is. On a footing,
		 * all the way along, not just at its ends and middle, so no bump
		 * between them pokes up past its foot.
		 */
		const pathTop = () =>
			(piece.onFloor
				? Math.max(
						groundY(x - width() / 2),
						groundY(x),
						groundY(x + width() / 2),
					)
				: footing
					? highestUnder(groundY, x - width() / 2, x + width() / 2)
					: Math.min(
							groundY(x - width() / 2),
							groundY(x),
							groundY(x + width() / 2),
						)) - PATH_BACK
		const top = () => pathTop() - setBack - height()
		/** Each hopper on its own beat. */
		const beat = (i * 37) % HOP_EVERY
		const [lift, setLift] = createSignal(0)
		/**
		 * A tombstone with its name, recoloured, name and all, by its filter;
		 * and a footing's grass, down past its box.
		 */
		const draw: ((painting: DrawPainting) => void) | undefined = piece.strip
			? paintStrip(world, asset, piece.strip, piece.frameTicks, () => ({
					width: width(),
					height: height(),
				}))
			: piece.frames
				? paintFrames(world, piece.frames, piece.frameTicks, () => ({
						width: width(),
						height: height(),
					}))
				: carved
					? ({ ctx, image }) => {
							const loaded = image(asset)
							if (loaded)
								paintTombstone(ctx, loaded, {
									key: `${world.course.id}:${i}`,
									name: name ?? '',
									panel: carved,
									scale,
									filter,
								})
						}
					: footing
						? (() => {
								const paint = footingPainter(groundY, x, () =>
									paletteOf(world.course.look?.palette)('var(--grass-green)'),
								)
								return ({ ctx, drawDefault }) => {
									paint(ctx, width(), height(), pathTop() - setBack)
									drawDefault()
								}
							})()
						: undefined
		return createController({
			frames: [asset],
			draw,
			drawReach: footing ? FOOTING_REACH : undefined,
			init: () => ({
				id: `scenery-${i}`,
				// A gateway's near side, over whoever's going through it.
				type: piece.front ? 'foreground' : 'scenery',
				x: () => x - width() / 2,
				y: () => Math.round(top() - lift()),
				width,
				height,
				style: () => ({
					// A tombstone's Draw Hook recolours it itself.
					filter: carved ? undefined : filter,
					'image-rendering': scale > 1 ? 'pixelated' : undefined,
				}),
			}),
			// Only what hops needs anything doing every tick.
			onEnterFrame: hops
				? ({ $age }) => {
						const t = ($age + beat) % HOP_EVERY
						setLift(
							t < HOP_TICKS
								? Math.sin((t / HOP_TICKS) * Math.PI) * HOP_HEIGHT
								: 0,
						)
					}
				: undefined,
		})
	})
}

/** Volunteers stand at the back of the path, out of the runners' way. */
const VOLUNTEER_SINK = 4 - PATH_BACK

/**
 * The run director stands just past the start line, on the near edge of the
 * path, in front of everyone, so they're always seen, facing them, counting
 * down.
 */
const RUN_DIRECTOR_PAST = 90
const RUN_DIRECTOR_SINK = PATH_FRONT - 2

/**
 * The course's hidden bonus runner, if it has one (see `Course['found']`),
 * stood waiting where they are, facing whoever's coming: Bat Person, up on
 * the girders over City Rooftop.
 */
export function createFound(world: World) {
	const { found } = world.course
	const runner = found && bonusRunner(found.runner)
	if (!found || !runner) return []
	const { sprite } = runner
	if (found.waiting) return [createFoundWaiting(world)]
	const frame = sprite.stand ?? sprite.run[0]
	const size = poseSize(frame, sprite)
	return [
		createController({
			frames: [frame],
			init: () => ({
				id: 'found',
				type: 'cheerer',
				x: () => Math.round(found.x - size.width / 2),
				...createObjectSignal(found.y - size.height, 'y'),
				width: () => size.width,
				height: () => size.height,
			}),
			// Their own hat on, if they've one: flickering, by the tick.
			...(sprite.ownHat && {
				drawReach: WORN_HAT_REACH,
				draw: ({ ctx, drawDefault, image }) => {
					drawDefault()
					const own = sprite.ownHat
					// Stolen off his head: bare-headed for the rest of the race.
					if (!own || world.foundHatStolen) return
					const head = headTop(frame, size.width, size.height)
					paintOwnHat(
						ctx,
						image,
						own,
						(head?.x ?? size.width / 2) - own.middle,
						(head?.y ?? 2) - own.crown,
						world.ticks(),
					)
				},
			}),
			// Caged, in the cage, hanging or falling, till it's smashed open.
			// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
			sleeps: false,
			onEnterFrame: ({ $ }) =>
				$.setY?.((cagedFeet(world) ?? found.y) - size.height),
		}),
	]
}

/** How long a bonus runner who's waiting stays up after everyone's gone by, in ticks, before sitting back down. */
const FOUND_SIT_AFTER = 90
/** How big their bubble's words are. */
const FOUND_SAYS_SIZE = 20

/**
 * The course's hidden bonus runner, sat waiting (see `FoundWaiting`): the
 * Viking on his keg at the bar, up on his feet as anyone comes near,
 * raising his ale, and saying so. Who's near goes by where everyone is,
 * so it's the same on every screen; and so does which of their words
 * they say, by the tick they got up.
 */
function createFoundWaiting(world: World) {
	const found = world.course.found
	const runner = found && bonusRunner(found.runner)
	const waiting = found?.waiting
	if (!found || !runner || !waiting) throw new Error('Nobody waiting')
	const { sprite } = runner
	const { seat } = waiting
	const width = sprite.width * RUNNER_SCALE
	const height = sprite.height * RUNNER_SCALE
	/** Whether someone's still running near enough, along, and on their level. */
	const isNear = ({ body, out }: World['racers'][number]) =>
		!out &&
		Math.abs(body.x - found.x) < waiting.near &&
		body.feetY <= found.y + 40 &&
		body.feetY >= found.y - (found.over ?? 40)
	const near = () => world.racers.some(isNear)
	/** Anyone near running as them: an imposter, to be told so. */
	const selfNear = () =>
		!!found.toSelf &&
		world.racers.some((r) => isNear(r) && r.runner.id === found.runner)
	/** Up till this tick, if they're up: what they're saying, if so. */
	const [upUntil, setUpUntil] = createSignal(0)
	const [says, setSays] = createSignal(waiting.says[0])
	const up = () => world.ticks() < upUntil()
	const longest = Math.max(
		...[...waiting.says, found.toSelf ?? ''].map((s) => s.length),
	)
	return createController({
		frames: [sprite.sit ?? waiting.up],
		init: () => ({
			id: 'found',
			type: 'cheerer',
			x: () => Math.round(found.x - width / 2),
			y: () => found.y - height,
			width: () => width,
			height: () => height,
		}),
		drawReach: bubbleReach(width, FOUND_SAYS_SIZE, longest),
		onEnterFrame: () => {
			if (!near()) return
			const tick = world.ticks()
			// Just up: something to say; to anyone running as them, their own.
			if (selfNear() && found.toSelf) setSays(found.toSelf)
			else if (!up())
				setSays(waiting.says[Math.floor(tick / 7) % waiting.says.length])
			setUpUntil(tick + FOUND_SIT_AFTER)
		},
		draw: ({ ctx, image }) => {
			// The seat, under them, sat or stood in front of it.
			const seatTop = height - seat.height
			paintPicture(
				ctx,
				image,
				seat.asset,
				Math.round((width - seat.width) / 2),
				seatTop,
				seat.width,
				seat.height,
			)
			if (up()) {
				paintPicture(ctx, image, waiting.up, 0, 0, width, height)
				paintBubble(ctx, says(), { width, size: FOUND_SAYS_SIZE })
				return
			}
			const sit = sprite.sit && image(sprite.sit)
			if (!sprite.sit || !sit) return
			const sitHeight = sit.height * RUNNER_SCALE
			paintPicture(
				ctx,
				image,
				sprite.sit,
				0,
				seatTop + waiting.sink - sitHeight,
				sit.width * RUNNER_SCALE,
				sitHeight,
			)
		},
	})
}

export function createRunDirector(world: World) {
	const member = world.runDirector
	const frame = volunteerFrame(member, 'runDirector')
	const runner = runners[member][0]
	const size = poseSize(frame, runner())
	return createFixture({
		id: 'run-director',
		type: 'run-director',
		sink: RUN_DIRECTOR_SINK,
		x: START_X + RUN_DIRECTOR_PAST,
		width: size.width,
		height: size.height,
		world,
		frames: [frame],
		// Turned round to face everyone on the line, the bubble turned back.
		xScale: -1,
		// "3", "2", "1" and "Go!", the biggest.
		drawReach: bubbleReach(size.width, 30, 3),
		draw: ({ ctx, drawDefault }) => {
			drawDefault()
			const word = countdownWord(world)
			if (word)
				paintBubble(ctx, word, {
					width: size.width,
					size: word === 'Go!' ? 30 : 26,
					mirrored: true,
				})
		},
	})
}

/**
 * The course's purple sign by the start, the site's purple board (see
 * `TitleSign` in the web app) at twice its pixel size, lettered the same way:
 * gold, in Jersey 10.
 */
/**
 * The roadblock at the far left of the course: across the way, just where
 * anyone running the wrong way is stopped (`LEFT_EDGE`).
 */
export function createRoadblock(world: World) {
	return createFixture({
		id: 'roadblock',
		type: 'sign',
		x: LEFT_EDGE - HITBOX_HALF_WIDTH - ROADBLOCK_WIDTH / 2,
		width: ROADBLOCK_WIDTH,
		height: ROADBLOCK_HEIGHT,
		sink: 2,
		world,
		frames: [ROADBLOCK],
	})
}

export function createParkrunSign(world: World, x: number) {
	return createFixture({
		id: 'parkrun-sign',
		type: 'sign',
		x,
		// Just off the back of the path.
		sink: 4 - PATH_BACK,
		width: 140,
		height: 70,
		world,
		frames: [world.course.look?.sign ?? purpleSignAsset],
		draw: ({ ctx, drawDefault }) => {
			drawDefault()
			// On the board's face, 112 by 64 from (2, 2), in the middle.
			const name = world.course.name
			const size = signLetters(name)
			ctx.font = `${size}px ${FONT_SIGN}`
			ctx.fillStyle = world.course.look?.signInk ?? '#f8b832'
			const lines = wrapLines(ctx, name, 112)
			const line = size * 0.85
			const drop = signWraps(name) ? 6 : 0
			const top = 2 + (64 - lines.length * line - drop) / 2 + drop
			lines.forEach((text, i) => {
				const across = 58 - ctx.measureText(text).width / 2
				fillLine(ctx, text, across, top + i * line, line)
			})
		},
	})
}

/** How far along the course a banner's poles are either side of its line: its slant across the path. */
const BANNER_SLANT = DEPTH_SLANT
/**
 * Tall enough for the bus to drive under: the cloth's lowest, at the near
 * pole, is this less 50 px off the ground (it hangs 34 px from the pole's top,
 * which stands on the path's near edge, 16 px below the line everyone runs
 * along), and the bus's roof is 142 px up, bobbing.
 */
const POLE_HEIGHT = 200
const POLE_WIDTH = 6
const CLOTH_HEIGHT = 34

/**
 * A banner across the course, for the start and the finish: a pole either
 * side of the path, the far one a little further along, so it crosses the
 * path at a slant and still faces you. The near pole is drawn in front of the
 * runners, and everything else behind them, so you run through it, over its
 * line on the ground.
 */
export function createBanner(world: World, x: number, text: string) {
	const width = BANNER_SLANT * 2 + 8
	const height = POLE_HEIGHT + PATH_BACK + PATH_FRONT
	/** Where the poles stand, in the banner's own pixels: just inside the path's edges. */
	const near = { x: 4, foot: height - 2 }
	const far = { x: width - 4, foot: height - PATH_BACK - PATH_FRONT + 2 }
	const angle =
		(Math.atan2(near.foot - far.foot, far.x - near.x) * 180) / Math.PI

	// The line on the ground, from the path's far edge to its near one, in
	// steps a pixel (two of the screen's) high.
	const linePath = new Path2D()
	const top = height - PATH_BACK - PATH_FRONT
	for (let y = top; y < height; y += 2) {
		const t = (y - top) / (height - top)
		const middle = far.x + (near.x - far.x) * t
		linePath.rect(Math.round(middle / 2) * 2 - 6, y, 12, 2)
	}
	// The cloth's checks, the dark ones, 6 px each, from the inside of its
	// border.
	const clothWidth = far.x - near.x
	const checks = new Path2D()
	for (let row = -1; row * 6 + 3 < CLOTH_HEIGHT; row++)
		for (let column = -1; column * 6 + 3 < clothWidth; column++)
			if ((row + column) % 2 !== 0)
				checks.rect(3 + column * 6, 3 + row * 6, 6, 6)
	const slope = Math.tan((angle * Math.PI) / 180)
	const paintCloth = (ctx: CanvasRenderingContext2D) => {
		ctx.save()
		ctx.beginPath()
		ctx.rect(0, 0, clothWidth, CLOTH_HEIGHT)
		ctx.clip()
		ctx.fillStyle = 'white'
		ctx.fillRect(0, 0, clothWidth, CLOTH_HEIGHT)
		ctx.fillStyle = BANNER_INK
		ctx.fill(checks)
		ctx.restore()
		ctx.fillStyle = BANNER_INK
		ctx.fillRect(0, 0, clothWidth, 3)
		ctx.fillRect(0, CLOTH_HEIGHT - 3, clothWidth, 3)
		ctx.fillRect(0, 0, 3, CLOTH_HEIGHT)
		ctx.fillRect(clothWidth - 3, 0, 3, CLOTH_HEIGHT)
		// Its words on a dark patch, 8 px either side of them and 4 px over,
		// in the middle of the inside of its border.
		ctx.font = CLOTH_FONT
		const patchWidth = ctx.measureText(text).width + 16
		const patchLeft = 3 + (clothWidth - 6 - patchWidth) / 2
		const patchTop = 3 + (CLOTH_HEIGHT - 6 - 24) / 2
		ctx.fillRect(patchLeft, patchTop, patchWidth, 24)
		ctx.fillStyle = '#ffd23f'
		fillLine(ctx, text, patchLeft + 8, patchTop + 4, 20)
	}
	const across = createFixture({
		id: `banner-${text}`,
		type: 'banner',
		x,
		// Its bottom is the path's near edge.
		sink: PATH_FRONT,
		width,
		height,
		world,
		draw: ({ ctx }) => {
			ctx.save()
			ctx.globalAlpha *= 0.85
			ctx.fillStyle = 'white'
			ctx.fill(linePath)
			ctx.restore()
			paintPole(ctx, far.x - POLE_WIDTH / 2, far.foot - POLE_HEIGHT)
			// The cloth, sloping up to the far pole's top: painted every time,
			// sloped, as a sloped picture of it painted once comes out blurred,
			// its words above all. A few rects and a word, so cheap.
			ctx.translate(near.x, near.foot - POLE_HEIGHT)
			ctx.transform(1, -slope, 0, 1, 0, 0)
			paintCloth(ctx)
		},
	})

	const nearPole = createFixture({
		id: `banner-${text}-pole`,
		type: 'banner-front',
		x: x - BANNER_SLANT,
		sink: PATH_FRONT - 2,
		width: POLE_WIDTH,
		height: POLE_HEIGHT,
		world,
		draw: ({ ctx }) => paintPole(ctx, 0, 0),
	})

	return [across, nearPole]
}

/** A banner's cloth's border, its dark checks and the patch its words are on. */
const BANNER_INK = '#0f1f29'
/** What a banner's lettered in. */
const CLOTH_FONT = `20px ${FONT_PIXEL}`

/** A banner's pole, grey, darker down its left, painted with its top left at (`x`, `y`). */
function paintPole(ctx: CanvasRenderingContext2D, x: number, y: number) {
	ctx.fillStyle = '#9aa3a8'
	ctx.fillRect(x, y, POLE_WIDTH, POLE_HEIGHT)
	ctx.fillStyle = '#5f686d'
	ctx.fillRect(x, y, 2, POLE_HEIGHT)
}

export function createObstacle(world: World, state: ObstacleState, i: number) {
	const o = state.obstacle
	const id = `${o.kind}-${i}`
	switch (o.kind) {
		case 'rock': {
			// Or the course's own, in its place, taken in turn: those for where
			// it is, if they're only for some of the course.
			const own = world.course.look?.rocks?.filter(
				(r) =>
					o.x >= (r.from ?? Number.NEGATIVE_INFINITY) &&
					o.x < (r.to ?? Number.POSITIVE_INFINITY),
			)
			const art = own?.length
				? own[
						world.obstacles
							.filter((s) => s.obstacle.kind === 'rock')
							.indexOf(state) % own.length
					]
				: undefined
			const width = art?.width ?? ROCK.width
			const height = art?.height ?? ROCK_BOX_HEIGHT
			const src = art?.asset ?? ROCK.asset
			// Up on the skyline, sunk into the ridge it's on, rather than
			// perched on it, with nothing behind it.
			const skyline = world.course.skyline?.some(
				(s) => o.x >= s.from && o.x < s.to,
			)
			return createScoopable({
				id,
				type: 'hazard',
				x: o.x,
				sink: skyline ? SKYLINE_SINK : 3,
				width,
				height,
				world,
				state,
				draw: ({ ctx, image }) => {
					const loaded = image(src)
					if (!loaded) return
					// Recoloured as the course has its rocks, at its own size. The
					// game's own rock is a pixel taller than its box, its peak just
					// over the top.
					const rock = filtered(src, loaded, world.course.look?.rock)
					const drawn = art ?? ROCK
					if (!art) ctx.translate(0, height - ROCK.height)
					ctx.scale(drawn.width / rock.width, drawn.height / rock.height)
					ctx.drawImage(
						rock.art,
						-rock.pad,
						-rock.pad,
						rock.width + rock.pad * 2,
						rock.height + rock.pad * 2,
					)
				},
			})
		}
		case 'cone': {
			// Or the course's own in its place, knocked over all the same: a
			// wet floor sign.
			const own = world.course.look?.cone
			const width = own?.width ?? CONE_WIDTH
			const height = own?.height ?? CONE_HEIGHT
			const picture = own?.asset ?? cone
			// Knocked over: tipped forward onto its side, and skidding on a
			// little way. `flown` isn't a signal: reading the tick keeps it
			// up to date.
			const knocked = () =>
				world.ticks() >= 0 && state.used && !state.scooped
					? world.ticks() - (state.flown ?? world.ticks())
					: undefined
			const tipped = (since: number) => {
				const tip = Math.min(1, since / CONE_TIPS)
				const skid = Math.min(1, since / CONE_SKIDS)
				const slid = CONE_SKID * (1 - (1 - skid) ** 2)
				return { slid: Math.round(slid), turn: Math.round(90 * tip) }
			}
			return createScoopable({
				id,
				type: 'hazard',
				x: o.x,
				// Up on a platform, if it's on one.
				sink: 1 - (o.height ?? 0),
				width,
				height,
				world,
				state,
				draw: ({ ctx, image }) => {
					const since = knocked()
					const crumbled = own?.crumbled
					if (since !== undefined && crumbled) {
						// Squashed down, from its top, into a heap of itself.
						if (since >= CONE_CRUMBLES) {
							paintPicture(ctx, image, crumbled, 0, 0, width, height)
							return
						}
						const squash = 1 - since / CONE_CRUMBLES
						const tall = Math.max(1, Math.round(height * squash))
						paintPicture(ctx, image, picture, 0, height - tall, width, tall)
						return
					}
					if (since !== undefined) {
						// Over its bottom right corner.
						const { slid, turn } = tipped(since)
						ctx.translate(width + slid, height)
						ctx.rotate((turn * Math.PI) / 180)
						ctx.translate(-width, -height)
					}
					paintPicture(ctx, image, picture, 0, 0, width, height)
				},
				// Knocked over, it tips over its corner, up past its top on the
				// way, and lies on its side, slid on past its box.
				drawReach: {
					top: Math.ceil(Math.hypot(width, height) - height),
					right: CONE_SKID + height,
				},
			})
		}
		case 'branch': {
			// Never skewed to a slope. Its limb's row on the line everyone runs
			// along, on the ground where the limb crosses it, so it's as low
			// as it is to duck under on a hill too; and the tree stood on the
			// ground under its trunk, up or down from that, the limb meeting
			// it a little higher or lower up its trunk.
			const { groundY } = world.terrain
			const middle = groundY(o.x + BRANCH_TREE_ALONG)
			const settle = groundY(o.x) - middle
			const lie = `translateY(${settle}px)`
			const standing = `translateY(${groundY(o.x - BRANCH_CROSS + BRANCH_TRUNK) - middle}px)`
			// Recoloured, and cut, by its Draw Hooks, which keep it pale or grey
			// on WebKit too.
			const foliage = world.course.look?.foliage
			// The course's own tree and limb, if it has them: autumn's.
			const art = world.course.look?.branch ?? {
				tree: lowBranchTreeAsset,
				limb: lowBranchLimbAsset,
			}
			const knocked = () => world.ticks() >= 0 && !!state.scooped
			// Jumping it: its near end's drawn behind you, not over you.
			const over = () =>
				world.ticks() >= 0 &&
				Math.abs(world.body.x - o.x) < BRANCH_OVER_REACH &&
				world.body.feetY < groundY(o.x) - BRANCH_LIMB_HEIGHT
			const where = {
				x: o.x + BRANCH_TREE_ALONG,
				width: BRANCH_TREE_WIDTH,
				height: BRANCH_TREE_HEIGHT,
				sink: BRANCH_TREE_HEIGHT - BRANCH_LINE_ROW,
				world,
			}
			const lieOrigin = { x: BRANCH_CROSS, y: BRANCH_LINE_ROW }
			/** Its limb, flying, spins round where it crosses the path, at its top. */
			const spin = { x: BRANCH_CROSS, y: BRANCH_LINE_ROW - BRANCH_LIMB_HEIGHT }
			const paintLimb = (
				ctx: CanvasRenderingContext2D,
				image: DrawPainting['image'],
			) =>
				paintPixelArt(
					ctx,
					image,
					art.limb,
					BRANCH_TREE_WIDTH,
					BRANCH_TREE_HEIGHT,
					foliage,
				)
			/** Its limb, still on the tree: the part of it from `clip.left` to `clip.right` across. */
			const part = (options: {
				suffix: string
				type: string
				clip: { left: number; right: number }
				shown: () => boolean
			}) => {
				const { clip } = options
				return createFixture({
					id: `${id}${options.suffix}`,
					type: options.type,
					...where,
					draw: ({ ctx, image }) => {
						ctx.beginPath()
						ctx.rect(clip.left, 0, clip.right - clip.left, BRANCH_TREE_HEIGHT)
						ctx.clip()
						paintLimb(ctx, image)
					},
					style: () => ({
						transform: lie,
						'transform-origin': `${lieOrigin.x}px ${lieOrigin.y}px`,
						visibility: options.shown() ? 'visible' : 'hidden',
					}),
				})
			}
			const back = { left: BRANCH_CROSS, right: BRANCH_TREE_WIDTH }
			const near = { left: 0, right: BRANCH_CROSS }
			return [
				// The tree, behind the path: behind everyone, the bus too. A
				// note pinned to its trunk, over where its limb comes off it,
				// an arrow drawn on it, down; left there once the bus has
				// knocked the limb off.
				createFixture({
					id: `${id}-tree`,
					type: 'hazard',
					...where,
					draw: ({ ctx, image }) => {
						paintPixelArt(
							ctx,
							image,
							art.tree,
							BRANCH_TREE_WIDTH,
							BRANCH_TREE_HEIGHT,
							foliage,
						)
						ctx.translate(BRANCH_NOTE.left, BRANCH_NOTE.top)
						paintPixelArt(
							ctx,
							image,
							duckNote,
							DUCK_NOTE_WIDTH,
							DUCK_NOTE_HEIGHT,
						)
					},
					style: () => ({ transform: standing }),
				}),
				// Its limb: the back of it behind everyone; its near end over a
				// runner under it, or behind one jumping it. Knocked off by the
				// bus, all of it, flying, in front, its box going with it.
				part({
					suffix: '-limb',
					type: 'hazard',
					clip: back,
					shown: () => !knocked(),
				}),
				part({
					suffix: '-limb-near',
					type: 'hazard-front',
					clip: near,
					shown: () => !knocked() && !over(),
				}),
				part({
					suffix: '-limb-near-behind',
					type: 'hazard',
					clip: near,
					shown: () => !knocked() && over(),
				}),
				createScoopable({
					id: `${id}-limb-flying`,
					type: 'hazard-front',
					...where,
					state,
					spin,
					lie: { transform: lie, origin: lieOrigin },
					draw: ({ ctx, image }) => paintLimb(ctx, image),
					style: () => ({
						visibility: knocked() ? 'visible' : 'hidden',
					}),
				}),
			]
		}
		case 'hurdle':
			// One in each lane, across the track. Only the runner's own is run into.
			return HURDLE_LANES.map((lane, n) => {
				// Knocked over: the runner's own once run into, or flattened by
				// the bus (which sets `used` too), and every other lane's as the
				// bus's scoop reaches it. Neither's a signal: reading the tick
				// keeps it up to date.
				const knocked = () =>
					world.ticks() >= 0 &&
					(lane.running
						? state.used
						: world.bus.frontX >= o.x + lane.along - 14)
				const tipping = hurdleTipping()
				return createFixture({
					id: `${id}-${n}`,
					type: lane.front ? 'hazard-front' : 'hazard',
					x: o.x + lane.along,
					sink: lane.sink,
					...hurdleSize(lane.depth, o.tall),
					world,
					draw: ({ ctx }) =>
						paintHurdle(
							ctx,
							lane.depth,
							o.tall ?? false,
							tipping(knocked(), world.ticks()),
						),
					drawReach: hurdleReach(lane.depth, o.tall),
				})
			})
		case 'kids': {
			const width = kidsWidth(o.count)
			const paintKids = kidsPainter(o.count)
			return createScoopable({
				id,
				type: 'hazard',
				x: o.x,
				width,
				height: KIDS_HEIGHT,
				world,
				state,
				draw: ({ ctx }) => {
					paintKids(ctx, (Math.max(0, world.ticks()) * TICK_MS) / 1000)
				},
				drawReach: KIDS_REACH,
			})
		}
		case 'vent':
			// Right across the path, its foot just in from its near edge: at its
			// middle, where everyone runs, it's where it's run into, and as high.
			return createFixture({
				id,
				type: 'hazard',
				x: o.x,
				// A pixel of its own higher, a cell: up off the roof's front edge.
				sink: ROOFTOP_VENT_FRONT - 2,
				width: VENT_WIDTH,
				height: VENT_HEIGHT,
				world,
				draw: ({ ctx, image }) => {
					const vent = image(rooftopVent)
					if (vent) ctx.drawImage(vent.image, 0, 0, VENT_WIDTH, VENT_HEIGHT)
				},
			})
		case 'steam':
			// A geyser, on an alien planet.
			if (isGeyser(world, o.x))
				return createFixture({
					id,
					type: 'hazard',
					x: o.x,
					sink: 6,
					width: GEYSER.width,
					height: GEYSER.height,
					world,
					// When it blew isn't a signal: reading the tick keeps it up to date.
					draw: ({ ctx }) =>
						paintGeyser(
							ctx,
							Math.max(0, world.ticks()),
							world.ticks() >= 0 ? state.flown : undefined,
							Math.round(o.x) % 60,
						),
					drawReach: GEYSER_REACH,
				})
			if (o.giant)
				return createFixture({
					id,
					type: 'hazard',
					x: o.x,
					sink: 10,
					width: GIANT_VENT_WIDTH,
					height: GIANT_VENT_HEIGHT,
					world,
					// When it puffed isn't a signal: reading the tick keeps it up to date.
					draw: ({ ctx }) =>
						paintGiantVent(
							ctx,
							Math.max(0, world.ticks()),
							world.ticks() >= 0 ? state.flown : undefined,
						),
					drawReach: GIANT_VENT_REACH,
				})
			// A bouncy toadstool, squashing as it fires whoever's on it up.
			if (world.course.look?.bouncers) {
				const own = world.course.look.bouncer
				const width = own?.width ?? 44
				const height = own?.height ?? 32
				return createFixture({
					id,
					type: 'hazard',
					x: o.x,
					sink: 2,
					width,
					height,
					world,
					draw: ({ ctx, image }) =>
						paintBouncer(
							ctx,
							image,
							own?.asset ?? bouncyToadstool,
							width,
							height,
							world.ticks(),
							state.flown,
						),
				})
			}
			return createFixture({
				id,
				type: 'hazard',
				x: o.x,
				sink: 8,
				width: STEAM_VENT_WIDTH,
				height: STEAM_VENT_HEIGHT,
				world,
				draw: ({ ctx, image }) =>
					paintSteamVent(
						ctx,
						image,
						steamVentAsset,
						world.ticks(),
						state.flown,
						Math.round(o.x) % 60,
					),
				drawReach: STEAM_VENT_REACH,
			})
		case 'hands':
			// In front of whoever's on them: clutching their ankles.
			return createFixture({
				id,
				type: 'hazard-front',
				x: o.x,
				sink: CELL_SINK,
				width: HANDS_WIDTH,
				height: HANDS_HEIGHT,
				world,
				// When they grabbed isn't a signal: reading the tick keeps it up to date.
				draw: ({ ctx }) =>
					paintHands(
						ctx,
						Math.max(0, world.ticks()),
						world.ticks() >= 0 ? state.flown : undefined,
					),
			})
		case 'swampman':
			return createFixture({
				id,
				type: 'hazard',
				x: o.x,
				sink: SWAMP_POOL_HEIGHT / 2,
				width: SWAMP_POOL_WIDTH,
				height: SWAMP_DRAWN,
				world,
				draw: ({ ctx }) => paintSwampMan(ctx, o.x, Math.max(0, world.ticks())),
			})
		case 'sewage': {
			// From the street over it, down through the rock, to the floor.
			const floor = world.terrain.groundY(o.x)
			const ceiling = world.course.cave?.ceiling(o.x) ?? floor - 300
			const street = world.course.cave?.surface(o.x)
			const top = street === undefined ? ceiling - 60 : street + STREET_GRATE
			return createFixture({
				id,
				type: 'hazard',
				x: o.x,
				width: SEWAGE_WIDTH,
				height: floor - top,
				world,
				draw: ({ ctx }) =>
					paintSewage(
						ctx,
						o.x,
						Math.max(0, world.ticks()),
						ceiling - top,
						floor - top,
					),
			})
		}
		case 'tourists': {
			// Their feet on the path's middle, each on the ground where they are.
			const { groundY } = world.terrain
			const drop = (along: number) =>
				Math.round(groundY(o.x + along) - groundY(o.x))
			// Nearer, down the path, if the course has them so.
			const nearer = world.course.look?.touristsNearer ?? 0
			const width = touristsWidth(o.count)
			const height = TOURISTS_HEIGHT + TOURISTS_DEPTH_ROOM
			const paintTourists = touristsPainter(o.x, o.count, drop)
			return createScoopable({
				id,
				type: 'hazard',
				x: o.x,
				width,
				height,
				sink: TOURISTS_DEPTH_ROOM - nearer,
				world,
				state,
				draw: ({ ctx, image }) => {
					paintTourists(ctx, image)
				},
			})
		}
		case 'cyclist':
			return createCyclist(world, state, o, id)
		case 'tombstone':
			return createScoopable({
				id,
				type: 'hazard',
				x: o.x,
				sink: TOMBSTONE_SINK,
				width: TOMBSTONE.width,
				height: TOMBSTONE.height,
				world,
				state,
				draw: ({ ctx, image }) => {
					paintPicture(
						ctx,
						image,
						TOMBSTONE.asset,
						0,
						0,
						TOMBSTONE.width,
						TOMBSTONE.height,
					)
				},
			})
		case 'zombie':
			return createZombie(world, state, o, id)
		case 'spider':
			return createSpider(world, state, o, id)
		case 'stalactite':
			return createStalactite(world, state, o, id)
		case 'mummy':
			return createMummy(world, state, o, id)
		case 'boulder':
			return createBoulders(world, o, id)
		case 'sandfall':
			return createSandfall(world, state, o, id)
		case 'geese':
			return createFixture({
				id,
				type: 'hazard',
				x: o.x,
				width: geeseWidth(o.count),
				height: GEESE_HEIGHT,
				world,
				// Neither `flown` nor the tick they peck by is a signal: reading
				// the tick keeps both up to date.
				draw: ({ ctx, image }) =>
					paintGeese(
						ctx,
						image,
						o.x,
						o.count,
						world.ticks(),
						world.ticks() >= 0 ? state.flown : undefined,
						world.course.look?.geese,
						world.course.look?.geeseArt,
					),
				// Flown off ahead and up, far out of their box.
				drawReach: geeseReach(o.count),
			})
		case 'pothole':
			return createFixture({
				id,
				type: 'mud',
				x: o.x,
				width: o.width,
				height: POTHOLE_HEIGHT,
				// Into the track, around the line everyone runs along.
				sink: POTHOLE_HEIGHT - POTHOLE_ABOVE,
				world,
				draw: ({ ctx }) =>
					paintPothole(ctx, o.width, world.course.look?.pothole),
			})
		case 'mud':
			return createFixture({
				id,
				type: 'mud',
				x: o.x,
				width: o.width,
				height: 40,
				world,
				sink: 20,
				// Recoloured as it's painted, as WebKit's canvas can't filter what
				// a Draw Hook paints.
				draw: ({ ctx, image }) =>
					paintMud(ctx, image, world, o, world.course.look?.mud),
				drawReach: mudReach(o),
			})
		case 'gulls':
		case 'balloon':
		case 'storm':
		case 'turbine':
		case 'whale':
			return createSkyThing(world, state, o, id)
		case 'germ':
			return createGerm(world, state, o, id)
		case 'alien':
			return createAlien(world, state, o, id)
		case 'asteroid':
			return createAsteroid(world, o, id)
		case 'jellyfish':
			return createJellyfish(world, o, id)
		case 'shark':
			return createShark(world, state, o, id)
		case 'crocodile':
			return createCrocodile(world, state, o, id)
		case 'valve':
			// Raised a little off the floor, flapping open on the beat, and
			// as it fires someone up, its chevrons over it lighting up and
			// leaping: run onto it. The tick's a signal: reading it keeps it
			// beating; when it last fired someone isn't, and reading the tick
			// keeps that up to date.
			return createFixture({
				id,
				type: 'hazard',
				x: o.x,
				sink: VALVE_SINK,
				width: VALVE.width,
				height: VALVE.height,
				world,
				draw: ({ ctx, image }) =>
					paintValve(
						ctx,
						image,
						Math.max(0, world.ticks()),
						world.ticks() >= 0 ? state.flown : undefined,
					),
				drawReach: VALVE_REACH,
			})
		case 'snowman': {
			const burst = () =>
				world.ticks() >= 0 && state.flown !== undefined
					? world.ticks() - state.flown
					: undefined
			return createScoopable({
				id,
				type: 'hazard',
				x: o.x,
				sink: 3,
				width: SNOWMAN_WIDTH,
				height: SNOWMAN_DRAWN,
				world,
				state,
				// Burst, flying apart, then a heap. Neither's a signal: reading
				// the tick keeps it up to date.
				draw: ({ ctx, image }) => {
					paintSnowman(ctx, image, burst())
				},
			})
		}
	}
}

/** How far a heart valve sits down in the floor, its rim raised over it. */
const VALVE_SINK = 10

/** How long a popped Germ's burst is seen for. */
const GERM_BURST = 18

/**
 * A Germ, bobbing up and down where it floats, its spikes wriggling; popped,
 * a burst, and gone; scooped, flying. Drawn where `germHeight` says it is
 * by the tick, which is a signal: reading it keeps it bobbing.
 */
/** How long each sweep of a shark's tail lasts, cruising, and hunting. */
const SHARK_SWEEP = 18
const SHARK_SWEEP_FAST = 7

/**
 * A shark, swimming where its state says it is (see `sharks.ts`), facing
 * the way it's going, its tail sweeping, quicker hunting.
 */
function createShark(
	world: World,
	state: ObstacleState,
	o: Extract<Obstacle, { kind: 'shark' }>,
	id: string,
) {
	const swim = () => sharkSwim(world, { ...state, obstacle: o })
	return createController({
		frames: SHARK_FRAMES,
		init: () => ({
			id,
			type: 'zombie',
			...createObjectSignal(o.x - SHARK_WIDTH / 2, 'x'),
			...createObjectSignal(0, 'y'),
			width: () => SHARK_WIDTH,
			height: () => SHARK_HEIGHT,
			// Drawn facing left: turned round, going right.
			...createObjectSignal(1, 'xScale'),
			...createObjectSignal(0 as number | undefined, 'frame'),
			...createObjectSignal('pause' as 'play' | 'pause', 'state'),
		}),
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			// `sharkSwim` keeps it on the state, made the first time it's asked.
			const shark = state.swim ?? swim()
			$.setX(Math.round(shark.x - SHARK_WIDTH / 2))
			$.setY(Math.round(shark.y - SHARK_HEIGHT / 2))
			$.setXScale(shark.facing === 1 ? -1 : 1)
			const sweep = shark.mode === 'lurking' ? SHARK_SWEEP : SHARK_SWEEP_FAST
			$.setFrame(Math.floor(Math.max(0, world.ticks()) / sweep) % 2)
		},
	})
}

/** How long each of a jellyfish's pulses lasts. */
const JELLYFISH_PULSE = 26

/**
 * A jellyfish, drifting up and down in the sea, pulsing as it goes: by the
 * race's clock, so the same on every screen.
 */
function createJellyfish(
	world: World,
	o: Extract<Obstacle, { kind: 'jellyfish' }>,
	id: string,
) {
	const ground = world.terrain.groundY(o.x)
	return createController({
		frames: JELLYFISH_FRAMES,
		init: () => ({
			id,
			type: 'zombie',
			...createObjectSignal(o.x - JELLYFISH_WIDTH / 2, 'x'),
			...createObjectSignal(ground - o.low - JELLYFISH_BELL, 'y'),
			width: () => JELLYFISH_WIDTH,
			height: () => JELLYFISH_HEIGHT,
			...createObjectSignal(0 as number | undefined, 'frame'),
			...createObjectSignal('pause' as 'play' | 'pause', 'state'),
		}),
		onEnterFrame({ $ }) {
			const now = Math.max(0, world.ticks())
			$.setY(Math.round(ground - jellyfishHeight(o, now) - JELLYFISH_BELL))
			$.setFrame(Math.floor((now + o.x) / JELLYFISH_PULSE) % 2)
		},
	})
}

function createGerm(
	world: World,
	state: ObstacleState,
	o: Extract<Obstacle, { kind: 'germ' }>,
	id: string,
) {
	const ground = world.terrain.groundY(o.x)
	// A course's own, in its place: a ghost, in a haunted house.
	const own = world.course.look?.germ
	const frames = own?.frames ?? GERM_FRAMES
	const burstArt = own?.popped ?? GERM_POPPED
	const width = own?.width ?? GERM_SIZE
	const height = own?.height ?? GERM_SIZE
	return createController({
		frames: [...frames, burstArt],
		init: () => ({
			id,
			type: 'zombie',
			...createObjectSignal(o.x - width / 2, 'x'),
			...createObjectSignal(ground - o.low - height, 'y'),
			width: () => width,
			height: () => height,
			frames: () => frames,
			...createObjectSignal(0, 'rotation'),
			...createObjectSignal(220, 'frameInterval'),
			...createObjectSignal('play' as 'play' | 'pause', 'state'),
		}),
		// Its body till it's popped, then its burst, growing and fading from
		// the middle.
		draw({ ctx, drawDefault, image }) {
			if (!gone()) drawDefault()
			const since = popped()
			const burst = since === undefined ? undefined : image(burstArt)
			if (since === undefined || !burst) return
			const size = GERM_SIZE * (1 + since / GERM_BURST)
			const at = (width - size) / 2
			ctx.globalAlpha *= 1 - since / GERM_BURST
			ctx.drawImage(burst.image, at, height - GERM_SIZE + at, size, size)
		},
		onEnterFrame({ $ }) {
			const now = world.ticks()
			const bottom = ground - germHeight(o, Math.max(0, now))
			if (state.scooped) {
				const flight = scoopFlight(state.scooped, now)
				$.setX(o.x - width / 2 + flight.x)
				$.setY(bottom - height + flight.y)
				$.setRotation(flight.spin)
				return
			}
			$.setX(o.x - width / 2)
			$.setY(bottom - height)
		},
	})
	/** Popped, its body gone. */
	function gone() {
		return state.used && state.flown !== undefined
	}
	/** How long since it was popped, while its burst's still showing. */
	function popped() {
		const now = world.ticks()
		if (!state.used || state.flown === undefined || state.scooped) return
		const since = now - state.flown
		return since >= 0 && since < GERM_BURST ? since : undefined
	}
}

/** How tall a flock of gulls' box is: room round them to wheel about in. */
const GULLS_HEIGHT = 120

/** The sky's Obstacles' kinds, out over the sea: see `sky`. */
type SkyObstacle = Extract<
	Obstacle,
	{ kind: 'gulls' | 'balloon' | 'storm' | 'turbine' | 'whale' }
>

/**
 * Something in the sky over the sea, drawn where `sky` says it is by the
 * tick, which is a signal: reading it keeps it moving.
 */
function createSkyThing(
	world: World,
	state: ObstacleState,
	o: SkyObstacle,
	id: string,
) {
	const line = world.terrain.groundY(o.x)
	const now = () => Math.max(0, world.ticks())
	const at = (
		box: { x: number; y: number; width: number; height: number },
		draw: (painting: DrawPainting) => void,
		y?: () => number,
	) =>
		createController({
			init: () => ({
				id,
				type: 'hazard',
				x: () => box.x,
				...createObjectSignal(box.y, 'y'),
				width: () => box.width,
				height: () => box.height,
			}),
			draw,
			onEnterFrame: y ? ({ $ }) => $.setY(y()) : undefined,
		})
	switch (o.kind) {
		case 'gulls': {
			// Room round them to wheel about in, and to scatter out of.
			const width = o.count * 34 + 80
			const left = o.x - width / 2
			const top = line - o.height - 60
			const gulls = () =>
				gullsAt(o, line, now(), world.ticks() >= 0 ? state.flown : undefined)
			// Scattered, they fly up and back out of it.
			const drawn = gullsDrawn(o, line)
			return createController({
				drawReach: {
					left: Math.max(0, left - drawn.left),
					top: Math.max(0, top - drawn.top),
					right: Math.max(0, drawn.right - (left + width)),
					bottom: Math.max(0, drawn.bottom - (top + GULLS_HEIGHT)),
				},
				init: () => ({
					id,
					type: 'hazard',
					x: () => left,
					y: () => top,
					width: () => width,
					height: () => GULLS_HEIGHT,
				}),
				draw: ({ ctx, image }) => {
					for (const gull of gulls())
						paintPicture(
							ctx,
							image,
							gullPicture(gull.flap),
							gull.x - left - GULL_WIDTH / 2,
							gull.y - top - GULL_HEIGHT / 2,
							GULL_WIDTH,
							GULL_HEIGHT,
						)
				},
			})
		}
		case 'balloon':
			return at(
				{
					x: o.x - BALLOON_WIDTH / 2,
					y: balloonAt(o, line, 0).top,
					width: BALLOON_WIDTH,
					height: BALLOON_HEIGHT,
				},
				({ ctx, image }) => paintBalloon(ctx, image, o.x),
				() => balloonAt(o, line, now()).top,
			)
		case 'storm': {
			const { top, bottom } = stormAt(o, line, 0)
			const storm = () => stormAt(o, line, now())
			const reach = line - bottom + 18
			return at(
				{
					x: o.x - STORM_WIDTH / 2,
					y: top,
					width: STORM_WIDTH,
					height: line - top,
				},
				({ ctx, image }) =>
					paintStorm(ctx, image, { ...storm(), now: now(), reach }),
			)
		}
		case 'turbine': {
			const reach = TURBINE_BLADE + 4
			return at(
				{
					x: o.x - reach,
					y: line - o.height - reach,
					width: reach * 2,
					height: reach + o.height,
				},
				({ ctx }) =>
					paintTurbine(ctx, turbineAt(o, line, now()).angles, o.height + 10),
			)
		}
		case 'whale': {
			const whale = () => whaleAt(o, line, now())
			return at(
				{
					x: o.x - WHALE_WIDTH / 2,
					y: line - o.height,
					width: WHALE_WIDTH,
					height: o.height + WHALE_HEIGHT,
				},
				({ ctx, image }) =>
					paintWhale(ctx, image, {
						...whale(),
						height: o.height,
						now: now(),
					}),
			)
		}
	}
}

export function createBoost(world: World, state: BoostState, i: number) {
	const o = state.boost
	const id = `${o.kind}-${i}`
	switch (o.kind) {
		case 'fika': {
			const art = FIKA_SIZE[o.item]
			return createFixture({
				id,
				type: 'boost',
				x: o.x,
				width: art.width,
				height: art.height,
				sink: -o.height,
				world,
				lift: (age) => Math.round(Math.sin(age / 9) * 3),
				draw: ({ ctx, image }) => {
					const picture = image(fikaPicture(o.item))
					if (picture) ctx.drawImage(picture.image, 0, 0, art.width, art.height)
				},
				// Picked up: gone. `used` isn't a signal, so this reads the tick.
				style: () => ({
					visibility: world.ticks() >= 0 && state.used ? 'hidden' : 'visible',
				}),
			})
		}
		case 'barcode':
			return createFixture({
				id,
				type: 'boost',
				x: o.x,
				width: BARCODE_WIDTH,
				height: BARCODE_TALL,
				sink: -o.height,
				world,
				lift: (age) => Math.round(Math.sin(age / 9) * 3),
				frames: [barcodeAsset],
				// Scanned: gone. `used` isn't a signal, so this reads the tick.
				style: () => ({
					visibility: world.ticks() >= 0 && state.used ? 'hidden' : 'visible',
				}),
			})
		case 'pumpkin':
			return createFixture({
				id,
				type: 'boost',
				x: o.x,
				sink: 1,
				width: PUMPKIN_WIDTH,
				height: PUMPKIN_HEIGHT,
				world,
				frames: [PUMPKINS[o.carving - 1] ?? PUMPKINS[0]],
				// Picked up: gone, onto someone's head.
				style: () => ({
					visibility: world.ticks() >= 0 && state.used ? 'hidden' : 'visible',
				}),
			})
		case 'hat': {
			// Bobbing, glowing, plainly something to have.
			const art = hatArt({ kind: o.hat })
			return createFixture({
				id,
				type: 'boost',
				x: o.x,
				width: art.width,
				height: art.height,
				sink: -o.height,
				world,
				lift: (age) => Math.round(Math.sin(age / 9) * 3),
				draw: ({ ctx, image }) => {
					paintHatGlow(ctx, art.width, art.height)
					paintHat(ctx, image, { kind: o.hat }, 0, 0, { now: world.ticks() })
				},
				drawReach: HAT_GLOW_OUT,
				// Picked up: gone, onto someone's head.
				style: () => ({
					visibility: world.ticks() >= 0 && state.used ? 'hidden' : 'visible',
				}),
			})
		}
		case 'cheer': {
			const frame = volunteerFrame(o.member, 'marshal')
			const runner = runners[o.member][0]
			const size = poseSize(frame, runner())
			// Marshals' signs point left, the way the header's runners go. Turned
			// round, they point on along the course, and face the runner coming.
			return createFixture({
				id,
				type: 'cheerer',
				sink: VOLUNTEER_SINK,
				x: o.x,
				width: size.width,
				height: size.height,
				world,
				frames: [frame],
				xScale: -1,
				// "Go", and whoever's cheered on's name.
				drawReach: bubbleReach(
					size.width,
					18,
					'Go !'.length +
						Math.max(
							world.runner.name.length,
							...world.racers.map((r) => r.runner.name.length),
						),
				),
				draw: ({ ctx, drawDefault }) => {
					drawDefault()
					if (state.cheering() > 0)
						paintBubble(ctx, `Go ${state.cheered || world.runner.name}!`, {
							width: size.width,
							size: 18,
							mirrored: true,
						})
				},
			})
		}
		case 'gate': {
			// Or the course's own in its place: a shower over the road, its
			// back behind whoever goes through, its front over them.
			const own = world.course.look?.gate
			if (own) return createOwnGate(world, o, id, own)
			// At the edge of the piste, red at its back, behind whoever goes
			// past it, blue at its front, in front of them: in turn, so the
			// course weaves past them. Flapping, gone past.
			return createFixture({
				id,
				type: o.colour === 'red' ? 'banner' : 'banner-front',
				x: o.x,
				sink: o.colour === 'red' ? 4 - PATH_BACK : PATH_FRONT - 4,
				width: GATE_WIDTH,
				height: GATE_HEIGHT,
				world,
				// Flapping from when it was gone past.
				draw: ({ ctx }) =>
					paintGate(
						ctx,
						o.colour,
						state.cheering() > 0
							? (GATE_FLAP_TICKS - state.cheering()) * TICK_MS
							: undefined,
					),
			})
		}
		case 'ring': {
			// Its far half behind whoever's going through it, its near half in
			// front of them; lit up, as someone does.
			const half = (side: 'near' | 'far') =>
				createFixture({
					id: `${id}-${side}`,
					type: side === 'near' ? 'hazard-front' : 'boost',
					x: o.x,
					width: RING_WIDTH,
					height: RING_HEIGHT,
					sink: RING_HEIGHT / 2 - o.height,
					world,
					draw: ({ ctx, image }) =>
						paintRing(ctx, image, side, state.cheering() > 0),
				})
			return [half('far'), half('near')]
		}
	}
}

/**
 * A tree with one low branch reaching back over the path, at head height:
 * 56 px off the ground at its lowest, so duck under it. Its trunk stands at
 * the back of the path (the art's foot, 258, is the middle of it), so the
 * runner goes past it, not through it.
 */

/** A traffic cone's size, drawn; and knocked over, how long it takes to tip, how far it skids, and for how long. */
const CONE_WIDTH = 16
const CONE_HEIGHT = 22
const CONE_TIPS = 6
const CONE_SKID = 40
const CONE_SKIDS = 18
/** A sandcastle, run into: how long it takes to squash down flat. */
const CONE_CRUMBLES = 6
/** How long a knocked-off hat's seen flying. */
const HAT_FLIES = 50

/**
 * Hats knocked off racers' heads, one for each racer: up and away behind
 * them, from where their head was, spinning and fading. (A hat on someone's
 * head is drawn with them: see `createPlayer`.)
 */
export function createHats(world: World) {
	return world.racers.map((racer) => {
		const [flying, setFlying] = createSignal<Hat>()
		/** Where it came off. */
		let from = { x: 0, y: 0 }
		let lostAt = -1
		return createController({
			init: () => ({
				id: `hat-${racer.id}`,
				type: 'hat',
				...createObjectSignal(0, 'x'),
				...createObjectSignal(0, 'y'),
				...createObjectSignal(0, 'rotation'),
				...createObjectSignal({} as JSX.CSSProperties, 'style'),
				width: () => (flying() ? hatArt(flying() as Hat).width : 0),
				height: () => (flying() ? hatArt(flying() as Hat).height : 0),
			}),
			draw({ ctx, image }) {
				const hat = flying()
				if (hat) paintHat(ctx, image, hat, 0, 0, { now: world.ticks() })
			},
			// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
			sleeps: false,
			onEnterFrame({ $ }) {
				const { body } = racer
				const lost = body.lostHat
				const since = lost ? world.ticks() - lost.at : HAT_FLIES
				if (!lost || since >= HAT_FLIES || since < 0) {
					if (flying()) setFlying(undefined)
					return
				}
				if (lost.at !== lostAt) {
					lostAt = lost.at
					const art = hatArt(lost.hat)
					const head = headAt.get(body) ?? {
						x: body.x,
						y: body.feetY - racer.runner.sprite.height * RUNNER_SCALE,
					}
					from = { x: head.x - art.middle, y: head.y - art.crown }
					setFlying(lost.hat)
				}
				const flight = scoopFlight(
					{ at: lost.at, vx: -2 * body.facing },
					world.ticks(),
				)
				$.setX(from.x + flight.x)
				$.setY(from.y + flight.y * 0.6)
				$.setRotation(flight.spin)
				$.setStyle({ opacity: String(1 - since / HAT_FLIES) })
			},
		})
	})
}

/**
 * A Zombie: a club member, gone green and glowing, coming the wrong way,
 * slowly, and turning round and back short of a grave; scooped, it flies
 * off like anyone else.
 */
function createZombie(
	world: World,
	state: ObstacleState,
	o: Extract<Obstacle, { kind: 'zombie' }>,
	id: string,
) {
	const { sprite, filter } = zombieSprite(o)
	const ZOMBIE_WIDTH = sprite.width * RUNNER_SCALE
	const ZOMBIE_HEIGHT = sprite.height * RUNNER_SCALE
	return createController({
		frames: sprite.run,
		randomStartFrame: true,
		init: () => ({
			id,
			type: 'zombie',
			...createObjectSignal(o.x - ZOMBIE_WIDTH / 2, 'x'),
			...createObjectSignal(world.terrain.groundY(o.x) - ZOMBIE_HEIGHT, 'y'),
			width: () => ZOMBIE_WIDTH,
			height: () => ZOMBIE_HEIGHT,
			...createObjectSignal(0, 'rotation'),
			// Run sprites face left: the way it walks, till it turns round.
			...createObjectSignal(1, 'xScale'),
			// A shamble: a run, slowed right down.
			...createObjectSignal(
				strideFrameInterval(300, sprite.run.length),
				'frameInterval',
			),
			...createObjectSignal('play' as 'play' | 'pause', 'state'),
			...createObjectSignal({} as JSX.CSSProperties, 'style'),
		}),
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			const zombie = zombieAt(world, { ...state, obstacle: o })
			const ground = world.terrain.groundY(zombie.x)
			if (state.scooped) {
				const flight = scoopFlight(state.scooped, world.ticks())
				$.setX(zombie.x - ZOMBIE_WIDTH / 2 + flight.x)
				$.setY(ground - ZOMBIE_HEIGHT + flight.y)
				$.setRotation(flight.spin)
				$.setState('pause')
				return
			}
			$.setX(zombie.x - ZOMBIE_WIDTH / 2)
			$.setY(ground - ZOMBIE_HEIGHT)
			$.setXScale(zombie.facing === 1 ? -1 : 1)
			// Not walking until it's woken.
			$.setState(zombie.walking ? 'play' : 'pause')
			$.setStyle({ filter })
		},
	})
}

/** How far a rock's sunk into the ground up on the skyline (see `Course['skyline']`). */
const SKYLINE_SINK = 9

/** How far a swimmer's tipped, at most, pointing the way they're going: nearly straight down, diving. */
const STEEPEST_SWIM = 70

/** How far up from their feet a diver's middle is, turning over in the air. */
const DIVE_MIDDLE = 30

/** How many ticks each of a spider's steps lasts, and how long it stays squashed, bounced on. */
const SPIDER_STEP = 6
const SPIDER_SQUASH = 12

/**
 * A huge spider, scuttling to and fro on a Cave's floor, squashed down a
 * moment when someone bounces on it; or scooped, and flying.
 */
function createSpider(
	world: World,
	state: ObstacleState,
	o: Extract<Obstacle, { kind: 'spider' }>,
	id: string,
) {
	const look = spiderLook(world.course)
	const squashed = look.frames.length
	return createController({
		frames: [...look.frames, look.squashed],
		init: () => ({
			id,
			type: 'zombie',
			...createObjectSignal(o.x - look.width / 2, 'x'),
			...createObjectSignal(world.terrain.groundY(o.x) - look.height, 'y'),
			width: () => look.width,
			height: () => look.height,
			...createObjectSignal(0, 'rotation'),
			// Drawn facing left: turned round, going right.
			...createObjectSignal(1, 'xScale'),
			...createObjectSignal(0 as number | undefined, 'frame'),
			...createObjectSignal('pause' as 'play' | 'pause', 'state'),
		}),
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			const spider = spiderAt(world, { ...state, obstacle: o })
			const ground = world.terrain.groundY(spider.x)
			$.setX(spider.x - look.width / 2)
			$.setY(ground - look.height)
			if (state.scooped) {
				const flight = scoopFlight(state.scooped, world.ticks())
				$.setX(spider.x - look.width / 2 + flight.x)
				$.setY(ground - look.height + flight.y)
				$.setRotation(flight.spin)
				$.setFrame(squashed)
				return
			}
			$.setXScale(spider.facing === 1 ? -1 : 1)
			const now = Math.max(0, world.ticks())
			$.setFrame(
				state.flown !== undefined && now - state.flown < SPIDER_SQUASH
					? squashed
					: Math.floor(Math.max(0, world.raceTicks()) / SPIDER_STEP) %
							look.frames.length,
			)
		},
	})
}

/** How far a stalactite shakes, either way, set off; and how long its dust hangs about, smashed. */
const STALACTITE_SHAKE = 2
const DUST_TICKS = 24

/**
 * A stalactite that falls: hung from the Cave's roof, shaking and cracked
 * once it's set off, falling, and smashed on the floor in a puff of dust,
 * rubble left lying. Where it is goes by the race's clock (see
 * `stalactiteAt`), so it's the same on every screen.
 */
function createStalactite(
	world: World,
	state: ObstacleState,
	o: Extract<Obstacle, { kind: 'stalactite' }>,
	id: string,
) {
	const at = () => stalactiteAt(world, { ...state, obstacle: o })
	const first = at()
	const top = first.top
	const bottom = first.ground + 2
	const width = Math.max(DUST_WIDTH, STALACTITE_WIDTH)
	return createController({
		init: () => ({
			id,
			type: 'hazard',
			x: () => o.x - width / 2,
			y: () => top,
			width: () => width,
			height: () => bottom - top,
		}),
		draw: ({ ctx, image }) => {
			const now = at()
			const picture = (url: string) => image(url)?.image
			const middle = width / 2
			if (now.phase !== 'smashed') {
				const shake =
					now.phase === 'shaking'
						? (Math.floor(now.since / 2) % 2 ? 1 : -1) * STALACTITE_SHAKE
						: 0
				const art = picture(
					now.phase === 'hanging' ? STALACTITE : STALACTITE_CRACKED,
				)
				if (art)
					ctx.drawImage(
						art,
						Math.round(middle - STALACTITE_WIDTH / 2 + shake),
						Math.round(now.top - top),
						STALACTITE_WIDTH,
						STALACTITE_HEIGHT,
					)
				return
			}
			const rubble = picture(STALACTITE_RUBBLE)
			if (rubble)
				ctx.drawImage(
					rubble,
					Math.round(middle - RUBBLE_WIDTH / 2),
					Math.round(now.ground - top - RUBBLE_HEIGHT + 2),
					RUBBLE_WIDTH,
					RUBBLE_HEIGHT,
				)
			if (now.since >= DUST_TICKS) return
			const puff =
				DUST_FRAMES[Math.floor((now.since / DUST_TICKS) * DUST_FRAMES.length)]
			const dust = puff && picture(puff)
			if (dust)
				ctx.drawImage(
					dust,
					Math.round(middle - DUST_WIDTH / 2),
					Math.round(now.ground - top - DUST_HEIGHT + 2),
					DUST_WIDTH,
					DUST_HEIGHT,
				)
		},
	})
}

/** A Mummy's frames: two, side by side, in cells twice the size of a screen pixel. */
const MUMMY_CELLS = { width: 18, height: 29 }
const MUMMY_WIDTH = MUMMY_CELLS.width * 2
const MUMMY_DRAWN = MUMMY_CELLS.height * 2
/** How many ticks each of its shuffling frames lasts. */
const MUMMY_STEP = 22

/** A Mummy, shuffling to and fro in its tomb, or scooped and flying. */
function createMummy(
	world: World,
	state: ObstacleState,
	o: Extract<Obstacle, { kind: 'mummy' }>,
	id: string,
) {
	const [frame, setFrame] = createSignal(0)
	return createController({
		init: () => ({
			id,
			type: 'zombie',
			...createObjectSignal(o.x - MUMMY_WIDTH / 2, 'x'),
			...createObjectSignal(world.terrain.groundY(o.x) - MUMMY_DRAWN, 'y'),
			width: () => MUMMY_WIDTH,
			height: () => MUMMY_DRAWN,
			...createObjectSignal(0, 'rotation'),
			...createObjectSignal(1, 'xScale'),
		}),
		// Its frame, cut out of the sheet.
		draw({ ctx, image }) {
			const sheet = image(mummyAsset)
			if (!sheet) return
			const cell = sheet.width / 2
			ctx.drawImage(
				sheet.image,
				frame() * cell,
				0,
				cell,
				sheet.height,
				0,
				0,
				MUMMY_WIDTH,
				MUMMY_DRAWN,
			)
		},
		// Moved by the World wherever it is: awake however far off (see `SLEEP_BEYOND`)
		sleeps: false,
		onEnterFrame({ $ }) {
			const mummy = mummyAt(world, { ...state, obstacle: o })
			const floor = world.terrain.groundY(mummy.x)
			if (state.scooped) {
				const flight = scoopFlight(state.scooped, world.ticks())
				$.setX(mummy.x - MUMMY_WIDTH / 2 + flight.x)
				$.setY(floor - MUMMY_DRAWN + flight.y)
				$.setRotation(flight.spin)
				return
			}
			$.setX(mummy.x - MUMMY_WIDTH / 2)
			$.setY(floor - MUMMY_DRAWN)
			// Drawn facing left: turned round, going right.
			$.setXScale(mummy.facing === 1 ? -1 : 1)
			setFrame(Math.floor(world.ticks() / MUMMY_STEP) % 2)
		},
	})
}

/** How far Hands' earth sinks into the path, so they poke up out of it. */
const CELL_SINK = 4

/**
 * Boulders rolling down a slope, the Pyramids' last pyramid's: one sprite
 * over the whole slope, drawing each as it is (see `bouldersAt`), turning
 * as it rolls, or a puff of dust where it's smashed.
 */
function createBoulders(
	world: World,
	o: Extract<Obstacle, { kind: 'boulder' }>,
	id: string,
) {
	const { groundY } = world.terrain
	const left = o.to - DUST_WIDTH
	const right = o.x + BOULDER_SIZE
	let high = Number.POSITIVE_INFINITY
	let low = Number.NEGATIVE_INFINITY
	for (let x = left; x <= right; x += 8) {
		high = Math.min(high, groundY(x))
		low = Math.max(low, groundY(x))
	}
	const top = high - BOULDER_SIZE - DUST_HEIGHT
	const bottom = low + 4
	return createController({
		init: () => ({
			id,
			type: 'hazard',
			x: () => left,
			y: () => top,
			width: () => right - left,
			height: () => bottom - top,
		}),
		draw: ({ ctx, image }) => {
			for (const boulder of bouldersAt(world, o)) {
				if (boulder.phase === 'rolling') {
					const art = image(BOULDER_FRAMES[boulder.frame])?.image
					if (art)
						ctx.drawImage(
							art,
							Math.round(boulder.x - BOULDER_SIZE / 2 - left),
							Math.round(boulder.y - BOULDER_SIZE / 2 - top),
							BOULDER_SIZE,
							BOULDER_SIZE,
						)
					continue
				}
				const puff =
					DUST_FRAMES[
						Math.floor((boulder.since / BOULDER_SMASH) * DUST_FRAMES.length)
					]
				const dust = puff && image(puff)?.image
				if (dust)
					ctx.drawImage(
						dust,
						Math.round(boulder.x - DUST_WIDTH / 2 - left),
						Math.round(boulder.y - top - DUST_HEIGHT + 2),
						DUST_WIDTH,
						DUST_HEIGHT,
					)
			}
		},
	})
}

/** A Sandfall's sand: lit along a heap's top, its body, and shadowed low down; grains falling, lit. */
const SAND_LIT = '#f0d293'
const SAND = '#e3b965'
const SAND_SHADE = '#c99b4a'
const SAND_GRAIN = '#fbe7b5'
/** How wide its stream is, pouring in earnest, and trickling before. */
const STREAM = 8
const TRICKLE = 2

/**
 * A Sandfall: its stream pouring down out of the roof, and its heap on the
 * path under it, as high and wide as it is now (see `sandHeap`), the
 * runners up on it.
 */
function createSandfall(
	world: World,
	state: ObstacleState,
	o: Extract<Obstacle, { kind: 'sandfall' }>,
	id: string,
) {
	const ground = Math.round(world.terrain.groundY(o.x) / 2) * 2
	const roof = world.course.cave?.ceiling(o.x) ?? ground - 200
	const reach = Math.ceil(sandHeap(world, { flown: 0 }).half) + 4
	const left = o.x - reach
	const top = roof
	const bottom = ground + PATH_FRONT
	return createController({
		init: () => ({
			id,
			type: 'mud',
			x: () => left,
			y: () => top,
			width: () => reach * 2,
			height: () => bottom - top,
		}),
		draw: ({ ctx }) => {
			const ticks = Math.max(0, world.ticks())
			const { height, half } = sandHeap(world, state)
			const middle = o.x - left
			// The stream, down to the heap's top: grains in it falling, lit.
			const pouring = state.flown !== undefined
			const wide = pouring ? STREAM : TRICKLE
			const heapTop = ground - Math.round(height / 2) * 2
			ctx.fillStyle = SAND
			ctx.fillRect(middle - wide / 2, 0, wide, heapTop - top)
			if (pouring) {
				ctx.fillStyle = SAND_GRAIN
				for (let y = (ticks * 6) % 12; y < heapTop - top; y += 12)
					ctx.fillRect(middle - 2 + ((y / 12) % 2) * 2, y, 2, 4)
				ctx.fillStyle = SAND_SHADE
				ctx.fillRect(middle + wide / 2 - 2, 0, 2, heapTop - top)
			}
			if (height < 1) return
			// The heap, a column every 2 px: lit along its top, shadowed low down.
			for (let off = -Math.floor(half / 2) * 2; off <= half; off += 2) {
				const h = Math.round(moundAt(height, half, off) / 2) * 2
				if (h <= 0) continue
				const x = middle + off - 1
				const y = ground - h - top
				ctx.fillStyle = SAND_SHADE
				ctx.fillRect(x, y, 2, bottom - top - y)
				ctx.fillStyle = SAND
				ctx.fillRect(x, y, 2, h + PATH_FRONT - 6)
				ctx.fillStyle = SAND_LIT
				ctx.fillRect(x, y, 2, 2)
			}
			// Grains splashing off its top, where the stream lands on it.
			if (pouring) {
				ctx.fillStyle = SAND_GRAIN
				const bounce = ticks % 8
				ctx.fillRect(middle - 6 - bounce, heapTop - top - 4 + bounce / 2, 2, 2)
				ctx.fillRect(middle + 4 + bounce, heapTop - top - 4 + bounce / 2, 2, 2)
			}
		},
	})
}

/** How far down from the top of a street over a Cave a Sewage Drain's grate is: in the road. */
const STREET_GRATE = 26

/** City Rooftop's air vent, drawn a pixel a cell, at twice that. */
const VENT_WIDTH = ROOFTOP_VENT_WIDTH * 2
const VENT_HEIGHT = ROOFTOP_VENT_HEIGHT * 2

/**
 * Everyone whose name could be on a tombstone: the club's members and
 * guests, and this browser's own custom runners, shuffled.
 */
function gravestoneNames() {
	const names = [
		...MEMBERS.map((m) => m.name),
		...guests().map((g) => g.name),
		...customRunners().map((r) => r.name),
	]
	for (let i = names.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1))
		;[names[i], names[j]] = [names[j], names[i]]
	}
	return names.length ? names : ['Scoop']
}

/** The highest the ground gets (the least `groundY`) between `from` and `to`. */
function highestUnder(
	groundY: (x: number) => number,
	from: number,
	to: number,
) {
	let highest = groundY(to)
	for (let at = from; at < to; at += 4) highest = Math.min(highest, groundY(at))
	return highest
}

/**
 * A low-branch tree, `assets/obstacles/low-branch-tree.png`, and its limb,
 * `low-branch-limb.png`, over it: its trunk behind the path, its limb
 * reaching forward across it, crossing the line everyone runs along
 * `BRANCH_CROSS` px into its art and on its row `BRANCH_LINE_ROW`, at `x`,
 * `BRANCH_LIMB_HEIGHT` up. Its art's middle is `BRANCH_TREE_ALONG` past that
 * `x`. Jumping over its limb, within `BRANCH_OVER_REACH` of `x`, it's drawn
 * behind you.
 */
const BRANCH_TREE_WIDTH = 190
const BRANCH_TREE_HEIGHT = 260
const BRANCH_CROSS = 70
/** How far across its picture the tree's trunk is, at its foot. */
const BRANCH_TRUNK = 126
const BRANCH_LINE_ROW = 249
const BRANCH_TREE_ALONG = BRANCH_TREE_WIDTH / 2 - BRANCH_CROSS
const BRANCH_LIMB_HEIGHT = 50
/**
 * Where its duck note's pinned in its art: on its trunk (columns 118 to
 * 136), its pin in the bottom of its leaves, down to just over its limb's
 * end (its top, row 148).
 */
const BRANCH_NOTE = { left: 116, top: 126 }
const BRANCH_OVER_REACH = 80

/** How far down into the sea a km sign's buoy floats. */
const BUOY_SINK = 22
const BUOY_HEIGHT = 30

const KM_SIGN_WIDTH = 64
const KM_SIGN_HEIGHT = 84
const KM_BOARD_HEIGHT = 34

/** A path round a box, its corners rounded `radii` px: top left, top right, bottom right, bottom left. */
function roundedBox(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	width: number,
	height: number,
	radii: [number, number, number, number],
) {
	const [tl, tr, br, bl] = radii
	ctx.beginPath()
	ctx.moveTo(x + tl, y)
	ctx.arcTo(x + width, y, x + width, y + height, tr)
	ctx.arcTo(x + width, y + height, x, y + height, br)
	ctx.arcTo(x, y + height, x, y, bl)
	ctx.arcTo(x, y, x + width, y, tl)
	ctx.closePath()
}

/**
 * A km sign: its buoy, red and white, if it's `afloat` out at sea; its post,
 * up out of it; and its yellow board, lettered.
 */
function paintKmSign(
	ctx: CanvasRenderingContext2D,
	km: number,
	afloat: boolean,
) {
	if (afloat) {
		// Inside a border 3 px thick, its corners rounded: red, a white band
		// 10 px down.
		const left = KM_SIGN_WIDTH / 2 - 15
		const top = KM_SIGN_HEIGHT - BUOY_HEIGHT
		ctx.fillStyle = '#1d1d1d'
		roundedBox(ctx, left, top, 30, BUOY_HEIGHT, [6, 6, 2, 2])
		ctx.fill()
		ctx.save()
		roundedBox(ctx, left + 3, top + 3, 24, BUOY_HEIGHT - 6, [3, 3, 0, 0])
		ctx.clip()
		ctx.fillStyle = '#e8473c'
		ctx.fillRect(left + 3, top + 3, 24, BUOY_HEIGHT - 6)
		ctx.fillStyle = '#f6f7f8'
		ctx.fillRect(left + 3, top + 13, 24, 8)
		ctx.restore()
	}
	const postTop = KM_BOARD_HEIGHT - 2
	ctx.fillStyle = '#7a7f86'
	ctx.fillRect(KM_SIGN_WIDTH / 2 - 3, postTop, 6, KM_SIGN_HEIGHT - postTop)
	ctx.fillStyle = '#565a60'
	ctx.fillRect(KM_SIGN_WIDTH / 2 - 3, postTop, 2, KM_SIGN_HEIGHT - postTop)
	ctx.fillStyle = '#1d1d1d'
	ctx.fillRect(0, 0, KM_SIGN_WIDTH, KM_BOARD_HEIGHT)
	ctx.fillStyle = '#f7d117'
	ctx.fillRect(3, 3, KM_SIGN_WIDTH - 6, KM_BOARD_HEIGHT - 6)
	// Its distance and an arrow, 3 px apart, in the middle of the inside of
	// its border, under 2 px of padding.
	const words = `${km}KM`
	ctx.font = `14px ${FONT_PIXEL}`
	const arrow = ctx.measureText('→').width
	ctx.font = `18px ${FONT_PIXEL}`
	const wordsWidth = ctx.measureText(words).width
	const left = KM_SIGN_WIDTH / 2 - (wordsWidth + 3 + arrow) / 2
	const inside = KM_BOARD_HEIGHT - 8
	ctx.fillStyle = '#1d1d1d'
	fillLine(ctx, words, left, 5 + (inside - 18) / 2, 18)
	ctx.font = `14px ${FONT_PIXEL}`
	fillLine(ctx, '→', left + wordsWidth + 3, 5 + (inside - 14) / 2, 14)
}

/**
 * A sign at each whole kilometre between the start and the finish, 1 km to
 * 4 km: a yellow board on a post, as the marshals' arrow signs are, at the
 * back of the path. Off a Gap, onto the Ground just past it; and out from
 * behind a low-branch tree, to whichever side is nearer, so it can be read.
 */
/** How deep a Tunnel's warning stripes are, along the edge of the rock over its way in. */
const WARNING_DEPTH = 10

/**
 * Yellow and black stripes along the edge of the rock over each Tunnel's way
 * in (see the Cave's `warnings`): following the Ceiling down, or level along
 * a shelf of rock's underside, in front of it.
 */
export function createWarnings(world: World) {
	const { cave } = world.course
	if (!cave?.warnings) return []
	return cave.warnings.map((warning, i) => {
		/** The rock's edge at `x`, a y. */
		const edge = (x: number) => warning.roof ?? cave.ceiling(x) ?? 0
		const xs: number[] = []
		for (let x = warning.from; x <= warning.to; x += 4) xs.push(x)
		const top = Math.min(...xs.map(edge)) - WARNING_DEPTH
		const bottom = Math.max(...xs.map(edge))
		const width = warning.to - warning.from
		// Its band, a column at a time, down to the edge.
		const band = xs
			.slice(0, -1)
			.map((x) => {
				const y = Math.round(edge(x + 2)) - top
				return `M${x - warning.from},${y - WARNING_DEPTH}h4v${WARNING_DEPTH}h-4Z`
			})
			.join('')
		// The black of the stripes across its band, 8 px of every 16, at 45°.
		const bandPath = new Path2D(band)
		const every = 16 * Math.SQRT2
		const thick = 8 * Math.SQRT2
		const height = bottom - top
		let stripes = ''
		for (let at = 0; at < width + height; at += every)
			stripes += `M${at + 1},-1h${thick}L${at + thick - height - 1},${height + 1}h${-thick}Z`
		const black = new Path2D(stripes)
		return createController({
			draw: ({ ctx }) => {
				ctx.clip(bandPath)
				ctx.fillStyle = '#ffc21a'
				ctx.fillRect(0, 0, width, height)
				ctx.fillStyle = '#1d1d1d'
				ctx.fill(black)
			},
			init: () => ({
				id: `warning-${i}`,
				type: 'sign',
				x: () => warning.from,
				y: () => top,
				width: () => width,
				height: () => bottom - top,
			}),
		})
	})
}

export function createKmSigns(world: World) {
	const { terrain } = world
	const { sea } = world.course
	return ([1, 2, 3, 4] as const).map((km) => {
		let x = world.course.kmSignsAt?.[km] ?? START_X + km * 1000 * PX_PER_M
		// Out at sea, on a buoy, bobbing.
		const afloat = !!sea && x > sea.from + 100 && x < sea.to - 200
		const gap = terrain.gaps.find((g) => x > g.from - 30 && x < g.to + 30)
		if (gap && !afloat) x = gap.to + 40
		const clear = (BRANCH_TREE_WIDTH + KM_SIGN_WIDTH) / 2 + 8
		const tree = world.course.obstacles.find(
			(o) =>
				o.kind === 'branch' && Math.abs(x - (o.x + BRANCH_TREE_ALONG)) < clear,
		)
		if (tree) {
			const middle = tree.x + BRANCH_TREE_ALONG
			x = x < middle ? middle - clear : middle + clear
		}
		return createFixture({
			id: `km-sign-${km}`,
			type: 'sign',
			x,
			sink: afloat ? BUOY_SINK : 4 - PATH_BACK,
			width: KM_SIGN_WIDTH,
			height: KM_SIGN_HEIGHT,
			world,
			lift: afloat
				? (age) => Math.round(Math.sin(age / 20 + km) * 3)
				: undefined,
			draw: ({ ctx }) => paintKmSign(ctx, km, afloat),
		})
	})
}

/**
 * Scooped, flying off the bus: over everything on the course, the parapet
 * in front and guard towers too, all the way down, rather than going under
 * them as they fall back past. Every sprite's in one stacking context.
 */
const SCOOPED_OVER = '1'

/** A wall's battlements: its brick, darker; or its stone. */
const battlementFills = (
	stone: NonNullable<CourseLook['battlements']>,
): string[] =>
	stone.brick ? [stone.brick.fill, stone.brick.dim] : [stone.stone]

/**
 * In front of everyone: a wall's parapet along the path's near edge, with
 * its merlons, if the course has battlements. One picture, the whole course
 * long, drawn once.
 */
export function createForeground(world: World) {
	const look = world.course.look
	const stone = look?.battlements
	if (!stone) return []
	const { terrain } = world
	const from = DRAWN_FROM
	const to = terrain.finishX + 1600
	const width = to - from
	/** With the Ground's patterns in it, `defs`, for the canvas to read. */
	const art = (defs?: string) => (
		<svg
			width={width}
			height={VIEW_HEIGHT}
			viewBox={`0 0 ${width} ${VIEW_HEIGHT}`}
			shape-rendering="crispEdges"
			aria-hidden="true"
			style={{ display: 'block', overflow: 'visible' }}
		>
			<Show when={defs}>{(own) => <defs innerHTML={own()} />}</Show>
			{/* Its fills can be the Ground's patterns: drawn from the
			    same place, they line up with its own. */}
			<For each={battlementFills(stone)}>
				{(fill) => <path d={frontParapet(terrain, from, to, 4)} fill={fill} />}
			</For>
			<Show when={stone.cap}>
				{(cap) => (
					<path d={frontParapetCaps(terrain, from, to, 4, 2)} fill={cap()} />
				)}
			</Show>
		</svg>
	)
	/** On the canvas: read once, then just the bit in view painted. */
	const paint = svgPainter(
		`foreground:${world.course.id}`,
		() => art(look.groundDefs),
		{ resolve: paletteOf(look.palette), chunkWidth: FOREGROUND_CHUNK },
	)
	return [
		createController({
			init: () => ({
				id: 'foreground',
				type: 'foreground',
				x: () => from,
				y: () => 0,
				width: () => width,
				height: () => VIEW_HEIGHT,
			}),
			draw: ({ ctx, image, $scene }) => {
				const view = $scene.canvas.get()
				paint(ctx, image, view.x() - from, view.x() + view.width() - from)
			},
		}),
	]
}

/** How wide a bit of the parapet in front is read into at a time, to paint what's in view. */
const FOREGROUND_CHUNK = 256

/**
 * A guard tower over a wall's walkway, in two halves: its front, the
 * battlements along the front of its roof, and the near half of its side,
 * in front of everyone; the far half of its side, with the back of its
 * gateway, and its roof, with the rest of its battlements, behind them, so
 * anyone up on its roof stands on it. In through its left side out of sight, hidden behind its front a
 * moment, and out through the gateway in its right, past the back of it.
 */
function createTower(world: World, x: number, i: number) {
	const stone = world.course.look?.battlements ?? {
		stone: '#b0a795',
		shade: '#7a7265',
	}
	const depth = PATH_BACK + PATH_FRONT
	const S = DEPTH_SLANT
	const W = TOWER_WIDTH
	const H = TOWER_HEIGHT
	const M = TOWER_MERLON
	const width = W + S
	const height = H + depth + M
	/** Its foot, along the path's near edge. */
	const foot = world.terrain.groundY(x) + PATH_FRONT
	/** A point on its side: `u` of the way back, `v` up from its foot. */
	const side = (u: number, v: number) =>
		`${W + u * S},${M + depth + H - u * depth - v}`
	/**
	 * The foot of its side, going back, in steps a pixel wide, as pixel art,
	 * from `xa` to `xb` (either way): the points along it, each step's
	 * height where its middle is.
	 */
	const stepped = (xa: number, xb: number) => {
		const P = TOWER_PIXEL
		const footAt = (x: number) =>
			Math.round((M + depth + H - ((x - W) / S) * depth) / 2) * 2
		const lo = Math.min(xa, xb)
		const hi = Math.max(xa, xb)
		const points: string[] = []
		for (let x = lo; x < hi; ) {
			const next = Math.min(hi, (Math.floor(x / P) + 1) * P)
			const y = footAt((x + next) / 2)
			points.push(`${x},${y}`, `${next},${y}`)
			x = next
		}
		if (xa > xb) points.reverse()
		return points.map((p) => `L${p}`).join(' ')
	}
	/**
	 * The gateway through its side, from `u0` to `u1` of the way back (it
	 * runs from 0.14 to 0.86): its top an arch, drawn in steps, as pixels,
	 * its sides straight up, and its foot the floor, along the bottom of the
	 * wall it's cut out of, exactly, so nothing's left between them.
	 */
	const gateway = (u0: number, u1: number) => {
		const a0 = Math.max(u0, 0.14)
		const a1 = Math.min(u1, 0.86)
		const P = TOWER_PIXEL
		const snap = (n: number) => Math.round(n / P) * P
		// Out to whole pixels, but never past its wall's own edges: what's cut
		// out beyond them would be filled in instead.
		const x0 = Math.max(Math.floor((W + a0 * S) / P) * P, W + u0 * S)
		const x1 = Math.min(Math.ceil((W + a1 * S) / P) * P, W + u1 * S)
		/** Where the arch's top and its foot are, `x` along. */
		const at = (x: number) => {
			const u = (x - W) / S
			const t = (u - 0.14) / 0.72
			const foot = M + depth + H - u * depth
			return {
				top: snap(foot - TOWER_DOOR - Math.sin(Math.PI * t) * TOWER_ARCH),
			}
		}
		const tops: string[] = []
		for (let x = x0; x < x1; x += P) {
			const { top } = at(x + P / 2)
			tops.push(`${x},${top} ${x + P},${top}`)
		}
		return `M${tops.join(' ')} ${stepped(x1, x0)} Z`
	}
	/**
	 * Where its side's split into the half in front of everyone and the half
	 * behind: on a whole pixel, so the gateway's edges meet there exactly.
	 */
	/** How far the half behind reaches under the half in front, so no gap shows between. */
	const SEAM = 2 / S
	const SPLIT = (Math.round((W + S / 2) / TOWER_PIXEL) * TOWER_PIXEL - W) / S
	/** Its side from `u0` to `u1` of the way back, the gateway cut out of it. */
	const sidePart = (u0: number, u1: number) => {
		const wall = [side(u0, H), side(u1, H)]
		return `M${wall.join(' L')} ${stepped(W + u1 * S, W + u0 * S)} Z ${gateway(u0, u1)}`
	}
	const courses: number[] = []
	for (let y = M + depth + 10; y < height; y += 12) courses.push(y)
	/** Merlons along an edge of its roof, from one corner to the other. */
	const merlonsAlong = (
		[x0, y0]: [number, number],
		[x1, y1]: [number, number],
		count: number,
	) =>
		Array.from({ length: count }, (_, k) => {
			const t = (k + 0.5) / count
			// On whole pixels, so they're as crisp as everything else.
			return {
				x: Math.round((x0 + (x1 - x0) * t - M / 2) / 2) * 2,
				y: Math.round((y0 + (y1 - y0) * t - M) / 2) * 2,
			}
		})
	const nearLeft: [number, number] = [0, M + depth]
	const nearRight: [number, number] = [W, M + depth]
	const farLeft: [number, number] = [S, M]
	const farRight: [number, number] = [W + S, M]
	/**
	 * Its battlements along the back and down either side, behind whoever's
	 * up on its roof; along the front, in front of them.
	 */
	const backMerlons = [
		...merlonsAlong(farLeft, farRight, 7),
		...merlonsAlong(nearLeft, farLeft, 2),
		...merlonsAlong(nearRight, farRight, 2),
	]
	/**
	 * Towers come in three looks, by `i`: their arrow slits upstairs, and on
	 * the third, two merlons gone from the front of its roof, a broken parapet.
	 */
	const look = i % 3
	const frontMerlons = merlonsAlong(nearLeft, nearRight, 7).filter(
		(_, k) => look !== 2 || (k !== 4 && k !== 5),
	)
	/** The arrow slits upstairs: where, how wide and how tall, and the crossbar's width. */
	const upstairsSlits = [
		[28, 62, 96].map((x) => ({ x, width: 6, height: 22, bar: 10 })),
		[40, 84].map((x) => ({ x, width: 8, height: 24, bar: 16 })),
		[28, 52, 76, 100].map((x) => ({ x, width: 4, height: 24, bar: 8 })),
	][look]
	/** Its brick, or plain stone: in front; its side, in shade; its battlements, darker. */
	const { brick } = stone
	const frontFills = brick ? [brick.fill] : [stone.stone]
	const sideFills = brick ? [brick.fill, brick.shade] : [stone.shade]
	const merlonFills = battlementFills(stone)
	/** Merlons, filled, their tops catching the light. */
	const merlonRects = (list: { x: number; y: number }[]) => (
		<For each={list}>
			{(m) => (
				<>
					<For each={merlonFills}>
						{(fill) => (
							<rect x={m.x} y={m.y} width={M} height={M} fill={fill} />
						)}
					</For>
					<Show when={stone.cap}>
						{(cap) => (
							<rect x={m.x} y={m.y} width={M} height={2} fill={cap()} />
						)}
					</Show>
				</>
			)}
		</For>
	)
	/** With the Ground's patterns in it, `defs`, for the canvas to draw it as an image. */
	const svg = (children: JSX.Element, defs?: string) => (
		<svg
			width={width}
			height={height}
			viewBox={`0 0 ${width} ${height}`}
			shape-rendering="crispEdges"
			aria-hidden="true"
			style={{ display: 'block' }}
		>
			<Show when={defs}>{(own) => <defs innerHTML={own()} />}</Show>
			{children}
		</svg>
	)
	const at = {
		x: () => x - W / 2,
		y: () => foot - height,
		width: () => width,
		height: () => height,
	}
	/**
	 * On the canvas, its half as an image, painted once and kept: each of a
	 * course's three looks of tower is the same, wherever it is.
	 */
	const picture =
		(half: string, art: (defs?: string) => JSX.Element) =>
		({ ctx, image }: DrawPainting) => {
			const key = `${half}:${world.course.id}:${look}`
			const loaded = image(
				svgArt(key, () => art(world.course.look?.groundDefs)),
			)
			if (!loaded) return
			const painted = cachedArt(key, width, height, (c) =>
				c.drawImage(loaded.image, 0, 0, width, height),
			)
			ctx.drawImage(painted, 0, 0, width, height)
		}
	const backArt = (defs?: string) =>
		svg(
			<>
				{/* Inside it, through the gateway: dark, down to the
				    walkway's far edge. Under that, the walkway itself, the
				    Ground's, going on through it. */}
				<clipPath id={`tower-side-${i}`}>
					<path
						d={`M${[side(0, H), side(1, H)].join(' L')} ${stepped(W + S, W)} Z`}
					/>
				</clipPath>
				<clipPath id={`tower-inside-${i}`}>
					<rect x={0} y={0} width={width} height={height - depth} />
				</clipPath>
				{/* A little over the gateway's edges, so no sky shows round
				    them, zoomed: the side covers what's over. */}
				<g clip-path={`url(#tower-inside-${i})`}>
					<path
						d={gateway(0, 1)}
						fill="#3a342c"
						stroke="#3a342c"
						stroke-width={2}
						clip-path={`url(#tower-side-${i})`}
					/>
				</g>
				<For each={sideFills}>
					{(fill) => (
						<path
							d={sidePart(SPLIT - SEAM, 1)}
							fill={fill}
							fill-rule="evenodd"
						/>
					)}
				</For>
				{/* Its roof, going back, behind anyone stood up on it, and
				    the battlements round its back and sides. */}
				<polygon
					points={[nearLeft, farLeft, farRight, nearRight]
						.map((p) => p.join(','))
						.join(' ')}
					fill={stone.roof ?? stone.shade}
				/>
				{merlonRects(backMerlons)}
			</>,
			defs,
		)
	const back = createController({
		init: () => ({
			id: `tower-back-${i}`,
			type: 'tower-back',
			...at,
		}),
		draw: picture('tower-back', backArt),
	})
	const frontArt = (defs?: string) =>
		svg(
			<>
				<For each={sideFills}>
					{(fill) => (
						<path d={sidePart(0, SPLIT)} fill={fill} fill-rule="evenodd" />
					)}
				</For>
				{/* The battlements along the front of its roof. */}
				{merlonRects(frontMerlons)}
				{/* Its front, in brick, or in courses of stone. */}
				<For each={frontFills}>
					{(fill) => (
						<rect x={0} y={M + depth} width={W} height={H} fill={fill} />
					)}
				</For>
				<Show when={!brick}>
					<For each={courses}>
						{(y) => (
							<rect x={0} y={y} width={W} height={2} fill={stone.shade} />
						)}
					</For>
				</Show>
				<rect
					x={0}
					y={M + depth + 74}
					width={W}
					height={6}
					fill={stone.shade}
				/>
				{/* Arrow slits, upstairs and down. */}
				<For each={upstairsSlits}>
					{(slit) => (
						<>
							<rect
								x={slit.x}
								y={M + depth + 26}
								width={slit.width}
								height={slit.height}
								fill="#2b2722"
							/>
							<rect
								x={slit.x - (slit.bar - slit.width) / 2}
								y={M + depth + 34}
								width={slit.bar}
								height={4}
								fill="#2b2722"
							/>
						</>
					)}
				</For>
				<For each={[34, 90]}>
					{(sx) => (
						<rect
							x={sx}
							y={M + depth + 102}
							width={6}
							height={20}
							fill="#2b2722"
						/>
					)}
				</For>
				{/* The front edge's merlons again, over the front. */}
				{merlonRects(frontMerlons)}
			</>,
			defs,
		)
	const front = createController({
		init: () => ({
			id: `tower-${i}`,
			type: 'tower',
			...at,
		}),
		draw: picture('tower', frontArt),
	})
	return [back, front]
}

/** A course's guard towers, if it has any: see `createTower`. */
export function createTowers(world: World) {
	return (world.course.towers ?? []).flatMap((x, i) => createTower(world, x, i))
}

/**
 * How big a course's name is lettered on its sign: as big as fits, its
 * longest word across the flat middle of the board, and smaller for a name
 * that goes over two lines.
 */
/** Whether a course's name goes over two lines on its sign. */
const signWraps = (name: string) => name.length > 8 && name.includes(' ')

function signLetters(name: string) {
	const longest = Math.max(...name.split(' ').map((word) => word.length))
	return Math.min(name.length > 8 ? 22 : 32, Math.floor(84 / (longest * 0.36)))
}

/** How long the latest piece takes to slide down a sword to its place, in ticks. */
const SLIDE_TICKS = 8
/** And its sparkle at the point as it goes on: how long, and how far out. */
const SPARKLE_TICKS = 10
const SPARKLE_SPREAD = 6
/** Its three sparkles' ways out from the point, fanned: left, up, right. */
const SPARKLE_WAYS = [
	[-1, -0.5],
	[0, -1],
	[1, -0.5],
]

/**
 * Fruit skewered on a sword hat whose point is at `x`, `top`: down its
 * blade on its guard, the first at the bottom, each a little smaller than
 * it flies. The latest, `since` ticks on, slides down from the point to
 * its place (or, near the top, drops a piece's height onto it), three
 * sparkles of its colour bursting out of the point as it goes on.
 */
function paintSkewered(
	ctx: CanvasRenderingContext2D,
	image: DrawPainting['image'],
	skewered: FruitKind[],
	x: number,
	top: number,
	since: number,
) {
	skewered.forEach((kind, i) => {
		const art = FRUIT_ART[kind]
		const width = Math.round(art.width * SKEWERED_SCALE)
		const height = Math.round(art.height * SKEWERED_SCALE)
		const place = top + SWORD_GUARD_DOWN - (i + 0.5) * SKEWERED_GAP
		const t = Math.min(1, Math.max(0, since) / SLIDE_TICKS)
		const slide =
			i === skewered.length - 1
				? Math.round((1 - t) * Math.max(place - top, SKEWERED_GAP))
				: 0
		const middle = place - slide
		paintPicture(
			ctx,
			image,
			art.src,
			Math.round(x - width / 2),
			Math.round(middle - height / 2),
			width,
			height,
		)
	})
	const kind = skewered.at(-1)
	if (!kind || since < 0 || since >= SPARKLE_TICKS) return
	const out = 2 + (SPARKLE_SPREAD * since) / SPARKLE_TICKS
	ctx.save()
	ctx.globalAlpha *= 1 - since / SPARKLE_TICKS
	ctx.fillStyle = FRUIT_SPARKLE[kind]
	for (const [dx, dy] of SPARKLE_WAYS)
		ctx.fillRect(
			Math.round((x + dx * out) / 2) * 2 - 1,
			Math.round((top + dy * out) / 2) * 2 - 1,
			2,
			2,
		)
	ctx.restore()
}
