/**
 * Lists every polish change the owner has said something on that Claude
 * hasn't answered yet (`needsClaude` in `src/dev/polish/types.ts`), with its
 * plan, title, simple side and whole thread, for the `polish-reply` skill.
 *
 * Run from apps/run-game:
 *   npx tsx .claude/skills/polish-reply/waiting.mts
 */
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { type PolishPlan, needsClaude } from '../../../src/dev/polish/types.ts'

const dir = path.resolve(
	path.dirname(new URL(import.meta.url).pathname),
	'../../../docs/polish',
)
let count = 0
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
	const plan = JSON.parse(
		readFileSync(path.join(dir, file), 'utf8'),
	) as PolishPlan
	for (const c of plan.changes.filter(needsClaude)) {
		count++
		console.log(`\n## ${c.id} (docs/polish/${file}, ${c.status})`)
		console.log(`${c.title} [${c.priority}, ${c.area}]`)
		console.log(`Simple: ${c.simple}`)
		for (const e of c.thread ?? [])
			console.log(
				`- ${e.at} ${e.by} ${e.kind}${e.action ? ` (${e.action})` : ''}${e.from ? ` from ${e.from}` : ''}: ${e.text}`,
			)
	}
}
console.log(
	count
		? `\n${count} change${count === 1 ? '' : 's'} waiting for an answer.`
		: 'Nothing waiting: every comment has an answer.',
)
