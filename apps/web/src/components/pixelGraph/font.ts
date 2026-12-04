/**
 * A small pixel font for the pixel graphs: capitals 5 cells tall, most of
 * them 3 wide, `#` lit. It's in capitals only, as the SVG graphs' labels are.
 *
 * An accented capital carries its accent in extra rows on top, which go
 * above the line rather than squashing the letter.
 */
const GLYPHS: Record<string, string[]> = {
	A: ['.#.', '#.#', '###', '#.#', '#.#'],
	B: ['##.', '#.#', '##.', '#.#', '##.'],
	C: ['.##', '#..', '#..', '#..', '.##'],
	D: ['##.', '#.#', '#.#', '#.#', '##.'],
	E: ['###', '#..', '##.', '#..', '###'],
	F: ['###', '#..', '##.', '#..', '#..'],
	G: ['.##.', '#...', '#.##', '#..#', '.##.'],
	H: ['#.#', '#.#', '###', '#.#', '#.#'],
	I: ['###', '.#.', '.#.', '.#.', '###'],
	J: ['..#', '..#', '..#', '#.#', '.#.'],
	K: ['#.#', '#.#', '##.', '#.#', '#.#'],
	L: ['#..', '#..', '#..', '#..', '###'],
	M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
	N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
	O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
	P: ['##.', '#.#', '##.', '#..', '#..'],
	Q: ['.##.', '#..#', '#..#', '#.#.', '.#.#'],
	R: ['##.', '#.#', '##.', '#.#', '#.#'],
	S: ['.##', '#..', '.#.', '..#', '##.'],
	T: ['###', '.#.', '.#.', '.#.', '.#.'],
	U: ['#..#', '#..#', '#..#', '#..#', '.##.'],
	V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
	W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
	X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
	Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
	Z: ['###', '..#', '.#.', '#..', '###'],
	Å: ['.#.', '...', '.#.', '#.#', '###', '#.#', '#.#'],
	Ä: ['#.#', '...', '.#.', '#.#', '###', '#.#', '#.#'],
	Ö: ['#..#', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
	Ü: ['#..#', '....', '#..#', '#..#', '#..#', '#..#', '.##.'],
	É: ['..#', '...', '###', '#..', '##.', '#..', '###'],
	Æ: ['.###', '#.#.', '####', '#.#.', '#.##'],
	Ø: ['.###', '#.##', '#.##', '##.#', '###.'],
	'0': ['###', '#.#', '#.#', '#.#', '###'],
	'1': ['.#.', '##.', '.#.', '.#.', '###'],
	'2': ['##.', '..#', '.#.', '#..', '###'],
	'3': ['##.', '..#', '.#.', '..#', '##.'],
	'4': ['#.#', '#.#', '###', '..#', '..#'],
	'5': ['###', '#..', '##.', '..#', '##.'],
	'6': ['.##', '#..', '###', '#.#', '###'],
	'7': ['###', '..#', '..#', '.#.', '.#.'],
	'8': ['###', '#.#', '###', '#.#', '###'],
	'9': ['###', '#.#', '###', '..#', '##.'],
	' ': ['..', '..', '..', '..', '..'],
	'/': ['..#', '..#', '.#.', '#..', '#..'],
	'-': ['...', '...', '###', '...', '...'],
	'+': ['...', '.#.', '###', '.#.', '...'],
	'.': ['.', '.', '.', '.', '#'],
	',': ['..', '..', '..', '.#', '#.'],
	':': ['.', '#', '.', '#', '.'],
	"'": ['#', '#', '.', '.', '.'],
	'’': ['#', '#', '.', '.', '.'],
	'"': ['#.#', '#.#', '...', '...', '...'],
	'(': ['.#', '#.', '#.', '#.', '.#'],
	')': ['#.', '.#', '.#', '.#', '#.'],
	'&': ['.#..', '#.#.', '.#..', '#.##', '.##.'],
	'!': ['#', '#', '#', '.', '#'],
	'?': ['##.', '..#', '.#.', '...', '.#.'],
	'%': ['#.#', '..#', '.#.', '#..', '#.#'],
	'…': ['.....', '.....', '.....', '.....', '#.#.#'],
	'·': ['.', '.', '#', '.', '.'],
	'×': ['...', '#.#', '.#.', '#.#', '...'],
	_: ['...', '...', '...', '...', '###'],
}

/** How tall a capital is, in cells. */
export const PIXEL_FONT_HEIGHT = 5

/** Cells between one letter and the next. */
const LETTER_GAP = 1

/**
 * A character's rows. Spaces of every kind (the thousands separator in a
 * Swedish number is a narrow no-break space) are a space; an accented letter
 * the font hasn't got is its plain letter; anything else is a question mark.
 */
function glyphFor(char: string): string[] {
	const glyph = GLYPHS[char]
	if (glyph) return glyph
	if (/\s/u.test(char)) return GLYPHS[' ']
	const plain = char.normalize('NFD').replace(/\p{M}/gu, '')
	return GLYPHS[plain] ?? GLYPHS['?']
}

/** `text`'s glyphs, in capitals, as the font draws them. */
const glyphsOf = (text: string) => [...text.toUpperCase()].map(glyphFor)

/** How wide `text` is, in cells. */
export function pixelTextWidth(text: string): number {
	const glyphs = glyphsOf(text)
	if (glyphs.length === 0) return 0
	let width = (glyphs.length - 1) * LETTER_GAP
	for (const glyph of glyphs) width += glyph[0].length
	return width
}

/**
 * Calls `lit` for every lit cell of `text`, as `x` cells from the text's left
 * and `y` cells from its capitals' top. Accents are above the top, so their
 * `y` is negative.
 */
export function forEachTextCell(
	text: string,
	lit: (x: number, y: number) => void,
) {
	let left = 0
	for (const glyph of glyphsOf(text)) {
		const lift = glyph.length - PIXEL_FONT_HEIGHT
		glyph.forEach((row, r) => {
			for (let c = 0; c < row.length; c++) {
				if (row[c] === '#') lit(left + c, r - lift)
			}
		})
		left += glyph[0].length + LETTER_GAP
	}
}
