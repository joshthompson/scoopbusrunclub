/**
 * What Claude's working on in the polish plans, for /run/dev/polish's
 * spinners (`Working` in `src/dev/polish/types.ts`). Node only: used by the dev server
 * (`vite-polish-review.ts`) and by `.claude/skills/polish/working.mts`, never
 * by the page, which asks the dev server.
 *
 * One file per thing, `docs/polish/working/<id>.json`, so Claudes working
 * side by side never write the same file. A marker is dropped when the Claude
 * that set it has exited, and after `MAX_AGE` whatever happens, so one that's
 * never cleared can't spin for ever.
 */
import fs from 'node:fs'
import path from 'node:path'
import type { Working } from './src/dev/polish/types'

export const WORKING_DIR = path.resolve(
	path.dirname(new URL(import.meta.url).pathname),
	'docs/polish/working',
)
const MAX_AGE = 3 * 60 * 60 * 1000

const fileOf = (id: string) => {
	if (!/^(course|minigame|menu)-[\w-]+$/.test(id))
		throw new Error(`Not a part or change id: ${id}`)
	return path.join(WORKING_DIR, `${id}.json`)
}

const alive = (pid: number) => {
	try {
		process.kill(pid, 0)
		return true
	} catch (error) {
		// EPERM: it's there, just not ours to signal.
		return (error as NodeJS.ErrnoException).code === 'EPERM'
	}
}

const stale = (w: Working) =>
	Date.now() - Date.parse(w.since) > MAX_AGE ||
	Number.isNaN(Date.parse(w.since)) ||
	(w.pid !== undefined && !alive(w.pid))

/** Everything being worked on now, oldest first. Stale markers are removed as they're found. */
export function readWorking(): Working[] {
	if (!fs.existsSync(WORKING_DIR)) return []
	const list: Working[] = []
	for (const name of fs.readdirSync(WORKING_DIR)) {
		if (!name.endsWith('.json')) continue
		const file = path.join(WORKING_DIR, name)
		try {
			const w = JSON.parse(fs.readFileSync(file, 'utf8')) as Working
			if (stale(w)) fs.rmSync(file, { force: true })
			else list.push(w)
		} catch {
			// Half written, or gone since the listing: next time.
		}
	}
	return list.sort((a, b) => a.since.localeCompare(b.since))
}

export function startWorking(
	id: string,
	doing: Working['doing'],
	who: { pid?: number; session?: string } = {},
) {
	const w: Working = { id, doing, since: new Date().toISOString(), ...who }
	fs.mkdirSync(WORKING_DIR, { recursive: true })
	// Written whole then renamed in, so a reader never sees half of it.
	const file = fileOf(id)
	fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(w, null, '\t')}\n`)
	fs.renameSync(`${file}.tmp`, file)
	return w
}

export function stopWorking(id: string) {
	const file = fileOf(id)
	const had = fs.existsSync(file)
	fs.rmSync(file, { force: true })
	return had
}

/** Clears every marker that matches: a session's, or a process's. Returns their ids. */
export function stopWorkingWhere(match: (w: Working) => boolean) {
	const ids = readWorking()
		.filter(match)
		.map((w) => w.id)
	for (const id of ids) stopWorking(id)
	return ids
}
