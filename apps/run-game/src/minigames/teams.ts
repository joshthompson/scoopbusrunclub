import type { Racer, World } from '../game/world'
import { dressed } from '../runners/raceShirts'
import { inRandomOrder } from './arena'

/**
 * `racer` on `team`, in a game played in teams: in its colour, their
 * T-shirt or their costume's part (see `raceShirts.ts`), so it's plain at
 * a glance who's on which, bots too. Already on it, as they are in Team
 * Mode, they're dressed for it already.
 */
export function wearTeam(world: World, racer: Racer, team: number) {
	if (racer.team === team) return
	racer.team = team
	racer.runner = dressed(racer.runner, world.course.raceShirt, team)
}

/** Whether `racer` is a bot: playing on your own, everyone but you; or a team's extra. */
export const isBot = (racer: Racer, teamBot: string) =>
	racer.id === teamBot || racer.id.startsWith('bot-')

/**
 * The Players' teams, 0 or 1, by their racer's id. In Team Mode, the teams
 * they're already on (see `Racer['team']`), so they play together, as long
 * as there's a Player on each; otherwise shuffled and taken in turns.
 * Bots aren't in `players`: each game puts its own onto whichever's short.
 */
export function dealTeams(players: readonly Racer[]) {
	const teams = new Map<string, number>()
	const own = players.every((r) => r.team === 0 || r.team === 1)
	if (
		own &&
		players.some((r) => r.team === 0) &&
		players.some((r) => r.team === 1)
	) {
		for (const racer of players) teams.set(racer.id, racer.team as number)
		return teams
	}
	inRandomOrder(players).forEach((racer, i) => teams.set(racer.id, i % 2))
	return teams
}
