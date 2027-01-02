import type { JSX } from '@solidjs/web'
import { For, Show } from 'solid-js'
import cheers from '../assets/stadium/cheers.png'
import flats from '../assets/stadium/flats.png'
import grandstand from '../assets/stadium/grandstand.png'
import masts from '../assets/stadium/masts.png'
import railing from '../assets/stadium/railing.png'
import { kristinebergFar } from '../courses/kit/backdrops'
import {
	SKYLINE_HEIGHT,
	TREELINE_HEIGHT,
	skyline,
	treeline,
} from '../courses/kit/stadiumScenery'
import { PATH_BACK, PX_PER_M, START_X, VERGE } from '../game/constants'
import type { View } from './Backdrop'
import { LANE_LINES, TRACK_INSIDE } from './art/track'
import { type ImageOf, paintTiled } from './paint/bands'
import { STAND_CHEERS } from './stadiumCheers'

/**
 * A stadium behind the track, for Kristineberg: the grandstand, white with its
 * wooden roof and benches and blue pillars, coming round once a lap; a
 * railing along the back of the track; floodlight masts; a line of trees;
 * the yellow blocks of flats beyond them; and the city far off, hazy, over
 * their roofs. Each is a picture, repeated, further back going by slower.
 */

/** A picture, as a CSS background. */
const image = (src: string) => `url("${src}")`

/** Where the concrete behind the track starts: everything stands on it. */
const APRON_TOP = (y: number) => y - PATH_BACK - VERGE

// --- The grandstand ---------------------------------------------------------

const STAND_WIDTH = 900
const STAND_HEIGHT = 272
/** It comes round once a lap: 400 m. */
const LAP = 400 * PX_PER_M
/** Where the first one is: the start line in front of it, towards its far end. */
const FIRST_STAND = START_X - 620

const STAND = image(grandstand)

/**
 * The crowd at the finish (`scripts/make-crowd.ts`): in the last stand,
 * half of it in view past the line, people getting up, arms in the air,
 * flags waved, scarves held up, each on their own time, so it's never all
 * at once. Every other stand goes by too fast to need it, so stays still.
 */
const CHEERS = image(cheers)
/** Up for about half a second, every 2 to 5 seconds. */
const CHEER_EVERY = [120, 300]
const CHEER_FOR = [20, 44]

/** Where the stand at the finish is: the first one that isn't over before the line. */
const finishStand = (finishX: number) =>
	FIRST_STAND + Math.ceil((finishX - STAND_WIDTH - FIRST_STAND) / LAP) * LAP

/** A number for each one, the same every time. */
const hash = (cheer: number) => {
	let n = Math.imul(cheer * 131 + 17, 0x45d9f3b)
	n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
	return (n ^ (n >>> 16)) >>> 0
}

/** Whether the `cheer`th one is up: never in a picture with no clock. */
const isUp = (view: View, cheer: number) => {
	if (view.ticks === undefined) return false
	const n = hash(cheer)
	const every = CHEER_EVERY[0] + (n % (CHEER_EVERY[1] - CHEER_EVERY[0]))
	const up = CHEER_FOR[0] + ((n >>> 12) % (CHEER_FOR[1] - CHEER_FOR[0]))
	return (view.ticks() + (n >>> 4)) % every < up
}

// --- The flats beyond, and trees between them --------------------------------

const CITY_WIDTH = 1400
const CITY_HEIGHT = 200
const CITY_PARALLAX = 0.25
const CITY = image(flats)

// --- The city far off, and the trees in front of the flats ---------------------

const SKYLINE_PARALLAX = 0.1
/** Further off than the skyline: hills and Västerbron, in the haze. */
const FAR_HEIGHT = 200
const FAR_PARALLAX = 0.05
const FAR = image(kristinebergFar)
const SKYLINE = image(skyline)
const TREES_PARALLAX = 0.4
const TREES = image(treeline)

// --- Floodlight masts ----------------------------------------------------------

const MAST_WIDTH = 1100
const MAST_HEIGHT = 420
const MAST_PARALLAX = 0.55

const MASTS = image(masts)

// --- The railing along the back of the track ------------------------------

const RAIL_WIDTH = 48
const RAIL_HEIGHT = 16
const RAILING = image(railing)

const layer: JSX.CSSProperties = { position: 'absolute', left: 0, right: 0 }

/**
 * Everything behind the track, front of the sky: the stadium's backdrop, in
 * place of Haga's hills. The track itself, and the concrete it's set in, are
 * the ground's.
 */
export function StadiumBackdrop(props: { world: View }) {
	const { terrain } = props.world
	const scroll = (parallax: number) =>
		`${Math.round(-props.world.camera() * parallax)}px`
	/** The top of the concrete behind the track: it's flat, so one height. */
	const apronTop = APRON_TOP(terrain.groundY(START_X))

	const stands: number[] = []
	for (let x = FIRST_STAND; x < terrain.finishX + 1600; x += LAP) stands.push(x)
	const atFinish = finishStand(terrain.finishX)

	const band = (
		image: string,
		top: number,
		height: number,
		parallax: number,
	): JSX.Element => (
		<div
			style={{
				...layer,
				top: `${top}px`,
				height: `${height}px`,
				'background-image': image,
				'background-repeat': 'repeat-x',
				'background-position-x': scroll(parallax),
			}}
		/>
	)

	return (
		<>
			{/* Far off, in the haze: wooded hills, and Västerbron. */}
			{band(FAR, apronTop - 40 - FAR_HEIGHT, FAR_HEIGHT, FAR_PARALLAX)}
			{band(
				SKYLINE,
				apronTop - 40 - SKYLINE_HEIGHT,
				SKYLINE_HEIGHT,
				SKYLINE_PARALLAX,
			)}
			{band(CITY, apronTop - 36 - CITY_HEIGHT, CITY_HEIGHT, CITY_PARALLAX)}
			{band(
				TREES,
				apronTop - 40 - TREELINE_HEIGHT,
				TREELINE_HEIGHT,
				TREES_PARALLAX,
			)}
			{band(MASTS, 40, MAST_HEIGHT, MAST_PARALLAX)}
			{/* A grass bank between the flats and the track. */}
			<div
				style={{
					...layer,
					top: `${apronTop - 44}px`,
					bottom: 0,
					background: '#7aa957',
				}}
			/>
			{band(RAILING, apronTop - RAIL_HEIGHT, RAIL_HEIGHT, 1)}
			{/* The grandstands, one a lap, right behind the track: they move with it. */}
			<div
				style={{
					position: 'absolute',
					inset: 0,
					transform: `translateX(${Math.round(-props.world.camera())}px)`,
					'will-change': 'transform',
				}}
			>
				<For each={stands}>
					{(x) => (
						<div
							style={{
								position: 'absolute',
								left: `${x}px`,
								top: `${apronTop - STAND_HEIGHT}px`,
								width: `${STAND_WIDTH}px`,
								height: `${STAND_HEIGHT}px`,
								'background-image': STAND,
							}}
						>
							<Show when={x === atFinish}>
								<For each={STAND_CHEERS}>
									{([left, top, width, height, along], cheer) => (
										<div
											style={{
												position: 'absolute',
												left: `${left}px`,
												top: `${top}px`,
												width: `${width}px`,
												height: `${height}px`,
												'background-image': CHEERS,
												'background-position': `${-along}px 0`,
												display: isUp(props.world, cheer()) ? 'block' : 'none',
											}}
										/>
									)}
								</For>
							</Show>
						</div>
					)}
				</For>
			</div>
		</>
	)
}

/**
 * The same, painted onto the canvas, in the backdrop's own coordinates,
 * `width` across and `height` down: see `createBackdropPainter`.
 */
export function paintStadiumBackdrop(
	ctx: CanvasRenderingContext2D,
	image: ImageOf,
	world: View,
	width: number,
	height: number,
) {
	const { terrain } = world
	const camera = world.camera()
	const scroll = (parallax: number) => Math.round(-camera * parallax)
	const apronTop = APRON_TOP(terrain.groundY(START_X))
	const band = (src: string, top: number, h: number, parallax: number) =>
		paintTiled(
			ctx,
			image,
			src,
			{ left: 0, top, width, height: h },
			{ x: scroll(parallax) },
		)
	// Far off, in the haze: wooded hills, and Västerbron.
	band(kristinebergFar, apronTop - 40 - FAR_HEIGHT, FAR_HEIGHT, FAR_PARALLAX)
	band(
		skyline,
		apronTop - 40 - SKYLINE_HEIGHT,
		SKYLINE_HEIGHT,
		SKYLINE_PARALLAX,
	)
	band(flats, apronTop - 36 - CITY_HEIGHT, CITY_HEIGHT, CITY_PARALLAX)
	band(
		treeline,
		apronTop - 40 - TREELINE_HEIGHT,
		TREELINE_HEIGHT,
		TREES_PARALLAX,
	)
	band(masts, 40, MAST_HEIGHT, MAST_PARALLAX)
	// A grass bank between the flats and the track.
	ctx.fillStyle = '#7aa957'
	ctx.fillRect(0, apronTop - 44, width, height - (apronTop - 44))
	band(railing, apronTop - RAIL_HEIGHT, RAIL_HEIGHT, 1)
	// The grandstands, one a lap, right behind the track: only those in view.
	const atFinish = finishStand(terrain.finishX)
	const left = Math.round(-camera)
	const first = Math.max(
		0,
		Math.floor((camera - FIRST_STAND - STAND_WIDTH) / LAP),
	)
	for (
		let x = FIRST_STAND + first * LAP;
		x < terrain.finishX + 1600 && x + left < width;
		x += LAP
	) {
		paintTiled(
			ctx,
			image,
			grandstand,
			{
				left: x + left,
				top: apronTop - STAND_HEIGHT,
				width: STAND_WIDTH,
				height: STAND_HEIGHT,
			},
			{ x: 0, down: true },
		)
		// At the finish, those up on their feet, over themselves sat down.
		if (x !== atFinish) continue
		STAND_CHEERS.forEach(([cx, cy, cw, ch, along], cheer) => {
			if (isUp(world, cheer))
				paintTiled(
					ctx,
					image,
					cheers,
					{
						left: x + left + cx,
						top: apronTop - STAND_HEIGHT + cy,
						width: cw,
						height: ch,
					},
					{ x: -along },
				)
		})
	}
}

/** The ground's layers for a running track, as offsets from the line everyone runs along. */
export const TRACK_GROUND: [number, string][] = [
	// The concrete behind the track, with a step at its back.
	[-PATH_BACK - VERGE, '#b9bec2'],
	[-PATH_BACK - VERGE + 2, '#d9dcde'],
	// The kerb, then the track, its lanes marked out in white.
	[-PATH_BACK - 2, '#f2f2f2'],
	[-PATH_BACK, '#a8442f'],
	[-PATH_BACK + 2, '#cd5a40'],
	...LANE_LINES.flatMap((y): [number, string][] => [
		[y, '#f4efe8'],
		[y + 2, '#cd5a40'],
	]),
	// Its inside edge, and the football pitch's turf, with a line on it.
	[TRACK_INSIDE, '#f4efe8'],
	[TRACK_INSIDE + 2, '#59b448'],
	[34, '#f4efe8'],
	[36, '#59b448'],
]
