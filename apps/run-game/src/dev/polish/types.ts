/**
 * A polish plan: one part of the game (a course, a minigame or a menu) gone
 * over for whatever would make it feel finished, written up as changes
 * precise enough to make without looking again. Written by the polish skill
 * (`.claude/skills/polish`) to `docs/polish/round-<n>/<kind>-<id>.json`, a
 * round at a time (`polish-rounds.ts`), checked by its `check.mts`, and shown
 * at /run/dev/polish.
 *
 * Screenshots live in `docs/polish/round-<n>/shots/<kind>-<id>/` (kept out of
 * git), and a shot's `file` is its name in there.
 */

export type PolishKind = 'course' | 'minigame' | 'menu'

/** How much it matters: `high` is seen by nearly everyone, every time. */
export const PRIORITIES = ['high', 'medium', 'low'] as const
/** What sort of change. */
export const AREAS = [
	'art',
	'animation',
	'layout',
	'text',
	'feel',
	'feedback',
	'gameplay',
	'phone',
	'consistency',
	'bug',
] as const
/** About how long it'd take: `small` is minutes, `large` is an afternoon or more. */
export const EFFORTS = ['small', 'medium', 'large'] as const
/**
 * `todo` till someone makes it (`done`) or decides against it (`skipped`).
 * A change the owner rejected, and Claude closed, is `skipped`.
 */
export const STATUSES = ['todo', 'done', 'skipped'] as const

export type Priority = (typeof PRIORITIES)[number]
export type Area = (typeof AREAS)[number]
export type Effort = (typeof EFFORTS)[number]
export type Status = (typeof STATUSES)[number]

export interface PolishPlan {
	kind: PolishKind
	/** The course's or minigame's id, or the menu's from `menus.ts`. */
	id: string
	name: string
	/** The day it was reviewed, `YYYY-MM-DD`. */
	reviewed: string
	/** The short commit hash it was reviewed at: line numbers are from then. */
	commit: string
	/** In simple English, a few sentences: how it is now, and what most needs doing. */
	summary: string
	/** A few shots that give the lie of the land, before any change. */
	overview: Shot[]
	changes: Change[]
	/** Looked at and found fine: so the next review needn't raise them again. */
	fine: string[]
}

export interface Shot {
	/** The PNG's name in `docs/polish/round-<n>/shots/<kind>-<id>/`. */
	file: string
	caption: string
	/** What to look at, in the image's own pixels: `[x, y, width, height]`. */
	box?: [number, number, number, number]
}

export interface Change {
	/** `<kind>-<id>-<n>`, numbered from 1 in the order written, never reused in the round. Each round starts again from 1. */
	id: string
	/** A few words: what changes. */
	title: string
	priority: Priority
	area: Area
	effort: Effort
	status: Status
	/**
	 * In simple English, for someone who's never read the code: what's wrong
	 * now, what it'll be like after, and why that's better. No file names, no
	 * code words.
	 */
	simple: string
	/** What it looks like now, with the trouble boxed. */
	shots: Shot[]
	/** Exactly where in the code it changes. */
	where: CodeRef[]
	/** What to do, in order, precise enough to do without looking again (markdown). */
	steps: string[]
	/** How to see it's done: which shot to take again, and what it should show. */
	check: string
	/**
	 * The talk about this change, oldest first, like a pull request's: the
	 * owner's comments from /run/dev/polish, and Claude's answers from the
	 * `polish-reply` skill. Left out till someone says something.
	 */
	thread?: Entry[]
}

/**
 * What a thread entry is.
 *
 * The owner's: a `comment`; a `reject`, saying the change is wrong because
 * the thing is that way on purpose, and why; a `fine`, closing it as fine as
 * it is, with nothing for Claude to answer; or an `accept` or `decline` of
 * Claude's `proposal`.
 *
 * Claude's: an `answer` to the owner, or a `proposal` to close or update
 * this change because of something the owner said on another one.
 */
export const ENTRY_KINDS = [
	'comment',
	'reject',
	'fine',
	'accept',
	'decline',
	'answer',
	'proposal',
] as const
export type EntryKind = (typeof ENTRY_KINDS)[number]

export interface Entry {
	by: 'owner' | 'claude'
	kind: EntryKind
	/** Markdown. */
	text: string
	/** When it was said: `YYYY-MM-DDTHH:MM`, local time. */
	at: string
	/** The status this entry set the change to, if it set one (an answer that closes it, an accepted close). */
	status?: Status
	/** An answer only: true when Claude needs the owner to say more before it can go on. */
	asks?: boolean
	/** A proposal only: what Claude offers to do to this change. */
	action?: 'close' | 'update'
	/** A proposal only: the change whose talk led to it. */
	from?: string
}

/**
 * The owner has said something on this change that Claude hasn't answered
 * yet: a comment or a reject after Claude's last entry.
 */
export function needsClaude(change: Change) {
	const thread = change.thread ?? []
	const last = thread.findLastIndex((e) => e.by === 'claude')
	return thread
		.slice(last + 1)
		.some((e) => e.kind === 'comment' || e.kind === 'reject')
}

/**
 * Claude's waiting on the owner: its last word is a proposal, or an answer
 * that asks something, and the owner hasn't said anything since.
 */
export function awaitsOwner(change: Change) {
	const last = change.thread?.at(-1)
	return (
		last?.by === 'claude' &&
		(last.kind === 'proposal' || (last.kind === 'answer' && !!last.asks))
	)
}

/**
 * Something Claude's working on right now: a change it's making or
 * answering, or a whole part it's reviewing. Shown on /run/dev/polish as a
 * spinner. Kept out of the plans, one file each in `docs/polish/working/`
 * (`polish-working.ts`), and set with `.claude/skills/polish/working.mts`.
 */
export interface Working {
	/** A change's id (`course-slopes-1`), or a part's key (`course-slopes`) for a review. */
	id: string
	/** What Claude's doing to it. */
	doing: 'making' | 'answering' | 'reviewing'
	/** When it started, as an ISO date. */
	since: string
	/** The Claude process doing it: once that's gone, so is this. */
	pid?: number
	/** The Claude Code session doing it: cleared when that session's reply ends. */
	session?: string
}

export const DOINGS = ['making', 'answering', 'reviewing'] as const

/** Whether a working marker's on this part: the part itself, or one of its changes. */
export const workingOnPart = (partKey: string, id: string) =>
	id === partKey ||
	(id.startsWith(`${partKey}-`) && /^\d+$/.test(id.slice(partKey.length + 1)))

export interface CodeRef {
	/** Relative to apps/run-game. */
	file: string
	/** The line, as of the plan's `commit`. */
	line: number
	/** Text on that line, to find it again once lines have moved. */
	match: string
	/** What's there: the function, the constant, the bit of JSX. */
	note: string
}
