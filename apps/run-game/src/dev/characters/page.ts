import { RUNNER_SCALE } from '../../game/constants'
import { BONUS_RUNNERS } from '../../runners/bonus'
import { customRunners } from '../../runners/customRunners'
import { guests, loadGuests } from '../../runners/guests'
import {
	CLUB,
	MEMBERS,
	type Playable,
	customPlayable,
} from '../../runners/playable'
import { REST_BEAT_MS } from '../../runners/rest'

/**
 * The character explorer (/run/dev/characters): everyone there is to run as,
 * each pose they've got, animated as the game plays it and laid out as a
 * sprite sheet, frame by frame; and a line-up of everyone in one pose, side
 * by side, to compare them. Read straight from the game's own runners, so
 * it's always what the game has.
 */

// --- Frames, whatever they're drawn as ------------------------------------------

/**
 * A frame as the engine takes it: a picture, or a strip with which part of
 * it after a `#` (`x,y,w,h`: `x` how far along, in screen pixels at
 * `RUNNER_SCALE`, the strip slid that way, wrapping round: left, below 0,
 * for the bonus runners'; right, for the website's, the members'; `w`, `h`
 * the strip's size in cells).
 */
const parse = (url: string) => {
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
const alongStrip = (x: number, stripCells: number) => {
	const strip = stripCells * RUNNER_SCALE
	return (((-x % strip) + strip) % strip) / RUNNER_SCALE
}

const images = new Map<string, Promise<HTMLImageElement | undefined>>()
function load(src: string) {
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
interface Region {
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
async function regionOf(url: string, width: number, height: number) {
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

interface Pose {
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
}

const each = (frames: string[]) => frames.map((_, i) => i)

/** Everything `runner` can be drawn as: animations first, then single poses. */
function posesOf(runner: Playable): Pose[] {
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
		})
	if (s.dance)
		add({
			name: 'dance',
			about: `${s.dance.frames.length} frames, ${s.dance.interval} ms each`,
			frames: s.dance.frames,
			width: s.dance.width,
			height: s.dance.height,
			stepMs: s.dance.interval,
		})
	if (s.swim)
		add({
			name: 'swim',
			about: '2 frames',
			frames: s.swim.frames,
			width: s.swim.width,
			height: s.swim.height,
			stepMs: 260,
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

const isAnimated = (pose: Pose) => pose.frames.length > 1

// --- Settings ------------------------------------------------------------------

const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T
const settings = {
	zoom: 3,
	speed: 1,
	playing: true,
	/** Facing right, as the game draws them; the art itself faces left. */
	mirror: true,
}

// --- Drawing ---------------------------------------------------------------------

/** A pose on a canvas: its frames' regions, and which it's on. */
interface Shown {
	canvas: HTMLCanvasElement
	pose: Pose
	regions: (Region | undefined)[]
	/** Where in its steps it starts: everyone not in step. */
	offset: number
	drawn: number
	visible: boolean
}
const shown: Shown[] = []

const seen = new IntersectionObserver((entries) => {
	for (const entry of entries) {
		const item = shown.find((s) => s.canvas === entry.target)
		if (item) item.visible = entry.isIntersecting
	}
})

/** The canvas a pose is drawn on: as big as its biggest frame, zoomed. */
async function poseCanvas(pose: Pose, offset = 0) {
	const canvas = document.createElement('canvas')
	canvas.className = 'pose'
	const regions = await Promise.all(
		pose.frames.map((f) => regionOf(f, pose.width, pose.height)),
	)
	const w = Math.max(1, ...regions.map((r) => r?.w ?? 0))
	const h = Math.max(1, ...regions.map((r) => r?.h ?? 0))
	canvas.width = Math.round(w * settings.zoom)
	canvas.height = Math.round(h * settings.zoom)
	const item: Shown = {
		canvas,
		pose,
		regions,
		offset,
		drawn: -1,
		visible: false,
	}
	draw(item, 0)
	if (isAnimated(pose)) {
		shown.push(item)
		seen.observe(canvas)
	}
	return canvas
}

/** Frame `n` of what's shown: bottom-aligned, in the middle, mirrored if they're to face right. */
function draw(item: Shown, n: number) {
	const ctx = item.canvas.getContext('2d')
	const region = item.regions[n]
	if (!ctx) return
	ctx.imageSmoothingEnabled = false
	ctx.clearRect(0, 0, item.canvas.width, item.canvas.height)
	if (!region) return
	const dw = region.w * settings.zoom
	const dh = region.h * settings.zoom
	const dx = (item.canvas.width - dw) / 2
	const dy = item.canvas.height - dh
	ctx.save()
	if (settings.mirror) {
		ctx.translate(item.canvas.width, 0)
		ctx.scale(-1, 1)
	}
	ctx.drawImage(region.img, region.sx, 0, region.sw, region.sh, dx, dy, dw, dh)
	ctx.restore()
	item.drawn = n
}

/** Everything animated and on screen, on to the frame it's up to. */
let clock = 0
let last = performance.now()
function tick(now: number) {
	if (settings.playing) clock += (now - last) * settings.speed
	last = now
	for (const item of shown) {
		if (!item.visible) continue
		const { steps, stepMs } = item.pose
		const step = Math.floor(clock / stepMs + item.offset) % steps.length
		const n = steps[step]
		if (n !== item.drawn) draw(item, n)
	}
	requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

/** A pose's frames side by side, numbered: its sprite sheet. */
async function sheet(pose: Pose) {
	const wrap = document.createElement('div')
	wrap.className = 'sheet'
	pose.frames.forEach(async (_, i) => {
		const cell = document.createElement('figure')
		const canvas = await poseCanvas({
			...pose,
			frames: [pose.frames[i]],
			steps: [0],
		})
		const n = document.createElement('figcaption')
		n.textContent = String(i)
		cell.append(canvas, n)
		wrap.append(cell)
	})
	return wrap
}

// --- The page ----------------------------------------------------------------------

const offsetOf = (id: string) => {
	let n = 0
	for (const ch of id) n = (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0
	return n % 997
}

function groups(): { title: string; runners: Playable[] }[] {
	const locked = MEMBERS.filter((m) => m.unlock)
	return [
		{ title: 'Club', runners: CLUB },
		...(locked.length ? [{ title: 'Members to unlock', runners: locked }] : []),
		{ title: 'Bonus runners', runners: BONUS_RUNNERS },
		{ title: 'Guests', runners: guests() },
		{
			title: 'Custom runners (this browser)',
			runners: customRunners().map(customPlayable),
		},
	].filter((g) => g.runners.length)
}

const matches = (runner: Playable) => {
	const q = $<HTMLInputElement>('search').value.trim().toLowerCase()
	return !q || `${runner.name} ${runner.id}`.toLowerCase().includes(q)
}

/** Everyone in one pose, side by side, named. */
let liningUp = 0
async function lineUp() {
	const run = ++liningUp
	const box = $('lineup')
	box.replaceChildren()
	const which = $<HTMLSelectElement>('lineup-pose').value
	for (const group of groups())
		for (const runner of group.runners) {
			if (!matches(runner)) continue
			const pose = posesOf(runner).find((p) => p.name === which)
			const figure = document.createElement('figure')
			const name = document.createElement('figcaption')
			name.textContent = runner.name
			const link = document.createElement('a')
			link.href = `#${anchorOf(runner)}`
			if (pose) link.append(await poseCanvas(pose, offsetOf(runner.id)))
			else {
				const none = document.createElement('div')
				none.className = 'none'
				none.textContent = '—'
				link.append(none)
			}
			figure.append(link, name)
			// A newer line-up's begun meanwhile: it'll draw them.
			if (run !== liningUp) return
			box.append(figure)
		}
}

const anchorOf = (runner: Playable) => runner.id.replace(/[^\w-]/g, '-')

/** One runner: who they are, their animations, their single poses, and every pose's sheet. */
async function section(runner: Playable) {
	const el = document.createElement('section')
	el.className = 'runner'
	el.id = anchorOf(runner)
	const head = document.createElement('header')
	const s = runner.sprite
	head.innerHTML = `<h3>${runner.name}</h3>
		<code>${runner.id}</code>
		<span class="size">${s.width}×${s.height} cells</span>
		${runner.tagline ? `<em>${runner.tagline}</em>` : ''}
		${runner.unlock ? `<span class="unlock">${runner.unlock}</span>` : ''}`
	el.append(head)
	const poses = posesOf(runner)
	const row = (title: string) => {
		const wrap = document.createElement('div')
		wrap.className = 'row'
		const label = document.createElement('h4')
		label.textContent = title
		const items = document.createElement('div')
		items.className = 'items'
		wrap.append(label, items)
		el.append(wrap)
		return items
	}
	const animated = row('Animations')
	for (const pose of poses.filter(isAnimated)) {
		const figure = document.createElement('figure')
		figure.append(await poseCanvas(pose, offsetOf(runner.id)))
		const cap = document.createElement('figcaption')
		cap.innerHTML = `<b>${pose.name}</b> ${pose.about}`
		figure.append(cap)
		animated.append(figure)
	}
	const singles = row('Poses')
	for (const pose of poses.filter((p) => !isAnimated(p))) {
		const figure = document.createElement('figure')
		figure.append(await poseCanvas(pose))
		const cap = document.createElement('figcaption')
		cap.innerHTML = `<b>${pose.name}</b> ${pose.about}`
		figure.append(cap)
		singles.append(figure)
	}
	const sheets = row('Sprite sheets')
	for (const pose of poses.filter(isAnimated)) {
		const figure = document.createElement('figure')
		figure.className = 'sheet-figure'
		figure.append(await sheet(pose))
		const cap = document.createElement('figcaption')
		const src = parse(pose.frames[0]).src
		cap.innerHTML = `<b>${pose.name}</b> ${
			src.startsWith('data:')
				? 'drawn from their look'
				: `<a href="${src}" target="_blank">${decodeURIComponent(src.split('/').pop() ?? src)}</a>`
		}`
		figure.append(cap)
		sheets.append(figure)
	}
	return el
}

let building = 0
async function build() {
	const run = ++building
	shown.length = 0
	seen.disconnect()
	const nav = $('index')
	const list = $('runners')
	nav.replaceChildren()
	list.replaceChildren()
	await lineUp()
	let total = 0
	for (const group of groups()) {
		const runners = group.runners.filter(matches)
		if (!runners.length) continue
		total += runners.length
		if (run !== building) return
		const h = document.createElement('h2')
		h.textContent = `${group.title} · ${runners.length}`
		list.append(h)
		const navHead = document.createElement('h5')
		navHead.textContent = group.title
		nav.append(navHead)
		for (const runner of runners) {
			if (run !== building) return
			const a = document.createElement('a')
			a.href = `#${anchorOf(runner)}`
			a.textContent = runner.name
			const el = await section(runner)
			if (run !== building) return
			nav.append(a)
			list.append(el)
		}
	}
	$('count').textContent = `${total} characters`
}

// --- Controls ----------------------------------------------------------------------

for (const id of ['zoom', 'background', 'speed'] as const) {
	$<HTMLSelectElement>(id).addEventListener('change', () => apply(id))
}
function apply(id: 'zoom' | 'background' | 'speed') {
	const value = $<HTMLSelectElement>(id).value
	if (id === 'background') document.body.dataset.background = value
	if (id === 'speed') settings.speed = Number(value)
	if (id === 'zoom') {
		settings.zoom = Number(value)
		void build()
	}
}
$<HTMLInputElement>('mirror').addEventListener('change', (e) => {
	settings.mirror = (e.target as HTMLInputElement).checked
	void build()
})
$<HTMLButtonElement>('play').addEventListener('click', (e) => {
	settings.playing = !settings.playing
	;(e.target as HTMLButtonElement).textContent = settings.playing
		? '❚❚ Pause'
		: '▶ Play'
})
let searching: ReturnType<typeof setTimeout> | undefined
$<HTMLInputElement>('search').addEventListener('input', () => {
	clearTimeout(searching)
	searching = setTimeout(() => void build(), 250)
})
$<HTMLSelectElement>('lineup-pose').addEventListener('change', () => {
	void lineUp()
})

document.body.dataset.background = $<HTMLSelectElement>('background').value
void build()
// The guests, from the website's backend, once they're in: if there's one to ask.
void loadGuests().then(() => {
	if (guests().length) void build()
})
