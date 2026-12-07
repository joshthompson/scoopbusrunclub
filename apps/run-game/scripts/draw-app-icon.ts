/**
 * Draws the game's own icons into `public/`, for a phone's home screen
 * (`apple-touch-icon` in index.html) and an Android's (`manifest.webmanifest`):
 * SCOOP BUS RUN, a word a line, SCOOP 80% of the icon across, lettered like
 * the title screen's logo (`Logo` in `src/ui/Menu.tsx`): Remi Pop, bus red,
 * a white outline and an ink drop shadow; in the middle of the icon, in
 * the game's sky, standing on its path.
 *
 * The sky and the path are painted a pixel at a time, in the game's cells
 * of 2. The name's a font, so a muted headless Chrome letters it (`CHROME`
 * for another binary), unsmoothed, on a clear page, and it's laid over
 * them, in the middle, and the path's put under its foot. Change it and run it again.
 *
 * Usage: npx tsx scripts/draw-app-icon.ts
 */
import { execFileSync } from 'node:child_process'
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { PNG } from 'pngjs'

const out = path.resolve(import.meta.dirname, '../public')
const FONT = path.resolve(
	import.meta.dirname,
	'../src/assets/fonts/remi-pop.woff2',
)
const CHROME =
	process.env.CHROME ??
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** The game's sky, its grass and its path (the website's palette, in `src/styles.css`). */
const SKY = '#5ae2ff'
const CLOUD = '#ffffff'
const CLOUD_SHADE = '#e3f7fb'
const GRASS = '#77a15d'
const GRASS_LIT = '#8bb36f'
const GRASS_DARK = '#61864a'
const DIRT = '#d1a671'
const DIRT_LIT = '#e3c08f'
const DIRT_DARK = '#ad855a'

/** A cell of the scene, in pixels: the game's. */
const CELL = 2
/** The road, on a 180 px icon: the grass behind it, it, and its near edge's lip. */
const BACK_GRASS = 6
const PATH = 18
const LIP = 4

/**
 * On a 180 px icon: the name's size, SCOOP 80% of the icon across, and its
 * lines' spacing: each line's letters 39 px tall, so their outlines just
 * clear each other's.
 */
const NAME_SIZE = 46
const NAME_LINE = 44
/** The logo's outline and drop shadow, at the logo's 76 px scaled to the name's size. */
const OUTLINE = 2
const SHADOW = { x: 3, y: 4 }

/** A picture, a row of `[r, g, b]` at a time. */
type Pixels = [number, number, number][][]

const rgb = (hex: string): [number, number, number] => [
	Number.parseInt(hex.slice(1, 3), 16),
	Number.parseInt(hex.slice(3, 5), 16),
	Number.parseInt(hex.slice(5, 7), 16),
]

function fill(
	px: Pixels,
	x: number,
	y: number,
	w: number,
	h: number,
	colour: string,
) {
	const c = rgb(colour)
	for (let j = Math.max(0, y); j < Math.min(px.length, y + h); j++)
		for (let i = Math.max(0, x); i < Math.min(px.length, x + w); i++)
			px[j][i] = c
}

/** A cloud, flat on the bottom, puffed up on top, shaded along its base: in cells. */
function cloud(px: Pixels, x: number, y: number) {
	const c = (cx: number, cy: number, w: number, h: number, colour: string) =>
		fill(px, x + cx * CELL, y + cy * CELL, w * CELL, h * CELL, colour)
	c(3, 0, 5, 1, CLOUD)
	c(2, 1, 8, 1, CLOUD)
	c(9, 1, 4, 1, CLOUD)
	c(0, 2, 15, 2, CLOUD)
	c(0, 4, 15, 1, CLOUD_SHADE)
}

/**
 * The name, lettered by Chrome as the logo is, on a clear page: `size` px
 * across, `scale` of the 180 px icon's, from the page's top.
 */
function letterName(size: number, scale: number) {
	const dir = mkdtempSync(path.join(os.tmpdir(), 'app-icon-'))
	try {
		const o = OUTLINE * scale
		const outline = [-o, 0, o]
			.flatMap((x) => [-o, 0, o].map((y) => [x, y]))
			.filter(([x, y]) => x || y)
			.map(([x, y]) => `${x}px ${y}px 0 #fff`)
		const shadow = `${SHADOW.x * scale}px ${SHADOW.y * scale}px 0 rgba(15, 31, 41, 0.5)`
		const html = `<!doctype html><style>
			@font-face { font-family: 'Remi Pop'; src: url('${pathToFileURL(FONT)}') format('woff2'); }
			html, body { margin: 0; background: transparent; }
			div {
				font: ${NAME_SIZE * scale}px/${NAME_LINE * scale}px 'Remi Pop';
				-webkit-font-smoothing: none;
				color: #e0382f;
				width: ${size}px;
				text-align: center;
				text-shadow: ${[...outline, shadow].join(', ')};
			}
		</style><div>SCOOP<br>BUS<br>RUN</div>`
		writeFileSync(path.join(dir, 'name.html'), html)
		const shot = path.join(dir, 'name.png')
		// Headless Chrome draws nothing in a window much smaller: the name's
		// in the top left of it, as wide as the icon.
		const window = Math.max(size, 600)
		execFileSync(
			CHROME,
			[
				'--headless',
				'--mute-audio',
				'--disable-gpu',
				'--hide-scrollbars',
				'--force-device-scale-factor=1',
				'--default-background-color=00000000',
				`--user-data-dir=${path.join(dir, 'profile')}`,
				'--virtual-time-budget=3000',
				`--window-size=${window},${window}`,
				`--screenshot=${shot}`,
				pathToFileURL(path.join(dir, 'name.html')).href,
			],
			{ stdio: 'ignore' },
		)
		return PNG.sync.read(readFileSync(shot))
	} finally {
		rmSync(dir, { recursive: true, force: true })
	}
}

/** The scene, `size` px square: `size / 180` of the iPhone's icon. */
function scene(size: number) {
	const scale = size / 180
	const px: Pixels = Array.from({ length: size }, () =>
		Array.from({ length: size }, () => rgb(SKY)),
	)

	// The name in the middle of the icon, both ways: its letters and their
	// outline, not counting the see-through shadow, off to one side of them.
	const name = letterName(size, scale)
	let [left, right, top, bottom, foot] = [name.width, 0, name.height, 0, 0]
	for (let i = 0; i < name.data.length; i += 4) {
		const [r, g, , a] = name.data.subarray(i, i + 4)
		if (a !== 255) continue
		const x = (i / 4) % name.width
		const y = Math.floor(i / 4 / name.width)
		left = Math.min(left, x)
		right = Math.max(right, x)
		top = Math.min(top, y)
		bottom = Math.max(bottom, y)
		// The letters themselves, red, not their outline.
		if (r > 200 && g < 100) foot = Math.max(foot, y)
	}
	const across = Math.round((size - (right - left + 1)) / 2) - left
	const down = Math.round((size - (bottom - top + 1)) / 2) - top

	// The road under it, the name standing on it as the runners do: its
	// letters' foot on the middle of the path, their outline and shadow on
	// it, below; grass behind it, and its near edge's lip, and grass below.
	const pathTop = foot + down - Math.round((PATH * scale) / 2)
	const lip = pathTop + Math.round(PATH * scale)
	const sky = pathTop - Math.round(BACK_GRASS * scale)

	// The sky, paler up high, in steps, and a cloud either side of BUS.
	fill(px, 0, 0, size, 6, '#cdfbff')
	fill(px, 0, 6, size, 4, '#a3f2ff')
	fill(px, 0, 10, size, 4, '#7ceaff')
	const busLine = down + Math.round(NAME_LINE * scale * 1.5)
	cloud(px, 2, busLine - 16)
	cloud(px, size - 32, busLine + 6)

	fill(px, 0, sky, size, pathTop - sky, GRASS)
	fill(px, 0, sky, size, CELL, GRASS_LIT)
	fill(px, 0, pathTop, size, lip - pathTop, DIRT)
	fill(px, 0, lip, size, Math.round(LIP * scale), DIRT_DARK)
	const below = lip + Math.round(LIP * scale)
	fill(px, 0, below, size, size - below, GRASS)
	fill(px, 0, below, size, CELL, GRASS_LIT)
	fill(px, 0, below + 3 * CELL, size, size, GRASS_DARK)
	// A few stones along the path, each a shadow under it and a glint on top.
	for (let x = 6, n = 0; x < size; x += 26, n++) {
		const y = pathTop + 3 + ((n * 5) % 10)
		fill(px, x, y, 4, CELL, DIRT_LIT)
		fill(px, x, y + CELL, 4, CELL, DIRT_DARK)
	}

	// The name over the sky, its shadow see-through as the logo's is.
	for (let j = 0; j < size; j++)
		for (let i = 0; i < size; i++) {
			const from = j - down
			if (from < 0 || from >= name.height || i < across) continue
			const at = (from * name.width + i - across) * 4
			const a = name.data[at + 3] / 255
			if (!a) continue
			px[j][i] = px[j][i].map((under, c) =>
				Math.round(under + (name.data[at + c] - under) * a),
			) as [number, number, number]
		}
	return px
}

/** Writes the picture as a PNG `size` across, a pixel as near `size / its size` as it'll go. */
function write(px: Pixels, size: number, file: string) {
	const png = new PNG({ width: size, height: size })
	const n = px.length
	for (let y = 0; y < size; y++)
		for (let x = 0; x < size; x++) {
			const [r, g, b] =
				px[Math.floor((y * n) / size)][Math.floor((x * n) / size)]
			png.data.set([r, g, b, 255], (y * size + x) * 4)
		}
	writeFileSync(path.join(out, file), PNG.sync.write(png))
	console.log(`Wrote public/${file}`)
}

mkdirSync(out, { recursive: true })
// iOS's: 180 px.
write(scene(180), 180, 'icon-180.png')
// Android's: 192 px, and a big one from the same picture.
const android = scene(192)
write(android, 192, 'icon-192.png')
write(android, 512, 'icon-512.png')
