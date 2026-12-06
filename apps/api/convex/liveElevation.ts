/**
 * A live event's altitude profile: looked up from Open-Meteo's elevation API
 * (as apps/game does for its levels) once a route's uploaded, and kept with
 * the route, for the graph under the map. GPX files seldom carry heights, and
 * a drawn route never does.
 */

import { v } from 'convex/values'
import { buildRoute, pointAt } from '../../../libs/shared/live/route'
import type { LatLng } from '../../../libs/shared/live/route'
import { internal } from './_generated/api'
import {
	internalAction,
	internalMutation,
	internalQuery,
} from './_generated/server'

/** A height every this many route metres… */
const STEP = 100
/** …or further apart on a long route, to keep to this many. */
const MAX_SAMPLES = 1000
/** How many places Open-Meteo takes in one request. */
const BATCH = 100

export const routeFor = internalQuery({
	args: { liveEventId: v.id('liveEvents') },
	handler: async (ctx, args) => {
		const live = await ctx.db.get(args.liveEventId)
		const route = await ctx.db
			.query('liveRoutes')
			.withIndex('by_liveEventId', (q) => q.eq('liveEventId', args.liveEventId))
			.first()
		if (!live || !route) return null
		return { points: route.points, routeVersion: live.routeVersion ?? 0 }
	},
})

/** Look up and keep the heights along a live event's route. */
export const fetchForRoute = internalAction({
	args: { liveEventId: v.id('liveEvents'), routeVersion: v.number() },
	handler: async (ctx, args) => {
		const stored = await ctx.runQuery(internal.liveElevation.routeFor, {
			liveEventId: args.liveEventId,
		})
		// A newer route's been uploaded since: its own lookup's on the way.
		if (!stored || stored.routeVersion !== args.routeVersion) return
		const route = buildRoute(stored.points as LatLng[])
		const step = Math.max(STEP, route.length / (MAX_SAMPLES - 1))
		const places: LatLng[] = []
		for (let d = 0; d < route.length; d += step) places.push(pointAt(route, d))
		places.push(pointAt(route, route.length))

		const values: number[] = []
		for (let i = 0; i < places.length; i += BATCH) {
			const batch = places.slice(i, i + BATCH)
			const latitude = batch.map(([lat]) => lat.toFixed(5)).join(',')
			const longitude = batch.map(([, lng]) => lng.toFixed(5)).join(',')
			const res = await fetch(
				`https://api.open-meteo.com/v1/elevation?latitude=${latitude}&longitude=${longitude}`,
			)
			if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}`)
			const json: { elevation?: number[] } = await res.json()
			if (json.elevation?.length !== batch.length) {
				throw new Error('Open-Meteo sent the wrong number of heights')
			}
			values.push(...json.elevation)
		}
		await ctx.runMutation(internal.liveElevation.save, {
			liveEventId: args.liveEventId,
			routeVersion: args.routeVersion,
			step,
			values,
		})
	},
})

export const save = internalMutation({
	args: {
		liveEventId: v.id('liveEvents'),
		routeVersion: v.number(),
		step: v.number(),
		values: v.array(v.number()),
	},
	handler: async (ctx, args) => {
		const live = await ctx.db.get(args.liveEventId)
		if (!live || (live.routeVersion ?? 0) !== args.routeVersion) return
		const route = await ctx.db
			.query('liveRoutes')
			.withIndex('by_liveEventId', (q) => q.eq('liveEventId', args.liveEventId))
			.first()
		if (!route) return
		await ctx.db.patch(route._id, {
			elevation: { step: args.step, values: args.values },
		})
		// A new version, so everyone watching fetches the route again with it.
		await ctx.db.patch(live._id, { routeVersion: args.routeVersion + 1 })
	},
})
