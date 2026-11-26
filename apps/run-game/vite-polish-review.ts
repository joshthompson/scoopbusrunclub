import { type ChildProcess, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import {
	readWorking,
	startWorking,
	stopWorking,
	stopWorkingWhere,
} from './polish-working'
import {
	type Entry,
	type PolishPlan,
	needsClaude,
} from './src/dev/polish/types'

/**
 * The talk on /run/dev/polish, like a pull request review: the owner comments
 * on changes, or rejects them as on purpose, then sends them all at once.
 * This writes them into the plans' `thread`s, takes the owner's yes or no to
 * Claude's proposals, and can start Claude on the `polish-reply` skill to
 * answer them.
 *
 * Under /run/dev/polish/api:
 * - `POST send` `{ comments: [{ change, kind: 'comment' | 'reject', text }] }`
 * - `POST proposal` `{ change, accept }`: an accepted close closes the change
 *   then and there; an accepted update is a comment for Claude to act on.
 * - `POST claude` starts Claude answering; `GET claude` says how it's going.
 * - `GET working` lists what Claude's working on (`polish-working.ts`),
 *   for the page's spinners; `POST working` `{ id }` clears one by hand.
 *
 * Dev only (`apply: 'serve'`), and only for this computer: `pnpm dev:phones`
 * puts the dev server on the network, and nobody else should be writing
 * plans or starting Claude.
 */

const API =
	/^\/(?:run\/)?dev\/polish\/api\/(send|proposal|claude|working)\/?(?:\?.*)?$/
const DIR = path.resolve(__dirname, 'docs/polish')

/** The skill Claude follows, and what it may do without asking. */
const PROMPT =
	'Follow .claude/skills/polish-reply/SKILL.md: answer every comment waiting on the polish plans.'
const TOOLS = [
	'Read',
	'Edit',
	'Write',
	'Glob',
	'Grep',
	'Bash(npx tsx .claude/skills/polish/check.mts:*)',
	'Bash(git rev-parse:*)',
	'Bash(npx tsx .claude/skills/polish-reply/waiting.mts)',
	'Bash(npx tsx .claude/skills/polish/working.mts:*)',
	'Bash(date:*)',
]

/** Now, as `YYYY-MM-DDTHH:MM` in local time. */
function now() {
	const d = new Date()
	const p = (n: number) => String(n).padStart(2, '0')
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/** The plan a change is in, from its id (`<kind>-<id>-<n>`). */
function planOf(changeId: string) {
	const key = changeId.replace(/-\d+$/, '')
	const file = path.join(DIR, `${key}.json`)
	if (!/^[\w-]+$/.test(key) || !fs.existsSync(file))
		throw new Error(`No plan for ${changeId}`)
	const plan = JSON.parse(fs.readFileSync(file, 'utf8')) as PolishPlan
	const change = plan.changes.find((c) => c.id === changeId)
	if (!change) throw new Error(`No change ${changeId} in ${key}.json`)
	return { file, plan, change }
}

const save = (file: string, plan: PolishPlan) =>
	fs.writeFileSync(file, `${JSON.stringify(plan, null, '\t')}\n`)

/** Claude's run, if one's been started since the dev server was. */
const run: {
	child?: ChildProcess
	started?: string
	finished?: string
	exit?: number | null
	/** The last thing Claude said while working, then its closing report. */
	said?: string
	error?: string
} = {}

function startClaude(cwd: string) {
	if (run.child) throw new Error('Claude is already answering')
	Object.assign(run, {
		started: now(),
		finished: undefined,
		exit: undefined,
		said: 'Starting…',
		error: undefined,
	})
	const child = spawn(
		'claude',
		[
			'-p',
			PROMPT,
			'--permission-mode',
			'acceptEdits',
			'--allowedTools',
			...TOOLS,
			'--output-format',
			'stream-json',
			'--verbose',
		],
		{ cwd, stdio: ['ignore', 'pipe', 'pipe'] },
	)
	run.child = child
	// Spinning on each change it's about to answer from the start, whether or
	// not it remembers to say so itself, till it exits.
	const pid = child.pid
	if (pid)
		for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
			const plan = JSON.parse(
				fs.readFileSync(path.join(DIR, file), 'utf8'),
			) as PolishPlan
			for (const c of plan.changes.filter(needsClaude))
				startWorking(c.id, 'answering', { pid })
		}
	let buffer = ''
	child.stdout?.on('data', (chunk: Buffer) => {
		buffer += chunk.toString()
		const lines = buffer.split('\n')
		buffer = lines.pop() ?? ''
		for (const line of lines) {
			try {
				const event = JSON.parse(line)
				if (event.type === 'result' && typeof event.result === 'string')
					run.said = event.result
				else if (event.type === 'assistant')
					for (const block of event.message?.content ?? [])
						if (block.type === 'text' && block.text.trim())
							run.said = block.text.trim()
			} catch {}
		}
	})
	let stderr = ''
	child.stderr?.on('data', (chunk: Buffer) => {
		stderr = (stderr + chunk.toString()).slice(-2000)
	})
	child.on('error', (e) => {
		run.error = `Couldn't start Claude: ${e.message}. Is the \`claude\` command installed?`
	})
	child.on('close', (code) => {
		run.child = undefined
		if (pid) stopWorkingWhere((w) => w.pid === pid)
		run.finished = now()
		run.exit = code
		if (code && !run.error) run.error = stderr.trim() || `Claude exited ${code}`
	})
}

const status = () => ({
	running: !!run.child,
	started: run.started,
	finished: run.finished,
	exit: run.exit,
	said: run.said,
	error: run.error,
})

async function body(req: import('node:http').IncomingMessage) {
	let text = ''
	for await (const chunk of req) text += chunk
	return JSON.parse(text || '{}')
}

export const polishReview: Plugin = {
	name: 'polish-review',
	apply: 'serve',
	configureServer(server) {
		server.middlewares.use(async (req, res, next) => {
			const what = req.url?.match(API)?.[1]
			if (!what) return next()
			const reply = (code: number, data: unknown) => {
				res.statusCode = code
				res.setHeader('Content-Type', 'application/json')
				res.setHeader('Cache-Control', 'no-store')
				res.end(JSON.stringify(data))
			}
			const from = req.socket.remoteAddress ?? ''
			if (!/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(from))
				return reply(403, { error: 'Only from this computer' })
			try {
				if (what === 'working') {
					if (req.method === 'POST') stopWorking(String((await body(req)).id))
					return reply(200, readWorking())
				}
				if (what === 'claude') {
					if (req.method === 'POST') startClaude(server.config.root)
					return reply(200, status())
				}
				if (req.method !== 'POST') return reply(405, { error: 'POST only' })
				const data = await body(req)

				if (what === 'send') {
					const comments: { change: string; kind: string; text: string }[] =
						data.comments ?? []
					const at = now()
					// Grouped by plan, so each file's read and written once.
					const files = new Map<string, PolishPlan>()
					for (const { change: id, kind, text } of comments) {
						if (kind !== 'comment' && kind !== 'reject')
							throw new Error(`A comment can't be a ${kind}`)
						if (!text?.trim()) continue
						const key = id.replace(/-\d+$/, '')
						const found = planOf(id)
						const plan = files.get(found.file) ?? found.plan
						files.set(found.file, plan)
						const change = plan.changes.find((c) => c.id === id)
						if (!change) throw new Error(`No change ${id} in ${key}.json`)
						const entry: Entry = { by: 'owner', kind, text: text.trim(), at }
						change.thread = [...(change.thread ?? []), entry]
					}
					for (const [file, plan] of files) save(file, plan)
					return reply(200, { saved: comments.length })
				}

				// A yes or a no to Claude's proposal.
				const { file, plan, change } = planOf(String(data.change))
				const proposal = change.thread?.at(-1)
				if (proposal?.kind !== 'proposal')
					throw new Error(`${change.id} has no proposal waiting`)
				const entry: Entry = data.accept
					? proposal.action === 'close'
						? {
								by: 'owner',
								kind: 'accept',
								text: 'Yes, close it.',
								at: now(),
								status: 'skipped',
							}
						: {
								by: 'owner',
								kind: 'comment',
								text: 'Yes, update it as you suggest.',
								at: now(),
							}
					: {
							by: 'owner',
							kind: 'decline',
							text: 'No, keep it as it is.',
							at: now(),
						}
				if (entry.status) change.status = entry.status
				change.thread = [...(change.thread ?? []), entry]
				save(file, plan)
				return reply(200, { ok: true })
			} catch (error) {
				reply(400, { error: (error as Error).message })
			}
		})
	},
}
