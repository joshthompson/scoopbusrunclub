import { DirtBlock } from '@/components/ui/DirtBlock'
import type { GuestItem } from '@/utils/api'
import {
	POLL_MS,
	createLiveEvent,
	createRoute,
	fetchCurrentLiveEvents,
	onInterval,
} from '@/utils/live'
import { A } from '@solidjs/router'
import { css } from '@style/css'
import { Show, createSignal } from 'solid-js'
import { Emoji } from '../ui/Emoji'
import { notchButton } from '../ui/notchButton'
import { RunnerFaces } from './LiveDetails'
import { LiveClockMap } from './LiveMap'
import { createLiveClock } from './liveClock'

/**
 * The home feed's map of whatever event is live right now, if one is. Checks
 * on load and every minute after, so the map turns up when the event starts.
 */
export function LiveNow(props: { guests: GuestItem[] }) {
	const [current, setCurrent] = createSignal<{
		raceId: string
		raceName: string
	}>()
	const check = async () => setCurrent((await fetchCurrentLiveEvents())[0])
	check()
	onInterval(check, POLL_MS)

	return (
		<Show when={current()} keyed>
			{(event) => <LiveNowMap raceId={event.raceId} guests={props.guests} />}
		</Show>
	)
}

function LiveNowMap(props: { raceId: string; guests: GuestItem[] }) {
	const live = createLiveEvent(() => props.raceId)
	const route = createRoute(() => live.route())
	const clock = createLiveClock({
		state: live.state,
		route,
		skew: live.skew,
		guests: () => props.guests,
	})

	return (
		<Show when={live.state() && clock.model()}>
			<DirtBlock title="Live Now" signType="purple">
				<div class={styles.content}>
					<h3 class={styles.name}>{live.state()?.raceName}</h3>
					<LiveClockMap route={route()} clock={clock} height="360px" />
					<RunnerFaces runners={clock.runners()} />
					<div>
						<A
							href={`/live/${props.raceId}`}
							class={notchButton}
							data-link-area="page"
						>
							<Emoji emoji="📡" animation="none" /> Open Live Page
						</A>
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
}
