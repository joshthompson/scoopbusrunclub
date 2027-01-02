import type { JSX } from '@solidjs/web'
import { renderNow } from './paint/renderNow'

/**
 * Helpers for painting the game's art in Draw Hooks (a Controller's `draw`).
 *
 * - Art that changes as the race goes on is painted every time, straight
 *   onto the hook's `ctx`.
 * - Art that doesn't is painted once with `cachedArt`, and drawn from there.
 * - Art that's already an SVG of the game's own, and doesn't change, can be
 *   drawn as an image with `svgArt`, without painting it all again by hand.
 */

/**
 * The most pixels kept painted at once. A phone limits how much canvas a
 * page can have, all told (iOS Safari: about 16 million pixels for any one
 * canvas, and a few hundred megabytes for all of them), so art drawn once
 * and kept is let go of, oldest first, past this.
 */
const MOST_PIXELS = 16_000_000

/**
 * Art drawn this recently, in ms, is in use: not let go of to make room, the
 * cache going over `MOST_PIXELS` instead, up to `MOST_PIXELS_IN_USE`. With
 * more art in view at once than `MOST_PIXELS` (the Sewers' secret, at twice
 * the pixels), letting go of the oldest let go of just what the next frame
 * was to draw, and every frame painted it all again: 140 ms, the worst.
 */
const IN_USE_MS = 500
const MOST_PIXELS_IN_USE = 2 * MOST_PIXELS

const kept = new Map<string, HTMLCanvasElement>()
let keptPixels = 0
/** When each piece kept was last drawn, or asked to be warmed (see `warmArt`). */
const usedAt = new Map<string, number>()

/**
 * What `cachedArt` has done so far, for the frame meter: how many pieces of
 * art it's painted (not found kept), the time that took, how many it let go
 * of, and how many pixels it keeps now. Counts up from the page loading.
 */
export const artStats = { painted: 0, paintMs: 0, dropped: 0, keptPixels: 0 }

/**
 * Art painted once into a canvas of its own and kept, by `key`, to draw with
 * `ctx.drawImage(art, x, y, width, height)`: for art that's the same every
 * time it's drawn. `paint` draws it from (0, 0) to (`width`, `height`).
 *
 * The key has to say everything that changes it (its size, its colours, a
 * Frame), since art with a key already kept isn't painted again. Painted at
 * the screen's pixel density, up to 2, so it's as sharp as the screen
 * shows; keep each one small, a phone has little room for them. Or at
 * `density`, for art that has no need of so many: art seen zoomed out.
 */
export function cachedArt(
	key: string,
	width: number,
	height: number,
	paint: (ctx: CanvasRenderingContext2D) => void,
	density = screenDensity(),
): HTMLCanvasElement {
	const found = kept.get(key)
	if (found) {
		// Used again: the last to be let go of
		kept.delete(key)
		kept.set(key, found)
		usedAt.set(key, performance.now())
		return found
	}
	const started = performance.now()
	const art = document.createElement('canvas')
	art.width = Math.max(1, Math.ceil(width * density))
	art.height = Math.max(1, Math.ceil(height * density))
	const ctx = art.getContext('2d')
	if (ctx) {
		ctx.scale(density, density)
		paint(ctx)
	}
	kept.set(key, art)
	usedAt.set(key, performance.now())
	keptPixels += art.width * art.height
	const now = performance.now()
	// Oldest first: once one's in use, so is all the rest.
	for (const [oldKey, old] of kept) {
		if (keptPixels <= MOST_PIXELS || old === art) break
		const inUse = now - (usedAt.get(oldKey) ?? 0) < IN_USE_MS
		if (inUse && keptPixels <= MOST_PIXELS_IN_USE) break
		kept.delete(oldKey)
		usedAt.delete(oldKey)
		keptPixels -= old.width * old.height
		// Gives its memory back straight away, on iOS above all
		old.width = 0
		old.height = 0
		artStats.dropped++
	}
	artStats.painted++
	artStats.paintMs += performance.now() - started
	artStats.keptPixels = keptPixels
	return art
}

/**
 * How long, in ms, art asked to be warmed stays wanted: not painted once it's
 * not been asked for again in this long, and not let go of to warm other art.
 */
const WANTED_MS = 1000

/** Art asked to be painted ahead (see `warmArt`), by key, the last asked for last. */
const waiting = new Map<
	string,
	{
		width: number
		height: number
		paint: (ctx: CanvasRenderingContext2D) => void
		density: number
		asked: number
	}
>()
let warming = false

/**
 * Art that's about to be seen, painted ahead of it in a quiet moment between
 * frames, and kept, so that once it's in view it's only drawn: `cachedArt`'s
 * arguments, as it'll be asked for then. Big art painted as it comes into
 * view (the Secrets' strips: three at once, dropping into the Caves' mine)
 * held up that frame by tens of ms.
 *
 * Ask every tick it's near (see `nearView`): a piece at a time is painted,
 * the last asked for first, and one not asked for again in `WANTED_MS` is
 * let go of, the camera gone elsewhere. Only ever into room: it never lets go
 * of art that's in use to make some, as `cachedArt` has to for art in view.
 */
export function warmArt(
	key: string,
	width: number,
	height: number,
	paint: (ctx: CanvasRenderingContext2D) => void,
	density = screenDensity(),
) {
	const found = kept.get(key)
	if (found) {
		// Still wanted: not to be let go of for warming anything else.
		kept.delete(key)
		kept.set(key, found)
		usedAt.set(key, performance.now())
		return
	}
	waiting.delete(key)
	waiting.set(key, { width, height, paint, density, asked: performance.now() })
	if (!warming) {
		warming = true
		whenQuiet(warmOne)
	}
}

/** How long warming a piece took, lately: how long a quiet moment it waits for. */
let warmMs = 4

/** The last piece of art asked to be warmed painted, if there's time for it. */
function warmOne(deadline?: IdleDeadline) {
	const now = performance.now()
	for (const [key, ask] of waiting)
		if (now - ask.asked > WANTED_MS || kept.has(key)) waiting.delete(key)
	if (!waiting.size) {
		warming = false
		return
	}
	// Not unless there's time before the next frame's due: or it'd hold that
	// frame up, as painting it as it came into view would have.
	if (deadline && deadline.timeRemaining() < Math.min(warmMs * 1.25, 40)) {
		whenQuiet(warmOne)
		return
	}
	for (const [key, ask] of [...waiting].reverse()) {
		waiting.delete(key)
		// Only into room it can have without letting go of art in use: or
		// what's on screen and what's warmed would push each other out, and
		// be painted again and again.
		const pixels =
			Math.ceil(ask.width * ask.density) * Math.ceil(ask.height * ask.density)
		if (!roomFor(pixels, now)) continue
		cachedArt(key, ask.width, ask.height, ask.paint, ask.density)
		warmMs = (warmMs + performance.now() - now) / 2
		break
	}
	if (waiting.size) whenQuiet(warmOne)
	else warming = false
}

/**
 * Whether `pixels` more art would fit, letting go only of art that's not
 * been drawn, or asked to be warmed, in `WANTED_MS`.
 */
function roomFor(pixels: number, now: number) {
	let free = MOST_PIXELS - keptPixels
	// Oldest first: once one's in use, so is all the rest.
	for (const [key, art] of kept) {
		if (free >= pixels) return true
		if (now - (usedAt.get(key) ?? 0) < WANTED_MS) return false
		free += art.width * art.height
	}
	return free >= pixels
}

/**
 * `run` once the page has nothing else to do; without idle callbacks
 * (Safari), just after the next frame's painted, the longest till the one
 * after. Never forced: a page never quiet enough paints art as it's seen.
 */
export const whenQuiet = (run: (deadline?: IdleDeadline) => void) =>
	'requestIdleCallback' in window
		? requestIdleCallback(run)
		: requestAnimationFrame(() => setTimeout(run))

/**
 * The camera's view and half a view more all round: what's near enough to
 * be in it soon, to `warmArt`. `view` is a Scene's camera (`$scene.canvas.get()`).
 */
export function nearView(view: {
	x(): number
	y(): number
	width(): number
	height(): number
}) {
	const width = view.width()
	const height = view.height()
	return {
		x: view.x() - width / 2,
		y: view.y() - height / 2,
		width: width * 2,
		height: height * 2,
	}
}

/** How many of a canvas's pixels art is painted at, to each of the page's: the screen's, up to 2. */
export const screenDensity = () =>
	Math.min(2, Math.max(1, Math.round(devicePixelRatio || 1)))

const svgs = new Map<string, string>()

/**
 * An SVG of the game's own, as JSX, as an image's URL, to draw in a Draw
 * Hook with its `image(url)`, which loads it once and paints again when it
 * has. Kept by `key`, which has to say everything that changes it.
 *
 * Only for art that's one `<svg>` (not `<div>`s), that doesn't change as the
 * race goes on (or changes between a few looks, each a key of its own), and
 * whose `<image>`s are data URLs: an SVG drawn as an image can't load
 * anything else. CSS animations in it don't play.
 */
export function svgArt(key: string, art: () => JSX.Element): string {
	const found = svgs.get(key)
	if (found) return found
	const holder = document.createElement('div')
	const dispose = renderNow(art, holder)
	const svg = holder.querySelector('svg')
	let url = ''
	if (svg) {
		svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
		const markup = new XMLSerializer().serializeToString(svg)
		url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
	}
	dispose()
	svgs.set(key, url)
	return url
}
