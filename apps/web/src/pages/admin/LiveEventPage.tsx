import { AdminAvatar } from '@/components/admin/AdminAvatar'
import { AdminButton } from '@/components/admin/AdminButton'
import { AdminInput } from '@/components/admin/AdminInput'
import { AdminSelect } from '@/components/admin/AdminSelect'
import { AdminToolbar } from '@/components/admin/AdminToolbar'
import { GuestAvatar } from '@/components/admin/GuestAvatar'
import { LiveStats } from '@/components/live/LiveDetails'
import { LiveClockMap } from '@/components/live/LiveMap'
import { createLiveClock } from '@/components/live/liveClock'
import { DirtBlock } from '@/components/ui/DirtBlock'
import { type RunnerName, runners } from '@/data/runners'
import { type Guest, fetchAdminGuests } from '@/utils/adminApi'
import type { CharacterSpriteProps } from '@/utils/createRunnerFrames'
import {
	type AdminLiveAction,
	type AdminLiveResult,
	createRoute,
	fetchAdminLive,
	formatClock,
	onInterval,
	postAdminLive,
} from '@/utils/live'
import { createLocationSharing } from '@/utils/liveSharing'
import { parseGpx } from '@shared/live/gpx'
import {
	type LiveParticipant,
	distanceAt,
	formatPace,
	realKm,
} from '@shared/live/projection'
import { buildRoute, simplifyRoute } from '@shared/live/route'
import { A, useParams } from '@solidjs/router'
import { css, cx } from '@style/css'
import { For, Show, createMemo, createResource, createSignal } from 'solid-js'

/** The admin page polls faster than visitors: it's the one making changes. */
const ADMIN_POLL_MS = 20_000

const allMemberKeys = Object.keys(runners) as RunnerName[]

/** "6:00" → 360. */
function parsePace(text: string): number | undefined {
	const match = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(text)
	if (!match) return undefined
	return Number(match[1]) * 60 + Number(match[2])
}

/**
 * `/admin/live/:id`: run one event live. Set it up beforehand (a route, the
 * real distance, a planned pace), then on the day start it, share the phone's
 * position, and toggle who's running as people join and leave.
 */
export function LiveEventPage() {
	const params = useParams<{ id: string }>()
	const [data, setData] = createSignal<AdminLiveResult>()
	const [busy, setBusy] = createSignal(false)
	const [message, setMessage] = createSignal<{
		text: string
		error?: boolean
	}>()
	const [guests] = createResource(fetchAdminGuests, { initialValue: [] })

	const load = async () => {
		const result = await fetchAdminLive(params.id).catch(() => undefined)
		if (result) setData(result)
	}
	load()
	onInterval(load, ADMIN_POLL_MS)

	const state = () => data()?.state
	const route = createRoute(() => data()?.route)
	const skew = createMemo(() => {
		const s = state()
		return s ? s.serverNow - Date.now() : 0
	})
	const clock = createLiveClock({
		state,
		route,
		skew,
		guests: () => guests() ?? [],
	})
	const sharing = createLocationSharing({
		raceId: () => params.id,
		route,
		model: clock.model,
		onSent: load,
	})

	const act = async (body: AdminLiveAction, done?: string) => {
		setBusy(true)
		const result = await postAdminLive(params.id, body)
		setBusy(false)
		if (result.error) setMessage({ text: result.error, error: true })
		else if (done) setMessage({ text: done })
		await load()
		return !result.error
	}

	const confirmAct = (
		question: string,
		body: AdminLiveAction,
		done: string,
	) => {
		if (confirm(question)) act(body, done)
	}

	return (
		<div class={styles.page}>
			<AdminToolbar>
				<A href="/admin" class={styles.back}>
					← Events
				</A>
				<Show when={data()?.race}>
					{(race) => (
						<a
							href={`/live/${race()._id}`}
							target="_blank"
							rel="noreferrer"
							class={styles.back}
						>
							Public page ↗
						</a>
					)}
				</Show>
			</AdminToolbar>

			<Show when={message()}>
				{(m) => (
					<div class={cx(styles.message, m().error && styles.messageError)}>
						{m().text}
						<button
							type="button"
							class={styles.dismiss}
							onClick={() => setMessage(undefined)}
						>
							✕
						</button>
					</div>
				)}
			</Show>

			<Show when={data()} fallback={<p class={styles.muted}>Loading…</p>}>
				<Show
					when={!data()?.error}
					fallback={<p class={styles.muted}>{data()?.error}</p>}
				>
					<h1 class={styles.title}>📡 {data()?.race.name}</h1>
					<Show when={data()?.race.public === false}>
						<p class={styles.warning}>
							This event isn't public, so nobody else can see it live. Make it
							public on the events page.
						</p>
					</Show>

					<Show
						when={state()}
						fallback={
							<DirtBlock title="Live event">
								<p>
									Follow this event live on a map: upload its route, then share
									your position while it runs.
								</p>
								<AdminButton
									disabled={busy()}
									onClick={() => act({ action: 'create' }, 'Now a live event')}
								>
									Make this a live event
								</AdminButton>
							</DirtBlock>
						}
					>
						{(s) => (
							<>
								{/* ── Status ── */}
								<DirtBlock title="Status">
									<Show when={clock.model()}>
										{(m) => (
											<LiveStats
												model={m()}
												distance={clock.distance()}
												now={clock.now()}
											/>
										)}
									</Show>
									<div class={styles.buttons}>
										<Show when={s().status === 'setup'}>
											<AdminButton
												size="large"
												disabled={busy() || !route()}
												onClick={() =>
													confirmAct(
														data()?.race.public
															? 'Start now, from the start line? Everyone with notifications on is told it has started.'
															: 'Start now, from the start line?',
														{ action: 'start' },
														'Started',
													)
												}
											>
												▶ Start
											</AdminButton>
											<Show when={!route()}>
												<span class={styles.muted}>
													Upload a route first (below)
												</span>
											</Show>
										</Show>
										<Show when={s().status === 'live'}>
											<AdminButton
												size="large"
												variant="danger"
												disabled={busy()}
												onClick={() =>
													confirmAct(
														'Finish the event now?',
														{ action: 'finish' },
														'Finished',
													)
												}
											>
												🏁 Finish
											</AdminButton>
										</Show>
										<Show when={s().status === 'finished'}>
											<AdminButton
												variant="secondary"
												disabled={busy()}
												onClick={() =>
													confirmAct(
														'Carry on as if it never finished?',
														{ action: 'resume' },
														'Running again',
													)
												}
											>
												Undo finish
											</AdminButton>
										</Show>
										<Show when={s().status !== 'setup'}>
											<AdminButton
												variant="secondary"
												disabled={busy()}
												onClick={() =>
													confirmAct(
														'Reset to before the start? Every position recorded is thrown away.',
														{ action: 'reset' },
														'Reset',
													)
												}
											>
												Reset
											</AdminButton>
										</Show>
									</div>
								</DirtBlock>

								{/* ── Location sharing ── */}
								<DirtBlock title="Share my location">
									<div class={styles.sharing}>
										<button
											type="button"
											class={cx(
												styles.bigToggle,
												sharing.sharing() && styles.bigToggleOn,
											)}
											onClick={() =>
												sharing.sharing() ? sharing.stop() : sharing.start()
											}
										>
											{sharing.sharing()
												? '📡 Sharing location — tap to stop'
												: 'Share my location'}
										</button>
										<Show when={sharing.sharing()}>
											<ul class={styles.fixList}>
												<Show
													when={sharing.lastFix()}
													fallback={<li>Waiting for GPS…</li>}
												>
													{(fix) => (
														<>
															<li>
																Last fix {formatClock(fix().t)}, ±
																{Math.round(fix().accuracy)} m
																<Show when={fix().offset !== undefined}>
																	, {Math.round(fix().offset ?? 0)} m from route
																</Show>
															</li>
															<Show
																when={fix().d !== undefined && clock.model()}
															>
																{(m) => (
																	<li>
																		At {realKm(m(), fix().d ?? 0).toFixed(2)} km
																	</li>
																)}
															</Show>
															<Show when={fix().skipped}>
																<li class={styles.warningText}>
																	{fix().skipped}
																</li>
															</Show>
														</>
													)}
												</Show>
												<li>
													{sharing.queued()} waiting to send
													<Show when={sharing.lastSentAt()}>
														{(t) => <>, last sent {formatClock(t())}</>}
													</Show>
												</li>
												<li>
													{sharing.awake()
														? 'Screen kept awake ✓'
														: 'Keep this page open with the screen on: the phone stops sharing when it locks'}
												</li>
											</ul>
										</Show>
										<Show when={sharing.error()}>
											<p class={styles.warningText}>{sharing.error()}</p>
										</Show>
									</div>
								</DirtBlock>

								{/* ── Runners ── */}
								<RunnersSection
									participants={s().participants}
									attendees={data()?.race.attendees ?? []}
									guestIds={data()?.race.guests ?? []}
									guests={guests() ?? []}
									busy={busy()}
									describe={(p) => {
										const m = clock.model()
										if (!m || m.status === 'setup') return ''
										const parts: string[] = []
										if (p.joinedAt !== undefined) {
											parts.push(
												`joined ${realKm(m, distanceAt(m, p.joinedAt)).toFixed(1)} km`,
											)
										}
										if (p.leftAt !== undefined) {
											parts.push(
												`left ${realKm(m, distanceAt(m, p.leftAt)).toFixed(1)} km`,
											)
										}
										return parts.join(', ')
									}}
									onToggle={(kind, id, running) =>
										act({ action: 'participant', kind, id, running })
									}
								/>

								{/* ── Map ── */}
								<Show when={route() && clock.model()}>
									<DirtBlock title="Map">
										<LiveClockMap
											route={route()}
											clock={clock}
											height="420px"
										/>
									</DirtBlock>
								</Show>

								{/* ── Setup ── */}
								<SetupSection
									distanceKm={s().distanceKm}
									plannedPace={s().plannedPace}
									routeLength={s().routeLength}
									hasRoute={!!route()}
									hasElevation={!!data()?.hasElevation}
									busy={busy()}
									onAct={act}
								/>

								<DirtBlock title="Remove">
									<p class={styles.muted}>
										Stop this being a live event. Its route and positions are
										deleted; the event itself stays.
									</p>
									<AdminButton
										variant="danger"
										size="small"
										disabled={busy()}
										onClick={() =>
											confirmAct(
												'Delete the live event, its route and every position?',
												{ action: 'remove' },
												'No longer a live event',
											)
										}
									>
										Remove live event
									</AdminButton>
								</DirtBlock>
							</>
						)}
					</Show>
				</Show>
			</Show>
		</div>
	)
}

function RunnersSection(props: {
	participants: LiveParticipant[]
	attendees: string[]
	guestIds: string[]
	guests: Guest[]
	busy: boolean
	describe: (p: LiveParticipant) => string
	onToggle: (kind: 'member' | 'guest', id: string, running: boolean) => void
}) {
	const [added, setAdded] = createSignal<
		{ kind: 'member' | 'guest'; id: string }[]
	>([])

	/** Everyone to show a toggle for: signed up, ever running, or added here. */
	const candidates = createMemo(() => {
		const list: { kind: 'member' | 'guest'; id: string }[] = [
			...props.attendees.map((id) => ({ kind: 'member' as const, id })),
			...props.guestIds.map((id) => ({ kind: 'guest' as const, id })),
			...props.participants.map(({ kind, id }) => ({ kind, id })),
			...added(),
		]
		const seen = new Set<string>()
		return list.filter((c) => {
			const key = `${c.kind}:${c.id}`
			if (seen.has(key)) return false
			seen.add(key)
			return true
		})
	})

	const latest = (kind: string, id: string) =>
		[...props.participants]
			.reverse()
			.find((p) => p.kind === kind && p.id === id)
	const isRunning = (kind: string, id: string) => {
		const p = latest(kind, id)
		return p !== undefined && p.leftAt === undefined
	}
	const runningCount = () =>
		candidates().filter((c) => isRunning(c.kind, c.id)).length

	const memberName = (id: string) => runners[id as RunnerName]?.[0]().name ?? id
	const guest = (id: string) => props.guests.find((g) => g._id === id)

	const addSomeone = (value: string) => {
		const [kind, id] = value.split(':') as ['member' | 'guest', string]
		if (!id) return
		setAdded((list) => [...list, { kind, id }])
		props.onToggle(kind, id, true)
	}

	return (
		<DirtBlock title={`Runners (${runningCount()} running)`}>
			<div class={styles.runnerList}>
				<For each={candidates()}>
					{(c) => (
						<button
							type="button"
							class={cx(
								styles.runnerToggle,
								isRunning(c.kind, c.id) && styles.runnerToggleOn,
							)}
							disabled={props.busy}
							onClick={() =>
								props.onToggle(c.kind, c.id, !isRunning(c.kind, c.id))
							}
						>
							<span class={styles.runnerName}>
								<Show
									when={c.kind === 'guest'}
									fallback={<AdminAvatar user={c.id} size="medium" />}
								>
									<GuestAvatar
										name={guest(c.id)?.name ?? 'Guest'}
										avatar={
											guest(c.id)?.avatar as CharacterSpriteProps | undefined
										}
										size="medium"
									/>
								</Show>
								{c.kind === 'guest'
									? (guest(c.id)?.name ?? 'Guest')
									: memberName(c.id)}
							</span>
							<span class={styles.runnerState}>
								{isRunning(c.kind, c.id) ? '✓ Running' : 'Not running'}
								<Show when={latest(c.kind, c.id)}>
									{(p) => (
										<Show when={props.describe(p())}>
											<small class={styles.muted}>
												{' '}
												· {props.describe(p())}
											</small>
										</Show>
									)}
								</Show>
							</span>
						</button>
					)}
				</For>
			</div>
			<div class={styles.addRow}>
				<AdminSelect
					label="Someone else joining"
					size="small"
					value=""
					onChange={(e) => {
						addSomeone(e.currentTarget.value)
						e.currentTarget.value = ''
					}}
				>
					<option value="">Add a runner…</option>
					<optgroup label="Members">
						<For
							each={allMemberKeys.filter(
								(k) =>
									!candidates().some((c) => c.kind === 'member' && c.id === k),
							)}
						>
							{(k) => <option value={`member:${k}`}>{memberName(k)}</option>}
						</For>
					</optgroup>
					<optgroup label="Guests">
						<For
							each={props.guests.filter(
								(g) =>
									!candidates().some(
										(c) => c.kind === 'guest' && c.id === g._id,
									),
							)}
						>
							{(g) => <option value={`guest:${g._id}`}>{g.name}</option>}
						</For>
					</optgroup>
				</AdminSelect>
			</div>
			<p class={styles.muted}>
				Toggling someone after the start records where they joined or left.
				Toggling someone back off within a minute undoes it.
			</p>
		</DirtBlock>
	)
}

function SetupSection(props: {
	distanceKm?: number
	plannedPace: number
	routeLength?: number
	hasRoute: boolean
	/** Whether the route's heights are in, for the altitude graph. */
	hasElevation: boolean
	busy: boolean
	onAct: (body: AdminLiveAction, done?: string) => Promise<boolean>
}) {
	const [distance, setDistance] = createSignal(
		props.distanceKm?.toString() ?? '',
	)
	const [pace, setPace] = createSignal(
		formatPace(props.plannedPace).replace(' /km', ''),
	)
	const [gpxInfo, setGpxInfo] = createSignal<string>()

	const saveSettings = async (e: Event) => {
		e.preventDefault()
		const distanceKm = Number(distance())
		const plannedPace = parsePace(pace())
		if (distance() && !(distanceKm > 0))
			return alert('Distance must be a number of km')
		if (pace() && plannedPace === undefined)
			return alert('Pace must be like 6:30')
		await props.onAct(
			{
				action: 'settings',
				distanceKm: distance() ? distanceKm : undefined,
				plannedPace,
			},
			'Saved',
		)
	}

	const uploadGpx = async (file: File) => {
		const points = parseGpx(await file.text())
		if (points.length < 2) {
			setGpxInfo('No track or route points found in that file')
			return
		}
		const simplified = simplifyRoute(points)
		const routeLength = buildRoute(simplified).length
		const ok = await props.onAct(
			{
				action: 'route',
				points: simplified,
				routeLength,
				distanceKm: Math.round(routeLength / 10) / 100,
			},
			'Route uploaded',
		)
		if (ok) {
			setGpxInfo(
				`${file.name}: ${points.length} points (kept ${simplified.length}), ${(routeLength / 1000).toFixed(2)} km of line`,
			)
			if (!distance())
				setDistance((Math.round(routeLength / 10) / 100).toString())
		}
	}

	const stretch = () => {
		const d = Number(distance())
		if (!props.routeLength || !(d > 0)) return undefined
		return ((d * 1000) / props.routeLength - 1) * 100
	}

	return (
		<DirtBlock title="Setup">
			<div class={styles.setup}>
				<label class={styles.fileLabel}>
					<span>
						Route (GPX file){props.hasRoute ? ' — upload again to replace' : ''}
					</span>
					<input
						type="file"
						accept=".gpx,application/gpx+xml"
						disabled={props.busy}
						onChange={(e) => {
							const file = e.currentTarget.files?.[0]
							if (file) uploadGpx(file)
							e.currentTarget.value = ''
						}}
					/>
				</label>
				<Show when={gpxInfo()}>
					<p class={styles.muted}>{gpxInfo()}</p>
				</Show>
				<Show when={props.routeLength}>
					{(length) => (
						<p class={styles.muted}>
							The GPX line is {(length() / 1000).toFixed(2)} km.
							<Show
								when={
									stretch() !== undefined && Math.abs(stretch() ?? 0) >= 0.1
								}
							>
								{' '}
								Kilometre markers are spread{' '}
								{Math.abs(stretch() ?? 0).toFixed(1)}%{' '}
								{(stretch() ?? 0) > 0 ? 'closer together' : 'further apart'}{' '}
								than the line's own to fit the real distance.
							</Show>
						</p>
					)}
				</Show>
				<Show when={props.hasRoute}>
					<p class={styles.muted}>
						<Show
							when={props.hasElevation}
							fallback={
								<>
									No altitude for the route yet: it's looked up a moment after
									the GPX goes in.{' '}
									<AdminButton
										type="button"
										disabled={props.busy}
										onClick={() =>
											props.onAct(
												{ action: 'elevation' },
												'Looking up the altitude: give it a few seconds',
											)
										}
									>
										Look it up
									</AdminButton>
								</>
							}
						>
							Altitude looked up for the route.
						</Show>
					</p>
				</Show>
				<form class={styles.settingsRow} onSubmit={saveSettings}>
					<AdminInput
						label="Real distance (km)"
						inputmode="decimal"
						value={distance()}
						onInput={(e) => setDistance(e.currentTarget.value)}
						width="120px"
					/>
					<AdminInput
						label="Planned pace (min/km)"
						placeholder="6:00"
						value={pace()}
						onInput={(e) => setPace(e.currentTarget.value)}
						width="120px"
					/>
					<AdminButton type="submit" disabled={props.busy}>
						Save
					</AdminButton>
				</form>
				<p class={styles.muted}>
					The planned pace gives times before the start; once there's a
					kilometre run, every projection uses the pace of the last kilometre.
					The start time is the event's own.
				</p>
			</div>
		</DirtBlock>
	)
}

const styles = {
	// Room for each block's sign above it.
	page: css({ display: 'flex', flexDirection: 'column', gap: '2.5rem' }),
	back: css({
		color: 'var(--color-white)',
		fontWeight: 'bold',
		textDecoration: 'underline',
	}),
	title: css({ fontSize: '1.5rem', margin: 0, color: 'var(--color-white)' }),
	muted: css({ color: 'var(--overlay-white-70)', fontSize: '0.85rem' }),
	warning: css({
		background: 'var(--red-danger-light)',
		color: 'var(--color-white)',
		padding: '0.5rem 0.75rem',
		borderRadius: '4px',
		margin: 0,
	}),
	warningText: css({ color: '#fbbf24', fontWeight: 'bold' }),
	message: css({
		display: 'flex',
		justifyContent: 'space-between',
		alignItems: 'center',
		background: '#166534',
		color: 'var(--color-white)',
		padding: '0.5rem 0.75rem',
		borderRadius: '4px',
	}),
	messageError: css({ background: 'var(--red-danger-light)' }),
	dismiss: css({
		background: 'none',
		border: 'none',
		color: 'inherit',
		cursor: 'pointer',
	}),
	buttons: css({
		display: 'flex',
		flexWrap: 'wrap',
		gap: '0.75rem',
		alignItems: 'center',
		marginTop: '1rem',
	}),
	sharing: css({ display: 'flex', flexDirection: 'column', gap: '0.75rem' }),
	bigToggle: css({
		width: '100%',
		padding: '1rem',
		fontSize: '1.1rem',
		fontWeight: 'bold',
		borderRadius: '6px',
		border: '3px solid var(--color-white)',
		background: 'transparent',
		color: 'var(--color-white)',
		cursor: 'pointer',
	}),
	bigToggleOn: css({ background: '#166534', borderColor: '#22c55e' }),
	fixList: css({
		margin: 0,
		paddingLeft: '1.2rem',
		textAlign: 'left',
		fontSize: '0.9rem',
		color: 'var(--color-white)',
	}),
	runnerList: css({
		display: 'grid',
		gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
		gap: '0.5rem',
	}),
	runnerToggle: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'flex-start',
		gap: '0.25rem',
		padding: '0.6rem 0.75rem',
		borderRadius: '6px',
		border: '2px solid var(--overlay-white-30)',
		background: 'transparent',
		color: 'var(--color-white)',
		cursor: 'pointer',
		textAlign: 'left',
		_disabled: { opacity: 0.6, cursor: 'wait' },
	}),
	runnerToggleOn: css({ background: '#166534', borderColor: '#22c55e' }),
	runnerName: css({
		display: 'flex',
		alignItems: 'center',
		fontWeight: 'bold',
	}),
	runnerState: css({ fontSize: '0.85rem' }),
	addRow: css({ marginTop: '1rem', maxWidth: '320px' }),
	setup: css({ display: 'flex', flexDirection: 'column', gap: '0.75rem' }),
	fileLabel: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.35rem',
		color: 'var(--color-white)',
		fontSize: '0.875rem',
	}),
	settingsRow: css({
		display: 'flex',
		flexWrap: 'wrap',
		gap: '0.75rem',
		alignItems: 'flex-end',
	}),
}
