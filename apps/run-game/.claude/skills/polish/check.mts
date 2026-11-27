/**
 * Checks polish plans (`docs/polish/round-<n>/*.json`) against `src/dev/polish/types.ts`
 * and against the code and shots they point at: every field there and the
 * right sort, every shot's PNG in its folder and every box inside it, and
 * every code reference's `match` on its `line` (for changes still to do).
 *
 * Run from apps/run-game:
 *   npx tsx .claude/skills/polish/check.mts [<kind>-<id> ...] [--round <n>]
 *
 * With no names, every plan. The current round's (`polish-rounds.ts`) unless
 * `--round` says another. Prints each problem, and exits 1 if there are any.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { currentRound, planFiles, roundDir } from '../../../polish-rounds.ts'
import {
	AREAS,
	EFFORTS,
	ENTRY_KINDS,
	PRIORITIES,
	STATUSES,
} from '../../../src/dev/polish/types.ts'

/**
 * Things the owner made this way on purpose (SKILL.md, "On purpose"). A change
 * whose title, code references or steps match one fails the check, unless
 * it has a thread: then the owner's been asked, or has spoken.
 */
const ON_PURPOSE: { what: string; pattern: RegExp }[] = [
	{
		what: 'the purple parkrun start sign, the same on every course',
		pattern: /createParkrunSign|purple-?sign|look\.sign\b|\bsignInk\b/i,
	},
	{
		what: "minigames' name tags turning into arrows at the start",
		pattern: /\busesMarkers\b|\bTagMarker\b|\bMORPH_TICKS\b/,
	},
]

const app = path.resolve(
	path.dirname(new URL(import.meta.url).pathname),
	'../../..',
)
const args = process.argv.slice(2)
const roundAt = args.indexOf('--round')
const round = roundAt >= 0 ? Number(args[roundAt + 1]) : currentRound()
const names = roundAt >= 0 ? args.toSpliced(roundAt, 2) : args
const dir = roundDir(round)
const files = names.length
	? names.map((n) => `${n.replace(/\.json$/, '')}.json`)
	: planFiles(round)
if (!files.length) {
	console.log(`No plans in round ${round} (${path.relative(app, dir)}) yet.`)
	process.exit(0)
}

let problems = 0
for (const file of files) {
	const say: string[] = []
	const bad = (what: string) => say.push(what)
	const full = path.join(dir, file)
	if (!existsSync(full)) {
		console.log(`${file}: no such plan`)
		problems++
		continue
	}
	// biome-ignore lint/suspicious/noExplicitAny: checking an untyped file's shape is the point
	let plan: any
	try {
		plan = JSON.parse(readFileSync(full, 'utf8'))
	} catch (e) {
		console.log(`${file}: not JSON: ${(e as Error).message}`)
		problems++
		continue
	}
	const text = (v: unknown, where: string) => {
		if (typeof v !== 'string' || !v.trim()) bad(`${where}: wants some text`)
	}
	const oneOf = (v: unknown, of: readonly string[], where: string) => {
		if (!of.includes(v as string))
			bad(`${where}: ${v} isn't one of ${of.join(', ')}`)
	}

	oneOf(plan.kind, ['course', 'minigame', 'menu'], 'kind')
	text(plan.id, 'id')
	text(plan.name, 'name')
	const target = `${plan.kind}-${plan.id}`
	if (file !== `${target}.json`) bad(`file should be named ${target}.json`)
	if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.reviewed))
		bad('reviewed: wants YYYY-MM-DD')
	if (!/^[0-9a-f]{7,12}$/.test(plan.commit)) bad('commit: wants a short hash')
	text(plan.summary, 'summary')
	if (!Array.isArray(plan.fine)) bad('fine: wants a list (empty is fine)')

	const shotDir = path.join(dir, 'shots', target)
	const used = new Set<string>()
	const sizes = new Map<string, { width: number; height: number }>()
	// biome-ignore lint/suspicious/noExplicitAny: as above
	const shot = (s: any, where: string) => {
		text(s?.file, `${where}.file`)
		text(s?.caption, `${where}.caption`)
		if (typeof s?.file !== 'string') return
		used.add(s.file)
		const png = path.join(shotDir, s.file)
		if (!existsSync(png)) return bad(`${where}: no ${path.relative(app, png)}`)
		if (!sizes.has(s.file)) {
			const { width, height } = PNG.sync.read(readFileSync(png))
			sizes.set(s.file, { width, height })
		}
		if (s.box === undefined) return
		const size = sizes.get(s.file)
		const [x, y, w, h] = s.box
		if (
			!Array.isArray(s.box) ||
			s.box.length !== 4 ||
			!s.box.every(Number.isFinite) ||
			w <= 0 ||
			h <= 0
		)
			return bad(`${where}.box: wants [x, y, width, height]`)
		if (size && (x < 0 || y < 0 || x + w > size.width || y + h > size.height))
			bad(`${where}.box: goes off the ${size.width}×${size.height} image`)
	}
	if (!Array.isArray(plan.overview) || !plan.overview.length)
		bad('overview: wants a shot or two')
	else
		plan.overview.forEach((s: unknown, i: number) => shot(s, `overview[${i}]`))

	if (!Array.isArray(plan.changes)) bad('changes: wants a list')
	const ids = new Set<string>()
	for (const [i, c] of (plan.changes ?? []).entries()) {
		const at = `changes[${i}] (${c?.id ?? 'no id'})`
		if (typeof c?.id !== 'string' || !c.id.startsWith(`${target}-`))
			bad(`${at}.id: wants ${target}-<n>`)
		if (ids.has(c?.id)) bad(`${at}.id: used twice`)
		ids.add(c?.id)
		text(c?.title, `${at}.title`)
		oneOf(c?.priority, PRIORITIES, `${at}.priority`)
		oneOf(c?.area, AREAS, `${at}.area`)
		oneOf(c?.effort, EFFORTS, `${at}.effort`)
		oneOf(c?.status, STATUSES, `${at}.status`)
		text(c?.simple, `${at}.simple`)
		if (/\b[\w/]+\.(tsx?|json)\b|`/.test(c?.simple ?? ''))
			bad(`${at}.simple: has file names or code in it; keep it simple English`)
		text(c?.check, `${at}.check`)
		const said = JSON.stringify([c?.title, c?.where, c?.steps])
		// A change the owner's talked about is theirs to settle, not the check's.
		if (!c?.thread?.length)
			for (const { what, pattern } of ON_PURPOSE)
				if (pattern.test(said))
					bad(`${at}: ${what} is on purpose (SKILL.md, "On purpose"); drop it`)
		if (!Array.isArray(c?.shots) || !c.shots.length)
			bad(`${at}.shots: wants at least one`)
		else
			c.shots.forEach((s: unknown, k: number) => shot(s, `${at}.shots[${k}]`))
		if (c?.thread !== undefined && !Array.isArray(c.thread))
			bad(`${at}.thread: wants a list`)
		for (const [k, e] of (Array.isArray(c?.thread) ? c.thread : []).entries()) {
			const t = `${at}.thread[${k}]`
			oneOf(e?.by, ['owner', 'claude'], `${t}.by`)
			oneOf(e?.kind, ENTRY_KINDS, `${t}.kind`)
			text(e?.text, `${t}.text`)
			if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e?.at ?? ''))
				bad(`${t}.at: wants YYYY-MM-DDTHH:MM`)
			const owners = ['comment', 'reject', 'fine', 'accept', 'decline']
			if (e?.kind && owners.includes(e.kind) !== (e.by === 'owner'))
				bad(
					`${t}: a ${e.kind} is ${owners.includes(e.kind) ? "the owner's" : "Claude's"}`,
				)
			if (e?.status !== undefined) oneOf(e.status, STATUSES, `${t}.status`)
			if (e?.kind === 'proposal')
				oneOf(e.action, ['close', 'update'], `${t}.action`)
			if (e?.from !== undefined && !/^[\w-]+-\d+$/.test(e.from))
				bad(`${t}.from: wants a change id`)
		}
		if (!Array.isArray(c?.steps) || !c.steps.length)
			bad(`${at}.steps: wants at least one`)
		if (!Array.isArray(c?.where) || !c.where.length)
			bad(`${at}.where: wants at least one place in the code`)
		for (const [k, ref] of (c?.where ?? []).entries()) {
			const w = `${at}.where[${k}]`
			text(ref?.note, `${w}.note`)
			text(ref?.match, `${w}.match`)
			// A change made or dropped points at code as it was: it's moved on since.
			if (c?.status !== 'todo') continue
			const src = path.join(app, ref?.file ?? '')
			if (typeof ref?.file !== 'string' || !existsSync(src)) {
				bad(`${w}.file: no ${ref?.file}`)
				continue
			}
			const lines = readFileSync(src, 'utf8').split('\n')
			const line = lines[ref.line - 1]
			if (line === undefined) {
				bad(`${w}.line: ${ref.file} has only ${lines.length} lines`)
				continue
			}
			if (typeof ref.match === 'string' && !line.includes(ref.match)) {
				const found = lines
					.map((l, n) => (l.includes(ref.match) ? n + 1 : 0))
					.filter(Boolean)
				bad(
					`${w}: line ${ref.line} of ${ref.file} doesn't have "${ref.match}"${found.length ? ` (it's on ${found.slice(0, 5).join(', ')})` : ' anywhere'}`,
				)
			}
		}
	}
	if (existsSync(shotDir))
		for (const f of readdirSync(shotDir))
			if (f.endsWith('.png') && !used.has(f))
				bad(`shots/${target}/${f}: not used by the plan; delete it or use it`)

	console.log(
		say.length
			? `${file}: ${say.length} problem${say.length === 1 ? '' : 's'}\n  ${say.join('\n  ')}`
			: `${file}: fine (${plan.changes.length} change${plan.changes.length === 1 ? '' : 's'})`,
	)
	problems += say.length
}
process.exit(problems ? 1 : 0)
