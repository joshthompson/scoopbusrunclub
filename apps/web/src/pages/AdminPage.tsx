import { AdminLayout } from '@/components/admin/AdminLayout'
import { AuthGuard } from '@/components/admin/AuthGuard'
import type { Component } from 'solid-js'
import { AccountPage } from './admin/AccountPage'
import { AdvancedUploadPage } from './admin/AdvancedUploadPage'
import { CustomRacersPage } from './admin/CustomRacersPage'
import { EventLogsPage } from './admin/EventLogsPage'
import { EventsPage } from './admin/EventsPage'
import { HelpHagaAdminPage } from './admin/HelpHagaAdminPage'
import { LiveEventPage } from './admin/LiveEventPage'
import { NotificationsPage } from './admin/NotificationsPage'
import { ParkrunsPage } from './admin/ParkrunsPage'
import { ProcessResultsPage } from './admin/ProcessResultsPage'
import { RunnersPage } from './admin/RunnersPage'
import { ScanPage } from './admin/ScanPage'
import { UsersPage } from './admin/UsersPage'

export const AdminPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<EventsPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminScanPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout fullPage>
				<ScanPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminUsersPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<UsersPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminAccountPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<AccountPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminNotificationsPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<NotificationsPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminLogsPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<EventLogsPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminRunnersPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<RunnersPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminCustomRacersPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<CustomRacersPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminParkrunsPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<ParkrunsPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminProcessResultsPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<ProcessResultsPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminAdvancedUploadPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<AdvancedUploadPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminLiveEventPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<LiveEventPage />
			</AdminLayout>
		</AuthGuard>
	)
}

export const AdminHelpHagaPage: Component = () => {
	return (
		<AuthGuard>
			<AdminLayout>
				<HelpHagaAdminPage />
			</AdminLayout>
		</AuthGuard>
	)
}
