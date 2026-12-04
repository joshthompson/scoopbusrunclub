import { setVoiceOn, voiceOn } from './saved/settings'

/**
 * Words said out loud, with the browser's own text to speech (the Web
 * Speech API): for now, only Scoop Slam's two commentators, a man and a
 * woman, each cast afresh every game with an English voice in an accent
 * picked at random from the ones there are. Quiet when Voice is off (a
 * setting of its own, apart from the sound effects), or there's no speech
 * at all.
 */

/**
 * English voices whose names say whether they're a man's or a woman's (the
 * Web Speech API doesn't say): macOS/iOS, Windows and Edge ("Microsoft …"),
 * by the first word of their name. Chrome's own, "Google …", go by their
 * name as a whole (see `genderOf`).
 */
const MEN = new Set([
	// macOS and iOS.
	'Daniel',
	'Arthur',
	'Oliver',
	'Alex',
	'Tom',
	'Aaron',
	'Evan',
	'Nathan',
	'Lee',
	'Gordon',
	'Rishi',
	'Reed',
	'Eddy',
	'Rocko',
	// Windows and Edge.
	'David',
	'Mark',
	'George',
	'Ryan',
	'Thomas',
	'Guy',
	'Christopher',
	'Eric',
	'Roger',
	'Steffan',
	'Andrew',
	'Brian',
	'William',
	'James',
	'Liam',
	'Connor',
	'Prabhat',
	'Ravi',
	'Luke',
	'Mitchell',
	'Abeo',
	'Sam',
	'Wayne',
	'Elimu',
	'Chilemba',
])
const WOMEN = new Set([
	// macOS and iOS.
	'Serena',
	'Martha',
	'Kate',
	'Stephanie',
	'Samantha',
	'Allison',
	'Ava',
	'Susan',
	'Victoria',
	'Zoe',
	'Nicky',
	'Joelle',
	'Noelle',
	'Karen',
	'Catherine',
	'Moira',
	'Fiona',
	'Tessa',
	'Veena',
	'Isha',
	'Sangeeta',
	'Flo',
	'Sandy',
	'Shelley',
	// Windows and Edge.
	'Zira',
	'Hazel',
	'Sonia',
	'Libby',
	'Maisie',
	'Aria',
	'Jenny',
	'Michelle',
	'Ana',
	'Emma',
	'Natasha',
	'Clara',
	'Emily',
	'Neerja',
	'Heera',
	'Leah',
	'Molly',
	'Ezinne',
	'Yan',
	'Luna',
	'Imani',
	'Asilia',
	'Rosa',
])
type Gender = 'man' | 'woman'
/** Each speaker's: 0 on the left a man, 1 on the right a woman. */
const SPEAKERS: Gender[] = ['man', 'woman']

/** If they've the one voice between them, or none of their own: told apart by pitch. */
const PITCHES = [0.9, 1.15]
/**
 * How worked up a line is, by its exclamation marks: none, some, or a run
 * of them ("Hit ’em with the chair!!!"), which only the very biggest lines
 * get. Higher means faster, higher-pitched and louder, like a commentator
 * losing it over a knockout.
 */
const excitement = (text: string) =>
	text.includes('!!') ? 2 : text.includes('!') ? 1 : 0
/** Rapid-fire, as ringside commentators talk: quicker still, the more excited they are. */
const RATES = [1.25, 1.38, 1.5]
/** How much higher an excited line is pitched than a calm one. */
const LIFTS = [1, 1.08, 1.16]
/** How loud: speech can't go past full, so the calmer lines are turned down instead. */
const VOLUMES = [0.7, 0.85, 1]

/**
 * Whether it's a browser driven by a test, not a person: headless Chrome
 * (which says so in its user agent) or one under automation. Never said out
 * loud there: Chrome's `--mute-audio` doesn't reach speech, which a Mac says
 * itself, out of the speakers of whoever's running the tests.
 */
const automated =
	typeof navigator !== 'undefined' &&
	(navigator.webdriver || /HeadlessChrome/.test(navigator.userAgent))

const synth = () =>
	typeof window !== 'undefined' && 'speechSynthesis' in window && !automated
		? window.speechSynthesis
		: undefined

/** A Mac's joke voices, and its old robotic ones: not for a commentator. */
const NOVELTY =
	/^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Zarvox|Grandma|Grandpa|Junior|Ralph|Fred|Kathy)\b/

/** The English voices there are, once the browser's said which (it can take a moment). */
function englishVoices() {
	return (synth()?.getVoices() ?? []).filter(
		(v) => /^en\b/i.test(v.lang) && !NOVELTY.test(v.name),
	)
}

/** Whether `voice` is a man's or a woman's, if its name says. */
function genderOf(voice: SpeechSynthesisVoice): Gender | undefined {
	if (voice.name.startsWith('Google')) {
		if (/\bFemale\b/.test(voice.name)) return 'woman'
		if (/\bMale\b/.test(voice.name)) return 'man'
		// Chrome's "Google US English" is a woman's.
		return /^Google US English$/.test(voice.name) ? 'woman' : undefined
	}
	const first = voice.name.replace(/^Microsoft\s+/, '').split(/[\s(-]/)[0]
	if (MEN.has(first)) return 'man'
	if (WOMEN.has(first)) return 'woman'
	return undefined
}

/** A Mac's Eloquence voices: clear enough, but robotic. */
const ELOQUENCE = /^(Eddy|Flo|Reed|Rocko|Sandy|Shelley)\b/

/**
 * How good `voice` sounds, 0 to 2. 2 for the cloud ones (Chrome's "Google
 * …", Edge's "… Online (Natural)") and a Mac's downloaded Enhanced and
 * Premium ones; 0 for its robotic Eloquence ones; 1 for the rest (a Mac's
 * compact voices, Windows' older desktop ones).
 */
function qualityOf(voice: SpeechSynthesisVoice) {
	const said = `${voice.name} ${voice.voiceURI}`
	if (!voice.localService || /premium|enhanced|natural|neural/i.test(said))
		return 2
	return ELOQUENCE.test(voice.name) || /eloquence/i.test(said) ? 0 : 1
}

/** Only the best-sounding of `voices`: those as good as the best of them. */
function best(voices: SpeechSynthesisVoice[]) {
	const top = Math.max(...voices.map(qualityOf))
	return voices.filter((v) => qualityOf(v) === top)
}

/** A voice's accent: its language and region, "en-GB", "en-AU". */
const accentOf = (voice: SpeechSynthesisVoice) =>
	voice.lang.replace(/_/g, '-').toLowerCase()

const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/** This game's two voices, by speaker; cast on the first line, once the browser has voices. */
let cast: (SpeechSynthesisVoice | undefined)[] | undefined

/**
 * A man's voice on the left and a woman's on the right, each only from the
 * best-sounding there are for them, in an accent picked at random from
 * those, and not the same accent as each other where there's a choice (so
 * you hear, say, an Irish woman and an Australian man). Without one of
 * their own, either gets the best other English voice that isn't known to
 * be the other's, and pitch tells them apart.
 */
function castVoices(): (SpeechSynthesisVoice | undefined)[] | undefined {
	const voices = englishVoices()
	if (voices.length === 0) return undefined
	const chosen: (SpeechSynthesisVoice | undefined)[] = []
	SPEAKERS.forEach((gender, who) => {
		const theirs = best(voices.filter((v) => genderOf(v) === gender))
		const taken = chosen.flatMap((v) => (v ? [accentOf(v)] : []))
		const accents = [...new Set(theirs.map(accentOf))]
		const fresh = accents.filter((a) => !taken.includes(a))
		const accent = pick(fresh.length > 0 ? fresh : accents)
		chosen[who] = accent
			? pick(theirs.filter((v) => accentOf(v) === accent))
			: undefined
	})
	// Nobody left without a voice: the best English one the other isn't
	// using, and not someone of the other's, if there's any other.
	SPEAKERS.forEach((gender, who) => {
		if (chosen[who]) return
		const free = voices.filter((v) => !chosen.includes(v))
		const neutral = free.filter((v) => {
			const g = genderOf(v)
			return !g || g === gender
		})
		const pool = neutral.length > 0 ? neutral : free.length > 0 ? free : voices
		chosen[who] = pick(best(pool))
	})
	return chosen
}

// Some browsers only list their voices after a first ask, and say when.
synth()?.getVoices()

/**
 * Says `text` out loud as speaker `who` (0 or 1): after whatever's being
 * said now, so nobody's cut off mid-sentence; but if there's a line
 * waiting already, it's dropped, and everything with it, for this one, so
 * it never falls far behind what's on screen.
 */
export function say(text: string, who: number) {
	const speech = synth()
	if (!speech || !voiceOn() || document.hidden) return
	const line = new SpeechSynthesisUtterance(text)
	cast ??= castVoices()
	const voice = cast?.[who]
	if (voice) {
		line.voice = voice
		line.lang = voice.lang
	} else line.lang = 'en-GB'
	// The same voice for both, or none to pick: one deeper than the other.
	const other = cast?.[1 - who]
	const base = !voice || voice === other ? (PITCHES[who] ?? 1) : 1
	const level = excitement(text)
	line.pitch = Math.min(2, base * LIFTS[level])
	line.rate = RATES[level]
	line.volume = VOLUMES[level]
	if (speech.pending) speech.cancel()
	speech.speak(line)
}

/**
 * A computer's voices, a Mac's old robotic ones, best first: for Feed Me's
 * mountain. The classic one, then deeper and stranger ones.
 */
const COMPUTER = ['Fred', 'Ralph', 'Zarvox', 'Trinoids', 'Albert']
/** The computer voice there is, once found: an English one, plain, if none. */
let computer: SpeechSynthesisVoice | undefined
function computerVoice() {
	if (computer) return computer
	const voices = synth()?.getVoices() ?? []
	for (const name of COMPUTER) {
		const found = voices.find((v) => v.name.split(' ')[0] === name)
		if (found) {
			computer = found
			return found
		}
	}
	// Not kept: its voices can still be on their way.
	return voices.find((v) => /^en\b/i.test(v.lang))
}

/**
 * Says `text` out loud in a computer's voice, as low as it goes and slow:
 * Feed Me's mountain, asking to be fed. Always said, whatever was being
 * said before cut off for it. Quiet when Voice is off.
 */
export function sayLow(text: string) {
	const speech = synth()
	if (!speech || !voiceOn() || document.hidden) return
	const line = new SpeechSynthesisUtterance(text)
	const voice = computerVoice()
	if (voice) {
		line.voice = voice
		line.lang = voice.lang
	} else line.lang = 'en-GB'
	line.pitch = 0
	line.rate = 0.7
	line.volume = 1
	speech.cancel()
	speech.speak(line)
}

/** Voice switched on or off, from a menu: switched off, hushed there and then, mid-line. */
export function toggleVoice() {
	setVoiceOn(!voiceOn())
	if (!voiceOn()) synth()?.cancel()
}

/** Stops anything being said: the game's over, or gone. The next game casts new voices. */
export function hushSpeech() {
	synth()?.cancel()
	cast = undefined
}
