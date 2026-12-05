/**
 * A live event's route: the line read from its GPX file, and how far along it
 * any point on the ground is.
 *
 * Every distance here is in metres along the GPX line as drawn, which is
 * rarely the event's real distance (GPX files cut corners, or wander). The
 * real distance is applied on top, in `projection.ts`, so changing it later
 * never invalidates a stored point.
 */

/** [latitude, longitude], as Leaflet takes them. */
export type LatLng = [lat: number, lng: number]

export interface Route {
	points: LatLng[]
	/** Metres along the line to each point; the first is 0. */
	cumulative: number[]
	/** The whole line's length in metres. */
	length: number
}

const EARTH_RADIUS = 6_371_000
const RAD = Math.PI / 180

/** Great-circle distance between two points, in metres. */
export function haversine(a: LatLng, b: LatLng): number {
	const dLat = (b[0] - a[0]) * RAD
	const dLng = (b[1] - a[1]) * RAD
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dLng / 2) ** 2
	return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function buildRoute(points: LatLng[]): Route {
	const cumulative = [0]
	for (let i = 1; i < points.length; i++) {
		cumulative.push(cumulative[i - 1] + haversine(points[i - 1], points[i]))
	}
	return { points, cumulative, length: cumulative[cumulative.length - 1] ?? 0 }
}

/**
 * Metres east and north of `origin`. Flat-earth, which is plenty for the few
 * hundred metres between a runner and the nearest bit of route.
 */
function toLocal(origin: LatLng, p: LatLng): [number, number] {
	const x = (p[1] - origin[1]) * RAD * EARTH_RADIUS * Math.cos(origin[0] * RAD)
	const y = (p[0] - origin[0]) * RAD * EARTH_RADIUS
	return [x, y]
}

/** Index of the segment (points i to i+1) that `d` metres falls in. */
function segmentAt(route: Route, d: number): number {
	const c = route.cumulative
	let lo = 0
	let hi = c.length - 2
	if (hi < 0) return 0
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1
		if (c[mid] <= d) lo = mid
		else hi = mid - 1
	}
	return lo
}

/** The point `d` metres along the route, clamped to its ends. */
export function pointAt(route: Route, d: number): LatLng {
	const { points, cumulative } = route
	if (points.length === 0) return [0, 0]
	if (points.length === 1 || d <= 0) return points[0]
	if (d >= route.length) return points[points.length - 1]
	const i = segmentAt(route, d)
	const span = cumulative[i + 1] - cumulative[i]
	const f = span > 0 ? (d - cumulative[i]) / span : 0
	const a = points[i]
	const b = points[i + 1]
	return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
}

/**
 * Which way the route heads `d` metres along, as a compass bearing in degrees
 * (0 north, 90 east). For turning runners to face the way they're going.
 */
export function headingAt(route: Route, d: number): number {
	if (route.points.length < 2) return 90
	// Look a little either side, so a GPX zig-zag doesn't flip them every step.
	const a = pointAt(route, Math.max(0, d - 15))
	const b = pointAt(route, Math.min(route.length, d + 15))
	const [x, y] = toLocal(a, b)
	if (x === 0 && y === 0) return 90
	return (((Math.atan2(x, y) / RAD) % 360) + 360) % 360
}

export interface RouteMatch {
	/** Metres along the route. */
	d: number
	/** How far the point is from the route, in metres. */
	offset: number
}

/**
 * With a hint, each metre along the route away from it costs this much of a
 * metre off it (50 m for every km): where the route overlaps itself or runs
 * close by, a fix goes to the part the group is on, not whichever is a few
 * metres nearer through GPS wobble.
 */
const HINT_WEIGHT = 0.05

function nearestInRange(
	route: Route,
	p: LatLng,
	from: number,
	to: number,
	hint?: number,
): RouteMatch {
	let best: RouteMatch = {
		d: route.cumulative[from] ?? 0,
		offset: Number.POSITIVE_INFINITY,
	}
	let bestCost = Number.POSITIVE_INFINITY
	for (let i = from; i < to; i++) {
		const a = route.points[i]
		const b = route.points[i + 1]
		const [bx, by] = toLocal(a, b)
		const [px, py] = toLocal(a, p)
		const len2 = bx * bx + by * by
		const f =
			len2 > 0 ? Math.max(0, Math.min(1, (px * bx + py * by) / len2)) : 0
		const dx = px - bx * f
		const dy = py - by * f
		const offset = Math.sqrt(dx * dx + dy * dy)
		const d =
			route.cumulative[i] + (route.cumulative[i + 1] - route.cumulative[i]) * f
		const cost =
			hint === undefined ? offset : offset + Math.abs(d - hint) * HINT_WEIGHT
		if (cost < bestCost) {
			bestCost = cost
			best = { d, offset }
		}
	}
	return best
}

/** How far behind the last known spot a match may land: GPS wobble, not a U-turn. */
const LOOK_BEHIND = 300
/** How far ahead of the last known spot to look first. */
const LOOK_AHEAD = 3000
/** Further from the route than this, and the nearby window is given up on. */
const LOST = 150

/**
 * How far along the route a GPS fix is.
 *
 * Routes double back on themselves (out-and-backs, laps, a path taken twice),
 * so the nearest bit of line isn't always the right one. With `hint`, where
 * the group is expected to be, the search keeps to a window just behind to
 * well ahead of it, and only falls back to the whole route if nothing in that
 * window is close. Either way, a part nearer the hint wins over one that's
 * only a little nearer the fix.
 */
export function matchToRoute(
	route: Route,
	p: LatLng,
	hint?: number,
): RouteMatch {
	const n = route.points.length
	if (n === 0) return { d: 0, offset: Number.POSITIVE_INFINITY }
	if (n === 1) return { d: 0, offset: haversine(route.points[0], p) }
	if (hint !== undefined) {
		const from = segmentAt(route, Math.max(0, hint - LOOK_BEHIND))
		const to = Math.min(n - 1, segmentAt(route, hint + LOOK_AHEAD) + 1)
		const near = nearestInRange(route, p, from, to, hint)
		if (near.offset <= LOST) return near
	}
	// Off the route, or further on than expected: the whole route, still
	// leaning towards the last known spot where parts of it overlap.
	return nearestInRange(route, p, 0, n - 1, hint)
}

/** Perpendicular distance from p to the line a–b, in metres. */
function lineOffset(a: LatLng, b: LatLng, p: LatLng): number {
	const [bx, by] = toLocal(a, b)
	const [px, py] = toLocal(a, p)
	const len2 = bx * bx + by * by
	if (len2 === 0) return Math.sqrt(px * px + py * py)
	const f = Math.max(0, Math.min(1, (px * bx + py * by) / len2))
	return Math.hypot(px - bx * f, py - by * f)
}

function douglasPeucker(points: LatLng[], tolerance: number): LatLng[] {
	const keep = new Uint8Array(points.length)
	keep[0] = 1
	keep[points.length - 1] = 1
	const stack: [number, number][] = [[0, points.length - 1]]
	while (stack.length > 0) {
		const [start, end] = stack.pop() as [number, number]
		let worst = 0
		let worstAt = -1
		for (let i = start + 1; i < end; i++) {
			const off = lineOffset(points[start], points[end], points[i])
			if (off > worst) {
				worst = off
				worstAt = i
			}
		}
		if (worstAt >= 0 && worst > tolerance) {
			keep[worstAt] = 1
			stack.push([start, worstAt], [worstAt, end])
		}
	}
	return points.filter((_, i) => keep[i])
}

/**
 * The route thinned to at most `maxPoints`, rounded to 6 decimal places
 * (about 10 cm). A GPS watch records a point a second; a route keeps its shape
 * on far fewer, and the database caps how long an array can be.
 */
export function simplifyRoute(points: LatLng[], maxPoints = 3000): LatLng[] {
	const round = (n: number) => Math.round(n * 1e6) / 1e6
	const rounded = points.map(([lat, lng]) => [round(lat), round(lng)] as LatLng)
	// Drop exact repeats (a watch stood still records the same spot over and over).
	const deduped = rounded.filter(
		(p, i) =>
			i === 0 || p[0] !== rounded[i - 1][0] || p[1] !== rounded[i - 1][1],
	)
	if (deduped.length <= 2) return deduped
	let tolerance = 1
	let simplified = douglasPeucker(deduped, tolerance)
	while (simplified.length > maxPoints) {
		tolerance *= 1.5
		simplified = douglasPeucker(deduped, tolerance)
	}
	return simplified
}
