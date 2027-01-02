import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { RaceCanvas, createRaceScene } from '../draw/RaceView'
import { VIEW_HEIGHT, VIEW_WIDTH } from '../game/constants'
import { danceAndSit } from '../game/decided'
import { hatCode, hatFromCode } from '../game/hats'
import { applyBeastFrame } from '../game/manBearPig'
import { waitingLifts } from '../game/platforms'
import { stepSharks } from '../game/sharks'
import { applySpaceFrame } from '../game/space'
import {
	type FloatBack,
	type Flyer,
	type Out,
	type Pacer,
	TRICK_KINDS,
	type TrickKind,
	type World,
	createWorld,
	scoopObstacle,
} from '../game/world'
import { NOTHING_HELD } from '../input'
import { minigameById } from '../minigames'
import { bonusRunner } from '../runners/bonus'
import { guests } from '../runners/guests'
import { DEFAULT_AVATAR } from '../runners/looks'
import {
	MEMBERS,
	type Playable,
	customPlayable,
	lookSprite,
} from '../runners/playable'
import { SKELETON_SPRITE } from '../runners/skeleton'
import { play } from '../sfx'
import { RoundHud } from './Round'
import { PLAYS } from './plays'
import {
	HAT_FLAG,
	PLAYBACK_BEHIND_TICKS,
	type PacerIntro,
	RACER_FLAGS,
	type RaceFrame,
	type RaceStart,
	type RacerIntro,
	type ShownReaction,
	fromSkiState,
} from './protocol'
import {
	CAPTAIN_STATES,
	CART_STATES,
	COFFIN_STATES,
	CORGI_STATES,
	FLYER_STATES,
	FURBY_STATES,
	LIFEBOAT_STATES,
} from './stream'

/**
 * A Remote Player's view of the race: the Host's, drawn from the frames it
 * sends (see `createRaceStream`). Nothing's worked out here: it's played
 * back a little behind the newest frame, smoothly in between them.
 */

/**
 * Someone floating back in a Baby Mode bubble, here: only that they are,
 * for drawing it. Where they are comes in every frame.
 */
const FLOATING: FloatBack = {
	from: { x: 0, y: 0 },
	to: { x: 0, y: 0 },
	at: 0,
	ticks: 0,
	glide: false,
}

/** Frames arrive here as they come, for the Mirror to play back. */
export interface Feed {
	frames: RaceFrame[]
}

/** How far behind the newest frame it plays (see `PLAYBACK_BEHIND_TICKS`). */
const BEHIND_TICKS = PLAYBACK_BEHIND_TICKS
/** Further out than this and it jumps straight there, rather than catching up. */
const JUMP_TICKS = 40
/** How quickly it catches up, or drops back, a share a tick. */
const CATCH_UP = 0.05

function playableFor(intro: RacerIntro): Playable {
	const runner = runnerFor(intro)
	return intro.name ? { ...runner, name: intro.name } : runner
}

function runnerFor(intro: RacerIntro): Playable {
	if (intro.custom)
		return { ...customPlayable(intro.custom), id: intro.character }
	return (
		MEMBERS.find((m) => m.id === intro.character) ??
		// A bonus runner, unlocked on whoever's phone, if not this one.
		bonusRunner(intro.character) ??
		// Nobody it knows: anyone at all, rather than nothing.
		MEMBERS[0]
	)
}

function pacerFrom(intro: PacerIntro): Pacer {
	const known =
		MEMBERS.find((m) => m.member === intro.member) ??
		guests().find((g) => g.id === intro.guest)
	return {
		id: intro.id,
		name: intro.name,
		skeleton: intro.skeleton,
		// A member's own, unless they've a look on: a race's T-shirt.
		sprite: intro.skeleton
			? SKELETON_SPRITE
			: intro.look
				? lookSprite(intro.look)
				: (known?.sprite ?? lookSprite(DEFAULT_AVATAR)),
		x: -10_000,
		feetY: 0,
		vx: 0,
		vy: 0,
		grounded: true,
		pace: 0,
		dazed: 0,
		scooped: false,
		spin: 0,
	}
}

const OUTS: (Out | undefined)[] = [undefined, 'scooped', 'finished', 'fallen']

/** Round `start`, drawn from `feed`, as big as fits in `width` × `height`. */
export default function Mirror(props: {
	start: RaceStart
	feed: Feed
	width: number
	height: number
	/** How much bigger its words are than the Host's: on a phone, bigger the smaller it is. */
	textScale?: number
}) {
	const { start, feed } = props
	const course = (PLAYS.find((p) => p.course.id === start.course) ?? PLAYS[0])
		.course
	const world = createWorld(
		course,
		start.racers.map((intro) => ({
			id: intro.id,
			runner: playableFor(intro),
			controls: () => NOTHING_HELD,
			colour: intro.colour,
			number: intro.number,
			bot: intro.bot,
			team: intro.team,
		})),
		{
			round: true,
			baby: start.baby,
			minigame: minigameById(start.minigame),
		},
	)
	/** Reactions on their way up the screen, as the Host last sent them. */
	const [reactions, setReactions] = createSignal<ShownReaction[]>([])
	// Not this phone's own pack: the Host's.
	const intros = new Map(start.pack.map((p) => [p.id, p]))
	const pacers = new Map<number, Pacer>()
	world.pack.length = 0

	let playhead: number | undefined
	/** Sounds are played once each, as the playhead passes their frame. */
	let heardUpTo = Number.NEGATIVE_INFINITY

	function playBack(world: World) {
		const { frames } = feed
		const latest = frames[frames.length - 1]
		if (!latest) return
		const target = latest.ticks - BEHIND_TICKS
		const jumped =
			playhead === undefined || Math.abs(target - playhead) > JUMP_TICKS
		playhead = Math.min(
			jumped || playhead === undefined
				? target
				: playhead + 1 + (target - playhead) * CATCH_UP,
			latest.ticks,
		)

		// The newest frame it's passed, and the next.
		let at = 0
		while (at + 1 < frames.length && frames[at + 1].ticks <= playhead) at++
		// Jumped on past frames it never showed: not their sounds, all at once.
		if (jumped && at > 0) heardUpTo = Math.max(heardUpTo, frames[at - 1].ticks)
		for (const frame of frames.slice(0, at + 1)) {
			for (const p of frame.joined) intros.set(p.id, p)
			if (frame.ticks > heardUpTo) {
				for (const sound of frame.sounds) play(sound)
				heardUpTo = frame.ticks
			}
		}
		frames.splice(0, at)
		const a = frames[0]
		const b = frames[1] ?? a
		const share =
			b.ticks > a.ticks
				? Math.max(0, Math.min(1, (playhead - a.ticks) / (b.ticks - a.ticks)))
				: 0
		apply(world, a, b, share)
	}

	function apply(world: World, a: RaceFrame, b: RaceFrame, share: number) {
		const mix = (from: number, to: number) => from + (to - from) * share

		world.setTicks(Math.round(mix(a.ticks, b.ticks)))
		// Sharks, swimming after whoever's nearest, stepped here as there.
		stepSharks(world)
		world.setRaceTicks(a.raceTicks)
		if (world.phase() !== a.phase) world.setPhase(a.phase)
		world.setCamera(mix(a.camera, b.camera))
		world.setCameraY(mix(a.cameraY, b.cameraY))
		world.setZoom(mix(a.zoom, b.zoom))
		// A Portal at work: who's in it, and how far it's got.
		if (a.portal) {
			const [index, firstAt, zappedAt, busGap, held] = a.portal
			world.portal = {
				index,
				firstAt,
				zappedAt: zappedAt < 0 ? undefined : zappedAt,
				busGap,
				held: new Map(
					held.flatMap(([i, at, slot]) => {
						const racer = world.racers[i]
						return racer
							? [[racer.id, { at, vx: 0, over: 0, slot }] as const]
							: []
					}),
				),
			}
		} else world.portal = undefined
		// A minigame's own goings-on: Fruit Kebab's fruit, and what's skewered.
		if (a.minigame) world.minigame?.apply(a.minigame, b.minigame, share)
		world.trippedAt = a.trippedAt
		world.harvesterAt = a.harvesterAt
		// Huddinge's boar, or ManBearPig, where it is.
		if (world.beast && a.beast) applyBeastFrame(world.beast, a.beast)
		// Rocket Launch's bolts, on from where they were, and its boss and cage.
		if (a.space) applySpaceFrame(world, a.space, world.ticks() - a.ticks)
		world.bus.frontX = mix(a.bus[0], b.bus[0])
		world.bus.scooping = a.bus[1]
		world.bus.reach = mix(a.bus[2], b.bus[2])
		world.setBusX(world.bus.frontX)

		world.racers.forEach((racer, i) => {
			const from = a.racers[i]
			if (!from) return
			const to = b.racers[i] ?? from
			const body = racer.body
			body.x = mix(from[0], to[0])
			body.feetY = mix(from[1], to[1])
			body.vx = mix(from[2], to[2])
			const flags = from[3]
			body.grounded = !!(flags & 1)
			body.ducking = !!(flags & 2)
			body.mount = flags & 4 ? 1 : 0
			body.facing = flags & 8 ? -1 : 1
			body.carried = flags & 16 ? 1 : 0
			// Which one doesn't matter here: only that it's flat.
			body.on = flags & 32 ? 0 : undefined
			body.squashed = flags & 64 ? 1 : 0
			body.gliding = !!(flags & 128)
			// Knocked off since the last frame: flying.
			// In a mine cart: which doesn't matter here, only that they are.
			body.cart = flags & 256 ? 0 : undefined
			// A ghost, killed in a haunted house.
			body.ghost = !!(flags & 512)
			// Floating back in a bubble, in Baby Mode: only that they are, to
			// draw it.
			body.bubble = flags & RACER_FLAGS.bubble ? FLOATING : undefined
			// On ice: stood, sliding, or running against it.
			body.icePose =
				flags & RACER_FLAGS.iceStand
					? 'stand'
					: flags & RACER_FLAGS.iceRun
						? 'run'
						: undefined
			// Knocked off since the last frame, or swapped: flying.
			const hat = Math.floor(flags / HAT_FLAG)
			if (body.hat && hatCode(body.hat) !== hat)
				body.lostHat = { hat: body.hat, at: world.ticks() }
			// The same hat kept, as it is: a Crab Hat's pose, put on it by
			// the minigame's frame, just before.
			if (!body.hat || hatCode(body.hat) !== hat) body.hat = hatFromCode(hat)
			body.stumble = from[4]
			body.spin = mix(from[5], to[5])
			racer.out = OUTS[from[6]]
			racer.outAt = from[7]
			// On skis: which, a trick, a grind, a wipeout.
			const ski = fromSkiState(from[8] ?? 0, TRICK_KINDS)
			body.board = ski.board
			body.grind = ski.grinding ? 0 : undefined
			body.trick = ski.trick as TrickKind | undefined
			body.wipeout = ski.wipedOut ? 1 : 0
			body.turn = mix(from[9] ?? 0, to[9] ?? from[9] ?? 0)
		})

		const next = new Map(b.pack.map((p) => [p[0], p]))
		world.pack.length = 0
		for (const from of a.pack) {
			const id = from[0]
			let pacer = pacers.get(id)
			if (!pacer) {
				const intro = intros.get(id)
				if (!intro) continue
				pacer = pacerFrom(intro)
				pacers.set(id, pacer)
			}
			const to = next.get(id) ?? from
			pacer.x = mix(from[1], to[1])
			pacer.feetY = mix(from[2], to[2])
			pacer.vx = mix(from[3], to[3])
			pacer.grounded = !!(from[4] & 1)
			pacer.scooped = !!(from[4] & 2)
			pacer.gliding = !!(from[4] & 4)
			pacer.ducking = !!(from[4] & 8)
			pacer.dazed = from[5]
			// Being shrunk, how far into it, sent in place of the spin.
			const shrinking = !!(from[4] & 16)
			pacer.shrink = shrinking ? mix(from[6], to[6]) : undefined
			pacer.spin = shrinking ? 0 : mix(from[6], to[6])
			const ski = fromSkiState(from[7] ?? 0, TRICK_KINDS)
			pacer.board = ski.board || undefined
			pacer.grind = ski.grinding ? 0 : undefined
			pacer.trick = ski.trick as TrickKind | undefined
			pacer.turn = mix(from[8] ?? 0, to[8] ?? from[8] ?? 0)
			world.pack.push(pacer)
		}

		world.furbies.forEach((furby, i) => {
			const from = a.furbies[i]
			if (!from) return
			const to = b.furbies[i] ?? from
			furby.x = mix(from[0], to[0])
			furby.feetY = mix(from[1], to[1])
			furby.facing = from[2] === -1 ? -1 : 1
			furby.state = FURBY_STATES[from[3]] ?? 'hopping'
			furby.spin = mix(from[4], to[4])
			furby.landed = from[5]
			furby.timer = from[6]
		})
		if (world.ball && a.ball) {
			const to = b.ball ?? a.ball
			world.ball.x = mix(a.ball[0], to[0])
			world.ball.y = mix(a.ball[1], to[1])
			world.ball.spin = mix(a.ball[2], to[2])
			world.ball.out =
				a.ball[3] === 1
					? 'home'
					: a.ball[3] === 2
						? 'scooped'
						: a.ball[3] === 3
							? 'hatched'
							: undefined
			world.ball.stage = a.ball[4] ?? 0
		}
		// Whoever's following anyone: a hatchling, out of its egg.
		const kind = world.ball?.egg?.follower
		if (kind)
			world.followers = (a.followers ?? []).map((from, i) => {
				const to = b.followers?.[i] ?? from
				return {
					kind,
					owner: '',
					x: mix(from[0], to[0]),
					feetY: mix(from[1], to[1]),
					facing: from[2] === -1 ? -1 : 1,
					grounded: !!(from[3] & 1),
					carried: !!(from[3] & 2),
					run: mix(from[4], to[4]),
					trail: [],
					out: from[5] === 1 ? 'home' : from[5] === 2 ? 'scooped' : undefined,
					vx: 0,
					vy: 0,
					spin: mix(from[6], to[6]),
				}
			})
		// A lift that waits, on its way, or waiting.
		waitingLifts(world).forEach((lift, i) => {
			const since = a.lifts?.[i] ?? -1
			if (lift.move) lift.move.since = since < 0 ? undefined : since
		})
		world.carts.forEach((cart, i) => {
			const from = a.carts?.[i]
			if (!from) return
			const to = b.carts?.[i] ?? from
			cart.x = mix(from[0], to[0])
			cart.feetY = mix(from[1], to[1])
			cart.state = CART_STATES[from[2]] ?? 'waiting'
			cart.spin = mix(from[3], to[3])
		})
		const boat = world.lifeboat
		if (boat && a.lifeboat) {
			const to = b.lifeboat ?? a.lifeboat
			boat.x = mix(a.lifeboat[0], to[0])
			boat.y = mix(a.lifeboat[1], to[1])
			boat.state = LIFEBOAT_STATES[a.lifeboat[2]] ?? 'waiting'
			boat.tilt = mix(a.lifeboat[3], to[3])
			const captain = boat.captain
			const [cx, cy, cState, cFacing] = a.lifeboat.slice(4)
			if (captain && cx !== undefined) {
				captain.x = mix(cx, to[4] ?? cx)
				captain.feetY = mix(cy, to[5] ?? cy)
				captain.state = CAPTAIN_STATES[cState] ?? 'panicking'
				captain.facing = cFacing < 0 ? -1 : 1
			}
		}
		const coffin = world.coffin
		if (coffin && a.coffin) {
			const to = b.coffin ?? a.coffin
			coffin.x = mix(a.coffin[0], to[0])
			coffin.y = mix(a.coffin[1], to[1])
			coffin.state = COFFIN_STATES[a.coffin[2]] ?? 'waiting'
			coffin.sunk = mix(a.coffin[3], to[3])
			coffin.tilt = mix(a.coffin[4], to[4])
		}
		world.corgis.forEach((corgi, i) => {
			const from = a.corgis[i]
			if (!from) return
			const to = b.corgis[i] ?? from
			corgi.x = mix(from[0], to[0])
			corgi.feetY = mix(from[1], to[1])
			corgi.facing = from[2] === -1 ? -1 : 1
			corgi.state = CORGI_STATES[from[3]] ?? 'waiting'
			corgi.barking = !!from[4]
			corgi.spin = mix(from[5], to[5])
			corgi.rare = !!from[6] || undefined
		})

		// The geese flying over: the same objects from frame to frame, for their sprites.
		const nextFlyers = new Map(b.flyers.map((f) => [f[0], f]))
		const flying = new Map(world.flyers.map((goose) => [goose.id, goose]))
		world.flyers.length = 0
		for (const from of a.flyers) {
			const id = from[0]
			const goose: Flyer = flying.get(id) ?? {
				id,
				x: from[1],
				feetY: from[2],
				cruise: from[2],
				altitude: 0,
				vy: 0,
				state: 'flying',
			}
			const to = nextFlyers.get(id) ?? from
			goose.x = mix(from[1], to[1])
			goose.feetY = mix(from[2], to[2])
			goose.state = FLYER_STATES[from[3]] ?? 'flying'
			world.flyers.push(goose)
		}

		for (const [
			i,
			used,
			flown,
			scoopedAt,
			scoopedVx,
			scoopedX,
		] of a.obstacles) {
			const state = world.obstacles[i]
			if (!state) continue
			state.used = !!used
			state.flown = flown >= 0 ? flown : undefined
			if (scoopedAt >= 0 && !state.scooped)
				scoopObstacle(world, state, {
					at: scoopedAt,
					vx: scoopedVx,
					x: scoopedX,
				})
		}
		for (const [i, used, cheering, cheered] of a.boosts) {
			const state = world.boosts[i]
			if (!state) continue
			state.used = !!used
			if (state.cheering() !== cheering) state.setCheering(cheering)
			state.cheered = cheered
		}
		// Cheering that's run out isn't in the frame any more.
		const cheering = new Set(a.boosts.map((o) => o[0]))
		world.boosts.forEach((state, i) => {
			if (!cheering.has(i) && state.cheering() > 0) state.setCheering(0)
		})

		const popups = world.popups()
		if (
			popups.length !== a.popups.length ||
			popups.some((p, i) => p.id !== a.popups[i].id)
		)
			world.setPopups(a.popups)

		const sent = a.reactions ?? []
		const was = reactions()
		if (sent.length !== was.length || sent.some((r, i) => r.id !== was[i].id))
			setReactions(sent)

		if (a.order && !world.order())
			world.setOrder(
				a.order.flatMap((id) => world.racers.filter((r) => r.id === id)),
			)
		// Decided: the winner dances, everyone else sits.
		danceAndSit(world)
	}

	const scene = createRaceScene(world, playBack)

	const scale = () =>
		Math.min(props.width / VIEW_WIDTH, props.height / VIEW_HEIGHT)
	return (
		<div
			style={{
				...styles.frame,
				width: `${VIEW_WIDTH * scale()}px`,
				height: `${VIEW_HEIGHT * scale()}px`,
			}}
		>
			<div style={{ ...styles.stage, transform: `scale(${scale()})` }}>
				<RaceCanvas
					world={world}
					scene={scene}
					overlay={
						<RoundHud
							world={world}
							number={start.round}
							reactions={reactions()}
							// Small on a phone: everything on it bigger.
							textScale={props.textScale ?? Math.min(2.2, 0.9 / scale())}
						/>
					}
				/>
			</div>
		</div>
	)
}

const styles = {
	frame: {
		position: 'relative',
		overflow: 'hidden',
		'flex-shrink': 0,
		'align-self': 'center',
		background: 'var(--sky-blue-top)',
	},
	stage: {
		position: 'absolute',
		left: 0,
		top: 0,
		width: `${VIEW_WIDTH}px`,
		height: `${VIEW_HEIGHT}px`,
		'transform-origin': '0 0',
	},
} satisfies Record<string, JSX.CSSProperties>
