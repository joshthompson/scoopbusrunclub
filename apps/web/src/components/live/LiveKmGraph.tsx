import {
	type GraphGeometry,
	GraphTooltip,
	createGraphGeometry,
	createGraphWidth,
	niceStep,
} from '@/components/graph'
import {
	PIXEL_LAYER,
	PixelGraphFrame,
	usePixelLayer,
} from '@/components/pixelGraph'
import type { RouteElevation } from '@/utils/live'
import {
	type LiveModel,
	formatPace,
	realKm,
	speedAlong,
} from '@shared/live/projection'
import { css } from '@style/css'
import { Show, createMemo, createSignal } from 'solid-js'

/** As on the map: the part run in orange, the rest of the route in blue. */
const RUN_COLOR = '#f59e0b'
const AHEAD_COLOR = '#93c5fd'
const LINE_COLOR = '#1e3a8a'
const OUTLINE = '#4A3215'

/** The two graphs' shared sides, so their kilometres line up. */
const SIDES = { left: 60, right: 16 }
const ALTITUDE_HEIGHT = 130
const SPEED_HEIGHT = 160

/** A value at a point along the route, in real km. */
interface Sample {
	km: number
	value: number
}

/** `samples`' value at `km`, between the two either side. */
function valueAt(samples: Sample[], km: number): number | undefined {
	if (!samples.length || km < samples[0].km) return undefined
	const i = samples.findIndex((p) => p.km >= km)
	if (i === -1) return undefined
	if (i === 0) return samples[0].value
	const from = samples[i - 1]
	const to = samples[i]
	const t = (km - from.km) / (to.km - from.km || 1)
	return from.value + (to.value - from.value) * t
}

/**
 * Heights evened out: the elevation model's 90 m cells make a ragged line,
 * and a bridge reads as the water under it. The median of five (half a
 * kilometre) drops the dips; an average of three softens what's left.
 */
function smooth(values: number[]): number[] {
	const around = (list: number[], i: number, reach: number) =>
		list.slice(Math.max(0, i - reach), i + reach + 1)
	const medians = values.map((_, i) => {
		const near = around(values, i, 2).sort((a, b) => a - b)
		return near[Math.floor(near.length / 2)]
	})
	return medians.map((_, i) => {
		const near = around(medians, i, 1)
		return near.reduce((sum, v) => sum + v, 0) / near.length
	})
}

/** How much a rise has to be to count as climbing, not the model's wobble. */
const CLIMB_THRESHOLD = 3

function formatKm(km: number): string {
	return Number.isInteger(km) ? String(km) : km.toFixed(1)
}

/** Axis labels from `min` to `max`, about `count` of them. */
function axisLabels(
	g: GraphGeometry,
	min: number,
	max: number,
	count: number,
): { y: number; label: string }[] {
	const step = niceStep(max - min, count)
	const out: { y: number; label: string }[] = []
	for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) {
		out.push({ y: g.toY(v), label: String(Math.round(v)) })
	}
	return out
}

/**
 * The route's altitude, and how fast the group went along it, under a live
 * event's map. Where the group is drawn (live, or the replay's moment) is
 * marked on both, with the altitude run so far in the map's orange.
 */
export function LiveKmGraph(props: {
	model: LiveModel
	elevation?: RouteElevation
	/** Route metres along the group's drawn at. */
	distance: number
	/**
	 * Move the replay to the moment the group was `km` along: pressing or
	 * dragging across the graphs does, once there's a replay to move.
	 */
	onSeek?: (km: number) => void
}) {
	const { width, ref } = createGraphWidth(600)
	const total = () => Math.max(props.model.distanceKm, 0.1)
	const shownKm = () => Math.min(total(), realKm(props.model, props.distance))

	/** The heights, each at its real km. */
	const altitude = createMemo(() => {
		const e = props.elevation
		if (!e?.values.length) return []
		return smooth(e.values).map(
			(m, i): Sample => ({
				km: Math.min(total(), realKm(props.model, i * e.step)),
				value: m,
			}),
		)
	})

	const pointAt = () =>
		altitude().length > 1
			? 'Point at the graphs for the altitude and speed there'
			: 'Point at the graph for the speed there'

	/** How fast they went, every 100 m of the part run. */
	const speeds = createMemo(() =>
		speedAlong(props.model).map(
			(p): Sample => ({ km: Math.min(total(), p.km), value: p.speed }),
		),
	)

	const altitudeGeometry = createMemo(() => {
		const heights = altitude().map((a) => a.value)
		const low = Math.min(...heights)
		const high = Math.max(...heights)
		// At least 20 m of range, so a flat route looks flat.
		const pad = Math.max(0, 20 - (high - low)) / 2 + 2
		return createGraphGeometry({
			width: width(),
			height: ALTITUDE_HEIGHT,
			margin: { ...SIDES, top: 10, bottom: 8 },
			count: 2,
			yMin: Math.floor(low - pad),
			yMax: Math.ceil(high + pad),
		})
	})

	const speedGeometry = createMemo(() => {
		const values = speeds().map((s) => s.value)
		const fastest = Math.max(0, ...values)
		// From a little under the slowest, so the ups and downs of a steady
		// pace show, rather than a flat block from zero.
		const slowest = values.length ? Math.min(...values) : 0
		return createGraphGeometry({
			width: width(),
			height: SPEED_HEIGHT,
			margin: { ...SIDES, top: 10, bottom: 40 },
			count: 2,
			yMin: Math.max(0, Math.floor(slowest - 2)),
			yMax: Math.max(5, Math.ceil(fastest + 1)),
		})
	})

	/** CSS x of a real km, the same on both graphs. */
	const xOf = (km: number) => {
		const g = speedGeometry()
		return g.margin.left + (km / total()) * g.plotW
	}

	const xLabels = createMemo(() => {
		const g = speedGeometry()
		// Whole kilometres: 1, 2, 5, 10…, as many as fit.
		const fit = Math.max(2, Math.floor(g.plotW / 40))
		const step = [1, 2, 5, 10, 20, 50].find((s) => total() / s <= fit) ?? 100
		const out: { x: number; label: string }[] = []
		for (let km = 0; km <= total() + 1e-9; km += step) {
			out.push({ x: xOf(km), label: formatKm(km) })
		}
		return out
	})

	// Where the pointer's over, in km, for the readout and the cursor.
	const [hoverKm, setHoverKm] = createSignal<number | null>(null)
	const kmAtX = (x: number) => {
		const g = speedGeometry()
		return ((x - g.margin.left) / g.plotW) * total()
	}
	// Held down on the graphs: wherever it goes, the replay follows.
	let pressed = false
	let container: HTMLDivElement | undefined
	const seek = (km: number) =>
		props.onSeek?.(Math.max(0, Math.min(total(), km)))
	const onPointer = (x: number | null) => {
		if (x === null) return setHoverKm(null)
		const km = kmAtX(x)
		setHoverKm(km < 0 || km > total() ? null : km)
		if (pressed) seek(km)
	}
	const onPointerDown = (e: PointerEvent) => {
		if (!props.onSeek || !container) return
		pressed = true
		seek(kmAtX(e.clientX - container.getBoundingClientRect().left))
		const release = () => {
			pressed = false
			window.removeEventListener('pointerup', release)
			window.removeEventListener('pointercancel', release)
		}
		window.addEventListener('pointerup', release)
		window.addEventListener('pointercancel', release)
	}
	const cursorX = () => {
		const km = hoverKm()
		return km === null ? null : xOf(km)
	}

	/** What's under the pointer: the km, its height, and the speed there. */
	const hovered = createMemo(() => {
		const km = hoverKm()
		if (km === null) return undefined
		return {
			km,
			x: xOf(km),
			height: valueAt(altitude(), km),
			speed: valueAt(speeds(), km),
		}
	})

	// The canvases, for placing the tooltips over them.
	let altitudeCanvas: HTMLCanvasElement | undefined
	let speedCanvas: HTMLCanvasElement | undefined

	/** Metres climbed, counting a rise once it's more than the wobble. */
	const climb = createMemo(() => {
		let up = 0
		let low = altitude()[0]?.value ?? 0
		let high = low
		for (const { value: m } of altitude()) {
			if (m > high) high = m
			if (high - m >= CLIMB_THRESHOLD || m < low) {
				// Over the top, or lower still: bank the climb to here.
				if (high - low >= CLIMB_THRESHOLD) up += high - low
				low = m
				high = m
			}
		}
		if (high - low >= CLIMB_THRESHOLD) up += high - low
		return Math.round(up)
	})

	return (
		<div
			ref={(element) => {
				ref(element)
				container = element
			}}
			class={styles.graphs}
			classList={{ [styles.seekable]: !!props.onSeek }}
			onPointerDown={onPointerDown}
		>
			<Show when={altitude().length > 1}>
				<div class={styles.heading}>
					Altitude (m){' '}
					<span class={styles.muted}>· {climb()} m of climbing</span>
				</div>
				<PixelGraphFrame
					geometry={altitudeGeometry()}
					ariaLabel={`Altitude along the route, ${climb()} metres of climbing`}
					yLabels={axisLabels(
						altitudeGeometry(),
						altitudeGeometry().yMin,
						altitudeGeometry().yMax,
						3,
					)}
					xLabels={[]}
					verticalLines={[xOf(shownKm())]}
					cursorX={cursorX()}
					onPointerXChange={onPointer}
					ref={(element) => {
						altitudeCanvas = element
					}}
				>
					<AreaGraph
						geometry={altitudeGeometry()}
						points={altitude()}
						xOf={xOf}
						kmAtX={kmAtX}
						fill={(km) => (km <= shownKm() ? RUN_COLOR : AHEAD_COLOR)}
						line={LINE_COLOR}
					/>
				</PixelGraphFrame>
				<Show when={hovered()}>
					{(h) => (
						<Show when={h().height !== undefined}>
							<GraphTooltip
								svg={altitudeCanvas}
								x={h().x}
								anchorY={altitudeGeometry().toY(h().height ?? 0)}
								width={120}
							>
								<strong>{Math.round(h().height ?? 0)} m</strong> at{' '}
								{h().km.toFixed(1)} km
							</GraphTooltip>
						</Show>
					)}
				</Show>
			</Show>
			<div class={styles.heading}>Speed (km/h)</div>
			<PixelGraphFrame
				geometry={speedGeometry()}
				ariaLabel={`Speed along the route${
					speeds().length
						? `, from ${Math.min(...speeds().map((s) => s.value)).toFixed(1)} to ${Math.max(...speeds().map((s) => s.value)).toFixed(1)} km/h`
						: ''
				}`}
				yLabels={axisLabels(
					speedGeometry(),
					speedGeometry().yMin,
					speedGeometry().yMax,
					4,
				)}
				xLabels={xLabels()}
				xLabelWidth={24}
				verticalLines={[xOf(shownKm())]}
				cursorX={cursorX()}
				onPointerXChange={onPointer}
				ref={(element) => {
					speedCanvas = element
				}}
			>
				<Show when={speeds().length > 1}>
					<AreaGraph
						geometry={speedGeometry()}
						points={speeds()}
						xOf={xOf}
						kmAtX={kmAtX}
						fill={() => RUN_COLOR}
						line={OUTLINE}
					/>
				</Show>
			</PixelGraphFrame>
			<Show when={hovered()}>
				{(h) => (
					<GraphTooltip
						svg={speedCanvas}
						x={h().x}
						anchorY={speedGeometry().toY(h().speed ?? 0)}
						width={150}
					>
						<Show
							when={h().speed}
							fallback={<>Not run yet at {h().km.toFixed(1)} km</>}
						>
							{(speed) => (
								<>
									<strong>{speed().toFixed(1)} km/h</strong> at{' '}
									{h().km.toFixed(1)} km
									<br />
									{formatPace(3600 / speed())}
								</>
							)}
						</Show>
					</GraphTooltip>
				)}
			</Show>
			<p class={styles.readout}>
				{props.onSeek
					? `${pointAt()}, or tap to jump the replay there`
					: speeds().length
						? pointAt()
						: 'The speed shows once they’re on their way'}
			</p>
		</div>
	)
}

/**
 * A line with everything under it shaded, drawn a column of cells at a time
 * across the span `points` cover: `fill` picks each column's colour by its km.
 */
function AreaGraph(props: {
	geometry: GraphGeometry
	points: Sample[]
	xOf: (km: number) => number
	kmAtX: (x: number) => number
	fill: (km: number) => string
	line: string
}) {
	usePixelLayer(PIXEL_LAYER.line, (painter) => {
		const g = props.geometry
		const a = props.points
		if (a.length < 2) return
		const bottom = painter.cell(g.plotBottom)
		const left = painter.cell(props.xOf(a[0].km))
		const right = painter.cell(props.xOf(a[a.length - 1].km))
		let i = 0
		let previousTop: number | undefined
		for (let column = left; column <= right; column++) {
			// The km this column of cells stands for, and the value there.
			const km = props.kmAtX(column * painter.pixelSize)
			while (i < a.length - 2 && a[i + 1].km < km) i++
			const from = a[i]
			const to = a[i + 1] ?? from
			const t = Math.max(
				0,
				Math.min(1, (km - from.km) / (to.km - from.km || 1)),
			)
			const top = painter.cell(g.toY(from.value + (to.value - from.value) * t))
			painter.rect(column, top, 1, Math.max(1, bottom - top), props.fill(km))
			// Its top edge, joined up to the last column's, so it's one clean
			// line at any width: each step up or down drawn in whichever of the
			// two columns is lower, over the empty paper above its ground.
			painter.rect(column, top, 1, 1, props.line)
			if (previousTop !== undefined && previousTop !== top) {
				const lower = top > previousTop ? column : column - 1
				const edgeTop = Math.min(top, previousTop)
				const edgeBottom = Math.max(top, previousTop)
				painter.rect(lower, edgeTop, 1, edgeBottom - edgeTop, props.line)
			}
			previousTop = top
		}
	})
	return null
}

const styles = {
	graphs: css({
		position: 'relative',
		width: '100%',
		display: 'flex',
		flexDirection: 'column',
		gap: '0.25rem',
	}),
	seekable: css({ cursor: 'pointer', userSelect: 'none' }),
	heading: css({
		fontWeight: 'bold',
		fontSize: '0.9rem',
		textAlign: 'left',
		mt: '0.25rem',
	}),
	muted: css({ fontWeight: 'normal', opacity: 0.75 }),
	readout: css({
		textAlign: 'center',
		fontSize: '0.9rem',
		minHeight: '1.4em',
		m: '0.25rem 0 0',
	}),
}
