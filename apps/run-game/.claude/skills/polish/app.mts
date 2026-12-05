/**
 * The real game, driven: a menu's recipe from `src/dev/polish/menus.ts` (or
 * a steps file of your own) played through in a muted headless Chrome,
 * screenshotting as it goes.
 *
 * Run from apps/run-game:
 *   npx tsx .claude/skills/polish/app.mts <menu-id> <out-dir>
 *   npx tsx .claude/skills/polish/app.mts --steps <file.js> <out-dir>
 *   npx tsx .claude/skills/polish/app.mts --list
 *
 * Shots go to `<out-dir>/<name>.png`, with `<out-dir>/shots.json` listing
 * each one and its caption. A steps file is the body of an async function
 * given `d`, a `Driver` (see menus.ts): `await d.click('Single Player');
 * await d.shot('select', 'The runner grid')`.
 *
 * It starts its own Vite dev server unless `PORT` names one already running,
 * and a muted headless Chrome (`CHROME` for another binary) with a throwaway
 * profile in the scratchpad; both are gone when it ends, however it ends.
 * `DENSITY=2` gives it a screen of 2 pixels to the page's, as a Mac's or a
 * phone's (1 otherwise).
 */
import { type ChildProcess, spawn } from 'node:child_process'
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { type Driver, MENUS, recipeFor } from '../../../src/dev/polish/menus.ts'

/** Modules the game loads lazily, warmed up before a recipe runs. */
const LAZY = [
	'/run/src/multiplayer/Party.tsx',
	'/run/src/multiplayer/Joined.tsx',
	'/run/src/multiplayer/TestPodium.tsx',
	'/run/src/multiplayer/Pad.tsx',
	'/run/src/multiplayer/Mirror.tsx',
	'/run/src/draw/DebugMenu.tsx',
]

const args = process.argv.slice(2)
if (args[0] === '--list') {
	for (const menu of MENUS) console.log(`${menu.id.padEnd(18)} ${menu.name}`)
	console.log('course:<id>        A course, run for real (ids in src/courses)')
	console.log('minigame:<id>      A minigame, played on your own against bots')
	process.exit(0)
}
const stepsAt = args.indexOf('--steps')
const stepsFile = stepsAt >= 0 ? args.splice(stepsAt, 2)[1] : undefined
// A steps file takes no target: one given too would be read as the out-dir,
// and the shots would land in `./<target>/`.
if (stepsFile && args.length !== 1) {
	console.error('--steps takes no target: app.mts --steps <file.js> <out-dir>')
	process.exit(1)
}
const [target, outArg] = stepsFile ? [undefined, args[0]] : args
const recipe = target ? recipeFor(target) : undefined
if ((!stepsFile && !recipe) || !outArg) {
	console.error(
		target && !recipe
			? `No menu ${target}. Menus: ${MENUS.map((m) => m.id).join(', ')}, or course:<id>, minigame:<id>`
			: 'Usage: app.mts <menu-id | course:<id> | minigame:<id>> <out-dir> | --steps <file.js> <out-dir> | --list',
	)
	process.exit(1)
}
const app = path.resolve(
	path.dirname(new URL(import.meta.url).pathname),
	'../../..',
)
const out = path.resolve(outArg)
mkdirSync(out, { recursive: true })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Every shot on one sheet, two across, each shrunk to fit a 480 × 270 cell
 * and labelled by its place in `shots.json`: to look over them all at once.
 */
function contactSheet(files: string[]) {
	const CELL = { width: 480, height: 270 }
	const GAP = 4
	const rows = Math.ceil(files.length / 2)
	const sheet = new PNG({
		width: CELL.width * 2 + GAP,
		height: rows * (CELL.height + GAP),
	})
	files.forEach((file, k) => {
		const im = PNG.sync.read(readFileSync(path.join(out, file)))
		const scale = Math.max(im.width / CELL.width, im.height / CELL.height)
		const ox = (k % 2) * (CELL.width + GAP)
		const oy = Math.floor(k / 2) * (CELL.height + GAP)
		for (let y = 0; y < CELL.height; y++)
			for (let x = 0; x < CELL.width; x++) {
				const sx = Math.floor(x * scale)
				const sy = Math.floor(y * scale)
				if (sx >= im.width || sy >= im.height) continue
				const from = (sy * im.width + sx) * 4
				const to = ((oy + y) * sheet.width + ox + x) * 4
				for (let c = 0; c < 4; c++) sheet.data[to + c] = im.data[from + c]
			}
	})
	writeFileSync(path.join(out, 'sheet.png'), PNG.sync.write(sheet))
	console.log(
		`${path.join(out, 'sheet.png')}: ${files.join(', ')} (left to right, top to bottom)`,
	)
}

/** A reply from Chrome: the fields read here. */
type Reply = {
	result?: {
		data?: string
		targetId?: string
		browserContextId?: string
		result?: { value?: unknown; description?: string }
		exceptionDetails?: { exception?: { description?: string }; text?: string }
	}
	error?: { message: string }
}

/** One DevTools connection: a page's, or the browser's. */
async function connect(url: string) {
	const sock = new WebSocket(url)
	await new Promise((ok, fail) => {
		sock.onopen = ok
		sock.onerror = fail
	})
	let next = 0
	const pending = new Map<number, (v: Reply) => void>()
	const errors: string[] = []
	sock.onmessage = (e) => {
		const m = JSON.parse(String(e.data))
		if (m.id && pending.has(m.id)) {
			pending.get(m.id)?.(m)
			pending.delete(m.id)
		}
		if (m.method === 'Runtime.exceptionThrown')
			errors.push(
				m.params.exceptionDetails?.exception?.description?.split('\n')[0] ??
					m.params.exceptionDetails?.text,
			)
	}
	const send = (method: string, params: object = {}) =>
		new Promise<Reply>((r) => {
			const i = ++next
			pending.set(i, r)
			sock.send(JSON.stringify({ id: i, method, params }))
		})
	return { send, errors, close: () => sock.close() }
}

/** Key names to what CDP needs to send them as a real press. */
function keyInfo(key: string) {
	const named: Record<string, [string, number, string?]> = {
		Enter: ['Enter', 13, '\r'],
		Escape: ['Escape', 27],
		ArrowUp: ['ArrowUp', 38],
		ArrowDown: ['ArrowDown', 40],
		ArrowLeft: ['ArrowLeft', 37],
		ArrowRight: ['ArrowRight', 39],
		PageUp: ['PageUp', 33],
		PageDown: ['PageDown', 34],
		Backspace: ['Backspace', 8],
		Tab: ['Tab', 9],
		' ': ['Space', 32, ' '],
	}
	const [code, keyCode, text] = named[key] ?? [
		/^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key,
		key.toUpperCase().charCodeAt(0),
		key,
	]
	return { key, code, windowsVirtualKeyCode: keyCode, text }
}

let vite: ChildProcess | undefined
let chrome: ChildProcess | undefined
// The profile at the scratchpad's top, if `out` is in one, where AGENTS.md's
// sweep finds any a crash leaves behind; else beside `out`.
const profile = mkdtempSync(
	path.join(
		out.match(/^(.*\/scratchpad)(\/|$)/)?.[1] ?? path.dirname(out),
		'chrome-',
	),
)
const shots: {
	file: string
	caption: string
	width: number
	height: number
}[] = []
try {
	let port = Number(process.env.PORT ?? 0)
	if (!port) {
		port = 3400 + Math.floor(Math.random() * 500)
		vite = spawn('npx', ['vite', '--port', String(port), '--strictPort'], {
			cwd: app,
			stdio: 'ignore',
			detached: true,
		})
	}
	const origin = `http://localhost:${port}`
	const base = `${origin}/run/`
	for (let i = 0; ; i++) {
		if (i > 160) throw new Error(`No dev server at ${base}`)
		try {
			if ((await fetch(base)).ok) break
		} catch {}
		await sleep(250)
	}

	const debug = 9300 + Math.floor(Math.random() * 500)
	chrome = spawn(
		process.env.CHROME ??
			'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
		[
			'--headless=new',
			'--mute-audio',
			// Scroll bars shown, as players see them: the game draws its own.
			'--autoplay-policy=no-user-gesture-required',
			`--remote-debugging-port=${debug}`,
			`--user-data-dir=${profile}`,
			'about:blank',
		],
		{ stdio: 'ignore' },
	)
	let browserWs: string | undefined
	for (let i = 0; i < 50 && !browserWs; i++) {
		await sleep(200)
		try {
			browserWs = (
				await (await fetch(`http://127.0.0.1:${debug}/json/version`)).json()
			).webSocketDebuggerUrl
		} catch {}
	}
	if (!browserWs) throw new Error('Chrome never came up')
	const browser = await connect(browserWs)

	/** A new tab in a browser context of its own (its own localStorage), driven. */
	async function tab(
		at: string,
		view = { width: 960, height: 540, mobile: false },
	): Promise<Driver> {
		const { result: ctx } = await browser.send('Target.createBrowserContext')
		const { result: made } = await browser.send('Target.createTarget', {
			url: 'about:blank',
			browserContextId: ctx?.browserContextId,
		})
		const page = await connect(
			`ws://127.0.0.1:${debug}/devtools/page/${made?.targetId}`,
		)
		const { send } = page
		await send('Page.enable')
		// --mute-audio doesn't reach speech: a Mac's own speech service says it,
		// out loud (Feed Me's mountain, Scoop Slam's commentators). Silenced.
		await send('Page.addScriptToEvaluateOnNewDocument', {
			source:
				'try { SpeechSynthesis.prototype.speak = function () {} } catch {}',
		})
		await send('Runtime.enable')
		await send('Network.setCacheDisabled', { cacheDisabled: true })
		let size = view
		const setSize = async (width: number, height: number, mobile = false) => {
			size = { width, height, mobile }
			await send('Emulation.setDeviceMetricsOverride', {
				width,
				height,
				deviceScaleFactor: Number(process.env.DENSITY ?? 1),
				mobile,
			})
			await send('Emulation.setTouchEmulationEnabled', { enabled: mobile })
		}
		await setSize(view.width, view.height, view.mobile)

		const evaluate = async <T,>(js: string): Promise<T> => {
			// An expression if it parses as one, else a function body.
			const src = JSON.stringify(js)
			const res = await send('Runtime.evaluate', {
				expression: `(async () => {
					const AsyncFunction = (async () => {}).constructor
					let f
					try { f = new AsyncFunction('return (' + ${src} + '\\n)') } catch { f = new AsyncFunction(${src}) }
					return await f()
				})()`,
				awaitPromise: true,
				returnByValue: true,
			})
			const thrown = res.result?.exceptionDetails
			if (thrown) throw new Error(thrown.exception?.description ?? thrown.text)
			return res.result?.result?.value as T
		}
		const front = () =>
			browser.send('Target.activateTarget', { targetId: made?.targetId })
		/**
		 * A label to a page function scoring a candidate's text: 2 exact, 1
		 * starting with it, 0 not it. Strings match with or without the
		 * selected item's "→ ", a number or an icon in front.
		 */
		const matcher = (label: string | RegExp) =>
			typeof label === 'string'
				? `(t) => { const L = ${JSON.stringify(label)}; const all = [t, t.replace(/^[^\\p{L}]+/u, '')]; return all.includes(L) ? 2 : all.some((x) => x.startsWith(L)) ? 1 : 0 }`
				: `(t) => ${label.toString()}.test(t) ? 2 : 0`
		const clickables = `[...document.querySelectorAll('button, a, [role=button], input[type=checkbox], label')].filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.height && getComputedStyle(el).visibility !== 'hidden' })`

		const goto = async (where: string) => {
			await send('Page.navigate', { url: new URL(where, base).href })
			// Vite bundles new deps the first time and reloads: wait it out.
			for (let i = 0; i < 60; i++) {
				await sleep(250)
				const ready = await evaluate<boolean>(
					`document.readyState === 'complete' && !!document.querySelector('#root, body')?.children.length`,
				).catch(() => false)
				if (ready) break
			}
			await sleep(1500)
		}
		/** The middle of the best match for `label` on screen, or a throw listing what's there. */
		const find = async (label: string | RegExp) => {
			const at = await evaluate<{ x: number; y: number } | string>(`
				const text = (el) => (el.innerText || el.getAttribute('aria-label') || el.title || '').trim().replace(/\\s+/g, ' ')
				const els = ${clickables}
				const score = ${matcher(label)}
				const el = els.find((el) => score(text(el)) === 2) ?? els.find((el) => score(text(el)) === 1)
				if (!el) return 'Nothing to click matching ' + ${JSON.stringify(String(label))} + '. On screen: ' + els.map((el) => JSON.stringify(text(el).slice(0, 40))).join(', ')
				el.scrollIntoView({ block: 'nearest' })
				const r = el.getBoundingClientRect()
				return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
			`)
			if (typeof at === 'string') throw new Error(at)
			return at
		}
		const d: Driver = {
			goto,
			async click(label) {
				const at = await find(label)
				await front()
				for (const type of ['mousePressed', 'mouseReleased'])
					await send('Input.dispatchMouseEvent', {
						type,
						...at,
						button: 'left',
						clickCount: 1,
					})
				await sleep(400)
			},
			async touch(label, holdMs = 100) {
				const at = await find(label)
				await front()
				await send('Input.dispatchTouchEvent', {
					type: 'touchStart',
					touchPoints: [at],
				})
				await sleep(holdMs)
				await send('Input.dispatchTouchEvent', {
					type: 'touchEnd',
					touchPoints: [],
				})
				await sleep(300)
			},
			async type(text) {
				await front()
				await send('Input.insertText', { text })
				await sleep(200)
			},
			async key(key, hold = 80) {
				await d.hold(key)
				await sleep(hold)
				await d.release(key)
				await sleep(250)
			},
			async hold(key) {
				await front()
				const info = keyInfo(key)
				await send('Input.dispatchKeyEvent', {
					type: info.text ? 'keyDown' : 'rawKeyDown',
					...info,
				})
			},
			async release(key) {
				await front()
				const { text: _, ...info } = keyInfo(key)
				await send('Input.dispatchKeyEvent', { type: 'keyUp', ...info })
			},
			wait: sleep,
			async waitFor(text, timeout = 15000) {
				const test =
					typeof text === 'string'
						? `document.body.innerText.includes(${JSON.stringify(text)})`
						: `${text.toString()}.test(document.body.innerText)`
				for (let t = 0; t < timeout; t += 250) {
					if (await evaluate<boolean>(test).catch(() => false)) return
					await sleep(250)
				}
				throw new Error(
					`Never saw ${text} on screen. It says: ${(await d.text()).slice(0, 400)}`,
				)
			},
			run: evaluate,
			text: () => evaluate<string>('document.body.innerText'),
			async buttons() {
				return evaluate<string[]>(
					`${clickables}.map((el) => (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ')).filter(Boolean)`,
				)
			},
			async shot(name, caption) {
				await front()
				const pic = await send('Page.captureScreenshot', { format: 'png' })
				const file = `${name}.png`
				writeFileSync(
					path.join(out, file),
					Buffer.from(pic.result?.data ?? '', 'base64'),
				)
				shots.push({ file, caption, width: size.width, height: size.height })
				console.log(`${path.join(out, file)}  ${caption}`)
			},
			size: setSize,
			tab: (at2, view2) => tab(at2, view2),
			errors: page.errors,
		}
		await goto(at)
		return d
	}

	const first = await tab('')
	// The lazily loaded screens, loaded once up front: on a cold server, Vite
	// finds their dependencies the first time and reloads every page,
	// which would throw a recipe back to the title halfway through.
	await first.run(
		`Promise.all(${JSON.stringify(LAZY)}.map((m) => import(m).catch(() => {})))`,
	)
	await sleep(2500)
	await first.goto('')
	if (recipe) await recipe(first)
	else {
		const body = readFileSync(path.resolve(stepsFile as string), 'utf8')
		const fn = new Function('d', `return (async () => { ${body} })()`) as (
			d: Driver,
		) => Promise<void>
		await fn(first)
	}
	if (shots.length) contactSheet(shots.map((shot) => shot.file))
	if (first.errors.length)
		console.log(`Errors in the page:\n  ${first.errors.join('\n  ')}`)
	browser.close()
} finally {
	writeFileSync(
		path.join(out, 'shots.json'),
		`${JSON.stringify(shots, null, '\t')}\n`,
	)
	chrome?.kill()
	if (vite?.pid) {
		try {
			process.kill(-vite.pid)
		} catch {}
	}
	await sleep(300)
	rmSync(profile, { recursive: true, force: true })
}
