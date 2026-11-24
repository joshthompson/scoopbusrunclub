import type { Course } from '../courses/types'
import {
	LIFEBOAT_RIDE_HEIGHT,
	LIFEBOAT_RIDE_WIDTH,
	LIFEBOAT_SEAT,
	RAMP_RISE,
	RAMP_RUN,
} from '../draw/art/lifeboat'
import { CAPTAIN } from '../runners/bonus'
import { collect } from '../saved/collected'
import { unlockRunner } from '../saved/unlocked'
import { play } from '../sfx'
import { PICKUP_WORD } from './collectables'
import { CORGI_POINTS, GRAVITY } from './constants'
import { fling } from './secret'
import { scored } from './step'
import type { Body, Racer, World } from './world'

/**
 * A Secret's lifeboat (see `SecretLifeboat`), under Scoop Cruises' engine
 * rooms: bobbing on the water under the hole blown in their floor. Drop
 * down the hole onto it and you're in it, sat down: as many as land on it
 * before it's gone, as onto a Platform. The first in's at the tiller, and
 * it only goes while they hold right: along the water, faster than anyone
 * runs, hopping the waves when they jump, up the trick ramp at the
 * Secret's `launch`, and everyone in it thrown up off it, back up into the
 * ship. Anyone down the hole after it's gone drops into the sea.
 *
 * And its captain (see `SecretLifeboat['captain']`): a rat, panicking in
 * the engine room till someone's in the lifeboat, then running for it,
 * and leaping down the hole into it. Wait for him and he's saved: he rides
 * along, and once everyone's thrown out, he sails on in it, away.
 */

/**
 * - `waiting`: bobbing under the hole, for someone to drop into it
 * - `ridden`: someone in it, going as the one at the tiller holds right
 * - `thrown`: up off the ramp, whoever was in it thrown on up out of it
 * - `adrift`: back down on the water, empty, drifting to a stop
 * - `sailing`: back down on the water, its captain at the tiller, off away
 */
export type LifeboatState =
	| 'waiting'
	| 'ridden'
	| 'thrown'
	| 'adrift'
	| 'sailing'

/**
 * The lifeboat's captain:
 * - `panicking`: on the spot in the engine room, arms flung up
 * - `running`: for the hole, someone in the lifeboat under it
 * - `leaping`: down the hole, for the lifeboat
 * - `aboard`: sat in it, saved
 * - `left`: too late, the lifeboat gone, panicking at the hole's edge
 * - `overboard`: missed it, and in the sea (a rat: he'll swim)
 */
export type CaptainState =
	| 'panicking'
	| 'running'
	| 'leaping'
	| 'aboard'
	| 'left'
	| 'overboard'

export interface ShipCaptain {
	x: number
	feetY: number
	vx: number
	vy: number
	state: CaptainState
	/** Which way he's facing: 1 right, -1 left. */
	facing: 1 | -1
}

export interface Lifeboat {
	/** The middle of it, and its waterline: where it sits in the water. */
	x: number
	y: number
	vx: number
	vy: number
	state: LifeboatState
	/** Who's in it, by their racers' ids, while it's `ridden`: the first at the tiller. */
	riders: string[]
	/** Whether the one at the tiller's holding right this tick: it only goes while they are. */
	driving: boolean
	/** Up off the water, hopping a wave, or thrown off the ramp. */
	air: boolean
	/** Degrees it's turned, as a picture's turned: less than none, nose up, up the ramp or hopping. */
	tilt: number
	/** Its captain, if it has one, in the engine room or in it. */
	captain?: ShipCaptain
}

/** How fast it goes, held, and how quickly it gets going: faster than anyone runs. */
const LIFEBOAT_SPEED = 10
const LIFEBOAT_PUSH = 0.08
/** Let go, how much of its speed it keeps each tick, slowing to a stop on the water. */
const LIFEBOAT_COAST = 0.95
/** How hard it hops, jumped: over a wave, for the fika over the water. */
const LIFEBOAT_HOP = 8.5
/** How far it bobs up and down on the water, and how quickly. */
const BOB = 1.5
const BOB_TICKS = 9
/** Thrown off the ramp, how hard the boat itself goes up, and how fast it drifts on after. */
const THROWN_UP = 9
const ADRIFT_KEEP = 0.985
/**
 * Where everyone sits in it, along from its middle, by when they got in:
 * the first at the tiller, by the outboard at its stern, then on forward.
 * Its captain's at its bow, keeping a lookout.
 */
const SEATS = [-26, 4, 28, -10, 16, -40]
const CAPTAIN_SEAT = 26
/** How far along its middle can be from under the hole's and still be landed in, dropping down it. */
const BOARD_REACH = LIFEBOAT_RIDE_WIDTH / 2

/** How far either way the captain paces, panicking, and how fast; and how fast he runs for it. */
const PANIC_PACE = 26
const PANIC_SPEED = 1.6
const CAPTAIN_RUN = 4.5
/** How far past the hole's edge he leaps from, and how hard he leaps. */
const LEAP_IN = 16
const CAPTAIN_LEAP = 5
/** How far from under the hole the lifeboat can be, for him to still leap for it. */
const CATCHABLE = 70

/** Where the lifeboat waits: on the water, under the middle of its hole. */
const waitingAt = (course: Pick<Course, 'secret'>) => {
	const lifeboat = course.secret?.lifeboat
	if (!lifeboat) return undefined
	return {
		x: Math.round((lifeboat.hole.from + lifeboat.hole.to) / 2),
		y: lifeboat.water,
	}
}

/** A course's lifeboat, waiting, if its Secret has one, and its captain, if it has one. */
export function createLifeboat(course: Pick<Course, 'secret'>) {
	const at = waitingAt(course)
	const secret = course.secret
	if (!at || !secret?.lifeboat) return undefined
	const { captain } = secret.lifeboat
	const boat: Lifeboat = {
		x: at.x,
		y: at.y,
		vx: 0,
		vy: 0,
		state: 'waiting',
		riders: [],
		driving: false,
		air: false,
		tilt: 0,
		captain:
			captain === undefined
				? undefined
				: {
						x: captain,
						feetY: secret.floor,
						vx: PANIC_SPEED,
						vy: 0,
						state: 'panicking',
						facing: 1,
					},
	}
	return boat
}

/**
 * How far over the water the trick ramp's lifted it, at `x`: straight up
 * its deck to its lip, at the Secret's `launch` (see `rampPicture`).
 */
export function rampRise(world: Pick<World, 'course'>, x: number) {
	const launch = world.course.secret?.launch
	if (launch === undefined) return 0
	const u = (x - (launch - RAMP_RUN)) / RAMP_RUN
	if (u <= 0 || u > 1) return 0
	return RAMP_RISE * u
}

/** The water's surface under the lifeboat at `x`, bobbing, or the ramp's deck. */
function surfaceAt(world: World, x: number) {
	const water = world.course.secret?.lifeboat?.water ?? 0
	const rise = rampRise(world, x)
	if (rise > 0) return water - rise
	return water + BOB * Math.sin(world.ticks() / BOB_TICKS)
}

/**
 * Whether `b` has gone over the side: down out of a Secret through the
 * hole in its floor, under it, into the sea or the lifeboat.
 */
export function overSide(world: Pick<World, 'course'>, b: Body) {
	const secret = world.course.secret
	const hole = secret?.lifeboat?.hole
	if (!secret || !hole || b.secret !== 'in') return false
	return (
		b.feetY > secret.floor + 2 && b.x > hole.from - 20 && b.x < hole.to + 20
	)
}

/** Whether the lifeboat's still there to be landed in: not yet off up the ramp, and under `x`. */
const landable = (boat: Lifeboat, x: number) =>
	(boat.state === 'waiting' || boat.state === 'ridden') &&
	!boat.air &&
	Math.abs(x - boat.x) < BOARD_REACH

/**
 * Down out of the hole this tick: into the lifeboat, if it's under them,
 * sat down in it, one more of its crew; or, it gone, into the sea, `true`
 * (fallen, for the caller).
 */
export function dropOut(world: World, racer: Racer) {
	const b = racer.body
	const lifeboat = world.course.secret?.lifeboat
	const boat = world.lifeboat
	if (!lifeboat || !boat || !overSide(world, b) || b.vy < 0) return false
	if (landable(boat, b.x) && b.feetY >= boat.y - LIFEBOAT_SEAT - 4) {
		board(world, racer, boat)
		return false
	}
	// Into the sea: as anyone goes into it, past the boat, or with no boat.
	return b.feetY > lifeboat.water
}

/** In it: sat down, one of its crew; the first, at the tiller. */
function board(world: World, racer: Racer, boat: Lifeboat) {
	const b = racer.body
	if (boat.state === 'waiting') {
		boat.state = 'ridden'
		boat.vx = 0
	}
	boat.riders.push(racer.id)
	b.lifeboat = true
	b.stumble = 0
	b.combo = 0
	// The captain in it already, waited for: saved, by them too.
	if (boat.captain?.state === 'aboard') saved(world, racer)
	collect('ride:lifeboat')
	world.addBonus('corgis', CORGI_POINTS)
	world.popup(
		scored(world, PICKUP_WORD['ride:lifeboat'], `+${CORGI_POINTS}`),
		boat.x,
		boat.y - LIFEBOAT_RIDE_HEIGHT - 70,
	)
	// The first in: told how it goes.
	if (boat.riders.length === 1)
		world.popup('Hold → to go!', boat.x, boat.y - LIFEBOAT_RIDE_HEIGHT - 110)
	play('splash')
	seat(b, boat, boat.riders.length - 1)
}

/** Whoever's in it, sat in their seat in it, where it is, going as it goes. */
function seat(b: Body, boat: Lifeboat, n: number) {
	b.x = boat.x + SEATS[n % SEATS.length]
	b.feetY = boat.y - LIFEBOAT_SEAT
	b.vx = boat.vx
	b.vy = boat.air ? boat.vy : 0
	b.grounded = true
	b.jumping = false
	b.on = undefined
	b.bed = undefined
	b.ducking = true
	b.facing = 1
	b.floor = b.feetY
}

/** Up off the water, or back down on it: its `vy`, and landing on whatever's under it. */
function fly(world: World, boat: Lifeboat) {
	boat.vy += GRAVITY
	boat.y += boat.vy
	const surface = surfaceAt(world, boat.x)
	if (boat.y < surface) return false
	boat.y = surface
	boat.vy = 0
	boat.air = false
	return true
}

/**
 * In the lifeboat, a tick of someone's controls: the one at the tiller
 * makes it go, holding right, and hops it, jumping. Where they all are in
 * it is `stepLifeboat`'s, once everyone's had their go.
 */
export function rideLifeboat(
	world: World,
	racer: Racer,
	jump: boolean,
	right: boolean,
) {
	const b = racer.body
	const boat = world.lifeboat
	if (!boat || boat.state !== 'ridden' || !boat.riders.includes(racer.id)) {
		b.lifeboat = false
		return
	}
	if (boat.riders[0] !== racer.id) return
	boat.driving = right
	if (jump && !boat.air && rampRise(world, boat.x) === 0) {
		boat.air = true
		boat.vy = -LIFEBOAT_HOP
		play('jump')
	}
}

/** Along the water, a tick: driven, or coasting to a stop; hopping; up the ramp. */
function sail(world: World, boat: Lifeboat, driven: boolean) {
	const secret = world.course.secret
	if (!secret) return false
	if (driven) boat.vx += (LIFEBOAT_SPEED - boat.vx) * LIFEBOAT_PUSH
	else boat.vx *= LIFEBOAT_COAST
	boat.x += boat.vx
	// Over the ramp's lip, it's thrown from the top of it.
	const crest = boat.x >= secret.launch && boat.x < secret.launch + 40
	if (boat.air) {
		if (fly(world, boat)) play('splash')
	} else
		boat.y = crest
			? (secret.lifeboat?.water ?? boat.y) - RAMP_RISE
			: surfaceAt(world, boat.x)
	// Nose up, up the ramp, and hopping, as it rises.
	const rise = rampRise(world, boat.x + 10) - rampRise(world, boat.x - 10)
	boat.tilt = boat.air
		? Math.max(-14, Math.min(14, boat.vy * 1.6))
		: -(Math.atan2(rise, 20) * 180) / Math.PI
	return crest
}

/** Off the ramp's lip: everyone in it thrown up out of it, back up into the ship. */
function throwOut(world: World, boat: Lifeboat) {
	boat.state = 'thrown'
	boat.air = true
	boat.vy = -THROWN_UP
	boat.driving = false
	for (const id of boat.riders) {
		const b = world.racers.find((r) => r.id === id)?.body
		if (!b) continue
		b.lifeboat = false
		b.ducking = false
		b.grounded = false
		fling(world, b)
		world.popup('Wheee!', b.x, b.feetY - 90)
	}
	boat.riders = []
	play('whoosh')
	if (boat.captain?.state === 'aboard')
		world.popup('Aye aye!', boat.x, boat.y - 90)
}

/**
 * The lifeboat, a tick: anyone out of the race let go of; ridden, along
 * the water as the one at the tiller drives it, everyone sat in it, up
 * the ramp and thrown; with nobody in it, bobbing where it waits, or
 * thrown, back down on the water, drifting to a stop, or sailed off by
 * its captain. And its captain.
 */
export function stepLifeboat(world: World) {
	const boat = world.lifeboat
	if (!boat) return
	if (boat.state === 'ridden') {
		// Out of it: anyone scooped, or whose race is over.
		boat.riders = boat.riders.filter((id) => {
			const rider = world.racers.find((r) => r.id === id)
			if (rider && !rider.out && rider.body.lifeboat) return true
			if (rider) rider.body.lifeboat = false
			return false
		})
		if (!boat.riders.length) {
			boat.state = 'adrift'
			boat.driving = false
		}
	}
	if (boat.state === 'ridden') {
		if (sail(world, boat, boat.driving)) throwOut(world, boat)
		else
			boat.riders.forEach((id, n) => {
				const b = world.racers.find((r) => r.id === id)?.body
				if (b) seat(b, boat, n)
			})
	} else if (boat.state === 'waiting') boat.y = surfaceAt(world, boat.x)
	else if (boat.state === 'sailing') sail(world, boat, true)
	else {
		boat.vx *= boat.captain?.state === 'aboard' ? 1 : ADRIFT_KEEP
		boat.x += boat.vx
		if (boat.air) {
			boat.tilt += (boat.vy > 0 ? 3 : -2) * 0.6
			boat.tilt = Math.max(-30, Math.min(20, boat.tilt))
			if (fly(world, boat)) {
				// Its captain at the tiller: off, away along the ship's side.
				boat.state = boat.captain?.state === 'aboard' ? 'sailing' : 'adrift'
				play('splash')
			}
		} else {
			boat.tilt *= 0.9
			boat.y = surfaceAt(world, boat.x)
		}
	}
	stepCaptain(world, boat)
}

/**
 * The captain, a tick: panicking in the engine room till someone's in the
 * lifeboat; then running for the hole and leaping down it, if it's still
 * there, or left at its edge if it's gone; and saved, in it, sat at its bow.
 */
function stepCaptain(world: World, boat: Lifeboat) {
	const captain = boat.captain
	const lifeboat = world.course.secret?.lifeboat
	const floor = world.course.secret?.floor
	if (!captain || !lifeboat || floor === undefined) return
	const { hole } = lifeboat
	const home = lifeboat.captain ?? hole.from - 200
	switch (captain.state) {
		case 'panicking':
		case 'left': {
			// Back and forth, on the spot, arms up.
			const spot = captain.state === 'left' ? hole.from - 30 : home
			captain.x += captain.vx
			if (Math.abs(captain.x - spot) > PANIC_PACE) {
				captain.x = spot + Math.sign(captain.x - spot) * PANIC_PACE
				captain.vx = -captain.vx
			}
			captain.facing = captain.vx > 0 ? 1 : -1
			captain.feetY = floor
			if (captain.state === 'panicking' && boat.state === 'ridden') {
				captain.state = 'running'
				world.popup('Wait for me!', captain.x, floor - 90)
			}
			return
		}
		case 'running': {
			captain.facing = 1
			captain.vx = CAPTAIN_RUN
			captain.x += captain.vx
			if (captain.x < hole.from + LEAP_IN) return
			const under = Math.round((hole.from + hole.to) / 2)
			if (!landable(boat, under) || Math.abs(boat.x - under) > CATCHABLE) {
				// Gone without him.
				captain.state = 'left'
				captain.vx = PANIC_SPEED
				world.popup('Come back!', captain.x, floor - 90)
				return
			}
			// Down the hole, aimed at his seat in it.
			captain.state = 'leaping'
			captain.vy = -CAPTAIN_LEAP
			const drop = boat.y - LIFEBOAT_SEAT - floor
			const time =
				(CAPTAIN_LEAP + Math.sqrt(CAPTAIN_LEAP ** 2 + 2 * GRAVITY * drop)) /
				GRAVITY
			captain.vx = (boat.x + boat.vx * time + CAPTAIN_SEAT - captain.x) / time
			play('jump')
			return
		}
		case 'leaping': {
			captain.vy += GRAVITY
			captain.x += captain.vx
			captain.feetY += captain.vy
			const deck = boat.y - LIFEBOAT_SEAT
			if (captain.vy < 0 || captain.feetY < deck) return
			if (
				Math.abs(captain.x - boat.x) < BOARD_REACH &&
				captain.feetY < deck + 20 &&
				(boat.state === 'ridden' || boat.state === 'waiting')
			) {
				captain.state = 'aboard'
				play('splash')
				for (const id of boat.riders) {
					const racer = world.racers.find((r) => r.id === id)
					if (racer) saved(world, racer)
				}
				return
			}
			if (captain.feetY > lifeboat.water) {
				captain.state = 'overboard'
				play('splash')
			}
			return
		}
		case 'aboard':
			captain.x = boat.x + CAPTAIN_SEAT
			captain.feetY = boat.y - LIFEBOAT_SEAT
			captain.facing = 1
			return
		case 'overboard':
			return
	}
}

/**
 * The captain saved, waited for, by whoever's in the lifeboat with him:
 * Scoop Cruises' special goal, and the first time, he's theirs to run as.
 */
function saved(world: World, racer: Racer) {
	const b = racer.body
	if (b.savedCaptain) return
	b.savedCaptain = true
	world.popup('Captain saved!', b.x, b.feetY - 110)
	if (world.preview || !unlockRunner(CAPTAIN.id)) return
	b.unlocked = CAPTAIN.id
	play('cheer')
	world.popup(`${CAPTAIN.name} unlocked!`, b.x, b.feetY - 140)
}

/**
 * In the lifeboat, the camera on the water: it and the ship's side over it
 * in view, the sea under it.
 */
export function lifeboatView(world: World, b: Body) {
	const water = world.course.secret?.lifeboat?.water
	if (!b.lifeboat || water === undefined) return undefined
	return { high: water - 320, low: water + 24 }
}
