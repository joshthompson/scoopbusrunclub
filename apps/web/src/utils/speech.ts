/**
 * Whether this browser can say things out loud, and should: it has speech,
 * and isn't a test's (headless Chrome, which says so in its user agent, or
 * one under automation). Chrome's `--mute-audio` doesn't reach speech, which
 * a Mac says itself, out of the speakers of whoever's running the tests.
 */
export const canSpeak = () =>
	typeof window !== 'undefined' &&
	'speechSynthesis' in window &&
	!navigator.webdriver &&
	!/HeadlessChrome/.test(navigator.userAgent)
