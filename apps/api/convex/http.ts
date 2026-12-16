import { httpRouter } from 'convex/server'
import {
	buildCustom,
	buildTest,
} from '../../../libs/shared/notifications/messages'
import { api, internal } from './_generated/api'
import { type ActionCtx, httpAction } from './_generated/server'
import { RECENTLY_FINISHED_MS } from './live'
import { handleMcpRequest } from './mcp/protocol'
import { type SnapshotFile, getSnapshotFile } from './snapshots'

const http = httpRouter()

// --- CORS helpers ---

const corsHeaders = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
	'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

function jsonResponse(data: unknown, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { 'Content-Type': 'application/json', ...corsHeaders },
	})
}

// --- Notification helpers ---

/** A result an ingest actually created, as the notification trigger wants it. */
interface NewResult {
	parkrunId: string
	event: string
	eventNumber: number
	time: string
	date: string
}

/**
 * Hand freshly inserted results to the notification trigger.
 *
 * Scheduled rather than awaited, so working out PBs and milestones — which
 * means replaying every result the club has — never slows an ingest down or
 * fails one. Both ingest routes end with this; the trigger's dedupe keys stop
 * them announcing the same thing twice.
 */
async function notifyNewResults(ctx: ActionCtx, newResults: NewResult[]) {
	if (newResults.length === 0) return
	await ctx.scheduler.runAfter(
		0,
		internal.notificationTriggers.afterResultsIngest,
		{ newResults },
	)
}

/**
 * A calendar feed is a plain file as far as a subscriber is concerned. An hour
 * of browser/proxy caching is well inside how often calendar apps come back,
 * and the filename is what they show if they can't read the calendar's name.
 */
const calendarHeaders = {
	'Content-Type': 'text/calendar; charset=utf-8',
	'Content-Disposition': 'inline; filename="scoop-bus-run-club.ics"',
	'Cache-Control': 'public, max-age=3600',
	...corsHeaders,
}

// --- Snapshot files ---

/**
 * The public lists are served from their JSON snapshots (see snapshots.ts), so
 * a visit costs one small `appData` read rather than whole tables. `no-cache`
 * has the browser check back every time, and the ETag spares it the bytes when
 * nothing has changed.
 */
const snapshotHeaders = {
	'Content-Type': 'application/json',
	'Cache-Control': 'no-cache',
	...corsHeaders,
}

async function serveSnapshot(
	ctx: ActionCtx,
	request: Request,
	file: SnapshotFile,
) {
	const snapshot = await getSnapshotFile(ctx, file, {
		ifNoneMatch: request.headers.get('If-None-Match') ?? undefined,
	})
	if (!snapshot) return jsonResponse({ error: 'Data unavailable' }, 503)

	const headers = { ETag: `"${snapshot.version}"`, ...snapshotHeaders }
	if (!snapshot.blob) return new Response(null, { status: 304, headers })
	return new Response(snapshot.blob, { headers })
}

// --- CORS preflight ---

http.route({
	path: '/.well-known/cors-preflight',
	method: 'OPTIONS',
	handler: httpAction(async () => {
		return new Response(null, { status: 204, headers: corsHeaders })
	}),
})

// --- GET /api/cache-version ---
// Public, unauthenticated. Returns the last-updated timestamps the client uses
// to decide whether its localStorage cache is stale — as of the snapshots it
// will be served, not the latest write. See `snapshots.cacheVersion`.

http.route({
	path: '/api/cache-version',
	method: 'GET',
	handler: httpAction(async (ctx) => {
		const result = await ctx.runQuery(internal.snapshots.cacheVersion)
		return jsonResponse(result)
	}),
})

// --- GET /api/runners ---

http.route({
	path: '/api/runners',
	method: 'GET',
	handler: httpAction((ctx, request) => serveSnapshot(ctx, request, 'members')),
})

// --- GET /api/runners/:id ---
// Convex httpRouter doesn't support path params, so we use a query param instead:
// GET /api/runner?id=<parkrunId>

http.route({
	path: '/api/runner',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const parkrunId = url.searchParams.get('id')

		if (!parkrunId) {
			return jsonResponse({ error: "Missing 'id' query parameter" }, 400)
		}

		const runner = await ctx.runQuery(api.queries.getRunner, { parkrunId })

		if (!runner) {
			return jsonResponse({ error: 'Runner not found' }, 404)
		}

		return jsonResponse(runner)
	}),
})

// --- GET /api/runner/runs?id=<parkrunId> ---

http.route({
	path: '/api/runner/runs',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const parkrunId = url.searchParams.get('id')

		if (!parkrunId) {
			return jsonResponse({ error: "Missing 'id' query parameter" }, 400)
		}

		const results = await ctx.runQuery(api.queries.getRunResults, {
			parkrunId,
		})
		return jsonResponse(results)
	}),
})

// --- GET /api/results?since=YYYY-MM-DD ---
// `since` is optional; omitting it returns all results.

http.route({
	path: '/api/results',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const sinceDate = new URL(request.url).searchParams.get('since')
		if (!sinceDate) return serveSnapshot(ctx, request, 'results')

		// Filtered from the file rather than the table: no database reads.
		const snapshot = await getSnapshotFile(ctx, 'results')
		if (!snapshot?.blob) return jsonResponse({ error: 'Data unavailable' }, 503)
		const results = JSON.parse(await snapshot.blob.text()) as { date: string }[]
		return new Response(
			JSON.stringify(results.filter((r) => r.date >= sinceDate)),
			{ headers: snapshotHeaders },
		)
	}),
})

// --- GET /api/calendar.ics[?results=true] ---
// The public, subscribable calendar feed. Kept as a file in storage and only
// rebuilt when the data behind it (or the day) has moved on, so a calendar app
// checking in every few hours costs us a version check and a file read.
//
// By default it leaves out everyone's parkrun attendance, which is most of the
// calendar by volume. `?results=true` asks for the lot, and is its own stored
// file rather than a filtered copy of the other.

http.route({
	path: '/api/calendar.ics',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const results = url.searchParams.get('results')
		const variant = results === 'true' || results === '1' ? 'full' : 'noResults'

		let state = await ctx.runQuery(internal.calendar.feedState, { variant })

		if (state.stale) {
			await ctx.runAction(internal.calendar.rebuild, { variant })
			state = await ctx.runQuery(internal.calendar.feedState, { variant })
		}

		if (!state.feed) {
			return new Response('Calendar feed unavailable', {
				status: 503,
				headers: { 'Content-Type': 'text/plain', ...corsHeaders },
			})
		}

		// The version is the whole of what the feed is made of, so it doubles as
		// an ETag: a subscriber that already has this one is spared the bytes.
		const etag = `"${state.feed.version}"`
		if (request.headers.get('If-None-Match') === etag) {
			return new Response(null, {
				status: 304,
				headers: { ETag: etag, ...calendarHeaders },
			})
		}

		const file = await ctx.storage.get(state.feed.storageId)
		if (!file) {
			// The note outlived the file. Build it again rather than 500.
			await ctx.runAction(internal.calendar.rebuild, {
				variant,
				force: true,
			})
			const rebuilt = await ctx.runQuery(internal.calendar.feedState, {
				variant,
			})
			const retry = rebuilt.feed
				? await ctx.storage.get(rebuilt.feed.storageId)
				: null
			if (!retry) {
				return new Response('Calendar feed unavailable', {
					status: 503,
					headers: { 'Content-Type': 'text/plain', ...corsHeaders },
				})
			}
			return new Response(retry, { headers: calendarHeaders })
		}

		return new Response(file, { headers: { ETag: etag, ...calendarHeaders } })
	}),
})

// --- GET /api/events ---

http.route({
	path: '/api/events',
	method: 'GET',
	handler: httpAction((ctx, request) =>
		serveSnapshot(ctx, request, 'parkruns'),
	),
})

// --- GET /api/volunteers ---

http.route({
	path: '/api/volunteers',
	method: 'GET',
	handler: httpAction((ctx, request) =>
		serveSnapshot(ctx, request, 'volunteers'),
	),
})

// --- POST /api/ingest ---
// Receives pre-parsed athlete data from the GitHub Actions Playwright scraper.
// Protected by a shared secret in the Authorization header.

http.route({
	path: '/api/ingest',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		// Verify shared secret
		const authHeader = request.headers.get('Authorization')
		const expectedSecret = process.env.INGEST_SECRET

		if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
			return jsonResponse({ error: 'Unauthorized' }, 401)
		}

		const body = await request.json()
		const athletes = body?.athletes
		const events = body?.events

		if (!Array.isArray(athletes)) {
			return jsonResponse(
				{ error: 'Invalid payload: expected { athletes: [...] }' },
				400,
			)
		}

		let stored = 0
		/** Results this request actually created, for the notifications. */
		const newResults: NewResult[] = []

		for (const athlete of athletes) {
			const { parkrunId, runner, runResults } = athlete

			if (!parkrunId || !runner) continue

			await ctx.runMutation(internal.parkrun.storeRunnerData, {
				parkrunId,
				name: runner.name,
				totalRuns: runner.totalRuns,
				totalJuniorRuns: runner.totalJuniorRuns ?? 0,
			})

			if (Array.isArray(runResults)) {
				for (const result of runResults) {
					const outcome = await ctx.runMutation(
						internal.parkrun.storeRunResult,
						{
							parkrunId,
							event: result.event,
							eventNumber: result.eventNumber,
							position: result.position,
							time: result.time,
							ageGrade: result.ageGrade,
							date: result.date,
						},
					)
					if (outcome === 'inserted') {
						newResults.push({
							parkrunId,
							event: result.event,
							eventNumber: result.eventNumber,
							time: result.time,
							date: result.date,
						})
					}
				}
			}

			stored++
		}

		// Store events (deduplicated by eventId in the mutation)
		let eventsStored = 0
		if (Array.isArray(events)) {
			for (const event of events) {
				if (!event.eventId || !event.name || !event.url || !event.country)
					continue
				await ctx.runMutation(internal.parkrun.storeEvent, {
					eventId: event.eventId,
					name: event.name,
					url: event.url,
					country: event.country,
				})
				eventsStored++
			}
		}

		// Store app data (key/value pairs)
		const appData = body?.appData
		if (appData && typeof appData === 'object') {
			for (const [key, value] of Object.entries(appData)) {
				if (typeof key === 'string' && typeof value === 'string') {
					await ctx.runMutation(internal.parkrun.setAppData, { key, value })
				}
			}
		}

		// Mark parkrun data as updated so clients know to invalidate cache
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'parkrunDataUpdatedAt',
			value: Date.now().toString(),
		})

		await notifyNewResults(ctx, newResults)

		return jsonResponse({ status: 'ok', athletesStored: stored, eventsStored })
	}),
})

// --- POST /api/ingest-volunteers ---
// Receives volunteer data scraped from parkrun event pages.
// Protected by a shared secret in the Authorization header.

http.route({
	path: '/api/ingest-volunteers',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const authHeader = request.headers.get('Authorization')
		const expectedSecret = process.env.INGEST_SECRET

		if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
			return jsonResponse({ error: 'Unauthorized' }, 401)
		}

		const body = await request.json()
		const volunteers = body?.volunteers

		if (!Array.isArray(volunteers)) {
			return jsonResponse(
				{ error: 'Invalid payload: expected { volunteers: [...] }' },
				400,
			)
		}

		let stored = 0
		for (const vol of volunteers) {
			if (
				!vol.parkrunId ||
				!vol.event ||
				!vol.eventNumber ||
				!vol.date ||
				!Array.isArray(vol.roles)
			)
				continue
			await ctx.runMutation(internal.parkrun.storeVolunteer, {
				parkrunId: vol.parkrunId,
				event: vol.event,
				eventNumber: vol.eventNumber,
				date: vol.date,
				roles: vol.roles,
			})
			stored++
		}

		// Store app data (key/value pairs)
		const appData = body?.appData
		if (appData && typeof appData === 'object') {
			for (const [key, value] of Object.entries(appData)) {
				if (typeof key === 'string' && typeof value === 'string') {
					await ctx.runMutation(internal.parkrun.setAppData, { key, value })
				}
			}
		}

		// Mark parkrun data as updated so clients know to invalidate cache
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'parkrunDataUpdatedAt',
			value: Date.now().toString(),
		})

		return jsonResponse({ status: 'ok', volunteersStored: stored })
	}),
})

// --- POST /api/ingest-course ---
// Receives parsed course map data (coordinates + named points) for a parkrun event.
// Protected by a shared secret in the Authorization header.

http.route({
	path: '/api/ingest-course',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const authHeader = request.headers.get('Authorization')
		const expectedSecret = process.env.INGEST_SECRET

		if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
			return jsonResponse({ error: 'Unauthorized' }, 401)
		}

		const body = await request.json()
		const { eventId, coordinates, points } = body

		if (!eventId || !Array.isArray(coordinates)) {
			return jsonResponse(
				{ error: 'Invalid payload: expected { eventId, coordinates, points }' },
				400,
			)
		}

		await ctx.runMutation(internal.courses.storeCourse, {
			eventId,
			coordinates,
			points: points ?? [],
		})

		// Mark parkrun data as updated so clients know to invalidate cache
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'parkrunDataUpdatedAt',
			value: Date.now().toString(),
		})

		return jsonResponse({ status: 'ok', eventId })
	}),
})

// --- GET /api/courses ---
// Returns the list of event IDs that have course map data.

http.route({
	path: '/api/courses',
	method: 'GET',
	handler: httpAction(async (ctx) => {
		const courseEventIds = await ctx.runQuery(
			internal.courses.getAllCourseEventIds,
		)
		return jsonResponse(courseEventIds)
	}),
})

// --- GET /api/course?eventId=... ---
// Returns the full course data for a given event.

http.route({
	path: '/api/course',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const eventId = url.searchParams.get('eventId')

		if (!eventId) {
			return jsonResponse({ error: "Missing 'eventId' query parameter" }, 400)
		}

		const course = await ctx.runQuery(internal.courses.getCourse, { eventId })

		if (!course) {
			return jsonResponse({ error: 'Course not found' }, 404)
		}

		return jsonResponse(course)
	}),
})

// --- GET /api/weather (public) ---
// Returns the current weather for Haga Park. The action serves a cached value
// and only calls the XWeather API when the cache is missing or over an hour old.

http.route({
	path: '/api/weather',
	method: 'GET',
	handler: httpAction(async (ctx) => {
		const weather = await ctx.runAction(api.weather.getWeather)
		return jsonResponse(weather)
	}),
})

// --- GET /api/app-data?key=... ---
// Protected by INGEST_SECRET. Returns the value for a given key from the appData table.

http.route({
	path: '/api/app-data',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const authHeader = request.headers.get('Authorization')
		const expectedSecret = process.env.INGEST_SECRET

		if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
			return jsonResponse({ error: 'Unauthorized' }, 401)
		}

		const url = new URL(request.url)
		const key = url.searchParams.get('key')

		if (!key) {
			return jsonResponse({ error: "Missing 'key' query parameter" }, 400)
		}

		const value = await ctx.runQuery(internal.parkrun.getAppData, { key })
		return jsonResponse({ key, value })
	}),
})

// --- Admin: POST /api/admin/login ---

http.route({
	path: '/api/admin/login',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.auth.login, {
			username: body.username ?? '',
			password: body.password ?? '',
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 401)
		}
		return jsonResponse(result)
	}),
})

// --- Admin: POST /api/admin/logout ---

http.route({
	path: '/api/admin/logout',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		await ctx.runMutation(api.auth.logout, { token: body.token ?? '' })
		return jsonResponse({ ok: true })
	}),
})

// --- Admin: GET /api/admin/validate ---

http.route({
	path: '/api/admin/validate',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const result = await ctx.runQuery(api.auth.validateToken, { token })
		if (!result) return jsonResponse({ error: 'Invalid token' }, 401)
		return jsonResponse(result)
	}),
})

// --- Admin: GET /api/admin/users ---

http.route({
	path: '/api/admin/users',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const users = await ctx.runQuery(api.auth.listUsers, { token })
		return jsonResponse(users)
	}),
})

// --- Admin: POST /api/admin/users ---

http.route({
	path: '/api/admin/users',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.auth.createUser, {
			token: body.token ?? '',
			username: body.username ?? '',
			password: body.password ?? '',
			isSuperAdmin: body.isSuperAdmin ?? false,
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		return jsonResponse(result)
	}),
})

// --- Admin: PUT /api/admin/users ---

http.route({
	path: '/api/admin/users',
	method: 'PUT',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.auth.updateUser, {
			token: body.token ?? '',
			userId: body.userId ?? '',
			username: body.username,
			password: body.password,
			isSuperAdmin: body.isSuperAdmin,
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		return jsonResponse(result)
	}),
})

// --- Admin: POST /api/admin/account/password ---

http.route({
	path: '/api/admin/account/password',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.auth.changePassword, {
			token: body.token ?? '',
			currentPassword: body.currentPassword ?? '',
			newPassword: body.newPassword ?? '',
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		return jsonResponse(result)
	}),
})

// --- GET /api/races (public) ---

http.route({
	path: '/api/races',
	method: 'GET',
	handler: httpAction((ctx, request) =>
		serveSnapshot(ctx, request, 'our-events'),
	),
})

// --- Admin: GET /api/admin/races ---

http.route({
	path: '/api/admin/races',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const includeOld = url.searchParams.get('includeOld') === 'true'
		const races = await ctx.runQuery(api.races.list, { token, includeOld })
		return jsonResponse(races)
	}),
})

// --- Admin: POST /api/admin/races ---

http.route({
	path: '/api/admin/races',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.races.create, {
			token: body.token ?? '',
			date: body.date ?? '',
			name: body.name ?? '',
			website: body.website,
			location: body.location,
			type: body.type,
			time: body.time,
			recurrence: body.recurrence ?? undefined,
			attendees: body.attendees ?? [],
			guests: body.guests,
			majorEvent: body.majorEvent,
			public: body.public ?? true,
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'scoopBusDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- Admin: PUT /api/admin/races ---

http.route({
	path: '/api/admin/races',
	method: 'PUT',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.races.update, {
			token: body.token ?? '',
			raceId: body.raceId ?? '',
			date: body.date,
			name: body.name,
			website: body.website,
			location: body.location,
			type: body.type,
			time: body.time,
			recurrence: body.recurrence,
			attendees: body.attendees,
			guests: body.guests,
			majorEvent: body.majorEvent,
			public: body.public,
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'scoopBusDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- Admin: DELETE /api/admin/races ---

http.route({
	path: '/api/admin/races',
	method: 'DELETE',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const raceId = url.searchParams.get('id') ?? ''
		const result = await ctx.runMutation(api.races.remove, {
			token,
			// biome-ignore lint/suspicious/noExplicitAny: Convex ID cast from URL param
			raceId: raceId as any,
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'scoopBusDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- Admin: GET /api/admin/races/today ---

http.route({
	path: '/api/admin/races/today',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const races = await ctx.runQuery(api.races.getToday, { token })
		return jsonResponse(races)
	}),
})

// --- Live events (see live.ts) ---
// Polled once a minute by everyone watching, so each answers from a single
// indexed read and never sends the route along with the state.

http.route({
	path: '/api/live',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const raceId = new URL(request.url).searchParams.get('race') ?? ''
		const state = await ctx.runQuery(api.live.get, { raceId })
		if (!state) return jsonResponse({ error: 'Not found' }, 404)
		return jsonResponse(state)
	}),
})

http.route({
	path: '/api/live/route',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const raceId = new URL(request.url).searchParams.get('race') ?? ''
		const route = await ctx.runQuery(api.live.getRoute, { raceId })
		if (!route) return jsonResponse({ error: 'Not found' }, 404)
		return jsonResponse(route)
	}),
})

http.route({
	path: '/api/live/current',
	method: 'GET',
	handler: httpAction(async (ctx) => {
		// To the minute, so everyone polling in the same one shares a result.
		const since =
			Math.floor((Date.now() - RECENTLY_FINISHED_MS) / 60_000) * 60_000
		return jsonResponse(await ctx.runQuery(api.live.current, { since }))
	}),
})

http.route({
	path: '/api/admin/live',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const raceId = url.searchParams.get('race')
		if (!raceId) {
			return jsonResponse(await ctx.runQuery(api.live.adminList, { token }))
		}
		const result = await ctx.runQuery(api.live.adminGet, { token, raceId })
		if ('error' in result) return jsonResponse(result, 400)
		return jsonResponse(result)
	}),
})

/**
 * Every admin change to a live event, by `action`: one route rather than
 * seven, since each is a small JSON body with the token and the race.
 */
http.route({
	path: '/api/admin/live',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const token = String(body.token ?? '')
		const raceId = String(body.raceId ?? '')
		let result: { ok?: boolean; error?: string; eventChanged?: boolean }
		switch (body.action) {
			case 'create':
				result = await ctx.runMutation(api.live.create, { token, raceId })
				break
			case 'remove':
				result = await ctx.runMutation(api.live.remove, { token, raceId })
				break
			case 'settings':
				result = await ctx.runMutation(api.live.updateSettings, {
					token,
					raceId,
					distanceKm: body.distanceKm ?? undefined,
					plannedPace: body.plannedPace ?? undefined,
				})
				break
			case 'route':
				result = await ctx.runMutation(api.live.setRoute, {
					token,
					raceId,
					points: body.points ?? [],
					routeLength: Number(body.routeLength) || 0,
					distanceKm: body.distanceKm ?? undefined,
				})
				break
			case 'elevation':
				result = await ctx.runMutation(api.live.refreshElevation, {
					token,
					raceId,
				})
				break
			case 'start':
			case 'finish':
			case 'resume':
			case 'reset':
				result = await ctx.runMutation(api.live.setStatus, {
					token,
					raceId,
					action: body.action,
				})
				break
			case 'participant':
				result = await ctx.runMutation(api.live.setParticipant, {
					token,
					raceId,
					kind: body.kind === 'guest' ? 'guest' : 'member',
					id: String(body.id ?? ''),
					running: Boolean(body.running),
				})
				break
			case 'locations':
				result = await ctx.runMutation(api.live.addLocations, {
					token,
					raceId,
					points: (Array.isArray(body.points) ? body.points : []).map(
						(p: Record<string, unknown>) => ({
							lat: Number(p.lat),
							lng: Number(p.lng),
							t: Number(p.t),
							d: Number(p.d),
						}),
					),
				})
				break
			default:
				result = { error: 'Unknown action' }
		}
		if (result.error) return jsonResponse(result, 400)
		// Joining live can put someone on the event, and a finished one's
		// distances go out with its results: the public list moves on. Not for
		// every position sent, which changes neither.
		if (result.eventChanged || body.action !== 'locations') {
			await ctx.runMutation(internal.parkrun.setAppData, {
				key: 'scoopBusDataUpdatedAt',
				value: Date.now().toString(),
			})
		}
		return jsonResponse(result)
	}),
})

// --- Admin: GET /api/admin/logs ---

http.route({
	path: '/api/admin/logs',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const limit = url.searchParams.get('limit')
		const cursor = url.searchParams.get('cursor')
		const filterUsername = url.searchParams.get('username') || undefined
		const filterAction = url.searchParams.get('action') || undefined
		const result = await ctx.runQuery(api.adminLogs.list, {
			token,
			limit: limit ? Number.parseInt(limit, 10) : undefined,
			cursor: cursor ? Number.parseInt(cursor, 10) : undefined,
			filterUsername,
			filterAction,
		})
		return jsonResponse(result)
	}),
})

// --- GET /api/guests (public) ---

http.route({
	path: '/api/guests',
	method: 'GET',
	handler: httpAction((ctx, request) => serveSnapshot(ctx, request, 'guests')),
})

// --- GET /api/guest?id=<guestId> (public) ---

http.route({
	path: '/api/guest',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const id = url.searchParams.get('id')
		const parkrunId = url.searchParams.get('parkrunId')

		if (parkrunId) {
			const guest = await ctx.runQuery(api.guests.getByParkrunId, { parkrunId })
			if (!guest) return jsonResponse({ error: 'Guest not found' }, 404)
			return jsonResponse(guest)
		}

		if (!id) {
			return jsonResponse(
				{ error: "Missing 'id' or 'parkrunId' query parameter" },
				400,
			)
		}

		// biome-ignore lint/suspicious/noExplicitAny: Convex ID cast from URL param
		const guest = await ctx.runQuery(api.guests.get, { guestId: id as any })
		if (!guest) return jsonResponse({ error: 'Guest not found' }, 404)
		return jsonResponse(guest)
	}),
})

// --- GET /api/guest/results?id=<guestId> (public) ---

http.route({
	path: '/api/guest/results',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const id = url.searchParams.get('id')
		if (!id) {
			return jsonResponse({ error: "Missing 'id' query parameter" }, 400)
		}
		const results = await ctx.runQuery(api.guests.getGuestResults, {
			// biome-ignore lint/suspicious/noExplicitAny: necessary for dynamic/WebGL API
			guestId: id as any,
		})
		return jsonResponse(results)
	}),
})

// --- GET /api/guest-results (public, all) ---

http.route({
	path: '/api/guest-results',
	method: 'GET',
	handler: httpAction((ctx, request) =>
		serveSnapshot(ctx, request, 'guest-results'),
	),
})

// --- Admin: GET /api/admin/guests ---

http.route({
	path: '/api/admin/guests',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const guests = await ctx.runQuery(api.guests.list, { token })
		return jsonResponse(guests)
	}),
})

// --- Admin: POST /api/admin/guests ---

http.route({
	path: '/api/admin/guests',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.guests.create, {
			token: body.token ?? '',
			name: body.name ?? '',
			extra: body.extra,
			parkrunId: body.parkrunId,
			avatar: body.avatar,
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'guestDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- Admin: PUT /api/admin/guests ---

http.route({
	path: '/api/admin/guests',
	method: 'PUT',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.guests.update, {
			token: body.token ?? '',
			guestId: body.guestId ?? '',
			name: body.name,
			extra: body.extra,
			parkrunId: body.parkrunId,
			avatar: body.avatar,
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'guestDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- Admin: DELETE /api/admin/guests ---

http.route({
	path: '/api/admin/guests',
	method: 'DELETE',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const guestId = url.searchParams.get('id') ?? ''
		const result = await ctx.runMutation(api.guests.remove, {
			token,
			// biome-ignore lint/suspicious/noExplicitAny: Convex ID cast from URL param
			guestId: guestId as any,
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'guestDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- Admin: POST /api/admin/guest-result ---

http.route({
	path: '/api/admin/guest-result',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.guests.addGuestResult, {
			token: body.token ?? '',
			guestId: body.guestId ?? '',
			event: body.event ?? '',
			eventNumber: body.eventNumber ?? 0,
			position: body.position ?? 0,
			time: body.time ?? '',
			date: body.date ?? '',
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'guestDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- Admin: DELETE /api/admin/guest-result ---

http.route({
	path: '/api/admin/guest-result',
	method: 'DELETE',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const resultId = url.searchParams.get('id') ?? ''
		const result = await ctx.runMutation(api.guests.removeGuestResult, {
			token,
			// biome-ignore lint/suspicious/noExplicitAny: Convex ID cast from URL param
			resultId: resultId as any,
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'guestDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- GET /api/guest-volunteers (public, all) ---

http.route({
	path: '/api/guest-volunteers',
	method: 'GET',
	handler: httpAction((ctx, request) =>
		serveSnapshot(ctx, request, 'guest-volunteers'),
	),
})

// --- Admin: POST /api/admin/guest-volunteer ---

http.route({
	path: '/api/admin/guest-volunteer',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.guests.addGuestVolunteer, {
			token: body.token ?? '',
			guestId: body.guestId ?? '',
			event: body.event ?? '',
			eventNumber: body.eventNumber ?? 0,
			roles: Array.isArray(body.roles) ? body.roles : [],
			date: body.date ?? '',
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'guestDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- Admin: DELETE /api/admin/guest-volunteer ---

http.route({
	path: '/api/admin/guest-volunteer',
	method: 'DELETE',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const result = await ctx.runMutation(api.guests.removeGuestVolunteer, {
			token: url.searchParams.get('token') ?? '',
			// biome-ignore lint/suspicious/noExplicitAny: Convex ID cast from URL param
			guestId: (url.searchParams.get('guestId') ?? '') as any,
			event: url.searchParams.get('event') ?? '',
			eventNumber: Number(url.searchParams.get('eventNumber') ?? '0'),
		})
		if ('error' in result) {
			return jsonResponse({ error: result.error }, 400)
		}
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'guestDataUpdatedAt',
			value: Date.now().toString(),
		})
		return jsonResponse(result)
	}),
})

// --- GET /api/largest-clubs (public) ---
// The top two clubs by total runs (plus ties, plus Scoop Bus Run Club) with
// their recent runs-per-week rate and overtake projections.

http.route({
	path: '/api/largest-clubs',
	method: 'GET',
	handler: httpAction(async (ctx) => {
		const summary = await ctx.runQuery(api.largestClubs.getSummary)
		return jsonResponse(summary)
	}),
})

// --- GET /api/largest-clubs/all (public) ---
// Every weekly snapshot, for graphing.

http.route({
	path: '/api/largest-clubs/all',
	method: 'GET',
	handler: httpAction(async (ctx) => {
		const snapshots = await ctx.runQuery(api.largestClubs.listAll)
		return jsonResponse(snapshots)
	}),
})

// --- POST /api/ingest-largest-clubs ---
// Receives the parkrun Sweden largest-clubs league table, scraped weekly.
// Protected by a shared secret in the Authorization header.

http.route({
	path: '/api/ingest-largest-clubs',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const authHeader = request.headers.get('Authorization')
		const expectedSecret = process.env.INGEST_SECRET

		if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
			return jsonResponse({ error: 'Unauthorized' }, 401)
		}

		const body = await request.json()
		const clubs = body?.clubs
		const week = body?.week

		if (!Array.isArray(clubs) || typeof week !== 'string' || !week) {
			return jsonResponse(
				{ error: 'Invalid payload: expected { week, clubs: [...] }' },
				400,
			)
		}

		let stored = 0
		for (const club of clubs) {
			if (
				typeof club?.name !== 'string' ||
				!club.name ||
				typeof club.members !== 'number' ||
				typeof club.events !== 'number'
			)
				continue

			await ctx.runMutation(internal.largestClubs.storeSnapshot, {
				week,
				clubId: club.clubId,
				name: club.name,
				members: club.members,
				events: club.events,
			})
			stored++
		}

		// Recompute the projection from the snapshots we just stored, so the
		// ingest response can report the current estimate.
		const summary = await ctx.runQuery(api.largestClubs.getSummary)

		// Mark largest-clubs data as updated so clients know to invalidate cache
		await ctx.runMutation(internal.parkrun.setAppData, {
			key: 'largestClubsUpdatedAt',
			value: Date.now().toString(),
		})

		await ctx.scheduler.runAfter(
			0,
			internal.notificationTriggers.afterLargestClubsIngest,
			{},
		)

		return jsonResponse({
			status: 'ok',
			week,
			clubsStored: stored,
			estimatedWeeksToLargest: summary.estimatedWeeksToLargest,
		})
	}),
})

// --- Admin: GET /api/admin/parkruns ---
// Returns paginated parkrun events (distinct event+eventNumber combos from runResults)

http.route({
	path: '/api/admin/parkruns',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''

		// Validate admin session
		const session = await ctx.runQuery(api.auth.validateToken, { token })
		if (!session) return jsonResponse({ error: 'Unauthorized' }, 401)

		const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'))
		const pageSize = 10
		const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()

		const results = await ctx.runQuery(api.queries.getRecentResults, {
			sinceDate: '0000-00-00',
		})

		// Build distinct parkrun events
		const eventMap = new Map<
			string,
			{
				event: string
				eventName: string
				eventNumber: number
				date: string
				resultCount: number
			}
		>()
		for (const r of results) {
			const key = `${r.event}#${r.eventNumber}`
			if (!eventMap.has(key)) {
				eventMap.set(key, {
					event: r.event,
					eventName: r.eventName,
					eventNumber: r.eventNumber,
					date: r.date,
					resultCount: 0,
				})
			}
			// biome-ignore lint/style/noNonNullAssertion: map.set above guarantees key exists
			eventMap.get(key)!.resultCount++
		}

		// Parkruns members only volunteered at, so guests can be added there too
		const volunteers = await ctx.runQuery(api.queries.getAllVolunteers)
		for (const v of volunteers) {
			const key = `${v.event}#${v.eventNumber}`
			if (!eventMap.has(key)) {
				eventMap.set(key, {
					event: v.event,
					eventName: v.eventName,
					eventNumber: v.eventNumber,
					date: v.date,
					resultCount: 0,
				})
			}
		}

		let allEvents = Array.from(eventMap.values()).sort((a, b) => {
			const dateCompare = b.date.localeCompare(a.date)
			if (dateCompare !== 0) return dateCompare
			return b.eventNumber - a.eventNumber
		})

		if (search) {
			allEvents = allEvents.filter(
				(e) =>
					e.eventName.toLowerCase().includes(search) ||
					e.event.toLowerCase().includes(search) ||
					e.date.includes(search) ||
					String(e.eventNumber).includes(search),
			)
		}

		const total = allEvents.length
		const totalPages = Math.ceil(total / pageSize)
		const start = (page - 1) * pageSize
		const items = allEvents.slice(start, start + pageSize)

		// Fetch guest results for these parkrun events
		const guestResults = await ctx.runQuery(api.guests.getAllGuestResults)
		const guestResultsByEvent = new Map<string, typeof guestResults>()
		for (const gr of guestResults) {
			const key = `${gr.event}#${gr.eventNumber}`
			if (!guestResultsByEvent.has(key)) guestResultsByEvent.set(key, [])
			guestResultsByEvent.get(key)?.push(gr)
		}

		const guestVolunteers = await ctx.runQuery(api.guests.getAllGuestVolunteers)
		const guestVolunteersByEvent = new Map<string, typeof guestVolunteers>()
		for (const gv of guestVolunteers) {
			const key = `${gv.event}#${gv.eventNumber}`
			if (!guestVolunteersByEvent.has(key)) guestVolunteersByEvent.set(key, [])
			guestVolunteersByEvent.get(key)?.push(gv)
		}

		const itemsWithGuests = items.map((item) => ({
			...item,
			guestResults:
				guestResultsByEvent.get(`${item.event}#${item.eventNumber}`) ?? [],
			guestVolunteers:
				guestVolunteersByEvent.get(`${item.event}#${item.eventNumber}`) ?? [],
		}))

		return jsonResponse({ items: itemsWithGuests, page, totalPages, total })
	}),
})

// --- Admin: POST /api/admin/manual-ingest ---
// Receives data the Process Results admin page parsed in the browser from
// hand-downloaded parkrun pages — the fallback for when the scrapers are being
// blocked. Every section is optional so the page can upload in small chunks,
// and each one runs through the same internal mutations as the scraper's own
// ingest endpoints above. Authorised by an admin session rather than the
// INGEST_SECRET, which only the scripts hold.

http.route({
	path: '/api/admin/manual-ingest',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const token: string = body?.token ?? ''

		const session = await ctx.runQuery(api.auth.validateToken, { token })
		if (!session) return jsonResponse({ error: 'Unauthorized' }, 401)

		const counts = {
			runners: 0,
			runResults: 0,
			events: 0,
			volunteers: 0,
			clubs: 0,
			courses: 0,
		}
		let touchedParkrunData = false
		let estimatedWeeksToLargest: number | null = null

		// --- Athlete results (mirrors /api/ingest) ---

		let latestResultDate = ''
		/** Results this upload actually created, for the notifications. */
		const newResults: NewResult[] = []

		if (Array.isArray(body?.athletes)) {
			for (const athlete of body.athletes) {
				const { parkrunId, runner, runResults } = athlete
				if (!parkrunId || !runner) continue

				await ctx.runMutation(internal.parkrun.storeRunnerData, {
					parkrunId,
					name: runner.name,
					totalRuns: runner.totalRuns,
					totalJuniorRuns: runner.totalJuniorRuns ?? 0,
				})
				counts.runners++

				if (Array.isArray(runResults)) {
					for (const result of runResults) {
						const outcome = await ctx.runMutation(
							internal.parkrun.storeRunResult,
							{
								parkrunId,
								event: result.event,
								eventNumber: result.eventNumber,
								position: result.position,
								time: result.time,
								ageGrade: result.ageGrade,
								date: result.date,
							},
						)
						if (outcome === 'inserted') {
							newResults.push({
								parkrunId,
								event: result.event,
								eventNumber: result.eventNumber,
								time: result.time,
								date: result.date,
							})
						}
						counts.runResults++
						if (result.date > latestResultDate) latestResultDate = result.date
					}
				}
			}

			if (latestResultDate) {
				await ctx.runMutation(internal.manualResults.raiseWatermark, {
					key: 'latestResultsScrapeDate',
					value: latestResultDate,
					compare: 'date',
				})
			}

			touchedParkrunData = true
		}

		// --- Events discovered in those results ---

		if (Array.isArray(body?.events)) {
			for (const event of body.events) {
				if (!event.eventId || !event.name || !event.url || !event.country)
					continue
				await ctx.runMutation(internal.parkrun.storeEvent, {
					eventId: event.eventId,
					name: event.name,
					url: event.url,
					country: event.country,
				})
				counts.events++
			}
			touchedParkrunData = true
		}

		// --- Volunteers (mirrors /api/ingest-volunteers) ---

		if (Array.isArray(body?.volunteers)) {
			/** Highest event number seen per event, for the scrape watermarks. */
			const highestByEvent = new Map<string, number>()

			for (const vol of body.volunteers) {
				if (
					!vol.parkrunId ||
					!vol.event ||
					!vol.eventNumber ||
					!vol.date ||
					!Array.isArray(vol.roles)
				)
					continue

				await ctx.runMutation(internal.parkrun.storeVolunteer, {
					parkrunId: vol.parkrunId,
					event: vol.event,
					eventNumber: vol.eventNumber,
					date: vol.date,
					roles: vol.roles,
				})
				counts.volunteers++

				const highest = highestByEvent.get(vol.event) ?? 0
				if (vol.eventNumber > highest) {
					highestByEvent.set(vol.event, vol.eventNumber)
				}
			}

			// An event page with no tracked volunteers on it still counts as
			// scraped, so the page sends the numbers it processed separately.
			if (Array.isArray(body?.volunteerEvents)) {
				for (const processed of body.volunteerEvents) {
					if (!processed?.event || !processed?.eventNumber) continue
					const highest = highestByEvent.get(processed.event) ?? 0
					if (processed.eventNumber > highest) {
						highestByEvent.set(processed.event, processed.eventNumber)
					}
				}
			}

			for (const [eventId, eventNumber] of highestByEvent) {
				const capitalised = eventId.charAt(0).toUpperCase() + eventId.slice(1)
				await ctx.runMutation(internal.manualResults.raiseWatermark, {
					key: `latest${capitalised}EventNumber`,
					value: String(eventNumber),
					compare: 'number',
				})
			}

			touchedParkrunData = true
		}

		// --- Course maps (mirrors /api/ingest-course) ---

		if (Array.isArray(body?.courses)) {
			for (const course of body.courses) {
				if (!course?.eventId || !Array.isArray(course.coordinates)) continue
				await ctx.runMutation(internal.courses.storeCourse, {
					eventId: course.eventId,
					coordinates: course.coordinates,
					points: course.points ?? [],
				})
				counts.courses++
			}
			touchedParkrunData = true
		}

		// --- Largest clubs league table (mirrors /api/ingest-largest-clubs) ---

		const largestClubs = body?.largestClubs
		if (largestClubs && Array.isArray(largestClubs.clubs)) {
			const week = largestClubs.week
			if (typeof week !== 'string' || !week) {
				return jsonResponse(
					{ error: 'Invalid payload: largestClubs needs a week' },
					400,
				)
			}

			for (const club of largestClubs.clubs) {
				if (
					typeof club?.name !== 'string' ||
					!club.name ||
					typeof club.members !== 'number' ||
					typeof club.events !== 'number'
				)
					continue

				await ctx.runMutation(internal.largestClubs.storeSnapshot, {
					week,
					clubId: club.clubId,
					name: club.name,
					members: club.members,
					events: club.events,
				})
				counts.clubs++
			}

			const summary = await ctx.runQuery(api.largestClubs.getSummary)
			estimatedWeeksToLargest = summary.estimatedWeeksToLargest

			await ctx.runMutation(internal.parkrun.setAppData, {
				key: 'largestClubsUpdatedAt',
				value: Date.now().toString(),
			})

			await ctx.scheduler.runAfter(
				0,
				internal.notificationTriggers.afterLargestClubsIngest,
				{},
			)
		}

		if (touchedParkrunData) {
			await ctx.runMutation(internal.parkrun.setAppData, {
				key: 'parkrunDataUpdatedAt',
				value: Date.now().toString(),
			})
		}

		await notifyNewResults(ctx, newResults)

		// --- Record what was uploaded ---

		const summaryParts: string[] = []
		if (counts.runners) {
			summaryParts.push(
				`${counts.runners} runner(s), ${counts.runResults} result(s)`,
			)
		}
		if (counts.events) summaryParts.push(`${counts.events} event(s)`)
		if (counts.volunteers) {
			summaryParts.push(`${counts.volunteers} volunteer record(s)`)
		}
		if (counts.courses) summaryParts.push(`${counts.courses} course(s)`)
		if (counts.clubs) summaryParts.push(`${counts.clubs} club snapshot(s)`)

		if (summaryParts.length > 0) {
			await ctx.runMutation(internal.manualResults.logIngest, {
				token,
				detail: `Manual upload: ${summaryParts.join(', ')}`,
			})
		}

		return jsonResponse({
			status: 'ok',
			...counts,
			latestResultDate: latestResultDate || undefined,
			estimatedWeeksToLargest,
		})
	}),
})

// --- Web push notifications (public) ---

/**
 * The VAPID public key, served rather than baked into the web build.
 *
 * The key identifies us to the push services and is public by design — the
 * browser has to have it to make a subscription. Serving it means the key lives
 * in exactly one place, and rotating it doesn't need a site rebuild.
 */
http.route({
	path: '/api/notifications/vapid-public-key',
	method: 'GET',
	handler: httpAction(async () => {
		const key = process.env.VAPID_PUBLIC_KEY
		if (!key) {
			return jsonResponse({ error: 'Push is not configured' }, 503)
		}
		return jsonResponse({ publicKey: key })
	}),
})

// --- POST /api/notifications/subscribe ---

http.route({
	path: '/api/notifications/subscribe',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const endpoint: string = body?.endpoint ?? ''
		const p256dh: string = body?.keys?.p256dh ?? ''
		const auth: string = body?.keys?.auth ?? ''

		const result = await ctx.runMutation(api.notifications.subscribe, {
			endpoint,
			p256dh,
			auth,
			userAgent: request.headers.get('user-agent') ?? undefined,
			ip: clientIp(request),
		})

		if (result.status === 'rejected') return jsonResponse(result, 400)
		return jsonResponse(result)
	}),
})

// --- POST /api/notifications/unsubscribe ---

http.route({
	path: '/api/notifications/unsubscribe',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.notifications.unsubscribe, {
			endpoint: body?.endpoint ?? '',
		})
		return jsonResponse(result)
	}),
})

// --- GET /api/notifications/status?endpoint=... ---
// What the page shows on load: does the backend still know this browser?

http.route({
	path: '/api/notifications/status',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const endpoint = url.searchParams.get('endpoint') ?? ''
		if (!endpoint) return jsonResponse({ subscribed: false })

		const subscribed = await ctx.runQuery(api.notifications.isSubscribed, {
			endpoint,
		})
		return jsonResponse({ subscribed })
	}),
})

// --- POST /api/notifications/test ---
// The Test Notification button. Only reaches an endpoint that's already
// subscribed, so it can't be used to push at an arbitrary browser.

http.route({
	path: '/api/notifications/test',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const endpoint: string = body?.endpoint ?? ''
		if (!endpoint) return jsonResponse({ error: 'Missing endpoint' }, 400)

		const result = await ctx.runAction(internal.notificationsSend.sendToOne, {
			endpoint,
			payload: buildTest(),
		})

		if (!result.sent) return jsonResponse({ error: result.error }, 400)
		return jsonResponse({ status: 'sent' })
	}),
})

// --- Admin: notifications ---

// GET /api/admin/notifications?token=... — history, queue, and reach.

http.route({
	path: '/api/admin/notifications',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const limit = url.searchParams.get('limit')
		const cursor = url.searchParams.get('cursor')

		const [sent, custom, subscribers] = await Promise.all([
			ctx.runQuery(api.notifications.listSent, {
				token,
				limit: limit ? Number.parseInt(limit, 10) : undefined,
				cursor: cursor ? Number.parseInt(cursor, 10) : undefined,
			}),
			ctx.runQuery(api.customNotifications.listRecent, { token }),
			ctx.runQuery(api.notifications.subscriberCount, { token }),
		])

		return jsonResponse({
			sent: sent.notifications,
			hasMore: sent.hasMore,
			scheduled: custom.scheduled,
			subscribers,
		})
	}),
})

// POST /api/admin/notifications — compose one, now or for later.

http.route({
	path: '/api/admin/notifications',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.customNotifications.create, {
			token: body?.token ?? '',
			title: body?.title ?? '',
			body: body?.body ?? '',
			url: body?.url ?? '',
			sendAt: typeof body?.sendAt === 'number' ? body.sendAt : Date.now(),
		})
		if ('error' in result) {
			return jsonResponse(result, result.error === 'Unauthorized' ? 401 : 400)
		}
		return jsonResponse(result)
	}),
})

// POST /api/admin/notifications/cancel — call off a scheduled one.

http.route({
	path: '/api/admin/notifications/cancel',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		if (!body?.id) return jsonResponse({ error: 'Missing id' }, 400)

		const result = await ctx.runMutation(api.customNotifications.cancel, {
			token: body?.token ?? '',
			id: body.id,
		})
		if ('error' in result) {
			return jsonResponse(result, result.error === 'Unauthorized' ? 401 : 400)
		}
		return jsonResponse(result)
	}),
})

// POST /api/admin/notifications/preview — send the draft to your own device
// only, so it can be read on a lock screen before everyone gets it.

http.route({
	path: '/api/admin/notifications/preview',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const session = await ctx.runQuery(api.auth.validateToken, {
			token: body?.token ?? '',
		})
		if (!session) return jsonResponse({ error: 'Unauthorized' }, 401)
		if (!session.isSuperAdmin) {
			return jsonResponse(
				{ error: 'Only super-admins can send notifications' },
				403,
			)
		}

		const endpoint: string = body?.endpoint ?? ''
		if (!endpoint) {
			return jsonResponse(
				{ error: 'This browser has notifications turned off' },
				400,
			)
		}

		const title: string = (body?.title ?? '').trim()
		const text: string = (body?.body ?? '').trim()
		if (!title || !text) {
			return jsonResponse({ error: 'Give it a title and a message' }, 400)
		}

		const result = await ctx.runAction(internal.notificationsSend.sendToOne, {
			endpoint,
			payload: buildCustom(title, text, body?.url || '/'),
		})

		if (!result.sent) return jsonResponse({ error: result.error }, 400)
		return jsonResponse({ status: 'sent' })
	}),
})

// --- Custom racers (visitor-created runners) ---

/**
 * Convex sits behind a proxy, so the socket address is useless — the client's
 * address is the first entry of `x-forwarded-for`. Only used for rate limiting
 * and for linking abusive submissions in the admin page.
 */
function clientIp(request: Request): string {
	const forwarded = request.headers.get('x-forwarded-for') ?? ''
	const first = forwarded.split(',')[0]?.trim()
	return first || request.headers.get('cf-connecting-ip') || ''
}

// --- GET /api/custom-racers (public) ---

http.route({
	path: '/api/custom-racers',
	method: 'GET',
	handler: httpAction(async (ctx) => {
		const racers = await ctx.runQuery(api.customRacers.listPublic)
		return jsonResponse(racers)
	}),
})

// --- GET /api/custom-racers/mine?secretId=<id> ---

http.route({
	path: '/api/custom-racers/mine',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const secretId = url.searchParams.get('secretId') ?? ''
		const result = await ctx.runQuery(api.customRacers.listMine, { secretId })
		return jsonResponse(result)
	}),
})

// --- POST /api/custom-racers (public, rate limited by IP + browser id) ---

http.route({
	path: '/api/custom-racers',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.customRacers.create, {
			name: body.name ?? '',
			avatar: body.avatar,
			speed: typeof body.speed === 'number' ? body.speed : 0.5,
			secretId: body.secretId ?? '',
			ip: clientIp(request),
		})
		if ('error' in result) {
			// 429 for "you've had your five", 409 for "the header is full"
			const status =
				result.error === 'limit' ? 429 : result.error === 'full' ? 409 : 400
			return jsonResponse(result, status)
		}
		return jsonResponse(result)
	}),
})

// --- GET /api/pumpkins?count=<n> (public) ---
// A random handful of carved pumpkins. Picked here rather than in the query,
// whose answer Convex caches.

const MAX_PUMPKINS_PER_REQUEST = 20

http.route({
	path: '/api/pumpkins',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const asked = Number(new URL(request.url).searchParams.get('count'))
		const count = Math.min(
			MAX_PUMPKINS_PER_REQUEST,
			Number.isInteger(asked) && asked > 0 ? asked : 5,
		)
		const patch = await ctx.runQuery(api.pumpkins.listPublic)
		// The first `count` of a shuffle, without shuffling the rest.
		for (let i = 0; i < Math.min(count, patch.length); i++) {
			const j = i + Math.floor(Math.random() * (patch.length - i))
			;[patch[i], patch[j]] = [patch[j], patch[i]]
		}
		return jsonResponse(patch.slice(0, count))
	}),
})

// --- GET /api/pumpkins/all (public) ---
// The patch, newest first, then Josh's: as much of it as `listPublic` reads.

http.route({
	path: '/api/pumpkins/all',
	method: 'GET',
	handler: httpAction(async (ctx) => {
		return jsonResponse(await ctx.runQuery(api.pumpkins.listPublic))
	}),
})

// --- POST /api/pumpkins (public, rate limited by IP) ---

http.route({
	path: '/api/pumpkins',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.pumpkins.create, {
			name: typeof body.name === 'string' ? body.name : '',
			carver: typeof body.carver === 'string' ? body.carver : '',
			carved: Array.isArray(body.carved) ? body.carved : [],
			ip: clientIp(request),
		})
		if ('error' in result) {
			return jsonResponse(result, result.error === 'limit' ? 429 : 400)
		}
		return jsonResponse(result)
	}),
})

// --- POST /api/scoopies (public, rate limited by IP) ---
// A Scoopies ballot: { votes: [{ category, member, reason? }] }.

http.route({
	path: '/api/scoopies',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await jsonBody(request)
		const result = await ctx.runMutation(internal.scoopies.submit, {
			votes: Array.isArray(body.votes) ? body.votes : [],
			ip: clientIp(request),
		})
		if ('error' in result) {
			return jsonResponse(result, result.error === 'limit' ? 429 : 400)
		}
		return jsonResponse(result)
	}),
})

// --- The run game's high scores (public, rate limited by IP) ---
// Posted as plain text, as the pumpkins are, so the browser sends them
// without asking first (no CORS preflight).

/** A request's JSON body, or nothing if it isn't any. */
async function jsonBody(request: Request): Promise<Record<string, unknown>> {
	try {
		const body = await request.json()
		return body && typeof body === 'object' ? body : {}
	} catch {
		return {}
	}
}

// POST /api/run/start { table } → { ticket }
http.route({
	path: '/api/run/start',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await jsonBody(request)
		const result = await ctx.runMutation(internal.runScores.start, {
			table: typeof body.table === 'string' ? body.table : '',
			ip: clientIp(request),
		})
		if ('error' in result)
			return jsonResponse(result, result.error === 'limit' ? 429 : 400)
		return jsonResponse(result)
	}),
})

// POST /api/run/score { ticket, table, playerId, name, icon, ... } → { rank }
// Saved with the name and head it's sent with, to the player's profile.
http.route({
	path: '/api/run/score',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await jsonBody(request)
		const text = (key: string) =>
			typeof body[key] === 'string' ? (body[key] as string) : ''
		const number = (key: string) =>
			typeof body[key] === 'number' ? (body[key] as number) : -1
		const icon = body.icon as { member?: unknown; look?: unknown } | undefined
		const bonuses: Record<string, { count: number; points: number }> = {}
		for (const [kind, bonus] of Object.entries(
			(body.bonuses as Record<string, unknown>) ?? {},
		)) {
			const { count, points } = (bonus ?? {}) as Record<string, unknown>
			if (typeof count === 'number' && typeof points === 'number')
				bonuses[kind] = { count, points }
		}
		const result = await ctx.runMutation(internal.runScores.submit, {
			ticket: text('ticket'),
			table: text('table'),
			playerId: text('playerId'),
			name: text('name'),
			icon:
				typeof icon?.member === 'string'
					? { member: icon.member }
					: { look: icon?.look ?? null },
			date: text('date'),
			score: number('score'),
			metres: number('metres'),
			ticks: number('ticks'),
			courses: Math.max(0, number('courses')),
			finished: body.finished === true,
			bonuses,
			ip: clientIp(request),
		})
		if ('error' in result)
			return jsonResponse(result, result.error === 'limit' ? 429 : 400)
		return jsonResponse(result)
	}),
})

// POST /api/run/profile { playerId, name, icon } → { saved }
// A player's name and head, on every table they're on.
http.route({
	path: '/api/run/profile',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await jsonBody(request)
		const icon = body.icon as { member?: unknown; look?: unknown } | undefined
		const result = await ctx.runMutation(internal.runScores.saveProfile, {
			playerId: typeof body.playerId === 'string' ? body.playerId : '',
			name: typeof body.name === 'string' ? body.name : '',
			icon:
				typeof icon?.member === 'string'
					? { member: icon.member }
					: { look: icon?.look ?? null },
			ip: clientIp(request),
		})
		if ('error' in result)
			return jsonResponse(result, result.error === 'limit' ? 429 : 400)
		return jsonResponse(result)
	}),
})

// GET /api/run/scores?table=<id>[&player=<id>] → { entries, mine }
http.route({
	path: '/api/run/scores',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const table = url.searchParams.get('table') ?? ''
		const playerId = url.searchParams.get('player') ?? undefined
		return jsonResponse(
			await ctx.runQuery(internal.runScores.list, { table, playerId }),
		)
	}),
})

// GET /api/run/ice-servers → { iceServers }
// TURN servers for the run game's multiplayer Rooms, so devices that can't
// reach each other directly (mobile data, guest Wi-Fi) still connect.
// Cloudflare's, with credentials made fresh for each ask: the Room's devices
// pass them to WebRTC. Set CLOUDFLARE_TURN_KEY_ID and
// CLOUDFLARE_TURN_API_TOKEN (Cloudflare dashboard → Realtime → TURN) to
// turn it on. Without them, or if Cloudflare doesn't answer, there are none,
// and Rooms connect the way they always have.

/** How long a Room's TURN credentials last: a long party. */
const TURN_TTL_SECONDS = 6 * 60 * 60

http.route({
	path: '/api/run/ice-servers',
	method: 'GET',
	handler: httpAction(async () => {
		const keyId = process.env.CLOUDFLARE_TURN_KEY_ID
		const token = process.env.CLOUDFLARE_TURN_API_TOKEN
		if (!keyId || !token) return jsonResponse({ iceServers: [] })
		try {
			const response = await fetch(
				`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`,
				{
					method: 'POST',
					headers: {
						Authorization: `Bearer ${token}`,
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({ ttl: TURN_TTL_SECONDS }),
				},
			)
			if (!response.ok) throw new Error(`Cloudflare TURN: ${response.status}`)
			const { iceServers } = (await response.json()) as {
				iceServers?: { urls: string | string[] }[]
			}
			// Port 53's blocked by browsers: a URL on it only ever times out.
			const usable = (iceServers ?? []).map((server) => ({
				...server,
				urls: [server.urls].flat().filter((url) => !/:53(\?|$)/.test(url)),
			}))
			return new Response(JSON.stringify({ iceServers: usable }), {
				headers: {
					'Content-Type': 'application/json',
					'Cache-Control': 'no-store',
					...corsHeaders,
				},
			})
		} catch (error) {
			console.error('TURN credentials failed:', error)
			return jsonResponse({ iceServers: [] })
		}
	}),
})

// --- Admin: GET /api/admin/custom-racers ---

http.route({
	path: '/api/admin/custom-racers',
	method: 'GET',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const [racers, approval] = await Promise.all([
			ctx.runQuery(api.customRacers.listAdmin, { token }),
			ctx.runQuery(api.customRacers.getApprovalMode, { token }),
		])
		return jsonResponse({ racers, approvalRequired: approval.required })
	}),
})

// --- Admin: PUT /api/admin/custom-racers ---

http.route({
	path: '/api/admin/custom-racers',
	method: 'PUT',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.customRacers.adminUpdate, {
			token: body.token ?? '',
			racerId: body.racerId,
			name: body.name,
			status: body.status,
		})
		if ('error' in result) return jsonResponse({ error: result.error }, 400)
		return jsonResponse(result)
	}),
})

// --- Admin: DELETE /api/admin/custom-racers ---

http.route({
	path: '/api/admin/custom-racers',
	method: 'DELETE',
	handler: httpAction(async (ctx, request) => {
		const url = new URL(request.url)
		const token = url.searchParams.get('token') ?? ''
		const racerId = url.searchParams.get('id') ?? ''
		const result = await ctx.runMutation(api.customRacers.adminRemove, {
			token,
			// biome-ignore lint/suspicious/noExplicitAny: Convex ID cast from URL param
			racerId: racerId as any,
		})
		if ('error' in result) return jsonResponse({ error: result.error }, 400)
		return jsonResponse(result)
	}),
})

// --- Admin: POST /api/admin/custom-racers/approval ---

http.route({
	path: '/api/admin/custom-racers/approval',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.customRacers.setApprovalMode, {
			token: body.token ?? '',
			required: Boolean(body.required),
		})
		if ('error' in result) return jsonResponse({ error: result.error }, 400)
		return jsonResponse(result)
	}),
})

// --- GET /api/help-haga (public) ---
// The Help Haga fundraiser's goal and how much has come in, in kronor.

http.route({
	path: '/api/help-haga',
	method: 'GET',
	handler: httpAction(async (ctx) => {
		return jsonResponse(await ctx.runQuery(api.helpHaga.get))
	}),
})

// --- Admin: POST /api/admin/help-haga ---
// Any logged-in admin sets the goal and the total.

http.route({
	path: '/api/admin/help-haga',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const body = await request.json()
		const result = await ctx.runMutation(api.helpHaga.set, {
			token: String(body.token ?? ''),
			goal: Number(body.goal),
			raised: Number(body.raised),
		})
		if ('error' in result) return jsonResponse({ error: result.error }, 400)
		return jsonResponse(result)
	}),
})

// --- CORS preflight for all API routes ---

// --- /api/mcp ---
// The club's data as an MCP server, for LLM clients (claude.ai connectors,
// Claude Code, ...). Read-only and unauthenticated, like the rest of the
// public API, and answered from the snapshot files. See mcp/protocol.ts.

http.route({
	path: '/api/mcp',
	method: 'POST',
	handler: httpAction((ctx, request) => handleMcpRequest(ctx, request)),
})

http.route({
	path: '/api/mcp',
	method: 'OPTIONS',
	handler: httpAction(async () => {
		return new Response(null, {
			status: 204,
			headers: {
				...corsHeaders,
				'Access-Control-Allow-Headers':
					'Content-Type, Authorization, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID',
			},
		})
	}),
})

for (const method of ['GET', 'DELETE'] as const) {
	// Stateless: no server-to-client stream to open and no session to end.
	http.route({
		path: '/api/mcp',
		method,
		handler: httpAction(async () => {
			return new Response(null, {
				status: 405,
				headers: { Allow: 'POST, OPTIONS', ...corsHeaders },
			})
		}),
	})
}

for (const path of [
	'/api/runners',
	'/api/runner',
	'/api/runner/runs',
	'/api/results',
	'/api/events',
	'/api/races',
	'/api/ingest',
	'/api/ingest-volunteers',
	'/api/ingest-course',
	'/api/courses',
	'/api/course',
	'/api/weather',
	'/api/app-data',
	'/api/admin/login',
	'/api/admin/logout',
	'/api/admin/validate',
	'/api/admin/users',
	'/api/admin/account/password',
	'/api/admin/races',
	'/api/admin/races/today',
	'/api/live',
	'/api/live/route',
	'/api/live/current',
	'/api/admin/live',
	'/api/cache-version',
	'/api/admin/logs',
	'/api/volunteers',
	'/api/guests',
	'/api/guest',
	'/api/guest/results',
	'/api/guest-results',
	'/api/admin/guests',
	'/api/admin/guest-result',
	'/api/guest-volunteers',
	'/api/admin/guest-volunteer',
	'/api/admin/parkruns',
	'/api/largest-clubs',
	'/api/largest-clubs/all',
	'/api/ingest-largest-clubs',
	'/api/admin/manual-ingest',
	'/api/custom-racers',
	'/api/custom-racers/mine',
	'/api/admin/custom-racers',
	'/api/admin/custom-racers/approval',
	'/api/help-haga',
	'/api/admin/help-haga',
	'/api/pumpkins',
	'/api/pumpkins/all',
	'/api/scoopies',
	'/api/notifications/vapid-public-key',
	'/api/notifications/subscribe',
	'/api/notifications/unsubscribe',
	'/api/notifications/status',
	'/api/notifications/test',
	'/api/admin/notifications',
	'/api/admin/notifications/cancel',
	'/api/admin/notifications/preview',
]) {
	http.route({
		path,
		method: 'OPTIONS',
		handler: httpAction(async () => {
			return new Response(null, { status: 204, headers: corsHeaders })
		}),
	})
}

export default http
