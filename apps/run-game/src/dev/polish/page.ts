/**
 * /run/dev/polish: every polish plan in `docs/polish/`, part by part, with
 * every part of the game listed whether it's been gone over yet or not.
 * Saving a plan doesn't reload the page: the header's Reload button shows
 * instead (index.html), and reloading comes back at the same part and place.
 *
 * Each change has a thread, like a pull request's: the owner writes
 * comments (or rejects a change as on purpose) as drafts, kept in this
 * browser, then sends them all at once. `vite-polish-review.ts` writes them
 * into the plans, and Claude answers with the `polish-reply` skill.
 *
 * Whatever Claude's working on (`Working` in `types.ts`) spins: the change,
 * its part's header and its entry in the list. The dev server's asked every
 * couple of seconds, and the spinners are set in place, so nothing's drawn
 * again under a comment being written.
 */
import { marked } from 'marked'
import { COURSES } from '../../courses'
import { MINIGAMES } from '../../minigames'
import { MENUS } from './menus'
import {
	AREAS,
	type Change,
	type Entry,
	PRIORITIES,
	type PolishKind,
	type PolishPlan,
	type Shot,
	type Working,
	awaitsOwner,
	needsClaude,
	workingOnPart,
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

/** This browser's storage, when it lets us: nothing here's lost for good without it. */
const stored = <T>(key: string, fallback: T): T => {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback
	} catch {
		return fallback
	}
}
const store = (key: string, value: unknown) => {
	try {
		localStorage.setItem(key, JSON.stringify(value))
	} catch {}
}

/** Comments written but not sent yet, by change id. */
type Draft = { kind: 'comment' | 'reject'; text: string }
const drafts: Record<string, Draft> = stored('polish-drafts', {})
const saveDrafts = () => store('polish-drafts', drafts)
/** A comment box's hint, for each sort of comment. */
const HINT = {
	comment: 'A question, a correction, what you’d rather have…',
	reject:
		'Why it’s meant to be this way, so Claude notes the choice and doesn’t raise it again',
}

/** How many of each change's thread entries have been read here. */
const seen: Record<string, number> = stored('polish-seen', {})
/** Claude's said something on this change that hasn't been read here. */
const unread = (c: Change) =>
	(c.thread ?? []).some((e, i) => e.by === 'claude' && i >= (seen[c.id] ?? 0))
const markRead = (changes: Change[]) => {
	for (const c of changes) seen[c.id] = c.thread?.length ?? 0
	store('polish-seen', seen)
}

// The filters, remembered in this browser when it lets us.
const filters = {
	status: $<HTMLSelectElement>('status'),
	priority: $<HTMLSelectElement>('priority'),
	area: $<HTMLSelectElement>('area'),
	search: $<HTMLInputElement>('search'),
}
/** Whether the list (and the overview) leaves out parts with no change the filters let through. */
const matching = $<HTMLInputElement>('matching')
for (const p of PRIORITIES) filters.priority.add(new Option(p, p))
for (const a of AREAS) filters.area.add(new Option(a, a))
try {
	const saved = JSON.parse(localStorage.getItem('polish-filters') ?? '{}')
	for (const [k, el] of Object.entries(filters))
		if (typeof saved[k] === 'string') el.value = saved[k]
	matching.checked = saved.matching === true
} catch {}
for (const el of [...Object.values(filters), matching])
	el.addEventListener('input', () => {
		try {
			localStorage.setItem(
				'polish-filters',
				JSON.stringify({
					...Object.fromEntries(
						Object.entries(filters).map(([k, e]) => [k, e.value]),
					),
					matching: matching.checked,
				}),
			)
		} catch {}
		draw()
	})

/** Whether a change gets past the filters. */
function shown(change: Change) {
	const { status, priority, area, search } = filters
	const talk = {
		// To do keeps a closed change in sight till Claude's answer is read.
		todo: () => change.status === 'todo' || unread(change),
		you: () => awaitsOwner(change) || unread(change),
		claude: () => needsClaude(change) || !!drafts[change.id],
		talked: () => !!change.thread?.length,
	}[status.value]
	if (talk) {
		if (!talk()) return false
	} else if (status.value !== 'all' && change.status !== status.value)
		return false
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
		...(change.thread ?? []).map((e) => e.text),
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
		stat(
			all.filter((c) => awaitsOwner(c) || unread(c)).length,
			'waiting for you',
		),
	].join('')
}

/**
 * Whether a part's listed: always, unless the toggle asks for only those
 * with a change the filters let through. The part being looked at stays,
 * so the list never loses your place.
 */
const listed = (p: Part, current?: string) =>
	!matching.checked || p.key === current || !!p.plan?.changes.some(shown)

function drawNav(current?: string) {
	const inList = PARTS.filter((p) => listed(p, current))
	$('parts').innerHTML = [
		`<a href="#" ${current ? '' : 'aria-current="page"'}>Overview</a>`,
		...KINDS.map(({ kind, title }) => {
			const parts = inList.filter((p) => p.kind === kind)
			return parts.length
				? `<h2>${title}</h2>${parts
						.map((p) => {
							const left = todo(p.plan)
							const high = left.filter((c) => c.priority === 'high').length
							const count = !p.plan
								? 'not yet'
								: left.length
									? `${high ? `<span class="h">${high}</span> · ` : ''}${left.length}`
									: '✓'
							const you = p.plan?.changes.some(
								(c) => awaitsOwner(c) || unread(c),
							)
								? '<span class="you" title="Claude\'s waiting for you here">●</span> '
								: ''
							return `<a href="#${p.key}" class="${p.plan ? '' : 'unreviewed'}" ${p.key === current ? 'aria-current="page"' : ''}><span>${esc(p.name)}</span><span class="count"><span class="spinner" data-working-part="${p.key}" hidden></span>${you}${count}</span></a>`
						})
						.join('')}`
				: ''
		}),
		inList.length
			? ''
			: '<p class="meta">Nothing left that the filters let through.</p>',
	].join('')
}

function drawOverview() {
	const row = (p: Part) => {
		const changes = p.plan?.changes.filter(shown) ?? []
		const n = (priority: string) =>
			changes.filter((c) => c.priority === priority).length || ''
		return p.plan
			? `<tr><td><a href="#${p.key}">${esc(p.name)}</a> ${workingSlot(p.key)}</td><td>${p.kind}</td><td>${p.plan.reviewed}</td><td class="n">${n('high')}</td><td class="n">${n('medium')}</td><td class="n">${n('low')}</td><td class="n">${changes.length || ''}</td></tr>`
			: `<tr class="unreviewed"><td><a href="#${p.key}">${esc(p.name)}</a> ${workingSlot(p.key)}</td><td>${p.kind}</td><td colspan="5">Not reviewed: <code>/polish ${p.kind === 'menu' ? p.id : `${p.kind}:${p.id}`}</code></td></tr>`
	}
	$('view').innerHTML = `
		<h2>Overview</h2>
		<p class="meta">Counts are of the changes the filters above let through${matching.checked ? ', and only the parts with some are listed' : ''}.</p>
		<div class="table"><table>
			<thead><tr><th>Part</th><th>Kind</th><th>Reviewed</th><th>High</th><th>Medium</th><th>Low</th><th>Shown</th></tr></thead>
			<tbody>${PARTS.filter((p) => listed(p))
				.map(row)
				.join('')}</tbody>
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
	`Make polish change ${c.id} from apps/run-game/docs/polish/${part.key}.json. First, from apps/run-game, run \`npx tsx .claude/skills/polish/working.mts start ${c.id}\` so /run/dev/polish shows you're on it. Follow its steps at its "where", check it as its "check" says, then set its status to "done" and run \`npx tsx .claude/skills/polish/working.mts done ${c.id}\`.`

/**
 * What to paste to Claude to have several of a part's changes made in one go:
 * each listed, highest priority first, with how to work through them.
 */
function partPrompt(part: Part, changes: Change[]) {
	const ordered = [...changes].sort(
		(a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
	)
	const ids = ordered.map((c) => c.id).join(' ')
	return `Make these ${ordered.length} polish changes for ${part.plan?.name ?? part.name} from apps/run-game/docs/polish/${part.key}.json, highest priority first:

${ordered.map((c) => `- ${c.id} (${c.priority} priority, ${c.effort} job): ${c.title}`).join('\n')}

Work from apps/run-game. First run \`npx tsx .claude/skills/polish/working.mts start ${ids}\` so /run/dev/polish shows you're on them. Read all of them in the plan before you start, since some may touch the same code, and do them in an order that keeps one from undoing another.

For each change, in turn:
1. Read its "simple", "where", "steps" and "check", and its "thread" if it has one: what the thread settled beats the steps. Find each "where" by its "match" text, as lines may have moved since the review.
2. Follow its steps, then check it as its "check" says.
3. Set its "status" to "done" in the plan and run \`npx tsx .claude/skills/polish/working.mts done <id>\`.

If a change's thread is still waiting on my answer, or it can't be made as written, leave it "todo", run the done command for it anyway, and tell me why. Finish with what you changed, what you checked and how, and anything I should look at in the game myself.`
}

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
			${unread(c) ? badge('new', 'new reply') : awaitsOwner(c) ? badge('new', 'waiting for you') : needsClaude(c) ? badge('plain', 'waiting for Claude') : drafts[c.id]?.text.trim() ? badge('plain', 'draft') : ''}
			<span class="badge working" data-working-change="${esc(c.id)}" hidden></span>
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
		${drawThread(c)}
	</article>`
}

/** Who said it and what it did, over each thread entry. */
function entryHead(e: Entry) {
	const did =
		e.status === 'skipped'
			? 'closed it'
			: e.status === 'todo'
				? 'reopened it'
				: e.status === 'done'
					? 'marked it done'
					: ''
	const what = {
		comment: '',
		reject: 'Reject: on purpose',
		accept: 'Yes',
		decline: 'No',
		answer: e.asks ? 'Asks you' : '',
		proposal:
			e.action === 'close' ? 'Suggests closing this' : 'Suggests updating this',
	}[e.kind]
	const from = e.from
		? ` because of <a href="#${esc(e.from.replace(/-\d+$/, ''))}/${esc(e.from)}">${esc(e.from)}</a>`
		: ''
	return `<div class="entry-head"><b>${e.by === 'owner' ? 'You' : 'Claude'}</b>${what ? ` <span class="badge plain">${what}</span>` : ''}${did ? ` <span class="badge done">${did}</span>` : ''}${from}<span class="at">${esc(e.at.replace('T', ' '))}</span></div>`
}

/** The change's talk, the owner's draft, and what can be said next. */
function drawThread(c: Change) {
	const thread = c.thread ?? []
	const draft = drafts[c.id]
	const last = thread.at(-1)
	const firstUnread = seen[c.id] ?? 0
	const entries = thread
		.map(
			(e, i) =>
				`<li class="entry ${e.by} ${e.kind}${e.by === 'claude' && i >= firstUnread ? ' new' : ''}">${entryHead(e)}<div class="entry-text">${md(e.text)}</div></li>`,
		)
		.join('')
	const waiting = needsClaude(c)
		? '<li class="entry waiting">Sent: waiting for Claude to answer.</li>'
		: ''
	const proposal =
		last?.kind === 'proposal'
			? `<div class="decide">
				<button type="button" class="primary" data-proposal="${esc(c.id)}" data-accept="1">${last.action === 'close' ? 'Yes, close it' : 'Yes, update it'}</button>
				<button type="button" data-proposal="${esc(c.id)}" data-accept="">No, keep it as it is</button>
			</div>`
			: ''
	const box = draft
		? `<div class="compose${draft.kind === 'reject' ? ' reject' : ''}">
				<div class="kinds" role="radiogroup" aria-label="What sort of comment">
					<label><input type="radio" name="kind-${esc(c.id)}" value="comment" data-kind="${esc(c.id)}" ${draft.kind !== 'reject' ? 'checked' : ''}> Comment</label>
					<label><input type="radio" name="kind-${esc(c.id)}" value="reject" data-kind="${esc(c.id)}" ${draft.kind === 'reject' ? 'checked' : ''}> Reject: it's on purpose</label>
				</div>
				<textarea data-draft="${esc(c.id)}" rows="3" placeholder="${HINT[draft.kind]}">${esc(draft.text)}</textarea>
				<div class="compose-foot">
					<span class="meta">Kept in this browser till you send your comments with the bar at the bottom.</span>
					<button type="button" data-discard="${esc(c.id)}">Discard</button>
				</div>
			</div>`
		: `<div class="talk-actions">
				<button type="button" data-compose="${esc(c.id)}" data-as="comment">Comment</button>
				${c.status === 'todo' ? `<button type="button" data-compose="${esc(c.id)}" data-as="reject">Reject: it's on purpose</button>` : ''}
				${unread(c) ? `<button type="button" data-read="${esc(c.id)}">Mark read</button>` : ''}
			</div>`
	return `<div class="talk">
		${thread.length ? `<span class="section-label">Talk</span><ol class="thread">${entries}${waiting}</ol>` : ''}
		${proposal}
		${box}
	</div>`
}

function drawPart(part: Part) {
	const { plan } = part
	if (!plan) {
		$('view').innerHTML =
			`<div class="part-head"><h2>${esc(part.name)}</h2><span class="meta">${part.kind}</span>${workingSlot(part.key, true)}</div>
			<div class="empty">Not reviewed yet. Run <code>/polish ${part.kind === 'menu' ? part.id : `${part.kind}:${part.id}`}</code> in Claude Code, from <code>apps/run-game</code>.</div>`
		return
	}
	const changes = plan.changes.filter(shown)
	const hidden = plan.changes.length - changes.length
	// The whole part's prompts: every change to do, and (when the filters
	// leave out some of those) just the ones to do that are shown.
	const left = todo(plan)
	const leftShown = changes.filter((c) => c.status === 'todo')
	const plural = (n: number) => `${n} change${n === 1 ? '' : 's'}`
	const bulk = left.length
		? `<div class="part-actions">
			<span class="section-label">Every change here</span>
			<div class="actions">
				<button type="button" class="primary" data-copy="${esc(partPrompt(part, left))}">Copy prompt for Claude: all ${plural(left.length)} to do</button>
				${leftShown.length && leftShown.length < left.length ? `<button type="button" data-copy="${esc(partPrompt(part, leftShown))}">Copy prompt for Claude: the ${plural(leftShown.length)} to do shown</button>` : ''}
			</div>
		</div>`
		: ''
	$('view').innerHTML = `
		<div class="part-head">
			<h2>${esc(plan.name)}</h2>
			<span class="meta">${plan.kind} · reviewed ${plan.reviewed} at <code>${esc(plan.commit)}</code> · ${plan.changes.length} changes, ${todo(plan).length} to do</span>
			${workingSlot(part.key, true)}
		</div>
		<div class="summary">${md(plan.summary)}</div>
		<div class="strip">${plan.overview.map((s) => shot(part, s)).join('')}</div>
		${changes.map((c) => drawChange(part, c)).join('') || '<div class="empty">No changes match the filters.</div>'}
		${hidden ? `<p class="meta">${hidden} more hidden by the filters.</p>` : ''}
		${bulk}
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
	// `#<part>` or `#<part>/<change id>`.
	const [key, changeId] = decodeURIComponent(location.hash.slice(1)).split('/')
	const part = PARTS.find((p) => p.key === key)
	drawStats()
	drawNav(part?.key)
	if (part) drawPart(part)
	else drawOverview()
	placeBoxes($('view'))
	drawReview()
	showWorking()
	return changeId
}

/** Every change in every plan, for the review bar and the threads' links. */
const allChanges = () => PARTS.flatMap((p) => p.plan?.changes ?? [])
const changeById = (id: string) => allChanges().find((c) => c.id === id)

const api = async (what: string, data?: unknown) => {
	const res = await fetch(
		`${import.meta.env.BASE_URL}dev/polish/api/${what}`,
		data === undefined
			? undefined
			: {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(data),
				},
	)
	const json = await res.json()
	if (!res.ok) throw new Error(json.error ?? res.statusText)
	return json
}

/** What to paste to Claude Code to have it answer every comment sent. */
const ANSWER_PROMPT =
	'Answer my comments on the run-game polish plans: follow apps/run-game/.claude/skills/polish-reply/SKILL.md.'

/** Claude's run started from this page, as the dev server last told us. */
let claude: {
	running: boolean
	finished?: string
	said?: string
	error?: string
} = { running: false }

/** The bar along the bottom: comments to send, and Claude's answering. */
function drawReview() {
	const toSend = Object.values(drafts).filter((d) => d.text.trim()).length
	const changes = allChanges()
	const forClaude = changes.filter(needsClaude).length
	const forYou = changes.filter((c) => awaitsOwner(c) || unread(c)).length
	const parts: string[] = []
	if (toSend)
		parts.push(`<div class="review-row">
			<span><b>${toSend}</b> comment${toSend === 1 ? '' : 's'} not sent yet</span>
			<button type="button" class="primary" data-send>Send ${toSend === 1 ? 'it' : `all ${toSend}`}</button>
		</div>`)
	if (forClaude || claude.running)
		parts.push(`<div class="review-row">
			<span><b>${forClaude}</b> change${forClaude === 1 ? '' : 's'} waiting for Claude to answer</span>
			<button type="button" data-copy="${esc(ANSWER_PROMPT)}" title="${esc(ANSWER_PROMPT)}">Copy for Claude Code</button>
			<button type="button" class="primary" data-ask ${claude.running ? 'disabled' : ''}>${claude.running ? 'Claude is answering…' : 'Ask Claude now'}</button>
		</div>`)
	if (claude.running || claude.error || claude.finished)
		parts.push(`<details class="review-row claude-run" ${claude.error ? 'open' : ''}>
			<summary>${claude.running ? 'Claude is answering. Reload (top of the page) to see each plan as it’s saved.' : claude.error ? 'Claude stopped with an error' : `Claude finished answering at ${esc(claude.finished?.slice(11) ?? '')}`}</summary>
			<div class="said">${claude.error ? `<p class="error">${esc(claude.error)}</p>` : ''}${claude.said ? md(claude.said) : ''}</div>
		</details>`)
	if (forYou)
		parts.push(`<div class="review-row">
			<span><b>${forYou}</b> change${forYou === 1 ? '' : 's'} with a reply or a question for you</span>
			<button type="button" data-show-you>Show them</button>
		</div>`)
	const el = $('review')
	// Not while a details box in it is open and being read.
	const openDetails = el.querySelector('details[open]') !== null
	el.innerHTML = parts.join('')
	if (openDetails) el.querySelector('details')?.setAttribute('open', '')
	el.hidden = !parts.length
	document.body.classList.toggle('has-review', !el.hidden)
}

/** Sends every draft, which the dev server writes into the plans' threads. */
async function send() {
	const comments = Object.entries(drafts)
		.filter(([, d]) => d.text.trim())
		.map(([change, d]) => ({ change, kind: d.kind, text: d.text }))
	if (!comments.length) return
	// Cleared first: the page reloads once they're sent, and the drafts
	// mustn't come back to be sent twice.
	const backup = { ...drafts }
	for (const id of Object.keys(drafts)) delete drafts[id]
	saveDrafts()
	markRead(comments.map((c) => changeById(c.change)).filter((c) => !!c))
	try {
		await api('send', { comments })
		toast(`Sent ${comments.length}`)
		setTimeout(() => location.reload(), 300)
	} catch (error) {
		Object.assign(drafts, backup)
		saveDrafts()
		toast(`Not sent: ${(error as Error).message}`)
		draw()
	}
}

/** Asks the dev server how Claude's getting on, and again while it's working. */
let polling: number | undefined
async function pollClaude() {
	try {
		claude = await api('claude')
	} catch {
		return
	}
	drawReview()
	clearTimeout(polling)
	if (claude.running) polling = window.setTimeout(pollClaude, 3000)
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
		'[data-open], [data-copy], [data-zoom], [data-compose], [data-discard], [data-read], [data-proposal], [data-send], [data-ask], [data-show-you], [data-unwork]',
	)
	if (!el) return
	const { dataset } = el
	if (dataset.open) {
		// Vite's own: opens the file at the line in the editor it was started from.
		await fetch(
			`${import.meta.env.BASE_URL}__open-in-editor?file=${encodeURIComponent(dataset.open)}`,
		)
		toast(`Opening ${dataset.open}`)
	} else if (dataset.copy) {
		await navigator.clipboard.writeText(dataset.copy)
		toast('Copied')
	} else if (dataset.zoom && !el.classList.contains('missing')) {
		const figure = zoom.querySelector('figure') as HTMLElement
		figure.innerHTML = el.innerHTML
		figure.querySelector('img')?.removeAttribute('loading')
		zoom.showModal()
	} else if (dataset.compose) {
		const as = dataset.as === 'reject' ? 'reject' : 'comment'
		drafts[dataset.compose] = { kind: as, text: '' }
		saveDrafts()
		draw()
		document
			.querySelector<HTMLTextAreaElement>(
				`[data-draft="${CSS.escape(dataset.compose)}"]`,
			)
			?.focus()
	} else if (dataset.discard) {
		delete drafts[dataset.discard]
		saveDrafts()
		draw()
	} else if (dataset.read) {
		const change = changeById(dataset.read)
		if (change) markRead([change])
		draw()
	} else if (dataset.proposal) {
		try {
			await api('proposal', {
				change: dataset.proposal,
				accept: !!dataset.accept,
			})
			const change = changeById(dataset.proposal)
			if (change) markRead([change])
			setTimeout(() => location.reload(), 300)
		} catch (error) {
			toast((error as Error).message)
		}
	} else if ('send' in dataset) {
		await send()
	} else if ('ask' in dataset) {
		try {
			claude = await api('claude', {})
			pollClaude()
		} catch (error) {
			toast((error as Error).message)
		}
	} else if (dataset.unwork) {
		try {
			setWorking(await api('working', { id: dataset.unwork }))
		} catch (error) {
			toast((error as Error).message)
		}
	} else if ('showYou' in dataset) {
		filters.status.value = 'you'
		filters.status.dispatchEvent(new Event('input'))
	}
})

// Typing in a comment box keeps the draft, without drawing it all again.
document.addEventListener('input', (event) => {
	const el = event.target as HTMLElement
	if (el instanceof HTMLTextAreaElement && el.dataset.draft) {
		const id = el.dataset.draft
		drafts[id] = { kind: drafts[id]?.kind ?? 'comment', text: el.value }
		saveDrafts()
		drawReview()
	} else if (el instanceof HTMLInputElement && el.dataset.kind) {
		const id = el.dataset.kind
		const kind = el.value === 'reject' ? 'reject' : 'comment'
		drafts[id] = { kind, text: drafts[id]?.text ?? '' }
		saveDrafts()
		const box = el.closest('.compose')
		box?.classList.toggle('reject', kind === 'reject')
		const text = box?.querySelector('textarea')
		if (text) text.placeholder = HINT[kind]
	}
})

/** Shows the change a `#<part>/<change id>` link points at, filters or not. */
function showChange(id?: string) {
	if (!id) return window.scrollTo(0, 0)
	let el = document.getElementById(id)
	if (!el && filters.status.value !== 'all') {
		filters.status.value = 'all'
		draw()
		el = document.getElementById(id)
	}
	el?.scrollIntoView({ block: 'start' })
}

/** What Claude's working on, as the dev server last told us. */
let working: Working[] = []

const DOING = {
	making: 'making this',
	answering: 'answering',
	reviewing: 'reviewing this',
}
const clock = (iso: string) =>
	new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/** Where a part's spinner goes: in a list, or (`badge`) a header's, which says what's going on. */
const workingSlot = (key: string, badge = false) =>
	badge
		? `<span class="badge working" data-working-part="${key}" data-badge hidden></span>`
		: `<span class="spinner" data-working-part="${key}" hidden></span>`

/** Shows and hides the spinners for what's being worked on, without drawing anything else again. */
function showWorking() {
	for (const el of document.querySelectorAll<HTMLElement>(
		'[data-working-part]',
	)) {
		const key = el.dataset.workingPart ?? ''
		const on = working.filter((w) => workingOnPart(key, w.id))
		el.hidden = !on.length
		if (!on.length) continue
		const review = on.find((w) => w.id === key)
		const changes = on.length - (review ? 1 : 0)
		const says = review
			? `Claude is reviewing this, since ${clock(review.since)}`
			: `Claude is working on ${changes} change${changes === 1 ? '' : 's'} here`
		el.title = says
		if ('badge' in el.dataset)
			el.innerHTML = `<span class="spinner"></span> ${esc(review ? 'Claude is reviewing this' : says)}${review ? ` <button type="button" data-unwork="${esc(key)}" title="Clear it, if Claude's stopped">×</button>` : ''}`
	}
	for (const el of document.querySelectorAll<HTMLElement>(
		'[data-working-change]',
	)) {
		const id = el.dataset.workingChange ?? ''
		const w = working.find((w) => w.id === id)
		el.hidden = !w
		if (!w) continue
		el.title = `Since ${clock(w.since)}`
		el.innerHTML = `<span class="spinner"></span> Claude is ${DOING[w.doing]} <button type="button" data-unwork="${esc(id)}" title="Clear it, if Claude's stopped">×</button>`
	}
}

function setWorking(list: Working[]) {
	if (JSON.stringify(list) === JSON.stringify(working)) return
	working = list
	showWorking()
}

/** Asks the dev server what Claude's working on, every couple of seconds while the page is in sight. */
async function pollWorking() {
	if (!document.hidden)
		try {
			setWorking(await api('working'))
		} catch {}
	setTimeout(pollWorking, 2000)
}

// The sticky header's height, for what sits below it: the list's top, and
// where a change linked to stops. It wraps to more lines on a narrow window.
new ResizeObserver(([entry]) =>
	document.documentElement.style.setProperty(
		'--head',
		`${entry.borderBoxSize[0].blockSize}px`,
	),
).observe($('head'))

window.addEventListener('hashchange', () => showChange(draw()))
const first = draw()
if (first) requestAnimationFrame(() => showChange(first))
pollClaude()
pollWorking()
