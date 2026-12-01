import giftBox from '@/assets/wrapped/gift-box.png'
import giftLid from '@/assets/wrapped/gift-lid.png'
import twinkle from '@/assets/wrapped/twinkle.png'
import { PixelStar } from '@/components/ui/PixelStar'
import { css, cx } from '@style/css'
import { For } from 'solid-js'

/** How long one hop of the lid takes, idle stretch included. */
const GIFT_LOOP_MS = 3600

// The art's own sizes, in its pixels.
const LID_WIDTH = 32
const LID_HEIGHT = 17
const BOX_WIDTH = 28
const BOX_HEIGHT = 20
/** Where the box sits under the lid, so the lid's rim covers its opening. */
const BOX_LEFT = 2
const BOX_TOP = 13
const HEIGHT = BOX_TOP + BOX_HEIGHT

/** Where the sparkles leave from: the middle of the box's opening. */
const MOUTH_X = LID_WIDTH / 2
const MOUTH_Y = BOX_TOP + 1

/** What comes out when the lid's off, and where each one flies to. */
const SPARKLES = [
	{ kind: 'star', dx: -15, dy: -18, delay: 0 },
	{ kind: 'twinkle', dx: 13, dy: -24, delay: 60 },
	{ kind: 'star', dx: 17, dy: -11, delay: 120 },
	{ kind: 'twinkle', dx: -20, dy: -7, delay: 40 },
	{ kind: 'twinkle', dx: 1, dy: -29, delay: 100 },
] as const

/**
 * The Wrapped present: a red box whose lid hops off now and then to let a few
 * sparkles out. `scale` is the size of one of the art's pixels, in CSS pixels,
 * and a whole number keeps every pixel the same size.
 *
 * `still` holds it shut, for an image of it where nothing moves.
 */
export function WrappedGift(props: {
	scale?: number
	still?: boolean
	class?: string
}) {
	const scale = () => props.scale ?? 3
	const px = (n: number) => `${n * scale()}px`
	/** Stars are drawn finer than the box, or they'd outsize it. */
	const starScale = () => Math.max(1, Math.round((scale() * 2) / 3))

	return (
		<div
			class={cx(styles.gift, props.class)}
			style={{
				'--px': px(1),
				width: px(LID_WIDTH),
				height: px(HEIGHT),
			}}
			aria-hidden="true"
		>
			<div
				class={cx(styles.glow, !props.still && styles.glowMoving)}
				style={{
					left: px(BOX_LEFT),
					top: px(BOX_TOP - 10),
					width: px(BOX_WIDTH),
					height: px(12),
				}}
			/>
			<img
				src={giftBox}
				alt=""
				class={cx(styles.box, !props.still && styles.boxMoving)}
				style={{
					left: px(BOX_LEFT),
					top: px(BOX_TOP),
					width: px(BOX_WIDTH),
					height: px(BOX_HEIGHT),
				}}
			/>
			{!props.still && (
				<For each={SPARKLES}>
					{(sparkle) => (
						<span
							class={styles.sparkle}
							style={{
								left: px(MOUTH_X),
								top: px(MOUTH_Y),
								'--dx': px(sparkle.dx),
								'--dy': px(sparkle.dy),
								'animation-delay': `${sparkle.delay}ms`,
							}}
						>
							{sparkle.kind === 'star' ? (
								<PixelStar scale={starScale()} />
							) : (
								<img
									src={twinkle}
									alt=""
									class={styles.pixelated}
									width={5 * scale()}
									height={5 * scale()}
								/>
							)}
						</span>
					)}
				</For>
			)}
			<img
				src={giftLid}
				alt=""
				class={cx(styles.lid, !props.still && styles.lidMoving)}
				style={{ width: px(LID_WIDTH), height: px(LID_HEIGHT) }}
			/>
		</div>
	)
}

const LOOP = `${GIFT_LOOP_MS}ms ease-in-out infinite`

const styles = {
	gift: css({
		position: 'relative',
		flexShrink: 0,
		// The lid hops clear of the box, above its own box.
		overflow: 'visible',
	}),
	pixelated: css({
		display: 'block',
		imageRendering: 'pixelated',
	}),
	box: css({
		position: 'absolute',
		display: 'block',
		imageRendering: 'pixelated',
		transformOrigin: '50% 100%',
	}),
	boxMoving: css({
		animation: `giftBox ${LOOP}`,
		_motionReduce: { animation: 'none' },
	}),
	lid: css({
		position: 'absolute',
		left: 0,
		top: 0,
		display: 'block',
		imageRendering: 'pixelated',
		// Tilts about its rim's middle, like it's been flipped up from the front.
		transformOrigin: '50% 100%',
		zIndex: 2,
	}),
	lidMoving: css({
		animation: `giftLid ${LOOP}`,
		_motionReduce: { animation: 'none' },
	}),
	glow: css({
		position: 'absolute',
		opacity: 0,
		background:
			'radial-gradient(ellipse at 50% 100%, rgba(255, 243, 168, 0.95), rgba(255, 243, 168, 0) 70%)',
		pointerEvents: 'none',
	}),
	glowMoving: css({
		animation: `giftGlow ${LOOP}`,
		_motionReduce: { animation: 'none' },
	}),
	sparkle: css({
		position: 'absolute',
		zIndex: 1,
		// Centred on where it's placed, rather than hung from it.
		translate: '-50% -50%',
		opacity: 0,
		animation: `giftSparkle ${LOOP}`,
		pointerEvents: 'none',
		'& svg': { display: 'block' },
		_motionReduce: { animation: 'none' },
	}),
}
