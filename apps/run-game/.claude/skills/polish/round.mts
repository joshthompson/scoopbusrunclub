/**
 * Polish rounds (`polish-rounds.ts`): which is current, and starting the next.
 *
 * Run from apps/run-game:
 *   npx tsx .claude/skills/polish/round.mts        # the current round and its folder
 *   npx tsx .claude/skills/polish/round.mts next   # start a new round
 *
 * Start a new round only when the owner asks: once there is one, the last
 * round's plans are read-only and every part's waiting to be reviewed again.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
	currentRound,
	planFiles,
	roundDir,
	rounds,
} from '../../../polish-rounds.ts'

const show = (round: number) =>
	path.relative(process.cwd(), roundDir(round)) || '.'

if (process.argv[2] === 'next') {
	const round = (rounds().at(-1) ?? 0) + 1
	mkdirSync(roundDir(round), { recursive: true })
	// So git keeps the folder while it's empty.
	writeFileSync(path.join(roundDir(round), '.gitkeep'), '')
	console.log(`Started round ${round}: ${show(round)}/`)
} else if (process.argv[2]) {
	console.error('Usage: round.mts [next]')
	process.exit(1)
} else {
	const round = currentRound()
	const earlier = rounds().filter((r) => r < round)
	console.log(
		`Round ${round}: ${show(round)}/ (${planFiles(round).length} plans so far)`,
	)
	if (earlier.length)
		console.log(
			`Earlier, read-only: ${earlier.map((r) => `${show(r)}/`).join(', ')}`,
		)
}
