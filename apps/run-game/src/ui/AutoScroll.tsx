import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { onCleanup, onSettled } from 'solid-js'

/** How fast it scrolls, in pixels a second: two or three rows a second. */
const SPEED = 60
/** The part of each way it's moving, not waiting at an end (see `auto-scroll` in styles.css). */
const MOVING = 0.84
/** However short the way, a go each way takes at least this long, in seconds. */
const SHORTEST = 3

/**
 * A list no taller than `maxHeight` (8 Players' rows, wherever it's used):
 * any more and it scrolls by itself, down to the bottom, a wait,
 * and back up, over and over, so everyone's seen in turn with nobody
 * having to scroll. As tall as its rows, if they fit.
 */
export function AutoScroll(props: {
	maxHeight: number
	/** The rows' own layout: a column's gap, say. */
	style?: JSX.CSSProperties
	children: JSX.Element
}) {
	let outer: HTMLDivElement | undefined
	let inner: HTMLDivElement | undefined
	/** How far it has to go to show the last row: nothing, if they fit. */
	const [travel, setTravel] = createSignal(0)
	onSettled(() => {
		const measure = () =>
			outer &&
			inner &&
			setTravel(Math.max(0, inner.offsetHeight - outer.clientHeight))
		measure()
		const watch = new ResizeObserver(measure)
		if (outer) watch.observe(outer)
		if (inner) watch.observe(inner)
		return () => watch.disconnect()
	})
	const seconds = () => Math.max(SHORTEST, travel() / SPEED / MOVING)
	return (
		<div
			ref={outer}
			style={{
				// Clipped above and below only: a row wider than the list (a long
				// place, "25th") still shows at its sides.
				'overflow-x': 'visible',
				'overflow-y': 'clip',
				'max-height': `${props.maxHeight}px`,
				'min-height': 0,
				'flex-shrink': 1,
			}}
		>
			<div
				ref={inner}
				style={{
					...props.style,
					...(travel() > 0
						? {
								'--scroll-travel': `${-travel()}px`,
								animation: `auto-scroll ${seconds().toFixed(2)}s ease-in-out infinite alternate`,
							}
						: {}),
				}}
			>
				{props.children}
			</div>
		</div>
	)
}
