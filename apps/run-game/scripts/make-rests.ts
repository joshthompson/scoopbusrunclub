/**
 * Makes the members' and the bonus runners' rests from their stand poses
 * and their recipes (see `src/runners/rest.ts`): `src/assets/rest/<member>.png`
 * and `src/assets/runners/<who>/rest.png`, each a strip of frames, the
 * stand pose's size. Only for whoever has a recipe of their own; made again
 * every time, since the recipe's where they're drawn.
 *
 * Usage: npx tsx scripts/make-rests.ts [who…]
 */
import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { RESTS, restStrip } from '../src/runners/rest'

const assets = path.resolve(import.meta.dirname, '../src/assets')
const only = process.argv.slice(2)

/** Who to make one for: their stand pose, and where their rest goes. */
const everyone = [
	...readdirSync(path.join(assets, 'stand'))
		.filter((file) => file.endsWith('.png'))
		.map((file) => {
			const who = file.replace(/\.png$/, '')
			return {
				who,
				stand: path.join(assets, 'stand', file),
				rest: path.join(assets, 'rest', file),
			}
		}),
	...readdirSync(path.join(assets, 'runners'))
		.filter((who) => existsSync(path.join(assets, 'runners', who, 'stand.png')))
		.map((who) => ({
			who,
			stand: path.join(assets, 'runners', who, 'stand.png'),
			rest: path.join(assets, 'runners', who, 'rest.png'),
		})),
]

mkdirSync(path.join(assets, 'rest'), { recursive: true })
for (const { who, stand, rest } of everyone) {
	if (only.length && !only.includes(who)) continue
	const recipe = RESTS[who]
	if (!recipe) continue
	const strip = restStrip(PNG.sync.read(readFileSync(stand)), recipe)
	const png = new PNG({ width: strip.width, height: strip.height })
	png.data = Buffer.from(strip.data)
	writeFileSync(rest, PNG.sync.write(png))
	console.log(
		`${who}: ${recipe.frames.length + 1} frames, ${path.relative(assets, rest)}`,
	)
}
