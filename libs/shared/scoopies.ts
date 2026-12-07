/**
 * The Scoopies: the club's own awards, voted for on `/scoopies`.
 *
 * The categories live here so the website's ballot and the backend that
 * checks it agree on what can be voted for. Change a category's id and the
 * votes already cast for it stop counting towards it.
 */
import { CLUB_MEMBERS, MEMBER_KEYS, type MemberKey } from './members'

/** Which year's Scoopies the ballot is for. */
export const SCOOPIES_YEAR = 2026

/** The most a reason ("make your case") can be, in characters. */
export const MAX_SCOOPIE_REASON_LENGTH = 200

export interface ScoopieCategory {
	id: string
	title: string
	/** What it's for, a line under the title. */
	blurb: string
	/** Shown in the site's pixel emoji. */
	emoji: string
	/**
	 * Whether there's a box to say why. Always optional: a vote without a
	 * reason still counts.
	 */
	reason?: {
		/** The box's label. */
		label: string
		placeholder: string
	}
	/** Only the members who joined that year can be nominated. */
	joinedIn?: number
	/** The club's guests are the nominees, not its members. */
	guests?: true
}

export const SCOOPIE_CATEGORIES: ScoopieCategory[] = [
	{
		id: 'best-excuse',
		title: 'Best Excuse for Not Running',
		blurb:
			'For outstanding creativity in explaining why this Saturday, of all Saturdays, was not the one.',
		emoji: '🛌',
		reason: {
			label: 'The excuse',
			placeholder: '"My Garmin needed a rest day"',
		},
	},
	{
		id: 'most-likely-scooped',
		title: 'Most Likely to Be Scooped',
		blurb:
			'Always so close to the tail walker that the Scoop Bus slows down just in case.',
		emoji: '🚌',
		reason: {
			label: 'Make your case',
			placeholder: 'Spotted chatting to the tail walker at 4 km…',
		},
	},
	{
		id: 'fika-first',
		title: 'Fika First Award',
		blurb:
			'Somehow already at the café with a cinnamon bun before the finish tokens are scanned.',
		emoji: '☕',
	},
	{
		id: 'last-at-fika',
		title: 'Last One Standing',
		blurb:
			'Still at fika long after the chairs go up and the staff start mopping round them.',
		emoji: '🪑',
	},
	{
		id: 'sprint-finish',
		title: 'Sprint Finish of the Year',
		blurb: 'Nothing left in the legs at 4 km. Usain Bolt at 4.9.',
		emoji: '🏁',
		reason: {
			label: 'Who did they leave behind?',
			placeholder: 'Overtook three people and a dog on the last bend',
		},
	},
	{
		id: 'chattiest',
		title: 'Chattiest Runner',
		blurb:
			'Can hold a full conversation, and a few opinions, at threshold pace.',
		emoji: '💬',
	},
	{
		id: 'questionable-outfit',
		title: 'Most Questionable Race Outfit',
		blurb: 'Fashion is temporary. That photo is forever.',
		emoji: '🎽',
		reason: {
			label: 'Describe the look',
			placeholder: 'Tutu, head torch, one sock',
		},
	},
	{
		id: 'worst-weather',
		title: 'Braved the Worst Weather',
		blurb:
			'Sleet, ice, minus fifteen, sideways rain: turned up anyway, and smiled for the photo.',
		emoji: '❄️',
		reason: {
			label: 'Which day?',
			placeholder: 'The one where the finish funnel froze',
		},
	},
	{
		id: 'cheerleader',
		title: 'Loudest Cheerleader',
		blurb:
			'Heard from the far end of Brunnsviken. Worth at least ten seconds a lap.',
		emoji: '📣',
	},
	{
		id: 'volunteer',
		title: 'Volunteer of the Year',
		blurb: 'More hours in a hi-vis vest than in running shoes.',
		emoji: '🦺',
		reason: {
			label: 'Their finest hour',
			placeholder: 'Scanned 200 barcodes with frozen fingers',
		},
	},
	{
		id: 'got-lost',
		title: 'Most Likely to Get Lost on a Marked Course',
		blurb:
			'Arrows, marshals, cones, a crowd of runners going one way: went the other.',
		emoji: '🧭',
		reason: {
			label: 'Where did they end up?',
			placeholder: 'Solna, somehow',
		},
	},
	{
		id: 'selfie-sign',
		title: 'Most Selfies at the Sign',
		blurb:
			'Has never once walked past the Haga selfie sign without stopping for a photo. Possibly why it broke.',
		emoji: '🤳',
	},
	{
		id: 'garmin-fail',
		title: 'It Didn’t Record on Strava',
		blurb:
			'Ran a PB. Watch was on the indoor rowing setting. If it’s not on Strava, did it even happen?',
		emoji: '⌚',
		reason: {
			label: 'What went wrong?',
			placeholder: 'Pressed start at the finish line',
		},
	},
	{
		id: 'warm-up',
		title: 'Most Elaborate Warm-Up',
		blurb:
			'Leg swings, high knees, a full yoga flow: warms up for longer than the run takes.',
		emoji: '🧘',
	},
	{
		id: 'finish-face',
		title: 'Best Finish Line Face',
		blurb: 'The finish photo that launched a thousand group chat stickers.',
		emoji: '😵',
		reason: {
			label: 'Describe the face',
			placeholder: 'Somewhere between a sneeze and a revelation',
		},
	},
	{
		id: 'shorts-in-january',
		title: 'Shorts in January',
		blurb:
			'Minus twelve and snowing. Legs out. Says they run warm. Nobody believes them.',
		emoji: '🩳',
	},
	{
		id: 'late-to-start',
		title: 'Last to the Start Line',
		blurb:
			'Still tying a shoelace, pinning a barcode and finishing a banana when the run director says go.',
		emoji: '⏰',
		reason: {
			label: 'Their closest call',
			placeholder: 'Started from the toilet queue',
		},
	},
	{
		id: 'strava-essay',
		title: 'Longest Strava Essay',
		blurb: 'Five kilometres. Twelve paragraphs. Three photos of a coffee.',
		emoji: '📜',
		reason: {
			label: 'Best line from it',
			placeholder: '"The wind was, in many ways, a metaphor"',
		},
	},
	{
		id: 'pb-talk',
		title: 'Most Likely to Mention Their PB',
		blurb:
			'Hasn’t brought up their personal best in, ooh, nearly four minutes.',
		emoji: '🗣️',
	},
	{
		id: 'parkrun-tourist',
		title: 'Parkrun Tourist of the Year',
		blurb:
			'Ran more parkruns anywhere but Haga. Has a fridge magnet from every one.',
		emoji: '🧳',
		reason: {
			label: 'Their most far-flung parkrun',
			placeholder: 'A parkrun nobody else has heard of',
		},
	},
	{
		id: 'guest-star',
		title: 'Guest Star of the Year',
		blurb:
			'Came along for one parkrun, left an honorary Scoop. For the best guest to ride the Scoop Bus.',
		emoji: '🎟️',
		guests: true,
		reason: {
			label: 'Why them?',
			placeholder: 'Brought cinnamon buns for everyone',
		},
	},
	{
		id: 'rookie',
		title: 'Rookie of the Year',
		blurb: 'The best new face on the Scoop Bus this year.',
		emoji: '🌱',
		joinedIn: 2026,
	},
	{
		id: 'scoop-moment',
		title: 'Scoop Moment of the Year',
		blurb: 'The one we will still be talking about at fika in ten years.',
		emoji: '🌟',
		reason: {
			label: 'The moment',
			placeholder: 'You had to be there, but tell us anyway',
		},
	},
]

/**
 * The members `category` can be voted for, in the club's usual order: none
 * for an award that's for guests.
 */
export function scoopieNominees(category: ScoopieCategory): MemberKey[] {
	if (category.guests) return []
	const joinedIn = category.joinedIn
	if (joinedIn === undefined) return MEMBER_KEYS
	return MEMBER_KEYS.filter((key) => CLUB_MEMBERS[key].joined === joinedIn)
}

/** One category's vote on a ballot. */
export interface ScoopieVote {
	category: string
	/** A member's key, or for a guests' award the guest's id. */
	nominee: string
	reason?: string
}
