import {
	BALLOON_REACH,
	MilestoneBalloons,
} from '@/components/MilestoneBalloons'
import { Emoji, EmojiString } from '@/components/ui/Emoji'
import { css, cx } from '@style/css'
import { Match, Show, Switch } from 'solid-js'
import { ClubRaceChart } from './ClubRaceChart'
import {
	WrappedCourseRun,
	hasCourse,
	resolveCourseEvent,
} from './WrappedCourseRun'
import { SpotlightMembers, type WrappedSlide } from './WrappedSlides'

/**
 * One slide of the stories view, as it's drawn on its gradient: the same
 * whether it's playing in the story or being drawn into an image to share.
 */
export function StorySlide(props: {
	slide: WrappedSlide
	/** Held still, for an image of it: the course replay mid-race. */
	still?: boolean
}) {
	/** A card with a morning to replay, once its course's map is known to exist. */
	const courseSlide = () => {
		const slide = props.slide
		if (slide.kind !== 'card' || !slide.course) return null
		const { event, date, results } = slide.course
		const id = resolveCourseEvent(event, date, results)
		return id && hasCourse(id) === true
			? { ...slide, course: slide.course }
			: null
	}
	return (
		<Switch>
			<Match when={props.slide.kind === 'spotlight' ? props.slide : null}>
				{(spotlightSlide) => (
					<div class={styles.spotlight}>
						<div class={styles.spotlightTitle}>
							<EmojiString text={spotlightSlide().spotlight.title} />
						</div>
						<div class={styles.spotlightSubtitle}>
							{spotlightSlide().spotlight.subtitle}
						</div>
						<SpotlightMembers
							members={spotlightSlide().spotlight.members}
							compact
						/>
					</div>
				)}
			</Match>
			<Match when={courseSlide()}>
				{(cardSlide) => (
					<div class={styles.course}>
						<div class={styles.courseMap}>
							<WrappedCourseRun
								event={cardSlide().course.event}
								date={cardSlide().course.date}
								results={cardSlide().course.results}
								bottomInset="30%"
								still={props.still}
							/>
						</div>
						<div class={styles.courseWords}>
							<div class={cx(styles.body, styles.courseBody)}>
								{(cardSlide().storyBody ?? cardSlide().body)()}
							</div>
						</div>
					</div>
				)}
			</Match>
			<Match when={props.slide.kind === 'card' ? props.slide : null}>
				{(cardSlide) => (
					<>
						<Show
							when={cardSlide().balloons}
							fallback={
								// A lineup of members, or the club race, stands in for the emoji.
								<Show
									when={cardSlide().clubRace}
									fallback={
										<Show when={!cardSlide().lineup}>
											<div class={styles.emoji}>
												<Emoji emoji={cardSlide().emoji} animation="none" />
											</div>
										</Show>
									}
								>
									{(race) => (
										<ClubRaceChart race={race()} still={props.still} />
									)}
								</Show>
							}
						>
							{(milestone) => (
								<div
									class={styles.balloons}
									// Panda extracts styles statically, so the height this
									// needs — which follows the art's own reach — has to be
									// set here rather than in `css()`.
									style={{ height: `${BALLOON_KNOT_TOP + 24}px` }}
								>
									<MilestoneBalloons
										milestone={milestone()}
										side="center"
										inset={0}
										top={BALLOON_KNOT_TOP}
										scale={1}
									/>
								</div>
							)}
						</Show>
						<Show when={cardSlide().members}>
							{(members) => (
								<SpotlightMembers
									members={members()}
									compact
									lineup={cardSlide().lineup}
								/>
							)}
						</Show>
						<div class={styles.body}>
							{(cardSlide().storyBody ?? cardSlide().body)()}
						</div>
					</>
				)}
			</Match>
		</Switch>
	)
}

/**
 * Where the knot — and so the weight the bunch is tied to — sits inside
 * {@link styles.balloons}, leaving the whole of the balloons' reach above it.
 */
const BALLOON_KNOT_TOP = BALLOON_REACH + 6

const styles = {
	/**
	 * The bunch hangs inside this, tied to its weight — the same way it hangs off
	 * a milestone card, only tied in the middle. Tall enough for the whole of its
	 * reach, since the knot is placed at the bottom of it.
	 */
	balloons: css({
		position: 'relative',
		// Room under the weight so the bunch is tied above the members, not on
		// top of them.
		marginBottom: '1.25rem',
	}),
	/** The slide's pixel emoji, sized by the font size, as `Emoji` is. */
	emoji: css({
		fontSize: '4.5rem',
		lineHeight: 1,
		marginBottom: '1.25rem',
		display: 'flex',
		justifyContent: 'center',
		'& img': { imageRendering: 'pixelated' },
	}),
	/**
	 * The morning's replay, as tall as the slide allows, with the words over its
	 * foot on a fade, the way a story's caption sits on its picture.
	 */
	course: css({
		position: 'relative',
		width: '100%',
		height: 'min(70dvh, 620px)',
	}),
	/** The map fading out into the slide's own colour as the words begin. */
	courseMap: css({
		position: 'absolute',
		inset: 0,
		maskImage: 'linear-gradient(180deg, #000 62%, transparent 88%)',
	}),
	courseWords: css({
		position: 'absolute',
		left: 0,
		right: 0,
		bottom: 0,
	}),
	courseBody: css({
		paddingBottom: '0.5rem',
	}),
	body: css({
		fontSize: '1.6rem',
		fontWeight: 500,
		lineHeight: 1.35,
		// `pretty` over `balance`: balance evens out line lengths, which is for
		// headings, and it strands short trailing fragments. `pretty` specifically
		// avoids orphans, which is what leaves punctuation alone on a line.
		textWrap: 'pretty',
		'& strong': {
			fontSize: '2rem',
			fontWeight: 800,
			// Deliberately NOT inline-block. An atomic inline creates a soft-wrap
			// opportunity on both sides, so the full stop in "…<strong>68 times
			// </strong>. Thank you…" would break onto the next line on its own.
		},
		md: {
			fontSize: '1.9rem',
			'& strong': { fontSize: '2.4rem' },
		},
	}),
	spotlight: css({
		display: 'flex',
		flexDirection: 'column',
		// Stretch, not center — a centered column item sizes to its content and
		// will happily overflow the slide on a narrow screen.
		alignItems: 'stretch',
	}),
	spotlightTitle: css({
		fontSize: '1.6rem',
		fontWeight: 800,
		marginBottom: '0.4rem',
		textWrap: 'balance',
		md: { fontSize: '2rem' },
	}),
	spotlightSubtitle: css({
		fontSize: '1rem',
		opacity: 0.9,
		textWrap: 'balance',
	}),
}
