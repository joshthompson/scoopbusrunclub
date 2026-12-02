import extLinkAsset from '@/assets/misc/ext-link.png'
import { FlagPole } from '@/components/ui/FlagPole'
import { isBalloonMilestone } from '@/data/balloons'
import { runners } from '@/data/runners'
import { RoleTranslations } from '@/data/volunteer-roles'
import { track } from '@/utils/analytics'
import { getEvent } from '@/utils/events'
import { isFurbyEvent } from '@/utils/furbys'
import {
	type JourneyMilestone,
	journeyMilestoneDetail,
	journeyMilestoneTitle,
	journeyMilestonesByDate,
} from '@/utils/journey'
import { getMemberRoute } from '@/utils/memberRoute'
import {
	formatDate,
	formatEventTime,
	formatName,
	formatParkrunTime,
	ordinal,
	parseTimeToSeconds,
} from '@/utils/misc'
import { buildEventHands, eventHandKey } from '@/utils/poker'
import { MILESTONE_SET } from '@shared/calendar/milestones'
import {
	isParkrunTrip,
	withoutReportedTrips,
} from '@shared/calendar/parkrun-trips'
import { getSpecialDayName } from '@shared/calendar/special-days'
import { A, useNavigate } from '@solidjs/router'
import { css } from '@style/css'
import { For, type JSX, Show, createMemo, createSignal } from 'solid-js'
import logo5Verst from '../assets/misc/5verst.png'
import type {
	GuestItem,
	GuestResultItem,
	GuestVolunteerItem,
	RaceItem,
	RunResultItem,
	Runner,
	VolunteerItem,
} from '../utils/api'
import { FurbyButton, pickFurbies } from './FurbyButton'
import { type MajorMilestone, MilestoneCard } from './MilestoneCard'
import { PumpkinButton, pickPumpkins } from './PumpkinButton'
import {
	type CelebrationData,
	ResultCelebrations,
	VolunteerCelebrations,
	getOrBuildCelebrationData,
} from './ResultCelebrations'
import { EventPokerHand } from './poker/EventPokerHand'
import { Button } from './ui/Button'
import { DirtBlock } from './ui/DirtBlock'
import { Emoji, EmojiString } from './ui/Emoji'

const parkrunIdToRunnerName = new Map<string, string>()
for (const [, [runner]] of Object.entries(runners)) {
	const data = runner()
	if (data.id) parkrunIdToRunnerName.set(data.id, data.name)
}

function getRunnerDisplayName(parkrunId: string, fallbackName: string): string {
	return parkrunIdToRunnerName.get(parkrunId) ?? formatName(fallbackName)
}

interface ParkrunResult {
	parkrunId: string
	name: string
	time: string
	position: number
}

interface ParkrunVolunteer {
	parkrunId: string
	name: string
	roles: string[]
}

interface ParkrunEvent {
	name: string
	eventId: string
	eventNumber: string
	results: ParkrunResult[]
	volunteers: ParkrunVolunteer[]
	guestResults: GuestResultItem[]
	guestVolunteers: GuestVolunteerItem[]
}

interface DateGroup {
	date: string
	parkruns: ParkrunEvent[]
	races: RaceItem[]
}

function groupResults(
	items: RunResultItem[],
	allRaces: RaceItem[],
	volunteerItems: VolunteerItem[],
	guestResultItems: GuestResultItem[],
	guestVolunteerItems: GuestVolunteerItem[],
): DateGroup[] {
	const byDate = new Map<string, Map<string, ParkrunEvent>>()

	for (const item of items) {
		if (!byDate.has(item.date)) byDate.set(item.date, new Map())
		// biome-ignore lint/style/noNonNullAssertion: value guaranteed by surrounding logic
		const eventMap = byDate.get(item.date)!
		const key = `${item.event}#${item.eventNumber}`
		if (!eventMap.has(key)) {
			eventMap.set(key, {
				name: item.eventName,
				eventId: item.event,
				eventNumber: String(item.eventNumber),
				results: [],
				volunteers: [],
				guestResults: [],
				guestVolunteers: [],
			})
		}
		eventMap.get(key)?.results.push({
			parkrunId: item.parkrunId,
			name: item.runnerName,
			time: item.time,
			position: item.position,
		})
	}

	// Merge volunteers into the same parkrun event groups
	for (const vol of volunteerItems) {
		if (!byDate.has(vol.date)) byDate.set(vol.date, new Map())
		// biome-ignore lint/style/noNonNullAssertion: value guaranteed by surrounding logic
		const eventMap = byDate.get(vol.date)!
		const key = `${vol.event}#${vol.eventNumber}`
		if (!eventMap.has(key)) {
			eventMap.set(key, {
				name: vol.eventName,
				eventId: vol.event,
				eventNumber: String(vol.eventNumber),
				results: [],
				volunteers: [],
				guestResults: [],
				guestVolunteers: [],
			})
		}
		eventMap.get(key)?.volunteers.push({
			parkrunId: vol.parkrunId,
			name: vol.volunteerName,
			roles: vol.roles,
		})
	}

	// Merge guest results into the same parkrun event groups
	for (const gr of guestResultItems) {
		if (!byDate.has(gr.date)) byDate.set(gr.date, new Map())
		// biome-ignore lint/style/noNonNullAssertion: value guaranteed by surrounding logic
		const eventMap = byDate.get(gr.date)!
		const key = `${gr.event}#${gr.eventNumber}`
		if (!eventMap.has(key)) {
			eventMap.set(key, {
				name: gr.eventName,
				eventId: gr.event,
				eventNumber: String(gr.eventNumber),
				results: [],
				volunteers: [],
				guestResults: [],
				guestVolunteers: [],
			})
		}
		eventMap.get(key)?.guestResults.push(gr)
	}

	// And guest volunteers
	for (const gv of guestVolunteerItems) {
		if (!byDate.has(gv.date)) byDate.set(gv.date, new Map())
		// biome-ignore lint/style/noNonNullAssertion: value guaranteed by surrounding logic
		const eventMap = byDate.get(gv.date)!
		const key = `${gv.event}#${gv.eventNumber}`
		if (!eventMap.has(key)) {
			eventMap.set(key, {
				name: gv.eventName,
				eventId: gv.event,
				eventNumber: String(gv.eventNumber),
				results: [],
				volunteers: [],
				guestResults: [],
				guestVolunteers: [],
			})
		}
		eventMap.get(key)?.guestVolunteers.push(gv)
	}

	const today = new Date().toISOString().split('T')[0]
	const pastRaces = allRaces.filter(
		(r) =>
			r.date <= today &&
			(r.attendees.length > 0 || (r.guests?.length ?? 0) > 0),
	)

	for (const race of pastRaces) {
		if (!byDate.has(race.date)) byDate.set(race.date, new Map())
	}

	return Array.from(byDate.entries())
		.sort((a, b) => b[0].localeCompare(a[0]))
		.map(([date, events]) => ({
			date,
			parkruns: Array.from(events.values()).map((e) => ({
				...e,
				results: e.results.sort((a, b) => a.position - b.position),
			})),
			races: pastRaces.filter((r) => r.date === date),
		}))
}

interface LatestResultsProps {
	results: RunResultItem[]
	runners: Runner[]
	races: RaceItem[]
	volunteers: VolunteerItem[]
	guestResults?: GuestResultItem[]
	guestVolunteers?: GuestVolunteerItem[]
	/** Guest records, used to name the guests attending non-parkrun events */
	guests?: GuestItem[]
	celebrationData?: CelebrationData
}

function isMilestoneEvent(eventNumber: string) {
	const num = Number(eventNumber)
	return !Number.isNaN(num) && MILESTONE_SET.has(num)
}

function isChristmas(date: string) {
	return date.slice(5) === '12-25'
}

/** A parkrun on Halloween itself, which gets pumpkins that start Halloween mode. */
function isHalloweenDay(date: string) {
	return date.slice(5) === '10-31'
}

function getDisplayName(
	name: string,
	resultCount: number,
	volunteerCount: number,
) {
	const totalMembers = Object.values(runners).filter(
		(runner) => runner[0]().id,
	).length
	if (name === 'Bushy Park') return 'Scoop Bushy Park'
	if (volunteerCount >= 10) return `Scoop Bus Volunteer Takeover at ${name}`
	if (name !== 'Haga' && resultCount === totalMembers)
		return `Whole Gang Scoop Bus trip to ${name}`
	if (name !== 'Haga' && resultCount >= 4) return `Scoop Bus trip to ${name}`
	if (resultCount === totalMembers) return `Full Scoop Gang at ${name}`
	return name
}

/** Render a string, converting *text* segments to bold <em> elements */
function renderBold(text: string): JSX.Element {
	const parts = text.split(/(\*[^*]+\*)/)
	return (
		<>
			{parts.map((part, i) =>
				part.startsWith('*') && part.endsWith('*') ? (
					<em>{part.slice(1, -1)}</em>
				) : (
					part
				),
			)}
		</>
	)
}

/** Join names with commas and "and": ["A","B","C"] → "A, B and C" */
function joinNames(elements: JSX.Element[]): JSX.Element {
	if (elements.length === 1) return elements[0]
	if (elements.length === 2)
		return (
			<>
				{elements[0]} and {elements[1]}
			</>
		)
	return (
		<>
			{elements.slice(0, -1).map((el, i) => (
				<>
					{el}
					{i < elements.length - 2 ? ', ' : ''}
				</>
			))}{' '}
			and {elements[elements.length - 1]}
		</>
	)
}

/** The result fields shared by club attendees and guests at an event */
interface RaceResult {
	position?: number
	time?: string
	distance?: number
	laps?: number
	/** Groups results in place of laps / distance */
	class?: string
}

/** One participant at a non-parkrun event, either a club member or a guest */
type RaceEntry =
	| ({ kind: 'member'; id: string } & RaceResult)
	| ({ kind: 'guest'; id: string } & RaceResult)

/** Build a signature string to group participants with identical result shape */
function raceEntrySignature(e: RaceEntry, isToday: boolean): string {
	return JSON.stringify({
		kind: e.kind,
		position: e.position ?? null,
		time: e.time || null,
		// Only a class section leaves laps / distance out of its heading
		laps: e.class ? (e.laps ?? null) : null,
		distance: e.class ? (e.distance ?? null) : null,
		isToday,
	})
}

/** Heading for a distance / laps section, e.g. "12 Laps - 80.4km" */
function raceSectionTitle(laps?: number, distance?: number): string {
	const parts: string[] = []
	if (laps != null) parts.push(`${laps} ${laps === 1 ? 'Lap' : 'Laps'}`)
	if (distance != null) parts.push(`${distance}km`)
	return parts.length ? parts.join(' - ') : 'Other'
}

/** Laps and distance for a result line, e.g. "12 laps, 80.4km" */
function lapsAndDistance(laps?: number, distance?: number): string | undefined {
	const parts: string[] = []
	if (laps != null) parts.push(`${laps} ${laps === 1 ? 'lap' : 'laps'}`)
	if (distance != null) parts.push(`${distance}km`)
	return parts.length ? parts.join(', ') : undefined
}

/** Compare two optional numbers, missing last */
function compareOptional(
	a: number | undefined,
	b: number | undefined,
	direction: 1 | -1,
): number {
	if (a == null) return b == null ? 0 : 1
	if (b == null) return -1
	return (a - b) * direction
}

interface RaceSection {
	/** Absent when nobody at the event has a distance or laps */
	title?: string
	groups: RaceEntry[][]
}

function RaceBlock(props: { race: RaceItem; guests: GuestItem[] }) {
	const isToday = () =>
		props.race.date === new Date().toISOString().split('T')[0]

	const sections = createMemo((): RaceSection[] => {
		const today = isToday()
		const entries: RaceEntry[] = [
			...props.race.attendees.map(
				(a): RaceEntry => ({ ...a, kind: 'member', id: a.runnerId }),
			),
			...(props.race.guests ?? []).map(
				(g): RaceEntry => ({ ...g, kind: 'guest', id: g.guestId }),
			),
		]
		// Classes are headed in the order they first appear in the event's
		// results, as arranged in admin, so this is worked out before sorting
		const classOrder = [
			...new Set(entries.map((e) => e.class).filter((c) => c != null)),
		]

		// Fastest first, then by position, with members and guests
		// interleaved; anyone with neither keeps their entry order at the
		// end. The sort is stable, so ties stay in entry order too.
		entries.sort(
			(a, b) =>
				compareOptional(
					a.time ? parseTimeToSeconds(a.time) : undefined,
					b.time ? parseTimeToSeconds(b.time) : undefined,
					1,
				) || compareOptional(a.position, b.position, 1),
		)

		// Split into sections: a class wins over laps / distance, so classes
		// come first in entry order, then distance / laps sections with most
		// laps then furthest first, then anyone with none of them under
		// "Other" at the end. Events with none at all stay as one untitled
		// section.
		const isSectioned = entries.some(
			(e) => e.class != null || e.distance != null || e.laps != null,
		)
		const sectionMap = new Map<string, RaceEntry[]>()
		for (const entry of entries) {
			const key = !isSectioned
				? ''
				: entry.class != null
					? JSON.stringify(['class', entry.class])
					: JSON.stringify([entry.laps ?? null, entry.distance ?? null])
			if (!sectionMap.has(key)) sectionMap.set(key, [])
			sectionMap.get(key)?.push(entry)
		}
		const rank = (e: RaceEntry) => {
			if (e.class != null) return classOrder.indexOf(e.class)
			if (e.laps == null && e.distance == null) return classOrder.length + 1
			return classOrder.length
		}
		const sectionEntries = Array.from(sectionMap.values()).sort(
			(a, b) =>
				rank(a[0]) - rank(b[0]) ||
				compareOptional(a[0].laps, b[0].laps, -1) ||
				compareOptional(a[0].distance, b[0].distance, -1),
		)

		return sectionEntries.map((sectionEntries) => {
			const map = new Map<string, RaceEntry[]>()
			for (const entry of sectionEntries) {
				const key = raceEntrySignature(entry, today)
				if (!map.has(key)) map.set(key, [])
				map.get(key)?.push(entry)
			}
			return {
				title: !isSectioned
					? undefined
					: (sectionEntries[0].class ??
						raceSectionTitle(
							sectionEntries[0].laps,
							sectionEntries[0].distance,
						)),
				groups: Array.from(map.values()),
			}
		})
	})

	const linkedName = (runnerId: string) => {
		const runnerEntry = runners[runnerId as import('@/data/runners').RunnerName]
		const name = runnerEntry?.[0]()?.name ?? runnerId
		return (
			<em>
				<A href={`/member/${runnerId}`} class={styles.memberLink}>
					{name}
				</A>
			</em>
		)
	}

	const linkedGuestName = (guestId: string) => {
		const guest = props.guests.find((g) => g._id === guestId)
		if (!guest) return <em>Guest</em>
		return (
			<>
				<em>
					<A
						href={`/guests/${guest.parkrunId ?? guest._id}`}
						class={styles.memberLink}
					>
						{guest.name}
					</A>
				</em>
				<Show when={guest.extra}> ({guest.extra})</Show>
			</>
		)
	}

	const entryName = (entry: RaceEntry) =>
		entry.kind === 'guest' ? linkedGuestName(entry.id) : linkedName(entry.id)

	/** Build a text description for a group of participants with identical results */
	const describeGroup = (group: RaceEntry[]): string => {
		const rep = group[0]
		const hasPosition = rep.position != null
		const hasTime = rep.time != null
		const hasDistance = rep.distance != null || rep.laps != null
		// Distance and laps are in the section heading instead, unless a
		// class took the heading
		const distance = rep.class
			? lapsAndDistance(rep.laps, rep.distance)
			: undefined

		if (!hasPosition && !hasTime) {
			if (distance) return `ran *${distance}*`
			if (hasDistance) return 'ran'
			if (isToday())
				return group.length > 1 ? 'are running today' : 'is running today'
			return 'participated'
		}

		let finished = 'finished'
		// biome-ignore lint/style/noNonNullAssertion: value guaranteed by surrounding logic
		if (hasPosition) finished += ` in *${ordinal(rep.position!)}* place`
		// biome-ignore lint/style/noNonNullAssertion: value guaranteed by surrounding logic
		if (hasTime) finished += ` with a time of *${formatEventTime(rep.time!)}*`
		if (distance) finished += ` over *${distance}*`
		return finished
	}

	// The furbies' own events have one either side in place of the emojis.
	const [leftFurby, rightFurby] = isFurbyEvent(props.race.name)
		? pickFurbies()
		: []

	const eventEmojis = (): [string, string] | undefined => {
		if (isParkrunTrip(props.race)) return ['🚌', '🚌']
		if (props.race.type === 'Track and Food') return ['🏟️', '🍕']
		if (props.race.majorEvent) return ['🔥', '🔥']
		return undefined
	}

	const is5Verst = () => props.race.type === '5 вёрст'

	return (
		<DirtBlock>
			<div class={styles.parkrun}>
				{is5Verst() && (
					<div
						class={styles.is5Verst}
						style={{ 'background-image': `url(${logo5Verst})` }}
					/>
				)}
				<h4 class={styles.parkrunName}>
					{leftFurby ? (
						<>
							<FurbyButton src={leftFurby} />{' '}
						</>
					) : (
						<Show when={eventEmojis()}>
							<Emoji emoji={eventEmojis()?.[0]} />{' '}
						</Show>
					)}
					<EmojiString text={props.race.name} />
					{rightFurby ? (
						<>
							{' '}
							<FurbyButton src={rightFurby} />
						</>
					) : (
						<Show when={eventEmojis()}>
							{' '}
							<Emoji emoji={eventEmojis()?.[1]} />
						</Show>
					)}
				</h4>
				{props.race.website && (
					<A href={props.race.website} target="_blank">
						<img src={extLinkAsset} class={styles.externalRaceLink} alt="" />
					</A>
				)}
				<For each={sections()}>
					{(section) => (
						<div>
							<Show when={section.title}>
								<h5 class={styles.raceSectionTitle}>{section.title}</h5>
							</Show>
							<ul style={{ 'list-style': 'none', padding: '0' }}>
								<For each={section.groups}>
									{(group) => (
										<li>
											{joinNames(group.map(entryName))}{' '}
											{renderBold(describeGroup(group))}
											<Show when={group[0].kind === 'guest'}>
												<span class={styles.guestTag}>
													{group.length > 1 ? 'Guests' : 'Guest'}{' '}
													<Emoji emoji="👋" animation="wave" />
												</span>
											</Show>
										</li>
									)}
								</For>
							</ul>
						</div>
					)}
				</For>
			</div>
		</DirtBlock>
	)
}

/**
 * The day the club's collective distance passed one of the journey's waypoints.
 * Sits with that day's results, and links to the journey it belongs to.
 */
function JourneyMilestoneBlock(props: { milestone: JourneyMilestone }) {
	return (
		<DirtBlock>
			<div class={styles.parkrun}>
				<h4 class={styles.parkrunName}>
					<Emoji emoji="🚌" />{' '}
					<A href="/everyone" class={styles.parkrunNameLink}>
						{journeyMilestoneTitle(props.milestone.waypoint)}
					</A>{' '}
					<Emoji emoji={props.milestone.waypoint.emoji} />
				</h4>
				<p class={styles.journeyDetail}>
					{journeyMilestoneDetail(props.milestone.waypoint)}
				</p>
			</div>
		</DirtBlock>
	)
}

function ParkrunName(props: { parkrun: ParkrunEvent; date: string }) {
	const isBusTrip = () =>
		props.parkrun.name !== 'Haga' && props.parkrun.results.length >= 4
	const isMilestone = () => isMilestoneEvent(props.parkrun.eventNumber)
	const isXmas = () => isChristmas(props.date)
	const isSpooky = () => isHalloweenDay(props.date)
	const [leftPumpkin, rightPumpkin] = pickPumpkins()
	const specialDay = () =>
		getSpecialDayName(props.date, getEvent(props.parkrun.eventId)?.country)
	const displayName = () =>
		getDisplayName(
			props.parkrun.name,
			props.parkrun.results.length,
			props.parkrun.volunteers.length,
		)

	return (
		<>
			<h4 class={styles.parkrunName}>
				{isSpooky() && <PumpkinButton src={leftPumpkin} flipped />}
				{isXmas() && <Emoji emoji="🎄" flipped />}
				{isMilestone() && <Emoji emoji="🎉" flipped />}
				{isBusTrip() && <Emoji emoji="🚌" flipped />}{' '}
				<A
					href={`/event/${props.parkrun.eventId}`}
					class={styles.parkrunNameLink}
				>
					{isSpooky() && 'Halloween '}
					{displayName()}
				</A>{' '}
				#{props.parkrun.eventNumber} {isBusTrip() && <Emoji emoji="🚌" />}
				{isMilestone() && <Emoji emoji="🎉" />}
				{isXmas() && <Emoji emoji="🎄" />}
				{isSpooky() && <PumpkinButton src={rightPumpkin} />}
			</h4>
			<Show when={specialDay()}>
				{(name) => (
					<span class={styles.specialDayTag}>
						⭐ {name()} Special Parkrun ⭐
					</span>
				)}
			</Show>
		</>
	)
}

function ParkrunImage(props: { parkrun: ParkrunEvent }) {
	const image = createMemo(() => {
		switch (props.parkrun.eventId) {
			case 'somerdalepavilion':
				return {
					src: new URL('../assets/misc/curly-wurly.png', import.meta.url).href,
					name: 'The Curly Wurly Parkrun',
				}

			case 'urheilupuisto':
				return {
					src: new URL('../assets/misc/pig-duck.png', import.meta.url).href,
					name: 'Urheilupuisto Parkrun',
					height: '71px',
				}

			case 'kalgarden':
				return {
					src: new URL('../assets/misc/falun.png', import.meta.url).href,
					height: '68px',
				}

			case 'boulognerskogen':
				return {
					src: new URL('../assets/misc/gavle.png', import.meta.url).href,
					name: 'Boulognerskogen Parkrun',
					height: '71px',
				}
			default:
				return null
		}
	})
	return (
		<Show when={image()}>
			{(img) => (
				<img
					src={img().src}
					alt={img().name}
					class={styles.parkrunImage}
					style={{ height: img().height || 'auto', width: 'auto' }}
				/>
			)}
		</Show>
	)
}

function ParkrunExternalLink(props: { parkrun: ParkrunEvent }) {
	const event = () => getEvent(props.parkrun.eventId)
	return (
		<Show when={event()}>
			{(ev) => (
				<A
					href={`${ev().url}results/${props.parkrun.eventNumber}/`}
					target="_blank"
				>
					<img src={extLinkAsset} class={styles.externalRaceLink} alt="" />
				</A>
			)}
		</Show>
	)
}

function translateRole(role: string): string {
	const translations = RoleTranslations as Record<string, string>
	if (!translations[role])
		console.warn(`No translation found for volunteer role: ${role}`)
	return translations[role] ?? role
}

function joinRoles(roles: string[]): JSX.Element {
	if (roles.length === 1) return <em>{roles[0]}</em>
	if (roles.length === 2)
		return (
			<>
				<em>{roles[0]}</em> and <em>{roles[1]}</em>
			</>
		)
	return (
		<>
			{roles.slice(0, -1).map((r, i) => (
				<>
					{i > 0 && ', '}
					<em>{r}</em>
				</>
			))}
			{' and '}
			<em>{roles[roles.length - 1]}</em>
		</>
	)
}

const countryFlags: Record<string, string> = {
	AU: '🇦🇺',
	AT: '🇦🇹',
	CA: '🇨🇦',
	DK: '🇩🇰',
	FI: '🇫🇮',
	DE: '🇩🇪',
	IE: '🇮🇪',
	IT: '🇮🇹',
	JP: '🇯🇵',
	LT: '🇱🇹',
	MY: '🇲🇾',
	NL: '🇳🇱',
	NZ: '🇳🇿',
	NO: '🇳🇴',
	PL: '🇵🇱',
	SG: '🇸🇬',
	ZA: '🇿🇦',
	SE: '🇸🇪',
	UK: '🇬🇧',
	US: '🇺🇸',
}

function ParkrunFlag(props: { parkrun: ParkrunEvent }) {
	const navigate = useNavigate()
	const flag = createMemo(() => {
		const ev = getEvent(props.parkrun.eventId)
		if (ev?.country && ev.country !== 'SE' && countryFlags[ev.country])
			return countryFlags[ev.country]
		return null
	})

	return (
		<Show when={flag()}>
			{(f) => (
				<>
					{/* Planted in the grass at the foot of the card, behind the runners'
					    lines, with the flag flying from its top. */}
					<FlagPole class={styles.flagPole} base />
					<span
						class={styles.flag}
						onClick={() => navigate('/map')}
						onKeyDown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') navigate('/map')
						}}
					>
						<Emoji emoji={f()} animation="none" />
					</span>
				</>
			)}
		</Show>
	)
}

export function LatestResults(props: LatestResultsProps) {
	const celebrations = createMemo(
		() =>
			props.celebrationData ??
			getOrBuildCelebrationData(props.results, props.runners),
	)

	const grouped = createMemo(() =>
		groupResults(
			props.results,
			// A trip parkrun has reported is told by the result block below it.
			withoutReportedTrips(props.races, props.results, props.volunteers),
			props.volunteers,
			props.guestResults ?? [],
			props.guestVolunteers ?? [],
		),
	)

	const milestones = createMemo(() => journeyMilestonesByDate(props.results))

	// The poker hand each parkrun was dealt, keyed the way the groups above are.
	const pokerHands = createMemo(() => buildEventHands(props.results))

	const [showAll, setShowAll] = createSignal(false)

	const cutoffDate = createMemo(() => {
		const d = new Date()
		d.setMonth(d.getMonth() - 2)
		return d.toISOString().split('T')[0]
	})

	const visibleGroups = createMemo(() => {
		if (showAll()) return grouped()
		return grouped().filter((g) => g.date >= cutoffDate())
	})

	const hasMore = createMemo(() => grouped().some((g) => g.date < cutoffDate()))

	/**
	 * The big milestones — the ones we have balloons for — one card each, so two
	 * people who both hit one in the same week each get their own.
	 *
	 * Sides alternate down the whole page rather than within a day: a bunch flies
	 * up past the top of its card, and two cards in a row with their balloons on
	 * the same side would fly them into each other.
	 */
	const majorMilestones = createMemo(() => {
		const byDate = new Map<string, MajorMilestone[]>()
		let nth = 0

		for (const group of visibleGroups()) {
			const cards: MajorMilestone[] = []
			const seen = new Set<string>()

			for (const parkrun of group.parkruns) {
				for (const res of parkrun.results) {
					if (seen.has(res.parkrunId)) continue
					const milestone = celebrations().milestoneMap.get(
						`${res.parkrunId}:${group.date}`,
					)
					if (!isBalloonMilestone(milestone)) continue

					seen.add(res.parkrunId)
					cards.push({
						parkrunId: res.parkrunId,
						name: res.name,
						milestone,
						eventName: parkrun.name,
						side: nth++ % 2 === 0 ? 'right' : 'left',
					})
				}
			}

			if (cards.length > 0) byDate.set(group.date, cards)
		}

		return byDate
	})

	return (
		<div class={styles.container}>
			<For each={visibleGroups()}>
				{(result) => (
					<div class={styles.results}>
						<h3 class={styles.date}>
							{formatDate(new Date(`${result.date}T00:00:00`))}
						</h3>
						<For each={majorMilestones().get(result.date) ?? []}>
							{(milestone) => <MilestoneCard milestone={milestone} />}
						</For>
						<For each={milestones().get(result.date) ?? []}>
							{(milestone) => <JourneyMilestoneBlock milestone={milestone} />}
						</For>
						<For each={result.races}>
							{(race) => <RaceBlock race={race} guests={props.guests ?? []} />}
						</For>
						<For each={result.parkruns}>
							{(parkrun) => {
								return (
									<DirtBlock>
										<div class={styles.parkrun}>
											<ParkrunName parkrun={parkrun} date={result.date} />
											<ParkrunImage parkrun={parkrun} />
											<ParkrunFlag parkrun={parkrun} />
											<ParkrunExternalLink parkrun={parkrun} />
											<ol>
												<For
													each={[
														...parkrun.results.map((r) => ({
															type: 'member' as const,
															position: r.position,
															data: r,
														})),
														...parkrun.guestResults.map((gr) => ({
															type: 'guest' as const,
															position: gr.position,
															data: gr,
														})),
													].sort((a, b) => a.position - b.position)}
												>
													{(entry) => {
														if (entry.type === 'guest') {
															const gr =
																entry.data as (typeof parkrun.guestResults)[number]
															return (
																<li>
																	<em>
																		<A
																			href={`/guests/${gr.guestParkrunId ?? gr.guestId}`}
																			class={styles.memberLink}
																		>
																			{gr.guestName}
																		</A>
																	</em>
																	<Show when={gr.guestExtra}>
																		{' '}
																		({gr.guestExtra})
																	</Show>{' '}
																	finished in <em>{ordinal(gr.position)}</em>{' '}
																	place with a time of{' '}
																	<em>{formatParkrunTime(gr.time)}</em>
																	<span class={styles.guestTag}>
																		Guest <Emoji emoji="👋" animation="wave" />
																	</span>
																</li>
															)
														}
														const res =
															entry.data as (typeof parkrun.results)[number]
														const resultKey = `${res.parkrunId}:${result.date}:${parkrun.eventId}:${parkrun.eventNumber}`
														const runnerDateKey = `${res.parkrunId}:${result.date}`
														const memberRoute = getMemberRoute(
															res.parkrunId,
															res.name,
														)
														return (
															<li>
																<em>
																	<Show
																		when={memberRoute}
																		fallback={
																			<span>
																				{getRunnerDisplayName(
																					res.parkrunId,
																					res.name,
																				)}
																			</span>
																		}
																	>
																		{(href) => (
																			<A
																				href={href()}
																				class={styles.memberLink}
																			>
																				{getRunnerDisplayName(
																					res.parkrunId,
																					res.name,
																				)}
																			</A>
																		)}
																	</Show>
																</em>{' '}
																finished in <em>{ordinal(res.position)}</em>{' '}
																place with a time of{' '}
																<em>{formatParkrunTime(res.time)}</em>
																<ResultCelebrations
																	data={celebrations()}
																	resultKey={resultKey}
																	runnerDateKey={runnerDateKey}
																	parkrunId={res.parkrunId}
																	date={result.date}
																/>
															</li>
														)
													}}
												</For>
											</ol>
											<Show
												when={
													parkrun.volunteers.length > 0 ||
													parkrun.guestVolunteers.length > 0
												}
											>
												<Show
													when={
														parkrun.results.length > 0 ||
														parkrun.guestResults.length > 0
													}
												>
													<hr class={styles.seperator} />
												</Show>
												<ul class={styles.volunteers}>
													<For each={parkrun.volunteers}>
														{(vol) => {
															const memberRoute = getMemberRoute(
																vol.parkrunId,
																vol.name,
															)
															const translatedRoles = () =>
																joinRoles(vol.roles.map(translateRole))
															return (
																<li>
																	<em>
																		<Show
																			when={memberRoute}
																			fallback={
																				<span>
																					{getRunnerDisplayName(
																						vol.parkrunId,
																						vol.name,
																					)}
																				</span>
																			}
																		>
																			{(href) => (
																				<A
																					href={href()}
																					class={styles.memberLink}
																				>
																					{getRunnerDisplayName(
																						vol.parkrunId,
																						vol.name,
																					)}
																				</A>
																			)}
																		</Show>
																	</em>{' '}
																	volunteered as {translatedRoles()}
																	<VolunteerCelebrations
																		data={celebrations()}
																		parkrunId={vol.parkrunId}
																		date={result.date}
																		eventId={parkrun.eventId}
																		eventNumber={parkrun.eventNumber}
																		roles={vol.roles}
																	/>
																</li>
															)
														}}
													</For>
													<For each={parkrun.guestVolunteers}>
														{(gv) => (
															<li>
																<em>
																	<A
																		href={`/guests/${gv.guestParkrunId ?? gv.guestId}`}
																		class={styles.memberLink}
																	>
																		{gv.guestName}
																	</A>
																</em>
																<Show when={gv.guestExtra}>
																	{' '}
																	({gv.guestExtra})
																</Show>{' '}
																volunteered as{' '}
																{joinRoles(gv.roles.map(translateRole))}
																<span class={styles.guestTag}>
																	Guest <Emoji emoji="👋" animation="wave" />
																</span>
															</li>
														)}
													</For>
												</ul>
											</Show>
											<Show when={parkrun.results.length >= 1}>
												<div class={styles.actions}>
													<A
														href={`/replay/${parkrun.eventId}/${parkrun.eventNumber}`}
														class={styles.replayLink}
													>
														<Emoji emoji="▶" animation="none" /> Watch Replay
													</A>
													<EventPokerHand
														hand={
															pokerHands().get(
																eventHandKey(
																	parkrun.eventId,
																	parkrun.eventNumber,
																),
															)?.hand
														}
														date={result.date}
														class={styles.replayLink}
													/>
												</div>
											</Show>
										</div>
									</DirtBlock>
								)
							}}
						</For>
					</div>
				)}
			</For>
			<Show when={hasMore() && !showAll()}>
				<Button
					onClick={() => {
						setShowAll(true)
						track('list_expanded', { list_name: 'latest_results' })
					}}
				>
					Show all results
				</Button>
			</Show>
		</div>
	)
}

/** The outline of a box with a square notch cut from each corner. */
const NOTCH_OUTLINE = [
	'polygon(',
	'var(--notch) 0, calc(100% - var(--notch)) 0,',
	'calc(100% - var(--notch)) var(--notch), 100% var(--notch),',
	'100% calc(100% - var(--notch)), calc(100% - var(--notch)) calc(100% - var(--notch)),',
	'calc(100% - var(--notch)) 100%, var(--notch) 100%,',
	'var(--notch) calc(100% - var(--notch)), 0 calc(100% - var(--notch)),',
	'0 var(--notch), var(--notch) var(--notch)',
	')',
].join(' ')

/**
 * The same outline with its inside cut away, leaving a `--border` wide ring.
 * The inner path is the outer one pushed in by the border on every edge, and
 * even-odd fill makes it a hole.
 */
const NOTCH_RING = [
	'polygon(evenodd,',
	'var(--notch) 0, calc(100% - var(--notch)) 0,',
	'calc(100% - var(--notch)) var(--notch), 100% var(--notch),',
	'100% calc(100% - var(--notch)), calc(100% - var(--notch)) calc(100% - var(--notch)),',
	'calc(100% - var(--notch)) 100%, var(--notch) 100%,',
	'var(--notch) calc(100% - var(--notch)), 0 calc(100% - var(--notch)),',
	'0 var(--notch), var(--notch) var(--notch), var(--notch) 0,',
	// inner path
	'var(--nb) var(--border), calc(100% - var(--nb)) var(--border),',
	'calc(100% - var(--nb)) var(--nb), calc(100% - var(--border)) var(--nb),',
	'calc(100% - var(--border)) calc(100% - var(--nb)), calc(100% - var(--nb)) calc(100% - var(--nb)),',
	'calc(100% - var(--nb)) calc(100% - var(--border)), var(--nb) calc(100% - var(--border)),',
	'var(--nb) calc(100% - var(--nb)), var(--border) calc(100% - var(--nb)),',
	'var(--border) var(--nb), var(--nb) var(--nb), var(--nb) var(--border)',
	')',
].join(' ')

const styles = {
	date: css({
		fontWeight: 'bold',
		textTransform: 'uppercase',
	}),
	container: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '1.5rem',
	}),
	results: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.5rem',
		textAlign: 'center',
	}),
	parkrun: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.5rem',
		'& em': {
			fontStyle: 'normal',
			fontWeight: 'bold',
		},
	}),
	parkrunName: css({
		fontWeight: 'bold',
		fontSize: '1.5em',
		maxWidth: 'calc(100% - 40px)',
		m: '0 auto',
	}),
	raceSectionTitle: css({
		fontWeight: 'bold',
		fontSize: '1.1em',
		m: '0 0 0.25rem',
	}),
	parkrunNameLink: css({
		color: 'inherit',
		textDecoration: 'none',
		_hover: { textDecoration: 'underline' },
	}),
	journeyDetail: css({
		fontSize: '0.9em',
		opacity: 0.85,
		maxWidth: '36rem',
		m: '0 auto',
	}),
	memberLink: css({
		color: 'inherit',
		textDecoration: 'underline',
	}),
	externalRaceLink: css({
		position: 'absolute',
		top: '0',
		right: '-8px',
		width: '24px',
		height: '24px',
		p: '4px',

		_hover: {
			background: 'var(--overlay-black-10)',
		},
	}),
	/** Just left of the flag (`flag`, below), from its top to the card's foot. */
	flagPole: css({
		fontSize: '32px',
		left: 'calc(4px - 0.125em)',
		// The flag's top row (see `FlagPole`), so it flies from the knob.
		top: 'calc(-29px + 0.225em)',
		// Stood on its footing a few pixels above the foot of the dirt, which
		// ends 8px below the card's words.
		bottom: '-4px',
	}),
	/**
	 * Flying a little above the card: its knob 10px over the top edge, which is
	 * 16px above the words (the card's margin).
	 */
	flag: css({
		position: 'absolute',
		top: '-29px',
		// In from the card's edge, so its pole has room.
		left: '4px',
		fontSize: '32px',
		cursor: 'pointer',
		transition: 'transform 0.2s ease',

		_hover: {
			transform: 'scale(1.2)',
		},
	}),
	volunteers: css({
		listStyle: 'none',
		p: 0,
	}),
	seperator: css({
		border: 'none',
		borderTop: '1px solid var(--overlay-black-12)',
		margin: '0',
	}),
	parkrunImage: css({
		width: '236px',
		maxWidth: '100%',
		margin: '0 auto',
	}),
	actions: css({
		display: 'flex',
		flexWrap: 'wrap',
		justifyContent: 'center',
		gap: '0.5rem',
		mt: '4px',
	}),
	/**
	 * A notched pixel button. `corner-shape: notch` would do this in a line,
	 * but iOS Safari has no support and draws round corners instead, so the
	 * notch is cut with clip-paths on two layers: a fill, and a black ring.
	 * The element itself is unclipped, so the poker cards can hang off it.
	 */
	replayLink: css({
		'--notch': '3px',
		'--border': '2px',
		'--nb': 'calc(var(--notch) + var(--border))',
		position: 'relative',
		isolation: 'isolate',
		display: 'inline-block',
		fontSize: '0.8rem',
		color: 'inherit',
		padding: '4px 12px',
		textDecoration: 'none',
		_before: {
			content: "''",
			position: 'absolute',
			inset: 0,
			zIndex: -1,
			background: 'var(--overlay-black-15)',
			clipPath: NOTCH_OUTLINE,
		},
		_after: {
			content: "''",
			position: 'absolute',
			inset: 0,
			zIndex: -1,
			background: 'var(--color-black)',
			clipPath: NOTCH_RING,
		},
		_hover: { _before: { background: 'var(--overlay-black-30)' } },
	}),
	specialDayTag: css({
		display: 'inline-block',
		fontSize: '0.75rem',
		fontWeight: 'bold',
		background: 'var(--overlay-black-15)',
		border: '2px solid black',
		padding: '4px 10px',
		borderRadius: '4px',
		cornerShape: 'notch',
		margin: '0 auto',
	}),
	guestTag: css({
		display: 'inline-block',
		background: '#FFFC',
		p: '0rem 0.3rem',
		m: '2px 0 2px 4px',
		borderRadius: '2px',
		cornerShape: 'notch',
		fontWeight: 'bold',
		outline: '2px solid #8B5CF6',
		outlineOffset: '-1px',
		color: '#8B5CF6',
	}),
	is5Verst: css({
		position: 'absolute',
		top: 0,
		left: 0,
		width: '35px',
		height: '36px',
	}),
}
