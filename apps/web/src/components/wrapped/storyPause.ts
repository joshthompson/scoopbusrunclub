import { type Accessor, createContext, useContext } from 'solid-js'

/**
 * Whether the Wrapped story is paused, for the slide's art to hold still with
 * it. CSS animations are paused by the story itself; this is for the ones
 * driven from script (a dance's frames, the course replay, the league race).
 * Anywhere outside the story it's never paused.
 */
export const StoryPausedContext = createContext<Accessor<boolean>>(() => false)

export const useStoryPaused = () => useContext(StoryPausedContext)

/**
 * A clock for an animation-frame loop that stops while `paused`: call it with
 * each frame's time and it gives the milliseconds that have run unpaused.
 */
export function pausableClock(paused: Accessor<boolean>) {
	let elapsed = 0
	let last: number | undefined
	return (now: number) => {
		if (last !== undefined && !paused()) elapsed += now - last
		last = now
		return elapsed
	}
}
