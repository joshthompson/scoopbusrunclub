import lightningSheet from '@/assets/background/lightning.png'
import rainGif from '@/assets/background/rain.gif'
import snowFar from '@/assets/background/snow-tile-far.png'
import snowMid from '@/assets/background/snow-tile-mid.png'
import snowNear from '@/assets/background/snow-tile-near.png'
import bg1Asset from '@/assets/misc/bg1.png'
import bg2Asset from '@/assets/misc/bg2.png'
import bg3Asset from '@/assets/misc/bg3.png'
import house1Asset from '@/assets/misc/house1.png'
import house2Asset from '@/assets/misc/house2.png'
import pathAsset from '@/assets/misc/path.png'
import starsAsset from '@/assets/misc/stars.png'
import sunAsset from '@/assets/misc/sun.png'
import { splashVisible } from '@/components/SplashScreen'
import { isBalloonMilestone } from '@/data/balloons'
import { LINK_PARKRUN_ID } from '@/data/link'
import {
	type RunnerData,
	type RunnerName,
	type RunnerState,
	customRacerRunners,
	findRunnerSignal,
	guestRunners,
	hasHeaderArtwork,
	runners,
} from '@/data/runners'
import { RoleTranslations } from '@/data/volunteer-roles'
import { track } from '@/utils/analytics'
import type {
	GuestItem,
	GuestResultItem,
	RaceItem,
	RunResultItem,
	Runner,
	VolunteerItem,
} from '@/utils/api'
import { birthday } from '@/utils/birthdays'
import type { CharacterSpriteProps } from '@/utils/createRunnerFrames'
import { createRunnerFrames } from '@/utils/createRunnerFrames'
import type { CustomRacer } from '@/utils/customRacers'
import { racerSpeedToHeaderSpeed } from '@/utils/customRacers'
import { furbysOn } from '@/utils/furbys'
import { isHalloween } from '@/utils/halloween'
import { parseTimeToSeconds } from '@/utils/misc'
import { fullMoonAsset, moonAsset } from '@/utils/moonAsset'
import { seasonalAsset } from '@/utils/seasons'
import type { WeatherType } from '@/utils/weather'
import { A, useNavigate } from '@solidjs/router'
import { css, cx } from '@style/css'
import { CanvasRenderer, Scene } from 'scoopjs'
import {
	Show,
	createEffect,
	createSignal,
	on,
	onCleanup,
	onMount,
} from 'solid-js'
import { createAeroplaneController, flyAeroplane } from './AeroplaneController'
import {
	createBalloonControllers,
	registerBalloonConsoleHook,
} from './BalloonController'
import { createBatControllers } from './BatController'
import { createBusController } from './BusController'
import { syncFurbies } from './FurbyController'
import { createGhostController } from './GhostController'
import { HeaderOverlay } from './HeaderOverlay'
import { addBehindBus, addToPath } from './PathOrder'
import { createPramRiderController } from './PramRiderController'
import { pumpkinAt, syncPumpkins } from './PumpkinController'
import {
	RUNNER_LABEL_RENDER_DISTANCE,
	createRunnerController,
	headerState,
	isStandingState,
	labelledRunnerAt,
} from './RunnerController'
import type { RunnerController } from './RunnerController'
import {
	createCloudController,
	createPlantController,
	createSignController,
	createSnowmanController,
	createTreeController,
} from './SceneryControllers'
import { createShadowController } from './ShadowController'
import { isSkeleton, syncSkeletons } from './SkeletonRunners'
import { startSkyService } from './SkyService'

export const HEADER_HEIGHT = 240

/** How many ghosts haunt the header in Halloween mode. */
const GHOST_COUNT = 4

function determineRunnerState(
	latestVol: VolunteerItem | undefined,
	latestSaturday: string | undefined,
): RunnerState {
	if (!latestVol || !latestSaturday) return 'run'
	// Only show volunteer state if they volunteered on the most recent Saturday with any results
	if (latestVol.date === latestSaturday) {
		if (latestVol.roles.includes('Streckkod scanning')) return 'scanner'
		if (latestVol.roles.includes('Tidtagare')) return 'scanner'
		if (latestVol.roles.includes('Sistagångare')) return 'tail-walker'
		if (latestVol.roles.includes('Fotograf')) return 'photographer'
		if (latestVol.roles.includes('Loppansvarig')) return 'run-director'
		if (latestVol.roles.includes('Nummerkontrollant')) return 'number-checker'
		if (latestVol.roles.includes('Funktionär')) return 'marshal'
	}
	return 'run'
}

function updateRunnerSpeedsAndConnections(
	results: RunResultItem[],
	volunteers: VolunteerItem[],
	clubRunners: Runner[],
) {
	// Run totals are the club record's running count, so the result someone just
	// posted is run number `totalRuns` — which is what makes it a milestone.
	const totalRunsByParkrunId = new Map(
		clubRunners.map((runner) => [runner.parkrunId, runner.totalRuns]),
	)
	// Find the latest result for each parkrunId
	const latestByParkrunId = new Map<string, RunResultItem>()
	for (const result of results) {
		const existing = latestByParkrunId.get(result.parkrunId)
		if (!existing || result.date > existing.date) {
			latestByParkrunId.set(result.parkrunId, result)
		}
	}

	// Find the latest volunteer entry for each parkrunId
	const latestVolByParkrunId = new Map<string, VolunteerItem>()
	for (const vol of volunteers) {
		const existing = latestVolByParkrunId.get(vol.parkrunId)
		if (!existing || vol.date > existing.date) {
			latestVolByParkrunId.set(vol.parkrunId, vol)
		}
	}

	// Find the latest Saturday across all results and volunteer entries
	let latestSaturday: string | undefined
	for (const result of results) {
		if (!latestSaturday || result.date > latestSaturday) {
			latestSaturday = result.date
		}
	}
	for (const vol of volunteers) {
		if (!latestSaturday || vol.date > latestSaturday) {
			latestSaturday = vol.date
		}
	}

	// Link has no parkrun id of his own; his hand-kept record (data/link) does.
	// When he has a credit of his own for the latest Saturday it decides his
	// state, otherwise he inherits Alisa's, whom he runs with.
	const linkVolunteerData = () => {
		const own = latestVolByParkrunId.get(LINK_PARKRUN_ID)
		if (own && own.date === latestSaturday) return own
		return latestVolByParkrunId.get(runners.alisa[0]().id)
	}

	// --- Update speeds ---
	for (const [key, [getter, setter]] of Object.entries(runners)) {
		const runnerData = getter()
		const latestResult = latestByParkrunId.get(
			key === 'link' ? LINK_PARKRUN_ID : runnerData.id,
		)

		// Link stays connected to Alisa unless one of them has a standing volunteer role
		if (!latestResult) {
			if (key === 'link') {
				const volData = linkVolunteerData()
				const runnerState = determineRunnerState(volData, latestSaturday)
				const connectedTo = isStandingState(headerState(runnerState))
					? undefined
					: 'alisa'
				const translations = RoleTranslations as Record<string, string>
				const volunteerRoles =
					volData && latestSaturday && volData.date === latestSaturday
						? volData.roles.map((r) => translations[r] ?? r)
						: undefined
				setter({ ...runnerData, connectedTo, runnerState, volunteerRoles })
			}
			continue
		}

		// Speed inversely proportional to time:
		// 18:00 (1080s) → 4, 36:00 (2160s) → 2, 59:16 (3556s) → ~1.2
		const timeInSeconds = parseTimeToSeconds(latestResult.time)
		const speed = Math.max(0.5, 4320 / timeInSeconds)
		const time = latestResult.time

		// Frame interval proportional to speed:
		// speed 4 → 62, speed 2 → 124
		let frameInterval = 186 - 31 * speed

		// Lyra and Link have halved frameInterval (sprites move differently)
		if (key === 'lyra' || key === 'link') {
			frameInterval /= 2
		}

		const volData =
			key === 'link'
				? linkVolunteerData()
				: latestVolByParkrunId.get(runnerData.id)

		// Link stays connected to Alisa unless Alisa has a standing volunteer role
		const connectedTo =
			key === 'link'
				? isStandingState(
						headerState(determineRunnerState(volData, latestSaturday)),
					)
					? undefined
					: 'alisa'
				: undefined

		const translations = RoleTranslations as Record<string, string>
		const volunteerRoles =
			volData && latestSaturday && volData.date === latestSaturday
				? volData.roles.map((r) => translations[r] ?? r)
				: undefined

		// Only hide the time if the runner volunteered on the latest Saturday but didn't run it
		const volunteeredLatest = volunteerRoles && volunteerRoles.length > 0
		const ranLatest = latestResult.date === latestSaturday
		const latestTime =
			volunteeredLatest && !ranLatest ? undefined : latestResult.time

		// Balloons are for a milestone *just* run, so it only counts if their
		// latest result is the latest event the club has any results for.
		const totalRuns = totalRunsByParkrunId.get(runnerData.id)
		const milestone =
			ranLatest && isBalloonMilestone(totalRuns) ? totalRuns : undefined

		setter({
			...runnerData,
			speed,
			time,
			frameInterval,
			connectedTo,
			latestTime,
			volunteerRoles,
			milestone,
			runnerState: determineRunnerState(volData, latestSaturday),
		})
	}

	// --- Update dynamic connections ---
	// For each runner (except "link"), find the next-fastest runner at the same event
	// and connect to them if within 30 seconds.
	// Build a map: runner key → their latest result
	const runnerLatest = new Map<
		string,
		{ key: string; result: RunResultItem; timeSeconds: number }
	>()
	for (const [key, [getter]] of Object.entries(runners)) {
		if (key === 'link') continue // link is always connected to alisa
		const runnerData = getter()
		const result = latestByParkrunId.get(runnerData.id)
		if (!result) continue
		const timeSeconds = parseTimeToSeconds(result.time)
		runnerLatest.set(key, { key, result, timeSeconds })
	}

	// For each runner, find others at the same event and pick the next-fastest
	for (const [key, current] of runnerLatest) {
		// Skip runners with standing volunteer roles — they don't move, so they shouldn't follow anyone
		const currentState = headerState(
			runners[key as RunnerName][0]().runnerState,
		)
		if (isStandingState(currentState)) continue

		const eventKey = `${current.result.event}:${current.result.eventNumber}`

		// Find all other runners at the same event
		// Exclude runners with standing volunteer roles — they don't move, so connecting to them
		// would leave the follower stuck in place
		const sameEvent: { key: string; timeSeconds: number; position: number }[] =
			[]
		for (const [otherKey, other] of runnerLatest) {
			if (otherKey === key) continue
			const otherState = headerState(
				runners[otherKey as RunnerName][0]().runnerState,
			)
			if (isStandingState(otherState)) continue
			const otherEventKey = `${other.result.event}:${other.result.eventNumber}`
			if (otherEventKey === eventKey) {
				sameEvent.push({
					key: otherKey,
					timeSeconds: other.timeSeconds,
					position: other.result.position,
				})
			}
		}

		if (sameEvent.length === 0) continue

		// Next fastest = the runner who finished just ahead of the current runner.
		// "Ahead" means faster time, or same time but better (lower) position.
		const faster = sameEvent
			.filter(
				(r) =>
					r.timeSeconds < current.timeSeconds ||
					(r.timeSeconds === current.timeSeconds &&
						r.position < current.result.position),
			)
			.sort((a, b) => {
				// Sort descending by time (closest slower first), then descending by position (closest position first)
				if (a.timeSeconds !== b.timeSeconds)
					return b.timeSeconds - a.timeSeconds
				return b.position - a.position
			})

		const nextFastest = faster[0]
		if (nextFastest && current.timeSeconds - nextFastest.timeSeconds <= 30) {
			const [getter, setter] = runners[key as RunnerName]
			setter({ ...getter(), connectedTo: nextFastest.key })
		}
	}
}

/**
 * Members who ride in August's pram the weeks they're away and August runs, in
 * order of who gets the seat if more than one is missing. Add a member here to
 * bring them along too — the only requirement is a run sprite to crop from.
 */
const PRAM_RIDERS: RunnerName[] = ['keith']

/**
 * Which member, if any, rides in August's pram this week: August out running
 * with the buggy on the latest Saturday, and a pram rider not running himself —
 * so rather than draw him running on his own (which the header does for anyone
 * with a result, whether or not they ran this week), he's brought along for the
 * ride.
 *
 * Keyed off how the header renders each of them, not off who merely volunteered:
 * someone stood at a post (a scanner, a marshal, …) is already drawn there, so
 * the gag steps aside — it's only for a rider who would otherwise be running. A
 * volunteer role the header doesn't recognise leaves them running, so it counts
 * as not running here too. Halloween is handled separately, by the roster and
 * the rider's own visibility: a special event this everyday gag steps aside for.
 */
function pramRider(
	results: RunResultItem[],
	volunteers: VolunteerItem[],
): RunnerName | undefined {
	let latestSaturday: string | undefined
	for (const result of results) {
		if (!latestSaturday || result.date > latestSaturday)
			latestSaturday = result.date
	}
	for (const vol of volunteers) {
		if (!latestSaturday || vol.date > latestSaturday) latestSaturday = vol.date
	}
	if (!latestSaturday) return undefined

	const latestVol = (id: string) => {
		let best: VolunteerItem | undefined
		for (const vol of volunteers) {
			if (vol.parkrunId === id && (!best || vol.date > best.date)) best = vol
		}
		return best
	}
	const ran = (id: string) =>
		results.some((r) => r.parkrunId === id && r.date === latestSaturday)
	const atAPost = (id: string) =>
		isStandingState(determineRunnerState(latestVol(id), latestSaturday))

	const augustId = runners.august[0]().id
	if (!ran(augustId) || atAPost(augustId)) return undefined

	return PRAM_RIDERS.find((key) => {
		const id = runners[key][0]().id
		return !ran(id) && !atAPost(id)
	})
}

/** Names of club members whose birthday is today (DD/MM), for the birthday flyby. */
function todaysBirthdayRunners(): string[] {
	const now = new Date()
	const dd = String(now.getDate()).padStart(2, '0')
	const mm = String(now.getMonth() + 1).padStart(2, '0')
	const today = `${dd}/${mm}`

	const names: string[] = []
	for (const [, [getter]] of Object.entries(runners)) {
		const data = getter()
		if (data.birthday !== '00/00' && data.birthday === today) {
			names.push(data.name)
		}
	}
	return names
}

interface ScoopBusHeaderProps {
	results: RunResultItem[]
	volunteers: VolunteerItem[]
	clubRunners: Runner[]
	guestResults: GuestResultItem[]
	guests: GuestItem[]
	customRacers: CustomRacer[]
	races: RaceItem[]
	weatherType: WeatherType
}

/** A neutral kit, for a guest or racer whose stored avatar won't parse. */
const FALLBACK_AVATAR: CharacterSpriteProps = {
	topType: 'tshirt',
	bottomType: 'shorts',
	skin: 'light',
	topColor: '#888888',
	bottomColor: '#333333',
	showColor: '#888888',
	shoeColor: '#222222',
	head: {},
}

/** A guest's stored kit, or the neutral one when they have none yet. */
export function guestAvatar(
	guest: GuestItem | undefined,
): CharacterSpriteProps {
	return guest?.avatar && 'head' in guest.avatar
		? (guest.avatar as unknown as CharacterSpriteProps)
		: FALLBACK_AVATAR
}

/** How long a guest keeps running in the header after a custom event. */
const CUSTOM_EVENT_GUEST_DAYS = 7

/**
 * The mean speed of the club runners currently drawn, for a guest whose event
 * gave us nothing to work out a pace from.
 */
function averageClubSpeed(): number {
	let total = 0
	let count = 0
	for (const [, [getter]] of Object.entries(runners)) {
		const data = getter()
		if (!hasHeaderArtwork(data)) continue
		total += data.speed
		count++
	}
	return count > 0 ? total / count : 2.5
}

/**
 * Register guests who ran a custom event in the past week, so they run in the
 * header alongside the club until the week is up. Where the event recorded both
 * a time and a distance, their pace is scaled to a 5k so it sits on the same
 * scale as everyone's parkrun times; otherwise they run at the club's average.
 * Must run after the club speeds are set, and after parkrun guests, whose real
 * 5k time wins if they are in both.
 */
function registerCustomEventGuests(races: RaceItem[], guests: GuestItem[]) {
	const today = new Date()
	const todayKey = today.toISOString().split('T')[0]
	const earliest = new Date(today)
	earliest.setUTCDate(earliest.getUTCDate() - (CUSTOM_EVENT_GUEST_DAYS - 1))
	const earliestKey = earliest.toISOString().split('T')[0]

	const guestMap = new Map(guests.map((g) => [g._id, g]))
	const average = averageClubSpeed()

	for (const race of races) {
		if (race.date < earliestKey || race.date > todayKey) continue
		for (const entry of race.guests ?? []) {
			const key = `guest_${entry.guestId}`
			if (guestRunners[key]) continue
			const guest = guestMap.get(entry.guestId)
			if (!guest) continue

			let speed = average
			const seconds = entry.time ? parseTimeToSeconds(entry.time) : undefined
			if (seconds && Number.isFinite(seconds) && entry.distance) {
				const fiveKSeconds = (seconds / entry.distance) * 5
				speed = Math.max(0.5, 4320 / fiveKSeconds)
			}

			try {
				const sprite = createRunnerFrames(guestAvatar(guest))
				guestRunners[key] = createSignal<RunnerData>({
					name: guest.name,
					id: guest.parkrunId ?? guest._id,
					birthday: '01/01',
					joined: -1,
					...sprite,
					speed,
					frameInterval: 186 - 31 * speed,
					latestTime: entry.time,
				})
			} catch {
				// Unparseable avatar — leave them out rather than crash the header
			}
		}
	}
}

/**
 * The spread of club runners' speeds, which visitor-created racers are placed
 * against. Falls back to a plausible band on the first load, before any results
 * have set real speeds.
 */
function clubSpeedBand(): { slowest: number; fastest: number } {
	let slowest = Number.POSITIVE_INFINITY
	let fastest = 0
	for (const [, [getter]] of Object.entries(runners)) {
		const data = getter()
		if (!hasHeaderArtwork(data)) continue
		slowest = Math.min(slowest, data.speed)
		fastest = Math.max(fastest, data.speed)
	}
	if (!Number.isFinite(slowest) || fastest === 0) {
		return { slowest: 2, fastest: 3.5 }
	}
	return { slowest, fastest }
}

/**
 * Register the racers visitors have made, so they run alongside the club. Their
 * stored speed is a 0–1 slider value, not a real one — the club's own spread is
 * what turns it into a pace.
 */
function registerCustomRacers(racers: CustomRacer[]): string[] {
	const { slowest, fastest } = clubSpeedBand()
	const added: string[] = []

	for (const racer of racers) {
		const key = `custom_${racer._id}`
		if (customRacerRunners[key]) continue

		let frames: ReturnType<typeof createRunnerFrames>
		try {
			frames = createRunnerFrames(racer.avatar ?? FALLBACK_AVATAR)
		} catch {
			continue // Unparseable avatar — leave them out rather than crash the header
		}

		const speed = racerSpeedToHeaderSpeed(racer.speed, slowest, fastest)
		customRacerRunners[key] = createSignal<RunnerData>({
			name: racer.name,
			id: racer._id,
			birthday: '01/01',
			joined: -1,
			...frames,
			speed,
			frameInterval: 186 - 31 * speed,
		})
		added.push(key)
	}

	return added
}

/**
 * Move the club's volunteers between their posts and the path as Halloween
 * comes and goes: out among the runners with a shadow of their own, or back to
 * standing behind the bus without one. The header is built with them wherever
 * they belong when it loads, so this only does anything when Halloween is
 * switched on or off with the page open.
 */
function syncVolunteers(scene: Scene, halloween: boolean) {
	const current = scene.controllers.get()
	const hasShadow = (id: string) =>
		current.some((entry) => entry.id === `shadow-${id}`)

	for (const runner of scene.getControllersByType<RunnerController>('runner')) {
		const [data] = findRunnerSignal(runner.data.runnerId) ?? []
		if (!isStandingState(data?.().runnerState ?? 'run')) continue
		// Out on the path is where they have a shadow.
		if (hasShadow(runner.id) === halloween) continue

		const shadowId = `shadow-${runner.id}`
		scene.controllers.set(
			scene.controllers
				.get()
				.filter(({ id }) => id !== runner.id && id !== shadowId),
		)
		if (halloween) {
			addToPath(scene, [runner], [createShadowController(shadowId, runner)])
		} else {
			addBehindBus(scene, runner)
		}
	}
}

function registerGuestRunners(
	results: RunResultItem[],
	volunteers: VolunteerItem[],
	guestResults: GuestResultItem[],
	guests: GuestItem[],
) {
	// Find the latest event date (matching updateRunnerSpeedsAndConnections logic)
	let latestDate = ''
	for (const r of results) {
		if (r.date > latestDate) latestDate = r.date
	}
	for (const v of volunteers) {
		if (v.date > latestDate) latestDate = v.date
	}
	for (const r of guestResults) {
		if (r.date > latestDate) latestDate = r.date
	}
	if (!latestDate) return

	// Build avatar lookup from guests list
	const guestMap = new Map(guests.map((g) => [g._id, g]))

	// Find unique guests who attended on the latest date
	const seen = new Set<string>()
	for (const gr of guestResults) {
		if (gr.date !== latestDate) continue
		if (seen.has(gr.guestId)) continue
		seen.add(gr.guestId)

		const guest = guestMap.get(gr.guestId)
		try {
			const sprite = createRunnerFrames(guestAvatar(guest))
			const key = `guest_${gr.guestId}`
			if (!guestRunners[key]) {
				const timeInSeconds = parseTimeToSeconds(gr.time)
				const speed = timeInSeconds ? Math.max(0.5, 4320 / timeInSeconds) : 1
				const frameInterval = 186 - 31 * speed
				guestRunners[key] = createSignal<RunnerData>({
					name: gr.guestName,
					id: gr.guestParkrunId ?? gr.guestId,
					birthday: '01/01',
					joined: -1,
					...sprite,
					speed,
					frameInterval,
					latestTime: gr.time,
				})
			}
		} catch {
			// Skip guests with invalid avatar data
		}
	}
}

export function ScoopBusHeader(props: ScoopBusHeaderProps) {
	const navigate = useNavigate()
	// The mouse in the scene, wherever the page is scrolled to. Off in the
	// distance until it's moved, so nothing's under it.
	const [mousePosition, setMousePosition] = createSignal<Vector>({
		x: Number.NEGATIVE_INFINITY,
		y: Number.NEGATIVE_INFINITY,
	})
	// Around the Renderer, and the same size: where the scene is on the page.
	let sceneBox: HTMLDivElement | undefined
	// What the mouse is on, by id: the carved pumpkin it's naming, or else the
	// runner whose name is showing. Worked out once a tick for the whole scene.
	const [hoveredPumpkin, setHoveredPumpkin] = createSignal<string>()
	const [labelledRunner, setLabelledRunner] = createSignal<string>()

	// Must run before scene setup so runnerState is available for render ordering
	updateRunnerSpeedsAndConnections(
		props.results,
		props.volunteers,
		props.clubRunners,
	)

	// Register guest runners who attended the latest event
	registerGuestRunners(
		props.results,
		props.volunteers,
		props.guestResults,
		props.guests,
	)

	// Guests from this week's custom events — after the parkrun guests, so a
	// real 5k time beats a pace worked out from another distance
	registerCustomEventGuests(props.races, props.guests)

	// Register the racers visitors have made — must run after the club speeds are
	// set above, since their pace is derived from the club's spread
	registerCustomRacers(props.customRacers)

	// A member comes along in August's pram the weeks August runs and they don't
	// — but not at Halloween, when the whole club is out running the zombie game.
	// Decided once, as the scene is built: they run on their own otherwise.
	const riderId = isHalloween()
		? undefined
		: pramRider(props.results, props.volunteers)

	/**
	 * Rain clouds go down by half — twice what the sky behind them takes, so
	 * they read as the heavy things the rain is falling out of rather than the
	 * same fair-weather puffs on a duller day. Each cloud takes it as its own
	 * `filter`, along with the time-of-day opacity from `SkyService`.
	 */
	const cloudDim = () =>
		props.weatherType === 'rain' || props.weatherType === 'thunderstorm'
			? 'brightness(0.5)'
			: 'none'

	const sceneWidth = window.innerWidth
	const scene = new Scene('header', {
		width: sceneWidth,
		height: HEADER_HEIGHT,
		images: [],
		// Every sprite in the header in its `-halloween`, `-christmas` or `-snow`
		// look while that's on.
		resolveAsset: seasonalAsset,
		// While developing, a Controller that changes without a signal saying
		// so is a Canvas Issue on the console: the Canvas Renderer only reads
		// one again when a signal does. Such a Controller takes `volatile`.
		checkSignals: import.meta.env.DEV,
		afterEnterFrames({ $scene }) {
			// Worked out once a tick, for the labels in `HeaderOverlay` and the
			// pumpkins lighting up.
			const mouse = mousePosition()
			const pumpkin = pumpkinAt($scene, mouse)?.data.id
			setHoveredPumpkin(pumpkin)
			// A carved pumpkin under the mouse has the say, with its own name.
			setLabelledRunner(pumpkin ? undefined : labelledRunnerAt($scene, mouse))
		},
		setup($scene) {
			// Create Runners
			const runnerIds = (
				Object.keys(runners) as (keyof typeof runners)[]
			).filter(
				(key) =>
					hasHeaderArtwork(runners[key][0]()) &&
					// This week's pram rider rides along rather than running himself.
					key !== riderId,
			)
			const guestRunnerIds = Object.keys(guestRunners).filter((key) =>
				hasHeaderArtwork(guestRunners[key][0]()),
			)
			const customRacerIds = Object.keys(customRacerRunners).filter((key) =>
				hasHeaderArtwork(customRacerRunners[key][0]()),
			)
			const allRunnerIds = [...runnerIds, ...guestRunnerIds, ...customRacerIds]
			const runnerControllers = allRunnerIds
				.map((runnerId, i) =>
					createRunnerController(
						`runner${i}`,
						runnerId as keyof typeof runners,
						Math.ceil(Math.random() * 30),
						$scene,
					),
				)
				// Nearer the front of the path draws on top.
				.sort((a, b) => a.data.ground() - b.data.ground())

			// Sit this week's rider in August's pram, attached like a hat so they
			// ride along with it. August is in the scene whenever this is on (he
			// ran), so he's there to carry them.
			if (riderId) {
				const august = runnerControllers.find(
					(controller) => controller.data.runnerId === 'august',
				)
				august?.attach(createPramRiderController(august.data.id, riderId))
			}

			// Add clouds
			const CLOUD_DIST = 360
			const CLOUD_COUNT = 10
			for (let i = 0; i < CLOUD_COUNT; i++) {
				$scene.addController(
					createCloudController(
						`cloud${i}`,
						150 + i * CLOUD_DIST,
						CLOUD_DIST * CLOUD_COUNT,
						cloudDim,
					),
				)
			}

			// Add a birthday flyby (up in the sky, behind trees/runners/bus), for
			// whoever's been named from the console, else whoever's birthday it is
			const named = birthday()
			const birthdayNames = named ? [named] : todaysBirthdayRunners()
			if (birthdayNames.length > 0) {
				$scene.addController(
					createAeroplaneController('aeroplane', sceneWidth, birthdayNames),
				)
			}

			// Add trees
			const trees = Array(40)
				.fill(0)
				.map((_, i) => createTreeController(`tree${i}`, 150 + i * 180))
				.sort(
					(a, b) =>
						a.data.y() + a.data.height() - (b.data.y() + b.data.height()),
				)
			$scene.addController(...trees)

			// Add a snowman, in a gap between the trees. Added here so it sits at the
			// trees' level — in front of them (it stands nearer, at the path's edge)
			// but behind the volunteers and runners, who are added further down.
			$scene.addController(
				createSnowmanController(
					'snowman',
					trees.map((tree) => tree.data),
					sceneWidth,
				),
			)

			// Add flowers
			const flowers = Array(100)
				.fill(0)
				.map((_, i) => createPlantController(`flower${i}`, 20 + i * 25))
				.sort(
					(a, b) =>
						a.data.y() + a.data.height() - (b.data.y() + b.data.height()),
				)
			$scene.addController(...flowers)

			// Add sign
			$scene.addController(createSignController('sign'))

			// Halloween's ghosts. They rise out of the grass in front of the trees
			// and flowers, so they go in after those, but behind the volunteers,
			// the bus and the runners, who are all nearer the path. Up in the sky
			// that leaves them in front of the clouds and the trees, and under the
			// weather's mist. Always in the scene, and only out in Halloween mode.
			$scene.addController(
				...Array.from({ length: GHOST_COUNT }, (_, i) =>
					createGhostController(`ghost${i}`, i),
				),
			)

			// And its bats, which hang in the trees, so they go in front of them too.
			// Only out in Halloween mode, the same as the ghosts.
			$scene.addController(
				...createBatControllers(
					trees.map((tree) => tree.data),
					sceneWidth,
					mousePosition,
				),
			)

			// Split runners into standing (render behind bus) and moving (render in front)
			const standingRunners = runnerControllers.filter((r) => {
				const entry = findRunnerSignal(r.data.runnerId)
				if (!entry) return false
				const [runner] = entry
				return isStandingState(headerState(runner().runnerState))
			})
			const movingRunners = runnerControllers.filter((r) => {
				const entry = findRunnerSignal(r.data.runnerId)
				if (!entry) return true
				const [runner] = entry
				return !isStandingState(headerState(runner().runnerState))
			})

			// Balloons for anyone who just ran a milestone. Each bunch goes in just
			// ahead of the group its own runner is in, so the strings pass behind
			// every runner rather than across them, and a bunch is never split
			// across the bus from the person holding it.
			const balloonsFor = (controllers: RunnerController[]) =>
				controllers.flatMap((controller) => {
					const milestone = findRunnerSignal(controller.data.runnerId)?.[0]()
						.milestone
					return milestone
						? createBalloonControllers(controller, milestone)
						: []
				})

			// Add standing runners (behind bus, no shadows)
			$scene.addController(...balloonsFor(standingRunners))
			$scene.addController(...standingRunners)

			// Add moving runner shadows
			$scene.addController(
				...movingRunners.map((runner) =>
					createShadowController(`shadow-${runner.data.id}`, runner),
				),
			)

			// Add bus
			$scene.addController(createBusController('bus', $scene))

			// Add moving runners (in front of bus)
			$scene.addController(...balloonsFor(movingRunners))
			$scene.addController(...movingRunners)

			registerBalloonConsoleHook($scene)
		},
	})

	// For the console while developing: `headerScene.canvasIssues()` lists
	// whatever the Canvas Renderer has been asked for and can't draw.
	if (import.meta.env.DEV) Object.assign(window, { headerScene: scene })

	/**
	 * Racers added after the header was built — someone finishing the form in
	 * another tab of this session — join the running scene rather than waiting for
	 * a reload. The initial batch is already registered by the time this first
	 * runs, so it no-ops on load.
	 *
	 * They go in front of the bus, which is where moving runners belong, at the
	 * depth their feet put them among the other runners and any furbies out.
	 */
	createEffect(() => {
		for (const runnerId of registerCustomRacers(props.customRacers)) {
			const controller = createRunnerController(
				`runner-${runnerId}`,
				runnerId,
				Math.ceil(Math.random() * 30),
				scene,
			)
			addToPath(
				scene,
				[controller],
				[createShadowController(`shadow-${controller.data.id}`, controller)],
			)
		}
	})

	// The week of a Förbi or Furby event: furbies hopping about the path, as many
	// as the screen has room for. Also let out from the console with
	// `setFurbys(on)`, or by clicking one on a results block. They rain in once
	// any splash screen has lifted, rather than behind it.
	// Only tracks the toggle and the width, not the scene's controllers, which
	// letting them out or putting them away changes.
	createEffect(
		on(
			[furbysOn, splashVisible, () => scene.canvas.get().width()],
			([enabled, splash]) => syncFurbies(scene, enabled && !splash),
		),
	)

	// Halloween's skeletons, running with everyone else for as long as it's on.
	// Only tracks the toggle, the same as the furbies, not the controllers that
	// putting them out or away changes.
	createEffect(on(isHalloween, (enabled) => syncSkeletons(scene, enabled)))

	// A birthday said from the console, flown for straight away. Only tracks
	// the name: today's real birthdays are flown for in setup.
	createEffect(
		on(
			birthday,
			(name) => {
				if (name) flyAeroplane(scene, [name])
			},
			{ defer: true },
		),
	)

	// No volunteering on Halloween: everyone's out running in the zombie game.
	createEffect(on(isHalloween, (enabled) => syncVolunteers(scene, enabled)))

	// And Halloween's pumpkins, lying about the path for runners to pick up.
	createEffect(
		on(isHalloween, (enabled) => syncPumpkins(scene, enabled, hoveredPumpkin)),
	)

	const windowResizeHandler = () => {
		scene.setWidth(window.innerWidth)
	}

	const windowMouseMoveHandler = (e: MouseEvent) => {
		const box = sceneBox?.getBoundingClientRect()
		setMousePosition({
			x: e.clientX - (box?.left ?? 0),
			y: e.clientY - (box?.top ?? 0),
		})
	}

	onMount(() => {
		window.addEventListener('resize', windowResizeHandler)
		window.addEventListener('mousemove', windowMouseMoveHandler)

		const stopSkyService = startSkyService()
		onCleanup(() => {
			stopSkyService()
		})
	})

	onCleanup(() => {
		window.removeEventListener('resize', windowResizeHandler)
		window.removeEventListener('mousemove', windowMouseMoveHandler)
	})

	/**
	 * Fog is drawn as a flat white wash behind each of the three scenery bands, so
	 * the further back something sits the more washes are stacked in front of it —
	 * the sky ends up behind all three, `bg3` behind two, `bg2` behind one, and the
	 * path and `bg1` in clear air. That compounding is the depth cue; a single
	 * overlay across the whole header would just make it uniformly paler.
	 *
	 * Halloween's fog is an eerie purple mist that lies low instead: clear down to
	 * the hilltops, so the moon and the stars still show, then thickening towards
	 * the ground. It compounds the same way, so the hills glow purple further back.
	 */
	const haze = () => {
		if (props.weatherType === 'fog')
			return `
				linear-gradient(
					to bottom,
					color-mix(in srgb, var(--sky-blue-top) 35%, gray 30%),
					color-mix(in srgb, var(--sky-blue-bottom) 35%, gray 30%)
				)
			`
		if (props.weatherType === 'halloween')
			return `
				linear-gradient(
					to bottom,
					transparent 35%,
					color-mix(in srgb, var(--halloween-fog) 35%, transparent)
				)
			`
		return 'none'
	}

	/** Lightning comes with a storm, and with Halloween, which has no rain. */
	const hasLightning = () =>
		props.weatherType === 'thunderstorm' || props.weatherType === 'halloween'

	/**
	 * Wet weather takes the sky down a quarter, so the scenery reads as being
	 * under weather rather than under the same blue as a clear day.
	 *
	 * Only the sky gradient is dimmed, not the whole underlay: the bands in
	 * front of it carry the fog wash already, and darkening those too would take
	 * the pixel art's colours away from the palette the sprites are drawn in.
	 */
	const skyDim = () =>
		props.weatherType === 'rain' ||
		props.weatherType === 'thunderstorm' ||
		props.weatherType === 'fog'
			? 'brightness(0.75)'
			: 'none'

	/** Where a click on the scene goes, by what's under it. */
	const onSceneClick = ({ x, y }: Vector) => {
		// A carved pumpkin on the path, which is in front of
		// whoever's running past it, goes to the patch.
		if (pumpkinAt(scene, { x, y })) {
			// Track the pumpkin patch being opened from the header in Mixpanel
			// (not the pumpkin's name, which is free text)
			track('header_pumpkin_clicked')
			navigate('/pumpkins')
			return
		}
		const closest = scene
			.getControllersByType<RunnerController>('runner')
			// A skeleton has no page to go to, so a click on one
			// goes through to whatever's behind it.
			.filter((c) => !isSkeleton(c.data.runnerId))
			.map((c) => ({
				runnerId: c.data.runnerId,
				dist: Math.hypot(
					c.data.x() + c.data.width() / 2 - x,
					c.data.y() + c.data.height() / 2 - y,
				),
			}))
			.filter(({ dist }) => dist < RUNNER_LABEL_RENDER_DISTANCE)
			.sort((a, b) => a.dist - b.dist)[0]

		if (closest) {
			if (closest.runnerId.startsWith('custom_')) {
				// No name: a racer's is whatever its visitor typed in
				track('header_runner_clicked', {
					runner_type: 'custom_racer',
				})
				navigate('/custom-racer')
			} else if (closest.runnerId.startsWith('guest_')) {
				track('header_runner_clicked', { runner_type: 'guest' })
				const entry = guestRunners[closest.runnerId]
				if (entry) {
					navigate(`/guests/${entry[0]().id}`)
				}
			} else {
				track('header_runner_clicked', {
					runner_type: 'member',
					member_name: closest.runnerId,
				})
				navigate(`/member/${closest.runnerId}`)
			}
		} else {
			track('header_background_clicked')
			navigate('/')
		}
	}

	return (
		<div
			class={cx('header-wrapper', styles.wrapper)}
			data-link-area="header"
			aria-label="Welcome to the Scoop Bus Run Club!"
			// Set here rather than on the sky itself so the safe-area strip above the
			// scene, which is the same colour, dims along with it.
			style={{ '--sky-dim': skyDim() }}
		>
			<A href="/custom-racer/add" class={styles.addRacer}>
				+ Add Racer
			</A>
			<div aria-hidden="true" class={styles.root}>
				<div class={styles.underlay}>
					<div
						class={styles.path}
						style={{ '--image': `url(${seasonalAsset(pathAsset)})` }}
					/>
					<div
						class={styles.bg1}
						style={{
							'--image': `url(${seasonalAsset(bg1Asset)})`,
							'--haze': haze(),
						}}
					/>
					<div
						class={styles.bg2}
						style={{
							'--image': `url(${seasonalAsset(bg2Asset)})`,
							'--haze': haze(),
						}}
					/>
					<div
						class={styles.house2}
						style={{ '--image': `url(${seasonalAsset(house2Asset)})` }}
					/>
					<div
						class={styles.house1}
						style={{ '--image': `url(${seasonalAsset(house1Asset)})` }}
					/>
					<div
						class={styles.bg3}
						style={{
							'--image': `url(${seasonalAsset(bg3Asset)})`,
							'--haze': haze(),
						}}
					/>
					{/*
					 * The bolt belongs to the scenery rather than the weather layer:
					 * a storm is out over the hills, so the strike has to be behind
					 * them. It takes its sheet through `--image` like every other
					 * band, which is what the underlay's shared rule paints.
					 */}
					<Show when={hasLightning()}>
						<div
							class={styles.lightning}
							style={{ '--image': `url(${lightningSheet})` }}
						/>
					</Show>
					{/*
					 * Halloween is always night, so there's no sun at all rather
					 * than one set down behind the hills, where a dip in them at
					 * some screen width could still show the top of it.
					 */}
					<Show when={!isHalloween()}>
						<div
							class={styles.sun}
							style={{ '--image': `url(${seasonalAsset(sunAsset)})` }}
						/>
					</Show>
					<div
						class={styles.moon}
						data-blood-moon={isHalloween() ? '' : undefined}
						style={{
							'--image': `url(${seasonalAsset(isHalloween() ? fullMoonAsset : moonAsset)})`,
						}}
					/>
					<div
						class={styles.stars}
						style={{ '--image': `url(${seasonalAsset(starsAsset)})` }}
					/>
					<div
						class={styles.sky}
						style={{
							'--image':
								'linear-gradient(to bottom, var(--sky-blue-top), var(--sky-blue-bottom) 35%)',
						}}
					/>
				</div>
				<div class={styles.canvas} ref={sceneBox}>
					<CanvasRenderer
						scene={scene}
						style={{ cursor: 'pointer', background: 'transparent' }}
						onClick={onSceneClick}
						overlay={
							<HeaderOverlay
								scene={scene}
								labelledRunner={labelledRunner}
								hoveredPumpkin={hoveredPumpkin}
							/>
						}
						pixelated
					/>
				</div>
				<div
					class={styles.weather}
					data-weather={props.weatherType}
					style={{
						'--rain-image': `url(${rainGif})`,
						'--snow-near': `url(${snowNear})`,
						'--snow-mid': `url(${snowMid})`,
						'--snow-far': `url(${snowFar})`,
					}}
				>
					{/*
					 * A storm is the rain layer with the flash behind it. The bolt
					 * itself is back in the scenery, behind the hills; what's left up
					 * here is the light it throws, which falls on everything. Both
					 * inherit the parent's mask, so the flash is at full strength over
					 * the sky and has faded out by the ground. Halloween has the flash
					 * without the rain.
					 */}
					<Show when={hasLightning()}>
						<div class={styles.skyFlash} />
					</Show>
					<Show when={props.weatherType === 'thunderstorm'}>
						<div class={styles.stormRain} />
					</Show>
				</div>
			</div>
		</div>
	)
}

const styles = {
	/**
	 * Added to the home screen the page runs full-bleed — `viewport-fit=cover`
	 * with a translucent status bar — so without this the clock and the battery
	 * would sit on top of the sun and the bus's roof. The inset drops the scene
	 * clear of them, and `::before` fills the strip that leaves with the sky's
	 * own top colour, the one `SkyService` keeps in step with the time of day, so
	 * the status bar reads as more sky rather than a band bolted above it.
	 *
	 * `env()` is 0 everywhere else, which leaves the header exactly as it was.
	 *
	 * The scrim over that strip is what buys the clock and the battery their
	 * contrast. `black-translucent` draws them white and is fixed at launch —
	 * unlike a native status bar there is no restyling it as the sky changes — so
	 * the strip has to stay dark enough for white text at midday, when the sky
	 * behind it is at its palest. It fades to nothing by the bottom, where the
	 * sky gradient picks up at the same colour, so the two meet without a seam
	 * and the darkening reads as a sky deepening towards the zenith.
	 */
	wrapper: css({
		position: 'relative',
		paddingTop: 'env(safe-area-inset-top, 0px)',
		// Halloween's fog, shared by the haze behind the hills and the layer over
		// the scene so the two stay the same purple.
		'--halloween-fog': '#9b4dff',
		_before: {
			content: '""',
			position: 'absolute',
			top: 0,
			left: 0,
			right: 0,
			height: 'env(safe-area-inset-top, 0px)',
			// Both stops are black at different alphas, so the fade stays on one
			// hue — a scrim mixed towards a colour would go muddy halfway down.
			// Held near full strength down to 75% rather than fading from the top:
			// the clock and the battery sit around the middle of the strip, so a
			// scrim that has already thinned out by there buys them nothing.
			background: `
				linear-gradient(
					to bottom,
					var(--overlay-black-60),
					var(--overlay-black-50) 75%,
					transparent
				),
				var(--sky-blue-top)
			`,
			// Matches what the sky gradient below takes in wet weather.
			filter: 'var(--sky-dim, none)',
		},
	}),
	/**
	 * Sits above the canvas rather than inside it, so it stays a real link — the
	 * scene is `aria-hidden` and swallows every click into its own navigation.
	 * Hidden until the header is hovered, but always there for keyboard users and
	 * on touch devices, where there is no hover to reveal it with.
	 */
	addRacer: css({
		position: 'absolute',
		// Offsets resolve against the padding box, so the safe-area inset the
		// wrapper carries has to be added back to keep this below the status bar.
		top: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)',
		right: '0.75rem',
		zIndex: 102,
		padding: '0.4rem 0.9rem',
		border: '3px double currentColor',
		borderRadius: '4px',
		cornerShape: 'notch',
		background: 'var(--overlay-white-70)',
		color: 'var(--grey-900)',
		fontWeight: 'bold',
		fontSize: '0.8rem',
		textTransform: 'uppercase',
		textDecoration: 'none',
		whiteSpace: 'nowrap',
		opacity: 0,
		pointerEvents: 'none',
		transition: 'opacity 150ms ease-out',
		_hover: {
			background: 'var(--overlay-white-80)',
		},
		'.header-wrapper:hover &': {
			opacity: 1,
			pointerEvents: 'auto',
		},
		_focusVisible: {
			opacity: 1,
			pointerEvents: 'auto',
		},
		// A touch device has no hover to reveal it with, so it just stays put —
		// but only above the mobile breakpoint. Below that the bottom nav owns
		// navigation and carries "Add Your Own Racer" behind its burger instead.
		'@media (hover: none) and (min-width: 769px)': {
			opacity: 1,
			pointerEvents: 'auto',
		},
		'@media (max-width: 768px)': {
			display: 'none',
		},
	}),
	root: css({
		position: 'relative',
	}),
	canvas: css({
		position: 'relative',
		zIndex: 100,
	}),
	weather: css({
		position: 'absolute',
		inset: 0,
		zIndex: 101,
		pointerEvents: 'none',
		maskImage:
			'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 50%, rgba(0,0,0,0) 100%)',

		'&[data-weather=rain]': {
			backgroundImage: 'var(--rain-image)',
			backgroundRepeat: 'repeat',
			opacity: 0.85,
		},

		'&[data-weather=fog]': {
			backgroundImage: `
				linear-gradient(
					to bottom,
					rgba(255,255,255,0.3),
					rgba(255,255,255,0.1),
					rgba(255,255,255,0.7),
					rgba(255,255,255, 1)
				)
			`,
			backgroundRepeat: 'repeat',
			opacity: 0.85,
		},

		/**
		 * Halloween's mist, over the scene as well as behind the hills: nothing up
		 * in the sky, so the moon and the lightning are left clear, then rolling
		 * in over the hills and the far side of the path. The parent's mask fades
		 * it out again by the runners' feet, so it hangs at about knee height.
		 */
		'&[data-weather=halloween]': {
			backgroundImage: `
				linear-gradient(
					to bottom,
					transparent 40%,
					color-mix(in srgb, var(--halloween-fog) 40%, transparent) 65%,
					color-mix(in srgb, var(--halloween-fog) 65%, transparent)
				)
			`,
			backgroundRepeat: 'repeat',
		},

		/**
		 * Three parallax layers of snow, each its own seamless 256px tile from
		 * `scripts/gen-snow-tiles.ts`. Listed front to back, since the first
		 * background layer paints on top.
		 *
		 * Drawn at the tiles' intrinsic size rather than a share of the header, so
		 * nothing is rescaled — a fractional scale under the document-wide
		 * `image-rendering: pixelated` would give some flakes more pixels than
		 * others. The `snowfall` keyframes then shift each layer by a whole number
		 * of tiles, which is what makes the loop seamless by construction.
		 */
		'&[data-weather=snow]': {
			backgroundImage: 'var(--snow-near), var(--snow-mid), var(--snow-far)',
			backgroundRepeat: 'repeat',
			backgroundSize: '256px 256px',
			backgroundPosition: '0 0, 0 0, 0 0',
			animation: 'snowfall 12s steps(256) infinite',
			// Keeps the repainting layers off the header canvas painted behind them.
			willChange: 'background-position',
		},
	}),

	/**
	 * A storm's rain, which is the same gif `data-weather=rain` uses. It's a
	 * layer of its own rather than a background on the parent so the lightning
	 * can sit behind it: a child always paints over its parent's background, and
	 * a bolt in front of the rain reads as being between you and the weather.
	 */
	stormRain: css({
		position: 'absolute',
		inset: 0,
		backgroundImage: 'var(--rain-image)',
		backgroundRepeat: 'repeat',
		opacity: 0.85,
	}),

	/**
	 * The bolt: one frame of the sprite sheet at a time, stepped through by the
	 * `lightning` keyframes. A band of the scenery like any other, sitting just
	 * behind the furthest hills — a storm is always out over them, never in
	 * front — and so above the sun and the stars but below `bg3`.
	 *
	 * Sized and positioned to a single frame, centred over the sky and away from
	 * both the sun (70%) and the moon (30%). Drawn at the sheet's own scale, so
	 * no pixel is rescaled under the document-wide `image-rendering: pixelated`
	 * — the sheet is authored at the same 1px-per-pixel the rest of the scenery
	 * is, by `scripts/gen-lightning.ts`.
	 *
	 * `inset` has to out-shout the underlay's shared `inset: 0`, the same way
	 * the moon's does: this is the one band that isn't full-bleed.
	 */
	lightning: css({
		zIndex: 5,
		inset: '0 auto auto 50% !important',
		marginLeft: '-160px',
		width: '320px',
		height: '150px',
		backgroundRepeat: 'no-repeat',
		animation: 'lightning 13s step-end infinite',
		willChange: 'background-position',
	}),

	/**
	 * The sky going white under the strike. Full-bleed rather than a glow around
	 * the bolt: lightning lights the whole sky, and the parent's mask is what
	 * keeps it from washing out the ground.
	 */
	skyFlash: css({
		position: 'absolute',
		inset: 0,
		background: 'var(--color-white, #fff)',
		opacity: 0,
		animation: 'skyFlash 13s infinite',
		willChange: 'opacity',

		/**
		 * A repeating full-width flash is exactly what this query is for, so the
		 * storm keeps its rain and its bolt but stops lighting the sky up.
		 */
		'@media (prefers-reduced-motion: reduce)': {
			animation: 'none',
		},
	}),
	underlay: css({
		height: '240px',
		mb: '-240px',
		width: '100%',
		position: 'relative',
		'& > div': {
			position: 'absolute',
			inset: 0,
			// Second background layer, so it paints *behind* the layer's own art
			// while still covering the full underlay — which is what fog needs, and
			// which no z-index could give us at any number: the haze has to sit
			// behind each of three bands at once, not at one depth in the stack.
			// Layers that don't opt in resolve it to `none`.
			backgroundImage: 'var(--image), var(--haze, none)',
		},
	}),
	sky: css({
		zIndex: 1,
		backgroundRepeat: 'repeat',
		// Set by `skyDim()`; `none` on a clear day, so this costs nothing then.
		filter: 'var(--sky-dim, none)',
	}),
	stars: css({
		zIndex: 2,
		backgroundRepeat: 'x-repeat',
		backgroundPosition: '0px 0px',
		opacity: 'var(--stars-opacity)',
		backgroundSize: '600px',
	}),
	moon: css({
		zIndex: 3,
		backgroundSize: '100%',
		height: '30px',
		width: '30px',
		inset: 'calc(-25px + var(--moon-y) * 160px) auto auto 30% !important',
		opacity: 'var(--moon-opacity)',
		transform: 'rotate(var(--moon-angle, 0rad))',
		filter: 'blur(1.5px)',

		/**
		 * Halloween's blood moon: three times the size, tinted red, and glowing
		 * red into the sky around it. Moved back by half the extra size so it
		 * grows about the same middle rather than down and to the right, which
		 * leaves the bottom of it sunk behind the hills, rising.
		 *
		 * The art is a pale yellow full moon, so the tint is filters rather than
		 * an image of its own. It's darkened first, since `sepia` leaves anything
		 * that pale almost white; then `sepia` takes it to a warm brown,
		 * `saturate` makes that a strong orange, and `hue-rotate` pulls it round
		 * to red. Any further round and it goes pink. The two drop shadows are
		 * the glow — a tight bright one and a wide soft one.
		 */
		'&[data-blood-moon]': {
			height: '90px',
			width: '90px',
			inset:
				'calc(-25px - 30px + var(--moon-y) * 160px) auto auto calc(30% - 30px) !important',
			filter: `
				blur(1.5px)
				brightness(0.5)
				sepia(1)
				saturate(8)
				hue-rotate(-30deg)
				drop-shadow(0 0 6px #ff2a1a)
				drop-shadow(0 0 24px rgba(255, 30, 20, 0.7))
			`,
		},
	}),
	sun: css({
		zIndex: 4,
		backgroundRepeat: 'no-repeat',
		backgroundPosition: `
      70%
      calc(-40px + var(--sun-y) * 120px)
    `,
	}),
	bg3: css({
		zIndex: 6,
		// The second value in each list is for the haze layer: `background-position`
		// and `-repeat` apply per layer, so without its own entry the haze inherits
		// this band's vertical offset and starts partway down the header instead of
		// covering it.
		backgroundRepeat: 'repeat-x, no-repeat',
		backgroundPosition: '0px 70px, 0 0',
		backgroundSize: 'auto, 100% 100%',
	}),
	house1: css({
		zIndex: 7,
		backgroundRepeat: 'no-repeat',
		backgroundPosition: '30% 65px',
	}),
	house2: css({
		zIndex: 8,
		backgroundRepeat: 'no-repeat',
		backgroundPosition: 'calc(40% + 70px) 65px',
	}),
	bg2: css({
		zIndex: 9,
		// The second value in each list is for the haze layer: `background-position`
		// and `-repeat` apply per layer, so without its own entry the haze inherits
		// this band's vertical offset and starts partway down the header instead of
		// covering it.
		backgroundRepeat: 'repeat-x, no-repeat',
		backgroundPosition: '0px 90px, 0 0',
		backgroundSize: 'auto, 100% 100%',
	}),
	bg1: css({
		zIndex: 10,
		// The second value in each list is for the haze layer: `background-position`
		// and `-repeat` apply per layer, so without its own entry the haze inherits
		// this band's vertical offset and starts partway down the header instead of
		// covering it.
		backgroundRepeat: 'repeat-x, no-repeat',
		backgroundPosition: 'bottom, 0 0',
		backgroundSize: 'auto, 100% 100%',
	}),
	path: css({
		zIndex: 11,
		backgroundRepeat: 'repeat-x',
		backgroundPosition: '0px 158px',
	}),
}

/*
// Test filter for making page darker
  filter: `
    saturate(calc(0.7 + 0.3 * var(--light)))
    brightness(calc(0.5 + 0.5 * var(--light)))
    hue-rotate(calc(30deg * (1 - var(--light))))
  `,
 */
