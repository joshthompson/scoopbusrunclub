import {
	WRECK,
	WRECK_DECK,
	WRECK_DECK_FROM,
	WRECK_DECK_TO,
	WRECK_HATCH,
	WRECK_WATERLINE,
} from '../courses/kit/cliffWreck'
import type { Course } from '../courses/types'
import { bonusRunner } from '../runners/bonus'
import { collect } from '../saved/collected'
import { unlockRunner } from '../saved/unlocked'
import { play } from '../sfx'
import type { Body, Racer, World } from './world'

/**
 * A shipwreck out at sea (see `Course['wreck']`), The Cliff's: glide down
 * low enough over it and you're down on its deck, your glider smashed on
 * its rail and down into the sea; and its pirate, Fish Beard, up out of
 * his hatch, a glider of his own over his head. He grabs you, and throws
 * you back up into the air on it, on your way. Once each. And the first
 * time, he's yours to run as.
 */

/** How big the wreck's drawn: twice its picture, in 4 px cells, as big things far out are. */
export const WRECK_SCALE = 2

/** How far over its deck a glider's rider's feet can be, gliding over it, to be caught. */
const CATCH = 40
/** How long he holds on to them, on the deck, before he throws them. */
const HELD_TICKS = 50
/** How hard he throws them, up, and on. */
const THROWN_UP = 13
const THROWN_ON = 7
/** How high over the deck, after, he's still up, seeing them off. */
const SEEN_OFF = 220
/** Where they stand on the deck, held, from his hatch: just in front of him. */
const HELD_AT = -40

/** Where the wreck is, as drawn: its left, top, size, and its deck's ends and height, in the world. */
export function wreckAt(course: Pick<Course, 'wreck' | 'sea'>) {
	const wreck = course.wreck
	const sea = course.sea
	if (!wreck || !sea) return undefined
	const width = WRECK.width * WRECK_SCALE
	const height = WRECK.height * WRECK_SCALE
	const left = wreck.x - width / 2
	const top = sea.level - WRECK_WATERLINE * WRECK_SCALE
	return {
		left,
		top,
		width,
		height,
		deck: top + WRECK_DECK * WRECK_SCALE,
		from: left + WRECK_DECK_FROM * WRECK_SCALE,
		to: left + WRECK_DECK_TO * WRECK_SCALE,
		hatch: left + WRECK_HATCH.x * WRECK_SCALE,
	}
}

/**
 * Gliding over the wreck this tick, low enough over its deck: down on it,
 * stood up, their glider smashed and gone into the sea. Whether they are.
 */
export function landOnWreck(world: World, racer: Racer) {
	const at = wreckAt(world.course)
	const b = racer.body
	if (!at || !b.gliding || b.wreck !== undefined) return false
	if (b.x < at.from || b.x > at.to || b.feetY < at.deck - CATCH) return false
	b.wreck = HELD_TICKS
	b.gliding = false
	b.grounded = true
	b.feetY = at.deck
	b.floor = at.deck
	b.vx = 0
	b.vy = 0
	// Their glider, smashed on the rail, tumbling into the sea.
	const glider = world.corgis.find((c) => c.rider === racer.id)
	if (glider) {
		glider.state = 'scooped'
		glider.rider = undefined
		glider.vx = 1
		glider.vy = -3
		glider.spin = 0
	}
	play('stomp')
	world.popup('Arrr!', at.hatch, at.deck - 120)
	return true
}

/**
 * Held on the wreck's deck, a tick: in front of him, till he throws them,
 * up and on, back into the air on his glider. The first time, he's theirs.
 */
export function heldOnWreck(world: World, racer: Racer) {
	const at = wreckAt(world.course)
	const b = racer.body
	if (!at || b.wreck === undefined || b.wreck <= 0) return false
	b.wreck--
	b.x += (at.hatch + HELD_AT - b.x) * 0.3
	b.feetY = at.deck
	b.floor = b.feetY
	b.grounded = true
	b.facing = 1
	b.vx = 0
	b.vy = 0
	if (b.wreck > 0) return true
	// Thrown, on his glider, his pirate one: the one they came on's in the sea.
	b.gliding = true
	b.grounded = false
	b.vy = -THROWN_UP
	b.vx = THROWN_ON
	const glider =
		world.corgis.find((c) => c.state === 'scooped' && c.rider === undefined) ??
		world.corgis.find((c) => c.state !== 'ridden')
	if (glider) {
		glider.state = 'ridden'
		glider.rider = racer.id
		glider.rare = true
		glider.spin = 0
		glider.vx = 0
		glider.vy = 0
		glider.x = b.x
		glider.feetY = b.feetY
	}
	if (!world.preview) collect('ride:pirateGlider')
	play('whoosh')
	world.popup('Yo ho ho!', b.x, b.feetY - 110)
	const runner = world.course.wreck && bonusRunner(world.course.wreck.runner)
	if (runner && !world.preview && unlockRunner(runner.id)) {
		b.unlocked = runner.id
		play('cheer')
		world.popup(`${runner.name} unlocked!`, b.x, b.feetY - 140)
	}
	return true
}

/**
 * What Fish Beard's doing: up on his deck, his glider held up over his
 * head, the moment anyone's down on it (by where they are, so a Remote
 * Player's screen sees it too); seeing off whoever he's just thrown, still
 * low over it; or down in his hatch.
 */
export function wreckPirate(
	world: Pick<World, 'course' | 'racers'>,
): 'hiding' | 'grabbing' | 'throwing' {
	const at = wreckAt(world.course)
	if (!at) return 'hiding'
	const over = (b: Body) => b.x > at.from - 40 && b.x < at.to + 200
	if (
		world.racers.some(
			(r) =>
				(r.body.wreck ?? 0) > 0 ||
				(over(r.body) && Math.abs(r.body.feetY - at.deck) < 3),
		)
	)
		return 'grabbing'
	if (
		world.racers.some(
			(r) =>
				r.body.wreck === 0 && over(r.body) && r.body.feetY > at.deck - SEEN_OFF,
		)
	)
		return 'throwing'
	return 'hiding'
}
