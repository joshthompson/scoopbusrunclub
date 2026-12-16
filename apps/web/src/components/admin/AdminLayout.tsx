import { A, useLocation, useNavigate } from '@solidjs/router'
import { css, cva, cx } from '@style/css'
import { type Component, type JSX, Show, onCleanup, onMount } from 'solid-js'
import { AdminAvatar } from './AdminAvatar'
import { useAuth } from './AuthGuard'

export const AdminLayout: Component<{
	children: JSX.Element
	fullPage?: boolean
}> = (props) => {
	const auth = useAuth()
	const location = useLocation()
	const navigate = useNavigate()

	const isActive = (path: string) => {
		const current = location.pathname
		if (path === '/admin') return current === '/admin'
		return current.startsWith(path)
	}

	onMount(() => {
		document.body.classList.add('admin-page')
	})

	onCleanup(() => {
		document.body.classList.remove('admin-page')
	})

	return (
		<div
			class={cx(
				styles.page({ fullPage: props.fullPage }),
				props.fullPage && 'full-screen-section',
			)}
		>
			<nav class={styles.nav}>
				<div class={styles.navInner}>
					<div class={styles.navLeft}>
						<A
							href="/admin"
							class={cx(
								styles.navLink,
								// isActive('/admin') is an exact match, so no sub-page can match it
								isActive('/admin') ? styles.navLinkActive : '',
							)}
						>
							Events
						</A>
						<A
							href="/admin/runners"
							class={cx(
								styles.navLink,
								isActive('/admin/runners') ? styles.navLinkActive : '',
							)}
						>
							Runners
						</A>
						<A
							href="/admin/parkruns"
							class={cx(
								styles.navLink,
								isActive('/admin/parkruns') ? styles.navLinkActive : '',
							)}
						>
							Parkruns
						</A>
						<A
							href="/admin/custom-racers"
							class={cx(
								styles.navLink,
								isActive('/admin/custom-racers') ? styles.navLinkActive : '',
							)}
						>
							Custom Racers
						</A>
						<A
							href="/admin/scan"
							class={cx(
								styles.navLink,
								isActive('/admin/scan') ? styles.navLinkActive : '',
							)}
						>
							Scanning
						</A>
						<A
							href="/admin/process-results"
							class={cx(
								styles.navLink,
								isActive('/admin/process-results') ? styles.navLinkActive : '',
							)}
						>
							Process Results
						</A>
						<A
							href="/admin/notifications"
							class={cx(
								styles.navLink,
								isActive('/admin/notifications') ? styles.navLinkActive : '',
							)}
						>
							Notifications
						</A>
						<A
							href="/admin/help-haga"
							class={cx(
								styles.navLink,
								isActive('/admin/help-haga') ? styles.navLinkActive : '',
							)}
						>
							Help Haga
						</A>
						<Show when={auth.isSuperAdmin()}>
							<A
								href="/admin/users"
								class={cx(
									styles.navLink,
									isActive('/admin/users') ? styles.navLinkActive : '',
								)}
							>
								Users
							</A>
							<A
								href="/admin/logs"
								class={cx(
									styles.navLink,
									isActive('/admin/logs') ? styles.navLinkActive : '',
								)}
							>
								Logs
							</A>
						</Show>
					</div>
					<div class={styles.navRight}>
						<button
							type="button"
							class={styles.toolbarOutlineBtn}
							onClick={() => navigate('/admin/account')}
						>
							<AdminAvatar user={auth.username()} size="small" />
							{auth.username()}
						</button>
						<button
							type="button"
							class={styles.toolbarOutlineBtn}
							onClick={() => auth.logout()}
						>
							Logout
						</button>
						<button
							type="button"
							class={styles.toolbarOutlineBtn}
							onClick={() => window.open('/', '_blank')}
						>
							Main Site →
						</button>
					</div>
				</div>
			</nav>
			<main class={styles.main({ fullPage: props.fullPage })}>
				{props.children}
			</main>
		</div>
	)
}

const styles = {
	page: cva({
		base: {
			minHeight: '100dvh',
		},
		variants: {
			fullPage: {
				true: {
					display: 'flex',
					flexDirection: 'column',
				},
			},
		},
	}),
	nav: css({
		background: 'var(--color-black)',
		position: 'sticky',
		top: 0,
		zIndex: 100,
	}),
	navInner: css({
		maxWidth: '100%',
		margin: '0 auto',
		padding: '0.75rem 1rem',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'space-between',
		gap: '1rem',
		flexWrap: 'wrap',

		'@media (max-width: 640px)': {
			justifyContent: 'center',
		},
	}),
	navLeft: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.75rem',
		flexWrap: 'wrap',
	}),
	navRight: css({
		display: 'flex',
		alignItems: 'center',
		gap: '0.75rem',
	}),
	navLink: css({
		color: 'var(--color-white)',
		textDecoration: 'none',
		padding: '0.375rem 0.75rem',
		borderRadius: '4px',
		fontSize: '0.875rem',
		fontWeight: 'bold',
		textTransform: 'uppercase',
		letterSpacing: '0.05em',
		_hover: {
			background: 'var(--overlay-white-10)',
		},
	}),
	navLinkActive: css({
		background: 'var(--overlay-white-15)',
	}),
	usernameLink: css({
		color: 'var(--overlay-white-70)',
		fontSize: '0.8rem',
		textDecoration: 'none',
		_hover: {
			color: 'var(--color-white)',
			textDecoration: 'underline',
		},
	}),
	toolbarOutlineBtn: css({
		padding: '0.375rem 0.75rem',
		border: '2px solid var(--overlay-white-30)',
		background: 'transparent',
		color: 'var(--color-white)',
		cursor: 'pointer',
		fontWeight: 'bold',
		fontSize: '0.75rem',
		textTransform: 'uppercase',
		borderRadius: '4px',
		_hover: {
			background: 'var(--overlay-white-10)',
		},
	}),
	main: cva({
		base: {
			maxWidth: '1200px',
			margin: '0 auto',
			padding: '1.5rem 1rem',
		},
		variants: {
			fullPage: {
				true: {
					width: '100%',
					maxWidth: '100%',
					flexGrow: 1,
					padding: '0',
					display: 'flex',
					flexDirection: 'column',
				},
			},
		},
	}),
}
