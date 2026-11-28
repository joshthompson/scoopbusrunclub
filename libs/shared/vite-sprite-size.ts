import fs from 'node:fs'
import type { Plugin } from 'vite'

/**
 * A PNG's size, read when it's built: `import size from './x.png?size'` is
 * `{ width, height }`, in pixels, from the picture's header. For a strip
 * whose frames are however many fit in the picture, not however many the
 * code says (see `apps/web/src/utils/strips.ts` and
 * `apps/run-game/src/runners/strips.ts`): a frame added in the pixel editor,
 * it plays, without a line of code changing.
 *
 * In the website's and the game's Vite configs, built and served both.
 * Served, the dev server's watching the picture, so saving it wider makes
 * its size again, and reloads what's using it.
 */
export const spriteSize: Plugin = {
	name: 'sprite-size',
	enforce: 'pre',
	load(id) {
		const [file, query] = id.split('?')
		if (query !== 'size' || !file.endsWith('.png')) return
		this.addWatchFile(file)
		// A PNG's width and height are its IHDR's first eight bytes, after the
		// eight-byte signature and the chunk's length and type.
		const header = Buffer.alloc(24)
		const fd = fs.openSync(file, 'r')
		try {
			fs.readSync(fd, header, 0, 24, 0)
		} finally {
			fs.closeSync(fd)
		}
		const size = {
			width: header.readUInt32BE(16),
			height: header.readUInt32BE(20),
		}
		return `export default ${JSON.stringify(size)}`
	},
}
