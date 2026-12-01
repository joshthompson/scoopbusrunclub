import { RUNNER_SCALE } from '../../game/constants'
import type { Playable } from '../../runners/playable'
import { REST_BEAT_MS } from '../../runners/rest'

/**
 * Everyone's poses, and their frames, as the game draws them: for the
 * character explorer (/run/dev/characters), and the pixel editor's previews
 * of a runner's other poses (/run/dev/pixels).
 */

// --- Frames, whatever they're drawn as ------------------------------------------

/**
 * A frame as the engine takes it: a picture, or a strip with which part of
 * it after a `#` (`x,y,w,h`: `x` how far along, in screen pixels at
 * `RUNNER_SCALE`, the strip slid that way, wrapping round: left, below 0,
 * for the bonus runners'; right, for the website's, the members'; `w`, `h`
 * the strip's size in cells).
 */
export const parse = (url: string) => {
	const [src, crop] = url.split('#')
	if (!crop) return { src }
	const [x, , w, h] = crop.split(',').map(Number)
	return { src, crop: { x, w, h } }
}

/**
 * How far along its strip a frame is, in cells, from its `x`: the strip
 * slid that far, as a background repeating along is, so slid right (above
 * 0) it wraps round, and what shows is that far back from its end.
 */
export const alongStrip = (x: number, stripCells: number) => {
	const strip = stripCells * RUNNER_SCALE
	return (((-x % strip) + strip) % strip) / RUNNER_SCALE
}

const images = new Map<string, Promise<HTMLImageElement | undefined>>()
export function load(src: string) {
	let image = images.get(src)
	if (!image) {
		image = new Promise((resolve) => {
			const img = new Image()
			img.onload = () => resolve(img)
			img.onerror = () => resolve(undefined)
			img.src = src
		})
		images.set(src, image)
	}
	return image
}

/** Where a frame is in its picture, in the picture's pixels, and its size in cells. */
export interface Region {
	img: HTMLImageElement
	sx: number
	sw: number
	sh: number
	w: number
	h: number
}

/**
 * A frame's region: from its strip, `width` cells across; or the whole of
 * its picture, a cell its height over `height` pixels (a pixel a cell for
 * the PNGs, two for anyone drawn from a look).
 */
export async function regionOf(url: string, width: number, height: number) {
	const frame = parse(url)
	const img = await load(frame.src)
	if (!img) return undefined
	if (frame.crop) {
		const k = img.naturalWidth / frame.crop.w
		return {
			img,
			sx: alongStrip(frame.crop.x, frame.crop.w) * k,
			sw: width * k,
			sh: img.naturalHeight,
			w: width,
			h: frame.crop.h,
		} satisfies Region
	}
	const k = Math.max(1, Math.round(img.naturalHeight / height))
	return {
		img,
		sx: 0,
		sw: img.naturalWidth,
		sh: img.naturalHeight,
		w: img.naturalWidth / k,
		h: img.naturalHeight / k,
	} satisfies Region
}

// --- Everyone's poses ------------------------------------------------------------

export interface Pose {
	name: string
	/** What it's for, in a few words. */
	about: string
	frames: string[]
	/** A frame's size in cells, if it's from a strip. */
	width: number
	height: number
	/** Which frame when, a step each, and how long a step is (ms). */
	steps: number[]
	stepMs: number
	/**
	 * Its frames as they are on disk, if they're shown recoloured (in
	 * Midnattsloppet's T-shirt): what the pixel editor's to open.
	 */
	files?: string[]
	/**
	 * Its frames are however many fit across its picture (see
	 * `runners/strips.ts`), so the pixel editor can add frames to it, or
	 * take them out: anywhere, for one played in order (`insert`); only at
	 * the end, for a rest, played by its recipe's timeline, frame by number
	 * (`append`).
	 */
	resize?: 'insert' | 'append'
}

const each = (frames: string[]) => frames.map((_, i) => i)

/** Everything `runner` can be drawn as: animations first, then single poses. */
export function posesOf(runner: Playable): Pose[] {
	const s = runner.sprite
	const out: Pose[] = []
	const add = (pose: Omit<Pose, 'steps' | 'stepMs'> & Partial<Pose>) =>
		out.push({ steps: each(pose.frames), stepMs: 1000, ...pose })
	add({
		name: 'run',
		about: `${s.run.length} frames`,
		frames: s.run,
		width: s.width,
		height: s.height,
		stepMs: 90,
		resize: 'insert',
	})
	if (s.rest)
		add({
			name: 'rest',
			about: `${s.rest.count} frames, ${((s.rest.beats.length * REST_BEAT_MS) / 1000).toFixed(1)} s round`,
			frames: s.rest.frames,
			width: s.rest.width,
			height: s.rest.height,
			steps: s.rest.beats,
			stepMs: REST_BEAT_MS,
			resize: 'append',
		})
	if (s.dance)
		add({
			name: 'dance',
			about: `${s.dance.frames.length} frames, ${s.dance.interval} ms each`,
			frames: s.dance.frames,
			width: s.dance.width,
			height: s.dance.height,
			stepMs: s.dance.interval,
			resize: 'insert',
		})
	if (s.swim)
		add({
			name: 'swim',
			about: `${s.swim.frames.length} frames`,
			frames: s.swim.frames,
			width: s.swim.width,
			height: s.swim.height,
			stepMs: 260,
			resize: 'insert',
		})
	if (s.soar)
		for (const [kind, frames] of [
			['soar (skis)', s.soar.ski],
			['soar (board)', s.soar.board],
		] as const)
			add({
				name: kind,
				about: 'off a big jump',
				frames: [...frames],
				width: s.soar.width,
				height: s.soar.height,
				stepMs: 90,
				resize: 'insert',
			})
	const singles: [string, string, string | undefined][] = [
		['stand', 'stood still', s.stand],
		['sit', 'ducking', s.sit],
		['ski', 'on skis', s.ski],
		['ski tuck', 'curled up on skis', s.skiTuck],
		['snowboard', 'on a snowboard', s.snowboard],
		['pogo', 'on a pogo stick', s.pogo],
		['dive', 'diving in', s.dive],
		['face', 'their face', s.face],
	]
	for (const [name, about, frame] of singles)
		if (frame)
			add({
				name,
				about,
				frames: [frame],
				width: s.width,
				height: s.height,
			})
	return out
}
