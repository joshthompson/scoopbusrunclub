import { PixelStar } from '@/components/ui/PixelStar'
import type { WrappedStats } from '@/utils/wrapped'
import { css } from '@style/css'
import {
	For,
	Show,
	createMemo,
	createSignal,
	onCleanup,
	onMount,
} from 'solid-js'
import { pausableClock, useStoryPaused } from './storyPause'

export type ClubRace = NonNullable<
	NonNullable<WrappedStats['clubLeague']>['race']
>

/** How long the lines take to draw across, and the pause before they start. */
const DRAW_MS = 3200
const DELAY_MS = 250

// The chart's own units: an SVG box the lines are drawn into.
const WIDTH = 320
const HEIGHT = 200
/** Room round the lines: the labels go above and below their ends. */
const PAD = { top: 30, right: 14, bottom: 30, left: 14 }

/** Ours in the site's Scoop Bus pink, as on the largest clubs graph. */
const OUR_COLOR = 'var(--pink-rose)'
const THEIR_COLOR = '#c7d2fe'

const OUR_LABEL = 'Scoop Bus'

/** About how wide a label's letters are, in the chart's units, at its size. */
const LABEL_CHAR_WIDTH = 6.8

/**
 * Where a label ending at its line's tip goes: at the tip, unless that would
 * run its start off the left edge, early on, when the tip's still near it.
 */
const labelX = (tipX: number, text: string) =>
	Math.min(
		WIDTH - PAD.right,
		Math.max(tipX, PAD.left + text.length * LABEL_CHAR_WIDTH),
	)

/** Gentle in, gentle out, so the lines ease across. */
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/**
 * Our year in Sweden's club league against one rival, the two lines of total
 * runs drawn across week by week, with a star bursting where we overtook
 * them. `still` draws it finished, for an image of it.
 */
export function ClubRaceChart(props: { race: ClubRace; still?: boolean }) {
	const reducedMotion =
		typeof window !== 'undefined' &&
		window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

	/** How far across it's drawn, 0 to 1. */
	const [progress, setProgress] = createSignal(
		props.still || reducedMotion ? 1 : 0,
	)
	const paused = useStoryPaused()
	onMount(() => {
		if (props.still || reducedMotion) return
		let frame = 0
		const clock = pausableClock(paused)
		const tick = (now: number) => {
			const t = Math.min(1, Math.max(0, (clock(now) - DELAY_MS) / DRAW_MS))
			setProgress(ease(t))
			if (t < 1) frame = requestAnimationFrame(tick)
		}
		frame = requestAnimationFrame(tick)
		onCleanup(() => cancelAnimationFrame(frame))
	})

	/** Where every week lands, for both clubs, in the chart's units. */
	const plotted = createMemo(() => {
		const { clubs, weeks } = props.race
		const all = clubs.flatMap((c) => c.runs)
		const low = Math.min(...all)
		const high = Math.max(...all)
		const span = Math.max(1, high - low)
		const x = (i: number) =>
			PAD.left +
			(weeks.length > 1 ? i / (weeks.length - 1) : 1) *
				(WIDTH - PAD.left - PAD.right)
		const y = (runs: number) =>
			HEIGHT -
			PAD.bottom -
			((runs - low) / span) * (HEIGHT - PAD.top - PAD.bottom)
		return clubs.map((club) => ({
			...club,
			points: club.runs.map((runs, i) => ({ x: x(i), y: y(runs), runs })),
		}))
	})

	/** A club's line as far as it's drawn, and where its tip is. */
	const drawn = (points: { x: number; y: number; runs: number }[]) => {
		const along = progress() * (points.length - 1)
		const whole = Math.floor(along)
		const shown = points.slice(0, whole + 1)
		const next = points[whole + 1]
		const tip = next
			? {
					x: shown[whole].x + (next.x - shown[whole].x) * (along - whole),
					y: shown[whole].y + (next.y - shown[whole].y) * (along - whole),
					runs: Math.round(
						shown[whole].runs +
							(next.runs - shown[whole].runs) * (along - whole),
					),
				}
			: shown[shown.length - 1]
		return {
			d: [...shown, tip]
				.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
				.join(' '),
			tip,
		}
	}

	const lines = createMemo(() =>
		plotted().map((club) => ({ ...club, ...drawn(club.points) })),
	)

	/** Which line's tip is higher, so its label goes above and the other's below. */
	const isUpper = (isUs: boolean) => {
		const [a, b] = lines()
		const upper = a.tip.y <= b.tip.y ? a : b
		return upper.isUs === isUs
	}

	/** Where we went ahead, once the lines have reached it. */
	const overtake = createMemo(() => {
		const week = props.race.overtakeWeek
		if (week === undefined) return undefined
		const weeks = props.race.weeks.length
		if (progress() * (weeks - 1) < week) return undefined
		const ours = plotted().find((c) => c.isUs)
		return ours?.points[week]
	})

	return (
		<svg
			viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
			class={styles.chart}
			role="img"
			aria-label={`Total runs through the year: ${props.race.clubs
				.map(
					(c) => `${c.isUs ? OUR_LABEL : c.name} ${c.runs[c.runs.length - 1]}`,
				)
				.join(', ')}`}
		>
			{/* A few faint rules, for a sense of a graph. */}
			<For each={[0, 1, 2, 3]}>
				{(n) => (
					<line
						x1={PAD.left}
						x2={WIDTH - PAD.right}
						y1={PAD.top + (n * (HEIGHT - PAD.top - PAD.bottom)) / 3}
						y2={PAD.top + (n * (HEIGHT - PAD.top - PAD.bottom)) / 3}
						stroke="rgba(255,255,255,0.14)"
						stroke-width="1"
						stroke-dasharray="3 4"
					/>
				)}
			</For>

			{/* Theirs first, so ours is drawn over it where they cross. */}
			<For each={lines()}>
				{(club) => (
					<path
						d={club.d}
						fill="none"
						stroke={club.isUs ? OUR_COLOR : THEIR_COLOR}
						stroke-width={club.isUs ? 5 : 4}
						stroke-linejoin="round"
						stroke-linecap="round"
						opacity={club.isUs ? 1 : 0.85}
					/>
				)}
			</For>

			<Show when={overtake()}>
				{(at) => (
					// Placed by the outer group, twinkling in the inner one: the
					// animation's transform would replace the placing one.
					<g transform={`translate(${at().x - 13} ${at().y - 13})`}>
						<g class={styles.burst}>
							<PixelStar scale={2} />
						</g>
					</g>
				)}
			</Show>

			{/* Each line's tip, with whose it is and its running total. */}
			<For each={lines()}>
				{(club) => {
					const above = () => isUpper(club.isUs)
					return (
						<g>
							<circle
								cx={club.tip.x}
								cy={club.tip.y}
								r={club.isUs ? 6 : 5}
								fill={club.isUs ? OUR_COLOR : THEIR_COLOR}
								stroke="#1a1014"
								stroke-width="2"
							/>
							<text
								x={labelX(
									club.tip.x,
									`${club.isUs ? OUR_LABEL : club.name} · ${club.tip.runs.toLocaleString()}`,
								)}
								y={club.tip.y + (above() ? -12 : 22)}
								text-anchor="end"
								class={styles.label}
								fill={club.isUs ? OUR_COLOR : THEIR_COLOR}
							>
								{club.isUs ? OUR_LABEL : club.name} ·{' '}
								{club.tip.runs.toLocaleString()}
							</text>
						</g>
					)
				}}
			</For>
		</svg>
	)
}

const styles = {
	chart: css({
		display: 'block',
		width: '100%',
		maxWidth: '420px',
		margin: '0 auto 1.25rem',
		overflow: 'visible',
		// The slide's text shadow is for words, not lines.
		textShadow: 'none',
	}),
	label: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '15px',
		paintOrder: 'stroke',
		stroke: '#1a1014',
		strokeWidth: '3px',
		strokeLinejoin: 'round',
	}),
	burst: css({
		animation: 'giftTwinkle 900ms ease-in-out infinite',
		transformBox: 'fill-box',
		transformOrigin: 'center',
		_motionReduce: { animation: 'none' },
	}),
}
