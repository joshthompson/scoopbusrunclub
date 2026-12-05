import { Table } from '@/components/ui/Table'
import {
	type LiveRunner,
	type LiveState,
	formatClock,
	formatFromNow,
} from '@/utils/live'
import {
	type LiveModel,
	arrivalAt,
	currentSpeed,
	distanceAt,
	formatDuration,
	formatPace,
	kilometreMarkers,
	realKm,
} from '@shared/live/projection'
import { css, cx } from '@style/css'
import { For, type JSX, Show, createMemo } from 'solid-js'

function formatKm(km: number): string {
	return Number.isInteger(km) ? String(km) : km.toFixed(1)
}

const PACE_SOURCE: Record<string, string> = {
	'last-km': 'over the last km',
	'so-far': 'so far',
	planned: 'planned',
}

/** The headline numbers: where it's up to, how fast, and when it'll finish. */
export function LiveStats(props: {
	model: LiveModel
	distance: number
	now: number
}) {
	const m = () => props.model
	const speed = createMemo(() => currentSpeed(m()))
	const finish = createMemo(() => arrivalAt(m(), m().routeLength))
	const lastFix = () => {
		const last = m().track[m().track.length - 1]
		return m().status === 'live' && last ? last.t : undefined
	}

	const status = (): JSX.Element => {
		const model = m()
		if (model.status === 'setup') {
			return model.plannedStartAt
				? `Starts at ${formatClock(model.plannedStartAt)}`
				: 'Not started yet'
		}
		if (model.status === 'finished' && model.startedAt && model.finishedAt) {
			return `Finished in ${formatDuration(model.finishedAt - model.startedAt)}`
		}
		return (
			<>
				<span class={styles.liveDot} /> Live ·{' '}
				{formatDuration(props.now - (model.startedAt ?? props.now))}
			</>
		)
	}

	return (
		<div class={styles.stats}>
			<Stat label="Status">{status()}</Stat>
			<Stat label="Distance">
				{realKm(m(), props.distance).toFixed(1)} / {formatKm(m().distanceKm)} km
			</Stat>
			<Show when={m().status !== 'finished'}>
				<Stat label={`Pace (${PACE_SOURCE[speed().source]})`}>
					{formatPace(speed().pace)}
				</Stat>
				<Stat label="Finish">
					{finish()
						? `~${formatClock((finish() as { time: number }).time)}`
						: '—'}
				</Stat>
			</Show>
			<Show when={lastFix()}>
				{(t) => (
					<Stat label="Last position">
						{formatClock(t())}{' '}
						<span class={styles.muted}>
							({Math.max(0, Math.round((props.now - t()) / 60_000))} min ago)
						</span>
					</Stat>
				)}
			</Show>
		</div>
	)
}

function Stat(props: { label: string; children: JSX.Element }) {
	return (
		<div class={styles.stat}>
			<div class={styles.statLabel}>{props.label}</div>
			<div class={styles.statValue}>{props.children}</div>
		</div>
	)
}

/** Every kilometre: when it was reached, or when it's expected. */
export function KilometreTable(props: { model: LiveModel; now: number }) {
	const rows = createMemo(() => {
		const m = props.model
		const markers = kilometreMarkers(m)
		let prevTime = m.startedAt
		let prevKm = 0
		let nextFound = false
		return markers.map((marker) => {
			const arrival = arrivalAt(m, marker.d)
			let split: string | undefined
			if (arrival?.reached && prevTime !== undefined) {
				split = formatPace(
					(arrival.time - prevTime) / 1000 / (marker.km - prevKm),
				)
			}
			const isNext = !nextFound && !arrival?.reached && m.status === 'live'
			if (isNext) nextFound = true
			if (arrival) prevTime = arrival.time
			prevKm = marker.km
			return { marker, arrival, split, isNext }
		})
	})

	return (
		<Table
			columns={[
				{ title: 'Km' },
				{ title: 'Time' },
				{
					title: '',
					info: 'The pace of each kilometre, or how long until we get there',
				},
			]}
			data={rows().map((row) => [
				<span class={cx(row.isNext && styles.next)}>
					{row.marker.finish ? '🏁 ' : ''}
					{formatKm(row.marker.km)}
				</span>,
				<Show when={row.arrival} fallback="—">
					{(a) => (
						<span
							class={cx(row.isNext && styles.next)}
							title={a().reached ? 'Reached' : 'Projected'}
						>
							{a().reached ? '✓ ' : '~'}
							{formatClock(a().time)}
						</span>
					)}
				</Show>,
				<span class={styles.muted}>
					{row.arrival?.reached
						? (row.split ?? '')
						: row.arrival
							? formatFromNow(row.arrival.time, props.now)
							: ''}
				</span>,
			])}
		/>
	)
}

/** Who ran, from where to where. Each stint is its own row. */
export function ParticipantTable(props: {
	state: LiveState
	model: LiveModel
	distance: number
	runners: (p: { kind: 'member' | 'guest'; id: string }) => LiveRunner
}) {
	const rows = createMemo(() => {
		const m = props.model
		return props.state.participants
			.map((p) => {
				const runner = props.runners(p)
				const from =
					m.status === 'setup' || p.joinedAt === undefined
						? 0
						: distanceAt(m, p.joinedAt)
				const to =
					p.leftAt !== undefined
						? distanceAt(m, p.leftAt)
						: m.status === 'setup'
							? 0
							: props.distance
				return { p, runner, from, to }
			})
			.sort((a, b) => b.to - b.from - (a.to - a.from))
	})

	const where = (d: number, isStart: boolean) =>
		isStart ? 'Start' : `${realKm(props.model, d).toFixed(1)} km`

	return (
		<Table
			columns={[
				{ title: 'Runner' },
				{ title: 'From' },
				{ title: 'To' },
				{ title: 'Km' },
			]}
			empty="Nobody yet"
			data={rows().map((row) => [
				<span class={styles.runnerCell}>
					<Show when={row.runner.face}>
						<img src={row.runner.face} alt="" class={styles.face} />
					</Show>
					{row.runner.name}
				</span>,
				where(row.from, row.p.joinedAt === undefined),
				row.p.leftAt !== undefined
					? where(row.to, false)
					: props.model.status === 'live'
						? 'Still going'
						: props.model.status === 'finished'
							? 'Finish'
							: '—',
				realKm(props.model, Math.max(0, row.to - row.from)).toFixed(1),
			])}
		/>
	)
}

/** The tidy list of who's running now, as faces. */
export function RunnerFaces(props: { runners: LiveRunner[] }) {
	return (
		<div class={styles.faces}>
			<For each={props.runners}>
				{(r) => (
					<span class={styles.faceChip} title={r.name}>
						<Show when={r.face}>
							<img src={r.face} alt="" class={styles.face} />
						</Show>
						{r.name}
					</span>
				)}
			</For>
		</div>
	)
}

const styles = {
	stats: css({
		display: 'grid',
		gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
		gap: '0.75rem',
		textAlign: 'left',
	}),
	stat: css({ display: 'flex', flexDirection: 'column', gap: '0.1rem' }),
	statLabel: css({
		fontSize: '0.75rem',
		textTransform: 'uppercase',
		letterSpacing: '0.05em',
		opacity: 0.75,
	}),
	statValue: css({ fontSize: '1.1rem', fontWeight: 'bold' }),
	liveDot: css({
		display: 'inline-block',
		width: '10px',
		height: '10px',
		borderRadius: '50%',
		background: '#ef4444',
		animation: 'livePulse 2s infinite',
	}),
	muted: css({ opacity: 0.7, fontSize: '0.85em', whiteSpace: 'nowrap' }),
	next: css({ fontWeight: 'bold' }),
	runnerCell: css({
		display: 'inline-flex',
		alignItems: 'center',
		gap: '0.4rem',
	}),
	face: css({ height: '1.3em', width: 'auto', imageRendering: 'pixelated' }),
	faces: css({
		display: 'flex',
		flexWrap: 'wrap',
		gap: '0.4rem',
		justifyContent: 'center',
	}),
	faceChip: css({
		display: 'inline-flex',
		alignItems: 'center',
		gap: '0.3rem',
		padding: '0.15rem 0.5rem',
		borderRadius: '999px',
		background: 'var(--overlay-white-15)',
		fontSize: '0.85rem',
		fontWeight: 'bold',
	}),
}
