import { For, type JSX } from 'solid-js'
import { OUTLINED } from '../ui/Menu'
import {
	BackButton,
	CARD_HEIGHT,
	CARD_WIDTH,
	GoRow,
	PreviewInfo,
	PreviewStage,
	RunnerCard,
	type SelectProps,
	createRunnerSelect,
	hintText,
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
	const columns = (count: number) => Math.max(1, Math.ceil(count / ROWS))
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
					<PreviewInfo sel={sel} align="left" />
					<div style={styles.infoFoot}>
						<GoRow sel={sel} />
						<div style={styles.hint}>{hintText(sel)}</div>
					</div>
				</div>
			</div>

			<div style={styles.sections}>
				<For each={sel.sections()}>
					{(section) => (
						<div style={{ ...previewStyles.frame, ...styles.block }}>
							<div style={styles.tab}>
								{shortTitle(section.id, section.title)}
								{section.count && (
									<span style={previewStyles.count}>{section.count}</span>
								)}
							</div>
							<div
								style={{
									...styles.grid,
									'grid-template-columns': `repeat(${columns(section.entries.length)}, ${CARD_WIDTH}px)`,
								}}
							>
								<For each={section.entries}>
									{(entry) => <RunnerCard entry={entry} sel={sel} />}
								</For>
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
const BANNER_TOP = 44
const BANNER_WIDTH = 912
/** Inside the banner's border: room for a runner 5× their size, 145 px. */
const STAGE_HEIGHT = 166
/** The dark box on the banner's right, with their name and Run. */
const INFO_WIDTH = 440
const SECTIONS_TOP = BANNER_TOP + STAGE_HEIGHT + 6 + 2 * 4 + 20

const styles = {
	screen: { position: 'absolute', inset: 0 },
	back: {
		position: 'absolute',
		left: '24px',
		top: '6px',
		padding: '3px 10px',
		'font-size': '15px',
	},
	title: {
		...OUTLINED,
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
		left: '24px',
		top: `${BANNER_TOP}px`,
		width: `${BANNER_WIDTH}px`,
		'box-sizing': 'border-box',
		border: '4px solid white',
		// The ink outline round it, as the sections have: no drop shadow.
		'box-shadow': '0 0 0 4px var(--ink)',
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
	infoFoot: {
		'margin-top': 'auto',
		display: 'flex',
		'align-items': 'center',
		gap: '12px',
	},
	hint: {
		'font-family': '"Cabin", sans-serif',
		'font-size': '12px',
		opacity: 0.75,
		'line-height': 1.2,
	},
	sections: {
		position: 'absolute',
		left: '24px',
		right: '24px',
		top: `${SECTIONS_TOP}px`,
		// Down to the bottom, all of them: as wide as the banner over them.
		bottom: '8px',
		display: 'flex',
		'align-items': 'stretch',
		gap: '16px',
	},
	block: {
		position: 'relative',
		// Room over the cards for its tab, clear of a picked card's ring.
		padding: '10px 5px 5px',
		// As wide as its cards, and a share of the room left over.
		flex: '1 0 auto',
		display: 'flex',
		'justify-content': 'center',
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
} satisfies Record<string, JSX.CSSProperties>
