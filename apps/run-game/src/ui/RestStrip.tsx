import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { Show, onCleanup } from 'solid-js'
import {
	HAGA_PATH_HEIGHT,
	HAGA_PATH_WIDTH,
	hagaPath,
} from '../draw/art/hagaPath'
import type { Playable } from '../runners/playable'
import { REST_BEAT_MS, type RestSprite } from '../runners/resting'
import { RunStrip } from './RunStrip'

/**
 * One clock for every rest on screen, a beat at a time: going while any
 * are shown, stopped when none are.
 */
const [beat, setBeat] = createSignal(0)
let shown = 0
let timer: ReturnType<typeof setInterval> | undefined
function useBeat() {
	shown++
	timer ??= setInterval(() => setBeat((b) => b + 1), REST_BEAT_MS)
	onCleanup(() => {
		shown--
		if (shown === 0 && timer) {
			clearInterval(timer)
			timer = undefined
		}
	})
	return beat
}

/** A number for a runner, the same every time: where in their rest they start. */
const offsetOf = (id: string) => {
	let n = 0
	for (const ch of id) n = (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0
	return n
}

/**
 * Someone at rest (see `runners/rest.ts`), at `scale` times their pixel
 * size, facing right as `RunStrip` does: their rest's frames, a beat each,
 * from a point in it that's theirs, so a screenful aren't all in step.
 */
export function RestStrip(props: {
	rest: RestSprite
	id: string
	scale: number
	style?: JSX.CSSProperties
}) {
	const now = useBeat()
	const frame = () => {
		const { beats } = props.rest
		return beats[(now() + offsetOf(props.id)) % beats.length]
	}
	return (
		<div
			class="pixelated"
			style={{
				width: `${props.rest.width * props.scale}px`,
				height: `${props.rest.height * props.scale}px`,
				'flex-shrink': 0,
				'background-image': `url(${props.rest.strip})`,
				'background-size': 'auto 100%',
				'background-repeat': 'no-repeat',
				'background-position-x': `${-frame() * props.rest.width * props.scale}px`,
				transform: 'scaleX(-1)',
				...props.style,
			}}
		/>
	)
}

/**
 * A runner on their card: at rest, on a patch of the header's path, until
 * they're picked; then running, the path going by under them, as on a
 * preview's stage. Their stand pose, still, if they've no rest yet.
 */
export function CardRunner(props: {
	runner: Playable
	picked: boolean
	scale: number
}) {
	const sprite = () => props.runner.sprite
	return (
		<>
			<div style={{ ...styles.path, ...(props.picked ? styles.moving : {}) }} />
			<div style={styles.art}>
				<Show
					when={!props.picked}
					fallback={
						<RunStrip
							run={sprite().run}
							width={sprite().width}
							height={sprite().height}
							scale={props.scale}
							stride={0.4}
						/>
					}
				>
					<Show
						when={sprite().rest}
						fallback={
							<Show
								when={
									sprite().stand?.includes('#') ? undefined : sprite().stand
								}
								fallback={
									<RunStrip
										run={sprite().run}
										width={sprite().width}
										height={sprite().height}
										scale={props.scale}
										style={{ animation: 'none' }}
									/>
								}
							>
								{(stand) => (
									<div
										class="pixelated"
										style={{
											width: `${sprite().width * props.scale}px`,
											height: `${sprite().height * props.scale}px`,
											'background-image': `url(${stand()})`,
											'background-size': 'auto 100%',
											'background-repeat': 'no-repeat',
											transform: 'scaleX(-1)',
										}}
									/>
								)}
							</Show>
						}
					>
						{(rest) => (
							<RestStrip
								rest={rest()}
								id={props.runner.id}
								scale={props.scale}
							/>
						)}
					</Show>
				</Show>
			</div>
		</>
	)
}

/** The header's path, at half its size, along a card's bottom. */
const PATH_HEIGHT = HAGA_PATH_HEIGHT / 2
const PATH_WIDTH = HAGA_PATH_WIDTH / 2

const styles = {
	path: {
		position: 'absolute',
		left: 0,
		right: 0,
		bottom: '-6px',
		height: `${PATH_HEIGHT}px`,
		'background-image': `url(${hagaPath})`,
		'background-size': `auto ${PATH_HEIGHT}px`,
		'background-repeat': 'repeat-x',
		'image-rendering': 'pixelated',
		'pointer-events': 'none',
	},
	/** Going by under them, picked, as on a preview's stage. */
	moving: {
		'--band': `${PATH_WIDTH}px`,
		animation: `band-scroll ${(PATH_WIDTH * 5) / 637}s linear infinite`,
	},
	/**
	 * Over the path, out to the card's border: anyone wider is cut off there.
	 * Not under the pointer: picking the card swaps what's in here (at rest
	 * for running), and a press on something gone by its release is no click.
	 */
	art: {
		position: 'relative',
		'pointer-events': 'none',
		display: 'flex',
		'justify-content': 'center',
		'flex-shrink': 0,
		width: 'calc(100% + 6px)',
		margin: '0 -3px',
		overflow: 'hidden',
	},
} satisfies Record<string, JSX.CSSProperties>
