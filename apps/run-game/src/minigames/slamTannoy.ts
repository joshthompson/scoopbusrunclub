/**
 * Scoop Slam's commentators: two of them, at a table in front of the
 * stage, saying lots and lots of things, turn and turn about, their words
 * over their heads (see `draw/scoopSlam`). Events (a hit, a
 * knockout, someone out of the ring, a pick-up, El Pingüino, the lead
 * changing, the clock) come first; when it's gone quiet it fills the gap
 * with something random, often about someone in the ring by name.
 *
 * A line is a template, `{a}` and `{b}` for the names (`a` the one it
 * happened to, `b` who did it, if anyone), and in the wrap-up after the
 * bell, `{n}` for a number and `{t}` for a time (never anyone's HP: the
 * judges decide on the bell). Each kind of thing has a bag of
 * lines, drawn from in a shuffled order, and refilled only once they've all
 * been said, so nothing's said twice till the rest have been.
 */

export type TannoyKind =
	| 'start'
	| 'hit'
	| 'hitSolo'
	| 'heavy'
	| 'ko'
	| 'koSolo'
	| 'thrown'
	| 'thrownSolo'
	| 'penguin'
	| 'penguinHit'
	| 'lightLoose'
	| 'lightCrash'
	| 'bombLit'
	| 'bombBlast'
	| 'pickFika'
	| 'comeback'
	| 'pickHammer'
	| 'pickHelmet'
	| 'pickGlove'
	| 'pickSpring'
	| 'pickTurbo'
	| 'pickShield'
	| 'pickBucket'
	| 'pickSword'
	| 'swordPoke'
	| 'chairIn'
	| 'pickChair'
	| 'chairSmack'
	| 'chairGone'
	| 'banana'
	| 'iceSpill'
	| 'shieldBlock'
	| 'low'
	| 'lead'
	| 'time60'
	| 'time30'
	| 'time10'
	| 'lastTwo'
	| 'winnerStanding'
	| 'winnerLastOut'
	| 'winnerPoints'
	| 'winnerClose'
	| 'soloLasted'
	| 'soloStanding'
	| 'draw'
	| 'filler'
	| 'fillerName'
	| 'fillerPair'

/** How much each kind of thing matters: a higher one can cut in on a quieter one. */
export const TANNOY_PRIORITY: Record<TannoyKind, number> = {
	start: 3,
	hit: 1,
	hitSolo: 1,
	heavy: 2,
	ko: 4,
	koSolo: 4,
	thrown: 4,
	thrownSolo: 4,
	penguin: 3,
	penguinHit: 1,
	lightLoose: 1,
	lightCrash: 1,
	bombLit: 1,
	bombBlast: 1,
	pickFika: 1,
	comeback: 3,
	pickHammer: 1,
	pickHelmet: 1,
	pickGlove: 1,
	pickSpring: 1,
	pickTurbo: 1,
	pickShield: 1,
	pickBucket: 2,
	pickSword: 1,
	swordPoke: 3,
	chairIn: 3,
	pickChair: 3,
	chairSmack: 4,
	chairGone: 1,
	banana: 2,
	iceSpill: 1,
	shieldBlock: 2,
	low: 2,
	lead: 2,
	time60: 3,
	time30: 3,
	time10: 3,
	lastTwo: 3,
	winnerStanding: 5,
	winnerLastOut: 5,
	winnerPoints: 5,
	winnerClose: 5,
	soloLasted: 5,
	soloStanding: 5,
	draw: 5,
	filler: 0,
	fillerName: 0,
	fillerPair: 0,
}

const LINES: Record<TannoyKind, string[]> = {
	start: [
		'Ladies and gentlemen, boys and girls: let’s get ready to scoop!',
		'Welcome to the ring. Please keep arms, legs and dignity inside at all times.',
		'The bell has gone. Please do not panic. Panic quietly.',
		'Round one! Fight! Or at least have a good jog about.',
	],
	hit: [
		'Ooh, {b} has given {a} a proper telling off!',
		'{a} did not see {b} coming. Nobody did, to be fair.',
		'That one will leave a mark, {a}!',
		'{b} with a lovely bit of work there.',
		'And {a} is having a lie down, courtesy of {b}.',
		'Fair play to {b}. Poor old {a}.',
		'{b} says hello to {a}, rather firmly.',
		'Somebody fetch {a} a plaster.',
		'A stern word from {b}, and {a} is listening.',
		'{a} has been introduced to {b}’s elbow.',
	],
	hitSolo: [
		'Ouch! That looked like it hurt, {a}.',
		'{a} takes one on the chin.',
		'And {a} has been knocked about a bit.',
		'Not {a}’s best moment.',
		'{a} is seeing little stars. Pretty ones, though.',
		'Hang in there, {a}!',
	],
	heavy: [
		'Oh, that was a big one!!!',
		'Did you see that? Nobody saw that. Replay that!',
		'The crowd are on their feet for that one!',
		'Crikey! My tea nearly spilled.',
		'That is going to be on the highlights reel.',
		'Absolute scenes, ladies and gentlemen.',
	],
	ko: [
		'And {a} is down! {b} gets the knockout!',
		'That’s the end of {a}. Lovely work, {b}.',
		'{a} has had enough! Thank you, {b}!',
		'Out cold!!! {b} has taken {a} out!',
		'Goodnight, {a}. {b} turned the lights out.',
	],
	koSolo: [
		'{a} is out! Down for the count!',
		'And that’s {a} finished. Somebody pass the fika.',
		'{a} has left the building. Well, lain down in it.',
		'The referee waves it off. {a} is done!',
	],
	thrown: [
		'And {a} is out of the ring! {b} sent them flying!',
		'Over the top rope goes {a}!!! Thank you, {b}!',
		'{b} has sent {a} to the cheap seats!',
		'Goodbye, {a}! {b} says mind the barrier!',
	],
	thrownSolo: [
		'{a} has left the ring, rather quickly!',
		'Over the ropes goes {a}! That’s a long way down.',
		'{a} is out! Please collect them from the front row.',
		'Is it a bird? Is it a plane? No, it’s {a}.',
	],
	penguin: [
		'Look out! It’s El Pingüino!',
		'El Pingüino has entered the ring! Nobody invited him!',
		'Here comes the penguin! Mind your ankles!',
		'Ladies and gentlemen, the one, the only, El Pingüino!!!',
		'Beware the belly slide!',
	],
	penguinHit: [
		'{a} has been bowled over by a penguin. Happens to us all.',
		'El Pingüino sends {a} spinning!',
		'{a} loses to a penguin on a tummy. Think about that.',
	],
	lightLoose: [
		'Something’s rattling up on the rig. Health and safety will be furious.',
		'A light is coming loose. Everyone remain calm, and look up.',
		'That light was not meant to wobble like that.',
	],
	lightCrash: [
		'Crash! Somebody is getting a light bulb moment!',
		'And down comes the lighting. Terribly sorry about that.',
		'The rigging has had a bit of a moment, I’m afraid.',
	],
	bombLit: [
		'There’s a bomb in the ring. Yes, a bomb. Carry on.',
		'I’d move away from that, if I were you. Not that I’m there.',
		'Tick tock, tick tock. Mind the bomb!',
		'Someone has left a bomb lying about. Rude.',
	],
	bombBlast: [
		'Boom! Right, that’s the bomb dealt with.',
		'And that is why we do not touch bombs, children.',
		'Kaboom! Ears ringing yet?',
	],
	pickFika: [
		'{a} is having a fika break. Very civilised.',
		'{a} grabs a cinnamon bun. Excellent decision.',
		'A bun for {a}! That’s some healing.',
		'{a} has found the snack table.',
	],
	comeback: [
		'{a} is back in this! Never count them out!',
		'What a comeback from {a}!',
		'{a} was down but not out. Quite a bun.',
	],
	pickHammer: [
		'{a} has picked up a hammer. Oh dear.',
		'Bonk time! {a} has the hammer!',
		'Somebody gave {a} a mallet. Brilliant.',
	],
	pickHelmet: [
		'{a} has put on a helmet. Sensible.',
		'Metal head! {a} is nearly bulletproof.',
		'{a} is looking very shiny up top.',
	],
	pickGlove: [
		'{a} has pulled on a boxing glove! Duck!',
		'A glove for {a}! Somebody is going to get punched.',
		'Put your hands up for {a}’s boxing glove!',
	],
	pickSpring: [
		'{a} has spring shoes! Mind the ceiling!',
		'Boing, boing! {a} is bouncing about!',
		'{a} has gone for the high jump.',
	],
	pickTurbo: [
		'{a} has downed an energy drink! Watch out!',
		'Turbo mode for {a}! Hold onto your hats!',
		'{a} is going at double speed. Somebody stop them!',
	],
	pickShield: [
		'{a} has a shield up! Try hitting that!',
		'A big bubble for {a}. Very protective.',
		'{a} is safe for now, in a lovely blue bubble.',
	],
	pickSword: [
		'{a} has a sword on their head! Nobody jump on {a}!',
		'En garde! {a} is wearing a sword. As a hat.',
		'{a} has gone pointy. Look but don’t land.',
	],
	swordPoke: [
		'{a} jumped on {b}’s sword!!! Ouch!',
		'Right on the point! {a} should have looked first.',
		'{a} lands on {b}’s sword. That’s why it’s there!',
		'Never jump on a sword, {a}. Never!',
	],
	chairIn: [
		'Somebody has thrown a chair into the ring! That is not allowed. Probably.',
		'A wooden chair! Where did that come from?',
		'Oh no. Oh yes. It’s a chair!',
	],
	pickChair: [
		'{a} has the chair! Everybody run!',
		'{a} is holding a chair over their head. This won’t end well.',
		'Hit ’em with the chair!!!',
	],
	chairSmack: [
		'{b} hits {a} with the chair! Right into the camera!!!',
		'Thwack! {a} has gone straight into the camera!',
		'Somebody get the camera a new lens. {a} is stuck to it.',
		'{b} with the chair! {a} has left the building. Through the lens.',
	],
	chairGone: [
		'{a} didn’t use the chair. Health and safety are very relieved.',
		'And the chair has been confiscated. Thank goodness.',
	],
	pickBucket: [
		'{a} has a bucket on their head! Slow down there!',
		'Bucket head! {a} is plodding about in the dark.',
		'Who put a bucket on {a}? Bring it back, it’s for the mop.',
	],
	banana: [
		'{a} has slipped on a banana! A classic.',
		'Banana peel! {a} goes for a skate.',
		'Oh, {a}, you didn’t look down. Never look down. Always look down.',
	],
	iceSpill: [
		'A bucket of ice has gone over. Mind your footing!',
		'Ice on the mat! Everybody grab a pair of skates!',
		'Cold snap in the ring. Brrr!',
	],
	shieldBlock: [
		'Blocked! {a}’s shield has done its job.',
		'{a} shrugs it off with a bubble. Cheeky.',
		'The shield holds! {a} is still smiling.',
	],
	low: [
		'{a} is hanging on by a thread!',
		'{a} is nearly out. Somebody call for a fika.',
		'One more good hit and {a} is gone!',
		'{a} is looking a bit wobbly there.',
	],
	lead: [
		'{a} takes the lead!',
		'It’s {a} out in front now.',
		'{a} is out in front, for the moment.',
		'A change at the top. {a} leads!',
	],
	time60: [
		'One minute left. Make it count, {a} is in front.',
		'Sixty seconds to go. {a} leads, but it’s all to play for.',
	],
	time30: [
		'Thirty seconds, everybody. {a} is ahead.',
		'Half a minute left. Anyone can win it!',
	],
	time10: [
		'Ten seconds! Ten! {a} is in front!',
		'Ten seconds to go! Nobody blink!!!',
	],
	lastTwo: [
		'Down to the last two! Who wants it more?',
		'It’s a showdown!!! Two left in the ring.',
		'Two wrestlers left. Place your bets, please.',
	],
	// The wrap-up, after the bell: who won, and how.
	winnerStanding: [
		'And the winner is {a}! Last one standing!',
		'{a} is the last one standing! What a champion!',
		'It’s all over! {b} was the last to fall, and {a} takes the crown!',
		'Nobody left but {a}! Champion of the ring!!!',
		'{a} wins it! {b} put up a fight, but {a} saw them off.',
	],
	winnerLastOut: [
		'Everybody’s down! {a} went last, so {a} takes the crown!',
		'Nobody left standing! But {a} lasted longest. Champion!',
		'They’ve all gone! {a} hung on the longest, and wins it!',
	],
	winnerPoints: [
		'That’s the bell! The judges have made their decision: {a} wins it!',
		'Time’s up! The judges have spoken, and it’s {a}!',
		'The clock beats everyone, and the judges give it to {a}.',
		'Ding ding! The judges’ decision is in: {a} is champion!',
	],
	winnerClose: [
		'Time’s up, and the judges give it to {a} over {b}! Too close!',
		'By a whisker! The judges pick {a} over {b}.',
		'Photo finish! The judges have it {a}, just ahead of {b}!',
	],
	soloLasted: [
		'{a} lasted {t} in the ring. A brave effort!',
		'And {a} is done, after {t}. Not bad at all.',
		'{t} in there for {a}. The crowd salute you.',
	],
	soloStanding: [
		'{a} is still standing at the bell! Unbeatable!',
		'The bell! And {a} is still on their feet!',
	],
	// And what stood out.
	draw: [
		'And that’s the bell. A very sporting finish!',
		'Well, that was something. Thank you all for coming.',
	],
	filler: [
		'Would the owner of a blue bicycle please move it. It is blocking the ring.',
		'The bar is now open. The bar is a table with a kettle on it.',
		'Reminder: no flash photography. The crowd are not listening.',
		'Please do not feed the penguin. He has had his tea.',
		'Cinnamon buns are available at the concession stand. They are all gone.',
		'Fans in the front row are reminded that their elbows are not for fighting.',
		'We have lost a small child. It is the referee. Please return him.',
		'Please note the ring is not responsible for lost hats, dignity or ankles.',
		'Today’s match is brought to you by sensible footwear.',
		'Remember: if you can read this sign, you are standing too close.',
		'Can the person who brought a trumpet please put it away.',
		'Is this microphone on? Testing. One, two. One, two.',
		'Please keep your feet off the ropes. They have been through a lot.',
		'A reminder that the ring is cleaned weekly. It has not been cleaned this week.',
		'Anyone seen a lost glove? Left hand? Slightly bashed?',
		'The next parkrun is on Saturday. Anyone for a gentle jog?',
		'Lovely weather we’re having, indoors.',
		'Cheeky, cheeky stuff, ladies and gentlemen.',
		'Tea and biscuits for the winner. Biscuits not guaranteed.',
		'It’s all kicking off down there. In a friendly way.',
		'If the lights go out, that’s fine. That’s just the show.',
		'Please remember to stretch. It is too late now, but still.',
		'We have a lovely crowd tonight. Mostly standing.',
		'Hot dogs are available. They are not hot. Or dogs.',
		'Could everyone please stop falling over. Thank you.',
	],
	fillerName: [
		'{a} is looking very determined down there.',
		'Keep an eye on {a}. They’re up to something.',
		'{a}, your shoelace is undone. Not really. Gotcha.',
		'Is that {a} having a little rest? It’s a boxing ring, not a sofa.',
		'{a} is doing very well, for someone with their eyes shut.',
		'A big hello to {a}’s mum, who’s watching at home.',
		'Don’t mess with {a}. Well, you can. Everyone is.',
		'{a} is warming up nicely. Gentle laps of the ring.',
		'There goes {a}, bobbing and weaving. Mostly bobbing.',
		'{a} has the look of a champion. Or someone who needs the loo.',
		'Somebody has been training. I’m looking at you, {a}.',
		'Stay hydrated, {a}!',
		'Great hair, {a}. Terrible footwork, but great hair.',
		'{a} is a bit quiet. Planning something, I’ll bet.',
		'Come on, {a}! Show us what you’ve got!',
		'{a}’s fan club has arrived. It is a single pigeon.',
		'It’s a nice night for it, {a}.',
		'I have a good feeling about {a}. Or a bad one, I forget.',
		'Please don’t panic, {a}. Do panic a bit though.',
		'Eyes up, {a}!',
	],
	fillerPair: [
		'{a} and {b} are circling each other. Very dramatic.',
		'Keep {a} and {b} apart, if you can.',
		'It’s {a} versus {b}, and nobody is sure who’s winning.',
		'{a} has a bone to pick with {b}. Probably a fika-based one.',
		'Will it be {a} or {b}? I’m torn. I’ll flip a coin.',
		'{a} and {b} are not talking. They’re too busy.',
	],
}

/** What's filled into a line: names, `a` and `b`; numbers, `n` and `m`; and a time, `t`. */
export type TannoyVars = Partial<Record<'a' | 'b' | 'n' | 'm' | 't', string>>

/** How long a line stays up, and the least between one and the next. */
export const TANNOY_FOR = 220
export const TANNOY_GAP = 200

/** The tannoy for one game: what's said, when, and which lines are left. */
export function createTannoy() {
	const bags = new Map<TannoyKind, string[]>()
	let lastSaid = -9999
	let lastPriority = 0
	let lastKind: TannoyKind | undefined
	/** Something that couldn't be said straight away, held a moment. */
	let pending: { kind: TannoyKind; text: string; at: number } | undefined
	let nextFiller = 400
	const shuffle = <T>(list: T[]) => {
		const out = [...list]
		for (let i = out.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1))
			;[out[i], out[j]] = [out[j], out[i]]
		}
		return out
	}
	/** The next line of `kind` from its bag, refilled when it's run out. */
	function draw(kind: TannoyKind, last?: string) {
		let bag = bags.get(kind)
		if (!bag || bag.length === 0) {
			bag = shuffle(LINES[kind])
			// Not the one just said, again, as the bag's refilled.
			if (bag.length > 1 && bag[bag.length - 1] === last) bag.reverse()
			bags.set(kind, bag)
		}
		return bag.pop() as string
	}
	let lastText = ''
	const fill = (text: string, vars: TannoyVars) =>
		text.replace(
			/\{([abnmt])\}/g,
			(_, key: keyof TannoyVars) =>
				vars[key] ?? (key === 'a' || key === 'b' ? 'someone' : ''),
		)

	return {
		/**
		 * Say something of `kind` about `a` (and `b`), at tick `now`, if it's
		 * time. Returns the line if it's said now, else holds it to be said
		 * shortly, if it matters.
		 */
		say(
			now: number,
			kind: TannoyKind,
			a?: string,
			b?: string,
		): string | undefined {
			const priority = TANNOY_PRIORITY[kind]
			const since = now - lastSaid
			const quiet = since >= TANNOY_GAP
			const cutsIn = priority > lastPriority && since >= 70
			if (!quiet && !cutsIn) {
				if (
					priority >= 2 &&
					(!pending || TANNOY_PRIORITY[pending.kind] <= priority)
				)
					pending = {
						kind,
						text: fill(draw(kind, lastText), { a, b }),
						at: now,
					}
				return undefined
			}
			const text = fill(draw(kind, lastText), { a, b })
			return this.commit(now, kind, text)
		},
		/** A line of `kind`, filled in, for the wrap-up: not said yet. */
		line(kind: TannoyKind, vars: TannoyVars) {
			return fill(draw(kind, lastText), vars)
		},
		/** Said it: remembered, and the filler's timer pushed back. */
		commit(now: number, kind: TannoyKind, text: string) {
			lastSaid = now
			lastPriority = TANNOY_PRIORITY[kind]
			lastKind = kind
			lastText = text
			pending = undefined
			nextFiller = now + 360 + Math.floor(Math.random() * 240)
			return text
		},
		/** Each tick: a held line, once it's time; or, in a lull, filler. */
		tick(
			now: number,
			names: () => { a: string; b?: string; pair?: [string, string] },
		): string | undefined {
			if (pending && now - lastSaid >= TANNOY_GAP) {
				if (now - pending.at > 150) pending = undefined
				else return this.commit(now, pending.kind, pending.text)
			}
			if (now < nextFiller || now - lastSaid < TANNOY_GAP) return undefined
			const who = names()
			const roll = Math.random()
			if (roll < 0.5 || !who.a) {
				return this.commit(now, 'filler', draw('filler', lastText))
			}
			if (roll < 0.9 || !who.pair)
				return this.commit(
					now,
					'fillerName',
					fill(draw('fillerName', lastText), { a: who.a }),
				)
			return this.commit(
				now,
				'fillerPair',
				fill(draw('fillerPair', lastText), {
					a: who.pair[0],
					b: who.pair[1],
				}),
			)
		},
		get lastKind() {
			return lastKind
		},
	}
}

/** How many lines there are in all. */
export const TANNOY_LINES = Object.values(LINES).reduce(
	(n, lines) => n + lines.length,
	0,
)
