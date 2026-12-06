import type { GuestItem } from '@/utils/api'
import {
	type LiveRunner,
	type LiveState,
	resolveRunner,
	toModel,
	trackVersion,
} from '@/utils/live'
import {
	DistanceSmoother,
	type LiveModel,
	distanceAt,
	isRunningAt,
} from '@shared/live/projection'
import type { Route } from '@shared/live/route'
import { type Accessor, createMemo, createSignal, onCleanup } from 'solid-js'

/** How often the group is moved on the map. Runners cover a metre or so. */
const TICK_MS = 250

/**
 * The live picture, ticking: the time now (on the server's clock), where the
 * group is drawn (smoothed, so fresh data never makes it jump), and who's in
 * it. With `replayAt` set, it's that moment of the event instead, unsmoothed.
 */
export function createLiveClock(opts: {
	state: Accessor<LiveState | null | undefined>
	route: Accessor<Route | undefined>
	skew: Accessor<number>
	guests: Accessor<
		{ _id: string; name: string; avatar?: GuestItem['avatar'] }[]
	>
	replayAt?: Accessor<number | undefined>
	/** Whether the replay is playing, so the runners' legs go. */
	replayPlaying?: Accessor<boolean>
}) {
	const [now, setNow] = createSignal(Date.now() + opts.skew())
	const timer = setInterval(() => setNow(Date.now() + opts.skew()), TICK_MS)
	onCleanup(() => clearInterval(timer))

	const model = createMemo<LiveModel | undefined>(() => {
		const s = opts.state()
		const r = opts.route()
		return s && r ? toModel(s, r.length) : undefined
	})

	/** The moment shown: now, or the replay's. */
	const time = () => opts.replayAt?.() ?? now()

	const smoother = new DistanceSmoother()
	const distance = createMemo(() => {
		const m = model()
		if (!m) return 0
		const replay = opts.replayAt?.()
		if (replay !== undefined) return distanceAt(m, replay)
		if (m.status === 'setup') {
			smoother.reset()
			return 0
		}
		return smoother.next(
			distanceAt(m, now()),
			now(),
			trackVersion(opts.state()),
		)
	})

	const runnerCache = new Map<string, LiveRunner>()
	let cachedGuests: unknown
	const runners = createMemo<LiveRunner[]>(
		() => {
			const s = opts.state()
			if (!s) return []
			const t = time()
			const guests = opts.guests()
			// A new guest list (the fresh one after the cached one) can bring
			// their names, looks or parkrun numbers: look them up again.
			if (guests !== cachedGuests) {
				cachedGuests = guests
				for (const key of runnerCache.keys()) {
					if (key.startsWith('guest:')) runnerCache.delete(key)
				}
			}
			const shown =
				s.status === 'setup'
					? s.participants.filter((p) => p.leftAt === undefined)
					: s.participants.filter((p) => isRunningAt(p, t))
			const seen = new Set<string>()
			const out: LiveRunner[] = []
			for (const p of shown) {
				const key = `${p.kind}:${p.id}`
				if (seen.has(key)) continue
				seen.add(key)
				let runner = runnerCache.get(key)
				if (!runner) {
					runner = resolveRunner(p, guests)
					runnerCache.set(key, runner)
				}
				out.push(runner)
			}
			return out
		},
		[],
		{
			// The runners are cached, so the same runner is the same object.
			equals: (a, b) => a.length === b.length && a.every((r, i) => r === b[i]),
		},
	)

	const moving = () => {
		const m = model()
		if (!m) return false
		if (opts.replayAt?.() !== undefined) return opts.replayPlaying?.() ?? false
		return m.status === 'live' && distance() < m.routeLength
	}

	/**
	 * Everyone's home: a finished event shown at its end, as it opens or once
	 * a replay's played through. Not before Finish is pressed: a projection
	 * reaching the finish isn't the group there.
	 */
	const dancing = () => {
		const m = model()
		if (!m || m.status !== 'finished') return false
		const at = opts.replayAt?.()
		return at === undefined || m.finishedAt === undefined || at >= m.finishedAt
	}

	return { now, time, model, distance, runners, moving, dancing }
}
