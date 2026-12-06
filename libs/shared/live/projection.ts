/**
 * Where a live event's group is, where it will be, and when.
 *
 * The group's phone sends its position now and then; only some of those are
 * kept (see `addTrackPoint`). Between and beyond them the group is projected
 * along the route at the pace of its last kilometre, which is what everyone
 * watching sees moving, and what the kilometre times are worked out from.
 *
 * Distances are metres along the GPX line ("route metres"). The event's real
 * distance only rescales them, so a kilometre marker is `1000 * scale` route
 * metres apart, and a pace shown to people is per real kilometre.
 */

export interface TrackPoint {
	lat: number
	lng: number
	/** When, in ms since the epoch. */
	t: number
	/** Route metres along the GPX line. */
	d: number
}

export type LiveStatus = 'setup' | 'live' | 'finished'

export interface LiveParticipant {
	kind: 'member' | 'guest'
	/** A member's key (as in `@shared/members`) or a guest's id. */
	id: string
	/** When they joined. Missing: from the start. */
	joinedAt?: number
	/** When they left. Missing: still going. */
	leftAt?: number
	/** Put on the event's attendees by joining it live. */
	addedToEvent?: boolean
}

export interface LiveModel {
	status: LiveStatus
	startedAt?: number
	finishedAt?: number
	/** When it's due to start, for projecting before it has. */
	plannedStartAt?: number
	/** Seconds per real kilometre, used until there's a kilometre of real pace. */
	plannedPace: number
	/** The event's real distance in km. */
	distanceKm: number
	/** The GPX line's length in metres. */
	routeLength: number
	/** The kept points and the latest one, oldest first. */
	track: TrackPoint[]
}

/** Keep a point at least this many route metres on from the last kept one… */
export const KEEP_EVERY_METRES = 250
/** …or this long after it, so a stop shows up in the replay and the pace. */
export const KEEP_EVERY_MS = 3 * 60_000

/** Paces outside these are noise (or a bus), not running. Seconds per km. */
const FASTEST_PACE = 150
const SLOWEST_PACE = 30 * 60

/** Route metres per real metre. */
export function scaleOf(model: Pick<LiveModel, 'distanceKm' | 'routeLength'>) {
	if (!(model.distanceKm > 0) || !(model.routeLength > 0)) return 1
	return model.routeLength / (model.distanceKm * 1000)
}

/** Real km for a distance in route metres. */
export function realKm(model: LiveModel, d: number): number {
	return d / scaleOf(model) / 1000
}

/** Route metres for a distance in real km. */
export function routeMetres(model: LiveModel, km: number): number {
	return km * 1000 * scaleOf(model)
}

/**
 * Take in a new position. It's always the latest; it's kept for good if it's
 * far enough (or long enough) on from the last kept one. Positions older than
 * what's already there are ignored, so a phone resending a queue is harmless.
 */
export function addTrackPoint(
	kept: TrackPoint[],
	latest: TrackPoint | undefined,
	point: TrackPoint,
): { kept: TrackPoint[]; latest: TrackPoint | undefined } {
	const newest = latest ?? kept[kept.length - 1]
	if (newest && point.t <= newest.t) return { kept, latest }
	const lastKept = kept[kept.length - 1]
	if (
		!lastKept ||
		point.d - lastKept.d >= KEEP_EVERY_METRES ||
		point.t - lastKept.t >= KEEP_EVERY_MS
	) {
		return { kept: [...kept, point], latest: undefined }
	}
	return { kept, latest: point }
}

/** The kept points with the latest on the end, as `LiveModel.track` wants them. */
export function fullTrack(
	kept: TrackPoint[],
	latest: TrackPoint | undefined,
): TrackPoint[] {
	return latest ? [...kept, latest] : kept
}

/** Route metres at time `t`, between the points either side of it. */
function distanceInTrack(track: TrackPoint[], t: number): number {
	if (t <= track[0].t) return track[0].d
	for (let i = 1; i < track.length; i++) {
		const b = track[i]
		if (t <= b.t) {
			const a = track[i - 1]
			const f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1
			return a.d + (b.d - a.d) * f
		}
	}
	return track[track.length - 1].d
}

/** When the track first got `d` route metres along, or undefined if it never has. */
function timeInTrack(track: TrackPoint[], d: number): number | undefined {
	if (track.length === 0) return undefined
	if (d <= track[0].d) return track[0].t
	for (let i = 1; i < track.length; i++) {
		const b = track[i]
		if (b.d >= d) {
			const a = track[i - 1]
			const f = b.d > a.d ? (d - a.d) / (b.d - a.d) : 1
			return a.t + (b.t - a.t) * Math.max(0, f)
		}
	}
	return undefined
}

export type PaceSource = 'last-km' | 'so-far' | 'planned'

export interface Speed {
	/** Route metres per ms. */
	speed: number
	/** Seconds per real km. */
	pace: number
	source: PaceSource
}

function speedFromPace(model: LiveModel, pace: number, source: PaceSource) {
	const clamped = Math.min(SLOWEST_PACE, Math.max(FASTEST_PACE, pace))
	return { speed: scaleOf(model) / clamped, pace: clamped, source }
}

/**
 * How fast the group is going: over its last real kilometre if it has run
 * one, over what it has run if that's enough to go on, or else the planned
 * pace. A later kilometre counts for everything, since the pace drops as more
 * people join.
 */
export function currentSpeed(model: LiveModel): Speed {
	const { track } = model
	const last = track[track.length - 1]
	const first = track[0]
	if (!last || !first) return speedFromPace(model, model.plannedPace, 'planned')
	const scale = scaleOf(model)
	const window = 1000 * scale
	const toPace = (metres: number, ms: number) =>
		ms / 1000 / (metres / scale / 1000)

	if (last.d - window >= first.d) {
		const from = timeInTrack(track, last.d - window)
		if (from !== undefined && last.t > from) {
			return speedFromPace(model, toPace(window, last.t - from), 'last-km')
		}
	}
	const covered = last.d - first.d
	const took = last.t - first.t
	if (covered >= 200 * scale && took >= 60_000) {
		return speedFromPace(model, toPace(covered, took), 'so-far')
	}
	return speedFromPace(model, model.plannedPace, 'planned')
}

/** Route metres along at time `t`: tracked if it's past, projected if not. */
export function distanceAt(model: LiveModel, t: number): number {
	const { track } = model
	const last = track[track.length - 1]
	if (model.status === 'setup' || !last) return 0
	if (t <= last.t) return distanceInTrack(track, t)
	if (model.status === 'finished') return last.d
	const projected = last.d + currentSpeed(model).speed * (t - last.t)
	return Math.min(model.routeLength, projected)
}

export interface Arrival {
	/** When, in ms since the epoch. */
	time: number
	/** True if the group has been past it; false if this is a projection. */
	reached: boolean
}

/**
 * When the group gets to `d` route metres: when it did, if it has, or when it
 * will at its current pace. Before the start that's from the planned start at
 * the planned pace. Undefined if there's no knowing (no start time yet, or an
 * event that finished short of it).
 */
export function arrivalAt(model: LiveModel, d: number): Arrival | undefined {
	const { track } = model
	const last = track[track.length - 1]
	if (last && model.status !== 'setup') {
		const reachedAt = d <= last.d ? timeInTrack(track, d) : undefined
		if (reachedAt !== undefined) return { time: reachedAt, reached: true }
		if (model.status === 'finished') return undefined
		const { speed } = currentSpeed(model)
		return { time: last.t + (d - last.d) / speed, reached: false }
	}
	const start = model.startedAt ?? model.plannedStartAt
	if (start === undefined) return undefined
	const { speed } = speedFromPace(model, model.plannedPace, 'planned')
	return { time: Math.max(start, Date.now()) + d / speed, reached: false }
}

export interface KilometreMarker {
	/** Real km, e.g. 3, or the full distance for the finish. */
	km: number
	/** Route metres. */
	d: number
	finish: boolean
}

/**
 * A marker for every whole real kilometre, spaced evenly along the GPX line by
 * the real distance rather than the line's own length, and one for the finish.
 */
export function kilometreMarkers(model: LiveModel): KilometreMarker[] {
	const markers: KilometreMarker[] = []
	if (!(model.distanceKm > 0)) return markers
	// A whole kilometre right by the finish would sit on top of it.
	for (let km = 1; km < model.distanceKm - 0.05; km++) {
		markers.push({ km, d: routeMetres(model, km), finish: false })
	}
	markers.push({ km: model.distanceKm, d: model.routeLength, finish: true })
	return markers
}

/** Was this participant running at time `t`? */
export function isRunningAt(p: LiveParticipant, t: number): boolean {
	return (
		(p.joinedAt ?? Number.NEGATIVE_INFINITY) <= t &&
		t < (p.leftAt ?? Number.POSITIVE_INFINITY)
	)
}

/** Has this participant left, for good as far as we know? */
export function hasLeft(p: LiveParticipant): boolean {
	return p.leftAt !== undefined
}

/**
 * Each person's latest stint, so someone who left and rejoined counts once.
 * Order is first-joined first.
 */
export function latestStints(participants: LiveParticipant[]) {
	const byPerson = new Map<string, LiveParticipant>()
	for (const p of participants) byPerson.set(`${p.kind}:${p.id}`, p)
	return [...byPerson.values()]
}

/**
 * Keeps what's on screen from jumping when fresh data changes the projection.
 *
 * Fed the projected distance every frame, it returns the distance to draw.
 * When the data changes (a new `version`), the gap between where the group is
 * drawn and where it's now projected becomes an offset that fades away over a
 * few seconds rather than all at once, and the drawn group never goes
 * backwards: if it has got ahead, it slows until the projection catches up.
 */
export class DistanceSmoother {
	private shown: number | undefined
	private offset = 0
	private lastNow = 0
	private version: unknown

	constructor(private readonly halfLifeMs = 10_000) {}

	next(target: number, now: number, version: unknown): number {
		if (this.shown === undefined) {
			this.shown = target
			this.lastNow = now
			this.version = version
			return target
		}
		if (version !== this.version) {
			this.version = version
			this.offset = this.shown - target
		} else {
			this.offset *= 0.5 ** (Math.max(0, now - this.lastNow) / this.halfLifeMs)
			if (Math.abs(this.offset) < 0.01) this.offset = 0
		}
		this.lastNow = now
		this.shown = Math.max(this.shown, target + this.offset)
		return this.shown
	}

	/** Start again from wherever the next target is, e.g. after a restart. */
	reset() {
		this.shown = undefined
		this.offset = 0
	}
}

/** "5:42 /km" from seconds per km. */
export function formatPace(secondsPerKm: number): string {
	const total = Math.round(secondsPerKm)
	const m = Math.floor(total / 60)
	const s = total % 60
	return `${m}:${String(s).padStart(2, '0')} /km`
}

/** "1:02:03" or "42:10" from a duration in ms. */
export function formatDuration(ms: number): string {
	const total = Math.max(0, Math.round(ms / 1000))
	const h = Math.floor(total / 3600)
	const m = Math.floor((total % 3600) / 60)
	const s = total % 60
	const ss = String(s).padStart(2, '0')
	return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** How fast the group was going at one point along the route. */
export interface SpeedSample {
	/** Real km from the start. */
	km: number
	/** km/h. */
	speed: number
}

/**
 * How fast the group went along the part it's run, every `stepKm` real km:
 * each averaged over the `windowKm` round it, so one jumpy position between
 * two good ones reads as the steady pace it was, not a sprint and a stop.
 * Kept within the paces anyone runs, as everywhere else. A stretch between
 * two positions faster than anyone runs is a GPS jump (or Start pressed late),
 * so windows over one are left out and the line drawn across them; before the
 * first good one, the line starts level at its speed.
 */
export function speedAlong(
	model: LiveModel,
	stepKm = 0.1,
	windowKm = 0.5,
): SpeedSample[] {
	const { track } = model
	const last = track[track.length - 1]
	if (model.status === 'setup' || track.length < 2 || !last) return []
	const runKm = realKm(model, last.d)
	// Clamped: back from km, the last point can come out a hair past itself.
	const timeAt = (km: number) =>
		timeInTrack(track, Math.min(last.d, routeMetres(model, km)))
	const fastest = 3600 / FASTEST_PACE
	const slowest = 3600 / SLOWEST_PACE
	// The stretches between positions too fast to be real, in real km.
	const jumps: { from: number; to: number }[] = []
	for (let i = 1; i < track.length; i++) {
		const a = track[i - 1]
		const b = track[i]
		const km = realKm(model, b.d) - realKm(model, a.d)
		const hours = (b.t - a.t) / 3_600_000
		if (km > 0 && (hours <= 0 || km / hours > fastest)) {
			jumps.push({ from: realKm(model, a.d), to: realKm(model, b.d) })
		}
	}
	const out: SpeedSample[] = []
	let skippedFirst = 0
	const steps = Math.floor(runKm / stepKm + 1e-9)
	for (let i = 0; i <= steps + 1; i++) {
		const km = Math.min(runKm, i * stepKm)
		// A full window at the ends too, slid inwards: half of one is a single
		// GPS gap, and the start and finish spiked with it.
		const from = Math.max(0, Math.min(km - windowKm / 2, runKm - windowKm))
		const to = Math.min(runKm, from + windowKm)
		const tFrom = timeAt(from)
		const tTo = timeAt(to)
		const isOverJump = jumps.some((j) => j.from < to && j.to > from)
		if (
			isOverJump ||
			tFrom === undefined ||
			tTo === undefined ||
			tTo <= tFrom
		) {
			if (!out.length) skippedFirst = i + 1
			if (km >= runKm) break
			continue
		}
		const raw = (to - from) / ((tTo - tFrom) / 3_600_000)
		const speed = Math.min(fastest, Math.max(slowest, raw))
		// Level from the start up to the first speed worth believing.
		if (!out.length) {
			for (let j = 0; j < skippedFirst; j++) out.push({ km: j * stepKm, speed })
		}
		out.push({ km, speed })
		if (km >= runKm) break
	}
	return out
}
