import { play } from '../sfx'
import type { World } from './world'

/**
 * A thunderstorm over a course (see `CourseLook['lightning']`), Halloween
 * Town's: every so often, lightning across the sky, flickering twice and
 * fading, and a moment later, thunder. While it's lit up, everyone's seen
 * through to their bones, a skeleton (see `draw/xray.ts`). All by the
 * tick, so it strikes at the same moment on every screen.
 */

/** How long a stretch of storm is, in ticks: up to one strike in each. */
const WINDOW = 420
/** The share of stretches with no strike in them at all. */
const QUIET = 0.2
/** How far into its stretch a strike can come, earliest and latest. */
const EARLIEST = 40
const LATEST = WINDOW - 80
/** How long after the lightning its thunder comes. */
const THUNDER_AFTER = 24
/**
 * How bright a strike is, a tick at a time from when it comes: lit, a
 * flicker dark, lit again and held there a while, long enough to see
 * everyone's bones by, then fading.
 */
const FLASH = [
	1,
	1,
	1,
	0.9,
	0.2,
	0.15,
	0.2,
	...Array.from({ length: 24 }, (_, i) => 1 - i * 0.008),
	0.7,
	0.6,
	0.5,
	0.42,
	0.35,
	0.28,
	0.22,
	0.17,
	0.13,
	0.1,
	0.07,
	0.05,
	0.03,
]
/** Bright enough, a strike, to see everyone's bones by. */
const XRAY = 0.6

/** A number between 0 and 1 for each `n`, the same every time. */
const hash = (n: number) => {
	const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453
	return x - Math.floor(x)
}

/** When the strike in the stretch `tick` is in comes, if there's one: its tick. */
function strikeIn(tick: number) {
	const window = Math.floor(tick / WINDOW)
	if (hash(window) < QUIET) return undefined
	return (
		window * WINDOW +
		EARLIEST +
		Math.floor(hash(window + 0.5) * (LATEST - EARLIEST))
	)
}

/** Whether a course has a storm over it. */
export const stormy = (world: Pick<World, 'course'>) =>
	!!world.course.look?.lightning

/** How bright the lightning is, `tick` in: none, mostly. */
export function flashAt(world: Pick<World, 'course'>, tick: number) {
	if (!stormy(world)) return 0
	const at = strikeIn(tick)
	if (at === undefined) return 0
	return FLASH[tick - at] ?? 0
}

/** Whether the lightning's bright enough, `tick` in, to see everyone's bones by. */
export const xrayAt = (world: Pick<World, 'course'>, tick: number) =>
	flashAt(world, tick) >= XRAY

/** How far across the sky, a share of it, the strike lit `tick` in comes down. */
export function strikeAcross(tick: number) {
	const at = strikeIn(tick)
	return at === undefined ? 0 : hash(Math.floor(at / WINDOW) * 7.3)
}

/** A storm, a tick: thunder, a moment after each strike. */
export function stepLightning(world: World) {
	if (!stormy(world)) return
	const tick = world.ticks()
	if (strikeIn(tick - THUNDER_AFTER) === tick - THUNDER_AFTER) play('thunder')
}
