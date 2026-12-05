/**
 * The admin's phone sharing the group's position with a live event.
 *
 * Fixes come from `watchPosition` and are placed on the route on the phone
 * (see `locateFix`), at most one every `MIN_GAP_MS`. They queue up and go to
 * the server every `SEND_EVERY_MS`; a send that fails (no signal in a forest)
 * leaves them queued for the next, so nothing is lost, only late.
 *
 * Browsers stop reporting positions when the screen locks, so it asks for a
 * screen wake lock while sharing, and takes it back whenever the page is
 * shown again.
 */

import { locateFix } from '@shared/live/locate'
import type { LiveModel, TrackPoint } from '@shared/live/projection'
import type { Route } from '@shared/live/route'
import { type Accessor, createSignal, onCleanup } from 'solid-js'
import { postAdminLive } from './live'

const MIN_GAP_MS = 10_000
const SEND_EVERY_MS = 15_000
/** Fixes less sure of themselves than this (metres) aren't sent. */
const WORST_ACCURACY = 75
/** A day's worth of queued points is far more than any gap in signal. */
const MAX_QUEUE = 1000

export interface FixInfo {
	lat: number
	lng: number
	accuracy: number
	t: number
	/** Route metres along, if it was placed. */
	d?: number
	/** Metres from the route, if it was near enough to measure. */
	offset?: number
	/** Why it wasn't sent, if it wasn't. */
	skipped?: string
}

const storageKey = (raceId: string) => `sbrc:live-sharing:${raceId}`

export function createLocationSharing(opts: {
	raceId: Accessor<string>
	route: Accessor<Route | undefined>
	model: Accessor<LiveModel | undefined>
	/** After each successful send, e.g. to fetch the new state. */
	onSent?: () => void
}) {
	const [sharing, setSharing] = createSignal(false)
	const [lastFix, setLastFix] = createSignal<FixInfo>()
	const [queued, setQueued] = createSignal(0)
	const [lastSentAt, setLastSentAt] = createSignal<number>()
	const [error, setError] = createSignal<string>()
	const [awake, setAwake] = createSignal(false)

	let watchId: number | undefined
	let queue: TrackPoint[] = []
	let lastQueued: TrackPoint | undefined
	let sending = false
	let wakeLock: { release: () => Promise<void> } | undefined

	const requestWakeLock = async () => {
		const nav = navigator as Navigator & {
			wakeLock?: {
				request: (type: 'screen') => Promise<{
					release: () => Promise<void>
					addEventListener: (type: 'release', cb: () => void) => void
				}>
			}
		}
		if (!nav.wakeLock) return
		try {
			const lock = await nav.wakeLock.request('screen')
			wakeLock = lock
			setAwake(true)
			lock.addEventListener('release', () => setAwake(false))
		} catch {
			setAwake(false)
		}
	}

	const send = async () => {
		if (sending || queue.length === 0) return
		sending = true
		const batch = queue.slice(0, 200)
		const result = await postAdminLive(opts.raceId(), {
			action: 'locations',
			points: batch,
		}).catch((e: unknown) => ({ error: String(e) }))
		sending = false
		if (result.error) {
			setError(`Couldn't send (will retry): ${result.error}`)
			return
		}
		queue = queue.slice(batch.length)
		setQueued(queue.length)
		setLastSentAt(Date.now())
		setError(undefined)
		opts.onSent?.()
	}

	const onFix = (pos: GeolocationPosition) => {
		const { latitude: lat, longitude: lng, accuracy } = pos.coords
		const t = pos.timestamp || Date.now()
		const info: FixInfo = { lat, lng, accuracy, t }
		const route = opts.route()
		const model = opts.model()
		if (!route || !model) {
			setLastFix({ ...info, skipped: 'No route yet' })
			return
		}
		// A reset event starts again from the start line.
		if (model.status !== 'live') lastQueued = undefined
		const located = locateFix(route, model, [lat, lng], t, lastQueued)
		if (!located) {
			setLastFix({ ...info, skipped: 'Too far from the route' })
			return
		}
		info.d = located.point.d
		info.offset = located.offset
		if (accuracy > WORST_ACCURACY) {
			setLastFix({
				...info,
				skipped: `GPS too unsure (±${Math.round(accuracy)} m)`,
			})
			return
		}
		if (model.status !== 'live') {
			setLastFix({ ...info, skipped: 'Not started: nothing is recorded yet' })
			return
		}
		if (lastQueued && t - lastQueued.t < MIN_GAP_MS) {
			setLastFix(info)
			return
		}
		lastQueued = located.point
		queue.push(located.point)
		if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE)
		setQueued(queue.length)
		setLastFix(info)
		// The first one goes straight away, so the map moves as soon as it starts.
		if (lastSentAt() === undefined) send()
	}

	const onError = (e: GeolocationPositionError) => {
		setError(
			e.code === e.PERMISSION_DENIED
				? 'Location permission denied: allow it for this site in the browser settings'
				: `Location error: ${e.message}`,
		)
	}

	const start = () => {
		if (!('geolocation' in navigator)) {
			setError('This browser has no location access')
			return
		}
		if (watchId !== undefined) return
		setError(undefined)
		watchId = navigator.geolocation.watchPosition(onFix, onError, {
			enableHighAccuracy: true,
			maximumAge: 5_000,
			timeout: 60_000,
		})
		setSharing(true)
		localStorage.setItem(storageKey(opts.raceId()), '1')
		requestWakeLock()
	}

	const stop = () => {
		if (watchId !== undefined) navigator.geolocation.clearWatch(watchId)
		watchId = undefined
		setSharing(false)
		localStorage.removeItem(storageKey(opts.raceId()))
		wakeLock?.release().catch(() => {})
		wakeLock = undefined
		// Whatever's queued still goes.
		send()
	}

	const timer = setInterval(send, SEND_EVERY_MS)
	const onVisible = () => {
		if (document.visibilityState !== 'visible' || !sharing()) return
		requestWakeLock()
		send()
	}
	document.addEventListener('visibilitychange', onVisible)
	onCleanup(() => {
		clearInterval(timer)
		document.removeEventListener('visibilitychange', onVisible)
		if (watchId !== undefined) navigator.geolocation.clearWatch(watchId)
		wakeLock?.release().catch(() => {})
	})

	// Sharing that was on when the page was last open (a reload, a crash)
	// comes back on by itself.
	if (localStorage.getItem(storageKey(opts.raceId())) === '1') start()

	return {
		sharing,
		start,
		stop,
		lastFix,
		queued,
		lastSentAt,
		error,
		awake,
		sendNow: send,
	}
}
