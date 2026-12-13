import { TEAM_COLOURS } from '../game/teams'
import { CLUB } from '../runners/playable'
import { maxPlayers } from './maxPlayers'
import { COLOURS, type Seat } from './room'

/**
 * Team Mode's bots (see `createRoom`'s `bots`), as they should be now, for
 * `players`: the Room's seats. Each team as big as the biggest, made up
 * with bots, so it's even; as many as there's room for.
 *
 * The same bots all through a go: one goes onto the bench when a Player
 * joins its team in its place (the newest first), and comes back if its
 * team's short again, its points still its own. A team short that hasn't
 * one gets one off the bench of the other, if it's no points to take with
 * it, or a new one. Not in Team Mode, they're all benched.
 *
 * Each plays as a club member nobody else is: one that's picked, by a
 * Player, the bot moves on to another.
 */
export function balanced(
	bots: Seat[],
	players: Seat[],
	teams: boolean,
): Seat[] {
	const next = bots.map((bot) => ({ ...bot }))
	/** Who's playing: picked who they'll be, and not dropped. */
	const playing = players.filter((s) => s.character && !s.dropped)
	const on = TEAM_COLOURS.map(
		(_, team) => playing.filter((s) => (s.team ?? 0) === team).length,
	)
	const most = Math.max(...on)
	/** How many each team's short, no more than there's room for, all told. */
	let room = maxPlayers() - players.length
	const short = on.map((count) => {
		const want = teams && playing.length ? most - count : 0
		const fits = Math.max(0, Math.min(want, room))
		room -= fits
		return fits
	})
	const missing = short.map((want, team) => {
		const playingFor = next.filter((b) => b.team === team && !b.benched)
		// Too many: the newest benched.
		for (const bot of playingFor.slice(want)) bot.benched = true
		return want - Math.min(want, playingFor.length)
	})
	// Too few: one off its own bench; then one off the other's, with no
	// points to take with it; then a new one.
	const unbench = (bot: Seat, team: number) => {
		bot.benched = false
		bot.team = team
		missing[team]--
	}
	for (const bot of next)
		if (bot.benched && missing[bot.team ?? 0] > 0) unbench(bot, bot.team ?? 0)
	for (const bot of next) {
		const team = missing.findIndex((n) => n > 0)
		if (team >= 0 && bot.benched && !bot.points) unbench(bot, team)
	}
	for (const [team, count] of missing.entries())
		for (let i = 0; i < count; i++) next.push(newBot(next, team))
	dress(next, players)
	return next
}

/** A new bot, on `team`: its own id, the next along, all through a go. */
function newBot(bots: Seat[], team: number): Seat {
	const number =
		Math.max(0, ...bots.map((b) => Number(b.id.split(':')[1]) || 0)) + 1
	return {
		id: `teambot:${number}`,
		kind: 'bot',
		colour: BOT_COLOUR,
		ready: true,
		points: 0,
		team,
		waiting: false,
	}
}

/** A bot's colour, unless there's one going spare: a robot's grey. */
const BOT_COLOUR = '#8a96a0'

/**
 * Each bot playing as a club member nobody else is, and in a colour nobody
 * else has, if there's one: keeping its own, if it still can.
 */
function dress(bots: Seat[], players: Seat[]) {
	const playing = bots.filter((b) => !b.benched)
	const runners = new Set(players.flatMap((s) => s.character ?? []))
	const colours = new Set(players.map((s) => s.colour))
	for (const bot of playing) {
		if (bot.character && !runners.has(bot.character)) {
			runners.add(bot.character)
		} else {
			const free = CLUB.filter((m) => !runners.has(m.id))
			const runner = free[Math.floor(Math.random() * free.length)] ?? CLUB[0]
			bot.character = runner.id
			bot.name = runner.name
			runners.add(runner.id)
		}
		if (bot.colour === BOT_COLOUR || colours.has(bot.colour))
			bot.colour = COLOURS.find((c) => !colours.has(c)) ?? BOT_COLOUR
		colours.add(bot.colour)
	}
}
