/**
 * Draws the share image, `public/og-image.png` (the picture a link to the
 * game shows in a chat or a post: the `og:image` in index.html), by
 * screenshotting /run/dev/share (`src/dev/share/page.tsx`): it starts the
 * dev server, has a muted headless Chrome (`CHROME` for another binary)
 * take the picture over the DevTools protocol, once its font and pictures
 * are in and the runners are under way, and stops them both again.
 *
 * Who's running is picked at random, as on the menus: run it again for
 * another five.
 *
 * Usage: npx tsx scripts/draw-share-image.ts
 */
import { type ChildProcess, spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createServer } from 'vite'

const root = path.resolve(import.meta.dirname, '..')
const out = path.join(root, 'public/og-image.png')
const CHROME =
	process.env.CHROME ??
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
/** How long the scene runs before the picture's taken: the pack well under way. */
const SETTLE_MS = 4000

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

interface Reply {
	result?: Record<string, unknown> & {
		exceptionDetails?: { text: string; exception?: { description?: string } }
	}
	error?: { message: string }
}

/** A DevTools protocol connection: `send` a command, get its reply. */
async function connect(url: string) {
	const sock = new WebSocket(url)
	await new Promise((ok, fail) => {
		sock.onopen = ok
		sock.onerror = fail
	})
	let next = 0
	const pending = new Map<number, (reply: Reply) => void>()
	sock.onmessage = (e) => {
		const m = JSON.parse(String(e.data))
		pending.get(m.id)?.(m)
		pending.delete(m.id)
	}
	const send = (method: string, params: object = {}) =>
		new Promise<Reply>((resolve) => {
			const id = ++next
			pending.set(id, resolve)
			sock.send(JSON.stringify({ id, method, params }))
		})
	return { send, close: () => sock.close() }
}

const server = await createServer({
	root,
	configFile: path.join(root, 'vite.config.ts'),
	// Whatever port's free: the game's own may be in use.
	server: { port: 0, strictPort: false },
	logLevel: 'warn',
})
const profile = mkdtempSync(path.join(os.tmpdir(), 'share-image-'))
let chrome: ChildProcess | undefined
try {
	await server.listen()
	const url = server.resolvedUrls?.local[0]
	if (!url) throw new Error('The dev server has no address.')

	const debug = 9300 + Math.floor(Math.random() * 500)
	chrome = spawn(
		CHROME,
		[
			'--headless=new',
			'--mute-audio',
			'--hide-scrollbars',
			`--remote-debugging-port=${debug}`,
			`--user-data-dir=${profile}`,
			'about:blank',
		],
		{ stdio: 'ignore' },
	)
	let pageWs: string | undefined
	for (let i = 0; i < 50 && !pageWs; i++) {
		await sleep(200)
		try {
			const targets = await (
				await fetch(`http://127.0.0.1:${debug}/json/list`)
			).json()
			pageWs = targets.find(
				(t: { type: string }) => t.type === 'page',
			)?.webSocketDebuggerUrl
		} catch {}
	}
	if (!pageWs) throw new Error('Chrome never came up.')
	const page = await connect(pageWs)
	await page.send('Page.enable')
	// --mute-audio doesn't reach a Mac's speech (AGENTS.md): silenced, in case.
	await page.send('Page.addScriptToEvaluateOnNewDocument', {
		source: 'try { SpeechSynthesis.prototype.speak = function () {} } catch {}',
	})
	await page.send('Emulation.setDeviceMetricsOverride', {
		width: 1200,
		height: 630,
		deviceScaleFactor: 1,
		mobile: false,
	})
	await page.send('Page.navigate', { url: `${url}dev/share` })

	// In: the page drawn, its font, and every picture in it.
	const ready = await page.send('Runtime.evaluate', {
		expression: `(async () => {
			for (let i = 0; i < 300 && !document.querySelector('.share-title'); i++)
				await new Promise((r) => setTimeout(r, 100))
			if (!document.querySelector('.share-title')) throw new Error('The page never drew.')
			await document.fonts.ready
			await Promise.all([...document.images].map((img) => img.decode().catch(() => {})))
		})()`,
		awaitPromise: true,
	})
	const thrown = ready.result?.exceptionDetails
	if (thrown) throw new Error(thrown.exception?.description ?? thrown.text)
	await sleep(SETTLE_MS)

	const shot = await page.send('Page.captureScreenshot', {
		format: 'png',
		clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 },
	})
	const data = shot.result?.data
	if (typeof data !== 'string')
		throw new Error(shot.error?.message ?? 'No screenshot.')
	writeFileSync(out, Buffer.from(data, 'base64'))
	page.close()
	console.log(`Wrote ${path.relative(root, out)}`)
} finally {
	chrome?.kill()
	await server.close()
	rmSync(profile, { recursive: true, force: true })
}
