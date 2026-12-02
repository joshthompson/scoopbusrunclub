import { Emoji } from '@/components/ui/Emoji'
import { Modal } from '@/components/ui/Modal'
import { track } from '@/utils/analytics'
import type { WrappedStats } from '@/utils/wrapped'
import { css } from '@style/css'
import { For, type JSX, Show, createSignal, onCleanup, onMount } from 'solid-js'
import { Portal } from 'solid-js/web'
import { StorySlide } from './StorySlide'
import { WrappedGift } from './WrappedGift'
import type { WrappedSlide } from './WrappedSlides'
import { storyBackground } from './wrappingPaper'

/**
 * Wrapped as a picture to share: one story slide, or the year's headline
 * numbers, drawn into a phone-story-sized card (9:16) and turned into a PNG.
 *
 * The card is rendered for real, offscreen and inside the page's own tree
 * (so the router's there for the member links), then photographed with
 * `modern-screenshot`. That way it's the same slide the story shows, sprites,
 * pixel emoji and all, rather than a second drawing of it to keep in step.
 */

/** What's being shared, and enough about it to name the file and track it. */
export type ShareTarget =
	| {
			kind: 'slide'
			slide: WrappedSlide
			year: number
			preview: boolean
			slideNumber: number
			slideCount: number
	  }
	| { kind: 'summary'; stats: WrappedStats; year: number; preview: boolean }

/** The card's size in CSS pixels: a phone story, 9:16. */
const CARD_WIDTH = 360
const CARD_HEIGHT = 640
/** Exported at three times that, 1080×1920, which is what stories expect. */
const EXPORT_SCALE = 3

const FONTS_CSS =
	'https://fonts.googleapis.com/css2?family=Cabin:ital,wght@0,400..700;1,400..700&family=Jersey+10&display=swap'

/** A file fetched, as a `data:` URL. */
async function dataUrl(url: string): Promise<string> {
	const blob = await (await fetch(url)).blob()
	return new Promise((resolve, reject) => {
		const reader = new FileReader()
		reader.onload = () => resolve(reader.result as string)
		reader.onerror = () => reject(reader.error)
		reader.readAsDataURL(blob)
	})
}

/**
 * The site's Google Fonts, as CSS the screenshot can embed, with the font
 * files themselves inlined. Its stylesheet is cross-origin, so its rules
 * can't be read from the page: fetched instead (Google serves it to anyone).
 * The files have to be inlined because the picture is drawn from an SVG,
 * which won't load anything from elsewhere, and `modern-screenshot` takes
 * CSS handed to it as it is. Only the `latin` subset, which has å, ä and ö:
 * the others would only make it slower. Once a page load.
 */
let fontsCss: Promise<string | undefined> | undefined
function loadFontsCss() {
	fontsCss ??= (async () => {
		const css = await (await fetch(FONTS_CSS)).text()
		const faces = [
			...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*{[^}]*})/g),
		]
			.filter(([, subset]) => subset === 'latin')
			.map(([, , face]) => face)
		const inlined = await Promise.all(
			faces.map(async (face) => {
				const url = face.match(/url\(([^)]+)\)/)?.[1]
				return url ? face.replace(url, await dataUrl(url)) : face
			}),
		)
		return inlined.join('\n')
	})().catch(() => undefined)
	return fontsCss
}

function fileName(target: ShareTarget): string {
	const what = target.kind === 'slide' ? target.slide.id : 'summary'
	return `scoop-bus-wrapped-${target.year}-${what}.png`
		.toLowerCase()
		.replace(/[^a-z0-9.-]+/g, '-')
}

/** Every picture in the card loaded and decoded, so none is photographed blank. */
async function picturesReady(node: HTMLElement) {
	await Promise.all(
		[...node.querySelectorAll('img')].map((img) =>
			img.decode().catch(() => undefined),
		),
	)
}

/** Shrinks the card's middle to fit, if a long slide would spill out of it. */
function fit(box: HTMLElement, content: HTMLElement) {
	content.style.transform = ''
	const padding = getComputedStyle(box)
	const room =
		box.clientHeight -
		Number.parseFloat(padding.paddingTop) -
		Number.parseFloat(padding.paddingBottom)
	const needs = content.scrollHeight
	if (needs > room) content.style.transform = `scale(${room / needs})`
}

async function capture(card: HTMLElement): Promise<Blob> {
	const [{ domToBlob }, cssText] = await Promise.all([
		import('modern-screenshot'),
		loadFontsCss(),
	])
	return domToBlob(card, {
		width: CARD_WIDTH,
		height: CARD_HEIGHT,
		scale: EXPORT_SCALE,
		type: 'image/png',
		font: cssText ? { cssText } : undefined,
	})
}

function download(blob: Blob, name: string) {
	const url = URL.createObjectURL(blob)
	const link = document.createElement('a')
	link.href = url
	link.download = name
	document.body.append(link)
	link.click()
	link.remove()
	// Long enough for the download to have started from it.
	setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * The share sheet: draws the card, then offers the system share sheet (where
 * there is one that takes pictures) and a plain download.
 */
export function WrappedShareSheet(props: {
	target: ShareTarget
	onClose: () => void
}) {
	const [blob, setBlob] = createSignal<Blob>()
	const [previewUrl, setPreviewUrl] = createSignal<string>()
	const [failed, setFailed] = createSignal(false)
	let card: HTMLDivElement | undefined

	const name = () => fileName(props.target)
	const file = () => {
		const made = blob()
		return made ? new File([made], name(), { type: 'image/png' }) : undefined
	}
	const canShare = () => {
		const made = file()
		try {
			return Boolean(made && navigator.canShare?.({ files: [made] }))
		} catch {
			return false
		}
	}

	onMount(async () => {
		if (!card) return
		try {
			await document.fonts.ready
			await picturesReady(card)
			for (const box of card.querySelectorAll<HTMLElement>('[data-fit]')) {
				const content = box.firstElementChild
				if (content instanceof HTMLElement) fit(box, content)
			}
			const made = await capture(card)
			setBlob(made)
			setPreviewUrl(URL.createObjectURL(made))
		} catch (error) {
			console.error('Wrapped share image failed', error)
			setFailed(true)
		}
	})
	onCleanup(() => {
		const url = previewUrl()
		if (url) URL.revokeObjectURL(url)
	})

	// Escape closes the sheet, ahead of anything underneath listening for it
	// (the story would close itself).
	onMount(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== 'Escape') return
			event.stopPropagation()
			event.preventDefault()
			props.onClose()
		}
		window.addEventListener('keydown', onKey, true)
		onCleanup(() => window.removeEventListener('keydown', onKey, true))
	})

	const shared = (method: 'share' | 'download') => {
		const target = props.target
		track('wrapped_image_shared', {
			wrapped_year: target.year,
			is_preview: target.preview,
			share_method: method,
			share_source: target.kind === 'slide' ? 'story' : 'page',
			...(target.kind === 'slide' && {
				slide_name: target.slide.id,
				slide_number: target.slideNumber,
				slide_count: target.slideCount,
			}),
		})
	}

	const save = () => {
		const made = blob()
		if (!made) return
		download(made, name())
		shared('download')
	}

	const share = async () => {
		const made = file()
		if (!made) return
		try {
			await navigator.share({
				files: [made],
				title: `Scoop Bus Wrapped ${props.target.year}`,
				text: `Scoop Bus Wrapped ${props.target.year} → https://scoopbus.run/wrapped/${props.target.year}`,
			})
			shared('share')
		} catch (error) {
			// Closed the share sheet without picking anything.
			if (error instanceof DOMException && error.name === 'AbortError') return
			save()
		}
	}

	return (
		<>
			<Modal title="Share" onClose={props.onClose} maxWidth="420px">
				<div class={styles.sheet}>
					<Show
						when={previewUrl()}
						fallback={
							<Show
								when={!failed()}
								fallback={
									<p class={styles.status}>
										Sorry, that one wouldn't wrap. Try again?
									</p>
								}
							>
								<div class={styles.wrapping}>
									<WrappedGift scale={3} />
									<p class={styles.status}>Wrapping it up…</p>
								</div>
							</Show>
						}
					>
						{(url) => (
							<img
								src={url()}
								alt={`Scoop Bus Wrapped ${props.target.year}, ready to share`}
								class={styles.preview}
							/>
						)}
					</Show>
					<div class={styles.buttons}>
						<Show when={canShare()}>
							<button type="button" class={styles.primary} onClick={share}>
								Share
							</button>
						</Show>
						<button
							type="button"
							class={canShare() ? styles.secondary : styles.primary}
							onClick={save}
							disabled={!blob()}
						>
							Save image
						</button>
					</div>
				</div>
			</Modal>

			{/* The card itself, off the edge of the screen, for photographing. */}
			<Portal>
				<div class={styles.offscreen} aria-hidden="true">
					<div ref={card} class={styles.card}>
						{(() => {
							const target = props.target
							return target.kind === 'slide' ? (
								<SlideCard slide={target.slide} year={target.year} />
							) : (
								<SummaryCard stats={target.stats} year={target.year} />
							)
						})()}
					</div>
				</div>
			</Portal>
		</>
	)
}

// ---------------------------------------------------------------------------
// The cards
// ---------------------------------------------------------------------------

function CardFrame(props: {
	background: string
	year: number
	header?: boolean
	children: JSX.Element
}) {
	return (
		<div
			class={styles.frame}
			// On the wrapping paper, as the story is, from the year it began.
			style={{ background: storyBackground(props.background, props.year) }}
		>
			<Show when={props.header !== false}>
				<div class={styles.header}>
					<WrappedGift scale={1} still />
					<span>
						Scoop Bus Wrapped <span class={styles.gold}>{props.year}</span>
					</span>
				</div>
			</Show>
			{/* The middle shrinks what's in it to fit, if it has to: see `fit`. */}
			<div class={styles.middle} data-fit>
				<div class={styles.fitted}>{props.children}</div>
			</div>
			<div class={styles.footer}>scoopbus.run</div>
		</div>
	)
}

function SlideCard(props: { slide: WrappedSlide; year: number }) {
	return (
		<CardFrame background={props.slide.gradient} year={props.year}>
			<StorySlide slide={props.slide} still />
		</CardFrame>
	)
}

/** The year's headline numbers, the ones there are any of. */
function summaryTiles(stats: WrappedStats) {
	const plural = (n: number, one: string, many: string) =>
		n === 1 ? one : many
	return [
		{
			emoji: '🏃',
			value: stats.totalRuns,
			label: plural(stats.totalRuns, 'parkrun', 'parkruns'),
		},
		{ emoji: '🛣️', value: stats.totalDistanceKm, label: 'km run together' },
		{
			emoji: '📍',
			value: stats.uniqueEvents,
			label: plural(stats.uniqueEvents, 'event', 'events'),
		},
		{
			emoji: '🌍',
			value: stats.uniqueCountries,
			label: plural(stats.uniqueCountries, 'country', 'countries'),
		},
		{
			emoji: '📅',
			value: stats.activeMembers,
			label: plural(stats.activeMembers, 'member active', 'members active'),
		},
		{
			emoji: '⚡',
			value: stats.totalPBs,
			label: plural(stats.totalPBs, 'personal best', 'personal bests'),
		},
		{
			emoji: '🦺🟡',
			value: stats.volunteerSessions,
			label: plural(
				stats.volunteerSessions,
				'volunteer session',
				'volunteer sessions',
			),
		},
		{
			emoji: '✨',
			value: stats.newEventsDiscovered,
			label: plural(stats.newEventsDiscovered, 'new event', 'new events'),
		},
	].filter((tile) => tile.value > 0)
}

function SummaryCard(props: { stats: WrappedStats; year: number }) {
	return (
		<CardFrame background={SUMMARY_GRADIENT} year={props.year} header={false}>
			<div class={styles.summary}>
				<WrappedGift scale={3} still />
				<div class={styles.summaryTitle}>
					Scoop Bus Wrapped <span class={styles.gold}>{props.year}</span>
				</div>
				<div class={styles.summarySubtitle}>Our year of parkrun</div>
				<div class={styles.tiles}>
					<For each={summaryTiles(props.stats)}>
						{(tile) => (
							<div class={styles.tile}>
								<Emoji emoji={tile.emoji} animation="none" />
								<div class={styles.tileValue}>
									{tile.value.toLocaleString()}
								</div>
								<div class={styles.tileLabel}>{tile.label}</div>
							</div>
						)}
					</For>
				</div>
			</div>
		</CardFrame>
	)
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const OUTLINE = '#1a1014'
const GOLD = '#f9cf43'
const GOLD_SHADE = '#e09a18'
/** The homepage banner's colours, so the summary reads as the same thing. */
const SUMMARY_GRADIENT =
	'linear-gradient(160deg, #5b21b6 0%, #a21caf 55%, #e11d48 100%)'

const BUTTON = {
	flex: 1,
	fontFamily: '"Jersey 10", sans-serif',
	fontSize: '1.4rem',
	lineHeight: 1,
	textTransform: 'uppercase',
	letterSpacing: '0.04em',
	padding: '0.55rem 1rem 0.45rem',
	border: `2px solid ${OUTLINE}`,
	borderRadius: '4px',
	cornerShape: 'notch',
	cursor: 'pointer',
	_disabled: { opacity: 0.5, cursor: 'default' },
} as const

const styles = {
	sheet: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '1rem',
	}),
	wrapping: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '1rem',
		// Room for the lid's hop, and about as tall as the picture will be, so
		// the buttons don't jump far when it arrives.
		padding: '3rem 0 1rem',
		minHeight: '200px',
		justifyContent: 'flex-end',
	}),
	status: css({
		fontWeight: 600,
		textAlign: 'center',
	}),
	preview: css({
		display: 'block',
		maxWidth: '100%',
		maxHeight: 'min(60dvh, 520px)',
		borderRadius: '4px',
		cornerShape: 'notch',
		border: `2px solid ${OUTLINE}`,
		boxShadow: `0 4px 0 ${OUTLINE}`,
	}),
	buttons: css({
		display: 'flex',
		gap: '0.75rem',
		width: '100%',
	}),
	primary: css({
		...BUTTON,
		color: OUTLINE,
		background: `linear-gradient(180deg, #fff3a8 0 3px, ${GOLD} 3px)`,
		boxShadow: `0 3px 0 ${GOLD_SHADE}, 0 5px 0 ${OUTLINE}`,
	}),
	secondary: css({
		...BUTTON,
		color: OUTLINE,
		background: 'var(--color-white)',
		boxShadow: `0 3px 0 #c9c9c9, 0 5px 0 ${OUTLINE}`,
	}),
	/** Laid out for real, so it can be photographed, but well off the screen. */
	offscreen: css({
		position: 'fixed',
		left: '-10000px',
		top: 0,
		pointerEvents: 'none',
	}),
	card: css({
		width: `${CARD_WIDTH}px`,
		height: `${CARD_HEIGHT}px`,
	}),
	frame: css({
		position: 'relative',
		width: '100%',
		height: '100%',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'stretch',
		overflow: 'hidden',
		color: 'var(--color-white)',
		textAlign: 'center',
		textShadow: '0 2px 12px rgba(0,0,0,0.35)',
		padding: '1.5rem 1.25rem 1.1rem',
		// Names are links in the story, but there's nothing to tap in a picture.
		'& a': { textDecoration: 'none' },
	}),
	header: css({
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		gap: '0.6rem',
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.5rem',
		lineHeight: 1,
		letterSpacing: '0.04em',
		textTransform: 'uppercase',
		whiteSpace: 'nowrap',
		textShadow: `2px 2px 0 ${OUTLINE}`,
	}),
	gold: css({
		color: GOLD,
	}),
	middle: css({
		flex: 1,
		minHeight: 0,
		display: 'flex',
		flexDirection: 'column',
		justifyContent: 'center',
		// The sprites stand up out of their boxes: room for them at the top.
		paddingTop: '1.5rem',
	}),
	fitted: css({
		transformOrigin: '50% 50%',
	}),
	footer: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '1.4rem',
		lineHeight: 1,
		letterSpacing: '0.06em',
		opacity: 0.95,
		textShadow: `2px 2px 0 ${OUTLINE}`,
	}),
	summary: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.4rem',
	}),
	summaryTitle: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2.6rem',
		lineHeight: 0.95,
		marginTop: '0.6rem',
		textShadow: `2px 2px 0 ${OUTLINE}`,
	}),
	summarySubtitle: css({
		fontSize: '1rem',
		fontWeight: 600,
		marginBottom: '0.6rem',
	}),
	tiles: css({
		display: 'grid',
		gridTemplateColumns: '1fr 1fr',
		gap: '0.5rem',
		width: '100%',
	}),
	tile: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '0.15rem',
		padding: '0.5rem 0.4rem',
		background: 'rgba(0,0,0,0.22)',
		border: `2px solid ${OUTLINE}`,
		borderRadius: '4px',
		cornerShape: 'notch',
		textShadow: 'none',
	}),
	tileValue: css({
		fontFamily: '"Jersey 10", sans-serif',
		fontSize: '2.1rem',
		lineHeight: 1,
		color: GOLD,
		textShadow: `2px 2px 0 ${OUTLINE}`,
	}),
	tileLabel: css({
		fontSize: '0.8rem',
		fontWeight: 600,
		lineHeight: 1.15,
	}),
}
