import type { GuestItem } from '@/utils/api'
import { type LiveState, resolveRunner } from '@/utils/live'
import {
	type LiveModel,
	distanceAt,
	formatDuration,
	realKm,
} from '@shared/live/projection'
import { A } from '@solidjs/router'
import { css } from '@style/css'
import { For, Show, createMemo } from 'solid-js'

function formatKm(km: number): string {
	return Number.isInteger(km) ? String(km) : km.toFixed(1)
}

/** One stretch someone ran, in real km, and whether they're still on it. */
interface Stretch {
	fromKm: number
	toKm: number
	isOngoing: boolean
}

/**
 * Everyone who's run, a row each: how far, which stretch of the route (drawn
 * as the map draws the part run), and, for a finished event, the time for
 * those who went the whole way. Someone who left and rejoined is one row
 * with two stretches.
 */
export function LiveRunnerList(props: {
	state: LiveState
	model: LiveModel
	/** Route metres along the group is: where the ongoing stretches end. */
	distance: number
	guests: GuestItem[]
}) {
	const total = () => Math.max(props.model.distanceKm, 0.1)
	const finished = () => props.model.status === 'finished'
	const took = () => {
		const { startedAt, finishedAt } = props.model
		return startedAt && finishedAt
			? formatDuration(finishedAt - startedAt)
			: undefined
	}

	const rows = createMemo(() => {
		const m = props.model
		const kmAt = (t: number) =>
			Math.round(realKm(m, distanceAt(m, t)) * 10) / 10
		const now = Math.round(realKm(m, props.distance) * 10) / 10
		const byRunner = new Map<
			string,
			{ kind: 'member' | 'guest'; id: string; stretches: Stretch[] }
		>()
		for (const p of props.state.participants) {
			const key = `${p.kind}:${p.id}`
			let row = byRunner.get(key)
			if (!row) {
				row = { kind: p.kind, id: p.id, stretches: [] }
				byRunner.set(key, row)
			}
			if (m.status === 'setup') continue
			const fromKm = p.joinedAt === undefined ? 0 : kmAt(p.joinedAt)
			const isOngoing = p.leftAt === undefined
			const toKm = isOngoing ? now : kmAt(p.leftAt as number)
			if (toKm > fromKm || isOngoing) {
				row.stretches.push({ fromKm, toKm: Math.max(fromKm, toKm), isOngoing })
			}
		}
		return [...byRunner.values()]
			.map((row) => {
				const stretches = row.stretches.sort((a, b) => a.fromKm - b.fromKm)
				const km = stretches.reduce((sum, s) => sum + s.toKm - s.fromKm, 0)
				const isWholeWay =
					m.status === 'finished' &&
					stretches.length === 1 &&
					stretches[0].fromKm === 0 &&
					stretches[0].isOngoing
				return {
					...row,
					stretches,
					km: Math.round(km * 10) / 10,
					isWholeWay,
					runner: resolveRunner(row, props.guests),
				}
			})
			.sort((a, b) => b.km - a.km)
	})

	/** "Start → 13.7 km", "13.7 km → Finish", "13.7 km → still going". */
	const describe = (s: Stretch) => {
		const from = s.fromKm === 0 ? 'Start' : `${formatKm(s.fromKm)} km`
		const to = !s.isOngoing
			? `${formatKm(s.toKm)} km`
			: finished()
				? 'Finish'
				: 'still going'
		return `${from} → ${to}`
	}

	return (
		<Show
			when={rows().length}
			fallback={<p class={styles.empty}>Nobody yet</p>}
		>
			<ul class={styles.rows}>
				<For each={rows()}>
					{(row) => {
						const guest = () => props.guests.find((g) => g._id === row.id)
						return (
							<li class={styles.row}>
								{/* A box the same size for every head, so the names line up. */}
								<span class={styles.head}>
									<Show when={row.runner.face}>
										<img src={row.runner.face} alt="" class={styles.face} />
									</Show>
								</span>
								<span class={styles.main}>
									<span class={styles.nameLine}>
										<span class={styles.name}>
											<A href={row.runner.href} class={styles.link}>
												{row.runner.name}
											</A>
										</span>
										<Show when={row.kind === 'guest' && guest()?.extra}>
											<span class={styles.extra}>({guest()?.extra})</span>
										</Show>
										<Show when={row.stretches.length && !row.isWholeWay}>
											<span class={styles.stretch}>
												{row.stretches.map(describe).join(', ')}
											</span>
										</Show>
									</span>
									<span
										class={styles.bar}
										role="img"
										aria-label={
											row.stretches.map(describe).join(', ') || 'Not started'
										}
									>
										<For each={row.stretches}>
											{(s) => (
												<span
													class={styles.run}
													style={{
														left: `${(s.fromKm / total()) * 100}%`,
														width: `${((s.toKm - s.fromKm) / total()) * 100}%`,
													}}
												/>
											)}
										</For>
									</span>
								</span>
								<span class={styles.km}>
									{formatKm(row.km)} km
									<Show when={row.isWholeWay && took()}>
										<span class={styles.time}>{took()}</span>
									</Show>
								</span>
							</li>
						)
					}}
				</For>
			</ul>
		</Show>
	)
}

const styles = {
	empty: css({ textAlign: 'center', opacity: 0.75, m: 0 }),
	rows: css({
		listStyle: 'none',
		p: 0,
		m: 0,
		width: '100%',
		display: 'grid',
		// Head, name over the stretch run, how far: the same columns every row,
		// so everyone lines up.
		gridTemplateColumns: '1.8em minmax(0, 1fr) max-content',
		columnGap: '0.6rem',
		rowGap: '0.75rem',
		alignItems: 'center',
		textAlign: 'left',
	}),
	row: css({ display: 'contents' }),
	head: css({
		display: 'flex',
		justifyContent: 'center',
		alignItems: 'center',
		width: '1.8em',
		height: '1.8em',
	}),
	// Every head scaled to fit the same box, whatever its own size.
	face: css({
		width: '100%',
		height: '100%',
		objectFit: 'contain',
		imageRendering: 'pixelated',
	}),
	main: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.25rem',
		minWidth: 0,
	}),
	nameLine: css({
		display: 'flex',
		flexWrap: 'wrap',
		alignItems: 'baseline',
		columnGap: '0.4rem',
	}),
	name: css({ fontWeight: 'bold' }),
	link: css({ color: 'inherit', textDecoration: 'underline' }),
	extra: css({ opacity: 0.8 }),
	stretch: css({ fontSize: '0.8em', opacity: 0.75, whiteSpace: 'nowrap' }),
	bar: css({
		position: 'relative',
		display: 'block',
		height: '10px',
		background: 'rgba(59, 130, 246, 0.35)',
		border: '2px solid rgba(0, 0, 0, 0.35)',
		borderRadius: '2px',
	}),
	run: css({
		position: 'absolute',
		top: 0,
		bottom: 0,
		background: '#f59e0b',
	}),
	km: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'flex-end',
		fontWeight: 'bold',
		whiteSpace: 'nowrap',
		lineHeight: 1.15,
	}),
	time: css({ fontWeight: 'normal', fontSize: '0.8em', opacity: 0.8 }),
}
