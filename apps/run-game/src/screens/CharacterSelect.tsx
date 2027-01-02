import type { JSX } from '@solidjs/web'
import { For, Show } from 'solid-js'
import { OUTLINED_SHORT } from '../ui/Menu'
import { freshStyle } from '../ui/freshStyle'
import {
	BackButton,
	CARD_HEIGHT,
	CARD_WIDTH,
	EditButton,
	GoRow,
	PreviewInfo,
	PreviewStage,
	RunnerCard,
	type SelectProps,
	createRunnerSelect,
	previewStyles,
} from './runnerSelect/shared'

/**
 * Choosing who to run as: who's picked runs along a wide strip of Haga
 * across the top, on its right, what they are on its left (their name, a
 * line about them, how they're unlocked) with Run; and under it everyone,
 * in three sections side by side (your own, the club, and everyone there
 * is to unlock), four rows each, down to the bottom and together as wide
 * as the banner. Everyone's on screen at once: more runners in a section
 * make it a column wider. Each card's runner is at rest (see
 * `runners/rest.ts`) until they're picked, when they run.
 */
export function CharacterSelect(props: SelectProps) {
	const sel = createRunnerSelect(props)
	/** Your own are always two columns, scrolling past four rows; the rest grow wider. */
	const columns = (id: string, count: number) =>
		id === 'custom' ? YOURS_COLUMNS : Math.max(1, Math.ceil(count / ROWS))
	const shortTitle = (id: string, title: string) =>
		id === 'custom' ? 'Yours' : id === 'club' ? 'Club' : title
	return (
		<div style={styles.screen}>
			<BackButton sel={sel} style={styles.back} />
			<div style={styles.title}>Choose your runner</div>

			<div style={styles.banner}>
				<PreviewStage
					sel={sel}
					width={BANNER_WIDTH}
					height={STAGE_HEIGHT}
					lift={14}
					// Right of the middle, the dark box on the left.
					shift={-INFO_WIDTH / 2}
					markSize={130}
				/>
				<div style={styles.info}>
					<PreviewInfo
						sel={sel}
						align="left"
						corner={<EditButton sel={sel} />}
						foot={<GoRow sel={sel} />}
					/>
				</div>
			</div>

			<div style={styles.sections}>
				<For each={sel.sections()}>
					{(section) => (
						<div
							style={{
								...previewStyles.frame,
								...styles.block,
								...(section.id === 'custom' ? styles.yoursBlock : {}),
							}}
						>
							<div style={styles.tab}>
								{shortTitle(section.id, section.title)}
								{section.count && (
									<span style={previewStyles.count}>{section.count}</span>
								)}
							</div>
							<div
								class={section.id === 'custom' ? 'bare-scrollbar' : undefined}
								style={freshStyle({
									...styles.grid,
									...(section.id === 'custom' ? styles.scrolling : {}),
									...(section.id === 'custom' &&
									section.entries.length > ROWS * YOURS_COLUMNS
										? styles.scrollingFoot
										: {}),
									'grid-template-columns': `repeat(${columns(section.id, section.entries.length)}, ${CARD_WIDTH}px)`,
								})}
							>
								<For each={section.entries}>
									{(entry) => <RunnerCard entry={entry} sel={sel} />}
								</For>
								{/* Yours' places still to fill: room for runners of your own. */}
								<Show when={section.id === 'custom'}>
									<For
										each={Array.from({
											length: Math.max(
												0,
												ROWS * YOURS_COLUMNS - section.entries.length,
											),
										})}
									>
										{() => <div style={styles.emptySlot} />}
									</For>
								</Show>
							</div>
						</div>
					)}
				</For>
			</div>
		</div>
	)
}

/** Rows in every section: as many as fit under the banner. */
const ROWS = 4
const GAP = 4
/**
 * Your own runners' columns, however many there are: New and seven of
 * them fill it, and any more scroll, so the club and the unlocks keep
 * their room.
 */
const YOURS_COLUMNS = 2
/** How far a picked card's ring reaches out past it: kept clear of a scroll's edge. */
const RING = 5
/** Between the sections. */
const SECTION_GAP = 10
/** Over a section's cards, under its tab: clear of a picked card's ring. */
const TAB_ROOM = 10
const BANNER_TOP = 44
/** The banner's left edge, inside its ink outline, and the sections' under it. */
const BANNER_LEFT = 24
/** The ink outline round the banner, outside its white border. */
const BANNER_OUTLINE = 4
const BANNER_WIDTH = 912
/** Inside the banner's border: room for a runner 5× their size, 145 px. */
const STAGE_HEIGHT = 166
/** The dark box on the banner's right, with their name and Run. */
const INFO_WIDTH = 440
const SECTIONS_TOP = BANNER_TOP + STAGE_HEIGHT + 6 + 2 * 4 + 20
/** Under the sections, to the stage's bottom edge. */
const SECTIONS_BOTTOM = 8
/** The game's stage is always this tall, scaled to fit (see `ui/Stage.tsx`). */
const SCREEN_HEIGHT = 540
/** A section frame's border (`previewStyles.frame`). */
const FRAME_BORDER = 4
/** Four rows of cards, as tall as every section is. */
const FOUR_ROWS = ROWS * CARD_HEIGHT + (ROWS - 1) * GAP
/** Yours' scroll, inside its frame: from the top border to the bottom one. */
const YOURS_VIEW =
	SCREEN_HEIGHT - SECTIONS_TOP - SECTIONS_BOTTOM - 2 * FRAME_BORDER
/**
 * Under Yours' last row, scrolled: whatever's left under four rows a gap
 * down from the top, so wherever it stops, the top row's a gap down and
 * none of the row before it shows.
 */
const YOURS_FOOT = YOURS_VIEW - GAP - FOUR_ROWS

const styles = {
	screen: { position: 'absolute', inset: 0 },
	/**
	 * ← Menu, over the banner's top left corner: its edge in line with the
	 * banner's outside edge (its ink outline's), and clear of it, a few
	 * pixels over it, as tall as the title beside it. Remi Pop sits a pixel
	 * low in its line: a pixel more under it than over it centres it.
	 */
	back: {
		position: 'absolute',
		left: `${BANNER_LEFT - BANNER_OUTLINE}px`,
		top: '6px',
		padding: '3px 10px 4px',
		'font-size': '15px',
		'line-height': 1,
	},
	title: {
		...OUTLINED_SHORT,
		position: 'absolute',
		// Across the whole top, over the Menu button: not in the way of it.
		'pointer-events': 'none',
		left: 0,
		right: 0,
		top: '6px',
		'text-align': 'center',
		'font-size': '28px',
		'line-height': 1,
		'white-space': 'nowrap',
		animation: 'title-in 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both',
	},
	banner: {
		position: 'absolute',
		left: `${BANNER_LEFT}px`,
		top: `${BANNER_TOP}px`,
		width: `${BANNER_WIDTH}px`,
		'box-sizing': 'border-box',
		border: '4px solid white',
		// The ink outline round it, as the sections have: no drop shadow.
		'box-shadow': `0 0 0 ${BANNER_OUTLINE}px var(--ink)`,
		animation: 'panel-in 0.35s cubic-bezier(0.2, 1.4, 0.4, 1) both',
		// The stage's own border is under the banner's.
		margin: 0,
		overflow: 'hidden',
	},
	info: {
		position: 'absolute',
		top: '10px',
		left: '10px',
		bottom: '10px',
		width: `${INFO_WIDTH}px`,
		'box-sizing': 'border-box',
		padding: '12px 16px',
		display: 'flex',
		'flex-direction': 'column',
		gap: '6px',
		color: 'white',
		background: 'rgba(15, 31, 41, 0.88)',
		border: '3px solid white',
	},
	sections: {
		position: 'absolute',
		left: `${BANNER_LEFT}px`,
		right: '24px',
		top: `${SECTIONS_TOP}px`,
		// Down to the bottom, all of them: as wide as the banner over them.
		bottom: `${SECTIONS_BOTTOM}px`,
		display: 'flex',
		'align-items': 'stretch',
		// Tight enough for Yours' scrollbar to fit without pushing past the banner.
		gap: `${SECTION_GAP}px`,
	},
	block: {
		position: 'relative',
		// Room over the cards for its tab, clear of a picked card's ring.
		padding: `${TAB_ROOM}px ${RING}px ${RING}px`,
		// As wide as its cards, and a share of the room left over.
		flex: '1 0 auto',
		display: 'flex',
		'justify-content': 'center',
	},
	/**
	 * Your own: as wide as its two columns and their scrollbar, and no
	 * wider, so its scrollbar's against the frame's right edge. The other
	 * sections share what room's left over.
	 */
	yoursBlock: {
		flex: '0 0 auto',
	},
	/** The section's name, on a tab over its top left corner. */
	tab: {
		position: 'absolute',
		// Over its frame's top border: clear of the banner's outline over
		// it, and of the cards under it, by a few pixels each.
		left: '6px',
		// From inside the frame's 4 px border: 16 up is 12 over its outside.
		top: '-16px',
		display: 'flex',
		'align-items': 'center',
		'justify-content': 'center',
		// Remi Pop sits a pixel low in its line: a pixel more under it than
		// over it centres its capitals.
		padding: '1px 7px 3px',
		background: 'var(--ink)',
		color: 'white',
		border: '3px solid white',
		'font-size': '12px',
		'line-height': 1,
		'white-space': 'nowrap',
	},
	grid: {
		display: 'grid',
		gap: `${GAP}px`,
		'grid-auto-rows': `${CARD_HEIGHT}px`,
	},
	/**
	 * One of Yours' empty places, till it's filled: the New card's dashed
	 * border (`cardStyles.cardNew`), much fainter, with no fill and no +.
	 * Not a card: the arrows and the pointer pass it by.
	 */
	emptySlot: {
		width: `${CARD_WIDTH}px`,
		height: `${CARD_HEIGHT}px`,
		'box-sizing': 'border-box',
		border: '3px dashed rgba(255, 255, 255, 0.2)',
	},
	/**
	 * Your own, four rows tall and scrolling past them. It takes in its
	 * section's padding, so its scrollbar runs the frame's full height, top
	 * to bottom, against its right edge; and pads itself by as much, so the
	 * cards sit where they would have, a picked card's ring kept inside the
	 * scroll. The arrows scroll to the picked card (see `createRunnerSelect`).
	 */
	scrolling: {
		// As tall as its section, which is four rows: stretched to it, not
		// capped at four rows' height, so it reaches the frame's bottom edge.
		'align-self': 'stretch',
		'overflow-y': 'auto',
		'overflow-x': 'hidden',
		padding: `${TAB_ROOM}px ${RING}px ${RING}px`,
		margin: `-${TAB_ROOM}px -${RING}px -${RING}px`,
		// Scrolled to whole rows, the top one a gap down: a picked card's ring
		// and all, none of the row before it.
		'scroll-padding': `${GAP}px ${RING}px ${YOURS_FOOT}px`,
		'align-content': 'start',
		// The game's own scrollbar, just the bar (`.bare-scrollbar`, in
		// styles.css), a ring's width off the cards and against the frame:
		// set no `scrollbar-width` or `scrollbar-color` here, or Chrome drops it.
	},
	/**
	 * Yours, with more than four rows to scroll: room under the last one, so
	 * scrolled to the end, the top row's a gap down, as it is anywhere else.
	 * Not with four rows or fewer, or it'd overflow by that much and show a
	 * scrollbar with nothing to scroll.
	 */
	scrollingFoot: {
		'padding-bottom': `${YOURS_FOOT}px`,
	},
} satisfies Record<string, JSX.CSSProperties>
