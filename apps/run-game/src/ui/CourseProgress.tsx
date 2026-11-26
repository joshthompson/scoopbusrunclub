import { For, type JSX, Show } from 'solid-js'
import { START_X } from '../game/constants'
import type { Racer, World } from '../game/world'

/**
 * How far round the course each runner is: a slim bar, the start on its
 * left and the finish on its right, with each runner's head sliding along
 * it. One in a single run or Endless; a head each, in their colours, in a
 * Round, so everyone can see who's ahead and how much is left. In the HUD's
 * ink, under whatever it's put.
 */
export function CourseProgress(props: {
	world: World
	/** Bigger, as the rest of the HUD is, on a TV. */
	scale?: number
}) {
	const { world } = props
	const px = (n: number) => `${n * (props.scale ?? 1)}px`
	/** An x, as how far along the course it is: 0 to 1. */
	const along = (x: number) =>
		Math.max(0, Math.min(1, (x - START_X) / (world.terrain.finishX - START_X)))
	// Read the tick, so they keep moving: bodies aren't signals.
	const left = (racer: Racer) => {
		world.ticks()
		return `${along(racer.body.x) * 100}%`
	}

	return (
		<div
			style={{
				...styles.track,
				width: px(170),
				height: px(6),
				'margin-top': px(14),
				'margin-bottom': px(8),
			}}
		>
			<div style={{ ...styles.finish, height: px(14) }} />
			<For each={world.racers}>
				{(racer) => (
					<div
						style={{
							...styles.head,
							width: px(22),
							height: px(22),
							left: left(racer),
							// Their colour in a Round; the HUD's ink on your own.
							'border-color': racer.colour ?? 'var(--hud-ink, var(--ink))',
							// Out of it, scooped or fallen: faded where they stopped.
							opacity: racer.out && racer.out !== 'finished' ? 0.45 : 1,
						}}
					>
						<Show
							when={racer.runner.sprite.face}
							fallback={
								<div
									style={{
										...styles.dot,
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
									style={styles.face}
								/>
							)}
						</Show>
					</div>
				)}
			</For>
		</div>
	)
}

const styles = {
	track: {
		position: 'relative',
		background: 'var(--hud-ink, var(--ink))',
		opacity: 0.85,
		'border-radius': '3px',
	},
	/** A tick at the right-hand end: the finish. */
	finish: {
		position: 'absolute',
		right: 0,
		top: '50%',
		width: '3px',
		transform: 'translateY(-50%)',
		background: 'var(--hud-ink, var(--ink))',
	},
	head: {
		position: 'absolute',
		top: '50%',
		'box-sizing': 'border-box',
		border: '2px solid',
		'border-radius': '50%',
		background: 'white',
		overflow: 'hidden',
		transform: 'translate(-50%, -50%)',
	},
	face: {
		width: '100%',
		height: '100%',
		'object-fit': 'contain',
		display: 'block',
	},
	dot: { width: '100%', height: '100%' },
} satisfies Record<string, JSX.CSSProperties>
