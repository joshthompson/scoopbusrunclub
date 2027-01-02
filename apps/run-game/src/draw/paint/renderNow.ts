import { type JSX, insert } from '@solidjs/web'
import { createRoot } from 'solid-js'

/**
 * `art` rendered into `holder`, there to be read as this returns, and what
 * disposes of it. Solid's own `render` can't be used for that: called as a
 * Controller's set up, while Solid's rendering the Scene it's in, it leaves
 * `holder` empty till Solid's done.
 */
export function renderNow(art: () => JSX.Element, holder: Element) {
	return createRoot((dispose) => {
		insert(holder, art())
		return dispose
	})
}
