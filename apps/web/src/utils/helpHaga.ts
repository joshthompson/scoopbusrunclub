/**
 * Help Haga: the fundraiser for a new Haga Park selfie sign, on `/help-haga`.
 */

const CONVEX_URL = (import.meta.env.VITE_CONVEX_URL as string) || ''

/** The fundraiser's goal and how much has come in so far, in kronor. */
export type HagaTotals = { goal: number; raised: number }

/**
 * The goal and the total. Swish payments aren't counted automatically: Anna
 * adds them up and an admin sets them on `/admin/help-haga`, as the page
 * tells visitors. Undefined if they couldn't be fetched.
 */
export async function fetchHagaTotals(): Promise<HagaTotals | undefined> {
	try {
		const res = await fetch(`${CONVEX_URL}/api/help-haga`)
		if (!res.ok) return undefined
		const totals: HagaTotals = await res.json()
		return totals
	} catch {
		return undefined
	}
}

/** The Swish number donations go to, as it's written for people. */
export const SWISH_NUMBER_DISPLAY = '076-345 45 21'
/**
 * The same number, as Swish's link takes it. Untested with a private
 * number as `0763454521` vs `46763454521`: check on a phone if Swish says
 * the link isn't right.
 */
const SWISH_PAYEE = '0763454521'
/** Fixed: the payer can't change it. */
export const SWISH_MESSAGE = 'Haga Park Sign Donation'

/**
 * A link that opens Swish with the number and message filled in, leaving
 * the amount for the payer: on a phone it opens the app (or offers to
 * install it); a phone's camera opens it from a QR code.
 *
 * Swish's own app link, `app.swish.nu`. With no amount, Swish asks for one,
 * and may then let the number be changed too: a link can only promise a
 * locked number when everything in it is fixed.
 */
export function swishLink(): string {
	return `https://app.swish.nu/1/p/sw/?sw=${SWISH_PAYEE}&cur=SEK&msg=${encodeURIComponent(SWISH_MESSAGE)}`
}
