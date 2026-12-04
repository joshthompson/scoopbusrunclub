import busBackAsset from '@/assets/bus/bus-back.png'
import busAsset from '@/assets/bus/bus.png'
import scoopAsset from '@/assets/bus/scoop.png'
import shadowAsset from '@/assets/bus/shadow.png'
import wheel1Asset from '@/assets/bus/wheel1.png'
import wheel2Asset from '@/assets/bus/wheel2.png'
import wheel3Asset from '@/assets/bus/wheel3.png'
import wheel4Asset from '@/assets/bus/wheel4.png'
import windowsAsset from '@/assets/bus/windows.png'
import type { RunnerData } from '@/data/runners'
import { formatLongDuration } from '@/utils/wrappedFormat'
import { css, cx } from '@style/css'
import { For, createSignal, onCleanup, onMount } from 'solid-js'
import { PoseSprite, type RunnerPose } from './RunnerPose'

/**
 * Wrapped's last slide: the year's totals, under the Scoop Bus drawn big with
 * everyone who ran dancing on its roof.
 */

export interface FinaleRider {
	runnerKey: string
	runner: RunnerData
	pose: RunnerPose
}

export interface WrappedFinaleData {
	/** How many members ran a parkrun this year. */
	members: number
	runs: number
	distanceKm: number
	seconds: number
	/** Everyone with art to stand on the bus, in the order they're stood. */
	riders: FinaleRider[]
}

export function WrappedFinale(props: { data: WrappedFinaleData }) {
	return (
		<div class={styles.finale}>
			<BusScene riders={props.data.riders} />
			<div class={styles.stats}>
				<div class={styles.headline}>
					<strong>{props.data.members}</strong> Scoop Busers
				</div>
				<div class={styles.line}>
					Ran <strong>{props.data.runs.toLocaleString()}</strong> parkruns
				</div>
				<div class={styles.line}>
					Total distance{' '}
					<strong>{props.data.distanceKm.toLocaleString()}km</strong>!
				</div>
				<div class={styles.line}>
					Total time: <strong>{formatLongDuration(props.data.seconds)}</strong>
				</div>
			</div>
		</div>
	)
}

// ---------------------------------------------------------------------------
// The bus
// ---------------------------------------------------------------------------

/** Room above the bus for the riders' heads and arms, in the bus's pixels. */
const HEADROOM = 56

/** The riders, half as big again as the bus's pixels: big enough to know. */
const RIDER_PX = 1.5

/** Room left of the body for the scoop, which hangs off the front. */
const BUS_LEFT = 22

/** The whole picture: the scoop, the body, and its shadow under the wheels. */
const STAGE_WIDTH = 272
const STAGE_HEIGHT = 213

/**
 * The parts of the bus round its body, as the header assembles it (see
 * `BusController`): where each sits from the body's top-left, in its pixels.
 * The back shows through the windows, which are glazed over it, and goes
 * behind the wheels. The wheels and shadow stay on the ground; everything else
 * rides on the suspension.
 */
const WHEELS = [
	{ src: wheel2Asset, x: 5, y: 103, width: 34, height: 38 },
	{ src: wheel1Asset, x: 73, y: 105, width: 34, height: 38 },
	{ src: wheel3Asset, x: 160, y: 105, width: 19, height: 23 },
	{ src: wheel4Asset, x: 197, y: 102, width: 26, height: 30 },
]

/**
 * The top edge of the roof at `x`, in the bus's pixels down from its top. It's
 * drawn three-quarters on, so the roof falls away from the front (left) to the
 * back: level with the top at x 60, 21 pixels down by x 243.
 */
const roofTop = (x: number) => Math.max(0, ((x - 60) * 21) / 183)

/**
 * Where on the roof riders stand, front to back, in the bus's pixels: from
 * over the cab to the back. At their size they overlap a little.
 */
const ROOF_FROM = 48
const ROOF_TO = 236

/**
 * Up to nine abreast; more stand in rows, each a few pixels further back and
 * so a few higher up the roof, staggered so the ones behind show between.
 */
function placeRiders(count: number) {
	const rows = count <= 9 ? 1 : count <= 18 ? 2 : 3
	const perRow = Math.ceil(count / rows)
	const spacing = (ROOF_TO - ROOF_FROM) / perRow
	const places: { x: number; feet: number; row: number }[] = []
	for (let i = 0; i < count; i++) {
		const row = i % rows
		const across = Math.floor(i / rows)
		// The back row (0) stands highest; each row in front a little lower.
		const stagger = row % 2 === 1 ? spacing / 2 : 0
		const x = Math.min(
			ROOF_TO,
			ROOF_FROM + spacing * (across + 0.5) + stagger - spacing / 4,
		)
		const depth = rows === 1 ? 3 : 1 + row * 4
		places.push({ x, feet: HEADROOM + roofTop(x) + depth, row })
	}
	// Drawn back to front, so the nearer ones stand in front, and the ones
	// behind the front row a touch dimmer.
	return places
		.map((place, i) => ({ ...place, i, isBack: place.row < rows - 1 }))
		.sort((a, b) => a.row - b.row)
}

/**
 * The bus, scaled up to the slide's width, idling, with the riders dancing on
 * top. Drawn at one CSS pixel to each of the bus's own and scaled as a whole,
 * so the riders and the bus stay on one pixel grid at any size.
 */
function BusScene(props: { riders: FinaleRider[] }) {
	let scene!: HTMLDivElement
	const [scale, setScale] = createSignal(1)
	onMount(() => {
		const measure = () => setScale(scene.clientWidth / STAGE_WIDTH || 1)
		measure()
		const observer = new ResizeObserver(measure)
		observer.observe(scene)
		onCleanup(() => observer.disconnect())
	})
	const places = () => placeRiders(props.riders.length)
	return (
		<div
			ref={scene}
			class={styles.scene}
			role="img"
			aria-label="Everyone on the Scoop Bus"
		>
			<div class={styles.stage} style={{ scale: String(scale()) }}>
				<Part
					src={shadowAsset}
					x={-20}
					y={107}
					width={270}
					height={50}
					class={styles.shadow}
				/>
				{/*
				 * The back, under the wheels, as the header has it: riding on the
				 * suspension with the rest, in a layer of its own so the wheels,
				 * which stay on the ground, can go between it and the body.
				 */}
				<div class={styles.ride}>
					<Part src={busBackAsset} x={0} y={0} width={247} height={127} />
				</div>
				<For each={WHEELS}>{(wheel) => <Part {...wheel} />}</For>
				<div class={styles.ride}>
					<Part
						src={windowsAsset}
						x={26}
						y={26}
						width={212}
						height={40}
						class={styles.windows}
					/>
					<Part src={busAsset} x={0} y={0} width={247} height={127} />
					<Part src={scoopAsset} x={-22} y={94} width={88} height={57} />
					<For each={places()}>
						{(place) => {
							const rider = props.riders[place.i]
							return (
								<div
									class={styles.rider}
									style={{
										left: `${BUS_LEFT + place.x}px`,
										top: `${place.feet}px`,
									}}
									data-back={place.isBack ? '' : undefined}
								>
									<PoseSprite
										runnerKey={rider.runnerKey}
										runner={rider.runner}
										pose={rider.pose}
										px={RIDER_PX}
										class={styles.riderSprite}
									/>
								</div>
							)
						}}
					</For>
				</div>
			</div>
		</div>
	)
}

/** One of the bus's pictures, placed from the body's top-left. */
function Part(props: {
	src: string
	x: number
	y: number
	width: number
	height: number
	class?: string
}) {
	return (
		<img
			src={props.src}
			alt=""
			width={props.width}
			height={props.height}
			class={cx(styles.part, props.class)}
			style={{
				left: `${BUS_LEFT + props.x}px`,
				top: `${HEADROOM + props.y}px`,
			}}
		/>
	)
}

// Panda reads styles out of the source as it builds, so the sizes below are
// written out: the stage is 272 × 213 (`STAGE_WIDTH`, `STAGE_HEIGHT`).
const styles = {
	finale: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'stretch',
		gap: '0.5rem',
	}),
	/** As wide as the slide, as tall as the bus and its riders at that width. */
	scene: css({
		position: 'relative',
		width: '100%',
		aspectRatio: '272 / 213',
		// Its size is set by the width alone, which `FitToBox` can measure without
		// waiting on the scale.
		overflow: 'hidden',
	}),
	stage: css({
		position: 'absolute',
		top: 0,
		left: 0,
		width: '272px',
		height: '213px',
		transformOrigin: '0 0',
		'& img': { imageRendering: 'pixelated' },
	}),
	/** The bus and everyone on it, idling up and down a pixel. */
	ride: css({
		position: 'absolute',
		inset: 0,
		animation: 'storyBusIdle 0.5s steps(1) infinite',
		_motionReduce: { animation: 'none' },
	}),
	part: css({
		position: 'absolute',
		maxWidth: 'none',
	}),
	/** Faint, as the header has it. */
	shadow: css({
		opacity: 0.1,
	}),
	/** Glazed, as the header has them: the back of the bus shows through. */
	windows: css({
		opacity: 0.75,
	}),
	/** A point where a rider's feet go; the sprite stands up from it. */
	rider: css({
		position: 'absolute',
		width: 0,
		height: 0,
		'&[data-back]': { filter: 'brightness(0.88)' },
	}),
	riderSprite: css({
		position: 'absolute',
		bottom: 0,
		left: 0,
		translate: '-50% 0',
	}),
	stats: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.3rem',
		fontSize: '1.35rem',
		fontWeight: 500,
		lineHeight: 1.25,
		textWrap: 'balance',
		'& strong': { fontWeight: 800 },
	}),
	headline: css({
		fontSize: '1.9rem',
		fontWeight: 700,
		marginBottom: '0.2rem',
		'& strong': { fontSize: '2.6rem' },
	}),
	line: css({
		'& strong': { fontSize: '1.6rem' },
	}),
}
