import { onCleanup, onMount } from 'solid-js'

/**
 * Follows the mouse or a finger across a graph, reporting its x from the
 * graph's left edge, or null once it's gone. A drag that starts on the graph
 * keeps being followed after it leaves, until the finger lifts.
 *
 * Spread the returned handlers onto the element `element` gives.
 */
export function createGraphPointer(
	element: () => Element | undefined,
	report: (x: number | null) => void,
) {
	/** Whether a touch interaction started on the graph. */
	let isTouching = false

	const toLocal = (clientX: number) =>
		clientX - (element()?.getBoundingClientRect().left ?? 0)

	const handleTouchMove = (e: TouchEvent) => {
		if (!isTouching) return
		e.preventDefault()
		const touch = e.touches[0]
		if (touch) report(toLocal(touch.clientX))
	}

	const handleTouchEnd = () => {
		if (!isTouching) return
		isTouching = false
		report(null)
	}

	onMount(() => {
		// On the document, so dragging off the graph still works.
		document.addEventListener('touchmove', handleTouchMove, { passive: false })
		document.addEventListener('touchend', handleTouchEnd)
		document.addEventListener('touchcancel', handleTouchEnd)

		onCleanup(() => {
			document.removeEventListener('touchmove', handleTouchMove)
			document.removeEventListener('touchend', handleTouchEnd)
			document.removeEventListener('touchcancel', handleTouchEnd)
		})
	})

	return {
		onMouseMove: (e: MouseEvent) => report(toLocal(e.clientX)),
		onMouseLeave: () => report(null),
		onTouchStart: (e: TouchEvent) => {
			e.preventDefault()
			isTouching = true
			const touch = e.touches[0]
			if (touch) report(toLocal(touch.clientX))
		},
	}
}
