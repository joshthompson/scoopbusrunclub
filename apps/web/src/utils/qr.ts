/**
 * QR codes, made here so they can be drawn as pixel art: byte mode, error
 * correction level M (a bit under a sixth of it can be scuffed and it still
 * scans), versions 1 to 10, which is up to 216 bytes. Enough for a link.
 *
 * Follows ISO/IEC 18004. Returns the modules row by row, `true` dark, without
 * the quiet zone round the edge, which whoever draws it adds.
 */

// --- Arithmetic in GF(256), for the error correction ---

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
{
	let x = 1
	for (let i = 0; i < 255; i++) {
		EXP[i] = x
		LOG[x] = i
		x <<= 1
		if (x & 0x100) x ^= 0x11d
	}
	for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]
}

const multiply = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0)

/** The Reed–Solomon generator of `degree`, its highest power first. */
function generator(degree: number): number[] {
	let g = [1]
	for (let i = 0; i < degree; i++) {
		const next = new Array<number>(g.length + 1).fill(0)
		for (let j = 0; j < g.length; j++) {
			next[j] ^= g[j]
			next[j + 1] ^= multiply(g[j], EXP[i])
		}
		g = next
	}
	return g
}

/** `degree` error correction codewords for `data`. */
function errorCorrection(data: number[], degree: number): number[] {
	const g = generator(degree)
	const remainder = new Array<number>(degree).fill(0)
	for (const byte of data) {
		const factor = byte ^ (remainder.shift() ?? 0)
		remainder.push(0)
		for (let j = 0; j < degree; j++) remainder[j] ^= multiply(g[j + 1], factor)
	}
	return remainder
}

// --- Versions ---

/**
 * Level M's blocks for each version: error correction codewords per block,
 * then groups of [blocks, data codewords in each].
 */
const VERSIONS: { ec: number; groups: [number, number][] }[] = [
	{ ec: 10, groups: [[1, 16]] },
	{ ec: 16, groups: [[1, 28]] },
	{ ec: 26, groups: [[1, 44]] },
	{ ec: 18, groups: [[2, 32]] },
	{ ec: 24, groups: [[2, 43]] },
	{ ec: 16, groups: [[4, 27]] },
	{ ec: 18, groups: [[4, 31]] },
	{
		ec: 22,
		groups: [
			[2, 38],
			[2, 39],
		],
	},
	{
		ec: 22,
		groups: [
			[3, 36],
			[2, 37],
		],
	},
	{
		ec: 26,
		groups: [
			[4, 43],
			[1, 44],
		],
	},
]

/** Where each version's alignment patterns are centred, on both axes. */
const ALIGNMENT: number[][] = [
	[],
	[6, 18],
	[6, 22],
	[6, 26],
	[6, 30],
	[6, 34],
	[6, 22, 38],
	[6, 24, 42],
	[6, 26, 46],
	[6, 28, 50],
]

const dataCapacity = (version: number) =>
	VERSIONS[version - 1].groups.reduce((sum, [n, size]) => sum + n * size, 0)

const countBits = (version: number) => (version < 10 ? 8 : 16)

// --- Building it ---

/** The data codewords: mode, length, the bytes, then padding to fill it. */
function dataCodewords(bytes: Uint8Array, version: number): number[] {
	const bits: number[] = []
	const put = (value: number, length: number) => {
		for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
	}
	put(0b0100, 4)
	put(bytes.length, countBits(version))
	for (const byte of bytes) put(byte, 8)
	const capacity = dataCapacity(version) * 8
	put(0, Math.min(4, capacity - bits.length))
	while (bits.length % 8) bits.push(0)

	const words: number[] = []
	for (let i = 0; i < bits.length; i += 8) {
		words.push(bits.slice(i, i + 8).reduce((byte, bit) => (byte << 1) | bit))
	}
	for (let pad = 0xec; words.length < dataCapacity(version); pad ^= 0xec ^ 0x11)
		words.push(pad)
	return words
}

/** The codewords in the order they're placed: blocks interleaved. */
function interleaved(data: number[], version: number): number[] {
	const { ec, groups } = VERSIONS[version - 1]
	const blocks: number[][] = []
	let at = 0
	for (const [count, size] of groups) {
		for (let n = 0; n < count; n++) {
			blocks.push(data.slice(at, at + size))
			at += size
		}
	}
	const corrections = blocks.map((block) => errorCorrection(block, ec))
	const out: number[] = []
	const longest = Math.max(...blocks.map((b) => b.length))
	for (let i = 0; i < longest; i++)
		for (const block of blocks) if (i < block.length) out.push(block[i])
	for (let i = 0; i < ec; i++) for (const c of corrections) out.push(c[i])
	return out
}

const MASKS: ((x: number, y: number) => boolean)[] = [
	(x, y) => (x + y) % 2 === 0,
	(_x, y) => y % 2 === 0,
	(x) => x % 3 === 0,
	(x, y) => (x + y) % 3 === 0,
	(x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
	(x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
	(x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
	(x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

class Matrix {
	readonly size: number
	readonly dark: boolean[][]
	/** The finders, timing, alignment and format modules, which data skips. */
	readonly fixed: boolean[][]

	constructor(readonly version: number) {
		this.size = version * 4 + 17
		this.dark = Array.from({ length: this.size }, () =>
			new Array<boolean>(this.size).fill(false),
		)
		this.fixed = this.dark.map((row) => row.map(() => false))
	}

	set(x: number, y: number, dark: boolean) {
		this.dark[y][x] = dark
		this.fixed[y][x] = true
	}

	drawPatterns() {
		const { size } = this
		for (let i = 0; i < size; i++) {
			this.set(6, i, i % 2 === 0)
			this.set(i, 6, i % 2 === 0)
		}
		for (const [cx, cy] of [
			[3, 3],
			[size - 4, 3],
			[3, size - 4],
		]) {
			for (let dy = -4; dy <= 4; dy++) {
				for (let dx = -4; dx <= 4; dx++) {
					const x = cx + dx
					const y = cy + dy
					if (x < 0 || y < 0 || x >= size || y >= size) continue
					const ring = Math.max(Math.abs(dx), Math.abs(dy))
					this.set(x, y, ring !== 2 && ring !== 4)
				}
			}
		}
		const centres = ALIGNMENT[this.version - 1]
		const last = centres.length - 1
		centres.forEach((cx, i) => {
			centres.forEach((cy, j) => {
				// Not where a finder already is.
				if (
					(i === 0 && j === 0) ||
					(i === 0 && j === last) ||
					(i === last && j === 0)
				)
					return
				for (let dy = -2; dy <= 2; dy++)
					for (let dx = -2; dx <= 2; dx++)
						this.set(
							cx + dx,
							cy + dy,
							Math.max(Math.abs(dx), Math.abs(dy)) !== 1,
						)
			})
		})
		// Reserved now, filled in once the mask is chosen.
		this.drawFormat(0)
		this.drawVersion()
	}

	drawFormat(mask: number) {
		const { size } = this
		// Level M is 00.
		const data = mask
		let rem = data
		for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
		const bits = ((data << 10) | rem) ^ 0x5412
		const bit = (i: number) => ((bits >>> i) & 1) === 1
		for (let i = 0; i <= 5; i++) this.set(8, i, bit(i))
		this.set(8, 7, bit(6))
		this.set(8, 8, bit(7))
		this.set(7, 8, bit(8))
		for (let i = 9; i < 15; i++) this.set(14 - i, 8, bit(i))
		for (let i = 0; i < 8; i++) this.set(size - 1 - i, 8, bit(i))
		for (let i = 8; i < 15; i++) this.set(8, size - 15 + i, bit(i))
		this.set(8, size - 8, true)
	}

	drawVersion() {
		if (this.version < 7) return
		let rem = this.version
		for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
		const bits = (this.version << 12) | rem
		for (let i = 0; i < 18; i++) {
			const dark = ((bits >>> i) & 1) === 1
			const a = this.size - 11 + (i % 3)
			const b = Math.floor(i / 3)
			this.set(a, b, dark)
			this.set(b, a, dark)
		}
	}

	drawCodewords(codewords: number[]) {
		const { size } = this
		let i = 0
		for (let right = size - 1; right >= 1; right -= 2) {
			if (right === 6) right = 5
			const upward = ((right + 1) & 2) === 0
			for (let vert = 0; vert < size; vert++) {
				for (let j = 0; j < 2; j++) {
					const x = right - j
					const y = upward ? size - 1 - vert : vert
					if (this.fixed[y][x]) continue
					if (i < codewords.length * 8) {
						this.dark[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1
						i++
					}
				}
			}
		}
	}

	applyMask(mask: number) {
		const test = MASKS[mask]
		for (let y = 0; y < this.size; y++)
			for (let x = 0; x < this.size; x++)
				if (!this.fixed[y][x] && test(x, y)) this.dark[y][x] = !this.dark[y][x]
	}

	/** How hard it is to scan, by the standard's four rules: lower's better. */
	penalty(): number {
		const { size, dark } = this
		let score = 0
		const lines: boolean[][] = [
			...dark,
			...dark.map((_, x) => dark.map((row) => row[x])),
		]
		const finderLike = [
			[true, false, true, true, true, false, true, false, false, false, false],
			[false, false, false, false, true, false, true, true, true, false, true],
		]
		for (const line of lines) {
			let run = 1
			for (let i = 1; i <= size; i++) {
				if (i < size && line[i] === line[i - 1]) run++
				else {
					if (run >= 5) score += run - 2
					run = 1
				}
			}
			for (let i = 0; i + 11 <= size; i++)
				for (const pattern of finderLike)
					if (pattern.every((d, k) => line[i + k] === d)) score += 40
		}
		for (let y = 0; y + 1 < size; y++)
			for (let x = 0; x + 1 < size; x++) {
				const c = dark[y][x]
				if (
					c === dark[y][x + 1] &&
					c === dark[y + 1][x] &&
					c === dark[y + 1][x + 1]
				)
					score += 3
			}
		const total = size * size
		const darkCount = dark.flat().filter(Boolean).length
		score += (Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1) * 10
		return score
	}
}

/** `text` as a QR code's modules, `true` dark; throws if it's too long. */
export function qrCode(text: string): boolean[][] {
	const bytes = new TextEncoder().encode(text)
	let version = 1
	while (
		version <= VERSIONS.length &&
		4 + countBits(version) + bytes.length * 8 > dataCapacity(version) * 8
	)
		version++
	if (version > VERSIONS.length) throw new Error('Too long for a QR code here')

	const codewords = interleaved(dataCodewords(bytes, version), version)
	let best: Matrix | undefined
	let bestScore = Number.POSITIVE_INFINITY
	for (let mask = 0; mask < MASKS.length; mask++) {
		const matrix = new Matrix(version)
		matrix.drawPatterns()
		matrix.drawCodewords(codewords)
		matrix.applyMask(mask)
		matrix.drawFormat(mask)
		const score = matrix.penalty()
		if (score < bestScore) {
			best = matrix
			bestScore = score
		}
	}
	// biome-ignore lint/style/noNonNullAssertion: eight masks always give one
	return best!.dark
}
