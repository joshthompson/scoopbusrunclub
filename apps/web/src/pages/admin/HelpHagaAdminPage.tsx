import { AdminButton } from '@/components/admin/AdminButton'
import { AdminInput } from '@/components/admin/AdminInput'
import { DirtBlock } from '@/components/ui/DirtBlock'
import { saveHelpHagaTotals } from '@/utils/adminApi'
import { fetchHagaTotals } from '@/utils/helpHaga'
import { css } from '@style/css'
import { type Component, Show, createSignal, onMount } from 'solid-js'

/** Set the Help Haga fundraiser's target and how much has come in. */
export const HelpHagaAdminPage: Component = () => {
	const [goal, setGoal] = createSignal('')
	const [raised, setRaised] = createSignal('')
	const [loading, setLoading] = createSignal(true)
	const [saving, setSaving] = createSignal(false)
	const [error, setError] = createSignal('')
	const [success, setSuccess] = createSignal('')

	onMount(async () => {
		const totals = await fetchHagaTotals()
		if (totals) {
			setGoal(String(totals.goal))
			setRaised(String(totals.raised))
		} else {
			setError("Couldn't load the current totals.")
		}
		setLoading(false)
	})

	const handleSave = async (e: Event) => {
		e.preventDefault()
		setError('')
		setSuccess('')
		setSaving(true)
		try {
			const result = await saveHelpHagaTotals({
				goal: Number(goal()),
				raised: Number(raised()),
			})
			if (result.error) setError(result.error)
			else setSuccess('Saved. It’s on /help-haga now.')
		} catch {
			setError('Failed to save.')
		} finally {
			setSaving(false)
		}
	}

	return (
		<div class={styles.container}>
			<DirtBlock title="Help Haga">
				<form onSubmit={handleSave} class={styles.form}>
					<AdminInput
						label="Target (kr)"
						type="number"
						min="1"
						step="1"
						inputmode="numeric"
						value={goal()}
						onInput={(e) => setGoal(e.currentTarget.value)}
						disabled={loading()}
						fullWidth
						required
					/>
					<AdminInput
						label="Raised so far (kr)"
						type="number"
						min="0"
						step="1"
						inputmode="numeric"
						value={raised()}
						onInput={(e) => setRaised(e.currentTarget.value)}
						disabled={loading()}
						fullWidth
						required
					/>
					<Show when={error()}>
						<p class={styles.error}>{error()}</p>
					</Show>
					<Show when={success()}>
						<p class={styles.success}>
							{success()}{' '}
							<a href="/help-haga" target="_blank" rel="noopener noreferrer">
								Open it
							</a>
						</p>
					</Show>
					<div class={styles.actions}>
						<AdminButton
							type="submit"
							disabled={loading() || saving() || !goal() || !raised()}
						>
							{saving() ? 'Saving…' : 'Save'}
						</AdminButton>
					</div>
				</form>
			</DirtBlock>
		</div>
	)
}

const styles = {
	container: css({
		maxWidth: '420px',
		margin: '2rem auto 0',
	}),
	form: css({
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '1rem',
		textAlign: 'left',
		width: '100%',
	}),
	error: css({
		color: 'var(--error-red)',
		fontSize: '0.875rem',
		margin: 0,
	}),
	success: css({
		fontSize: '0.875rem',
		margin: 0,
		'& a': { textDecoration: 'underline' },
	}),
	actions: css({
		display: 'flex',
		gap: '0.75rem',
		marginTop: '0.5rem',
	}),
}
