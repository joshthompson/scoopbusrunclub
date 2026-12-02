import twinkle from '@/assets/wrapped/twinkle.png'
import { CharacterImage } from '@/components/CharacterImage'
import { Emoji, EmojiString } from '@/components/ui/Emoji'
import { SnowShelf } from '@/components/ui/SnowShelf'
import {
	MILESTONE_GRADIENTS,
	isBalloonMilestone,
	milestoneColor,
} from '@/data/balloons'
import { type RunnerData, runners as runnerSignals } from '@/data/runners'
import { getWrappedAwards } from '@/data/wrappedAwards'
import type { RunResultItem } from '@/utils/api'
import { getMemberRoute } from '@/utils/memberRoute'
import type { WrappedStats } from '@/utils/wrapped'
import {
	formatDateDisplay,
	formatDateShort,
	formatDuration,
	formatLongDuration,
	joinNames,
	ordinalSuffix,
	summariseList,
	timesLabel,
} from '@/utils/wrappedFormat'
import { CLUB_MEMBERS } from '@shared/members'
import { A } from '@solidjs/router'
import { css, cx } from '@style/css'
import { For, type JSX, Show } from 'solid-js'
import type { ClubRace } from './ClubRaceChart'
import { RunnerPose, drawnFacing, hasPose } from './RunnerPose'
import type { FinaleRider, WrappedFinaleData } from './WrappedFinale'
import { papered } from './wrappingPaper'

/**
 * Wrapped's content, defined once as an ordered list of slides. The scrolling
 * `/wrapped/:year` page renders them as a column of cards; the stories-style
 * `/wrapped/:year/explore` view renders them one at a time on a bright
 * gradient. Both read from here so the two can't drift apart.
 */

// ---------------------------------------------------------------------------
// Runner artwork lookups
// ---------------------------------------------------------------------------

/** parkrunId → the runner's key, for character artwork. */
const parkrunIdToKey = new Map<string, string>()
/** RunnerName key → the runner signal. */
const runnerKeyToRunner = new Map<string, () => RunnerData>()
/** Display name → the member, for the stats that only name them. */
const memberByName = new Map<string, { key: string; parkrunId?: string }>()
for (const [key, [runner]] of Object.entries(runnerSignals)) {
	const data = runner()
	if (data.id) parkrunIdToKey.set(data.id, key)
	runnerKeyToRunner.set(key, runner)
	memberByName.set(data.name, { key, parkrunId: data.id || undefined })
}

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------

/**
 * Each volunteer role's post, as the header pictures them (see
 * `determineRunnerState`). A role with no post of its own is marshalling.
 */
const ROLE_POSES: Record<string, RunnerPose> = {
	'Barcode Scanner': 'scanner',
	Timekeeper: 'scanner',
	'Token Sorter': 'scanner',
	'Token Distributor': 'scanner',
	'Token Distributor Assistant': 'scanner',
	'Results Processor': 'scanner',
	'Tail Walker': 'tailWalk',
	'Park Walker': 'tailWalk',
	Photographer: 'photographer',
	'Run Director': 'runDirector',
	'Number Checker': 'numberChecker',
}

export const rolePose = (role: string | undefined): RunnerPose =>
	(role && ROLE_POSES[role]) || 'marshal'

/**
 * Sitting, mostly, with about one in four stood resting and one in four doing
 * their dance from the run game, to mix up a row of them. Picked from who
 * they are and which slide, so it's the same every time the slide's shown,
 * and not the same people every slide.
 */
function mixedPose(name: string, slide: string): RunnerPose {
	let hash = 0
	for (const c of `${slide}:${name}`) hash = (hash * 31 + c.charCodeAt(0)) | 0
	const pick = Math.abs(hash) % 4
	return pick === 0 ? 'rest' : pick === 1 ? 'dance' : 'sit'
}

/** Members named by the stats, as spotlight members in `pose`. */
function membersNamed(
	names: string[],
	pose: (name: string, parkrunId?: string) => RunnerPose,
	caption?: (name: string) => string | undefined,
): SpotlightMember[] {
	return names.map((name) => {
		const member = memberByName.get(name)
		return {
			name,
			parkrunId: member?.parkrunId,
			runnerKey: member?.key,
			pose: pose(name, member?.parkrunId),
			caption: caption?.(name),
		}
	})
}

/**
 * The year's five most-volunteered members in a row, all in their volunteer
 * poses: the most in the middle as Run Director, the next two stood at the
 * post they kept most either side of them, the two after sat in their tail
 * walker's vests at the ends. The left pair face left and the right pair right.
 */
function volunteerLineup(
	top: { parkrunId: string; name: string; count: number }[],
	mainRoles: Record<string, string>,
): SpotlightMember[] | undefined {
	if (top.length === 0) return undefined
	/** At their post, stood: a tail walker's walks, so they marshal instead. */
	const stood = (parkrunId: string): RunnerPose => {
		const pose = rolePose(mainRoles[parkrunId])
		return pose === 'tailWalk' ? 'marshal' : pose
	}
	// Rank (0 the most) for each place, left to right.
	const places: {
		rank: number
		pose: (parkrunId: string) => RunnerPose
		facing: Facing
	}[] = [
		{ rank: 3, pose: () => 'tailSit', facing: 'left' },
		{ rank: 1, pose: stood, facing: 'left' },
		{ rank: 0, pose: () => 'runDirector', facing: 'right' },
		{ rank: 2, pose: stood, facing: 'right' },
		{ rank: 4, pose: () => 'tailSit', facing: 'right' },
	]
	return places.flatMap(({ rank, pose, facing }) => {
		const member = top[rank]
		if (!member) return []
		const known = memberByName.get(member.name)
		return [
			{
				name: member.name,
				parkrunId: member.parkrunId,
				runnerKey: known?.key,
				pose: pose(member.parkrunId),
				facing,
				caption: `${member.count} times`,
			},
		]
	})
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SpotlightMember {
	name: string
	/** Absent for members with no parkrun id of their own, like Link. */
	parkrunId?: string
	/** Preferred over `parkrunId` for artwork when present. */
	runnerKey?: string
	caption?: string
	/** How they're pictured: sitting, unless said otherwise. */
	pose?: RunnerPose
	/** Which way they look: left, as all the art is drawn, unless said otherwise. */
	facing?: Facing
}

/** Which way a member's pictured facing. */
export type Facing = 'left' | 'right'

export interface SpotlightBlock {
	title: string
	subtitle: string
	/** Its wrapping paper's colour on the scrolling page. */
	theme: SpotlightTheme
	members: SpotlightMember[]
}

/**
 * A slide before its backdrop is assigned. Split out from `WrappedSlide` so the
 * builder can push slides without knowing their gradient yet — `Omit` over a
 * union would collapse it to the keys both members share.
 */
type SlideContent =
	| {
			kind: 'card'
			id: string
			emoji: string
			/** Its band of wrapping paper on the scrolling page. */
			color: string
			body: () => JSX.Element
			/**
			 * A run total to fly as balloons instead of the emoji, for the slides
			 * where the number is the whole point. Only totals we have artwork for
			 * get here — see `isBalloonMilestone`. Who reached it is named by the
			 * members in the slide's own body.
			 */
			balloons?: number
			/**
			 * Who the slide is about, shown with their artwork in the stories view.
			 * The scrolling page is a column of one-line cards, so there they stay
			 * named in the sentence instead — which is what `body` says and
			 * {@link storyBody} leaves out.
			 */
			members?: SpotlightMember[]
			/** Used in place of `body` on the slides that show their members. */
			storyBody?: () => JSX.Element
			/**
			 * A morning to replay behind the words in the stories view: the club
			 * running round that course that day, if we have its map.
			 */
			course?: { event: string; date: string; results: RunResultItem[] }
			/**
			 * Its members stood in one row, in their order, in place of its emoji
			 * in the stories view.
			 */
			lineup?: boolean
			/** Our club against a rival through the year, drawn in place of its emoji. */
			clubRace?: ClubRace
			/**
			 * Its emoji is a flag, flown from a pole in the stories view, planted
			 * among its members.
			 */
			flagPole?: boolean
			/** The year's totals, under the bus with everyone on it: the last slide. */
			finale?: WrappedFinaleData
			/**
			 * A backdrop of this slide's own, for the ones whose subject has a
			 * colour. Everything else takes its turn from {@link SLIDE_GRADIENTS}.
			 */
			gradient?: string
	  }
	| {
			kind: 'spotlight'
			id: string
			spotlight: SpotlightBlock
	  }

/** Bright backdrop in the stories view, assigned by slide position. */
export type WrappedSlide = SlideContent & { gradient: string }

// ---------------------------------------------------------------------------
// Gradients
// ---------------------------------------------------------------------------

/**
 * Cycled by slide position rather than picked per stat, so neighbouring slides
 * always differ and the run of them reads as one set. Every stop is saturated
 * enough to carry white text.
 */
const SLIDE_GRADIENTS = [
	'linear-gradient(160deg, #F5576C, #C2185B)',
	'linear-gradient(160deg, #2E7BF6, #00BCD4)',
	'linear-gradient(160deg, #17A673, #0E9488)',
	'linear-gradient(160deg, #F0578A, #E8871E)',
	'linear-gradient(160deg, #7B2FF7, #C31FB4)',
	'linear-gradient(160deg, #E8871E, #D4A017)',
	'linear-gradient(160deg, #5A67D8, #6B46C1)',
	'linear-gradient(160deg, #0891B2, #16A34A)',
	'linear-gradient(160deg, #E0245E, #3B4FDB)',
	'linear-gradient(160deg, #D97706, #0E9488)',
]

/** A night sky, for the club league's race, so both lines read on it. */
const CLUB_RACE_GRADIENT = 'linear-gradient(160deg, #1e1b4b, #3b0764)'

/** Sunrise to dusk, for the last slide: the brightest of the lot. */
const FINALE_GRADIENT =
	'linear-gradient(160deg, #F59E0B 0%, #EC4899 50%, #7C3AED 100%)'

/** Gold, for the hand-picked awards, so they read as a set of their own. */
const AWARD_GRADIENT = 'linear-gradient(160deg, #D4A017, #B45309)'

// ---------------------------------------------------------------------------
// Shared card + spotlight rendering
// ---------------------------------------------------------------------------

export function WrappedCard(props: {
	emoji: string
	children: JSX.Element
	color?: string
}) {
	return (
		<div class={cardStyles.card}>
			{/* A band of wrapping paper down its side, in the card's colour. */}
			<span
				class={cardStyles.band}
				style={{ background: papered(props.color ?? 'var(--green-brand)') }}
				aria-hidden="true"
			/>
			<span class={cardStyles.emoji}>
				<Emoji emoji={props.emoji} animation="none" />
			</span>
			<div class={cardStyles.content}>{props.children}</div>
		</div>
	)
}

/** How wide a card's band of paper is. */
const BAND_WIDTH = '22px'

/** The dark of the pixel art's outlines, for borders and shadows. */
const OUTLINE = '#1a1014'
const GOLD = '#f9cf43'
const GOLD_SHADE = '#e09a18'

const cardStyles = {
	card: css({
		position: 'relative',
		// Solid, so the field's grass doesn't show through the words.
		background: '#fffdf7',
		border: `2px solid ${OUTLINE}`,
		borderRadius: '4px',
		cornerShape: 'notch',
		boxShadow: `0 3px 0 ${OUTLINE}`,
		overflow: 'hidden',
		padding: `1rem 1.2rem 1rem calc(${BAND_WIDTH} + 1rem)`,
		display: 'flex',
		alignItems: 'flex-start',
		gap: '0.75rem',
	}),
	band: css({
		position: 'absolute',
		top: 0,
		bottom: 0,
		left: 0,
		width: BAND_WIDTH,
		borderRight: `2px solid ${OUTLINE}`,
		// A lit edge and a shaded one, like the banner's ribbon.
		boxShadow:
			'inset 3px 0 0 rgba(255,255,255,0.35), inset -3px 0 0 rgba(0,0,0,0.2)',
	}),
	emoji: css({
		fontSize: '2rem',
		lineHeight: 1,
		flexShrink: 0,
	}),
	content: css({
		flex: 1,
		'& strong': {
			fontSize: '1.1rem',
		},
	}),
}

/**
 * A member's sitting sprite, resolved by runner key when given (some members
 * have no parkrun id of their own) and by parkrunId otherwise.
 */
export function RunnerArtwork(props: {
	parkrunId?: string
	runnerKey?: string
	pose?: RunnerPose
}) {
	const key = () => props.runnerKey ?? parkrunIdToKey.get(props.parkrunId ?? '')
	const runner = () => {
		const k = key()
		return k ? runnerKeyToRunner.get(k) : undefined
	}
	return (
		<Show when={runner()}>
			{(sig) => (
				<Show
					when={props.pose && props.pose !== 'sit' && key()}
					fallback={<CharacterImage runner={sig()()} pose="sitting" />}
				>
					{(k) => (
						<RunnerPose
							runnerKey={k()}
							runner={sig()()}
							pose={props.pose ?? 'sit'}
						/>
					)}
				</Show>
			)}
		</Show>
	)
}

/**
 * The members of a spotlight block with their artwork. Used by both views.
 *
 * `compact` tightens the gaps for the stories view, which has a phone's width
 * to work with and a whole founding year to fit into it.
 */
export function SpotlightMembers(props: {
	members: SpotlightMember[]
	compact?: boolean
	/** One row, in their order, however narrow: see `lineup` on a slide. */
	lineup?: boolean
}) {
	// Anyone stood up reaches higher than a sitter's head, a dancer's arms
	// higher still, so a row with them in needs the room above it.
	const standing = () => props.members.some((m) => m.pose && m.pose !== 'sit')
	return (
		<div
			class={cx(
				props.compact ? spotlightStyles.gridCompact : spotlightStyles.grid,
				standing() && spotlightStyles.gridStanding,
				props.lineup && spotlightStyles.lineup,
			)}
		>
			<For each={props.members}>
				{(member) => {
					// Falls back to the name, which covers members without an id.
					const route = getMemberRoute(member.parkrunId, member.name)
					return (
						<div
							class={cx(
								spotlightStyles.member,
								// Turned round to face the way asked, if it's drawn the other way:
								// the picture, not the name.
								member.facing &&
									member.facing !== drawnFacing(member.pose ?? 'sit') &&
									spotlightStyles.flipped,
							)}
						>
							<RunnerArtwork
								parkrunId={member.parkrunId}
								runnerKey={member.runnerKey}
								pose={member.pose}
							/>
							<Show when={route} fallback={<strong>{member.name}</strong>}>
								{(href) => (
									<A href={href()} class={spotlightStyles.link}>
										<strong>{member.name}</strong>
									</A>
								)}
							</Show>
							<Show when={member.caption}>
								{(caption) => (
									<div class={spotlightStyles.caption}>{caption()}</div>
								)}
							</Show>
						</div>
					)
				}}
			</For>
		</div>
	)
}

/** A spotlight's paper on the scrolling page: as bold as the Wrapped banner's. */
export type SpotlightTheme = 'green' | 'red' | 'gold'

const SPOTLIGHT_PAPER: Record<SpotlightTheme, string> = {
	green: 'linear-gradient(135deg, #15803d 0%, #0d9488 100%)',
	red: 'linear-gradient(135deg, #be123c 0%, #a21caf 100%)',
	gold: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)',
}

/** Background glints, as percentages of the block, each in its own time. */
const SPOTLIGHT_TWINKLES = [
	{ x: 6, y: 12, delay: 0 },
	{ x: 90, y: 8, delay: 1100 },
	{ x: 84, y: 46, delay: 600 },
	{ x: 10, y: 70, delay: 1700 },
	{ x: 93, y: 88, delay: 300 },
]

/**
 * Who joined, debuted or took charge, on the scrolling page: wrapped like the
 * Wrapped banner, in paper with a ribbon round it and a few glints.
 */
export function MemberSpotlight(props: { block: SpotlightBlock }) {
	return (
		<div
			class={spotlightStyles.block}
			style={{ background: papered(SPOTLIGHT_PAPER[props.block.theme]) }}
		>
			<SnowShelf class={spotlightStyles.snow} />
			<span class={spotlightStyles.ribbon} aria-hidden="true" />
			<For each={SPOTLIGHT_TWINKLES}>
				{(spot) => (
					<img
						src={twinkle}
						alt=""
						width={10}
						height={10}
						class={spotlightStyles.twinkle}
						style={{
							left: `${spot.x}%`,
							top: `${spot.y}%`,
							// Negative: already partway through its twinkle, not waiting full-size
							// for its turn to start.
							'animation-delay': `-${spot.delay}ms`,
						}}
					/>
				)}
			</For>
			<div class={spotlightStyles.title}>
				<EmojiString text={props.block.title} />
			</div>
			<div class={spotlightStyles.subtitle}>{props.block.subtitle}</div>
			<SpotlightMembers members={props.block.members} />
		</div>
	)
}

const spotlightStyles = {
	block: css({
		position: 'relative',
		// In from both sides past the ribbon, so the words clear it and stay
		// centred.
		padding: '1.25rem 2.75rem 1.5rem',
		textAlign: 'center',
		color: 'var(--color-white)',
		border: `2px solid ${OUTLINE}`,
		borderRadius: '4px',
		cornerShape: 'notch',
		boxShadow: `0 4px 0 ${OUTLINE}`,
		// Names and captions on the paper, picked out the way its title is.
		'& a, & strong': {
			color: 'inherit',
			textShadow: `1px 1px 0 ${OUTLINE}`,
		},
	}),
	snow: css({
		top: '-6px',
		zIndex: 3,
	}),
	/** The ribbon round the parcel, down its left side. */
	ribbon: css({
		position: 'absolute',
		top: 0,
		bottom: 0,
		left: '1rem',
		width: '14px',
		background: `linear-gradient(90deg, #fff3a8 0 3px, ${GOLD} 3px 10px, ${GOLD_SHADE} 10px)`,
		borderLeft: `2px solid ${OUTLINE}`,
		borderRight: `2px solid ${OUTLINE}`,
		pointerEvents: 'none',
	}),
	twinkle: css({
		position: 'absolute',
		imageRendering: 'pixelated',
		pointerEvents: 'none',
		animation: 'giftTwinkle 2.6s ease-in-out infinite',
		_motionReduce: { animation: 'none', opacity: 0.5 },
	}),
	title: css({
		position: 'relative',
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2rem',
		lineHeight: 1,
		marginBottom: '0.4rem',
		textShadow: `2px 2px 0 ${OUTLINE}`,
		textWrap: 'balance',
	}),
	subtitle: css({
		position: 'relative',
		fontSize: '0.95rem',
		fontWeight: 600,
		marginBottom: '0.75rem',
		textShadow: `1px 1px 0 ${OUTLINE}`,
		textWrap: 'balance',
	}),
	grid: css({
		display: 'flex',
		flexWrap: 'wrap',
		justifyContent: 'center',
		gap: '1rem',
		mt: '32px',
	}),
	gridCompact: css({
		display: 'flex',
		flexWrap: 'wrap',
		// Centred wrapping rather than fixed columns, so a slide with one member
		// centres them instead of stranding them in the first column, and cells
		// stay as wide as their sprite needs.
		justifyContent: 'center',
		columnGap: '0.75rem',
		// Wide enough to clear the sprite's negative top margin, which would
		// otherwise ride up over the names in the row above.
		rowGap: '2rem',
		width: '100%',
		mt: '32px',
		// Sprites stay at their natural size. Both shrinking the height and capping
		// the width break the artwork: CharacterImage positions the sprite and its
		// shadow with pixel margins tuned to a 100px character, so a smaller one
		// rides up over the text above it, and a width cap letterboxes the sprite
		// inside its box while the shadow stays put under nothing.
	}),
	/**
	 * A stood sprite reaches ~68px above its cell (the 100px box pulled up 35px,
	 * the sprite 103px tall standing on its 70px line); a dancer's arms ~83px.
	 */
	gridStanding: css({
		mt: '96px',
		// Clear of the captions in the row above, arms up and all.
		rowGap: '5.5rem',
	}),
	/**
	 * A row that doesn't wrap: closer together, names smaller, and the whole of
	 * it a little smaller on a phone, so five fit across.
	 */
	lineup: css({
		flexWrap: 'nowrap',
		columnGap: '0.25rem',
		'& strong': { fontSize: '0.85rem' },
		'@media (max-width: 440px)': { zoom: 0.8 },
	}),
	flipped: css({
		'& > :first-child': { scale: '-1 1' },
	}),
	member: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.2rem',
		// Said outright rather than inherited: a slide's body blows `strong` up to
		// 2rem for the numbers in its sentence, and a name is a name wherever the
		// block is used.
		'& strong': {
			fontSize: '1rem',
			fontWeight: 700,
		},
	}),
	link: css({
		color: 'inherit',
		textDecoration: 'underline',
	}),
	caption: css({
		fontSize: '0.75rem',
		opacity: 0.6,
	}),
}

// ---------------------------------------------------------------------------
// Slide builder
// ---------------------------------------------------------------------------

/**
 * Every fact worth a slide, in narrative order. Conditions live here rather
 * than in the markup, so a slide either exists for this year or it doesn't —
 * which is what lets the stories view count and page through them.
 */
export function buildWrappedSlides(
	stats: WrappedStats,
	year: number,
): WrappedSlide[] {
	const slides: SlideContent[] = []

	/**
	 * Shows the slide just added's members in one row, in their order, in place
	 * of its emoji, and its full line (`body`) under them.
	 */
	const lineUp = () => {
		const last = slides[slides.length - 1]
		if (last?.kind === 'card') {
			last.lineup = true
			last.storyBody = undefined
		}
	}

	/** Replays `event` on `date` behind the slide just added. */
	const withCourse = (event: string, date: string) => {
		const last = slides[slides.length - 1]
		if (last?.kind === 'card')
			last.course = { event, date, results: stats.yearResults }
	}

	/** At the post they kept most this year. */
	const atTheirPost = (_name: string, parkrunId?: string) =>
		rolePose(parkrunId ? stats.memberMainRoles[parkrunId] : undefined)

	const card = (
		id: string,
		emoji: string,
		color: string,
		body: () => JSX.Element,
		balloons?: number,
		gradient?: string,
		members?: SpotlightMember[],
		storyBody?: () => JSX.Element,
	) => {
		slides.push({
			kind: 'card',
			id,
			emoji,
			color,
			body,
			balloons,
			gradient,
			members,
			storyBody,
		})
	}

	// --- Joined the club — the founding year gets its own framing ---
	if (stats.clubJoiners.length > 0) {
		const joiners = stats.clubJoiners
		slides.push({
			kind: 'spotlight',
			id: 'club-joiners',
			spotlight: {
				title: stats.isFoundingYear
					? '🚌 Scoop Bus Founded'
					: '🚌 Scoop Bus member debut!',
				subtitle: stats.isFoundingYear
					? `Scoop Bus Run Club began in ${year}, thanks to these founding members`
					: `${joiners.length === 1 ? 'This member' : 'These members'} joined Scoop Bus in ${year}`,
				theme: stats.isFoundingYear ? 'gold' : 'green',
				members: joiners.map((m) => ({
					runnerKey: m.key,
					parkrunId: m.parkrunId || undefined,
					name: m.name,
					// A debut's a party: everyone dancing.
					pose: 'dance' as const,
				})),
			},
		})
	}

	// --- parkrun debuts ---
	if (stats.debutMembers.length > 0) {
		const debuts = stats.debutMembers
		slides.push({
			kind: 'spotlight',
			id: 'parkrun-debuts',
			spotlight: {
				title: '🎉 Welcome to Parkrun!',
				subtitle: `${debuts.length === 1 ? 'This member' : 'These members'} made their parkrun debut in ${year}`,
				theme: 'green',
				members: debuts.map((m) => ({
					parkrunId: m.parkrunId,
					name: m.name,
					caption: formatDateDisplay(m.date),
					pose: 'dance' as const,
				})),
			},
		})
	}

	// --- Run Director debuts ---
	if (stats.runDirectorDebuts.length > 0) {
		const rds = stats.runDirectorDebuts
		slides.push({
			kind: 'spotlight',
			id: 'run-director-debuts',
			spotlight: {
				title: '📢 Run Director debut!',
				subtitle: `${rds.length === 1 ? 'This member took' : 'These members took'} charge of an event for the first time in ${year}`,
				theme: 'red',
				members: rds.map((m) => ({
					parkrunId: m.parkrunId,
					runnerKey: m.key,
					name: m.name,
					caption: `${m.eventName} #${m.eventNumber} · ${formatDateShort(m.date)}`,
					pose: 'runDirector' as const,
				})),
			},
		})
	}

	// --- Totals ---
	card('total-runs', '🏃', 'var(--blue-600)', () => (
		<>
			In {year}, Scoop Bus completed{' '}
			<strong>{stats.totalRuns.toLocaleString()} parkruns</strong>
			{stats.totalJuniorRuns > 0 && (
				<>
					{' '}
					and{' '}
					<strong>
						{stats.totalJuniorRuns} junior{' '}
						{stats.totalJuniorRuns === 1 ? 'parkrun' : 'parkruns'}
					</strong>
				</>
			)}
		</>
	))

	card('distance', '🛣️', 'var(--green-600)', () => (
		<>
			That's <strong>{stats.totalDistanceKm.toLocaleString()} km</strong> run
			together
		</>
	))

	if (stats.totalRunSeconds > 0) {
		const longest = stats.mostTimeRunning
		card('run-time', '⏱️', 'var(--orange-600)', () => (
			<>
				We spent <strong>{formatLongDuration(stats.totalRunSeconds)}</strong>{' '}
				running
				{longest && (
					<>
						. <strong>{joinNames(longest.names)}</strong> ran the longest, at{' '}
						{formatLongDuration(longest.seconds)}
					</>
				)}
			</>
		))
	}

	// However many waypoints the bus passed this year, they're one card — the
	// story is the journey, not each crossing.
	if (stats.distanceMilestones.length > 0) {
		const reached = stats.distanceMilestones
		const furthest = reached[reached.length - 1]
		card('distance-milestones', '🚌', 'var(--green-emerald-dark)', () => (
			<>
				The Scoop Bus reached{' '}
				<strong>{joinNames(reached.map((m) => m.label))}</strong> on the journey
				out of Stockholm — <strong>{furthest.km.toLocaleString()} km</strong> of
				running, all time
			</>
		))
	}

	card('events-countries', '🌍', 'var(--amber-600)', () => (
		<>
			Across <strong>{stats.uniqueEvents} different events</strong> in{' '}
			<strong>
				{stats.uniqueCountries}{' '}
				{stats.uniqueCountries === 1 ? 'country' : 'countries'}
			</strong>
		</>
	))

	card('active-members', '📅', 'var(--purple-violet)', () => (
		<>
			<strong>{stats.activeMembers} members</strong> were active across{' '}
			<strong>{stats.activeSaturdays} events</strong>
		</>
	))

	if (stats.busiestMonth) {
		const month = stats.busiestMonth
		card('busiest-month', '🗓️', 'var(--blue-indigo-500)', () => (
			<>
				<strong>{month.month}</strong> was the busiest month with{' '}
				<strong>{month.runs} runs</strong>
			</>
		))
	}

	if (stats.busiestSaturday) {
		const busiest = stats.busiestSaturday
		card('busiest-day', '🎉', 'var(--pink-rose)', () => (
			<>
				The busiest day was <strong>{formatDateDisplay(busiest.date)}</strong>{' '}
				with <strong>{busiest.count} members</strong> at{' '}
				{busiest.events.map((e) => `${e.name} #${e.eventNumber}`).join(', ')}
			</>
		))
		// Whichever of the day's events had the most of the club.
		const turnout = (name: string) =>
			stats.yearResults.filter(
				(r) => r.date === busiest.date && r.eventName === name,
			).length
		const busiestEvent = [...busiest.events].sort(
			(a, b) => turnout(b.name) - turnout(a.name),
		)[0]
		if (busiestEvent) withCourse(busiestEvent.name, busiest.date)
	}

	if (stats.biggestHaga) {
		const haga = stats.biggestHaga
		card('biggest-haga', '🏠', 'var(--blue-indigo-500)', () => (
			<>
				The biggest Haga turnout was <strong>Haga #{haga.eventNumber}</strong>{' '}
				on <strong>{formatDateDisplay(haga.date)}</strong> with{' '}
				<strong>{haga.count} members</strong>
			</>
		))
		withCourse('haga', haga.date)
	}

	if (stats.biggestTrip) {
		const trip = stats.biggestTrip
		card('biggest-trip', '🚌', 'var(--blue-sky)', () => (
			<>
				The biggest Scoop Bus trip was to{' '}
				<strong>
					{trip.eventName} #{trip.eventNumber}
				</strong>{' '}
				on <strong>{formatDateDisplay(trip.date)}</strong> with{' '}
				<strong>{trip.count} members</strong>
			</>
		))
		withCourse(trip.eventName, trip.date)
	}

	if (stats.newEventsDiscovered > 0) {
		const explorer = stats.mostExploredMember
		card('new-events', '📍', 'var(--blue-cyan)', () => (
			<>
				<strong>{stats.newEventsDiscovered} new events</strong> were discovered
				this year
				{explorer && (
					<>
						. <strong>{joinNames(explorer.names)}</strong> visited the most with{' '}
						{explorer.events} events
					</>
				)}
			</>
		))
	}

	// Everyone who was there that day dances round the flag.
	for (const country of stats.newCountries) {
		const dancers: SpotlightMember[] = country.attendees.map((m) => ({
			name: m.name,
			parkrunId: m.parkrunId,
			runnerKey: m.key || undefined,
			pose: 'dance',
		}))
		card(
			`new-country-${country.code}`,
			country.flag,
			'var(--green-emerald)',
			() => (
				<>
					First event in <strong>{country.name}</strong> — {country.eventName}
				</>
			),
			undefined,
			undefined,
			dancers.length > 0 ? dancers : undefined,
			() => (
				<>
					First event in <strong>{country.name}</strong>
					<br />
					{country.eventName} #{country.eventNumber},{' '}
					{formatDateDisplay(country.date)}
				</>
			),
		)
		const last = slides[slides.length - 1]
		if (last?.kind === 'card') last.flagPole = true
	}

	// --- Largest club league table ---
	if (stats.clubLeague) {
		const league = stats.clubLeague
		const runsAdded = league.endRuns - league.startRuns
		const membersAdded = league.endMembers - league.startMembers
		const climbed = league.startRank - league.endRank
		card(
			'club-league',
			league.isLargest ? '🏆' : '📈',
			'var(--amber-500)',
			() => (
				<>
					{league.becameLargest ? (
						<>
							Scoop Bus became the{' '}
							<strong>largest parkrun club in Sweden</strong>, climbing from #
							{league.startRank}
						</>
					) : climbed !== 0 ? (
						<>
							Scoop Bus {climbed > 0 ? 'climbed' : 'slipped'} from{' '}
							<strong>#{league.startRank}</strong> to{' '}
							<strong>#{league.endRank}</strong> in Sweden's club league table
						</>
					) : (
						<>
							Scoop Bus held <strong>#{league.endRank} in Sweden</strong>
						</>
					)}
					{(runsAdded > 0 || membersAdded > 0) && (
						<>
							, adding
							{runsAdded > 0 && (
								<>
									{' '}
									<strong>{runsAdded.toLocaleString()} runs</strong>
								</>
							)}
							{runsAdded > 0 && membersAdded > 0 && ' and'}
							{membersAdded > 0 && (
								<>
									{' '}
									<strong>{membersAdded.toLocaleString()} members</strong>
								</>
							)}
						</>
					)}{' '}
					between {formatDateShort(league.startWeek)} and{' '}
					{formatDateShort(league.endWeek)}
					{league.overtaken.length > 0 && (
						<>
							, overtaking <strong>{summariseList(league.overtaken)}</strong>
						</>
					)}
				</>
			),
		)
		// The race itself, drawn across the year, on a night sky so our pink
		// line reads as it does on the largest clubs graph.
		const last = slides[slides.length - 1]
		if (league.race && last?.kind === 'card') {
			last.clubRace = league.race
			last.gradient = CLUB_RACE_GRADIENT
		}
	}

	// --- Performance ---
	if (stats.totalPBs > 0) {
		const improver = stats.biggestPBImprover
		card('pbs', '⚡', 'var(--amber-500)', () => (
			<>
				<strong>{stats.totalPBs} personal bests</strong> were set this year
				{improver && (
					<>
						. <strong>{improver.name}</strong> knocked the most time off —{' '}
						<strong>{formatDuration(improver.secondsSaved)}</strong> faster!
					</>
				)}
			</>
		))
	}

	if (stats.fastestRun) {
		const run = stats.fastestRun
		card('fastest-run', '💨', 'var(--red-600)', () => (
			<>
				The fastest run of the year was <strong>{run.name}</strong> in{' '}
				<strong>{run.time}</strong> at {run.eventName} on{' '}
				{formatDateShort(run.date)}
			</>
		))
		withCourse(run.eventName, run.date)
	}

	if (stats.runMilestones.length > 0) {
		// A card each for the milestones we fly balloons for, so the 50s get their
		// own red slide and the 100s their own, smallest first — the year's
		// climbing told in the order it was climbed.
		const byMilestone = new Map<number, SpotlightMember[]>()
		const withoutBalloons: typeof stats.runMilestones = []

		for (const milestone of stats.runMilestones) {
			if (!isBalloonMilestone(milestone.runNumber)) {
				withoutBalloons.push(milestone)
				continue
			}
			const reached = byMilestone.get(milestone.runNumber) ?? []
			reached.push({
				name: milestone.name,
				parkrunId: milestone.parkrunId || undefined,
				runnerKey: milestone.runnerKey || undefined,
				// A milestone's a party: they're dancing.
				pose: 'dance',
			})
			byMilestone.set(milestone.runNumber, reached)
		}

		for (const runNumber of [...byMilestone.keys()].sort((a, b) => a - b)) {
			const reached = byMilestone.get(runNumber) ?? []
			card(
				`run-milestone-${runNumber}`,
				'🎊',
				milestoneColor(runNumber) ?? 'var(--pink-600)',
				// A line to itself on the scrolling page, like every card there.
				() => (
					<>
						<strong>{joinNames(reached.map((member) => member.name))}</strong>{' '}
						reached their <strong>{ordinalSuffix(runNumber)} parkrun</strong>
					</>
				),
				runNumber,
				MILESTONE_GRADIENTS[runNumber],
				reached,
				// In the stories view the members are pictured above this, so they
				// are the subject and the line only has to finish the sentence.
				() => (
					<>
						reached their <strong>{ordinalSuffix(runNumber)} parkrun</strong>
					</>
				),
			)
		}

		// Milestones we have no balloons for — a 750th run, or anything past the
		// 1000th — keep the 🎊 and
		// share a card, rather than going unmentioned.
		if (withoutBalloons.length > 0) {
			const summary = summariseList(
				withoutBalloons.map((m) => `${m.name}'s ${ordinalSuffix(m.runNumber)}`),
			)
			card('run-milestones-other', '🎊', 'var(--pink-600)', () => (
				<>
					<strong>
						{withoutBalloons.length} more run{' '}
						{withoutBalloons.length === 1 ? 'milestone' : 'milestones'}
					</strong>{' '}
					{withoutBalloons.length === 1 ? 'was' : 'were'} reached — {summary}
				</>
			))
		}
	}

	if (stats.longestStreak) {
		const streak = stats.longestStreak
		card('longest-streak', '🔥', 'var(--orange)', () => (
			<>
				<strong>{joinNames(streak.names)}</strong> put together the longest
				streak — <strong>{streak.weeks} weeks in a row</strong>
			</>
		))
	}

	if (stats.closeFinishes > 0) {
		const pair = stats.mostCommonCloseFinishPair
		card('close-finishes', '🤝', 'var(--orange)', () => (
			<>
				<strong>{stats.closeFinishes} close finishes</strong> within 10 seconds
				of each other
				{pair && (
					<>
						. <strong>{pair.nameA}</strong> & <strong>{pair.nameB}</strong> were
						the closest pair {timesLabel(pair.count)}
					</>
				)}
			</>
		))
	}

	// --- Volunteering ---
	if (stats.volunteerSessions > 0) {
		const top = stats.mostVolunteeredMember
		card(
			'volunteering',
			'🦺',
			'var(--green-emerald-dark)',
			() => (
				<>
					The club volunteered <strong>{stats.volunteerSessions} times</strong>
					{top && (
						<>
							. Thank you <strong>{joinNames(top.names)}</strong> for leading
							with {top.count} sessions!
						</>
					)}
				</>
			),
			undefined,
			undefined,
			volunteerLineup(stats.topVolunteers, stats.memberMainRoles),
		)
		// The five of them stand in for the emoji, so the line names whoever led.
		lineUp()
	}

	if (stats.newRoleMemberCount > 0) {
		// One role each, so the examples show different people and the tail counts
		// members, matching the "N members" the sentence opens with.
		const seen = new Set<string>()
		const firstEach: string[] = []
		for (const attempt of stats.newRoleTries) {
			if (seen.has(attempt.parkrunId)) continue
			seen.add(attempt.parkrunId)
			firstEach.push(`${attempt.name} as ${attempt.role}`)
		}
		const summary = summariseList(firstEach)
		// One each, at the post they tried, named with it.
		const triers: SpotlightMember[] = []
		const pictured = new Set<string>()
		for (const attempt of stats.newRoleTries) {
			if (pictured.has(attempt.parkrunId)) continue
			pictured.add(attempt.parkrunId)
			triers.push({
				name: attempt.name,
				parkrunId: attempt.parkrunId,
				caption: attempt.role,
				pose: rolePose(attempt.role),
			})
		}
		const tried = () => (
			<>
				<strong>
					{stats.newRoleMemberCount}{' '}
					{stats.newRoleMemberCount === 1 ? 'member' : 'members'}
				</strong>{' '}
				tried a volunteer role for the first time
			</>
		)
		card(
			'new-roles',
			'🆕',
			'var(--blue-cyan)',
			() => (
				<>
					{tried()} — {summary}
				</>
			),
			undefined,
			undefined,
			triers,
			tried,
		)
	}

	if (stats.rolesCovered > 0) {
		const role = stats.mostCommonRole
		const collector = stats.roleCollector
		const covered = () => (
			<>
				The club covered{' '}
				<strong>
					{stats.rolesCovered} different volunteer{' '}
					{stats.rolesCovered === 1 ? 'role' : 'roles'}
				</strong>
				{role && (
					<>
						, most often as <strong>{role.role}</strong>{' '}
						{timesLabel(role.count)}
					</>
				)}
			</>
		)
		const collectors = collector && collector.roles > 1 ? collector : null
		card(
			'role-coverage',
			'🧰',
			'var(--purple-violet)',
			() => (
				<>
					{covered()}
					{collectors && (
						<>
							. <strong>{joinNames(collectors.names)}</strong> covered the most,
							with {collectors.roles} of them
						</>
					)}
				</>
			),
			undefined,
			undefined,
			collectors ? membersNamed(collectors.names, atTheirPost) : undefined,
			collectors
				? () => (
						<>
							{covered()}. These covered the most, with {collectors.roles} of
							them
						</>
					)
				: undefined,
		)
	}

	if (stats.volunteerMilestones.length > 0) {
		const milestones = stats.volunteerMilestones
		const summary = summariseList(
			milestones.map((m) => `${m.name}'s ${ordinalSuffix(m.count)}`),
		)
		const reachedMilestones = () => (
			<>
				<strong>
					{milestones.length} volunteer{' '}
					{milestones.length === 1 ? 'milestone' : 'milestones'}
				</strong>{' '}
				{milestones.length === 1 ? 'was' : 'were'} reached
			</>
		)
		// Pictured once each, at the biggest they reached.
		const biggest = new Map<string, number>()
		for (const m of milestones)
			biggest.set(m.name, Math.max(biggest.get(m.name) ?? 0, m.count))
		card(
			'volunteer-milestones',
			'🎖️',
			'var(--purple-violet)',
			() => (
				<>
					{reachedMilestones()} — {summary}
				</>
			),
			undefined,
			undefined,
			// Dancing, like every milestone.
			membersNamed(
				[...biggest.keys()],
				() => 'dance',
				(name) => {
					const count = biggest.get(name)
					return count ? `${ordinalSuffix(count)} shift` : undefined
				},
			),
			reachedMilestones,
		)
	}

	// --- Guests ---
	if (stats.guestCount > 0) {
		const guest = stats.topGuest
		card('guests', '👋', 'var(--blue-sky)', () => (
			<>
				<strong>
					{stats.guestCount} {stats.guestCount === 1 ? 'guest' : 'guests'}
				</strong>{' '}
				ran with us across <strong>{stats.guestAppearances} appearances</strong>
				{/* "Most often" needs someone to be more often than. */}
				{guest && guest.count > 1 && stats.guestCount > 1 && (
					<>
						. <strong>{guest.name}</strong> joined most often{' '}
						{timesLabel(guest.count)}
					</>
				)}
				{stats.newGuests.length > 0 && (
					<>. First time for {summariseList(stats.newGuests, 4)}</>
				)}
			</>
		))
	}

	// --- Races beyond parkrun ---
	if (stats.raceCount > 0) {
		const race = stats.biggestRace
		card('races', '🏅', 'var(--green-600)', () => (
			<>
				Beyond parkrun, the club raced{' '}
				<strong>
					{stats.raceCount} other {stats.raceCount === 1 ? 'event' : 'events'}
				</strong>
				{stats.raceKm > 0 && (
					<>
						{' '}
						— <strong>{stats.raceKm.toLocaleString()} km</strong> between them
					</>
				)}
				{race && (
					<>
						. The biggest was{' '}
						<strong>
							<EmojiString text={race.name} />
						</strong>{' '}
						with {race.count} {race.count === 1 ? 'entrant' : 'entrants'}
					</>
				)}
			</>
		))
	}

	if (stats.longestRace) {
		const race = stats.longestRace
		card('longest-race', '🥾', 'var(--amber-600)', () => (
			<>
				The furthest anyone went in one go was{' '}
				<strong>{race.distanceKm} km</strong> —{' '}
				<strong>{joinNames(race.names)}</strong> at{' '}
				<EmojiString text={race.name} />
			</>
		))
	}

	// --- Awards — hand-picked, so they come after the numbers, before the finale ---
	for (const award of getWrappedAwards(year)) {
		const winners: SpotlightMember[] = award.winners.map((key) => ({
			name: CLUB_MEMBERS[key].name,
			parkrunId: CLUB_MEMBERS[key].id || undefined,
			runnerKey: key,
			pose: mixedPose(CLUB_MEMBERS[key].name, `award-${award.id}`),
		}))
		const reason = () => (
			<Show when={award.link} fallback={award.reason}>
				{(href) => (
					<a
						href={href()}
						target="_blank"
						rel="noopener noreferrer"
						class={spotlightStyles.link}
					>
						{award.reason}
					</a>
				)}
			</Show>
		)
		card(
			`award-${award.id}`,
			award.emoji,
			'var(--amber-500)',
			() => (
				<>
					<strong>{award.title}</strong> goes to{' '}
					<strong>{joinNames(winners.map((member) => member.name))}</strong> for
					their {reason()}
				</>
			),
			undefined,
			AWARD_GRADIENT,
			winners,
			// The winners are pictured above this in the stories view.
			() => (
				<>
					<strong>{award.title}</strong>
					<br />
					for their {reason()}
				</>
			),
		)
	}

	// --- The finale ---
	// The story builds to its biggest moments rather than trailing off: the
	// busiest morning replayed with the whole club running round, then — in a
	// year the club climbed, or held top spot — that climb drawn across the
	// year. A year the club slipped keeps its league card back with the totals.
	const toEnd = (id: string) => {
		const at = slides.findIndex((slide) => slide.id === id)
		if (at >= 0) slides.push(...slides.splice(at, 1))
	}
	toEnd('busiest-day')
	const league = stats.clubLeague
	if (league?.race && (league.isLargest || league.endRank < league.startRank))
		toEnd('club-league')

	// --- The very end: the year's totals, with everyone on the bus ---
	const ranThisYear = stats.memberStats.filter((member) => member.runs > 0)
	if (stats.totalRuns > 0 && ranThisYear.length > 0) {
		const riders: FinaleRider[] = []
		for (const member of ranThisYear) {
			const key = parkrunIdToKey.get(member.parkrunId)
			const runner = key ? runnerKeyToRunner.get(key)?.() : undefined
			if (!key || !runner) continue
			// Dancing if they've a dance, resting if not, left off if neither.
			const pose: RunnerPose | undefined = hasPose(key, runner, 'dance')
				? 'dance'
				: hasPose(key, runner, 'rest')
					? 'rest'
					: undefined
			if (pose) riders.push({ runnerKey: key, runner, pose })
		}
		const time = formatLongDuration(stats.totalRunSeconds)
		card(
			'finale',
			'🚌',
			'var(--green-brand)',
			() => (
				<>
					<strong>{ranThisYear.length} Scoop Busers</strong> ran{' '}
					<strong>{stats.totalRuns.toLocaleString()} parkruns</strong>:{' '}
					<strong>{stats.totalDistanceKm.toLocaleString()} km</strong>
					{stats.totalRunSeconds > 0 && (
						<>
							{' '}
							in <strong>{time}</strong>
						</>
					)}
					!
				</>
			),
			undefined,
			FINALE_GRADIENT,
		)
		const last = slides[slides.length - 1]
		if (last?.kind === 'card')
			last.finale = {
				members: ranThisYear.length,
				runs: stats.totalRuns,
				distanceKm: stats.totalDistanceKm,
				seconds: stats.totalRunSeconds,
				riders,
			}
	}

	return slides.map((slide, index) => ({
		...slide,
		gradient:
			(slide.kind === 'card' ? slide.gradient : undefined) ??
			SLIDE_GRADIENTS[index % SLIDE_GRADIENTS.length],
	}))
}
