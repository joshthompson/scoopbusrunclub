import type { Medal } from './medals'

/**
 * Switches for testing, flipped from the browser's console (see `debug.ts`),
 * for this page load only.
 */
export const cheats = {
	/** No bus: parked well out of the way, as in Baby Mode, to take a course slowly. */
	busOff: false,
	/** On the next tick that's racing, everyone put just short of the finish, running: to test what comes after one. */
	toFinish: false,
	/** The next course's end: this medal, new, and nothing saved or sent (see `testMedal()`). */
	testMedal: undefined as Medal | undefined,
}
