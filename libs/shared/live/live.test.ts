import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseGpx } from './gpx'
import {
	DistanceSmoother,
	KEEP_EVERY_METRES,
	type LiveModel,
	type TrackPoint,
	addTrackPoint,
	arrivalAt,
	currentSpeed,
	distanceAt,
	fullTrack,
	isRunningAt,
	kilometreMarkers,
	latestStints,
	speedAlong,
} from './projection'
import {
	type LatLng,
	buildRoute,
	haversine,
	matchToRoute,
	pointAt,
	simplifyRoute,
} from './route'
import { summariseRun } from './summary'

/** Metres of latitude per degree, near enough. */
const M_PER_DEG = 111_195

/** A straight line north from (59, 18), `metres` long, a point every 10 m. */
function northLine(metres: number): LatLng[] {
	const points: LatLng[] = []
	for (let m = 0; m <= metres; m += 10) points.push([59 + m / M_PER_DEG, 18])
	return points
}

/** Out 1 km north and back along a parallel line 20 m east. */
function outAndBack(): LatLng[] {
	const east = 20 / (M_PER_DEG * Math.cos((59 * Math.PI) / 180))
	const out = northLine(1000)
	const back = [...out]
		.reverse()
		.map(([lat, lng]) => [lat, lng + east] as LatLng)
	return [...out, ...back]
}

function model(overrides: Partial<LiveModel> = {}): LiveModel {
	return {
		status: 'live',
		plannedPace: 360,
		distanceKm: 10,
		routeLength: 10_000,
		track: [],
		...overrides,
	}
}

const point = (t: number, d: number): TrackPoint => ({ lat: 0, lng: 0, t, d })

describe('gpx', () => {
	it('reads track points with attributes in either order', () => {
		const xml = `<gpx><trk><trkseg>
			<trkpt lat="59.1" lon="18.2"><ele>3</ele></trkpt>
			<trkpt lon='18.3' lat='59.2'/>
		</trkseg></trk></gpx>`
		assert.deepEqual(parseGpx(xml), [
			[59.1, 18.2],
			[59.2, 18.3],
		])
	})

	it('falls back to route points', () => {
		const xml =
			'<gpx><rte><rtept lat="1" lon="2"/><rtept lat="3" lon="4"/></rte></gpx>'
		assert.deepEqual(parseGpx(xml), [
			[1, 2],
			[3, 4],
		])
	})
})

describe('route', () => {
	it('measures a line', () => {
		const route = buildRoute(northLine(1000))
		assert.ok(Math.abs(route.length - 1000) < 1)
	})

	it('finds the point a distance along', () => {
		const route = buildRoute(northLine(1000))
		const p = pointAt(route, 500)
		assert.ok(haversine(p, [59 + 500 / M_PER_DEG, 18]) < 0.5)
		assert.deepEqual(pointAt(route, -5), route.points[0])
		assert.deepEqual(
			pointAt(route, 99_999),
			route.points[route.points.length - 1],
		)
	})

	it('matches a fix just off the line', () => {
		const route = buildRoute(northLine(1000))
		const match = matchToRoute(route, [59 + 300 / M_PER_DEG, 18.0002])
		assert.ok(Math.abs(match.d - 300) < 1)
		assert.ok(match.offset > 5 && match.offset < 20)
	})

	it('keeps to the leg the group is on, out and back', () => {
		const route = buildRoute(outAndBack())
		// 300 m north, between the two legs: nearer neither.
		const fix: LatLng = [59 + 300 / M_PER_DEG, 18 + 10 / (M_PER_DEG * 0.515)]
		const outbound = matchToRoute(route, fix, 250)
		assert.ok(outbound.d < 1000, `outbound matched ${outbound.d}`)
		const inbound = matchToRoute(route, fix, 1650)
		assert.ok(inbound.d > 1000, `inbound matched ${inbound.d}`)
	})

	it('tells apart two passes of the same path', () => {
		// North 1 km, a loop out east and back, then the same path north again:
		// the first and last kilometres lie exactly on top of each other.
		const east = 1 / (M_PER_DEG * Math.cos((59 * Math.PI) / 180))
		const up = northLine(1000)
		const top = up[up.length - 1]
		const loop: LatLng[] = [
			[top[0], top[1] + 300 * east],
			[top[0] + 300 / M_PER_DEG, top[1] + 300 * east],
			[top[0] + 300 / M_PER_DEG, top[1]],
		]
		const down = [...up].reverse()
		const route = buildRoute([...up, ...loop, ...down])
		// A fix 400 m up the shared path, a few metres off it.
		const fix: LatLng = [59 + 400 / M_PER_DEG, 18 + 4 * east]
		const first = matchToRoute(route, fix, 350)
		assert.ok(Math.abs(first.d - 400) < 2, `first pass matched ${first.d}`)
		const secondPassAt = route.length - 400
		const second = matchToRoute(route, fix, secondPassAt - 50)
		assert.ok(
			Math.abs(second.d - secondPassAt) < 2,
			`second pass matched ${second.d}`,
		)
		// Off the route (so the whole of it is searched), still the right pass.
		const lost: LatLng = [59 + 400 / M_PER_DEG, 18 + 200 * east]
		const far = matchToRoute(route, lost, secondPassAt - 50)
		assert.ok(far.d > 1000, `lost fix matched ${far.d}`)
	})

	it('thins a dense line without losing its ends', () => {
		const dense = northLine(5000)
		const simple = simplifyRoute(dense, 50)
		assert.ok(simple.length <= 50)
		assert.deepEqual(simple[0], [59, 18])
		assert.ok(
			haversine(simple[simple.length - 1], dense[dense.length - 1]) < 0.5,
		)
	})
})

describe('track keeping', () => {
	it('keeps a point every so often and holds the rest as the latest', () => {
		let kept: TrackPoint[] = []
		let latest: TrackPoint | undefined
		for (let i = 0; i <= 20; i++) {
			// 50 m every 15 s.
			;({ kept, latest } = addTrackPoint(
				kept,
				latest,
				point(i * 15_000, i * 50),
			))
		}
		for (let i = 1; i < kept.length; i++) {
			assert.ok(kept[i].d - kept[i - 1].d >= KEEP_EVERY_METRES)
		}
		assert.equal(kept.length, 5)
		assert.equal(fullTrack(kept, latest).at(-1)?.d, 1000)
	})

	it('ignores a point older than the latest', () => {
		const { kept, latest } = addTrackPoint(
			[point(0, 0)],
			point(10_000, 40),
			point(5_000, 20),
		)
		assert.equal(kept.length, 1)
		assert.equal(latest?.t, 10_000)
	})

	it('keeps a point after a long stop', () => {
		const { kept } = addTrackPoint(
			[point(0, 0)],
			undefined,
			point(4 * 60_000, 10),
		)
		assert.equal(kept.length, 2)
	})
})

describe('projection', () => {
	it('uses the planned pace with nothing to go on', () => {
		const speed = currentSpeed(model({ track: [point(0, 0)] }))
		assert.equal(speed.source, 'planned')
		assert.equal(speed.pace, 360)
	})

	it('uses the pace of the last kilometre', () => {
		// 5:00 for the first km, then 7:00 for the next.
		const track = [point(0, 0), point(300_000, 1000), point(720_000, 2000)]
		const speed = currentSpeed(model({ track }))
		assert.equal(speed.source, 'last-km')
		assert.ok(Math.abs(speed.pace - 420) < 0.01)
	})

	it('scales by the real distance', () => {
		// The GPX says 11 km for a 10 km event: a real km is 1100 route metres.
		const track = [point(0, 0), point(360_000, 1100)]
		const m = model({ track, routeLength: 11_000 })
		assert.ok(Math.abs(currentSpeed(m).pace - 360) < 0.01)
		const markers = kilometreMarkers(m)
		assert.equal(markers.length, 10)
		assert.equal(markers[0].d, 1100)
		assert.equal(markers.at(-1)?.finish, true)
		assert.equal(markers.at(-1)?.d, 11_000)
	})

	it('drops a whole kilometre right on the finish', () => {
		const markers = kilometreMarkers(
			model({ distanceKm: 5.02, routeLength: 5020 }),
		)
		assert.deepEqual(
			markers.map((m) => m.km),
			[1, 2, 3, 4, 5.02],
		)
	})

	it('interpolates the past and projects the future', () => {
		const track = [point(0, 0), point(300_000, 1000)]
		const m = model({ track })
		assert.equal(distanceAt(m, 150_000), 500)
		// 5:00/km so far: another minute is 200 m.
		assert.ok(Math.abs(distanceAt(m, 360_000) - 1200) < 0.01)
		assert.equal(distanceAt(m, 1e12), 10_000)
	})

	it('stops projecting once finished', () => {
		const track = [point(0, 0), point(300_000, 1000)]
		assert.equal(
			distanceAt(model({ track, status: 'finished' }), 900_000),
			1000,
		)
	})

	it('says when a kilometre was or will be reached', () => {
		const track = [point(0, 0), point(300_000, 1000)]
		const m = model({ track })
		assert.deepEqual(arrivalAt(m, 500), { time: 150_000, reached: true })
		assert.deepEqual(arrivalAt(m, 2000), { time: 600_000, reached: false })
	})

	it('projects from the planned start before it starts', () => {
		const start = Date.now() + 3_600_000
		const m = model({ status: 'setup', plannedStartAt: start })
		const arrival = arrivalAt(m, 1000)
		assert.ok(arrival)
		assert.equal(arrival.reached, false)
		assert.ok(Math.abs(arrival.time - (start + 360_000)) < 1)
	})
})

describe('participants', () => {
	it('knows who was running when', () => {
		const p = {
			kind: 'member' as const,
			id: 'josh',
			joinedAt: 100,
			leftAt: 200,
		}
		assert.equal(isRunningAt(p, 50), false)
		assert.equal(isRunningAt(p, 150), true)
		assert.equal(isRunningAt(p, 200), false)
		assert.equal(isRunningAt({ kind: 'guest', id: 'g' }, 0), true)
	})

	it('counts someone who rejoined once', () => {
		const stints = latestStints([
			{ kind: 'member', id: 'a', leftAt: 10 },
			{ kind: 'member', id: 'b' },
			{ kind: 'member', id: 'a', joinedAt: 20 },
		])
		assert.equal(stints.length, 2)
		assert.equal(stints.find((s) => s.id === 'a')?.joinedAt, 20)
	})
})

describe('smoothing', () => {
	it('follows the projection when nothing changes', () => {
		const s = new DistanceSmoother()
		assert.equal(s.next(100, 0, 1), 100)
		assert.equal(s.next(110, 1000, 1), 110)
	})

	it('does not jump when fresh data moves the projection', () => {
		const s = new DistanceSmoother(10_000)
		s.next(100, 0, 1)
		// New data says we're actually 50 m further on.
		assert.equal(s.next(150, 0, 2), 100)
		const later = s.next(150, 10_000, 2)
		assert.ok(later > 100 && later < 150, `${later}`)
		assert.ok(Math.abs(s.next(150, 120_000, 2) - 150) < 0.1)
	})

	it('never goes backwards', () => {
		const s = new DistanceSmoother(10_000)
		s.next(500, 0, 1)
		// New data says we were 100 m ahead of ourselves.
		let last = s.next(400, 0, 2)
		for (let t = 1000; t < 60_000; t += 1000) {
			const next = s.next(400 + t / 1000, t, 2)
			assert.ok(next >= last)
			last = next
		}
	})
})

describe('locating a fix', () => {
	it('never goes backwards and stays on the pass the group is on', async () => {
		const { locateFix } = await import('./locate')
		const route = buildRoute(outAndBack())
		const m = model({ routeLength: route.length, distanceKm: 2 })
		// On the way back, 1700 m in, a fix that wobbles towards the outbound leg.
		const last: TrackPoint = { lat: 0, lng: 0, t: 0, d: 1700 }
		const fix: LatLng = [59 + 290 / M_PER_DEG, 18 + 8 / (M_PER_DEG * 0.515)]
		const located = locateFix(route, { ...m, track: [last] }, fix, 10_000, last)
		assert.ok(located)
		assert.ok(located.point.d >= 1700, `went back to ${located.point.d}`)
		// Kilometres away from the route: not placed at all.
		assert.equal(locateFix(route, m, [60, 18], 0, undefined), undefined)
	})
})

describe('summary', () => {
	// 10 km in 3000 s, at an even 5:00/km, on a route 10% longer than real.
	const finished = model({
		status: 'finished',
		startedAt: 0,
		finishedAt: 3_000_000,
		routeLength: 11_000,
		track: [point(0, 0), point(1_500_000, 5_500), point(3_000_000, 11_000)],
	})

	it('says how far each ran, in real km, furthest first', () => {
		const summary = summariseRun(finished, [
			{ kind: 'member', id: 'claire', joinedAt: 600_000 },
			{ kind: 'member', id: 'josh' },
			{ kind: 'guest', id: 'g1', joinedAt: 300_000, leftAt: 900_000 },
		])
		assert.deepEqual(
			summary?.runners.map((r) => [r.id, r.km, r.isWholeWay]),
			[
				['josh', 10, true],
				['claire', 8, false],
				['g1', 2, false],
			],
		)
		assert.deepEqual(summary?.runners[2].stints, [{ fromKm: 1, toKm: 3 }])
	})

	it('adds up someone who left and came back', () => {
		const summary = summariseRun(finished, [
			{ kind: 'member', id: 'adam', leftAt: 600_000 },
			{ kind: 'member', id: 'adam', joinedAt: 1_800_000 },
		])
		assert.equal(summary?.runners[0].km, 6)
		assert.equal(summary?.runners[0].isWholeWay, false)
		assert.equal(summary?.runners.length, 1)
	})

	it('has nothing to say before the finish', () => {
		assert.equal(summariseRun({ ...finished, status: 'live' }, []), undefined)
	})
})

describe('speed along the route', () => {
	it('evens out a jumpy position', () => {
		// 2 km at 10 km/h (6:00/km), but the point at 1 km came in 200 m
		// ahead of where they were.
		const m = model({
			status: 'finished',
			startedAt: 0,
			finishedAt: 720_000,
			distanceKm: 2,
			routeLength: 2000,
			track: [
				point(0, 0),
				point(180_000, 500),
				point(360_000, 1200),
				point(540_000, 1500),
				point(720_000, 2000),
			],
		})
		const speeds = speedAlong(m, 0.1, 0.5)
		assert.equal(speeds[0].km, 0)
		assert.equal(speeds[speeds.length - 1].km, 2)
		// Point by point it's 14 km/h then 6; averaged, nowhere near as far apart.
		const at = (km: number) => speeds.find((s) => Math.abs(s.km - km) < 1e-9)
		assert.ok((at(0.5)?.speed ?? 0) > 9 && (at(0.5)?.speed ?? 0) < 12)
		assert.ok(speeds.every((s) => s.speed <= 24))
	})

	it('stops where the group is', () => {
		const m = model({
			status: 'live',
			startedAt: 0,
			track: [point(0, 0), point(300_000, 1000)],
		})
		const speeds = speedAlong(m)
		assert.equal(speeds[speeds.length - 1].km, 1)
		assert.ok(Math.abs(speeds[5].speed - 12) < 0.01)
	})

	it('leaves out a GPS jump, and starts level at the first real speed', () => {
		// Like the 32 km: the first position came in 250 m on after 27 s
		// (33 km/h), then 10 km/h from there.
		const m = model({
			status: 'finished',
			startedAt: 0,
			finishedAt: 27_000 + 630_000,
			distanceKm: 2,
			routeLength: 2000,
			track: [point(0, 0), point(27_000, 250), point(27_000 + 630_000, 2000)],
		})
		const speeds = speedAlong(m, 0.1, 0.5)
		assert.equal(speeds[0].km, 0)
		assert.ok(speeds.every((s) => Math.abs(s.speed - 10) < 0.01))
	})

	it('has nothing before the start', () => {
		assert.deepEqual(speedAlong(model({ status: 'setup' })), [])
	})
})
