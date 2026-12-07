import { DirtBlock } from '@/components/ui/DirtBlock'
import type { GuestItem } from '@/utils/api'
import {
	type CurrentLiveEvent,
	POLL_MS,
	createLiveEvent,
	createRoute,
	fetchCurrentLiveEvents,
	onInterval,
} from '@/utils/live'
import { formatDuration } from '@shared/live/projection'
import { A } from '@solidjs/router'
import { css } from '@style/css'
import { Show, createSignal } from 'solid-js'
import { Emoji } from '../ui/Emoji'
import { notchButton } from '../ui/notchButton'
import { RunnerFaces } from './LiveDetails'
import { LiveClockMap } from './LiveMap'
import { createLiveClock } from './liveClock'

/**
 * The home feed's map of whatever event is live right now, if one is, or of
 * one finished in the last 12 hours, with its replay. Checks on load and every
 * minute after, so the map turns up when the event starts.
 */
export function LiveNow(props: { guests: GuestItem[] }) {
	const [current, setCurrent] = createSignal<CurrentLiveEvent>()
	const check = async () => setCurrent((await fetchCurrentLiveEvents())[0])
	check()
	onInterval(check, POLL_MS)

	return (
		// Keyed on the id, not the answer: each poll's a new object, and the map
		// keeps its own state fresh.
		<Show when={current()?.raceId} keyed>
			{(raceId) => <LiveNowMap raceId={raceId} guests={props.guests} />}
		</Show>
	)
}

function LiveNowMap(props: { raceId: string; guests: GuestItem[] }) {
	const live = createLiveEvent(() => props.raceId)
	const route = createRoute(() => live.route()?.points)
	const clock = createLiveClock({
		state: live.state,
		route,
		skew: live.skew,
		guests: () => props.guests,
	})

	const finished = () => live.state()?.status === 'finished'
	const took = () => {
		const s = live.state()
		return s?.startedAt && s.finishedAt
			? formatDuration(s.finishedAt - s.startedAt)
			: undefined
	}

	return (
		<Show when={live.state() && clock.model()}>
			<DirtBlock
				title={finished() ? 'Recently Finished' : 'Live Now'}
				signType="purple"
			>
				<div class={styles.content}>
					<h3 class={styles.name}>{live.state()?.raceName}</h3>
					<Show when={finished() && took()}>
						<p class={styles.took}>Finished in {took()}</p>
					</Show>
					<LiveClockMap route={route()} clock={clock} height="360px" />
					<RunnerFaces runners={clock.runners()} />
					<div>
						<Show
							when={finished()}
							fallback={
								<A
									href={`/live/${props.raceId}`}
									class={notchButton}
									data-link-area="page"
								>
									<Emoji emoji="📡" animation="none" /> Open Live Page
								</A>
							}
						>
							{/* Straight into the replay, from the start (see LivePage). */}
							<A
								href={`/live/${props.raceId}?replay`}
								class={notchButton}
								data-link-area="page"
							>
								<Emoji emoji="▶" animation="none" /> Watch Replay
							</A>
						</Show>
					</div>
				</div>
			</DirtBlock>
		</Show>
	)
}

const styles = {
	content: css({
		display: 'flex',
		flexDirection: 'column',
		gap: '0.75rem',
		textAlign: 'center',
	}),
	name: css({ margin: 0, fontSize: '1.2rem' }),
	took: css({ margin: '-0.5rem 0 0' }),
}
