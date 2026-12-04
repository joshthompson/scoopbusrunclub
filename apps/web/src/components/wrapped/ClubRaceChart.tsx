import { createGraphGeometry, createGraphWidth } from '@/components/graph'
import {
	DEFAULT_PIXEL_SIZE,
	PIXEL_LAYER,
	PixelGraphFrame,
	PixelGraphLine,
	PixelGraphOverlay,
	PixelGraphPointMarker,
	PixelGraphText,
	pixelTextWidth,
} from '@/components/pixelGraph'
import { PixelStar } from '@/components/ui/PixelStar'
import type { WrappedStats } from '@/utils/wrapped'
import { css } from '@style/css'
import {
	Index,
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

/** The chart's shape, kept as its width changes: wider than tall. */
const ASPECT = 200 / 320
/** Room round the lines: the labels go above and below their ends. */
const PAD = { top: 30, right: 14, bottom: 30, left: 14 }

/** Ours in the site's Scoop Bus pink, as on the largest clubs graph. */
const OUR_COLOR = 'var(--pink-rose)'
const THEIR_COLOR = '#c7d2fe'
/** The slide's dark, round the lines and the letters. */
const OUTLINE = '#1a1014'
/** The labels are white, to read over either line. */
const LABEL_COLOR = '#fff'

const OUR_LABEL = 'Scoop Bus'

/** The star's size: 13 of its pixels at 2px each. */
const STAR_SIZE = 26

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

	const { width, ref: containerRef } = createGraphWidth(320)

	const geometry = createMemo(() => {
		const all = props.race.clubs.flatMap((c) => c.runs)
		const w = width()
		return createGraphGeometry({
			width: w,
			height: Math.round(w * ASPECT),
			margin: PAD,
			count: props.race.weeks.length,
			yMin: Math.min(...all),
			yMax: Math.max(Math.min(...all) + 1, ...all),
		})
	})

	/** Where every week lands, for both clubs, in CSS pixels. */
	const plotted = createMemo(() => {
		const { toX, toY } = geometry()
		return props.race.clubs.map((club) => ({
			...club,
			label: club.isUs ? OUR_LABEL : club.name,
			points: club.runs.map((runs, i) => ({ x: toX(i), y: toY(runs) })),
		}))
	})

	/** A club's line's tip, as far as it's drawn, and its running total there. */
	const tipOf = (club: ReturnType<typeof plotted>[number]) => {
		const along = progress() * (club.points.length - 1)
		const whole = Math.floor(along)
		const part = along - whole
		const from = club.points[whole]
		const to = club.points[whole + 1] ?? from
		const runsFrom = club.runs[whole]
		const runsTo = club.runs[whole + 1] ?? runsFrom
		return {
			x: from.x + (to.x - from.x) * part,
			y: from.y + (to.y - from.y) * part,
			runs: Math.round(runsFrom + (runsTo - runsFrom) * part),
		}
	}

	const lines = createMemo(() =>
		plotted().map((club) => ({ ...club, tip: tipOf(club) })),
	)

	/** Which line's tip is higher, so its label goes above and the other's below. */
	const isUpper = (isUs: boolean) => {
		const [a, b] = lines()
		const upper = a.tip.y <= b.tip.y ? a : b
		return upper.isUs === isUs
	}

	/**
	 * Where a label ending at its line's tip goes: at the tip, unless that
	 * would run its start off the left edge, early on, when the tip's still
	 * near it.
	 */
	const labelX = (tipX: number, text: string) =>
		Math.min(
			geometry().plotRight,
			Math.max(
				tipX,
				PAD.left + pixelTextWidth(text.toUpperCase()) * DEFAULT_PIXEL_SIZE,
			),
		)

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
		<div ref={containerRef} class={styles.chart}>
			<PixelGraphFrame
				geometry={geometry()}
				ariaLabel={`Total runs through the year: ${props.race.clubs
					.map(
						(c) =>
							`${c.isUs ? OUR_LABEL : c.name} ${c.runs[c.runs.length - 1]}`,
					)
					.join(', ')}`}
				yLabels={[]}
				xLabels={[]}
				axes={false}
				background="transparent"
			>
				{/*
				 * Theirs first, so ours is drawn over it where they cross. By
				 * position, not by club: they're remade every frame as they draw.
				 */}
				<Index each={lines()}>
					{(club) => (
						<>
							<PixelGraphLine
								points={club().points}
								color={club().isUs ? OUR_COLOR : THEIR_COLOR}
								outlineColor={OUTLINE}
								width={club().isUs ? 2 : 1}
								progress={progress()}
							/>
							{/* Each line's tip, with whose it is and its running total. */}
							<PixelGraphPointMarker
								x={club().tip.x}
								y={club().tip.y}
								size={club().isUs ? 4 : 3}
								fill={club().isUs ? OUR_COLOR : THEIR_COLOR}
								stroke={OUTLINE}
								layer={PIXEL_LAYER.annotation}
							/>
							<PixelGraphText
								x={labelX(
									club().tip.x,
									`${club().label} · ${club().tip.runs.toLocaleString()}`,
								)}
								y={club().tip.y + (isUpper(club().isUs) ? -8 : 20)}
								text={`${club().label} · ${club().tip.runs.toLocaleString()}`}
								color={LABEL_COLOR}
								outline={OUTLINE}
								align="right"
								valign="bottom"
							/>
						</>
					)}
				</Index>

				<Show when={overtake()}>
					{(at) => (
						<PixelGraphOverlay x={at().x} y={at().y + STAR_SIZE / 2}>
							<span class={styles.burst}>
								<PixelStar scale={2} />
							</span>
						</PixelGraphOverlay>
					)}
				</Show>
			</PixelGraphFrame>
		</div>
	)
}

const styles = {
	chart: css({
		display: 'block',
		width: '100%',
		maxWidth: '420px',
		margin: '0 auto 1.25rem',
		position: 'relative',
	}),
	burst: css({
		display: 'block',
		animation: 'giftTwinkle 900ms ease-in-out infinite',
		transformOrigin: 'center',
		_motionReduce: { animation: 'none' },
		'& svg': { display: 'block' },
	}),
}
