import { BackSignButton } from '@/components/BackSignButton'
import {
	KilometreTable,
	LiveStats,
	RunnerFaces,
} from '@/components/live/LiveDetails'
import { LiveKmGraph } from '@/components/live/LiveKmGraph'
import { LiveClockMap } from '@/components/live/LiveMap'
import { LiveRunnerList } from '@/components/live/LiveRunnerList'
import { createLiveClock } from '@/components/live/liveClock'
import { DirtBlock } from '@/components/ui/DirtBlock'
import { replayControls } from '@/components/ui/replayControls'
import { track } from '@/utils/analytics'
import type { GuestItem } from '@/utils/api'
import { createLiveEvent, createRoute } from '@/utils/live'
import { formatDate } from '@/utils/misc'
import { arrivalAt, formatDuration, routeMetres } from '@shared/live/projection'
import { useParams, useSearchParams } from '@solidjs/router'
import { css } from '@style/css'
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
	const [searchParams, setSearchParams] = useSearchParams<{ replay?: string }>()
	const live = createLiveEvent(() => params.id)
	const route = createRoute(() => live.route()?.points)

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
	// A finished event opens at its end, everyone home, or, come from the home
	// feed's "Watch Replay" (`?replay`), playing from the start.
	createEffect(
		on(finished, (isFinished) => {
			if (isFinished && replayAt() === undefined) setReplayAt(span()?.to)
			if (isFinished && searchParams.replay !== undefined) {
				setSearchParams({ replay: undefined }, { replace: true })
				play()
			}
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

	/** Move the replay to when the group got `km` (real) along. */
	const seekKm = (km: number) => {
		const m = clock.model()
		const s = span()
		if (!m || !s) return
		const arrival = arrivalAt(m, routeMetres(m, km))
		pause()
		setReplayAt(
			Math.min(
				s.to,
				Math.max(s.from, arrival?.time ?? (km > 0 ? s.to : s.from)),
			),
		)
	}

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
								<>
									<div class={styles.layout}>
										<div class={styles.column}>
											<DirtBlock title={state().raceName}>
												<div class={styles.mapBlock}>
													<p class={styles.date}>
														{formatDate(
															new Date(`${state().raceDate}T00:00:00`),
														)}
													</p>
													<LiveClockMap
														route={route()}
														clock={clock}
														height="min(65vh, 640px)"
													/>
													<RunnerFaces runners={clock.runners()} />
													<Show when={finished() && span()}>
														{(s) => (
															<div class={replayControls.controls}>
																<button
																	type="button"
																	class={replayControls.playButton}
																	onClick={() => (playing() ? pause() : play())}
																	aria-label={
																		playing() ? 'Pause' : 'Play the replay'
																	}
																>
																	{playing() ? '⏸' : '▶'}
																</button>
																<div class={replayControls.sliderRow}>
																	<span class={replayControls.time}>
																		{formatDuration(
																			(replayAt() ?? s().to) - s().from,
																		)}
																	</span>
																	<input
																		type="range"
																		class={replayControls.slider}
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
																	<span class={replayControls.time}>
																		{formatDuration(s().to - s().from)}
																	</span>
																</div>
																<div
																	role="group"
																	aria-label="Replay speed"
																	class={replayControls.choiceRow}
																>
																	<For each={REPLAY_SPEEDS}>
																		{(x) => (
																			<button
																				type="button"
																				aria-pressed={speed() === x}
																				class={replayControls.choice}
																				onClick={() => setSpeed(x)}
																			>
																				x{x}
																			</button>
																		)}
																	</For>
																</div>
															</div>
														)}
													</Show>
												</div>
											</DirtBlock>
											<DirtBlock
												title={
													(live.route()?.elevation?.values.length ?? 0) > 1
														? 'Altitude & Speed'
														: 'Speed'
												}
											>
												<LiveKmGraph
													model={model()}
													elevation={live.route()?.elevation}
													distance={clock.distance()}
													onSeek={finished() ? seekKm : undefined}
												/>
											</DirtBlock>
										</div>
										<div class={styles.column}>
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
												{/* Where everyone got to, not where the replay is. */}
												<LiveRunnerList
													state={state()}
													model={model()}
													distance={
														finished() ? model().routeLength : clock.distance()
													}
													guests={props.guests}
												/>
											</DirtBlock>
										</div>
									</div>
									<p class={styles.note}>
										Positions come in every minute or so; between them everyone
										runs on at the pace of the last kilometre.
									</p>
								</>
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
	date: css({ textAlign: 'center', margin: 0, opacity: 0.8 }),
	layout: css({
		display: 'grid',
		gridTemplateColumns: '1fr',
		// Room between rows for the blocks' signs.
		gap: '2rem 1.5rem',
		mt: '1.5rem',
		'@media (min-width: 960px)': {
			gridTemplateColumns: 'minmax(0, 1fr) 380px',
			alignItems: 'start',
		},
	}),
	column: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '2rem',
		minWidth: 0,
	}),
	mapBlock: css({ display: 'flex', flexDirection: 'column', gap: '0.75rem' }),
	note: css({
		textAlign: 'center',
		fontSize: '0.85rem',
		opacity: 0.75,
		margin: 0,
	}),
}
