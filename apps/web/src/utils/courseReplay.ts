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

/** A route as an SVG path's `d`. */
export function routePathD(route: CourseRoute): string {
	if (route.path.length === 0) return ''
	return `M ${route.path[0].x} ${route.path[0].y} ${route.path
		.slice(1)
		.map((pt) => `L ${pt.x} ${pt.y}`)
		.join(' ')}`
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

const TREE_COUNT = 25

/** Every tree and shrub picture a course can be drawn with now, to load ahead. */
export const courseTreeImages = () =>
	TREE_ASSETS.map((tree) => seasonalAsset(tree.src))

export interface TreePlacement {
	x: number
	y: number
	asset: string
	isShrub: boolean
	height: number // SVG units
}

/**
 * What goes where a tree was placed: the tree in season, and in Halloween mode
 * a pumpkin in place of a shrub, picked by where it is so it holds still. A
 * pumpkin's drawn at its own pixel size, whatever size the shrub would have
 * been, as the smallest shrubs make a pumpkin too small to see. `headSize` is
 * how many SVG units make `HEAD_SIZE` screen pixels.
 */
export function treeImage(
	tree: TreePlacement,
	index: number,
	headSize: number,
) {
	if (isHalloween() && tree.isShrub) {
		const pumpkin = pumpkinAssets[index % pumpkinAssets.length]
		const unit = headSize / HEAD_SIZE
		return {
			href: pumpkin,
			filter: pumpkinTint(pumpkin),
			x: tree.x - (PUMPKIN_WIDTH * unit) / 2,
			y: tree.y - PUMPKIN_HEIGHT * unit,
			height: PUMPKIN_HEIGHT * unit,
		}
	}
	// A seasonal version taller than the plain art (the Christmas one, with its
	// topper) grows upwards by its extra rows, rather than coming out smaller
	// to fit the plain one's height.
	const href = seasonalAsset(tree.asset)
	const plain = imageSize(tree.asset)?.height
	const drawn = imageSize(href)?.height
	const height = plain && drawn ? (tree.height * drawn) / plain : tree.height
	return {
		href,
		filter: undefined,
		x: tree.x - tree.height * 0.35,
		y: tree.y - height,
		height,
	}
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

/**
 * Place trees randomly within the viewBox, rejecting any that are
 * too close to the path polyline.
 */
export function placeTrees(
	pathPts: Point2D[],
	width: number,
	height: number,
	minTreeH: number,
	maxTreeH: number,
	minShrubH: number,
	maxShrubH: number,
	clearance: number,
	seed: number,
	count = TREE_COUNT,
): TreePlacement[] {
	const rng = mulberry32(seed)
	const trees: TreePlacement[] = []
	let attempts = 0
	const maxAttempts = count * 20

	while (trees.length < count && attempts < maxAttempts) {
		attempts++
		const x = rng() * width
		const y = rng() * height
		const pick = TREE_ASSETS[Math.floor(rng() * TREE_ASSETS.length)]
		const h = pick.isShrub
			? minShrubH + rng() * (maxShrubH - minShrubH)
			: minTreeH + rng() * (maxTreeH - minTreeH)

		// Check distance to every segment of the path
		let tooClose = false
		for (let i = 1; i < pathPts.length; i++) {
			if (distToSegment(x, y, pathPts[i - 1], pathPts[i]) < clearance) {
				tooClose = true
				break
			}
		}
		if (tooClose) continue

		// Also don't overlap other trees
		let overlaps = false
		for (const t of trees) {
			const dx = t.x - x
			const dy = t.y - y
			if (Math.sqrt(dx * dx + dy * dy) < clearance * 0.6) {
				overlaps = true
				break
			}
		}
		if (overlaps) continue

		trees.push({
			x,
			y,
			asset: pick.src,
			isShrub: pick.isShrub,
			height: h,
		})
	}

	// Sort by y so trees further "back" render first (painter's order)
	return trees.sort((a, b) => a.y - b.y)
}

/** Distance from point (px,py) to line segment (a,b). */
function distToSegment(px: number, py: number, a: Point2D, b: Point2D): number {
	const dx = b.x - a.x
	const dy = b.y - a.y
	const lenSq = dx * dx + dy * dy
	if (lenSq === 0) return Math.sqrt((px - a.x) ** 2 + (py - a.y) ** 2)
	let t = ((px - a.x) * dx + (py - a.y) * dy) / lenSq
	t = Math.max(0, Math.min(1, t))
	const closestX = a.x + t * dx
	const closestY = a.y + t * dy
	return Math.sqrt((px - closestX) ** 2 + (py - closestY) ** 2)
}
