import { midnattsloppet } from '../../courses/midnattsloppet'
import { RUNNER_SCALE } from '../../game/constants'
import { TEAM_COLOURS, TEAM_NAMES } from '../../game/teams'
import { BONUS_RUNNERS } from '../../runners/bonus'
import { customRunners } from '../../runners/customRunners'
import { guests, loadGuests } from '../../runners/guests'
import {
	CLUB,
	MEMBERS,
	type Playable,
	customPlayable,
} from '../../runners/playable'
import { dressed, shirtSwapper } from '../../runners/raceShirts'
import { REST_BEAT_MS } from '../../runners/rest'
import {
	type Pose,
	type Region,
	alongStrip,
	load,
	parse,
	posesOf,
	regionOf,
} from './poses'

/**
 * The character explorer (/run/dev/characters): everyone there is to run as,
 * each pose they've got, animated as the game plays it and laid out as a
 * sprite sheet, frame by frame; and a line-up of everyone in one pose, side
 * by side, to compare them. Read straight from the game's own runners, so
 * it's always what the game has.
 */

const isAnimated = (pose: Pose) => pose.frames.length > 1

/** Each picture recoloured into a T-shirt, by its colour, runner and URL: made once. */
const swapped = new Map<string, Promise<string>>()

/**
 * Everything `runner` can be drawn as, as it's to be shown: as they are, or
 * in Midnattsloppet's T-shirt (`settings.shirt`), as the game dresses them
 * for it (see `runners/raceShirts.ts`): drawn again from their look, or
 * their own T-shirt's colours swapped for it, every pose, not only the ones
 * they race in. Anyone not in a T-shirt (Link, the bonus runners in costume)
 * is as they are.
 */
async function shownPoses(runner: Playable): Promise<Pose[]> {
	const colour = settings.shirt
	const own = posesOf(runner)
	if (!colour) return own
	const swap = shirtSwapper(runner, colour)
	if (!swap) {
		const redrawn = dressed(runner, colour)
		if (redrawn === runner) return own
		return posesOf(redrawn).map((pose) => ({
			...pose,
			files: own.find((o) => o.name === pose.name)?.frames,
		}))
	}
	return Promise.all(
		own.map(async (pose) => ({
			...pose,
			files: pose.frames,
			frames: await Promise.all(
				pose.frames.map(async (frame) => {
					const [src, crop] = frame.split('#')
					if (src.startsWith('data:')) return frame
					const id = `${colour} ${runner.id} ${src}`
					let made = swapped.get(id)
					if (!made) {
						made = swap(src)
						swapped.set(id, made)
					}
					const url = await made
					return crop ? `${url}#${crop}` : url
				}),
			),
		})),
	)
}

/**
 * Links to a pose's pictures in the pixel editor (/run/dev/pixels): one for
 * each picture its frames are from, and for a strip, how many frames it is,
 * and how it plays: which frame when (`steps`, by where each is along the
 * strip), a step every `ms`. None for anyone drawn from a look: they've no
 * file.
 */
/**
 * The custom runner templates (the website's, in its placeholder colours):
 * what each pose of someone drawn from a look is made from, and how many
 * frames are across it. Their stand pose makes their dance, rest and ski
 * poses too.
 */
const TEMPLATES = 'apps/web/src/assets/runners/custom'
const TEMPLATE_OF: Record<string, [string, number]> = {
	run: ['run.png', 6],
	sit: ['sit.png', 1],
	face: ['head.png', 1],
	stand: ['stand.png', 2],
	dance: ['stand.png', 2],
	rest: ['stand.png', 2],
	ski: ['stand.png', 2],
	'ski tuck': ['stand.png', 2],
	snowboard: ['stand.png', 2],
}

/** For someone drawn from a look: the template the pose is made from, to edit, seen on them. */
function templateLink(pose: Pose, anchor: string, who: string) {
	const template = TEMPLATE_OF[pose.name]
	if (!template) return ''
	const [file, frames] = template
	const query = new URLSearchParams({
		src: `${TEMPLATES}/${file}`,
		who,
		frames: String(frames),
		ms: String(pose.name === 'run' ? pose.stepMs : 1000),
	})
	return `<a class="edit" href="${import.meta.env.BASE_URL}dev/pixels?${query}" data-anchor="${anchor}" title="Edit the custom runner template it's made from, ${file}, previewed on them">✎ Template</a>${doneButton(`${TEMPLATES}/${file}`)}`
}

function editLinks(pose: Pose, anchor: string, who: string, look = false) {
	if (look) return templateLink(pose, anchor, who)
	const own = pose.files ?? pose.frames
	const files = [
		...new Map(own.map((f) => [parse(f).src, parse(f)])).values(),
	].filter((f) => !f.src.startsWith('data:'))
	return files
		.map((f, i) => {
			const query = new URLSearchParams({ src: f.src, who })
			const count = f.crop ? Math.round(f.crop.w / pose.width) : 1
			if (count > 1 || (pose.resize && files.length === 1)) {
				query.set('frames', String(count))
				query.set('ms', String(pose.stepMs))
				if (pose.resize && files.length === 1) query.set('resize', pose.resize)
				// Only a strip with every frame in it plays as the game plays it.
				if (files.length === 1)
					query.set(
						'steps',
						pose.steps
							.map((n) => {
								const crop = parse(own[n]).crop
								return crop
									? Math.round(alongStrip(crop.x, crop.w) / pose.width)
									: n
							})
							.join(','),
					)
			}
			const label = files.length > 1 ? `✎ ${i + 1}` : '✎ Edit'
			return `<a class="edit" href="${import.meta.env.BASE_URL}dev/pixels?${query}" data-anchor="${anchor}">${label}</a>${doneButton(f.src)}`
		})
		.join(' ')
}

// --- Done: pictures marked as finished --------------------------------------------

/**
 * Each picture can be marked done, when it's as wanted: a tick beside its
 * Edit link, the same on every runner it's in (a strip shared, a
 * template). Kept by the dev server in `docs/sprites-done.json`, so it
 * lasts and can be committed. One changed since it was marked shows it
 * (`stale`), to look at again.
 */
const DONE_API = `${import.meta.env.BASE_URL}dev/pixels/api/done`
let marks: Record<string, { stale: boolean }> = {}
/** A picture's place: which app's assets, and where in them, however it's addressed. */
const placeOf = (src: string) => {
	const at = decodeURIComponent(src.split(/[?#]/)[0])
	return `${at.includes('apps/web/') ? 'web' : 'game'}:${at.split('/src/assets/').pop()}`
}

/** The tick for a picture (`src`, its URL or its path from the repo's root). */
function doneButton(src: string) {
	const place = placeOf(src)
	const mark = marks[place]
	return `<button type="button" class="done${mark?.stale ? ' stale' : ''}" data-src="${src}" data-place="${place}" aria-pressed="${!!mark}" title="${mark ? (mark.stale ? 'Changed since it was marked done: click to mark it again' : 'Done: click to unmark it') : `Mark ${place.split(':').pop()} done`}">✓</button>`
}

/** Every tick as its picture's marked; and how many are, over everything. */
function showMarks() {
	for (const b of document.querySelectorAll<HTMLButtonElement>('button.done')) {
		const mark = marks[b.dataset.place ?? '']
		const name = (b.dataset.place ?? '').split(':').pop()
		b.setAttribute('aria-pressed', String(!!mark))
		b.classList.toggle('stale', !!mark?.stale)
		b.title = !mark
			? `Mark ${name} done`
			: mark.stale
				? `${name} was marked done, and it's changed since: click to mark it done again`
				: `${name} is done: click to unmark it`
	}
	// Every picture with a tick, each once (a shared one's on several runners).
	const places = new Set(
		[...document.querySelectorAll<HTMLButtonElement>('button.done')].map(
			(b) => b.dataset.place ?? '',
		),
	)
	// Everyone whose every picture's done: ticked in the list down the side.
	for (const section of document.querySelectorAll<HTMLElement>(
		'section.runner',
	)) {
		const ticks = [
			...section.querySelectorAll<HTMLButtonElement>('button.done'),
		]
		const all =
			ticks.length > 0 &&
			ticks.every((b) => {
				const mark = marks[b.dataset.place ?? '']
				return mark && !mark.stale
			})
		const link = document.querySelector<HTMLAnchorElement>(
			`#index a[href="#${section.id}"]`,
		)
		link?.classList.toggle('all-done', all)
		if (link) link.title = all ? 'Every picture marked done' : ''
	}
	const checked = [...places].filter((p) => marks[p] && !marks[p].stale)
	const stale = [...places].filter((p) => marks[p]?.stale).length
	const box = $('done-count')
	box.textContent = `${checked.length} of ${places.size} Sprites Checked`
	box.title = stale
		? `${stale} more marked, and changed since: their ticks are amber`
		: 'Sprites marked done, with the ticks beside their Edit links'
}

async function loadMarks() {
	try {
		marks = (await (await fetch(DONE_API)).json()).marks ?? {}
	} catch {}
	showMarks()
}

/** A tick clicked: marked done (again, if it's changed since), or unmarked. */
document.addEventListener('click', async (e) => {
	const b = (e.target as Element).closest<HTMLButtonElement>('button.done')
	if (!b) return
	e.preventDefault()
	const mark = marks[b.dataset.place ?? '']
	const done = !mark || mark.stale
	b.disabled = true
	let failed: string | undefined
	try {
		const res = await fetch(DONE_API, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ src: b.dataset.src, done }),
		})
		const reply = await res.json()
		if (res.ok) marks = reply.marks ?? marks
		else failed = reply.error ?? res.statusText
	} catch (error) {
		failed = String(error)
	}
	b.disabled = false
	showMarks()
	// Not marked: why not, on it, rather than nothing happening.
	if (failed) {
		b.classList.add('failed')
		b.title = `Couldn't mark it: ${failed}`
		setTimeout(() => b.classList.remove('failed'), 600)
	}
})

// --- Settings ------------------------------------------------------------------

const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T
const settings = {
	zoom: 3,
	speed: 1,
	playing: true,
	/** Facing right, as the game draws them; the art itself faces left. */
	mirror: true,
	/** Everyone in this colour: a race's T-shirt (Midnattsloppet's), or a team's. */
	shirt: undefined as string | undefined,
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
	// In order, however soon each is drawn.
	const cells = await Promise.all(
		pose.frames.map(async (frame, i) => {
			const cell = document.createElement('figure')
			const canvas = await poseCanvas({ ...pose, frames: [frame], steps: [0] })
			const n = document.createElement('figcaption')
			n.textContent = String(i)
			cell.append(canvas, n)
			return cell
		}),
	)
	wrap.append(...cells)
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
			const pose = (await shownPoses(runner)).find((p) => p.name === which)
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

/** One runner: who they are, their animations (each with its frames), and their still poses. */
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
	const poses = await shownPoses(runner)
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
	const look = !!runner.look
	const actions = (pose: Pose) => {
		const box = document.createElement('div')
		box.className = 'actions'
		box.innerHTML = editLinks(pose, anchorOf(runner), runner.id, look)
		return box
	}
	const title = (pose: Pose) => {
		const head = document.createElement('div')
		head.className = 'card-title'
		head.innerHTML = `<b>${pose.name}</b> <span>${pose.about}</span>`
		return head
	}
	// Each animation a card: it playing, beside its frames one by one, numbered.
	const animated = row('Animations')
	animated.className = 'cards'
	for (const pose of poses.filter(isAnimated)) {
		const card = document.createElement('figure')
		card.className = 'card anim'
		const head = document.createElement('figcaption')
		head.append(title(pose), actions(pose))
		const body = document.createElement('div')
		body.className = 'card-body'
		const playing = document.createElement('div')
		playing.className = 'art playing'
		playing.title = 'As the game plays it'
		playing.append(await poseCanvas(pose, offsetOf(runner.id)))
		const frames = document.createElement('div')
		frames.className = 'frames'
		const src = parse((pose.files ?? pose.frames)[0]).src
		const file = document.createElement('div')
		file.className = 'file'
		file.innerHTML = src.startsWith('data:')
			? 'drawn from their look'
			: `<a href="${src}" target="_blank">${decodeURIComponent(src.split('/').pop() ?? src)}</a>`
		frames.append(await sheet(pose), file)
		body.append(playing, frames)
		card.append(head, body)
		animated.append(card)
	}
	// Each still pose a card the same size, all stood on the same line.
	const singles = row('Poses')
	singles.className = 'cards grid'
	for (const pose of poses.filter((p) => !isAnimated(p))) {
		const card = document.createElement('figure')
		card.className = 'card'
		const art = document.createElement('div')
		art.className = 'art'
		art.append(await poseCanvas(pose))
		const cap = document.createElement('figcaption')
		cap.append(title(pose), actions(pose))
		card.append(art, cap)
		singles.append(card)
	}
	// The tallest still pose sets how tall they all are.
	const tallest = Math.max(
		0,
		...[...singles.querySelectorAll('canvas')].map((c) => c.height),
	)
	singles.style.setProperty('--art-height', `${tallest}px`)
	return el
}

let building = 0
/** Scrolled by hand: no more going to the runner in the address's `#`. */
let scrolled = false
function goToHash() {
	if (scrolled || !location.hash) return
	document.getElementById(location.hash.slice(1))?.scrollIntoView()
}
for (const event of ['wheel', 'touchmove', 'keydown'])
	addEventListener(
		event,
		() => {
			scrolled = true
		},
		{ once: true, passive: true },
	)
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
			// Back from the pixel editor: to whoever was being edited, again as
			// everyone after them comes in below, till it's scrolled by hand.
			goToHash()
		}
	}
	$('count').textContent = `${total} characters`
}

// --- The view, in the address ------------------------------------------------

/**
 * The controls kept in the page's address, as `?zoom=4&midnattsloppet=1…`
 * (only what's not as it starts), so coming back from the pixel editor, or
 * reloading, is to the same view.
 */
const VIEW = [
	{ id: 'zoom', param: 'zoom' },
	{ id: 'background', param: 'background' },
	{ id: 'speed', param: 'speed' },
	{ id: 'lineup-pose', param: 'lineup' },
	{ id: 'search', param: 'q' },
	{ id: 'mirror', param: 'mirror' },
	{ id: 'colours', param: 'colours' },
] as const
/** Each control as it starts, before any's changed. */
const startingView = new Map(VIEW.map(({ id }) => [id, controlValue(id)]))

function controlValue(id: string) {
	const el = $<HTMLInputElement | HTMLSelectElement>(id)
	return el instanceof HTMLInputElement && el.type === 'checkbox'
		? el.checked
			? '1'
			: '0'
		: el.value
}

function saveView() {
	const query = new URLSearchParams()
	for (const { id, param } of VIEW) {
		const value = controlValue(id)
		if (value !== startingView.get(id)) query.set(param, value)
	}
	const search = query.size ? `?${query}` : ''
	history.replaceState(
		null,
		'',
		`${location.pathname}${search}${location.hash}`,
	)
}

/** The controls, and what they set, as the address has them. */
function restoreView() {
	const query = new URLSearchParams(location.search)
	for (const { id, param } of VIEW) {
		const value = query.get(param)
		if (value === null) continue
		const el = $<HTMLInputElement | HTMLSelectElement>(id)
		if (el instanceof HTMLInputElement && el.type === 'checkbox')
			el.checked = value === '1'
		else el.value = value
	}
	settings.zoom = Number($<HTMLSelectElement>('zoom').value)
	settings.speed = Number($<HTMLSelectElement>('speed').value)
	settings.mirror = $<HTMLInputElement>('mirror').checked
	// The old tick box's `?midnattsloppet=1`, from a link kept before it was a list.
	if (query.get('midnattsloppet') === '1' && !query.has('colours'))
		$<HTMLSelectElement>('colours').value = 'midnattsloppet'
	settings.shirt = shirtOf($<HTMLSelectElement>('colours').value)
}

// A team's colour each, in the Colours list.
for (const [team, name] of TEAM_NAMES.entries()) {
	const option = document.createElement('option')
	option.value = `team-${team}`
	option.textContent = `${name} team`
	$<HTMLSelectElement>('colours').append(option)
}

/** The colour everyone's dressed in for a Colours choice: none, as drawn. */
function shirtOf(choice: string): string | undefined {
	if (choice === 'midnattsloppet') return midnattsloppet.raceShirt
	const team = choice.startsWith('team-') ? Number(choice.slice(5)) : -1
	return TEAM_COLOURS[team]
}

// --- Controls ----------------------------------------------------------------------

for (const id of ['zoom', 'background', 'speed'] as const) {
	$<HTMLSelectElement>(id).addEventListener('change', () => apply(id))
}
function apply(id: 'zoom' | 'background' | 'speed') {
	const value = $<HTMLSelectElement>(id).value
	saveView()
	if (id === 'background') document.body.dataset.background = value
	if (id === 'speed') settings.speed = Number(value)
	if (id === 'zoom') {
		settings.zoom = Number(value)
		void build()
	}
}
$<HTMLInputElement>('mirror').addEventListener('change', (e) => {
	settings.mirror = (e.target as HTMLInputElement).checked
	saveView()
	void build()
})
$<HTMLSelectElement>('colours').addEventListener('change', (e) => {
	settings.shirt = shirtOf((e.target as HTMLSelectElement).value)
	saveView()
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
	searching = setTimeout(() => {
		saveView()
		void build()
	}, 250)
})
$<HTMLSelectElement>('lineup-pose').addEventListener('change', () => {
	saveView()
	void lineUp()
})

// An Edit link goes to the pixel editor with the way back here: this view,
// as it is when it's clicked, and who's being edited.
for (const event of ['mousedown', 'click'])
	document.addEventListener(
		event,
		(e) => {
			const link = (e.target as Element).closest?.<HTMLAnchorElement>('a.edit')
			if (!link) return
			const url = new URL(link.href)
			url.searchParams.set(
				'back',
				`${location.pathname}${location.search}#${link.dataset.anchor}`,
			)
			url.searchParams.set(
				'midnattsloppet',
				$<HTMLSelectElement>('colours').value === 'midnattsloppet' ? '1' : '0',
			)
			link.href = url.toString()
		},
		true,
	)

restoreView()
document.body.dataset.background = $<HTMLSelectElement>('background').value
// The marks first, so every tick's drawn as it's marked.
void loadMarks().then(build).then(showMarks)
// The guests, from the website's backend, once they're in: if there's one to ask.
void loadGuests().then(() => {
	if (guests().length) void build().then(showMarks)
})
