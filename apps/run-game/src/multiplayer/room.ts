import { createSignal } from 'scoopjs'
import { createStore, flush, onCleanup } from 'solid-js'
import { TICK_MS } from '../game/constants'
import type { Hat } from '../game/hats'
import { TEAM_COLOURS } from '../game/teams'
import {
	type Action,
	type Controls,
	NOTHING_HELD,
	gamepadControls,
	keyboardControls,
	touchControls,
	unpackControls,
} from '../input'
import { UNLOCKABLES, bonusRunner, unlockedRunners } from '../runners/bonus'
import { type CustomRunner, customRunners } from '../runners/customRunners'
import {
	CLUB,
	MEMBERS,
	type Playable,
	customPlayable,
} from '../runners/playable'
import { effectsOn, musicOn, showsArrows, voiceOn } from '../saved/settings'
import { openRoom } from './connection'
import { OFFICIAL_MAX_PLAYERS, maxPlayers } from './maxPlayers'
import {
	type Choosing,
	type GameMode,
	PLAYBACK_BEHIND_TICKS,
	type PadMessage,
	type PadMode,
	type PadView,
	type PauseItem,
	type PlayKind,
	type PlayerStatus,
	type RaceFrame,
	type RaceStart,
	type Reaction,
	type RoomMode,
	type RoomStage,
	type RoomView,
	type RoundKind,
	type TeamPlay,
	cleanPlayerName,
} from './protocol'

/** Players' colours, in the order seats get them. */
export const COLOURS = [
	'#e8423f',
	'#3f7fe8',
	'#f2c230',
	'#3fb950',
	'#a35de8',
	'#f28c28',
	'#ef6fb4',
	'#2fc6c0',
]

/**
 * Past the 8th Player (see `setMaxPlayers`), colours of their own still:
 * the first eight's darker and lighter, then hues spread round the wheel.
 */
const MORE_COLOURS = [
	'#9c1f1c',
	'#1f4fa3',
	'#a37f12',
	'#1f7a33',
	'#6a2fa3',
	'#a3561a',
	'#ffb3d9',
	'#9ff0ec',
]

/** Colours enough for `players`: the first eight, then more (see `MORE_COLOURS`). */
export function coloursFor(players: number) {
	const all = [...COLOURS, ...MORE_COLOURS]
	for (let i = all.length; i < players; i++)
		all.push(`hsl(${Math.round((i * 137.5) % 360)}, 70%, 55%)`)
	return all
}

/**
 * How a Player plays: half of the Host's keyboard, one of its gamepads, its
 * touch screen (a phone hosting), or a phone of their own.
 */
/**
 * How a seat's played: on the big screen's keyboard (either half), a
 * gamepad, its touch screen, or a phone; or by the game, a bot making up a
 * team a Player short, in Team Mode (see `createRoom`'s `bots`).
 */
export type SeatKind = 'wasd' | 'arrows' | 'gamepad' | 'touch' | 'phone' | 'bot'

/** A Player's place in the Room, kept from Round to Round. */
export interface Seat {
	id: string
	kind: SeatKind
	/** For a gamepad, which one. */
	gamepad?: number
	/** For a phone: the device, which gets the seat back if it drops out, and its trystero peer. */
	device?: string
	peer?: string
	/** For a phone: watching the big screen, or the race on the phone too. */
	mode?: PadMode
	/** Not a phone but a computer, showing the Room as the Host does (see `RoomView`). */
	screen?: boolean
	colour: string
	/** Who they'll run as: a `Playable`'s id. */
	character?: string
	/** A phone's custom runner, which only it had until it picked it. */
	custom?: CustomRunner
	/** What they go by, if they've said: their runner's name otherwise. */
	name?: string
	ready: boolean
	/**
	 * A phone that's dropped out, and when. Its seat's kept for it, and its
	 * Player number, till it's back, unless the Room fills up meanwhile (see
	 * `LOST_SEAT_MS`).
	 */
	lostAt?: number
	/**
	 * Gone too long (see `LOST_SEAT_MS`): dropped, as far as everyone else
	 * can tell, its box empty and its runner free for anyone. Only the Host
	 * keeps it, Player number and all, for if they come back.
	 */
	dropped?: boolean
	/** Their Standings: a point for each Player they've outlasted. */
	points: number
	/**
	 * Their team, played in Team Mode: 0 red, 1 blue (see `game/teams.ts`).
	 * Given as they join, to whichever has fewer, whether it's Team Mode
	 * or not, so they're in teams as soon as it is; theirs to swap.
	 */
	team?: number
	/** Joined while a Round was on: in from the next. */
	waiting: boolean
	/**
	 * A bot, no longer needed, a team that was a Player short not short any
	 * more: sat out from now on, but kept, its points still its team's, and
	 * back, if its team's short again.
	 */
	benched?: boolean
	/** On the Podium: the hat they finished the last Round in, still on. */
	hat?: Hat
}

/**
 * How long a phone that drops out shows as reconnecting. After that it's
 * dropped (see `Seat.dropped`), as far as anyone else can see: but the
 * Host keeps its seat, its Player number and all, unless someone new joins
 * and there's no other place for them, when they get it, the longest
 * gone's first. Whoever's back gets their seat again, or if it's been
 * given away, gets back in as who they were whenever there's room, on a
 * new number. Dropped as a Round starts, they sit it out.
 */
export const LOST_SEAT_MS = 60_000
/** How long an ended Room waits for every phone to hear so, before it's left. */
const END_GRACE_MS = 800
/** How often phones are told what to show, even when nothing's changed. */
const VIEW_EVERY_MS = 250
/** How often each phone's asked how long its messages take, and how many of the latest answers are kept. */
const PING_EVERY_MS = 2000
const PINGS_KEPT = 5
/** The most anyone's presses are taken to be behind, in ticks: more, and it's not lag, it's a bad connection. */
const MOST_LAG_TICKS = 30

/**
 * Who's unlocked for a Room hosted here: everyone, if it takes more than 8
 * (see `setMaxPlayers`), as nobody can run as someone already picked, and
 * there are only 16 in the club; or anyone unlocked here.
 */
const roomUnlocked = () =>
	maxPlayers() > OFFICIAL_MAX_PLAYERS ? UNLOCKABLES : unlockedRunners()

/**
 * The Host's own custom runners, then anyone unlocked here (or everyone,
 * in a big Room: see `roomUnlocked`), then the club: who a Local Player
 * can be.
 */
export const localCharacters = (): Playable[] => [
	...customRunners().map(customPlayable).reverse(),
	...roomUnlocked(),
	...CLUB,
]

/**
 * What a seat's Player goes by, wherever they're named (in the lobby, over
 * their head, the Results, on the Podium): what they've said, or "Player 2"
 * by their `number`, the same whichever runner they pick.
 */
export const seatName = (seat: Seat, number: number) =>
	seat.name?.trim() || `Player ${number}`

/**
 * Who a seat's Player runs as, if they've picked: called what they go by,
 * if they've said. Shown, a Player's named by `seatName`, not by this.
 */
export function seatPlayable(seat: Seat): Playable | undefined {
	const runner = seatRunner(seat)
	return runner && seat.name ? { ...runner, name: seat.name } : runner
}

function seatRunner(seat: Seat): Playable | undefined {
	if (!seat.character) return undefined
	if (seat.custom) return { ...customPlayable(seat.custom), id: seat.character }
	return (
		MEMBERS.find((m) => m.id === seat.character) ??
		// Unlocked on their phone, if not here.
		bonusRunner(seat.character) ??
		localCharacters().find((c) => c.id === seat.character)
	)
}

export const seatLabel = (seat: Seat) =>
	seat.kind === 'wasd'
		? 'WASD'
		: seat.kind === 'arrows'
			? '← ↑ →'
			: seat.kind === 'gamepad'
				? `Pad ${(seat.gamepad ?? 0) + 1}`
				: seat.kind === 'touch'
					? 'Touch'
					: seat.kind === 'bot'
						? 'Bot'
						: seat.mode === 'remote'
							? 'Remote'
							: seat.screen
								? 'Keyboard'
								: 'Phone'

/**
 * A Room, run by this device as its Host: who's in it, how they're playing,
 * and its Phone Controllers, over trystero. The Round itself is the Party's;
 * this only knows the seats, and tells phones what to show.
 */
export function createRoom(code: string) {
	const [seats, setStore] = createStore<Seat[]>([])
	/**
	 * A write to the seats, there to read at once: the Room reads them straight
	 * back, and tells the phones from what it reads. (Solid holds a store's
	 * writes till it next flushes.)
	 */
	const setSeats = (change: (all: Seat[]) => void) => {
		setStore(change)
		flush()
	}
	const [stage, setStage] = createSignal<RoomStage>('lobby')
	const [paused, setPaused] = createSignal(false)
	/** A Round on its start screen: its Starter's Player number (see `PadView`). */
	const [waitingForStarter, setWaitingForStarter] = createSignal<number>()
	const [course, setCourse] = createSignal('')
	/** The Round on, or just had, if it's a minigame: its name, what to do in it and how it's played, for phones and remote screens; and whether it has Voice, for the Starter's pause menu. */
	const [minigame, setMinigame] = createSignal<{
		name: string
		tagline: string
		goals: string[]
		voiced?: boolean
		arrowLook?: 'rock'
	}>()
	/** How each seat's doing in the Round, for their phone, and the buttons they've to play with: the Party says. */
	let statusOf: (seat: Seat) =>
		| {
				status: PlayerStatus
				place?: number
				of?: number
				buttons?: Action[]
		  }
		| undefined = () => undefined

	/** The lobby, for its Starter's phone: the Party says. */
	let lobby: () => {
		roomMode: RoomMode
		gameMode: GameMode
		roundKind: RoundKind
		teamPlay: TeamPlay
		canStart: boolean
		why: string
	} = () => ({
		roomMode: 'backyard',
		gameMode: 'scoop',
		roundKind: 'races',
		teamPlay: 'free',
		canStart: false,
		why: '',
	})
	/** What the Starter's asked for: the Party does it. Start says whether it's starting. */
	let onStarter: {
		start: () => boolean
		cancel: () => void
		roomMode: (mode: RoomMode) => void
		gameMode: (mode: GameMode) => void
		roundKind: (kind: RoundKind) => void
		teamPlay: (play: TeamPlay) => void
		/** Calling a Backyard Ultra, between Rounds. */
		finish: () => void
		/** Leaving the Podium for the lobby. */
		lobby: () => void
		/** On to the next Round now, between Rounds, not waiting. */
		next: () => void
		/** Pausing the Round, or carrying on. */
		pause: (paused: boolean) => void
		/** Something from the pause menu. */
		menu: (item: PauseItem) => void
	} = {
		start: () => false,
		cancel: () => {},
		roomMode: () => {},
		gameMode: () => {},
		roundKind: () => {},
		teamPlay: () => {},
		finish: () => {},
		lobby: () => {},
		next: () => {},
		pause: () => {},
		menu: () => {},
	}
	/** Pick and Choose: who's picking the next course, and the courses' names; the Party says. */
	let choosing: () =>
		| { choosing: Choosing; courses: string[]; minigames: number[] }
		| undefined = () => undefined
	/** Whoever's picking having picked: the Party checks it's them. */
	let onChoose: (seatId: string, course: number) => void = () => {}
	/** Whoever's picking, picking races or minigames first: the Party checks it's them. */
	let onChooseKind: (seatId: string, kind?: PlayKind) => void = () => {}
	/** Someone watching the Round sending a reaction: the Party checks they're watching. */
	let onReact: (seatId: string, reaction: Reaction) => void = () => {}
	/** Whether a seat's watching the Round, for reacting to it: the Party says. */
	let canReact: (seatId: string) => boolean = () => false
	/** And whether, out, they still move about in it: the Party says. */
	let stillMoves: (seatId: string) => boolean = () => false

	/** What the Host's screens show, for computers that have joined: the Party says. */
	let screenView: () => Omit<RoomView, 'seats' | 'starter'> = () => ({
		canStart: false,
		waitingFor: '',
		placings: [],
		next: '',
		nextIn: 0,
	})

	/** How far through its go the Room is: the Party says. */
	let progress: () => { round: number; rounds?: number } = () => ({
		round: 0,
	})

	/** What each phone's holding, as it last said. */
	const held = new Map<string, Controls>()
	/** How long each phone's messages take there and back, in ms, by seat: the latest few times it was asked. */
	const pings = new Map<string, number[]>()
	/**
	 * Everyone who's left the Room, or dropped out of it for good, as they
	 * were, by their seat's id: their points kept, for the Standings and
	 * the Podium, and so coming back (the same device) gets them back, and
	 * who they were running as too.
	 */
	const departed = new Map<string, Seat>()
	/**
	 * Team Mode's bots: each making up a team a Player short, the Party says
	 * which (see `Party`), the same one all through a go. Not in the Room's
	 * seats: nobody's playing them, so they're nobody's to ready, or start,
	 * or count towards how many can join. Benched ones too, for their points.
	 */
	const [bots, setBots] = createSignal<Seat[]>([])
	/** Those that count for the Standings: playing, or with points to their name. */
	const scoringBots = () => bots().filter((b) => !b.benched || b.points > 0)

	const room = openRoom(code)
	const view = room.action<PadView>('view')
	const pad = room.action<PadMessage>('pad')
	const input = room.action<number>('input')
	const race = room.action<RaceStart>('race')
	const frame = room.action<RaceFrame>('frame')
	/** Told when a phone starts watching on its own screen, to catch it up on the race. */
	let onWatch: (peer: string) => void = () => {}

	/** Phones playing remotely: the race is sent to them. Waiting ones too, to watch. */
	const watchers = () =>
		seats.flatMap((s) =>
			s.kind === 'phone' && s.mode === 'remote' && s.peer ? [s.peer] : [],
		)

	const seatOf = (peer: string) => seats.find((s) => s.peer === peer)
	/**
	 * The Starter: the first Player in the Room who's still in it, however
	 * they're playing. They choose how it goes, and start it: it never
	 * starts by itself. Dropping out or leaving hands it to the next.
	 */
	const starter = (): Seat | undefined => seats.find((s) => !s.lostAt)
	const update = (id: string, change: (seat: Seat) => void) =>
		setSeats((all) => {
			const seat = all.find((s) => s.id === id)
			if (seat) change(seat)
		})

	/** A colour nobody has, but `seat`. */
	const freeColour = (seat?: Seat) =>
		coloursFor(maxPlayers()).find(
			(c) => !seats.some((s) => s !== seat && s.colour === c),
		) ?? COLOURS[0]

	/** The team with fewer on it, but `seat`: red, if they're level. */
	const freeTeam = (seat?: Seat) => {
		const on = TEAM_COLOURS.map(
			(_, team) =>
				seats.filter((s) => s !== seat && !s.dropped && s.team === team).length,
		)
		return on.indexOf(Math.min(...on))
	}

	/** Picked by anyone but `seat`: not by anyone dropped, whose runner's free. */
	const taken = (seat?: Seat) =>
		seats
			.filter((s) => s !== seat && s.character && !s.dropped)
			.map((s) => s.character as string)

	function addSeat(
		seat: Omit<Seat, 'colour' | 'points' | 'ready' | 'waiting'>,
	) {
		// Full: the seat of whoever's been gone longest, if they're dropped,
		// given to them in its place, its Player number too.
		const given =
			seats.length < maxPlayers()
				? undefined
				: seats
						.filter((s) => s.dropped)
						.sort((a, b) => (a.lostAt ?? 0) - (b.lostAt ?? 0))[0]
		if (seats.length >= maxPlayers() && !given) return undefined
		if (given) depart(given)
		// Back again: their points, and who they were, if nobody's taken them since.
		const was = departed.get(seat.id)
		departed.delete(seat.id)
		const character =
			was?.character && !taken(given).includes(was.character)
				? was.character
				: undefined
		const added: Seat = {
			...seat,
			colour:
				was && !seats.some((s) => s !== given && s.colour === was.colour)
					? was.colour
					: freeColour(given),
			points: was?.points ?? 0,
			// Back again: on the team they were on. New: on whichever has fewer.
			team: was?.team ?? freeTeam(given),
			name: seat.name ?? was?.name,
			ready: false,
			waiting: stage() !== 'lobby' && stage() !== 'starting',
			...(character ? { character, custom: was?.custom } : {}),
		}
		// On the end, with the next number: or in the seat they were given.
		// Nobody else's number ever changes for it.
		setSeats((all) => {
			const at = given ? all.findIndex((s) => s.id === given.id) : -1
			if (at >= 0) all[at] = added
			else all.push(added)
		})
		return added
	}

	/**
	 * `seat` kept, as they were, for the Standings and for coming back: a
	 * phone always, so the same device is the same Player when it's back.
	 */
	function depart(seat: Seat) {
		held.delete(seat.id)
		if (seat.character || seat.points || seat.device)
			departed.set(seat.id, {
				...seat,
				peer: undefined,
				lostAt: undefined,
				dropped: undefined,
				ready: false,
			})
	}

	function removeSeat(id: string) {
		const seat = seats.find((s) => s.id === id)
		if (seat) depart(seat)
		setSeats((all) => {
			const at = all.findIndex((s) => s.id === id)
			if (at >= 0) all.splice(at, 1)
		})
	}

	/**
	 * Everyone in this go, still here or not, for the Standings: whoever's
	 * left keeps their points on them.
	 */
	const everyone = (): Seat[] => [
		// Not anyone dropped with nothing to their name (see `standingsOf`).
		...seats,
		...[...departed.values()].filter(
			(gone) => gone.points > 0 && !seats.some((s) => s.id === gone.id),
		),
		...scoringBots(),
	]

	/**
	 * `character` for `seat`, if nobody else has them. A custom runner goes
	 * with its look, whoever's it is: a phone's, sent with it; or one of the
	 * Host's own, which no other screen has, or the Players on it would be
	 * nameless and invisible there, in the lobby, the Results and on the
	 * Podium.
	 */
	function pick(id: string, character: string, custom?: CustomRunner) {
		const seat = seats.find((s) => s.id === id)
		if (!seat || taken(seat).includes(character)) return false
		const own = custom
			? undefined
			: customRunners().find((r) => `custom:${r.id}` === character)
		update(id, (s) => {
			s.character = character
			s.custom = custom ?? (own && structuredClone(own))
			s.ready = false
		})
		return true
	}

	function setReady(id: string, ready: boolean) {
		update(id, (s) => {
			s.ready = ready && !!s.character
		})
	}

	const isStarter = (id: string) => starter()?.id === id
	/** `id` pressing Start: only the Starter can. Whether it's starting. */
	const startAs = (id: string) => isStarter(id) && onStarter.start()
	/** `id` stopping the countdown: only the Starter can. */
	const cancelAs = (id: string) => {
		if (isStarter(id)) onStarter.cancel()
	}
	/** `id` choosing how the Room goes: only the Starter can. */
	const chooseModeAs = (id: string, mode: RoomMode) => {
		if (isStarter(id)) onStarter.roomMode(mode)
	}
	/** `id` choosing how its Rounds are raced: only the Starter can. */
	const chooseGameModeAs = (id: string, mode: GameMode) => {
		if (isStarter(id)) onStarter.gameMode(mode)
	}
	/** `id` choosing what its Rounds are: only the Starter can. */
	const chooseRoundKindAs = (id: string, kind: RoundKind) => {
		if (isStarter(id)) onStarter.roundKind(kind)
	}
	/** `id` choosing Free For All or Team Mode: only the Starter can. */
	const chooseTeamPlayAs = (id: string, play: TeamPlay) => {
		if (isStarter(id)) onStarter.teamPlay(play)
	}
	/**
	 * `id` over to `team`, in the lobby: anyone can, for themselves, any
	 * time before it's counting down to the first Round.
	 */
	const switchTeam = (id: string, team: number) => {
		if (stage() !== 'lobby' || !TEAM_COLOURS[team]) return
		update(id, (s) => {
			s.team = team
		})
	}
	/** `id` calling a Backyard Ultra between Rounds: only the Starter can. */
	const finishAs = (id: string) => {
		if (isStarter(id)) onStarter.finish()
	}
	/** `id` leaving the Podium for the lobby: only the Starter can. */
	const lobbyAs = (id: string) => {
		if (isStarter(id)) onStarter.lobby()
	}
	/** `id` going on to the next Round now: only the Starter can. */
	const nextAs = (id: string) => {
		if (isStarter(id)) onStarter.next()
	}
	/** `id` pausing the Round, or carrying on: only the Starter can. */
	const pauseAs = (id: string, paused: boolean) => {
		if (isStarter(id)) onStarter.pause(paused)
	}
	/** `id` picking from the pause menu: only the Starter can. */
	const menuAs = (id: string, item: PauseItem) => {
		if (isStarter(id)) onStarter.menu(item)
	}

	pad.on((message, peer) => {
		if (message.type === 'hello') {
			const id = `phone:${message.device}`
			const back = seats.find((s) => s.id === id)
			// What they go by, as the device has it saved: blank, their runner's name.
			const said = message.name !== undefined
			const name = cleanPlayerName(message.name ?? '') || undefined
			if (back) {
				// Dropped meanwhile, and someone else has picked their runner:
				// they pick again.
				const lostRunner =
					back.dropped &&
					!!back.character &&
					taken(back).includes(back.character)
				update(id, (s) => {
					s.peer = peer
					s.lostAt = undefined
					s.dropped = undefined
					if (lostRunner) {
						s.character = undefined
						s.custom = undefined
					}
					s.mode = message.mode
					s.screen = message.screen
					if (said) s.name = name
				})
			} else if (
				!addSeat({
					id,
					kind: 'phone',
					device: message.device,
					peer,
					mode: message.mode,
					screen: message.screen,
					name,
				})
			)
				view.send(fullView(), peer)
			tellPhones()
			if (message.mode === 'remote' && seatOf(peer)) onWatch(peer)
			return
		}
		const seat = seatOf(peer)
		if (!seat) return
		if (message.type === 'pick') {
			// A custom runner's theirs: its id is the device's too, so two
			// phones' runners can't clash.
			const character = message.custom
				? `custom:${seat.device}:${message.custom.id}`
				: message.character
			pick(seat.id, character, message.custom)
		}
		if (message.type === 'name')
			update(seat.id, (s) => {
				s.name = cleanPlayerName(message.name) || undefined
			})
		if (message.type === 'mode') {
			update(seat.id, (s) => {
				s.mode = message.mode
			})
			if (message.mode === 'remote') onWatch(peer)
		}
		if (message.type === 'ready') setReady(seat.id, message.ready)
		if (message.type === 'start') startAs(seat.id)
		if (message.type === 'cancel') cancelAs(seat.id)
		if (message.type === 'roomMode') chooseModeAs(seat.id, message.mode)
		if (message.type === 'gameMode') chooseGameModeAs(seat.id, message.mode)
		if (message.type === 'roundKind') chooseRoundKindAs(seat.id, message.kind)
		if (message.type === 'teamPlay') chooseTeamPlayAs(seat.id, message.play)
		if (message.type === 'team') switchTeam(seat.id, message.team)
		// Missed the start of the Round: sent it again, and caught up.
		if (message.type === 'resync') onWatch(peer)
		if (message.type === 'finish') finishAs(seat.id)
		if (message.type === 'lobby') lobbyAs(seat.id)
		if (message.type === 'next') nextAs(seat.id)
		if (message.type === 'pause') pauseAs(seat.id, message.paused)
		if (message.type === 'menu') menuAs(seat.id, message.item)
		if (message.type === 'choose') onChoose(seat.id, message.course)
		if (message.type === 'chooseKind') onChooseKind(seat.id, message.kind)
		// Up the big screen, and nothing for phones to hear about.
		if (message.type === 'react') return onReact(seat.id, message.reaction)
		if (message.type === 'leave') removeSeat(seat.id)
		tellPhones()
	})

	input.on((bits, peer) => {
		const seat = seatOf(peer)
		if (seat) held.set(seat.id, unpackControls(bits))
	})

	// Every phone asked, every so often, how long its messages take.
	const pinger = window.setInterval(() => {
		for (const seat of seats) {
			const { id, peer } = seat
			if (seat.kind !== 'phone' || !peer) continue
			void room.ping(peer).then((ms) => {
				if (ms === undefined || !Number.isFinite(ms)) return
				const kept = [...(pings.get(id) ?? []), ms].slice(-PINGS_KEPT)
				pings.set(id, kept)
			})
		}
	}, PING_EVERY_MS)

	room.onPeerLeave((peer) => {
		const seat = seatOf(peer)
		if (!seat) return
		held.delete(seat.id)
		pings.delete(seat.id)
		update(seat.id, (s) => {
			s.peer = undefined
			s.lostAt = Date.now()
		})
	})

	const fullView = (): PadView => ({
		full: true,
		mode: 'controller',
		number: 0,
		colour: '#888',
		ready: false,
		taken: [],
		stage: stage(),
		status: 'picking',
		points: 0,
		paused: false,
		course: course(),
		roomMode: lobby().roomMode,
		gameMode: lobby().gameMode,
		roundKind: lobby().roundKind,
		teamPlay: lobby().teamPlay,
		isStarter: false,
		...progress(),
	})

	function viewFor(seat: Seat): PadView {
		const round = statusOf(seat)
		const inLobby = stage() === 'lobby' || stage() === 'starting'
		const first = inLobby ? starter() : undefined
		const picking = choosing()
		const you = picking?.choosing.seat === seat.id
		return {
			...(first === seat
				? { starter: lobby() }
				: first
					? { starterNumber: seats.indexOf(first) + 1 }
					: {}),
			mode: seat.mode ?? 'controller',
			number: seats.indexOf(seat) + 1,
			colour: seat.colour,
			character: seat.character,
			name: seat.name,
			ready: seat.ready,
			taken: taken(seat),
			unlocked: roomUnlocked().map((runner) => runner.id),
			hostRunners: customRunners(),
			stage: stage(),
			status:
				round?.status ??
				(!seat.character
					? 'picking'
					: seat.waiting
						? 'waiting'
						: seat.ready
							? 'ready'
							: 'picking'),
			place: round?.place,
			of: round?.of,
			points: seat.points,
			paused: paused(),
			waitingForStarter: waitingForStarter(),
			course: course(),
			roomMode: lobby().roomMode,
			gameMode: lobby().gameMode,
			roundKind: lobby().roundKind,
			teamPlay: lobby().teamPlay,
			...(seat.team !== undefined ? { team: seat.team } : {}),
			...(minigame()
				? {
						minigame: minigame()?.name,
						minigameHint: minigame()?.tagline,
						...(waitingForStarter()
							? { minigameGoals: minigame()?.goals }
							: {}),
						...(minigame()?.arrowLook
							? { arrowLook: minigame()?.arrowLook }
							: {}),
					}
				: {}),
			...(round?.buttons ? { buttons: round.buttons } : {}),
			...(stage() === 'results' ? betweenRounds() : {}),
			isStarter: starter() === seat,
			...progress(),
			...(starter() === seat && stage() === 'round'
				? {
						sound: {
							effects: effectsOn(),
							music: musicOn(),
							...(minigame()?.voiced ? { voice: voiceOn() } : {}),
							arrows: showsArrows(!!minigame()),
						},
					}
				: {}),
			...(picking
				? {
						choosing: {
							...picking.choosing,
							you,
							...(you
								? { courses: picking.courses, minigames: picking.minigames }
								: {}),
						},
					}
				: {}),
			...(seat.screen ? { room: roomView() } : {}),
			...(canReact(seat.id) ? { canReact: true } : {}),
			...(stillMoves(seat.id) ? { stillMoves: true } : {}),
		}
	}

	/** The whole Room, for a computer that's joined it. */
	const roomView = (): RoomView => ({
		seats: seats.map(({ peer, device, ...seat }) => seat),
		...(scoringBots().length ? { bots: scoringBots() } : {}),
		starter: starter()?.id,
		...screenView(),
		...(choosing() ? { choosing: choosing()?.choosing } : {}),
	})

	/** Between Rounds: what's next, and in how long, as the big screen says it. */
	const betweenRounds = () => {
		const { next, nextIn } = screenView()
		return { next, nextIn }
	}

	/** Every phone told what to show. */
	function tellPhones() {
		for (const seat of seats)
			if (seat.kind === 'phone' && seat.peer)
				view.send(viewFor(seat), seat.peer)
	}
	const timer = window.setInterval(() => {
		dropLost()
		tellPhones()
	}, VIEW_EVERY_MS)

	/** Gone too long: dropped, as far as anyone else can see (see `Seat.dropped`). */
	function dropLost() {
		const now = Date.now()
		for (const seat of seats)
			if (!seat.dropped && seat.lostAt && now - seat.lostAt > LOST_SEAT_MS)
				update(seat.id, (s) => {
					s.dropped = true
					s.ready = false
				})
	}

	/** Ended, every phone told: left already, or about to be. */
	let ended = false
	function close() {
		if (ended) return
		window.clearInterval(timer)
		window.clearInterval(pinger)
		void room.leave()
	}
	onCleanup(close)
	/**
	 * Ending the Room for good: every phone told so, then a moment for that
	 * to get to them before it's left. Left with nothing said, they'd only
	 * see the big screen go quiet, and try to get back in touch with it.
	 */
	function end() {
		if (ended) return
		ended = true
		window.clearInterval(timer)
		window.clearInterval(pinger)
		for (const seat of seats)
			if (seat.kind === 'phone' && seat.peer)
				view.send({ ...viewFor(seat), ended: true }, seat.peer)
		window.setTimeout(() => void room.leave(), END_GRACE_MS)
	}

	/** What a seat's Player is holding, however they're playing. */
	function controlsFor(seat: Seat): () => Controls {
		switch (seat.kind) {
			case 'wasd':
			case 'arrows':
				return keyboardControls(seat.kind)
			case 'gamepad':
				return gamepadControls(seat.gamepad ?? 0)
			case 'touch':
				return touchControls
			case 'phone':
				return () => held.get(seat.id) ?? NOTHING_HELD
			// Played by the game, in a Round (see `Party`): on the Podium, stood still.
			case 'bot':
				return () => NOTHING_HELD
		}
	}

	/**
	 * How far behind the big screen a seat's presses are, in ticks (see
	 * `Racer['lag']`): a Phone Controller's, the time they take to get
	 * here, half a round trip; a Remote Player's, a whole one, the race
	 * going to the phone and their presses coming back, and the phone's
	 * playing it back a little behind the newest it has. On a keyboard or a
	 * gamepad, none. The middle of the latest few, so one slow one's nothing.
	 */
	function lagFor(seat: Seat): (() => number) | undefined {
		if (seat.kind !== 'phone') return undefined
		return () => {
			const times = [...(pings.get(seat.id) ?? [])].sort((a, b) => a - b)
			if (!times.length) return 0
			const trip = times[Math.floor(times.length / 2)]
			const ms =
				seat.mode === 'remote'
					? trip + (PLAYBACK_BEHIND_TICKS + 1) * TICK_MS
					: trip / 2
			return Math.min(MOST_LAG_TICKS, ms / TICK_MS)
		}
	}

	return {
		code,
		seats,
		setSeats,
		update,
		stage,
		setStage(next: RoomStage) {
			setStage(next)
			tellPhones()
		},
		paused,
		setPaused(next: boolean) {
			setPaused(next)
			tellPhones()
		},
		waitingForStarter,
		setWaitingForStarter(number: number | undefined) {
			setWaitingForStarter(number)
			tellPhones()
		},
		course,
		setCourse,
		minigame,
		setMinigame,
		taken,
		addSeat,
		removeSeat,
		everyone,
		bots,
		setBots,
		/** A fresh go: nobody who's left has points to come back to any more. */
		resetDeparted() {
			for (const [id, gone] of departed)
				departed.set(id, { ...gone, points: 0 })
		},
		pick,
		setReady,
		controlsFor,
		lagFor,
		tellPhones,
		/** A Round's begun: told to every phone watching, or to `peer`, just started watching. */
		sendRace(start: RaceStart, peer?: string) {
			const to = peer ? [peer] : watchers()
			if (to.length) race.send(start, to)
		},
		/** Where everything is in the Round, to every phone watching. */
		sendFrame(next: RaceFrame) {
			const to = watchers()
			if (to.length) frame.send(next, to)
		},
		/** What to do when a phone starts watching. */
		setOnWatch(next: (peer: string) => void) {
			onWatch = next
		},
		starter,
		startAs,
		cancelAs,
		chooseModeAs,
		chooseGameModeAs,
		chooseRoundKindAs,
		chooseTeamPlayAs,
		switchTeam,
		finishAs,
		lobbyAs,
		nextAs,
		/** Tells the Room how the lobby's going, for the Starter's phone. */
		setLobby(next: typeof lobby) {
			lobby = next
		},
		/** What to do when the Starter starts the Room, stops its countdown, chooses how it goes, calls it, or leaves the Podium. */
		setOnStarter(next: typeof onStarter) {
			onStarter = next
		},
		/** Tells the Room what its screens show, for computers that have joined. */
		setScreenView(next: typeof screenView) {
			screenView = next
		},
		/** Tells the Room how far through its go it is, for phones. */
		setProgress(next: typeof progress) {
			progress = next
		},
		/** Tells the Room who's picking the next course, in Pick and Choose, for phones. */
		setChoosing(next: typeof choosing) {
			choosing = next
		},
		/** What to do when whoever's picking the next course picks one. */
		setOnChoose(next: typeof onChoose) {
			onChoose = next
		},
		/** What to do when whoever's picking says races or minigames, in a Mixup. */
		setOnChooseKind(next: typeof onChooseKind) {
			onChooseKind = next
		},
		/** What to do when someone watching the Round sends a reaction. */
		setOnReact(next: typeof onReact) {
			onReact = next
		},
		/** Tells the Room who's watching the Round, for their phones to react with. */
		setCanReact(next: typeof canReact) {
			canReact = next
		},
		/** Tells the Room who, out, still moves about in the Round, for their phones to keep their arrows. */
		setStillMoves(next: typeof stillMoves) {
			stillMoves = next
		},
		/** Tells the Room how seats are doing in the Round, for their phones. */
		setStatusOf(next: typeof statusOf) {
			statusOf = next
		},
		close,
		end,
	}
}

export type HostRoom = ReturnType<typeof createRoom>
