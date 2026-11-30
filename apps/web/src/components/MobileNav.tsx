import { runners } from '@/data/runners'
import { track } from '@/utils/analytics'
import { dismissProfileHint, me, showProfileHint } from '@/utils/me'
import { memberRouteFor } from '@shared/members'
import { A, useLocation } from '@solidjs/router'
import { css } from '@style/css'
import {
	For,
	Show,
	createEffect,
	createMemo,
	createSignal,
	on,
	onCleanup,
} from 'solid-js'
import { Emoji } from './ui/Emoji'
import { SnowShelf } from './ui/SnowShelf'

type NavItem = {
	href: string
	/** Short label shown under the icon in the bar */
	label: string
	/** Full label shown in the "More" sheet */
	fullLabel: string
	emoji: string
	/** Leaves the site, opening in a new tab rather than through the router */
	external?: boolean
	/** An image drawn in place of the emoji */
	image?: string
	/** The starred member's own page, which gets the onboarding arrow */
	profile?: boolean
}

/** Wrapped points at last year until December, matching the Explore block */
function wrappedYear(): number {
	const now = new Date()
	return now.getFullYear() - (now.getMonth() === 11 ? 0 : 1)
}

/** How many real links fit in the bar before the rest move into the "More" sheet */
const VISIBLE_COUNT = 4

/**
 * The starred member's page, in the last bar slot so it stays in reach; the
 * slot's old link moves into the "More" sheet.
 */
function profileItem(): NavItem | null {
	const key = me()
	if (!key) return null
	return {
		href: memberRouteFor(key),
		label: 'Profile',
		fullLabel: 'Your Profile',
		emoji: '⭐',
		image: runners[key][0]().frames.face?.[0],
		profile: true,
	}
}

function navItems(): NavItem[] {
	const profile = profileItem()
	const items: NavItem[] = [
		{
			href: '/',
			label: 'Results',
			fullLabel: 'Latest Results',
			emoji: 'stopwatch',
		},
		{
			href: '/calendar',
			label: 'Calendar',
			fullLabel: 'Club Calendar',
			emoji: '📅',
		},
		{
			href: '/map',
			label: 'Map',
			fullLabel: 'Scoop Bus Tourism Map',
			emoji: '🌍',
		},
		{
			href: '/everyone',
			label: 'Journey',
			fullLabel: 'Our Journey Together',
			emoji: 'flag',
		},
		// Everything below here lands in the "More" sheet
		{
			href: '/custom-racer/add',
			label: 'Add Racer',
			fullLabel: 'Add Your Own Racer',
			emoji: '*',
		},
		{
			href: '/largestclubs',
			label: 'Largest Clubs',
			fullLabel: 'Largest Clubs',
			emoji: '🏆',
		},
		{
			href: '/connections',
			label: 'Web',
			fullLabel: 'The Connection Web',
			emoji: '🕸️',
		},
		{
			href: '/poker',
			label: 'Poker',
			fullLabel: 'Scoop Bus Poker',
			emoji: '🃏',
		},
		{
			href: `/wrapped/${wrappedYear()}`,
			label: 'Wrapped',
			fullLabel: 'Scoop Bus Wrapped',
			emoji: '🎁',
		},
		{
			href: '/notifications',
			label: 'Alerts',
			fullLabel: 'Mobile Notifications',
			emoji: '🔔',
		},
		{
			href: '/sandbox',
			label: 'Sandbox',
			fullLabel: 'The Sandbox',
			emoji: '🧪',
		},
		{ href: '/about', label: 'About', fullLabel: 'About the Club', emoji: 'ℹ️' },
		{ href: '/faq', label: 'FAQ', fullLabel: 'FAQ', emoji: '❓' },
		{
			href: 'https://buymeacoffee.com/joshandalisa',
			label: 'Coffee',
			fullLabel: 'Buy Me A Coffee',
			emoji: '☕',
			external: true,
		},
	]
	if (profile) items.splice(VISIBLE_COUNT - 1, 0, profile)
	return items
}

/**
 * App-style navigation bar pinned to the bottom of the screen on mobile.
 * Hidden by CSS on wider screens, where the sidebar covers the same ground.
 */
export function MobileNav() {
	const location = useLocation()
	const [menuOpen, setMenuOpen] = createSignal(false)

	const items = createMemo(navItems)

	// Everything fits while there are five or fewer links; beyond that the
	// overflow moves behind the burger so the bar keeps five slots.
	const barItems = createMemo(() =>
		items().length > 5 ? items().slice(0, VISIBLE_COUNT) : items(),
	)
	const menuItems = createMemo(() =>
		items().length > 5 ? items().slice(VISIBLE_COUNT) : [],
	)

	const isActive = (href: string) => {
		if (href === '/') return location.pathname === '/'
		return (
			location.pathname === href || location.pathname.startsWith(`${href}/`)
		)
	}

	const menuHasActive = createMemo(() =>
		menuItems().some((i) => isActive(i.href)),
	)

	// Navigating away should always leave the sheet closed
	createEffect(
		on(
			() => location.pathname,
			() => setMenuOpen(false),
			{ defer: true },
		),
	)

	// The arrow at a newly unlocked Profile button bows out on its own
	createEffect(() => {
		if (!showProfileHint()) return
		const timer = setTimeout(dismissProfileHint, 8000)
		onCleanup(() => clearTimeout(timer))
	})

	return (
		<nav class={styles.nav} data-link-area="mobile_navigation">
			<Show when={menuOpen()}>
				{/* biome-ignore lint/a11y/useKeyWithClickEvents: backdrop is a convenience, Escape-free by design */}
				<div class={styles.backdrop} onClick={() => setMenuOpen(false)} />
				<div class={styles.sheet}>
					<For each={menuItems()}>
						{(item) => {
							const content = (
								<>
									<span class={styles.sheetIcon}>
										<Emoji emoji={item.emoji} animation="none" />
									</span>
									{item.fullLabel}
								</>
							)
							return item.external ? (
								<a
									href={item.href}
									target="_blank"
									rel="noreferrer"
									class={styles.sheetItem}
									onClick={() => setMenuOpen(false)}
								>
									{content}
								</a>
							) : (
								<A
									href={item.href}
									class={styles.sheetItem}
									classList={{ [styles.sheetItemActive]: isActive(item.href) }}
									onClick={() => setMenuOpen(false)}
								>
									{content}
								</A>
							)
						}}
					</For>
				</div>
			</Show>

			<div class={styles.bar}>
				<SnowShelf class={styles.snowShelf} />
				<For each={barItems()}>
					{(item) => (
						<A
							href={item.href}
							class={styles.item}
							classList={{ [styles.itemActive]: isActive(item.href) }}
							// Which member's page this is would say who the visitor is
							data-link-url={item.profile ? 'profile' : undefined}
							onClick={() => {
								setMenuOpen(false)
								if (item.profile) dismissProfileHint()
							}}
						>
							<Show when={item.profile && showProfileHint()}>
								<span class={styles.hint} aria-hidden="true">
									<span class={styles.hintBubble}>
										Your profile is here now
									</span>
									<span class={styles.hintArrow} />
								</span>
							</Show>
							<span class={styles.icon}>
								<Show
									when={item.image}
									fallback={<Emoji emoji={item.emoji} animation="none" />}
								>
									{(image) => (
										<img src={image()} alt="" class={styles.iconImage} />
									)}
								</Show>
							</span>
							<span class={styles.label}>{item.label}</span>
						</A>
					)}
				</For>
				<Show when={menuItems().length > 0}>
					<button
						type="button"
						class={styles.item}
						classList={{
							[styles.itemActive]: menuOpen() || menuHasActive(),
						}}
						aria-expanded={menuOpen()}
						aria-label="More pages"
						onClick={() => {
							if (!menuOpen()) track('mobile_menu_opened')
							setMenuOpen((open) => !open)
						}}
					>
						<span class={styles.burger}>
							<span />
							<span />
							<span />
						</span>
						<span class={styles.label}>More</span>
					</button>
				</Show>
			</div>
		</nav>
	)
}

/** Height of the row of icons, before any safe-area inset */
const BAR_HEIGHT = 58

/**
 * Room kept clear below the icons. `env()` is 0 in Safari with its toolbar
 * showing, so a floor keeps the outer icons off the screen's rounded corners
 * either way; the same reasoning applies to the sides in landscape.
 */
const BOTTOM_INSET = 'max(env(safe-area-inset-bottom), 8px)'
const LEFT_INSET = 'max(env(safe-area-inset-left), 8px)'
const RIGHT_INSET = 'max(env(safe-area-inset-right), 8px)'

/**
 * Total height the bar occupies — how much room pages must leave for it. `App`
 * writes this out again for `<main>`, since Panda can't follow it across files.
 */
export const MOBILE_NAV_SPACE = `calc(${BAR_HEIGHT}px + ${BOTTOM_INSET})`

const styles = {
	nav: css({
		display: 'none',
		'@media (max-width: 768px)': {
			display: 'block',
		},
	}),
	bar: css({
		position: 'fixed',
		left: 0,
		bottom: 0,
		// Viewport units, not right:0 — pages that overflow horizontally would
		// otherwise stretch the bar past the screen and hide the last slots.
		width: '100vw',
		zIndex: 300,
		display: 'flex',
		alignItems: 'stretch',
		height: MOBILE_NAV_SPACE,
		paddingLeft: LEFT_INSET,
		paddingRight: RIGHT_INSET,
		background: 'var(--dirt-control)',
		borderTop: '4px solid var(--color-black)',
		boxShadow: '0 -4px 0 var(--overlay-black-25)',
	}),
	snowShelf: css({
		// Piled on the bar's top edge, covering the black border it settles on.
		// Offsets resolve against the padding box, which starts below that border,
		// so one shelf height up clears it. Panda needs the literal.
		top: '-7.5px',
	}),
	item: css({
		position: 'relative',
		flex: 1,
		minWidth: 0,
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		justifyContent: 'start',
		gap: '2px',
		border: 'none',
		borderTop: '3px solid transparent',
		background: 'transparent',
		color: 'var(--color-white)',
		textDecoration: 'none',
		cursor: 'pointer',
		paddingTop: '3px',
		paddingBottom: BOTTOM_INSET,
		_active: { background: 'var(--overlay-white-10)' },
	}),
	itemActive: css({
		background: 'var(--overlay-white-15)',
		borderTopColor: 'var(--green-brand)',
	}),
	icon: css({
		fontSize: '16px',
		mb: '4px',
		lineHeight: 1,
		display: 'block',
	}),
	label: css({
		fontSize: '0.6rem',
		fontWeight: 'bold',
		textTransform: 'uppercase',
		letterSpacing: '0.03em',
		maxWidth: '100%',
		overflow: 'hidden',
		textOverflow: 'ellipsis',
		whiteSpace: 'nowrap',
	}),
	iconImage: css({
		display: 'block',
		height: '16px',
		width: 'auto',
		// Matches an emoji's line box, so the label lines up with its neighbours
		margin: '1.5px auto',
		imageRendering: 'pixelated',
	}),
	hint: css({
		position: 'absolute',
		bottom: 'calc(100% + 8px)',
		left: '50%',
		transform: 'translateX(-50%)',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		pointerEvents: 'none',
		// One shadow under the bubble and its arrow together
		filter: 'drop-shadow(0 2px 0 var(--overlay-black-25))',
		animation: 'profileHintBounce 0.8s ease-in-out infinite alternate',
	}),
	hintBubble: css({
		background: 'var(--color-black)',
		color: 'var(--color-white)',
		borderRadius: '4px',
		cornerShape: 'notch',
		padding: '4px 8px',
		fontSize: '12px',
		lineHeight: 1.3,
		fontWeight: 'bold',
		letterSpacing: 'normal',
		textTransform: 'none',
		whiteSpace: 'nowrap',
	}),
	/** A stepped pixel triangle pointing down at the button */
	hintArrow: css({
		display: 'block',
		width: '12px',
		height: '6px',
		background: 'var(--color-black)',
		clipPath:
			'polygon(0 0, 12px 0, 12px 2px, 10px 2px, 10px 4px, 8px 4px, 8px 6px, 4px 6px, 4px 4px, 2px 4px, 2px 2px, 0 2px)',
	}),
	burger: css({
		height: '16px',
		display: 'flex',
		flexDirection: 'column',
		justifyContent: 'center',
		gap: '3px',
		my: '3px 4px',
		'& span': {
			display: 'block',
			width: '16px',
			height: '2px',
			background: 'var(--color-white)',
		},
	}),
	backdrop: css({
		position: 'fixed',
		left: 0,
		top: 0,
		width: '100vw',
		height: '100dvh',
		zIndex: 290,
		background: 'var(--overlay-black-50)',
	}),
	sheet: css({
		position: 'fixed',
		left: `calc(${LEFT_INSET} + 0.5rem)`,
		width: `calc(100vw - ${LEFT_INSET} - ${RIGHT_INSET} - 1rem)`,
		bottom: `calc(${MOBILE_NAV_SPACE} + 0.5rem)`,
		zIndex: 300,
		display: 'flex',
		flexDirection: 'column',
		background: 'var(--dirt-control)',
		border: '4px solid var(--color-black)',
		borderRadius: '8px',
		cornerShape: 'notch',
		overflow: 'hidden',
	}),
	sheetItem: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.75rem',
		padding: '0.75rem 1rem',
		color: 'var(--color-white)',
		fontWeight: 'bold',
		textDecoration: 'none',
		borderBottom: '2px solid var(--overlay-black-25)',
		_last: { borderBottom: 'none' },
		_active: { background: 'var(--overlay-white-10)' },
	}),
	sheetItemActive: css({
		background: 'var(--overlay-white-15)',
	}),
	sheetIcon: css({
		fontSize: '16px',
		lineHeight: 1,
	}),
}
