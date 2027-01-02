import type { JSX } from '@solidjs/web'
import { createSignal } from 'scoopjs'
import { For, Show, createEffect, onCleanup } from 'solid-js'
import type { Controls } from '../input'
import { play } from '../sfx'
import { CoursePreview } from '../ui/CoursePreview'
import { Goals } from '../ui/Goals'
import { OUTLINED, Panel } from '../ui/Menu'
import { freshStyle } from '../ui/freshStyle'
import { onHover } from '../ui/hover'
import { PLAYS } from './plays'
import type { Choosing, PlayKind } from './protocol'
import { playedNote } from './roomModes'

/** How many courses to a row. */
const COLUMNS = 4
/** Holding left or right, how long before it starts going on by itself, and then how often, in ms. */
const REPEAT_AFTER = 320
const REPEAT_EVERY = 110
/** Its longest word's length: a long one ("Lollapascoopza", "Midnattsloppet") is set smaller, to fit a card. */
const longestWord = (name: string) =>
	Math.max(...name.split(/\s+/).map((w) => w.length))
/** In a Mixup's list, the card that goes back to asking races or minigames, as the cursor's on it. */
export const BACK = -1
/** What each kind is called, asked which. */
const KINDS: { kind: PlayKind; name: string; count: (n: number) => string }[] =
	[
		{
			kind: 'race',
			name: 'Race',
			count: (n) => `${n} course${n === 1 ? '' : 's'}`,
		},
		{
			kind: 'minigame',
			name: 'Minigame',
			count: (n) => `${n} minigame${n === 1 ? '' : 's'}`,
		},
	]

/**
 * Pick and Choose, on the big screen: whoever's picking the next course,
 * how long they've got, and every course, the one they're on with a look
 * at it. Picked with their own controls, if they're at the big screen
 * (`controls`): left and right to go through them, down a row, jump to
 * pick; or clicked. On a phone, they pick on it, and everyone watches here.
 * In a Mixup, races and minigames both, they're asked which first, so it's
 * not one long list: then just those, with a card to go back.
 */
export function CoursePick(props: {
	choosing: Choosing
	/** The course they're on. */
	cursor: number
	/** Moving on to another, picking here. */
	onCursor?: (course: number) => void
	/** Picking it, here: none, if it's not picked here. */
	onPick?: (course: number) => void
	/** Saying races or minigames, here, in a Mixup; none, to be asked again. */
	onKind?: (kind?: PlayKind) => void
	/** Their controls, if they're picking with them here. */
	controls?: () => Controls
}) {
	/** Everything that can be picked (see `Choosing['pool']`). */
	const all = () => props.choosing.pool
	const ofKind = (kind: PlayKind) => all().filter((i) => PLAYS[i].kind === kind)
	/** Courses and minigames both on offer: a Mixup, asked which first. */
	const mixed = () =>
		all().some((i) => !PLAYS[i].minigame) &&
		all().some((i) => PLAYS[i].minigame)
	/** Asking: races or minigames? */
	const asking = () => mixed() && !props.choosing.kind
	/** What's in the list now, and where the cursor is along it: in a Mixup, the card back first. */
	const pool = () => {
		const kind = props.choosing.kind
		return mixed() && kind ? [BACK, ...ofKind(kind)] : all()
	}
	const at = () => Math.max(0, pool().indexOf(props.cursor))
	const move = (by: number) => {
		play('move')
		const count = pool().length
		props.onCursor?.(pool()[(((at() + by) % count) + count) % count])
	}
	/** Asking, the one they're on: the kind of course the cursor's on, to start with. */
	const [side, setSide] = createSignal<PlayKind>(
		PLAYS[props.cursor]?.kind ?? 'race',
	)
	const pickKind = (kind?: PlayKind) => {
		if (!props.onKind) return
		play('select')
		if (kind) {
			// On to the list, on the one they were on, if it's one of these.
			const these = ofKind(kind)
			if (!these.includes(props.cursor)) props.onCursor?.(these[0])
			setSide(kind)
		}
		props.onKind(kind)
	}
	const pick = (course: number) => {
		if (course === BACK) return pickKind(undefined)
		if (!props.onPick) return
		play('select')
		props.onPick(course)
	}

	// Their controls, read every frame: a press moves it, or picks; held,
	// it goes on by itself.
	let was: Controls | undefined
	let heldSince = 0
	let repeatedAt = 0
	let frame = requestAnimationFrame(function read(now) {
		frame = requestAnimationFrame(read)
		const held = props.controls?.()
		if (!held) return
		// Whatever was held as it opened, let go of first: the jump that
		// ended the last Round isn't a pick.
		was ??= held
		if (asking()) {
			const flip = held.right || held.left
			if (flip && !(was.right || was.left)) {
				play('move')
				setSide(side() === 'race' ? 'minigame' : 'race')
			}
			if (held.up && !was.up) pickKind(side())
			was = held
			return
		}
		const by = held.right ? 1 : held.left ? -1 : held.down ? COLUMNS : 0
		const wasBy = was.right ? 1 : was.left ? -1 : was.down ? COLUMNS : 0
		if (by && by !== wasBy) {
			move(by)
			heldSince = now
			repeatedAt = now
		} else if (
			by &&
			now - heldSince > REPEAT_AFTER &&
			now - repeatedAt > REPEAT_EVERY
		) {
			move(by)
			repeatedAt = now
		}
		if (held.up && !was.up) pick(props.cursor)
		was = held
	})
	onCleanup(() => cancelAnimationFrame(frame))

	const played = (course: number) => playedNote(props.choosing.played, course)
	const [shown, setShown] = createSignal(props.cursor)
	// The look at it waits a moment as they go through them, so it's not
	// built afresh for every one passed on the way.
	let settle: number | undefined
	const showSoon = (course: number) => {
		window.clearTimeout(settle)
		settle = window.setTimeout(() => setShown(course), 180)
	}
	createEffect(
		() => props.cursor,
		(cursor) => showSoon(cursor),
	)
	onCleanup(() => window.clearTimeout(settle))

	return (
		<div style={styles.screen}>
			<div style={styles.title}>
				<span style={{ ...styles.chip, background: props.choosing.colour }} />
				{props.choosing.name || `P${props.choosing.number}`}:{' '}
				{asking()
					? 'a race, or a minigame?'
					: props.choosing.kind === 'minigame' && mixed()
						? 'pick the next minigame'
						: 'pick the next course'}
				<span
					style={freshStyle({
						...styles.clock,
						...((props.choosing.secondsLeft ?? 99) <= 5 ? styles.clockLow : {}),
					})}
				>
					{props.choosing.secondsLeft}
				</span>
			</div>
			<Show when={asking()}>
				<div style={styles.kinds}>
					<For each={KINDS}>
						{(k) => (
							<button
								type="button"
								style={{
									...styles.kind,
									...(props.onKind && side() === k.kind ? styles.cardOn : {}),
									cursor: props.onKind ? 'pointer' : 'default',
								}}
								onMouseEnter={
									props.onKind ? onHover(() => setSide(k.kind)) : undefined
								}
								onClick={() => pickKind(k.kind)}
							>
								<span style={styles.kindName}>{k.name}</span>
								<span style={styles.kindCount}>
									{k.count(ofKind(k.kind).length)}
								</span>
							</button>
						)}
					</For>
				</div>
			</Show>
			<Show when={!asking()}>
				<div style={styles.body}>
					<Panel style={styles.previewPanel}>
						{/* A minigame's arena is drawn by the game, not the course: its
					    look would only be bare sky and grass, so it has none. */}
						<Show
							when={props.cursor !== BACK && !PLAYS[props.cursor]?.minigame}
						>
							<div style={styles.window}>
								<Show when={PLAYS[shown()]?.course} keyed>
									{(course) => (
										<CoursePreview course={course} width={300} height={169} />
									)}
								</Show>
							</div>
						</Show>
						<div style={styles.previewName}>
							{props.cursor === BACK
								? 'Back'
								: PLAYS[props.cursor]?.course.name}
						</div>
						<Show when={props.cursor === BACK}>
							<div style={styles.blurb}>
								A race instead, or a minigame: back to picking which.
							</div>
						</Show>
						{/* A minigame's goals say how it's won; a course has its blurb. */}
						<Show
							when={PLAYS[props.cursor]?.minigame}
							keyed
							fallback={
								<div style={styles.blurb}>
									{PLAYS[props.cursor]?.course.blurb}
								</div>
							}
						>
							{(minigame) => <Goals goals={minigame.goals} size={18} />}
						</Show>
					</Panel>
					<div style={styles.grid}>
						<For each={pool()}>
							{(i) =>
								i === BACK ? (
									<button
										type="button"
										style={{
											...styles.card,
											...(i === props.cursor ? styles.cardOn : {}),
											cursor: props.onKind ? 'pointer' : 'default',
										}}
										onMouseEnter={
											props.onKind
												? onHover(() => props.onCursor?.(i))
												: undefined
										}
										onClick={() => pick(i)}
									>
										<span style={styles.cardName}>
											← {props.choosing.kind === 'race' ? 'Minigames' : 'Races'}
										</span>
									</button>
								) : (
									<button
										type="button"
										style={freshStyle({
											...styles.card,
											...(i === props.cursor ? styles.cardOn : {}),
											...(played(i).dim && i !== props.cursor
												? styles.cardPlayed
												: {}),
											cursor: props.onPick ? 'pointer' : 'default',
										})}
										onMouseEnter={
											props.onPick
												? onHover(() => props.onCursor?.(i))
												: undefined
										}
										onClick={() => pick(i)}
									>
										<span
											style={{
												...styles.cardName,
												'font-size':
													longestWord(PLAYS[i].course.name) > 12
														? '12px'
														: '15px',
											}}
										>
											{PLAYS[i].course.name}
										</span>
										<Show when={played(i).note}>
											{(note) => <span style={styles.cardNote}>{note()}</span>}
										</Show>
									</button>
								)
							}
						</For>
					</div>
				</div>
			</Show>
		</div>
	)
}

const styles = {
	screen: {
		position: 'absolute',
		inset: 0,
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
		padding: '16px 20px 12px',
		'box-sizing': 'border-box',
		gap: '10px',
	},
	title: {
		...OUTLINED,
		display: 'flex',
		'align-items': 'center',
		gap: '10px',
		'font-size': '30px',
	},
	chip: {
		width: '18px',
		height: '18px',
		border: '3px solid white',
		'flex-shrink': 0,
	},
	clock: {
		'margin-left': '8px',
		padding: '2px 10px',
		background: 'rgba(15, 31, 41, 0.9)',
		border: '3px solid white',
		color: '#ffd23f',
		'text-shadow': 'none',
		'font-size': '26px',
	},
	/** The last five seconds: about to lose the choice. */
	clockLow: { color: 'var(--bus-red)', 'border-color': 'var(--bus-red)' },
	body: {
		display: 'flex',
		gap: '14px',
		flex: 1,
		'min-height': 0,
		width: '100%',
	},
	previewPanel: {
		width: '330px',
		'flex-shrink': 0,
		gap: '6px',
		padding: '12px',
	},
	window: {
		position: 'relative',
		width: '300px',
		height: '169px',
		overflow: 'hidden',
		border: '3px solid white',
		'flex-shrink': 0,
	},
	previewName: { 'font-size': '22px', color: '#ffd23f' },
	blurb: { 'font-size': '13px', 'line-height': 1.3, opacity: 0.9 },
	grid: {
		flex: 1,
		display: 'grid',
		'grid-template-columns': `repeat(${COLUMNS}, 1fr)`,
		'grid-auto-rows': '1fr',
		gap: '6px',
		'min-height': 0,
	},
	card: {
		display: 'flex',
		'flex-direction': 'column',
		'justify-content': 'center',
		'align-items': 'flex-start',
		gap: '2px',
		padding: '4px 10px',
		background: 'rgba(15, 31, 41, 0.9)',
		color: 'white',
		border: '3px solid white',
		'font-family': 'var(--font-pixel)',
		'text-align': 'left',
		'min-height': 0,
		overflow: 'hidden',
	},
	cardOn: { background: '#ffd23f', color: 'var(--ink)' },
	/** Played: solid still, so it reads over the scenery, but greyer. */
	cardPlayed: {
		color: 'rgba(255, 255, 255, 0.55)',
		'border-color': 'rgba(255, 255, 255, 0.4)',
	},
	cardName: { 'font-size': '15px', 'line-height': 1.1 },
	/** Asked first, in a Mixup: two big cards, races or minigames. */
	kinds: {
		flex: 1,
		display: 'flex',
		gap: '24px',
		width: '100%',
		'max-width': '760px',
		padding: '20px 0 40px',
		'box-sizing': 'border-box',
	},
	kind: {
		flex: 1,
		display: 'flex',
		'flex-direction': 'column',
		'justify-content': 'center',
		'align-items': 'center',
		gap: '12px',
		background: 'rgba(15, 31, 41, 0.9)',
		color: 'white',
		border: '4px solid white',
		'font-family': 'var(--font-pixel)',
	},
	kindName: { 'font-size': '48px' },
	kindCount: { 'font-size': '20px' },
	cardNote: { 'font-size': '11px' },
} satisfies Record<string, JSX.CSSProperties>
