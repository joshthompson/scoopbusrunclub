import type { JSX } from '@solidjs/web'
import { CanvasRenderer, Scene } from 'scoopjs'
import { Loading, Show, createMemo, lazy } from 'solid-js'
import { HEARTBEAT_DUB, beatAt } from '../game/body'
import {
	CAMERA_LEAD,
	HITBOX_HALF_WIDTH,
	START_X,
	TICK_MS,
	VIEW_HEIGHT,
	VIEW_WIDTH,
} from '../game/constants'
import { beastHolding, beastShake } from '../game/manBearPig'
import { portalView } from '../game/portals'
import { bossShake } from '../game/space'
import { onScreen } from '../game/step'
import type { World } from '../game/world'
import { playVersion, tuneAlong } from '../music/music'
import { dressRace, resolvePicture } from '../runners/raceShirts'
import { FrameMeter, showFrameMeter } from './FrameMeter'
import { createLongJump } from './LongJump'
import { createArenaSet } from './arenaSets'
import {
	BEHIND_TYPES,
	OVER_TYPES,
	createBackdrop,
	createWeather,
} from './backdropControllers'
import { createBeachVolleyball } from './beachVolleyball'
import { createBigScreen } from './bigScreen'
import { createBoars } from './boars'
import { bombShake, createBombHat } from './bombHat'
import { createCoaster } from './coaster'
import { createCoffinRide } from './crypt'
import { debugMenuOpen } from './debugOpen'
import { createDeepWater } from './deepWater'
import { createDiplodocus } from './diplodocus'
import { createLifeboatRide } from './engineRoom'
import {
	EruptionSky,
	createEruptionBurst,
	createSmokeWall,
	eruptionShake,
	silhouetteFilter,
} from './eruption'
import { createFeedMe } from './feedMe'
import { createFikaDefence } from './fikaDefence'
import { createFollowers } from './followers'
import { createFootballSprite } from './football'
import { createCaveCover, createSeaFront } from './frontControllers'
import { createFruitKebab } from './fruitKebab'
import { createGiantMouth } from './giantMouth'
import { createHarvester } from './harvester'
import { createHauntedHouse } from './hauntedHouse'
import { createHauntedHouseGame } from './hauntedHouseGame'
import { createHerds } from './herds'
import { createHungryGoose } from './hungryGoose'
import { createIcebergBump } from './icebergBump'
import { createInterview } from './interview'
import { createJughead } from './jughead'
import { createJumpRope } from './jumpRope'
import { createLava } from './lava'
import { layerByPlace } from './layerByPlace'
import { createLollapascoopza } from './lollapascoopza'
import { createManBearPig } from './manBearPig'
import { createMemoryDunk } from './memoryDunk'
import { createMine, createMineCarts, createMoleTrails } from './mine'
import { createMrClaws } from './mrClaws'
import { createPyro, createSearchlights, createSmoke } from './nightRace'
import { createOrgans } from './organs'
import { createPaintbrush } from './paintbrush'
import { createPogoSticks } from './pogoSticks'
import { createPortalFx } from './portalFx'
import { createPotatoRain } from './potatoRain'
import { createRedLightGreenLight } from './redLightGreenLight'
import { createRescue } from './rescue'
import { createRiver, createRiverFront } from './river'
import { createRocket } from './rocketLaunch'
import { createScoopSlam, slamShake } from './scoopSlam'
import { ScreenWashes, pictureStyle } from './screenFilters'
import { createSecret } from './secret'
import { createToiletSpray } from './sewerUnder'
import { createSheepHerder } from './sheepHerder'
import { createSkateJam } from './skateJam'
import { SlamSmackView } from './slamSmack'
import { BossBar, createSpaceFx } from './space'
import {
	createBanner,
	createBoost,
	createBus,
	createBusBore,
	createBusDirt,
	createCorgis,
	createFlyers,
	createForeground,
	createFound,
	createFurbies,
	createGameController,
	createGiantFurby,
	createHats,
	createHut,
	createKmSigns,
	createObstacle,
	createPack,
	createParkrunSign,
	createPlatforms,
	createPlayer,
	createRails,
	createRoadblock,
	createRunDirector,
	createScenery,
	createScoopArm,
	createSplashes,
	createTowers,
	createWarnings,
} from './sprites'
import { createStairs } from './stairs'
import { createStarTrails } from './starTrail'
import { createWreck } from './wreck'

/**
 * How far off the screen, in the course's pixels, a Controller has to be to
 * sleep (ScoopJS's `sleepBeyond`): its `onEnterFrame` doesn't run, its Frames
 * don't step, and the canvas doesn't read or paint it, until the camera
 * comes this near. Most of a course is scenery, hazards and tiles, which
 * then cost nothing off the screen.
 *
 * It's as far as anything's drawn past its own box: an obstacle the bus
 * scoops flies on ahead of where it stood, up to about 800 px before it
 * lands (`scoopFlight`), and the camera moves a few Ticks' worth, at up to
 * `MAX_SPEED`, between working out who's asleep and painting. A Controller
 * moved by the World, copying where something is in its `onEnterFrame`
 * (a runner, a pacer, the bus, a cyclist), says `sleeps: false`: asleep, it
 * wouldn't move, so it wouldn't wake as that came near. The game's own
 * Controller, running the World, draws nothing, so never sleeps.
 */
export const SLEEP_BEYOND = 1200

/** The debug menu (see `DebugMenu`), on the dev server only: left out of a build altogether. */
const DebugMenu = import.meta.env.DEV
	? lazy(() => import('./DebugMenu').then((m) => ({ default: m.DebugMenu })))
	: undefined

declare global {
	interface Window {
		/** The race on the screen, for `raceScene.canvasIssues()` in the console. */
		raceScene?: Scene
	}
}

/**
 * The scene a race is drawn on, with everything on the course in it: the
 * same for single player and a Round, which only has more runners. `step`
 * moves it on a tick: the physics, or a Remote Player's frames from the Host.
 */
export function createRaceScene(world: World, step?: (world: World) => void) {
	const shirt = world.course.raceShirt
	// Its T-shirt's recolouring started, if it has one, and each team's:
	// `prepareRace` waits for it, and a race shown without (a Mirror's)
	// follows once it's done.
	void dressRace(world.racers, shirt)
	const scene = new Scene('run-game', {
		width: VIEW_WIDTH,
		height: VIEW_HEIGHT,
		frameRate: TICK_MS,
		// Everything further than this off the screen sleeps: no Ticks, and
		// not read or painted (see `SLEEP_BEYOND`).
		sleepBeyond: SLEEP_BEYOND,
		// Tick on the screen's refresh, not a timer: Chrome runs a timer to
		// the whole millisecond (62.5 Ticks a second for TICK_MS), so the game
		// ran 4% fast and a Tick was drawn over unseen a few times a second.
		tickClock: 'display',
		// Front to back.
		assetOrder: [
			// Kristineberg's drone, over everything; and just under it, what it
			// films: everything but itself (see `bigScreen`).
			'drone',
			'drone-camera',
			// A haunted house's bats, bursting out of it at you, over its cover.
			'bats',
			// Snow and fog over everything.
			...OVER_TYPES,
			// Counting everyone down, at the front, always in sight.
			'run-director',
			// A night race's smoke, rolling over everyone on the road.
			'smoke',
			// Guard towers over a wall's walkway, and its parapet along the
			// near edge of the path.
			'tower',
			'foreground',
			// The near poles of the start and finish banners, which you run past.
			'banner-front',
			// Fireballs fired up on "Go!", off the start line's near end.
			'pyro',
			// Hurdles in the lanes nearer than the runner's.
			'hazard-front',
			// Over whoever they're carrying.
			'flyer',
			// In front of the runner: one sits on their head.
			'furby',
			// On their heads.
			'hat',
			// In front of whoever's in one: sat down inside it.
			'cart',
			'player',
			// Beach Volleyball's net leans across the sand, front left to back
			// right, so its left team and the ball on their side are behind it
			// and the right team in front.
			'net',
			'ball-behind-net',
			'player-behind-net',
			// Behind them: they sit on its back.
			'corgi',
			'pacer',
			'zombie',
			// Rock off the bus's drill, boring through a Cave, over it all.
			'bus-dirt',
			// Out of the front of the bus, over it.
			'bus-arm',
			// The bus's own parts, front to back, then the back of it: in
			// order, so a guard tower's front is drawn over the lot.
			'bus-scoop',
			// Snow sprayed off the back of its sleigh's runners.
			'bus-spray',
			'bus-body',
			'bus-window',
			'bus-wheel4',
			'bus-wheel3',
			'bus-wheel2',
			'bus-wheel1',
			// The bus's glider: its struts' feet behind its roof.
			'bus-glider',
			'bus',
			// The back of a guard tower: behind whoever's coming out of it.
			'tower-back',
			// Flights of stairs over the Ground, and their rails: over a ship's
			// hull, and whatever's down there under them.
			'stairs',
			// A ship's hull over its engine rooms, hiding them, and what's down
			// there with them (see `SecretLook['door']`): over the fika there.
			'secret-cover',
			// Behind whoever's kicking it, in front of the rocks it rolls past.
			'football',
			'boost',
			'hazard',
			'cheerer',
			// And off its far end, behind everyone on the road.
			'pyro-back',
			// Searchlights at the road's far edge, their beams sweeping the
			// sky, over the scenery.
			'searchlight',
			'banner',
			'sign',
			'mud',
			// A River's water behind the path, under its crocodiles.
			'river',
			// The Caves' mine: its rails, trestles and secret gallery.
			'mine',
			// A Secret's cavern under the course: what's in it, then its hollow.
			'secret-prop',
			'secret',
			// The ways moles have dug through the rock, its shelves too.
			'mole-trail',
			// The hole the bus bores through a Cave's rock, its shelves too.
			'bus-bore',
			'platform',
			'scenery',
			// The Ground and the Backdrop behind it all.
			...BEHIND_TYPES,
		],
		// In a race's own T-shirt, everyone, or in their team's colour: the
		// club's own, drawn by hand, recoloured into it (see
		// `runners/raceShirts.ts`).
		resolveAsset: (url) => resolvePicture(shirt, url),
		// While developing, a Controller that changes without a signal saying
		// so is a Canvas Issue on the console: the Canvas Renderer only reads
		// one again when a signal does. Such a Controller takes `volatile`.
		checkSignals: import.meta.env.DEV,
		setup(scene) {
			scene.addController(
				createGameController(world, step),
				...createScenery(world),
				// A harvester at work: after the scenery, over the trees round it.
				...createHarvester(world),
				// A big screen behind the track, and the drone filming for it.
				...createBigScreen(world),
				// Its reporter, interviewing the winner.
				...createInterview(world),
				// A giant's mouth, opening, over its face: after the scenery, over it.
				...createGiantMouth(world),
				// A heart beating, lungs breathing: behind everything in their chambers.
				...createOrgans(world),
				// A haunted house's bats, window, monster and grave.
				...createHauntedHouse(world),
				// A race's start and finish, and who's counting everyone down: not
				// in a minigame's arena, which is nothing but path.
				...(world.minigame
					? createMinigame(world)
					: [
							// Just ahead of the runner, so they toe the line rather than stand on it.
							...createBanner(world, START_X + HITBOX_HALF_WIDTH + 4, 'START'),
							createParkrunSign(world, START_X - 190),
							// Across the way back, at the far left, for anyone going the wrong way.
							createRoadblock(world),
							...createKmSigns(world),
							...createWarnings(world),
							// A running track's long jump pit, near the finish.
							...createLongJump(world),
							...createBanner(world, world.terrain.finishX, 'FINISH'),
							createRunDirector(world),
						]),
				// Whoever's hiding on the course, waiting to be found.
				...createFound(world),
				...createPlatforms(world),
				...createRails(world),
				...createHut(world),
				...createBusBore(world),
				...createMine(world),
				...createSecret(world),
				// A lifeboat to ride, out of a ship's engine rooms, and its wave.
				...createLifeboatRide(world),
				// A coffin to ride, down a hill and into the ground.
				...createCoffinRide(world),
				// A shipwreck out at sea, and its pirate.
				...createWreck(world),
				// A course's rescuer, carrying whoever's fallen on over it.
				...createRescue(world),
				// Stars streaming out behind anyone who leaves a trail.
				...createStarTrails(world),
				// A toilet on wheels, throwing up the sewage as it goes.
				...createToiletSpray(world),
				...createStairs(world),
				...createCoaster(world),
				...createMoleTrails(world),
				...createRiver(world),
				...createMineCarts(world),
				...createFootballSprite(world),
				// Whoever's following anyone: a hatchling, out of its egg.
				...createFollowers(world),
				...world.obstacles.flatMap((state, i) =>
					createObstacle(world, state, i),
				),
				...world.boosts.flatMap((state, i) => createBoost(world, state, i)),
				...createCorgis(world),
				// Huddinge's wild boar, on the path; or ManBearPig, after someone.
				...createManBearPig(world),
				...createFurbies(world),
				createBus(world),
				// Black smoke rolling down a volcano, level with the bus.
				...createSmokeWall(world),
				createScoopArm(world),
				...createBusDirt(world),
				...createPack(world),
				createFlyers(world),
				...createSplashes(world),
				...createGiantFurby(world),
				...createHats(world),
				...createForeground(world),
				// Wild boar, running along in front of the path; and herds, dinosaurs.
				...createBoars(world),
				...createHerds(world),
				// A diplodocus, the path up over it.
				...createDiplodocus(world),
				// Lava down a crater, churning, behind its bridge.
				...createLava(world),
				// A volcano blowing: lava and smoke up out of its crater.
				...createEruptionBurst(world),
				...createTowers(world),
				// A Portal going off: the shrink ray's beam, the sneeze's spray.
				...createPortalFx(world),
				// Rocket Launch's plasma bolts, its cage, its boss and its doors.
				...createSpaceFx(world),
				// Its rocket: on its pad, taking off, and blowing up.
				...createRocket(world),
				// The first racer last, so they're drawn over everyone else; in a
				// race, reordered as they're placed (see `layerByPlace`).
				...[...world.racers]
					.reverse()
					.map((racer) => createPlayer(world, racer)),
				// The backdrop and the Ground, behind it all; a Cave's rock and the
				// sea's waves, over everyone in them; and snow and fog, over it all.
				...createBackdrop(world, scene),
				...createCaveCover(world, scene),
				...createSeaFront(world, scene),
				// The sea, swum through: its water, and over everyone in it.
				...createDeepWater(world, scene),
				...createRiverFront(world),
				...createWeather(world, scene),
				// A night race's show: fire, searchlights and smoke.
				...createPyro(world),
				...createSearchlights(world),
				...createSmoke(world),
			)
		},
	})
	// The camera follows the world's, to a whole pixel, as the ground and the
	// backdrop scroll: moved by a fraction of one, the sprites would be drawn
	// a pixel out from the ground under them. It goes up and down too, and
	// takes in more zoomed out: the canvas only paints what it sees.
	const scroll = () => syncCamera(world, scene)
	scroll()
	scene.tickers.add(scroll)
	// Whoever's ahead in a race drawn over whoever's behind.
	layerByPlace(scene, world)
	// A course's tune in other versions along it (see `tunes`): whichever's
	// where the runner is, in the camera's view, in the menus, nothing.
	if (world.course.tunes)
		scene.tickers.add(() =>
			playVersion(
				tuneAlong(
					world.course,
					world.camera() + VIEW_WIDTH * world.zoom() * CAMERA_LEAD,
				),
			),
		)
	window.raceScene = scene
	return scene
}

/** A minigame's own goings-on, drawn: whichever it is. */
function createMinigame(world: World) {
	// Its set: what's round its arena, so it's somewhere.
	return [...createArenaSet(world), ...createMinigameItself(world)]
}

/** What's going on in a minigame, drawn: its cannons and fruit, its potatoes. */
function createMinigameItself(world: World) {
	switch (world.minigame?.id) {
		case 'fruit-kebab':
			return createFruitKebab(world)
		case 'potato-rain':
			return createPotatoRain(world)
		case 'jump-rope':
			return createJumpRope(world)
		case 'pogo-sticks':
			return createPogoSticks(world)
		case 'iceberg-bump':
			return createIcebergBump(world)
		case 'beach-volleyball':
			return createBeachVolleyball(world)
		case 'red-light-green-light':
			return createRedLightGreenLight(world)
		case 'memory-dunk':
			return createMemoryDunk(world)
		case 'paintbrush':
			return createPaintbrush(world)
		case 'hungry-goose':
			return createHungryGoose(world)
		case 'fika-defence':
			return createFikaDefence(world)
		case 'bomb-hat':
			return createBombHat(world)
		case 'lollapascoopza':
			return createLollapascoopza(world)
		case 'mr-claws':
			return createMrClaws(world)
		case 'skate-jam':
			return createSkateJam(world)
		case 'jughead':
			return createJughead(world)
		case 'scoop-slam':
			return createScoopSlam(world)
		case 'feed-me':
			return createFeedMe(world)
		case 'haunted-house':
			return createHauntedHouseGame(world)
		case 'sheep-herder':
			return createSheepHerder(world)
		default:
			return []
	}
}

/** The scene's camera put where the world's is: see `createRaceScene`. */
export function syncCamera(world: World, scene: Scene) {
	const camera = scene.canvas.get()
	camera.setX(Math.round(world.camera()))
	camera.setWidth(VIEW_WIDTH * world.zoom())
	camera.setHeight(VIEW_HEIGHT * world.zoom())
	camera.setY(cameraTop(world))
}

/**
 * The top of what the camera sees, in the scene: up and down with the
 * world's camera, and more above it zoomed out, the ground staying put at
 * the bottom of the screen.
 */
function cameraTop(world: World) {
	return Math.round(world.cameraY()) + VIEW_HEIGHT * (1 - world.zoom())
}

/** Whether two styles say the same: each of the same properties, the same. */
function sameStyle(a: JSX.CSSProperties, b: JSX.CSSProperties) {
	const keys = Object.keys(a) as (keyof JSX.CSSProperties)[]
	return (
		keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k])
	)
}

/**
 * The race on the screen, and `overlay` over it. Zoomed out (see the world's
 * `zoom`), the whole course shrinks towards the bottom left of the screen,
 * leaving more sky over it; the overlay stays the size it is.
 */
export function RaceCanvas(props: {
	world: World
	scene: Scene
	overlay?: JSX.Element
}) {
	const zoom = () => props.world.zoom()
	/**
	 * Punched in a little on ManBearPig as it roars, the screen shaking: so
	 * its shaking never shows past the picture's edges. Kept centred.
	 */
	const punchIn = () => {
		const { x, y } = beastShake(props.world)
		if (!x && !y) return { scale: 1, x: 0, y: 0 }
		return {
			scale: PUNCH_IN,
			x: ((PUNCH_IN - 1) * VIEW_WIDTH) / 2,
			y: ((PUNCH_IN - 1) * VIEW_HEIGHT) / 2,
		}
	}
	/** ManBearPig's cut scene's black bars: in while it's on. */
	const cutsceneBar = createMemo(() => {
		props.world.ticks()
		return beastHolding(props.world) ? '11%' : '0%'
	})
	/**
	 * A Portal going off (see `portals`): diving in after everyone as they
	 * shrink, or pulling back from the nose they're sneezed out of, zoomed
	 * in on that point; the screen shaking, "Ah... Ah..."; and a flash.
	 * The tick's a signal: reading it keeps this up to date.
	 */
	const portal = createMemo(() =>
		props.world.ticks() >= 0 ? portalView(props.world) : undefined,
	)
	// Each Tick worked out again, but only set when it's changed: so not
	// gone through, and set, every Tick (see `sameStyle`).
	const portalStyle = createMemo(
		(): JSX.CSSProperties => {
			const view = portal()
			if (!view) return { position: 'relative', ...pictureStyle(props.world) }
			const at = onScreen(props.world, view.focus.x, view.focus.y)
			return {
				position: 'relative',
				// The Screen Filters' colours, but not their swaying: the Portal's zoom.
				...pictureStyle(props.world, true),
				transform: `translateX(${view.shake}px) scale(${view.zoom})`,
				'transform-origin': `${at.x}px ${at.y}px`,
			}
		},
		{ equals: sameStyle },
	)
	/**
	 * The canvas's shaking, punched in, and shrunk back zoomed out; and its
	 * silhouette: worked out each Tick, but set only when changed.
	 */
	const canvasTransform = createMemo(
		() =>
			`translate(${eruptionShake(props.world) + bossShake(props.world) + beastShake(props.world).x + bombShake(props.world) + slamShake(props.world) - punchIn().x}px, ${beastShake(props.world).y - punchIn().y}px) scale(${punchIn().scale / zoom()})`,
	)
	const canvasFilter = createMemo(() => silhouetteFilter(props.world))
	return (
		// The course's own colours, for the sky, the grass and the path.
		<div style={{ ...props.world.course.look?.palette, display: 'contents' }}>
			{/* Over the top of the course's own sky, once zoomed out. The top
			    of its gradient, so the join doesn't show. */}
			<div style={styles.sky} />
			{/* A volcano gone off: its burning sky, behind everything. */}
			<EruptionSky world={props.world} />
			<div style={portalStyle()}>
				<CanvasRenderer
					scene={props.scene}
					// Every sprite's `image-rendering: pixelated`.
					pixelated
					// Looking up a mountain, the canvas goes right down off the
					// screen, its scene still showing over the top of it.
					runOffScreen
					style={{
						// Its size is the camera's, which takes in more zoomed out
						// (to fit a Round's Players in): shrunk back to fill the screen.
						transform: canvasTransform(),
						'transform-origin': '0 0',
						background: 'transparent',
						// Black against a burning sky, in its silhouetted stretch.
						filter: canvasFilter(),
					}}
					loading={() => (
						<div style={styles.loading}>Loading {props.world.course.name}…</div>
					)}
				/>
			</div>
			{/* A heart beating: the screen thumping red with it. */}
			<Heartbeat world={props.world} />
			{/* ManBearPig's cut scene: black bars in over the top and bottom. */}
			<div style={{ ...styles.cutsceneBar, top: 0, height: cutsceneBar() }} />
			<div
				style={{ ...styles.cutsceneBar, bottom: 0, height: cutsceneBar() }}
			/>
			<ScreenWashes world={props.world} />
			<Show when={(portal()?.flash ?? 0) > 0}>
				<div style={{ ...styles.flash, opacity: portal()?.flash }} />
			</Show>
			{/* A boss's health, over the top of the screen. */}
			<BossBar world={props.world} />
			{/* Into the dark, a Portal's words in it, shaking: the sneeze. */}
			<Show when={(portal()?.dark ?? 0) > 0}>
				<div style={{ ...styles.dark, opacity: portal()?.dark }} />
			</Show>
			<Show when={portal()?.words}>
				{(words) => (
					<div
						style={{
							...styles.words,
							'font-size': `${words().size}px`,
							opacity: 1 - (words().fade ?? 0),
							transform: `translateX(${portal()?.shake ?? 0}px) scale(${1 + words().grow * 0.6}) rotate(${(portal()?.shake ?? 0) * 0.6}deg)`,
						}}
					>
						{words().text}
					</div>
				)}
			</Show>
			{/* Paused, or between Rounds: the whole screen shaded, not just the
			    canvas, which goes with the camera (see `styles.css`). */}
			<Show when={props.scene.modal.get() && !debugMenuOpen()}>
				<div style={styles.shade} />
			</Show>
			{props.overlay}
			{/* Scoop Slam's chair: someone smacked into the screen, cracking it,
			    over everything, the HUD too; not over the pause menu. */}
			<Show when={!props.scene.modal.get()}>
				<SlamSmackView world={props.world} />
			</Show>
			<Show when={showFrameMeter()}>
				<FrameMeter world={props.world} />
			</Show>
			{/* On the dev server: "," for the debug menu. */}
			{DebugMenu && (
				<Loading>
					<DebugMenu world={props.world} scene={props.scene} />
				</Loading>
			)}
		</div>
	)
}

/**
 * A heart beating, in view: the screen's edges thumping red, "lub", and a
 * little less, "dub", in time with its valves (see `HEARTBEAT`).
 */
function Heartbeat(props: { world: World }) {
	const heart = props.world.course.look?.heartbeat
	if (!heart) return null
	const strength = () => {
		const middle = props.world.camera() + props.world.viewWidth() / 2
		if (middle < heart.from || middle > heart.to) return 0
		const beat = beatAt(Math.max(0, props.world.ticks()))
		const lub = Math.max(0, 1 - beat / 16)
		const dub =
			beat >= HEARTBEAT_DUB
				? Math.max(0, 1 - (beat - HEARTBEAT_DUB) / 14) * 0.7
				: 0
		return Math.max(lub, dub)
	}
	return (
		<Show when={strength() > 0}>
			<div style={{ ...styles.heartbeat, opacity: strength() * 0.85 }} />
		</Show>
	)
}

/** How far the picture's punched in, ManBearPig roaring: past its shaking. */
const PUNCH_IN = 1.05

const styles = {
	cutsceneBar: {
		position: 'absolute',
		left: 0,
		right: 0,
		background: '#000',
		transition: 'height 0.35s ease-out',
		'pointer-events': 'none',
	},
	flash: {
		position: 'absolute',
		inset: 0,
		background: 'white',
		'pointer-events': 'none',
	},
	dark: {
		position: 'absolute',
		inset: 0,
		background: '#000',
		'pointer-events': 'none',
	},
	words: {
		position: 'absolute',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		color: '#fff',
		'font-family': 'var(--font-pixel)',
		'letter-spacing': '0.04em',
		'text-shadow': '0 0 18px rgba(255, 120, 140, 0.8), 6px 6px 0 #6a1020',
		'pointer-events': 'none',
	},
	heartbeat: {
		position: 'absolute',
		inset: 0,
		'pointer-events': 'none',
		background:
			'radial-gradient(ellipse at center, transparent 55%, rgba(170, 20, 40, 0.55) 100%)',
	},
	sky: {
		position: 'absolute',
		inset: 0,
		background: 'var(--sky-blue-top)',
	},
	shade: {
		position: 'absolute',
		inset: 0,
		background: 'var(--overlay-black-50)',
	},
	loading: {
		position: 'absolute',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		background: 'var(--ink)',
		color: 'white',
		'font-size': '32px',
	},
} satisfies Record<string, JSX.CSSProperties>
