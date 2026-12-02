import { BackSignButton } from '@/components/BackSignButton'
import { Emoji, EmojiString } from '@/components/ui/Emoji'
import {
	NewEventsSection,
	NewRolesSection,
} from '@/components/wrapped/WrappedLists'
import {
	type ShareTarget,
	WrappedShareSheet,
} from '@/components/wrapped/WrappedShare'
import {
	MemberSpotlight,
	RunnerArtwork,
	WrappedCard,
	buildWrappedSlides,
} from '@/components/wrapped/WrappedSlides'
import { getMemberRoute } from '@/utils/memberRoute'
import { computeWrappedStats } from '@/utils/wrapped'
import { formatDateShort, formatDuration } from '@/utils/wrappedFormat'
import {
	PREVIEW_HASH,
	getAvailableYears,
	getLatestAvailableYear,
	isPreviewHash,
	parseWrappedYear,
} from '@/utils/wrappedYears'
import { A, useLocation, useNavigate, useParams } from '@solidjs/router'
import { css } from '@style/css'
import {
	For,
	Match,
	Show,
	Switch,
	createEffect,
	createMemo,
	createResource,
	createSignal,
} from 'solid-js'
import { DirtBlock } from '../components/ui/DirtBlock'
import { FieldBlock } from '../components/ui/FieldBlock'
import {
	type GuestItem,
	type GuestResultItem,
	type LargestClubSnapshot,
	type RaceItem,
	type RunResultItem,
	type Runner,
	type VolunteerItem,
	fetchAllLargestClubs,
} from '../utils/api'

/** The league table can be unavailable without the rest of Wrapped suffering. */
export async function fetchClubSnapshots(): Promise<LargestClubSnapshot[]> {
	try {
		return await fetchAllLargestClubs()
	} catch {
		return []
	}
}

export interface WrappedPageProps {
	results: RunResultItem[]
	runners: Runner[]
	volunteers: VolunteerItem[]
	races: RaceItem[]
	guests: GuestItem[]
	guestResults: GuestResultItem[]
}

export function WrappedPage(props: WrappedPageProps) {
	const params = useParams<{ year: string }>()
	const navigate = useNavigate()
	const location = useLocation()

	const [clubSnapshots] = createResource(fetchClubSnapshots)

	const preview = createMemo(() => isPreviewHash(location.hash))
	/** Kept on year links and redirects so navigation stays in preview mode. */
	const previewSuffix = createMemo(() => (preview() ? PREVIEW_HASH : ''))

	const parsedYear = createMemo(() => parseWrappedYear(params.year, preview()))

	// If no valid year, redirect to latest
	createMemo(() => {
		if (params.year && !parsedYear()) {
			navigate(
				`/wrapped/${getLatestAvailableYear(preview())}${previewSuffix()}`,
				{ replace: true },
			)
		}
	})

	const year = createMemo(
		() => parsedYear() ?? getLatestAvailableYear(preview()),
	)

	const stats = createMemo(() =>
		computeWrappedStats({
			year: year(),
			results: props.results,
			runners: props.runners,
			volunteers: props.volunteers,
			races: props.races,
			guests: props.guests,
			guestResults: props.guestResults,
			clubSnapshots: clubSnapshots() ?? [],
		}),
	)

	const slides = createMemo(() => buildWrappedSlides(stats(), year()))
	const availableYears = createMemo(() => getAvailableYears(preview()))

	// Each card's `#id` is its slide's, so a link lands on it — as does closing
	// the story partway, which says which slide in the navigation's state rather
	// than the URL. The cards only exist once the results have loaded, which is
	// after the router's own scroll to the hash has come and gone.
	let scrolledTo: string | undefined
	createEffect(() => {
		const fromStory = (location.state as { wrappedSlide?: string } | null)
			?.wrappedSlide
		const fromHash =
			location.hash && !preview()
				? decodeURIComponent(location.hash.slice(1))
				: undefined
		const id = fromStory ?? fromHash
		if (!id || id === scrolledTo) return
		if (!slides().some((slide) => slide.id === id)) return
		scrolledTo = id
		requestAnimationFrame(() =>
			document.getElementById(id)?.scrollIntoView({ block: 'center' }),
		)
	})

	/** The year's numbers, while their share sheet is open. */
	const [shareTarget, setShareTarget] = createSignal<ShareTarget>()
	const openShare = () =>
		setShareTarget({
			kind: 'summary',
			stats: stats(),
			year: year(),
			preview: preview(),
		})

	return (
		<div class={pageStyles.page}>
			{/* Year selector */}
			<div class={pageStyles.yearNav}>
				<For each={availableYears()}>
					{(y) => (
						<A
							href={`/wrapped/${y}${previewSuffix()}`}
							class={y === year() ? pageStyles.yearActive : pageStyles.yearLink}
						>
							{y}
						</A>
					)}
				</For>
			</div>

			{/* A year still in progress shouldn't be mistaken for a finished one. */}
			<Show when={preview() && year() === new Date().getFullYear()}>
				<div class={pageStyles.previewNote}>
					<EmojiString
						text={`👀 Preview — ${year()} isn't over yet, so these numbers are still climbing`}
					/>
				</div>
			</Show>

			<FieldBlock
				title={`Scoop Bus Wrapped ${year()}`}
				signType="wooden"
				// The sign stands up out of the block, so clear it of the years.
				class={pageStyles.field}
			>
				<Show
					when={stats().hasData}
					fallback={
						<div class={pageStyles.noData}>
							<p>No data available for {year()}</p>
							<p style={{ 'font-size': '0.9rem', opacity: '0.7' }}>
								The club might not have been active this year, or we don't have
								records going back this far.
							</p>
						</div>
					}
				>
					<div class={pageStyles.actions}>
						<Show when={slides().length > 0}>
							<A
								href={`/wrapped/${year()}/explore${previewSuffix()}`}
								class={pageStyles.exploreLink}
							>
								<Emoji emoji="▶" animation="none" class={pageStyles.light} />{' '}
								Play {year()} as a story
							</A>
						</Show>
						<button
							type="button"
							class={pageStyles.exploreLink}
							onClick={openShare}
						>
							<Emoji emoji="🎁" animation="none" /> Share {year()}
						</button>
					</div>

					<div class={pageStyles.cardsGrid}>
						<For each={slides()}>
							{(slide) => (
								<div id={slide.id} class={pageStyles.anchor}>
									<Switch>
										<Match when={slide.kind === 'spotlight' ? slide : null}>
											{(spotlightSlide) => (
												<MemberSpotlight block={spotlightSlide().spotlight} />
											)}
										</Match>
										<Match when={slide.kind === 'card' ? slide : null}>
											{(cardSlide) => (
												<WrappedCard
													emoji={cardSlide().emoji}
													color={cardSlide().color}
												>
													{cardSlide().body()}
												</WrappedCard>
											)}
										</Match>
									</Switch>
								</div>
							)}
						</For>
					</div>

					<Show when={stats().newRoleTries.length > 0}>
						<NewRolesSection tries={stats().newRoleTries} />
					</Show>
					<Show when={stats().newEventsList.length > 0}>
						<NewEventsSection events={stats().newEventsList} />
					</Show>
				</Show>
			</FieldBlock>

			{/* Member summaries */}
			<Show when={stats().hasData && stats().memberStats.length > 0}>
				<DirtBlock title="Member Highlights">
					<div class={pageStyles.memberGrid}>
						<For each={stats().memberStats}>
							{(m) => {
								const route = getMemberRoute(m.parkrunId, m.name)
								return (
									<div class={pageStyles.memberCard}>
										<RunnerArtwork parkrunId={m.parkrunId} />
										<Show when={route} fallback={<strong>{m.name}</strong>}>
											{(href) => (
												<A href={href()} class={pageStyles.memberLink}>
													<strong>{m.name}</strong>
												</A>
											)}
										</Show>
										<div class={pageStyles.memberStatsRow}>
											<Show when={m.runs > 0}>
												<span>
													<Emoji emoji="🏃" animation="none" /> {m.runs} runs
												</span>
											</Show>
											<Show when={m.events > 0}>
												<span>
													<Emoji emoji="📍" animation="none" /> {m.events}{' '}
													events
												</span>
											</Show>
											<Show when={m.newEvents > 0}>
												<span>
													<Emoji emoji="✨" animation="none" /> {m.newEvents}{' '}
													new
												</span>
											</Show>
											<Show when={m.volunteered > 0}>
												<span>
													<Emoji emoji="🦺🟡" animation="none" />{' '}
													{m.volunteered} vol.
												</span>
											</Show>
											<Show when={m.roles > 0}>
												<span>
													<Emoji emoji="🧰" animation="none" /> {m.roles} roles
												</span>
											</Show>
											<Show when={m.pbImprovement > 0}>
												<span>
													<Emoji emoji="⚡" animation="none" /> PB −
													{formatDuration(m.pbImprovement)}
												</span>
											</Show>
										</div>
									</div>
								)
							}}
						</For>
					</div>
				</DirtBlock>
			</Show>

			<BackSignButton />

			<Show when={shareTarget()} keyed>
				{(target) => (
					<WrappedShareSheet
						target={target}
						onClose={() => setShareTarget(undefined)}
					/>
				)}
			</Show>
		</div>
	)
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const YEAR_BUTTON = {
	padding: '0.2rem 0.6rem',
	border: '2px solid #1a1014',
	borderRadius: '4px',
	cornerShape: 'notch',
	boxShadow: '0 2px 0 #1a1014',
	textDecoration: 'none',
	fontSize: '0.85rem',
	transition: 'translate 60ms ease-out, box-shadow 60ms ease-out',
	_motionReduce: { transition: 'none' },
} as const

/** Pushed down the depth of its shadow, with the top edge in shade. */
const PRESSED = {
	translate: '0 2px',
	boxShadow: 'inset 0 2px 0 rgba(0,0,0,0.25)',
} as const

const pageStyles = {
	page: css({
		width: 'calc(100% - 2rem)',
		maxWidth: '900px',
		margin: '1rem auto',
		display: 'flex',
		flexDirection: 'column',
		gap: '2rem',
	}),
	yearNav: css({
		display: 'flex',
		flexWrap: 'wrap',
		justifyContent: 'center',
		gap: '0.4rem',
	}),
	yearLink: css({
		...YEAR_BUTTON,
		background: '#fffdf7',
		color: 'inherit',
		'&:hover': {
			background: '#f9cf43',
		},
		// Pressed: down onto its shadow, as the chosen year sits.
		'&:active': PRESSED,
	}),
	/** The year being shown: pressed in and held there. */
	yearActive: css({
		...YEAR_BUTTON,
		...PRESSED,
		background: 'var(--green-brand)',
		color: 'var(--color-white)',
		fontWeight: 'bold',
	}),
	field: css({
		// The wooden sign reaches 2.8rem above the block; the page's gap is 2rem.
		marginTop: '1.75rem',
	}),
	/** A card's `#id` target, kept clear of the top of the screen. */
	anchor: css({
		scrollMarginTop: '1rem',
	}),
	noData: css({
		textAlign: 'center',
		padding: '2rem',
	}),
	previewNote: css({
		textAlign: 'center',
		fontSize: '0.85rem',
		padding: '0.4rem 0.8rem',
		marginTop: '-1.4rem',
		background: '#fffdf7',
		border: '2px solid #1a1014',
		borderRadius: '4px',
		cornerShape: 'notch',
		alignSelf: 'center',
	}),
	/** Playing the year as a story, and sharing it, side by side. */
	actions: css({
		display: 'flex',
		flexWrap: 'wrap',
		justifyContent: 'center',
		gap: '0.5rem',
		marginBottom: '1rem',
	}),
	/** The play arrow's art is drawn in black, for the black button: turned white. */
	light: css({
		filter: 'invert(1)',
	}),
	exploreLink: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.4rem',
		width: 'fit-content',
		border: 'none',
		cursor: 'pointer',
		padding: '0.4rem 0.9rem',
		borderRadius: '4px',
		cornerShape: 'notch',
		background: 'var(--color-black)',
		color: 'var(--color-white)',
		textDecoration: 'none',
		fontWeight: 'bold',
		fontSize: '0.9rem',
	}),
	cardsGrid: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.75rem',
	}),
	memberGrid: css({
		display: 'grid',
		gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
		gap: '0.75rem',
	}),
	memberCard: css({
		background: '#fffdf7',
		border: '2px solid #1a1014',
		borderRadius: '4px',
		cornerShape: 'notch',
		boxShadow: '0 3px 0 #1a1014',
		padding: '0.75rem',
		textAlign: 'center',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.25rem',
	}),
	memberLink: css({
		color: 'inherit',
		textDecoration: 'underline',
	}),
	memberStatsRow: css({
		display: 'flex',
		flexWrap: 'wrap',
		justifyContent: 'center',
		gap: '0.4rem',
		fontSize: '0.8rem',
		opacity: 0.85,
	}),
}
