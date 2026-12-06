import { BackSignButton } from '@/components/BackSignButton'
import { DirtBlock } from '@/components/ui/DirtBlock'
import { fetchCurrentLiveEvents } from '@/utils/live'
import { useNavigate } from '@solidjs/router'
import { css } from '@style/css'
import { Show, createSignal, onMount } from 'solid-js'

/**
 * `/live`: whatever event is live right now, a link that's the same every
 * time. With one on, it goes straight there; without, it says so.
 */
export function LiveNowPage() {
	const navigate = useNavigate()
	const [nothingLive, setNothingLive] = createSignal(false)

	onMount(async () => {
		const current = (await fetchCurrentLiveEvents()).find(
			(e) => e.status === 'live',
		)
		if (current) navigate(`/live/${current.raceId}`, { replace: true })
		else setNothingLive(true)
	})

	return (
		<div class={styles.page}>
			<Show
				when={nothingLive()}
				fallback={<p class={styles.text}>Looking for a live event…</p>}
			>
				<DirtBlock title="Live" signType="purple">
					<p class={styles.text}>
						Nothing's live right now. When the club's running an event live,
						this is where to follow it.
					</p>
				</DirtBlock>
				<BackSignButton />
			</Show>
		</div>
	)
}

const styles = {
	page: css({
		width: 'calc(100% - 2rem)',
		maxWidth: '700px',
		margin: '1rem auto',
		display: 'flex',
		flexDirection: 'column',
		gap: '1rem',
	}),
	text: css({ textAlign: 'center', margin: '0.5rem 0' }),
}
