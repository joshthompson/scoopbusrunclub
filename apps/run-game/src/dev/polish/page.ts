/**
 * /run/dev/polish: every polish plan in `docs/polish/`, part by part, with
 * every part of the game listed whether it's been gone over yet or not.
 * Saving a plan reloads the page (Vite), back at the same part.
 */
import { marked } from 'marked'
import { COURSES } from '../../courses'
import { MINIGAMES } from '../../minigames'
import { MENUS } from './menus'
import {
	AREAS,
	type Change,
	PRIORITIES,
	type PolishKind,
	type PolishPlan,
	type Shot,
} from './types'

const plans = import.meta.glob<PolishPlan>('../../../docs/polish/*.json', {
	eager: true,
	import: 'default',
})
const planFor = new Map(
	Object.values(plans).map((plan) => [`${plan.kind}-${plan.id}`, plan]),
)

interface Part {
	key: string
	kind: PolishKind
	id: string
	name: string
	plan?: PolishPlan
}
const KINDS: { kind: PolishKind; title: string }[] = [
	{ kind: 'course', title: 'Courses' },
	{ kind: 'minigame', title: 'Minigames' },
	{ kind: 'menu', title: 'Menus and screens' },
]
const PARTS: Part[] = [
	...COURSES.map((c) => ({ kind: 'course' as const, id: c.id, name: c.name })),
	...MINIGAMES.map((m) => ({
		kind: 'minigame' as const,
		id: m.id,
		name: m.name,
	})),
	...MENUS.map((m) => ({ kind: 'menu' as const, id: m.id, name: m.name })),
].map((p) => ({
	...p,
	key: `${p.kind}-${p.id}`,
	plan: planFor.get(`${p.kind}-${p.id}`),
}))
// A plan for something no longer in the game: still shown, at the end of its kind.
for (const [key, plan] of planFor)
	if (!PARTS.some((p) => p.key === key))
		PARTS.push({
			key,
			kind: plan.kind,
			id: plan.id,
			name: `${plan.name} (gone)`,
			plan,
		})

const $ = <T extends HTMLElement>(id: string) =>
	document.getElementById(id) as T
const esc = (text: string) =>
	text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const md = (text: string) => marked.parse(text, { async: false }) as string
const inline = (text: string) =>
	marked.parseInline(text, { async: false }) as string

// The filters, remembered in this browser when it lets us.
const filters = {
	status: $<HTMLSelectElement>('status'),
	priority: $<HTMLSelectElement>('priority'),
	area: $<HTMLSelectElement>('area'),
	search: $<HTMLInputElement>('search'),
}
for (const p of PRIORITIES) filters.priority.add(new Option(p, p))
for (const a of AREAS) filters.area.add(new Option(a, a))
try {
	const saved = JSON.parse(localStorage.getItem('polish-filters') ?? '{}')
	for (const [k, el] of Object.entries(filters))
		if (typeof saved[k] === 'string') el.value = saved[k]
} catch {}
for (const el of Object.values(filters))
	el.addEventListener('input', () => {
		try {
			localStorage.setItem(
				'polish-filters',
				JSON.stringify(
					Object.fromEntries(
						Object.entries(filters).map(([k, e]) => [k, e.value]),
					),
				),
			)
		} catch {}
		draw()
	})

/** Whether a change gets past the filters. */
function shown(change: Change) {
	const { status, priority, area, search } = filters
	if (status.value !== 'all' && change.status !== status.value) return false
	if (priority.value !== 'all' && change.priority !== priority.value)
		return false
	if (area.value !== 'all' && change.area !== area.value) return false
	const words = search.value.trim().toLowerCase()
	if (!words) return true
	const hay = [
		change.id,
		change.title,
		change.simple,
		change.check,
		...change.steps,
		...change.where.flatMap((w) => [w.file, w.note, w.match]),
	]
		.join(' ')
		.toLowerCase()
	return words.split(/\s+/).every((w) => hay.includes(w))
}

const todo = (plan?: PolishPlan) =>
	plan?.changes.filter((c) => c.status === 'todo') ?? []

function drawStats() {
	const reviewed = PARTS.filter((p) => p.plan)
	const all = reviewed.flatMap((p) => p.plan?.changes ?? [])
	const stat = (n: number, label: string) =>
		`<div class="stat"><b>${n}</b><span>${label}</span></div>`
	$('stats').innerHTML = [
		stat(reviewed.length, `of ${PARTS.length} parts reviewed`),
		stat(all.filter((c) => c.status === 'todo').length, 'changes to do'),
		stat(
			all.filter((c) => c.status === 'todo' && c.priority === 'high').length,
			'high priority',
		),
		stat(all.filter((c) => c.status === 'done').length, 'done'),
	].join('')
}

function drawNav(current?: string) {
	$('parts').innerHTML = [
		`<a href="#" ${current ? '' : 'aria-current="page"'}>Overview</a>`,
		...KINDS.map(
			({ kind, title }) =>
				`<h2>${title}</h2>${PARTS.filter((p) => p.kind === kind)
					.map((p) => {
						const left = todo(p.plan)
						const high = left.filter((c) => c.priority === 'high').length
						const count = !p.plan
							? 'not yet'
							: left.length
								? `${high ? `<span class="h">${high}</span> · ` : ''}${left.length}`
								: '✓'
						return `<a href="#${p.key}" class="${p.plan ? '' : 'unreviewed'}" ${p.key === current ? 'aria-current="page"' : ''}><span>${esc(p.name)}</span><span class="count">${count}</span></a>`
					})
					.join('')}`,
		),
	].join('')
}

function drawOverview() {
	const row = (p: Part) => {
		const changes = p.plan?.changes.filter(shown) ?? []
		const n = (priority: string) =>
			changes.filter((c) => c.priority === priority).length || ''
		return p.plan
			? `<tr><td><a href="#${p.key}">${esc(p.name)}</a></td><td>${p.kind}</td><td>${p.plan.reviewed}</td><td class="n">${n('high')}</td><td class="n">${n('medium')}</td><td class="n">${n('low')}</td><td class="n">${changes.length || ''}</td></tr>`
			: `<tr class="unreviewed"><td><a href="#${p.key}">${esc(p.name)}</a></td><td>${p.kind}</td><td colspan="5">Not reviewed: <code>/polish ${p.kind === 'menu' ? p.id : `${p.kind}:${p.id}`}</code></td></tr>`
	}
	$('view').innerHTML = `
		<h2>Overview</h2>
		<p class="meta">Counts are of the changes the filters above let through.</p>
		<div class="table"><table>
			<thead><tr><th>Part</th><th>Kind</th><th>Reviewed</th><th>High</th><th>Medium</th><th>Low</th><th>Shown</th></tr></thead>
			<tbody>${PARTS.map(row).join('')}</tbody>
		</table></div>`
}

const shotUrl = (part: Part, file: string) =>
	`${import.meta.env.BASE_URL}docs/polish/shots/${part.key}/${encodeURIComponent(file)}`

/** A screenshot with its box drawn on, which opens full size. */
function shot(part: Part, s: Shot) {
	const box = s.box ? ` data-box="${s.box.join(',')}"` : ''
	return `<figure>
		<button type="button" class="shot" data-zoom="${shotUrl(part, s.file)}"${box} aria-label="Open full size: ${esc(s.caption)}">
			<img src="${shotUrl(part, s.file)}" alt="${esc(s.caption)}" loading="lazy">
		</button>
		<figcaption>${esc(s.caption)}</figcaption>
	</figure>`
}

/** What to paste to Claude to have a change made. */
const prompt = (part: Part, c: Change) =>
	`Make polish change ${c.id} from apps/run-game/docs/polish/${part.key}.json: follow its steps at its "where", check it as its "check" says, then set its status to "done".`

function drawChange(part: Part, c: Change) {
	const badge = (cls: string, text: string) =>
		`<span class="badge ${cls}">${esc(text)}</span>`
	return `<article class="change ${c.status}" id="${esc(c.id)}">
		<div class="change-head">
			<h3>${inline(c.title)}</h3>
			${badge(c.priority, c.priority)}
			${badge('plain', c.area)}
			${badge('plain', `${c.effort} job`)}
			${c.status === 'todo' ? '' : badge(c.status === 'done' ? 'done' : 'plain', c.status)}
			<span class="id">${esc(c.id)}</span>
		</div>
		<div class="simple"><span class="label">In simple English</span>${md(c.simple)}</div>
		<div class="change-body">
			<div class="shots">${c.shots.map((s) => shot(part, s)).join('')}</div>
			<div>
				<span class="section-label">Where in the code</span>
				<ul class="where">${c.where
					.map(
						(w) => `<li>
							<button type="button" data-open="${esc(`${w.file}:${w.line}`)}" title="Open in your editor">${esc(w.file)}:${w.line}</button>
							<span class="note">${inline(w.note)}</span>
							<code class="match">${esc(w.match)}</code>
						</li>`,
					)
					.join('')}</ul>
				<span class="section-label">What to change</span>
				<ol class="steps">${c.steps.map((s) => `<li>${md(s)}</li>`).join('')}</ol>
				<span class="section-label">How to check</span>
				<div class="check">${md(c.check)}</div>
				<div class="actions">
					<button type="button" data-copy="${esc(prompt(part, c))}">Copy prompt for Claude</button>
					<button type="button" data-copy="${esc(c.id)}">Copy id</button>
				</div>
			</div>
		</div>
	</article>`
}

function drawPart(part: Part) {
	const { plan } = part
	if (!plan) {
		$('view').innerHTML =
			`<div class="part-head"><h2>${esc(part.name)}</h2><span class="meta">${part.kind}</span></div>
			<div class="empty">Not reviewed yet. Run <code>/polish ${part.kind === 'menu' ? part.id : `${part.kind}:${part.id}`}</code> in Claude Code, from <code>apps/run-game</code>.</div>`
		return
	}
	const changes = plan.changes.filter(shown)
	const hidden = plan.changes.length - changes.length
	$('view').innerHTML = `
		<div class="part-head">
			<h2>${esc(plan.name)}</h2>
			<span class="meta">${plan.kind} · reviewed ${plan.reviewed} at <code>${esc(plan.commit)}</code> · ${plan.changes.length} changes, ${todo(plan).length} to do</span>
		</div>
		<div class="summary">${md(plan.summary)}</div>
		<div class="strip">${plan.overview.map((s) => shot(part, s)).join('')}</div>
		${changes.map((c) => drawChange(part, c)).join('') || '<div class="empty">No changes match the filters.</div>'}
		${hidden ? `<p class="meta">${hidden} more hidden by the filters.</p>` : ''}
		${plan.fine.length ? `<details class="fine"><summary>Looked at and fine (${plan.fine.length})</summary><ul>${plan.fine.map((f) => `<li>${inline(f)}</li>`).join('')}</ul></details>` : ''}`
}

/** Boxes on screenshots, placed once each image knows its size. */
function placeBoxes(root: ParentNode) {
	for (const button of root.querySelectorAll<HTMLElement>('[data-box]')) {
		const img = button.querySelector('img')
		if (!img) continue
		const place = () => {
			if (!img.naturalWidth) return
			const [x, y, w, h] = (button.dataset.box ?? '').split(',').map(Number)
			button.querySelector('.box')?.remove()
			const box = document.createElement('span')
			box.className = 'box'
			Object.assign(box.style, {
				left: `${(x / img.naturalWidth) * 100}%`,
				top: `${(y / img.naturalHeight) * 100}%`,
				width: `${(w / img.naturalWidth) * 100}%`,
				height: `${(h / img.naturalHeight) * 100}%`,
			})
			button.append(box)
		}
		img.addEventListener('load', place)
		img.addEventListener('error', () => {
			button.classList.add('missing')
			button.textContent = `No screenshot at ${img.getAttribute('src')}: it's kept out of git, so run the review again on this computer to see it.`
		})
		place()
	}
}

function draw() {
	const key = decodeURIComponent(location.hash.slice(1))
	const part = PARTS.find((p) => p.key === key)
	drawStats()
	drawNav(part?.key)
	if (part) drawPart(part)
	else drawOverview()
	placeBoxes($('view'))
}

// Clicks: open a file in the editor, copy a prompt, zoom a screenshot.
const toast = (text: string) => {
	const el = $('toast')
	el.textContent = text
	el.classList.add('on')
	setTimeout(() => el.classList.remove('on'), 1600)
}
const zoom = $<HTMLDialogElement>('zoom')
zoom.addEventListener('click', () => zoom.close())
document.addEventListener('click', async (event) => {
	const el = (event.target as HTMLElement).closest<HTMLElement>(
		'[data-open], [data-copy], [data-zoom]',
	)
	if (!el) return
	if (el.dataset.open) {
		// Vite's own: opens the file at the line in the editor it was started from.
		await fetch(
			`${import.meta.env.BASE_URL}__open-in-editor?file=${encodeURIComponent(el.dataset.open)}`,
		)
		toast(`Opening ${el.dataset.open}`)
	} else if (el.dataset.copy) {
		await navigator.clipboard.writeText(el.dataset.copy)
		toast('Copied')
	} else if (el.dataset.zoom && !el.classList.contains('missing')) {
		const figure = zoom.querySelector('figure') as HTMLElement
		figure.innerHTML = el.innerHTML
		figure.querySelector('img')?.removeAttribute('loading')
		zoom.showModal()
	}
})

window.addEventListener('hashchange', () => {
	draw()
	window.scrollTo(0, 0)
})
draw()
