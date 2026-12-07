import { type RunnerData, hasHeaderArtwork, runners } from '@/data/runners'
import { getMemberRoute } from '@/utils/memberRoute'
import { ordinalSuffix } from '@shared/calendar/milestones'
import { A } from '@solidjs/router'
import { css } from '@style/css'
import { Show } from 'solid-js'
import { MilestoneBalloons } from './MilestoneBalloons'
import { DirtBlock } from './ui/DirtBlock'
import { RunnerPose } from './wrapped/RunnerPose'

/** Club members by their parkrun id, for turning a result row into a sprite. */
const byParkrunId = new Map<string, { key: string; data: RunnerData }>()
for (const [key, [runner]] of Object.entries(runners)) {
	const data = runner()
	if (data.id) byParkrunId.set(data.id, { key, data })
}

export interface MajorMilestone {
	parkrunId: string
	name: string
	/** The run number they reached — one of the ones we have balloons for. */
	milestone: number
	/** Where they ran it. */
	eventName: string
	/** Which side the balloons are tied to, alternating down the page. */
	side: 'left' | 'right'
}

/**
 * A runner's big milestone, with the balloons to match tied to the side of the
 * card. The bunch rises past the top of the card, which is why consecutive
 * cards put theirs on opposite sides — see `majorMilestonesByDate`.
 */
export function MilestoneCard(props: { milestone: MajorMilestone }) {
	const runner = () => byParkrunId.get(props.milestone.parkrunId)
	const name = () => runner()?.data.name ?? props.milestone.name
	const memberRoute = () =>
		getMemberRoute(props.milestone.parkrunId, props.milestone.name)

	return (
		<div class={styles.sizer}>
			<DirtBlock class={styles.block}>
				<div class={styles.card} data-milestone-card={props.milestone.side}>
					<MilestoneBalloons
						milestone={props.milestone.milestone}
						side={props.milestone.side}
						inset="var(--balloon-inset)"
						top="var(--balloon-knot-drop)"
					/>
					<Show when={runner()} keyed>
						{({ key, data }) => (
							<Show when={hasHeaderArtwork(data)}>
								<div class={styles.figure}>
									{/* A milestone's a party: they're dancing (sat down if they've no dance). */}
									<RunnerPose runnerKey={key} runner={data} pose="dance" />
								</div>
							</Show>
						)}
					</Show>
					<h4 class={styles.title}>
						<Show when={memberRoute()} fallback={<span>{name()}</span>}>
							{(href) => (
								<A href={href()} class={styles.link}>
									{name()}
								</A>
							)}
						</Show>
						's {ordinalSuffix(props.milestone.milestone)} parkrun!
					</h4>
					<p class={styles.detail}>
						A milestone run at {props.milestone.eventName}.
					</p>
				</div>
			</DirtBlock>
		</div>
	)
}

/**
 * How the bunch is placed: clear of the card's side by this much at its widest,
 * and tied on this far down from the card's top. Measured from the top so the
 * overhang above the card is the same whatever height the card ends up.
 *
 * A wide card ties it lower, level with the dancer beside it, so less of the
 * bunch hangs over the block above. A narrow card has no room beside the
 * dancer, so the bunch floats up behind them, clear of the date above.
 */
const BALLOON_INSET = 6
const BALLOON_KNOT_DROP = 54
/**
 * A narrow card's bunch goes out over the block's 1rem margin, onto the edge
 * of the dirt, to keep as much of the number out from behind the dancer as it
 * can.
 */
const BALLOON_INSET_NARROW = -12
const BALLOON_KNOT_DROP_WIDE = 104

const styles = {
	/**
	 * Nothing but a container for the card to measure itself against.
	 *
	 * Whether the bunch can hang over the block above comes down to how wide the
	 * card is — wide enough and it lands on the empty dirt either side of that
	 * block's text, narrow and it lands on the words. The viewport doesn't
	 * answer that on its own: the home page's results column is much narrower
	 * beside the sidebar than it is once the sidebar drops away below it.
	 */
	sizer: css({
		containerType: 'inline-size',
		containerName: 'milestoneCard',
	}),
	/** Room at the top for the bunch, most of which is drawn above the card. */
	block: css({
		// A narrow card can't give the bunch the run of the block above — it would
		// land on the words rather than the dirt either side of them — so it
		// reserves most of the scaled-down reach, leaving the balloons to nose
		// just over the bottom edge.
		mt: '48px',
		// With room to the sides, the card reserves nothing at all: it sits the
		// ordinary gap below whatever is above it, like any other block, and the
		// bunch is left to hang over that block's dirt.
		'@container milestoneCard (min-width: 610px)': {
			mt: '0',
		},
	}),
	card: css({
		'--balloon-knot-drop': `${BALLOON_KNOT_DROP}px`,
		'--balloon-inset': `${BALLOON_INSET_NARROW}px`,
		'@container milestoneCard (min-width: 610px)': {
			'--balloon-knot-drop': `${BALLOON_KNOT_DROP_WIDE}px`,
			'--balloon-inset': `${BALLOON_INSET}px`,
		},
		display: 'flex',
		flexDirection: 'column',
		gap: '0.25rem',
	}),
	figure: css({
		// In front of the balloons (the bunch is at 25), which on a narrow card
		// float up behind the dancer.
		position: 'relative',
		zIndex: 26,
		display: 'flex',
		justifyContent: 'center',
		// The runner (like a sitting `CharacterImage`) is drawn to tuck up under
		// whatever is above it, which here is the top of the card: 35px brings a
		// sitter back down, and the rest is headroom for a dancer, stood taller
		// (up to 35 sprite pixels) than they'd sit.
		mt: '52px',
	}),
	title: css({
		fontWeight: 'bold',
		fontSize: '1.5em',
	}),
	link: css({
		color: 'inherit',
	}),
	detail: css({
		fontStyle: 'italic',
	}),
}
