import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, createEffect, onCleanup, onSettled } from 'solid-js'
import { MEDAL_ART, MEDAL_COLUMNS, MEDAL_ROWS, METALS } from '../draw/art/medal'
import type { Medal } from '../game/medals'
import { touchScreen } from '../input'
import { type Sound, play } from '../sfx'

/**
 * A medal got for the first time: one better than any got there before.
 * Which of the summary's medals it is, the course's or Endless's (see
 * `Summary`); where (a course's name, or Endless); what it was before, if
 * anything; what got it, and what it takes.
 */
export interface MedalWon {
	slot: MedalSlot
	medal: Medal
	where: string
	before?: Medal
	/** Shown off again, tapped in the summary: had already, not new. */
	again?: boolean
	/** What got it: "9,250 pts", "12 courses". */
	got: string
	/** What it takes: "Gold at 9,000 pts". */
	takes: string
}

/** The summary's two medals: the course's, and in Endless, the run's. */
export type MedalSlot = 'course' | 'endless'

export const MEDAL_NAMES: Record<Medal, string> = {
	bronze: 'Bronze',
	silver: 'Silver',
	gold: 'Gold',
}

/** How many screen pixels a pixel of the medal is, in the middle. */
const SCALE = 12
const WIDTH = MEDAL_COLUMNS * SCALE
const HEIGHT = MEDAL_ROWS * SCALE
/** How thick it is: a picture of it every pixel through, its edge, darker. */
const THICK = 10
/** The space it spins in. */
const STAGE_HEIGHT = 250

/**
 * A moment for the summary to be seen first, then how long it takes to fly
 * out of it to the middle, and back, in seconds.
 */
const WAIT = 0.2
const FLY = 0.7
const FLY_BACK = 0.45
/** When it starts spinning, halfway there; how long for, getting slower. */
const SPIN_AT = WAIT + FLY / 2
const SPIN = 1.5
/** And when it stops, face on, and lands: the fanfare. */
const LAND = SPIN_AT + SPIN
/** How many times round it goes. */
const TURNS = 4
/** The spin's easing: fast, and slowing right down at the end. */
const EASE = [0.12, 0.7, 0.3, 1] as const
/** Its idling (see `medal-idle`), from `after` seconds on. */
const idle = (after: number) => `medal-idle 6s ease-in-out ${after}s infinite`

/**
 * Swiped round, once it's landed: how far a finger (or the mouse) moves
 * before it's a swipe and not a tap (Continue), in px; how far round a px
 * along turns it; and the fastest it goes, in degrees a ms.
 */
const SWIPE_SLOP = 8
const DEGREES_PER_PX = 1.2
const TOP_SPEED = 4
/**
 * Let go, it spins on, slowing (`FRICTION` a ms), till it's slow enough to
 * be pulled round to face on, springing (`PULL`, damped by `DAMPING`), and
 * goes back to idling.
 */
const FRICTION = 0.997
const SLOW = 0.3
const PULL = 0.00015
const DAMPING = 0.022

/**
 * How far through the spin, in time, it's `share` of the way round: the
 * point on `EASE` that far up it, found by halving.
 */
function whenAt(share: number) {
	const along = (a: number, b: number, s: number) =>
		3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3
	let low = 0
	let high = 1
	for (let i = 0; i < 30; i++) {
		const s = (low + high) / 2
		if (along(EASE[1], EASE[3], s) < share) low = s
		else high = s
	}
	return along(EASE[0], EASE[2], low)
}

/**
 * When it's edge on, in seconds from the start: a glint of a tick each
 * time, quick and then slower, as it spins down. None closer than a few
 * hundredths of a second, so the first few are a whirr, not a buzz.
 */
const TICKS = (() => {
	const ticks: number[] = []
	for (let k = 0; k < TURNS * 2; k++) {
		const at = SPIN_AT + whenAt((90 + 180 * k) / (360 * TURNS)) * SPIN
		if (!ticks.length || at - ticks[ticks.length - 1] > 0.045) ticks.push(at)
	}
	return ticks
})()

const FANFARES: Record<Medal, Sound> = {
	bronze: 'fanfareBronze',
	silver: 'fanfareSilver',
	gold: 'fanfareGold',
}

/** Sparks in each wave, more the better it is. */
const SPARKS_PER_WAVE: Record<Medal, number> = {
	bronze: 12,
	silver: 16,
	gold: 24,
}
const SPARK_TIME = 1.2
const REACH = 200
const FLATTEN = 0.6

/**
 * Sparks bursting out from behind it once it's landed, in its own metal
 * and its shine: two waves, half a burst apart, so there's always one going.
 */
const sparksFor = (medal: Medal) => {
	const perWave = SPARKS_PER_WAVE[medal]
	const [face, , light] = METALS[medal]
	return Array.from({ length: perWave * 2 }, (_, n) => {
		const wave = Math.floor(n / perWave)
		const i = n % perWave
		const angle = ((i + wave / 2) / perWave) * Math.PI * 2
		const share = [0.5, 1, 0.75][i % 3]
		return {
			dx: Math.round(Math.cos(angle) * REACH * share),
			dy: Math.round(Math.sin(angle) * REACH * share * FLATTEN),
			size: share === 1 ? 15 : 9,
			color: i % 2 ? face : light,
			delay: LAND + (wave * SPARK_TIME) / 2,
		}
	})
}

/** Where a medal is in the summary, to fly out of and back into. */
export const slotSelector = (slot: MedalSlot) => `[data-medal-slot="${slot}"]`

/**
 * A medal got for the first time, over the summary: flying up out of its
 * place in it to the middle, spinning round, thick as a real one, and
 * slowing to land face on, with a fanfare, a flash and sparks, its name
 * bouncing in over it and what got it under; then turning this way and
 * that, now and then right round, glinting. `leaving`, it flies back down
 * into its place, and then `onGone`.
 */
export function MedalReveal(props: {
	won: MedalWon
	/** Whether there's another to show after it: Next, not Continue. */
	more?: boolean
	/** On from it: Enter, or a click or tap anywhere. */
	onContinue: () => void
	leaving?: boolean
	onGone: () => void
}) {
	const metal = () => METALS[props.won.medal]
	const art = () => MEDAL_ART[props.won.medal]
	let backdrop!: HTMLDivElement
	let flier!: HTMLDivElement
	let turner!: HTMLDivElement
	/** Hidden till it's been put in its place in the summary, to fly from. */
	const [placed, setPlaced] = createSignal(false)

	/**
	 * How to get from the middle to its place in the summary, and that size:
	 * in the backdrop's own pixels, as it may be shown scaled. None if it
	 * isn't there: it pops out of nothing instead.
	 */
	const toSlot = () => {
		const slot = document.querySelector(slotSelector(props.won.slot))
		if (!slot) return 'scale(0)'
		const box = backdrop.getBoundingClientRect()
		const zoom = box.width / backdrop.offsetWidth || 1
		const from = slot.getBoundingClientRect()
		const to = flier.getBoundingClientRect()
		const dx = (from.left + from.width / 2 - (to.left + to.width / 2)) / zoom
		const dy = (from.top + from.height / 2 - (to.top + to.height / 2)) / zoom
		// Down to the size it is there.
		return `translate(${dx}px, ${dy}px) scale(${from.width / zoom / WIDTH})`
	}

	/**
	 * Swiping it round. `from`: where a press started, till it's moved far
	 * enough to be a swipe. Then `angle`, how far round it is, in degrees;
	 * `bob`, how far up its idling had it, eased back down; `speed`, in
	 * degrees a ms; and when and where it was last moved.
	 */
	let landedAt = Number.POSITIVE_INFINITY
	let press: { id: number; x: number } | undefined
	let swiping: { id: number; x: number; at: number } | undefined
	let angle = 0
	let bob = 0
	let speed = 0
	let spinning = 0
	/** Whether the press just let go of was a swipe: not a click to go on. */
	let swiped = false
	/** Which way round from edge on it is, for a tick each time it passes one. */
	let edge = 0
	let tickedAt = 0
	const show = () => {
		turner.style.transform = `translateY(${bob}px) rotateY(${angle}deg)`
		const now = Math.floor((angle - 90) / 180)
		if (now !== edge) {
			edge = now
			if (performance.now() - tickedAt > 45) {
				tickedAt = performance.now()
				play('medalTick')
			}
		}
	}
	/** Taken off its idling, from however it's turned just now. */
	const takeHold = () => {
		cancelAnimationFrame(spinning)
		if (!turner.style.transform) {
			const turned = getComputedStyle(turner).transform
			const m = new DOMMatrix(turned === 'none' ? undefined : turned)
			angle = (Math.atan2(m.m31, m.m11) * 180) / Math.PI
			bob = m.m42
			edge = Math.floor((angle - 90) / 180)
		}
		turner.style.animation = 'none'
		show()
	}
	/** Spinning on, let go of, then pulled round face on, and idling again. */
	const spinOn = () => {
		let last = performance.now()
		const frame = (now: number) => {
			const dt = Math.min(50, now - last)
			last = now
			const faceOn = Math.round(angle / 360) * 360
			if (Math.abs(speed) > SLOW) speed *= FRICTION ** dt
			else speed += ((faceOn - angle) * PULL - speed * DAMPING) * dt
			angle += speed * dt
			bob *= 0.99 ** dt
			if (Math.abs(faceOn - angle) < 0.5 && Math.abs(speed) < 0.01) {
				turner.style.transform = ''
				turner.style.animation = idle(1)
				return
			}
			show()
			spinning = requestAnimationFrame(frame)
		}
		spinning = requestAnimationFrame(frame)
	}
	/** How many of its own px a screen px is: the backdrop may be scaled. */
	const zoom = () =>
		backdrop.getBoundingClientRect().width / backdrop.offsetWidth || 1
	const onPointerDown = (event: PointerEvent) => {
		swiped = false
		if (props.leaving || performance.now() < landedAt) return
		press = { id: event.pointerId, x: event.clientX }
	}
	const onPointerMove = (event: PointerEvent) => {
		if (swiping?.id === event.pointerId) {
			const now = performance.now()
			const moved = (event.clientX - swiping.x) / zoom()
			const turn = moved * DEGREES_PER_PX
			angle += turn
			// Smoothed, so a last jittery move doesn't decide the fling.
			const at = Math.max(1, now - swiping.at)
			speed = speed * 0.5 + (turn / at) * 0.5
			speed = Math.max(-TOP_SPEED, Math.min(TOP_SPEED, speed))
			swiping = { ...swiping, x: event.clientX, at: now }
			show()
			return
		}
		if (press?.id !== event.pointerId) return
		if (Math.abs(event.clientX - press.x) / zoom() < SWIPE_SLOP) return
		// A swipe, not a tap: it's the finger's now.
		backdrop.setPointerCapture(event.pointerId)
		swiping = { id: event.pointerId, x: event.clientX, at: performance.now() }
		press = undefined
		speed = 0
		swiped = true
		takeHold()
	}
	const onPointerUp = (event: PointerEvent) => {
		if (press?.id === event.pointerId) press = undefined
		if (swiping?.id !== event.pointerId) return
		// Held still before letting go: no fling.
		if (performance.now() - swiping.at > 80) speed = 0
		swiping = undefined
		spinOn()
	}
	onCleanup(() => cancelAnimationFrame(spinning))

	onSettled(() => {
		landedAt = performance.now() + LAND * 1000
		flier.animate([{ transform: toSlot() }, { transform: 'none' }], {
			delay: WAIT * 1000,
			duration: FLY * 1000,
			easing: 'cubic-bezier(0.45, 0, 0.2, 1.2)',
			fill: 'backwards',
		})
		setPlaced(true)
		const timers = [
			setTimeout(() => play('medalRise'), WAIT * 1000),
			...TICKS.map((at) => setTimeout(() => play('medalTick'), at * 1000)),
			setTimeout(() => {
				play('medalLand')
				play(FANFARES[props.won.medal])
			}, LAND * 1000),
		]
		return () => {
			for (const timer of timers) clearTimeout(timer)
		}
	})

	// Back down into its place: turned face on again as it goes, from
	// however it's turned.
	createEffect(
		() => props.leaving,
		(leaving) => {
			if (!leaving) return
			cancelAnimationFrame(spinning)
			swiping = undefined
			press = undefined
			const turned = getComputedStyle(turner).transform
			turner.style.animation = 'none'
			turner.style.transform = ''
			turner.animate([{ transform: turned }, { transform: 'none' }], {
				duration: FLY_BACK * 1000,
				easing: 'ease-out',
			})
			play('medalTick')
			flier
				.animate([{ transform: 'none' }, { transform: toSlot() }], {
					duration: FLY_BACK * 1000,
					easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
					fill: 'forwards',
				})
				.finished.then(() => props.onGone())
		},
	)

	/** A layer of it, `z` px out from its middle: the faces, or its edge between. */
	const layer = (z: number) => {
		const face = Math.abs(z) === THICK / 2
		return {
			...styles.layer,
			// The back's turned round, so it isn't back to front from behind.
			transform: `translateZ(${z}px)${z < 0 && face ? ' rotateY(180deg)' : ''}`,
			filter: face ? undefined : 'brightness(0.62)',
		}
	}
	const depths = Array.from({ length: THICK + 1 }, (_, i) => i - THICK / 2)
	const word = () => MEDAL_NAMES[props.won.medal]
	/** Its name, a letter at a time, for each to bounce in and then bob. */
	const letters = () => [...`${word()} medal!`]
	/** Everything but the medal: going as it flies back. */
	const going = () =>
		props.leaving
			? { opacity: 0, transition: `opacity ${FLY_BACK * 0.6}s ease-in` }
			: {}

	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: Enter's the game's, in `Game`'s keys.
		<div
			ref={backdrop}
			style={{
				...styles.backdrop,
				// Darkening as it flies out, and lightening as it goes back.
				background: props.leaving
					? 'rgba(10, 18, 24, 0)'
					: 'rgba(10, 18, 24, 0.9)',
				transition: `background ${FLY_BACK}s ease-in`,
				animation: `medal-backdrop-in ${FLY}s ease-out ${WAIT}s backwards`,
			}}
			onClick={() => !props.leaving && !swiped && props.onContinue()}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={onPointerUp}
			onPointerCancel={onPointerUp}
		>
			<div
				style={{
					...styles.title,
					...going(),
					color: metal()[0],
				}}
			>
				<For each={letters()}>
					{(letter, i) => (
						<span
							style={{
								...styles.letter,
								animation: `medal-letter-in 0.4s ease-out ${LAND + i() * 0.04}s both, medal-letter-bob 1.6s ease-in-out ${LAND + 0.6 + i() * 0.08}s infinite`,
							}}
						>
							{letter === ' ' ? ' ' : letter}
						</span>
					)}
				</For>
			</div>
			<div style={styles.stage}>
				{/* Rays turning behind it, in its shine, once it's landed. */}
				<div
					style={{
						...styles.rays,
						...going(),
						background: `repeating-conic-gradient(${metal()[2]}55 0deg 12deg, transparent 12deg 24deg)`,
						animation: `medal-fade-in 0.4s ease-out ${LAND}s both, medal-rays 16s linear ${LAND}s infinite`,
					}}
				/>
				<div style={going()}>
					<For each={sparksFor(props.won.medal)}>
						{(spark) => (
							<div
								style={{
									...styles.spark,
									width: `${spark.size}px`,
									height: `${spark.size}px`,
									background: spark.color,
									top: `${STAGE_HEIGHT / 2 - spark.size / 2}px`,
									'margin-left': `${-spark.size / 2}px`,
									'--dx': `${spark.dx}px`,
									'--dy': `${spark.dy}px`,
									animation: `unlock-spark ${SPARK_TIME}s ease-out ${spark.delay}s infinite`,
								}}
							/>
						)}
					</For>
				</div>
				{/* Flying out and back; bumping as it lands; spinning in, then idly turning. */}
				<div
					ref={flier}
					style={{
						...styles.turning,
						visibility: placed() ? 'visible' : 'hidden',
					}}
				>
					<div
						style={{
							...styles.turning,
							animation: `medal-land 0.35s ease-out ${LAND}s`,
						}}
					>
						<div
							ref={turner}
							style={{
								...styles.turning,
								animation: `medal-spin-in ${SPIN}s cubic-bezier(${EASE.join(', ')}) ${SPIN_AT}s both, ${idle(LAND + 1)}`,
							}}
						>
							<For each={depths}>
								{(z) => (
									<img
										src={art()}
										alt=""
										width={WIDTH}
										height={HEIGHT}
										class="pixelated"
										draggable="false"
										style={layer(z)}
									/>
								)}
							</For>
							{/* A glint across its face, now and then. */}
							<div
								style={{
									...styles.gleam,
									transform: `translateZ(${THICK / 2 + 0.5}px)`,
									'mask-image': `url("${art()}")`,
									'-webkit-mask-image': `url("${art()}")`,
									animation: `medal-gleam 3s ease-in-out ${LAND}s infinite both`,
								}}
							/>
						</div>
					</div>
				</div>
				{/* A flash, as it lands. */}
				<div
					style={{
						...styles.flash,
						animation: `medal-flash 0.5s ease-out ${LAND}s forwards`,
					}}
				/>
			</div>
			<div style={{ ...styles.under, ...going() }}>
				<div style={{ ...styles.line, animation: rise(0.25) }}>
					{props.won.again
						? `Your ${word().toLowerCase()} on ${props.won.where}`
						: props.won.before
							? `${props.won.where}: up from ${MEDAL_NAMES[props.won.before].toLowerCase()}`
							: `Your first ${word().toLowerCase()} on ${props.won.where}`}
				</div>
				<div style={{ ...styles.got, animation: rise(0.4) }}>
					{props.won.got}
					<span style={styles.takes}> · {props.won.takes}</span>
				</div>
				<button
					type="button"
					style={{
						...styles.go,
						animation: `${rise(0.6)}, go-pulse 1.2s ease-in-out ${LAND + 1}s infinite`,
					}}
				>
					{props.more ? 'Next' : 'Continue'}
					{touchScreen() ? ' ▶' : ' ↵'}
				</button>
			</div>
		</div>
	)
}

/** Rising in, `after` seconds after it lands. */
const rise = (after: number) =>
	`medal-rise 0.35s ease-out ${LAND + after}s both`

const styles = {
	backdrop: {
		position: 'absolute',
		inset: 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		'justify-content': 'center',
		color: 'white',
		'pointer-events': 'auto',
		cursor: 'pointer',
		// Swiped across, it turns the medal: not the page scrolling.
		'touch-action': 'none',
	},
	/** Its name, over it, a letter at a time. */
	title: {
		'font-size': '48px',
		'line-height': 1,
		'white-space': 'nowrap',
		'text-shadow': '4px 4px 0 #0f1f29',
		position: 'relative',
		'z-index': 1,
		'margin-bottom': '-6px',
	},
	letter: { display: 'inline-block' },
	/** In perspective, for it to turn in: its middle the stage's. */
	stage: {
		position: 'relative',
		width: '560px',
		height: `${STAGE_HEIGHT}px`,
		display: 'grid',
		'place-items': 'center',
		perspective: '520px',
	},
	rays: {
		position: 'absolute',
		left: '50%',
		top: '50%',
		width: '560px',
		height: '560px',
		margin: '-280px 0 0 -280px',
		'border-radius': '50%',
		'mask-image': 'radial-gradient(closest-side, black 25%, transparent)',
		'-webkit-mask-image':
			'radial-gradient(closest-side, black 25%, transparent)',
		'pointer-events': 'none',
	},
	/** Each of its wrappers: in 3D, so the layers inside stay apart. */
	turning: {
		position: 'relative',
		width: `${WIDTH}px`,
		height: `${HEIGHT}px`,
		'transform-style': 'preserve-3d',
	},
	layer: {
		position: 'absolute',
		inset: 0,
		display: 'block',
	},
	gleam: {
		position: 'absolute',
		inset: 0,
		'mask-size': '100% 100%',
		'-webkit-mask-size': '100% 100%',
		// Two hard-edged bands of light, a wide and a thin, swept across.
		background:
			'linear-gradient(110deg, transparent 40%, rgba(255, 255, 255, 0.8) 40%, rgba(255, 255, 255, 0.8) 48%, transparent 48%, transparent 53%, rgba(255, 255, 255, 0.6) 53%, rgba(255, 255, 255, 0.6) 56%, transparent 56%)',
		'background-size': '300% 100%',
		'background-repeat': 'no-repeat',
		'pointer-events': 'none',
	},
	flash: {
		position: 'absolute',
		left: '50%',
		top: '50%',
		width: '420px',
		height: '420px',
		margin: '-210px 0 0 -210px',
		background: 'radial-gradient(closest-side, white, transparent)',
		// Only as it lands.
		opacity: 0,
		'pointer-events': 'none',
	},
	spark: {
		position: 'absolute',
		left: '50%',
		'clip-path':
			'polygon(33.3% 0, 66.7% 0, 66.7% 33.3%, 100% 33.3%, 100% 66.7%, 66.7% 66.7%, 66.7% 100%, 33.3% 100%, 33.3% 66.7%, 0 66.7%, 0 33.3%, 33.3% 33.3%)',
		opacity: 0,
		'pointer-events': 'none',
	},
	/** What got it, under it. */
	under: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '6px',
		'margin-top': '2px',
		'text-shadow': '2px 2px 0 #0f1f29',
	},
	line: { 'font-size': '22px' },
	got: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '18px',
	},
	takes: { opacity: 0.8 },
	go: {
		'margin-top': '8px',
		'min-width': '200px',
		padding: '6px 18px',
		background: '#ffd23f',
		color: 'var(--ink)',
		border: '3px solid var(--ink)',
		'font-size': '20px',
		'text-shadow': 'none',
		'box-shadow': '4px 4px 0 #b33a2a',
	},
} satisfies Record<string, JSX.CSSProperties>
