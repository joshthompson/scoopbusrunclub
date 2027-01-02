import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import {
	For,
	Show,
	createEffect,
	createMemo,
	onCleanup,
	untrack,
} from 'solid-js'
import type { Course } from '../courses/types'
import { RaceCanvas, createRaceScene } from '../draw/RaceView'
import { UNDER_LIFT } from '../draw/art/skis'
import { rideLook } from '../draw/rideLook'
import {
	COUNTDOWN_STEP_TICKS,
	PX_PER_M,
	RUNNER_SCALE,
	TICK_MS,
} from '../game/constants'
import {
	POPUP_RISE,
	POPUP_TICKS,
	countdownWord,
	onScreen,
	roundOver,
	stepWorld,
} from '../game/step'
import {
	type Racer,
	type RacerEntry,
	type World,
	createWorld,
} from '../game/world'
import { type Controls, touchScreen } from '../input'
import type { Minigame } from '../minigames'
import { clock } from '../minigames/clock'
import { buriedDepth } from '../minigames/potatoRain'
import type { MinigameRun } from '../minigames/types'
import {
	showsArrows as marksWithArrows,
	setPlayerMarks,
} from '../saved/settings'
import { PauseMenu, SOUND_ITEMS, VOICE_ITEM } from '../screens/PauseMenu'
import { CourseProgress } from '../ui/CourseProgress'
import { Goals } from '../ui/Goals'
import { RaceStartOverlay, createRaceStart } from '../ui/RaceStart'
import { Stage } from '../ui/Stage'
import { MinigameBoard } from './MinigameBoard'
import {
	NameTag,
	RobotIcon,
	TagMarker,
	hatRise,
	markerSize,
	stackTags,
	tagLevels,
	tagLift,
	tagPointedHeight,
	tagWidth,
} from './NameTag'
import type { ShownReaction } from './protocol'
import { ReactionsLayer } from './reactions'

/** Show the description paragraph under the goals on a minigame's start card. Hidden for now; the goal bullets carry it. Flip to compare, or to A/B test. */
const SHOW_START_BLURB = false

/**
 * One Round: a course raced by every Player at once on the one screen,
 * until only one's left. `onOver` is told the order they came in.
 */
export function Round(props: {
	course: Course
	/** Baby Mode: no bus, and nobody's out. */
	baby?: boolean
	/** A minigame, played in `course`, its arena, not a race. */
	minigame?: Minigame
	number: number
	/** How many Rounds there are, if it isn't a Backyard Ultra. */
	of?: number
	racers: RacerEntry[]
	/**
	 * Its Starter, who starts it from its start screen by pressing any of their keys or buttons:
	 * their Player number, colour and name, and their controls.
	 */
	starter?: {
		number: number
		colour: string
		name: string
		controls: () => Controls
	}
	/** On its start screen, held for the Starter, or not any more. */
	onWaiting?: (waiting: boolean) => void
	onPause: (paused: boolean) => void
	/** Given the way to pause it, or carry on, for the Starter's phone to. */
	pauseWith?: (pause: (paused: boolean) => void) => void
	onOver: (order: Racer[]) => void
	/** The world, for the Room to tell phones how their Player's doing. */
	onWorld: (world: ReturnType<typeof createWorld>) => void
	/** Every tick, once it's moved on: for sending it to remote phones. */
	onTick?: () => void
	onLobby: () => void
	onEnd: () => void
	/** In the top left corner, the race's words beside it: how to join. */
	corner?: JSX.Element
	/** Reactions on their way up the screen, from whoever's watching. */
	reactions?: ShownReaction[]
	/**
	 * Played on your own, from Single Player, not in a Room: no Round number,
	 * and its pause menu's way out its own, in place of the lobby and ending
	 * the Room. And anything else over it: the buttons, on a touch screen.
	 */
	solo?: {
		/** Another go, from the start: under Resume. */
		restart?: () => void
		menu: { label: string; choose: () => void }[]
		over?: JSX.Element
	}
}) {
	const world = createWorld(props.course, props.racers, {
		round: true,
		baby: props.baby,
		minigame: props.minigame,
	})
	props.onWorld(world)
	// Held, the world not moving on, while it's got ready and on its start
	// screen; the Scene ticking all the same, so everything on it is placed.
	const scene = createRaceScene(world, (w) => {
		if (!start.holding()) stepWorld(w)
	})

	if (props.onTick) scene.tickers.add(props.onTick)
	let told = false
	scene.tickers.add(() => {
		if (told || !roundOver(world)) return
		told = true
		props.onOver(world.order() ?? world.racers)
	})

	const [paused, setPaused] = createSignal(false)
	/** The start card's prompt: whose turn it is, in a Room; on your own, just what to do. */
	const startPrompt = (starter: NonNullable<typeof props.starter>) => {
		const action = touchScreen() ? 'tap a button' : 'press any key'
		return props.solo
			? `${action[0].toUpperCase()}${action.slice(1)} to start`
			: `${starter.name || `P${starter.number}`}: ${action} to start`
	}
	// Covered while it's got ready, then its start screen, held till its
	// Starter presses anything: every Round's a course raced for the first time.
	const start = createRaceStart({
		world,
		scene,
		intro: true,
		// Any of their buttons or keys, not just jump: held as "up", for starting it.
		starter: () => {
			const held = props.starter?.controls()
			const any = !!held && (held.up || held.down || held.left || held.right)
			return { left: false, right: false, up: any, down: false }
		},
		onGo: () => {
			for (const r of world.racers) r.body.wasUp = true
			props.onWaiting?.(false)
		},
	})
	createEffect(
		() => start.stage(),
		(stage) => {
			if (stage === 'waiting') props.onWaiting?.(true)
		},
	)
	onCleanup(() => props.onWaiting?.(false))

	// Pausing is the engine's, as in single player (see `Game`), and only the
	// Host's: Esc or P, or the button. Not till it's under way.
	const pause = (next: boolean) => {
		// Not on its start card, nor once it's decided: its result's coming.
		if (start.holding() || (next && world.order())) return
		setPaused(next)
		props.onPause(next)
		scene.modal.set(next ? document.createElement('span') : undefined)
		// Jumping to pick "Resume" shouldn't jump on the way back in.
		if (!next) for (const r of world.racers) r.body.wasUp = true
	}
	const onKey = (event: KeyboardEvent) => {
		if (event.key === 'Escape' || event.key === 'p' || event.key === 'P')
			pause(!paused())
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))
	props.pauseWith?.(pause)
	// Switching away from the game pauses it, so nobody's scooped meanwhile.
	const onBlur = () => !world.order() && pause(true)
	window.addEventListener('blur', onBlur)
	onCleanup(() => window.removeEventListener('blur', onBlur))

	return (
		<Stage>
			<RaceCanvas
				world={world}
				scene={scene}
				overlay={
					<>
						<RoundHud
							world={world}
							number={props.number}
							of={props.of}
							solo={!!props.solo}
							onPause={() => pause(true)}
							canPause={!start.holding() && !world.order()}
							paused={paused()}
							corner={props.corner}
							reactions={props.reactions}
						/>
						<RaceStartOverlay
							start={start}
							title={props.course.name}
							kicker={
								props.solo
									? 'Minigame'
									: `Round ${props.number}${props.of ? ` of ${props.of}` : ''}${props.minigame ? ' · Minigame' : ''}`
							}
							prompt={
								props.starter
									? startPrompt(props.starter)
									: 'Press Enter to start'
							}
						>
							<Show when={props.minigame}>
								{(minigame) => (
									<div style={styles.howTo}>
										{/* The goal at a glance, how it's won in yellow; then
										    the rest of how it's played, smaller. */}
										<Goals goals={minigame().goals} size={20} />
										<Show when={SHOW_START_BLURB}>
											<div style={styles.blurb}>
												<For each={sentences(minigame().blurb)}>
													{(sentence) => <div>{sentence}</div>}
												</For>
											</div>
										</Show>
									</div>
								)}
							</Show>
						</RaceStartOverlay>
						<Show when={paused()}>
							<PauseMenu
								groups={[
									[
										{ label: 'Resume', choose: () => pause(false) },
										...(props.solo?.restart
											? [{ label: 'Restart', choose: props.solo.restart }]
											: []),
									],
									[
										...SOUND_ITEMS,
										...(props.minigame?.voiced ? [VOICE_ITEM] : []),
										{
											label: 'Markers',
											value: () => (showsArrows(world) ? 'Arrows' : 'Labels'),
											choose: () =>
												setPlayerMarks(
													showsArrows(world) ? 'labels' : 'arrows',
												),
										},
									],
									props.solo?.menu ?? [
										{ label: 'Back to the lobby', choose: props.onLobby },
										{ label: 'End the Room', choose: props.onEnd },
									],
								]}
							/>
							{/* How to join, still, over the pause menu. */}
							<Show when={props.corner}>
								<div style={styles.pausedCorner}>{props.corner}</div>
							</Show>
						</Show>
						{props.solo?.over}
					</>
				}
			/>
		</Stage>
	)
}

/** A minigame's blurb, a sentence each: "Grabbed?" and "Most fika wins!" too. */
const sentences = (blurb: string) =>
	(blurb.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [blurb])
		.map((sentence) => sentence.trim())
		.filter(Boolean)

/**
 * Everyone's name over their head, in their colour, and what's popping up.
 * On a phone, with no pause button, and its words `textScale` times bigger.
 */
export function RoundHud(props: {
	world: ReturnType<typeof createWorld>
	number: number
	of?: number
	onPause?: () => void
	/** Whether its pause button's any use now: not on the start card, nor once it's decided. */
	canPause?: boolean
	textScale?: number
	/** In the top left corner, the words beside it. */
	corner?: JSX.Element
	/** Reactions on their way up the screen, from whoever's watching. */
	reactions?: ShownReaction[]
	/** Played on your own: no Round number, just what it is. */
	solo?: boolean
	/** Paused, its menu up: the name tags shaded as the race is behind it. */
	paused?: boolean
}) {
	const { world } = props
	const size = (px: number) => `${px * (props.textScale ?? 1)}px`
	/** How high a ride's saddle is: the camel's, the corgi's. */
	const { saddle } = rideLook(world.course)
	const tag = (racer: Racer) => {
		// Read the tick, so this keeps up: bodies aren't signals.
		world.ticks()
		// Drawn smaller (Red Light, Green Light): their tag down over them, as they are.
		const scale = racer.body.scale ?? 1
		const height = racer.runner.sprite.height * RUNNER_SCALE * scale
		// Over their hat, if it stands up over their head.
		// And over anything a minigame's put on their head: Bomb Hat's bomb.
		const rise =
			(hatRise(racer.runner, racer.body.hat, RUNNER_SCALE) +
				(world.minigame?.tagRise?.(racer) ?? 0)) *
			scale
		// Up on a camel's back, or a corgi's, or on skis: lifted as they are.
		const { body } = racer
		const lift =
			(body.mount > 0 ? saddle : 0) + (body.board > 0 ? UNDER_LIFT : 0)
		// Down in the ground, buried in Potato Rain: down with them.
		const sunk = buriedDepth(racer)
		// Back in their lane, in Red Light, Green Light.
		const shift = world.minigame?.shift?.(racer)
		return onScreen(
			world,
			body.x + (shift?.x ?? 0),
			body.feetY + (shift?.y ?? 0) - height - lift - TAG_GAP - rise + sunk,
		)
	}
	const left = () => {
		world.ticks()
		return world.racers.filter((r) => !r.out).length
	}
	/** How far the bus is behind the last of them, once it's off the screen. */
	const busBehind = () => {
		world.ticks()
		if (
			world.baby ||
			world.minigame ||
			world.phase() !== 'running' ||
			world.busX() >= world.camera()
		)
			return undefined
		const running = world.racers.filter((r) => !r.out)
		if (!running.length) return undefined
		const last = Math.min(...running.map((r) => r.body.x))
		return Math.max(0, Math.round((last - world.busX()) / PX_PER_M))
	}
	/** Tagged until they're well on their way out of the scoop. */
	const tagged = (racer: Racer) => {
		world.ticks()
		return racer.out !== 'scooped' || racer.body.spin < 40
	}
	/** How big the tags' letters are. */
	const tagSize = () => 13 * (props.textScale ?? 1)
	/**
	 * Whether names turn into markers here (see `showsArrows`). Names to
	 * begin with, kept apart, so everyone sees who's who; then, as the
	 * countdown runs out, each squashed down into an arrow in their colour,
	 * bots' too (see `TagMarker`), left where they are, over one another if
	 * need be, not lifted clear: small, pointing right down at them.
	 */
	const usesMarkers = () => showsArrows(world)
	/** Markers over everyone's heads, not names: from "Go!" on, names till then. */
	const markers = createMemo(() => {
		world.ticks()
		return usesMarkers() && world.phase() !== 'countdown'
	})
	/**
	 * How far the names have turned into markers, 0 to 1: none, then with
	 * the countdown's last moment, tick by tick, all of it on "Go!".
	 */
	const morphed = createMemo(() => {
		const now = world.ticks()
		if (!usesMarkers()) return 0
		if (markers()) return 1
		const left = COUNTDOWN_STEP_TICKS * 3 - now
		return Math.max(0, Math.min(1, 1 - left / MORPH_TICKS))
	})
	/**
	 * Which level each tag's on, by racer: lifted a level or more where it'd cover
	 * someone else's, bunched up together (see `tagLevels`). None lifted once
	 * they're markers, left to overlap (Red Light, Green Light's lanes).
	 */
	const tagLevel = createMemo((was: Map<Racer, number> = new Map()) => {
		world.ticks()
		if (usesMarkers()) return new Map<Racer, number>()
		return tagLevels(
			world.racers.filter(tagged).map((racer) => ({
				key: racer,
				...tag(racer),
				wide: tagWidth(racer.runner.name, tagSize(), !!racer.bot),
				was: was.get(racer) ?? 0,
			})),
			tagSize(),
		)
	})

	/**
	 * How far up each name is, in px, before a minigame, everyone stood
	 * still: laid out left to right, each over any in its way, a stem down
	 * to whoever it's for (see `stackTags`). None once they're arrows.
	 */
	const stacked = createMemo(() => {
		world.ticks()
		if (!usesMarkers() || markers()) return new Map<Racer, number>()
		return stackTags(
			world.racers.filter(tagged).map((racer) => ({
				key: racer,
				...tag(racer),
				wide: tagWidth(racer.runner.name, tagSize(), !!racer.bot),
			})),
			tagSize(),
		)
	})

	/**
	 * The order the tags are drawn in, each over those before: stacked up,
	 * the highest first, so a stem runs on down behind any it's over.
	 */
	const tagOrder = createMemo(
		() => {
			const lifts = stacked()
			if (!lifts.size) return world.racers
			return [...world.racers].sort(
				(a, b) => (lifts.get(b) ?? 0) - (lifts.get(a) ?? 0),
			)
		},
		{
			// The same order again: nothing to move.
			equals: (a, b) => a.length === b.length && a.every((r, i) => r === b[i]),
		},
	)

	/**
	 * How to join, in the corner, faded to `CORNER_SEEN_THROUGH` while
	 * anyone's under it, so it never hides them: by where it is on the
	 * stage, measured, against each runner's box, as the name tags are
	 * placed. Eased in and out, a little a tick. Measured occasionally, not
	 * every tick: it only moves if the window's resized.
	 */
	let hud: HTMLDivElement | undefined
	let cornerBox: HTMLDivElement | undefined
	let box: ReturnType<typeof cornerOnStage>
	let measuredAt = Number.NEGATIVE_INFINITY
	const cornerOpacity = createMemo<number>((was = 1) => {
		const now = world.ticks()
		if (!box || Math.abs(now - measuredAt) > 60) {
			box = cornerOnStage(hud, cornerBox)
			measuredAt = now
		}
		const at = box
		const under =
			!!at &&
			world.racers.some((racer) => {
				if (!tagged(racer)) return false
				const { body, runner } = racer
				const zoom = world.zoom()
				const half = (runner.sprite.width * RUNNER_SCALE) / 2
				const feet = onScreen(world, body.x, body.feetY)
				const head = onScreen(
					world,
					body.x,
					body.feetY - runner.sprite.height * RUNNER_SCALE,
				)
				return (
					feet.x + half / zoom > at.left &&
					feet.x - half / zoom < at.right &&
					feet.y > at.top &&
					head.y < at.bottom
				)
			})
		const to = under ? CORNER_SEEN_THROUGH : 1
		return Math.abs(to - was) < 0.01 ? to : was + (to - was) * CORNER_FADE
	})

	/** "Round 2 of 5", or "Round 7" in a Backyard Ultra. */
	const roundWords = () =>
		`Round ${props.number}${props.of ? ` of ${props.of}` : ''}`

	/** A minigame's clock, stopped where it was once it's decided. */
	let stoppedAt: number | undefined
	const timeLeft = (minigame: MinigameRun) => {
		const left = minigame.ticksLeft()
		if (!world.order()) {
			stoppedAt = undefined
			return left
		}
		stoppedAt ??= left
		return stoppedAt
	}

	return (
		<div ref={hud} style={styles.hud}>
			<div style={styles.topLeft}>
				<Show when={props.corner}>
					<div
						ref={cornerBox}
						style={{ ...styles.corner, opacity: cornerOpacity() }}
					>
						{props.corner}
					</div>
				</Show>
				{/* A race's: a minigame has its name on its leaderboard instead. */}
				<Show when={!world.minigame}>
					<div>
						<div style={{ 'font-size': size(18), opacity: 0.8 }}>
							<Show when={!props.solo} fallback={world.course.name}>
								{roundWords()} · {world.course.name}
							</Show>
						</div>
						<div style={{ 'font-size': size(28), 'margin-top': '4px' }}>
							{left()} of {world.racers.length} running
						</div>
						{/* How far round: a head each along a bar to the finish, from
						    the course's loading, before they're off. */}
						<Show
							when={
								world.phase() === 'countdown' || world.phase() === 'running'
							}
						>
							<CourseProgress world={world} scale={props.textScale} />
						</Show>
					</div>
				</Show>
			</div>
			{/* A minigame's clock, big at the top in the middle, readable over anything.
			    Not on your own once it's over: the result card has the time. */}
			<Show when={!(props.solo && roundOver(world)) && world.minigame}>
				{(minigame) => (
					<div style={{ ...styles.clock, 'font-size': size(48) }}>
						{clock(timeLeft(minigame()))}
					</div>
				)}
			</Show>
			{/* A minigame's leaderboard, top right, under any pause button. Not
			    once it's over: the screen after it has it, bigger. */}
			<Show when={!roundOver(world) && world.minigame}>
				{(minigame) => (
					<MinigameBoard
						world={world}
						minigame={minigame()}
						title={world.course.name}
						kicker={props.solo ? undefined : roundWords()}
						textScale={props.textScale}
						top={props.onPause && touchScreen() ? 80 : 14}
						youId={props.solo ? 'solo' : undefined}
					/>
				)}
			</Show>
			{/* On a touch screen: with a keyboard, it's Esc or P. */}
			<Show
				when={
					props.onPause &&
					touchScreen() &&
					props.canPause !== false &&
					!props.paused
				}
			>
				<div style={styles.topRight}>
					<button
						type="button"
						aria-label="Pause"
						style={styles.pauseButton}
						onClick={() => props.onPause?.()}
					>
						II
					</button>
				</div>
			</Show>

			<Show when={busBehind()}>
				{(metres) => (
					<div
						style={{
							...styles.busWarning,
							'font-size': size(20),
							background: metres() < 125 ? 'var(--bus-red)' : 'var(--ink)',
						}}
					>
						← bus {metres()} m
					</div>
				)}
			</Show>

			<For each={tagOrder()}>
				{(racer) => {
					/**
					 * Where it goes, `level` up over someone else's, squashed to
					 * `sx` across and `sy` up, about its arrow's tip.
					 */
					/**
					 * Shaded, paused, as the race is behind the menu: the HUD's
					 * its own layer over the race's shade, so it's done here,
					 * and as dark as half black over it would be.
					 */
					const shaded = (): JSX.CSSProperties =>
						props.paused ? { filter: 'brightness(0.5)' } : {}
					/** Where a race's tag goes. */
					const where = (): JSX.CSSProperties => ({
						left: `${tag(racer).x}px`,
						top: `${tag(racer).y}px`,
						// Its arrow's tip on the spot; or up a level, over someone else's.
						transform: `translate(-50%, calc(-100% - ${
							(tagLevel().get(racer) ?? 0) * tagLift(tagSize())
						}px))`,
					})
					/**
					 * A name becoming its marker, as the countdown runs out: its
					 * badge squashed down to the arrow's size about its tip,
					 * dropping to its runner, its letters fading first; then the
					 * arrow showing through it, there, in the same colour.
					 */
					const becoming = (): JSX.CSSProperties => ({
						left: `${tag(racer).x}px`,
						// Its stem's foot on their head.
						top: `${tag(racer).y + TAG_GAP}px`,
						transform: 'translate(-50%, -100%)',
						opacity: 1 - arrowShown(),
						transition: 'none',
					})
					/** Eased in and out, quick through the middle. */
					const eased = () => {
						const u = morphed()
						return u * u * (3 - 2 * u)
					}
					/**
					 * Its stem, down from over anyone in its way to their head;
					 * drawn back up as it becomes the arrow, whose point is on
					 * their head.
					 */
					const stem = () =>
						((stacked().get(racer) ?? 0) + TAG_GAP) * (1 - eased())
					const squash = () => {
						const arrow = markerSize(tagSize())
						const wide = tagWidth(racer.runner.name, tagSize(), !!racer.bot)
						const tall = tagPointedHeight(tagSize())
						return {
							x: 1 + (arrow.width / wide - 1) * eased(),
							y: 1 + (arrow.height / tall - 1) * eased(),
						}
					}
					/** How much of the arrow's showing through: over the last of it. */
					const arrowShown = () =>
						Math.max(
							0,
							Math.min(1, (morphed() - ARROW_FROM) / (1 - ARROW_FROM)),
						)
					/** The letters, faded out over the first half of it. */
					const letters = () => Math.max(0, 1 - morphed() * 2)
					return (
						<Show when={tagged(racer)}>
							<Show when={!usesMarkers() || morphed() < 1}>
								<NameTag
									colour={racer.colour ?? 'var(--ink)'}
									size={tagSize()}
									style={{
										...(usesMarkers() ? becoming() : where()),
										...shaded(),
									}}
									stem={usesMarkers() ? stem() : undefined}
									squash={usesMarkers() ? squash() : undefined}
								>
									<span style={{ opacity: letters() }}>
										<Show when={racer.bot}>
											<RobotIcon />
										</Show>
										{racer.runner.name}
									</span>
								</NameTag>
							</Show>
							{/* Then only an arrow in their colour, the minigame says, bots
							    too, its point on their head, never lifted. */}
							<Show when={usesMarkers() && morphed() > 0}>
								<TagMarker
									colour={racer.colour ?? 'var(--ink)'}
									size={tagSize()}
									style={{
										left: `${tag(racer).x}px`,
										top: `${tag(racer).y + TAG_GAP}px`,
										transform: 'translate(-50%, -100%)',
										opacity: arrowShown(),
										transition: 'none',
										...shaded(),
									}}
								/>
							</Show>
						</Show>
					)
				}}
			</For>

			<Show when={props.reactions?.length}>
				<ReactionsLayer
					reactions={props.reactions ?? []}
					now={world.ticks()}
					textScale={props.textScale}
				/>
			</Show>

			{/* A minigame's news, big across the screen: "Penguins!". */}
			<Show when={announcement(world)}>
				{(words) => (
					<div
						style={{
							...styles.announce,
							// Shrunk to fit between the trunks on one line: a letter is
							// about 0.65 of the font size wide, and there's 800 px.
							'font-size': size(
								Math.min(96, Math.floor(800 / (words().length * 0.65))),
							),
							color: world.minigame?.announceColour?.() ?? '#ffd23f',
							top: world.minigame?.announceTop ?? '22%',
							// Wobbling, it's that exciting.
							transform: `rotate(${Math.sin(world.ticks() / 4) * 4}deg) scale(${1 + 0.06 * Math.sin(world.ticks() / 6)})`,
						}}
					>
						{words()}
					</div>
				)}
			</Show>

			{/*
			  A minigame's "3, 2, 1, Go!", big in the middle of its arena: a
			  race has its run director at the start line saying it instead.
			*/}
			<Show when={world.minigame && countdownWord(world)}>
				{(word) => {
					/** How far through saying it, 0 to 1: each word pops in, and "Go!" fades. */
					const through = () =>
						(world.ticks() % COUNTDOWN_STEP_TICKS) / COUNTDOWN_STEP_TICKS
					return (
						<div
							style={{
								...styles.countdown,
								'font-size': size(word() === 'Go!' ? 110 : 120),
								transform: `scale(${1 + 0.5 * (1 - through()) ** 3})`,
								opacity: word() === 'Go!' ? 1 - through() : 1,
							}}
						>
							{word()}
						</div>
					)
				}}
			</Show>

			<For each={world.popups()}>
				{(popup) => {
					const at = () => onScreen(world, popup.x, popup.y)
					return (
						<div
							style={{
								...styles.popup,
								...(popup.colour ? { color: popup.colour } : {}),
								'font-size': size(22),
								// Pushed in off the edges, so a word by one is whole.
								left: `clamp(${size(70)}, ${at().x}px, calc(100% - ${size(70)}))`,
								top: `${at().y - 24 - (world.ticks() - popup.born) * POPUP_RISE}px`,
								opacity: 1 - (world.ticks() - popup.born) / POPUP_TICKS,
							}}
						>
							{popup.text}
						</div>
					)
				}}
			</For>
		</div>
	)
}

/** A minigame's news just now, if any: read with the tick, so it keeps up. */
/** Whether everyone's marked with arrows here (see `marksWithArrows`). */
function showsArrows(world: World) {
	return marksWithArrows(!!world.minigame)
}

function announcement(world: World) {
	world.ticks()
	return world.minigame?.announce?.()
}

/** How see-through how to join is, in the corner, with someone under it, and how quickly it fades, a share a tick. */
const CORNER_SEEN_THROUGH = 0.4
const CORNER_FADE = 0.15

/**
 * Markers (see `usesMarkers`): how long before "Go!" the names
 * start becoming them, by the countdown's ticks, a quarter of a second; and
 * how far through that the arrow starts showing through the squashed badge.
 */
const MORPH_TICKS = Math.round(250 / TICK_MS)
/** How far over someone's head, or hat, their tag's point is, in px. */
const TAG_GAP = 4
const ARROW_FROM = 0.6

/**
 * Where `box` is on the stage, in its own pixels, as `onScreen` gives
 * them: measured on the page, against the HUD it's in, which the stage
 * scales to fit the window.
 */
function cornerOnStage(
	hud: HTMLElement | undefined,
	box: HTMLElement | undefined,
) {
	if (!hud || !box || !hud.offsetWidth) return undefined
	const outer = hud.getBoundingClientRect()
	const inner = box.getBoundingClientRect()
	const scale = outer.width / hud.offsetWidth
	if (!scale) return undefined
	return {
		left: (inner.left - outer.left) / scale,
		right: (inner.right - outer.left) / scale,
		top: (inner.top - outer.top) / scale,
		bottom: (inner.bottom - outer.top) / scale,
	}
}

const styles = {
	hud: {
		position: 'absolute',
		inset: 0,
		// Its own layer: the name tags over their runners, but under the pause
		// menu and anything else over the race.
		isolation: 'isolate',
		'pointer-events': 'none',
		color: 'var(--ink)',
		'font-family': 'var(--font-pixel)',
		'line-height': 1,
	},
	/** The words over the sky: in the course's own ink over a dark one, and only them. */
	topLeft: {
		position: 'absolute',
		top: '16px',
		left: '20px',
		display: 'flex',
		'align-items': 'flex-start',
		gap: '14px',
		color: 'var(--hud-ink, var(--ink))',
		'text-shadow': 'var(--hud-shadow, none)',
		// Over the name tags (`z-index: 1`): how to join, its QR code, in front of anyone under it.
		'z-index': 2,
	},
	/** A minigame's clock: white, outlined in ink, so it reads over any arena. */
	clock: {
		position: 'absolute',
		top: '14px',
		left: '50%',
		transform: 'translateX(-50%)',
		color: 'white',
		'text-shadow':
			'3px 0 var(--ink), -3px 0 var(--ink), 0 3px var(--ink), 0 -3px var(--ink), 3px 3px 0 var(--ink), -3px -3px 0 var(--ink), 3px -3px 0 var(--ink), -3px 3px 0 var(--ink)',
		'font-variant-numeric': 'tabular-nums',
		'white-space': 'nowrap',
		// Over the name tags, as the leaderboard is.
		'z-index': 2,
	},
	/** How to join, over the sky: its own colours, whatever the course's. */
	corner: {
		margin: '-6px 0 0 -10px',
		color: 'white',
		'text-shadow': 'none',
		// Over the progress bar beside it: the bus hangs off its start, behind
		// the line, and would otherwise be drawn over the QR code.
		position: 'relative',
		'z-index': 1,
	},
	topRight: {
		position: 'absolute',
		top: '16px',
		right: '20px',
	},
	pauseButton: {
		'pointer-events': 'auto',
		width: '52px',
		height: '52px',
		padding: '4px 0 0',
		background: 'rgba(255, 255, 255, 0.6)',
		border: '3px solid var(--ink)',
		color: 'var(--ink)',
		'font-size': '22px',
		'line-height': 1,
	},
	busWarning: {
		position: 'absolute',
		left: '12px',
		top: '230px',
		color: 'white',
		padding: '6px 10px',
		'font-size': '20px',
	},
	/** A minigame's news, big across the upper middle of the screen. */
	announce: {
		position: 'absolute',
		left: 0,
		right: 0,
		top: '22%',
		'text-align': 'center',
		'white-space': 'nowrap',
		color: '#ffd23f',
		'text-shadow':
			'5px 0 var(--ink), -5px 0 var(--ink), 0 5px var(--ink), 0 -5px var(--ink), 6px 8px 0 rgba(15, 31, 41, 0.45)',
		'pointer-events': 'none',
		animation: 'panel-in 0.4s cubic-bezier(0.2, 1.4, 0.4, 1) both',
		// Over the name tags and their arrows (`z-index: 1`).
		'z-index': 2,
	},
	/** A minigame's countdown, big in the middle of the screen. */
	countdown: {
		position: 'absolute',
		inset: 0,
		display: 'grid',
		'place-items': 'center',
		color: '#ffd23f',
		'text-shadow':
			'5px 0 var(--ink), -5px 0 var(--ink), 0 5px var(--ink), 0 -5px var(--ink), 6px 8px 0 rgba(15, 31, 41, 0.45)',
		'pointer-events': 'none', // Over the name tags and their arrows, as the news is.
		'z-index': 2,
	},
	/** How to join, over the pause menu, where it is in the HUD (see `RoundHud`'s `corner`). */
	pausedCorner: {
		position: 'absolute',
		top: '10px',
		left: '10px',
		'z-index': 3,
	},
	/** A minigame's goals, and under them, the rest of how it's played. */
	howTo: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		gap: '14px',
		'max-width': '480px',
	},
	blurb: {
		display: 'flex',
		'flex-direction': 'column',
		gap: '4px',
		'font-size': '14px',
		'text-align': 'center',
		'line-height': 1.3,
		opacity: 0.7,
	},
	popup: {
		position: 'absolute',
		transform: 'translateX(-50%)',
		color: 'white',
		'font-size': '22px',
		'text-shadow':
			'2px 0 var(--ink), -2px 0 var(--ink), 0 2px var(--ink), 0 -2px var(--ink)',
		'white-space': 'nowrap',
	},
} satisfies Record<string, JSX.CSSProperties>
