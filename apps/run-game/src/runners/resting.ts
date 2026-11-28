import { standPixels } from '@/assets/runners/custom/pixel-data.generated'
import {
	type CharacterSpriteProps,
	drawCustomSprite,
} from '@/utils/createRunnerFrames'
import { RUNNER_SCALE } from '../game/constants'
import {
	RESTS,
	REST_BEAT_MS,
	type RestRecipe,
	TEMPLATE_REST,
	restLength,
	restStrip,
} from './rest'

/**
 * Someone's rest (see `rest.ts`), as the game and the runner select play it:
 * its frames, one picture each, and its timeline.
 */
export interface RestSprite {
	/** Each frame of its strip, as the engine takes them: the base first. */
	frames: string[]
	/** Which of `frames` shows on each beat (`REST_BEAT_MS`), round and round. */
	beats: number[]
	/** The strip itself, and how many frames are on it: for the runner select's cards. */
	strip: string
	count: number
	/** One frame's size, in the sprite's own pixels: their stand pose's. */
	width: number
	height: number
}

/** Each beat's frame, a timeline laid out a beat at a time. */
const beatsOf = (recipe: RestRecipe) =>
	recipe.timeline.flatMap(([frame, beats]) =>
		Array.from({ length: beats }, () => frame),
	)

/** The recipe for `key`'s rest: their own, or the template's. */
export const restRecipe = (key: string) => RESTS[key] ?? TEMPLATE_REST

/** A rest from its strip (see `scripts/make-rests.ts`), `width` by `height` a frame. */
export function stripRest(
	strip: string,
	key: string,
	width: number,
	height: number,
): RestSprite {
	const recipe = restRecipe(key)
	const count = restLength(recipe)
	return {
		frames: Array.from(
			{ length: count },
			(_, n) =>
				`${strip}#${-width * RUNNER_SCALE * n},0,${width * count},${height}`,
		),
		beats: beatsOf(recipe),
		strip,
		count,
		width,
		height,
	}
}

/** The game plays a rest's beats as frames, each a beat long. */
export const restBeatFrames = (rest: RestSprite) =>
	rest.beats.map((n) => rest.frames[n])
export { REST_BEAT_MS }

/**
 * A look's rest, drawn from its stand pose on the template, as a member's
 * is from theirs: `key`'s own recipe (David, Mia), or the template's.
 * None if it can't be drawn here.
 */
export function lookRest(
	look: CharacterSpriteProps,
	key = '',
): RestSprite | undefined {
	try {
		const drawn = drawCustomSprite(look, standPixels, 2)
		const context = drawn?.canvas.getContext('2d')
		if (!drawn || !context) return undefined
		// Its first frame: stood, arms down.
		const width = drawn.canvas.width / 2
		const stand = context.getImageData(0, 0, width, drawn.totalHeight)
		const strip = restStrip(stand, restRecipe(key))
		const canvas = document.createElement('canvas')
		canvas.width = strip.width
		canvas.height = strip.height
		const out = canvas.getContext('2d')
		if (!out) return undefined
		out.putImageData(
			new ImageData(
				new Uint8ClampedArray(strip.data),
				strip.width,
				strip.height,
			),
			0,
			0,
		)
		return stripRest(canvas.toDataURL(), key, width, drawn.totalHeight)
	} catch {
		return undefined
	}
}
