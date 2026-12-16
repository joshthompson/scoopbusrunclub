import { BackSignButton } from '@/components/BackSignButton'
import { HagaScene } from '@/components/helpHaga/HagaScene'
import { Totaliser } from '@/components/helpHaga/Totaliser'
import { PixelQr } from '@/components/pixelArt/PixelQr'
import {
	COIN,
	HEART,
	LOCK,
	PixelSprite,
} from '@/components/pixelArt/PixelSprite'
import {
	SWISH_MESSAGE,
	SWISH_NUMBER_DISPLAY,
	fetchHagaTotals,
	swishLink,
} from '@/utils/helpHaga'
import { css } from '@style/css'
import { Show, createResource, createSignal, onCleanup } from 'solid-js'

const kronor = (amount: number) => `${amount.toLocaleString('sv-SE')} kr`

export function HelpHagaPage() {
	const [totals] = createResource(fetchHagaTotals)
	const [showing, setShowing] = createSignal(0)
	const [copied, setCopied] = createSignal(false)

	let copiedTimer: ReturnType<typeof setTimeout> | undefined
	onCleanup(() => clearTimeout(copiedTimer))
	const copyNumber = async () => {
		try {
			await navigator.clipboard.writeText(
				SWISH_NUMBER_DISPLAY.replace(/\D/g, ''),
			)
			setCopied(true)
			clearTimeout(copiedTimer)
			copiedTimer = setTimeout(() => setCopied(false), 2000)
		} catch {
			// Nothing to do: the number's there to read.
		}
	}

	return (
		<div class={styles.page}>
			<div class={styles.hero}>
				<HagaScene />
				<div class={styles.banner}>
					<h1 class={styles.title}>Help Haga!</h1>
					<p class={styles.subtitle}>A new selfie sign for Haga Park</p>
				</div>
			</div>

			<section class={styles.appeal}>
				{/* Its room kept while the totals load; left out if they can't. */}
				<Show when={totals.loading || totals()}>
					<div class={styles.totaliser}>
						<Show when={totals()}>
							{(loaded) => (
								<Totaliser
									raised={loaded().raised}
									goal={loaded().goal}
									onShowing={setShowing}
								/>
							)}
						</Show>
					</div>
				</Show>
				<div class={styles.story}>
					<Show when={totals()}>
						{(loaded) => (
							<>
								<p class={styles.raised}>
									<PixelSprite {...COIN} scale={4} />
									<span class={styles.raisedAmount}>{kronor(showing())}</span>
								</p>
								<p class={styles.goal}>
									<Show
										when={loaded().raised >= loaded().goal}
										fallback={
											<>
												raised of our <strong>{kronor(loaded().goal)}</strong>{' '}
												goal
											</>
										}
									>
										raised: we've{' '}
										{loaded().raised > loaded().goal ? 'smashed' : 'hit'} our{' '}
										<strong>{kronor(loaded().goal)}</strong> goal!
									</Show>
								</p>
							</>
						)}
					</Show>

					<h2 class={styles.heading}>Our sign has seen better days!</h2>
					<p>
						From first parkruns, milestones, holidays, and just a normal soggy
						Saturday, the Haga Parkrun selfie sign has been framing it for
						years!
					</p>
					<p>
						Now, after being leant, hugged and climbed on by so many it’s had
						it!
					</p>
					<p>
						We're raising money to replace it with a brand new one, so the next
						hundred first-timers get their photo too.
					</p>
					<p>Anything helps!</p>
					<p>
						Swish regular Haga Parkrun volunteer Anna Frew on{' '}
						<a
							class={styles.storyNumber}
							href={swishLink()}
							target="_blank"
							rel="noopener noreferrer"
						>
							{SWISH_NUMBER_DISPLAY}
						</a>{' '}
						or use the Swish link below.
					</p>
					<p>
						Anna is making the new design and organising the printing. She’s
						also updating this webpage manually, so donations appear when she’s
						input them - not instantly.
					</p>
					<p class={styles.thanks}>THANK YOU FOR HELPING!</p>
				</div>
			</section>

			<section class={styles.donate} aria-labelledby="donate-heading">
				<h2 id="donate-heading" class={styles.donateTitle}>
					<PixelSprite {...HEART} scale={4} /> Chip in with Swish{' '}
					<PixelSprite {...HEART} scale={4} />
				</h2>

				<a class={styles.swishButton} href={swishLink()}>
					Open Swish
				</a>
				<p class={styles.howMuch}>You choose how much in Swish.</p>

				<dl class={styles.details}>
					<div class={styles.detail}>
						<dt>Swish Anna Frew</dt>
						<dd>
							<span class={styles.number}>{SWISH_NUMBER_DISPLAY}</span>
							<button type="button" class={styles.copy} onClick={copyNumber}>
								{copied() ? 'Copied!' : 'Copy'}
							</button>
						</dd>
					</div>
					<div class={styles.detail}>
						<dt>Message</dt>
						<dd>
							<PixelSprite {...LOCK} scale={2} label="Locked" />
							<span>{SWISH_MESSAGE}</span>
						</dd>
					</div>
				</dl>

				<div class={styles.qr}>
					<PixelQr
						text={swishLink()}
						label="A QR code that opens Swish to donate to the Haga Park sign"
						class={styles.qrCode}
					/>
					<p>
						On a computer? Point your phone's camera at this and Swish opens
						with our number and message filled in.
					</p>
				</div>
			</section>

			<BackSignButton class={styles.backSign} />
		</div>
	)
}

const ink = '#1b2a4a'
const sunshine = '#ffd640'

const styles = {
	page: css({
		width: 'calc(100% - 1rem)',
		maxWidth: '860px',
		margin: '1rem auto',
		display: 'flex',
		flexDirection: 'column',
		gap: '1.5rem',
		color: ink,
	}),
	hero: css({
		position: 'relative',
		border: `4px solid ${ink}`,
		cornerShape: 'notch',
		borderRadius: '10px',
		overflow: 'hidden',
		boxShadow: `0 6px 0 ${ink}`,
		background: '#4fb0ec',
	}),
	banner: css({
		background: sunshine,
		borderTop: `4px solid ${ink}`,
		padding: '0.6rem 1rem 0.8rem',
		textAlign: 'center',
		backgroundImage:
			'repeating-linear-gradient(45deg, transparent 0 10px, rgba(255, 255, 255, 0.25) 10px 20px)',
	}),
	title: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontWeight: 'normal',
		fontSize: '4rem',
		lineHeight: 0.9,
		margin: 0,
		color: '#e8322f',
		textShadow: `3px 3px 0 ${ink}, 6px 6px 0 rgba(27, 42, 74, 0.25)`,
		letterSpacing: '0.04em',
		md: { fontSize: '5.5rem' },
	}),
	subtitle: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.6rem',
		margin: '0.25rem 0 0',
	}),
	appeal: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '1.5rem',
		background: '#fffaf0',
		border: `4px solid ${ink}`,
		cornerShape: 'notch',
		borderRadius: '10px',
		boxShadow: `0 6px 0 ${ink}`,
		padding: '1.5rem 1.25rem',
		md: { flexDirection: 'row', alignItems: 'flex-start', gap: '2rem' },
	}),
	totaliser: css({
		height: '420px',
		// The canvas's own shape, so its room is right before it's drawn.
		aspectRatio: '60 / 160',
		flexShrink: 0,
		filter: 'drop-shadow(4px 4px 0 rgba(27, 42, 74, 0.35))',
	}),
	story: css({
		lineHeight: 1.6,
		'& p': { margin: '0 0 0.9rem' },
	}),
	storyNumber: css({
		fontWeight: 700,
		color: '#2a6db5',
		textDecoration: 'underline',
		textUnderlineOffset: '3px',
		whiteSpace: 'nowrap',
		_hover: { color: '#1d4f8a' },
	}),
	raised: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.75rem',
		margin: '0 !important',
		justifyContent: 'center',
		md: { justifyContent: 'flex-start' },
	}),
	thanks: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2rem',
		lineHeight: 1,
		color: '#e8322f',
		textShadow: `2px 2px 0 ${ink}`,
		marginTop: '1.25rem !important',
		textAlign: 'center',
		md: { textAlign: 'left' },
	}),
	raisedAmount: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '4.5rem',
		lineHeight: 1,
		color: '#e8322f',
		textShadow: `3px 3px 0 ${ink}`,
		fontVariantNumeric: 'tabular-nums',
	}),
	goal: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.6rem',
		textAlign: 'center',
		md: { textAlign: 'left' },
	}),
	heading: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontWeight: 'normal',
		fontSize: '2rem',
		lineHeight: 1.1,
		margin: '1.25rem 0 0.5rem',
	}),
	donate: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '1.25rem',
		textAlign: 'center',
		background: 'linear-gradient(180deg, #2a6db5 0%, #1d4f8a 100%)',
		color: '#fffaf0',
		border: `4px solid ${ink}`,
		cornerShape: 'notch',
		borderRadius: '10px',
		boxShadow: `0 6px 0 ${ink}`,
		padding: '1.5rem 1.25rem 2rem',
	}),
	donateTitle: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontWeight: 'normal',
		fontSize: '2.1rem',
		lineHeight: 1,
		margin: 0,
		color: sunshine,
		textShadow: `3px 3px 0 ${ink}`,
		display: 'flex',
		alignItems: 'center',
		gap: '0.6rem',
		md: { fontSize: '2.6rem' },
	}),
	howMuch: css({
		margin: '-0.5rem 0 0',
		fontSize: '0.9rem',
		color: '#bcd8f2',
	}),
	swishButton: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2.4rem',
		lineHeight: 1,
		padding: '0.5rem 2.5rem 0.65rem',
		background: '#e8322f',
		color: '#fffaf0',
		textDecoration: 'none',
		border: `4px solid ${ink}`,
		cornerShape: 'notch',
		borderRadius: '10px',
		boxShadow: `0 6px 0 ${ink}`,
		textShadow: `2px 2px 0 ${ink}`,
		animation: 'hagaGlow 1.8s ease-in-out infinite',
		_hover: { background: '#ff4a40' },
		_active: { transform: 'translateY(4px)', boxShadow: `0 2px 0 ${ink}` },
		_motionReduce: { animation: 'none' },
	}),
	details: css({
		display: 'flex',
		flexWrap: 'wrap',
		justifyContent: 'center',
		gap: '0.75rem 2rem',
		margin: 0,
	}),
	detail: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.2rem',
		'& dt': {
			fontSize: '0.75rem',
			fontWeight: 'bold',
			textTransform: 'uppercase',
			letterSpacing: '0.1em',
			color: '#bcd8f2',
		},
		'& dd': {
			margin: 0,
			display: 'flex',
			alignItems: 'center',
			gap: '0.5rem',
			fontWeight: 'bold',
		},
	}),
	number: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.9rem',
		fontWeight: 'normal',
		letterSpacing: '0.04em',
		color: sunshine,
	}),
	copy: css({
		fontSize: '0.8rem',
		fontWeight: 'bold',
		textTransform: 'uppercase',
		padding: '0.15rem 0.6rem',
		background: 'transparent',
		color: '#fffaf0',
		border: '2px solid #fffaf0',
		cornerShape: 'notch',
		borderRadius: '4px',
		cursor: 'pointer',
		_hover: { background: 'rgba(255, 255, 255, 0.15)' },
	}),
	qr: css({
		display: 'none',
		alignItems: 'center',
		gap: '1.25rem',
		textAlign: 'left',
		maxWidth: '460px',
		background: 'rgba(0, 0, 0, 0.2)',
		border: '2px dashed rgba(255, 250, 240, 0.5)',
		cornerShape: 'notch',
		borderRadius: '8px',
		padding: '1rem',
		'& p': { margin: 0 },
		// A phone can't scan its own screen, so only bigger ones get it.
		lg: { display: 'flex' },
	}),
	qrCode: css({
		flexShrink: 0,
		border: `4px solid ${ink}`,
		boxShadow: `4px 4px 0 ${ink}`,
	}),
	backSign: css({
		margin: '0 auto',
		display: 'block',
	}),
}
