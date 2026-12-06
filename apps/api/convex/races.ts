import { v } from 'convex/values'
import { repeatsOnOrAfter } from '../../../libs/shared/calendar/recurrence'
import {
	type QueryCtx,
	internalMutation,
	mutation,
	query,
} from './_generated/server'
import { logAdminEvent, validateSession } from './auth'
import { finishedLiveSummaries, removeLiveEventForRace } from './live'

const attendeeValidator = v.object({
	runnerId: v.string(),
	position: v.optional(v.number()),
	time: v.optional(v.string()), // hh:mm:ss format
	distance: v.optional(v.number()),
	laps: v.optional(v.number()),
	class: v.optional(v.string()), // groups results in place of laps / distance
	scanned: v.optional(v.boolean()),
})

/**
 * A repeating event. `null` on an update clears one, which `undefined` can't —
 * a field left out of an update is a field left alone.
 */
const recurrenceValidator = v.object({
	freq: v.union(v.literal('weekly'), v.literal('monthly'), v.literal('yearly')),
	interval: v.optional(v.number()),
	until: v.optional(v.string()),
})

const guestAttendeeValidator = v.object({
	guestId: v.id('guests'),
	position: v.optional(v.number()),
	time: v.optional(v.string()), // hh:mm:ss format
	distance: v.optional(v.number()),
	laps: v.optional(v.number()),
	class: v.optional(v.string()), // groups results in place of laps / distance
})

/**
 * A parkrun trip is identified by the event it's going to, so it only makes
 * sense with that parkrun's event page as its website — e.g.
 * https://www.parkrun.se/kalgarden/ or https://parkrun.org.uk/cheltenham/.
 *
 * The admin form checks this against the real list of parkrun domains
 * (apps/web/src/utils/parkrunTrips.ts); this is the backstop behind it, so it
 * only checks the shape of the URL.
 */
const PARKRUN_TRIP_TYPE = 'Parkrun Trip'
const PARKRUN_EVENT_URL =
	/^https?:\/\/(?:www\.)?parkrun\.[a-z]{2,3}(?:\.[a-z]{2,3})?\/[a-z0-9-]+\/?$/i

function tripUrlError(
	type: string | undefined,
	website: string | undefined,
): string | null {
	if (type !== PARKRUN_TRIP_TYPE) return null
	if (website && PARKRUN_EVENT_URL.test(website.trim())) return null
	return 'A parkrun trip needs its parkrun event page as the website'
}

// ── Queries ─────────────────────────────────────────────────────────

export const list = query({
	args: {
		token: v.string(),
		includeOld: v.optional(v.boolean()),
	},
	handler: async (ctx, args) => {
		const session = await validateSession(ctx, args.token)
		if (!session) return []

		const allRaces = await ctx.db.query('races').collect()

		let filtered = allRaces
		if (!args.includeOld) {
			// Only show races whose date is within the last 7 days or in the future.
			// A repeating event's date is where the series started, which may be a
			// long time ago, so it stays listed for as long as it still comes round.
			const cutoff = new Date()
			cutoff.setDate(cutoff.getDate() - 7)
			const cutoffStr = cutoff.toISOString().slice(0, 10)
			filtered = allRaces.filter((r) => repeatsOnOrAfter(r, cutoffStr))
		}

		// Sort ascending by date (furthest future at bottom)
		return filtered.sort((a, b) => a.date.localeCompare(b.date))
	},
})

/**
 * The public races, oldest first. The body of `/api/races` and of the
 * `our-events.json` snapshot.
 */
/**
 * The public races, oldest first, each with its live event in brief once
 * that's finished (`live`), for showing with its results.
 */
export async function publicRaces(ctx: QueryCtx) {
	const allRaces = await ctx.db.query('races').collect()
	const live = await finishedLiveSummaries(ctx)
	return allRaces
		.filter((r) => r.public)
		.sort((a, b) => a.date.localeCompare(b.date))
		.map((r) => {
			const summary = live.get(r._id)
			return summary ? { ...r, live: summary } : r
		})
}

export const listPublic = query({
	args: {},
	handler: (ctx) => publicRaces(ctx),
})

export const getToday = query({
	args: { token: v.string() },
	handler: async (ctx, args) => {
		const session = await validateSession(ctx, args.token)
		if (!session) return []

		const today = new Date().toISOString().slice(0, 10)
		const allRaces = await ctx.db
			.query('races')
			.withIndex('by_date', (q) => q.eq('date', today))
			.collect()

		return allRaces
	},
})

// ── Mutations ───────────────────────────────────────────────────────

export const create = mutation({
	args: {
		token: v.string(),
		date: v.string(),
		name: v.string(),
		website: v.optional(v.string()),
		location: v.optional(v.string()),
		type: v.optional(v.string()),
		time: v.optional(v.string()),
		recurrence: v.optional(recurrenceValidator),
		attendees: v.array(attendeeValidator),
		guests: v.optional(v.array(guestAttendeeValidator)),
		majorEvent: v.optional(v.boolean()),
		public: v.boolean(),
	},
	handler: async (ctx, args) => {
		const session = await validateSession(ctx, args.token, true)
		if (!session) return { error: 'Unauthorized' }

		const tripError = tripUrlError(args.type, args.website)
		if (tripError) return { error: tripError }

		const now = Date.now()
		const id = await ctx.db.insert('races', {
			date: args.date,
			name: args.name,
			website: args.website,
			location: args.location || undefined,
			type: args.type,
			time: args.time || undefined,
			recurrence: args.recurrence,
			attendees: args.attendees,
			guests: args.guests,
			majorEvent: args.majorEvent,
			public: args.public,
			createdAt: now,
			modifiedAt: now,
			modifiedBy: session.username,
		})

		await logAdminEvent(ctx, {
			userId: session.userId,
			username: session.username,
			action: 'created_event',
			detail: `Created event '${args.name}' on ${args.date}`,
			targetType: 'event',
			targetId: id,
		})

		return { id }
	},
})

export const update = mutation({
	args: {
		token: v.string(),
		raceId: v.id('races'),
		date: v.optional(v.string()),
		name: v.optional(v.string()),
		website: v.optional(v.string()),
		location: v.optional(v.string()),
		type: v.optional(v.string()),
		time: v.optional(v.string()),
		recurrence: v.optional(v.union(recurrenceValidator, v.null())),
		attendees: v.optional(v.array(attendeeValidator)),
		guests: v.optional(v.array(guestAttendeeValidator)),
		majorEvent: v.optional(v.boolean()),
		public: v.optional(v.boolean()),
	},
	handler: async (ctx, args) => {
		const session = await validateSession(ctx, args.token, true)
		if (!session) return { error: 'Unauthorized' }

		const existing = await ctx.db.get(args.raceId)
		if (!existing) return { error: 'Race not found' }

		// Check the record as it will be, since either field may be left alone.
		const tripError = tripUrlError(
			args.type !== undefined ? args.type : existing.type,
			args.website !== undefined ? args.website : existing.website,
		)
		if (tripError) return { error: tripError }

		// biome-ignore lint/suspicious/noExplicitAny: necessary for dynamic/WebGL API
		const patch: Record<string, any> = {
			modifiedAt: Date.now(),
			modifiedBy: session.username,
		}

		if (args.date !== undefined) patch.date = args.date
		if (args.name !== undefined) patch.name = args.name
		if (args.website !== undefined) patch.website = args.website
		if (args.type !== undefined) patch.type = args.type
		// An empty time, location or a null recurrence is how the form says
		// "no longer".
		if (args.location !== undefined) patch.location = args.location || undefined
		if (args.time !== undefined) patch.time = args.time || undefined
		if (args.recurrence !== undefined)
			patch.recurrence = args.recurrence ?? undefined
		if (args.attendees !== undefined) patch.attendees = args.attendees
		if (args.guests !== undefined) patch.guests = args.guests
		if (args.majorEvent !== undefined) patch.majorEvent = args.majorEvent
		if (args.public !== undefined) patch.public = args.public

		await ctx.db.patch(args.raceId, patch)

		// Detect scan check-ins: new attendees with scanned=true that weren't scanned before
		if (args.attendees !== undefined) {
			const oldScanned = new Set(
				existing.attendees.filter((a) => a.scanned).map((a) => a.runnerId),
			)
			const newlyScanned = args.attendees.filter(
				(a) => a.scanned && !oldScanned.has(a.runnerId),
			)
			for (const att of newlyScanned) {
				await logAdminEvent(ctx, {
					userId: session.userId,
					username: session.username,
					action: 'scanned_user',
					detail: `Scanned '${att.runnerId}' at '${existing.name}'`,
					targetType: 'event',
					targetId: args.raceId,
				})
			}
		}

		await logAdminEvent(ctx, {
			userId: session.userId,
			username: session.username,
			action: 'edited_event',
			detail: `Edited event '${existing.name}' on ${existing.date}`,
			targetType: 'event',
			targetId: args.raceId,
		})

		return { ok: true }
	},
})

export const remove = mutation({
	args: {
		token: v.string(),
		raceId: v.id('races'),
	},
	handler: async (ctx, args) => {
		const session = await validateSession(ctx, args.token, true)
		if (!session) return { error: 'Unauthorized' }

		const existing = await ctx.db.get(args.raceId)
		if (!existing) return { error: 'Race not found' }

		await ctx.db.delete(args.raceId)
		await removeLiveEventForRace(ctx, args.raceId)

		await logAdminEvent(ctx, {
			userId: session.userId,
			username: session.username,
			action: 'deleted_event',
			detail: `Deleted event '${existing.name}' on ${existing.date}`,
			targetType: 'event',
			targetId: args.raceId,
		})

		return { ok: true }
	},
})

// ── One-offs ────────────────────────────────────────────────────────

/**
 * Track and Food, as a record rather than as code.
 *
 * The Wednesday session used to be conjured onto the calendar by the entry
 * logic itself, from the first Wednesday of July 2025 onwards. It is now an
 * ordinary repeating event, and this puts the row in. Run once, with
 * `npx convex run races:seedTrackAndFood`; running it again does nothing.
 */
export const seedTrackAndFood = internalMutation({
	args: {},
	handler: async (ctx) => {
		const existing = (await ctx.db.query('races').collect()).find(
			(race) => race.type === 'Track and Food' && race.recurrence,
		)
		if (existing) return { id: existing._id, created: false }

		const now = Date.now()
		const id = await ctx.db.insert('races', {
			// The first Wednesday from which it became a standing thing.
			date: '2025-07-02',
			name: 'Track and Food',
			type: 'Track and Food',
			time: '17:30',
			recurrence: { freq: 'weekly', interval: 1 },
			attendees: [],
			public: true,
			createdAt: now,
			modifiedAt: now,
			modifiedBy: 'seed',
		})
		return { id, created: true }
	},
})
