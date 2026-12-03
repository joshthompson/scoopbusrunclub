import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import type { Plugin } from 'vite'

/**
 * The pixel editor's side of the dev server (/run/dev/pixels, see
 * `src/dev/pixels`): it reads a sprite's PNG, writes it back when the owner
 * saves, and lists every colour in every sprite for the palette. PNGs are
 * read and written here with `pngjs`, not by the browser's canvas, so a
 * pixel comes back exactly the colour it went in: a canvas premultiplies
 * and colour-manages.
 *
 * Under /run/dev/pixels/api:
 * - `GET read?src=…` `{ file, width, height, data }`: `data` the pixels,
 *   RGBA row by row, base64. `src` is the URL the game loads the picture
 *   from on the dev server (`/run/src/assets/…`, `/run/@fs/…`), or its path
 *   from the repo's root.
 * - `POST save` `{ src, width, height, data, resize, canvas }`: writes it,
 *   the same size; or, with `resize`, as wide as it now is (a strip, with
 *   frames added or taken out: see `src/runners/strips.ts`), as tall as it
 *   was; or, with `canvas`, any size (its canvas, or its frames', made
 *   bigger or smaller in the editor's Image panel). One marked done stays
 *   done: its mark's made again, of what's saved.
 * - `GET palette` `{ colours: [{ hex, files }] }`: every colour, `#rrggbbaa`,
 *   in any PNG in the sprite folders, and how many of them it's in.
 * - `GET done` `{ marks: { [place]: { stale } } }`: the pictures marked done
 *   in the character explorer, by their place (`web:runners/adam/run.png`,
 *   which app's assets and where in them); `stale`, if it's been changed
 *   since. `POST done` `{ src, done }` marks one, or unmarks it. Kept in
 *   `docs/sprites-done.json`, each by its path and what it was when marked.
 *
 * Only PNGs already in the sprite folders (`SPRITES`), and only for this
 * computer: `pnpm dev:phones` puts the dev server on the network.
 */

const API =
	/^\/(?:run\/)?dev\/pixels\/api\/(read|save|palette|done)\/?(?:\?(.*))?$/

const repo = path.resolve(__dirname, '../..')

/** Where sprites are: the game's own, and the members' from the website. */
const SPRITES = [
	path.resolve(__dirname, 'src/assets'),
	path.resolve(repo, 'apps/web/src/assets/runners'),
]

/**
 * The website's Halloween pictures, which the Skeleton's made from: his
 * run, sit and face. Open to edit and mark done, not in the palette, which
 * would get every pumpkin and ghost.
 */
const EDITABLE = [
	...SPRITES,
	path.resolve(repo, 'apps/web/src/assets/halloween'),
]

/**
 * A picture's file from its `src`: a dev server URL, its base, `@fs` for one
 * outside the game's folder, any query or `#` crop off, or a path from the
 * repo's root. Only a PNG that's there, in a sprite folder.
 */
function fileOf(src: string, root: string, base: string) {
	let at = decodeURIComponent(src.split(/[?#]/)[0])
	if (at.startsWith(base)) at = `/${at.slice(base.length)}`
	const file = at.startsWith('/@fs/')
		? path.resolve(at.slice('/@fs'.length))
		: at.startsWith('/')
			? path.resolve(root, `.${at}`)
			: path.resolve(repo, at)
	if (!file.endsWith('.png')) throw new Error(`Not a PNG: ${src}`)
	if (!EDITABLE.some((dir) => file.startsWith(`${dir}${path.sep}`)))
		throw new Error(`Not in a sprite folder: ${src}`)
	if (!fs.existsSync(file)) throw new Error(`No such picture: ${src}`)
	return file
}

/**
 * The custom runner templates, and the file made from them (by the
 * website's `gen:custom-runner` script), which is what's read.
 */
const TEMPLATES = path.resolve(repo, 'apps/web/src/assets/runners/custom')
const GENERATED = path.join(TEMPLATES, 'pixel-data.generated.ts')
/** The templates' file made again: why not, if it wasn't. */
const regenerateTemplates = () =>
	new Promise<string | undefined>((resolve) =>
		execFile(
			'npx',
			['tsx', 'scripts/gen-custom-runner-pixels.ts'],
			{ cwd: path.resolve(repo, 'apps/web') },
			(error, _out, err) => resolve(error ? err || error.message : undefined),
		),
	)

const walk = (dir: string): string[] =>
	fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name)
		if (entry.isDirectory()) return walk(full)
		return entry.name.endsWith('.png') ? [full] : []
	})

/** Every colour in every sprite, and how many it's in; made again after a save. */
let palette: { hex: string; files: number }[] | undefined
function paletteOf() {
	if (palette) return palette
	const counts = new Map<string, number>()
	for (const file of SPRITES.flatMap(walk)) {
		const { data } = PNG.sync.read(fs.readFileSync(file))
		const here = new Set<string>()
		for (let i = 0; i < data.length; i += 4) {
			if (!data[i + 3]) continue
			here.add(`#${Buffer.from(data.subarray(i, i + 4)).toString('hex')}`)
		}
		for (const hex of here) counts.set(hex, (counts.get(hex) ?? 0) + 1)
	}
	palette = [...counts].map(([hex, files]) => ({ hex, files }))
	return palette
}

/**
 * The pictures marked done: each by its path from the repo's root, and a
 * hash of it when it was, to tell if it's changed since.
 */
const DONE = path.resolve(__dirname, 'docs/sprites-done.json')
const hashOf = (file: string) =>
	createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 16)
/** A picture's place, as the pages name it: which app's assets, and where in them. */
const placeOf = (file: string) =>
	`${file.includes(`${path.sep}apps${path.sep}web${path.sep}`) ? 'web' : 'game'}:${file.split(`${path.sep}src${path.sep}assets${path.sep}`).pop()?.split(path.sep).join('/')}`
function readDone(): Record<string, string> {
	try {
		return JSON.parse(fs.readFileSync(DONE, 'utf8'))
	} catch {
		return {}
	}
}
function writeDone(done: Record<string, string>) {
	const sorted = Object.fromEntries(
		Object.entries(done).sort(([a], [b]) => a.localeCompare(b)),
	)
	fs.writeFileSync(DONE, `${JSON.stringify(sorted, null, '\t')}\n`)
}
/** Every mark, by place: stale if the picture's changed since (one gone isn't one). */
function marks() {
	const out: Record<string, { stale: boolean }> = {}
	for (const [at, hash] of Object.entries(readDone())) {
		const file = path.resolve(repo, at)
		if (!fs.existsSync(file)) continue
		out[placeOf(file)] = { stale: hashOf(file) !== hash }
	}
	return out
}

async function body(req: import('node:http').IncomingMessage) {
	let text = ''
	for await (const chunk of req) text += chunk
	return JSON.parse(text || '{}')
}

export const spriteEditor: Plugin = {
	name: 'sprite-editor',
	apply: 'serve',
	configureServer(server) {
		server.middlewares.use(async (req, res, next) => {
			const [, what, query] = req.url?.match(API) ?? []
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
			const { root, base } = server.config
			try {
				if (what === 'palette') return reply(200, { colours: paletteOf() })
				if (what === 'done') {
					if (req.method === 'POST') {
						const { src, done } = await body(req)
						const file = fileOf(String(src), root, base)
						const all = readDone()
						const at = path.relative(repo, file).split(path.sep).join('/')
						if (done) all[at] = hashOf(file)
						else delete all[at]
						writeDone(all)
					}
					return reply(200, { marks: marks() })
				}
				if (what === 'read') {
					const src = new URLSearchParams(query).get('src') ?? ''
					const file = fileOf(src, root, base)
					const png = PNG.sync.read(fs.readFileSync(file))
					return reply(200, {
						file: path.relative(repo, file),
						width: png.width,
						height: png.height,
						data: png.data.toString('base64'),
					})
				}
				if (req.method !== 'POST') return reply(405, { error: 'POST only' })
				const { src, width, height, data, resize, canvas } = await body(req)
				const file = fileOf(String(src), root, base)
				const was = PNG.sync.read(fs.readFileSync(file))
				const size = (n: unknown) =>
					Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 4096
				if (
					!size(width) ||
					!size(height) ||
					(height !== was.height && !canvas) ||
					(width !== was.width && !resize && !canvas)
				)
					throw new Error(
						`It's ${was.width}×${was.height}, not ${width}×${height}`,
					)
				const pixels = Buffer.from(String(data), 'base64')
				if (pixels.length !== width * height * 4)
					throw new Error(
						`${width}×${height} needs ${width * height * 4} bytes`,
					)
				const png = new PNG({ width, height })
				pixels.copy(png.data)
				// Saving doesn't change whether it's done: one marked done (and not
				// changed since) is still done, as it's saved now.
				const all = readDone()
				const at = path.relative(repo, file).split(path.sep).join('/')
				const wasDone = all[at] === hashOf(file)
				fs.writeFileSync(file, PNG.sync.write(png))
				if (wasDone) {
					all[at] = hashOf(file)
					writeDone(all)
				}
				palette = undefined
				// A custom runner template: read by the website and the game from
				// a file made from them, made again.
				if (path.dirname(file) === TEMPLATES) {
					const failed = await regenerateTemplates()
					if (failed)
						return reply(200, {
							saved: path.relative(repo, file),
							warning: `Saved, but ${path.basename(GENERATED)} wasn't made again: ${failed}`,
						})
				}
				return reply(200, { saved: path.relative(repo, file) })
			} catch (error) {
				return reply(400, { error: (error as Error).message })
			}
		})
	},
}
