/**
 * The advanced scrape: the normal scrape's pages, but only the ones ticked.
 *
 * For a run that only needs a few pages, a new member's history, say, or one
 * parkrun's latest results again, without waiting out every other page's
 * pause. Nothing's ticked to start with: it's for picking what's wanted, not
 * unpicking what isn't. The run itself is an ordinary one: same panel, same
 * review, same upload.
 */
import { AdminButton } from '@/components/admin/AdminButton'
import type { WorkItem } from '@shared/scraper-protocol'
import { For, Show, createSignal } from 'solid-js'
import { styles } from './resultStyles'

/** The pages, by kind, in the order the scrape visits them. */
const GROUPS: { kind: WorkItem['kind']; title: string }[] = [
	{ kind: 'athlete', title: 'Runners' },
	{ kind: 'event', title: 'Latest event results' },
	{ kind: 'clubs', title: 'Largest clubs' },
]

export function AdvancedScrapePicker(props: {
	/** Every page the normal scrape would visit. */
	items: WorkItem[]
	disabled: boolean
	/** Start a run of just `items`, hunting down missing course maps or not. */
	onStart: (items: WorkItem[], fetchCourses: boolean) => void
	onClose: () => void
}) {
	const [picked, setPicked] = createSignal<ReadonlySet<string>>(new Set())
	const [fetchCourses, setFetchCourses] = createSignal(true)

	const toggle = (key: string) =>
		setPicked((current) => {
			const next = new Set(current)
			if (!next.delete(key)) next.add(key)
			return next
		})

	/** Tick or untick a whole group at once. */
	const setGroup = (items: WorkItem[], on: boolean) =>
		setPicked((current) => {
			const next = new Set(current)
			for (const item of items) {
				if (on) next.add(item.key)
				else next.delete(item.key)
			}
			return next
		})

	const itemsOf = (kind: WorkItem['kind']) =>
		props.items.filter((item) => item.kind === kind)
	const chosen = () => props.items.filter((item) => picked().has(item.key))
	const anyRunners = () => chosen().some((item) => item.kind === 'athlete')

	return (
		<div class={styles.subBlock}>
			<h3 class={styles.groupTitle}>Advanced scrape</h3>
			<p class={styles.groupHint}>
				Tick only the pages you want. Upload works as usual: runners' results
				still keep to the window unless you tick All results for them in the
				review.
			</p>

			<For each={GROUPS}>
				{(group) => (
					<Show when={itemsOf(group.kind).length > 0}>
						<h4 class={styles.pickerTitle}>
							{group.title}{' '}
							<button
								type="button"
								class={styles.dismiss}
								onClick={() => setGroup(itemsOf(group.kind), true)}
							>
								All
							</button>{' '}
							<button
								type="button"
								class={styles.dismiss}
								onClick={() => setGroup(itemsOf(group.kind), false)}
							>
								None
							</button>
						</h4>
						<div class={styles.pickerGrid}>
							<For each={itemsOf(group.kind)}>
								{(item) => (
									<label class={styles.sectionToggle}>
										<input
											type="checkbox"
											checked={picked().has(item.key)}
											onChange={() => toggle(item.key)}
										/>
										<span>{item.label}</span>
									</label>
								)}
							</For>
						</div>
					</Show>
				)}
			</For>

			<div class={styles.actions}>
				<label
					class={styles.sectionToggle}
					classList={{ [styles.sectionOff]: !anyRunners() }}
				>
					<input
						type="checkbox"
						checked={fetchCourses()}
						disabled={!anyRunners()}
						onChange={(e) => setFetchCourses(e.currentTarget.checked)}
					/>
					<span>
						Also fetch course maps we're missing (found on runners' pages)
					</span>
				</label>
				<div class={styles.actionButtons}>
					<AdminButton variant="secondary" onClick={props.onClose}>
						Cancel
					</AdminButton>
					<AdminButton
						disabled={props.disabled || chosen().length === 0}
						onClick={() => props.onStart(chosen(), fetchCourses())}
					>
						Scrape {chosen().length} page{chosen().length === 1 ? '' : 's'}
					</AdminButton>
				</div>
			</div>
		</div>
	)
}
