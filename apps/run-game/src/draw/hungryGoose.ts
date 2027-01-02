import type { JSX } from '@solidjs/web'
import {
	type DrawPainting,
	createController,
	createObjectSignal,
} from 'scoopjs'
import flapDown from '../assets/flyers/goose-wings-down.png'
import flapUp from '../assets/flyers/goose-wings-up.png'
import {
	EGG,
	EGG_HEIGHT,
	EGG_WIDTH,
	FARM_GRASS_SHADE,
	GOLDEN_EGG,
	GOOSE,
	GOOSE_HEIGHT,
	GOOSE_WIDTH,
} from '../courses/kit/farmScenery'
import { RUNNER_SCALE, VIEW_HEIGHT } from '../game/constants'
import type { World } from '../game/world'
import { TEAM_NAMES } from '../minigames/beachVolleyball'
import {
	EGG_R,
	FIELD_LEFT,
	FIELD_TOP,
	GOOSE_STANDS,
	GOOSE_X,
	LAY_FLAP,
	LOOK_DOWN,
	NEST_COLOURS,
	RIM,
	SEEN_WIDTH,
	STEAL_TICKS,
	gooseOf,
	groundY,
	nestSpan,
} from '../minigames/hungryGoose'
import { textCells, textRuns } from './art/memoryDunk'
import { cellBatch } from './paint/cellBatch'
import { paintPicture } from './paint/picture'

/** A pixel, as everything's drawn: 2 px. */
const CELL = 2
const snap = (n: number) => Math.round(n / CELL) * CELL
/** How much of the world the screen shows, up and down, zoomed out. */
const SEEN_HEIGHT = VIEW_HEIGHT * 2

/** Straw: lit, its own, shaded, and the dark inside of the nest. */
const STRAW_LIT = '#ecd27a'
const STRAW = '#d4b056'
const STRAW_SHADE = '#a8843a'
const STRAW_DARK = '#6e5426'
/** The boards' posts and frames. */
const POST = '#7a5230'
const POST_LIT = '#a2703f'
const BOARD_EDGE = '#f6f1e6'
/** How high a nest's front is drawn, over the bottom of the eggs in it. */
const FRONT = 8

/** How high its board is over a nest, and how big, its lettering and its score. */
const BOARD_UP = 150
const BOARD_W = 132
const BOARD_H = 104
const NAME_CELL = 4
const SCORE_CELL = 7
/** How long a score that's just changed shows it, for: yellow and a size bigger, up; dimmer and a touch smaller, down. */
const BUMP_FOR = 14
/** A score that's dropped, dimmed: on Red's board, and Blue's. */
const DROPPED = ['#ffb0a8', '#a8c0ff']

/** How wide the bar over a thief is, filling as they get the egg out. */
const STEAL_BAR = 52

/** How often the goose honks, and pecks, stood there, and for how long. */
const HONK_EVERY = 170
const HONK_FOR = 22
const PECK_EVERY = 230
const PECK_FOR = 30

/** The clouds drifting over: [how far across, how high, how big, how fast]. */
const CLOUDS: [number, number, number, number][] = [
	[100, -420 + LOOK_DOWN, 1.2, 0.12],
	[620, -330 + LOOK_DOWN, 1.5, 0.08],
	[1100, -460 + LOOK_DOWN, 1, 0.15],
	[1500, -250 + LOOK_DOWN, 1.3, 0.1],
	[300, -180 + LOOK_DOWN, 0.9, 0.18],
	[1800, -400 + LOOK_DOWN, 1, 0.11],
	[860, -120 + LOOK_DOWN, 0.8, 0.14],
]
/** Geese flying over, a V of them, every so often, and how long they take to cross; how big each is drawn, and how far apart. */
const FLOCK_EVERY = 1100
const FLOCK_CROSSES = 700
const FLOCK_SCALE = 4
const FLOCK_GAP = 60

/** The band of turf under the field, down to the screen's bottom: where its first row is, how many rows, how far apart, how far apart along them, and how far each thing in it is shaken from its place. */
const TURF_TOP = 560
const TURF_ROWS = 4
const TURF_ROW = 40
const TURF_STEP = 24
const TURF_SHAKE_X = 12
const TURF_SHAKE_Y = 8
/** Its darker patches: how far across the field each starts, as a share of it, which row it's in, and how wide. */
const TURF_PATCHES: [number, number, number][] = [
	[0.14, 0, 100],
	[0.47, 2, 70],
	[0.78, 1, 90],
]
const TURF_PATCH = '#5d9a41'
/** Its flowers' heads: daisies, buttercups and pink ones. */
const FLOWER_HEADS = ['#f6f1e6', '#ffd23f', '#e8707a']

/** A number from a place, the same every time. */
const hash = (x: number, y: number) => {
	let h = Math.imul(x * 374761393 + y * 668265263, 1274126177)
	h ^= h >>> 13
	return ((h >>> 0) % 1000) / 1000
}

/**
 * Hungry Hungry Goose, drawn: the giant goose on her mound, pecking and
 * honking occasionally, flapping as she lays, turned the way she's facing;
 * each team's nest, a bowl of straw, its back behind the eggs lying in it
 * and its front over them, and a board on a post behind it with their
 * score; and the eggs, wherever they are, carried ones up over heads.
 * Nothing, if the world's not a game of it.
 */
export function createHungryGoose(world: World) {
	if (world.minigame?.id !== 'hungry-goose') return []
	const show = gooseOf(world)
	if (!show) return []

	/** One picture over the whole field, in the world's own x and y. */
	const layer = (
		id: string,
		type: string,
		paint: (
			ctx: CanvasRenderingContext2D,
			now: number,
			image: DrawPainting['image'],
		) => void,
	) =>
		createController({
			init: () => ({
				id,
				type,
				...createObjectSignal(FIELD_LEFT, 'x'),
				...createObjectSignal(FIELD_TOP, 'y'),
				...createObjectSignal({} as JSX.CSSProperties, 'style'),
				width: () => SEEN_WIDTH,
				height: () => SEEN_HEIGHT,
			}),
			draw({ ctx, image }) {
				// Read the tick, so it's painted again every one.
				const now = world.ticks()
				ctx.save()
				ctx.translate(-FIELD_LEFT, -FIELD_TOP)
				paint(ctx, now, image)
				ctx.restore()
			},
		})

	/** An egg, its middle at `x`, `y`: turned a quarter at a time as it rolls. */
	const egg = (
		ctx: CanvasRenderingContext2D,
		image: DrawPainting['image'],
		x: number,
		y: number,
		golden: boolean,
		spin: number,
	) => {
		const quarter = ((Math.round(spin / (Math.PI / 2)) % 4) + 4) % 4
		ctx.save()
		ctx.translate(snap(x), snap(y))
		ctx.rotate((quarter * Math.PI) / 2)
		paintPicture(
			ctx,
			image,
			golden ? GOLDEN_EGG : EGG,
			-EGG_WIDTH / 2,
			-EGG_HEIGHT / 2 - 1,
			EGG_WIDTH,
			EGG_HEIGHT,
		)
		ctx.restore()
	}

	// Up in the sky: big clouds drifting by, and occasionally a V of geese
	// flying over, the giant one's little cousins.
	const sky = layer('goose-sky', 'scenery', (ctx, now, image) => {
		const cells = cellBatch(ctx)
		const wide = SEEN_WIDTH + 600
		for (const [x0, y, size, speed] of CLOUDS) {
			const x = FIELD_LEFT - 300 + ((((x0 + now * speed) % wide) + wide) % wide)
			const c = size * 8
			const puff = (dx: number, dy: number, w: number, h: number) => {
				cells.fillStyle = '#ffffff'
				cells.fillRect(
					snap(x + dx * c),
					snap(y + dy * c),
					snap(w * c),
					snap(h * c),
				)
			}
			puff(0, 2, 12, 3)
			puff(2, 0.5, 5, 3)
			puff(6, -0.5, 4, 4)
			puff(9, 1, 2.5, 2.5)
			cells.fillStyle = '#dceaf3'
			cells.fillRect(snap(x), snap(y + 4.4 * c), snap(12 * c), snap(0.6 * c))
		}
		cells.flush()
		const t = now % FLOCK_EVERY
		if (t >= FLOCK_CROSSES) return
		const lead = FIELD_LEFT - 200 + ((SEEN_WIDTH + 400) * t) / FLOCK_CROSSES
		const w = 18 * FLOCK_SCALE
		const h = 14 * FLOCK_SCALE
		for (let k = 0; k < 5; k++) {
			const back = Math.ceil(k / 2)
			const side = k % 2 ? -1 : 1
			const x = lead - back * FLOCK_GAP
			const y =
				-360 +
				LOOK_DOWN +
				side * back * FLOCK_GAP * 0.5 +
				Math.sin((now + k * 9) / 14) * 3
			const up = Math.floor((now + k * 5) / 10) % 2 === 0
			// Flying right: their pictures face left.
			ctx.save()
			ctx.translate(snap(x), snap(y))
			ctx.scale(-1, 1)
			paintPicture(ctx, image, up ? flapUp : flapDown, -w / 2, -h / 2, w, h)
			ctx.restore()
		}
	})

	// Under the field, the front of it: tufts of long grass, a few flowers,
	// and darker patches of turf.
	const turf = layer('goose-turf', 'scenery', (ctx) => {
		const cells = cellBatch(ctx)
		const rect = (x: number, y: number, w: number, h: number, c: string) => {
			cells.fillStyle = c
			cells.fillRect(snap(x), snap(y), snap(w), snap(h))
		}
		// Each patch stepped in at its ends, top and bottom, so it's no box.
		for (const [share, row, w] of TURF_PATCHES) {
			const x = FIELD_LEFT + SEEN_WIDTH * share
			const y = TURF_TOP + row * TURF_ROW + 14
			rect(x + 8, y, w - 16, 12, TURF_PATCH)
			rect(x, y + 4, w, 4, TURF_PATCH)
		}
		for (let x0 = FIELD_LEFT; x0 < FIELD_LEFT + SEEN_WIDTH; x0 += TURF_STEP)
			for (let row = 0; row < TURF_ROWS; row++) {
				const y0 = TURF_TOP + row * TURF_ROW
				const what = hash(x0, y0)
				const x = x0 + (hash(y0, x0) * 2 - 1) * TURF_SHAKE_X
				const y = y0 + (hash(x0 + 1, y0) * 2 - 1) * TURF_SHAKE_Y
				if (what < 0.55) {
					// A tuft: three blades, the middle one tallest.
					rect(x, y - 8, 2, 8, FARM_GRASS_SHADE)
					rect(x + 4, y - 12, 2, 12, FARM_GRASS_SHADE)
					rect(x + 8, y - 8, 2, 8, FARM_GRASS_SHADE)
				} else if (what < 0.62) {
					// A flower: a stalk, and a head on it.
					const head =
						FLOWER_HEADS[Math.floor(hash(y0 + 1, x0) * FLOWER_HEADS.length)]
					rect(x + 2, y - 6, 2, 6, FARM_GRASS_SHADE)
					rect(x, y - 10, 6, 2, head)
					rect(x + 2, y - 12, 2, 6, head)
				}
			}
		cells.flush()
	})

	// Each nest's score as last seen (as it is now, so nothing flashes on being
	// drawn mid-game), when it last changed, and whether it went up.
	const seen: [number, number] = [show.nests[0], show.nests[1]]
	const changed: [number, number] = [-BUMP_FOR, -BUMP_FOR]
	const rose: [boolean, boolean] = [true, true]

	// Behind everyone: the goose, the nests' boards and backs, and every egg
	// that's not carried; and the nests' fronts, over the eggs in them.
	const behind = layer('goose-field', 'boost', (ctx, now, image) => {
		for (const team of [0, 1]) {
			if (show.nests[team] === seen[team]) continue
			rose[team] = show.nests[team] > seen[team]
			changed[team] = now
			seen[team] = show.nests[team]
		}
		// The goose: flapping, laying; honking occasionally; pecking; stood.
		const laying = now - show.laidAt < LAY_FLAP
		const honking = (now + 40) % HONK_EVERY < HONK_FOR
		const pecking = (now + 100) % PECK_EVERY < PECK_FOR
		const pose = laying
			? GOOSE.lay
			: honking
				? GOOSE.honk
				: pecking
					? GOOSE.peck
					: GOOSE.stand
		ctx.save()
		ctx.translate(GOOSE_X, 0)
		// Facing right, turned round: her picture faces left.
		if (show.facing > 0) ctx.scale(-1, 1)
		paintPicture(
			ctx,
			image,
			pose,
			-GOOSE_WIDTH / 2,
			GOOSE_STANDS - GOOSE_HEIGHT + 6,
			GOOSE_WIDTH,
			GOOSE_HEIGHT,
		)
		ctx.restore()

		const cells = cellBatch(ctx)
		const rect = (x: number, y: number, w: number, h: number, c: string) => {
			cells.fillStyle = c
			cells.fillRect(snap(x), snap(y), snap(w), snap(h))
		}
		for (const team of [0, 1]) {
			const { from, to } = nestSpan(team)
			const ground = groundY(from)
			const mid = (from + to) / 2
			// Its board, on a post: the team's colour, their name, and their score.
			const top = ground - BOARD_UP - BOARD_H
			rect(mid - 4, ground - BOARD_UP, 8, BOARD_UP - RIM, POST)
			rect(mid - 4, ground - BOARD_UP, 2, BOARD_UP - RIM, POST_LIT)
			rect(mid - BOARD_W / 2 - 6, top - 6, BOARD_W + 12, BOARD_H + 12, POST)
			rect(mid - BOARD_W / 2, top, BOARD_W, BOARD_H, NEST_COLOURS[team])
			const name = TEAM_NAMES[team].toUpperCase()
			for (const [x, y, w] of textRuns(name))
				rect(
					mid - (textCells(name) * NAME_CELL) / 2 + x * NAME_CELL,
					top + 10 + y * NAME_CELL,
					w * NAME_CELL,
					NAME_CELL,
					BOARD_EDGE,
				)
			// Just changed: yellow and a size bigger, up, if it still fits the
			// board; dimmed and a touch smaller, down.
			const score = `${show.nests[team]}`
			const since = now - changed[team]
			const bump = since >= 0 && since < BUMP_FOR
			const grown =
				bump && rose[team] && textCells(score) * (SCORE_CELL + 2) <= BOARD_W - 8
			const cell = grown
				? SCORE_CELL + 2
				: bump && !rose[team]
					? SCORE_CELL - 1
					: SCORE_CELL
			const colour = !bump ? '#ffffff' : rose[team] ? '#ffd23f' : DROPPED[team]
			for (const [x, y, w] of textRuns(score))
				rect(
					mid - (textCells(score) * cell) / 2 + x * cell,
					// Grown mostly downwards: there's no room over it, under the name.
					top + 44 - (cell - SCORE_CELL) * 2 + y * cell,
					w * cell,
					cell,
					colour,
				)
			// The back of its bowl of straw, woven, in shadow, darkest at the bottom.
			rect(from + 4, ground - RIM - 6, to - from - 8, RIM + 6, STRAW_SHADE)
			rect(from + 4, ground - RIM - 6, to - from - 8, 2, STRAW)
			rect(from + 10, ground - 14, to - from - 20, 14, STRAW_DARK)
			for (let x = from + 8; x < to - 8; x += 10)
				for (let y = ground - RIM; y < ground - 16; y += 8)
					rect(
						x + (hash(x, y) < 0.5 ? 0 : 4),
						y,
						6,
						2,
						hash(y, x) < 0.5 ? STRAW : STRAW_DARK,
					)
			// Each board on its own: its colour'd go over the other's lettering.
			cells.flush()
		}

		// Every egg not carried, and the golden ones glinting.
		for (const e of show.eggs) {
			if (e.carrier !== undefined) continue
			egg(ctx, image, e.x, e.y, e.golden, e.spin)
			if (e.golden && (now + e.id * 13) % 50 < 6) {
				ctx.fillStyle = '#fffbe0'
				ctx.fillRect(snap(e.x) + 4, snap(e.y) - EGG_R - 4, 2, 6)
				ctx.fillRect(snap(e.x) + 2, snap(e.y) - EGG_R - 2, 6, 2)
			}
		}

		// The front of each bowl, over the bottom of what's in it: its rims
		// either end, straw, lit along its top, ends sticking out.
		for (const team of [0, 1]) {
			const { from, to } = nestSpan(team)
			const ground = groundY(from)
			rect(from, ground - FRONT, to - from, FRONT, STRAW)
			rect(from, ground - FRONT, to - from, 2, STRAW_LIT)
			rect(from, ground - 4, to - from, 4, STRAW_SHADE)
			for (const x of [from - 4, to - 8]) {
				rect(x, ground - RIM - 4, 12, RIM + 4, STRAW)
				rect(x, ground - RIM - 4, 12, 2, STRAW_LIT)
			}
			for (let x = from + 4; x < to - 4; x += 8) {
				const n = hash(x, team)
				rect(
					x,
					ground - FRONT - 2 + Math.round(n * 3) * 2,
					2,
					6,
					n < 0.5 ? STRAW_LIT : STRAW_SHADE,
				)
			}
		}
		cells.flush()
	})

	// In front: the eggs being carried, up over heads; and over anyone
	// stealing one, how near they are to getting it.
	const carriedEggs = layer('goose-carried', 'furby', (ctx, now, image) => {
		for (const e of show.eggs)
			if (e.carrier !== undefined) egg(ctx, image, e.x, e.y, e.golden, 0)
		for (const [i, since] of show.stealing) {
			const racer = world.racers[i]
			if (!racer) continue
			const b = racer.body
			const share = Math.min(1, (now - since) / STEAL_TICKS)
			const x = snap(b.x - STEAL_BAR / 2)
			const y = snap(b.feetY - racer.runner.sprite.height * RUNNER_SCALE - 34)
			ctx.fillStyle = '#1d1c1f'
			ctx.fillRect(x - 4, y - 4, STEAL_BAR + 8, 16)
			ctx.fillStyle = '#ffd23f'
			ctx.fillRect(x, y, snap(STEAL_BAR * share), 8)
		}
	})

	return [turf, sky, behind, carriedEggs]
}
