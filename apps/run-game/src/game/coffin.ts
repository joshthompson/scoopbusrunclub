import {
	COFFIN_HEIGHT,
	COFFIN_SEAT,
	COFFIN_WIDTH,
} from '../courses/kit/halloweenCrypt'
import type { Course } from '../courses/types'
import { collect } from '../saved/collected'
import { play } from '../sfx'
import { PICKUP_WORD } from './collectables'
import { CORGI_POINTS, GRAVITY, HITBOX_HALF_WIDTH } from './constants'
import { scored } from './step'
import type { Body, Racer, World } from './world'

/**
 * A Secret's coffin (see `SecretCoffin`), Halloween Town's: lying open on
 * the brow of a hill, for anyone to jump into. In it, sat up, they're off
 * down the hill in it, sliding faster and faster, as many as landed in it
 * before it went; and at the bottom it sinks into the ground with them in
 * it, down into the vampire's crypt under the course (see `secret.ts`).
 * Only the one: once it's gone, the crypt's only got by another day.
 */

/**
 * - `waiting`: on the brow of its hill, open, for someone to jump into
 * - `sliding`: down the hill, someone in it
 * - `sinking`: at the bottom, going down into the ground with them in it
 * - `sunk`: gone, and whoever was in it down in the crypt
 */
export type CoffinState = 'waiting' | 'sliding' | 'sinking' | 'sunk'

export interface Coffin {
	/** Its middle, and the ground under it. */
	x: number
	y: number
	vx: number
	state: CoffinState
	/** Who's in it, by their racers' ids. */
	riders: string[]
	/** How far down into the ground it's gone, sinking. */
	sunk: number
	/** Degrees it's turned, as a picture's turned, lying along the hill. */
	tilt: number
	/** How many ticks it's been going, in, before it tips over the brow. */
	since: number
}

/** How long it waits, once someone's in it, before it tips over the brow: time for anyone else to jump in. */
const TIPS_AFTER = 24
/** How hard the hill pulls it down, and how fast it can go. */
const PULL = 0.9
const COFFIN_SPEED = 13
/** Its first shove over the brow. */
const SHOVE = 1.5
/** How quickly it stops at the bottom, and sinks. */
const STOP = 0.82
const SINK_SPEED = 1.2
/** Where in it everyone sits, along from its middle, by when they got in. */
const SEATS = [8, -14, 26, -28]

/** A course's coffin, waiting on the brow of its hill, if its Secret has one. */
export function createCoffin(course: Pick<Course, 'secret' | 'terrain'>) {
	const coffin = course.secret?.coffin
	if (!coffin) return undefined
	const made: Coffin = {
		x: coffin.at,
		y: course.terrain.groundY(coffin.at),
		vx: 0,
		state: 'waiting',
		riders: [],
		sunk: 0,
		tilt: 0,
		since: 0,
	}
	return made
}

/** Whether `b`'s just come down into the coffin, from over it, this tick. */
function landsIn(coffin: Coffin, b: Body, fromY: number) {
	const top = coffin.y - COFFIN_HEIGHT + 4
	return (
		(coffin.state === 'waiting' ||
			(coffin.state === 'sliding' && coffin.since < TIPS_AFTER * 2)) &&
		b.vy >= 0 &&
		!b.grounded &&
		Math.abs(b.x - coffin.x) < COFFIN_WIDTH / 2 + HITBOX_HALF_WIDTH &&
		fromY <= top + 6 &&
		b.feetY >= top
	)
}

/**
 * Jumped into the coffin this tick, from `fromY`: sat up in it, one of
 * whoever's off down the hill in it. Whether they have.
 */
export function intoCoffin(world: World, racer: Racer, fromY: number) {
	const coffin = world.coffin
	const b = racer.body
	if (!coffin || b.coffin || b.secret || !landsIn(coffin, b, fromY))
		return false
	if (coffin.state === 'waiting') coffin.state = 'sliding'
	coffin.riders.push(racer.id)
	b.coffin = true
	b.stumble = 0
	b.combo = 0
	collect('ride:coffin')
	world.addBonus('corgis', CORGI_POINTS)
	world.popup(
		scored(world, PICKUP_WORD['ride:coffin'], `+${CORGI_POINTS}`),
		coffin.x,
		coffin.y - COFFIN_HEIGHT - 80,
	)
	play('groan')
	seat(b, coffin, coffin.riders.length - 1)
	return true
}

/** Whoever's in it, sat up in their place in it, where it is, going as it goes. */
function seat(b: Body, coffin: Coffin, n: number) {
	b.x = coffin.x + SEATS[n % SEATS.length]
	b.feetY = coffin.y - COFFIN_SEAT + coffin.sunk
	b.vx = coffin.vx
	b.vy = 0
	b.grounded = true
	b.jumping = false
	b.on = undefined
	b.bed = undefined
	b.ducking = true
	b.facing = 1
	b.floor = b.feetY
}

/**
 * The coffin, a tick: anyone out of the race let go of; tipped over the
 * brow, sliding on down the hill, faster and faster; stopped at the
 * bottom, sinking into the ground; and gone, everyone in it let go of,
 * down in the crypt under it.
 */
export function stepCoffin(world: World) {
	const coffin = world.coffin
	const secret = world.course.secret
	const at = secret?.coffin
	if (!coffin || !secret || !at) return
	if (coffin.state === 'waiting' || coffin.state === 'sunk') return
	coffin.riders = coffin.riders.filter((id) => {
		const rider = world.racers.find((r) => r.id === id)
		if (rider && !rider.out && rider.body.coffin) return true
		if (rider) letGo(rider.body)
		return false
	})
	const { groundY } = world.terrain
	if (coffin.state === 'sliding') {
		coffin.since++
		if (coffin.since >= TIPS_AFTER) {
			const slope = world.terrain.slope(coffin.x)
			coffin.vx = Math.min(
				COFFIN_SPEED,
				Math.max(SHOVE, coffin.vx + Math.max(0, slope) * PULL),
			)
			coffin.x += coffin.vx
		}
		coffin.y = groundY(coffin.x)
		const rise = groundY(coffin.x + 20) - groundY(coffin.x - 20)
		coffin.tilt = (Math.atan2(rise, 40) * 180) / Math.PI
		if (coffin.x >= at.sink) {
			coffin.state = 'sinking'
			play('groan')
			world.popup('Down you go!', coffin.x, coffin.y - 110)
		}
	} else if (coffin.state === 'sinking') {
		coffin.vx *= STOP
		coffin.x += coffin.vx
		coffin.y = groundY(coffin.x)
		coffin.tilt *= 0.8
		coffin.sunk += SINK_SPEED
		if (coffin.sunk >= COFFIN_HEIGHT + 60) {
			// Gone: everyone in it, down into the crypt under it.
			for (const id of coffin.riders) {
				const b = world.racers.find((r) => r.id === id)?.body
				if (b) intoCrypt(world, b)
			}
			coffin.riders = []
			coffin.state = 'sunk'
			return
		}
	}
	coffin.riders.forEach((id, n) => {
		const b = world.racers.find((r) => r.id === id)?.body
		if (b) seat(b, coffin, n)
	})
}

/** Out of the coffin, as it was: no longer in it, nor in the ground. */
function letGo(b: Body) {
	b.coffin = false
	b.ducking = false
}

/** Let go of, down in the ground under the coffin: in the crypt, falling to its floor. */
function intoCrypt(world: World, b: Body) {
	const secret = world.course.secret
	if (!secret) return
	letGo(b)
	b.secret = 'in'
	b.grounded = false
	b.jumping = false
	b.vy = GRAVITY
	b.vx = 0
	b.x = Math.max(
		secret.gap.from + HITBOX_HALF_WIDTH,
		Math.min(secret.gap.to - HITBOX_HALF_WIDTH, b.x),
	)
}

/** In the coffin: nothing to do but hold on, sat up in it. Where they are is `stepCoffin`'s. */
export function rideCoffin(world: World, racer: Racer) {
	const coffin = world.coffin
	const b = racer.body
	if (!coffin || !coffin.riders.includes(racer.id)) letGo(b)
}

/**
 * How far down into the ground someone's gone, sinking in the coffin, by
 * where they are and where it is: so a Remote Player's screen draws it
 * too. Only what's above the ground shows.
 */
export function sunkIn(world: Pick<World, 'coffin' | 'terrain'>, b: Body) {
	const coffin = world.coffin
	if (!coffin || coffin.state !== 'sinking') return 0
	if (Math.abs(b.x - coffin.x) > COFFIN_WIDTH) return 0
	return Math.max(0, b.feetY - (world.terrain.groundY(b.x) - COFFIN_SEAT))
}
