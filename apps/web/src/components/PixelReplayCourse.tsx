import { createGraphWidth } from '@/components/graph'
import { DEFAULT_PIXEL_SIZE, PixelPainter } from '@/components/pixelGraph'
import { EmojiString } from '@/components/ui/Emoji'
import {
	type CourseRoute,
	type Point2D,
	type ReplayTree,
	placeReplayTrees,
} from '@/utils/courseReplay'
import { ZOMBIE_TINT, isHalloween } from '@/utils/halloween'
import { imageSize } from '@/utils/imageSize'
import { css } from '@style/css'
import { For, Index, Show, createEffect, createMemo } from 'solid-js'

/** CSS pixels to a cell of the path, as on the pixel graphs. */
const PIXEL = DEFAULT_PIXEL_SIZE
/** CSS pixels to a pixel of a runner's face. */
const FACE_SCALE = 4
/** Room round the course for heads, finishers and labels, in CSS pixels. */
const MARGIN = 60
const MAX_HEIGHT = 600

/**
 * The path: a black line two cells (4px) wide in a cell of glow either side,
 * white, or orange in Halloween mode.
 */
const PATH_WIDTH = 2
const PATH_COLOR = '#000'
const GLOW_COLOR = 'rgba(255,255,255,0.25)'
const HALLOWEEN_GLOW_COLOR = 'rgba(255,122,26,0.55)'

/** A point's emoji at its art's own size, a CSS pixel to each of its pixels. */
const LABEL_EMOJI_SIZE = 16
const LABEL_TEXT_COLOR = '#fff'
const LABEL_OUTLINE = '#1a1014'

/** Whether a point's mark is emoji, drawn from our art, or words, drawn here. */
const isEmoji = (text: string) => /\p{Extended_Pictographic}/u.test(text)

/** Where a face's foot is, below the runner's point on the path. */
const FACE_DROP_SHARE = 0.4

export interface ReplayRunnerSprite {
	/** Where they are, in the course's own units. */
	x: number
	y: number
	face?: string | null
	finished: boolean
	facingRight: boolean
}

export interface ReplayCoursePoint {
	x: number
	y: number
	/** What's written over it: an emoji, a number or its name. */
	text: string
}

/** On the cell grid. */
const snap = (value: number) => Math.round(value / PIXEL) * PIXEL

/**
 * Stacking order for something standing at `y`: further down the course is
 * nearer, so drawn over whatever's behind it.
 */
export const courseDepth = (y: number) => 1 + Math.max(0, Math.round(y))
const depth = courseDepth

/**
 * A course's route, in CSS pixels, painted as the pixel replays draw it: a
 * clean pixel line in a cell of glow.
 */
export function paintRoute(painter: PixelPainter, path: Point2D[]) {
	const cells = path.map((point) => painter.cellPoint(point))
	painter.polyline(
		cells,
		isHalloween() ? HALLOWEEN_GLOW_COLOR : GLOW_COLOR,
		PATH_WIDTH + 2,
	)
	painter.polyline(cells, PATH_COLOR, PATH_WIDTH)
}

/**
 * The trees and shrubs round a pixel course (see `placeReplayTrees`), each
 * stood at its depth: put them in the same box as whatever stands among them,
 * stacked by `courseDepth` too.
 */
export function CourseTrees(props: { trees: ReplayTree[] }) {
	return (
		<For each={props.trees}>
			{(tree) => (
				<img
					src={tree.href}
					alt=""
					class={styles.sprite}
					style={{
						left: `${tree.left}px`,
						top: `${tree.top}px`,
						width: `${tree.width}px`,
						height: `${tree.height}px`,
						filter: tree.filter,
						'z-index': depth(tree.y),
					}}
				/>
			)}
		</For>
	)
}

/**
 * The 2D replay's course drawn as pixel art: the route in a clean pixel
 * line, its points marked in our own pixel emoji, with trees and shrubs round
 * it and the runners
 * on it, all stood in depth. A tree's canopy hides the stretch of path behind
 * it, and anyone running along it, while a runner nearer than a tree is
 * drawn over it.
 *
 * It fills the width it's given, up to `MAX_HEIGHT` tall, and reports how many
 * CSS pixels make one of the course's units, for spacing things in them.
 */
export function PixelReplayCourse(props: {
	route: CourseRoute
	points: ReplayCoursePoint[]
	runners: ReplayRunnerSprite[]
	onScale?: (scale: number) => void
}) {
	let canvas: HTMLCanvasElement | undefined
	const { width, ref: measure } = createGraphWidth(600)

	const layout = createMemo(() => {
		const route = props.route
		const available = Math.max(MARGIN * 2 + PIXEL, width())
		const scale = Math.max(
			0.01,
			Math.min(
				(available - MARGIN * 2) / route.width,
				(MAX_HEIGHT - MARGIN * 2) / route.height,
			),
		)
		const w = snap(route.width * scale + MARGIN * 2)
		return {
			scale,
			width: w,
			height: snap(route.height * scale + MARGIN * 2),
			/** Centred in the width, on the grid. */
			left: snap(Math.max(0, (available - w) / 2)),
		}
	})

	createEffect(() => props.onScale?.(layout().scale))

	/** A point in the course's units, in CSS pixels in the box. */
	const toCss = (point: Point2D): Point2D => ({
		x: MARGIN + point.x * layout().scale,
		y: MARGIN + point.y * layout().scale,
	})

	const cssPath = createMemo(() => props.route.path.map(toCss))

	const trees = createMemo(() =>
		placeReplayTrees(
			cssPath(),
			layout().width,
			layout().height,
			props.route.path.length * 7919 + Math.round(props.route.width * 31),
		),
	)

	createEffect(() => {
		if (!canvas) return
		const { width: w, height: h } = layout()
		const columns = Math.floor(w / PIXEL)
		const rows = Math.ceil(h / PIXEL)
		if (canvas.width !== columns) canvas.width = columns
		if (canvas.height !== rows) canvas.height = rows
		canvas.style.width = `${columns * PIXEL}px`
		canvas.style.height = `${rows * PIXEL}px`

		const context = canvas.getContext('2d')
		if (!context) return
		context.clearRect(0, 0, columns, rows)
		const painter = new PixelPainter(context, PIXEL, (color) => color)

		paintRoute(painter, cssPath())

		// The labelled points: a white square, ringed, and any words over it
		// in the pixel font (emoji go over the canvas, below).
		for (const point of props.points) {
			const at = painter.cellPoint(toCss(point))
			painter.rect(at.x - 2, at.y - 2, 5, 5, '#333')
			painter.rect(at.x - 1, at.y - 1, 3, 3, '#fff')
			if (!isEmoji(point.text)) {
				painter.text(point.text, at.x, at.y - 4, {
					color: LABEL_TEXT_COLOR,
					outline: LABEL_OUTLINE,
					align: 'center',
					valign: 'bottom',
				})
			}
		}
	})

	return (
		<div
			ref={measure}
			class={styles.measure}
			style={{ height: `${layout().height}px` }}
		>
			<div
				class={styles.box}
				role="img"
				aria-label="Course map"
				style={{
					left: `${layout().left}px`,
					width: `${layout().width}px`,
					height: `${layout().height}px`,
					// Dusk falling over the course in Halloween mode.
					background: isHalloween() ? 'rgba(44, 22, 64, 0.45)' : undefined,
				}}
			>
				<canvas ref={canvas} class={styles.canvas} />

				<CourseTrees trees={trees()} />

				<For each={props.points.filter((point) => isEmoji(point.text))}>
					{(point) => {
						const at = () => toCss(point)
						return (
							<span
								class={styles.label}
								style={{
									left: `${snap(at().x)}px`,
									top: `${snap(at().y) - 8}px`,
									'font-size': `${LABEL_EMOJI_SIZE}px`,
									'z-index': depth(at().y),
								}}
							>
								<EmojiString text={point.text} />
							</span>
						)
					}}
				</For>

				{/* By position, not by runner: they're remade every frame. */}
				<Index each={props.runners}>
					{(runner) => {
						const at = () => {
							const point = toCss(runner())
							return { x: snap(point.x), y: snap(point.y) }
						}
						return (
							<Show
								when={runner().face}
								fallback={
									<div
										class={styles.dot}
										style={{
											transform: `translate(${at().x - 4}px, ${at().y - 4}px)`,
											background: runner().finished ? '#888' : '#fff',
											'z-index': depth(at().y),
										}}
									/>
								}
							>
								{(face) => (
									<Show when={imageSize(face())}>
										{(size) => {
											const w = () => size().width * FACE_SCALE
											const h = () => size().height * FACE_SCALE
											return (
												<img
													src={face()}
													alt=""
													class={styles.sprite}
													style={{
														width: `${w()}px`,
														height: `${h()}px`,
														transform: `translate(${at().x - w() / 2}px, ${
															at().y + snap(h() * FACE_DROP_SHARE) - h()
														}px)${runner().facingRight ? ' scaleX(-1)' : ''}`,
														// Everyone's a zombie at Halloween.
														filter: isHalloween() ? ZOMBIE_TINT : undefined,
														'z-index': depth(at().y),
													}}
												/>
											)
										}}
									</Show>
								)}
							</Show>
						)
					}}
				</Index>
			</div>
		</div>
	)
}

const styles = {
	/**
	 * Holds the box's height, with the box out of the flow: sized in pixels
	 * from the width measured here, in the flow it would hold its parent at
	 * that width (as `graphPlot` explains), too wide for a phone.
	 */
	measure: css({
		position: 'relative',
		width: '100%',
		minWidth: 0,
	}),
	box: css({
		position: 'absolute',
		top: 0,
		borderRadius: '8px',
		overflow: 'hidden',
		// The depths below are its own, not the page's.
		isolation: 'isolate',
	}),
	canvas: css({
		position: 'absolute',
		top: 0,
		left: 0,
		display: 'block',
		imageRendering: 'pixelated',
	}),
	sprite: css({
		position: 'absolute',
		top: 0,
		left: 0,
		maxWidth: 'none',
		imageRendering: 'pixelated',
		pointerEvents: 'none',
		userSelect: 'none',
	}),
	dot: css({
		position: 'absolute',
		top: 0,
		left: 0,
		width: '8px',
		height: '8px',
		boxSizing: 'border-box',
		border: '2px solid #333',
		pointerEvents: 'none',
	}),
	label: css({
		position: 'absolute',
		translate: '-50% -100%',
		lineHeight: 1,
		whiteSpace: 'nowrap',
		pointerEvents: 'none',
	}),
}
