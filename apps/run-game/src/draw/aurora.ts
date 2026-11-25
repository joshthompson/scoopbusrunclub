/**
 * The northern lights, over a horizon that has them (see
 * `CourseLook['horizon']['aurora']`), The Slopes' at dusk: curtains of
 * green hanging in the sky, pink along their tops, bright along their
 * lower hems, and a fainter one behind; rippling along, their hems rising
 * and falling, folds of light running through them, shimmering. Painted
 * live, by the race's clock, a column of 2 px at a time, as the pixel art
 * is, going by with the far band.
 */

/** How fast it all moves: its ripples along, its hems, its shimmer. */
const RIPPLE = 0.35
const SWAY = 0.6
const SHIMMER = 1.7

/** Where its curtains hang, over the far band's top. */
const TOP = 26
const LONG = 30

const round2 = (n: number) => Math.round(n / 2) * 2

export function paintAurora(
	ctx: CanvasRenderingContext2D,
	{
		top,
		offset,
		width,
		seconds,
	}: {
		/** The far band's top, on the screen: the curtains hang this far under it. */
		top: number
		/** Where the far band's been scrolled to, as it's drawn: the curtains go by with it. */
		offset: number
		width: number
		seconds: number
	},
) {
	const t = seconds
	ctx.save()
	for (let x = 0; x < width; x += 2) {
		const u = x - offset
		// Its top edge, rippling along, and how far it hangs, swelling.
		const hang =
			TOP +
			12 * Math.sin(u / 97 + t * RIPPLE) +
			7 * Math.sin(u / 41 - t * SWAY) +
			3 * Math.sin(u / 17 + t * 1.1)
		const length =
			LONG + 14 * Math.sin(u / 130 + t * 0.25) + 6 * Math.sin(u / 37 - t * 0.8)
		// Folds of light running through it, shimmering.
		const glow = Math.max(
			0.04,
			Math.min(
				0.42,
				0.17 +
					0.12 * Math.sin(u / 23 + t * SHIMMER) +
					0.08 * Math.sin(u / 61 - t * 0.9),
			),
		)
		const y = round2(top + hang)
		const h = Math.max(8, round2(length))
		// Pink over its top, the green curtain, and its bright hem.
		ctx.fillStyle = `rgba(255,120,210,${(glow * 0.5).toFixed(3)})`
		ctx.fillRect(x, y - 10, 2, 10)
		ctx.fillStyle = `rgba(90,240,170,${glow.toFixed(3)})`
		ctx.fillRect(x, y, 2, h)
		ctx.fillStyle = `rgba(170,255,210,${Math.min(0.75, glow + 0.25).toFixed(3)})`
		ctx.fillRect(x, y + h - 4, 2, 4)
		// A second, fainter, behind, rippling the other way.
		const behind = round2(
			top +
				40 +
				10 * Math.sin(u / 71 - t * RIPPLE * 0.8) +
				5 * Math.sin(u / 29 + t),
		)
		ctx.fillStyle = `rgba(80,210,200,${(glow * 0.45).toFixed(3)})`
		ctx.fillRect(x, behind, 2, 18)
	}
	ctx.restore()
}
