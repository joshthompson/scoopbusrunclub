/**
 * Teams: in Team Mode, a Room's Players, and in the minigames played in
 * teams (Beach Volleyball, Hungry Hungry Goose). Each one's colour, which
 * everyone on it wears, bots too, so it's plain at a glance who's on
 * which: their T-shirt, or a part of their costume, recoloured (see
 * `runners/raceShirts.ts`).
 *
 * A game with more teams than there are here needs a new colour for each
 * one, and a name.
 */
export const TEAM_COLOURS = ['#d23a3a', '#3a62d2'] as const

/** Each team's name, in the order of their colours: in Team Mode, on cards and Standings. */
export const TEAM_NAMES = ['Red', 'Blue'] as const

/** Whether `a` and `b` are on the same team, in Team Mode: never, playing for themselves. */
export const teammates = (a: { team?: number }, b: { team?: number }) =>
	a.team !== undefined && a.team === b.team
