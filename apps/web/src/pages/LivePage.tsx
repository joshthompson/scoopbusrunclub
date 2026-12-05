import { BackSignButton } from '@/components/BackSignButton'
import {
	KilometreTable,
	LiveStats,
	ParticipantTable,
	RunnerFaces,
} from '@/components/live/LiveDetails'
import { LiveClockMap } from '@/components/live/LiveMap'
import { createLiveClock } from '@/components/live/liveClock'
import { DirtBlock } from '@/components/ui/DirtBlock'
import { FieldBlock } from '@/components/ui/FieldBlock'
import { track } from '@/utils/analytics'
import type { GuestItem } from '@/utils/api'
import { createLiveEvent, createRoute, resolveRunner } from '@/utils/live'
import { formatDate } from '@/utils/misc'
import { formatDuration } from '@shared/live/projection'
import { useParams } from '@solidjs/router'
import { css, cx } from '@style/css'
import { For, Show, createEffect, createSignal, on, onCleanup } from 'solid-js'
import { NotFoundPage } from './NotFoundPage'

/** How many times faster than real life the replay can run. */
const REPLAY_SPEEDS = [60, 120, 300, 600]

/**
 * A live event: the map with the group running on it, and the numbers beside
 * it. Polls for fresh positions every minute; in between, and beyond, the
 * group runs on at its current pace. Once it's finished, a replay.
 */
export function LivePage(props: { guests: GuestItem[] }) {
	const params = useParams<{ id: string }>()
	const live = createLiveEvent(() => params.id)
	const route = createRoute(() => live.route())

	// The replay, once it's finished: a moment in the event, and a speed.
	const [replayAt, setReplayAt] = createSignal<number | undefined>()
	const [playing, setPlaying] = createSignal(false)
	const [speed, setSpeed] = createSignal(120)
	const finished = () => live.state()?.status === 'finished'
	const span = () => {
		const s = live.state()
		return s?.startedAt && s.finishedAt
			? { from: s.startedAt, to: s.finishedAt }
			: undefined
	}
	// A finished event opens at its end, everyone home.
	createEffect(
		on(finished, (isFinished) => {
			if (isFinished && replayAt() === undefined) setReplayAt(span()?.to)
			if (!isFinished) {
				setReplayAt(undefined)
				setPlaying(false)
			}
		}),
	)

	let lastFrame = performance.now()
	let raf = 0
	const step = (frameAt: number) => {
		const s = span()
		const at = replayAt()
		if (!playing() || !s || at === undefined) return
		const next = at + (frameAt - lastFrame) * speed()
		lastFrame = frameAt
		if (next >= s.to) {
			setReplayAt(s.to)
			setPlaying(false)
			return
		}
		setReplayAt(next)
		raf = requestAnimationFrame(step)
	}
	const play = () => {
		const s = span()
		if (!s) return
		const restart = (replayAt() ?? s.to) >= s.to
		if (restart) setReplayAt(s.from)
		setPlaying(true)
		lastFrame = performance.now()
		raf = requestAnimationFrame(step)
		// Track the replay being played in Mixpanel
		track('live_replay_played', { replay_speed: speed(), is_restart: restart })
	}
	const pause = () => {
		setPlaying(false)
		cancelAnimationFrame(raf)
	}
	onCleanup(() => cancelAnimationFrame(raf))

	const clock = createLiveClock({
		state: live.state,
		route,
		skew: live.skew,
		guests: () => props.guests,
		replayAt: () => (finished() ? replayAt() : undefined),
		replayPlaying: playing,
	})

	// The tables move on slower than the map.
	const [tableNow, setTableNow] = createSignal(clock.now())
	const tableTimer = setInterval(() => setTableNow(clock.now()), 15_000)
	onCleanup(() => clearInterval(tableTimer))

	return (
		<div class={styles.page}>
			<Show when={live.state() !== null} fallback={<NotFoundPage />}>
				<Show
					when={live.state()}
					fallback={<p class={styles.loading}>Loading…</p>}
				>
					{(state) => (
						<Show
							when={clock.model()}
							fallback={<p class={styles.loading}>Loading…</p>}
						>
							{(model) => (
								<FieldBlock title={state().raceName}>
									<p class={styles.date}>
										{formatDate(new Date(`${state().raceDate}T00:00:00`))}
									</p>
									<div class={styles.layout}>
										<div class={styles.mapColumn}>
											<LiveClockMap
												route={route()}
												clock={clock}
												height="min(65vh, 640px)"
											/>
											<RunnerFaces runners={clock.runners()} />
											<Show when={finished() && span()}>
												{(s) => (
													<div class={styles.replay}>
														<button
															type="button"
															class={styles.playButton}
															onClick={() => (playing() ? pause() : play())}
															aria-label={
																playing() ? 'Pause' : 'Play the replay'
															}
														>
															{playing() ? '⏸' : '▶'}
														</button>
														<input
															type="range"
															class={styles.slider}
															min={s().from}
															max={s().to}
															step={1000}
															value={replayAt() ?? s().to}
															onInput={(e) => {
																pause()
																setReplayAt(Number(e.currentTarget.value))
															}}
															aria-label="Replay time"
														/>
														<span class={styles.replayTime}>
															{formatDuration(
																(replayAt() ?? s().to) - s().from,
															)}
														</span>
														<div class={styles.speeds}>
															<For each={REPLAY_SPEEDS}>
																{(x) => (
																	<button
																		type="button"
																		class={cx(
																			styles.speedButton,
																			speed() === x && styles.speedActive,
																		)}
																		onClick={() => setSpeed(x)}
																	>
																		{x}×
																	</button>
																)}
															</For>
														</div>
													</div>
												)}
											</Show>
										</div>
										<div class={styles.side}>
											<DirtBlock>
												<LiveStats
													model={model()}
													distance={clock.distance()}
													now={tableNow()}
												/>
											</DirtBlock>
											<DirtBlock title="Kilometres">
												<KilometreTable model={model()} now={tableNow()} />
											</DirtBlock>
											<DirtBlock title="Runners">
												<ParticipantTable
													state={state()}
													model={model()}
													distance={clock.distance()}
													runners={(p) => resolveRunner(p, props.guests)}
												/>
											</DirtBlock>
										</div>
									</div>
									<p class={styles.note}>
										Positions come in every minute or so; between them everyone
										runs on at the pace of the last kilometre.
									</p>
								</FieldBlock>
							)}
						</Show>
					)}
				</Show>
			</Show>
			<BackSignButton />
		</div>
	)
}

const styles = {
	page: css({
		width: 'calc(100% - 2rem)',
		maxWidth: '1400px',
		margin: '1rem auto',
		display: 'flex',
		flexDirection: 'column',
		gap: '1rem',
	}),
	loading: css({ textAlign: 'center', padding: '2rem' }),
	date: css({ textAlign: 'center', margin: '0 0 0.75rem', opacity: 0.8 }),
	layout: css({
		display: 'grid',
		gridTemplateColumns: '1fr',
		gap: '1.5rem',
		'@media (min-width: 960px)': {
			gridTemplateColumns: 'minmax(0, 1fr) 380px',
			alignItems: 'start',
		},
	}),
	mapColumn: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.75rem',
		minWidth: 0,
	}),
	side: css({ display: 'flex', flexDirection: 'column', gap: '2rem' }),
	replay: css({
		display: 'flex',
		flexWrap: 'wrap',
		alignItems: 'center',
		justifyContent: 'center',
		gap: '0.5rem 0.75rem',
	}),
	playButton: css({
		fontSize: '1.4rem',
		width: '44px',
		height: '44px',
		border: '2px solid var(--color-black)',
		borderRadius: '4px',
		background: 'var(--color-white)',
		color: 'var(--color-black)',
		cursor: 'pointer',
	}),
	slider: css({ flex: '1 1 200px', cursor: 'pointer' }),
	replayTime: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.6rem',
		minWidth: '70px',
		textAlign: 'center',
	}),
	speeds: css({ display: 'flex', gap: '0.3rem' }),
	speedButton: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.15rem',
		padding: '0.2rem 0.6rem',
		border: '2px solid var(--color-black)',
		borderRadius: '2px',
		background: 'rgba(255,255,255,0.1)',
		color: 'var(--color-black)',
		cursor: 'pointer',
	}),
	speedActive: css({ background: 'var(--color-white)' }),
	note: css({
		textAlign: 'center',
		fontSize: '0.85rem',
		opacity: 0.75,
		margin: '1rem 0 0',
	}),
}
