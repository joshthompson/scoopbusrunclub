import { For, type JSX, Show, onMount } from 'solid-js'
import { headTop } from '../draw/heads'
import { touchScreen } from '../input'
import type { Playable } from '../runners/playable'
import { play } from '../sfx'
import { RunStrip, tallWithHat } from '../ui/RunStrip'
import { RunnerStage, nameSize } from '../ui/RunnerStage'

/** How long one spark takes to fly out and fade, in seconds. */
const SPARK_TIME = 1.2
/** Sparks in each wave. */
const PER_WAVE = 20
/** How far the furthest go: to the stage's sides, and its top and bottom. */
const REACH = 175
const FLATTEN = 0.55
/** The stage's height, and how far up it the runner's feet are. */
const STAGE_HEIGHT = 180
const FEET_UP = 22
/** The tallest the runner's drawn, hat and all. */
const TALLEST = 152

/**
 * Gold twinkles bursting out from behind the new runner for as long as
 * they're shown off: two waves, half a burst apart and turned half a step
 * from each other, so there's always one going. Each goes a near, far or
 * middling way, so they fill the stage rather than ring it, the far ones
 * bigger; every other one a deeper gold, to show against the sky. The same
 * every time.
 */
const SPARKS = Array.from({ length: PER_WAVE * 2 }, (_, n) => {
	const wave = Math.floor(n / PER_WAVE)
	const i = n % PER_WAVE
	const angle = ((i + wave / 2) / PER_WAVE) * Math.PI * 2
	const share = [0.45, 1, 0.75][i % 3]
	return {
		dx: Math.round(Math.cos(angle) * REACH * share),
		dy: Math.round(Math.sin(angle) * REACH * share * FLATTEN),
		size: share === 1 ? 15 : 9,
		color: i % 2 ? '#ffd23f' : '#ff9f1c',
		// The first as the card finishes popping in.
		delay: 0.3 + (wave * SPARK_TIME) / 2,
	}
})

/**
 * A runner just unlocked, at the end of a course, before its summary: one
 * at a time, each its own screen, big, running, and what unlocked them.
 * Continue for the next, or, after the last, the summary.
 */
export function UnlockReveal(props: {
	runner: Playable
	/** Which this is, from 1, and of how many. */
	number: number
	count: number
	onContinue: () => void
}) {
	onMount(() => play('cheer'))
	const last = () => props.number === props.count
	/** As big as they fit, their own hat on too, if they've one. */
	const scale = () =>
		Math.min(5, Math.floor(TALLEST / tallWithHat(props.runner.sprite)))
	/**
	 * Their middle, down the stage: where the sparks come from. Halfway from
	 * the top of their head, as found in their picture, to their feet, as
	 * there's often room over them in it (Link's a dog, in a runner-sized
	 * frame). The frame's middle, till their head's been found.
	 */
	const middle = () => {
		const { run, width, height } = props.runner.sprite
		const feet = STAGE_HEIGHT - FEET_UP
		const head = headTop(run[0] ?? '', width, height)?.y ?? 0
		return feet - ((height - head) * scale()) / 2
	}
	return (
		<div style={styles.backdrop}>
			<div style={styles.panel}>
				<div style={styles.title}>New runner unlocked!</div>
				<Show when={props.count > 1}>
					<div style={styles.count}>
						{props.number} of {props.count}
					</div>
				</Show>
				<RunnerStage height={STAGE_HEIGHT}>
					{/* Before them, so behind them. */}
					<For each={SPARKS}>
						{(spark) => (
							<div
								style={{
									...styles.spark,
									width: `${spark.size}px`,
									height: `${spark.size}px`,
									background: spark.color,
									top: `${middle() - spark.size / 2}px`,
									'margin-left': `${-spark.size / 2}px`,
									'--dx': `${spark.dx}px`,
									'--dy': `${spark.dy}px`,
									animation: `unlock-spark ${SPARK_TIME}s ease-out ${spark.delay}s infinite`,
								}}
							/>
						)}
					</For>
					<RunStrip
						run={props.runner.sprite.run}
						hat={props.runner.sprite.ownHat}
						width={props.runner.sprite.width}
						height={props.runner.sprite.height}
						scale={scale()}
						stride={0.4}
						style={{
							position: 'relative',
							'margin-bottom': `${FEET_UP}px`,
						}}
					/>
				</RunnerStage>
				<div
					style={{
						...styles.name,
						'font-size': `${nameSize(props.runner.name, [48, 38, 28])}px`,
					}}
				>
					{props.runner.name}
				</div>
				<Show when={props.runner.tagline}>
					<div style={styles.tagline}>{props.runner.tagline}</div>
				</Show>
				<Show when={props.runner.unlock}>
					<div style={styles.why}>{props.runner.unlock}</div>
				</Show>
				<div style={styles.hint}>Choose them next time you pick a runner</div>
				<button type="button" style={styles.go} onClick={props.onContinue}>
					{last() ? 'Continue' : 'Next unlock'}
					{touchScreen() ? ' ▶' : ' ↵'}
				</button>
			</div>
		</div>
	)
}

const styles = {
	backdrop: {
		position: 'absolute',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		background: 'rgba(15, 31, 41, 0.55)',
		animation: 'unlock-backdrop-in 0.4s ease-out both',
		'pointer-events': 'auto',
	},
	/** Gold-edged, popping in, and glowing on: not to be missed. */
	panel: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '8px',
		width: '420px',
		'box-sizing': 'border-box',
		padding: '18px 24px 20px',
		background: 'linear-gradient(#3a6aa8, #22406e)',
		color: 'white',
		border: '4px solid #ffd23f',
		animation:
			'new-runner-pop 0.5s ease-out both, new-runner-glow 1.4s ease-in-out 0.5s infinite',
	},
	title: { 'font-size': '30px', color: '#ffd23f', 'line-height': 1 },
	count: { 'font-size': '15px', opacity: 0.9 },
	name: {
		'margin-top': '4px',
		color: '#ffd23f',
		'white-space': 'nowrap',
		'line-height': 1,
		'text-shadow': '3px 3px 0 #b33a2a',
	},
	/** A line about them, under their name. */
	tagline: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '17px',
		'font-style': 'italic',
		'text-align': 'center',
	},
	/** Where they were found: one line. */
	why: { 'font-size': '16px', color: '#7fe08a', 'white-space': 'nowrap' },
	hint: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '15px',
		opacity: 0.9,
	},
	/**
	 * One of `SPARKS`, over and over (its animation's on it, with its
	 * delay). Hidden till its first burst.
	 */
	spark: {
		position: 'absolute',
		left: '50%',
		// A plus, three blocks across: a pixel twinkle.
		'clip-path':
			'polygon(33.3% 0, 66.7% 0, 66.7% 33.3%, 100% 33.3%, 100% 66.7%, 66.7% 66.7%, 66.7% 100%, 33.3% 100%, 33.3% 66.7%, 0 66.7%, 0 33.3%, 33.3% 33.3%)',
		opacity: 0,
		'pointer-events': 'none',
	},
	go: {
		'margin-top': '6px',
		'min-width': '220px',
		padding: '8px 18px',
		background: '#ffd23f',
		color: 'var(--ink)',
		border: '3px solid var(--ink)',
		'font-size': '22px',
		'box-shadow': '4px 4px 0 #b33a2a',
		animation: 'go-pulse 1.2s ease-in-out infinite',
	},
} satisfies Record<string, JSX.CSSProperties>
