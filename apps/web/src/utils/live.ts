/**
 * Live events in the browser: fetching and polling one, turning it into the
 * shared projection model, and the runners drawn for it.
 *
 * See libs/shared/live for the maths and apps/api/convex/live.ts for the data.
 */

import {
	type DanceStrip,
	lookDanceStrip,
	memberDance,
} from '@/components/wrapped/RunnerPose'
import { type RunnerName, runners } from '@/data/runners'
import {
	type CharacterSpriteProps,
	createRunnerFrames,
} from '@/utils/createRunnerFrames'
import type {
	LiveModel,
	LiveParticipant,
	LiveStatus,
	TrackPoint,
} from '@shared/live/projection'
import { type LatLng, buildRoute } from '@shared/live/route'
import {
	type Accessor,
	createMemo,
	createResource,
	createSignal,
	onCleanup,
} from 'solid-js'
import { getAuthToken } from './adminApi'

const CONVEX_URL = (import.meta.env.VITE_CONVEX_URL as string) || ''

/** How often everyone watching checks for fresh positions. */
export const POLL_MS = 60_000

/** A live event as `/api/live` sends it. */
export interface LiveState {
	raceId: string
	raceName: string
	raceDate: string
	raceTime?: string
	status: LiveStatus
	distanceKm?: number
	plannedPace: number
	routeLength?: number
	routeVersion?: number
	startedAt?: number
	finishedAt?: number
	participants: LiveParticipant[]
	track: TrackPoint[]
	updatedAt: number
	/** The server's clock when it answered, to line ours up with it. */
	serverNow: number
}

// ── Time ────────────────────────────────────────────────────────────

const TZ = 'Europe/Stockholm'

/** How far Stockholm is ahead of UTC at `ms`, in ms. */
function stockholmOffset(ms: number): number {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone: TZ,
		hourCycle: 'h23',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric',
		second: 'numeric',
	}).formatToParts(ms)
	const get = (type: string) =>
		Number(parts.find((p) => p.type === type)?.value ?? 0)
	const asUtc = Date.UTC(
		get('year'),
		get('month') - 1,
		get('day'),
		get('hour'),
		get('minute'),
		get('second'),
	)
	return asUtc - Math.floor(ms / 1000) * 1000
}

/** A date and "HH:MM" in Stockholm, as ms since the epoch. */
export function stockholmTime(date: string, time: string): number | undefined {
	const guess = Date.parse(`${date}T${time}:00Z`)
	if (Number.isNaN(guess)) return undefined
	return guess - stockholmOffset(guess)
}

/** "14:05" in Stockholm. */
export function formatClock(ms: number): string {
	return new Date(ms).toLocaleTimeString('sv-SE', {
		timeZone: TZ,
		hour: '2-digit',
		minute: '2-digit',
	})
}

/** "in 23 min", "in 1 h 5 min", or "now". */
export function formatFromNow(ms: number, now: number): string {
	const minutes = Math.round((ms - now) / 60_000)
	if (minutes <= 0) return 'now'
	if (minutes < 60) return `in ${minutes} min`
	const h = Math.floor(minutes / 60)
	const m = minutes % 60
	return m === 0 ? `in ${h} h` : `in ${h} h ${m} min`
}

// ── The model ───────────────────────────────────────────────────────

/** The shared projection model for a state, and the route's length if it's missing. */
export function toModel(state: LiveState, routeLength?: number): LiveModel {
	const length = state.routeLength ?? routeLength ?? 0
	return {
		status: state.status,
		startedAt: state.startedAt,
		finishedAt: state.finishedAt,
		plannedStartAt: state.raceTime
			? stockholmTime(state.raceDate, state.raceTime)
			: undefined,
		plannedPace: state.plannedPace,
		distanceKm: state.distanceKm ?? length / 1000,
		routeLength: length,
		track: state.track,
	}
}

/** Changes whenever the track does, for `DistanceSmoother`. */
export function trackVersion(state: LiveState | null | undefined): string {
	const last = state?.track[state.track.length - 1]
	return `${state?.status}:${state?.track.length}:${last?.t}`
}

// ── Fetching ────────────────────────────────────────────────────────

export async function fetchLiveState(
	raceId: string,
): Promise<LiveState | null> {
	const res = await fetch(
		`${CONVEX_URL}/api/live?race=${encodeURIComponent(raceId)}`,
	)
	if (!res.ok) return null
	return res.json()
}

/** Heights above sea level in metres, every `step` route metres from the start. */
export interface RouteElevation {
	step: number
	values: number[]
}

/** A live event's route, as `/api/live/route` sends it. */
export interface LiveRoute {
	points: LatLng[]
	/** Missing until it's been looked up, a moment after the route's uploaded. */
	elevation?: RouteElevation
}

export async function fetchLiveRoute(
	raceId: string,
): Promise<LiveRoute | null> {
	const res = await fetch(
		`${CONVEX_URL}/api/live/route?race=${encodeURIComponent(raceId)}`,
	)
	if (!res.ok) return null
	return res.json()
}

/** An event on now, or one recently finished (whose replay's on the home feed). */
export interface CurrentLiveEvent {
	raceId: string
	raceName: string
	status: 'live' | 'finished'
	finishedAt?: number
}

/** The events live now, then any finished in the last 12 hours, newest first. */
export async function fetchCurrentLiveEvents(): Promise<CurrentLiveEvent[]> {
	try {
		const res = await fetch(`${CONVEX_URL}/api/live/current`)
		if (!res.ok) return []
		return res.json()
	} catch {
		return []
	}
}

/**
 * Run `tick` every `ms`, and again whenever the tab comes back into view
 * (a phone that's been in a pocket wants fresh data at once).
 */
export function onInterval(tick: () => void, ms: number) {
	const id = setInterval(tick, ms)
	const onVisible = () => {
		if (document.visibilityState === 'visible') tick()
	}
	document.addEventListener('visibilitychange', onVisible)
	onCleanup(() => {
		clearInterval(id)
		document.removeEventListener('visibilitychange', onVisible)
	})
}

/**
 * A live event, kept fresh: polled every minute, with the route fetched once
 * and again only when a new one is uploaded.
 */
export function createLiveEvent(raceId: Accessor<string>) {
	const [state, setState] = createSignal<LiveState | null | undefined>()
	/** Our clock's distance behind the server's, so projections line up. */
	const [skew, setSkew] = createSignal(0)

	const load = async () => {
		const id = raceId()
		const next = await fetchLiveState(id).catch(() => undefined)
		if (next === undefined || id !== raceId()) return
		if (next) setSkew(next.serverNow - Date.now())
		setState(next)
	}
	load()
	onInterval(load, POLL_MS)

	const routeKey = createMemo(() => {
		const s = state()
		return s ? `${raceId()}:${s.routeVersion ?? 0}` : undefined
	})
	const [route] = createResource(routeKey, () => fetchLiveRoute(raceId()))

	return { state, route, skew, refetch: load }
}

/** A built route, memoised on its points. */
export function createRoute(points: Accessor<LatLng[] | null | undefined>) {
	return createMemo(() => {
		const p = points()
		return p && p.length >= 2 ? buildRoute(p) : undefined
	})
}

// ── Admin ───────────────────────────────────────────────────────────

export interface AdminLiveRace {
	_id: string
	name: string
	date: string
	public: boolean
	/** Member keys signed up to the event. */
	attendees: string[]
	/** Guest ids signed up to the event. */
	guests: string[]
}

export interface AdminLiveResult {
	race: AdminLiveRace
	state?: LiveState
	route?: LatLng[] | null
	/** Whether the route's heights have been looked up. */
	hasElevation?: boolean
	error?: string
}

export async function fetchAdminLive(raceId: string): Promise<AdminLiveResult> {
	const token = getAuthToken() ?? ''
	const res = await fetch(
		`${CONVEX_URL}/api/admin/live?token=${encodeURIComponent(token)}&race=${encodeURIComponent(raceId)}`,
	)
	return res.json()
}

export async function fetchAdminLiveList(): Promise<
	{ raceId: string; status: LiveStatus }[]
> {
	const token = getAuthToken()
	if (!token) return []
	const res = await fetch(
		`${CONVEX_URL}/api/admin/live?token=${encodeURIComponent(token)}`,
	)
	if (!res.ok) return []
	return res.json()
}

export type AdminLiveAction =
	| {
			action:
				| 'create'
				| 'remove'
				| 'start'
				| 'finish'
				| 'resume'
				| 'reset'
				| 'elevation'
	  }
	| { action: 'settings'; distanceKm?: number; plannedPace?: number }
	| {
			action: 'route'
			points: LatLng[]
			routeLength: number
			distanceKm?: number
	  }
	| {
			action: 'participant'
			kind: 'member' | 'guest'
			id: string
			running: boolean
	  }
	| { action: 'locations'; points: TrackPoint[] }

export async function postAdminLive(
	raceId: string,
	body: AdminLiveAction,
): Promise<{ ok?: boolean; error?: string }> {
	const token = getAuthToken()
	if (!token) return { error: 'Not signed in' }
	const res = await fetch(`${CONVEX_URL}/api/admin/live`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ token, raceId, ...body }),
	})
	const data = await res.json().catch(() => ({}))
	if (!res.ok) return { error: data?.error ?? `Failed (${res.status})` }
	return data
}

// ── Runners ─────────────────────────────────────────────────────────

/** A participant as drawn: their name and sprites. */
export interface LiveRunner {
	key: string
	kind: 'member' | 'guest'
	id: string
	name: string
	/** Their member or guest page. */
	href: string
	/** Run frames, if they have any drawn. */
	run: string[]
	/** A run frame's height, in the sprite's own pixels, to draw the dance at its scale. */
	height: number
	frameInterval: number
	face?: string
	/** Their run-game dance, for the finish: made on first asking. */
	dance: () => DanceStrip | undefined
}

/** `make`, run on first asking and remembered. */
function once<T>(make: () => T): () => T {
	let made: { value: T } | undefined
	return () => {
		made ??= { value: make() }
		return made.value
	}
}

/** Something with a name and maybe a look: a guest, public or admin. */
interface GuestLike {
	_id: string
	name: string
	parkrunId?: string
	avatar?: Record<string, unknown>
}

const guestFrames = new Map<string, ReturnType<typeof createRunnerFrames>>()

function framesForGuest(guest: GuestLike) {
	const avatar = guest.avatar as CharacterSpriteProps | undefined
	if (!avatar?.head) return undefined
	let frames = guestFrames.get(guest._id)
	if (!frames) {
		try {
			frames = createRunnerFrames(avatar)
			guestFrames.set(guest._id, frames)
		} catch {
			return undefined
		}
	}
	return frames
}

export function resolveRunner(
	p: Pick<LiveParticipant, 'kind' | 'id'>,
	guests: GuestLike[],
): LiveRunner {
	const key = `${p.kind}:${p.id}`
	if (p.kind === 'member') {
		const data = runners[p.id as RunnerName]?.[0]()
		return {
			key,
			kind: p.kind,
			id: p.id,
			name: data?.name ?? p.id,
			href: `/member/${p.id}`,
			run: data?.frames.run ?? [],
			height: data?.height ?? 0,
			frameInterval: data?.frameInterval ?? 80,
			face: data?.frames.face?.[0],
			dance: once(() => (data ? memberDance(p.id, data) : undefined)),
		}
	}
	const guest = guests.find((g) => g._id === p.id)
	const frames = guest ? framesForGuest(guest) : undefined
	return {
		key,
		kind: p.kind,
		id: p.id,
		name: guest?.name ?? 'Guest',
		// As everywhere else: their parkrun number if they've one, else their id.
		href: `/guests/${guest?.parkrunId ?? p.id}`,
		run: frames?.frames.run ?? [],
		height: frames?.height ?? 0,
		frameInterval: 80,
		face: frames?.frames.face?.[0],
		dance: once(() => {
			const look = guest?.avatar as CharacterSpriteProps | undefined
			return look?.head ? lookDanceStrip(`guest:${p.id}`, look) : undefined
		}),
	}
}
