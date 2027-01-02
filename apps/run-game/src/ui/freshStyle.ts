import type { JSX } from '@solidjs/web'

/**
 * A style object as text, for `style={…}`, so all of it's applied afresh, in
 * order, whenever any of it changes. Given the object, Solid only sets the
 * properties whose values have changed, which isn't enough where a shorthand
 * and one of its own longhands meet: take `padding-bottom` off again and
 * there's no bottom padding at all, not `padding`'s.
 */
export function freshStyle(style: JSX.CSSProperties) {
	return Object.entries(style)
		.filter(([, value]) => value != null && value !== false)
		.map(([name, value]) => `${name}: ${value}`)
		.join('; ')
}
