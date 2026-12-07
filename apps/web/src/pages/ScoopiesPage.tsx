import { BackSignButton } from '@/components/BackSignButton'
import { guestAvatar } from '@/components/header/ScoopBusHeader'
import { drawSprite } from '@/components/pixelArt/pixelCanvas'
import { ScoopiesStage } from '@/components/scoopies/ScoopiesStage'
import { Emoji } from '@/components/ui/Emoji'
import { PixelStar } from '@/components/ui/PixelStar'
import { runners } from '@/data/runners'
import { track } from '@/utils/analytics'
import { fetchGuests } from '@/utils/api'
import { generateFaceFrame } from '@/utils/createRunnerFrames'
import { submitScoopiesBallot } from '@/utils/scoopies'
import { CLUB_MEMBERS } from '@shared/members'
import {
	MAX_SCOOPIE_REASON_LENGTH,
	SCOOPIES_YEAR,
	SCOOPIE_CATEGORIES,
	type ScoopieCategory,
	type ScoopieVote,
	scoopieNominees,
} from '@shared/scoopies'
import { css } from '@style/css'
import { For, Show, createMemo, createResource, createSignal } from 'solid-js'

/** How many times bigger a face is drawn than its own pixels. */
const FACE_SCALE = 4

/** Somebody who can be nominated: a member, or for the guests' award a guest. */
interface Nominee {
	/** A member's key or a guest's id, as the ballot sends it. */
	id: string
	name: string
	/** Their pixel face. */
	face: string | undefined
}

/** A vote, with whoever it's for named, for showing back once it's cast. */
type CastVote = ScoopieVote & { name: string }

const GOLD_TEXT = {
	background: 'linear-gradient(180deg, #fff1a0 0%, #f2c230 55%, #b07a12 100%)',
	backgroundClip: 'text',
	color: 'transparent',
} as const

export function ScoopiesPage() {
	const [picks, setPicks] = createSignal<Partial<Record<string, string>>>({})
	const [reasons, setReasons] = createSignal<Record<string, string>>({})
	const [saving, setSaving] = createSignal(false)
	const [error, setError] = createSignal<string | undefined>()
	const [sealed, setSealed] = createSignal<CastVote[] | undefined>()

	// The guests, for their award. If they can't be had, it just has nobody.
	const [guests] = createResource(() => fetchGuests().catch(() => []))
	const guestNominees = createMemo<Nominee[]>(() =>
		(guests() ?? [])
			.map((guest) => ({
				id: guest._id,
				name: guest.name.trim(),
				face: generateFaceFrame(guestAvatar(guest))[0],
			}))
			.sort((a, b) => a.name.localeCompare(b.name, 'sv')),
	)
	const nomineesFor = (category: ScoopieCategory): Nominee[] =>
		category.guests
			? guestNominees()
			: scoopieNominees(category).map((key) => ({
					id: key,
					name: CLUB_MEMBERS[key].name,
					face: runners[key][0]().frames.face[0],
				}))

	const votes = createMemo<CastVote[]>(() =>
		SCOOPIE_CATEGORIES.flatMap((category) => {
			const nominee = nomineesFor(category).find(
				(n) => n.id === picks()[category.id],
			)
			if (!nominee) return []
			const reason = category.reason
				? reasons()[category.id]?.trim()
				: undefined
			return [
				{
					category: category.id,
					nominee: nominee.id,
					name: nominee.name,
					...(reason ? { reason } : {}),
				},
			]
		}),
	)

	/** Picks `nominee` in `category`, or unpicks them if they already were. */
	const pick = (category: string, nominee: string) =>
		setPicks((all) => ({
			...all,
			[category]: all[category] === nominee ? undefined : nominee,
		}))

	const handleSubmit = async (e: Event) => {
		e.preventDefault()
		const ballot = votes()
		if (!ballot.length || saving()) return
		setSaving(true)
		setError(undefined)
		const result = await submitScoopiesBallot(
			ballot.map(({ name: _, ...vote }) => vote),
		)
		setSaving(false)
		if (!result.ok) {
			setError(result.error)
			return
		}
		// Track a Scoopies ballot being cast in Mixpanel (not who for, nor the reasons)
		track('scoopies_ballot_submitted', {
			nominated_category_count: ballot.length,
			explained_category_count: ballot.filter((v) => v.reason).length,
		})
		setSealed(ballot)
		window.scrollTo({ top: 0, behavior: 'smooth' })
	}

	return (
		<div class={styles.page}>
			<div class={styles.theatre}>
				<div class={styles.stageFrame}>
					<ScoopiesStage />
				</div>

				<header class={styles.intro}>
					<p class={styles.kicker}>The Scoop Bus Academy presents</p>
					<h1 class={styles.title}>The Scoopies {SCOOPIES_YEAR}</h1>
					<p class={styles.lede}>
						The most glamorous night in the Scoop Bus calendar. The red carpet
						is rolled out, the hi-vis is pressed, and the cinnamon buns are on
						standby. Nominate one Scooper for each award you like, make their
						case if you can, then seal your ballot. Every vote stays in its
						envelope until the night itself.
					</p>
					<Ornament />
				</header>

				<Show
					when={!sealed()}
					fallback={<SealedBallot votes={sealed() ?? []} />}
				>
					<form class={styles.ballot} onSubmit={handleSubmit}>
						<For each={SCOOPIE_CATEGORIES}>
							{(category, index) => (
								<CategoryCard
									category={category}
									number={index() + 1}
									nominees={nomineesFor(category)}
									loading={!!category.guests && guests.loading}
									picked={picks()[category.id]}
									reason={reasons()[category.id] ?? ''}
									onPick={(nominee) => pick(category.id, nominee)}
									onReason={(text) =>
										setReasons((all) => ({ ...all, [category.id]: text }))
									}
								/>
							)}
						</For>

						<footer class={styles.submit}>
							<Ornament />
							<p class={styles.progress}>
								{votes().length} of {SCOOPIE_CATEGORIES.length} awards voted
							</p>
							<Show when={error()}>
								<p class={styles.error}>{error()}</p>
							</Show>
							<button
								type="submit"
								class={styles.sealButton}
								disabled={!votes().length || saving()}
							>
								{saving() ? 'Sealing…' : 'Seal my ballot'}
							</button>
							<p class={styles.small}>
								Votes are secret. Nobody sees who you nominated, only the totals
								on the night.
							</p>
						</footer>
					</form>
				</Show>
			</div>

			<BackSignButton class={styles.backSign} />
		</div>
	)
}

function CategoryCard(props: {
	category: ScoopieCategory
	number: number
	nominees: Nominee[]
	/** The guests are still on their way. */
	loading: boolean
	picked: string | undefined
	reason: string
	onPick: (nominee: string) => void
	onReason: (text: string) => void
}) {
	const headingId = `scoopie-${props.category.id}`
	return (
		<section class={styles.card} aria-labelledby={headingId}>
			<div class={styles.cardHead}>
				<span class={styles.cardNumber}>
					Award No. {String(props.number).padStart(2, '0')}
				</span>
				<span class={styles.cardEmoji}>
					<Emoji emoji={props.category.emoji} />
				</span>
				<h2 id={headingId} class={styles.cardTitle}>
					{props.category.title}
				</h2>
				<p class={styles.blurb}>{props.category.blurb}</p>
			</div>

			<fieldset class={styles.nominees} aria-labelledby={headingId}>
				<Show when={props.loading}>
					<p class={styles.waiting}>Fetching the guest list…</p>
				</Show>
				<Show when={!props.loading && props.nominees.length === 0}>
					<p class={styles.waiting}>No nominees to be had right now.</p>
				</Show>
				<For each={props.nominees}>
					{(nominee) => (
						<button
							type="button"
							aria-pressed={props.picked === nominee.id}
							class={styles.nominee}
							onClick={() => props.onPick(nominee.id)}
						>
							<span class={styles.faceSpot}>
								<img
									src={nominee.face}
									alt=""
									class={styles.face}
									onLoad={(e) => {
										const img = e.currentTarget
										img.style.width = `${img.naturalWidth * FACE_SCALE}px`
										img.style.height = `${img.naturalHeight * FACE_SCALE}px`
									}}
								/>
							</span>
							<span class={styles.nomineeName}>{nominee.name}</span>
							<Show when={props.picked === nominee.id}>
								<span class={styles.pickStar}>
									<PixelStar scale={2} />
								</span>
							</Show>
						</button>
					)}
				</For>
			</fieldset>

			<Show when={props.category.reason && props.picked}>
				<label class={styles.reason}>
					<span class={styles.reasonLabel}>
						{props.category.reason?.label}{' '}
						<span class={styles.optional}>(optional)</span>
					</span>
					<textarea
						class={styles.textarea}
						rows={2}
						maxLength={MAX_SCOOPIE_REASON_LENGTH}
						placeholder={props.category.reason?.placeholder}
						value={props.reason}
						onInput={(e) => props.onReason(e.currentTarget.value)}
					/>
					<span class={styles.count}>
						{props.reason.length}/{MAX_SCOOPIE_REASON_LENGTH}
					</span>
				</label>
			</Show>
		</section>
	)
}

/** A row of little gold stars, between the sections. */
function Ornament() {
	return (
		<div class={styles.ornament} aria-hidden="true">
			<PixelStar scale={1} />
			<span class={styles.ornamentLine} />
			<PixelStar scale={2} />
			<span class={styles.ornamentLine} />
			<PixelStar scale={1} />
		</div>
	)
}

/** An envelope, `o` outline, `p` paper, `s` its folds' shade. */
function drawEnvelope(ctx: CanvasRenderingContext2D) {
	const W = 34
	const H = 24
	const rows: string[] = []
	for (let y = 0; y < H; y++) {
		let row = ''
		for (let x = 0; x < W; x++) {
			const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1
			// The flap, down to a point in the middle, and the folds up from
			// the bottom corners.
			const flap = y === Math.round((Math.min(x, W - 1 - x) * 13) / 16)
			const fold = H - 1 - y === Math.round((Math.min(x, W - 1 - x) * 9) / 16)
			row += edge ? 'o' : flap ? 'o' : fold ? 's' : 'p'
		}
		rows.push(row)
	}
	drawSprite(ctx, rows, { o: '#5a3a14', p: '#f6ecd2', s: '#d8c49a' }, 0, 0)
	// The wax seal, with the Scoopie's S pressed in it.
	const SEAL = [
		'..rrrrr..',
		'.rRRrrrr.',
		'rRrSSSrrd',
		'rRrSrrrrd',
		'rrrSSSrrd',
		'rrrrrSrrd',
		'.rrSSSrd.',
		'..rddddd.',
	]
	drawSprite(
		ctx,
		SEAL,
		{ r: '#b0182c', R: '#e04858', d: '#6e0a1e', S: '#f2c230' },
		Math.floor(W / 2) - 4,
		10,
	)
}

function SealedBallot(props: { votes: CastVote[] }) {
	const confetti = Array.from({ length: 36 }, (_, i) => ({
		left: `${(i * 37) % 100}%`,
		delay: `${((i * 13) % 20) / 10}s`,
		duration: `${2.6 + ((i * 7) % 10) / 5}s`,
		colour: ['#fff1a0', '#f2c230', '#b07a12', '#ffffff', '#e04858'][i % 5],
	}))
	return (
		<div class={styles.sealed}>
			<div class={styles.confetti} aria-hidden="true">
				<For each={confetti}>
					{(bit) => (
						<span
							class={styles.confettiBit}
							style={{
								left: bit.left,
								background: bit.colour,
								'animation-delay': bit.delay,
								'animation-duration': bit.duration,
							}}
						/>
					)}
				</For>
			</div>
			<canvas
				ref={(canvas) => {
					canvas.width = 34
					canvas.height = 24
					const ctx = canvas.getContext('2d')
					if (ctx) drawEnvelope(ctx)
				}}
				class={styles.envelope}
				role="img"
				aria-label="Your ballot, sealed with wax"
			/>
			<h2 class={styles.sealedTitle}>Your ballot is sealed</h2>
			<p class={styles.lede}>
				Thank you for voting. The envelopes stay shut until the night of the
				Scoopies. Polish your shoes and practise your gracious-loser face.
			</p>
			<ul class={styles.yourVotes}>
				<For each={props.votes}>
					{(vote) => {
						const category = SCOOPIE_CATEGORIES.find(
							(c) => c.id === vote.category,
						)
						return (
							<li class={styles.yourVote}>
								<Emoji emoji={category?.emoji} />
								<span class={styles.yourVoteAward}>{category?.title}</span>
								<span class={styles.yourVoteName}>{vote.name}</span>
							</li>
						)
					}}
				</For>
			</ul>
		</div>
	)
}

const gold = '#f2c230'
const darkGold = '#8a6420'

const styles = {
	page: css({
		width: 'calc(100% - 1rem)',
		maxWidth: '860px',
		margin: '1rem auto',
		display: 'flex',
		flexDirection: 'column',
		gap: '2rem',
	}),
	theatre: css({
		position: 'relative',
		background:
			'radial-gradient(ellipse at 50% 0%, #4a1030 0%, #2a0a1c 45%, #12040b 100%)',
		border: `4px double ${gold}`,
		cornerShape: 'notch',
		borderRadius: '10px',
		boxShadow: '0 0 0 3px #12040b, 0 12px 40px rgba(0, 0, 0, 0.5)',
		color: '#f6ecd2',
		padding: '0 0 2rem',
		overflow: 'hidden',
	}),
	stageFrame: css({
		borderBottom: `3px solid ${darkGold}`,
		background: '#0c0512',
	}),
	intro: css({
		padding: '1.5rem 1.25rem 0',
		textAlign: 'center',
	}),
	kicker: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.1rem',
		letterSpacing: '0.12em',
		md: { fontSize: '1.2rem', letterSpacing: '0.2em' },
		textTransform: 'uppercase',
		color: '#d9a93a',
		margin: 0,
	}),
	title: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '3.6rem',
		lineHeight: 1,
		margin: '0.25rem 0 0.75rem',
		...GOLD_TEXT,
		filter: 'drop-shadow(0 3px 0 #3a1400)',
		md: { fontSize: '4.6rem' },
	}),
	lede: css({
		maxWidth: '600px',
		margin: '0 auto',
		fontStyle: 'italic',
		lineHeight: 1.55,
		color: '#eadcbc',
	}),
	ornament: css({
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		gap: '0.5rem',
		margin: '1.5rem auto',
		maxWidth: '360px',
	}),
	ornamentLine: css({
		flex: 1,
		height: '2px',
		background: `linear-gradient(90deg, transparent, ${gold}, transparent)`,
	}),
	ballot: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '1.25rem',
		padding: '0 1rem',
		md: { padding: '0 1.75rem' },
	}),
	card: css({
		position: 'relative',
		background: 'linear-gradient(180deg, #2e0e1e 0%, #1d0612 100%)',
		border: `2px solid ${darkGold}`,
		outline: '1px solid #4a1030',
		outlineOffset: '3px',
		cornerShape: 'notch',
		borderRadius: '8px',
		padding: '1.25rem 1rem 1rem',
		md: { padding: '1.5rem 1.5rem 1.25rem' },
	}),
	cardHead: css({
		textAlign: 'center',
		marginBottom: '1rem',
	}),
	cardNumber: css({
		display: 'block',
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1rem',
		letterSpacing: '0.25em',
		textTransform: 'uppercase',
		color: '#b08a3a',
	}),
	cardEmoji: css({
		display: 'inline-block',
		fontSize: '2rem',
		margin: '0.25rem 0',
	}),
	cardTitle: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2rem',
		lineHeight: 1.05,
		fontWeight: 'normal',
		margin: '0 0 0.35rem',
		...GOLD_TEXT,
		md: { fontSize: '2.4rem' },
	}),
	blurb: css({
		margin: '0 auto',
		maxWidth: '520px',
		fontStyle: 'italic',
		fontSize: '0.95rem',
		color: '#d8c8a8',
	}),
	nominees: css({
		border: 'none',
		margin: 0,
		padding: 0,
		minWidth: 0,
		display: 'grid',
		gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
		gap: '0.5rem',
	}),
	waiting: css({
		gridColumn: '1 / -1',
		margin: 0,
		textAlign: 'center',
		fontStyle: 'italic',
		color: '#a8957a',
	}),
	nominee: css({
		position: 'relative',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		justifyContent: 'flex-end',
		gap: '0.35rem',
		padding: '0.6rem 0.25rem 0.45rem',
		background: 'rgba(255, 255, 255, 0.04)',
		border: '2px solid rgba(242, 194, 48, 0.25)',
		cornerShape: 'notch',
		borderRadius: '6px',
		color: '#f6ecd2',
		cursor: 'pointer',
		transition: 'background 0.15s, border-color 0.15s, transform 0.15s',
		_hover: {
			borderColor: gold,
			background: 'rgba(242, 194, 48, 0.1)',
			transform: 'translateY(-2px)',
		},
		// The picked one, which stays gold under the mouse too.
		'&[aria-pressed=true], &[aria-pressed=true]:hover': {
			background:
				'linear-gradient(180deg, #fff1a0 0%, #f2c230 60%, #c8901a 100%)',
			borderColor: '#fff1a0',
			color: '#2a1400',
			boxShadow: '0 0 14px rgba(242, 194, 48, 0.55)',
		},
		_focusVisible: { outline: `2px solid ${gold}`, outlineOffset: '2px' },
	}),
	faceSpot: css({
		height: '36px',
		display: 'flex',
		alignItems: 'flex-end',
		justifyContent: 'center',
	}),
	face: css({
		display: 'block',
		imageRendering: 'pixelated',
		// Until it's loaded and sized to whole pixels.
		height: '28px',
	}),
	nomineeName: css({
		fontSize: '0.8rem',
		fontWeight: 'bold',
		lineHeight: 1.1,
		textAlign: 'center',
	}),
	pickStar: css({
		position: 'absolute',
		top: '-9px',
		right: '-7px',
		animation: 'scoopiesPick 0.35s ease-out',
		'& svg': { display: 'block', filter: 'drop-shadow(0 1px 0 #3a1400)' },
	}),
	reason: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.3rem',
		marginTop: '1rem',
	}),
	reasonLabel: css({
		fontSize: '0.8rem',
		fontWeight: 'bold',
		textTransform: 'uppercase',
		letterSpacing: '0.08em',
		color: '#d9a93a',
	}),
	optional: css({
		fontWeight: 'normal',
		textTransform: 'none',
		letterSpacing: 0,
		color: '#a8957a',
	}),
	textarea: css({
		width: '100%',
		resize: 'vertical',
		background: 'rgba(0, 0, 0, 0.35)',
		border: `2px solid ${darkGold}`,
		cornerShape: 'notch',
		borderRadius: '4px',
		color: '#f6ecd2',
		fontSize: '1rem',
		fontFamily: 'inherit',
		padding: '0.5rem 0.75rem',
		outline: 'none',
		_focus: { borderColor: gold, background: 'rgba(0, 0, 0, 0.5)' },
		_placeholder: { color: '#8a7a60', fontStyle: 'italic' },
	}),
	count: css({
		alignSelf: 'flex-end',
		fontSize: '0.75rem',
		color: '#8a7a60',
	}),
	submit: css({
		textAlign: 'center',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.75rem',
	}),
	progress: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.5rem',
		margin: 0,
		color: '#d9a93a',
	}),
	sealButton: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2rem',
		letterSpacing: '0.08em',
		padding: '0.4rem 2.2rem 0.55rem',
		color: '#2a1400',
		background:
			'linear-gradient(180deg, #fff1a0 0%, #f2c230 55%, #b07a12 100%)',
		border: '3px solid #fff1a0',
		outline: `3px solid ${darkGold}`,
		cornerShape: 'notch',
		borderRadius: '8px',
		cursor: 'pointer',
		boxShadow: '0 6px 0 #5a3000, 0 0 24px rgba(242, 194, 48, 0.45)',
		transition: 'transform 0.1s, box-shadow 0.1s',
		_hover: { transform: 'translateY(-2px)' },
		_active: { transform: 'translateY(4px)', boxShadow: '0 2px 0 #5a3000' },
		_disabled: {
			opacity: 0.45,
			cursor: 'not-allowed',
			transform: 'none',
			boxShadow: 'none',
		},
	}),
	small: css({
		fontSize: '0.8rem',
		color: '#a8957a',
		margin: 0,
	}),
	error: css({
		color: '#ff8a8a',
		fontWeight: 'bold',
		margin: 0,
	}),
	sealed: css({
		position: 'relative',
		textAlign: 'center',
		padding: '1rem 1.25rem 0',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '1rem',
	}),
	confetti: css({
		position: 'absolute',
		inset: '-2rem 0 0',
		pointerEvents: 'none',
		overflow: 'hidden',
	}),
	confettiBit: css({
		position: 'absolute',
		top: '-5%',
		width: '6px',
		height: '6px',
		animationName: 'scoopiesConfetti',
		animationTimingFunction: 'linear',
		animationIterationCount: 3,
		animationFillMode: 'both',
		_motionReduce: { display: 'none' },
	}),
	envelope: css({
		width: '204px',
		height: '144px',
		imageRendering: 'pixelated',
		animation: 'scoopiesSealIn 0.7s ease-out both',
		filter: 'drop-shadow(0 6px 0 rgba(0, 0, 0, 0.4))',
	}),
	sealedTitle: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2.8rem',
		fontWeight: 'normal',
		lineHeight: 1,
		margin: 0,
		...GOLD_TEXT,
	}),
	yourVotes: css({
		listStyle: 'none',
		padding: 0,
		margin: '0.5rem 0 0',
		width: '100%',
		maxWidth: '520px',
		display: 'flex',
		flexDirection: 'column',
		gap: '0.4rem',
	}),
	yourVote: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.6rem',
		padding: '0.4rem 0.75rem',
		background: 'rgba(255, 255, 255, 0.04)',
		border: '1px solid rgba(242, 194, 48, 0.25)',
		cornerShape: 'notch',
		borderRadius: '4px',
		textAlign: 'left',
	}),
	yourVoteAward: css({
		flex: 1,
		fontSize: '0.9rem',
		color: '#d8c8a8',
	}),
	yourVoteName: css({
		fontWeight: 'bold',
		color: gold,
	}),
	backSign: css({
		margin: '0 auto',
		display: 'block',
	}),
}
