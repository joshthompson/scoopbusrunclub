import { slopes } from './src/courses/slopes.ts'
import { START_X } from './src/game/constants.ts'
const sc: any[] = (slopes as any).scenery
const fell = sc.filter((s) => s.x - START_X < 3900)
const deep = fell.filter((s) => (s.setBack ?? 0) >= 28 && s.setBack <= 58)
console.log('fell pieces', fell.length, 'deep', deep.length, deep.map((s) => Math.round(s.x - START_X)).join(' '))
