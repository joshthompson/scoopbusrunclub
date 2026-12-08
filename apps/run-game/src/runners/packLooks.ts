import { whenQuiet } from '../draw/canvasArt'
import { guests } from './guests'
import { type Avatar, DEFAULT_AVATAR, pickAny, randomAvatar } from './looks'
import { CLUB, drawLook, isDrawn } from './playable'
import { inShirt, shirtLook } from './raceShirts'

/**
 * The Pack's looks, drawn ahead. Someone joining mid-race in a look that's
 * not been drawn holds up the Tick they join on while it is (some 15 ms,
 * four times that on a phone): so a few are drawn before the race
 * (`prepareLooks`), and more as they're taken, while the page is quiet, a
 * sprite at a time (see `drawLook`). With none ready, a joiner wears a look
 * someone's worn already, rather than wait for one; only with too few of
 * those is one drawn there and then.
 *
 * In a race's own T-shirt (see `Course['raceShirt']`), the members and
 * guests made from a look are drawn in it too, to be ready to join: till
 * they are, they don't (see `isReady`).
 */

/** How many to keep ready: a joiner's two seconds or so apart, at most. */
const READY = 4
/** How many worn, at least, before one's worn again rather than drawn. */
const WORN = 6

let shirt: string | undefined
let ready: Avatar[] = []
let worn: Avatar[] = []
/** Members' and guests' looks in `shirt`, still to be drawn. */
let dressing: Avatar[] = []
let drawing: { look: Avatar; steps: Generator } | undefined
let waiting = false

/** For a race in `raceShirt`, or none: what's ready for another's let go. */
function wearing(raceShirt: string | undefined) {
	if (raceShirt === shirt) return
	shirt = raceShirt
	ready = []
	worn = []
	drawing = undefined
	dressing = raceShirt
		? [...CLUB, ...guests()].flatMap((runner) => {
				const look = shirtLook(runner, raceShirt)
				return look && !isDrawn(look) ? [look] : []
			})
		: []
}

const fresh = () => {
	const look = randomAvatar(DEFAULT_AVATAR)
	return shirt ? inShirt(look, shirt) : look
}

/** Everything still to draw: a look a step, while the page has time. */
function drawWhenQuiet() {
	if (waiting) return
	waiting = true
	whenQuiet((deadline) => {
		waiting = false
		do {
			if (!drawing) {
				const look = ready.length < READY ? fresh() : dressing[0]
				if (!look) return
				drawing = { look, steps: drawLook(look) }
			}
			if (drawStep(drawing.steps)) {
				const { look } = drawing
				if (dressing.includes(look))
					dressing = dressing.filter((d) => d !== look)
				else ready.push(look)
				drawing = undefined
			}
		} while ((deadline?.timeRemaining() ?? 0) > 8)
		drawWhenQuiet()
	})
}

/** One step of a look's drawing: true once it's done (or can't be drawn). */
function drawStep(steps: Generator) {
	try {
		return !!steps.next().done
	} catch {
		return true
	}
}

/**
 * Looks for the Pack in a race in `raceShirt` (or none), drawn now, to be
 * ready before it starts: and the rest drawn as the page has time.
 */
export function prepareLooks(raceShirt: string | undefined) {
	wearing(raceShirt)
	while (ready.length < READY) {
		const look = fresh()
		const steps = drawLook(look)
		while (!drawStep(steps)) {}
		ready.push(look)
	}
	drawWhenQuiet()
}

/**
 * A look for someone to join the Pack in, in `raceShirt`, if there is one:
 * one drawn ahead, if there is one.
 */
export function packLook(raceShirt: string | undefined): Avatar {
	wearing(raceShirt)
	drawWhenQuiet()
	const look = ready.shift() ?? (worn.length >= WORN ? pickAny(worn) : fresh())
	if (!worn.includes(look)) worn.push(look)
	return look
}

/**
 * Whether `look` is drawn, for someone to join in it without a wait: if
 * not, it's drawn as the page has time, to be.
 */
export function isReady(look: Avatar | undefined) {
	if (!look || isDrawn(look)) return true
	const key = JSON.stringify(look)
	if (!dressing.some((d) => JSON.stringify(d) === key)) dressing.push(look)
	drawWhenQuiet()
	return false
}
