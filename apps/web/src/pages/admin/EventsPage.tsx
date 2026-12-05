import { AdminAvatar } from '@/components/admin/AdminAvatar'
import { AdminButton } from '@/components/admin/AdminButton'
import {
	AdminDropdown,
	AdminDropdownItem,
} from '@/components/admin/AdminDropdown'
import { AdminInput } from '@/components/admin/AdminInput'
import { AdminSelect } from '@/components/admin/AdminSelect'
import { AdminToolbar } from '@/components/admin/AdminToolbar'
import { GuestAvatar } from '@/components/admin/GuestAvatar'
import { Checkbox } from '@/components/ui/Checkbox'
import { DirtBlock } from '@/components/ui/DirtBlock'
import { Icon } from '@/components/ui/Icon'
import { Table as AdminTable } from '@/components/ui/Table'
import { Tooltip } from '@/components/ui/Tooltip'
import { type RunnerName, runners } from '@/data/runners'
import {
	type Guest,
	type Race,
	type RaceAttendee,
	type RaceGuest,
	createRace,
	deleteRace,
	fetchAdminGuests,
	fetchRaces,
	updateRace,
} from '@/utils/adminApi'
import type { CharacterSpriteProps } from '@/utils/createRunnerFrames'
import { fetchAdminLiveList } from '@/utils/live'
import { PARKRUN_TRIP_TYPE } from '@shared/calendar/parkrun-trips'
import {
	type RecurrenceSource,
	describeRecurrence,
	repeatsOnOrAfter,
} from '@shared/calendar/recurrence'
import { useNavigate } from '@solidjs/router'
import { css } from '@style/css'
import {
	type Component,
	For,
	Show,
	createMemo,
	createResource,
	createSignal,
} from 'solid-js'
import { EventModal } from './EventModal'

export const EVENT_TYPES = [
	{
		groupName: 'parkrun',
		types: [PARKRUN_TRIP_TYPE, 'Former Parkrun', 'Reverse Parkrun'],
	},
	{
		groupName: 'Social',
		types: ['Track and Food', 'Other Social'],
	},
	{
		groupName: 'Race',
		types: [
			'5km',
			'10km',
			'Marathon',
			'Half Marathon',
			'Ultra',
			'Trail',
			'Backyard Ultra',
			'Triathlon',
			'Other Race',
		],
	},
	{
		groupName: 'Misc',
		types: ['Parkrun Test Event', '5 вёрст', 'Other'],
	},
] as const

type SortKey = 'date' | 'name' | 'type' | 'attendees' | 'public' | 'major'
type SortDir = 'asc' | 'desc'
type EventDateFilter = 'all' | 'past' | 'upcoming'

const allRunnerKeys = Object.keys(runners) as RunnerName[]

export const EventsPage: Component = () => {
	const [sortKey, setSortKey] = createSignal<SortKey>('date')
	const [sortDir, setSortDir] = createSignal<SortDir>('asc')

	// Filters
	const [filterType, setFilterType] = createSignal('')
	const [filterCalendar, setFilterCalendar] = createSignal('')
	const [filterPublic, setFilterPublic] = createSignal('')
	const [filterAttendee, setFilterAttendee] = createSignal('')
	const [filterEventDate, setFilterEventDate] =
		createSignal<EventDateFilter>('upcoming')
	const [searchName, setSearchName] = createSignal('')

	const [races, { refetch }] = createResource(
		() => ({ includeOld: filterEventDate() !== 'upcoming' }),
		(opts) => fetchRaces(opts.includeOld),
	)

	const [guests] = createResource(fetchAdminGuests)
	const navigate = useNavigate()
	/** Which events are live events, and where each is up to. */
	const [liveEvents] = createResource(async () => {
		const list = await fetchAdminLiveList()
		return new Map(list.map((l) => [l.raceId, l.status]))
	})
	const LIVE_BADGE = { setup: '📡', live: '🔴 Live', finished: '📡✓' } as const

	const [filtersOpen, setFiltersOpen] = createSignal(window.innerWidth > 900)
	const [modalOpen, setModalOpen] = createSignal(false)
	const [editingRace, setEditingRace] = createSignal<Race | null>(null)
	const [duplicating, setDuplicating] = createSignal(false)

	const filteredRaces = createMemo(() => {
		let list = races() ?? []

		const typeVal = filterType()
		if (typeVal) list = list.filter((r) => (r.type ?? '') === typeVal)

		const calVal = filterCalendar()
		if (calVal === 'yes') list = list.filter((r) => r.majorEvent)
		else if (calVal === 'no') list = list.filter((r) => !r.majorEvent)

		const pubVal = filterPublic()
		if (pubVal === 'yes') list = list.filter((r) => r.public)
		else if (pubVal === 'no') list = list.filter((r) => !r.public)

		const attendeeVal = filterAttendee()
		if (attendeeVal)
			list = list.filter((r) =>
				r.attendees.some((a) => a.runnerId === attendeeVal),
			)

		const eventDateVal = filterEventDate()
		if (eventDateVal !== 'all') {
			const now = new Date()
			const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

			// A repeating event's date is where the series began, so it counts as
			// upcoming for as long as it still comes round.
			if (eventDateVal === 'past') {
				list = list.filter((r) => !repeatsOnOrAfter(r, today))
			} else {
				list = list.filter((r) => repeatsOnOrAfter(r, today))
			}
		}

		const search = searchName().toLowerCase().trim()
		if (search) list = list.filter((r) => r.name.toLowerCase().includes(search))

		return list
	})

	const sortedRaces = createMemo(() => {
		const list = filteredRaces()
		const key = sortKey()
		const dir = sortDir()
		return [...list].sort((a, b) => {
			let cmp = 0
			switch (key) {
				case 'date':
					cmp = a.date.localeCompare(b.date)
					break
				case 'name':
					cmp = a.name.localeCompare(b.name)
					break
				case 'type':
					cmp = (a.type ?? '').localeCompare(b.type ?? '')
					break
				case 'attendees':
					cmp =
						a.attendees.length +
						(a.guests?.length ?? 0) -
						(b.attendees.length + (b.guests?.length ?? 0))
					break
				case 'public':
					cmp = Number(a.public) - Number(b.public)
					break
				case 'major':
					cmp = Number(a.majorEvent ?? 0) - Number(b.majorEvent ?? 0)
					break
			}
			return dir === 'asc' ? cmp : -cmp
		})
	})

	const runnerDisplayName = (runnerId: string): string => {
		const r = runners[runnerId as RunnerName]
		if (r) return r[0]().name
		return runnerId
	}

	const guestRecord = (guestId: string): Guest | undefined =>
		(guests() ?? []).find((g) => g._id === guestId)

	const guestDisplayName = (guestId: string): string =>
		guestRecord(guestId)?.name ?? 'Unknown guest'

	const handleCreate = () => {
		setEditingRace(null)
		setDuplicating(false)
		setModalOpen(true)
	}

	const handleEdit = (race: Race) => {
		setEditingRace(race)
		setDuplicating(false)
		setModalOpen(true)
	}

	const handleDuplicate = (race: Race) => {
		setEditingRace(race)
		setDuplicating(true)
		setModalOpen(true)
	}

	const handleDelete = async (race: Race) => {
		if (!confirm(`Delete "${race.name}" on ${race.date}?`)) return
		await deleteRace(race._id)
		refetch()
	}

	const handleSave = async (data: {
		date: string
		name: string
		website?: string
		location?: string
		type?: string
		time?: string
		recurrence: RecurrenceSource | null
		attendees: RaceAttendee[]
		guests: RaceGuest[]
		majorEvent?: boolean
		public: boolean
	}) => {
		const editing = editingRace()
		if (editing && !duplicating()) {
			await updateRace(editing._id, data)
		} else {
			await createRace(data)
		}
		setModalOpen(false)
		refetch()
	}

	const formatDate = (dateStr: string) => {
		try {
			return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-GB', {
				weekday: 'short',
				year: 'numeric',
				month: 'short',
				day: 'numeric',
			})
		} catch {
			return dateStr
		}
	}

	return (
		<div>
			<AdminToolbar>
				<AdminButton onClick={handleCreate}>+ New Event</AdminButton>
				<Checkbox
					label="Show Filters"
					checked={filtersOpen()}
					onChange={() => setFiltersOpen((o) => !o)}
					variant="green"
				/>
			</AdminToolbar>

			<DirtBlock title="Events">
				<Show
					when={!races.loading}
					fallback={<p class={styles.emptyText}>Loading…</p>}
				>
					<Show when={filtersOpen()}>
						<div class={styles.filters}>
							<AdminInput
								label="Search"
								size="small"
								placeholder="Event name…"
								value={searchName()}
								onInput={(e) => setSearchName(e.currentTarget.value)}
								width="160px"
							/>
							<AdminSelect
								label="Type"
								size="small"
								value={filterType()}
								onChange={(e) => setFilterType(e.currentTarget.value)}
							>
								<option value="">All</option>
								<For each={EVENT_TYPES}>
									{(group) => (
										<optgroup label={group.groupName}>
											<For each={group.types}>
												{(type) => <option value={type}>{type}</option>}
											</For>
										</optgroup>
									)}
								</For>
							</AdminSelect>
							<AdminSelect
								label="Public"
								size="small"
								value={filterPublic()}
								onChange={(e) => setFilterPublic(e.currentTarget.value)}
							>
								<option value="">All</option>
								<option value="yes">Yes</option>
								<option value="no">No</option>
							</AdminSelect>
							<AdminSelect
								label="Calendar"
								size="small"
								value={filterCalendar()}
								onChange={(e) => setFilterCalendar(e.currentTarget.value)}
							>
								<option value="">All</option>
								<option value="yes">Yes</option>
								<option value="no">No</option>
							</AdminSelect>
							<AdminSelect
								label="Attendee"
								size="small"
								value={filterAttendee()}
								onChange={(e) => setFilterAttendee(e.currentTarget.value)}
							>
								<option value="">All</option>
								<For each={allRunnerKeys}>
									{(key) => (
										<option value={key}>{runnerDisplayName(key)}</option>
									)}
								</For>
							</AdminSelect>
							<AdminSelect
								label="Event Date"
								size="small"
								value={filterEventDate()}
								onChange={(e) =>
									setFilterEventDate(e.currentTarget.value as EventDateFilter)
								}
							>
								<option value="all">All</option>
								<option value="past">Past</option>
								<option value="upcoming">Upcoming (inc Today)</option>
							</AdminSelect>
						</div>
					</Show>

					<AdminTable
						columns={[
							{ id: 'date', title: 'Date', sortable: true },
							{ id: 'name', title: 'Name', sortable: true },
							{ id: 'type', title: 'Type', sortable: true },
							{ id: 'attendees', title: 'Attendees', sortable: true },
							{ id: 'public', title: 'Public', sortable: true },
							{ id: 'major', title: 'Calendar', sortable: true },
							{ id: 'actions', title: 'Actions', width: '10px' },
						]}
						data={(sortedRaces() ?? []).map((race) => [
							race.time
								? `${formatDate(race.date)}, ${race.time}`
								: formatDate(race.date),
							<>
								{race.name}
								<Show when={liveEvents()?.get(race._id)}>
									{(status) => (
										<a
											href={`/admin/live/${race._id}`}
											class={styles.liveBadge}
											title="Live event"
										>
											{LIVE_BADGE[status()]}
										</a>
									)}
								</Show>
								<Show when={race.website}>
									&nbsp;&nbsp;
									<a
										href={race.website}
										target="_blank"
										rel="noreferrer noopener"
									>
										<Icon
											name="external"
											alt={`${race.name} Website`}
											size="small"
										/>
									</a>
								</Show>
							</>,

							<span>
								{race.type ?? '—'}
								<Show when={race.recurrence}>
									{(recurrence) => (
										<span class={styles.repeat}>
											🔁 {describeRecurrence(recurrence())}
										</span>
									)}
								</Show>
							</span>,
							<span
								title={[
									...race.attendees.map((a) => runnerDisplayName(a.runnerId)),
									...(race.guests ?? []).map((g) =>
										guestDisplayName(g.guestId),
									),
								].join(', ')}
							>
								<For each={race.attendees}>
									{(att) => (
										<Tooltip content={runnerDisplayName(att.runnerId)}>
											<AdminAvatar
												user={att.runnerId}
												size="small"
												title={runnerDisplayName(att.runnerId)}
											/>
										</Tooltip>
									)}
								</For>
								<For each={race.guests ?? []}>
									{(guest) => (
										<Tooltip
											content={`${guestDisplayName(guest.guestId)} (guest)`}
										>
											<GuestAvatar
												name={guestDisplayName(guest.guestId)}
												avatar={
													guestRecord(guest.guestId)?.avatar as
														| CharacterSpriteProps
														| undefined
												}
												size="small"
												title={`${guestDisplayName(guest.guestId)} (guest)`}
											/>
										</Tooltip>
									)}
								</For>
							</span>,
							race.public ? '✓' : '✗',
							race.majorEvent ? '✓' : '✗',
							<AdminDropdown>
								<AdminDropdownItem onClick={() => handleEdit(race)}>
									Edit
								</AdminDropdownItem>
								<AdminDropdownItem onClick={() => handleDuplicate(race)}>
									Duplicate
								</AdminDropdownItem>
								<AdminDropdownItem
									onClick={() => navigate(`/admin/live/${race._id}`)}
								>
									Live event
								</AdminDropdownItem>
								<AdminDropdownItem onClick={() => handleDelete(race)}>
									Delete
								</AdminDropdownItem>
							</AdminDropdown>,
						])}
						empty="No events found."
						sortKey={sortKey()}
						sortDir={sortDir()}
						onSortChange={(key, dir) => {
							setSortKey(key as SortKey)
							setSortDir(dir)
						}}
						onDoubleClick={(n) => handleEdit(sortedRaces()[n])}
					/>
				</Show>
			</DirtBlock>

			<Show when={modalOpen()}>
				<EventModal
					race={editingRace()}
					isNew={duplicating()}
					guests={guests() ?? []}
					onSave={handleSave}
					onClose={() => setModalOpen(false)}
				/>
			</Show>
		</div>
	)
}

const styles = {
	filters: css({
		display: 'flex',
		flexWrap: 'wrap',
		alignItems: 'flex-end',
		gap: '0.5rem 0.5rem',
		marginBottom: '0.75rem',
		textAlign: 'left',
		'& > *': {
			flex: '0 1 80px',
		},
	}),
	link: css({
		textDecoration: 'underline',
	}),
	liveBadge: css({
		marginLeft: '0.5rem',
		fontSize: '0.75rem',
		textDecoration: 'none',
		whiteSpace: 'nowrap',
	}),
	repeat: css({
		display: 'block',
		fontSize: '0.7rem',
		color: 'var(--overlay-white-70)',
	}),
	actions: css({
		display: 'flex',
		gap: '4px',
	}),
	emptyText: css({
		color: 'var(--overlay-white-70)',
		textAlign: 'center',
		padding: '2rem',
	}),
}
