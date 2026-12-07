import { createSignal } from 'solid-js'
import { medalledMinigames } from './medals'
import { STORAGE_PREFIX } from './storagePrefix'

/**
 * Which minigames have been played to the end, kept in this browser, by
 * minigame id: on your own against bots, or in a Room on this big screen.
 * All of them, and the Game Master's theirs to run as (see `GAME_MASTER`).
 *
 * Before this was kept, a minigame played was only to be seen in its medal,
 * so it starts with any minigame there's a medal for.
 */
const STORAGE_KEY = `${STORAGE_PREFIX}played-minigames`

function load(): string[] {
	try {
		const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
		if (Array.isArray(stored))
			return stored.filter((id): id is string => typeof id === 'string')
	} catch {
		// Not kept, or not readable: from the medals, as if never kept.
	}
	return medalledMinigames()
}

const [played, setPlayed] = createSignal<string[]>(load())

/** Whether a minigame's been played to the end. */
export const minigamePlayed = (id: string) => played().includes(id)

/** A minigame played to the end: kept. */
export function markPlayed(id: string) {
	if (minigamePlayed(id)) return
	const next = [...played(), id]
	setPlayed(next)
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
	} catch {
		// Storage off: kept until the page is closed.
	}
}

/** For "Clear local data". */
export function forgetPlayedMinigames() {
	setPlayed([])
	try {
		localStorage.removeItem(STORAGE_KEY)
	} catch {
		// Storage off: nothing to forget.
	}
}
