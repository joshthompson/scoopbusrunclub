import busAsset from '@/assets/bus/bus.png'
import { BackSignButton } from '@/components/BackSignButton'
import { DirtBlock } from '@/components/ui/DirtBlock'
import { type RunnerName, runners as runnerSignals } from '@/data/runners'
import { code128, parkrunBarcodeText } from '@/utils/barcode'
import { getRunnerKeyFromRouteName } from '@/utils/memberRoute'
import { snowyAsset } from '@/utils/snow'
import { useParams } from '@solidjs/router'
import { css } from '@style/css'
import { For, Show, createMemo } from 'solid-js'
import { NotFoundPage } from './NotFoundPage'

/** Blank modules either side of the bars, which scanners need to find them */
const QUIET_ZONE = 10

/** Scanners want dark on light, so the barcode itself never follows a theme */
export function Barcode(props: { text: string; class?: string }) {
	const barcode = createMemo(() => code128(props.text))
	const width = () => barcode().width + QUIET_ZONE * 2
	return (
		<svg
			class={props.class}
			viewBox={`0 0 ${width()} 40`}
			preserveAspectRatio="none"
			shape-rendering="crispEdges"
			role="img"
			aria-label={`Barcode ${props.text}`}
		>
			<rect width={width()} height="40" fill="#fff" />
			<For each={barcode().bars}>
				{([x, w]) => (
					<rect x={x + QUIET_ZONE} width={w} height="40" fill="#000" />
				)}
			</For>
		</svg>
	)
}

/**
 * A member's parkrun barcode, dressed up as a Scoop Bus boarding pass, to hold
 * up to the scanner at the finish.
 */
export function BarcodePage() {
	const params = useParams<{ name: string }>()
	const runnerKey = createMemo(
		() => getRunnerKeyFromRouteName(params.name) ?? '',
	)
	const runnerData = createMemo(() =>
		runnerSignals[runnerKey() as RunnerName]?.[0](),
	)
	// Link has no parkrun id (his made-up one lives in data/link), so no barcode
	const parkrunId = createMemo(() => runnerData()?.id ?? '')

	return (
		<Show when={runnerData() && parkrunId()} fallback={<NotFoundPage />}>
			<div class={styles.container}>
				<DirtBlock title={`${runnerData()?.name}'s Barcode`}>
					<div class={styles.body}>
						<div class={styles.ticket}>
							<div class={styles.ticketTop}>
								<img src={snowyAsset(busAsset)} alt="" class={styles.bus} />
								<div class={styles.ticketTitle}>
									<span class={styles.ticketClub}>Scoop Bus Run Club</span>
									<span class={styles.ticketKind}>Boarding pass</span>
								</div>
							</div>

							<div class={styles.passenger}>
								<Show when={runnerData()?.frames.face?.[0]}>
									{(face) => <img src={face()} alt="" class={styles.face} />}
								</Show>
								<dl class={styles.details}>
									<div>
										<dt>Passenger</dt>
										<dd>{runnerData()?.name}</dd>
									</div>
									<div>
										<dt>Route</dt>
										<dd>Start → Finish</dd>
									</div>
									<div>
										<dt>Distance</dt>
										<dd>5 km</dd>
									</div>
									<div>
										<dt>Seat</dt>
										<dd>Back of the bus</dd>
									</div>
								</dl>
							</div>

							<div class={styles.perforation} />

							<div class={styles.stub}>
								<Barcode
									text={parkrunBarcodeText(parkrunId())}
									class={styles.barcode}
								/>
								<span class={styles.barcodeText}>
									{parkrunBarcodeText(parkrunId())}
								</span>
							</div>
						</div>

						<p class={styles.tip}>
							Turn your screen brightness up and hold it flat to the scanner at
							the finish.
						</p>
						<p class={styles.slogan}>No barcode, no time! 🚌💨</p>
					</div>
				</DirtBlock>
				<BackSignButton to={`/member/${params.name}`}>
					{`Back to ${runnerData()?.name}'s Page`}
				</BackSignButton>
			</div>
		</Show>
	)
}

const styles = {
	container: css({
		width: 'calc(100% - 2rem)',
		maxWidth: '600px',
		margin: '1rem auto',
		display: 'flex',
		flexDirection: 'column',
		gap: '1.5rem',
	}),
	body: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.75rem',
		textAlign: 'center',
		'& p': { margin: 0 },
	}),
	ticket: css({
		width: '100%',
		maxWidth: '420px',
		background: '#fffaf0',
		color: '#000',
		border: '4px solid var(--color-black)',
		borderRadius: '10px',
		cornerShape: 'notch',
		overflow: 'hidden',
		boxShadow: '0 6px 0 var(--overlay-black-25)',
	}),
	ticketTop: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.75rem',
		padding: '0.6rem 0.9rem',
		background: 'var(--gold)',
		borderBottom: '4px solid var(--color-black)',
	}),
	bus: css({
		width: '72px',
		height: 'auto',
		imageRendering: 'pixelated',
		flexShrink: 0,
	}),
	ticketTitle: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'flex-start',
		lineHeight: 1,
		fontFamily: '"Jersey 10", sans-serif',
		textTransform: 'uppercase',
	}),
	ticketClub: css({
		fontSize: '1.1rem',
	}),
	ticketKind: css({
		fontSize: '1.8rem',
		color: 'var(--red)',
		textShadow: '1px 1px 0 var(--color-black)',
	}),
	passenger: css({
		display: 'flex',
		alignItems: 'center',
		gap: '1rem',
		padding: '0.9rem',
		textAlign: 'left',
	}),
	// Framed like the photo on an ID card
	face: css({
		width: '64px',
		height: '64px',
		objectFit: 'contain',
		objectPosition: 'bottom',
		padding: '6px 6px 0',
		background: '#dfe8ee',
		border: '3px solid var(--color-black)',
		imageRendering: 'pixelated',
		flexShrink: 0,
	}),
	details: css({
		flex: 1,
		display: 'grid',
		gridTemplateColumns: '1fr 1fr',
		gap: '0.5rem 1rem',
		margin: 0,
		'& dt': {
			fontSize: '0.65rem',
			fontWeight: 'bold',
			textTransform: 'uppercase',
			letterSpacing: '0.05em',
			opacity: 0.6,
		},
		'& dd': {
			margin: 0,
			fontWeight: 'bold',
		},
	}),
	perforation: css({
		borderTop: '3px dashed var(--overlay-black-25)',
		mx: '0.9rem',
	}),
	stub: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.25rem',
		padding: '1rem 0.9rem 0.9rem',
		background: '#fff',
	}),
	barcode: css({
		display: 'block',
		width: '100%',
		height: '96px',
	}),
	barcodeText: css({
		fontFamily: 'monospace',
		fontSize: '1.1rem',
		fontWeight: 'bold',
		letterSpacing: '0.2em',
	}),
	tip: css({
		fontSize: '0.9rem',
		maxWidth: '360px',
		mt: '0.5rem',
	}),
	slogan: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.6rem',
	}),
}
