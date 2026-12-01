import { Emoji } from '@/components/ui/Emoji'
import { COUNTRY_FLAGS, COUNTRY_NAMES } from '@/data/countries'
import type { WrappedStats } from '@/utils/wrapped'
import { formatDateShort } from '@/utils/wrappedFormat'
import { css } from '@style/css'
import { For, type JSX, createMemo } from 'solid-js'
import { RunnerArtwork, rolePose } from './WrappedSlides'
import { papered } from './wrappingPaper'

/**
 * The scrolling Wrapped page's lists, laid out in full as tiles rather than
 * scrolled through: the volunteer roles members tried for the first time, and
 * the events the club ran for the first time.
 */

/** A list's heading: a strip of wrapping paper, its title, and how many. */
function SectionBanner(props: {
	emoji: string
	title: string
	count: number
	colour: string
}) {
	return (
		<h3 class={styles.banner} style={{ background: papered(props.colour) }}>
			<Emoji emoji={props.emoji} animation="none" />
			<span>{props.title}</span>
			<span class={styles.count}>{props.count}</span>
		</h3>
	)
}

function Section(props: {
	emoji: string
	title: string
	count: number
	colour: string
	children: JSX.Element
}) {
	return (
		<section class={styles.section}>
			<SectionBanner
				emoji={props.emoji}
				title={props.title}
				count={props.count}
				colour={props.colour}
			/>
			{props.children}
		</section>
	)
}

/**
 * Each member who tried a volunteer role for the first time, pictured at the
 * post of the first one, with every role they tried.
 */
export function NewRolesSection(props: {
	tries: WrappedStats['newRoleTries']
}) {
	const members = createMemo(() => {
		const byMember = new Map<
			string,
			{
				parkrunId: string
				name: string
				roles: { role: string; date: string }[]
			}
		>()
		for (const attempt of props.tries) {
			const member = byMember.get(attempt.parkrunId) ?? {
				parkrunId: attempt.parkrunId,
				name: attempt.name,
				roles: [],
			}
			member.roles.push({ role: attempt.role, date: attempt.date })
			byMember.set(attempt.parkrunId, member)
		}
		return [...byMember.values()]
	})

	return (
		<Section
			emoji="🆕"
			title="New Volunteer Roles"
			count={props.tries.length}
			colour="linear-gradient(135deg, #5b21b6, #a21caf)"
		>
			<div class={styles.memberGrid}>
				<For each={members()}>
					{(member) => (
						<div class={styles.tile}>
							<div class={styles.sprite}>
								<RunnerArtwork
									parkrunId={member.parkrunId}
									pose={rolePose(member.roles[0]?.role)}
								/>
							</div>
							<strong class={styles.name}>{member.name}</strong>
							<div class={styles.tags}>
								<For each={member.roles}>
									{(tried) => (
										<span class={styles.tag}>
											{tried.role}
											<span class={styles.tagDate}>
												{formatDateShort(tried.date)}
											</span>
										</span>
									)}
								</For>
							</div>
						</div>
					)}
				</For>
			</div>
		</Section>
	)
}

/** Every event the club ran for the first time, under its country's flag. */
export function NewEventsSection(props: {
	events: WrappedStats['newEventsList']
}) {
	return (
		<Section
			emoji="📍"
			title="New Events Discovered"
			count={props.events.length}
			colour="linear-gradient(135deg, #0369a1, #0d9488)"
		>
			<div class={styles.eventGrid}>
				<For each={props.events}>
					{(event) => (
						<div class={styles.eventTile}>
							<span
								class={styles.flag}
								title={COUNTRY_NAMES[event.country] ?? event.country}
							>
								<Emoji
									emoji={COUNTRY_FLAGS[event.country] ?? '🏳️'}
									animation="none"
								/>
							</span>
							<span class={styles.eventWords}>
								<strong class={styles.eventName}>{event.name}</strong>
								<span class={styles.eventBy}>
									{event.discoveredBy} · {formatDateShort(event.date)}
								</span>
							</span>
						</div>
					)}
				</For>
			</div>
		</Section>
	)
}

const OUTLINE = '#1a1014'

/** A tile's look: the cards' paper white, outlined, on a hard shadow. */
const TILE = {
	background: '#fffdf7',
	border: `2px solid ${OUTLINE}`,
	borderRadius: '4px',
	cornerShape: 'notch',
	boxShadow: `0 3px 0 ${OUTLINE}`,
} as const

const styles = {
	section: css({
		marginTop: '2rem',
		display: 'flex',
		flexDirection: 'column',
		gap: '1rem',
	}),
	banner: css({
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		gap: '0.5rem',
		margin: 0,
		padding: '0.45rem 1rem 0.35rem',
		color: 'var(--color-white)',
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.7rem',
		// Small enough on a phone for the longest title and its count on a line.
		'@media (max-width: 440px)': { fontSize: '1.4rem' },
		fontWeight: 'normal',
		lineHeight: 1,
		textShadow: `2px 2px 0 ${OUTLINE}`,
		border: `2px solid ${OUTLINE}`,
		borderRadius: '4px',
		cornerShape: 'notch',
		boxShadow: `0 4px 0 ${OUTLINE}`,
	}),
	count: css({
		fontSize: '1.2rem',
		color: OUTLINE,
		textShadow: 'none',
		background: '#f9cf43',
		border: `2px solid ${OUTLINE}`,
		borderRadius: '4px',
		cornerShape: 'notch',
		padding: '0.15rem 0.45rem 0.05rem',
	}),
	memberGrid: css({
		display: 'grid',
		// Two across on a phone, more as there's room.
		gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
		gap: '1rem 0.75rem',
	}),
	tile: css({
		...TILE,
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.35rem',
		padding: '0.75rem 0.6rem 0.8rem',
		textAlign: 'center',
	}),
	/**
	 * Room for the sprite, which is drawn pulled up out of its box (see
	 * `CharacterImage`): so it stands in the tile, not over its top edge.
	 */
	sprite: css({
		// A stood sprite reaches ~68px above its box (see `gridStanding`).
		paddingTop: '72px',
	}),
	name: css({
		fontSize: '1.05rem',
	}),
	/** One under another, the tile's width: a role and its date, stacked. */
	tags: css({
		display: 'flex',
		flexDirection: 'column',
		alignSelf: 'stretch',
		gap: '0.3rem',
	}),
	tag: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		fontSize: '0.8rem',
		fontWeight: 600,
		lineHeight: 1.2,
		padding: '0.2rem 0.4rem',
		background: '#ede9fe',
		border: `2px solid ${OUTLINE}`,
		borderRadius: '3px',
		cornerShape: 'notch',
		textWrap: 'balance',
	}),
	tagDate: css({
		fontSize: '0.72rem',
		fontWeight: 400,
		opacity: 0.65,
	}),
	eventGrid: css({
		display: 'grid',
		gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
		gap: '0.6rem',
	}),
	eventTile: css({
		...TILE,
		display: 'flex',
		alignItems: 'center',
		gap: '0.6rem',
		padding: '0.5rem 0.7rem',
		minWidth: 0,
	}),
	flag: css({
		fontSize: '2rem',
		lineHeight: 1,
		flexShrink: 0,
		'& img': { imageRendering: 'pixelated' },
	}),
	eventWords: css({
		display: 'flex',
		flexDirection: 'column',
		minWidth: 0,
	}),
	eventName: css({
		fontSize: '0.95rem',
		lineHeight: 1.2,
	}),
	eventBy: css({
		fontSize: '0.78rem',
		opacity: 0.7,
	}),
}
