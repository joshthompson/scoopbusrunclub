import { midnattsloppet } from '../../courses/midnattsloppet'
import { RUNNER_SCALE } from '../../game/constants'
import { BONUS_RUNNERS } from '../../runners/bonus'
import { MEMBERS, type Playable } from '../../runners/playable'
import { shirtSwap } from '../../runners/raceShirts'
import { ADDED_REST_BEATS } from '../../runners/resting'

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
type Tool = 'brush' | 'eraser' | 'fill' | 'pick' | 'select' | 'recolour'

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
/** What it was when it was opened or last saved, to know if it's changed. */
let savedPixels: Uint8ClampedArray = new Uint8ClampedArray()
let savedWidth = 0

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
interface Snapshot {
	pixels: Uint8ClampedArray
	width: number
	frames: number
	playOrder: number[]
}
const snapshot = (): Snapshot => ({
	pixels: sprite.pixels.slice(),
	width: sprite.width,
	frames,
	playOrder: [...playOrder],
})
function restore(to: Snapshot) {
	const reframed = to.frames !== frames
	sprite.pixels = to.pixels
	sprite.width = to.width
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

// --- Midnattsloppet ----------------------------------------------------------------

/**
 * Whose sprite it is: `who`, from the character explorer's Edit link, or,
 * opened some other way, whoever's sprite has this picture in it.
 */
function runnerOf(file: string): Playable | undefined {
	const everyone = [...MEMBERS, ...BONUS_RUNNERS]
	const who = params.get('who')
	if (who) return everyone.find((r) => r.id === who)
	/** A picture's place: which app's assets, and where in them. */
	const place = (path: string) =>
		`${path.includes('apps/web/') ? 'web' : 'game'}:${path.split('/src/assets/').pop()}`
	const want = place(file)
	const urls = (value: unknown): string[] =>
		typeof value === 'string'
			? [value]
			: value && typeof value === 'object'
				? Object.values(value).flatMap(urls)
				: []
	return everyone.find((r) =>
		urls(r.sprite).some(
			(url) => place(decodeURIComponent(url.split(/[?#]/)[0])) === want,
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
function setRaceShirt(file: string) {
	const box = $<HTMLInputElement>('midnattsloppet')
	const runner = runnerOf(file)
	const colour = midnattsloppet.raceShirt
	raceShirt.swap = runner && colour ? shirtSwap(runner, colour) : undefined
	box.disabled = !raceShirt.swap
	$('midnattsloppet-box').title = raceShirt.swap
		? `${runner?.name} in Midnattsloppet's blue T-shirt, in the previews and old and new`
		: runner
			? `${runner.name} has no T-shirt of their own to swap`
			: "Not one of the runners' pictures"
	// As the character explorer had it, if from there; or as last time.
	let on = params.get('midnattsloppet')
	if (on === null)
		try {
			on = localStorage.getItem(RACE_KEY)
		} catch {}
	box.checked = on === '1' && !box.disabled
	raceShirt.on = box.checked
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

/** Pixels onto a canvas at 1×, to be scaled up onto others. */
function paint(
	target: HTMLCanvasElement,
	pixels: Uint8ClampedArray,
	race = false,
	width = sprite.width,
) {
	target.width = width
	target.height = sprite.height
	if (!pixels.length) return
	const image = new ImageData(
		new Uint8ClampedArray(pixels),
		width,
		sprite.height,
	)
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
}

function render() {
	const z = settings.zoom
	const w = sprite.width * z
	const h = sprite.height * z
	if (canvas.width !== w || canvas.height !== h) {
		canvas.width = w
		canvas.height = h
	}
	ctx.imageSmoothingEnabled = false
	ctx.clearRect(0, 0, w, h)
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
	// Between frames, on a strip.
	if (frames > 1) {
		ctx.fillStyle = 'rgba(224, 40, 120, 0.8)'
		const cell = sprite.width / frames
		for (let n = 1; n < frames; n++)
			ctx.fillRect(Math.round(n * cell * z) - 1, 0, 2, h)
	}
	// The frames edited together, with a bar across the top and bottom (not
	// a tint, which would change how their colours look); and the frame
	// you're on, the one to add one after or take out, or paste into.
	if (frames > 1) {
		const cell = sprite.width / frames
		if (together()) {
			ctx.fillStyle = 'rgba(224, 40, 120, 0.9)'
			for (const n of linked) {
				ctx.fillRect(n * cell * z, 0, cell * z, 3)
				ctx.fillRect(n * cell * z, h - 3, cell * z, 3)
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
		(tool === 'brush' || tool === 'eraser')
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
			if (tool === 'brush') {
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
	previews()
	if (compare.mode === 'single') drawCompare(compare.frame)
}

function previews() {
	const draw = (id: string, scale: number) => {
		const c = $<HTMLCanvasElement>(id)
		c.width = sprite.width * scale
		c.height = sprite.height * scale
		const g = c.getContext('2d')
		if (!g) return
		g.imageSmoothingEnabled = false
		g.save()
		if (settings.mirror) {
			g.translate(c.width, 0)
			g.scale(-1, 1)
		}
		g.drawImage(shownPlain, 0, 0, c.width, c.height)
		g.restore()
	}
	draw('preview-1', 1)
	draw('preview-game', RUNNER_SCALE)
}

// --- Old and new, side by side --------------------------------------------------

/** What it was when it was opened: the old, unless it's to be as last saved. */
let openedPixels: Uint8ClampedArray = new Uint8ClampedArray()
let openedWidth = 0
const oldPlain = document.createElement('canvas')
const compare = {
	mode: (frames > 1 ? 'animation' : 'single') as 'single' | 'animation',
	frame: 0,
	against: 'opened' as 'opened' | 'saved',
	scale: 6,
	speed: 1,
}
const oldPicture = () =>
	compare.against === 'opened'
		? { pixels: openedPixels, width: openedWidth }
		: { pixels: savedPixels, width: savedWidth }
const frameWidth = () => sprite.width / frames

/** Frame `n`, old and new, mirrored if they're to face right. */
function drawCompare(n: number) {
	const w = frameWidth()
	for (const [id, from] of [
		['compare-old', oldPlain],
		['compare-new', shownPlain],
	] as const) {
		const c = $<HTMLCanvasElement>(id)
		const cw = Math.round(w * compare.scale)
		const ch = sprite.height * compare.scale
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
		g.drawImage(from, n * w, 0, w, sprite.height, 0, 0, cw, ch)
		g.restore()
	}
}

/** The old made again, and how many pixels the new has changed from it. */
function compareChanged() {
	const { pixels: old, width } = oldPicture()
	paint(oldPlain, old, true, width)
	if (width !== sprite.width) {
		$('compare-changed').textContent =
			`${frames} frames, was ${Math.round(width / frameWidth())}`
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
	$('compare-frame-box').hidden = compare.mode !== 'single' || frames < 2
	$('compare-speed-box').hidden = compare.mode !== 'animation'
	drawCompare(compare.frame)
}

function chooseCompareFrame(n: number) {
	compare.frame = n
	$<HTMLSelectElement>('compare-frame').value = String(n)
	if (compare.mode === 'single') drawCompare(n)
	showFrameButtons()
	if (resize) render()
}

/** The buttons to add and take out frames, saying which: the frame you're on (clicked in), or the last. */
function showFrameButtons() {
	const on = compare.frame + 1
	$('add-frame').textContent =
		resize === 'append' ? `＋ Add copy of ${on}` : `＋ Add after ${on}`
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
		[...Array(frames).keys()].map((n) => new Option(String(n + 1), String(n)))
	$<HTMLSelectElement>('compare-frame').replaceChildren(...options())
	compare.frame = Math.min(compare.frame, frames - 1)
	$<HTMLSelectElement>('compare-frame').value = String(compare.frame)
	$<HTMLInputElement>('compare-mode-animation').disabled = frames < 2
	if (frames < 2 && compare.mode === 'animation') compare.mode = 'single'
	showCompareMode()
	$<HTMLButtonElement>('remove-frame').disabled = frames < 2
	showFrameButtons()
	$('edit-frames').hidden = frames < 2
	linked = new Set([...linked].filter((n) => n < frames))
	showLinked()
	$('size').textContent =
		`${sprite.width}×${sprite.height}${frames > 1 || resize ? `, ${frames} frame${frames === 1 ? '' : 's'}` : ''}`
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
	requestAnimationFrame(play)
}
let dirtySinceDrawn = false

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
}

const isDirty = () =>
	sprite.width !== savedWidth ||
	sprite.pixels.length !== savedPixels.length ||
	sprite.pixels.some((v, i) => v !== savedPixels[i])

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

function chooseColour(c: Rgba) {
	colour = c
	const hex = hexOf(c)
	$('swatch').style.background = hex
	$('hex').textContent = hex
	$<HTMLInputElement>('custom').value = hex.slice(0, 7)
	for (const el of document.querySelectorAll<HTMLElement>('.palette .swatch'))
		el.classList.toggle('on', el.dataset.hex === hex)
	if (tool === 'eraser' || tool === 'pick') chooseTool('brush')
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

const cellOf = (e: PointerEvent): [number, number] => {
	const r = canvas.getBoundingClientRect()
	return [
		Math.floor(((e.clientX - r.left) / r.width) * sprite.width),
		Math.floor(((e.clientY - r.top) / r.height) * sprite.height),
	]
}

let stroke: { last: [number, number]; paint: Rgba } | undefined
let hover: [number, number] | undefined
/** Whether Shift's held, for the brush's and eraser's ghosts in the other frames. */
let ghosts = false
function showGhosts(on: boolean) {
	if (on === ghosts) return
	ghosts = on
	if (tool === 'brush' || tool === 'eraser') render()
}

function pick([x, y]: [number, number]) {
	if (!inside(x, y)) return
	const c = get(x, y)
	if (c[3] === 0) chooseTool('eraser')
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
		return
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

function selectUp() {
	if (!selecting) return
	// A click, not a drag (and not adding to what's selected): nothing's selected.
	const click =
		selecting.kind === 'draw' &&
		!selecting.adding &&
		selection?.w === 1 &&
		selection.h === 1
	selecting = undefined
	if (click) letGo()
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('pointerdown', (e) => {
	if (!sprite.width) return
	const cell = cellOf(e)
	if (e.button === 2 || e.altKey || tool === 'pick') return pick(cell)
	if (e.button === 0 && tool === 'select') return selectDown(e, cell)
	if (e.button !== 0 || !inside(...cell)) return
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
		fill(...cell, colour)
		return changed()
	}
	const paint = tool === 'eraser' ? CLEAR : colour
	paintAt(...cell, paint)
	stroke = { last: cell, paint }
	canvas.setPointerCapture(e.pointerId)
	changed()
})
canvas.addEventListener('pointermove', (e) => {
	if (!sprite.width) return
	const cell = cellOf(e)
	ghosts = e.shiftKey
	hover = inside(...cell) ? cell : undefined
	const c = hover ? get(...hover) : undefined
	$('cursor').textContent = hover
		? `${hover[0]}, ${hover[1]} · ${c?.[3] ? hexOf(c) : 'clear'}`
		: ''
	if (tool === 'select')
		canvas.style.cursor =
			selecting?.kind === 'move' || (!selecting && inSelection(cell))
				? 'move'
				: ''
	if (selecting) selectMove(cell)
	else if (stroke) {
		for (const [x, y] of line(...stroke.last, ...cell))
			paintAt(x, y, stroke.paint)
		stroke.last = cell
		changed()
	} else render()
})
const endStroke = () => {
	selectUp()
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
			b.addEventListener('click', () => chooseColour(rgbaOf(hex)))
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
		return
	}
	sprite.file = data.file
	sprite.width = data.width
	sprite.height = data.height
	sprite.pixels = unbase64(data.data)
	savedPixels = sprite.pixels.slice()
	savedWidth = sprite.width
	openedPixels = sprite.pixels.slice()
	openedWidth = sprite.width
	$('compare').hidden = false
	$('frame-tools').hidden = !resize
	framesChanged()
	document.title = `✎ ${data.file.split('/').slice(-2).join('/')}`
	$('file').textContent = data.file
	setRaceShirt(data.file)
	// As big as fits.
	const room = $('canvas').parentElement as HTMLElement
	const fit = Math.floor(
		Math.min(
			(room.clientWidth - 32) / sprite.width,
			(window.innerHeight - 140) / sprite.height,
		),
	)
	const zooms = [...$<HTMLSelectElement>('zoom').options].map((o) =>
		Number(o.value),
	)
	settings.zoom = zooms.filter((z) => z <= fit).at(-1) ?? zooms[0]
	$<HTMLSelectElement>('zoom').value = String(settings.zoom)
	// Its most used colour to start with.
	const first = $('palette-here')
	changed()
	const top = first.querySelector<HTMLElement>('.swatch')?.dataset.hex
	if (top) chooseColour(rgbaOf(top))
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
		}),
	})
	const data = await res.json()
	if (!res.ok) {
		history.replaceState(null, '', was)
		$('state').textContent = `Not saved: ${data.error}`
		button.disabled = false
		return
	}
	savedPixels = sprite.pixels.slice()
	savedWidth = sprite.width
	changed()
	$('state').textContent = `✓ Saved ${new Date().toLocaleTimeString()}`
	void paletteAll()
}

// --- Controls ----------------------------------------------------------------------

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
	settings.zoom = Number((e.target as HTMLSelectElement).value)
	render()
})
for (const r of backgroundRadios())
	r.addEventListener('change', () => chooseBackground(r.value))
$<HTMLInputElement>('grid').addEventListener('change', (e) => {
	settings.grid = (e.target as HTMLInputElement).checked
	render()
})
$<HTMLInputElement>('mirror').addEventListener('change', (e) => {
	settings.mirror = (e.target as HTMLInputElement).checked
	previews()
	dirtySinceDrawn = true
	drawCompare(compare.frame)
})
$<HTMLInputElement>('custom').addEventListener('input', (e) => {
	chooseColour(rgbaOf((e.target as HTMLInputElement).value))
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
	drawCompare(
		compare.mode === 'single' ? compare.frame : Math.max(0, lastDrawn),
	)
})
$<HTMLInputElement>('midnattsloppet').addEventListener('change', (e) => {
	raceShirt.on = (e.target as HTMLInputElement).checked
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
	e: 'eraser',
	g: 'fill',
	i: 'pick',
	s: 'select',
	r: 'recolour',
}
window.addEventListener('keydown', (e) => {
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

$('preview-game-label').textContent = `${RUNNER_SCALE}×, as in the game`
chooseBackground(remembered() ?? 'checker')
chooseTool('brush')
showCompareMode()
requestAnimationFrame(play)
void open()
void paletteAll()
