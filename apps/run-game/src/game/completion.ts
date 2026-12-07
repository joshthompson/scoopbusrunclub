import { COURSES } from '../courses'
import { ENDLESS } from '../courses/endless'
import { MINIGAMES } from '../minigames'
import { hasCollected } from '../saved/collected'
import { specialDone } from '../saved/goals'
import { bestMedal, minigameMedalId } from '../saved/medals'
import { unlockRunner } from '../saved/unlocked'
import { COLLECTABLES } from './collectables'

/** Scoopy: for a gold medal on every course. */
export const SCOOPY_ID = 'bonus:scoopy'
/** Stick Guy: for everything there is (see `everythingDone`). */
export const STICK_GUY_ID = 'bonus:stick-guy'

const gold = (id: string) => bestMedal(id) === 'gold'

/** A gold medal got on every course. */
export const everyCourseGold = () => COURSES.every((course) => gold(course.id))

/**
 * 100%: gold on every course and on Endless, every course's special goal
 * done, gold in every minigame (on your own) and every collectable found.
 */
export const everythingDone = () =>
	everyCourseGold() &&
	gold(ENDLESS) &&
	COURSES.every((course) => !course.special || specialDone(course.id)) &&
	MINIGAMES.every((minigame) => gold(minigameMedalId(minigame.id))) &&
	COLLECTABLES.every(hasCollected)

/**
 * The runners earned by everything got so far, unlocked now if they've not
 * been, and their ids given back, to show off: checked after anything's
 * been got, a medal, a goal or a collectable, on a course or in a minigame.
 */
export function completionUnlocks() {
	const earned: string[] = []
	if (everyCourseGold() && unlockRunner(SCOOPY_ID)) earned.push(SCOOPY_ID)
	if (everythingDone() && unlockRunner(STICK_GUY_ID)) earned.push(STICK_GUY_ID)
	return earned
}
