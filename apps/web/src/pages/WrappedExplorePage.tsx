import twinkle from '@/assets/wrapped/twinkle.png'
import { Emoji, EmojiString } from '@/components/ui/Emoji'
import { StorySlide } from '@/components/wrapped/StorySlide'
import { prefetchCourseRun } from '@/components/wrapped/WrappedCourseRun'
import {
	type ShareTarget,
	WrappedShareSheet,
} from '@/components/wrapped/WrappedShare'
import {
	type WrappedSlide,
	buildWrappedSlides,
} from '@/components/wrapped/WrappedSlides'
import { StoryPausedContext } from '@/components/wrapped/storyPause'
import { FIRST_PAPERED_YEAR, PAPER } from '@/components/wrapped/wrappingPaper'
import { track } from '@/utils/analytics'
import { computeWrappedStats } from '@/utils/wrapped'
import {
	PREVIEW_HASH,
	getLatestAvailableYear,
	isPreviewHash,
	parseWrappedYear,
} from '@/utils/wrappedYears'
import { useLocation, useNavigate, useParams } from '@solidjs/router'
import { css } from '@style/css'
import {
	For,
	type JSX,
	Show,
	createEffect,
	createMemo,
	createResource,
	createSignal,
	onCleanup,
	onMount,
	untrack,
} from 'solid-js'
import { Portal } from 'solid-js/web'
import { type WrappedPageProps, fetchClubSnapshots } from './WrappedPage'

/** How far a progress segment's hit area reaches above and below its bar, in px. */
const SEGMENT_REACH = 7

/** How long each slide holds before advancing on its own. */
const SLIDE_MS = 5500

/** The finale holds this much longer: the bus is worth a proper look. */
const FINALE_EXTRA_MS = 5000

/** How long a slide holds before advancing on its own. */
const slideMs = (slide: WrappedSlide | undefined) =>
	SLIDE_MS + (slide?.kind === 'card' && slide.finale ? FINALE_EXTRA_MS : 0)

/**
 * Where the left/right tap zones meet, as a fraction of the width. Biased
 * forward the way stories apps are, since advancing is the common action.
 */
const BACK_ZONE = 0.33

/** A press held this long is a hold, which pauses until let go, not a tap. */
const HOLD_MS = 200

/** How far a press can wander, in px, and still be a tap or a hold. */
const SLOP_PX = 10

/** A swipe sideways this far, in px, pages the way it's thrown. */
const SWIPE_PX = 40

/**
 * Let go of a swipe down past this much of the screen's height, or flicked
 * faster than `DISMISS_SPEED` (px/ms), and the story closes. Short of both it
 * springs back.
 */
const DISMISS_SHARE = 0.18
const DISMISS_SPEED = 0.6

/** How long the story takes to slide away, or back, once let go. */
const SETTLE_MS = 220

/**
 * Wrapped's own preference, deliberately separate from the game's music: the two
 * are unrelated surfaces and shouldn't reach into each other's settings.
 *
 * Not under the `sbrc:` prefix either — `wipeAllCache` clears that whole
 * namespace on a cache-version bump, which would quietly un-mute the music.
 */
const MUSIC_MUTED_KEY = 'sbrc-wrapped-music-muted'

/**
 * A slide's glints on the paper, as percentages of the screen, each in its
 * own time: scattered afresh for every slide, so each has a background of its
 * own, but the same each time that slide's shown (seeded by its id). Kept to
 * the sides, and the bands above and below, where its words and members aren't.
 */
function twinklesFor(slideId: string) {
	let seed = 0
	for (const c of slideId) seed = (seed * 31 + c.charCodeAt(0)) | 0
	const random = () => {
		// mulberry32
		seed = (seed + 0x6d2b79f5) | 0
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
	const between = (low: number, high: number) => low + random() * (high - low)
	const count = 8 + Math.floor(random() * 5)
	return Array.from({ length: count }, (_, i) => {
		// Most down the sides, alternating; every fourth along the top or foot.
		const band = i % 4 === 3
		const x = band
			? between(25, 75)
			: i % 2 === 0
				? between(3, 20)
				: between(80, 97)
		const y = band
			? random() < 0.5
				? between(9, 16)
				: between(88, 96)
			: between(9, 96)
		return { x, y, delay: Math.round(random() * 2600) }
	})
}

/** Background, not foreground — the story is the thing being watched. */
const MUSIC_VOLUME = 0.4

/**
 * The tracks a year's story can get, in turn, counting back from 2026's.
 * 2026 keeps the one it launched with; 2025 keeps its own too.
 */
const TRACKS = [
	'/audio/JzzFpCOaCic.mp3',
	'/audio/9waDB_HmNvs.mp3',
	'/audio/parkrun-the-musical.m4a',
]
const TRACKS_FROM_YEAR = 2026

/** A year gets one of the tracks in rotation, so consecutive years don't sound alike. */
function trackForYear(year: number): string {
	const back = TRACKS_FROM_YEAR - year
	return TRACKS[((back % TRACKS.length) + TRACKS.length) % TRACKS.length]
}

function readMuted(): boolean {
	try {
		return localStorage.getItem(MUSIC_MUTED_KEY) === '1'
	} catch {
		return false
	}
}

function storeMuted(muted: boolean) {
	try {
		localStorage.setItem(MUSIC_MUTED_KEY, muted ? '1' : '0')
	} catch {
		// Private mode or a full store — the preference just won't persist.
	}
}

/**
 * Ramp the track down and stop it.
 *
 * The last slide exits by navigating to the scrolling page, and music cutting
 * dead on that step is jarring. The element and timer are held by this closure
 * rather than the component, so the fade finishes after the story has gone.
 *
 * The ramp is best-effort: iOS reserves loudness for the hardware buttons and
 * ignores writes to `volume`, so the tick count — not the volume reaching zero
 * — is what ends the fade. Waiting on the volume meant looping forever against
 * a value stuck at 1, never reaching the `pause()`, and a looping track playing
 * on long after the story had gone.
 */
function fadeOutAndStop(element: HTMLAudioElement) {
	const FADE_MS = 600
	const TICK_MS = 50
	const ticks = Math.ceil(FADE_MS / TICK_MS)
	const step = element.volume / ticks
	let tick = 0
	const fade = setInterval(() => {
		tick += 1
		const next = element.volume - step
		if (tick >= ticks || next <= 0.01) {
			clearInterval(fade)
			element.pause()
			return
		}
		element.volume = next
	}, TICK_MS)
}

/**
 * How far `inner`'s content reaches, in `box`'s own CSS px. Measured from what's
 * drawn, not the layout box, since sprites ride up out of their cells and a
 * lineup can run wider than the slide. Clipped content — a sprite strip
 * behind its frame, a map in its window — is left out, as it's never seen.
 */
function contentExtent(box: HTMLElement, inner: HTMLElement) {
	// The slide's entrance animation scales it; measure as if it didn't.
	const ratio = box.getBoundingClientRect().width / box.offsetWidth || 1
	const first = inner.getBoundingClientRect()
	let { left, right, top, bottom } = first
	const visit = (element: Element) => {
		for (const child of element.children) {
			const rect = child.getBoundingClientRect()
			if (rect.width > 0 || rect.height > 0) {
				left = Math.min(left, rect.left)
				right = Math.max(right, rect.right)
				top = Math.min(top, rect.top)
				bottom = Math.max(bottom, rect.bottom)
			}
			if (child instanceof SVGElement) continue
			if (getComputedStyle(child).overflow !== 'visible') continue
			visit(child)
		}
	}
	visit(inner)
	return { width: (right - left) / ratio, height: (bottom - top) / ratio }
}

/**
 * Zooms `inner` out until all of it fits inside `box`, or not at all if it
 * already does. A slide with a crowd of members on it ran off the foot of a
 * phone, words and all. Zoom rather than a transform, so the slide reflows at
 * its new size: a wider line or row means fewer of them, which is why the
 * largest zoom that fits is searched for rather than worked out in one go.
 */
function fitInside(box: HTMLElement, inner: HTMLElement) {
	const fits = (zoom: number) => {
		inner.style.zoom = zoom === 1 ? '' : String(zoom)
		const extent = contentExtent(box, inner)
		return Math.min(
			box.clientWidth / extent.width,
			box.clientHeight / extent.height,
		)
	}
	// How much room there is to spare (over 1) or how much it's over (under 1).
	let room = fits(1)
	if (room >= 1) return
	let low = room
	for (let tries = 0; tries < 4; tries++) {
		room = fits(low)
		if (room >= 1) break
		low *= room
	}
	let high = 1
	for (let step = 0; step < 6; step++) {
		const middle = (low + high) / 2
		if (fits(middle) >= 1) low = middle
		else high = middle
	}
	fits(low)
}

/**
 * The slide's area, with its content zoomed to fit inside it. Re-fitted when
 * the screen changes size, and as the slide's pictures load in.
 */
function FitToBox(props: { class: string; children: JSX.Element }) {
	let box!: HTMLDivElement
	let inner!: HTMLDivElement
	onMount(() => {
		fitInside(box, inner)
		let frame = 0
		const refit = () => {
			cancelAnimationFrame(frame)
			frame = requestAnimationFrame(() => fitInside(box, inner))
		}
		const observer = new ResizeObserver(refit)
		observer.observe(box)
		observer.observe(inner)
		inner.addEventListener('load', refit, true)
		document.fonts?.ready.then(refit)
		onCleanup(() => {
			cancelAnimationFrame(frame)
			observer.disconnect()
			inner.removeEventListener('load', refit, true)
		})
	})
	return (
		<div ref={box} class={props.class}>
			<div ref={inner} class={styles.fit}>
				{props.children}
			</div>
		</div>
	)
}

/**
 * Wrapped as an Instagram-style story: one slide at a time on a bright
 * gradient, auto-advancing, ending on the scrolling `/wrapped/:year` page.
 * Slides come from the same builder the scrolling page uses.
 */
export function WrappedExplorePage(props: WrappedPageProps) {
	const params = useParams<{ year: string }>()
	const navigate = useNavigate()
	const location = useLocation()

	const [clubSnapshots] = createResource(fetchClubSnapshots)
	const [index, setIndex] = createSignal(0)

	const preview = createMemo(() => isPreviewHash(location.hash))
	const previewSuffix = createMemo(() => (preview() ? PREVIEW_HASH : ''))
	const parsedYear = createMemo(() => parseWrappedYear(params.year, preview()))
	const year = createMemo(
		() => parsedYear() ?? getLatestAvailableYear(preview()),
	)

	const stats = createMemo(() =>
		computeWrappedStats({
			year: year(),
			results: props.results,
			runners: props.runners,
			volunteers: props.volunteers,
			races: props.races,
			guests: props.guests,
			guestResults: props.guestResults,
			clubSnapshots: clubSnapshots() ?? [],
		}),
	)

	const slides = createMemo(() => buildWrappedSlides(stats(), year()))
	const current = createMemo(() => slides()[index()])

	// The slide on screen is held by its id. Slides arrive with their data — the
	// league table's after the results — and one turning up earlier in the list
	// shouldn't swap the slide being watched for its neighbour.
	let previousSlides: WrappedSlide[] = []
	createEffect(() => {
		const list = slides()
		const at = untrack(index)
		const watching = previousSlides[at]?.id
		previousSlides = list
		if (!watching) return
		const now = list.findIndex((slide) => slide.id === watching)
		if (now >= 0 && now !== at) setIndex(now)
	})

	/**
	 * The outgoing slide's gradient, held underneath the incoming one. Without it
	 * the keyed remount leaves a moment with nothing painted, and the page behind
	 * shows through mid-transition.
	 */
	const [baseGradient, setBaseGradient] = createSignal<string | undefined>()
	createEffect(() => {
		const gradient = current()?.gradient
		if (!gradient) return
		// Promoted to the base layer when this slide is replaced.
		onCleanup(() => setBaseGradient(gradient))
	})

	/**
	 * The story always ends on the scrolling page for the same year — left
	 * early, on the card for the slide it was left on. Said in the navigation's
	 * state, not a `#id`: the story's hash is gone once it's closed.
	 */
	const exit = (atSlide?: string) =>
		navigate(`/wrapped/${year()}${previewSuffix()}`, {
			state: atSlide ? { wrappedSlide: atSlide } : undefined,
		})

	// A slide's `#id` on the story's URL starts it there, the way the scrolling
	// page's cards are linked.
	const [started, setStarted] = createSignal(false)
	createEffect(() => {
		if (started() || preview()) return
		const id = decodeURIComponent(location.hash.slice(1))
		const list = slides()
		const at = id ? list.findIndex((slide) => slide.id === id) : -1
		if (at >= 0) {
			setIndex(at)
			// Counted in this list, which may have only just arrived. Without this,
			// the effect holding the slide by its id could read `at` against the
			// list before, where it's a different slide: the league table's, which
			// arrives last, would be swapped for the slide after it.
			previousSlides = list
		}
		// Not a slide (yet): wait for the last of the data, the league table,
		// before giving up on it and starting from the top.
		else if (id && (slides().length === 0 || clubSnapshots.loading)) return
		setStarted(true)
	})

	// The slide being watched, on the URL as it plays, so a link copied partway
	// through opens on it. Replaced rather than pushed: Back leaves the story,
	// not the last slide. Preview mode's hash is spoken for.
	createEffect(() => {
		const id = current()?.id
		if (!id || !started() || preview()) return
		const { pathname, search } = window.location
		history.replaceState(
			history.state,
			'',
			`${pathname}${search}#${encodeURIComponent(id)}`,
		)
	})

	const storyProperties = () => ({
		wrapped_year: year(),
		slide_count: slides().length,
		is_preview: preview(),
	})
	/** Past the last slide, whether tapped there or left to run out. */
	const finish = () => {
		track('wrapped_story_finished', storyProperties())
		exit()
	}
	/** Left early, with the close button or Escape. */
	const close = () => {
		track('wrapped_story_closed', {
			...storyProperties(),
			slide_number: index() + 1,
		})
		exit(current()?.id)
	}

	/** The slide being shared, while its share sheet is open: the story waits. */
	const [shareTarget, setShareTarget] = createSignal<ShareTarget>()
	const sharing = () => Boolean(shareTarget())
	const openShare = () => {
		const slide = current()
		if (!slide) return
		setShareTarget({
			kind: 'slide',
			slide,
			year: year(),
			preview: preview(),
			slideNumber: index() + 1,
			slideCount: slides().length,
		})
	}

	/** Paused with the pause button (or Space), until played again or paged on. */
	const [tapPaused, setTapPaused] = createSignal(false)
	/** Paused while a finger's held down on the slide. */
	const [held, setHeld] = createSignal(false)
	const paused = () => sharing() || tapPaused() || held()
	/**
	 * Paused by the viewer, so everything holds still: the music, the art, the
	 * paper. The share sheet only stops the clock, and the slide plays on behind it.
	 */
	const frozen = () => tapPaused() || held()

	// Paging on plays again: a paused story is for reading the slide in front of
	// you, not the next one.
	const forward = () => {
		if (sharing()) return
		setTapPaused(false)
		if (index() >= slides().length - 1) finish()
		else setIndex((i) => i + 1)
	}
	const back = () => {
		if (sharing()) return
		setTapPaused(false)
		setIndex((i) => Math.max(0, i - 1))
	}
	/** Straight to a slide, from its segment of the progress bar. */
	const jumpTo = (at: number) => {
		if (sharing()) return
		setTapPaused(false)
		setIndex(at)
	}

	// A slide's `#id` put on the URL while the story's open (edited in the
	// address bar, or a link followed) goes to that slide. Only the hash changes,
	// so the page isn't reloaded and the `#id` above has already been read. Not
	// the router's hash: it misses the slide-by-slide `replaceState`, so typing
	// the hash the story opened on wouldn't register as a change.
	onMount(() => {
		const onHashChange = () => {
			if (!started() || preview()) return
			const id = decodeURIComponent(window.location.hash.slice(1))
			const at = slides().findIndex((slide) => slide.id === id)
			if (at >= 0) jumpTo(at)
		}
		window.addEventListener('hashchange', onHashChange)
		onCleanup(() => window.removeEventListener('hashchange', onHashChange))
	})

	const togglePause = () => {
		if (sharing()) return
		setTapPaused((was) => !was)
	}

	/** How far the story's been dragged down, in px, on its way to being closed. */
	const [dragY, setDragY] = createSignal(0)
	/** Following the finger, rather than easing to where it was let go. */
	const [dragging, setDragging] = createSignal(false)
	/** Sliding away, once a swipe down has closed it: no more presses. */
	let dismissing = false

	// A press on the slide, as on Instagram: a quick tap pages back or forward;
	// held down, it pauses until it's let go; swiped sideways, it pages the way
	// it's thrown; dragged down, the story comes with it and closes if let go far
	// or fast enough.
	let press: {
		timer: ReturnType<typeof setTimeout>
		isHold: boolean
		startX: number
		startY: number
		/** Dragging the story down, decided once it's moved far enough. */
		isDrag: boolean
		lastY: number
		lastTime: number
		/** Downward speed, in px/ms, smoothed over the last few moves. */
		speed: number
	} | null = null
	/** Ends the press, and the pause it held. */
	const endPress = () => {
		if (!press) return
		clearTimeout(press.timer)
		press = null
		setHeld(false)
		setDragging(false)
	}
	const onPressStart = (event: PointerEvent) => {
		if (dismissing || sharing() || !event.isPrimary || event.button !== 0)
			return
		endPress()
		// Its release comes back here even if the pointer has wandered off.
		;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
		const timer = setTimeout(() => {
			if (press) press.isHold = true
			setHeld(true)
		}, HOLD_MS)
		press = {
			timer,
			isHold: false,
			startX: event.clientX,
			startY: event.clientY,
			isDrag: false,
			lastY: event.clientY,
			lastTime: event.timeStamp,
			speed: 0,
		}
	}
	const onPressMove = (event: PointerEvent) => {
		if (!press) return
		const down = event.clientY - press.startY
		const across = event.clientX - press.startX
		if (!press.isDrag && down > SLOP_PX && down > Math.abs(across)) {
			// Down it is: the story holds still while it's carried.
			press.isDrag = true
			clearTimeout(press.timer)
			setHeld(true)
			setDragging(true)
		}
		if (!press.isDrag) return
		const elapsed = event.timeStamp - press.lastTime
		if (elapsed > 0) {
			const speed = (event.clientY - press.lastY) / elapsed
			press.speed = press.speed * 0.6 + speed * 0.4
		}
		press.lastY = event.clientY
		press.lastTime = event.timeStamp
		setDragY(Math.max(0, down))
	}
	const onPressEnd = (event: PointerEvent) => {
		if (!press) return
		const { startX, startY, isDrag, isHold, speed } = press
		endPress()
		if (isDrag) {
			const far = dragY() > window.innerHeight * DISMISS_SHARE
			if (far || speed > DISMISS_SPEED) {
				dismissing = true
				setDragY(window.innerHeight)
				setTimeout(close, SETTLE_MS)
			} else setDragY(0)
			return
		}
		const across = event.clientX - startX
		const down = event.clientY - startY
		if (Math.abs(across) > SWIPE_PX && Math.abs(across) > Math.abs(down)) {
			// Thrown left for the next slide, right for the one before.
			if (across < 0) forward()
			else back()
			return
		}
		// Held, or wandered too far to be a tap: letting go just plays on.
		if (isHold || Math.hypot(across, down) > SLOP_PX) return
		const surface = event.currentTarget as HTMLElement
		const { left, width } = surface.getBoundingClientRect()
		const at = (event.clientX - left) / width
		if (at < BACK_ZONE) back()
		else forward()
	}
	/** Cancelled by the browser: a drag springs back, nothing else happens. */
	const onPressCancel = () => {
		endPress()
		if (!dismissing) setDragY(0)
	}

	// Nothing to play — an unviewable year, or a year with no data at all.
	createEffect(() => {
		if (!parsedYear()) {
			navigate(
				`/wrapped/${getLatestAvailableYear(preview())}${previewSuffix()}`,
				{ replace: true },
			)
			return
		}
		if (stats().hasData && slides().length === 0) exit()
	})

	// Auto-advance. A new slide starts its countdown afresh; pausing (a tap, a
	// hold, or the share sheet) banks how long it's been showing, so it picks up where it
	// left off, in step with its progress bar, which pauses with it.
	let shownIndex = -1
	let shownFor = 0
	createEffect(() => {
		const at = index()
		const total = slides().length
		const isPaused = paused()
		if (at !== shownIndex) {
			shownIndex = at
			shownFor = 0
		}
		if (total === 0 || isPaused) return
		const started = performance.now()
		const timer = setTimeout(
			() => {
				if (at >= total - 1) finish()
				else setIndex(at + 1)
			},
			Math.max(0, slideMs(slides()[at]) - shownFor),
		)
		onCleanup(() => {
			clearTimeout(timer)
			shownFor += performance.now() - started
		})
	})

	// Every replay in the story fetched while the first slides play, so each
	// starts the moment its slide comes up.
	createEffect(() => {
		for (const slide of slides()) {
			if (slide.kind !== 'card' || !slide.course) continue
			const { event, date, results } = slide.course
			prefetchCourseRun(event, date, results)
		}
	})

	// --- Background music ---

	const [muted, setMuted] = createSignal(readMuted())
	/** True when the browser refused to autoplay, so the button can invite a tap. */
	const [autoplayBlocked, setAutoplayBlocked] = createSignal(false)
	const [audio, setAudio] = createSignal<HTMLAudioElement>()

	// The element, rebuilt only when the year changes — so pressing mute doesn't
	// restart the track from the top.
	createEffect(() => {
		const element = new Audio(trackForYear(year()))
		// A story can outlast a track, and silence halfway through reads as broken.
		element.loop = true
		element.volume = MUSIC_VOLUME
		setAudio(element)
		onCleanup(() => {
			setAudio(undefined)
			fadeOutAndStop(element)
		})
	})

	// Playback follows the mute preference. Autoplay with sound is only allowed
	// once the user has interacted with the site — normally true, since a story is
	// reached by tapping a link, but not when the URL is opened cold.
	createEffect(() => {
		const element = audio()
		if (!element) return
		if (muted() || frozen()) {
			element.pause()
			return
		}
		element
			.play()
			.then(() => setAutoplayBlocked(false))
			.catch(() => setAutoplayBlocked(true))
	})

	// Leaving the app should silence it. Installed to the home screen there's no
	// browser chrome to pause from, and iOS freezes the page's timers while
	// keeping its media playing — so nothing was left running to stop the track,
	// and the story sang on from the app switcher until it was reopened.
	createEffect(() => {
		const element = audio()
		if (!element) return
		const onVisibility = () => {
			if (document.hidden) element.pause()
			else if (!muted() && !untrack(frozen)) element.play().catch(() => {})
		}
		const onHide = () => element.pause()
		document.addEventListener('visibilitychange', onVisibility)
		window.addEventListener('pagehide', onHide)
		onCleanup(() => {
			document.removeEventListener('visibilitychange', onVisibility)
			window.removeEventListener('pagehide', onHide)
		})
	})

	/** No sound is coming out, whether that's the preference or the browser. */
	const silent = () => muted() || autoplayBlocked()

	const toggleMusic = () => {
		// Blocked rather than muted: this tap is the gesture the browser wanted, so
		// take it as "start the music" instead of flipping the preference to off.
		if (autoplayBlocked() && !muted()) {
			track('wrapped_music_toggled', { ...storyProperties(), is_muted: false })
			audio()
				?.play()
				.then(() => setAutoplayBlocked(false))
				.catch(() => {})
			return
		}
		const next = !muted()
		track('wrapped_music_toggled', { ...storyProperties(), is_muted: next })
		setMuted(next)
		storeMuted(next)
	}

	// Keyboard control, so the story is navigable off a touchscreen too.
	createEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			// The share sheet has the keyboard while it's open.
			if (sharing()) return
			if (event.key === 'ArrowRight') forward()
			else if (event.key === 'ArrowLeft') back()
			else if (event.key === ' ') togglePause()
			else if (event.key === 'Escape') close()
			else return
			event.preventDefault()
		}
		window.addEventListener('keydown', onKey)
		onCleanup(() => window.removeEventListener('keydown', onKey))
	})

	return (
		// Portalled to <body>: the page's <main> is a z-index 101 stacking context,
		// so an overlay rendered inside it can never paint above the mobile nav.
		<Portal>
			{/* Darkening what's behind, lifting as the story's dragged away. */}
			<div
				class={styles.scrim}
				style={{ opacity: 1 - Math.min(1, dragY() / window.innerHeight) }}
			/>
			<div
				class={styles.overlay}
				data-frozen={frozen() ? '' : undefined}
				style={{
					// Carried down with the finger, shrinking a little as it goes.
					transform: dragY()
						? `translateY(${dragY()}px) scale(${1 - Math.min(dragY() / window.innerHeight, 1) * 0.15})`
						: undefined,
					'border-radius': dragY() ? '16px' : undefined,
					transition: dragging()
						? 'none'
						: `transform ${SETTLE_MS}ms ease-out, border-radius ${SETTLE_MS}ms ease-out`,
				}}
			>
				{/* Holds the previous slide's colour so the crossfade never reveals
				    the page underneath. */}
				<div
					class={styles.backdropBase}
					style={{ background: baseGradient() ?? current()?.gradient }}
				/>

				{/* Re-mounted per slide (keyed), which replays the entrance animations. */}
				<Show when={current()} keyed>
					{(slide) => (
						<>
							<div
								class={styles.backdrop}
								style={{ background: slide.gradient }}
							/>
							<FitToBox class={styles.content}>
								<StoryPausedContext.Provider value={frozen}>
									<StorySlide slide={slide} />
								</StoryPausedContext.Provider>
							</FitToBox>
						</>
					)}
				</Show>

				{/* Wrapping paper over the colour, glinting here and there, as on the
				    year's banner: above the backdrops, so it stays put as they
				    crossfade, and under the slide. */}
				<Show when={year() >= FIRST_PAPERED_YEAR}>
					<div
						class={styles.paper}
						style={{ 'background-image': PAPER }}
						aria-hidden="true"
					>
						{/* New ones for each slide, fading up with its colour. */}
						<Show when={current()?.id} keyed>
							{(id) => (
								<div class={styles.twinkles}>
									<For each={twinklesFor(id)}>
										{(spot) => (
											<img
												src={twinkle}
												alt=""
												width={10}
												height={10}
												class={styles.twinkle}
												style={{
													left: `${spot.x}%`,
													top: `${spot.y}%`,
													// Negative: already partway through its twinkle, not waiting full-size
													// for its turn to start.
													'animation-delay': `-${spot.delay}ms`,
												}}
											/>
										)}
									</For>
								</div>
							)}
						</Show>
					</div>
				</Show>

				{/* Progress — one segment per slide, filling as each one plays, and a
				    button to jump straight to it. */}
				<div class={styles.progress}>
					<For each={slides()}>
						{(_slide, i) => (
							<button
								type="button"
								class={styles.progressSegment}
								onClick={() => jumpTo(i())}
								aria-label={`Go to slide ${i() + 1} of ${slides().length}`}
								aria-current={i() === index() ? 'step' : undefined}
							>
								<div class={styles.progressTrack}>
									<Show when={i() < index()}>
										<div class={styles.progressDone} />
									</Show>
									<Show when={i() === index()} keyed>
										<div
											class={styles.progressFill}
											style={{
												'animation-play-state': paused() ? 'paused' : 'running',
												'animation-duration': `${slideMs(current())}ms`,
											}}
										/>
									</Show>
								</div>
							</button>
						)}
					</For>
				</div>

				{/* A year still in progress shouldn't be mistaken for a finished one,
				    the same warning the scrolling page carries. */}
				<Show when={preview() && year() === new Date().getFullYear()}>
					<div class={styles.previewNote}>
						<EmojiString text={`👀 Preview — ${year()} isn't over`} />
					</div>
				</Show>

				{/* The round controls, in a row in the top corner. */}
				<div class={styles.controls}>
					<button
						type="button"
						class={styles.control}
						onClick={togglePause}
						aria-label={tapPaused() ? 'Play story' : 'Pause story'}
					>
						<Show
							when={tapPaused()}
							fallback={
								<svg
									viewBox="0 0 24 24"
									width="20"
									height="20"
									fill="currentColor"
									aria-hidden="true"
								>
									<rect x="6" y="5" width="4" height="14" rx="1" />
									<rect x="14" y="5" width="4" height="14" rx="1" />
								</svg>
							}
						>
							<svg
								viewBox="0 0 24 24"
								width="20"
								height="20"
								fill="currentColor"
								aria-hidden="true"
							>
								<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
							</svg>
						</Show>
					</button>

					<button
						type="button"
						class={styles.control}
						onClick={openShare}
						aria-label="Share this slide"
					>
						<svg
							viewBox="0 0 24 24"
							width="20"
							height="20"
							fill="none"
							stroke="currentColor"
							stroke-width="2.2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M12 15V3" />
							<path d="M7 8l5-5 5 5" />
							<path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2" />
						</svg>
					</button>

					<button
						type="button"
						class={styles.control}
						onClick={toggleMusic}
						aria-label={silent() ? 'Play music' : 'Mute music'}
					>
						<Show
							when={silent()}
							fallback={<Emoji emoji="🔊" animation="none" />}
						>
							<Emoji emoji="🔇" animation="none" />
						</Show>
					</button>

					<button
						type="button"
						class={styles.control}
						onClick={close}
						aria-label="Close"
					>
						✕
					</button>
				</div>

				{/* Above the content, so every press reaches it rather than a link
				    in the slide. The keyboard does the same with the arrows and Space. */}
				<div
					class={styles.tapSurface}
					onPointerDown={onPressStart}
					onPointerMove={onPressMove}
					onPointerUp={onPressEnd}
					onPointerCancel={onPressCancel}
					onContextMenu={(event) => event.preventDefault()}
					aria-hidden="true"
				/>

				<Show when={shareTarget()} keyed>
					{(target) => (
						<WrappedShareSheet
							target={target}
							onClose={() => setShareTarget(undefined)}
						/>
					)}
				</Show>
			</div>
		</Portal>
	)
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

/** Where the round controls in the top corner sit. */
const BUTTONS_TOP = 'max(1.5rem, calc(env(safe-area-inset-top) + 0.75rem))'
/** 44px: the smallest a touch target should be. */
const BUTTON_SIZE = '2.75rem'

const styles = {
	overlay: css({
		position: 'fixed',
		inset: 0,
		// Above the mobile navigation, which tops out at 300.
		zIndex: 400,
		// Opaque in its own right, so the page behind is never visible even before
		// the first slide's gradient is painted.
		background: '#101828',
		overflow: 'hidden',
		overscrollBehavior: 'contain',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		color: 'var(--color-white)',
		textAlign: 'center',
		// A held press is a pause, not a request for the copy menu or a selection.
		userSelect: 'none',
		WebkitUserSelect: 'none',
		WebkitTouchCallout: 'none',
		// Paused, every animation in the story stops where it is: the slide's
		// entrance, the dancing, the paper's drift. Script-driven ones follow
		// `StoryPausedContext`.
		'&[data-frozen] *, &[data-frozen] *::before, &[data-frozen] *::after': {
			animationPlayState: 'paused !important',
		},
	}),
	paper: css({
		position: 'absolute',
		inset: 0,
		zIndex: 0,
		backgroundSize: '24px 24px',
		imageRendering: 'pixelated',
		pointerEvents: 'none',
	}),
	twinkles: css({
		position: 'absolute',
		inset: 0,
		animation: 'storyBackdropIn 400ms ease-out',
	}),
	/** The banner's glint, at its size: two screen pixels to each of its own. */
	twinkle: css({
		position: 'absolute',
		imageRendering: 'pixelated',
		animation: 'giftTwinkle 2.6s ease-in-out infinite',
		_motionReduce: { animation: 'none', opacity: 0.5 },
	}),
	/** Under the story, over the page, for while it's dragged down. */
	scrim: css({
		position: 'fixed',
		inset: 0,
		zIndex: 399,
		background: 'rgba(0,0,0,0.85)',
		pointerEvents: 'none',
	}),
	backdropBase: css({
		position: 'absolute',
		inset: 0,
	}),
	backdrop: css({
		position: 'absolute',
		inset: 0,
		animation: 'storyBackdropIn 400ms ease-out',
	}),
	/**
	 * The room a slide has: below the buttons in the corner (and the notch, or
	 * the status bar on a home-screen app), above the home indicator. The slide
	 * is zoomed to fit inside it by `FitToBox`, so it never scrolls or runs off.
	 */
	content: css({
		position: 'absolute',
		top: `calc(${BUTTONS_TOP} + ${BUTTON_SIZE} + 0.75rem)`,
		bottom: 'max(2rem, calc(env(safe-area-inset-bottom) + 1rem))',
		left: 0,
		right: 0,
		marginInline: 'auto',
		width: 'calc(100% - 3rem)',
		maxWidth: '640px',
		display: 'flex',
		flexDirection: 'column',
		justifyContent: 'safe center',
		// Its own stacking context, over the paper: the sprites' z-indexes stay
		// inside it, rather than rising above the pause badge.
		zIndex: 1,
		// Taps belong to the surface above, not to links inside the slide.
		pointerEvents: 'none',
		animation: 'storySlideIn 450ms cubic-bezier(0.22, 1, 0.36, 1)',
		textShadow: '0 2px 12px rgba(0,0,0,0.35)',
	}),
	/** The slide itself, zoomed by `FitToBox`; a new formatting context, so its
	 *  first and last margins count towards its height. */
	fit: css({
		display: 'flow-root',
	}),
	progress: css({
		position: 'absolute',
		// The bar where it always was; its segments' taller hit areas reach
		// `SEGMENT_REACH` above and below it.
		top: `calc(max(0.75rem, env(safe-area-inset-top)) - ${SEGMENT_REACH}px)`,
		left: '0.75rem',
		right: '0.75rem',
		// Above the tap zones, so a press on a segment jumps rather than pages.
		zIndex: 3,
		display: 'flex',
		// The 2px spacing between sections.
		gap: '2px',
	}),
	/** A segment's button: the bar, with room round it to hit on a phone. */
	progressSegment: css({
		flex: 1,
		appearance: 'none',
		border: 'none',
		background: 'transparent',
		padding: `${SEGMENT_REACH}px 0`,
		cursor: 'pointer',
		'&:hover > div, &:focus-visible > div': { transform: 'scaleY(3)' },
		'&:focus-visible': { outline: 'none' },
	}),
	progressTrack: css({
		position: 'relative',
		height: '3px',
		borderRadius: '2px',
		overflow: 'hidden',
		background: 'rgba(255,255,255,0.5)',
		transition: 'transform 150ms ease-out',
		_motionReduce: { transition: 'none' },
	}),
	progressDone: css({
		position: 'absolute',
		inset: 0,
		background: 'var(--color-white)',
	}),
	progressFill: css({
		position: 'absolute',
		inset: 0,
		background: 'var(--color-white)',
		transformOrigin: 'left center',
		animation: `storyProgress ${SLIDE_MS}ms linear forwards`,
	}),
	/** Under the progress bar on the left, clear of the buttons in the corner. */
	previewNote: css({
		position: 'absolute',
		top: 'max(1.5rem, calc(env(safe-area-inset-top) + 0.75rem))',
		left: '0.9rem',
		zIndex: 2,
		background: 'rgba(0,0,0,0.25)',
		borderRadius: '999px',
		padding: '0.3rem 0.7rem',
		fontSize: '0.7rem',
		fontWeight: 700,
		lineHeight: 1.2,
		pointerEvents: 'none',
	}),
	/** Pause, share, music and close, left to right, above the tap surface. */
	controls: css({
		position: 'absolute',
		top: BUTTONS_TOP,
		right: '0.9rem',
		zIndex: 2,
		display: 'flex',
		gap: '0.5rem',
	}),
	control: css({
		appearance: 'none',
		border: 'none',
		background: 'rgba(0,0,0,0.25)',
		color: 'var(--color-white)',
		fontSize: '1.35rem',
		lineHeight: 1,
		width: BUTTON_SIZE,
		height: BUTTON_SIZE,
		borderRadius: '50%',
		cursor: 'pointer',
		display: 'grid',
		placeItems: 'center',
		transition: 'scale 80ms ease-out, background 80ms ease-out',
		'&:active': { scale: 0.92, background: 'rgba(0,0,0,0.4)' },
		_motionReduce: { transition: 'none' },
	}),
	tapSurface: css({
		position: 'absolute',
		inset: 0,
		cursor: 'pointer',
		// The whole press is ours: no scroll or zoom gesture to cancel a hold.
		touchAction: 'none',
		WebkitTapHighlightColor: 'transparent',
	}),
}
