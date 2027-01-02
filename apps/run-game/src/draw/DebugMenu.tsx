import { createSignal } from 'scoopjs'
import { For, Show, createMemo, flush, onCleanup } from 'solid-js'
import { type VersionLine, fetchVersions, versionLines } from '../dev/versions'
import { cheats } from '../game/cheats'
import { CAMERA_LEAD, PX_PER_M, START_X, VIEW_WIDTH } from '../game/constants'
import { droneOf } from '../game/drone'
import { interviewOf } from '../game/interview'
import type { World } from '../game/world'
import { showFrameMeter, toggleFrameMeter } from './FrameMeter'
import { setDebugMenuOpen } from './debugOpen'

/**
 * The debug menu, on the dev server only (see `RaceCanvas`; a build leaves
 * it out altogether): "," in a race, and it's up, the game paused and held
 * still under it, the pause menu hidden (see `debugMenuOpen`). What's going
 * on, a tick at a time: the course, the clock, where you are and how fast,
 * the bus, the camera, and any course's own goings-on (Kristineberg's drone
 * and interview). What it's running on: ScoopJS's version, the commit, and
 * when the dev server started (see `versionLines`). And things to do: put
 * yourself so many metres along, the frame meter on or off, the bus off or
 * on, everyone off to the finish. ",", Esc or Close, and it's gone, and the
 * game's going again if the menu paused it; if it was paused already, it's
 * back at the pause menu.
 *
 * While it's open, the game hears no keys: they're the menu's.
 */

/** The key that opens it, and closes it. */
const KEY = ','
/** How far behind someone put along the course the bus is kept, at least. */
const BUS_BEHIND = 600

/** `world`'s first racer (you, on this screen) put `metres` along the course, stood on the ground, the bus kept back. */
function putAt(world: World, metres: number) {
	const { terrain } = world
	let x = Math.round(START_X + metres * PX_PER_M)
	x = Math.max(START_X, Math.min(terrain.finishX - 10, x))
	// Not down a Gap: on to its far side.
	for (let i = 0; i < 50 && terrain.inGap(x); i++) x += 20
	const b = world.body
	b.x = x
	b.feetY = terrain.groundY(x)
	b.floor = b.feetY
	b.grounded = true
	b.on = undefined
	b.vx = 0
	b.vy = 0
	world.bus.frontX = Math.min(world.bus.frontX, x - BUS_BEHIND)
	world.setCamera(x - VIEW_WIDTH * CAMERA_LEAD)
}

/** A number, to so many places. */
const fixed = (n: number, places = 1) =>
	Number.isFinite(n) ? n.toFixed(places) : String(n)

export function DebugMenu(props: {
	world: World
	/** The race's Scene: paused, it's got a modal. */
	scene: { modal: { get: () => unknown } }
}) {
	const [open, setOpenSignal] = createSignal(false)
	const setOpen = (next: boolean) => {
		setOpenSignal(next)
		setDebugMenuOpen(next)
	}
	onCleanup(() => setDebugMenuOpen(false))
	const [metres, setMetres] = createSignal('')
	const [busOff, setBusOff] = createSignal(cheats.busOff)
	/** Changed, to show it again: paused, the clock's not ticking to. */
	const [poked, setPoked] = createSignal(0)
	const [versions, setVersions] = createSignal<VersionLine[]>([])
	let panel: HTMLDivElement | undefined
	let input: HTMLInputElement | undefined
	/** Whether it paused the game, opening: closing, it lets it go again. */
	let pausedIt = false

	/** Paused, under it. */
	const paused = () => !!props.scene.modal.get()
	/**
	 * P sent to the game, as if it was pressed there: pausing it, or letting
	 * it go again. Every screen with a race pauses on P (`Game`, `Round`,
	 * `Joined`), and nothing does anything else with it, unlike Esc, which
	 * on the race's summary is its way out.
	 */
	const pressP = () => {
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }))
		// The Scene's modal follows from an effect: seen to at once, for `paused`.
		flush()
	}
	/** Gone; and the game going again, if it paused it. */
	const close = () => {
		setOpen(false)
		if (pausedIt && paused()) pressP()
		pausedIt = false
	}
	const show = () => {
		const world = props.world
		setMetres(String(Math.round((world.body.x - START_X) / PX_PER_M)))
		setBusOff(cheats.busOff)
		setVersions(versionLines(undefined))
		void fetchVersions().then((answer) => setVersions(versionLines(answer)))
		if (!paused()) {
			pressP()
			// Not every moment can be paused: a race's start card, say.
			pausedIt = paused()
		}
		setOpen(true)
		queueMicrotask(() => input?.select())
	}

	/** Being typed into: a field of the menu's, or anything else's. */
	const typing = (target: EventTarget | null) =>
		target instanceof HTMLElement &&
		(target.isContentEditable ||
			/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

	// Before anything else hears it: "," opens it (and nobody else hears
	// it); open, "," or Esc closes it, and keys not typed into it are kept
	// from the game. Its own P, sent to pause the game, goes by.
	const onKey = (event: KeyboardEvent) => {
		if (!event.isTrusted) return
		if (open()) {
			const inPanel = panel?.contains(event.target as Node)
			// "," too, from its own field: metres have no use for one.
			if (event.key === 'Escape' || event.key === KEY) {
				event.preventDefault()
				event.stopImmediatePropagation()
				close()
				return
			}
			if (!inPanel) event.stopImmediatePropagation()
			return
		}
		if (
			event.key !== KEY ||
			event.repeat ||
			event.metaKey ||
			event.ctrlKey ||
			event.altKey ||
			typing(event.target)
		)
			return
		event.preventDefault()
		event.stopImmediatePropagation()
		show()
	}
	window.addEventListener('keydown', onKey, true)
	onCleanup(() => window.removeEventListener('keydown', onKey, true))

	/** What's going on, as of this tick. */
	const info = createMemo(() => {
		if (!open()) return []
		poked()
		const world = props.world
		const now = world.ticks()
		const racer = world.racers[0]
		const b = world.body
		const { course, terrain } = world
		const along = (b.x - START_X) / PX_PER_M
		const lines: [string, string][] = [
			['Course', `${course.name} (${course.id})`],
			['Phase', `${world.phase()}${world.round ? ' · Round' : ''}`],
			['Ticks', `${now} · race ${world.raceTicks()}`],
			[
				'You',
				`${racer?.runner.name ?? '?'}${racer?.out ? ` · ${racer.out}` : ''}`,
			],
			[
				'Distance',
				`${fixed(along, 0)} m of ${fixed(terrain.length / PX_PER_M, 0)} m`,
			],
			['Position', `x ${fixed(b.x, 0)} · feet ${fixed(b.feetY, 0)}`],
			[
				'Speed',
				`vx ${fixed(b.vx)} · vy ${fixed(b.vy)}${b.grounded ? ' · grounded' : ' · in the air'}`,
			],
			[
				'Bus',
				cheats.busOff
					? 'off'
					: `${fixed((b.x - world.bus.frontX) / PX_PER_M, 0)} m behind`,
			],
			[
				'Camera',
				`x ${fixed(world.camera(), 0)} · y ${fixed(world.cameraY(), 0)} · zoom ${fixed(world.zoom(), 2)}`,
			],
			['Racers', `${world.racers.length}`],
		]
		if (world.minigame) lines.push(['Minigame', world.minigame.id])
		const drone = droneOf(world)
		if (drone)
			lines.push([
				'Drone',
				`${drone.state}${drone.jump ? ` · jump ${drone.jump.metres} m` : ''}`,
			])
		const interview = interviewOf(world)
		if (interview?.winner)
			lines.push([
				'Interview',
				`${interview.winner.runner.name}${interview.arrivedAt === undefined ? ' · reporter on the way' : ''}`,
			])
		return lines
	})

	const go = () => {
		const value = Number(metres())
		if (!Number.isFinite(value)) return
		putAt(props.world, value)
		setPoked((n) => n + 1)
	}

	return (
		<Show when={open()}>
			<div
				ref={(el) => {
					panel = el
					// On the menu itself, not delegated: what's typed into it is
					// the menu's, not the game's.
					el.addEventListener('keydown', (event) => {
						event.stopPropagation()
						if (event.key === 'Enter' && event.target === input) go()
					})
				}}
				style={styles.panel}
			>
				<div style={styles.title}>Debug</div>
				<div style={styles.grid}>
					<For each={info()}>
						{([label, value]) => (
							<>
								<span style={styles.label}>{label}</span>
								<span>{value}</span>
							</>
						)}
					</For>
					<span style={styles.gap} />
					<For each={versions()}>
						{([label, value, warn]) => (
							<>
								<span style={styles.label}>{label}</span>
								<span style={warn ? styles.warn : undefined}>{value}</span>
							</>
						)}
					</For>
				</div>
				<div style={styles.row}>
					<label style={styles.label} for="debug-metres">
						Go to
					</label>
					<input
						id="debug-metres"
						ref={input}
						style={styles.input}
						type="number"
						step="10"
						value={metres()}
						onInput={(event) => setMetres(event.currentTarget.value)}
					/>
					<span>m</span>
					<button type="button" style={styles.button} onClick={go}>
						Go
					</button>
				</div>
				<div style={styles.row}>
					<button
						type="button"
						style={styles.button}
						onClick={toggleFrameMeter}
					>
						FPS overlay: {showFrameMeter() ? 'on' : 'off'}
					</button>
					<button
						type="button"
						style={styles.button}
						onClick={() => {
							cheats.busOff = !cheats.busOff
							setBusOff(cheats.busOff)
						}}
					>
						Bus: {busOff() ? 'off' : 'on'}
					</button>
					<button
						type="button"
						style={styles.button}
						onClick={() => {
							cheats.toFinish = true
						}}
					>
						To the finish
					</button>
				</div>
				<div style={styles.row}>
					<span style={styles.hint}>, or Esc to close</span>
					<button type="button" style={styles.button} onClick={close}>
						Close
					</button>
				</div>
			</div>
		</Show>
	)
}

const styles = {
	panel: {
		position: 'fixed',
		top: '12px',
		right: '12px',
		width: '290px',
		'z-index': 2000,
		padding: '8px 10px',
		background: 'rgba(15, 31, 41, 0.94)',
		border: '2px solid #ffd23f',
		color: 'white',
		font: '10px/1.3 ui-monospace, monospace',
		cursor: 'auto',
		'pointer-events': 'auto',
		display: 'flex',
		'flex-direction': 'column',
		gap: '6px',
	},
	title: { color: '#ffd23f', 'font-weight': 'bold', 'font-size': '11px' },
	grid: {
		display: 'grid',
		'grid-template-columns': 'auto 1fr',
		gap: '2px 10px',
	},
	label: { color: '#9fb3c2' },
	warn: { color: '#ffd23f' },
	/** Between what's going on and what it's running on. */
	gap: { 'grid-column': '1 / -1', height: '6px' },
	row: {
		display: 'flex',
		gap: '6px',
		'align-items': 'center',
		'flex-wrap': 'wrap',
	},
	input: {
		width: '80px',
		font: 'inherit',
		padding: '2px 4px',
		color: '#0f1f29',
		background: 'white',
		border: '1px solid #9fb3c2',
	},
	button: {
		font: 'inherit',
		padding: '2px 6px',
		cursor: 'pointer',
		color: 'white',
		background: '#2b4a5e',
		border: '1px solid #9fb3c2',
		'border-radius': '3px',
	},
	hint: { color: '#9fb3c2', 'margin-right': 'auto' },
} as const
