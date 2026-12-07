/**
 * Help Haga: the fundraiser for a new Haga Park selfie sign, on `/help-haga`.
 */

/** What we're raising, in kronor. */
export const HAGA_GOAL = 1750

/**
 * How much has come in so far, in kronor. Nobody's counting the Swish
 * payments here yet, so for now it's a made-up amount, a different one each
 * visit: swap this for the real total when there is one.
 */
export function hagaRaised(): number {
	return Math.round(((0.15 + Math.random() * 0.7) * HAGA_GOAL) / 10) * 10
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
