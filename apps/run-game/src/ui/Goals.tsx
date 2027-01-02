import type { JSX } from '@solidjs/web'
import { For } from 'solid-js'

/** How it's won, the last of a minigame's goals: yellow, to stand out. */
const WIN = '#ffd23f'

/**
 * A minigame's goals (see `Minigame['goals']`), as a list: a square bullet
 * each, the last, how it's won, in yellow. Left-aligned, as a list reads
 * best, wherever it's put; `size` its text, in px.
 */
export function Goals(props: {
	goals: string[]
	size?: number
	style?: JSX.CSSProperties
}) {
	const size = () => props.size ?? 18
	return (
		<ul
			style={{
				margin: 0,
				padding: 0,
				'list-style': 'none',
				display: 'flex',
				'flex-direction': 'column',
				gap: `${Math.round(size() * 0.3)}px`,
				'text-align': 'left',
				'font-size': `${size()}px`,
				'line-height': 1.25,
				...props.style,
			}}
		>
			<For each={props.goals}>
				{(goal, i) => (
					<li
						style={{
							display: 'flex',
							'align-items': 'baseline',
							gap: `${Math.round(size() * 0.45)}px`,
							color: i() === props.goals.length - 1 ? WIN : undefined,
						}}
					>
						<span
							style={{
								flex: 'none',
								width: `${Math.max(4, Math.round(size() * 0.3))}px`,
								height: `${Math.max(4, Math.round(size() * 0.3))}px`,
								background: 'currentColor',
								transform: `translateY(-${Math.round(size() * 0.15)}px)`,
							}}
						/>
						<span>{goal}</span>
					</li>
				)}
			</For>
		</ul>
	)
}
