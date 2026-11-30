import { type RunnerName, runners } from '@/data/runners'
import { createSignal } from 'solid-js'

/**
 * Which member this visitor has starred as themselves, on this device only.
 * It gives the mobile nav a Profile button straight to their member page.
 * Nothing is sent anywhere; it's a convenience kept in localStorage.
 */
const STORAGE_KEY = 'scoopbus-me'

function isRunnerName(key: string | null): key is RunnerName {
	return !!key && Object.hasOwn(runners, key)
}

function loadMe(): RunnerName | null {
	try {
		const stored = localStorage.getItem(STORAGE_KEY)
		// A member who has since left the club just drops the Profile button
		return isRunnerName(stored) ? stored : null
	} catch {
		return null
	}
}

const [me, setMeSignal] = createSignal<RunnerName | null>(loadMe())

/**
 * Set right after starring, so the nav can point an arrow at the new Profile
 * button. Not remembered: it's a one-off welcome.
 */
const [showProfileHint, setShowProfileHint] = createSignal(false)

/** The member starred as "me", if any. */
export { me, showProfileHint }

/**
 * Star `key` as "me". `hint` points an arrow at the new Profile button; a swap
 * from one member to another leaves it off, since the button was already there.
 */
export function setMe(key: RunnerName, { hint = true } = {}) {
	try {
		localStorage.setItem(STORAGE_KEY, key)
	} catch {
		// Storage unavailable: it lasts until reload
	}
	setMeSignal(key)
	setShowProfileHint(hint)
}

export function clearMe() {
	try {
		localStorage.removeItem(STORAGE_KEY)
	} catch {
		// Storage unavailable: nothing was saved anyway
	}
	setMeSignal(null)
	setShowProfileHint(false)
}

export function dismissProfileHint() {
	setShowProfileHint(false)
}
