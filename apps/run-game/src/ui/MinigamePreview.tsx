import { createSignal } from 'scoopjs'
import { Show } from 'solid-js'
import { RaceCanvas, createRaceScene } from '../draw/RaceView'
import { GROUND_Y, VIEW_HEIGHT, VIEW_WIDTH } from '../game/constants'
import { onScreen, roundOver, stepWorld } from '../game/step'
import { type World, createWorld } from '../game/world'
import { type Minigame, botsFor } from '../minigames'
import { inRandomOrder } from '../minigames/arena'
import { IDLE } from '../minigames/types'
import { COLOURS } from '../multiplayer/room'
import { CLUB } from '../runners/playable'
import { hush } from '../sfx'

/** How long into a game it's shown from, after "Go!": long enough that it's under way. */
const LEAD_IN = 150
/** How long it's watched once it's decided, the winner dancing, before another. */
const WATCHED_AFTER = 120
/**
 * How many play it: always four, whatever Single Player's set to, so the
 * preview doesn't change as the count does; fewer or more only where the
 * minigame needs it (see `botsFor`).
 */
const PREVIEW_PLAYERS = 4

/**
 * A minigame, seen through a little window onto it: the whole of its
 * arena, still, as it's played, and played by bots, a game of it as you'd
 * play it, the minigame's own goings-on and all (the iceberg, the
 * potatoes, the rope), silently. Scaled to fill the window, cut to fit
 * round where everyone's stood. Over, another game, with others.
 */
export function MinigamePreview(props: {
	minigame: Minigame
	width: number
	height: number
}) {
	const [game, setGame] = createSignal(0)
	return (
		<div
			style={{
				position: 'relative',
				width: `${props.width}px`,
				height: `${props.height}px`,
				overflow: 'hidden',
			}}
		>
			<Show when={game() + 1} keyed>
				{(_game) => (
					<Played
						minigame={props.minigame}
						width={props.width}
						height={props.height}
						onOver={() => setGame((n) => n + 1)}
					/>
				)}
			</Show>
		</div>
	)
}

/** One game of it, by bots, from a little way in, till it's over. */
function Played(props: {
	minigame: Minigame
	width: number
	height: number
	onOver: () => void
}) {
	const { minigame } = props
	/** Four of the club, at random, as if you and three bots. */
	const players = inRandomOrder(CLUB).slice(
		0,
		botsFor(minigame, PREVIEW_PLAYERS - 1) + 1,
	)
	const world: World = createWorld(
		minigame.course,
		players.map((runner, i) => ({
			id: `preview-${i}`,
			runner,
			controls: () => {
				const racer = world.racers[i]
				return racer && world.minigame ? world.minigame.bot(racer) : IDLE
			},
			colour: COLOURS[i],
			number: i + 1,
		})),
		{ round: true, minigame, preview: true },
	)
	// Counted in and under way, already: shown from there.
	hush(() => {
		for (let i = 0; world.phase() !== 'running' && i < 1000; i++)
			stepWorld(world)
		for (let i = 0; i < LEAD_IN; i++) stepWorld(world)
	})
	const scene = createRaceScene(world, (w) => hush(() => stepWorld(w)))
	let overFor = 0
	scene.tickers.add(() => {
		if (!roundOver(world) && !world.order()) return
		overFor++
		if (overFor === WATCHED_AFTER) props.onOver()
	})
	// Where everyone's stood, on the screen, by the middle of them: the floor,
	// down at the bottom on a plain arena, a bridge high up over Jump Rope's.
	const stood = world.racers
		.map((racer) => {
			const shift = world.minigame?.shift?.(racer)
			return onScreen(world, racer.body.x, racer.body.floor + (shift?.y ?? 0)).y
		})
		.sort((a, b) => a - b)
	const floor = stood[Math.floor(stood.length / 2)] ?? GROUND_Y
	// Filling the window: as wide as it, or as tall, whichever's more, and in
	// the middle across. Cut to fit round where everyone's stood: as far
	// over the window's bottom as a plain arena's floor is over the
	// screen's, the sky cut off the top; no further than the screen goes.
	const scale = () =>
		Math.max(props.width / VIEW_WIDTH, props.height / VIEW_HEIGHT)
	const top = () => {
		const seen = props.height / scale()
		const from = floor + (VIEW_HEIGHT - GROUND_Y) - seen
		return -Math.max(0, Math.min(VIEW_HEIGHT - seen, from)) * scale()
	}
	return (
		<div
			style={{
				position: 'absolute',
				left: `${(props.width - VIEW_WIDTH * scale()) / 2}px`,
				top: `${top()}px`,
				width: `${VIEW_WIDTH}px`,
				height: `${VIEW_HEIGHT}px`,
				overflow: 'hidden',
				transform: `scale(${scale()})`,
				'transform-origin': '0 0',
			}}
		>
			<RaceCanvas world={world} scene={scene} />
		</div>
	)
}
