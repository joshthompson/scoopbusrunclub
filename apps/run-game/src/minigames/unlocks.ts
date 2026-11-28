import type { World } from '../game/world'
import { unlockRunner } from '../saved/unlocked'
import { slamOf } from './scoopSlam'

/**
 * Runners unlocked by how a minigame from Single Player went (see
 * `SoloMinigame`): which minigame, against at least how many bots, and
 * what you've to have done in it, by the world it ends with and your
 * racer's id.
 */
interface MinigameUnlock {
	minigame: string
	bots: number
	runner: string
	earned: (world: World, id: string) => boolean
}

export const MINIGAME_UNLOCKS: MinigameUnlock[] = [
	/**
	 * El Pingüino: lasting a whole game of Scoop Slam against seven bots,
	 * never KO'd and never thrown out of the ring, whoever wins.
	 */
	{
		minigame: 'scoop-slam',
		bots: 7,
		runner: 'bonus:el-pinguino',
		earned: (world, id) => {
			const you = slamOf(world)?.wrestlers.get(id)
			return !!you && you.outAt < 0
		},
	},
]

/**
 * The runners just unlocked by a game of `minigame` against `bots` bots,
 * ended as `world` is: unlocked now, and their ids given back, to show off
 * before the result. Anyone already unlocked isn't again.
 */
export function minigameUnlocks(
	world: World,
	minigame: string,
	bots: number,
	id: string,
) {
	return MINIGAME_UNLOCKS.filter(
		(u) =>
			u.minigame === minigame &&
			bots >= u.bots &&
			u.earned(world, id) &&
			unlockRunner(u.runner),
	).map((u) => u.runner)
}
