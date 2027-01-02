import type { JSX } from '@solidjs/web'
import { Show } from 'solid-js'
import { hatArt } from '../draw/art/hats'
import { headTop } from '../draw/heads'
import { RUNNER_SCALE } from '../game/constants'
import type { Hat } from '../game/hats'
import type { Playable } from '../runners/playable'

/** The space round the letters, in ems: the same over and under them. */
const SPACE = 0.3

/**
 * Who someone is, over their head, in their colour: their name in the
 * pixel font, in a badge pointing down at them with a little stepped arrow.
 * Its arrow's tip is the bottom middle of its box, for placing it by.
 */
export function NameTag(props: {
	children: JSX.Element
	colour: string
	/** Its letters, in px. */
	size: number
	/** Where it goes. */
	style?: JSX.CSSProperties
	/**
	 * Its arrow carried on down this far, in px, under its point: a stem
	 * reaching down to whoever it's for, lifted clear of others' tags. The
	 * bottom of its box is then the stem's foot.
	 */
	stem?: number
	/** Its badge and arrow squashed, about the arrow's point, not its stem: as it turns into a marker. */
	squash?: { x: number; y: number }
}) {
	/** The stem, in whole cells. */
	const stemCells = () => Math.max(0, Math.round((props.stem ?? 0) / BORDER))
	return (
		<div style={{ ...styles.tag, ...props.style }}>
			<div
				style={{
					...styles.pointed,
					...(props.squash && {
						transform: `scale(${props.squash.x}, ${props.squash.y})`,
					}),
				}}
			>
				<div
					style={{
						...styles.badge,
						background: props.colour,
						'font-size': `${props.size}px`,
					}}
				>
					{props.children}
				</div>
				{/* In cells the badge's border wide: through its bottom edge, its colour
				    carried on down, outlined, to a point. It starts a cell up, inside
				    the badge, in its colour: placed at a fraction of a pixel (centred,
				    or scaled), the border's not left showing through as a hairline.
				    With a stem, its tip's not capped in ink but the stem's first
				    cell, so the stem laid over it never shows a line of ink between. */}
				<svg
					width={6 * BORDER}
					height={4 * BORDER}
					viewBox="0 -1 6 4"
					shape-rendering="crispEdges"
					style={styles.arrow}
					aria-hidden="true"
				>
					<path
						d={
							stemCells() > 0
								? 'M0 0h1v1H0zM5 0h1v1H5zM1 1h1v2H1zM4 1h1v2H4z'
								: 'M0 0h1v1H0zM5 0h1v1H5zM1 1h1v1H1zM4 1h1v1H4zM2 2h2v1H2z'
						}
						style={{ fill: 'var(--ink)' }}
					/>
					<path
						d={
							stemCells() > 0
								? 'M0 -1h6v1H0zM1 0h4v1H1zM2 1h2v2H2z'
								: 'M0 -1h6v1H0zM1 0h4v1H1zM2 1h2v1H2z'
						}
						style={{ fill: props.colour }}
					/>
				</svg>
			</div>
			{/* Its stem: the point's two cells of colour carried on down,
			    outlined, capped in ink at its foot. A cell up, over the point's
			    inked tip, so it runs on out of it unbroken. */}
			<Show when={stemCells() > 0}>
				<svg
					width={6 * BORDER}
					height={(stemCells() + 1) * BORDER}
					viewBox={`0 0 6 ${stemCells() + 1}`}
					shape-rendering="crispEdges"
					style={styles.stem}
					aria-hidden="true"
				>
					<path
						d={`M1 0h1v${stemCells()}H1zM4 0h1v${stemCells()}H4zM2 ${stemCells()}h2v1H2z`}
						style={{ fill: 'var(--ink)' }}
					/>
					<path d={`M2 0h2v${stemCells()}H2z`} style={{ fill: props.colour }} />
				</svg>
			</Show>
		</div>
	)
}

/**
 * A robot's head, for a bot, before their name: white, its eyes and mouth
 * the badge's colour showing through, with the letters' ink shadow. As
 * tall as the letters, so it sits in line with them.
 */
export function RobotIcon() {
	return (
		<svg
			viewBox={`0 0 ${ROBOT[0].length} ${ROBOT.length}`}
			height="1em"
			shape-rendering="crispEdges"
			style={styles.robot}
			role="img"
			aria-label="Bot"
		>
			<path d={ROBOT_PATH} style={{ fill: 'white' }} />
		</svg>
	)
}

/** The robot, in cells: an antenna, a head with ears, two eyes, a mouth. */
const ROBOT = [
	'....X....',
	'.XXXXXXX.',
	'XX.XXX.XX',
	'.XXXXXXX.',
	'.XX...XX.',
	'.XXXXXXX.',
]
const ROBOT_PATH = ROBOT.flatMap((row, y) =>
	[...row].map((cell, x) => (cell === 'X' ? `M${x} ${y}h1v1H${x}z` : '')),
).join('')

/**
 * A marker over someone's head in place of their name: an arrow pointing
 * down at them, in their colour, outlined in ink, in cells `size / 13`
 * times the badge's border. Its tip's the bottom middle of its box, for
 * placing it by, as a name tag's is.
 */
export function TagMarker(props: {
	colour: string
	/** A name tag's letters, in px: it's as big as goes with them. */
	size: number
	style?: JSX.CSSProperties
}) {
	const cell = () => BORDER * (props.size / 13)
	return (
		<div style={{ ...styles.tag, ...props.style }}>
			<svg
				width={MARKER_WIDE * cell()}
				height={MARKER_TALL * cell()}
				viewBox={`0 0 ${MARKER_WIDE} ${MARKER_TALL}`}
				shape-rendering="crispEdges"
				style={{ display: 'block' }}
				aria-hidden="true"
			>
				<path d={MARKER_OUTLINE} style={{ fill: 'var(--ink)' }} />
				<path d={MARKER_PATH} style={{ fill: props.colour }} />
			</svg>
		</div>
	)
}

/** The marker's arrow, in cells: a stem, and a head coming to a point. */
const MARKER = [
	'..XXX..',
	'..XXX..',
	'XXXXXXX',
	'.XXXXX.',
	'..XXX..',
	'...X...',
]
/** Its cells, a cell in from each edge for the outline round it. */
const markerCell = (x: number, y: number) => MARKER[y - 1]?.[x - 1] === 'X'
const MARKER_WIDE = MARKER[0].length + 2
const MARKER_TALL = MARKER.length + 2
const cellsWhere = (keep: (x: number, y: number) => boolean) =>
	Array.from({ length: MARKER_TALL }, (_, y) =>
		Array.from({ length: MARKER_WIDE }, (_, x) =>
			keep(x, y) ? `M${x} ${y}h1v1H${x}z` : '',
		).join(''),
	).join('')
const MARKER_PATH = cellsWhere(markerCell)
/**
 * Over one of the arrow's upper outside corners, diagonally: the stem's
 * top two, and the head's two at its widest. Not the corners down its
 * slanting sides or at its tip, which stay stepped, a cell thick.
 */
const overCorner = (x: number, y: number) =>
	[-1, 1].some(
		(side) =>
			markerCell(x + side, y + 1) &&
			!markerCell(x, y + 1) &&
			!markerCell(x + side, y),
	)
/**
 * The outline: every cell beside one of the arrow's, up, down or across,
 * and over its upper corners, so they're square, not notched.
 */
const MARKER_OUTLINE = cellsWhere(
	(x, y) =>
		!markerCell(x, y) &&
		(markerCell(x - 1, y) ||
			markerCell(x + 1, y) ||
			markerCell(x, y - 1) ||
			markerCell(x, y + 1) ||
			overCorner(x, y)),
)

/**
 * How far `hat` stands up over the top of `runner` in their first run
 * frame, drawn at `scale`: for their name to go over it. Nothing with no
 * hat, or till their head's been found in the picture (see `headTop`).
 * From the one frame, so their name stays put as they run.
 */
export function hatRise(runner: Playable, hat: Hat | undefined, scale: number) {
	const frame = runner.sprite.run[0]
	if (!hat || !frame) return 0
	const head = headTop(
		frame,
		runner.sprite.width * RUNNER_SCALE,
		runner.sprite.height * RUNNER_SCALE,
	)
	if (!head) return 0
	return Math.max(0, hatArt(hat).crown - head.y) * (scale / RUNNER_SCALE)
}

/**
 * A name tag's place over someone's box, its arrow pointing down at them:
 * a little over their head, and `rise` more, over their hat; and `lift`
 * more again, up a level or more, clear of someone else's (see `tagLevels`).
 */
export const tagOver = (rise: number, lift = 0): JSX.CSSProperties => ({
	left: '50%',
	bottom: '100%',
	'margin-bottom': `${4 + rise}px`,
	transform: `translate(-50%, ${-lift}px)`,
})

/** The badge's border, in px, and so the arrow's cells. */
const BORDER = 2
/** The badge's padding either side of its letters, in ems. */
const SIDES = 0.45

/** How tall a tag's badge is, its letters `size` px. */
export const tagHeight = (size: number) => size * (1 + SPACE * 2) + BORDER * 2
/** And with its arrow under it, to its tip: what's left of the arrow under the badge. */
export const tagPointedHeight = (size: number) => tagHeight(size) + 2 * BORDER

/** How wide and tall a `TagMarker` is, beside a name tag's letters `size` px. */
export const markerSize = (size: number) => {
	const cell = BORDER * (size / 13)
	return { width: MARKER_WIDE * cell, height: MARKER_TALL * cell }
}

/** How far a tag's lifted up a level: its badge's height and a little. */
export const tagLift = (size: number) => tagHeight(size) + TAG_SPACE

/** How far apart tags are kept, in px; and how much further, for a lifted one to come back down. */
const TAG_SPACE = 2
const TAG_SETTLE = 40
/**
 * How far up or down from each other tags still count as side by side:
 * about a jump's height, so a hop doesn't shuffle everyone's levels about.
 */
const TAG_BOB = 48

let measurer: CanvasRenderingContext2D | null | undefined
/** How wide a tag saying `name` is, its letters `size` px; a bot's with its robot. */
export function tagWidth(name: string, size: number, bot = false) {
	measurer ??= document.createElement('canvas').getContext('2d')
	let letters = name.length * size * 0.65
	if (measurer) {
		measurer.font = `${size}px "Remi Pop", system-ui, sans-serif`
		letters = measurer.measureText(name).width
	}
	const robot = bot ? size * (ROBOT[0].length / ROBOT.length + 0.3) : 0
	return letters + robot + size * SIDES * 2 + BORDER * 2
}

/**
 * How far up each of `tags` goes, in px, so none covers another, nor the
 * stem down from one to whoever it's for (see `NameTag`'s `stem`): laid
 * out one at a time, left to right, each where it is if there's room, and
 * if not, just over whichever's in its way, and so on up. Each tag's at
 * `x`, `y` (its arrow's tip, over whoever it's for), `wide` across. For
 * tags that stand still, before a minigame: nothing here keeps them from
 * hopping about as everyone moves (see `tagLevels` for that).
 */
export function stackTags<K>(
	tags: { key: K; x: number; y: number; wide: number }[],
	size: number,
): Map<K, number> {
	const tall = tagPointedHeight(size)
	const order = [...tags].sort((a, b) => a.x - b.x)
	/** What's placed: each tag's box, and its stem's, top to bottom. */
	const boxes: { left: number; right: number; top: number; bottom: number }[] =
		[]
	const lifts = new Map<K, number>()
	for (const tag of order) {
		const half = tag.wide / 2
		let lift = 0
		// Never more goes than there are tags in the way: however they're
		// crowded, it can't hang the Host.
		for (let tries = 0; tries <= boxes.length; tries++) {
			const bottom = tag.y - lift
			const top = bottom - tall
			const inWay = boxes.filter(
				(b) =>
					tag.x + half + TAG_SPACE > b.left &&
					tag.x - half - TAG_SPACE < b.right &&
					bottom + TAG_SPACE > b.top &&
					top - TAG_SPACE < b.bottom,
			)
			if (!inWay.length) break
			// Just over the highest in its way: a hair more than that, or
			// rounding can leave it touching, and this go round for ever (it
			// did, with six or eight tags crowded together).
			lift = tag.y - (Math.min(...inWay.map((b) => b.top)) - TAG_SPACE) + 0.01
		}
		lifts.set(tag.key, lift)
		const bottom = tag.y - lift
		boxes.push({
			left: tag.x - half,
			right: tag.x + half,
			top: bottom - tall,
			bottom,
		})
		// Its stem, down to whoever it's for.
		if (lift > 0)
			boxes.push({
				left: tag.x - 3 * BORDER,
				right: tag.x + 3 * BORDER,
				top: bottom,
				bottom: tag.y,
			})
	}
	return lifts
}

/** How many levels tags go up to, bunched up: the lowest and three over it. */
const TAG_LEVELS = 4

/**
 * Which level each of `tags` goes on, so none covers another: 0 where it
 * is, or 1 or more, lifted `tagLift(size)` a level over one it'd cover. Each
 * tag's at `x`, `y` (its arrow's tip), `wide` across, and was on `was`
 * last time. Those lowest already are placed first, left to right, and
 * stay down if they can; each goes on the lowest level that's clear, but
 * comes down from where it was only once it's well clear, so none flicks
 * between levels as everyone moves about. With nowhere clear, bunched up,
 * it stays where it was.
 */
export function tagLevels<K>(
	tags: { key: K; x: number; y: number; wide: number; was: number }[],
	size: number,
): Map<K, number> {
	const tall = tagHeight(size)
	const lift = tagLift(size)
	const order = [...tags].sort((a, b) => a.was - b.was || a.x - b.x)
	const placed: { x: number; y: number; level: number; half: number }[] = []
	const levels = new Map<K, number>()
	for (const tag of order) {
		const half = tag.wide / 2
		/**
		 * How many already placed it'd cover on `level`: side by side, on
		 * the same level (a hop past one over it's let go, not shuffling
		 * everyone about); or further up or down, in its way anyhow.
		 */
		const covers = (level: number) => {
			const space = level < tag.was ? TAG_SPACE + TAG_SETTLE : TAG_SPACE
			return placed.filter((p) => {
				if (Math.abs(p.x - tag.x) >= p.half + half + space) return false
				if (Math.abs(p.y - tag.y) < tall + space + TAG_BOB)
					return p.level === level
				const lifted = p.y - p.level * lift - (tag.y - level * lift)
				return Math.abs(lifted) < tall + space
			}).length
		}
		let level = 0
		let fewest = Number.POSITIVE_INFINITY
		for (let at = 0; at < TAG_LEVELS && fewest > 0; at++) {
			const n = covers(at)
			if (n < fewest) {
				fewest = n
				level = at
			}
		}
		// Nowhere clear, bunched up: it stays where it was, not hopping
		// about after whichever covers fewest, tick by tick, as they move.
		if (fewest > 0 && tag.was < TAG_LEVELS) level = tag.was
		levels.set(tag.key, level)
		placed.push({ x: tag.x, y: tag.y, level, half })
	}
	return levels
}

const styles = {
	tag: {
		position: 'absolute',
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		// Over their hat, or anything else they've on.
		'z-index': 1,
		'pointer-events': 'none',
		// Lifted up a level and back down smoothly, not snapping: only the
		// lift changes, so where it follows its runner along stays instant.
		transition: 'transform 0.15s ease-out',
	},
	badge: {
		padding: `${SPACE}em 0.45em`,
		color: 'white',
		'font-family': 'var(--font-pixel)',
		'line-height': 1,
		'white-space': 'nowrap',
		border: `${BORDER}px solid var(--ink)`,
		'text-shadow': '1px 1px 0 var(--ink)',
	},
	robot: {
		display: 'inline-block',
		'vertical-align': 'top',
		'margin-right': '0.3em',
		filter: 'drop-shadow(1px 1px 0 var(--ink))',
		overflow: 'visible',
	},
	arrow: {
		display: 'block',
		// Over the badge's bottom border, to break through it, and a cell inside.
		'margin-top': `-${2 * BORDER}px`,
	},
	/** The badge and its arrow, squashed together about the arrow's point. */
	pointed: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		'transform-origin': '50% 100%',
	},
	stem: {
		display: 'block',
		// A cell up, over the arrow's inked tip.
		'margin-top': `-${BORDER}px`,
	},
} satisfies Record<string, JSX.CSSProperties>
