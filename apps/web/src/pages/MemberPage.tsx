import alphabetIcon from '@/assets/misc/alphabet-icon.png'
import dateIcon from '@/assets/misc/date-icon.png'
import graphIcon from '@/assets/misc/graph-icon.png'
import positionIcon from '@/assets/misc/position-icon.png'
import rock1Asset from '@/assets/misc/rock1.png'
import stopwatchIcon from '@/assets/misc/stopwatch-icon.png'
import swedenIcon from '@/assets/misc/sweden-icon.png'
import { BackSignButton } from '@/components/BackSignButton'
import { CharacterImage } from '@/components/CharacterImage'
import { ParkrunHeatmap } from '@/components/ParkrunHeatmap'
import { Button } from '@/components/ui/Button'
import { FieldBlock } from '@/components/ui/FieldBlock'
import { HintBubble } from '@/components/ui/HintBubble'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { PixelStar } from '@/components/ui/PixelStar'
import { LINK_PARKRUN_ID } from '@/data/link'
import { type RunnerName, runners as runnerSignals } from '@/data/runners'
import { track } from '@/utils/analytics'
import { parkrunBarcodeText } from '@/utils/barcode'
import { getEvent } from '@/utils/events'
import { isHalloween } from '@/utils/halloween'
import { clearMe, me, setMe } from '@/utils/me'
import { getMemberRoute, getRunnerKeyFromRouteName } from '@/utils/memberRoute'
import { formatDate, formatName, parseTimeToSeconds } from '@/utils/misc'
import { snowyAsset } from '@/utils/snow'
import { PARKRUN_EVENTS } from '@shared/parkrun-events'
import { A, useParams } from '@solidjs/router'
import { css } from '@style/css'
import {
	For,
	Show,
	createEffect,
	createMemo,
	createSignal,
	on,
	onCleanup,
} from 'solid-js'
import {
	type CelebrationData,
	CelebrationPill,
	getCelebrationTags,
	getOrBuildCelebrationData,
	getVolunteerCelebrationTags,
} from '../components/ResultCelebrations'
import { DirtBlock } from '../components/ui/DirtBlock'
import type {
	RaceItem,
	RunResultItem,
	Runner,
	VolunteerItem,
} from '../utils/api'
import { Barcode } from './BarcodePage'
import { NotFoundPage } from './NotFoundPage'
import { RunnerSummaryStat } from './RunnerSummaryStat'

interface MemberPageProps {
	results: RunResultItem[]
	runners: Runner[]
	volunteers: VolunteerItem[]
	races?: RaceItem[]
	celebrationData?: CelebrationData
}

interface CelebrationOccurrence {
	event: string
	eventName: string
	eventNumber: number
	date: string
	time: string
}

interface GroupedCelebration {
	name: string
	emoji: string
	color: string
	description: string
	otherRunnerId?: string
	balloons?: number
	occurrences: CelebrationOccurrence[]
}

function isPbCelebration(name: string) {
	return (
		name === 'New PB!' || (name.startsWith('New ') && name.endsWith(' PB!'))
	)
}

function shouldShowCelebrationTime(name: string) {
	return (
		isPbCelebration(name) ||
		name === 'Palindrome!' ||
		name.endsWith('Palindrome Pal')
	)
}

/**
 * A long stretch of time, e.g. "2d 10h 6m 5s", from the largest unit that
 * isn't zero.
 */
function TotalTime(props: { seconds: number }) {
	const parts = () => {
		const all: [number, string][] = [
			[Math.floor(props.seconds / 86400), 'd'],
			[Math.floor((props.seconds % 86400) / 3600), 'h'],
			[Math.floor((props.seconds % 3600) / 60), 'm'],
			[Math.floor(props.seconds % 60), 's'],
		]
		const first = all.findIndex(([value]) => value > 0)
		return first === -1 ? all.slice(-1) : all.slice(first)
	}
	// In pairs, so a narrow box breaks it as "2d 10h" over "6m 14s".
	const lines = () => {
		const all = parts()
		const split = all.length > 2 ? all.length - 2 : all.length
		return [all.slice(0, split), all.slice(split)].filter((p) => p.length)
	}
	return (
		<div class={styles.totalTimeBox}>
			<span class={styles.totalTime}>
				<For each={lines()}>
					{(line, lineIndex) => (
						<>
							{lineIndex() > 0 && ' '}
							<span class={styles.totalTimeLine}>
								<For each={line}>
									{([value, unit], index) => (
										<>
											{index() > 0 && ' '}
											{value}
											<span class={styles.totalTimeUnit}>{unit}</span>
										</>
									)}
								</For>
							</span>
						</>
					)}
				</For>
			</span>
		</div>
	)
}

const STAT_MIN_WIDTH = 140
const STAT_GAP = 8

/**
 * As many columns as fit, then as few as still need that many rows, so the
 * rows come out even: eight stats that would go six and two go four and four.
 */
function balancedColumns(count: number, width: number) {
	const fit = Math.max(
		1,
		Math.floor((width + STAT_GAP) / (STAT_MIN_WIDTH + STAT_GAP)),
	)
	const rows = Math.ceil(count / Math.min(fit, count))
	return Math.ceil(count / rows)
}

/** Volunteering is only scraped from these parkruns' results pages. */
function volunteerNote() {
	const names = PARKRUN_EVENTS.map(
		({ eventId }) => getEvent(eventId)?.name ?? eventId,
	)
	const list =
		names.length > 1
			? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
			: names[0]
	return `Only counts volunteering at the parkruns we track: ${list}`
}

function secondsToMMSS(seconds: number) {
	const minutes = Math.floor(seconds / 60)
	const remainingSeconds = seconds % 60
	return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
}

function AchievementItem(props: { celebration: GroupedCelebration }) {
	const [showMore, setShowMore] = createSignal(false)
	const latest = () => props.celebration.occurrences[0]
	const earlier = () => props.celebration.occurrences.slice(1)
	const showTime = () => shouldShowCelebrationTime(props.celebration.name)

	return (
		<li class={styles.listItem}>
			<div class={styles.celebrationLine}>
				<CelebrationPill
					tag={{
						label: props.celebration.name,
						emoji: props.celebration.emoji,
						color: props.celebration.color,
						description: props.celebration.description,
						otherRunnerId: props.celebration.otherRunnerId,
						balloons: props.celebration.balloons,
					}}
				/>
				<Show when={props.celebration.occurrences.length > 1}>
					{' '}
					× {props.celebration.occurrences.length}
				</Show>
			</div>
			<div class={styles.celebrationDescription}>
				{props.celebration.description}
			</div>

			<Show when={latest()}>
				<div>
					<Show when={showTime()}>
						<strong>{latest().time}</strong> -{' '}
					</Show>
					Achieved at{' '}
					<A href={`/event/${latest().event}`} class={styles.link}>
						{latest().eventName}
					</A>{' '}
					#{latest().eventNumber} on{' '}
					{formatDate(new Date(`${latest().date}T00:00:00`))}
					<Show when={props.celebration.occurrences.length > 1 && !showMore()}>
						<div>
							<button
								class={styles.showMoreInline}
								type="button"
								onClick={() => {
									setShowMore(true)
									track('list_expanded', { list_name: 'member_celebration' })
								}}
							>
								Show more
							</button>
						</div>
					</Show>
				</div>

				<Show when={showMore()}>
					<For each={earlier()}>
						{(occurrence) => (
							<div>
								<Show when={showTime()}>
									<strong>{occurrence.time}</strong> -{' '}
								</Show>
								Achieved at{' '}
								<A href={`/event/${occurrence.event}`} class={styles.link}>
									{occurrence.eventName}
								</A>{' '}
								#{occurrence.eventNumber} on{' '}
								{formatDate(new Date(`${occurrence.date}T00:00:00`))}
							</div>
						)}
					</For>
				</Show>
			</Show>
		</li>
	)
}

export function MemberPage(props: MemberPageProps) {
	const params = useParams<{ name: string }>()

	const runnerKey = createMemo(
		() => getRunnerKeyFromRouteName(params.name) ?? '',
	)
	const runnerSignal = createMemo(
		() => runnerSignals[runnerKey() as RunnerName],
	)
	const runnerData = createMemo(() => runnerSignal()?.[0]())
	// Link has no parkrun id; his hand-kept record (data/link) uses a made-up one.
	const runnerId = createMemo(() =>
		runnerKey() === 'link' ? LINK_PARKRUN_ID : (runnerData()?.id ?? ''),
	)

	const runnerResults = createMemo(() =>
		props.results.filter((result) => result.parkrunId === runnerId()),
	)
	const totalRuns = createMemo(
		() =>
			props.runners.find((runner) => runner.parkrunId === runnerId())
				?.totalRuns ?? runnerResults().length,
	)
	const totalJuniorRuns = createMemo(
		() =>
			props.runners.find((runner) => runner.parkrunId === runnerId())
				?.totalJuniorRuns ?? 0,
	)
	const totalRunsAtHaga = createMemo(
		() =>
			runnerResults().filter(
				(result) => result.event === 'haga' && result.parkrunId === runnerId(),
			).length,
	)
	const totalEvents = createMemo(
		() => new Set(runnerResults().map((result) => result.event)).size,
	)
	const totalTimeRunning = createMemo(() => {
		let seconds = 0
		for (const result of runnerResults()) {
			const time = parseTimeToSeconds(result.time)
			if (Number.isFinite(time)) seconds += time
		}
		return seconds
	})
	const [statsWidth, setStatsWidth] = createSignal(0)
	const watchStatsWidth = (el: HTMLDivElement) => {
		const observer = new ResizeObserver(([entry]) =>
			setStatsWidth(entry.contentRect.width),
		)
		observer.observe(el)
		onCleanup(() => observer.disconnect())
	}
	// Total, Haga, Events, Time, Volunteers, Runs with, Finishes with, + juniors
	const statCount = () => 7 + (totalJuniorRuns() > 0 ? 1 : 0)
	const statBasis = () => {
		if (!statsWidth()) return {}
		const columns = balancedColumns(statCount(), statsWidth())
		return {
			'--stat-basis': `calc((100% - ${(columns - 1) * STAT_GAP}px) / ${columns} - 0.1px)`,
		}
	}
	const totalVolunteers = createMemo(
		() => props.volunteers.filter((v) => v.parkrunId === runnerId()).length,
	)
	const runnerNameById = createMemo(() => {
		const map = new Map<string, string>()
		for (const [, [runner]] of Object.entries(runnerSignals)) {
			const data = runner()
			if (data.id) map.set(data.id, data.name)
		}

		for (const runner of props.runners) {
			if (!map.has(runner.parkrunId))
				map.set(runner.parkrunId, formatName(runner.name))
		}

		return map
	})
	const eventResultsMap = createMemo(() => {
		const map = new Map<string, RunResultItem[]>()
		for (const result of props.results) {
			const eventKey = `${result.date}:${result.event}:${result.eventNumber}`
			if (!map.has(eventKey)) map.set(eventKey, [])
			map.get(eventKey)?.push(result)
		}
		return map
	})

	const toDisplayTime = (time: string) => {
		const seconds = parseTimeToSeconds(time)
		if (!Number.isFinite(seconds)) return time
		return secondsToMMSS(seconds)
	}

	const oftenRunsWith = (withinSeconds: number) =>
		createMemo(() => {
			if (!runnerId() || runnerResults().length === 0) return '-'

			const nearbyCounts = new Map<string, number>()

			for (const myResult of runnerResults()) {
				const mySeconds = parseTimeToSeconds(myResult.time)
				if (!Number.isFinite(mySeconds)) continue

				const eventKey = `${myResult.date}:${myResult.event}:${myResult.eventNumber}`
				const eventResults = eventResultsMap().get(eventKey) ?? []

				for (const otherResult of eventResults) {
					if (otherResult.parkrunId === myResult.parkrunId) continue

					if (withinSeconds !== Number.POSITIVE_INFINITY) {
						const otherSeconds = parseTimeToSeconds(otherResult.time)
						if (!Number.isFinite(otherSeconds)) continue
						if (Math.abs(otherSeconds - mySeconds) > withinSeconds) continue
					}

					nearbyCounts.set(
						otherResult.parkrunId,
						(nearbyCounts.get(otherResult.parkrunId) ?? 0) + 1,
					)
				}
			}

			if (nearbyCounts.size === 0) return 'Unknown'

			let bestParkrunId = ''
			let bestCount = -1

			for (const [otherParkrunId, count] of nearbyCounts.entries()) {
				if (count > bestCount) {
					bestParkrunId = otherParkrunId
					bestCount = count
					continue
				}

				if (count === bestCount) {
					const currentName = runnerNameById().get(otherParkrunId) ?? ''
					const bestName = runnerNameById().get(bestParkrunId) ?? ''
					if (currentName.localeCompare(bestName) < 0) {
						bestParkrunId = otherParkrunId
					}
				}
			}

			const bestName = runnerNameById().get(bestParkrunId) ?? ''
			if (!bestName) return 'Unknown'

			const countText = `${bestCount} ${bestCount === 1 ? 'time' : 'times'}`

			const memberRoute = getMemberRoute(bestParkrunId, bestName)
			if (!memberRoute) return `${bestName} (${countText})`

			return (
				<>
					<A href={memberRoute} class={styles.link}>
						{bestName}
					</A>
					<br />
					{countText}
				</>
			)
		})

	const celebrationData = createMemo(
		() =>
			props.celebrationData ??
			getOrBuildCelebrationData(props.results, props.runners),
	)

	const groupedCelebrations = createMemo<GroupedCelebration[]>(() => {
		const groups = new Map<string, GroupedCelebration>()

		for (const result of runnerResults()) {
			const resultKey = `${result.parkrunId}:${result.date}:${result.event}:${result.eventNumber}`
			const runnerDateKey = `${result.parkrunId}:${result.date}`
			const tags = getCelebrationTags({
				data: celebrationData(),
				resultKey,
				runnerDateKey,
				parkrunId: result.parkrunId,
				date: result.date,
			})

			for (const tag of tags) {
				const key = `${tag.label}:${tag.emoji}:${tag.description}`
				const existing = groups.get(key)
				const occurrence = {
					event: result.event,
					eventName: result.eventName,
					eventNumber: result.eventNumber,
					date: result.date,
					time: toDisplayTime(result.time),
				}

				if (!existing) {
					groups.set(key, {
						name: tag.label,
						emoji: tag.emoji,
						color: tag.color,
						description: tag.description,
						otherRunnerId: tag.otherRunnerId,
						balloons: tag.balloons,
						occurrences: [occurrence],
					})
					continue
				}

				existing.occurrences.push(occurrence)
			}
		}

		// Volunteer celebrations
		const runnerVols = props.volunteers.filter(
			(v) => v.parkrunId === runnerId(),
		)
		for (const vol of runnerVols) {
			const tags = getVolunteerCelebrationTags(
				celebrationData(),
				vol.parkrunId,
				vol.date,
				vol.event,
				vol.eventNumber,
				vol.roles,
			)

			for (const tag of tags) {
				const key = `${tag.label}:${tag.emoji}:${tag.description}`
				const existing = groups.get(key)
				const occurrence = {
					event: vol.event,
					eventName: vol.eventName,
					eventNumber: vol.eventNumber,
					date: vol.date,
					time: '',
				}

				if (!existing) {
					groups.set(key, {
						name: tag.label,
						emoji: tag.emoji,
						color: tag.color,
						description: tag.description,
						occurrences: [occurrence],
					})
					continue
				}

				existing.occurrences.push(occurrence)
			}
		}

		return Array.from(groups.values())
			.map((group) => ({
				...group,
				occurrences: [...group.occurrences].sort((a, b) =>
					b.date.localeCompare(a.date),
				),
			}))
			.sort((a, b) => a.name.localeCompare(b.name))
	})

	const pbCelebrations = createMemo(() =>
		groupedCelebrations()
			.filter((item) => isPbCelebration(item.name))
			.sort((a, b) => {
				if (a.name === 'New Junior PB!' && b.name === 'New PB!') return 1
				if (a.name === 'New PB!' && b.name === 'New Junior PB!') return -1
				if (a.name === 'New Junior PB!' && b.name !== 'New PB!') return -1
				if (a.name !== 'New PB!' && b.name === 'New Junior PB!') return 1
				if (a.name === 'New PB!' && b.name !== 'New PB!') return -1
				if (a.name !== 'New PB!' && b.name === 'New PB!') return 1
				return a.name.localeCompare(b.name)
			}),
	)
	const nonPbCelebrations = createMemo(() => {
		const items = groupedCelebrations()
			.filter((item) => !isPbCelebration(item.name))
			.sort((a, b) => {
				const latestA = a.occurrences[0]?.date ?? ''
				const latestB = b.occurrences[0]?.date ?? ''
				if (latestA !== latestB) return latestB.localeCompare(latestA)
				return a.name.localeCompare(b.name)
			})

		if (runnerKey() === 'link') {
			items.unshift(
				{
					name: 'Be a good boy',
					emoji: '🐶',
					color: '#22b9ef',
					description: 'Achieved everyday!',
					occurrences: [],
				},
				{
					name: 'Pee on the Haga sign',
					emoji: '🚽',
					color: 'var(--gold-warm)',
					description: 'Literally pee on the purple Haga sign',
					occurrences: [
						{
							event: 'haga',
							eventName: 'Haga',
							eventNumber: 422,
							date: '2026-09-19',
							time: '',
						},
					],
				},
			)
		}

		return items
	})

	const name = createMemo(() => {
		if (!runnerData()) return ''
		const possibleNames = runnerData()?.altNames ?? [runnerData().name]
		return possibleNames[Math.floor(Math.random() * possibleNames.length)]
	})

	// "This is me": stars a member, unstars them on their own page, and on
	// anyone else's swaps the star over to them.
	const isMe = createMemo(() => me() === runnerKey())
	/** Who's starred, when it's someone other than this page's member */
	const otherMe = createMemo(() => {
		const key = me()
		if (!key || isMe()) return null
		return runnerSignals[key]?.[0]()?.name ?? null
	})
	const [starPromptOpen, setStarPromptOpen] = createSignal(false)
	const [showSwapped, setShowSwapped] = createSignal(false)

	const confirmStar = () => {
		setStarPromptOpen(false)
		if (isMe()) {
			clearMe()
			track('member_unstarred')
		} else if (otherMe()) {
			setMe(runnerKey() as RunnerName, { hint: false })
			setShowSwapped(true)
			track('member_starred', { is_swap: true })
		} else {
			setMe(runnerKey() as RunnerName)
			track('member_starred', { is_swap: false })
		}
	}

	// "Profile swapped" bows out on its own, and doesn't follow to the next page
	createEffect(() => {
		if (!showSwapped()) return
		const timer = setTimeout(() => setShowSwapped(false), 3000)
		onCleanup(() => clearTimeout(timer))
	})
	createEffect(on(runnerKey, () => setShowSwapped(false), { defer: true }))

	const starLabel = () =>
		isMe()
			? "That's me"
			: otherMe()
				? 'Swap your profile to here'
				: 'Is this you?'

	return (
		<Show when={runnerData()} fallback={<NotFoundPage />}>
			{(runner) => (
				<div class={styles.container}>
					<FieldBlock
						title={name()}
						signType={isHalloween() ? 'tombstone' : 'purple'}
					>
						<button
							type="button"
							class={styles.starButton}
							aria-pressed={isMe()}
							aria-label={starLabel()}
							title={starLabel()}
							onClick={() => {
								setShowSwapped(false)
								setStarPromptOpen(true)
							}}
						>
							<PixelStar off={!isMe()} />
							<Show when={showSwapped()}>
								<HintBubble align="start">Profile swapped</HintBubble>
							</Show>
						</button>
						<Show when={starPromptOpen()}>
							<Modal
								title={
									isMe()
										? 'Not you?'
										: otherMe()
											? 'Swap profile?'
											: 'Is this you?'
								}
								onClose={() => setStarPromptOpen(false)}
							>
								<div class={styles.starPrompt}>
									<p>
										{isMe()
											? `Disconnect ${runner().name} as you? The Profile button goes from the bottom bar.`
											: otherMe()
												? `Swap your profile from ${otherMe()} to ${runner().name}? The Profile button in the bottom bar will come here instead.`
												: `Are you ${runner().name}? You'll get a Profile button in the bottom bar that always comes back here.`}
									</p>
									<p class={styles.starPromptNote}>
										Only remembered on this device.
									</p>
									<div class={styles.starPromptButtons}>
										<Button onClick={confirmStar}>
											{isMe()
												? 'Disconnect'
												: otherMe()
													? 'Swap'
													: "Yes, it's me"}
										</Button>
										<Button onClick={() => setStarPromptOpen(false)}>
											{isMe() || otherMe() ? 'Keep' : 'No'}
										</Button>
									</div>
								</div>
							</Modal>
						</Show>
						<A href="./graph" class={styles.rockButton}>
							<img src={snowyAsset(rock1Asset)} width={59} alt="" />
							<img
								src={graphIcon}
								class={styles.rockButtonIcon}
								alt="View graph"
							/>
							<span class={styles.rockButtonText}>View graph</span>
						</A>

						<div class={styles.runnerSummary}>
							<CharacterImage
								runner={runner()}
								pose="sitting"
								zombie={isHalloween()}
							/>

							<div
								class={styles.runnerSummaryStats}
								ref={watchStatsWidth}
								style={statBasis()}
							>
								<RunnerSummaryStat label="Total runs">
									{totalRuns()}
								</RunnerSummaryStat>
								{totalJuniorRuns() > 0 && (
									<RunnerSummaryStat label="Junior runs">
										{totalJuniorRuns()}
									</RunnerSummaryStat>
								)}
								<RunnerSummaryStat label="Haga runs">
									{totalRunsAtHaga()}
								</RunnerSummaryStat>
								<RunnerSummaryStat label="Events">
									{totalEvents()}
								</RunnerSummaryStat>
								<RunnerSummaryStat label="Time running">
									<TotalTime seconds={totalTimeRunning()} />
								</RunnerSummaryStat>
								<RunnerSummaryStat label="Volunteers" info={volunteerNote()}>
									{totalVolunteers()}
								</RunnerSummaryStat>
								<RunnerSummaryStat label="Runs with" type="text">
									{oftenRunsWith(Number.POSITIVE_INFINITY)()}
								</RunnerSummaryStat>
								<RunnerSummaryStat label="Finishes with" type="text">
									{oftenRunsWith(30)()}
								</RunnerSummaryStat>
							</div>
							{runner().id && (
								<div class={styles.summaryFooter}>
									<A href="./barcode" class={styles.barcodeButton}>
										<Barcode
											text={parkrunBarcodeText(runner().id)}
											class={styles.barcodeButtonBars}
										/>
										Barcode
									</A>
									<div class={styles.parkrunBlock}>
										<a
											href={`https://www.parkrun.se/parkrunner/${runner().id}/all`}
											target="_blank"
											rel="noopener noreferrer"
										>
											<span class={styles.link}>
												View {name()} on parkrun.se
											</span>
											&nbsp;&nbsp;
											<Icon name="external" size="small" />
										</a>
										<div>
											ID: <strong>A{runner().id}</strong>
										</div>
									</div>
								</div>
							)}
						</div>
					</FieldBlock>

					<ParkrunHeatmap
						parkrunId={runnerId()}
						results={props.results}
						volunteers={props.volunteers}
						races={props.races}
					/>

					<div class={styles.twoColumnGrid}>
						{/* Compare with another runner */}
						<DirtBlock title="Compare">
							<div class={styles.compareGrid}>
								<For
									each={Object.entries(runnerSignals).filter(
										([key, [signal]]) =>
											key !== runnerKey() &&
											key !== 'link' &&
											Boolean(signal().frames.face?.[0]),
									)}
								>
									{([key, [signal]]) => {
										const other = signal()
										return (
											<A
												href={`/compare/${runnerKey()}/${key.toLowerCase()}`}
												class={styles.compareLink}
											>
												<img
													src={other.frames.face?.[0]}
													class={styles.compareFace}
													alt={other.name}
												/>
												<span class={styles.compareName}>{other.name}</span>
											</A>
										)
									}}
								</For>
							</div>
						</DirtBlock>

						<DirtBlock title="Challenge Tracking">
							<div class={styles.challengeGrid}>
								<A href="./alphabet" class={styles.challengeLink}>
									<img src={snowyAsset(rock1Asset)} width={59} alt="" />
									<img src={alphabetIcon} class={styles.challengeIcon} alt="" />
									<span class={styles.challengeName}>Alphabet</span>
								</A>

								<A href="./stopwatch" class={styles.challengeLink}>
									<img src={snowyAsset(rock1Asset)} width={59} alt="" />
									<img
										src={stopwatchIcon}
										class={styles.challengeIcon}
										alt=""
									/>
									<span class={styles.challengeName}>Stopwatch Bingo</span>
								</A>

								<A href="./position" class={styles.challengeLink}>
									<img src={snowyAsset(rock1Asset)} width={59} alt="" />
									<img src={positionIcon} class={styles.challengeIcon} alt="" />
									<span class={styles.challengeName}>Position Bingo</span>
								</A>

								<A href="./dates" class={styles.challengeLink}>
									<img src={snowyAsset(rock1Asset)} width={59} alt="" />
									<img src={dateIcon} class={styles.challengeIcon} alt="" />
									<span class={styles.challengeName}>Date Bingo</span>
								</A>

								{/* No pixel icon drawn for this one yet, so it wears the flag
								    at the size the others' art sits at. */}
								<A href="./sweden" class={styles.challengeLink}>
									<img src={snowyAsset(rock1Asset)} width={59} alt="" />
									<img src={swedenIcon} class={styles.challengeIcon} alt="" />
									<span class={styles.challengeName}>Svenskspringare</span>
								</A>
							</div>
						</DirtBlock>
					</div>

					<div class={styles.twoColumnGrid}>
						<DirtBlock title="Celebrations">
							<Show
								when={nonPbCelebrations().length > 0}
								fallback={<p>No celebrations yet.</p>}
							>
								<ul class={styles.list}>
									<For each={nonPbCelebrations()}>
										{(celebration) => (
											<AchievementItem celebration={celebration} />
										)}
									</For>
								</ul>
							</Show>
						</DirtBlock>

						<DirtBlock title="PBs">
							<Show
								when={pbCelebrations().length > 0}
								fallback={<p>No PBs yet.</p>}
							>
								<ul class={styles.list}>
									<For each={pbCelebrations()}>
										{(celebration) => (
											<AchievementItem celebration={celebration} />
										)}
									</For>
								</ul>
							</Show>
						</DirtBlock>
					</div>
					<BackSignButton />
				</div>
			)}
		</Show>
	)
}

const styles = {
	container: css({
		width: 'calc(100% - 2rem)',
		maxWidth: '1200px',
		margin: '1rem auto',
		display: 'flex',
		flexDirection: 'column',
		gap: '1.5rem',
	}),
	runnerSummary: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.5rem',
		alignItems: 'center',
	}),
	personalBest: css({
		minWidth: '80%',
		fontSize: '1.2rem',
		textAlign: 'center',
	}),
	personalBestValue: css({
		fontSize: '2rem',
		fontWeight: 'bold',
	}),
	personalBestDetails: css({
		fontSize: '1rem',
		fontWeight: 'normal',
	}),
	/**
	 * Two 1.5rem lines in a narrow box, one 2rem line in a wide one: the same
	 * 3rem as the stats beside it either way.
	 */
	totalTimeBox: css({
		containerType: 'inline-size',
	}),
	// Both sizes sit in a query: a plain lineHeight here can come later in
	// the stylesheet than the query's and win.
	totalTime: css({
		display: 'flex',
		flexWrap: 'wrap',
		justifyContent: 'center',
		alignContent: 'center',
		columnGap: '0.25em',
		height: '3rem',
		'@container (width < 170px)': {
			fontSize: '1.5rem',
			lineHeight: '1.5rem',
		},
		'@container (width >= 170px)': {
			fontSize: '2rem',
			lineHeight: '3rem',
		},
	}),
	totalTimeLine: css({
		whiteSpace: 'nowrap',
		// Each pair on its own line in a narrow box, even when both would fit.
		'@container (width < 170px)': {
			flexBasis: '100%',
		},
	}),
	totalTimeUnit: css({
		fontSize: '0.6em',
		lineHeight: '0',
	}),
	runnerSummaryStats: css({
		display: 'flex',
		gap: `${STAT_GAP}px`,
		alignItems: 'stretch',
		width: '100%',
		flexWrap: 'wrap',
		// After the barcode, which moves up under the character on a phone
		'@media (max-width: 768px)': {
			order: 1,
		},
	}),
	twoColumnGrid: css({
		display: 'grid',
		gridTemplateColumns: '1fr 1fr',
		gap: '1.5rem',
		alignItems: 'start',
		'@media (max-width: 768px)': {
			gridTemplateColumns: '1fr',
		},
	}),
	heading: css({
		fontSize: '2rem',
		m: 0,
	}),
	list: css({
		listStyle: 'none',
		p: 0,
		m: 0,
		display: 'flex',
		flexDirection: 'column',
		gap: '1rem',
	}),
	listItem: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.25rem',
	}),
	celebrationLine: css({
		display: 'flex',
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
		gap: '0.25rem',
	}),
	celebrationDescription: css({
		fontWeight: 'bold',
	}),
	showMoreInline: css({
		border: 'none',
		background: 'transparent',
		padding: 0,
		margin: 0,
		color: 'inherit',
		textDecoration: 'underline',
		cursor: 'pointer',
		font: 'inherit',
	}),
	link: css({
		color: 'inherit',
		textDecoration: 'underline',
		fontWeight: 'bold',
	}),
	rockButton: css({
		position: 'absolute',
		top: '-15px',
		right: '0.5rem',

		transformOrigin: 'center',
		transition: 'filter 0.2s ease',
		_hover: {
			filter: 'brightness(1.2)',
		},
	}),
	starButton: css({
		display: 'none',
		position: 'absolute',
		top: '-4px',
		left: '0.5rem',
		zIndex: 1,
		alignItems: 'center',
		justifyContent: 'center',
		width: '32px',
		height: '32px',
		padding: 0,
		border: '1px solid var(--overlay-black-20)',
		borderRadius: '2px',
		cornerShape: 'notch',
		background: 'var(--color-white)',
		cursor: 'pointer',
		transition: 'filter 0.2s ease',
		_hover: {
			filter: 'brightness(0.94)',
		},
		// The Profile button it unlocks only exists in the mobile nav
		'@media (max-width: 768px)': {
			display: 'flex',
		},
	}),
	starPrompt: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.75rem',
		textAlign: 'center',
		'& p': { margin: 0 },
	}),
	starPromptNote: css({
		fontSize: '0.8rem',
		opacity: 0.7,
	}),
	starPromptButtons: css({
		display: 'flex',
		flexWrap: 'wrap',
		justifyContent: 'center',
		gap: '0.75rem',
	}),
	rockButtonIcon: css({
		position: 'absolute',
		top: '40%',
		left: '45%',
		transform: 'translate(-50%, -50%)',
	}),
	rockButtonText: css({
		position: 'absolute',
		fontSize: '0.75rem',
	}),
	challengeGrid: css({
		display: 'flex',
		flexWrap: 'wrap',
		gap: '1.5rem',
		justifyContent: 'center',
	}),
	challengeLink: css({
		position: 'relative',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.2rem',
		textDecoration: 'none',
		color: 'inherit',
		transition: 'transform 0.15s ease, filter 0.2s ease',
		_hover: {
			transform: 'scale(1.1)',
			filter: 'brightness(1.2)',
		},
	}),
	challengeIcon: css({
		position: 'absolute',
		top: '12px',
		left: '50%',
		transform: 'translate(-50%, -50%)',
	}),
	challengeName: css({
		fontSize: '0.8rem',
	}),
	compareGrid: css({
		display: 'flex',
		flexWrap: 'wrap',
		gap: '0.75rem',
		justifyContent: 'center',
	}),
	compareLink: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.2rem',
		textDecoration: 'none',
		color: 'inherit',
		transition: 'transform 0.15s ease',
		_hover: {
			transform: 'scale(1.1)',
		},
	}),
	compareFace: css({
		width: 'auto',
		height: '40px',
		imageRendering: 'pixelated',
	}),
	compareName: css({
		fontSize: '0.7rem',
		opacity: 0.8,
	}),
	summaryFooter: css({
		display: 'flex',
		justifyContent: 'space-between',
		alignItems: 'flex-end',
		gap: '0.5rem',
		width: '100%',
		// On a phone the barcode sits under the character, so the footer's
		// pieces join the summary's column and are ordered there
		'@media (max-width: 768px)': {
			display: 'contents',
		},
	}),
	barcodeButton: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.5rem',
		backgroundColor: 'var(--overlay-black-10)',
		p: '4px 12px',
		mb: '-8px',
		borderRadius: '4px',
		cornerShape: 'notch',
		color: 'inherit',
		fontWeight: 'bold',
		textDecoration: 'none',
		_hover: { backgroundColor: 'var(--overlay-black-25)' },
		'@media (max-width: 768px)': {
			mb: 0,
		},
	}),
	barcodeButtonBars: css({
		width: '36px',
		height: '18px',
	}),
	parkrunBlock: css({
		bottom: '20px',
		right: '20px',
		backgroundColor: 'var(--overlay-black-10)',
		p: '4px 12px',
		mb: '-8px',
		zIndex: 1,
		alignSelf: 'flex-end',
		borderRadius: '4px',
		cornerShape: 'notch',
		'@media (max-width: 768px)': {
			order: 2,
		},
	}),
}
