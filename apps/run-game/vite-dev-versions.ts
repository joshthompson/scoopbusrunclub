import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { type Plugin, type ViteDevServer, version as viteVersion } from 'vite'
import type { Versions } from './src/dev/versions'

/**
 * What the game's running on, for the debug menu (see `DebugMenu`):
 * `GET /run/dev/versions` answers with the versions of ScoopJS, Solid, Vite
 * and Node, the repo's commit, and when the dev server started.
 *
 * ScoopJS's is the version the dev server is serving the page, which isn't
 * always the one installed: a dev server keeps serving the copy it first
 * resolved, so one that was running when ScoopJS was updated goes on
 * serving the old one until it's restarted. Both are given, so the menu can
 * say when they differ.
 *
 * Dev only (`apply: 'serve'`): there's no such path in a build.
 */

const PATH = /^\/(?:run\/)?dev\/versions\/?(?:\?.*)?$/

/** The package.json of the package `file` is in: the nearest up from it with a name. */
function packageOf(file: string) {
	let dir = path.dirname(file)
	for (;;) {
		const json = path.join(dir, 'package.json')
		if (fs.existsSync(json)) {
			const pkg = JSON.parse(fs.readFileSync(json, 'utf8'))
			if (pkg.name) return { dir, pkg }
		}
		const up = path.dirname(dir)
		if (up === dir) return undefined
		dir = up
	}
}

/** `git` run in `dir`, its output trimmed; undefined if it fails. */
function git(dir: string, ...args: string[]) {
	try {
		return execFileSync('git', ['-C', dir, ...args], {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore'],
		}).trim()
	} catch {
		return undefined
	}
}

/** The file `id` (a bare import) resolves to for the game, as the dev server serves it. */
async function served(server: ViteDevServer, id: string) {
	const root = server.config.root
	const importer = path.join(root, 'src/draw/RaceView.tsx')
	// What the page was actually given, if it's loaded the race: what
	// RaceView imports. Otherwise what it would be given.
	const raceView = server.moduleGraph.getModuleById(importer)
	for (const mod of raceView?.importedModules ?? [])
		if (mod.file && packageOf(mod.file)?.pkg.name === packageName(id))
			return mod.file
	const file = (await server.pluginContainer.resolveId(id, importer))?.id.split(
		'?',
	)[0]
	// Not pre-bundled into the dev server's cache, where it isn't in its package.
	return file && packageOf(file)?.pkg.name === packageName(id)
		? file
		: undefined
}

/** The package `id` names: `scoopjs` is installed as `@joshthompson/scoopjs`. */
const packageName = (id: string) =>
	id === 'scoopjs' ? '@joshthompson/scoopjs' : id

async function versionsOf(
	server: ViteDevServer,
	started: Date,
): Promise<Versions> {
	const root = server.config.root
	const own = JSON.parse(
		fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
	)
	const scoopFile = await served(server, 'scoopjs')
	const scoop = scoopFile ? packageOf(scoopFile) : undefined
	const linked =
		scoop && !scoop.dir.includes(`${path.sep}node_modules${path.sep}`)
			? {
					dir: scoop.dir,
					commit: git(scoop.dir, 'rev-parse', '--short', 'HEAD'),
				}
			: undefined
	const installedJson = path.join(root, 'node_modules/scoopjs/package.json')
	// Pre-bundled by the dev server, so served from its cache: the one
	// installed is the one it's bundled from.
	const solidJson = path.join(root, 'node_modules/solid-js/package.json')
	const branch = git(root, 'rev-parse', '--abbrev-ref', 'HEAD')
	const commit = git(root, 'rev-parse', '--short', 'HEAD')
	const changed = git(root, 'status', '--porcelain')
	return {
		scoopjs: {
			serving: scoop?.pkg.version,
			linked,
			installed: fs.existsSync(installedJson)
				? JSON.parse(fs.readFileSync(installedJson, 'utf8')).version
				: undefined,
			wanted: own.dependencies?.scoopjs?.replace(
				/^npm:@joshthompson\/scoopjs@/,
				'',
			),
		},
		solid: fs.existsSync(solidJson)
			? JSON.parse(fs.readFileSync(solidJson, 'utf8')).version
			: undefined,
		vite: viteVersion,
		node: process.version,
		git:
			branch && commit
				? {
						branch,
						commit,
						changed: changed ? changed.split('\n').length : 0,
					}
				: undefined,
		serverStarted: started.toISOString(),
	}
}

export const devVersions: Plugin = {
	name: 'dev-versions',
	apply: 'serve',
	configureServer(server) {
		const started = new Date()
		server.middlewares.use(async (req, res, next) => {
			if (!req.url?.match(PATH)) return next()
			res.setHeader('Content-Type', 'application/json')
			res.setHeader('Cache-Control', 'no-store')
			try {
				res.end(JSON.stringify(await versionsOf(server, started)))
			} catch (error) {
				res.statusCode = 500
				res.end(JSON.stringify({ error: String(error) }))
			}
		})
	},
}
