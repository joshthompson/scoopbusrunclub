import { Show, createEffect, createMemo } from 'solid-js'
import { RUNNER_SCALE, VIEW_HEIGHT, VIEW_WIDTH } from '../game/constants'
import type { World } from '../game/world'
import {
	CRACK_FADES,
	CRACK_LASTS,
	SMACK_FLIES,
	type SlamSmack,
	slamOf,
} from '../minigames/scoopSlam'

/**
 * Scoop Slam's chair, landed: whoever's smacked with it flying off at the
 * screen, growing and spinning as they come, hitting it flat, and sliding
 * down it out of sight; and the screen cracked where they hit it, over
 * everything (the HUD too), fading away after about ten seconds. Over the
 * stage, in its own 960 × 540 pixels.
 */

/** How big they are, a cell to how many pixels, flown right up to the screen. */
const AT_THE_SCREEN = 20
/** How long they're stuck to the screen before they start to slide, and how fast they slide. */
const STUCK = 10
const SLIDE = 0.45
/** Everything's drawn a cell at a time: 2 px. */
const CELL = 2

export function SlamSmackView(props: { world: World }) {
	const show = slamOf(props.world)
	if (!show) return null
	/**
	 * The smack, if there's one to be seen, and how long since. The clock
	 * read first, every time: the smack's plain state, not a signal, so
	 * without it nothing would look again once one came.
	 */
	const now = () => {
		const ticks = props.world.raceTicks()
		const smack = show.smack
		if (!smack) return undefined
		const since = ticks - smack.at
		if (since < 0 || since > SMACK_FLIES + CRACK_LASTS) return undefined
		return { smack, since }
	}
	return (
		<Show when={now()}>
			{(on) => (
				<div style={styles.over}>
					<Flier world={props.world} smack={on().smack} since={on().since} />
					<Crack smack={on().smack} since={on().since} />
				</div>
			)}
		</Show>
	)
}

/** Whoever was smacked: flying at the screen, then stuck to it, sliding down off it. */
function Flier(props: { world: World; smack: SlamSmack; since: number }) {
	const racer = () => props.world.racers[props.smack.who]
	const picture = () => {
		const sprite = racer()?.runner.sprite
		return sprite?.stand ?? sprite?.run[0]
	}
	const tall = () => racer()?.runner.sprite.height ?? 29
	/** Whether it's a pose of its own, one picture, not a strip of frames. */
	const whole = () => !!racer()?.runner.sprite.stand
	/** Where they are, how big, and how far round. */
	const place = () => {
		const { smack, since } = props
		if (since < SMACK_FLIES) {
			// Coming at the screen: faster and faster, bigger and bigger, spinning.
			const u = since / SMACK_FLIES
			const e = u * u
			return {
				x: smack.fromX + (smack.x - smack.fromX) * e,
				y: smack.fromY + (smack.y - smack.fromY) * e,
				scale: RUNNER_SCALE + (AT_THE_SCREEN - RUNNER_SCALE) * e,
				turn: u * 540,
				squash: 1,
			}
		}
		// Flat against it, then sliding down it, slowly, then faster.
		const stuck = since - SMACK_FLIES
		const sliding = Math.max(0, stuck - STUCK)
		return {
			x: smack.x,
			y: smack.y + sliding * sliding * SLIDE,
			scale: AT_THE_SCREEN,
			turn: 0,
			squash: stuck < 4 ? 0.85 : 1,
		}
	}
	const gone = () => place().y - (tall() * place().scale) / 2 > VIEW_HEIGHT
	return (
		<Show when={picture() && !gone()}>
			{/* Their stand pose whole (a buggy and all); or, with none, the
			    first frame of their run strip, cut from the rest. */}
			<div
				style={{
					...styles.flier,
					width: whole() ? 'auto' : `${racer()?.runner.sprite.width ?? 23}px`,
					height: `${tall()}px`,
					left: `${Math.round(place().x)}px`,
					top: `${Math.round(place().y)}px`,
					transform: `translate(-50%, -50%) rotate(${place().turn}deg) scale(${place().scale / place().squash}, ${place().scale * place().squash})`,
				}}
			>
				<img
					src={picture()}
					alt=""
					style={{ ...styles.picture, height: `${tall()}px` }}
				/>
			</div>
		</Show>
	)
}

/** The screen cracked where they hit it: drawn once, then fading away. */
function Crack(props: { smack: SlamSmack; since: number }) {
	let canvas: HTMLCanvasElement | undefined
	// Painted once a smack, not each tick (a Remote Player's is a new one each frame).
	const smack = createMemo(() => props.smack, undefined, {
		equals: (a, b) => a.seed === b.seed && a.at === b.at,
	})
	createEffect(() => {
		const ctx = canvas?.getContext('2d')
		if (ctx) paintCrack(ctx, smack())
	})
	const opacity = () => {
		const age = props.since - SMACK_FLIES
		if (age < 0) return 0
		return Math.max(0, Math.min(1, (CRACK_LASTS - age) / CRACK_FADES))
	}
	return (
		<canvas
			ref={canvas}
			width={VIEW_WIDTH}
			height={VIEW_HEIGHT}
			style={{ ...styles.crack, opacity: opacity() }}
		/>
	)
}

/** A little seeded random: the same crack on every screen. */
function seeded(seed: number) {
	let a = seed >>> 0
	return () => {
		a = (a + 0x6d2b79f5) >>> 0
		let t = a
		t = Math.imul(t ^ (t >>> 15), t | 1)
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

/**
 * A cracked screen, round `smack`'s spot: a shattered middle, frosted, and
 * long cracks out from it, jagged and branching, most of the way across,
 * joined near the middle in a ring or two, like a web. Each a line of
 * cells, white, with a shadow under it so it shows over the light and the
 * dark alike.
 */
function paintCrack(ctx: CanvasRenderingContext2D, smack: SlamSmack) {
	ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT)
	const random = seeded(smack.seed)
	const cells = new Set<string>()
	const snap = (n: number) => Math.round(n / CELL) * CELL
	const line = (x0: number, y0: number, x1: number, y1: number) => {
		const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / CELL))
		for (let k = 0; k <= steps; k++) {
			const x = snap(x0 + ((x1 - x0) * k) / steps)
			const y = snap(y0 + ((y1 - y0) * k) / steps)
			cells.add(`${x},${y}`)
		}
	}
	const { x, y } = smack
	/** A crack from `x`, `y`, at `angle`, `length` long, in jagged steps, branching now and then. */
	const crack = (
		fromX: number,
		fromY: number,
		angle: number,
		length: number,
		branches: boolean,
	) => {
		let cx = fromX
		let cy = fromY
		let a = angle
		let gone = 0
		const points: [number, number][] = [[cx, cy]]
		while (gone < length) {
			const step = 14 + random() * 26
			a += (random() - 0.5) * 0.7
			// Kept heading out, not curling back.
			a += (angle - a) * 0.3
			const nx = cx + Math.cos(a) * step
			const ny = cy + Math.sin(a) * step
			line(cx, cy, nx, ny)
			cx = nx
			cy = ny
			gone += step
			points.push([cx, cy])
			if (cx < -20 || cx > VIEW_WIDTH + 20 || cy < -20 || cy > VIEW_HEIGHT + 20)
				break
			if (branches && random() < 0.22)
				crack(
					cx,
					cy,
					a + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.5),
					30 + random() * 90,
					false,
				)
		}
		return points
	}
	const rays = 8 + Math.floor(random() * 4)
	const turn = random() * Math.PI * 2
	const spokes = Array.from({ length: rays }, (_, i) => {
		const angle = turn + (i / rays) * Math.PI * 2 + (random() - 0.5) * 0.4
		return { angle, points: crack(x, y, angle, 300 + random() * 700, true) }
	})
	// The web: rings joining each crack to the next, near the middle.
	for (const reach of [26 + random() * 14, 70 + random() * 40]) {
		const at = spokes.map(({ angle }) => {
			const r = reach * (0.8 + random() * 0.4)
			return [x + Math.cos(angle) * r, y + Math.sin(angle) * r] as const
		})
		at.forEach(([ax, ay], i) => {
			const [bx, by] = at[(i + 1) % at.length]
			// Not every gap: a web, broken.
			if (random() < 0.8) line(ax, ay, bx, by)
		})
	}
	// Frosted round the middle, where it's shattered.
	ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
	for (let dy = -22; dy <= 22; dy += CELL)
		for (let dx = -22; dx <= 22; dx += CELL)
			if (dx * dx + dy * dy < 22 * 22 * (0.6 + random() * 0.4))
				ctx.fillRect(snap(x + dx), snap(y + dy), CELL, CELL)
	// The cracks: their shadows, then them.
	const all = [...cells].map((c) => c.split(',').map(Number))
	ctx.fillStyle = 'rgba(10, 12, 24, 0.45)'
	for (const [cx, cy] of all) ctx.fillRect(cx + CELL, cy + CELL, CELL, CELL)
	ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
	for (const [cx, cy] of all) ctx.fillRect(cx, cy, CELL, CELL)
	// The shattered middle: chips of glass, bright.
	ctx.fillStyle = '#ffffff'
	for (let i = 0; i < 18; i++) {
		const a = random() * Math.PI * 2
		const r = random() * 9
		ctx.fillRect(
			snap(x + Math.cos(a) * r),
			snap(y + Math.sin(a) * r),
			CELL,
			CELL,
		)
	}
}

const styles = {
	over: {
		position: 'absolute',
		inset: 0,
		width: `${VIEW_WIDTH}px`,
		height: `${VIEW_HEIGHT}px`,
		overflow: 'hidden',
		'pointer-events': 'none',
	},
	flier: {
		position: 'absolute',
		overflow: 'hidden',
		'transform-origin': '50% 50%',
	},
	picture: {
		display: 'block',
		width: 'auto',
		'max-width': 'none',
		'image-rendering': 'pixelated',
	},
	crack: {
		position: 'absolute',
		inset: 0,
		width: `${VIEW_WIDTH}px`,
		height: `${VIEW_HEIGHT}px`,
		'image-rendering': 'pixelated',
	},
} as const
