import twinkle from '@/assets/wrapped/twinkle.png'
import { Emoji } from '@/components/ui/Emoji'
import { SnowShelf } from '@/components/ui/SnowShelf'
import { A } from '@solidjs/router'
import { css, cx } from '@style/css'
import { For } from 'solid-js'
import { WrappedGift } from './WrappedGift'

/**
 * Background glints, as percentages of the banner, each with its own delay so
 * they don't all glint at once. Kept to the edges, clear of the words.
 */
const TWINKLES = [
	{ x: 3, y: 18, delay: 0 },
	{ x: 22, y: 78, delay: 900 },
	{ x: 31, y: 14, delay: 1700 },
	{ x: 58, y: 84, delay: 500 },
	{ x: 71, y: 12, delay: 2300 },
	{ x: 95, y: 74, delay: 1200 },
	{ x: 88, y: 20, delay: 300 },
]

/**
 * December's way into Wrapped from the homepage: a banner wrapped like a
 * present, with a ribbon round it and the gift on top hopping its lid.
 */
export function WrappedBanner(props: { year: number }) {
	return (
		<A
			href={`/wrapped/${props.year}/explore`}
			// `group`: the button inside answers the banner's hover and press,
			// since the whole banner's the link.
			class={cx(styles.banner, 'group')}
		>
			<span
				class={styles.paper}
				style={{ 'background-image': PAPER }}
				aria-hidden="true"
			/>
			<SnowShelf class={styles.snow} />
			<span class={styles.ribbon} aria-hidden="true" />
			<For each={TWINKLES}>
				{(spot) => (
					<img
						src={twinkle}
						alt=""
						width={10}
						height={10}
						class={styles.twinkle}
						style={{
							left: `${spot.x}%`,
							top: `${spot.y}%`,
							'animation-delay': `${spot.delay}ms`,
						}}
					/>
				)}
			</For>
			<WrappedGift scale={3} class={styles.gift} />
			<span class={styles.words}>
				<span class={styles.kicker}>It's here!</span>
				<span class={styles.title}>
					Scoop Bus Wrapped <span class={styles.year}>{props.year}</span>
				</span>
				<span class={styles.subtitle}>
					The club's whole year of parkrun, all wrapped up
				</span>
			</span>
			<span class={styles.cta}>
				{/* Ours, as on "Watch Replay": iOS would draw ▶ as its own emoji. */}
				Unwrap it <Emoji emoji="▶" animation="none" />
			</span>
		</A>
	)
}

const OUTLINE = '#1a1014'
const GOLD = '#f9cf43'
const GOLD_SHADE = '#e09a18'

/**
 * Wrapping paper: a tiny pixel cross and dot repeated, white on the gradient.
 * Drawn at 1 unit per pixel and doubled, so it matches the 2x art beside it.
 */
const PAPER = `url("data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" shape-rendering="crispEdges" fill="white" fill-opacity="0.14"><rect x="2" y="1" width="1" height="3"/><rect x="1" y="2" width="3" height="1"/><rect x="8" y="8" width="1" height="1"/></svg>',
)}")`

const styles = {
	banner: css({
		position: 'relative',
		width: '100%',
		display: 'grid',
		gridTemplateColumns: 'auto 1fr auto',
		gridTemplateAreas: '"gift words cta"',
		alignItems: 'center',
		columnGap: '1.5rem',
		// Room above for the lid's hop, which clears the banner's top edge.
		padding: '1.75rem 1.75rem 1.25rem',
		mb: '40px',
		color: 'var(--color-white)',
		textDecoration: 'none',
		background:
			'linear-gradient(120deg, #5b21b6 0%, #a21caf 55%, #e11d48 100%)',
		border: `2px solid ${OUTLINE}`,
		borderRadius: '4px',
		cornerShape: 'notch',
		boxShadow: `0 4px 0 ${OUTLINE}`,
		transition: 'transform 120ms ease-out, box-shadow 120ms ease-out',
		_hover: {
			transform: 'translateY(-2px)',
			boxShadow: `0 6px 0 ${OUTLINE}`,
		},
		// Settles back down when pressed, leaving the press to the button.
		_active: {
			transform: 'translateY(0)',
			boxShadow: `0 4px 0 ${OUTLINE}`,
		},
		_motionReduce: { transition: 'none' },
		'@media (max-width: 600px)': {
			gridTemplateColumns: 'auto 1fr',
			gridTemplateAreas: '"gift words" "cta cta"',
			columnGap: '1rem',
			rowGap: '1rem',
			padding: '1.75rem 1rem 1rem',
		},
	}),
	paper: css({
		position: 'absolute',
		inset: 0,
		backgroundSize: '24px 24px',
		imageRendering: 'pixelated',
		pointerEvents: 'none',
	}),
	snow: css({
		top: '-6px',
		zIndex: 3,
	}),
	/** The ribbon round the parcel, down through where the gift sits. */
	ribbon: css({
		position: 'absolute',
		top: 0,
		bottom: 0,
		// Under the middle of the gift: the banner's padding, plus half of it.
		left: 'calc(1.75rem + 48px - 9px)',
		width: '18px',
		background: `linear-gradient(90deg, #fff3a8 0 3px, ${GOLD} 3px 13px, ${GOLD_SHADE} 13px)`,
		borderLeft: `2px solid ${OUTLINE}`,
		borderRight: `2px solid ${OUTLINE}`,
		'@media (max-width: 600px)': {
			left: 'calc(1rem + 48px - 9px)',
		},
	}),
	twinkle: css({
		position: 'absolute',
		imageRendering: 'pixelated',
		pointerEvents: 'none',
		animation: 'giftTwinkle 2.6s ease-in-out infinite',
		_motionReduce: { animation: 'none', opacity: 0.5 },
	}),
	gift: css({
		gridArea: 'gift',
		zIndex: 1,
		// Sits on the banner's bottom edge rather than floating mid-banner.
		alignSelf: 'end',
	}),
	words: css({
		gridArea: 'words',
		position: 'relative',
		zIndex: 1,
		display: 'flex',
		flexDirection: 'column',
		gap: '0.15rem',
		minWidth: 0,
		textShadow: `2px 2px 0 ${OUTLINE}`,
	}),
	kicker: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.2rem',
		lineHeight: 1,
		letterSpacing: '0.08em',
		textTransform: 'uppercase',
		color: GOLD,
	}),
	title: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2.6rem',
		lineHeight: 0.95,
		textWrap: 'balance',
		'@media (max-width: 600px)': { fontSize: '2.1rem' },
	}),
	year: css({
		color: GOLD,
	}),
	subtitle: css({
		fontSize: '0.95rem',
		fontWeight: 600,
		opacity: 0.95,
		textShadow: `1px 1px 0 ${OUTLINE}`,
	}),
	cta: css({
		gridArea: 'cta',
		position: 'relative',
		zIndex: 1,
		justifySelf: 'end',
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.5rem',
		lineHeight: 1,
		textTransform: 'uppercase',
		letterSpacing: '0.04em',
		whiteSpace: 'nowrap',
		color: OUTLINE,
		background: `linear-gradient(180deg, #fff3a8 0 3px, ${GOLD} 3px)`,
		padding: '0.55rem 1.1rem 0.45rem',
		border: `2px solid ${OUTLINE}`,
		borderRadius: '4px',
		cornerShape: 'notch',
		boxShadow: `0 3px 0 ${GOLD_SHADE}, 0 5px 0 ${OUTLINE}`,
		transition:
			'transform 90ms ease-out, box-shadow 90ms ease-out, background 90ms ease-out',
		// Brighter and up a little, as if it's about to be pressed…
		_groupHover: {
			background: 'linear-gradient(180deg, #ffffff 0 3px, #ffe066 3px)',
			transform: 'translateY(-2px)',
			boxShadow: `0 4px 0 ${GOLD_SHADE}, 0 7px 0 ${OUTLINE}`,
		},
		// …then pushed right down into its shadow.
		_groupActive: {
			background: `linear-gradient(180deg, ${GOLD} 0 3px, ${GOLD_SHADE} 3px)`,
			transform: 'translateY(4px)',
			boxShadow: `0 0 0 ${GOLD_SHADE}, 0 1px 0 ${OUTLINE}`,
		},
		_groupFocusVisible: {
			outline: '3px solid var(--color-white)',
			outlineOffset: '3px',
		},
		_motionReduce: { transition: 'none' },
		'@media (max-width: 600px)': {
			justifySelf: 'stretch',
			textAlign: 'center',
		},
	}),
}
