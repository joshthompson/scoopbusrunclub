import { type LiveModel, type TrackPoint, distanceAt } from './projection'
import { type LatLng, type Route, matchToRoute } from './route'

/** A fix further than this from the route is too far off to place. */
export const MAX_OFF_ROUTE = 400

/** How far past the last point the projection may lead the search. */
const LEAD = 250

export interface Located {
	point: TrackPoint
	/** Metres from the route, for the admin page to show. */
	offset: number
}

/**
 * Turn a GPS fix into a track point: how far along the route the group is.
 *
 * Where the route overlaps itself, which part they're on comes from where
 * they're expected to be: the last point sent, carried on at the current
 * pace to the fix's time. And the group never goes backwards, so a fix that
 * wobbles behind the last one holds them where they were.
 *
 * Undefined for a fix too far from the route to trust.
 */
export function locateFix(
	route: Route,
	model: LiveModel,
	fix: LatLng,
	t: number,
	lastSent: TrackPoint | undefined,
): Located | undefined {
	const last = lastSent ?? model.track[model.track.length - 1]
	const floor = last?.d ?? 0
	// Led on by the pace, but not so far that a group stopped for a drink falls
	// out of the window behind it (see `matchToRoute`).
	const projected = model.track.length > 0 ? distanceAt(model, t) : floor
	const hint = floor + Math.min(LEAD, Math.max(0, projected - floor))
	const match = matchToRoute(route, fix, hint)
	if (match.offset > MAX_OFF_ROUTE) return undefined
	return {
		point: {
			lat: fix[0],
			lng: fix[1],
			t,
			d: Math.max(floor, Math.min(route.length, match.d)),
		},
		offset: match.offset,
	}
}
