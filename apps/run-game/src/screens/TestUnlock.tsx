import { createSignal } from 'scoopjs'
import { Show, onCleanup } from 'solid-js'
import type { Playable } from '../runners/playable'
import { UnlockReveal } from './UnlockReveal'

/**
 * `testUnlock()`'s runners shown off one after another, as at the end of a
 * course, over the menus' scene: Enter (or Space, or Esc) or Continue for the
 * next, then `onLeave`.
 */
export function TestUnlock(props: {
	runners: Playable[]
	onLeave: () => void
}) {
	const [index, setIndex] = createSignal(0)
	const next = () => {
		if (index() + 1 < props.runners.length) setIndex((i) => i + 1)
		else props.onLeave()
	}
	const onKey = (event: KeyboardEvent) => {
		if (
			!event.repeat &&
			(event.key === 'Enter' || event.key === ' ' || event.key === 'Escape')
		) {
			event.preventDefault()
			next()
		}
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))
	return (
		// Keyed: each its own reveal, popping in and cheering.
		<Show when={props.runners[index()]} keyed>
			{(runner) => (
				<UnlockReveal
					runner={runner}
					number={index() + 1}
					count={props.runners.length}
					onContinue={next}
				/>
			)}
		</Show>
	)
}
