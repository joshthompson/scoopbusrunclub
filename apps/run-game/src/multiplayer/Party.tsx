import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { Match, Show, Switch, createEffect, onCleanup, untrack } from 'solid-js'
import type { Hat } from '../game/hats'
import { createRaceBot } from '../game/raceBot'
import type { Racer, RacerEntry, World } from '../game/world'
import { type Controls, NOTHING_HELD } from '../input'
import { playableBy } from '../minigames'
import { playedUnlocks } from '../minigames/unlocks'
import { playMenu, playTune } from '../music/music'
import { bonusRunner } from '../runners/bonus'
import {
	effectsOn,
	musicOn,
	setEffectsOn,
	setMusicOn,
	setPlayerMarks,
	showsArrows,
} from '../saved/settings'
import { play } from '../sfx'
import { toggleVoice } from '../speech'
import { MenuBackdrop } from '../ui/MenuBackdrop'
import { Stage } from '../ui/Stage'
import { CoursePick } from './CoursePick'
import { JoinBadge } from './JoinBadge'
import { Lobby } from './Lobby'
import { type Board, boardOf } from './MinigameBoard'
import { Podium } from './Podium'
import { type Placing, Results, standingsOf } from './Results'
import { Round } from './Round'
import {
	PLAYS,
	RACES,
	minigamesFor,
	playName,
	playTuneOf,
	poolFor,
} from './plays'
import {
	type Choosing,
	type GameMode,
	type PlayKind,
	REACTIONS,
	type RoomMode,
	type RoundKind,
	type ShownReaction,
	type TeamPlay,
	newRoomCode,
} from './protocol'
import {
	LiveReactionsLayer,
	MOST_REACTIONS,
	REACTION_GAP_MS,
	REACTION_TICKS,
	REACTION_TICK_MS,
} from './reactions'
import { type Seat, createRoom, seatName, seatPlayable } from './room'
import { roomModeInfo } from './roomModes'
import { type RaceStream, createRaceStream, raceStart } from './stream'
import { balanced } from './teamBots'
import { keepScreenAwake } from './wakeLock'

/**
 * How long the lobby counts down once everyone's ready, the results stay
 * up, and in Pick and Choose, whoever's picking has to pick the next
 * course. The Podium stays up as long as everyone likes.
 */
const START_SECONDS = 3
const RESULTS_SECONDS = 8
const CHOOSE_SECONDS = 20

/**
 * A countdown's last seconds said out loud, as a Round's are: a beep for
 * each of "3", "2", "1", and a higher one for "Go!" as it runs out.
 */
function sayCountdown(left: number) {
	if (left === 0) play('go')
	else if (left > 0 && left <= 3) play('count')
}

/** At least how many other courses are raced before one comes round again, from one shuffle to the next. */
const RESHUFFLE_GAP = 5

/**
 * Two Players at least, for a Round to be worth having: one on their own,
 * for trying it out, in development or with `?solo` on the link.
 */
const MIN_PLAYERS =
	import.meta.env.DEV || new URLSearchParams(location.search).has('solo')
		? 1
		: 2

/**
 * Every one of `pool` (courses, minigames: see `PLAYS`), in a random order,
 * but none of the `recent` ones (played lately, the latest last) till at
 * least `RESHUFFLE_GAP` others have been since it was: one shuffle
 * following another, nobody's racing the same course again straight away.
 * Fewer in the pool than that, as long as can be.
 */
function shuffled(pool: number[], recent: number[] = []) {
	const order = [...pool]
	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1))
		;[order[i], order[j]] = [order[j], order[i]]
	}
	/** How many have been raced since `course` was, if it has lately: none since, the last raced. */
	const since = (course: number) => {
		const at = recent.lastIndexOf(course)
		return at < 0 ? Number.POSITIVE_INFINITY : recent.length - 1 - at
	}
	const out: number[] = []
	while (order.length) {
		const gap = Math.min(RESHUFFLE_GAP, pool.length - 1)
		const ok = order.findIndex((c) => since(c) + out.length >= gap)
		// None of them can go here yet: the one raced longest ago, then.
		const at =
			ok >= 0
				? ok
				: order.reduce(
						(best, c, i) => (since(c) > since(order[best]) ? i : best),
						0,
					)
		out.push(...order.splice(at, 1))
	}
	return out
}

/**
 * The Rounds for a go: courses, minigames (those `players` can play), or a
 * race then a minigame, by turns, as `kind` says; so many of them, as
 * `mode` says, or every course (every minigame, in a go of only them).
 * Minigames go round again, as many times as it takes, there being fewer.
 */
function lineUpFor(
	kind: RoundKind,
	mode: RoomMode,
	players: number,
	recent: number[],
) {
	const count = roomModeInfo(mode).courses
	const races = shuffled(RACES, recent)
	const games = minigamesFor(players)
	const sized = (all: number[]) => (count ? all.slice(0, count) : all)
	if (kind === 'races') return sized(races)
	if (!games.length) return kind === 'mixup' ? sized(races) : []
	/** The next minigame, a fresh shuffle of them each time they've all been. */
	let deck: number[] = []
	const out: number[] = []
	const nextGame = () => {
		if (!deck.length) deck = shuffled(games, [...recent, ...out])
		return deck.shift() as number
	}
	if (kind === 'minigames') {
		if (!count) return shuffled(games, recent)
		while (out.length < count) out.push(nextGame())
		return out
	}
	for (const race of races) out.push(race, nextGame())
	return sized(out)
}

/**
 * Multi Player, hosted on this device: a Room, its lobby, and then Round
 * after Round, as its Starter chose (see `RoomMode`), until they've all been
 * raced, or a Backyard Ultra's called, and then the Podium. Or until the Host
 * goes back to the lobby or ends it.
 */
export type { RoomMode }

export default function Party(props: { onLeave: () => void }) {
	const room = createRoom(newRoomCode())
	// The big screen, kept awake: everyone's playing on their phones, and
	// nobody touches it for a whole Round, or the Standings.
	keepScreenAwake()
	/** Everyone who's picked who they'll be, and hasn't dropped out. */
	const picked = () => room.seats.filter((s) => s.character && !s.lostAt)
	const [mode, setMode] = createSignal<RoomMode>('backyard')
	/** How its Rounds are raced: with the bus, or in Baby Mode. */
	const [gameMode, setGameMode] = createSignal<GameMode>('scoop')
	/** What its Rounds are: races, minigames, or both by turns. */
	const [roundKind, setRoundKind] = createSignal<RoundKind>('races')
	/** Whom they play for: themselves, or their team (see `TeamPlay`). */
	const [teamPlay, setTeamPlay] = createSignal<TeamPlay>('free')
	/** Played in teams: each seat's, as they race (see `Racer['team']`). */
	const teamOf = (seat: Seat) =>
		teamPlay() === 'teams' ? (seat.team ?? 0) : undefined
	// Team Mode's bots, kept making up whichever team's short, as Players
	// join, leave, pick who they'll be and swap teams: the same ones all
	// through a go (see `balanced`). A Round on keeps those it started with.
	createEffect(
		() => ({
			teams: teamPlay() === 'teams',
			// Only what it's balanced on: who they are, and their team.
			players: room.seats.map(
				(s) =>
					({
						id: s.id,
						character: s.character,
						dropped: s.dropped,
						team: s.team,
						colour: s.colour,
					}) as Seat,
			),
		}),
		({ teams, players }) => {
			const was = room.bots()
			const next = balanced(was, players, teams)
			if (JSON.stringify(next) === JSON.stringify(was)) return
			room.setBots(next)
			room.tellPhones()
		},
	)
	/** Team Mode's bots, playing: not benched. */
	const botsPlaying = () => room.bots().filter((b) => !b.benched)
	const info = () => roomModeInfo(mode())
	/** Every course raced, in the order they were, the latest last: for the next shuffle to keep clear of. */
	const raced: number[] = []
	/**
	 * How many times each course has been raced this go, by its index:
	 * shown as they're picked from, in Pick and Choose, and one at random
	 * is one of the least raced. Afresh in the lobby.
	 */
	let played = PLAYS.map(() => 0)
	/**
	 * The Rounds for a go in `mode`, as `roundKind` says: so many of them at
	 * random, or every one, shuffled. By their place in `PLAYS`.
	 */
	const coursesFor = (mode: RoomMode, recent = raced) =>
		lineUpFor(
			roundKind(),
			mode,
			Math.max(
				1,
				untrack(() => picked().length + botsPlaying().length),
			),
			recent,
		)
	const [courses, setCourses] = createSignal(coursesFor(mode()))
	/** How far through `courses` the Room's got. */
	const [courseAt, setCourseAt] = createSignal(0)
	/** The Round on, or next: a course, or a minigame. By its place in `PLAYS`. */
	const courseIndex = () => courses()[courseAt()] ?? RACES[0]
	const current = () => PLAYS[courseIndex()]
	/** How many Rounds this go has, unless it's a Backyard Ultra. */
	const roundsOf = () => (info().repeats ? undefined : courses().length)
	/** Whether this is the last course of the go: never, in a Backyard Ultra. */
	const lastCourse = () => !info().repeats && courseAt() + 1 >= courses().length
	/**
	 * The shuffle after this one, going round again, made as soon as it's
	 * asked for, so what's next can be said before it's got to.
	 */
	let upcoming: number[] | undefined
	const nextShuffle = () => {
		// What's left of this one counts as raced already: it's asked for
		// as soon as the last of it's next, before it's been raced, and
		// would otherwise come round again straight after it.
		upcoming ??= coursesFor(mode(), [
			...raced,
			...untrack(courses).slice(untrack(courseAt)),
		])
		return upcoming
	}
	/** Its courses chosen afresh: `next`, or a new shuffle. */
	const resetCourses = (next = coursesFor(mode())) => {
		upcoming = undefined
		setCourses(next)
		setCourseAt(0)
	}
	/** The course after this one: the next in the shuffle, or the first of the next shuffle. */
	const advance = () => {
		if (courseAt() + 1 < courses().length) setCourseAt(courseAt() + 1)
		else resetCourses(nextShuffle())
	}
	const nextCourseIndex = () =>
		courseAt() + 1 < courses().length
			? courses()[courseAt() + 1]
			: info().repeats
				? nextShuffle()[0]
				: undefined
	/** Pick and Choose: who picks each course, if it's that. */
	const picks = () => info().picks
	/** What's next, between Rounds. */
	const nextText = () => {
		if (picks()) {
			const id = chooser()
			const seat = id ? seatById(id) : undefined
			const who = seat
				? seatName(seat, room.seats.indexOf(seat) + 1)
				: undefined
			const ahead = pickedAhead()
			if (who && ahead !== undefined)
				return `Next: ${playName(PLAYS[ahead])} (${who}’s pick)`
			return who
				? `Next: ${who} picks the course`
				: 'Next: someone picks the course'
		}
		const next = nextCourseIndex()
		return lastCourse()
			? 'That was the last! The Podium'
			: next === undefined
				? 'Next: the Podium'
				: `Next: ${playName(PLAYS[next])}`
	}
	/** The Starter choosing how the Room goes, in the lobby: its courses chosen afresh. */
	const chooseMode = (next: RoomMode) => {
		setMode(next)
		resetCourses()
	}
	/** And what its Rounds are. */
	const chooseRoundKind = (next: RoundKind) => {
		setRoundKind(next)
		resetCourses()
	}
	/** And how they're raced: not at all, if they're all minigames, so there's no choosing it. */
	const chooseGameMode = (next: GameMode) => {
		if (roundKind() !== 'minigames') setGameMode(next)
	}
	const [roundNumber, setRoundNumber] = createSignal(0)
	/** The hat each seat's Player had on at the end of the last Round: still on for the next. */
	const hats = new Map<string, Hat>()
	const [startingIn, setStartingIn] = createSignal<number>()
	const [placings, setPlacings] = createSignal<Placing[]>([])
	/** The last Round's leaderboard, as it ended, if it was a minigame: for the Results. */
	const [lastBoard, setLastBoard] = createSignal<Board>()
	/** Anyone the last Round unlocked here, by name: every minigame played, the Game Master. For the Results. */
	const [unlockedNow, setUnlockedNow] = createSignal<string[]>([])
	const [nextIn, setNextIn] = createSignal(RESULTS_SECONDS)
	/** Pick and Choose: whose turn it is to pick the next course, by their seat's id; how long they've got; and which they're on. */
	const [chooser, setChooser] = createSignal<string>()
	const [chooseIn, setChooseIn] = createSignal(CHOOSE_SECONDS)
	const [cursor, setCursor] = createSignal(0)
	/** In a Mixup, which they're picking from, races or minigames: asked first (see `Choosing['kind']`). */
	const [pickKind, setPickKind] = createSignal<PlayKind>()
	/** Who picked last, so someone at random picking isn't them again. */
	let lastChooser: string | undefined
	/**
	 * Pick and Choose: the next course, picked ahead by whoever's picking it
	 * (who's known from the start of the Round before), on their phone, as
	 * soon as they're done with that Round: out of it, over the line, or it's
	 * over. Theirs to change till the next Round starts.
	 */
	const [pickedAhead, setPickedAhead] = createSignal<number>()
	/** Pausing the Round on, or carrying on: the Round says how. */
	let pauseRound: ((paused: boolean) => void) | undefined
	/**
	 * The Standings as they were at the end, for the Podium: fixed, so
	 * anyone leaving while it's up stays on it, and nobody else moves up.
	 */
	const [podium, setPodium] = createSignal<Seat[]>()
	let world: World | undefined
	/** The Round, as it's sent to phones playing remotely. */
	let stream: RaceStream | undefined
	const stopStream = () => {
		stream?.stop()
		stream = undefined
	}
	onCleanup(stopStream)
	/** A Round's being shown on the big screen: phones playing remotely are sent it too. */
	function streamRound(made: World) {
		world = made
		setReactions([])
		stopStream()
		stream = createRaceStream(made, roundNumber(), room.sendFrame, reactions)
		room.sendRace(raceStart(made, roundNumber()))
	}
	// A phone joining part way through, or switching to playing remotely,
	// is caught up: the Round so far, then the frames like everyone else.
	room.setOnWatch((peer) => {
		if (room.stage() === 'round' && world)
			room.sendRace(raceStart(world, roundNumber()), peer)
	})

	createEffect(
		() => current().course.name,
		(name) => {
			room.setCourse(name)
		},
	)
	// The course's tune through its Round and its results; in the lobby, the
	// menus', till a course has been run, then whatever was last on.
	createEffect(
		() => {
			const stage = room.stage()
			return stage === 'round' || stage === 'results'
				? playTuneOf(current())
				: undefined
		},
		(tune) => {
			if (tune !== undefined) playTune(tune)
			else playMenu()
		},
	)

	/** Nothing to play: minigames only, and none for this many Players. */
	const nothingToPlay = () => poolFor(roundKind(), picked().length).length === 0
	/**
	 * Everyone but the Starter who's picked is ready, and so the Starter can
	 * start it: pressing Start is their being ready.
	 */
	const canStart = () => {
		const starter = room.starter()
		return (
			!!starter?.character &&
			picked().length >= MIN_PLAYERS &&
			!nothingToPlay() &&
			picked().every((s) => s.ready || s === starter)
		)
	}
	/** The Starter's pressed Start: counting down, unless someone changes their mind. */
	const [startPressed, setStartPressed] = createSignal(false)
	const waitingFor = () => {
		const short = MIN_PLAYERS - picked().length
		const starter = room.starter()
		if (!room.seats.some((s) => !s.dropped))
			return 'Waiting for Players to join…'
		if (short > 0)
			return `Waiting for ${short} more Player${short === 1 ? '' : 's'}…`
		const number = starter ? room.seats.indexOf(starter) + 1 : 0
		if (starter && !starter.character) return `Waiting for P${number} to pick…`
		if (nothingToPlay())
			return `No minigames for ${picked().length} Players: pick Races or Mixup`
		if (starter && canStart())
			return starter.kind === 'phone'
				? `Waiting for P${number} to start…`
				: starter.kind === 'touch'
					? `P${number}: tap Start`
					: `P${number}: jump to start`
		// Who's holding it up, by number: or everyone, if it's more than a few.
		const notReady = picked()
			.filter((s) => s !== starter && !s.ready)
			.map((s) => `P${room.seats.indexOf(s) + 1}`)
		if (notReady.length === 0 || notReady.length > 3)
			return 'Waiting for everyone to be ready…'
		const who =
			notReady.length === 1
				? notReady[0]
				: `${notReady.slice(0, -1).join(', ')} and ${notReady[notReady.length - 1]}`
		return `Waiting for ${who} to be ready…`
	}
	// The Starter's phone: how the Room's set, and whether it can start.
	room.setLobby(() => ({
		roomMode: mode(),
		gameMode: gameMode(),
		roundKind: roundKind(),
		teamPlay: teamPlay(),
		canStart: canStart(),
		why: waitingFor(),
	}))
	room.setProgress(() => ({ round: roundNumber(), rounds: roundsOf() }))
	// Everything else its screens show, for computers that have joined.
	room.setScreenView(() => ({
		canStart: canStart(),
		startingIn: startingIn(),
		waitingFor: waitingFor(),
		placings: placings(),
		next: nextText(),
		nextIn: nextIn(),
		podium: podium(),
		...(between() && reactions().length ? { reactions: reactions() } : {}),
	}))
	/**
	 * Pick and Choose: whether whoever's picking the next course can pick it
	 * ahead, now, on their phone: done with the Round (out of it, over the
	 * line, or sat out), or it's over, the Standings up. At the big screen,
	 * the race is on it, so they pick once it's done with, as before.
	 */
	const canPickAhead = () => {
		const id = chooser()
		const seat = id ? seatById(id) : undefined
		if (!picks() || !seat || seat.kind !== 'phone' || seat.screen) return false
		const stage = room.stage()
		if (stage === 'results') return true
		if (stage !== 'round' || !world) return false
		const racer = world.racers.find((r) => r.id === seat.id)
		return (
			!racer || !!racer.out || !!world.minigame?.out(racer) || !!world.order()
		)
	}
	/** Pick and Choose: who's picking the next course, as everyone's shown. */
	const choosing = (): Choosing | undefined => {
		const id = chooser()
		const seat = id ? seatById(id) : undefined
		if (!seat) return undefined
		const now = room.stage() === 'choosing'
		if (!now && !canPickAhead()) return undefined
		const number = room.seats.indexOf(seat) + 1
		return {
			seat: seat.id,
			number,
			name: seatName(seat, number),
			colour: seat.colour,
			...(now ? { secondsLeft: chooseIn() } : { ahead: true }),
			cursor: cursor(),
			...(pickKind() ? { kind: pickKind() } : {}),
			played: [...played],
			pool: pickable(),
			...(!now && pickedAhead() !== undefined ? { picked: pickedAhead() } : {}),
		}
	}
	const seatById = (id: string) => room.seats.find((s) => s.id === id)
	/** Pick and Choose: what can be picked, as the Room's set, for however many are playing. */
	const pickable = () => poolFor(roundKind(), Math.max(1, picked().length))

	/** Reactions on their way up the screen, from whoever's watching the Round. */
	const [reactions, setReactions] = createSignal<ShownReaction[]>([])
	let reactionId = 0
	/** When each seat last sent one, so nobody fills the screen. */
	const reactedAt = new Map<string, number>()
	/** Between Rounds: the Standings up, or someone picking the next course. */
	const between = () =>
		room.stage() === 'results' || room.stage() === 'choosing'
	/**
	 * Who can send a reaction up the screen. In a Round, whoever's watching it
	 * and not in it: joined while it was on, or out of it while others race
	 * on; not once it's decided, while it's paused, or on its start screen.
	 * Between Rounds, anyone, but whoever's picking the next course.
	 */
	const watching = (seatId: string) => {
		if (between()) return seatId !== chooser()
		if (
			room.stage() !== 'round' ||
			!world ||
			world.order() ||
			room.paused() ||
			room.waitingForStarter() !== undefined
		)
			return false
		const racer = world.racers.find((r) => r.id === seatId)
		return !racer || !!racer.out || !!world.minigame?.out(racer)
	}
	room.setCanReact(watching)
	/** Out of a minigame, watching, and still moving about in it: up on Sheep Herder's wall, swimming. */
	room.setStillMoves((seatId) => {
		if (between() || !watching(seatId) || !world?.minigame?.outMoves)
			return false
		const racer = world.racers.find((r) => r.id === seatId)
		return !!racer && world.minigame.out(racer)
	})
	room.setOnReact((seatId, reaction) => {
		const seat = seatById(seatId)
		if (!seat || !REACTIONS.includes(reaction)) return
		if (!watching(seatId)) return
		const now = Date.now()
		if (now - (reactedAt.get(seatId) ?? 0) < REACTION_GAP_MS) return
		reactedAt.set(seatId, now)
		// In a Round, by its ticks, so they stop with it when it's paused;
		// between Rounds, by the clock.
		const ticks =
			room.stage() === 'round' && world
				? world.ticks()
				: Math.floor(performance.now() / REACTION_TICK_MS)
		setReactions((shown) =>
			[
				...shown.filter((r) => ticks - r.born < REACTION_TICKS),
				{
					id: ++reactionId,
					reaction,
					colour: seat.colour,
					name: seatName(seat, room.seats.indexOf(seat) + 1),
					born: ticks,
					across: Math.random(),
				},
			].slice(-MOST_REACTIONS),
		)
	})
	room.setChoosing(() => {
		const now = choosing()
		return (
			now && {
				choosing: now,
				courses: PLAYS.map((p) => p.course.name),
				minigames: now.pool.filter((i) => PLAYS[i].minigame),
			}
		)
	})
	room.setOnChoose((id, course) => {
		if (id !== chooser() || !pickable().includes(course)) return
		if (room.stage() === 'choosing') choose(course)
		else if (canPickAhead()) setPickedAhead(course)
	})
	room.setOnChooseKind((id, kind) => {
		if (id !== chooser()) return
		if (kind && !pickable().some((i) => PLAYS[i].kind === kind)) return
		setPickKind(kind)
		// Picking on their phone: the big screen's look at one, one of these.
		const these = pickable().filter((i) => PLAYS[i].kind === kind)
		if (kind && !these.includes(cursor())) setCursor(these[0])
	})
	/** How the Room goes can be changed: in the lobby, and not once it's counting down to the first Round. */
	const choosable = () => room.stage() === 'lobby' && startingIn() === undefined
	room.setOnStarter({
		start: () => {
			if (room.stage() !== 'lobby' || !canStart()) return false
			setStartPressed(true)
			return true
		},
		cancel: () => setStartPressed(false),
		roomMode: (next) => {
			if (choosable()) chooseMode(next)
			room.tellPhones()
		},
		gameMode: (next) => {
			if (choosable()) chooseGameMode(next)
			room.tellPhones()
		},
		roundKind: (next) => {
			if (choosable()) chooseRoundKind(next)
			room.tellPhones()
		},
		teamPlay: (next) => {
			if (choosable()) setTeamPlay(next)
			room.tellPhones()
		},
		finish: () => {
			if (room.stage() === 'results' && info().repeats) toPodium()
		},
		lobby: () => {
			if (room.stage() === 'podium') toLobby()
		},
		next: () => {
			if (room.stage() === 'results') nextRound()
		},
		pause: (paused) => {
			if (room.stage() === 'round') pauseRound?.(paused)
		},
		menu: (item) => {
			if (room.stage() !== 'round') return
			if (item === 'effects') {
				setEffectsOn(!effectsOn())
				play('select')
			}
			if (item === 'music') setMusicOn(!musicOn())
			if (item === 'voice') toggleVoice()
			if (item === 'markers')
				setPlayerMarks(showsArrows(!!room.minigame()) ? 'labels' : 'arrows')
			if (item === 'lobby') toLobby()
			if (item === 'end') end()
			room.tellPhones()
		},
	})

	/** One timer at a time: the lobby's countdown, or the results'. */
	let timer: number | undefined
	const stopTimer = () => {
		window.clearInterval(timer)
		timer = undefined
	}
	onCleanup(stopTimer)

	// The Starter pressing Start: counting down to the first Round. Anyone
	// changing their mind, or the Starter stopping it, stops it.
	createEffect(
		() => {
			const stage = room.stage()
			if (stage !== 'lobby' && stage !== 'starting') return { stage, go: false }
			return { stage, go: startPressed() && canStart() }
		},
		({ stage, go }) => {
			if (stage !== 'lobby' && stage !== 'starting') return
			if (!go) {
				stopTimer()
				setStartingIn(undefined)
				setStartPressed(false)
				if (stage === 'starting') room.setStage('lobby')
				return
			}
			stopTimer()
			setStartingIn(START_SECONDS)
			sayCountdown(START_SECONDS)
			room.setStage('starting')
			timer = window.setInterval(() => {
				const left = (startingIn() ?? 1) - 1
				setStartingIn(left)
				sayCountdown(left)
				if (left <= 0) picks() ? toChoosing() : startRound()
			}, 1000)
		},
	)

	/**
	 * Whether `seat` is in the next Round: they've picked, and they're not
	 * dropped (a phone that's lost touch for a moment races on, and picks
	 * up where it was when it's back).
	 */
	const racesNext = (seat: Seat) => !!seatPlayable(seat) && !seat.dropped

	function startRound() {
		stopTimer()
		setStartingIn(undefined)
		setStartPressed(false)
		fitPlayers()
		raced.push(courseIndex())
		played[courseIndex()]++
		setPickedAhead(undefined)
		// Anyone who's still picking, or long gone, sits this one out.
		for (const seat of room.seats)
			room.update(seat.id, (s) => {
				s.waiting = !racesNext(s)
			})
		room.setPaused(false)
		room.setCourse(current().course.name)
		room.setMinigame(current().minigame)
		// Pick and Choose: who picks the next one, known now, so they can
		// as soon as they're done with this one.
		setChooser(picks() ? nextChooser()?.id : undefined)
		setPickKind(undefined)
		setRoundNumber(roundNumber() + 1)
		room.setStage('round')
	}

	/**
	 * A minigame for fewer Players than are playing it now, someone having
	 * joined since it was lined up: another in its place, one they can, or
	 * if there's none, a course.
	 */
	function fitPlayers() {
		const { minigame } = current()
		const players = room.seats.filter(racesNext).length + botsPlaying().length
		if (!minigame || playableBy(minigame, players)) return
		const instead = minigamesFor(players)
		const from = instead.length ? instead : RACES
		const next = [...courses()]
		next[courseAt()] = from[Math.floor(Math.random() * from.length)]
		setCourses(next)
	}

	/**
	 * Who's at the front of the line on the start, by where they are in it:
	 * someone at random to begin with, then the next along each Round, so
	 * everyone gets a go at the front.
	 */
	const firstAt = Math.floor(Math.random() * 1000)

	/**
	 * Everyone who's picked who they'll be, lined up for a Round in seat
	 * order, starting from whoever's turn it is to be at the front.
	 */
	const racersNow = () => {
		const racers = lineUpInSeatOrder()
		const front = racers.length ? (firstAt + roundNumber()) % racers.length : 0
		return [...racers.slice(front), ...racers.slice(0, front)]
	}
	const lineUpInSeatOrder = () => [
		...room.seats.flatMap((seat, i): RacerEntry[] => {
			const runner = seatPlayable(seat)
			if (!runner || seat.waiting) return []
			return [
				{
					id: seat.id,
					// Over their head: what they go by, not their runner's own name.
					runner: { ...runner, name: seatName(seat, i + 1) },
					controls: room.controlsFor(seat),
					lag: room.lagFor(seat),
					colour: seat.colour,
					number: i + 1,
					team: teamOf(seat),
					hat: hats.get(seat.id),
				},
			]
		}),
		// And after them, any bots making up a team.
		...botsPlaying().flatMap((bot, i): RacerEntry[] => {
			const runner = seatPlayable(bot)
			if (!runner) return []
			return [
				{
					id: bot.id,
					runner,
					controls: botControls(bot.id),
					colour: bot.colour,
					number: room.seats.length + i + 1,
					bot: true,
					team: teamOf(bot),
					hat: hats.get(bot.id),
				},
			]
		}),
	]

	/**
	 * What a bot's holding, each tick of a Round: a minigame's own bot's
	 * say, or, racing, its own (see `createRaceBot`), afresh each Round.
	 */
	function botControls(id: string): () => Controls {
		const race = createRaceBot()
		let racer: Racer | undefined
		return () => {
			if (!world) return NOTHING_HELD
			if (racer?.id !== id || !world.racers.includes(racer))
				racer = world.racers.find((r) => r.id === id)
			if (!racer) return NOTHING_HELD
			return world.minigame ? world.minigame.bot(racer) : race(world, racer)
		}
	}

	/** The Starter, who starts each Round from its start screen: see `Round`. */
	const starterNow = () => {
		const seat = room.starter()
		if (!seat) return undefined
		const number = room.seats.indexOf(seat) + 1
		return {
			number,
			colour: seat.colour,
			name: seatName(seat, number),
			controls: room.controlsFor(seat),
		}
	}

	function roundDone(order: Racer[]) {
		const game = world?.minigame
		// The hat they finished in, on for the next Round. Not a minigame's:
		// they go back into whatever they had on before it.
		if (!game)
			for (const racer of order)
				if (racer.body.hat) hats.set(racer.id, racer.body.hat)
				else hats.delete(racer.id)
		const count = order.length
		const baby = gameMode() === 'baby'
		const placed = order.map((racer, i): Placing => {
			// A minigame: a point for everyone they beat, and one more for
			// doing all there was to do in it.
			// Places shared, in a team game: a point for everyone placed
			// behind them.
			if (game) {
				const place = game.placeOf?.(racer) ?? i + 1
				const behind = game.placeOf
					? order.filter((o) => (game.placeOf?.(o) ?? 0) > place).length
					: count - 1 - i
				return {
					seatId: racer.id,
					place,
					points: behind + (game.done(racer) ? 1 : 0),
					how: place === 1 ? 'won' : 'played',
					note: game.note(racer),
				}
			}
			return {
				seatId: racer.id,
				place: i + 1,
				// A point for everyone they outlasted, and one more for getting
				// round the course.
				points: count - 1 - i + (racer.out === 'finished' ? 1 : 0),
				how:
					racer.out === 'finished'
						? 'finished'
						: // The last one standing, scooped or not since, won it.
							i === 0 && !baby
							? 'won'
							: (racer.out ?? 'running'),
			}
		})
		for (const placing of placed)
			room.update(placing.seatId, (s) => {
				s.points += placing.points
			})
		// A bot's, its own, benched since or not.
		room.setBots((bots) =>
			bots.map((bot) => {
				const placing = placed.find((p) => p.seatId === bot.id)
				return placing ? { ...bot, points: bot.points + placing.points } : bot
			}),
		)
		setPlacings(placed)
		// Its leaderboard, as it ended, before the world's gone.
		setLastBoard(game && world ? boardOf(world, game) : undefined)
		// A minigame played to the end on this big screen: every one, and
		// the Game Master's unlocked, said over the Standings.
		const unlocked = game
			? playedUnlocks(game.id).flatMap((id) => bonusRunner(id)?.name ?? [])
			: []
		if (unlocked.length) play('cheer')
		setUnlockedNow(unlocked)
		// Between Rounds, by the clock: the Round's own are done with.
		setReactions([])
		world = undefined
		stopStream()
		room.setStage('results')
		setNextIn(RESULTS_SECONDS)
		stopTimer()
		timer = window.setInterval(() => {
			setNextIn(nextIn() - 1)
			sayCountdown(nextIn())
			if (nextIn() <= 0) nextRound()
		}, 1000)
	}

	function nextRound() {
		stopTimer()
		if (picked().length < MIN_PLAYERS) return toLobby()
		// The last of the go's courses: on to the Podium.
		if (lastCourse()) return toPodium()
		if (picks()) {
			// Picked ahead: straight on to it.
			const ahead = pickedAhead()
			const id = chooser()
			if (ahead === undefined || !id || !picked().some((s) => s.id === id))
				return toChoosing()
			lastChooser = id
			resetCourses([ahead])
			return startRound()
		}
		advance()
		startRound()
	}

	/** Pick and Choose: who picks next, someone at random (someone new, if there's anyone else). */
	function nextChooser() {
		const everyone = picked().filter((s) => !s.lostAt)
		const others = everyone.filter((s) => s.id !== lastChooser)
		const from = others.length ? others : everyone
		return from[Math.floor(Math.random() * from.length)]
	}

	/**
	 * Pick and Choose: someone's turn to pick the next course, whoever was
	 * told they're next at the start of the last Round, if they're still
	 * here, or someone at random, with `CHOOSE_SECONDS` to. Out of time,
	 * it's one at random of the least raced.
	 */
	function toChoosing() {
		stopTimer()
		setStartingIn(undefined)
		setStartPressed(false)
		const next = chooser()
		const seat =
			picked().find((s) => s.id === next && !s.lostAt) ?? nextChooser()
		if (!seat) return toLobby()
		lastChooser = seat.id
		// Picking ahead, they may have said races or minigames already.
		if (seat.id !== next) setPickKind(undefined)
		setChooser(seat.id)
		const pool = pickable()
		setCursor(pool.includes(courseIndex()) ? courseIndex() : pool[0])
		setChooseIn(CHOOSE_SECONDS)
		room.setStage('choosing')
		timer = window.setInterval(() => {
			setChooseIn(chooseIn() - 1)
			sayCountdown(chooseIn())
			room.tellPhones()
			if (chooseIn() > 0) return
			choose(leastRaced(pickKind()))
		}, 1000)
	}

	/**
	 * Pick and Choose, a course at random: one of those raced the fewest
	 * times this go, and not the last one raced, if there's another. Of
	 * `kind` only, if they'd said races or minigames in a Mixup.
	 */
	function leastRaced(kind?: PlayKind) {
		const last = raced[raced.length - 1]
		const all = pickable()
		const these = kind ? all.filter((i) => PLAYS[i].kind === kind) : all
		const pool = these.length ? these : all
		const fewest = Math.min(...pool.map((i) => played[i]))
		const least = pool.filter((i) => played[i] === fewest)
		const fresh = least.filter((i) => i !== last)
		const from = fresh.length ? fresh : least
		return from[Math.floor(Math.random() * from.length)]
	}

	/** Pick and Choose: the next Round's course picked, and off it goes. */
	function choose(course: number) {
		if (room.stage() !== 'choosing') return
		resetCourses([course])
		startRound()
	}

	/** Whoever's picking, if they're at the big screen: their controls, to pick with. */
	const chooserControls = () => {
		const id = chooser()
		const seat = id ? seatById(id) : undefined
		return seat && seat.kind !== 'phone' ? room.controlsFor(seat) : undefined
	}

	/**
	 * All done: the top three on the Podium, everyone running about on it as
	 * long as they like, till the Host or the Starter goes back to the lobby.
	 */
	function toPodium() {
		stopTimer()
		// Each in the hat they finished the last Round in.
		setPodium(
			room.everyone().map((seat) => ({ ...seat, hat: hats.get(seat.id) })),
		)
		room.setStage('podium')
	}

	function toLobby() {
		stopTimer()
		world = undefined
		stopStream()
		// A fresh shuffle for the next go, and a fresh start to its Standings.
		resetCourses()
		setChooser(undefined)
		setPickKind(undefined)
		setPickedAhead(undefined)
		lastChooser = undefined
		played = PLAYS.map(() => 0)
		setRoundNumber(0)
		room.setMinigame(undefined)
		hats.clear()
		setPodium(undefined)
		room.resetDeparted()
		for (const seat of room.seats)
			room.update(seat.id, (s) => {
				s.ready = false
				s.waiting = false
				s.points = 0
			})
		room.setBots((bots) => bots.map((bot) => ({ ...bot, points: 0 })))
		room.setPaused(false)
		room.setStage('lobby')
	}

	function end() {
		stopTimer()
		room.end()
		props.onLeave()
	}

	// How each Player's doing, for their phone.
	room.setStatusOf((seat) => {
		if (room.stage() === 'round' && world) {
			const racer = world.racers.find((r) => r.id === seat.id)
			if (!racer) return undefined
			const order = world.order()
			const place = order
				? (world.minigame?.placeOf?.(racer) ?? order.indexOf(racer) + 1)
				: undefined
			return {
				status:
					racer.out === 'scooped' || racer.out === 'fallen'
						? racer.out
						: racer.out === 'finished'
							? 'finished'
							: // A minigame decided: only its winner won it.
								order && world.minigame && place !== 1
								? 'finished'
								: order
									? 'won'
									: world.minigame?.out(racer)
										? 'out'
										: 'racing',
				place,
				of: world.racers.length,
				buttons: order ? undefined : world.minigame?.buttons?.(racer),
			}
		}
		if (room.stage() === 'results') {
			const placing = placings().find((p) => p.seatId === seat.id)
			if (!placing) return undefined
			return {
				status:
					placing.how === 'running'
						? 'racing'
						: placing.how === 'played'
							? 'finished'
							: placing.how,
				place: placing.place,
				of: placings().length,
			}
		}
		if (room.stage() === 'podium') {
			const standings = standingsOf(podium() ?? room.everyone(), placings())
			const place = standings.findIndex((s) => s.id === seat.id) + 1
			if (!place) return undefined
			return {
				status: place === 1 ? 'won' : 'finished',
				place,
				of: standings.length,
			}
		}
		return undefined
	})

	return (
		<Switch>
			<Match when={room.stage() === 'round' && roundNumber()} keyed>
				{(number) => (
					<Round
						course={current().course}
						minigame={current().minigame}
						baby={gameMode() === 'baby' && !current().minigame}
						number={number}
						of={roundsOf()}
						racers={untrack(racersNow)}
						starter={starterNow()}
						onWaiting={(waiting) =>
							room.setWaitingForStarter(
								waiting ? starterNow()?.number : undefined,
							)
						}
						onWorld={streamRound}
						onTick={() => stream?.tick()}
						reactions={reactions()}
						onPause={room.setPaused}
						pauseWith={(pause) => {
							pauseRound = pause
						}}
						onOver={roundDone}
						onLobby={toLobby}
						onEnd={end}
						corner={<JoinBadge code={room.code} />}
					/>
				)}
			</Match>
			<Match when={room.stage() !== 'round'}>
				<Stage>
					<MenuBackdrop />
					{/* The lobby shows how to join big; after it, in the corner. */}
					<Show when={room.stage() === 'results' || room.stage() === 'podium'}>
						<JoinBadge code={room.code} style={styles.corner} />
					</Show>
					<Switch>
						<Match when={room.stage() === 'results'}>
							<Results
								round={roundNumber()}
								of={roundsOf()}
								course={current().course.name}
								next={nextText()}
								nextLabel={lastCourse() ? 'To the Podium' : 'Go now'}
								placings={placings()}
								seats={room.everyone()}
								board={current().minigame ? lastBoard() : undefined}
								baby={gameMode() === 'baby'}
								teams={teamPlay() === 'teams'}
								unlocked={unlockedNow()}
								nextIn={nextIn()}
								onNext={nextRound}
								onFinish={info().repeats ? toPodium : undefined}
								onLobby={toLobby}
							/>
						</Match>
						<Match when={room.stage() === 'choosing' && choosing()}>
							{(now) => (
								<CoursePick
									choosing={now()}
									cursor={cursor()}
									onCursor={chooserControls() ? setCursor : undefined}
									onPick={chooserControls() ? choose : undefined}
									onKind={chooserControls() ? setPickKind : undefined}
									controls={chooserControls()}
								/>
							)}
						</Match>
						<Match when={room.stage() === 'podium'}>
							<Podium
								title={info().label}
								teams={teamPlay() === 'teams'}
								rounds={roundNumber()}
								seats={podium() ?? room.everyone()}
								placings={placings()}
								onLobby={toLobby}
								onEnd={end}
								controlsFor={room.controlsFor}
							/>
						</Match>
						<Match when={true}>
							<Lobby
								room={room}
								mode={mode()}
								onMode={chooseMode}
								gameMode={gameMode()}
								onGameMode={chooseGameMode}
								roundKind={roundKind()}
								onRoundKind={chooseRoundKind}
								teamPlay={teamPlay()}
								onTeamPlay={setTeamPlay}
								canStart={canStart()}
								startingIn={startingIn()}
								waitingFor={waitingFor()}
								onLeave={end}
							/>
						</Match>
					</Switch>
					<Show when={between()}>
						<LiveReactionsLayer reactions={reactions()} />
					</Show>
				</Stage>
			</Match>
		</Switch>
	)
}

const styles = {
	/** How to join, in the top left corner, over whatever's on. */
	corner: {
		position: 'absolute',
		top: '10px',
		left: '10px',
		'z-index': 3,
	},
} satisfies Record<string, JSX.CSSProperties>
