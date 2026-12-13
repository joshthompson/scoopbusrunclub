import { createSignal } from 'solid-js'
import { STORAGE_PREFIX } from '../saved/storagePrefix'

/** As many Players as a Room officially takes: the lobby's two rows of four. */
export const OFFICIAL_MAX_PLAYERS = 8

/**
 * The most `setMaxPlayers()` allows. Every device in a Room connects to
 * every other (trystero's a full mesh), so each phone keeps a connection
 * to all the rest: past this, the phones are more of a worry than the game.
 */
export const MOST_MAX_PLAYERS = 32

const KEY = `${STORAGE_PREFIX}max-players`

/** Kept for this tab, through a reload, and forgotten when it's closed. */
function saved() {
	const n = Number(sessionStorage.getItem(KEY))
	return Number.isInteger(n) && n > OFFICIAL_MAX_PLAYERS
		? Math.min(n, MOST_MAX_PLAYERS)
		: OFFICIAL_MAX_PLAYERS
}

const [max, setMax] = createSignal(saved())

/**
 * At most this many Players in a Room hosted here: 8, unless the Host's
 * console said otherwise (`setMaxPlayers(20)`, unofficial, to try out a
 * bigger group).
 */
export const maxPlayers = max

/** More than 8, from the console, for this tab: `undefined` or 8 for 8 again. */
export function setMaxPlayers(n = OFFICIAL_MAX_PLAYERS) {
	const most = Math.max(
		OFFICIAL_MAX_PLAYERS,
		Math.min(MOST_MAX_PLAYERS, Math.round(n) || OFFICIAL_MAX_PLAYERS),
	)
	if (most > OFFICIAL_MAX_PLAYERS) sessionStorage.setItem(KEY, String(most))
	else sessionStorage.removeItem(KEY)
	setMax(most)
	return most
}
