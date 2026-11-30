/**
 * Code 128, the symbology on a parkrun barcode, enough to draw "A1234567".
 * Each pattern is the widths of alternating bars and spaces, starting with a
 * bar, in modules; every symbol is 11 modules wide, and the stop is 13.
 */
// biome-ignore format: the spec's table, kept dense rather than 107 lines
const PATTERNS = [
	'212222', '222122', '222221', '121223', '121322', '131222', '122213',
	'122312', '132212', '221213', '221312', '231212', '112232', '122132',
	'122231', '113222', '123122', '123221', '223211', '221132', '221231',
	'213212', '223112', '312131', '311222', '321122', '321221', '312212',
	'322112', '322211', '212123', '212321', '232121', '111323', '131123',
	'131321', '112313', '132113', '132311', '211313', '231113', '231311',
	'112133', '112331', '132131', '113123', '113321', '133121', '313121',
	'211331', '231131', '213113', '213311', '213131', '311123', '311321',
	'331121', '312113', '312311', '332111', '314111', '221411', '431111',
	'111224', '111422', '121124', '121421', '141122', '141221', '112214',
	'112412', '122114', '122411', '142112', '142211', '241211', '221114',
	'413111', '241112', '134111', '111242', '121142', '121241', '114212',
	'124112', '124211', '411212', '421112', '421211', '212141', '214121',
	'412121', '111143', '111341', '131141', '114113', '114311', '411113',
	'411311', '113141', '114131', '311141', '411131', '211412', '211214',
	'211232', '2331112',
]

const START_B = 104
const CODE_C = 99
const STOP = 106

/**
 * The symbol values for `text`: code set B for the letter, then code set C,
 * two digits to a symbol, for an even run of digits at the end (a parkrun id
 * of odd length keeps its first digit in B). Ends with the checksum and stop.
 */
function code128Values(text: string): number[] {
	const digitsAt = text.search(/\d+$/)
	let split = digitsAt === -1 ? text.length : digitsAt
	if ((text.length - split) % 2 === 1) split++

	const values = [START_B]
	for (const char of text.slice(0, split)) {
		const code = char.charCodeAt(0)
		if (code < 32 || code > 127) throw new Error(`Can't encode ${char}`)
		values.push(code - 32)
	}
	if (split < text.length) {
		values.push(CODE_C)
		for (let i = split; i < text.length; i += 2) {
			values.push(Number(text.slice(i, i + 2)))
		}
	}
	const checksum =
		values.reduce((sum, value, i) => sum + value * Math.max(i, 1), 0) % 103
	values.push(checksum, STOP)
	return values
}

export interface Barcode {
	/** Bars as [x, width] in modules, left to right */
	bars: [number, number][]
	/** Total width in modules, not counting any quiet zone */
	width: number
}

/** The bars of a Code 128 barcode for `text`. */
export function code128(text: string): Barcode {
	const bars: [number, number][] = []
	let x = 0
	for (const value of code128Values(text)) {
		const pattern = PATTERNS[value]
		for (let i = 0; i < pattern.length; i++) {
			const w = Number(pattern[i])
			if (i % 2 === 0) bars.push([x, w])
			x += w
		}
	}
	return { bars, width: x }
}

/** What a parkrun barcode carries: the id with its "A" in front. */
export function parkrunBarcodeText(parkrunId: string): string {
	return `A${parkrunId}`
}
