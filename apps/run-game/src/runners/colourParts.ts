/**
 * The part of each runner that takes a colour: the T-shirt everyone runs in
 * at Midnattsloppet (see `Course['raceShirt']`), or their team's colour in a
 * team game (see `game/teams.ts`). The hand-drawn runners have it swapped
 * in their pictures, colour by colour, as they're drawn (see
 * `raceShirts.ts`); this is what's swapped, and how, with no pictures
 * loaded: plain data and pixels, so a script can run it.
 *
 * Each runner's part was found from their pictures, in every pose they
 * have: the colours it's drawn in, and its shades. A colour a runner draws
 * something else in too (an eye, a shoe) is kept out by what's said about
 * the part: its patches no smaller than `least`, no thinner than `slim`, or
 * not touching `apart`.
 */

/** The colours of one thing a runner wears, to be swapped for another colour. */
export interface Tone {
	/**
	 * Its colour, swapped for the new one: or, for a gradient (Other Josh's
	 * T-shirt), every colour in it, top to bottom, all swapped for the new
	 * one, so it's one colour, as everyone else's is.
	 */
	colour: string | string[]
	/**
	 * Its colour shaded, lighter or darker (a sleeve, a dancing arm, a
	 * lit edge): each swapped for the new colour shaded as much, by how much
	 * lighter or darker it is than the first of `colour` (see `swapsFor`).
	 */
	shades?: string[]
	/**
	 * Patches of its colours smaller than this, in pixels, are left as they
	 * are: something else drawn in the same colour. August's shoes are his
	 * T-shirt's navy, and Claire's headband her T-shirt's purple.
	 */
	least?: number
	/**
	 * Patches no wider, or no taller, than this, in pixels, are left as
	 * they are: a sole in the colour of a pair of hands.
	 */
	slim?: number
	/**
	 * Patches touching any of these colours are left as they are: a face
	 * drawn in the colour of the hands has an eye in it.
	 */
	apart?: string[]
}

/** What a runner wears in a colour: one thing or more, and what it's not to be mistaken for. */
export interface Part extends Tone {
	/** More to swap with it, each shaded from its own colour: a cape and a hood that match. */
	also?: Tone[]
}

/**
 * The bonus runners with a part to colour, by runner id. The part's the
 * one the owner picked for each, so that on a team they're all plain to see
 * on, in its colour, and in the same place on them in every pose.
 */
export const BONUS_PARTS: Record<string, Part> = {
	// His hands, as blue as his face's muzzle: his eye is in that, and his soles are a row thick.
	'bonus:yeti': {
		colour: '#8fb6e4',
		shades: ['#6a8fc9'],
		slim: 1,
		apart: ['#1d1d1d'],
	},
	// His main underwear, red shorts, with white polka dots that stay.
	'bonus:bat-person': { colour: '#d6303a', shades: ['#a51e2a'] },
	// Sven's blue tunic.
	'bonus:viking': { colour: '#4a6c9c', shades: ['#33507a'] },
	// All of it: bones all drawn in white, its sockets black.
	'bonus:skeleton': { colour: '#ffffff' },
	// Her orange crop top and her purple shorts. Her bandana's knot and her shoes' stripes are the same orange, and her headband the same purple: they stay.
	'bonus:ms-crocodile': {
		colour: '#ff8a1e',
		least: 12,
		also: [{ colour: '#7a46c4', least: 8 }],
	},
	// Her banana suit, its lit edge and shades: her face's cream rim, her skin and the pink of her shoes stay.
	'bonus:banana-girl': {
		colour: '#f7d33c',
		shades: ['#fff08e', '#f2c933', '#dcae22', '#c99f1c', '#b98a16'],
	},
	// Her royal cloak.
	'bonus:furby-queen': { colour: '#c4223c', shades: ['#871428', '#e44a5c'] },
	// Their orange cape. Their hard hats are a redder orange, and stay.
	'bonus:the-miner': { colour: '#ec6f2d', shades: ['#c2521f', '#fb9046'] },
	// His white pinstriped suit; his black shirt and gloves and his painted face stay.
	'bonus:spirit-of-jazz': {
		colour: '#e4dfd1',
		shades: ['#f4f1e8', '#d6d0c0', '#b8b2a2'],
	},
	// Deri's made from a look: his T-shirt is drawn again from it (`inShirt`).
	// The drink in her bottle, blue: her label, left as drawn, is white.
	'bonus:bonnie-bottle': {
		colour: '#2f86e8',
		shades: ['#1c5fb5', '#174c93', '#8cc6ff'],
	},
	// Her trench coat, lapels and seams and all: her brogues and her pipe are other browns.
	'bonus:det-munch': {
		colour: '#9a8257',
		shades: ['#77623d', '#4f4535'],
	},
	// Its legs, the green ones coming out of its egg.
	'bonus:hatchling': {
		colour: '#3ca370',
		shades: ['#2f6658', '#5cc08a'],
	},
	// His parkrun T-shirt, its tree on his chest. His flag's apricot is its own, and stays.
	'bonus:bushy': {
		colour: '#ffa52e',
		shades: ['#ffc45e', '#e2831a', '#b9620f'],
	},
	// Her green body, its lit belly and shades: her black face, her pink scarf and bow stay.
	'bonus:tina': {
		colour: '#6fae4a',
		shades: ['#c4dc88', '#9ad868', '#5d973b', '#437a35'],
	},
	// His head, the red of it, and its shadows and its tusk-line.
	'bonus:man-bear-pig': {
		colour: '#cf1b20',
		shades: ['#9a1016', '#640910', '#ec4c40'],
	},
	// The black of her pattern: her ears, arms, legs and eye patches. Her nose is the same black, and stays.
	'bonus:panda': {
		colour: '#35353f',
		shades: ['#22222b', '#55555f'],
		least: 5,
	},
	// The yellow of the can, its lit edge too: its blue stripe and its sticker stay.
	'bonus:inca-kola': {
		colour: '#f2c200',
		shades: ['#c99a00', '#fff6c0'],
	},
	// His blue jacket.
	'bonus:captain': {
		colour: '#2b3f6b',
		shades: ['#1d2b4a', '#3a5690', '#3d5a94'],
	},
	// His red top, its trim round the white, and his blue trousers. His cap and his shoes are the same red as his top, and stay.
	'bonus:eddie': {
		colour: '#f0613a',
		shades: ['#d9422b', '#a82a24'],
		least: 20,
		apart: ['#f5c43a'],
		also: [{ colour: '#1f3a94', shades: ['#2c55c8', '#4a7be8'] }],
	},
	// All the orange of the cone: its white stripes stay.
	'bonus:coney': {
		colour: '#f26b1d',
		shades: ['#be4a14', '#ff8e40'],
	},
	// His red top.
	'bonus:fish-beard': { colour: '#d4503f', shades: ['#7f1f22'] },
	// His hood and his shorts, hot pink, and his cape, red.
	'bonus:el-pinguino': {
		colour: '#ff4fa0',
		shades: ['#c8327a', '#ff9fcb'],
		also: [{ colour: '#d8343a', shades: ['#9c2228'] }],
	},
	// The black of his back, and his wing, a shade lighter.
	'bonus:puffy': { colour: '#22222f', shades: ['#3d3d55'] },
	// Her cloak and its hood.
	'bonus:game-master': {
		colour: '#55307d',
		shades: ['#351c52', '#7e4cac', '#7d4bab'],
	},
	// The scoop on his head.
	'bonus:scoopy': {
		colour: '#2a93cf',
		shades: ['#5cb8e6', '#1d6fa3', '#144f78'],
	},
	// All of him: black (his stand pose's is a hair lighter), his far arm and leg grey.
	'bonus:stick-guy': {
		colour: ['#000000', '#1d1d1d', '#1e1e1e'],
		shades: ['#6b6b6b'],
	},
}

/**
 * The members drawn by hand in a T-shirt (or Lyra's onesie), by runner id,
 * and its colours, from their pictures. Link, a dog, has no T-shirt: his
 * orange coat is what he takes a colour in. The rest are made from
 * a look, drawn again in it (`inShirt`).
 */
export const MEMBER_PARTS: Record<string, Part> = {
	'member:adam': { colour: '#e4e3e2', shades: ['#b6b6b5', '#ffffff'] },
	'member:alisa': {
		colour: '#d3b0df',
		shades: ['#ba97c6', '#9e84a7', '#a98db2', '#f3caff'],
	},
	'member:anna': {
		colour: '#1b5f56',
		shades: ['#134c45', '#144741', '#164c45', '#1f6d63'],
	},
	'member:august': { colour: '#27336a', least: 12 },
	// Her headband's her T-shirt's purple, and stays.
	'member:claire': {
		colour: '#9a54bf',
		shades: ['#70368f', '#7b4399', '#743f8f', '#b161dc'],
		least: 12,
	},
	'member:eline': {
		colour: '#e16c04',
		shades: ['#b75d0c', '#b45603', '#ff7c05'],
	},
	'member:josh': { colour: '#e0382f', shades: ['#b32d26', '#ff4036'] },
	'member:keith': {
		colour: '#414443',
		shades: ['#313332', '#343636', '#4b4e4d'],
	},
	// A dog: his orange coat, its darker patch on his back, and its pale edge.
	'member:link': { colour: '#ef9801', shades: ['#ba7d14', '#d7ba8c'] },
	// A onesie.
	'member:lyra': { colour: '#a377bc' },
	'member:mikael': { colour: '#17296c', shades: ['#122156', '#1a2f7c'] },
	'member:mike': { colour: '#ffa52e', shades: ['#e2831a'] },
	'member:otherJosh': {
		colour: [
			'#985aac',
			'#9156a4',
			'#89519c',
			'#814b93',
			'#78448a',
			'#6e3e7f',
			'#643774',
		],
		shades: ['#7a488a', '#af67c6'],
	},
	'member:rick': { colour: '#5a40a6', shades: ['#483385', '#674abf'] },
	// The pale mark on its chest too.
	'member:sophie': {
		colour: ['#00aa47', '#cbdfd3'],
		shades: ['#008839', '#00943e', '#00c352'],
	},
}

/** The part `id` takes a colour in, if they've got one drawn by hand. */
export const partOf = (id: string): Part | undefined =>
	MEMBER_PARTS[id] ?? BONUS_PARTS[id]

export type Rgb = [number, number, number]

export const rgb = (hex: string): Rgb => {
	const n = Number.parseInt(hex.slice(1), 16)
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const brightness = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b
const key = ([r, g, b]: Rgb) => (r << 16) | (g << 8) | b

/**
 * How much darker a shade is, as a share of its base's brightness, at
 * most: a base this bright (or darker, down to `LEAST_BASE`) is shaded by
 * as much as it's darker in brightness, not by how much of a pale base it
 * is, which is hardly anything.
 */
const MOST_BASE = 170
/** The darkest base a shade's darker than, in brightness, for shading its darkness by (a black one's shades are hardly darker). */
const LEAST_BASE = 100
/** How dark a darker shade gets, at the darkest, as a share of the colour. */
const DARKEST = 0.3
/** How many brightness steps lighter a shade is for all of the way to white. */
const LIGHTEST_STEPS = 120
/** How near white a lighter shade gets, at the most. */
const PALEST = 0.7

/**
 * `colour` as a shade of `base`'s (whichever it was drawn as) would be, in
 * `to`: a darker one is `to` multiplied down by how much darker it is, a
 * lighter one is `to` mixed toward white by how much lighter. So any base
 * is shaded the same way: a near-black one's lighter greys, a near-white
 * one's darker ones, each stay readable as shading.
 */
function shaded(base: Rgb, colour: Rgb, to: Rgb): Rgb {
	const own = brightness(base)
	const steps = brightness(colour) - own
	if (steps < 0) {
		const by = Math.max(
			DARKEST,
			1 + steps / Math.min(MOST_BASE, Math.max(LEAST_BASE, own)),
		)
		return to.map((channel) => Math.round(channel * by)) as Rgb
	}
	const towards = Math.min(PALEST, steps / LIGHTEST_STEPS)
	return to.map((channel) =>
		Math.round(channel + (255 - channel) * towards),
	) as Rgb
}

/** One thing's colours, what each is swapped for, and which patches of them are (see `Part`). */
export interface Swap {
	swaps: Map<number, Rgb>
	rules: Rules
}

/** The rules for which patches of a tone's colours are swapped (see `Tone`). */
export interface Rules {
	least?: number
	slim?: number
	apart?: string[]
}

/**
 * What each of `part`'s colours is swapped for, in `colour`: for each thing
 * it's made of, by itself, so the rules on one (a top's guard against a
 * cap) aren't run across another's patches, touching it.
 */
export function swapsFor(part: Part, colour: string): Swap[] {
	const to = rgb(colour)
	return [part, ...(part.also ?? [])].map((tone) => {
		const swaps = new Map<number, Rgb>()
		const own = [tone.colour].flat().map(rgb)
		for (const c of own) swaps.set(key(c), to)
		for (const shade of tone.shades ?? []) {
			const c = rgb(shade)
			swaps.set(key(c), shaded(own[0], c, to))
		}
		const { least, slim, apart } = tone
		return { swaps, rules: { least, slim, apart } }
	})
}

/** What's needed of a picture's pixels: `ImageData`'s, which is what a canvas gives. */
export interface Pixels {
	data: Uint8ClampedArray | Uint8Array
	width: number
	height: number
}

/**
 * Swaps `swaps`' colours in `pixels`, in place, but for the patches of them
 * (touching, corners too) that `rules` leave as they are.
 */
export function swapColours(
	pixels: Pixels,
	swaps: Map<number, Rgb>,
	{ least = 0, slim = 0, apart = [] }: Rules = {},
) {
	const { data, width, height } = pixels
	const leave = new Set(apart.map((c) => key(rgb(c))))
	const at = (i: number) =>
		data[i * 4 + 3] === 255
			? swaps.get(key([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]))
			: undefined
	const seen = new Uint8Array(width * height)
	for (let start = 0; start < width * height; start++) {
		if (seen[start] || !at(start)) continue
		// The patch it's in.
		const patch = [start]
		seen[start] = 1
		let [left, right, top, bottom] = [width, -1, height, -1]
		let kept = true
		for (let k = 0; k < patch.length; k++) {
			const x = patch[k] % width
			const y = Math.floor(patch[k] / width)
			left = Math.min(left, x)
			right = Math.max(right, x)
			top = Math.min(top, y)
			bottom = Math.max(bottom, y)
			for (let dy = -1; dy <= 1; dy++)
				for (let dx = -1; dx <= 1; dx++) {
					const nx = x + dx
					const ny = y + dy
					if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
					const n = ny * width + nx
					if (leave.size && data[n * 4 + 3] === 255) {
						const near = key([data[n * 4], data[n * 4 + 1], data[n * 4 + 2]])
						if (leave.has(near)) kept = false
					}
					if (seen[n] || !at(n)) continue
					seen[n] = 1
					patch.push(n)
				}
		}
		if (!kept || patch.length < least) continue
		if (slim && Math.min(right - left, bottom - top) + 1 <= slim) continue
		for (const i of patch) {
			const swap = at(i)
			if (!swap) continue
			data.set(swap, i * 4)
		}
	}
}

/** Swaps every one of `swaps`, in `pixels`, in place. */
export function swapAll(pixels: Pixels, swaps: Swap[]) {
	for (const one of swaps) swapColours(pixels, one.swaps, one.rules)
}
