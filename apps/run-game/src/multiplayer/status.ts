import { ordinal, pts } from './Medal'
import type { PadView } from './protocol'

/** How a Player's doing, in a few words, for their own screen. */
export function statusText(view: PadView) {
	const of = view.of ? ` of ${view.of}` : ''
	if (view.stage === 'podium')
		return view.place === 1
			? 'You won!'
			: view.place
				? `${ordinal(view.place)}${of}`
				: 'All done!'
	if (view.stage === 'choosing')
		return view.choosing?.you ? 'Your pick!' : 'Picking a course…'
	switch (view.status) {
		case 'picking':
			return !view.character
				? 'Pick a runner'
				: view.starter
					? view.stage === 'starting'
						? 'Get ready…'
						: 'You start it'
					: 'Not ready yet'
		case 'waiting':
			return 'In from the next Round'
		case 'ready':
			return view.stage === 'starting' ? 'Get ready…' : 'Ready!'
		case 'racing':
			// On a Round's start screen, till the Starter presses a button: not go yet.
			if (view.stage === 'round' && view.waitingForStarter) return 'Get ready…'
			return view.stage === 'results'
				? pts(view.points)
				: view.minigame
					? 'Go go go!'
					: 'Run!'
		case 'scooped':
			return view.place ? `Scooped! ${ordinal(view.place)}${of}` : 'Scooped!'
		case 'fallen':
			return view.place ? `Fell! ${ordinal(view.place)}${of}` : 'Fell!'
		case 'finished': {
			// A minigame, played: where they came.
			if (view.minigame)
				return view.place ? `${ordinal(view.place)}${of}` : 'Done!'
			const word = view.gameMode === 'baby' ? 'Finished!' : 'Beat the bus!'
			if (!view.place) return word
			// Between Rounds the big words say how they did: here, just where they came.
			return view.stage === 'results'
				? `${ordinal(view.place)}${of}`
				: `${word} ${ordinal(view.place)}${of}`
		}
		case 'won':
			return 'You won!'
		case 'out':
			return 'Out! Watch on…'
	}
}
