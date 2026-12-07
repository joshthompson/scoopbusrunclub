import { defineConfig } from '@pandacss/dev'

export default defineConfig({
	// Whether to use css reset
	preflight: true,

	// Where to look for your css declarations
	include: ['./src/**/*.{js,jsx,ts,tsx}'],

	// Files to exclude
	exclude: [],

	// Useful for theme customisation
	theme: {
		tokens: {
			fonts: {
				main: {
					value: '"Mona Sans", sans-serif',
				},
			},
			colors: {
				primary: { value: '#0F1F29' },
			},
			spacing: {
				'spacing-4': { value: '4px' },
				'spacing-8': { value: '8px' },
				'spacing-16': { value: '16px' },
				'spacing-24': { value: '24px' },
				'spacing-32': { value: '32px' },
				'spacing-64': { value: '64px' },
			},
		},
		textStyles: {
			title: {
				description: 'Page titles',
				value: {
					fontSize: '32px',
					fontWeight: '700',
					lineHeight: '45px',
				},
			},
		},
		breakpoints: {
			sm: '400px',
			md: '600px',
			lg: '800px',
		},
		keyframes: {
			/** Gold confetti falling over a sealed Scoopies ballot */
			scoopiesConfetti: {
				'0%': { top: '-5%', transform: 'rotate(0deg)' },
				'100%': { top: '105%', transform: 'rotate(720deg)' },
			},
			/** The sealed Scoopies envelope dropping into place */
			scoopiesSealIn: {
				'0%': { transform: 'translateY(-40px) scale(0.6)', opacity: 0 },
				'60%': { transform: 'translateY(4px) scale(1.05)', opacity: 1 },
				'100%': { transform: 'none', opacity: 1 },
			},
			/** A picked Scoopies nominee's star popping on */
			scoopiesPick: {
				'0%': { transform: 'scale(0) rotate(-30deg)' },
				'70%': { transform: 'scale(1.3) rotate(8deg)' },
				'100%': { transform: 'scale(1) rotate(0deg)' },
			},
			/** Help Haga's Swish button, glowing to be pressed */
			hagaGlow: {
				'0%, 100%': { boxShadow: '0 0 0 0 rgba(255, 214, 64, 0.7)' },
				'50%': { boxShadow: '0 0 0 8px rgba(255, 214, 64, 0)' },
			},
			/** The live map's group position, ringing outwards */
			livePulse: {
				'0%': { boxShadow: '0 0 0 0 rgba(245, 158, 11, 0.6)' },
				'70%': { boxShadow: '0 0 0 12px rgba(245, 158, 11, 0)' },
				'100%': { boxShadow: '0 0 0 0 rgba(245, 158, 11, 0)' },
			},
			float: {
				'0%, 100%': { transform: 'translateY(-0.25em) scale(1)' },
				'50%': { transform: 'translateY(-0.5em) scale(1.3)' },
			},
			buldge: {
				'0%, 100%': { transform: 'scale(1)' },
				'50%': { transform: 'scale(1.3)' },
			},
			wave: {
				'0%, 100%': { transform: 'scale(1)', rotate: '-10deg' },
				'25%, 75%': { rotate: '10deg' },
				'50%': { transform: 'scale(1.3)', rotate: '-10deg' },
			},
			/** The mobile nav's arrow at a newly unlocked Profile button */
			profileHintBounce: {
				from: { translate: '0 0' },
				to: { translate: '0 -6px' },
			},
			floatShadow: {
				'0%, 100%': { transform: 'scaleX(1)', opacity: 0.1 },
				'50%': { transform: 'scaleX(1.3)', opacity: 0.06 },
			},
			/**
			 * The header's snowfall. Each of the three background layers is shifted
			 * by a whole number of 256px tiles — 1 across, and 2/3/4 down — so the
			 * end state is pixel-identical to the start and the loop has no seam.
			 * Sharing one duration is what creates the parallax: the near layer
			 * covers twice the distance of the far one in the same time.
			 *
			 * Order matches `background-image`: near, mid, far. Paired with
			 * `steps(256)`, every step moves each layer a whole number of pixels,
			 * which keeps the flakes crisp under the document-wide
			 * `image-rendering: pixelated`.
			 */
			snowfall: {
				from: { backgroundPosition: '0 0, 0 0, 0 0' },
				to: {
					backgroundPosition: '256px 1024px, 256px 768px, 256px 512px',
				},
			},

			/**
			 * The header's lightning, stepping through the frames of
			 * `lightning.png` (see `scripts/gen-lightning.ts`). Frame 0 is empty and
			 * the sheet rests on it for all but the first half-second of each half
			 * of the cycle, which is what makes the strike an event rather than a
			 * loop you can watch.
			 *
			 * One strike per half: bolt A's four frames from 0%, bolt B's from 50%,
			 * so no two strikes running are in the same place. Each runs the frames
			 * down to a fade, blinks out, then flickers back through them — a real
			 * strike is several return strokes down the same channel, and it's the
			 * blink that sells it.
			 *
			 * Paired with `animation-timing-function: step-end`, so each frame is
			 * held until the next keyframe rather than the position sliding between
			 * them, which would scroll the neighbouring bolts through shot.
			 */
			lightning: {
				// --- Bolt A: leader, strike, fade, blink, strike, fade out ---
				'0%': { backgroundPosition: '-320px 0' },
				'0.5%': { backgroundPosition: '-640px 0' },
				'1.2%': { backgroundPosition: '-960px 0' },
				'1.7%': { backgroundPosition: '0 0' },
				'2.3%': { backgroundPosition: '-640px 0' },
				'3%': { backgroundPosition: '-960px 0' },
				'3.8%': { backgroundPosition: '-1280px 0' },
				'4.6%': { backgroundPosition: '0 0' },
				// --- Bolt B, half a cycle later ---
				'50%': { backgroundPosition: '-1600px 0' },
				'50.5%': { backgroundPosition: '-1920px 0' },
				'51.2%': { backgroundPosition: '-2240px 0' },
				'51.7%': { backgroundPosition: '0 0' },
				'52.3%': { backgroundPosition: '-1920px 0' },
				'53%': { backgroundPosition: '-2240px 0' },
				'53.8%': { backgroundPosition: '-2560px 0' },
				'54.6%, 100%': { backgroundPosition: '0 0' },
			},

			/**
			 * The white the sky goes when a bolt lands, on the same cycle as
			 * `lightning` and stopped at the same percentages.
			 *
			 * Unlike the bolt this one interpolates: a strike is a hard rise and a
			 * slower decay, so the flash arrives with the frame that draws the bolt
			 * and is still draining away after it has gone.
			 */
			skyFlash: {
				'0%': { opacity: 0 },
				'0.5%': { opacity: 0.62 },
				'1.7%': { opacity: 0.08 },
				'2.3%': { opacity: 0.45 },
				'4.6%': { opacity: 0 },
				'50%': { opacity: 0 },
				'50.5%': { opacity: 0.62 },
				'51.7%': { opacity: 0.08 },
				'52.3%': { opacity: 0.45 },
				'54.6%, 100%': { opacity: 0 },
			},

			// --- Milestone balloons on a results card ---
			/**
			 * The bunch swaying about the knot it's tied to. Each strand sets its own
			 * `--angle` to hang at and `--sway` to swing through, so a bunch never
			 * moves as one piece.
			 */
			balloonSway: {
				'0%, 100%': { rotate: 'calc(var(--angle) - var(--sway))' },
				'50%': { rotate: 'calc(var(--angle) + var(--sway))' },
			},
			/**
			 * The helium bob: the balloon lifting `--bob` off the top of its string
			 * while the string stretches by `--stretch`, which is however much
			 * longer that makes it, so it stays tied at both ends. Both are
			 * transforms rather than the string's height, so the browser can run
			 * them without laying out and repainting the card every frame.
			 */
			balloonLift: {
				'0%, 100%': { translate: '-50% 0' },
				'50%': { translate: '-50% calc(-1 * var(--bob))' },
			},
			balloonStretch: {
				'0%, 100%': { scale: '1 1' },
				'50%': { scale: '1 var(--stretch)' },
			},

			/**
			 * The little balloons in a celebration pill. Only a nudge — they sit in a
			 * line of text, so anything more would push the line around.
			 */
			balloonNudge: {
				'0%, 100%': { translate: '0 0' },
				'50%': { translate: '0 -0.14em' },
			},

			// --- Wrapped "explore" stories ---
			/** The progress bar segment filling across while a slide is showing. */
			storyProgress: {
				from: { transform: 'scaleX(0)' },
				to: { transform: 'scaleX(1)' },
			},
			/** Each slide's content rising into place as it becomes active. */
			storySlideIn: {
				from: { opacity: 0, transform: 'translateY(24px) scale(0.97)' },
				to: { opacity: 1, transform: 'translateY(0) scale(1)' },
			},
			/** The gradient behind the slide, fading up under the content. */
			/** The finale's bus idling: down a pixel and back. */
			storyBusIdle: {
				'0%': { translate: '0 0' },
				'50%': { translate: '0 1px' },
			},
			storyBackdropIn: {
				from: { opacity: 0 },
				to: { opacity: 1 },
			},

			// --- Wrapped gift (`WrappedGift.tsx`) ---
			// One loop shared by every layer, so the lid, the box, the glow and
			// the sparkles stay in step. Distances are in the art's own pixels
			// (`--px`), so the hop scales with the gift.
			/** The lid pressed down, popped off with a tilt, then dropped back on. */
			giftLid: {
				'0%, 46%': { transform: 'translateY(0) rotate(0deg)' },
				'52%': { transform: 'translateY(calc(var(--px) * 2)) rotate(0deg)' },
				'62%': {
					transform: 'translateY(calc(var(--px) * -11)) rotate(-12deg)',
				},
				'72%': {
					transform: 'translateY(calc(var(--px) * -12)) rotate(-8deg)',
				},
				'84%': { transform: 'translateY(0) rotate(0deg)' },
				'89%': { transform: 'translateY(calc(var(--px) * -2)) rotate(2deg)' },
				'94%, 100%': { transform: 'translateY(0) rotate(0deg)' },
			},
			/** The box squashing as the lid's pressed and again as it lands. */
			giftBox: {
				'0%, 46%': { transform: 'scale(1, 1)' },
				'52%': { transform: 'scale(1.06, 0.9)' },
				'60%': { transform: 'scale(0.97, 1.05)' },
				'68%, 84%': { transform: 'scale(1, 1)' },
				'87%': { transform: 'scale(1.05, 0.93)' },
				'92%, 100%': { transform: 'scale(1, 1)' },
			},
			/** Light spilling out of the open box while the lid's off. */
			giftGlow: {
				'0%, 54%': { opacity: 0 },
				'62%, 74%': { opacity: 1 },
				'86%, 100%': { opacity: 0 },
			},
			/** A sparkle flying out of the box to `--dx`/`--dy` and fading. */
			giftSparkle: {
				'0%, 58%': { opacity: 0, transform: 'translate(0, 0) scale(0.3)' },
				'64%': {
					opacity: 1,
					transform:
						'translate(calc(var(--dx) * 0.4), calc(var(--dy) * 0.4)) scale(1)',
				},
				'86%': {
					opacity: 0,
					transform: 'translate(var(--dx), var(--dy)) scale(0.8)',
				},
				'100%': { opacity: 0, transform: 'translate(0, 0) scale(0.3)' },
			},
			/** The banner's background stars, glinting in their own time. */
			giftTwinkle: {
				'0%, 100%': { opacity: 0.2, transform: 'scale(0.6)' },
				'50%': { opacity: 1, transform: 'scale(1)' },
			},

			// --- Poker cards ---
			// A dealt card turning face up, in three layers that run on the same
			// clock (see `PokerCards.tsx`, which also holds the numbers to tweak:
			// `DEAL_FLIP_MS`, `DEAL_STAGGER_MS`, `DEAL_LIFT_PX`, `DEAL_GROW`).
			/**
			 * The turn. It starts at 180° so the back is what shows first, and
			 * eases across the whole turn rather than per half, which is why the
			 * lift is a separate layer: sharing keyframes would stall the
			 * rotation edge-on at the midpoint.
			 */
			cardFlip: {
				from: { transform: 'rotateY(180deg)' },
				to: { transform: 'rotateY(0deg)' },
			},
			/**
			 * The lift: the card rises and grows to its peak at the midpoint of
			 * the turn, then settles. Decelerating up and accelerating down, like
			 * something thrown, so each half names its own easing.
			 */
			cardLift: {
				'0%': {
					transform: 'translateY(0) scale(1)',
					animationTimingFunction: 'ease-out',
				},
				'50%': {
					transform:
						'translateY(calc(-1 * var(--deal-lift))) scale(var(--deal-grow))',
					animationTimingFunction: 'ease-in',
				},
				'100%': { transform: 'translateY(0) scale(1)' },
			},
			/**
			 * The shadow, staying on the table while the card lifts off it: it
			 * drifts further from the card, spreads, blurs and fades as the card
			 * rises, then gathers back under it. Rests where the shadow element in
			 * `PokerCards.tsx` puts it, so a card that isn't dealt looks the same.
			 */
			cardShadow: {
				'0%': {
					transform: 'translate(3px, 3px) scale(1)',
					opacity: 1,
					filter: 'blur(1px)',
					animationTimingFunction: 'ease-out',
				},
				'50%': {
					transform: 'translate(5px, 7px) scale(1.18)',
					opacity: 0.4,
					filter: 'blur(4px)',
					animationTimingFunction: 'ease-in',
				},
				'100%': {
					transform: 'translate(3px, 3px) scale(1)',
					opacity: 1,
					filter: 'blur(1px)',
				},
			},
		},
	},

	// The output directory for your css system
	outdir: 'styled-system',
})
