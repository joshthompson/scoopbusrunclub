import { createSignal } from 'solid-js'
import { assetVariants } from './assetVariants'

/**
 * Snow depth (cm) at which the site switches to its snowy look: `-snow` asset
 * variants everywhere they exist, plus a `snow` class on `<body>`.
 *
 * `0` keeps the snowy look on permanently (handy while we're building it out,
 * since it applies before the weather has even loaded) — set it to `1` for the
 * real "there's actually snow on the ground" behaviour.
 */
export const SNOW_THRESHOLD_CM = 2

/**
 * The last real snow depth is remembered, so a load during a snowy spell starts
 * snowy rather than flicking from plain to snowy once the weather arrives.
 */
const STORAGE_KEY = 'scoopbus-snow-depth'

function loadSnowDepth(): number {
	try {
		const stored = Number(localStorage.getItem(STORAGE_KEY))
		return Number.isFinite(stored) ? stored : 0
	} catch {
		return 0
	}
}

function saveSnowDepth(cm: number) {
	try {
		localStorage.setItem(STORAGE_KEY, String(cm))
	} catch {
		// Storage unavailable: the next load just starts from no snow
	}
}

const [snowDepth, setSnowDepth] = createSignal(loadSnowDepth())

/** Current snow depth in cm. */
export { snowDepth }

/** Whether there's enough snow lying around for the snowy look. */
export const isSnowy = () => snowDepth() >= SNOW_THRESHOLD_CM

/** Set from the console, and then left alone by the weather. */
let overridden = false

/**
 * Report the real snow depth from the weather, once it has loaded (reporting
 * while it's still loading would undo the remembered depth).
 */
export function reportSnowDepth(cm: number) {
	saveSnowDepth(cm)
	if (!overridden) setSnowDepth(cm)
}

declare global {
	interface Window {
		setSnow: (cm: number) => string
	}
}

/**
 * `setSnow(5)` from the browser console to pretend there's 5cm of snow lying
 * around; everything swaps live. Sticks until reload, so the weather won't
 * quietly undo it. Any `-snow` variant too big for Vite to inline is fetched at
 * that point rather than up front, so it may pop in a frame late.
 */
if (typeof window !== 'undefined') {
	window.setSnow = (cm: number) => {
		overridden = true
		setSnowDepth(cm)
		// By `cm`, not read back: the game's Solid 2 has the old depth till it flushes.
		return `snowDepth: ${cm}cm — ${cm >= SNOW_THRESHOLD_CM ? 'snowy' : `not snowy (needs ${SNOW_THRESHOLD_CM}cm)`}`
	}
}

/**
 * `normal URL -> snowy URL`: an asset gets a snowy variant just by dropping
 * `foo-snow.png` next to `foo.png`, no wiring required.
 */
const snowVariants = assetVariants('snow')

/**
 * Swap an imported asset URL for its `-snow` variant while it's snowy. Assets
 * without a variant are returned untouched, so this is safe to use anywhere.
 *
 * Reads a signal, so call it inside a reactive context (JSX, a memo, an
 * accessor) rather than at module scope.
 */
export function snowyAsset(url: string): string {
	if (!isSnowy()) return url
	return snowVariants.get(url) ?? url
}
