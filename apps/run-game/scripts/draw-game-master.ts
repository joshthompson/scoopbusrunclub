/**
 * Draws the Game Master's pictures (see `GAME_MASTER` in
 * `src/runners/bonus.ts`) from the letter grids below, a letter a cell, into
 * `src/assets/runners/game-master/`: each pose a PNG, a pixel a cell, facing
 * left as everyone's are; a pose of several frames, a strip of them side by
 * side. Drawn here rather than in a paint program so they're easy to touch
 * up: change a grid, run it again.
 *
 * She's a mystery in a long midnight-purple cloak, gold along its front
 * edges and its hem, its hood up over the top of her head, which is a die:
 * a white cube in the hood's shadow, black pips on it, five on the side
 * towards you. Under the cloak, where it falls open at the front, a glimpse
 * of what she is: a playing card, the ace of spades. Out from under its
 * hem, the long dark pointed toes of her shoes; out of its front, when she
 * needs them, dark gloves. She keeps a deck about her, its backs red.
 *
 * Usage: npx tsx scripts/draw-game-master.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'

const out = path.resolve(
	import.meta.dirname,
	'../src/assets/runners/game-master',
)

/** A letter for each colour; `.` is clear. */
const PALETTE: Record<string, string> = {
	// The die: the side towards you, the side she faces (and its top row, in
	// the hood's shadow), and the pips; a one's pip, red.
	W: '#ebe6da',
	w: '#c4bdae',
	I: '#1d1d1d',
	R: '#d8343a',
	// The cloak: lit, its purple, in shadow; the lining's deep red. Its
	// hood's lit a hair off the rest, for a hat to find it by (see
	// `GAME_MASTER_HOOD` in `runners/bonus.ts`).
	u: '#7e4cac',
	U: '#7d4bab',
	V: '#55307d',
	v: '#351c52',
	M: '#8c1f45',
	m: '#5a1230',
	// The gold along its edges.
	G: '#f2c230',
	g: '#a87a14',
	// The card: its face, and in shadow under the cloak. Her deck's cards
	// are this white too, their backs the one's red (`R`).
	C: '#fbf8f0',
	c: '#d6cfbf',
	// Her shoes and gloves: near-black plum, a glint along their tops.
	S: '#2b2233',
	s: '#4f4060',
	// Ski poles, and a snowboard's edge, if drawn.
	p: '#8a96a3',
}

// --- Stood still -------------------------------------------------------------

/**
 * Stood, facing left: the hood up over the die on her shoulders, its brim
 * down across it, the side she faces and five pips on the side towards you
 * showing under it; the cloak down to her ankles, open at the front on the
 * card, the A in its corner and the spade under it; the long points of her
 * shoes out under its hem.
 */
const STAND = [
	'.........uuuu..........',
	'.......uuuuuuuv........',
	'......uuuuuuuuVv.......',
	'.....GuuuuuuuuVVv......',
	'.....GGGGGGGGGGVVv.....',
	'.....GwwwwwwwwwmVVv....',
	'......wIWIWWWIWmVVv....',
	'......wwWWWWWWWmVVv....',
	'......wIWWWIWWWmVVVv...',
	'......wwWWWWWWWmVVVv...',
	'.......IWIWWWIWmVVVv...',
	'........WWWWWWWmVVVv...',
	'.......GCCCCCCcvUUUUv..',
	'.......GCCICCCcvVVVVVv.',
	'......GVCIIICCcvVVVVVv.',
	'......GVCICICCcvVVVVVv.',
	'......GVCCCCCCcvVVVVVv.',
	'.....GVVCCCICCcvVVVVVv.',
	'.....GVVCCIIICcvVVVVVv.',
	'.....GVVCIIIIIcvVVVVVVv',
	'....GVVVCIIIIIcvVVVVVVv',
	'....GVVVCICICIcvVVVVVVv',
	'....GVVVCCCICCcvVVVVVVv',
	'...GVVVVCCIIICcvVVVVVVv',
	'..GVVVVVVVVCCcvvVVVVVvv',
	'..GGGGGGGGGGGGGGGGGGGGg',
	'S.......SSS..S...SSS...',
	'.SssssssSSS...SsssSSS..',
	'..SSSSSSSSS....SSSSSSS.',
]

/**
 * Her head, the same in every frame she's side on in: the hood, lit along
 * its top, a gold brim across the die and down its leading edge; under it
 * the die, its top row in the hood's shadow, three pips showing on the side
 * she faces and five on the side towards you; the hood's lining and its
 * back falling to her shoulders.
 */
const HEAD = [
	'.........uuuu..........',
	'.......uuuuuuuv........',
	'......uuuuuuuuVv.......',
	'.....GuuuuuuuuVVv......',
	'.....GGGGGGGGGGVVv.....',
	'.....GwwwwwwwwwmVVv....',
	'......wIWIWWWIWmVVv....',
	'......wwWWWWWWWmVVv....',
	'......wIWWWIWWWmVVVv...',
	'......wwWWWWWWWmVVVv...',
	'.......IWIWWWIWmVVVv...',
	'........WWWWWWWmVVVv...',
]

/**
 * The cloak as she runs, four shapes, from her shoulders to its hem: open at
 * the front on the card as it is stood still, its back streaming out behind
 * her, the corner of its hem flicking up to show the red lining, then
 * falling and flicking up again.
 */
const CLOAK_A = [
	'.......GCCCCCCcvUUUUv..',
	'.......GCCICCCcvVVVVVv.',
	'......GVCIIICCcvVVVVVVv',
	'......GVCICICCcvVVVVVVV',
	'......GVCCCCCCcvVVVVVVV',
	'......GVCCCICCcvVVVVVVV',
	'......GVCCIIICcvVVVVVVM',
	'.....GVVCIIIIIcvVVVVVMG',
	'.....GVVCIIIIIcvVVVVMMG',
	'.....GVVCICICIcvVVVMMG.',
	'.....GVVCCCICCcvVVMMG..',
	'....GVVVCCIIICcvVMMG...',
	'...GVVVVVVVCCcvvMG.....',
	'...GGGGGGGGGGGGGG......',
]
const CLOAK_B = [
	'.......GCCCCCCcvUUUUUv.',
	'.......GCCICCCcvVVVVVVv',
	'......GVCIIICCcvVVVVVVV',
	'......GVCICICCcvVVVVVVV',
	'......GVCCCCCCcvVVVVVVM',
	'......GVCCCICCcvVVVVVMG',
	'......GVCCIIICcvVVVVMMG',
	'.....GVVCIIIIIcvVVVMMG.',
	'.....GVVCIIIIIcvVVVMG..',
	'.....GVVCICICIcvVVMMG..',
	'.....GVVCCCICCcvVMMG...',
	'....GVVVCCIIICcvVMG....',
	'...GVVVVVVVCCcvvMG.....',
	'...GGGGGGGGGGGGGG......',
]
const CLOAK_C = [
	'.......GCCCCCCcvUUUUv..',
	'.......GCCICCCcvVVVVVv.',
	'......GVCIIICCcvVVVVVVv',
	'......GVCICICCcvVVVVVVv',
	'......GVCCCCCCcvVVVVVVV',
	'......GVCCCICCcvVVVVVVV',
	'......GVCCIIICcvVVVVVVV',
	'.....GVVCIIIIIcvVVVVVVV',
	'.....GVVCIIIIIcvVVVVVVM',
	'.....GVVCICICIcvVVVVVMG',
	'.....GVVCCCICCcvVVVVMMG',
	'....GVVVCCIIICcvVVVMMG.',
	'...GVVVVVVVCCcvvVVMG...',
	'...GGGGGGGGGGGGGGGG....',
]
const CLOAK_D = [
	'.......GCCCCCCcvUUUUUv.',
	'.......GCCICCCcvVVVVVVv',
	'......GVCIIICCcvVVVVVVv',
	'......GVCICICCcvVVVVVVV',
	'......GVCCCCCCcvVVVVVVV',
	'......GVCCCICCcvVVVVVVM',
	'......GVCCIIICcvVVVVVMG',
	'.....GVVCIIIIIcvVVVVMMG',
	'.....GVVCIIIIIcvVVVVMG.',
	'.....GVVCICICIcvVVVMMG.',
	'.....GVVCCCICCcvVVMMG..',
	'....GVVVCCIIICcvVVMG...',
	'...GVVVVVVVCCcvvVMG....',
	'...GGGGGGGGGGGGGGG.....',
]

const BLANK = '.......................'

/**
 * Running: eight frames, a foot each way of down in front, under her,
 * passing and reaching, so it's smooth. Her legs are lost under the cloak:
 * what shows is her shoes, the near one with a glint along it, stepping out
 * from under its hem, the long points first, and kicking back out behind
 * it. Up a row as her feet pass and reach, her dark stockings showing
 * under the hem; down as she lands. A row of headroom over her hood, as
 * the bonus runners have, so she's stood on the frame's second row.
 */
const RUN = [
	// Down in front: the near shoe out ahead, flat, the far one pushing off behind.
	[
		BLANK,
		...HEAD,
		...CLOAK_A,
		'S......SS.........SS...',
		'.SsssssSS.......SSS....',
		'..SSSSSSS.....SSS......',
	],
	// Her weight on it, under her; the far shoe kicked up behind.
	[
		BLANK,
		...HEAD,
		...CLOAK_B,
		'...S......SS....SSSSS..',
		'....SsssssSS...S.......',
		'.....SSSSSSS...........',
	],
	// Passing, up a row: the far shoe swung through ahead, off the ground.
	[
		...HEAD,
		...CLOAK_C,
		'.S.....SS....SS........',
		'..SSSSSS.....SS........',
		'.........S...SS........',
		'..........SsssSS.......',
	],
	// Reaching, up a row: the far shoe out ahead, its point up; the near one pushing off.
	[
		...HEAD,
		...CLOAK_D,
		'.........SS....SS......',
		'S.......SS......SS.....',
		'.SSSSSSSS........SS....',
		'..................SS...',
	],
	// Down in front: the far shoe out ahead, the near one pushing off behind.
	[
		BLANK,
		...HEAD,
		...CLOAK_A,
		'S......SS.........SS...',
		'.SSSSSSSS.......SsS....',
		'..SSSSSSS.....SsS......',
	],
	// Her weight on it; the near shoe kicked up behind.
	[
		BLANK,
		...HEAD,
		...CLOAK_B,
		'...S......SS....SssSS..',
		'....SSSSSSSS...S.......',
		'.....SSSSSSS...........',
	],
	// Passing, up a row: the near shoe swung through ahead.
	[
		...HEAD,
		...CLOAK_C,
		'.S.....SS....SS........',
		'..SsssSS.....SS........',
		'.........S...SS........',
		'..........SSSSSS.......',
	],
	// Reaching, up a row: the near shoe out ahead, its point up.
	[
		...HEAD,
		...CLOAK_D,
		'.........SS....SS......',
		'S.......SS......SS.....',
		'.SssssSSS........SS....',
		'..................SS...',
	],
]

/**
 * Ducking: crouched right down inside her cloak, its shoulders hunched up
 * round her chin, the die peering out from under her hood over them, a
 * glimpse of the card's A, the points of her shoes out under the hem. As
 * long and low as she is crouched (the game sizes a duck pose by its own
 * picture).
 */
const SIT = [
	'.........uuuu..........',
	'.......uuuuuuuv........',
	'......uuuuuuuuVv.......',
	'.....GuuuuuuuuVVv......',
	'.....GGGGGGGGGGVVv.....',
	'.....GwwwwwwwwwmVVv....',
	'......wIWIWWWIWmVVv....',
	'......wwWWWWWWWmVVv....',
	'......wIWWWIWWWmVVVv...',
	'....GUUUUUUUUUUUVVVVVv.',
	'....GVCCICCCcvVVVVVVVv.',
	'...GVVCIIICcvVVVVVVVVvv',
	'...GVVCICICcvVVVVVVVVvv',
	'..GVVVVVVVVVVVVVVVVVVvv',
	'..GGGGGGGGGGGGGGGGGGGGg',
	'S......SSS....SSS......',
	'.SsssssSS...SSSSSSS....',
]

/**
 * On skis: crouched two rows down, leant a column forward into it, her
 * cloak flying out behind, its lining showing; her near arm out of its
 * front, her glove on her pole, the pole back past her heels.
 */
const SKI = [
	'.......................',
	'.......................',
	'.......................',
	'.......................',
	'........uuuu...........',
	'......uuuuuuuv.........',
	'.....uuuuuuuuVv........',
	'....GuuuuuuuuVVv.......',
	'....GGGGGGGGGGVVv......',
	'....GwwwwwwwwwmVVv.....',
	'.....wIWIWWWIWmVVv.....',
	'.....wwWWWWWWWmVVv.....',
	'.....wIWWWIWWWmVVVv....',
	'.....wwWWWWWWWmVVVv....',
	'......IWIWWWIWmVVVv....',
	'.......WWWWWWWmVVVv....',
	'.......GCCCCCcvUUUUUUv.',
	'......GVCICCCcvVVVVVVVv',
	'......GVIIICCcvVVVVVVMG',
	'....UUVVICICCcvVVVVVMMG',
	'.sSVVVVVCCCICcvVVVVMMG.',
	'.SS..GVVCCIIIcvVVVMMG..',
	'...ppVVVCIIIIIcvVVMG...',
	'....GpppCICICIcvVMMG...',
	'...GVVVVpppIICcvvMG....',
	'...GGGGGGGGpppGGGG.....',
	'..S.....SSS..Sppp......',
	'...SsssssSS.SSSSSppp...',
	'....SSSSSSS..SSSSSSSpp.',
]

/**
 * Curled up on skis in the air: crouched right down in the cloak, her arm
 * tucked in at its front, her pole under it and back past her feet.
 */
const SKI_TUCK = [
	'.......................',
	'.......................',
	'.......................',
	'.......................',
	'.......................',
	'.......................',
	'.......................',
	'.......................',
	'........uuuu...........',
	'......uuuuuuuv.........',
	'.....uuuuuuuuVv........',
	'....GuuuuuuuuVVv.......',
	'....GGGGGGGGGGVVv......',
	'....GwwwwwwwwwmVVv.....',
	'.....wIWIWWWIWmVVv.....',
	'.....wwWWWWWWWmVVv.....',
	'.....wIWWWIWWWmVVVv....',
	'.....wwWWWWWWWmVVVv....',
	'......IWIWWWIWmVVVv....',
	'.......WWWWWWWmVVVv....',
	'.......GCCCCCcvUUUUUUUv',
	'..UVVVGVCICCcvVVVVVVMMG',
	'.SVVVVGVIIIccvVVVVVMMG.',
	'.SSpppVVVVVVVVVVVMMMG..',
	'....GVpppppVVVVVVMGG...',
	'....GGGGGGGppppGGGG....',
	'...S....SS..SS.ppppp...',
	'....SssssSSSSSSS....ppp',
	'.....SSSSSSSSSSSS......',
]

/** On a snowboard: knees bent, side on, an arm out of the cloak either side for balance, a glove on each. */
const SNOWBOARD = [
	'.......................',
	'.......................',
	'.......................',
	'.......................',
	'.........uuuu..........',
	'.......uuuuuuuv........',
	'......uuuuuuuuVv.......',
	'.....GuuuuuuuuVVv......',
	'.....GGGGGGGGGGVVv.....',
	'.....GwwwwwwwwwmVVv....',
	'......wIWIWWWIWmVVv....',
	'......wwWWWWWWWmVVv....',
	'......wIWWWIWWWmVVVv...',
	'......wwWWWWWWWmVVVv...',
	'.......IWIWWWIWmVVVv...',
	'........WWWWWWWmVVVv...',
	'.......GCCCCCCcvUUUUUv.',
	'.......GCCICCCcvUUUUUsv',
	'sSUUUUUVCIIICCcvVVVVSSM',
	'SSVVVVVVCICICCcvVVVVVMG',
	'......GVCCCICCcvVVVVMMG',
	'.....GVVCCIIICcvVVVMMG.',
	'.....GVVCIIIIIcvVVMMG..',
	'.....GVVCICICIcvVVMG...',
	'....GVVVCCIIICcvvMG....',
	'....GGGGGGGGGGGGGG.....',
	'...S....SS...SS........',
	'....SsssSS..SSSSSS.....',
	'.....SSSSS...SSSSSS....',
]

/** Her face, for the website's celebrations and the Room's lists: her hood, its brim, and the die under it. */
const FACE = [
	'...uuuuu...',
	'.uuuuuuuuv.',
	'GuuuuuuuuVv',
	'GGGGGGGGGGV',
	'GwwwwwwwwmV',
	'.wIWIWWWImV',
	'.wwWWWWWWmV',
	'.wIWWWIWWmV',
	'.wwWWWWWWmV',
]

/**
 * Diving in: stood tall, her arms up out of the cloak, the far one behind
 * her hood, her gloves together in a point over its top.
 */
const DIVE = [
	'...........SS..........',
	'...........sSS.........',
	'..............UV.......',
	'...............UV......',
	'.........uuuu...UV.....',
	'.......uuuuuuuv..UV....',
	'......uuuuuuuuVv.UV....',
	'.....GuuuuuuuuVVvUV....',
	'.....GGGGGGGGGGVVUV....',
	'.....GwwwwwwwwwmVUV....',
	'......wIWIWWWIWmVUV....',
	'......wwWWWWWWWmVUV....',
	'......wIWWWIWWWmVUVv...',
	'......wwWWWWWWWmVUVv...',
	'.......IWIWWWIWmVUVv...',
	'........WWWWWWWmVUVv...',
	'.......GCCCCCCcvVUVv...',
	'.......GCCICCCcvVUVVv..',
	'.......GCIIICCcvVVVVv..',
	'.......GCICICCcvVVVVv..',
	'......GVCCCCCCcvVVVVVv.',
	'......GVCCCICCcvVVVVVv.',
	'......GVCCIIICcvVVVVVv.',
	'......GVCIIIIIcvVVVVVv.',
	'......GVCICICIcvVVVVVv.',
	'......GGGGGGGGGGGGGGGg.',
	'.....S...SS..SSS.......',
	'......SsssSS.SSSSS.....',
	'.......SSSSS..SSSSS....',
]

/**
 * Her dance (`shuffle`, in `runners/dance.ts`): turned to face you, the
 * hood's brim across the die, the cloak open down her front on the card.
 * She shuffles a deck: gloves together on it, then apart, the cards
 * springing from one hand to the other in an arc, their red backs to you,
 * and squared again; a fan of them held up, on her toes; then all of them
 * thrown up over her, arms wide, and the die's rolled a six; a bow as they
 * come down round her, the die on a one. Four rows of headroom over her,
 * as every dance has.
 */
const DANCE = [
	[
		'.......................',
		'.......................',
		'.......................',
		'.......................',
		'.........uuuuu.........',
		'.......uuuuuuuuu.......',
		'......uuuuuuuuuuu......',
		'.....uuuuuuuuuuuuu.....',
		'.....GGGGGGGGGGGGG.....',
		'.....GVmwwwwwwwmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWWWIWWWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'....GVVmWWWWWWWmVVG....',
		'...GVVVGCCCCCCCGVVVG...',
		'..GVVVVGCCICCCCGVVVVG..',
		'..GVVVVGCIIICCCGVVVVG..',
		'..GVVVVGCICICCCGVVVVG..',
		'..GVVVVGCCCCCCCGVVVVG..',
		'..GVVVVGCCCICCCGVVVVG..',
		'.GVVVVVVCCCCCCCVVVVVVG.',
		'.GVVVVVGSSRRRSSGVVVVVG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCICICICGVVVVVG.',
		'.GVVVVVGCCCICCCGVVVVVG.',
		'GVVVVVVGCCIIICCGVVVVVVG',
		'GVVVVVVVGCCCCCGVVVVVVVG',
		'GGGGGGGGGGGGGGGGGGGGGGG',
		'S.......SS...SS.......S',
		'.SssssssSS...SSssssssS.',
		'..SSSSSSSS...SSSSSSSS..',
	],
	[
		'.......................',
		'.......................',
		'.......................',
		'.......................',
		'.........uuuuu.........',
		'.......uuuuuuuuu.......',
		'......uuuuuuuuuuu......',
		'.....uuuuuuuuuuuuu.....',
		'.....GGGGGGGGGGGGG.....',
		'.....GVmwwwwwwwmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWWWIWWWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'....GVVmWWWWWWWmVVG....',
		'...GVVVGCCCCCCCGVVVG...',
		'..GVVVVGCCCCCCCGVVVVG..',
		'..GVVVVGCIRICCCGVVVVG..',
		'..GVVVCGRICICCCGVVVVG..',
		'..GVVVRGCCCCCCCGVVVVG..',
		'..GVCVVGCCCICCCGVVVVG..',
		'.GVVRVVGCCIIICCGVVVVVG.',
		'.GSSVVVGCIIIIICGVVVSSG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCICICICGVVVVVG.',
		'.GVVVVVGCCCICCCGVVVVVG.',
		'GVVVVVVGCCIIICCGVVVVVVG',
		'GVVVVVVVGCCCCCGVVVVVVVG',
		'GGGGGGGGGGGGGGGGGGGGGGG',
		'S.......SS...SS.......S',
		'.SssssssSS...SSssssssS.',
		'..SSSSSSSS...SSSSSSSS..',
	],
	[
		'.......................',
		'.......................',
		'.......................',
		'.......................',
		'.........uuuuu.........',
		'.......uuuuuuuuu.......',
		'......uuuuuuuuuuu......',
		'.....uuuuuuuuuuuuu.....',
		'.....GGGGGGGGGGGGG.....',
		'.....GVmwwwwwwwmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWWWIWWWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'....GVVmWWWWWWWmVVG....',
		'...GVVVGCCCCCCCGVVVG...',
		'..GVVVVGCCICCCCGVVVVG..',
		'..GVVVVGCIIIRCCGVVVVG..',
		'..GVVVVGCICICCRGCVVVG..',
		'..GVVVVGCCCCCCCGRVVVG..',
		'..GVVVVGCCCICCCGVVCVG..',
		'.GVVVVVGCCIIICCGVVRVVG.',
		'.GSSVVVGCIIIIICGVVVSSG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCICICICGVVVVVG.',
		'.GVVVVVGCCCICCCGVVVVVG.',
		'GVVVVVVGCCIIICCGVVVVVVG',
		'GVVVVVVVGCCCCCGVVVVVVVG',
		'GGGGGGGGGGGGGGGGGGGGGGG',
		'S.......SS...SS.......S',
		'.SssssssSS...SSssssssS.',
		'..SSSSSSSS...SSSSSSSS..',
	],
	[
		'.......................',
		'.......................',
		'.......................',
		'.......................',
		'.........uuuuu.........',
		'.......uuuuuuuuu.......',
		'......uuuuuuuuuuu......',
		'.....uuuuuuuuuuuuu.....',
		'.....GGGGGGGGGGGGG.....',
		'.....GVmwwwwwwwmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWWWIWWWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'....GVVmWWWWWWWmVVG....',
		'...GVVVGCCCCCCCGVVVG...',
		'..GVVVVGCCICCCCGVVVVG..',
		'..GVVVVGCIIICCCGVVVVG..',
		'..GVVVVGCICICCCGVVVVG..',
		'..GVVVVGCCCCCCCGVVVVG..',
		'..GVVVVGCCCICCCGVVVVG..',
		'.GVVVVVVCCCCCCCVVVVVVG.',
		'.GVVVVVGSSRRRSSGVVVVVG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCICICICGVVVVVG.',
		'.GVVVVVGCCCICCCGVVVVVG.',
		'GVVVVVVGCCIIICCGVVVVVVG',
		'GVVVVVVVGCCCCCGVVVVVVVG',
		'GGGGGGGGGGGGGGGGGGGGGGG',
		'S.......SS...SS.......S',
		'.SssssssSS...SSssssssS.',
		'..SSSSSSSS...SSSSSSSS..',
	],
	[
		'.......................',
		'.......................',
		'.......................',
		'.......................',
		'.........uuuuu.........',
		'.......uuuuuuuuu.......',
		'......uuuuuuuuuuu......',
		'.....uuuuuuuuuuuuu.....',
		'.....GGGGGGGGGGGGG.....',
		'.C.C.GVmwwwwwwwmVG.....',
		'CRCRCGVmWIWWWIWmVG.....',
		'RRRRRGVmWWWWWWWmVG.....',
		'.RRR.GVmWWWIWWWmVG.....',
		'.SS..GVmWWWWWWWmVG.....',
		'.SV..GVmWIWWWIWmVG.....',
		'..VVGVVmWWWWWWWmVVG....',
		'..VVVVVGCCCCCCCGVVVG...',
		'..GVVVVGCCICCCCGVVVVG..',
		'..GVVVVGCIIICCCGVVVVG..',
		'..GVVVVGCICICCCGVVVVG..',
		'..GVVVVGCCCCCCCGVVVVG..',
		'..GVVVVGCCCICCCGVVVVS..',
		'.GVVVVVGCCIIICCGVVVVVG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCICICICGVVVVVG.',
		'.GVVVVVGCCCICCCGVVVVVG.',
		'GVVVVVVGCCIIICCGVVVVVVG',
		'GVVVVVVVGCCCCCGVVVVVVVG',
		'GGGGGGGGGGGGGGGGGGGGGGG',
		'S.......SS...SS.......S',
		'.SssssssSS...SSssssssS.',
		'..SSSSSSSS...SSSSSSSS..',
	],
	[
		'.......................',
		'.......................',
		'.......................',
		'.........uuuuu.........',
		'.......uuuuuuuuu.......',
		'......uuuuuuuuuuu......',
		'.....uuuuuuuuuuuuu.....',
		'.....GGGGGGGGGGGGG.....',
		'.C.C.GVmwwwwwwwmVG.....',
		'CRCRCGVmWIWWWIWmVG.....',
		'RRRRRGVmWWWWWWWmVG.....',
		'.RRR.GVmWWWIWWWmVG.....',
		'.SS..GVmWWWWWWWmVG.....',
		'.SV..GVmWIWWWIWmVG.....',
		'..VVGVVmWWWWWWWmVVG....',
		'..VVVVVGCCCCCCCGVVVG...',
		'..GVVVVGCCICCCCGVVVVG..',
		'..GVVVVGCIIICCCGVVVVG..',
		'..GVVVVGCICICCCGVVVVG..',
		'..GVVVVGCCCCCCCGVVVVG..',
		'..GVVVVGCCCICCCGVVVVS..',
		'.GVVVVVGCCIIICCGVVVVVG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCICICICGVVVVVG.',
		'.GVVVVVGCCCICCCGVVVVVG.',
		'GVVVVVVGCCIIICCGVVVVVVG',
		'GVVVVVVVGCCCCCGVVVVVVVG',
		'GGGGGGGGGGGGGGGGGGGGGGG',
		'S.......SS...SS.......S',
		'.SssssssSS...SSssssssS.',
		'..SSSSSSSS...SSSSSSSS..',
		'..S....SS.....SS....S..',
	],
	[
		'........C.........C....',
		'...C....R.........R....',
		'...R.........C.........',
		'......C......R.........',
		'......R..uuuuu..C......',
		'.......uuuuuuuuuR......',
		'......uuuuuuuuuuu......',
		'.....uuuuuuuuuuuuu.....',
		'.....GGGGGGGGGGGGG.....',
		'.....GVmwwwwwwwmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWIWWWIWmVG.....',
		'SS..GVVmWWWWWWWmVVG..SS',
		'SUUUVVVGCCCCCCCGVVVUUUS',
		'.VVVVVVGCCICCCCGVVVVVV.',
		'..GVVVVGCIIICCCGVVVVG..',
		'..GVVVVGCICICCCGVVVVG..',
		'..GVVVVGCCCCCCCGVVVVG..',
		'..GVVVVGCCCICCCGVVVVG..',
		'.GVVVVVGCCIIICCGVVVVVG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCICICICGVVVVVG.',
		'.GVVVVVGCCCICCCGVVVVVG.',
		'GVVVVVVGCCIIICCGVVVVVVG',
		'GVVVVVVVGCCCCCGVVVVVVVG',
		'GGGGGGGGGGGGGGGGGGGGGGG',
		'S.......SS...SS.......S',
		'.SssssssSS...SSssssssS.',
		'..SSSSSSSS...SSSSSSSS..',
	],
	[
		'.......................',
		'.......................',
		'.......................',
		'.......................',
		'.........uuuuu.........',
		'.......uuuuuuuuu.......',
		'......uuuuuuuuuuu...C..',
		'.....uuuuuuuuuuuuu..R..',
		'.C...GGGGGGGGGGGGG.....',
		'.R...GVmwwwwwwwmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWWWWWWWmVG.....',
		'.....GVmWWWRWWWmVG.C...',
		'...C.GVmWWWWWWWmVG.R...',
		'...R.GVmWWWWWWWmVG.....',
		'....GVVmWWWWWWWmVVG....',
		'...GVVVGCCCCCCCGVVVG...',
		'..GVVVVGCCICCCCGVVVVG..',
		'..GVVVVGCIIICCCGVVVVG..',
		'..GVVVVGCICICCCGVVVVG..',
		'..GVVVVGCCCCCCCGVVVVG..',
		'..GVVVVGCCCICCCGVVVVG..',
		'.GVVVVVVCCIIICCVVVVVVG.',
		'.GVVVVVGSSIIISSGVVVVVG.',
		'.GVVVVVGCIIIIICGVVVVVG.',
		'.GVVVVVGCICICICGVVVVVG.',
		'.GVVVVVGCCCICCCGVVVVVG.',
		'GVVVVVVGCCIIICCGVVVVVVG',
		'GVVVVVVVGCCCCCGVVVVVVVG',
		'GGGGGGGGGGGGGGGGGGGGGGG',
		'S.......SS...SS.......S',
		'.SssssssSS...SSssssssS.',
		'..SSSSSSSS...SSSSSSSS..',
	],
]

/**
 * Stood still (`gameMaster` in `runners/rest.ts` times them): stood; a
 * breath out, her hood and the die down a row onto her shoulders; her
 * blink, the die's pips rolled over to a three; a tap of her shoe's point;
 * and her own, a glove out of the cloak with a card in it, its red back to
 * you, then turned over: the ace of spades.
 */
const REST = [
	[
		'.........uuuu..........',
		'.......uuuuuuuv........',
		'......uuuuuuuuVv.......',
		'.....GuuuuuuuuVVv......',
		'.....GGGGGGGGGGVVv.....',
		'.....GwwwwwwwwwmVVv....',
		'......wIWIWWWIWmVVv....',
		'......wwWWWWWWWmVVv....',
		'......wIWWWIWWWmVVVv...',
		'......wwWWWWWWWmVVVv...',
		'.......IWIWWWIWmVVVv...',
		'........WWWWWWWmVVVv...',
		'.......GCCCCCCcvUUUUv..',
		'.......GCCICCCcvVVVVVv.',
		'......GVCIIICCcvVVVVVv.',
		'......GVCICICCcvVVVVVv.',
		'......GVCCCCCCcvVVVVVv.',
		'.....GVVCCCICCcvVVVVVv.',
		'.....GVVCCIIICcvVVVVVv.',
		'.....GVVCIIIIIcvVVVVVVv',
		'....GVVVCIIIIIcvVVVVVVv',
		'....GVVVCICICIcvVVVVVVv',
		'....GVVVCCCICCcvVVVVVVv',
		'...GVVVVCCIIICcvVVVVVVv',
		'..GVVVVVVVVCCcvvVVVVVvv',
		'..GGGGGGGGGGGGGGGGGGGGg',
		'S.......SSS..S...SSS...',
		'.SssssssSSS...SsssSSS..',
		'..SSSSSSSSS....SSSSSSS.',
	],
	[
		'.......................',
		'.........uuuu..........',
		'.......uuuuuuuv........',
		'......uuuuuuuuVv.......',
		'.....GuuuuuuuuVVv......',
		'.....GGGGGGGGGGVVv.....',
		'.....GwwwwwwwwwmVVv....',
		'......wIWIWWWIWmVVv....',
		'......wwWWWWWWWmVVv....',
		'......wIWWWIWWWmVVVv...',
		'......wwWWWWWWWmVVVv...',
		'.......IWIWWWIWmVVVv...',
		'.......GCCCCCCcvUUUUv..',
		'.......GCCICCCcvVVVVVv.',
		'......GVCIIICCcvVVVVVv.',
		'......GVCICICCcvVVVVVv.',
		'......GVCCCCCCcvVVVVVv.',
		'.....GVVCCCICCcvVVVVVv.',
		'.....GVVCCIIICcvVVVVVv.',
		'.....GVVCIIIIIcvVVVVVVv',
		'....GVVVCIIIIIcvVVVVVVv',
		'....GVVVCICICIcvVVVVVVv',
		'....GVVVCCCICCcvVVVVVVv',
		'...GVVVVCCIIICcvVVVVVVv',
		'..GVVVVVVVVCCcvvVVVVVvv',
		'..GGGGGGGGGGGGGGGGGGGGg',
		'S.......SSS..S...SSS...',
		'.SssssssSSS...SsssSSS..',
		'..SSSSSSSSS....SSSSSSS.',
	],
	[
		'.........uuuu..........',
		'.......uuuuuuuv........',
		'......uuuuuuuuVv.......',
		'.....GuuuuuuuuVVv......',
		'.....GGGGGGGGGGVVv.....',
		'.....GwwwwwwwwwmVVv....',
		'......wIWIWWWWWmVVv....',
		'......wwWWWWWWWmVVv....',
		'......wIWWWIWWWmVVVv...',
		'......wwWWWWWWWmVVVv...',
		'.......IWWWWWIWmVVVv...',
		'........WWWWWWWmVVVv...',
		'.......GCCCCCCcvUUUUv..',
		'.......GCCICCCcvVVVVVv.',
		'......GVCIIICCcvVVVVVv.',
		'......GVCICICCcvVVVVVv.',
		'......GVCCCCCCcvVVVVVv.',
		'.....GVVCCCICCcvVVVVVv.',
		'.....GVVCCIIICcvVVVVVv.',
		'.....GVVCIIIIIcvVVVVVVv',
		'....GVVVCIIIIIcvVVVVVVv',
		'....GVVVCICICIcvVVVVVVv',
		'....GVVVCCCICCcvVVVVVVv',
		'...GVVVVCCIIICcvVVVVVVv',
		'..GVVVVVVVVCCcvvVVVVVvv',
		'..GGGGGGGGGGGGGGGGGGGGg',
		'S.......SSS..S...SSS...',
		'.SssssssSSS...SsssSSS..',
		'..SSSSSSSSS....SSSSSSS.',
	],
	[
		'.........uuuu..........',
		'.......uuuuuuuv........',
		'......uuuuuuuuVv.......',
		'.....GuuuuuuuuVVv......',
		'.....GGGGGGGGGGVVv.....',
		'.....GwwwwwwwwwmVVv....',
		'......wIWIWWWIWmVVv....',
		'......wwWWWWWWWmVVv....',
		'......wIWWWIWWWmVVVv...',
		'......wwWWWWWWWmVVVv...',
		'.......IWIWWWIWmVVVv...',
		'........WWWWWWWmVVVv...',
		'.......GCCCCCCcvUUUUv..',
		'.......GCCICCCcvVVVVVv.',
		'......GVCIIICCcvVVVVVv.',
		'......GVCICICCcvVVVVVv.',
		'......GVCCCCCCcvVVVVVv.',
		'.....GVVCCCICCcvVVVVVv.',
		'.....GVVCCIIICcvVVVVVv.',
		'.....GVVCIIIIIcvVVVVVVv',
		'....GVVVCIIIIIcvVVVVVVv',
		'....GVVVCICICIcvVVVVVVv',
		'....GVVVCCCICCcvVVVVVVv',
		'...GVVVVCCIIICcvVVVVVVv',
		'..GVVVVVVVVCCcvvVVVVVvv',
		'..GGGGGGGGGGGGGGGGGGGGg',
		'SS......SSS..S...SSS...',
		'.SssssssSSS...SsssSSS..',
		'..SSSSSSSSS....SSSSSSS.',
	],
	[
		'.........uuuu..........',
		'.......uuuuuuuv........',
		'......uuuuuuuuVv.......',
		'.....GuuuuuuuuVVv......',
		'.....GGGGGGGGGGVVv.....',
		'.....GwwwwwwwwwmVVv....',
		'......wIWIWWWIWmVVv....',
		'......wwWWWWWWWmVVv....',
		'......wIWWWIWWWmVVVv...',
		'......wwWWWWWWWmVVVv...',
		'.......IWIWWWIWmVVVv...',
		'........WWWWWWWmVVVv...',
		'.......GCCCCCCcvUUUUv..',
		'.CC....GCCICCCcvVVVVVv.',
		'.RR...GVCIIICCcvVVVVVv.',
		'..SS..GVCICICCcvVVVVVv.',
		'....VVVVCCCCCCcvVVVVVv.',
		'.....GVVCCCICCcvVVVVVv.',
		'.....GVVCCIIICcvVVVVVv.',
		'.....GVVCIIIIIcvVVVVVVv',
		'....GVVVCIIIIIcvVVVVVVv',
		'....GVVVCICICIcvVVVVVVv',
		'....GVVVCCCICCcvVVVVVVv',
		'...GVVVVCCIIICcvVVVVVVv',
		'..GVVVVVVVVCCcvvVVVVVvv',
		'..GGGGGGGGGGGGGGGGGGGGg',
		'S.......SSS..S...SSS...',
		'.SssssssSSS...SsssSSS..',
		'..SSSSSSSSS....SSSSSSS.',
	],
	[
		'.........uuuu..........',
		'.......uuuuuuuv........',
		'......uuuuuuuuVv.......',
		'.....GuuuuuuuuVVv......',
		'.....GGGGGGGGGGVVv.....',
		'.....GwwwwwwwwwmVVv....',
		'......wIWIWWWIWmVVv....',
		'......wwWWWWWWWmVVv....',
		'......wIWWWIWWWmVVVv...',
		'......wwWWWWWWWmVVVv...',
		'.......IWIWWWIWmVVVv...',
		'........WWWWWWWmVVVv...',
		'.CC....GCCCCCCcvUUUUv..',
		'.CI....GCCICCCcvVVVVVv.',
		'.CC...GVCIIICCcvVVVVVv.',
		'..SS..GVCICICCcvVVVVVv.',
		'....VVVVCCCCCCcvVVVVVv.',
		'.....GVVCCCICCcvVVVVVv.',
		'.....GVVCCIIICcvVVVVVv.',
		'.....GVVCIIIIIcvVVVVVVv',
		'....GVVVCIIIIIcvVVVVVVv',
		'....GVVVCICICIcvVVVVVVv',
		'....GVVVCCCICCcvVVVVVVv',
		'...GVVVVCCIIICcvVVVVVVv',
		'..GVVVVVVVVCCcvvVVVVVvv',
		'..GGGGGGGGGGGGGGGGGGGGg',
		'S.......SSS..S...SSS...',
		'.SssssssSSS...SsssSSS..',
		'..SSSSSSSSS....SSSSSSS.',
	],
]

/**
 * Swimming: her head up at the front, as everyone's is, the cloak along her
 * back, the card along her underside, the spade on it pointing on ahead,
 * her shoes out behind, kicking. Two frames, her near arm reaching on over
 * her head, then pulled down under her. As tall as her run's wide, and as
 * long as she's tall and `SWIM_AHEAD` more.
 */
const SWIM = [
	[
		'...................................',
		'...................................',
		'.sSU...............................',
		'.SSVUU.............................',
		'....VVUU...........................',
		'....uuVVUU.........................',
		'..uuuuuuVVUU.......................',
		'.uuuuuuuuVVVUU.....................',
		'GuuuuuuuuVVvVVU....................',
		'GGGGGGGGGGVVvvVUUUUUUUUUUUUUUv.....',
		'GwwwwwwwwwmVvVVVVVVVVVVVVVVVVVVv...',
		'.wIWIWWWIWmVvVVVVVVVVVVVVVVVVVVVMG.',
		'.wwWWWWWWWmVGCCCCCCIIICCCVVVVVVVMG.',
		'.wIWWWIWWWmVGCCCCCIIICCICVVVVVSSSs.',
		'.wwWWWWWWWmVGCCCCIIIIIIICVVVVVSssSS',
		'..IWIWWWIWmVGCCCCCIIICCIcGGGGGG....',
		'...WWWWWWWmVGccccccIIIcc...........',
		'...................................',
		'...................................',
		'...................................',
		'...................................',
		'...................................',
		'...................................',
	],
	[
		'...................................',
		'...................................',
		'...................................',
		'...................................',
		'...................................',
		'....uuuu...........................',
		'..uuuuuuuv.........................',
		'.uuuuuuuuVv........................',
		'GuuuuuuuuVVv.......................',
		'GGGGGGGGGGVVvvUUUUUUUUUUUUUUUv.....',
		'GwwwwwwwwwmVvVVVVVVVVVVVVVVVVVVv...',
		'.wIWIWWWIWmVvVVVVVVVVVVVVVVVVVVMMG.',
		'.wwWWWWWWWmVGCCCCCCIIICCCVVVVVSSSs.',
		'.wIWWWIWWWmVGCCCCCIIICCICVVVVVVMG..',
		'.wwWWWWWWWmVGCCCCIIIIIIICVVVVVMG...',
		'..IWIWWWIWmVGCCCCCIIICCIcGGGGGSssSS',
		'...WWWWWWWmVGcccVvcIIIcc...........',
		'..............Vvv..................',
		'.............Vv....................',
		'...........Vvv.....................',
		'........SSVv.......................',
		'........SS.........................',
		'...................................',
	],
]

const POSES: Record<string, string[][]> = {
	stand: [STAND],
	run: RUN,
	sit: [SIT],
	ski: [SKI],
	'ski-tuck': [SKI_TUCK],
	snowboard: [SNOWBOARD],
	face: [FACE],
	dive: [DIVE],
	dance: DANCE,
	rest: REST,
	swim: SWIM,
}

function write(name: string, frames: string[][]) {
	const width = frames[0][0].length
	const height = frames[0].length
	for (const [n, frame] of frames.entries()) {
		if (frame.length !== height)
			throw new Error(`${name} ${n}: ${frame.length} rows, not ${height}`)
		for (const [y, row] of frame.entries())
			if (row.length !== width)
				throw new Error(
					`${name} ${n}, row ${y}: ${row.length} wide, not ${width}`,
				)
	}
	const png = new PNG({ width: width * frames.length, height })
	frames.forEach((frame, n) => {
		frame.forEach((row, y) => {
			for (let x = 0; x < width; x++) {
				const letter = row[x]
				if (letter === '.') continue
				const colour = PALETTE[letter]
				if (!colour) throw new Error(`${name} ${n}: no colour for "${letter}"`)
				const i = (y * png.width + n * width + x) * 4
				png.data[i] = Number.parseInt(colour.slice(1, 3), 16)
				png.data[i + 1] = Number.parseInt(colour.slice(3, 5), 16)
				png.data[i + 2] = Number.parseInt(colour.slice(5, 7), 16)
				png.data[i + 3] = 255
			}
		})
	})
	writeFileSync(path.join(out, `${name}.png`), PNG.sync.write(png))
	console.log(`${name}: ${frames.length} × ${width}×${height}`)
}

mkdirSync(out, { recursive: true })
for (const [name, frames] of Object.entries(POSES)) write(name, frames)
