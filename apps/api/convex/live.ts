/**
 * Live events: one of the club's events followed on a map while it happens.
 *
 * An admin sets one up ahead of time (a GPX route, the real distance, a
 * planned pace), starts it, and has their phone send the group's position
 * while it runs, toggling who's running as people join and leave. Everyone is
 * assumed to be together, so there's one position for the whole group.
 *
 * Only some positions are kept (see `addTrackPoint`): enough for the pace of
 * the last kilometre, which visitors project from between polls, and for the
 * replay afterwards.
 */

import { v } from 'convex/values'
import { addTrackPoint, fullTrack } from '../../../libs/shared/live/projection'
import {
	type LiveRunSummary,
	summariseRun,
} from '../../../libs/shared/live/summary'
import { CLUB_MEMBERS, type MemberKey } from '../../../libs/shared/members'
import { buildLive, liveKey } from '../../../libs/shared/notifications/messages'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import {
	type MutationCtx,
	type QueryCtx,
	mutation,
	query,
} from './_generated/server'
import { logAdminEvent, validateSession } from './auth'
import { claimKeys } from './notifications'
import { trackPointValidator } from './schema'

/** Most points a route may have: the database caps arrays at 8192. */
const MAX_ROUTE_POINTS = 4000
/** A phone's clock this far ahead of ours is wrong, not early. */
const MAX_CLOCK_AHEAD = 60_000
/** Kept points are capped well past any event's needs (12 hours at one per 3 minutes is 240). */
const MAX_TRACK_POINTS = 2000
const DEFAULT_PACE = 6 * 60

async function liveEventFor(ctx: QueryCtx, raceId: Id<'races'>) {
	return ctx.db
		.query('liveEvents')
		.withIndex('by_raceId', (q) => q.eq('raceId', raceId))
		.unique()
}

async function routeFor(ctx: QueryCtx, liveEventId: Id<'liveEvents'>) {
	return ctx.db
		.query('liveRoutes')
		.withIndex('by_liveEventId', (q) => q.eq('liveEventId', liveEventId))
		.unique()
}

/** What visitors (and the admin page) are sent: everything but the route. */
function publicState(live: Doc<'liveEvents'>, race: Doc<'races'>) {
	return {
		raceId: race._id,
		raceName: race.name,
		raceDate: race.date,
		raceTime: race.time,
		status: live.status,
		distanceKm: live.distanceKm,
		plannedPace: live.plannedPace ?? DEFAULT_PACE,
		routeLength: live.routeLength,
		routeVersion: live.routeVersion,
		startedAt: live.startedAt,
		finishedAt: live.finishedAt,
		participants: live.participants,
		track: fullTrack(live.track, live.latest),
		updatedAt: live.updatedAt,
		serverNow: Date.now(),
	}
}

export type LiveState = ReturnType<typeof publicState>

/** Resolve a race id from a URL, which may be anything. */
function asRaceId(ctx: QueryCtx, raw: string) {
	return ctx.db.normalizeId('races', raw)
}

// ── Public ──────────────────────────────────────────────────────────

/** A live event's state, for its page and the home feed's map. Public events only. */
export const get = query({
	args: { raceId: v.string() },
	handler: async (ctx, args) => {
		const raceId = asRaceId(ctx, args.raceId)
		if (!raceId) return null
		const race = await ctx.db.get(raceId)
		if (!race?.public) return null
		const live = await liveEventFor(ctx, raceId)
		if (!live) return null
		return publicState(live, race)
	},
})

/** The route of a live event, fetched once per page (and again when its version moves). */
export const getRoute = query({
	args: { raceId: v.string() },
	handler: async (ctx, args) => {
		const raceId = asRaceId(ctx, args.raceId)
		if (!raceId) return null
		const race = await ctx.db.get(raceId)
		if (!race?.public) return null
		const live = await liveEventFor(ctx, raceId)
		if (!live) return null
		const route = await routeFor(ctx, live._id)
		if (!route) return null
		return {
			points: route.points,
			elevation: route.elevation,
			version: live.routeVersion ?? 0,
		}
	},
})

/** The public events live right now, for the home feed to show. */
/** How long a finished event stays on the home feed, with its replay. */
export const RECENTLY_FINISHED_MS = 24 * 60 * 60 * 1000

/**
 * The public events live right now, then any finished since `since` (for the
 * home feed's replay), most recently finished first. `since` comes from the
 * caller: a query's clock doesn't move its cached result on.
 */
export const current = query({
	args: { since: v.optional(v.number()) },
	handler: async (ctx, { since }) => {
		const live = await ctx.db
			.query('liveEvents')
			.withIndex('by_status', (q) => q.eq('status', 'live'))
			.collect()
		const finished =
			since === undefined
				? []
				: await ctx.db
						.query('liveEvents')
						.withIndex('by_status_finishedAt', (q) =>
							q.eq('status', 'finished').gt('finishedAt', since),
						)
						.order('desc')
						.collect()
		const out: {
			raceId: Id<'races'>
			raceName: string
			status: 'live' | 'finished'
			finishedAt?: number
		}[] = []
		for (const l of [...live, ...finished]) {
			const race = await ctx.db.get(l.raceId)
			if (!race?.public) continue
			out.push({
				raceId: race._id,
				raceName: race.name,
				status: l.status === 'live' ? 'live' : 'finished',
				finishedAt: l.finishedAt,
			})
		}
		return out
	},
})

// ── Admin ───────────────────────────────────────────────────────────

/** What the admin page needs of the race itself: who signed up, and if it's public. */
function adminRace(race: Doc<'races'>) {
	return {
		_id: race._id,
		name: race.name,
		date: race.date,
		public: race.public,
		attendees: race.attendees.map((a) => a.runnerId),
		guests: (race.guests ?? []).map((g) => g.guestId),
	}
}

/** The admin page's view: the state, the route, whether the race is public. */
export const adminGet = query({
	args: { token: v.string(), raceId: v.string() },
	handler: async (ctx, args) => {
		const session = await validateSession(ctx, args.token)
		if (!session) return { error: 'Unauthorized' as const }
		const raceId = asRaceId(ctx, args.raceId)
		const race = raceId ? await ctx.db.get(raceId) : null
		if (!race) return { error: 'Event not found' as const }
		const live = await liveEventFor(ctx, race._id)
		if (!live) {
			return { race: adminRace(race) }
		}
		const route = await routeFor(ctx, live._id)
		return {
			race: adminRace(race),
			state: publicState(live, race),
			route: route?.points ?? null,
			hasElevation: !!route?.elevation,
		}
	},
})

/** Which events are live events, and how far along, for the events list. */
export const adminList = query({
	args: { token: v.string() },
	handler: async (ctx, args) => {
		const session = await validateSession(ctx, args.token)
		if (!session) return []
		const all = await ctx.db.query('liveEvents').collect()
		return all.map((l) => ({ raceId: l.raceId, status: l.status }))
	},
})

async function adminContext(
	ctx: MutationCtx,
	token: string,
	rawRaceId: string,
) {
	const session = await validateSession(ctx, token, true)
	if (!session) return { error: 'Unauthorized' } as const
	const raceId = ctx.db.normalizeId('races', rawRaceId)
	const race = raceId ? await ctx.db.get(raceId) : null
	if (!race) return { error: 'Event not found' } as const
	const live = await liveEventFor(ctx, race._id)
	return { session, race, live } as const
}

function touch(username: string) {
	return { updatedAt: Date.now(), modifiedBy: username }
}

export const create = mutation({
	args: { token: v.string(), raceId: v.string() },
	handler: async (ctx, args) => {
		const c = await adminContext(ctx, args.token, args.raceId)
		if ('error' in c) return { error: c.error }
		if (c.live) return { ok: true }
		const now = Date.now()
		const id = await ctx.db.insert('liveEvents', {
			raceId: c.race._id,
			status: 'setup',
			plannedPace: DEFAULT_PACE,
			participants: [],
			track: [],
			createdAt: now,
			...touch(c.session.username),
		})
		await logAdminEvent(ctx, {
			userId: c.session.userId,
			username: c.session.username,
			action: 'created_live_event',
			detail: `Made '${c.race.name}' a live event`,
			targetType: 'event',
			targetId: id,
		})
		return { ok: true }
	},
})

export const updateSettings = mutation({
	args: {
		token: v.string(),
		raceId: v.string(),
		distanceKm: v.optional(v.number()),
		plannedPace: v.optional(v.number()),
	},
	handler: async (ctx, args) => {
		const c = await adminContext(ctx, args.token, args.raceId)
		if ('error' in c) return { error: c.error }
		if (!c.live) return { error: 'Not a live event' }
		const patch: Partial<Doc<'liveEvents'>> = touch(c.session.username)
		if (args.distanceKm !== undefined) {
			if (!(args.distanceKm > 0 && args.distanceKm < 1000)) {
				return { error: 'Distance must be a number of km' }
			}
			patch.distanceKm = args.distanceKm
		}
		if (args.plannedPace !== undefined) {
			if (!(args.plannedPace >= 120 && args.plannedPace <= 3600)) {
				return { error: 'Pace must be between 2:00 and 60:00 per km' }
			}
			patch.plannedPace = args.plannedPace
		}
		await ctx.db.patch(c.live._id, patch)
		return { ok: true }
	},
})

/** Upload a route. The admin page parses and thins the GPX; this stores the line. */
export const setRoute = mutation({
	args: {
		token: v.string(),
		raceId: v.string(),
		points: v.array(v.array(v.number())),
		routeLength: v.number(),
		/** The real distance, if it's not been set yet: defaults to the GPX's. */
		distanceKm: v.optional(v.number()),
	},
	handler: async (ctx, args) => {
		const c = await adminContext(ctx, args.token, args.raceId)
		if ('error' in c) return { error: c.error }
		if (!c.live) return { error: 'Not a live event' }
		if (args.points.length < 2) return { error: 'A route needs two points' }
		if (args.points.length > MAX_ROUTE_POINTS) {
			return { error: `A route can have at most ${MAX_ROUTE_POINTS} points` }
		}
		const valid = args.points.every(
			(p) => p.length === 2 && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180,
		)
		if (!valid) return { error: 'Route points must be [lat, lng]' }

		const existing = await routeFor(ctx, c.live._id)
		if (existing) {
			await ctx.db.patch(existing._id, {
				points: args.points,
				elevation: undefined,
			})
		} else {
			await ctx.db.insert('liveRoutes', {
				liveEventId: c.live._id,
				points: args.points,
			})
		}
		const routeVersion = (c.live.routeVersion ?? 0) + 1
		await ctx.db.patch(c.live._id, {
			routeLength: args.routeLength,
			routeVersion,
			distanceKm: c.live.distanceKm ?? args.distanceKm,
			...touch(c.session.username),
		})
		// Its heights, for the altitude graph, come along a moment later.
		await ctx.scheduler.runAfter(0, internal.liveElevation.fetchForRoute, {
			liveEventId: c.live._id,
			routeVersion,
		})
		return { ok: true }
	},
})

/** Look the route's heights up again: for a route from before they were, or a failed lookup. */
export const refreshElevation = mutation({
	args: { token: v.string(), raceId: v.string() },
	handler: async (ctx, args) => {
		const c = await adminContext(ctx, args.token, args.raceId)
		if ('error' in c) return { error: c.error }
		if (!c.live) return { error: 'Not a live event' }
		if (!(await routeFor(ctx, c.live._id))) {
			return { error: 'Upload a route first' }
		}
		await ctx.scheduler.runAfter(0, internal.liveElevation.fetchForRoute, {
			liveEventId: c.live._id,
			routeVersion: c.live.routeVersion ?? 0,
		})
		return { ok: true }
	},
})

/**
 * Move a live event through its life: start it (from the start line, now),
 * finish it, carry on after a finish pressed too soon, or reset it back to
 * setup, which throws away its track.
 */
export const setStatus = mutation({
	args: {
		token: v.string(),
		raceId: v.string(),
		action: v.union(
			v.literal('start'),
			v.literal('finish'),
			v.literal('resume'),
			v.literal('reset'),
		),
	},
	handler: async (ctx, args) => {
		const c = await adminContext(ctx, args.token, args.raceId)
		if ('error' in c) return { error: c.error }
		const live = c.live
		if (!live) return { error: 'Not a live event' }
		const now = Date.now()
		const base = touch(c.session.username)

		if (args.action === 'start') {
			if (live.status !== 'setup') return { error: 'Already started' }
			const route = await routeFor(ctx, live._id)
			if (!route) return { error: 'Upload a route first' }
			const [lat, lng] = route.points[0]
			await ctx.db.patch(live._id, {
				...base,
				status: 'live',
				startedAt: now,
				finishedAt: undefined,
				track: [{ lat, lng, t: now, d: 0 }],
				latest: undefined,
			})
			await notifyLive(ctx, c.race, live)
		} else if (args.action === 'finish') {
			if (live.status !== 'live') return { error: 'Not running' }
			// The last position is kept, so the replay ends where it did.
			await ctx.db.patch(live._id, {
				...base,
				status: 'finished',
				finishedAt: now,
				track: fullTrack(live.track, live.latest),
				latest: undefined,
			})
		} else if (args.action === 'resume') {
			if (live.status !== 'finished') return { error: 'Not finished' }
			await ctx.db.patch(live._id, {
				...base,
				status: 'live',
				finishedAt: undefined,
			})
		} else {
			// Back to setup: who's running stays, but from the start again.
			const participants = live.participants
				.filter((p) => p.leftAt === undefined)
				.map(({ kind, id, addedToEvent }) => ({ kind, id, addedToEvent }))
			await ctx.db.patch(live._id, {
				...base,
				status: 'setup',
				startedAt: undefined,
				finishedAt: undefined,
				track: [],
				latest: undefined,
				participants: dedupe(participants),
			})
		}

		await logAdminEvent(ctx, {
			userId: c.session.userId,
			username: c.session.username,
			action: `live_event_${args.action}`,
			detail: `Live event '${c.race.name}': ${args.action}`,
			targetType: 'event',
			targetId: live._id,
		})
		return { ok: true }
	},
})

/**
 * Tell everyone with notifications on that a public event has started, with
 * who's running. Once per event (see `liveKey`), so a reset and restart after
 * a false start stays quiet.
 */
async function notifyLive(
	ctx: MutationCtx,
	race: Doc<'races'>,
	live: Doc<'liveEvents'>,
) {
	if (!race.public) return
	const names: string[] = []
	const seen = new Set<string>()
	for (const p of live.participants) {
		const key = `${p.kind}:${p.id}`
		if (p.leftAt !== undefined || seen.has(key)) continue
		seen.add(key)
		if (p.kind === 'member') {
			const name = CLUB_MEMBERS[p.id as MemberKey]?.name
			if (name) names.push(name)
		} else {
			const guestId = ctx.db.normalizeId('guests', p.id)
			const guest = guestId ? await ctx.db.get(guestId) : null
			if (guest) names.push(guest.name)
		}
	}
	const payload = buildLive(race.name, race._id, names)
	const dedupeKey = liveKey(race._id)
	const claimed = await claimKeys(ctx, [
		{ dedupeKey, kind: 'live', title: payload.title, body: payload.body },
	])
	if (claimed.length === 0) return
	await ctx.scheduler.runAfter(0, internal.notificationsSend.sendToAll, {
		payload,
		dedupeKey,
	})
}

function dedupe<T extends { kind: string; id: string }>(list: T[]): T[] {
	const seen = new Set<string>()
	return list.filter((p) => {
		const key = `${p.kind}:${p.id}`
		if (seen.has(key)) return false
		seen.add(key)
		return true
	})
}

/**
 * Someone starts or stops running with the group. Before the start that's
 * just who's lined up; after it, each change is a stint with its times, so
 * the replay and the table know who ran which part.
 *
 * Anyone who runs is one of the event's attendees (or guests), so someone
 * not signed up is added to it. Undone straight away (toggled on by mistake),
 * they're taken back off, as long as it was this that put them there.
 */
export const setParticipant = mutation({
	args: {
		token: v.string(),
		raceId: v.string(),
		kind: v.union(v.literal('member'), v.literal('guest')),
		id: v.string(),
		running: v.boolean(),
	},
	handler: async (ctx, args) => {
		const c = await adminContext(ctx, args.token, args.raceId)
		if ('error' in c) return { error: c.error }
		const { live, race } = c
		if (!live) return { error: 'Not a live event' }
		if (args.kind === 'guest' && !ctx.db.normalizeId('guests', args.id)) {
			return { error: 'Unknown guest' }
		}
		const now = Date.now()
		const participants = [...live.participants]
		const isThem = (p: { kind: string; id: string }) =>
			p.kind === args.kind && p.id === args.id
		let lastIndex = -1
		participants.forEach((p, i) => {
			if (isThem(p)) lastIndex = i
		})
		const last = lastIndex >= 0 ? participants[lastIndex] : undefined
		const isRunning = last !== undefined && last.leftAt === undefined
		if (args.running === isRunning) return { ok: true, eventChanged: false }

		let eventChanged = false
		if (args.running) {
			const onEvent =
				args.kind === 'member'
					? race.attendees.some((a) => a.runnerId === args.id)
					: (race.guests ?? []).some((g) => g.guestId === args.id)
			if (!onEvent) {
				await setOnEvent(
					ctx,
					race,
					args.kind,
					args.id,
					true,
					c.session.username,
				)
				eventChanged = true
			}
			participants.push({
				kind: args.kind,
				id: args.id,
				joinedAt: live.status === 'setup' ? undefined : now,
				...(onEvent ? {} : { addedToEvent: true }),
			})
		} else if (
			live.status === 'setup' ||
			(last?.joinedAt ?? 0) > now - 60_000
		) {
			// Before the start, or toggled on by mistake a moment ago: never ran.
			participants.splice(lastIndex, 1)
			const ranBefore = participants.some(isThem)
			if (last?.addedToEvent && !ranBefore) {
				await setOnEvent(
					ctx,
					race,
					args.kind,
					args.id,
					false,
					c.session.username,
				)
				eventChanged = true
			}
		} else {
			participants[lastIndex] = {
				...(last as Doc<'liveEvents'>['participants'][number]),
				leftAt: now,
			}
		}
		await ctx.db.patch(live._id, { participants, ...touch(c.session.username) })
		if (eventChanged) {
			await logAdminEvent(ctx, {
				userId: c.session.userId,
				username: c.session.username,
				action: 'edited_event',
				detail: `${args.running ? 'Added' : 'Took'} ${args.kind === 'member' ? `'${args.id}'` : 'a guest'} ${args.running ? 'to' : 'off'} '${race.name}' from its live page`,
				targetType: 'event',
				targetId: race._id,
			})
		}
		return { ok: true, eventChanged }
	},
})

/** Put someone on an event's attendees (or guests), or take them off. */
async function setOnEvent(
	ctx: MutationCtx,
	race: Doc<'races'>,
	kind: 'member' | 'guest',
	id: string,
	on: boolean,
	username: string,
) {
	const stamp = { modifiedAt: Date.now(), modifiedBy: username }
	if (kind === 'member') {
		const attendees = on
			? [...race.attendees, { runnerId: id }]
			: race.attendees.filter((a) => a.runnerId !== id)
		await ctx.db.patch(race._id, { attendees, ...stamp })
		return
	}
	const guestId = ctx.db.normalizeId('guests', id)
	if (!guestId) return
	const current = race.guests ?? []
	const guests = on
		? [...current, { guestId }]
		: current.filter((g) => g.guestId !== guestId)
	await ctx.db.patch(race._id, { guests, ...stamp })
}

/**
 * Positions from the group's phone, oldest first. Taken while the event is
 * running and ignored otherwise, so leaving sharing on either side of it is
 * harmless. The phone works out how far along the route each one is, since it
 * has the route already; this only decides which to keep.
 */
export const addLocations = mutation({
	args: {
		token: v.string(),
		raceId: v.string(),
		points: v.array(trackPointValidator),
	},
	handler: async (ctx, args) => {
		// Not `adminContext`: this runs every few seconds, so it skips touching
		// the admin's last-activity time.
		const session = await validateSession(ctx, args.token)
		if (!session) return { error: 'Unauthorized' }
		const raceId = ctx.db.normalizeId('races', args.raceId)
		const live = raceId ? await liveEventFor(ctx, raceId) : null
		if (!live) return { error: 'Not a live event' }
		if (live.status !== 'live') return { ok: true, ignored: true }

		const now = Date.now()
		let kept = live.track
		let latest = live.latest
		const sorted = [...args.points].sort((a, b) => a.t - b.t)
		for (const p of sorted) {
			if (p.t > now + MAX_CLOCK_AHEAD) continue
			if (live.startedAt !== undefined && p.t < live.startedAt) continue
			if (!(p.d >= 0) || (live.routeLength && p.d > live.routeLength + 1))
				continue
			;({ kept, latest } = addTrackPoint(kept, latest, p))
		}
		if (kept.length > MAX_TRACK_POINTS) kept = kept.slice(-MAX_TRACK_POINTS)
		await ctx.db.patch(live._id, { track: kept, latest, updatedAt: now })
		return { ok: true }
	},
})

export const remove = mutation({
	args: { token: v.string(), raceId: v.string() },
	handler: async (ctx, args) => {
		const c = await adminContext(ctx, args.token, args.raceId)
		if ('error' in c) return { error: c.error }
		if (!c.live) return { ok: true }
		await removeLiveEvent(ctx, c.live._id)
		await logAdminEvent(ctx, {
			userId: c.session.userId,
			username: c.session.username,
			action: 'deleted_live_event',
			detail: `'${c.race.name}' is no longer a live event`,
			targetType: 'event',
			targetId: c.race._id,
		})
		return { ok: true }
	},
})

/** Delete a live event and its route. Also called when its race is deleted. */
export async function removeLiveEvent(ctx: MutationCtx, id: Id<'liveEvents'>) {
	const route = await routeFor(ctx, id)
	if (route) await ctx.db.delete(route._id)
	await ctx.db.delete(id)
}

/** Delete the live event belonging to a race, if there is one. */
export async function removeLiveEventForRace(
	ctx: MutationCtx,
	raceId: Id<'races'>,
) {
	const live = await liveEventFor(ctx, raceId)
	if (live) await removeLiveEvent(ctx, live._id)
}

/**
 * Each finished live event in brief, by its race: who ran how far, to show
 * with the race's results (see `publicRaces`).
 */
export async function finishedLiveSummaries(
	ctx: QueryCtx,
): Promise<Map<Id<'races'>, LiveRunSummary>> {
	const finished = await ctx.db
		.query('liveEvents')
		.withIndex('by_status', (q) => q.eq('status', 'finished'))
		.collect()
	const out = new Map<Id<'races'>, LiveRunSummary>()
	for (const l of finished) {
		const routeLength = l.routeLength ?? 0
		const summary = summariseRun(
			{
				status: l.status,
				startedAt: l.startedAt,
				finishedAt: l.finishedAt,
				plannedPace: l.plannedPace ?? 360,
				distanceKm: l.distanceKm ?? routeLength / 1000,
				routeLength,
				track: fullTrack(l.track, l.latest),
			},
			l.participants,
		)
		if (summary) out.set(l.raceId, summary)
	}
	return out
}
