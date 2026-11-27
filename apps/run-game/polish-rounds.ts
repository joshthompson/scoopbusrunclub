/**
 * Polish rounds: each pass over the whole game is a round, with its own
 * plans and shots in `docs/polish/round-<n>/`. The highest round is the
 * current one, the one reviews write, the owner comments on, and Claude
 * answers. Earlier rounds are history: shown read-only on /run/dev/polish,
 * and read by reviews for what the owner settled then.
 *
 * Node only: used by the dev server (`vite-polish-review.ts`) and the
 * `polish` and `polish-reply` skills' scripts. The page globs the folders.
 */
import fs from 'node:fs'
import path from 'node:path'

export const POLISH_DIR = path.resolve(
	path.dirname(new URL(import.meta.url).pathname),
	'docs/polish',
)

/** Every round there's a folder for, oldest first. */
export function rounds() {
	if (!fs.existsSync(POLISH_DIR)) return []
	return fs
		.readdirSync(POLISH_DIR)
		.map((name) => name.match(/^round-(\d+)$/)?.[1])
		.filter((n) => n !== undefined)
		.map(Number)
		.sort((a, b) => a - b)
}

/** The round being worked on now: the highest. */
export function currentRound() {
	const all = rounds()
	if (!all.length) throw new Error('No docs/polish/round-<n>/ folder yet')
	return all[all.length - 1]
}

/** A round's folder: its plans, and its `shots/`. The current round's by default. */
export const roundDir = (round = currentRound()) =>
	path.join(POLISH_DIR, `round-${round}`)

/** A round's plan files' names (`<kind>-<id>.json`). */
export const planFiles = (round = currentRound()) => {
	const dir = roundDir(round)
	return fs.existsSync(dir)
		? fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
		: []
}
