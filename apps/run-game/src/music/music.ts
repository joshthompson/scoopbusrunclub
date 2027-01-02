import { createSignal } from 'scoopjs'
import { createEffect, createRoot } from 'solid-js'
import { audioContext, wake } from '../audio'
import type { Course } from '../courses/types'
import { menuTune, musicOn } from '../saved/settings'
import { RANDOM_TUNE, randomTune } from './playlist'
import { type Parsed, isDrum, parse, playVoice } from './synth'
import {
	BEAT,
	BPM,
	STEPS_PER_BAR,
	STEPS_PER_BEAT,
	type Tune,
	tuneFor,
} from './tunes'

/**
 * The game's music, while it's on: the beat, playing all the time, never
 * starting over, and over it the tune for whatever's on, the menus' or a
 * course's. A new tune comes in on the next bar, fading in over half a bar as
 * the last one fades out, so it's never out of step.
 */

/** How loud it all is, under the sound effects. */
const VOLUME = 0.32
/** How many bars one tune takes to fade into the next: two beats. */
const FADE_BARS = 0.5
/**
 * And one version of a tune into another (see `playVersion`): slower, two
 * bars, so the band seems to change round under it.
 */
const VERSION_FADE_BARS = 2
/** How far ahead notes are lined up, in seconds, and how often that's topped up. */
const LOOKAHEAD = 0.15
const TICK_MS = 25

const STEP_SECONDS = 60 / BPM / STEPS_PER_BEAT

/** A tune, read and ready, in its own fader. */
interface Layer {
	id: string
	tracks: Parsed[]
	steps: number
	/** The step it came in on, and the one it's gone by, faded out. */
	from: number
	until?: number
	fader: GainNode
}

const read = (tune: Tune) => {
	const steps = tune.bars * STEPS_PER_BAR
	return { steps, tracks: tune.tracks.map((track) => parse(track, steps)) }
}

const beat = read(BEAT)

/** Which tune's wanted: the menus', or a course's, by its id. */
let wanted = 'menu'
let playing:
	| {
			context: AudioContext
			master: GainNode
			/** The beat's own fader: quieter under a tune that wants it so (see `Tune['beat']`). */
			beatFader: GainNode
			timer: ReturnType<typeof setInterval>
			/** The next step to line up, counted from when the music started, and when it sounds. */
			step: number
			at: number
			layers: Layer[]
	  }
	| undefined

/** Whether anything's been pressed yet: browsers won't play a note before. */
const [unlocked, setUnlocked] = createSignal(false)

/**
 * Till when the music's held quiet, by `performance.now()`: something's
 * playing its own (see `holdMusic`). And whether it's quiet now.
 */
let heldUntil = 0
let quiet = false

/**
 * The music held quiet for `ms` from now, faded out, for something
 * playing a song of its own in time with what's on the screen:
 * Lollapascoopza's, faster each round. Kept up as long as it's wanted, a
 * frame at a time; let go of (the game left, paused), the music fades
 * back in by itself.
 */
export function holdMusic(ms: number) {
	heldUntil = performance.now() + ms
	hush()
}

/** The music faded out, or back in, if it's been held or let go of since. */
function hush() {
	if (!playing) return
	const want = performance.now() < heldUntil
	if (want === quiet) return
	quiet = want
	const { master, context } = playing
	const now = context.currentTime
	master.gain.cancelScheduledValues(now)
	master.gain.setValueAtTime(master.gain.value, now)
	master.gain.linearRampToValueAtTime(
		want ? 0 : VOLUME,
		now + (want ? 0.25 : 1),
	)
}

/** Something pressed or tapped: the music can start. */
export function unlockMusic() {
	setUnlocked(true)
}

/** Whether a course's tune has been on yet: till then, the menus have their own. */
let courseHeard = false
/**
 * The tune the menus put on, while it's still on: so going from one menu
 * to another doesn't change it, Random's included.
 */
let menuOn: string | undefined

/**
 * The menus' tune: the one picked in Options (see `menuTune`), or a new one
 * at random each time they're come back to. Not picked, the theme when the
 * game's just opened, and once a course has been run, whatever was last on.
 */
export function playMenu() {
	const picked = menuTune()
	if (picked === undefined) {
		if (!courseHeard) playTune('menu')
		return
	}
	if (picked === RANDOM_TUNE && menuOn !== undefined) return
	const id = picked === RANDOM_TUNE ? randomTune(wanted) : picked
	playTune(id)
	menuOn = id
}

/** What was on before a tune was tried out in Options, to go back to (see `tryTune`). */
let beforeTrying: { wanted: string; menuOn?: string } | undefined

/** Trying a tune out, picking the menus' music: `untryTune` puts back what was on. */
export function tryTune(id: string) {
	beforeTrying ??= { wanted, menuOn }
	playTune(id)
}

/** Done trying tunes out: back to what was on before. */
export function untryTune() {
	if (!beforeTrying) return
	playTune(beforeTrying.wanted)
	menuOn = beforeTrying.menuOn
	beforeTrying = undefined
}

/** A tune picked for the menus in Options: on now, and Random a new one. */
export function menuTunePicked() {
	beforeTrying = undefined
	menuOn = undefined
	playMenu()
}

/** The tune to play, `menu` or a course's id: faded into on the next bar. */
export function playTune(id: string) {
	if (id !== 'menu') courseHeard = true
	menuOn = undefined
	wanted = id
	if (!playing) return
	const current = playing.layers.find((layer) => layer.until === undefined)
	if (current?.id === id) return
	// Called from effects, where an error would stop every signal in the page.
	try {
		fadeTo(id, FADE_BARS)
	} catch (error) {
		// What's on carries on.
		console.error(error)
	}
}

/**
 * The version of `course`'s tune for `x` along it (see `Course['tunes']`):
 * the last whose `from` that's past, or its own.
 */
export function tuneAlong(course: Pick<Course, 'id' | 'tunes'>, x: number) {
	let tune: string = course.id
	for (const version of course.tunes ?? [])
		if (x >= version.from) tune = version.tune
	return tune
}

/** The tune `id` is a version of, its course's: `midnattsloppet` for `midnattsloppet:rock`. */
const tuneOf = (id: string) => id.split(':')[0]

/**
 * Another version of the tune that's on, `id` (`<course>:<version>`, or the
 * course's own): faded into over a couple of bars from the next, carrying
 * on from where the tune's got to rather than starting it over, so it's
 * the same tune played by someone else. Only if it's that tune that's on:
 * nothing, in the menus.
 */
export function playVersion(id: string) {
	if (tuneOf(wanted) !== tuneOf(id) || wanted === id) return
	wanted = id
	if (playing) fadeTo(id, VERSION_FADE_BARS, true)
}

/**
 * Fades whatever's on out, and `id` in, over `bars` from the next bar.
 * `inStep`, it comes in where the last one's got to, not from its start.
 */
function fadeTo(id: string, bars: number, inStep = false) {
	if (!playing) return
	const { step, at, context } = playing
	const current = playing.layers.find((layer) => layer.until === undefined)
	// The next bar, if there's time to get it lined up; the one after if not.
	let bar = Math.ceil(step / STEPS_PER_BAR) * STEPS_PER_BAR
	if (bar - step < 2) bar += STEPS_PER_BAR
	const start = at + (bar - step) * STEP_SECONDS
	const fade = bars * STEPS_PER_BAR * STEP_SECONDS
	for (const layer of playing.layers) {
		if (layer.until !== undefined) continue
		const gain = layer.fader.gain
		gain.cancelScheduledValues(start)
		gain.setValueAtTime(gain.value, Math.max(context.currentTime, start - 0.01))
		gain.linearRampToValueAtTime(0, start + fade)
		layer.until = bar + bars * STEPS_PER_BAR
	}
	const next = layer(id, bar, start, fade)
	if (inStep && current) next.from = current.from
	playing.layers.push(next)
	beatTo(tuneFor(id).beat ?? 1, start, fade)
}

/** The beat faded to `level`, over `fade` seconds from `start`. */
function beatTo(level: number, start: number, fade: number) {
	if (!playing) return
	const gain = playing.beatFader.gain
	gain.cancelScheduledValues(start)
	gain.setValueAtTime(
		gain.value,
		Math.max(playing.context.currentTime, start - 0.01),
	)
	gain.linearRampToValueAtTime(level, start + fade)
}

/** A new layer for tune `id`, coming in at step `from`, at `start`, over `fade` seconds. */
function layer(id: string, from: number, start: number, fade: number): Layer {
	if (!playing) throw new Error('No music playing')
	const fader = playing.context.createGain()
	fader.gain.setValueAtTime(fade ? 0 : 1, playing.context.currentTime)
	if (fade) {
		fader.gain.setValueAtTime(0, start)
		fader.gain.linearRampToValueAtTime(1, start + fade)
	}
	fader.connect(playing.master)
	return { id, ...read(tuneFor(id)), from, fader }
}

function start() {
	if (playing) return
	try {
		const context = audioContext()
		wake(context)
		const master = context.createGain()
		master.gain.setValueAtTime(0, context.currentTime)
		master.gain.linearRampToValueAtTime(VOLUME, context.currentTime + 0.4)
		const compressor = context.createDynamicsCompressor()
		compressor.threshold.value = -14
		compressor.ratio.value = 4
		master.connect(compressor).connect(context.destination)
		const beatFader = context.createGain()
		beatFader.gain.setValueAtTime(
			tuneFor(wanted).beat ?? 1,
			context.currentTime,
		)
		beatFader.connect(master)
		playing = {
			context,
			master,
			beatFader,
			timer: setInterval(tick, TICK_MS),
			step: 0,
			at: context.currentTime + 0.05,
			layers: [],
		}
		playing.layers.push(layer(wanted, 0, 0, 0))
		quiet = false
		tick()
	} catch {
		// No Web Audio: the game's just quiet.
	}
}

function stop() {
	if (!playing) return
	const { context, master, timer } = playing
	clearInterval(timer)
	// Called from an effect, where an error would stop every signal in the page.
	try {
		master.gain.cancelScheduledValues(context.currentTime)
		master.gain.setValueAtTime(master.gain.value, context.currentTime)
		master.gain.linearRampToValueAtTime(0, context.currentTime + 0.3)
		setTimeout(() => master.disconnect(), 500)
	} catch (error) {
		console.error(error)
		master.disconnect()
	}
	playing = undefined
}

/** Lines up the notes due in the next moment. */
function tick() {
	if (!playing) return
	const { context } = playing
	// Fallen behind, the page hidden a while: on from now, not every note missed at once.
	if (playing.at < context.currentTime - 0.05) {
		const missed = Math.ceil((context.currentTime - playing.at) / STEP_SECONDS)
		playing.step += missed
		playing.at += missed * STEP_SECONDS
	}
	while (playing.at < context.currentTime + LOOKAHEAD) {
		line(playing.step, playing.at)
		playing.step++
		playing.at += STEP_SECONDS
	}
	// Faded right out: gone.
	for (const layer of playing.layers.filter(
		(layer) => layer.until !== undefined && layer.until <= (playing?.step ?? 0),
	)) {
		setTimeout(() => layer.fader.disconnect(), 1000)
		playing.layers.splice(playing.layers.indexOf(layer), 1)
	}
	hush()
}

/** Step `step`'s notes, at `time`: the beat's, and every tune's that's playing. */
function line(step: number, time: number) {
	if (!playing) return
	const { context, beatFader } = playing
	const notes = (tracks: Parsed[], at: number, out: AudioNode) => {
		for (const track of tracks) {
			const event = track.events[at]
			if (!event) continue
			const duration = isDrum(track.voice)
				? 0.1
				: STEP_SECONDS * (event.length - 1 + track.gate)
			playVoice(
				context,
				out,
				track.voice,
				event.note,
				time,
				duration,
				track.gain,
			)
		}
	}
	notes(beat.tracks, step % beat.steps, beatFader)
	for (const layer of playing.layers) {
		if (step < layer.from || (layer.until !== undefined && step >= layer.until))
			continue
		notes(layer.tracks, (step - layer.from) % layer.steps, layer.fader)
	}
}

/** What's playing, for checking it from the console: the tunes, and how loud each is. */
export function musicNow() {
	if (!playing) return undefined
	return {
		step: playing.step,
		state: playing.context.state,
		beat: Math.round(playing.beatFader.gain.value * 100) / 100,
		layers: playing.layers.map((layer) => ({
			id: layer.id,
			gain: Math.round(layer.fader.gain.value * 100) / 100,
			from: layer.from,
			until: layer.until,
		})),
	}
}

// On once something's been pressed, while the Music option's on.
createRoot(() =>
	createEffect(
		() => unlocked() && musicOn(),
		(on) => {
			if (on) start()
			else stop()
		},
	),
)
