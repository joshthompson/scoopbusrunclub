import { framesAcross } from './strips'

export function isTouchDevice() {
	return (
		'ontouchstart' in window ||
		navigator.maxTouchPoints > 0 ||
		// biome-ignore lint/suspicious/noExplicitAny: necessary for dynamic/WebGL API
		(navigator as any).msMaxTouchPoints > 0
	)
}

export function randomItem<T>(array: T[] | readonly T[]): T {
	return array[Math.floor(Math.random() * array.length)]
}

/**
 * A strip's frames, as the engine takes them: `frameCount` of them across
 * `imageWidth`; or, for a strip whose picture's size is known (see
 * `strips.ts`), as many as fit across it, so one added in the pixel editor
 * plays.
 */
export function generateFrames(
	image: string,
	imageWidth: number,
	imageHeight: number,
	displayWidth: number,
	frameCount: number,
	reverse = false,
): string[] {
	const frameWidth = imageWidth / frameCount
	const count = framesAcross(image, frameWidth, frameCount)
	const width = frameWidth * count
	const frames = Array(count)
		.fill(null)
		.map((_, n) => `${image}#${displayWidth * n},0,${width},${imageHeight}`)
	return reverse ? frames.reverse() : frames
}
