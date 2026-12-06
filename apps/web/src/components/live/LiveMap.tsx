import type { DanceStrip } from '@/components/wrapped/RunnerPose'
import { track } from '@/utils/analytics'
import { type LiveRunner, formatClock, formatFromNow } from '@/utils/live'
import {
	type KilometreMarker,
	type LiveModel,
	arrivalAt,
	kilometreMarkers,
} from '@shared/live/projection'
import { type Route, headingAt, pointAt } from '@shared/live/route'
import { css, cx } from '@style/css'
import L from 'leaflet'
import {
	Show,
	createEffect,
	createMemo,
	createSignal,
	on,
	onCleanup,
	onMount,
} from 'solid-js'
import type { createLiveClock } from './liveClock'
import 'leaflet/dist/leaflet.css'
import { NOTCH_OUTLINE, notchButton } from '../ui/notchButton'

/** How tall each runner is drawn on the map, in CSS pixels. */
const RUNNER_HEIGHT = 34

/** How often open km popups refresh their "in 12 min". */
const POPUP_REFRESH_MS = 15_000

/**
 * Show frame `frame` of a run strip on `el`. Frames come as
 * `strip.png#x,y,stripWidth,height` (see `generateFrames`), every frame of a
 * strip the same width, so a frame is found by its place in the list (the
 * `x` is in the header's display units, not the strip's). A frame without the
 * `#` is a whole image.
 */
function showFrame(el: HTMLElement, frames: string[], frame: number) {
	const [url, crop] = frames[frame].split('#')
	const [, , w, h] = (crop ?? '').split(',').map(Number)
	el.style.backgroundImage = `url("${url}")`
	if (!crop || !(h > 0) || !(w > 0)) {
		el.style.backgroundSize = 'contain'
		el.style.width = `${RUNNER_HEIGHT}px`
		el.style.height = `${RUNNER_HEIGHT}px`
		return
	}
	const scale = RUNNER_HEIGHT / h
	const frameWidth = (w / frames.length) * scale
	el.style.backgroundSize = `${w * scale}px ${RUNNER_HEIGHT}px`
	el.style.backgroundPosition = `${-frame * frameWidth}px 0px`
	el.style.width = `${frameWidth}px`
	el.style.height = `${RUNNER_HEIGHT}px`
}

/**
 * Show frame `frame` of `runner`'s dance on `el`, at the scale their run is
 * drawn at, so a dancer's as tall as a runner plus the dance's headroom.
 */
function showDanceFrame(
	el: HTMLElement,
	dance: DanceStrip,
	runHeight: number,
	frame: number,
) {
	const px = RUNNER_HEIGHT / (runHeight || dance.height)
	el.style.backgroundImage = `url("${dance.url}")`
	el.style.backgroundSize = `${dance.width * dance.count * px}px ${dance.height * px}px`
	el.style.backgroundPosition = `${-frame * dance.width * px}px 0px`
	el.style.width = `${dance.width * px}px`
	el.style.height = `${dance.height * px}px`
}

function formatKm(km: number): string {
	return Number.isInteger(km) ? String(km) : km.toFixed(1)
}

/**
 * A live event's map: its route, the part already run, a marker for each
 * kilometre, and the group, drawn as the runners in it, at `distance` route
 * metres along. What `distance` is (live and smoothed, or a replay's) is up to
 * whoever draws it.
 */
export function LiveMap(props: {
	route: Route
	model: LiveModel
	/** Route metres along to draw the group at. */
	distance: number
	/** Who's in the group right now. */
	runners: LiveRunner[]
	/** Animate the runners' legs. */
	moving: boolean
	/** Everyone's home: dance where they finished. */
	dancing?: boolean
	/** CSS height of the map. */
	height?: string
}) {
	let container!: HTMLDivElement
	let map: L.Map | undefined
	let groupMarker: L.Marker | undefined
	let groupInner: HTMLDivElement | undefined
	let covered: L.Polyline | undefined
	const kmMarkers: { marker: L.Marker; km: KilometreMarker }[] = []
	/** Each runner drawn: their run's legs, and their dance once it's wanted. */
	let sprites: {
		runner: LiveRunner
		el: HTMLElement
		frames: string[]
		interval: number
		danceEl?: HTMLElement | null
	}[] = []

	const popupHtml = (m: KilometreMarker) => {
		const title = m.finish
			? `🏁 Finish · ${formatKm(m.km)} km`
			: `${formatKm(m.km)} km`
		const arrival = arrivalAt(props.model, m.d)
		let body = 'No estimate yet'
		if (arrival?.reached) {
			body = `Reached at <b>${formatClock(arrival.time)}</b>`
		} else if (arrival) {
			body = `Expected around <b>${formatClock(arrival.time)}</b><br>${formatFromNow(arrival.time, Date.now())}`
		} else if (props.model.status === 'finished') {
			body = 'Not reached'
		}
		return `<div class="${styles.popup}"><strong>${title}</strong><br>${body}</div>`
	}

	const markerKey = createMemo(
		() => `${props.model.distanceKm}:${props.model.routeLength}`,
	)

	// Following the group: only worth it zoomed in past most of the route, and
	// on until the viewer drags away or turns it off.
	const [isZoomedIn, setIsZoomedIn] = createSignal(false)
	const [follow, setFollow] = createSignal(true)
	const isFollowing = () => follow() && isZoomedIn()

	onMount(() => {
		map = L.map(container, { scrollWheelZoom: false, zoomSnap: 0.25 })
		L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
			attribution:
				'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
			maxZoom: 19,
		}).addTo(map)

		const line = L.polyline(props.route.points, {
			color: '#3b82f6',
			weight: 5,
			opacity: 0.8,
			lineCap: 'round',
			lineJoin: 'round',
		}).addTo(map)
		covered = L.polyline([], {
			color: '#f59e0b',
			weight: 6,
			opacity: 0.95,
			lineCap: 'round',
			lineJoin: 'round',
		}).addTo(map)

		const startIcon = L.divIcon({
			className: styles.pinIcon,
			html: '<span>🟢</span>',
			iconSize: [24, 24],
			iconAnchor: [12, 12],
		})
		L.marker(props.route.points[0], {
			icon: startIcon,
			interactive: false,
		}).addTo(map)

		// Fit the route to the map until the viewer moves it themselves: the
		// container often gets its final size only after the first layout.
		let viewerMoved = false
		map.on('dragstart', () => {
			viewerMoved = true
		})
		map.on('zoomstart', (e) => {
			// Leaflet's own zooms (from fitBounds) come without an original event.
			if ((e as L.LeafletEvent & { originalEvent?: Event }).originalEvent) {
				viewerMoved = true
			}
		})
		container.addEventListener('wheel', () => {
			viewerMoved = true
		})
		container.addEventListener('touchstart', (e) => {
			if (e.touches.length > 1) viewerMoved = true
		})
		const fit = () => {
			map?.invalidateSize()
			if (viewerMoved) return
			map?.fitBounds(line.getBounds(), { padding: [30, 30], maxZoom: 16 })
		}
		fit()
		const ro = new ResizeObserver(fit)
		ro.observe(container)
		onCleanup(() => ro.disconnect())

		// Zoomed out, every kilometre would be a pile of markers: keep every 5th.
		const showZoom = () => {
			container.dataset.zoomedOut = String((map?.getZoom() ?? 20) < 14)
		}
		map.on('zoomend', showZoom)
		showZoom()

		// How much of the route's box is in view, by area: under 80%, and
		// there's somewhere to follow them to.
		const routeBounds = line.getBounds()
		const area = (b: L.LatLngBounds) =>
			Math.max(0, b.getNorth() - b.getSouth()) *
			Math.max(0, b.getEast() - b.getWest())
		const measure = () => {
			const view = map?.getBounds()
			if (!view) return
			const seen = L.latLngBounds(
				[
					Math.max(view.getSouth(), routeBounds.getSouth()),
					Math.max(view.getWest(), routeBounds.getWest()),
				],
				[
					Math.min(view.getNorth(), routeBounds.getNorth()),
					Math.min(view.getEast(), routeBounds.getEast()),
				],
			)
			const isOverlapping =
				view.getSouth() < routeBounds.getNorth() &&
				view.getNorth() > routeBounds.getSouth() &&
				view.getWest() < routeBounds.getEast() &&
				view.getEast() > routeBounds.getWest()
			const total = area(routeBounds)
			setIsZoomedIn(total > 0 && (isOverlapping ? area(seen) : 0) / total < 0.8)
		}
		map.on('zoomend moveend resize', measure)
		measure()
		// Dragging is looking somewhere else: stop following.
		map.on('dragstart', () => setFollow(false))

		groupInner = document.createElement('div')
		groupMarker = L.marker(pointAt(props.route, props.distance), {
			icon: L.divIcon({
				className: styles.groupIcon,
				html: groupInner,
				iconSize: [0, 0],
				iconAnchor: [0, 0],
			}),
			zIndexOffset: 1000,
			keyboard: false,
		}).addTo(map)
	})

	// The kilometre markers, again whenever the distance or route changes.
	createEffect(
		on(markerKey, () => {
			if (!map) return
			for (const { marker } of kmMarkers) marker.remove()
			kmMarkers.length = 0
			for (const km of kilometreMarkers(props.model)) {
				const icon = L.divIcon({
					className: styles.kmIcon,
					html: km.finish
						? '<span class="finish">🏁</span>'
						: `<span class="${km.km % 5 === 0 ? '' : 'minor'}">${formatKm(km.km)}</span>`,
					iconSize: [24, 24],
					iconAnchor: [12, 12],
				})
				const marker = L.marker(pointAt(props.route, km.d), { icon })
					.bindPopup(() => popupHtml(km), { offset: [0, -6] })
					.addTo(map)
				marker.on('popupopen', () => {
					const arrival = arrivalAt(props.model, km.d)
					// Track which kilometre marker was opened in Mixpanel
					track('live_kilometre_marker_clicked', {
						kilometre: km.km,
						is_finish: km.finish,
						is_reached: arrival?.reached ?? false,
						live_status: props.model.status,
					})
				})
				kmMarkers.push({ marker, km })
			}
			markReached(props.distance)
		}),
	)

	// Fresh data moves the estimates in any popup that's open.
	const refreshPopups = () => {
		for (const { marker, km } of kmMarkers) {
			if (marker.isPopupOpen()) marker.setPopupContent(popupHtml(km))
		}
	}
	createEffect(on(() => props.model, refreshPopups, { defer: true }))
	const popupTimer = setInterval(refreshPopups, POPUP_REFRESH_MS)

	// The runners in the group, rebuilt only when who's in it changes.
	createEffect(
		on(
			() => props.runners.map((r) => r.key).join(','),
			() => {
				if (!groupInner || !groupMarker) return
				groupInner.replaceChildren()
				sprites = []
				const pack = document.createElement('div')
				pack.className = styles.pack
				props.runners.forEach((runner, i) => {
					// A loose bunch: rows of four, each a little further back.
					const row = Math.floor(i / 4)
					const col = i % 4
					const x = (col - 1.5) * 13 + (row % 2) * 6
					const y = -row * 7
					const el = document.createElement('div')
					el.className = styles.runner
					el.style.transform = `translate(${x}px, ${y}px)`
					el.style.zIndex = String(100 - row)
					if (runner.run.length > 0) {
						const sprite = document.createElement('div')
						sprite.className = styles.sprite
						sprite.setAttribute('role', 'img')
						sprite.setAttribute('aria-label', runner.name)
						// Start each on a different foot.
						showFrame(sprite, runner.run, i % runner.run.length)
						sprites.push({
							runner,
							el: sprite,
							frames: runner.run,
							interval: runner.frameInterval,
						})
						el.append(sprite)
					} else if (runner.face) {
						const img = document.createElement('img')
						img.alt = runner.name
						img.src = runner.face
						img.className = styles.face
						el.append(img)
					} else {
						const chip = document.createElement('span')
						chip.className = styles.chip
						chip.textContent = runner.name.charAt(0)
						el.append(chip)
					}
					pack.append(el)
				})
				const dot = document.createElement('div')
				dot.className = styles.dot
				groupInner.append(dot, pack)
				const names = props.runners.map((r) => r.name).join(', ')
				groupMarker.unbindTooltip()
				if (names) {
					groupMarker.bindTooltip(names, {
						direction: 'top',
						offset: [0, -RUNNER_HEIGHT - 6],
					})
				}
			},
		),
	)

	/** Ring each kilometre the group's passed in the covered line's orange. */
	function markReached(d: number) {
		for (const { marker, km } of kmMarkers) {
			marker
				.getElement()
				?.querySelector('span')
				?.classList.toggle('reached', km.d <= d)
		}
	}

	// Following: the group kept in the middle, and pinch zooms kept on them.
	createEffect(() => {
		const d = props.distance
		const following = isFollowing()
		if (!map) return
		map.options.touchZoom = following ? 'center' : true
		if (following) map.panTo(pointAt(props.route, d), { animate: false })
	})

	// Where the group is, which way it faces, and the route behind it.
	let lastCoveredAt = -1
	createEffect(() => {
		const d = props.distance
		if (!groupMarker || !groupInner) return
		groupMarker.setLatLng(pointAt(props.route, d))
		const heading = headingAt(props.route, d)
		// The run strips face left, the way the header's runners go.
		groupInner.dataset.facing = heading > 180 ? 'left' : 'right'
		// Redrawing the covered line is the costly part: every 10 m is plenty.
		const step = Math.floor(d / 10)
		if (covered && step !== lastCoveredAt) {
			lastCoveredAt = step
			const { points, cumulative } = props.route
			const upTo = points.filter((_, i) => cumulative[i] < d)
			covered.setLatLngs(d > 0 ? [...upTo, pointAt(props.route, d)] : [])
			markReached(d)
		}
	})

	createEffect(() => {
		if (groupInner) groupInner.dataset.dancing = String(!!props.dancing)
	})

	/**
	 * A runner's dance, drawn beside their run sprite the first time they're
	 * dancing (`data-dancing` swaps which shows). Null if they've no dance.
	 */
	const danceElFor = (s: (typeof sprites)[number]) => {
		if (s.danceEl !== undefined) return s.danceEl
		const dance = s.runner.dance()
		if (!dance) {
			s.danceEl = null
			return null
		}
		const el = document.createElement('div')
		el.className = styles.sprite
		el.dataset.dance = ''
		s.el.after(el)
		s.el.parentElement?.classList.add('has-dance')
		s.danceEl = el
		return el
	}

	// The runners' legs, or their dances.
	const frameTimer = setInterval(() => {
		if (!props.moving && !props.dancing) return
		const now = performance.now()
		sprites.forEach((s, i) => {
			const danceEl = props.dancing ? danceElFor(s) : null
			const dance = danceEl && s.runner.dance()
			if (danceEl && dance) {
				// Each a beat off the next, so they're not all in step.
				const frame = (Math.floor(now / dance.beatMs) + i) % dance.count
				if (danceEl.dataset.frame !== String(frame)) {
					danceEl.dataset.frame = String(frame)
					showDanceFrame(danceEl, dance, s.runner.height, frame)
				}
				return
			}
			const frame = (Math.floor(now / s.interval) + i) % s.frames.length
			if (s.el.dataset.frame !== String(frame)) {
				s.el.dataset.frame = String(frame)
				showFrame(s.el, s.frames, frame)
			}
		})
	}, 50)

	onCleanup(() => {
		clearInterval(popupTimer)
		clearInterval(frameTimer)
		map?.remove()
	})

	/** Bring the group back into view. */
	const findGroup = () => {
		setFollow(true)
		map?.setView(
			pointAt(props.route, props.distance),
			Math.max(15, map.getZoom()),
		)
	}

	return (
		// Notched like the site's buttons: a black frame, the map clipped inside.
		<div
			class={styles.wrapper}
			style={{ height: props.height ?? '500px', 'clip-path': NOTCH_OUTLINE }}
		>
			<div
				ref={container}
				class={styles.map}
				style={{ 'clip-path': NOTCH_OUTLINE }}
			/>
			<div class={styles.findPlace}>
				<button
					type="button"
					class={cx(notchButton, styles.findButton)}
					onClick={findGroup}
				>
					📍 Find us
				</button>
				<label
					class={cx(notchButton, styles.followLabel)}
					data-disabled={!isZoomedIn()}
					title={isZoomedIn() ? undefined : 'Zoom in to follow them'}
				>
					<input
						type="checkbox"
						class={styles.followBox}
						checked={follow()}
						disabled={!isZoomedIn()}
						onChange={(e) => setFollow(e.currentTarget.checked)}
					/>
					Follow
				</label>
			</div>
		</div>
	)
}

/**
 * A `LiveMap` driven by a live clock, once there's a route and a model to
 * draw. A new route (one uploaded mid-event) draws a new map.
 */
export function LiveClockMap(props: {
	route: Route | undefined
	clock: ReturnType<typeof createLiveClock>
	height?: string
}) {
	return (
		<Show when={props.route} keyed>
			{(route) => (
				<Show when={props.clock.model()}>
					{(model) => (
						<LiveMap
							route={route}
							model={model()}
							distance={props.clock.distance()}
							runners={props.clock.runners()}
							moving={props.clock.moving()}
							dancing={props.clock.dancing()}
							height={props.height}
						/>
					)}
				</Show>
			)}
		</Show>
	)
}

const styles = {
	wrapper: css({
		'--notch': '4px',
		position: 'relative',
		width: '100%',
		padding: '2px',
		background: 'var(--color-black)',
	}),
	map: css({
		width: '100%',
		height: '100%',
		'& .leaflet-control-attribution': { fontSize: '10px' },
		'&[data-zoomed-out="true"] .leaflet-marker-icon:has(.minor)': {
			display: 'none !important',
		},
	}),
	findPlace: css({
		position: 'absolute',
		top: '10px',
		right: '10px',
		zIndex: 1000,
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'flex-end',
		gap: '6px',
	}),
	followLabel: css({
		'--notch-fill': 'var(--color-white)',
		'--notch-hover': '#e5e5e5',
		color: 'var(--color-black)',
		fontWeight: 'bold',
		cursor: 'pointer',
		userSelect: 'none',
		'&[data-disabled="true"]': {
			cursor: 'not-allowed',
			color: '#777',
			'--notch-hover': 'var(--color-white)',
		},
	}),
	followBox: css({
		accentColor: '#f59e0b',
		margin: '0 0.35rem 0 0',
		verticalAlign: 'middle',
		cursor: 'inherit',
	}),
	findButton: css({
		'--notch-fill': 'var(--color-white)',
		'--notch-hover': '#e5e5e5',
		color: 'var(--color-black)',
		fontWeight: 'bold',
		cursor: 'pointer',
		border: 'none',
		background: 'none',
	}),
	pinIcon: css({
		background: 'none !important',
		border: 'none !important',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		fontSize: '16px',
		filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))',
	}),
	kmIcon: css({
		background: 'none !important',
		border: 'none !important',
		'& span': {
			display: 'flex',
			alignItems: 'center',
			justifyContent: 'center',
			width: '24px',
			height: '24px',
			borderRadius: '50%',
			background: 'var(--color-white)',
			border: '2px solid #1e3a8a',
			color: '#1e3a8a',
			fontSize: '11px',
			fontWeight: 'bold',
			cursor: 'pointer',
			boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
		},
		'& span.reached': { borderColor: '#f59e0b' },
		'& span.finish': {
			background: 'none',
			border: 'none',
			boxShadow: 'none',
			fontSize: '20px',
		},
	}),
	popup: css({
		fontSize: '0.9rem',
		lineHeight: 1.4,
		minWidth: '140px',
	}),
	groupIcon: css({
		background: 'none !important',
		border: 'none !important',
		overflow: 'visible',
		'& > div': { position: 'relative' },
		'& > div[data-facing="right"] [role="img"]': { transform: 'scaleX(-1)' },
		'& > div[data-facing="right"] [data-dance]': { transform: 'scaleX(-1)' },
		// Dancing, those with a dance show it in place of their run.
		'& > div:not([data-dancing="true"]) [data-dance]': { display: 'none' },
		'& > div[data-dancing="true"] .has-dance > [role="img"]': {
			display: 'none',
		},
	}),
	dot: css({
		position: 'absolute',
		left: '-7px',
		top: '-7px',
		width: '14px',
		height: '14px',
		borderRadius: '50%',
		background: '#f59e0b',
		border: '2px solid var(--color-white)',
		boxShadow: '0 0 0 0 rgba(245, 158, 11, 0.6)',
		animation: 'livePulse 2s infinite',
	}),
	pack: css({
		position: 'absolute',
		left: 0,
		top: 0,
		pointerEvents: 'auto',
	}),
	runner: css({
		position: 'absolute',
		left: 0,
		bottom: '2px',
		display: 'flex',
		justifyContent: 'center',
		width: 0,
	}),
	sprite: css({
		flexShrink: 0,
		backgroundRepeat: 'no-repeat',
		imageRendering: 'pixelated',
		filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.5))',
	}),
	face: css({
		height: '20px',
		maxWidth: 'none',
		imageRendering: 'pixelated',
		background: 'var(--color-white)',
		borderRadius: '3px',
		padding: '1px',
	}),
	chip: css({
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		width: '18px',
		height: '18px',
		borderRadius: '50%',
		background: '#1e3a8a',
		color: 'var(--color-white)',
		fontSize: '11px',
		fontWeight: 'bold',
	}),
}
