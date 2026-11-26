import type { JSX } from 'solid-js'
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
}) {
	return (
		<div style={{ ...styles.tag, ...props.style }}>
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
			    or scaled), the border's not left showing through as a hairline. */}
			<svg
				width={6 * BORDER}
				height={4 * BORDER}
				viewBox="0 -1 6 4"
				shape-rendering="crispEdges"
				style={styles.arrow}
				aria-hidden="true"
			>
				<path
					d="M0 0h1v1H0zM5 0h1v1H5zM1 1h1v1H1zM4 1h1v1H4zM2 2h2v1H2z"
					style={{ fill: 'var(--ink)' }}
				/>
				<path
					d="M0 -1h6v1H0zM1 0h4v1H1zM2 1h2v1H2z"
					style={{ fill: props.colour }}
				/>
			</svg>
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

/** How far a tag's lifted up a level: its badge's height and a little. */
export const tagLift = (size: number) => tagHeight(size) + TAG_SPACE

/** How far apart tags are kept, in px; and how much further, for a lifted one to come back down. */
const TAG_SPACE = 2
const TAG_SETTLE = 8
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

/** How many levels tags go up to, bunched up: the lowest and three over it. */
const TAG_LEVELS = 4

/**
 * Which level each of `tags` goes on, so none covers another: 0 where it
 * is, or 1 or more, lifted `tagLift(size)` a level over one it'd cover. Each
 * tag's at `x`, `y` (its arrow's tip), `wide` across, and was on `was`
 * last time. Those lowest already are placed first, left to right, and
 * stay down if they can; each goes on the lowest level that's clear, but
 * comes down from where it was only once it's well clear, so none flicks
 * between levels as everyone moves about. With nowhere clear, whichever
 * covers fewest, the lowest of those.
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
} satisfies Record<string, JSX.CSSProperties>
