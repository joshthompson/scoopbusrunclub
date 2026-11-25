/**
 * A polish plan: one part of the game (a course, a minigame or a menu) gone
 * over for whatever would make it feel finished, written up as changes
 * precise enough to make without looking again. Written by the polish skill
 * (`.claude/skills/polish`) to `docs/polish/<kind>-<id>.json`, checked by its
 * `check.mts`, and shown at /run/dev/polish.
 *
 * Screenshots live in `docs/polish/shots/<kind>-<id>/` (kept out of git),
 * and a shot's `file` is its name in there.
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
/** `todo` till someone makes it (`done`) or decides against it (`skipped`). */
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
	/** The PNG's name in `docs/polish/shots/<kind>-<id>/`. */
	file: string
	caption: string
	/** What to look at, in the image's own pixels: `[x, y, width, height]`. */
	box?: [number, number, number, number]
}

export interface Change {
	/** `<kind>-<id>-<n>`, numbered from 1 in the order written, never reused. */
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
}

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
