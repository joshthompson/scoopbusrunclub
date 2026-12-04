import {
	type Accessor,
	createEffect,
	createSignal,
	on,
	onCleanup,
} from 'solid-js'
import type { GraphPoint } from '../graph'
import { usePixelGraph } from './PixelGraphFrame'

/** Gentle in, gentle out, so the lines ease across (as Wrapped's race does). */
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/**
 * How far across a line is drawn, 0 to 1, easing up to 1 over `durationMs`
 * once its graph can be seen: inside a `PixelGraphFrame`, that's once it's on
 * screen with the splash gone, so it isn't drawn out unseen. It's 1 from the
 * start for anyone who'd rather things didn't move.
 *
 * It counts from when it's made, so make it in a component that lives as
 * long as its line does (keyed on the series, not on the data, which is
 * remade on every resize), and a line added later draws in on its own.
 */
export function createDrawIn(
	options: { durationMs?: number; delayMs?: number } = {},
): Accessor<number> {
	const durationMs = options.durationMs ?? 1600
	const delayMs = options.delayMs ?? 150
	const reducedMotion =
		typeof window !== 'undefined' &&
		window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

	const [progress, setProgress] = createSignal(reducedMotion ? 1 : 0)
	if (reducedMotion) return progress

	const graph = usePixelGraph()
	const isSeen = graph?.isSeen ?? (() => true)
	let frame = 0
	let started = false

	createEffect(
		on(isSeen, (seen) => {
			if (!seen || started) return
			started = true
			let start: number | undefined
			const tick = (now: number) => {
				start ??= now
				const t = Math.min(1, Math.max(0, (now - start - delayMs) / durationMs))
				setProgress(ease(t))
				if (t < 1) frame = requestAnimationFrame(tick)
			}
			frame = requestAnimationFrame(tick)
		}),
	)
	onCleanup(() => cancelAnimationFrame(frame))

	return progress
}

/**
 * How far along a series of `count` positions a line `progress` (0 to 1) of
 * the way across has got, as a fractional index: position `i` has been
 * reached once this is at least `i`.
 */
export const reachedIndex = (count: number, progress: number) =>
	progress * Math.max(0, count - 1)

/**
 * The part of a line drawn `progress` (0 to 1) of the way across: every
 * point it's reached, then its tip partway to the next.
 */
export function revealPoints(
	points: (GraphPoint | null)[],
	progress: number,
): (GraphPoint | null)[] {
	if (progress >= 1) return points
	const along = reachedIndex(points.length, progress)
	const whole = Math.floor(along)
	const shown = points.slice(0, whole + 1)
	const from = points[whole]
	const to = points[whole + 1]
	const part = along - whole
	if (from && to && part > 0) {
		shown.push({
			x: from.x + (to.x - from.x) * part,
			y: from.y + (to.y - from.y) * part,
		})
	}
	return shown
}
