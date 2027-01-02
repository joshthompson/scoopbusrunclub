import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, createMemo } from 'solid-js'
import { START_X } from '../game/constants'
import { BABY_BUS_PARKED, type Racer, type World } from '../game/world'

/**
 * How far round the course each runner is: a slim bar, the start on its
 * left and the finish on its right, with each runner's head sliding along
 * it, just their face, at a cell to 2 px like the rest of the game. One
 * in a single run or Endless; a face each in a Round, so everyone can see
 * who's ahead and how much is left. The Scoop Bus too, a tiny one, coming
 * up behind them, wherever there's a bus. In the HUD's ink, under whatever
 * it's put.
 */
export function CourseProgress(props: {
	world: World
	/** Bigger, as the rest of the HUD is, on a TV. */
	scale?: number
}) {
	const { world } = props
	const px = (n: number) => `${n * (props.scale ?? 1)}px`
	/**
	 * An x, as how far along the bar it is, in whole pixels from its start:
	 * moved only as it moves a pixel, not every Tick, and by a transform,
	 * so the page isn't laid out again for it.
	 */
	const along = (x: number) =>
		Math.round(
			Math.max(
				0,
				Math.min(1, (x - START_X) / (world.terrain.finishX - START_X)),
			) *
				WIDTH *
				(props.scale ?? 1),
		)
	// Read the tick, so they keep moving: bodies aren't signals.
	const at = (racer: Racer) =>
		createMemo(() => {
			world.ticks()
			return along(racer.body.x)
		})
	/** Where the bus's front is along it, its scoop: none in Baby Mode, a minigame, or parked out of the way. */
	const bus = createMemo(() => {
		world.ticks()
		const x = world.busX()
		if (world.baby || world.minigame || x <= BABY_BUS_PARKED) return undefined
		return along(x)
	})

	return (
		<div
			style={{
				...styles.track,
				width: px(WIDTH),
				height: px(6),
				'margin-top': px(14),
				'margin-bottom': px(8),
			}}
		>
			<div style={{ ...styles.finish, height: px(14) }} />
			{/* Behind the faces, so whoever it's catching still shows. */}
			<Show when={bus() !== undefined}>
				<svg
					viewBox={`0 0 ${BUS[0].length} ${BUS.length}`}
					width={px(BUS[0].length * CELL)}
					height={px(BUS.length * CELL)}
					shape-rendering="crispEdges"
					style={{
						...styles.bus,
						transform: `translate(calc(${bus()}px - 100%), -50%)`,
					}}
					role="img"
					aria-label="Scoop Bus"
				>
					<For each={BUS_PATHS}>
						{([fill, d]) => <path d={d} style={{ fill }} />}
					</For>
				</svg>
			</Show>
			<For each={world.racers}>
				{(racer) => {
					/** The face's own size in cells, once it's loaded: drawn at 2 px a cell. */
					const [cells, setCells] = createSignal<{ w: number; h: number }>()
					const size = () => {
						const c = cells()
						return c && { width: px(c.w * CELL), height: px(c.h * CELL) }
					}
					const x = at(racer)
					return (
						<div
							style={{
								...styles.head,
								transform: `translate(calc(${x()}px - 50%), -50%)`,
								// Out of it, scooped or fallen: faded where they stopped.
								opacity: racer.out && racer.out !== 'finished' ? 0.45 : 1,
							}}
						>
							<Show
								when={racer.runner.sprite.face}
								fallback={
									// No face: a square of their colour.
									<div
										style={{
											width: px(8),
											height: px(8),
											background: racer.colour ?? 'white',
										}}
									/>
								}
							>
								{(face) => (
									<img
										src={face()}
										alt=""
										class="pixelated"
										onLoad={(e) =>
											setCells({
												w: e.currentTarget.naturalWidth,
												h: e.currentTarget.naturalHeight,
											})
										}
										style={{
											...styles.face,
											width: size()?.width,
											height: size()?.height ?? px(18),
										}}
									/>
								)}
							</Show>
						</div>
					)
				}}
			</For>
		</div>
	)
}

/** How long the bar is, in px. */
const WIDTH = 170

/** Screen pixels to a cell of a face: the game's grid. */
const CELL = 2

/**
 * The Scoop Bus, tiny, in cells, facing the finish: yellow, its windows,
 * its stripe, its wheels, and its blue scoop out front. Its colours are the
 * club's bus emoji's.
 */
const BUS = [
	'AAAAAAAAAA....',
	'ABBABBABBBA...',
	'ABBABBABBBA...',
	'AAAAAAAAAAAA..',
	'CCCCCCCCAAAEE.',
	'AAAAAAAAAAAFGG',
	'ADHHDAADHHDFGG',
	'..HH....HHFFEE',
]
const BUS_COLOURS: Record<string, string> = {
	A: '#f4b221',
	B: '#a4e1f6',
	C: '#966d15',
	D: '#e09f12',
	E: '#1476ad',
	F: '#2a9bd6',
	G: '#0b537a',
	H: '#000000',
}
/** Its cells, a path for each colour. */
const BUS_PATHS = Object.entries(BUS_COLOURS).map(([key, fill]) => [
	fill,
	BUS.flatMap((row, y) =>
		[...row].map((cell, x) => (cell === key ? `M${x} ${y}h1v1H${x}z` : '')),
	).join(''),
])

const styles = {
	track: {
		position: 'relative',
		background: 'var(--hud-ink, var(--ink))',
		opacity: 0.85,
		'box-shadow': '0 0 0 1px rgba(0, 0, 0, 0.45)',
	},
	/** A tick at the right-hand end: the finish. */
	finish: {
		position: 'absolute',
		right: 0,
		top: '50%',
		width: '3px',
		transform: 'translateY(-50%)',
		background: 'var(--hud-ink, var(--ink))',
		'box-shadow': '0 0 0 1px rgba(0, 0, 0, 0.45)',
	},
	/**
	 * Its scoop's tip on where the bus's front is: hanging off the bar's
	 * start, behind it, till it's past the start line.
	 */
	bus: {
		position: 'absolute',
		left: 0,
		top: '50%',
		display: 'block',
		overflow: 'visible',
	},
	/**
	 * Its own size, whatever's left of the bar: shrink-to-fit would squeeze
	 * it to the room between it and the bar's end, and the face with it,
	 * as it nears the finish.
	 */
	head: {
		position: 'absolute',
		left: 0,
		top: '50%',
		width: 'max-content',
	},
	/** Turned to face the finish, the way they're running: faces are drawn facing left. */
	face: { display: 'block', 'max-width': 'none', transform: 'scaleX(-1)' },
} satisfies Record<string, JSX.CSSProperties>
