/**
 * Tells /run/dev/polish what Claude's working on, so the change, and its part
 * in the list, show a spinner till it's done (`Working` in
 * `src/dev/polish/types.ts`).
 *
 * Run from apps/run-game:
 *   npx tsx .claude/skills/polish/working.mts start <id> ... [--doing making|answering|reviewing]
 *   npx tsx .claude/skills/polish/working.mts done <id> ...
 *   npx tsx .claude/skills/polish/working.mts list
 *
 * An id is a change's (`course-slopes-1`) or, for a review, a part's
 * (`course-slopes`). `--doing` is `making` by default.
 *
 * `stop-hook` is for Claude Code's Stop hook (`.claude/settings.json` at the
 * repo root): it reads the hook's input and clears whatever that session
 * left marked, so nothing spins once Claude has finished replying.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { roundDir } from '../../../polish-rounds.ts'
import {
	readWorking,
	startWorking,
	stopWorking,
	stopWorkingWhere,
} from '../../../polish-working.ts'
import { DOINGS, type Working } from '../../../src/dev/polish/types.ts'

/** A warning for an id that matches nothing in the current round, which is likely a typo. */
function unknown(id: string) {
	const plans = roundDir()
	if (existsSync(path.join(plans, `${id}.json`))) return
	const key = id.replace(/-\d+$/, '')
	if (key === id) return // A part with no plan yet: its first review.
	const file = path.join(plans, `${key}.json`)
	const plan = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
	if (!plan?.changes.some((c: { id: string }) => c.id === id))
		console.warn(
			`Note: no change ${id} in ${path.relative(process.cwd(), file)}`,
		)
}

const [command, ...rest] = process.argv.slice(2)
const doingAt = rest.indexOf('--doing')
const doing = (doingAt >= 0 ? rest[doingAt + 1] : 'making') as Working['doing']
const ids =
	doingAt < 0 ? rest : rest.filter((_, i) => i !== doingAt && i !== doingAt + 1)

if (command === 'start') {
	if (!DOINGS.includes(doing))
		throw new Error(`--doing is one of ${DOINGS.join(', ')}`)
	const pid = Number(process.env.CLAUDE_PID) || undefined
	const session = process.env.CLAUDE_CODE_SESSION_ID || undefined
	for (const id of ids) {
		unknown(id)
		startWorking(id, doing, { pid, session })
		console.log(`Working on ${id} (${doing})`)
	}
} else if (command === 'done') {
	for (const id of ids)
		console.log(stopWorking(id) ? `Done with ${id}` : `${id} wasn't marked`)
} else if (command === 'list') {
	const list = readWorking()
	for (const w of list) console.log(`${w.id}  ${w.doing} since ${w.since}`)
	if (!list.length) console.log('Nothing')
} else if (command === 'stop-hook') {
	let input = ''
	for await (const chunk of process.stdin) input += chunk
	const session = JSON.parse(input || '{}').session_id
	if (session) stopWorkingWhere((w) => w.session === session)
} else {
	console.error(
		'Usage: working.mts start <id> ... [--doing making|answering|reviewing] | done <id> ... | list',
	)
	process.exit(1)
}
