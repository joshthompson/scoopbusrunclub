import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { Show, createEffect, createMemo, onCleanup, untrack } from 'solid-js'
import { touchScreen } from '../../input'
import { UNLOCKABLES } from '../../runners/bonus'
import { type CustomRunner, customRunners } from '../../runners/customRunners'
import { CLUB, type Playable, customPlayable } from '../../runners/playable'
import { runnerUnlocked } from '../../saved/unlocked'
import { play } from '../../sfx'
import { Key } from '../../ui/Key'
import { CardRunner } from '../../ui/RestStrip'
import { RunStrip, tallWithHat } from '../../ui/RunStrip'
import { RunnerStage, nameSize } from '../../ui/RunnerStage'
import { freshStyle } from '../../ui/freshStyle'
import { onHover } from '../../ui/hover'

/**
 * The runner select's parts (see `CharacterSelect`): who's on the cards and
 * in what order, which is picked, the keys, a card, and the preview's
 * parts, laid out by `CharacterSelect`.
 */

/** What the screen's given, as `CharacterSelect` is. */
export interface SelectProps {
	selectedId: string | undefined
	onSelect: (id: string) => void
	onPick: (runner: Playable) => void
	/** Make a runner (none given), or change one. */
	onEdit: (runner?: CustomRunner) => void
	onBack: () => void
}

/** A card: making a new runner, someone to run as, or someone still a "?". */
export type Entry =
	| { kind: 'new'; id: 'new' }
	| { kind: 'runner'; id: string; runner: Playable }
	| { kind: 'locked'; id: string; runner: Playable }

export interface Section {
	id: 'custom' | 'club' | 'unlocks'
	title: string
	/** Found of all, for Unlocks: "12/23". */
	count?: string
	entries: Entry[]
}

const runnerEntry = (runner: Playable): Entry => ({
	kind: 'runner',
	id: runner.id,
	runner,
})

/** Your own runners (making one first, then the newest), the club, then the unlocks. */
function runnerSections(): Section[] {
	const unlocks = UNLOCKABLES.map(
		(runner): Entry =>
			runnerUnlocked(runner.id)
				? runnerEntry(runner)
				: { kind: 'locked', id: runner.id, runner },
	)
	const found = unlocks.filter((entry) => entry.kind === 'runner').length
	return [
		{
			id: 'custom',
			title: 'Your Runners',
			entries: [
				{ kind: 'new', id: 'new' },
				...customRunners().map(customPlayable).reverse().map(runnerEntry),
			],
		},
		{ id: 'club', title: 'Scoop Bus Members', entries: CLUB.map(runnerEntry) },
		{
			id: 'unlocks',
			title: 'Unlocks',
			count: `${found}/${unlocks.length}`,
			entries: unlocks,
		},
	]
}

/**
 * Everything a version needs to be the runner select: the sections, who's
 * picked, choosing them, and the keys. Arrows move to the nearest card that
 * way on screen, whatever the layout, so each version can arrange its
 * cards however it likes.
 */
export function createRunnerSelect(props: SelectProps) {
	const sections = createMemo(runnerSections)
	const entries = createMemo(() =>
		sections().flatMap((section) => section.entries),
	)
	const selectedIndex = () => {
		const at = entries().findIndex((entry) => entry.id === props.selectedId)
		// Nobody picked yet: the first runner, not "New runner".
		return at >= 0 ? at : Math.min(1, entries().length - 1)
	}
	const selected = () => entries()[selectedIndex()]
	const locked = () => {
		const entry = selected()
		return entry?.kind === 'locked' ? entry : undefined
	}
	const customPicked = () => {
		const entry = selected()
		return entry?.kind === 'runner' ? entry.runner.custom : undefined
	}
	const newPicked = () => selected()?.kind === 'new'

	/** Enter on someone locked: the Locked button shakes till it's done. */
	const [denied, setDenied] = createSignal(0)
	createEffect(selectedIndex, () => {
		setDenied(0)
	})
	const choose = (entry: Entry) => {
		if (entry.kind === 'locked') {
			play('back')
			setDenied(denied() + 1)
			return
		}
		play('select')
		if (entry.kind === 'new') props.onEdit()
		else props.onPick(entry.runner)
	}
	/** Clicked: run as them. Tapped on a touch screen: picked first, to see them. */
	const tap = (entry: Entry) => {
		if (touchScreen() && entry.id !== selected()?.id) {
			play('move')
			props.onSelect(entry.id)
		} else choose(entry)
	}
	const pick = (entry: Entry) => {
		if (entry.id === selected()?.id || touchScreen()) return
		play('move')
		props.onSelect(entry.id)
	}

	/** Each card's element, by its entry's id: for moving about them on screen. */
	const cards = new Map<string, HTMLElement>()
	const register = (id: string, el: HTMLElement) => {
		cards.set(id, el)
	}
	/** Taken down: forgotten, unless another card's theirs by now. */
	const unregister = (id: string, el: HTMLElement) => {
		if (cards.get(id) === el) cards.delete(id)
	}
	// Keep the picked card in view, if a version's cards ever scroll.
	createEffect(selected, (entry) => {
		if (entry) cards.get(entry.id)?.scrollIntoView({ block: 'nearest' })
	})

	/**
	 * The card nearest the picked one in direction (`dx`, `dy`): straight
	 * that way first, then off to the side. Left or right past the end of
	 * a row, the one before or after it (as the original wraps); up or
	 * down past the last row, nowhere.
	 */
	const move = (dx: number, dy: number) => {
		const all = entries()
		const at = selectedIndex()
		const from = cards.get(all[at]?.id)?.getBoundingClientRect()
		if (!from) return at
		const cx = from.left + from.width / 2
		const cy = from.top + from.height / 2
		let best = -1
		let bestScore = Number.POSITIVE_INFINITY
		all.forEach((entry, i) => {
			if (i === at) return
			const r = cards.get(entry.id)?.getBoundingClientRect()
			if (!r) return
			const x = r.left + r.width / 2
			const y = r.top + r.height / 2
			const along = dx ? (x - cx) * dx : (y - cy) * dy
			// Up or down, a row away, at least: a scrolled section's rows sit a
			// few pixels off the others', and those aren't a row below.
			if (along <= (dx ? 4 : from.height / 2)) return
			const across = dx ? Math.abs(y - cy) : Math.abs(x - cx)
			// Sideways, only along the same row.
			if (dx && across > from.height / 2) return
			const score = along + across * 2.5
			if (score < bestScore) {
				bestScore = score
				best = i
			}
		})
		if (best >= 0) return best
		if (dx) return Math.max(0, Math.min(all.length - 1, at + dx))
		return at
	}

	const onKey = (event: KeyboardEvent) => {
		const arrows: Record<string, [number, number]> = {
			ArrowLeft: [-1, 0],
			a: [-1, 0],
			ArrowRight: [1, 0],
			d: [1, 0],
			ArrowUp: [0, -1],
			w: [0, -1],
			ArrowDown: [0, 1],
			s: [0, 1],
		}
		const current = selected()
		const arrow = arrows[event.key]
		if (arrow) {
			event.preventDefault()
			const next = move(...arrow)
			if (next !== selectedIndex()) play('move')
			props.onSelect(entries()[next].id)
		}
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault()
			if (current) choose(current)
		}
		const custom = current?.kind === 'runner' && current.runner.custom
		if ((event.key === 'e' || event.key === 'E') && custom) {
			play('select')
			props.onEdit(custom)
		}
		if (event.key === 'Escape') {
			play('back')
			props.onBack()
		}
	}
	window.addEventListener('keydown', onKey)
	onCleanup(() => window.removeEventListener('keydown', onKey))

	return {
		props,
		sections,
		entries,
		selected,
		locked,
		customPicked,
		newPicked,
		denied,
		setDenied,
		choose,
		tap,
		pick,
		register,
		unregister,
	}
}

export type RunnerSelect = ReturnType<typeof createRunnerSelect>

/** A card: the original's, the same size, art and names. */
export const CARD_WIDTH = 60
export const CARD_HEIGHT = 63
/** How big a card's runner is drawn: a runner's 29 px tall, so 36 px. */
const CARD_ART_SCALE = 1.25
const NAME_HEIGHT = 11
const CARD_PADDING = 3
const CARD_BORDER = 3
const CARD_LIFT = 'translateY(-2px)'
const NAME_ROOM = 2
const NAME_OUTLINE = [
	[2, 0],
	[-2, 0],
	[0, 2],
	[0, -2],
	[2, 2],
	[-2, 2],
	[2, -2],
	[-2, -2],
	[1, 2],
	[-1, 2],
	[1, -2],
	[-1, -2],
	[2, 1],
	[-2, 1],
	[2, -1],
	[-2, -1],
]
	.map(([x, y]) => `${x}px ${y}px var(--ink)`)
	.join(', ')

/** Past seven letters smaller, past ten smaller still, past twelve the smallest. */
const cardNameSize = (name: string) =>
	name.length <= 7 ? 10 : name.length <= 10 ? 8 : name.length <= 12 ? 7 : 6

/**
 * A card, as the original draws one: hovered, it's picked; clicked, it's
 * run as. Someone not unlocked yet is just a big "?", in the middle.
 */
export function RunnerCard(props: { entry: Entry; sel: RunnerSelect }) {
	const isSelected = () => props.sel.selected()?.id === props.entry.id
	const runner = () =>
		props.entry.kind === 'runner' ? props.entry.runner : undefined
	let card: HTMLElement | undefined
	onCleanup(() => {
		if (card)
			props.sel.unregister(
				untrack(() => props.entry.id),
				card,
			)
	})
	return (
		<div
			ref={(el) => {
				card = el
				props.sel.register(props.entry.id, el)
			}}
			style={{ position: 'relative', width: `${CARD_WIDTH}px` }}
		>
			<button
				type="button"
				aria-label={
					props.entry.kind === 'locked' ? 'Not unlocked yet' : undefined
				}
				style={freshStyle({
					...cardStyles.card,
					...(props.entry.kind === 'new' ? cardStyles.cardNew : {}),
					...(props.entry.kind === 'locked' ? cardStyles.cardLocked : {}),
					...(isSelected() ? cardStyles.cardSelected : {}),
					...(runner() ? cardStyles.cardStage : {}),
				})}
				onMouseEnter={onHover(() => props.sel.pick(props.entry))}
				onClick={() => props.sel.tap(props.entry)}
			>
				<Show
					when={runner()}
					fallback={
						<Show
							when={props.entry.kind === 'new'}
							fallback={<span style={cardStyles.markLocked}>?</span>}
						>
							<span style={cardStyles.mark}>+</span>
							<span style={cardStyles.cardName}>New</span>
						</Show>
					}
				>
					{(runner) => (
						<>
							{/* At rest on the path; picked, running, the path going by. */}
							<CardRunner
								runner={runner()}
								picked={isSelected()}
								scale={CARD_ART_SCALE}
							/>
							<span
								style={{
									...cardStyles.cardName,
									'font-size': `${cardNameSize(runner().name)}px`,
								}}
							>
								{runner().name}
							</span>
						</>
					)}
				</Show>
			</button>
		</div>
	)
}

/**
 * Who's picked, big, on a patch of Haga: as big as fits `width` by
 * `height` (inside the stage's border), up to `maxScale`, in whole pixels.
 */
export function PreviewStage(props: {
	sel: RunnerSelect
	width: number
	height: number
	maxScale?: number
	/** Under their feet: how far up the stage they stand. */
	lift?: number
	/** The "+" or "?", for New and someone locked. */
	markSize?: number
	/** Left of the stage's middle by this much, to leave room on the right. */
	shift?: number
}) {
	const lift = () => props.lift ?? 22
	const scale = (sprite: Playable['sprite']) =>
		Math.max(
			1,
			Math.min(
				props.maxScale ?? 5,
				Math.floor((props.width - 8) / sprite.width),
				Math.floor((props.height - lift() - 6) / tallWithHat(sprite)),
			),
		)
	return (
		<Show
			when={(() => {
				const entry = props.sel.selected()
				return entry?.kind === 'runner' ? entry.runner : undefined
			})()}
			keyed
			fallback={
				<RunnerStage path={false} height={props.height + 6}>
					<div
						style={{
							...previewStyles.bigMark,
							'font-size': `${props.markSize ?? 150}px`,
							'margin-right': `${2 * (props.shift ?? 0)}px`,
						}}
					>
						{props.sel.locked() ? '?' : '+'}
					</div>
				</RunnerStage>
			}
		>
			{(runner) => (
				<RunnerStage height={props.height + 6}>
					<RunStrip
						run={runner.sprite.run}
						hat={runner.sprite.ownHat}
						width={runner.sprite.width}
						height={runner.sprite.height}
						scale={scale(runner.sprite)}
						stride={0.42}
						style={{
							position: 'relative',
							'margin-bottom': `${lift()}px`,
							'margin-right': `${2 * (props.shift ?? 0)}px`,
						}}
					/>
				</RunnerStage>
			)}
		</Show>
	)
}

/**
 * Who's picked: their name, a line about them, and at the bottom, what they
 * are or where they were found, with `foot` (Run) beside it. "New runner",
 * or "???" and how to find them, if that's who's picked.
 *
 * Three rows at most, whoever it is: the last line shares its row with
 * Run, rather than having one of its own, so a runner with a line about
 * them and where they were found still fits in the box.
 */
export function PreviewInfo(props: {
	sel: RunnerSelect
	/** The name's sizes: short, longer, longest. */
	nameSizes?: [number, number, number]
	align?: 'center' | 'left'
	/** Beside the last line, on its right, at the bottom: Run (`GoRow`). */
	foot?: JSX.Element
	/**
	 * Beside the name, on the right, over `foot`: Edit, for your own runner
	 * (`EditButton`), there only when it's shown.
	 */
	corner?: JSX.Element
}) {
	const sizes = () => props.nameSizes ?? [40, 30, 22]
	const box = (): JSX.CSSProperties => ({
		display: 'flex',
		'flex-direction': 'column',
		'align-items': props.align === 'left' ? 'flex-start' : 'center',
		'text-align': props.align === 'left' ? 'left' : 'center',
		gap: '6px',
		'min-width': 0,
		// With Run in it, the whole of its box: Run at the bottom.
		...(props.foot ? { flex: 1 } : {}),
	})
	const runner = () => {
		const entry = props.sel.selected()
		return entry?.kind === 'runner' ? entry.runner : undefined
	}
	const locked = () => props.sel.locked()
	const name = () => runner()?.name ?? (locked() ? '???' : 'New runner')
	const nameFont = () => {
		const picked = runner()
		if (picked) return nameSize(picked.name, sizes())
		return locked() ? sizes()[0] : sizes()[1]
	}
	/** Where they're found, or were: theirs, or a locked one's. */
	const how = () => runner()?.unlock ?? locked()?.runner.unlock
	return (
		<div style={box()}>
			<div style={props.corner ? previewStyles.top : {}}>
				<div style={{ ...previewStyles.name, 'font-size': `${nameFont()}px` }}>
					{name()}
				</div>
				{props.corner}
			</div>
			<Show when={runner()?.tagline}>
				{(line) => <div style={previewStyles.tagline}>{line()}</div>}
			</Show>
			<Show when={locked()}>
				<div style={previewStyles.tag}>Not unlocked yet</div>
			</Show>
			<div style={props.foot ? previewStyles.foot : {}}>
				<div style={previewStyles.status}>
					<Show
						when={how()}
						fallback={
							<Show
								when={runner()}
								fallback={
									<Show when={!locked()}>
										<div style={previewStyles.tag}>Make one of your own</div>
									</Show>
								}
							>
								{(picked) => (
									<Show when={!picked().bonus}>
										{/* How to edit your own is on the Edit button (see `EditButton`). */}
										<div style={previewStyles.tag}>
											{picked().custom ? 'Your runner' : 'Club member'}
										</div>
									</Show>
								)}
							</Show>
						}
					>
						{(found) => <div style={previewStyles.unlocked}>{found()}</div>}
					</Show>
				</div>
				{props.foot}
			</div>
		</div>
	)
}

/**
 * Edit, for your own runner, when they're picked: big, and dressed as
 * ← Menu is (ink, a white border, yellow under the pointer), with the E
 * key on it that does the same (none on a phone, with no keys to press).
 */
export function EditButton(props: {
	sel: RunnerSelect
	style?: JSX.CSSProperties
}) {
	return (
		<Show when={props.sel.customPicked()}>
			{(custom) => (
				<button
					type="button"
					class="back-button"
					style={{
						...previewStyles.back,
						...previewStyles.edit,
						// Taller on a phone, to match Run's touch size; no key, so even sides.
						...(touchScreen() ? { padding: '12px 14px 13px' } : {}),
						...props.style,
					}}
					aria-label={`Edit ${custom().name}`}
					onMouseEnter={onHover(() => play('move'))}
					onClick={() => {
						play('select')
						props.sel.props.onEdit(custom())
					}}
				>
					<Show when={!touchScreen()}>
						<Key size="sm">E</Key>
					</Show>
					Edit
				</button>
			)}
		</Show>
	)
}

/** Run (or Make, or Locked): for your own runner, Edit's over it, beside their name (`EditButton`). */
export function GoRow(props: { sel: RunnerSelect; style?: JSX.CSSProperties }) {
	const sel = props.sel
	return (
		<div style={{ ...previewStyles.goRow, ...props.style }}>
			<button
				type="button"
				style={{
					...previewStyles.go,
					// Taller on a phone, where the scaled-down stage makes it hard to hit.
					...(touchScreen() ? { padding: '14px 20px 15px' } : {}),
					...(sel.locked() ? previewStyles.goLocked : {}),
					...(sel.denied() ? previewStyles.goDenied : {}),
				}}
				disabled={!!sel.locked()}
				onAnimationEnd={() => sel.setDenied(0)}
				onClick={() => {
					const entry = sel.selected()
					if (entry) sel.choose(entry)
				}}
			>
				{sel.locked()
					? 'Locked'
					: touchScreen()
						? sel.newPicked()
							? 'Make ▶'
							: 'Run ▶'
						: sel.newPicked()
							? 'Create Runner'
							: 'Select Character'}
			</button>
		</div>
	)
}

/** ← Menu, top left: yellow under the pointer (`.back-button`), pushed in when pressed. */
export function BackButton(props: {
	sel: RunnerSelect
	style?: JSX.CSSProperties
}) {
	return (
		<button
			type="button"
			class="back-button"
			style={{ ...previewStyles.back, ...props.style }}
			onMouseEnter={onHover(() => play('move'))}
			onClick={() => {
				play('back')
				props.sel.props.onBack()
			}}
		>
			← Menu
		</button>
	)
}

const cardStyles = {
	card: {
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		'justify-content': 'flex-end',
		gap: '3px',
		width: `${CARD_WIDTH}px`,
		height: `${CARD_HEIGHT}px`,
		padding: `3px ${CARD_PADDING}px 3px`,
		'box-sizing': 'border-box',
		background: 'rgba(255, 255, 255, 0.75)',
		border: `${CARD_BORDER}px solid transparent`,
		color: 'var(--ink)',
	},
	cardNew: {
		background: 'rgba(255, 255, 255, 0.35)',
		color: 'white',
		border: '3px dashed white',
	},
	cardLocked: {
		background: 'rgba(15, 31, 41, 0.6)',
		color: 'white',
		border: '3px dashed rgba(255, 255, 255, 0.5)',
	},
	cardSelected: {
		background: 'white',
		color: 'var(--ink)',
		border: '3px solid var(--ink)',
		'box-shadow': '0 0 0 3px #ffd23f, 2px 2px 0 3px #b33a2a',
		transform: CARD_LIFT,
	},
	cardStage: {
		background:
			'linear-gradient(to bottom, var(--sky-blue-top), var(--sky-blue-bottom) 60%, var(--grass-green) 60%, var(--grass-dark-green))',
		'background-origin': 'border-box',
		border: `${CARD_BORDER}px solid var(--ink)`,
		color: 'white',
		'text-shadow': NAME_OUTLINE,
		// The path along its bottom, inside its border.
		position: 'relative',
		overflow: 'hidden',
	},
	cardName: {
		'pointer-events': 'none',
		position: 'relative',
		'max-width': `calc(100% + ${2 * CARD_PADDING}px)`,
		margin: `-${NAME_ROOM}px -${CARD_PADDING}px`,
		padding: `${NAME_ROOM}px`,
		'box-sizing': 'content-box',
		overflow: 'hidden',
		'text-overflow': 'ellipsis',
		'white-space': 'nowrap',
		'line-height': 1,
		height: `${NAME_HEIGHT}px`,
		'flex-shrink': 0,
		'font-size': '11px',
		display: 'flex',
		'align-items': 'flex-end',
	},
	/** Not unlocked yet: a big "?", in the middle of the card. */
	markLocked: {
		'pointer-events': 'none',
		margin: 'auto',
		'font-size': '36px',
		'line-height': 1,
	},
	mark: {
		'pointer-events': 'none',
		'font-size': '30px',
		'line-height': 1,
		'margin-bottom': 'auto',
		'padding-top': '3px',
	},
} satisfies Record<string, JSX.CSSProperties>

export const previewStyles = {
	back: {
		padding: '6px 12px',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'font-size': '18px',
	},
	bigMark: {
		color: 'white',
		'align-self': 'center',
		'line-height': 1,
		'text-shadow': '5px 5px 0 var(--ink)',
	},
	name: {
		color: '#ffd23f',
		'white-space': 'nowrap',
		'line-height': 1,
		'text-shadow': '3px 3px 0 #b33a2a',
	},
	tagline: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '15px',
		'font-style': 'italic',
		'line-height': 1.25,
		'max-width': '100%',
	},
	tag: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '14px',
		opacity: 0.8,
		'white-space': 'nowrap',
	},
	unlocked: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '13px',
		color: '#ffd23f',
		'line-height': 1.25,
	},
	/** The first row: the name, and Edit on the right, over Run. */
	top: {
		'align-self': 'stretch',
		display: 'flex',
		'align-items': 'flex-start',
		'justify-content': 'space-between',
		gap: '12px',
	},
	/** The last row: what they are, or where they're found, then Run on the right. */
	foot: {
		'align-self': 'stretch',
		'margin-top': 'auto',
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'space-between',
		gap: '12px',
	},
	/** What they are, or where they're found: wrapping, beside Run, if it's long. */
	status: {
		flex: 1,
		'min-width': 0,
	},
	goRow: {
		display: 'flex',
		gap: '10px',
		'flex-shrink': 0,
	},
	go: {
		// A line height of its own: Run ▶'s arrow, from another font, would
		// make it taller on a phone than Select Character is, out of its box.
		// Remi Pop sits a pixel low in its line: a pixel more under it.
		padding: '8px 14px 9px',
		'line-height': 1,
		background: '#ffd23f',
		color: 'var(--ink)',
		border: '3px solid var(--ink)',
		'font-family': 'var(--font-pixel)',
		'font-size': '18px',
		'box-shadow': '2px 2px 0 #b33a2a',
		'flex-shrink': 0,
	},
	/** The Edit button's key and word side by side, on ← Menu's look. */
	edit: {
		display: 'inline-flex',
		'align-items': 'center',
		gap: '8px',
		padding: '5px 12px 5px 6px',
		'font-size': '20px',
		'line-height': 1,
	},
	goLocked: {
		background: '#9aa3a8',
		'box-shadow': '2px 2px 0 var(--ink)',
		cursor: 'default',
	},
	goDenied: {
		animation: 'shake 0.3s',
	},
	/** A dark frame round a block of cards, as the original's grid has. */
	frame: {
		'box-sizing': 'border-box',
		background: 'rgba(15, 31, 41, 0.55)',
		border: '4px solid white',
		'box-shadow': '0 0 0 4px var(--ink)',
		animation: 'panel-in 0.35s 0.05s cubic-bezier(0.2, 1.4, 0.4, 1) both',
	},
	count: {
		color: '#ffd23f',
		'margin-left': '6px',
	},
} satisfies Record<string, JSX.CSSProperties>
