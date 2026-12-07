/**
 * Draws the rests (see `src/runners/rest.ts`) of everyone whose frames are
 * cells changed by hand over their stand pose, in `scripts/rests/*.ts`:
 * each a strip of frames, as wide as their stand pose, into
 * `src/assets/rest/<member>.png` or `src/assets/runners/<who>/rest.png`.
 * Their stand pose is the first frame, as it is; then a breath out, a
 * blink, a toe up, and their own fidget's two.
 *
 * Usage: npx tsx scripts/draw-rests.ts [who…]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { Cells } from '../src/runners/rest'
import { RESTS } from '../src/runners/rest'
import { bonusA } from './rests/bonusA'
import { bonusB } from './rests/bonusB'
import type { RestDraw } from './rests/kit'
import { members } from './rests/members'

const assets = path.resolve(import.meta.dirname, '../src/assets')
const only = process.argv.slice(2)

for (const draw of [...members, ...bonusA, ...bonusB] as RestDraw[]) {
	if (only.length && !only.includes(draw.id)) continue
	const isMember = existsSync(path.join(assets, 'stand', `${draw.id}.png`))
	const stand = path.join(
		assets,
		isMember ? 'stand' : `runners/${draw.id}`,
		isMember ? `${draw.id}.png` : 'stand.png',
	)
	const out = isMember
		? path.join(assets, 'rest', `${draw.id}.png`)
		: path.join(assets, 'runners', draw.id, 'rest.png')
	const png = PNG.sync.read(readFileSync(stand))
	const base = new Cells(png)
	const f = draw.frames
	const frames = [base, f.settle, f.blink, f.tap, f.fidgetA, f.fidgetB].map(
		(frame, n) => {
			if (n === 0) return base
			const c = base.copy()
			;(frame as (c: Cells) => void)(c)
			return c
		},
	)
	if (frames.length - 1 !== RESTS[draw.id]?.frames.length)
		throw new Error(`${draw.id}: RESTS has a different number of frames`)
	const width = png.width * frames.length
	const strip = new PNG({ width, height: png.height })
	frames.forEach((frame, n) => {
		for (let y = 0; y < png.height; y++)
			Buffer.from(frame.data.buffer, y * png.width * 4, png.width * 4).copy(
				strip.data,
				(y * width + n * png.width) * 4,
			)
	})
	mkdirSync(path.dirname(out), { recursive: true })
	writeFileSync(out, PNG.sync.write(strip))
	console.log(
		`${draw.id}: ${frames.length} frames, ${path.relative(assets, out)}`,
	)
}
