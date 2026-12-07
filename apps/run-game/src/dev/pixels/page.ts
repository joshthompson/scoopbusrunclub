import {
	type CharacterSpriteProps,
	drawCustomSprite,
} from '@/utils/createRunnerFrames'
import { midnattsloppet } from '../../courses/midnattsloppet'
import { RUNNER_SCALE } from '../../game/constants'
import { BONUS_RUNNERS } from '../../runners/bonus'
import { customRunners } from '../../runners/customRunners'
import { guests, loadGuests } from '../../runners/guests'
import { MEMBERS, type Playable, customPlayable } from '../../runners/playable'
import { shirtSwap } from '../../runners/raceShirts'
import { ADDED_REST_BEATS } from '../../runners/resting'
import {
	type Pose,
	type Region,
	parse,
	posesOf,
	regionOf,
} from '../characters/poses'
import { type IconName, icon } from './icons'

/**
 * The pixel editor (/run/dev/pixels?src=…): a sprite's PNG, zoomed, to draw
 * on with a pixel brush, an eraser and a paint can (a fill), in any colour
 * from any sprite, and save straight back to its file. Opened from the
 * character explorer's ✎ Edit links, which give it `src` (the picture's URL
 * on the dev server, or its path from the repo's root) and, for a strip of
 * frames, `frames` (how many), to draw lines between them. A strip whose
 * frames are however many fit across it (`resize`, see `runners/strips.ts`)
 * can have frames added and taken out: anywhere (`insert`), or only at the
 * end (`append`, a rest's, whose timeline has its frames by number).
 *
 * Its pixels are read and written by the dev server (`vite-sprite-editor.ts`),
 * exactly: the browser's only ever shown them.
 */

type Rgba = [number, number, number, number]
type Tool =
	| 'brush'
	| 'blend'
	| 'eraser'
	| 'fill'
	| 'pick'
	| 'select'
	| 'recolour'

const API = `${import.meta.env.BASE_URL}dev/pixels/api`
const params = new URLSearchParams(location.search)
const src = params.get('src')
let frames = Math.max(1, Number(params.get('frames')) || 1)
const resize = (['insert', 'append'] as const).find(
	(mode) => mode === params.get('resize'),
)
/** How a strip plays, as the game plays it: a step every `ms`, which frame each step. */
const stepMs = Number(params.get('ms')) || 120
const steps = (params.get('steps') ?? '')
	.split(',')
	.filter(Boolean)
	.map(Number)
	.filter((n) => n >= 0 && n < frames)
let playOrder = steps.length ? steps : [...Array(frames).keys()]

const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T

const canvas = $<HTMLCanvasElement>('canvas')
/** Where the canvas is drawn on: it scrolls. */
const stage = document.querySelector('.stage') as HTMLElement
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D

// --- The sprite ------------------------------------------------------------------

const sprite: {
	file: string
	width: number
	height: number
	pixels: Uint8ClampedArray
} = {
	file: '',
	width: 0,
	height: 0,
	pixels: new Uint8ClampedArray(),
}
/** The sprite as it was at some point: its pixels, its size, and how many frames across. */
interface Picture {
	pixels: Uint8ClampedArray
	width: number
	height: number
	frames: number
}
const NOTHING: Picture = {
	pixels: new Uint8ClampedArray(),
	width: 0,
	height: 0,
	frames: 1,
}
/** The sprite as it is now, kept. */
const pictureNow = (): Picture => ({
	pixels: sprite.pixels.slice(),
	width: sprite.width,
	height: sprite.height,
	frames,
})
/** What it was when it was last saved (or opened), to know if it's changed. */
let saved = NOTHING

const at = (x: number, y: number) => (y * sprite.width + x) * 4
const inside = (x: number, y: number) =>
	x >= 0 && y >= 0 && x < sprite.width && y < sprite.height
const get = (x: number, y: number): Rgba => {
	const i = at(x, y)
	const p = sprite.pixels
	return [p[i], p[i + 1], p[i + 2], p[i + 3]]
}
const CLEAR: Rgba = [0, 0, 0, 0]
const same = (a: Rgba, b: Rgba) =>
	(a[3] === 0 && b[3] === 0) ||
	(a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3])
const set = (x: number, y: number, c: Rgba) => {
	if (inside(x, y)) sprite.pixels.set(c, at(x, y))
}

const hexOf = (c: Rgba) =>
	`#${c
		.slice(0, c[3] === 255 ? 3 : 4)
		.map((n) => n.toString(16).padStart(2, '0'))
		.join('')}`
const rgbaOf = (hex: string): Rgba => {
	const h = hex.replace('#', '')
	const n = (i: number) => Number.parseInt(h.slice(i, i + 2), 16)
	return [n(0), n(2), n(4), h.length >= 8 ? n(6) : 255]
}

const base64 = (bytes: Uint8ClampedArray) => {
	let text = ''
	for (let i = 0; i < bytes.length; i += 0x8000)
		text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
	return btoa(text)
}
const unbase64 = (text: string) =>
	Uint8ClampedArray.from(atob(text), (ch) => ch.charCodeAt(0))

// --- Undo ------------------------------------------------------------------------

/** The sprite as it was: its pixels, and its frames, if they're added to or taken out. */
interface Snapshot extends Picture {
	playOrder: number[]
}
const snapshot = (): Snapshot => ({
	...pictureNow(),
	playOrder: [...playOrder],
})
function restore(to: Snapshot) {
	const reframed =
		to.frames !== frames ||
		to.width !== sprite.width ||
		to.height !== sprite.height
	sprite.pixels = to.pixels
	sprite.width = to.width
	sprite.height = to.height
	frames = to.frames
	playOrder = to.playOrder
	if (reframed) framesChanged()
}
const undos: Snapshot[] = []
const redos: Snapshot[] = []
/** Before a stroke, a fill, or a frame added or taken out: what to go back to. */
function remember() {
	undos.push(snapshot())
	if (undos.length > 300) undos.shift()
	redos.length = 0
}
function undo() {
	const last = undos.pop()
	if (!last) return
	letGo()
	redos.push(snapshot())
	restore(last)
	changed()
}
function redo() {
	const next = redos.pop()
	if (!next) return
	letGo()
	undos.push(snapshot())
	restore(next)
	changed()
}

// --- Drawing it ------------------------------------------------------------------

const settings = { zoom: 12, grid: true, mirror: true }
const ZOOMS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48]
/** A size to choose, named: the game's own, said so. */
const scaleOption = (z: number) =>
	new Option(z === RUNNER_SCALE ? `${z}× (in the game)` : `${z}×`, String(z))
$<HTMLSelectElement>('zoom').replaceChildren(...ZOOMS.map(scaleOption))
$<HTMLSelectElement>('compare-scale').replaceChildren(
	...[1, RUNNER_SCALE, 4, 6, 8]
		.filter((z, i, all) => all.indexOf(z) === i)
		.map(scaleOption),
)
$<HTMLSelectElement>('compare-scale').value = '6'
/**
 * Fit: as big as the whole canvas fits on the stage, every frame (wrapped
 * onto as many rows as it takes, if they're wrapped), kept fitting as the
 * stage, the frames or the canvas change. What it opens at; any other zoom
 * chosen, by the menu, a key or a pinch, and it's that till Fit's chosen.
 */
let fitting = true
const fitOption = new Option('Fit', 'fit')
$<HTMLSelectElement>('zoom').prepend(fitOption)
/** The biggest zoom the whole canvas fits on the stage at, wrapped as it is. */
function fitZoom() {
	const sheet = frames > 1
	const gap = sheet ? GAP : 0
	const label = sheet ? LABEL : 0
	const roomX = stage.clientWidth - 2 * STAGE_PADDING
	const roomY = stage.clientHeight - 2 * STAGE_PADDING
	const fw = frameWidth()
	for (let z = ZOOMS.at(-1) ?? 48; z > 1; z--) {
		const cw = fw * z
		const perRow =
			sheet && wrap
				? Math.max(1, Math.min(frames, Math.floor((roomX + gap) / (cw + gap))))
				: frames
		const rows = Math.ceil(frames / perRow)
		const width = perRow * cw + (perRow - 1) * gap
		const height = rows * (label + sprite.height * z) + (rows - 1) * gap
		if (width <= roomX && height <= roomY) return z
	}
	return 1
}
/** Fitting, the zoom it fits at, now: said on the menu. */
function refit() {
	if (!fitting || !sprite.width) return
	settings.zoom = fitZoom()
	fitOption.textContent = `Fit (${settings.zoom}×)`
}
function setZoom(z: number | 'fit') {
	fitting = z === 'fit'
	if (z !== 'fit') settings.zoom = z
	else refit()
	fitOption.textContent = fitting ? `Fit (${settings.zoom}×)` : 'Fit'
	$<HTMLSelectElement>('zoom').value = fitting ? 'fit' : String(z)
	if (sprite.width) render()
}
/** A point on the screen, to zoom about. */
type Point = { x: number; y: number }

/** Zoomed in (`by` 1) or out (-1) a step. */
function zoomBy(by: 1 | -1, about?: Point) {
	// From a fit between two steps, to the next one each way.
	const next =
		by > 0
			? ZOOMS.find((z) => z > settings.zoom)
			: ZOOMS.filter((z) => z < settings.zoom).at(-1)
	if (next !== undefined) zoomTo(next, about)
}
/**
 * Zoomed to `z`, keeping what's at `about` (the middle of the stage, if not
 * given: a pinch gives the pointer) where it is on the screen.
 */
function zoomTo(z: number, about?: Point) {
	const before = canvas.getBoundingClientRect()
	const box = stage.getBoundingClientRect()
	const { x, y } = about ?? {
		x: box.left + box.width / 2,
		y: box.top + box.height / 2,
	}
	// Where that is across the sprite, from 0 to 1.
	const across = (x - before.left) / before.width
	const down = (y - before.top) / before.height
	setZoom(z)
	const after = canvas.getBoundingClientRect()
	stage.scrollLeft += after.left + across * after.width - x
	stage.scrollTop += after.top + down * after.height - y
}

/**
 * Pinching on a trackpad, over the sprite: zoomed in or out a step each
 * time it's pinched far enough, about the pointer. Chrome and Firefox send
 * a pinch as the wheel with Ctrl held (as Ctrl and the mouse wheel do too);
 * Safari as gestures, with how far as a `scale`.
 */
function pinchZoom(stage: HTMLElement) {
	/** How far it's been pinched since the last step: out, less than 0. */
	let pinched = 0
	let settle: ReturnType<typeof setTimeout> | undefined
	const STEP = 40
	stage.addEventListener(
		'wheel',
		(e) => {
			if (!e.ctrlKey || !sprite.width) return
			e.preventDefault()
			// A mouse wheel's line or page at a time, as pixels.
			pinched -= e.deltaY * (e.deltaMode ? 30 : 1)
			const about = { x: e.clientX, y: e.clientY }
			while (Math.abs(pinched) >= STEP) {
				const by = pinched > 0 ? 1 : -1
				pinched -= by * STEP
				zoomBy(by, about)
			}
			// A new pinch starts from nothing.
			clearTimeout(settle)
			settle = setTimeout(() => {
				pinched = 0
			}, 250)
		},
		{ passive: false },
	)
	type Gesture = Event & { scale: number; clientX: number; clientY: number }
	let scale = 1
	stage.addEventListener('gesturestart', (e) => {
		e.preventDefault()
		scale = (e as Gesture).scale
	})
	stage.addEventListener('gesturechange', (e) => {
		const g = e as Gesture
		e.preventDefault()
		const by = g.scale > scale * 1.3 ? 1 : g.scale < scale / 1.3 ? -1 : 0
		if (!by || !sprite.width) return
		scale = g.scale
		zoomBy(by, { x: g.clientX, y: g.clientY })
	})
}

// --- Midnattsloppet ----------------------------------------------------------------

/**
 * Whose sprite it is: `who`, from the character explorer's Edit link, or,
 * opened some other way, whoever's sprite has this picture in it.
 */
/** A picture's place: which app's assets, and where in them, however it's addressed. */
const placeOf = (path: string) =>
	`${path.includes('apps/web/') ? 'web' : 'game'}:${path.split('/src/assets/').pop()}`

function runnerOf(file: string): Playable | undefined {
	const everyone = [...MEMBERS, ...BONUS_RUNNERS]
	const who = params.get('who')
	if (who) return everyone.find((r) => r.id === who)
	const want = placeOf(file)
	const urls = (value: unknown): string[] =>
		typeof value === 'string'
			? [value]
			: value && typeof value === 'object'
				? Object.values(value).flatMap(urls)
				: []
	return everyone.find((r) =>
		urls(r.sprite).some(
			(url) => placeOf(decodeURIComponent(url.split(/[?#]/)[0])) === want,
		),
	)
}

/**
 * The previews and old and new in Midnattsloppet's T-shirt, as the game
 * dresses them for it (see `runners/raceShirts.ts`): their own T-shirt's
 * colours swapped for its blue, as they're drawn on. The canvas drawn on
 * stays as it is: it's what's saved. Remembered in this browser.
 */
const RACE_KEY = 'pixel-editor:midnattsloppet'
const raceShirt: { on: boolean; swap?: (pixels: ImageData) => void } = {
	on: false,
}
/** Only shown for a runner with a T-shirt of their own to swap. */
function setRaceShirt(file: string) {
	const box = $<HTMLInputElement>('midnattsloppet')
	const runner = runnerOf(file)
	const colour = midnattsloppet.raceShirt
	raceShirt.swap = runner && colour ? shirtSwap(runner, colour) : undefined
	$('midnattsloppet-box').hidden = !raceShirt.swap
	$('midnattsloppet-box').title =
		`${runner?.name} in Midnattsloppet's blue T-shirt, in the previews and old and new`
	// As the character explorer had it, if from there; or as last time.
	let on = params.get('midnattsloppet')
	if (on === null)
		try {
			on = localStorage.getItem(RACE_KEY)
		} catch {}
	raceShirt.on = on === '1' && !!raceShirt.swap
	box.checked = raceShirt.on
}

/**
 * What's behind the sprite, everywhere it's shown: the alpha checks, black
 * or white (to see its edges against either), or the game's sky or path.
 * Remembered in this browser for next time.
 */
const BACKGROUNDS = ['checker', 'black', 'white', 'sky', 'grass']
const BACKGROUND_KEY = 'pixel-editor:background'
let background = 'checker'
const backgroundRadios = () =>
	document.querySelectorAll<HTMLInputElement>('[name=background]')
const remembered = () => {
	try {
		const saved = localStorage.getItem(BACKGROUND_KEY)
		return saved && BACKGROUNDS.includes(saved) ? saved : undefined
	} catch {
		return undefined
	}
}
function chooseBackground(next: string) {
	background = next
	document.body.dataset.background = next
	for (const r of backgroundRadios()) r.checked = r.value === next
	try {
		localStorage.setItem(BACKGROUND_KEY, next)
	} catch {}
	if (sprite.width) render()
}
let tool: Tool = 'brush'
let colour: Rgba = [0, 0, 0, 255]
/** The second colour: the brush's and paint can's on a right-click. */
let second: Rgba = [255, 255, 255, 255]
/**
 * The first colour's opacity, 0 to 100, as the slider and its box have it:
 * part of the colour, as picked off a pixel or a palette, not kept apart
 * from it. The brush puts it on that see-through, instead of what's there;
 * blend mixes it in, over what's there.
 */
const opacityOf = (c: Rgba) => Math.round((c[3] * 100) / 255)
/** The first colour made `n` (0 to 100) opaque. */
function setOpacity(n: number) {
	const a = Math.round((Math.max(0, Math.min(100, n)) * 255) / 100)
	colour = [colour[0], colour[1], colour[2], a]
	showColours()
}
/** `top` over `under`, as see-through as each is: what blend paints. */
function over(top: Rgba, under: Rgba): Rgba {
	const a = top[3] / 255
	const b = (under[3] / 255) * (1 - a)
	const out = a + b
	if (out <= 0) return CLEAR
	const mix = (i: number) => Math.round((top[i] * a + under[i] * b) / out)
	return [mix(0), mix(1), mix(2), Math.round(out * 255)]
}

// --- Onion skins -------------------------------------------------------------------

/**
 * Onion skins, on a strip: the frames before (red) and after (blue) the one
 * the pointer's over (or the one you're on), faintly, behind it, to line a
 * pose up with the next. `loop`: round the end, as a running animation
 * plays, so the one before the first is the last. Remembered in this browser.
 */
const ONION_KEY = 'pixel-editor:onion'
const onion = { on: false, before: 1, after: 1, loop: true }
try {
	Object.assign(onion, JSON.parse(localStorage.getItem(ONION_KEY) ?? '{}'))
} catch {}
/** The sprite tinted for the frames before and after: made again whenever it changes. */
const onionBefore = document.createElement('canvas')
const onionAfter = document.createElement('canvas')
function tint(target: HTMLCanvasElement, colour: string) {
	target.width = plain.width
	target.height = plain.height
	const g = target.getContext('2d')
	if (!g) return
	g.drawImage(plain, 0, 0)
	g.globalCompositeOperation = 'source-atop'
	g.globalAlpha = 0.6
	g.fillStyle = colour
	g.fillRect(0, 0, target.width, target.height)
}
/** Which frames to show behind frame `n`, and how far from it each is: furthest first, so the nearest is on top. */
function onionFrames(n: number) {
	const out: { frame: number; side: 'before' | 'after'; away: number }[] = []
	for (const [side, count, step] of [
		['before', onion.before, -1],
		['after', onion.after, 1],
	] as const)
		for (let away = 1; away <= count; away++) {
			let frame = n + step * away
			if (onion.loop) frame = (frame + frames * away) % frames
			if (frame < 0 || frame >= frames || frame === n) break
			out.push({ frame, side, away })
		}
	return out.sort((a, b) => b.away - a.away)
}
function drawOnion(z: number) {
	if (!onion.on || frames < 2) return
	const w = frameWidth()
	const n = hover ? frameAt(hover[0]) : compare.frame
	for (const { frame, side, away } of onionFrames(n)) {
		ctx.globalAlpha = 0.5 * 0.6 ** (away - 1)
		ctx.drawImage(
			side === 'before' ? onionBefore : onionAfter,
			frame * w,
			0,
			w,
			sprite.height,
			n * w * z,
			0,
			w * z,
			sprite.height * z,
		)
	}
	ctx.globalAlpha = 1
}
function showOnion() {
	const max = Math.max(0, frames - 1)
	onion.before = Math.min(onion.before, max)
	onion.after = Math.min(onion.after, max)
	$('onion').setAttribute('aria-pressed', String(onion.on))
	$('onion-settings').hidden = !onion.on
	$<HTMLInputElement>('onion-loop').checked = onion.loop
	$('onion-before').textContent = String(onion.before)
	$('onion-after').textContent = String(onion.after)
	$<HTMLButtonElement>('onion-before-less').disabled = onion.before < 1
	$<HTMLButtonElement>('onion-after-less').disabled = onion.after < 1
	$<HTMLButtonElement>('onion-before-more').disabled = onion.before >= max
	$<HTMLButtonElement>('onion-after-more').disabled = onion.after >= max
}
function setOnion(change: Partial<typeof onion>) {
	Object.assign(onion, change)
	try {
		localStorage.setItem(ONION_KEY, JSON.stringify(onion))
	} catch {}
	showOnion()
	if (sprite.width) render()
}

/** Pixels onto a canvas at 1×, to be scaled up onto others. */
function paint(
	target: HTMLCanvasElement,
	pixels: Uint8ClampedArray,
	race = false,
	width = sprite.width,
	height = sprite.height,
) {
	target.width = width
	target.height = height
	if (!pixels.length) return
	const image = new ImageData(new Uint8ClampedArray(pixels), width, height)
	if (race && raceShirt.on && raceShirt.swap) raceShirt.swap(image)
	target.getContext('2d')?.putImageData(image, 0, 0)
}

/** The sprite at 1×: what's scaled up onto the canvas drawn on, as it is. */
const plain = document.createElement('canvas')
/** And as it's shown, in the previews and old and new: in Midnattsloppet's T-shirt, if it's on. */
const shownPlain = document.createElement('canvas')
const drawPlain = () => {
	paint(plain, sprite.pixels)
	paint(shownPlain, sprite.pixels, true)
	tint(onionBefore, '#ff2a55')
	tint(onionAfter, '#1f8fff')
	dressedNew = dress(sprite.pixels, sprite.width, sprite.height, frames)
}

/**
 * The frames laid out on the canvas drawn on: side by side, a gap between
 * each and its name over it, on a strip (or, wrapped, on as many rows as fit
 * across the stage); just the picture, if it's one. On the screen, in CSS
 * pixels: `cw` by `ch` a frame, `fw` its width in the sprite's own.
 */
interface Layout {
	z: number
	fw: number
	cw: number
	ch: number
	gap: number
	label: number
	perRow: number
	rows: number
	width: number
	height: number
}
/** Round the sprite, in the stage: room for the rotate handles, outside a selection at its edge. */
const STAGE_PADDING = 18
/** Between frames, and over each for its name. */
const GAP = 12
const LABEL = 18
const WRAP_KEY = 'pixel-editor:wrap'
let wrap = false
try {
	wrap = localStorage.getItem(WRAP_KEY) === '1'
} catch {}
function layout(): Layout {
	const z = settings.zoom
	const fw = frameWidth()
	const sheet = frames > 1
	const gap = sheet ? GAP : 0
	const label = sheet ? LABEL : 0
	const cw = fw * z
	const ch = sprite.height * z
	// The stage's room across, less its padding.
	const room = stage.clientWidth - 2 * STAGE_PADDING
	const perRow =
		sheet && wrap
			? Math.max(1, Math.min(frames, Math.floor((room + gap) / (cw + gap))))
			: frames
	const rows = Math.ceil(frames / perRow)
	return {
		z,
		fw,
		cw,
		ch,
		gap,
		label,
		perRow,
		rows,
		width: perRow * cw + (perRow - 1) * gap,
		height: rows * (label + ch) + (rows - 1) * gap,
	}
}
/** Where frame `n` is drawn on the canvas: its top left. */
const originOf = (l: Layout, n: number): [number, number] => [
	(n % l.perRow) * (l.cw + l.gap),
	Math.floor(n / l.perRow) * (l.label + l.ch + l.gap) + l.label,
]

/** The checks, as a pattern: as the CSS draws them behind the previews. */
let checks: CanvasPattern | null = null
function checksPattern() {
	if (checks) return checks
	const tile = document.createElement('canvas')
	tile.width = tile.height = 12
	const g = tile.getContext('2d')
	if (!g) return null
	g.fillStyle = '#f2f2f2'
	g.fillRect(0, 0, 12, 12)
	g.fillStyle = '#d6d6d6'
	g.fillRect(6, 0, 6, 6)
	g.fillRect(0, 6, 6, 6)
	checks = ctx.createPattern(tile, 'repeat')
	return checks
}
/**
 * What's behind the sprite, in a frame (at `x`, `y`, `w` by `h`): drawn in
 * each, not behind the whole canvas, so the gaps between them don't show it.
 */
function drawBackdrop(x: number, y: number, w: number, h: number) {
	const css = getComputedStyle(document.documentElement)
	const sky = (name: string) => css.getPropertyValue(name).trim()
	if (background === 'checker') {
		const pattern = checksPattern()
		pattern?.setTransform(new DOMMatrix().translate(x, y))
		ctx.fillStyle = pattern ?? '#eee'
	} else if (background === 'black' || background === 'white')
		ctx.fillStyle = background === 'black' ? '#000' : '#fff'
	else {
		const g = ctx.createLinearGradient(0, y, 0, y + h)
		g.addColorStop(0, sky('--sky-top'))
		if (background === 'grass') {
			g.addColorStop(0.7, sky('--sky-bottom'))
			g.addColorStop(0.7, '#77a15d')
			g.addColorStop(1, '#77a15d')
		} else g.addColorStop(1, sky('--sky-bottom'))
		ctx.fillStyle = g
	}
	ctx.fillRect(x, y, w, h)
}

/** Each frame's name over it, on a strip: the one you're on lit up; clicked, you're on it. */
function showFrameLabels(l: Layout) {
	const box = $('frame-labels')
	if (frames < 2) return box.replaceChildren()
	if (box.children.length !== frames)
		box.replaceChildren(
			...[...Array(frames).keys()].map((n) => {
				const b = document.createElement('button')
				b.type = 'button'
				b.addEventListener('click', () => chooseCompareFrame(n))
				return b
			}),
		)
	;[...box.children].forEach((el, n) => {
		const b = el as HTMLButtonElement
		const [x, y] = originOf(l, n)
		b.textContent = l.cw < 56 ? String(n + 1) : `Frame ${n + 1}`
		b.title = `Frame ${n + 1}: click to be on it`
		b.style.left = `${x}px`
		b.style.top = `${y - l.label}px`
		b.style.width = `${l.cw}px`
		b.style.height = `${l.label}px`
		b.classList.toggle('on', n === compare.frame)
		b.classList.toggle('linked', together() && linked.has(n))
	})
}

function render() {
	refit()
	const l = layout()
	if (canvas.width !== l.width || canvas.height !== l.height) {
		canvas.width = l.width
		canvas.height = l.height
	}
	ctx.imageSmoothingEnabled = false
	ctx.clearRect(0, 0, l.width, l.height)
	// Each frame, drawn as if the strip were whole, moved to its place and
	// cut to its own edges.
	for (let n = 0; n < frames; n++) {
		const [x, y] = originOf(l, n)
		ctx.save()
		ctx.beginPath()
		ctx.rect(x, y, l.cw, l.ch)
		ctx.clip()
		drawBackdrop(x, y, l.cw, l.ch)
		ctx.translate(x - n * l.cw, y)
		drawSprite(l.z, sprite.width * l.z, sprite.height * l.z)
		ctx.restore()
	}
	showFrameLabels(l)
	showHandles(l)
	previews()
}

/** The strip drawn whole, `w` by `h`, at zoom `z`: its pixels, and everything over them. */
function drawSprite(z: number, w: number, h: number) {
	drawOnion(z)
	ctx.drawImage(plain, 0, 0, w, h)
	if (settings.grid && z >= 6) {
		// Light lines on black, dark on anything else.
		ctx.fillStyle =
			background === 'black'
				? 'rgba(255, 255, 255, 0.16)'
				: 'rgba(0, 0, 0, 0.12)'
		for (let x = 1; x < sprite.width; x++) ctx.fillRect(x * z, 0, 1, h)
		for (let y = 1; y < sprite.height; y++) ctx.fillRect(0, y * z, w, 1)
	}
	// The frames edited together, with a bar round each, all four sides (not
	// a tint, which would change how their colours look); and the frame
	// you're on, the one to add one after or take out, or paste into.
	if (frames > 1) {
		const cell = sprite.width / frames
		if (together()) {
			ctx.fillStyle = 'rgba(224, 40, 120, 0.9)'
			for (const n of linked) {
				const left = n * cell * z
				ctx.fillRect(left, 0, cell * z, 3)
				ctx.fillRect(left, h - 3, cell * z, 3)
				ctx.fillRect(left, 0, 3, h)
				ctx.fillRect(left + cell * z - 3, 0, 3, h)
			}
		}
		ctx.strokeStyle = 'rgba(224, 40, 120, 0.9)'
		ctx.lineWidth = 2
		ctx.setLineDash([6, 4])
		ctx.strokeRect(compare.frame * cell * z + 1, 1, cell * z - 2, h - 2)
		ctx.setLineDash([])
	}
	// Recolouring: every pixel it'd change, shown in the colour it'd be.
	if (tool === 'recolour' && hover && !stroke) {
		const from = get(...hover)
		if (!same(from, colour)) {
			ctx.fillStyle = hexOf(colour)
			for (const [x, y] of recolourCells(...hover))
				ctx.fillRect(x * z, y * z, z, z)
		}
	}
	// What's selected: a dashed line round it, white and black, to show on
	// anything; in each frame edited with its own.
	if (selection) {
		const sel = selection
		ctx.beginPath()
		for (const { offset } of copies())
			for (let j = 0; j <= sel.h; j++)
				for (let i = 0; i <= sel.w; i++) {
					const here = selected(sel, i, j)
					const X = (sel.x + i + offset) * z
					const Y = (sel.y + j) * z
					// An edge wherever a selected cell meets one that isn't.
					if (here !== selected(sel, i - 1, j)) {
						ctx.moveTo(X, Y)
						ctx.lineTo(X, Y + z)
					}
					if (here !== selected(sel, i, j - 1)) {
						ctx.moveTo(X, Y)
						ctx.lineTo(X + z, Y)
					}
				}
		ctx.lineWidth = 2
		ctx.setLineDash([4, 4])
		for (const [line, offset] of [
			['#fff', 0],
			['#000', 4],
		] as const) {
			ctx.strokeStyle = line
			ctx.lineDashOffset = offset
			ctx.stroke()
		}
		ctx.setLineDash([])
		ctx.lineDashOffset = 0
	}
	if (hover && tool !== 'pick' && tool !== 'select' && tool !== 'recolour') {
		ctx.strokeStyle = 'rgba(224, 40, 120, 0.9)'
		ctx.lineWidth = 2
		for (const [x, y] of everyFrame(...hover))
			ctx.strokeRect(x * z + 1, y * z + 1, z - 2, z - 2)
	}
	// Holding Shift, with the brush or eraser: a ghost of it at the same
	// place in every frame it won't change, to line things up by.
	if (
		ghosts &&
		hover &&
		frames > 1 &&
		(tool === 'brush' || tool === 'blend' || tool === 'eraser')
	) {
		const w = frameWidth()
		const own = frameAt(hover[0])
		const along = hover[0] - own * w
		const edited = framesWith(own)
		ctx.lineWidth = 1
		ctx.setLineDash([3, 3])
		for (let n = 0; n < frames; n++) {
			if (edited.includes(n)) continue
			const X = (n * w + along) * z
			const Y = hover[1] * z
			if (tool === 'brush' || tool === 'blend') {
				ctx.globalAlpha = 0.45
				ctx.fillStyle = hexOf(colour)
				ctx.fillRect(X, Y, z, z)
				ctx.globalAlpha = 1
			}
			for (const [line, offset] of [
				['#fff', 0],
				['#000', 3],
			] as const) {
				ctx.strokeStyle = line
				ctx.lineDashOffset = offset
				ctx.strokeRect(X + 0.5, Y + 0.5, z - 1, z - 1)
			}
		}
		ctx.setLineDash([])
		ctx.lineDashOffset = 0
	}
}

/** The previews drawn again: the frame shown, or (playing) the next one drawn. */
function previews() {
	dirtySinceDrawn = true
	if (compare.mode === 'single') drawCompare(compare.frame)
}

// --- Old and new, side by side --------------------------------------------------

/** What it was when it was opened: the old, unless it's to be as last saved. */
let opened = NOTHING
const oldPlain = document.createElement('canvas')
const compare = {
	mode: (frames > 1 ? 'animation' : 'single') as 'single' | 'animation',
	frame: 0,
	against: 'opened' as 'opened' | 'saved',
	scale: 6,
	speed: 1,
}
const oldPicture = () => (compare.against === 'opened' ? opened : saved)
const frameWidth = () => sprite.width / frames

/** Frame `n`, old and new, in the game and at 1×: mirrored if they're to face right. */
function drawCompare(n: number) {
	const old = oldPicture()
	// Dressed as someone, a template's taller: their head's on it.
	const here = {
		width: frameWidth(),
		height: dressedNew?.height ?? sprite.height,
		frames,
	}
	// The old, as big as its own frames were, if they were another size.
	const there = {
		width: old.width / old.frames,
		height: dressedOld?.height ?? old.height,
		frames: old.frames,
	}
	for (const [id, from, scale, size] of [
		['compare-old', dressedOld ?? oldPlain, compare.scale, there],
		['compare-new', dressedNew ?? shownPlain, compare.scale, here],
	] as const) {
		const c = $<HTMLCanvasElement>(id)
		const w = size.width
		const cw = Math.round(w * scale)
		const ch = size.height * scale
		if (c.width !== cw || c.height !== ch) {
			c.width = cw
			c.height = ch
		}
		const g = c.getContext('2d')
		if (!g) continue
		g.imageSmoothingEnabled = false
		g.clearRect(0, 0, cw, ch)
		g.save()
		if (settings.mirror) {
			g.translate(cw, 0)
			g.scale(-1, 1)
		}
		// Frame `n`, if the old had one: a frame added since has none.
		if (n < size.frames)
			g.drawImage(from, n * w, 0, w, size.height, 0, 0, cw, ch)
		g.restore()
		// Which frame it is, counted from 1, in its corner on hover.
		$(id === 'compare-old' ? 'frame-no-old' : 'frame-no-new').textContent =
			n < size.frames && size.frames > 1 ? `Frame ${n + 1}/${size.frames}` : ''
	}
}

/** The old made again, and how many pixels the new has changed from it. */
function compareChanged() {
	const was = oldPicture()
	const old = was.pixels
	paint(oldPlain, old, true, was.width, was.height)
	dressedOld = dress(old, was.width, was.height, was.frames)
	if (was.width !== sprite.width || was.height !== sprite.height) {
		const size = (w: number, h: number) => `${w}×${h}`
		$('compare-changed').textContent =
			was.frames !== frames
				? `${frames} frames, was ${was.frames}`
				: `${size(frameWidth(), sprite.height)}${frames > 1 ? ' a frame' : ''}, was ${size(was.width / was.frames, was.height)}`
		if (compare.mode === 'single') drawCompare(compare.frame)
		return
	}
	let count = 0
	for (let i = 0; i < sprite.pixels.length; i += 4) {
		const clear = !sprite.pixels[i + 3] && !old[i + 3]
		if (
			!clear &&
			(sprite.pixels[i] !== old[i] ||
				sprite.pixels[i + 1] !== old[i + 1] ||
				sprite.pixels[i + 2] !== old[i + 2] ||
				sprite.pixels[i + 3] !== old[i + 3])
		)
			count++
	}
	$('compare-changed').textContent = count
		? `${count} pixel${count === 1 ? '' : 's'} changed`
		: 'No changes'
	if (compare.mode === 'single') drawCompare(compare.frame)
}

function showCompareMode() {
	for (const r of document.querySelectorAll<HTMLInputElement>(
		'[name=compare-mode]',
	))
		r.checked = r.value === compare.mode
	$('compare-frame').hidden = compare.mode !== 'single' || frames < 2
	$('compare-speed').hidden = compare.mode !== 'animation'
	drawCompare(compare.frame)
}

function chooseCompareFrame(n: number) {
	const changedFrame = n !== compare.frame
	compare.frame = n
	$<HTMLSelectElement>('compare-frame').value = String(n)
	if (compare.mode === 'single') drawCompare(n)
	showFrameButtons()
	if (changedFrame && sprite.width) render()
}

/** The frame you're on, one along (`by` 1) or back (-1), round the ends. */
const stepFrame = (by: 1 | -1) =>
	frames > 1 && chooseCompareFrame((compare.frame + by + frames) % frames)

/** The frame you're on, and the buttons to add and take out frames, saying which: the one you're on (clicked in), or the last. */
function showFrameButtons() {
	const on = compare.frame + 1
	$('frame-on').textContent = `${on} / ${frames}`
	$('add-frame').textContent =
		resize === 'append' ? `＋ Copy ${on} to end` : `＋ Copy after ${on}`
	$('remove-frame').textContent =
		resize === 'append' ? `− Remove ${frames}` : `− Remove ${on}`
}

// --- Adding frames and taking them out ------------------------------------------

/**
 * After frames are added or taken out (or it's opened): the frames to pick
 * from, and how many there are.
 */
function framesChanged() {
	const options = () =>
		[...Array(frames).keys()].map(
			(n) => new Option(`Frame ${n + 1}`, String(n)),
		)
	$<HTMLSelectElement>('compare-frame').replaceChildren(...options())
	compare.frame = Math.min(compare.frame, frames - 1)
	$<HTMLSelectElement>('compare-frame').value = String(compare.frame)
	$<HTMLInputElement>('compare-mode-animation').disabled = frames < 2
	if (frames < 2 && compare.mode === 'animation') compare.mode = 'single'
	showCompareMode()
	$<HTMLButtonElement>('remove-frame').disabled = frames < 2
	showFrameButtons()
	$('frame-group').hidden = frames < 2 && !resize
	$('edit-frames').hidden = frames < 2
	$('onion-group').hidden = frames < 2
	$('wrap-box').hidden = frames < 2
	showOnion()
	linked = new Set([...linked].filter((n) => n < frames))
	showLinked()
	showCanvasForm()
}

/** The address, with how many frames there are and how they play: for when it's opened again. */
function addressFor(count: number, order: number[]) {
	const url = new URL(location.href)
	url.searchParams.set('frames', String(count))
	url.searchParams.set('steps', order.join(','))
	return url.toString()
}

/**
 * The sprite made a frame wider (`by` 1) or narrower (-1): each column of
 * the new one from `column` of the old.
 */
function reframe(by: 1 | -1, column: (x: number) => number) {
	const width = sprite.width + by * frameWidth()
	const out = new Uint8ClampedArray(width * sprite.height * 4)
	for (let y = 0; y < sprite.height; y++)
		for (let x = 0; x < width; x++) {
			const from = (y * sprite.width + column(x)) * 4
			out.set(sprite.pixels.subarray(from, from + 4), (y * width + x) * 4)
		}
	sprite.width = width
	sprite.pixels = out
	frames += by
}

/**
 * A frame added: a copy of the one you're on, after it; or, on a rest's
 * strip, at the end, held for `ADDED_REST_BEATS` at the end of its
 * timeline, as the game plays it till it's put in the recipe's.
 */
function addFrame() {
	if (!resize || !sprite.width) return
	letGo()
	remember()
	const w = frameWidth()
	const from = compare.frame
	const at = resize === 'append' ? frames : from + 1
	reframe(1, (x) =>
		x < at * w ? x : x < (at + 1) * w ? from * w + x - at * w : x - w,
	)
	playOrder =
		resize === 'append'
			? [...playOrder, ...Array<number>(ADDED_REST_BEATS).fill(at)]
			: [...Array(frames).keys()]
	// The ones after it move along; it's edited with the others if its original is.
	linked = new Set([
		...[...linked].map((n) => (n >= at ? n + 1 : n)),
		...(linked.has(from) ? [at] : []),
	])
	framesChanged()
	chooseCompareFrame(at)
	changed()
}

/** The frame you're on taken out; or, on a rest's strip, the last. */
function removeFrame() {
	if (!resize || frames < 2) return
	letGo()
	remember()
	const w = frameWidth()
	const at = resize === 'append' ? frames - 1 : compare.frame
	reframe(-1, (x) => (x < at * w ? x : x + w))
	const order = playOrder
		.filter((n) => n !== at)
		.map((n) => (n > at ? n - 1 : n))
	playOrder =
		resize === 'append' && order.length ? order : [...Array(frames).keys()]
	linked = new Set(
		[...linked].filter((n) => n !== at).map((n) => (n > at ? n - 1 : n)),
	)
	framesChanged()
	chooseCompareFrame(Math.min(at, frames - 1))
	changed()
}

/** The animation, both at once, as the game plays it. */
let clock = 0
let lastTick = performance.now()
let lastDrawn = -1
function play(now: number) {
	clock += (now - lastTick) * compare.speed
	lastTick = now
	if (compare.mode === 'animation' && sprite.width) {
		const n = playOrder[Math.floor(clock / stepMs) % playOrder.length]
		if (n !== lastDrawn || dirtySinceDrawn) drawCompare(n)
		lastDrawn = n
		dirtySinceDrawn = false
	}
	drawOthers()
	requestAnimationFrame(play)
}
let dirtySinceDrawn = false

// --- A custom runner template, dressed as someone ---------------------------------

/**
 * The custom runner templates, the website's: drawn in placeholder colours
 * (blue the top, green the legs, a red pixel the neck), each made into a
 * custom runner's or a guest's pose by their look (`drawCustomSprite`):
 * recoloured, their head put on at the neck. Old and new are shown as that,
 * on whoever's chosen: anyone with a look, the custom runners made in this
 * browser and the guests; or, with nobody, `SAMPLE`. Who's remembered in
 * this browser. Not the head template, which isn't dressed that way.
 */
const TEMPLATE_DIR = 'apps/web/src/assets/runners/custom/'
/** The poses each template makes, as the character explorer names them. */
const MADE_FROM: Record<string, string[]> = {
	'run.png': ['run'],
	'sit.png': ['sit'],
	'stand.png': ['stand', 'dance', 'rest', 'ski', 'ski tuck', 'snowboard'],
}
/** A template's name, if it's one that's dressed: `run.png`, say. */
const templateOf = (file: string) => {
	const name = file.split('/').pop() ?? ''
	return file.includes(TEMPLATE_DIR) && name in MADE_FROM ? name : undefined
}
const SAMPLE: Playable = (() => {
	const look: CharacterSpriteProps = {
		topType: 'tshirt',
		bottomType: 'shorts',
		skin: 'medium',
		topColor: '#e02878',
		bottomColor: '#26324a',
		showColor: '#ffffff',
		shoeColor: '#f2f2f2',
		head: { hair: 'short', hairColor: '#4a2f1d' },
	}
	return customPlayable({ id: 'sample', name: 'Sample', avatar: look })
})()
const DRESS_KEY = 'pixel-editor:dress-as'
/** Everyone it can be shown on. */
let wearers: Playable[] = []
/** Who it's shown on, by id: '' for as drawn, in the template's colours. */
let dressedAsId = ''
const wearer = () => wearers.find((r) => r.id === dressedAsId)
/** Old and new, dressed: none, if it's not a template, or it's shown as drawn. */
let dressedNew: HTMLCanvasElement | undefined
let dressedOld: HTMLCanvasElement | undefined

/** Pixels from a template, `frames` across, dressed as whoever's chosen. */
function dress(
	pixels: Uint8ClampedArray,
	width: number,
	height: number,
	count: number,
) {
	const look = wearer()?.look
	if (!look || !pixels.length || width % count) return undefined
	try {
		return drawCustomSprite(
			look,
			{ width, height, pixels: base64(pixels) },
			count,
		)?.canvas
	} catch {
		// Drawn so it can't be dressed (no neck, say): shown as drawn.
		return undefined
	}
}

/** Everyone with a look, to choose from: the custom runners, the guests, anyone else. */
function listWearers() {
	const everyone = [
		...customRunners().map(customPlayable),
		...guests(),
		...[...MEMBERS, ...BONUS_RUNNERS].filter((r) => r.look),
	]
	wearers = everyone.length ? everyone : [SAMPLE]
	const select = $<HTMLSelectElement>('dress-as')
	select.replaceChildren(
		new Option('New, in the template’s colours', ''),
		...wearers.map((r) => new Option(`New, on ${r.name}`, r.id)),
	)
	if (dressedAsId && !wearer()) dressedAsId = wearers[0].id
	select.value = dressedAsId
}

/** For a template: the choice of who it's on, as the Edit link had it, as last time, or the first. */
function setUpDress(file: string) {
	const template = !!templateOf(file)
	$('dress-as').hidden = !template
	$('new-caption').hidden = template
	if (!template) return
	let wanted = params.get('who')
	if (wanted === null)
		try {
			wanted = localStorage.getItem(DRESS_KEY)
		} catch {}
	dressedAsId = wanted ?? ''
	listWearers()
	// Nobody chosen yet: the first of them, not the template's colours.
	if (wanted === null) dressedAsId = wearers[0].id
	$<HTMLSelectElement>('dress-as').value = dressedAsId
	changed()
	// The guests, once they're fetched: more to choose from, and maybe the
	// one wanted (a guest's Edit link).
	void loadGuests().then(() => {
		listWearers()
		if (
			wanted &&
			wanted !== dressedAsId &&
			wearers.some((r) => r.id === wanted)
		)
			dressAs(wanted)
	})
}

function dressAs(id: string) {
	dressedAsId = id
	$<HTMLSelectElement>('dress-as').value = id
	try {
		localStorage.setItem(DRESS_KEY, id)
	} catch {}
	changed()
	void showOthers(sprite.file)
}

// --- The runner's other poses -----------------------------------------------------

/**
 * One of the runner's other poses, beside old and new, to keep this one
 * like it: as the game plays it (its frames and their timing, as the
 * character explorer has them), as saved, at the previews' size, facing as
 * they face, and in Midnattsloppet's T-shirt if they're in it. Which (by
 * name, or none) is remembered in this browser.
 */
interface Other {
	pose: Pose
	canvas: HTMLCanvasElement
	regions: (Region | undefined)[]
	drawn: number
}
let others: Other[] = []
/** Each picture in Midnattsloppet's T-shirt, made once. */
const dressedPictures = new Map<HTMLImageElement, HTMLCanvasElement>()
const OTHER_KEY = 'pixel-editor:other-pose'
/** The pose shown beside, by name: none, if empty. */
let besidePose = 'run'
try {
	besidePose = localStorage.getItem(OTHER_KEY) ?? besidePose
} catch {}
/** The pose shown beside, if they've got one of that name; or none. */
const beside = () => others.find((o) => o.pose.name === besidePose)

/** The poses of whoever's picture this is, but the one it's in. */
async function showOthers(file: string) {
	// A template's: those of whoever it's dressed as, but the ones it makes.
	const template = templateOf(file)
	const dressedAs = template ? wearer() : undefined
	const runner = template ? dressedAs : runnerOf(file)
	$('other-poses-box').hidden = !runner
	if (!runner) return
	const here = placeOf(file)
	const isHere = (url: string) =>
		placeOf(decodeURIComponent(parse(url).src.split('?')[0])) === here
	const poses = posesOf(runner).filter((pose) =>
		template
			? !MADE_FROM[template]?.includes(pose.name)
			: !pose.frames.some(isHere),
	)
	others = await Promise.all(
		poses.map(async (pose) => ({
			pose,
			canvas: document.createElement('canvas'),
			regions: await Promise.all(
				pose.frames.map((f) => regionOf(f, pose.width, pose.height)),
			),
			drawn: -1,
		})),
	)
	$<HTMLSelectElement>('other-pose').replaceChildren(
		new Option('No other pose', ''),
		...others.map(({ pose }) => new Option(pose.name, pose.name)),
	)
	// Their first, if they've no pose of the name chosen last time.
	if (besidePose && !beside()) besidePose = others[0]?.pose.name ?? ''
	showBeside()
}

/** The pose chosen, beside old and new; or none. */
function showBeside() {
	const other = beside()
	$<HTMLSelectElement>('other-pose').value = other ? besidePose : ''
	const box = $('other-poses')
	box.hidden = !other
	$('frame-no-other').textContent = ''
	if (!other) return box.replaceChildren()
	other.canvas.className = 'bg'
	$('other-poses-box').title =
		`${other.pose.name}: ${other.pose.about}, as saved`
	box.replaceChildren(other.canvas)
	drawOthers(true)
}

/** A picture as it's shown: in Midnattsloppet's T-shirt, if that's on. */
function shownPicture(img: HTMLImageElement): CanvasImageSource {
	if (!raceShirt.on || !raceShirt.swap) return img
	let dressed = dressedPictures.get(img)
	if (!dressed) {
		dressed = document.createElement('canvas')
		dressed.width = img.naturalWidth
		dressed.height = img.naturalHeight
		const g = dressed.getContext('2d')
		if (g) {
			g.drawImage(img, 0, 0)
			const pixels = g.getImageData(0, 0, dressed.width, dressed.height)
			raceShirt.swap(pixels)
			g.putImageData(pixels, 0, 0)
		}
		dressedPictures.set(img, dressed)
	}
	return dressed
}

/** The pose beside on to the frame it's up to, as the clock goes; or drawn again anyway (`all`). */
function drawOthers(all = false) {
	const other = beside()
	if (!other || $('compare').classList.contains('collapsed')) return
	const { steps, stepMs } = other.pose
	const n = steps[Math.floor(clock / stepMs) % steps.length]
	if (n === other.drawn && !all) return
	other.drawn = n
	$('frame-no-other').textContent =
		other.regions.length > 1 ? `Frame ${n + 1}/${other.regions.length}` : ''
	const region = other.regions[n]
	const c = other.canvas
	const g = c.getContext('2d')
	if (!region || !g) return
	const w = region.w * compare.scale
	const h = region.h * compare.scale
	if (c.width !== w || c.height !== h) {
		c.width = w
		c.height = h
	}
	g.imageSmoothingEnabled = false
	g.clearRect(0, 0, w, h)
	g.save()
	if (settings.mirror) {
		g.translate(w, 0)
		g.scale(-1, 1)
	}
	g.drawImage(
		shownPicture(region.img),
		region.sx,
		0,
		region.sw,
		region.sh,
		0,
		0,
		w,
		h,
	)
	g.restore()
}

/** After any change to the pixels. */
function changed() {
	drawPlain()
	dirtySinceDrawn = true
	compareChanged()
	render()
	paletteHere()
	const dirty = isDirty()
	$('state').textContent = dirty ? '● Not saved' : ''
	$<HTMLButtonElement>('save').disabled = !dirty
	$<HTMLButtonElement>('undo').disabled = !undos.length
	$<HTMLButtonElement>('redo').disabled = !redos.length
	showApproval()
}

const isDirty = () =>
	sprite.width !== saved.width ||
	sprite.height !== saved.height ||
	sprite.pixels.length !== saved.pixels.length ||
	sprite.pixels.some((v, i) => v !== saved.pixels[i])

// --- The tools ---------------------------------------------------------------------

// --- Frames edited together ------------------------------------------------------

/**
 * The frames edited together, on a strip: an edit made in one of them is
 * made at the same place in each. Any other frame (or all of them, with
 * fewer than two together) is edited on its own.
 */
let linked = new Set<number>()
const together = () => linked.size > 1
/** The frames edited together, first to last. */
const linkedFrames = () => [...linked].sort((a, b) => a - b)
function chooseLinked(next: Iterable<number>) {
	letGo()
	linked = new Set([...next].filter((n) => n >= 0 && n < frames))
	showLinked()
	render()
}
/** One frame put with the others edited together, or taken out of them. */
function toggleLinked(n: number) {
	const next = new Set(linked)
	if (!next.delete(n)) next.add(n)
	chooseLinked(next)
}
/** Every frame edited together, or (if they all are) none. */
const linkAll = () =>
	chooseLinked(linked.size === frames ? [] : [...Array(frames).keys()])
function showLinked() {
	const chips = [...Array(frames).keys()].map((n) => {
		const b = document.createElement('button')
		b.type = 'button'
		b.textContent = String(n + 1)
		b.title = n < 10 ? `Frame ${n + 1} (${(n + 1) % 10})` : `Frame ${n + 1}`
		b.setAttribute('aria-pressed', String(linked.has(n)))
		b.addEventListener('click', () => toggleLinked(n))
		return b
	})
	$('linked-frames').replaceChildren(...chips)
	$('link-all').setAttribute('aria-pressed', String(linked.size === frames))
}

/** Which frame a column's in. */
const frameAt = (x: number) =>
	Math.max(0, Math.min(frames - 1, Math.floor(x / frameWidth())))
/** The frames an edit in frame `n` is made in: those edited together, if it's one, or its own. */
const framesWith = (n: number) =>
	together() && linked.has(n) ? linkedFrames() : [n]
/** The frames an edit at column `x` is made in. */
const editedFrames = (x: number) => framesWith(frameAt(x))
/** A cell, and where it is in each frame edited with its own. */
function everyFrame(x: number, y: number): [number, number][] {
	const w = frameWidth()
	const own = frameAt(x)
	const along = x - own * w
	return framesWith(own).map((n) => [n * w + along, y])
}

function chooseTool(next: Tool) {
	if (next !== 'select') letGo()
	tool = next
	for (const b of document.querySelectorAll<HTMLButtonElement>('[data-tool]'))
		b.classList.toggle('on', b.dataset.tool === next)
	canvas.dataset.tool = next
	render()
}

/** Both colours shown: the big swatches, their hex, and which they are in the palettes. */
function showColours() {
	for (const [id, c] of [
		['swatch', colour],
		['swatch2', second],
	] as const)
		$(id).style.background = hexOf(c)
	$('hex').textContent = hexOf(colour)
	$('hex2').textContent = hexOf(second)
	// Its opacity, on the slider, and in its box unless it's being typed in.
	$<HTMLInputElement>('opacity').value = String(opacityOf(colour))
	const typed = $<HTMLInputElement>('opacity-value')
	if (document.activeElement !== typed) typed.value = String(opacityOf(colour))
	$<HTMLInputElement>('custom').value = hexOf(colour).slice(0, 7)
	$<HTMLInputElement>('custom2').value = hexOf(second).slice(0, 7)
	for (const el of document.querySelectorAll<HTMLElement>('.palette .swatch')) {
		el.classList.toggle('on', el.dataset.hex === hexOf(colour))
		el.classList.toggle(
			'on2',
			el.dataset.hex === hexOf(second) && !same(colour, second),
		)
	}
	if (tool === 'recolour' || ghosts) render()
}

function chooseColour(c: Rgba) {
	colour = c
	showColours()
	if (tool === 'eraser' || tool === 'pick') chooseTool('brush')
}

function chooseSecond(c: Rgba) {
	second = c
	showColours()
}

/** The first colour and the second swapped round. */
function swapColours() {
	;[colour, second] = [second, colour]
	showColours()
}

/**
 * The paint can: the patch of one colour that's clicked, all of it, side
 * to side and up and down, in its frame (not on into the next); and the
 * same in each frame edited together with it.
 */
function fill(x: number, y: number, c: Rgba) {
	const w = frameWidth()
	for (const [fx, fy] of everyFrame(x, y)) {
		const left = frameAt(fx) * w
		const from = get(fx, fy)
		if (same(from, c)) continue
		const stack: [number, number][] = [[fx, fy]]
		while (stack.length) {
			const [px, py] = stack.pop() as [number, number]
			if (px < left || px >= left + w) continue
			if (!inside(px, py) || !same(get(px, py), from)) continue
			set(px, py, c)
			stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1])
		}
	}
}

/** A pixel painted, and in each frame edited together with its own. */
const paintAt = (x: number, y: number, c: Rgba) => {
	for (const [px, py] of everyFrame(x, y)) set(px, py, c)
}

/**
 * Blend, at `x`, `y` (and each frame edited with it): `c` over the pixel
 * as it was when the stroke began, once a stroke, so going over it again
 * doesn't build it up.
 */
function blendAt(
	x: number,
	y: number,
	c: Rgba,
	blending: { under: Uint8ClampedArray; done: Set<number> },
) {
	for (const [px, py] of everyFrame(x, y)) {
		if (!inside(px, py)) continue
		const i = at(px, py)
		if (blending.done.has(i)) continue
		blending.done.add(i)
		const u = blending.under
		set(px, py, over(c, [u[i], u[i + 1], u[i + 2], u[i + 3]]))
	}
}

/**
 * Recolouring: every pixel the colour of the one at `x`, `y`, in its frame,
 * and each frame edited together with it (the whole picture, if it's
 * one frame).
 */
function recolourCells(x: number, y: number) {
	const from = get(x, y)
	const w = frameWidth()
	const cells: [number, number][] = []
	for (const n of editedFrames(x))
		for (let py = 0; py < sprite.height; py++)
			for (let px = n * w; px < (n + 1) * w; px++)
				if (same(get(px, py), from)) cells.push([px, py])
	return cells
}

/** Every cell on the way from one to the other, so a fast stroke has no gaps. */
function line(fromX: number, fromY: number, x1: number, y1: number) {
	let x0 = fromX
	let y0 = fromY
	const cells: [number, number][] = []
	const dx = Math.abs(x1 - x0)
	const dy = -Math.abs(y1 - y0)
	const sx = x0 < x1 ? 1 : -1
	const sy = y0 < y1 ? 1 : -1
	let err = dx + dy
	for (;;) {
		cells.push([x0, y0])
		if (x0 === x1 && y0 === y1) return cells
		const e2 = 2 * err
		if (e2 >= dy) {
			err += dy
			x0 += sx
		}
		if (e2 <= dx) {
			err += dx
			y0 += sy
		}
	}
}

/**
 * The sprite's pixel under the pointer, and whether it's on a frame (`on`):
 * off one (in a gap, on a name, off the canvas, as a drag goes), the
 * nearest pixel of the nearest frame, so a stroke or a selection goes on to
 * its edge.
 */
function locate(e: PointerEvent): { cell: [number, number]; on: boolean } {
	const l = layout()
	const r = canvas.getBoundingClientRect()
	const x = e.clientX - r.left
	const y = e.clientY - r.top
	const clamp = (n: number, most: number) => Math.max(0, Math.min(most, n))
	const col = clamp(Math.floor(x / (l.cw + l.gap)), l.perRow - 1)
	const row = clamp(Math.floor(y / (l.label + l.ch + l.gap)), l.rows - 1)
	const n = Math.min(frames - 1, row * l.perRow + col)
	const [ox, oy] = originOf(l, n)
	const across = Math.floor((x - ox) / l.z)
	const down = Math.floor((y - oy) / l.z)
	const on = across >= 0 && across < l.fw && down >= 0 && down < sprite.height
	return {
		cell: [n * l.fw + clamp(across, l.fw - 1), clamp(down, sprite.height - 1)],
		on,
	}
}

/**
 * A stroke of the brush, blend or eraser: where it was last, and what it
 * paints; blending, the picture as it was when it began, and the pixels
 * it's blended already.
 */
let stroke:
	| {
			last: [number, number]
			paint: Rgba
			blending?: { under: Uint8ClampedArray; done: Set<number> }
	  }
	| undefined
/** A cell of a stroke painted, as its tool paints. */
const strokeAt = (x: number, y: number) => {
	if (!stroke) return
	if (stroke.blending) blendAt(x, y, stroke.paint, stroke.blending)
	else paintAt(x, y, stroke.paint)
}
let hover: [number, number] | undefined
/** Whether Shift's held, for the brush's and eraser's ghosts in the other frames. */
let ghosts = false
function showGhosts(on: boolean) {
	if (on === ghosts) return
	ghosts = on
	if (tool === 'brush' || tool === 'blend' || tool === 'eraser') render()
}

/**
 * A colour picked off the sprite, as the first colour or the second. An
 * empty pixel picks the eraser: clear isn't a colour to paint with.
 */
function pick([x, y]: [number, number], asSecond = false) {
	if (!inside(x, y)) return
	const c = get(x, y)
	if (c[3] === 0) chooseTool('eraser')
	else if (asSecond) chooseSecond(c)
	else chooseColour(c)
}

// --- Selecting, and moving what's selected ---------------------------------------

/**
 * What's selected, with the select tool: the cells, as a mask over a box
 * round them (`w` by `h`, from `x`, `y`), where they are now, if they've
 * been moved; and which frame it was made in (`home`), for where it is in
 * each frame edited together with it.
 */
interface Selection {
	x: number
	y: number
	w: number
	h: number
	mask: Uint8Array
	home: number
}
let selection: Selection | undefined
/** Whether a cell of a selection's box, `i` across and `j` down, is in it. */
const selected = (sel: Selection, i: number, j: number) =>
	i >= 0 && j >= 0 && i < sel.w && j < sel.h && sel.mask[j * sel.w + i] === 1
/** A rectangle of cells, from one corner to the other, as a selection. */
function boxed(
	[x0, y0]: [number, number],
	[x1, y1]: [number, number],
	home: number,
): Selection {
	const w = Math.abs(x1 - x0) + 1
	const h = Math.abs(y1 - y0) + 1
	return {
		x: Math.min(x0, x1),
		y: Math.min(y0, y1),
		w,
		h,
		mask: new Uint8Array(w * h).fill(1),
		home,
	}
}
/** Two selections as one: everything in either. */
function joined(a: Selection, b: Selection): Selection {
	const x = Math.min(a.x, b.x)
	const y = Math.min(a.y, b.y)
	const w = Math.max(a.x + a.w, b.x + b.w) - x
	const h = Math.max(a.y + a.h, b.y + b.h) - y
	const mask = new Uint8Array(w * h)
	for (const s of [a, b])
		for (let j = 0; j < s.h; j++)
			for (let i = 0; i < s.w; i++)
				if (selected(s, i, j)) mask[(s.y + j - y) * w + s.x + i - x] = 1
	return { x, y, w, h, mask, home: a.home }
}
/**
 * Where what's selected is in each frame it's in: in its own, as it is,
 * anywhere on the sprite; or, if its frame is edited with others, the
 * same place in each, each kept to its own frame (columns `left` to
 * `right`, not on into the next).
 */
function copies() {
	if (!selection || framesWith(selection.home).length < 2)
		return [{ offset: 0, left: 0, right: sprite.width }]
	const w = frameWidth()
	const home = selection.home
	return framesWith(home).map((n) => ({
		offset: (n - home) * w,
		left: n * w,
		right: (n + 1) * w,
	}))
}
/**
 * What's selected, lifted off to be moved: its pixels, a copy for each
 * frame it's in, where it is in each, and the sprite without them, to put
 * them down over wherever they're moved to.
 */
let lifted:
	| {
			pixels: Uint8ClampedArray[]
			copies: ReturnType<typeof copies>
			under: Uint8ClampedArray
	  }
	| undefined
/** A drag with the select tool: drawing a selection (adding to one, with Shift), or moving one. */
let selecting:
	| { kind: 'draw'; from: [number, number]; adding?: Selection }
	| { kind: 'move'; from: [number, number]; was: [number, number] }
	| undefined

const clampCell = ([x, y]: [number, number]): [number, number] => [
	Math.max(0, Math.min(sprite.width - 1, x)),
	Math.max(0, Math.min(sprite.height - 1, y)),
]
/** Whether a cell's in what's selected, in any frame it's in. */
const inSelection = ([x, y]: [number, number]) =>
	!!selection &&
	copies().some(
		({ offset, left, right }) =>
			x >= left &&
			x < right &&
			selection !== undefined &&
			selected(selection, x - offset - selection.x, y - selection.y),
	)

/** What's selected lifted off the sprite, to move: undone in one go, however far it's moved. */
function lift() {
	if (!selection || lifted) return
	remember()
	const { x, y, w, h } = selection
	const under = sprite.pixels.slice()
	const where = copies()
	const pixels = where.map(({ offset, left, right }) => {
		const out = new Uint8ClampedArray(w * h * 4)
		for (let j = 0; j < h; j++)
			for (let i = 0; i < w; i++) {
				const X = x + i + offset
				if (!selection || !selected(selection, i, j)) continue
				if (X < left || X >= right || !inside(X, y + j)) continue
				const from = at(X, y + j)
				out.set(sprite.pixels.subarray(from, from + 4), (j * w + i) * 4)
				under.fill(0, from, from + 4)
			}
		return out
	})
	lifted = { pixels, copies: where, under }
}

/**
 * What's lifted put down where the selection is now, over what's under
 * it: its clear pixels show that through. Any moved off the edge (or out
 * of their frame, if frames are edited together) are kept, till it's let
 * go of, to move back on.
 */
function putDown() {
	if (!selection || !lifted) return
	const { x, y, w, h } = selection
	const out = lifted.under.slice()
	lifted.copies.forEach(({ offset, left, right }, n) => {
		const pixels = lifted?.pixels[n]
		if (!pixels) return
		for (let j = 0; j < h; j++)
			for (let i = 0; i < w; i++) {
				const from = (j * w + i) * 4
				const X = x + i + offset
				if (!pixels[from + 3] || X < left || X >= right || !inside(X, y + j))
					continue
				out.set(pixels.subarray(from, from + 4), at(X, y + j))
			}
	})
	sprite.pixels = out
}

/** Let go of what's selected: anything moved stays where it is now. */
function letGo() {
	selecting = undefined
	if (!selection) return
	selection = undefined
	lifted = undefined
	canvas.style.cursor = ''
	render()
}

/** What's selected moved by `dx`, `dy` cells. */
function moveSelection(dx: number, dy: number) {
	if (!selection) return
	lift()
	selection = { ...selection, x: selection.x + dx, y: selection.y + dy }
	putDown()
	changed()
}

/** What's selected rubbed out, and the selection left where it is, empty. */
function clearSelection() {
	if (!selection) return
	lift()
	for (const pixels of lifted?.pixels ?? []) pixels.fill(0)
	putDown()
	changed()
}

// --- Turning what's selected -----------------------------------------------------

/** How far a rotate handle turns what's selected, at a time, in degrees. */
const TURN_STEP = 45
/**
 * A rotate handle being dragged: what's selected as it was when it was
 * picked up (turned from that each time, so nothing's lost going round),
 * the middle it turns round and the pointer's angle from it then, on the
 * screen, and how far it's turned now, in degrees.
 */
let turning:
	| {
			was: Selection
			pixels: Uint8ClampedArray[]
			middle: [number, number]
			from: number
			turned: number
			lifted: boolean
	  }
	| undefined

/**
 * A selection turned `degrees` clockwise round its middle, and its pixels
 * (one set for each frame it's in) with it: each cell takes the one it
 * turns from, nearest, so a quarter turn moves every pixel, whole.
 */
function turned(sel: Selection, pixels: Uint8ClampedArray[], degrees: number) {
	const a = (degrees * Math.PI) / 180
	// Exact at quarter turns: cos 90° isn't quite 0 in floating point.
	const cos = Math.round(Math.cos(a) * 1e9) / 1e9
	const sin = Math.round(Math.sin(a) * 1e9) / 1e9
	const { w, h } = sel
	const W = Math.max(1, Math.round(Math.abs(w * cos) + Math.abs(h * sin)))
	const H = Math.max(1, Math.round(Math.abs(w * sin) + Math.abs(h * cos)))
	const mask = new Uint8Array(W * H)
	const out = pixels.map(() => new Uint8ClampedArray(W * H * 4))
	for (let j = 0; j < H; j++)
		for (let i = 0; i < W; i++) {
			// From the middle of the new box, back round to the old.
			const u = i + 0.5 - W / 2
			const v = j + 0.5 - H / 2
			const si = Math.floor(u * cos + v * sin + w / 2)
			const sj = Math.floor(-u * sin + v * cos + h / 2)
			if (!selected(sel, si, sj)) continue
			mask[j * W + i] = 1
			out.forEach((p, n) =>
				p.set(
					pixels[n].subarray((sj * w + si) * 4, (sj * w + si) * 4 + 4),
					(j * W + i) * 4,
				),
			)
		}
	return {
		selection: {
			x: Math.round(sel.x + w / 2 - W / 2),
			y: Math.round(sel.y + h / 2 - H / 2),
			w: W,
			h: H,
			mask,
			home: sel.home,
		},
		pixels: out,
	}
}

/** The pointer's angle round the middle of what's being turned, in degrees. */
const angleOf = (e: PointerEvent, [x, y]: [number, number]) =>
	(Math.atan2(e.clientY - y, e.clientX - x) * 180) / Math.PI

function turnStart(e: PointerEvent) {
	if (!selection || e.button !== 0) return
	e.preventDefault()
	e.stopPropagation()
	;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
	const wasLifted = !!lifted
	lift()
	if (!lifted) return
	const l = layout()
	const [left, top] = cellOnCanvas(l, selection.x, selection.y)
	const r = canvas.getBoundingClientRect()
	const middle: [number, number] = [
		r.left + left + (selection.w * l.z) / 2,
		r.top + top + (selection.h * l.z) / 2,
	]
	turning = {
		was: selection,
		pixels: lifted.pixels,
		middle,
		from: angleOf(e, middle),
		turned: 0,
		lifted: wasLifted,
	}
	document.body.classList.add('turning')
}

function turnMove(e: PointerEvent) {
	if (!turning || !lifted) return
	const by = angleOf(e, turning.middle) - turning.from
	const step = (((Math.round(by / TURN_STEP) * TURN_STEP) % 360) + 360) % 360
	if (step === turning.turned) return
	turning.turned = step
	const next = turned(turning.was, turning.pixels, step)
	selection = next.selection
	lifted.pixels = next.pixels
	putDown()
	changed()
}

function turnEnd() {
	if (!turning) return
	document.body.classList.remove('turning')
	// Picked up and put back down unturned: nothing to undo.
	if (!turning.turned && !turning.lifted) {
		undos.pop()
		lifted = undefined
	}
	turning = undefined
	render()
}

/** The top left of a sprite's cell on the canvas, in the frame it's in. */
function cellOnCanvas(l: Layout, x: number, y: number): [number, number] {
	const n = frameAt(x)
	const [ox, oy] = originOf(l, n)
	return [ox + (x - n * l.fw) * l.z, oy + y * l.z]
}

/** How far out from each corner of what's selected its rotate handle is, on the screen. */
const HANDLE_OUT = 9
/**
 * A rotate handle at each corner of what's selected, just outside it, with
 * the select tool; not while a new selection is being drawn.
 */
function showHandles(l: Layout) {
	const box = $('turn-handles')
	if (!selection || tool !== 'select' || selecting?.kind === 'draw') {
		box.hidden = true
		return
	}
	box.hidden = false
	if (!box.children.length)
		box.replaceChildren(
			...[0, 1, 2, 3].map(() => {
				const b = document.createElement('span')
				b.className = 'turn-handle'
				b.title = `Drag round to turn it, ${TURN_STEP}° at a time`
				b.addEventListener('pointerdown', turnStart)
				b.addEventListener('pointermove', turnMove)
				b.addEventListener('pointerup', turnEnd)
				b.addEventListener('pointercancel', turnEnd)
				return b
			}),
		)
	const [left, top] = cellOnCanvas(l, selection.x, selection.y)
	const right = left + selection.w * l.z
	const bottom = top + selection.h * l.z
	const corners = [
		[left - HANDLE_OUT, top - HANDLE_OUT],
		[right + HANDLE_OUT, top - HANDLE_OUT],
		[right + HANDLE_OUT, bottom + HANDLE_OUT],
		[left - HANDLE_OUT, bottom + HANDLE_OUT],
	]
	corners.forEach(([x, y], n) => {
		const b = box.children[n] as HTMLElement
		b.style.left = `${x}px`
		b.style.top = `${y}px`
	})
}

// --- Copying, cutting and pasting ------------------------------------------------

/**
 * What's copied: a selection's pixels (clear where it's not selected), its
 * shape, and where it was in its frame (`x`, `y`), to paste at the same
 * place in another. Kept in the browser, so it pastes into any sprite.
 */
interface Clip {
	x: number
	y: number
	w: number
	h: number
	mask: Uint8Array
	pixels: Uint8ClampedArray
}
const CLIP_KEY = 'pixels-clipboard'
let clip: Clip | undefined

/** What's selected copied: as it is in its own frame, if frames are edited together. */
function copy() {
	if (!selection) return false
	const sel = selection
	const { x, y, w, h } = sel
	const where = copies()
	const own = Math.max(
		0,
		where.findIndex((c) => c.offset === 0),
	)
	const { left, right } = where[own]
	const pixels = lifted?.pixels[own].slice() ?? new Uint8ClampedArray(w * h * 4)
	if (!lifted)
		for (let j = 0; j < h; j++)
			for (let i = 0; i < w; i++) {
				const X = x + i
				if (!selected(sel, i, j) || X < left || X >= right) continue
				if (!inside(X, y + j)) continue
				const from = at(X, y + j)
				pixels.set(sprite.pixels.subarray(from, from + 4), (j * w + i) * 4)
			}
	const frame = frameAt(Math.max(0, x))
	clip = {
		x: x - frame * frameWidth(),
		y,
		w,
		h,
		mask: sel.mask.slice(),
		pixels,
	}
	try {
		localStorage.setItem(
			CLIP_KEY,
			JSON.stringify({
				...clip,
				mask: base64(Uint8ClampedArray.from(clip.mask)),
				pixels: base64(clip.pixels),
			}),
		)
	} catch {}
	$('state').textContent = `Copied ${w}×${h}`
	return true
}

/** What was last copied, in this tab or another (from another sprite, even). */
function copied(): Clip | undefined {
	try {
		const kept = JSON.parse(localStorage.getItem(CLIP_KEY) ?? 'null')
		if (kept)
			return {
				...kept,
				mask: Uint8Array.from(unbase64(kept.mask)),
				pixels: unbase64(kept.pixels),
			}
	} catch {}
	return clip
}

/** What's selected copied, then rubbed out. */
function cut() {
	if (!copy()) return
	clearSelection()
	letGo()
}

/**
 * What was copied, pasted into the frame the pointer's over (or the one
 * you're on), at the same place it was copied from in its own, and in each
 * frame edited with that one. It's left selected, to move, till it's let go.
 */
function paste() {
	const from = copied()
	if (!from || !sprite.width) return
	letGo()
	const n = hover ? frameAt(hover[0]) : compare.frame
	chooseCompareFrame(n)
	const x = Math.max(
		0,
		Math.min(sprite.width - from.w, n * frameWidth() + from.x),
	)
	const y = Math.max(0, Math.min(sprite.height - from.h, from.y))
	remember()
	selection = { x, y, w: from.w, h: from.h, mask: from.mask, home: n }
	const where = copies()
	lifted = {
		pixels: where.map(() => from.pixels.slice()),
		copies: where,
		under: sprite.pixels.slice(),
	}
	putDown()
	if (tool !== 'select') chooseTool('select')
	changed()
}

/**
 * The select tool, pressed: drag inside the selection to move it, anywhere
 * else to draw a new one; or, holding Shift, anywhere, to add to it.
 */
function selectDown(e: PointerEvent, cell: [number, number]) {
	canvas.setPointerCapture(e.pointerId)
	chooseCompareFrame(frameAt(clampCell(cell)[0]))
	if (selection && !e.shiftKey && inSelection(cell)) {
		selecting = {
			kind: 'move',
			from: cell,
			was: [selection.x, selection.y],
		}
		selectCursor(cell)
		return render()
	}
	const from = clampCell(cell)
	if (e.shiftKey && selection) {
		// Anything moved stays put, and what's selected grows.
		lifted = undefined
		selecting = { kind: 'draw', from, adding: selection }
		selection = joined(selection, boxed(from, from, selection.home))
		return render()
	}
	letGo()
	selecting = { kind: 'draw', from }
	selection = boxed(from, from, frameAt(from[0]))
	render()
}

function selectMove(cell: [number, number]) {
	if (!selecting || !selection) return
	if (selecting.kind === 'draw') {
		const box = boxed(selecting.from, clampCell(cell), selection.home)
		selection = selecting.adding ? joined(selecting.adding, box) : box
		return render()
	}
	const x = selecting.was[0] + cell[0] - selecting.from[0]
	const y = selecting.was[1] + cell[1] - selecting.from[1]
	if (x !== selection.x || y !== selection.y)
		moveSelection(x - selection.x, y - selection.y)
}

/**
 * The pointer, with the select tool: an open hand over what's selected, to
 * pick it up, and a closed one while it's moved.
 */
function selectCursor(cell: [number, number]) {
	canvas.style.cursor =
		selecting?.kind === 'move'
			? 'grabbing'
			: !selecting && inSelection(cell)
				? 'grab'
				: ''
}

function selectUp(e?: PointerEvent) {
	if (!selecting) return
	// A click, not a drag (and not adding to what's selected): nothing's selected.
	const click =
		selecting.kind === 'draw' &&
		!selecting.adding &&
		selection?.w === 1 &&
		selection.h === 1
	selecting = undefined
	if (click) letGo()
	else if (e) selectCursor(locate(e).cell)
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('pointerdown', (e) => {
	if (!sprite.width) return
	const { cell, on } = locate(e)
	if (!on) return
	const right = e.button === 2
	// The brush and the paint can paint with the second colour on a right-click.
	const withSecond =
		right && (tool === 'brush' || tool === 'blend' || tool === 'fill')
	if (e.altKey || tool === 'pick') return pick(cell, right && !e.altKey)
	if (right && !withSecond) return pick(cell)
	if (e.button === 0 && tool === 'select') return selectDown(e, cell)
	if ((e.button !== 0 && !withSecond) || !inside(...cell)) return
	// The frame it's on, to compare.
	chooseCompareFrame(frameAt(cell[0]))
	if (tool === 'recolour') {
		const cells = recolourCells(...cell)
		if (same(get(...cell), colour) || !cells.length) return
		remember()
		for (const [x, y] of cells) set(x, y, colour)
		return changed()
	}
	remember()
	if (tool === 'fill') {
		fill(...cell, withSecond ? second : colour)
		return changed()
	}
	const paint = tool === 'eraser' ? CLEAR : withSecond ? second : colour
	stroke = {
		last: cell,
		paint,
		blending:
			tool === 'blend'
				? { under: sprite.pixels.slice(), done: new Set() }
				: undefined,
	}
	strokeAt(...cell)
	canvas.setPointerCapture(e.pointerId)
	changed()
})
canvas.addEventListener('pointermove', (e) => {
	if (!sprite.width) return
	const { cell, on } = locate(e)
	ghosts = e.shiftKey
	hover = on ? cell : undefined
	const c = hover ? get(...hover) : undefined
	$('cursor').textContent = hover
		? `${hover[0]}, ${hover[1]} · ${c?.[3] ? hexOf(c) : 'clear'}`
		: ''
	if (tool === 'select') selectCursor(cell)
	if (selecting) selectMove(cell)
	else if (stroke && on) {
		for (const [x, y] of line(...stroke.last, ...cell)) strokeAt(x, y)
		stroke.last = cell
		changed()
	} else render()
})
const endStroke = (e: PointerEvent) => {
	selectUp(e)
	if (!stroke) return
	stroke = undefined
	// A stroke that changed nothing isn't one to undo.
	const before = undos.at(-1)
	if (
		before?.width === sprite.width &&
		before.pixels.every((v, i) => v === sprite.pixels[i])
	)
		undos.pop()
	changed()
}
canvas.addEventListener('pointerup', endStroke)
canvas.addEventListener('pointercancel', endStroke)
canvas.addEventListener('pointerleave', () => {
	hover = undefined
	$('cursor').textContent = ''
	render()
})

// --- The canvas, made bigger or smaller -------------------------------------------

/**
 * The Image panel: the canvas made bigger (with clear pixels round it) or
 * smaller (cut off), nothing in it stretched. Each frame's, on a strip, the
 * same in every one (the strip's as many frames across, each the new
 * size); or the whole image's, as one. `anchor`: where it grows from, or
 * shrinks to, across and down (0 the left or top, ½ the middle, 1 the
 * right or bottom): what's there stays put. The bottom middle to start
 * with, where a runner's feet are. Remembered in this browser.
 */
type CanvasTarget = 'frame' | 'image'
const ANCHOR_KEY = 'pixel-editor:anchor'
const ANCHORS = [0, 0.5, 1]
let anchor: [number, number] = [0.5, 1]
try {
	const kept = JSON.parse(localStorage.getItem(ANCHOR_KEY) ?? 'null')
	if (
		Array.isArray(kept) &&
		kept.length === 2 &&
		kept.every((n) => ANCHORS.includes(n))
	)
		anchor = [kept[0], kept[1]]
} catch {}

/** What's to change: each frame, on a strip (unless it's the whole image that's chosen), or the image. */
const canvasTarget = (): CanvasTarget =>
	frames > 1 &&
	document.querySelector<HTMLInputElement>('[name=canvas-target]:checked')
		?.value !== 'image'
		? 'frame'
		: 'image'
/** How big it is now: a frame, or the image. */
const sizeOf = (target: CanvasTarget): [number, number] => [
	target === 'frame' ? frameWidth() : sprite.width,
	sprite.height,
]
/** The size typed in, if it's one it can be. */
function wanted(): [number, number] | undefined {
	const read = (id: string) => Number($<HTMLInputElement>(id).value)
	const size = [read('canvas-width'), read('canvas-height')]
	return size.every((n) => Number.isInteger(n) && n >= 1 && n <= 4096)
		? [size[0], size[1]]
		: undefined
}

function showAnchor() {
	const names = [
		['top left', 'top', 'top right'],
		['left', 'middle', 'right'],
		['bottom left', 'bottom', 'bottom right'],
	]
	$('anchor').replaceChildren(
		...ANCHORS.flatMap((y, j) =>
			ANCHORS.map((x, i) => {
				const b = document.createElement('button')
				b.type = 'button'
				b.setAttribute('role', 'radio')
				b.setAttribute(
					'aria-checked',
					String(x === anchor[0] && y === anchor[1]),
				)
				b.title = `Grow from the ${names[j][i]}`
				b.addEventListener('click', () => {
					anchor = [x, y]
					try {
						localStorage.setItem(ANCHOR_KEY, JSON.stringify(anchor))
					} catch {}
					showAnchor()
					showCanvasNote()
				})
				return b
			}),
		),
	)
}

/** The panel, for the sprite as it is: its size, and the size to change it to, as it is. */
function showCanvasForm() {
	$<HTMLButtonElement>('canvas-open').disabled = !sprite.width
	$('canvas-target-box').hidden = frames < 2
	const size =
		frames > 1
			? `${sprite.width}×${sprite.height}: ${frames} frames, each ${frameWidth()}×${sprite.height}`
			: `${sprite.width}×${sprite.height}`
	$('image-size').textContent = size
	$('canvas-size-now').textContent = `Now ${size}`
	const [w, h] = sizeOf(canvasTarget())
	$<HTMLInputElement>('canvas-width').value = String(w)
	$<HTMLInputElement>('canvas-height').value = String(h)
	showCanvasNote()
}

/** Just what it'll do: how much is added or cut off, and where; or why it can't. */
function showCanvasNote() {
	const target = canvasTarget()
	const [w, h] = sizeOf(target)
	const want = wanted()
	const apply = $<HTMLButtonElement>('canvas-apply')
	const note = $('canvas-note')
	apply.disabled = true
	if (!want) {
		note.textContent = 'A width and height from 1 to 4096.'
		return
	}
	if (want[0] === w && want[1] === h) {
		note.textContent = ''
		return
	}
	if (target === 'image' && want[0] % frames) {
		note.textContent = `${frames} frames need a width they all fit across: ${Math.floor(want[0] / frames) * frames} or ${Math.ceil(want[0] / frames) * frames}.`
		return
	}
	apply.disabled = false
	const [dx, dy] = [want[0] - w, want[1] - h]
	const left = Math.round(dx * anchor[0])
	const top = Math.round(dy * anchor[1])
	const side = (n: number, where: string) =>
		n > 0 ? `${n} added ${where}` : n < 0 ? `${-n} cut off ${where}` : ''
	const changes = [
		side(left, 'on the left'),
		side(dx - left, 'on the right'),
		side(top, 'at the top'),
		side(dy - top, 'at the bottom'),
	].filter(Boolean)
	const each = target === 'frame' ? ' of each frame' : ''
	const becomes =
		target === 'frame'
			? ` The strip becomes ${want[0] * frames}×${want[1]}.`
			: ''
	note.textContent = `${changes.join(', ')}${each}, in pixels.${becomes} If the game's code says how big it is, change it there too.`
}

/** The canvas made the size typed in: each frame's, or the whole image's. */
function changeCanvas() {
	const want = wanted()
	const apply = $<HTMLButtonElement>('canvas-apply')
	if (!want || apply.disabled) return
	const target = canvasTarget()
	letGo()
	remember()
	// Each frame a cell, or the whole image one.
	const cells = target === 'frame' ? frames : 1
	const width = want[0] * (target === 'frame' ? frames : 1)
	const height = want[1]
	const was = sprite.width / cells
	const now = width / cells
	const dx = Math.round((now - was) * anchor[0])
	const dy = Math.round((height - sprite.height) * anchor[1])
	const out = new Uint8ClampedArray(width * height * 4)
	for (let n = 0; n < cells; n++)
		for (let y = 0; y < sprite.height; y++)
			for (let x = 0; x < was; x++) {
				const X = x + dx
				const Y = y + dy
				if (X < 0 || X >= now || Y < 0 || Y >= height) continue
				const from = (y * sprite.width + n * was + x) * 4
				out.set(
					sprite.pixels.subarray(from, from + 4),
					(Y * width + n * now + X) * 4,
				)
			}
	sprite.width = width
	sprite.height = height
	sprite.pixels = out
	hover = undefined
	framesChanged()
	changed()
	$<HTMLDialogElement>('canvas-dialog').close()
}

// --- The palettes ----------------------------------------------------------------

/** Rainbow order, the greys first, darkest to lightest within a hue. */
function order(hex: string) {
	const [r, g, b] = rgbaOf(hex).map((n) => n / 255)
	const max = Math.max(r, g, b)
	const min = Math.min(r, g, b)
	const light = (max + min) / 2
	const chroma = max - min
	if (chroma < 0.08) return light - 10
	let hue =
		max === r
			? ((g - b) / chroma) % 6
			: max === g
				? (b - r) / chroma + 2
				: (r - g) / chroma + 4
	if (hue < 0) hue += 6
	return Math.floor(hue * 4) + light
}

function swatches(box: HTMLElement, colours: { hex: string; title: string }[]) {
	box.replaceChildren(
		...colours.map(({ hex, title }) => {
			const b = document.createElement('button')
			b.type = 'button'
			b.className = 'swatch'
			b.dataset.hex = hex
			b.title = title
			b.style.background = hex
			b.classList.toggle('on', hex === hexOf(colour))
			b.classList.toggle('on2', hex === hexOf(second) && hex !== hexOf(colour))
			b.addEventListener('click', () => chooseColour(rgbaOf(hex)))
			b.addEventListener('contextmenu', (e) => {
				e.preventDefault()
				chooseSecond(rgbaOf(hex))
			})
			return b
		}),
	)
}

/** This sprite's own colours, the most used first. */
function paletteHere() {
	const counts = new Map<string, number>()
	for (let i = 0; i < sprite.pixels.length; i += 4) {
		if (!sprite.pixels[i + 3]) continue
		const hex = hexOf([...sprite.pixels.subarray(i, i + 4)] as Rgba)
		counts.set(hex, (counts.get(hex) ?? 0) + 1)
	}
	swatches(
		$('palette-here'),
		[...counts]
			.sort((a, b) => b[1] - a[1])
			.map(([hex, n]) => ({ hex, title: `${hex} · ${n} pixels` })),
	)
}

async function paletteAll() {
	const res = await fetch(`${API}/palette`)
	const { colours } = (await res.json()) as {
		colours: { hex: string; files: number }[]
	}
	const list = colours
		.map(({ hex, files }) => ({
			hex: hexOf(rgbaOf(hex)),
			title: `${hexOf(rgbaOf(hex))} · in ${files} sprite${files === 1 ? '' : 's'}`,
		}))
		.sort((a, b) => order(a.hex) - order(b.hex))
	$('palette-count').textContent = `· ${list.length}`
	swatches($('palette-all'), list)
}

// --- Opening and saving ----------------------------------------------------------

async function open() {
	if (!src) {
		$('empty').hidden = false
		canvas.hidden = true
		return
	}
	const res = await fetch(`${API}/read?src=${encodeURIComponent(src)}`)
	const data = await res.json()
	if (!res.ok) {
		$('file').textContent = data.error
		$('file').title = src
		return
	}
	sprite.file = data.file
	sprite.width = data.width
	sprite.height = data.height
	sprite.pixels = unbase64(data.data)
	saved = pictureNow()
	opened = saved
	$('compare').hidden = false
	$('frame-tools').hidden = !resize
	framesChanged()
	const name = data.file.split('/').slice(-2).join('/')
	document.title = `✎ ${name}`
	$('file').textContent = name
	$('file').title = data.file
	setRaceShirt(data.file)
	setUpDress(data.file)
	void showOthers(data.file)
	void loadApproval()
	// The whole of it, as big as fits, now the frame controls are in (or
	// not) over it.
	setZoom('fit')
	// Its most used colour to start with, and the next most used as the second.
	changed()
	const [top, next] = [
		...$('palette-here').querySelectorAll<HTMLElement>('.swatch'),
	].map((el) => rgbaOf(el.dataset.hex ?? ''))
	if (next) second = next
	if (top) chooseColour(top)
	else showColours()
}

async function save() {
	if (!sprite.width || !isDirty()) return
	const button = $<HTMLButtonElement>('save')
	button.disabled = true
	$('state').textContent = 'Saving…'
	// Its frames in the address, as they'll be: the dev server may reload
	// the page as soon as the picture's saved, a different size.
	const was = location.href
	if (resize) history.replaceState(null, '', addressFor(frames, playOrder))
	const res = await fetch(`${API}/save`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			src,
			width: sprite.width,
			height: sprite.height,
			data: base64(sprite.pixels),
			resize: !!resize,
			// Its frames (or the whole of it) made another size, in the Image panel.
			canvas:
				sprite.height !== saved.height ||
				frameWidth() !== saved.width / saved.frames,
		}),
	})
	const data = await res.json()
	if (!res.ok) {
		history.replaceState(null, '', was)
		$('state').textContent = `Not saved: ${data.error}`
		button.disabled = false
		return
	}
	saved = pictureNow()
	changed()
	$('state').textContent =
		data.warning ?? `✓ Saved ${new Date().toLocaleTimeString()}`
	void paletteAll()
}

// --- Approved ----------------------------------------------------------------------

/**
 * Whether it's approved: the same mark as the ✓ beside its Edit link in the
 * character explorer, kept by the dev server in `docs/sprites-done.json`
 * with what the picture was when it was marked. Saving here keeps it as it
 * was (the dev server marks it again, of what's saved); changed some other
 * way (`stale`), it shows it, to look at and tick again. It's what's saved
 * that's marked, so not while there's anything unsaved.
 */
const DONE_API = `${API}/done`
let approval: 'no' | 'yes' | 'stale' = 'no'

/** The tick by the file's name, the character explorer's (`../done.css`). */
function showApproval() {
	const tick = $<HTMLButtonElement>('approved')
	tick.hidden = !sprite.file
	tick.setAttribute('aria-pressed', String(approval !== 'no'))
	tick.classList.toggle('stale', approval === 'stale')
	const dirty = !!sprite.width && isDirty()
	tick.disabled = dirty
	tick.title = dirty
		? "Save first to approve it: it's what's saved that's approved"
		: approval === 'yes'
			? 'Approved: click to take it back'
			: approval === 'stale'
				? "Approved, and it's changed since: click to approve it as it is now"
				: 'Approve it, when it’s as wanted'
}

function approvalFrom(marks: Record<string, { stale: boolean }> | undefined) {
	const mark = marks?.[placeOf(sprite.file)]
	approval = !mark ? 'no' : mark.stale ? 'stale' : 'yes'
	showApproval()
}

async function loadApproval() {
	if (!sprite.file) return
	try {
		approvalFrom((await (await fetch(DONE_API)).json()).marks)
	} catch {}
}

/** Approved (again, if it's changed since), or not. */
$('approved').addEventListener('click', async () => {
	const tick = $<HTMLButtonElement>('approved')
	tick.disabled = true
	try {
		const res = await fetch(DONE_API, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ src, done: approval !== 'yes' }),
		})
		const reply = await res.json()
		if (!res.ok) throw new Error(reply.error ?? res.statusText)
		approvalFrom(reply.marks)
	} catch (error) {
		// Not marked: why not, on it, rather than nothing happening.
		showApproval()
		tick.classList.add('failed')
		tick.title = `Couldn't mark it: ${(error as Error).message}`
		setTimeout(() => tick.classList.remove('failed'), 600)
	}
})

// --- Controls ----------------------------------------------------------------------

for (const el of document.querySelectorAll<HTMLElement>('[data-icon]'))
	el.innerHTML = icon(el.dataset.icon as IconName)
/**
 * The tools as just their icons (named in their tooltips), or with their
 * names and keys too. Remembered in this browser.
 */
const LABELS_KEY = 'pixel-editor:tool-labels'
function showToolLabels(on: boolean) {
	document.querySelector('.tools')?.classList.toggle('labelled', on)
	const button = $('tool-labels')
	button.setAttribute('aria-pressed', String(on))
	button.title = on ? 'Just the icons' : "Show the tools' names and keys"
	try {
		localStorage.setItem(LABELS_KEY, on ? '1' : '0')
	} catch {}
}
try {
	showToolLabels(localStorage.getItem(LABELS_KEY) === '1')
} catch {}
$('tool-labels').addEventListener('click', () =>
	showToolLabels(
		!document.querySelector('.tools')?.classList.contains('labelled'),
	),
)
pinchZoom(stage)
// Wrapped, as many frames on a row as fit: more, or fewer, as the stage changes.
// Fitting, as big as fits, whatever's wrapped.
new ResizeObserver(() => {
	if ((fitting || (wrap && frames > 1)) && sprite.width) render()
}).observe(stage)
$<HTMLInputElement>('wrap').checked = wrap
$<HTMLInputElement>('wrap').addEventListener('change', (e) => {
	wrap = (e.target as HTMLInputElement).checked
	try {
		localStorage.setItem(WRAP_KEY, wrap ? '1' : '0')
	} catch {}
	render()
})
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-tool]'))
	b.addEventListener('click', () => chooseTool(b.dataset.tool as Tool))
$('undo').addEventListener('click', undo)
$('redo').addEventListener('click', redo)
$('save').addEventListener('click', () => void save())
$('add-frame').addEventListener('click', addFrame)
$('link-all').addEventListener('click', linkAll)
// A menu chosen from lets go of the keys, for the shortcuts.
document.addEventListener('change', (e) => {
	if (e.target instanceof HTMLSelectElement) e.target.blur()
})
$('remove-frame').addEventListener('click', removeFrame)
$('add-frame').title =
	resize === 'append'
		? "Add a frame at the end: a copy of the one you're on. The game plays it at the end of the rest's timeline till it's put where it goes in rest.ts"
		: "Add a frame after the one you're on (click in a frame to be on it): a copy of it"
$('remove-frame').title =
	resize === 'append'
		? 'Take out the last frame'
		: "Take out the frame you're on (click in a frame to be on it)"
$<HTMLSelectElement>('zoom').addEventListener('change', (e) => {
	const value = (e.target as HTMLSelectElement).value
	if (value === 'fit') setZoom('fit')
	else zoomTo(Number(value))
})
for (const r of backgroundRadios())
	r.addEventListener('change', () => chooseBackground(r.value))
$<HTMLInputElement>('grid').addEventListener('change', (e) => {
	settings.grid = (e.target as HTMLInputElement).checked
	render()
})
$('frame-prev').addEventListener('click', () => stepFrame(-1))
$('frame-next').addEventListener('click', () => stepFrame(1))
$('onion').addEventListener('click', () => setOnion({ on: !onion.on }))
$<HTMLInputElement>('onion-loop').addEventListener('change', (e) =>
	setOnion({ loop: (e.target as HTMLInputElement).checked }),
)
for (const side of ['before', 'after'] as const)
	for (const [which, by] of [
		['less', -1],
		['more', 1],
	] as const)
		$(`onion-${side}-${which}`).addEventListener('click', () =>
			setOnion({ on: true, [side]: onion[side] + by }),
		)
/**
 * Every panel (`data-panel`, its name) folds away to its heading, its
 * `.disclosure` button, for more room: remembered in this browser.
 */
for (const panel of document.querySelectorAll<HTMLElement>('[data-panel]')) {
	const key = `pixel-editor:panel:${panel.dataset.panel}`
	const button = panel.querySelector<HTMLButtonElement>('.disclosure')
	const fold = (folded: boolean) => {
		panel.classList.toggle('collapsed', folded)
		button?.setAttribute('aria-expanded', String(!folded))
		try {
			localStorage.setItem(key, folded ? '1' : '0')
		} catch {}
	}
	try {
		fold(localStorage.getItem(key) === '1')
	} catch {}
	button?.addEventListener('click', () =>
		fold(!panel.classList.contains('collapsed')),
	)
}
$('swap').addEventListener('click', swapColours)
$<HTMLSelectElement>('dress-as').addEventListener('change', (e) =>
	dressAs((e.target as HTMLSelectElement).value),
)
$<HTMLSelectElement>('other-pose').addEventListener('change', (e) => {
	besidePose = (e.target as HTMLSelectElement).value
	try {
		localStorage.setItem(OTHER_KEY, besidePose)
	} catch {}
	showBeside()
})
showAnchor()
for (const r of document.querySelectorAll<HTMLInputElement>(
	'[name=canvas-target]',
))
	r.addEventListener('change', showCanvasForm)
for (const id of ['canvas-width', 'canvas-height']) {
	$(id).addEventListener('input', showCanvasNote)
	$(id).addEventListener('keydown', (e) => {
		if (e.key !== 'Enter') return
		// Not the form's own submit, which is Cancel.
		e.preventDefault()
		changeCanvas()
	})
}
$('canvas-apply').addEventListener('click', changeCanvas)
/** The canvas size, in a dialog over everything: as it is, to start with. */
$('canvas-open').addEventListener('click', () => {
	letGo()
	showCanvasForm()
	$<HTMLDialogElement>('canvas-dialog').showModal()
	$<HTMLInputElement>('canvas-width').select()
})
$<HTMLInputElement>('mirror').addEventListener('change', (e) => {
	settings.mirror = (e.target as HTMLInputElement).checked
	previews()
	drawOthers(true)
})
$<HTMLInputElement>('custom').addEventListener('input', (e) => {
	chooseColour(rgbaOf((e.target as HTMLInputElement).value))
})
$<HTMLInputElement>('custom2').addEventListener('input', (e) => {
	chooseSecond(rgbaOf((e.target as HTMLInputElement).value))
})
for (const r of document.querySelectorAll<HTMLInputElement>(
	'[name=compare-mode]',
))
	r.addEventListener('change', () => {
		compare.mode = r.value as 'single' | 'animation'
		showCompareMode()
	})
$<HTMLSelectElement>('compare-frame').addEventListener('change', (e) => {
	chooseCompareFrame(Number((e.target as HTMLSelectElement).value))
})
$<HTMLSelectElement>('compare-speed').addEventListener('change', (e) => {
	compare.speed = Number((e.target as HTMLSelectElement).value)
})
$<HTMLSelectElement>('compare-against').addEventListener('change', (e) => {
	compare.against = (e.target as HTMLSelectElement).value as 'opened' | 'saved'
	dirtySinceDrawn = true
	compareChanged()
})
$<HTMLSelectElement>('compare-scale').addEventListener('change', (e) => {
	compare.scale = Number((e.target as HTMLSelectElement).value)
	dirtySinceDrawn = true
	drawOthers(true)
	drawCompare(
		compare.mode === 'single' ? compare.frame : Math.max(0, lastDrawn),
	)
})
$<HTMLInputElement>('midnattsloppet').addEventListener('change', (e) => {
	raceShirt.on = (e.target as HTMLInputElement).checked
	drawOthers(true)
	try {
		localStorage.setItem(RACE_KEY, raceShirt.on ? '1' : '0')
	} catch {}
	dirtySinceDrawn = true
	changed()
})
$<HTMLAnchorElement>('characters').href =
	`${import.meta.env.BASE_URL}dev/characters`
/**
 * Back to the character explorer: as it was when Edit was clicked, at whoever
 * it was (`back`, from its Edit link), or its top.
 */
const explorer = `${import.meta.env.BASE_URL}dev/characters`
const back = params.get('back')
$<HTMLAnchorElement>('back').href = back?.startsWith(explorer) ? back : explorer

const KEYS: Record<string, Tool> = {
	b: 'brush',
	m: 'blend',
	e: 'eraser',
	g: 'fill',
	i: 'pick',
	s: 'select',
	r: 'recolour',
}
window.addEventListener('keydown', (e) => {
	// None of the shortcuts behind a dialog.
	if (document.querySelector('dialog[open]')) return
	const target = e.target
	// Not while typing; a switch or tick box clicked last doesn't count.
	if (
		target instanceof Element &&
		target.matches(
			'input:not([type=radio], [type=checkbox], [type=color]), select, textarea',
		)
	)
		return
	const cmd = e.metaKey || e.ctrlKey
	const key = e.key.toLowerCase()
	if (cmd && !e.shiftKey && !e.altKey && (key === 'c' || key === 'x')) {
		if (!selection) return
		e.preventDefault()
		return key === 'c' ? void copy() : cut()
	}
	if (cmd && !e.shiftKey && !e.altKey && key === 'v') {
		e.preventDefault()
		return paste()
	}
	if (cmd && key === 'z') {
		e.preventDefault()
		return e.shiftKey ? redo() : undo()
	}
	if (cmd && key === 'y') {
		e.preventDefault()
		return redo()
	}
	if (cmd && key === 's') {
		e.preventDefault()
		return void save()
	}
	if (!cmd && !e.altKey && key === 'x') return swapColours()
	// The first colour's opacity, a tenth at a time.
	if (!cmd && !e.altKey && (key === '[' || key === ']'))
		return setOpacity(
			Math.round(opacityOf(colour) / 10) * 10 + (key === '[' ? -10 : 10),
		)
	if (!cmd && !e.altKey && key === 'o' && frames > 1)
		return setOnion({ on: !onion.on })
	if (!cmd && !e.altKey && (key === ',' || key === '.'))
		return stepFrame(key === ',' ? -1 : 1)
	if (!cmd && !e.altKey && (key === '=' || key === '+')) return zoomBy(1)
	if (!cmd && !e.altKey && key === '-') return zoomBy(-1)
	if (!cmd && !e.altKey && key === 'k') {
		const all = BACKGROUNDS
		return chooseBackground(all[(all.indexOf(background) + 1) % all.length])
	}
	// What's selected: nudged a cell with the arrows, rubbed out, or let go of.
	const nudge: Record<string, [number, number]> = {
		arrowleft: [-1, 0],
		arrowright: [1, 0],
		arrowup: [0, -1],
		arrowdown: [0, 1],
	}
	if (selection && !cmd && nudge[key]) {
		e.preventDefault()
		return moveSelection(...nudge[key])
	}
	if (selection && (key === 'delete' || key === 'backspace')) {
		e.preventDefault()
		clearSelection()
		return letGo()
	}
	if (key === 'escape') return letGo()
	if (!cmd && !e.altKey && key === 'a' && frames > 1) return linkAll()
	// 1 to 9, and 0 for the tenth: a frame edited with the others, or not.
	if (!cmd && !e.altKey && /^[0-9]$/.test(key)) {
		const n = (Number(key) + 9) % 10
		if (n < frames && frames > 1) return toggleLinked(n)
	}
	if (!cmd && !e.altKey && KEYS[key]) chooseTool(KEYS[key])
})
for (const type of ['keydown', 'keyup'] as const)
	window.addEventListener(type, (e) => showGhosts(e.shiftKey))
window.addEventListener('blur', () => showGhosts(false))
window.addEventListener('beforeunload', (e) => {
	if (isDirty()) e.preventDefault()
})

chooseBackground(remembered() ?? 'checker')
chooseTool('brush')
$<HTMLInputElement>('opacity').addEventListener('input', (e) =>
	setOpacity(Number((e.target as HTMLInputElement).value)),
)
// Let go of, the slider's not left with the keys: they're the shortcuts.
$<HTMLInputElement>('opacity').addEventListener('change', (e) =>
	(e.target as HTMLInputElement).blur(),
)
// Typed: kept as it's typed, if it's a number; tidied, and let go of, on Enter or away.
const typedOpacity = $<HTMLInputElement>('opacity-value')
typedOpacity.addEventListener('input', () => {
	const n = Number.parseFloat(typedOpacity.value)
	if (Number.isFinite(n)) setOpacity(n)
})
typedOpacity.addEventListener('change', () => {
	typedOpacity.value = String(opacityOf(colour))
})
typedOpacity.addEventListener('keydown', (e) => {
	if (e.key === 'Enter' || e.key === 'Escape') typedOpacity.blur()
})
typedOpacity.addEventListener('blur', () => {
	typedOpacity.value = String(opacityOf(colour))
})
setZoom(settings.zoom)
showColours()
showOnion()
showCompareMode()
requestAnimationFrame(play)
void open()
void paletteAll()
