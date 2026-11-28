import { FieldBlock } from '@/components/ui/FieldBlock'
import { Icon } from '@/components/ui/Icon'
import { Tooltip } from '@/components/ui/Tooltip'
import { css } from '@style/css'
import { type JSX, Show } from 'solid-js'

interface RunnerSummaryStatProps {
	label: string
	children: JSX.Element
	type?: 'number' | 'text'
	/** A note on what the stat counts, behind an info icon beside the label. */
	info?: string
}

export function RunnerSummaryStat(props: RunnerSummaryStatProps) {
	return (
		<FieldBlock class={styles.stat}>
			<div class={styles.name}>
				{props.label}
				<Show when={props.info}>
					{(info) => (
						<Tooltip content={info()}>
							<Icon name="info" class={styles.info} alt={info()} />
						</Tooltip>
					)}
				</Show>
			</div>
			<div class={props.type === 'text' ? styles.text : styles.number}>
				{props.children}
			</div>
		</FieldBlock>
	)
}

const styles = {
	// A page can size its stats into even columns through --stat-basis.
	stat: css({
		textAlign: 'center',
		flex: '1 1 var(--stat-basis, 0%)',
		minWidth: '140px',
	}),
	name: css({
		mb: '0.5rem',
		fontSize: '1rem',
	}),
	info: css({
		marginLeft: '0.3rem',
		opacity: 0.6,
		cursor: 'help',
		_hover: { opacity: 1 },
	}),
	number: css({
		fontSize: '3rem',
		lineHeight: '3rem',
	}),
	text: css({
		fontSize: '1rem',
		lineHeight: '1.5rem',
		minHeight: '3rem',
		'& > a': {
			fontSize: '1.2rem',
			// Keep the bigger name from stretching the line past 1.5rem.
			display: 'inline-block',
			verticalAlign: 'top',
		},
	}),
}
