import shrub1Asset from '@/assets/misc/shrub1.png'
import shrub2Asset from '@/assets/misc/shrub2.png'
import tree1Asset from '@/assets/misc/tree1.png'
import tree2Asset from '@/assets/misc/tree2.png'
import { COURSE_OVERRIDES } from '@/data/courses'
import type { CourseData } from '@/utils/api'
import { isHalloween, pumpkinAssets, pumpkinTint } from '@/utils/halloween'
import { imageSize } from '@/utils/imageSize'
import { PUMPKIN_HEIGHT, PUMPKIN_WIDTH } from '@/utils/pumpkins'
import { seasonalAsset } from '@/utils/seasons'

/**
 * A course as the replays draw it: projected from its map data into SVG
 * space, its laps and sections laid out as one path to run along, and the
 * trees dotted round it. Shared by the replay page and Wrapped's little
 * course previews, so the two run the same route.
 */

export interface Point2D {
	x: number
	y: number
}

/** The width courses are projected to, in SVG units. */
export const CANVAS_W = 600
export const PADDING = 30
/** How big a runner's head is drawn on the replay page, in screen pixels. */
export const HEAD_SIZE = 30

/** Project lon/lat coordinates into SVG space (same algo as CourseSVG). */
export function projectCoordinates(
	coords: number[][],
	extraCoords: number[][],
	padding: number,
) {
	const empty = {
		path: [] as Point2D[],
		project: (_c: number[]) => ({ x: 0, y: 0 }),
		width: CANVAS_W,
		height: CANVAS_W,
	}
	if (coords.length === 0) return empty

	// Include both path coords and extra points (labelled markers) in bounding box
	const allCoords = [...coords, ...extraCoords]

	let minLon = Number.POSITIVE_INFINITY
	let maxLon = Number.NEGATIVE_INFINITY
	let minLat = Number.POSITIVE_INFINITY
	let maxLat = Number.NEGATIVE_INFINITY
	for (const c of allCoords) {
		if (c[0] < minLon) minLon = c[0]
		if (c[0] > maxLon) maxLon = c[0]
		if (c[1] < minLat) minLat = c[1]
		if (c[1] > maxLat) maxLat = c[1]
	}

	const lonSpan = maxLon - minLon || 0.0001
	const latSpan = maxLat - minLat || 0.0001
	const midLat = (minLat + maxLat) / 2
	const lonScale = Math.cos((midLat * Math.PI) / 180)

	const geoW = lonSpan * lonScale
	const geoH = latSpan
	const aspect = geoH / geoW

	const drawW = CANVAS_W - padding * 2
	const drawH = drawW * aspect
	const svgH = drawH + padding * 2

	const scale = drawW / geoW

	const project = (c: number[]): Point2D => ({
		x: padding + (c[0] - minLon) * lonScale * scale,
		y: padding + drawH - (c[1] - minLat) * scale,
	})

	return { path: coords.map(project), project, width: CANVAS_W, height: svgH }
}

export type CourseRoute = ReturnType<typeof projectCoordinates>

/**
 * A course's route, projected, with its override applied: run backwards,
 * run as sections of the path, or run as laps.
 */
export function courseRoute(
	course: CourseData,
	eventId: string,
	padding = PADDING,
): CourseRoute {
	const override = COURSE_OVERRIDES[eventId] ?? {}
	const extraCoords = course.points.map((pt) => pt.coordinates)

	// Apply reverse override
	let coords = course.coordinates
	if (override.reverse) {
		coords = [...coords].reverse()
	}

	// Project using single-lap coords (for bounding box)
	const proj = projectCoordinates(coords, extraCoords, padding)

	// Apply sections override: each section [fromIdx, toIdx] defines a
	// sub-path through the projected coordinates. If fromIdx < toIdx,
	// the runner moves forward; if fromIdx > toIdx, the runner moves
	// backward. Between sections the runner teleports to the new start.
	const sections = override.sections
	if (sections && sections.length > 0) {
		const multiPath: Point2D[] = []
		for (const [fromIdx, toIdx] of sections) {
			let sectionPts: Point2D[]
			if (fromIdx <= toIdx) {
				sectionPts = proj.path.slice(fromIdx, toIdx + 1)
			} else {
				// Reverse: take coords from toIdx..fromIdx then reverse
				sectionPts = proj.path.slice(toIdx, fromIdx + 1).reverse()
			}
			multiPath.push(...sectionPts)
		}
		return { ...proj, path: multiPath }
	}

	// Apply laps: repeat the projected path for multi-lap courses
	const laps = override.laps ?? 1
	if (laps > 1) {
		const singlePath = proj.path
		const multiPath: Point2D[] = []
		for (let lap = 0; lap < laps; lap++) {
			// Alternate direction for out-and-back style laps
			const lapPts = lap % 2 === 0 ? singlePath : [...singlePath].reverse()
			// Skip first point of subsequent laps to avoid duplicate at junction
			multiPath.push(...(lap === 0 ? lapPts : lapPts.slice(1)))
		}
		return { ...proj, path: multiPath }
	}

	return proj
}

/**
 * Compute cumulative distances along a polyline so we can
 * interpolate a position at any fraction of the total path.
 */
export function cumulativeDistances(pts: Point2D[]): number[] {
	const dists = [0]
	for (let i = 1; i < pts.length; i++) {
		const dx = pts[i].x - pts[i - 1].x
		const dy = pts[i].y - pts[i - 1].y
		dists.push(dists[i - 1] + Math.sqrt(dx * dx + dy * dy))
	}
	return dists
}

/** Given a fraction 0..1 along the path, return the interpolated (x, y). */
export function pointAtFraction(
	pts: Point2D[],
	cumDist: number[],
	fraction: number,
): Point2D {
	if (pts.length === 0) return { x: 0, y: 0 }
	const clamped = Math.min(1, Math.max(0, fraction))
	const totalLen = cumDist[cumDist.length - 1]
	const target = clamped * totalLen

	// Find the segment
	for (let i = 1; i < cumDist.length; i++) {
		if (cumDist[i] >= target) {
			const segLen = cumDist[i] - cumDist[i - 1]
			if (segLen === 0) return pts[i]
			const t = (target - cumDist[i - 1]) / segLen
			return {
				x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
				y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t,
			}
		}
	}
	return pts[pts.length - 1]
}

const END_POINTS = [
	'finish',
	'mål',
	'start/mål',
	'start/finish',
	'start / finish',
]

/** Where the finish is: its labelled point if it has one, or the route's end. */
export function courseEndPoint(
	course: CourseData,
	route: CourseRoute,
): Point2D | null {
	const ep = course.points.find((pt) =>
		END_POINTS.includes(pt.name.toLowerCase()),
	)
	if (ep) return route.project(ep.coordinates)
	// Fallback to the final coordinate of the projected path
	if (route.path.length > 0) return route.path[route.path.length - 1]
	return null
}

/**
 * Where the `index`th one in is stood, around the finish: spread by the
 * golden angle, in rings, so finishers don't stack. `spacing` is the gap
 * between rings, in SVG units.
 */
export function finishScatter(
	end: Point2D,
	index: number,
	spacing: number,
): Point2D {
	const angle = index * 2.39996 // golden angle in radians for even spread
	const ring = Math.floor(index / 6)
	const radius = spacing * (ring + 1)
	return {
		x: end.x + Math.cos(angle) * radius,
		y: end.y + Math.sin(angle) * radius,
	}
}

// ---------------------------------------------------------------------------
// Trees
// ---------------------------------------------------------------------------

/** Swapped for their snowy or spooky versions when they're drawn. */
const TREE_ASSETS = [
	{ src: tree1Asset, isShrub: false },
	{ src: tree2Asset, isShrub: false },
	{ src: shrub1Asset, isShrub: true },
	{ src: shrub2Asset, isShrub: true },
]

/** Every tree and shrub picture a course can be drawn with now, to load ahead. */
export const courseTreeImages = () =>
	TREE_ASSETS.map((tree) => seasonalAsset(tree.src))

/**
 * How big trees and shrubs are drawn on the pixel replay, against their art:
 * half, which is one of the art's pixels to a screen pixel on a retina screen.
 */
export const REPLAY_TREE_SCALE = 0.5

/** A tree or shrub on the pixel replay, in CSS pixels. */
export interface ReplayTree {
	left: number
	top: number
	/** Where it stands: the foot of its picture, which sets its depth. */
	y: number
	href: string
	width: number
	height: number
	filter: string | undefined
}

/**
 * How much of a tree, from the ground up, is its trunk: the part a path
 * can't run through. Above it is canopy, which a path behind the tree can
 * pass under, hidden, as it would be.
 */
const TRUNK_SHARE = 0.4
/** How far a path keeps from a trunk or a shrub, past its own edge. */
const PATH_CLEARANCE = 6
/** About how much ground a tree or shrub takes, in CSS pixels squared. */
const GROUND_PER_TREE = 11_000

/**
 * Trees and shrubs dotted round the pixel replay's course, in CSS pixels:
 * `path` is the route as drawn, `width` and `height` the box it's in. Each
 * is drawn at `REPLAY_TREE_SCALE` of its art (a Halloween pumpkin at its own
 * size), whole inside the box, with its trunk clear of the path. They're
 * returned furthest back (highest up) first: draw them, and the runners
 * among them, by `y`, nearest last.
 *
 * Until its pictures have loaded a tree's size isn't known, so it's skipped:
 * read inside a memo, the trees come in as they load.
 */
export function placeReplayTrees(
	path: Point2D[],
	width: number,
	height: number,
	seed: number,
): ReplayTree[] {
	const rng = mulberry32(seed)
	const count = Math.max(
		6,
		Math.min(30, Math.round((width * height) / GROUND_PER_TREE)),
	)
	const samples = samplePath(path, 2)
	const trees: ReplayTree[] = []

	for (
		let attempt = 0;
		trees.length < count && attempt < count * 30;
		attempt++
	) {
		const x = rng() * width
		const y = rng() * height
		const pickIndex = Math.floor(rng() * TREE_ASSETS.length)
		const pick = TREE_ASSETS[pickIndex]

		const sprite = replaySprite(pick, trees.length)
		if (!sprite) continue
		const { href, filter } = sprite
		// At its exact size, but at a whole pixel, so the art's pixels land on
		// the screen's.
		const w = sprite.width
		const h = sprite.height
		const left = Math.round(x - w / 2)
		const foot = Math.round(y)
		const top = foot - h
		if (left < 0 || top < 0 || left + w > width || foot > height) continue

		// The part a path can't cross: a shrub's all of it, a tree's trunk.
		const solid = pick.isShrub ? h : Math.max(4, h * TRUNK_SHARE)
		const halfWidth = pick.isShrub ? w / 2 : w * 0.3
		const reach = PATH_CLEARANCE + 3
		const crossed = samples.some(
			(p) =>
				p.x > x - halfWidth - reach &&
				p.x < x + halfWidth + reach &&
				p.y > y - solid - reach &&
				p.y < y + reach,
		)
		if (crossed) continue

		// Trunks apart: canopies may overlap, as they're drawn in depth.
		const tooNear = trees.some(
			(t) =>
				Math.abs(t.left + t.width / 2 - x) < (t.width + w) * 0.3 &&
				Math.abs(t.y - y) < Math.max(t.height, h) * 0.25,
		)
		if (tooNear) continue

		trees.push({
			left,
			top,
			y: foot,
			href,
			width: w,
			height: h,
			filter,
		})
	}

	return trees.sort((a, b) => a.y - b.y)
}

/** A tree's picture as the pixel replay draws it, once its size is known. */
function replaySprite(pick: (typeof TREE_ASSETS)[number], index: number) {
	if (isHalloween() && pick.isShrub) {
		const pumpkin = pumpkinAssets[index % pumpkinAssets.length]
		return {
			href: pumpkin,
			filter: pumpkinTint(pumpkin),
			width: PUMPKIN_WIDTH,
			height: PUMPKIN_HEIGHT,
		}
	}
	const href = seasonalAsset(pick.src)
	const size = imageSize(href)
	if (!size) return undefined
	return {
		href,
		filter: undefined,
		width: size.width * REPLAY_TREE_SCALE,
		height: size.height * REPLAY_TREE_SCALE,
	}
}

/** Points along `path` no more than `step` apart, for testing what it passes. */
function samplePath(path: Point2D[], step: number): Point2D[] {
	const samples: Point2D[] = []
	for (let i = 1; i < path.length; i++) {
		const a = path[i - 1]
		const b = path[i]
		const steps = Math.max(
			1,
			Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step),
		)
		for (let s = 0; s < steps; s++) {
			const t = s / steps
			samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
		}
	}
	const last = path[path.length - 1]
	if (last) samples.push(last)
	return samples
}

/** Simple seeded PRNG so trees are deterministic per course. */
function mulberry32(seed: number) {
	let s = seed
	return () => {
		s |= 0
		s = (s + 0x6d2b79f5) | 0
		let t = Math.imul(s ^ (s >>> 15), 1 | s)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}
