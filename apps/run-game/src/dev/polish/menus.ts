/**
 * Every menu and screen of the game that isn't a course or a minigame, for
 * the polish skill (`.claude/skills/polish`) and the /run/dev/polish page:
 * how to get to each in the real game, and what to screenshot there.
 *
 * A recipe's steps are run by `.claude/skills/polish/app.mts`, in Node, on a
 * fresh profile each time (nothing saved, nothing unlocked). They're
 * nothing but driver calls, so this file imports nothing and the page can
 * read the list too.
 */

/** The real game in a headless tab, for a recipe to drive. */
export interface Driver {
	/** Loads `/run/<where>` (`''` for the title, `'?pad=ABCD'` for a phone). */
	goto(where: string): Promise<void>
	/** Clicks the first button or link whose text is, or starts with, `label`. */
	click(label: string | RegExp): Promise<void>
	/** Touches what `click` would click, for `holdMs` (with touch on: `size(…, true)`). */
	touch(label: string | RegExp, holdMs?: number): Promise<void>
	/** Types `text` into whatever has focus (click a field first). */
	type(text: string): Promise<void>
	/** Presses and lets go of `key` (`'Enter'`, `'ArrowUp'`, `'w'`…). */
	key(key: string, holdMs?: number): Promise<void>
	hold(key: string): Promise<void>
	release(key: string): Promise<void>
	wait(ms: number): Promise<void>
	/** Waits till the page's text includes `text`, or throws with what it does say. */
	waitFor(text: string | RegExp, timeoutMs?: number): Promise<void>
	/** Evaluates `js` in the page (an expression, or a body with `return`). */
	run<T = unknown>(js: string): Promise<T>
	/** The page's visible text. */
	text(): Promise<string>
	/** The labels of everything on screen that can be clicked. */
	buttons(): Promise<string[]>
	/** Screenshots the tab as `<name>.png`. */
	shot(name: string, caption: string): Promise<void>
	/** The viewport: `mobile` turns touch on too (a phone, a tablet). */
	size(width: number, height: number, mobile?: boolean): Promise<void>
	/** Another tab, with its own localStorage, at `/run/<where>`. */
	tab(
		where: string,
		view?: { width: number; height: number; mobile: boolean },
	): Promise<Driver>
	/** Uncaught errors in the page so far. */
	errors: string[]
}

export interface Menu {
	id: string
	name: string
	/** Where it's drawn, relative to apps/run-game: where its fixes go. */
	files: string[]
	steps(d: Driver): Promise<void>
}

/** A phone held upright, for the pad. */
export const PHONE = { width: 390, height: 844, mobile: true }

/** Every course and runner unlocked, as `window.unlockAll()` does. */
const unlockAll = (d: Driver) => d.run('window.unlockAll()')

/** From the title, Single Player with the first runner, to the course select. */
async function toCourses(d: Driver) {
	await d.click('Single Player')
	await d.key('Enter')
	await d.wait(800)
}

/** On a course's start screen: into its countdown, and running, held right. */
async function startRunning(d: Driver) {
	await d.key('Enter')
	await d.wait(1000)
	await d.hold('ArrowRight')
}

/** Running: everyone put just short of the finish, and over it, to the summary. */
async function finish(d: Driver) {
	await d.run('window.toFinish()')
	await d.hold('ArrowRight')
	await d.waitFor(/Run again|Next:/, 30000)
	await d.release('ArrowRight')
	await d.wait(1500)
}

/** Running about a minigame for `ms`, now one way, now the other, jumping. */
async function runAbout(d: Driver, ms: number) {
	for (let t = 0; t < ms; t += 1500) {
		const way = (t / 1500) % 2 ? 'ArrowLeft' : 'ArrowRight'
		await d.hold(way)
		await d.key('ArrowUp', 300)
		await d.wait(1100)
		await d.release(way)
	}
}

/** Multi Player, a Room made, and its code. */
async function makeRoom(d: Driver) {
	await d.click('Multi Player')
	await d.click('Create Game')
	await d.wait(2500)
	const code = (await d.text()).match(/Room\s+([A-Z]{4})/)?.[1]
	if (!code) throw new Error('No Room code on screen')
	return code
}

/** A phone joined to Room `code`, named and running as Keith, in its lobby. */
async function joinPhone(d: Driver, code: string, shots = false) {
	const phone = await d.tab(`?pad=${code}`, PHONE)
	await phone.wait(1500)
	if (shots) await phone.shot('pad-name', 'The phone, just joined: its name')
	await phone.click('Your name')
	await phone.type('Tess')
	await phone.click('Next')
	await phone.wait(1500)
	if (shots) await phone.shot('pad-runner', 'The phone: picking a runner')
	await phone.click('Keith')
	await phone.wait(1500)
	return phone
}

export const MENUS: Menu[] = [
	{
		id: 'title',
		name: 'Title screen',
		files: [
			'src/screens/TitleScreen.tsx',
			'src/ui/Menu.tsx',
			'src/ui/MenuBackdrop.tsx',
		],
		async steps(d) {
			await d.shot('title', 'The title screen, as it first loads')
			await d.key('ArrowDown')
			await d.key('ArrowDown')
			await d.shot('title-moved', 'Two down the menu, with the keyboard')
			await d.wait(4000)
			await d.shot('title-later', 'Four seconds on: the backdrop moving')
			await d.size(844, 390, true)
			await d.wait(800)
			await d.shot('title-phone', 'On a phone held sideways')
		},
	},
	{
		id: 'runner-select',
		name: 'Runner select',
		files: [
			'src/screens/CharacterSelect.tsx',
			'src/ui/RunnerStage.tsx',
			'src/ui/RunStrip.tsx',
		],
		async steps(d) {
			await d.click('Single Player')
			await d.shot('select-new', 'First time: nothing unlocked yet')
			await d.key('ArrowRight')
			await d.key('ArrowDown')
			await d.shot('select-moved', 'Moved about the grid with the arrows')
			for (let i = 0; i < 4; i++) await d.key('ArrowDown')
			await d.shot('select-locked', 'Down among the locked runners')
			await d.run('window.unlockAll()')
			await d.wait(800)
			await d.shot('select-unlocked', 'Everyone unlocked')
			await d.key('e')
			await d.wait(600)
			await d.shot('select-e', 'E pressed: change your run')
			await d.key('Escape')
			await d.size(844, 390, true)
			await d.wait(800)
			await d.shot('select-phone', 'On a phone held sideways')
		},
	},
	{
		id: 'runner-editor',
		name: 'Runner editor',
		files: ['src/screens/RunnerEditor.tsx', 'src/screens/IdentityEditor.tsx'],
		async steps(d) {
			await d.click('Single Player')
			await d.click('+ New')
			await d.wait(800)
			await d.shot('editor-new', 'A new custom runner, as it opens')
			for (const label of await d.buttons()) console.log(`  button: ${label}`)
			await d.key('ArrowDown')
			await d.key('ArrowRight')
			await d.key('ArrowRight')
			await d.shot(
				'editor-changed',
				'A couple of things changed with the keyboard',
			)
			await d.size(844, 390, true)
			await d.wait(800)
			await d.shot('editor-phone', 'On a phone held sideways')
		},
	},
	{
		id: 'course-select',
		name: 'Course select',
		files: [
			'src/screens/CourseSelect.tsx',
			'src/ui/CoursePreview.tsx',
			'src/ui/MinigamePreview.tsx',
		],
		async steps(d) {
			await toCourses(d)
			await d.shot('courses-new', 'First time: only the first course open')
			await d.key('ArrowDown')
			await d.wait(800)
			await d.shot('courses-locked', 'A locked course picked')
			await d.key('Escape')
			await d.run('window.unlockAll()')
			await d.key('Enter')
			await d.wait(800)
			await d.shot('courses-endless', 'Everything open: Endless picked')
			for (let i = 0; i < 7; i++) await d.key('ArrowDown')
			await d.wait(1200)
			await d.shot('courses-middle', 'Seven down: a course picked, its preview')
			for (let i = 0; i < 16; i++) await d.key('ArrowDown')
			await d.wait(1200)
			await d.shot('courses-minigame', 'Down among the minigames')
			await d.size(844, 390, true)
			await d.wait(800)
			await d.shot('courses-phone', 'On a phone held sideways')
		},
	},
	{
		id: 'race-screens',
		name: 'Race screens (start, HUD, pause, summary)',
		files: [
			'src/screens/Game.tsx',
			'src/ui/RaceStart.tsx',
			'src/screens/PauseMenu.tsx',
			'src/screens/Summary.tsx',
		],
		async steps(d) {
			await toCourses(d)
			await d.click('Haga')
			await d.wait(1200)
			await d.shot('start', 'A course’s start screen (Haga, practice)')
			await d.key('Enter')
			await d.wait(700)
			await d.shot('countdown', 'The countdown')
			await d.hold('ArrowRight')
			await d.wait(5000)
			await d.shot('hud', 'Running: the HUD')
			await d.key('Escape')
			await d.wait(600)
			await d.shot('pause', 'Paused')
			await d.key('ArrowDown')
			await d.key('ArrowDown')
			await d.shot('pause-moved', 'Paused, two down the menu')
			await d.key('Escape')
			await finish(d)
			await d.shot('finished', 'Finished: the summary')
			await d.click('Run again')
			await d.wait(1500)
			await d.shot('again', 'Run again: straight into it')
			await d.waitFor(/Run again/, 120000)
			await d.wait(1500)
			await d.shot('scooped', 'Stood still till scooped: the summary')
			await d.size(844, 390, true)
			await d.goto('')
			await toCourses(d)
			await d.click('Haga')
			await d.wait(1200)
			await d.shot('start-phone', 'The start screen on a phone held sideways')
			await d.touch(/start|Start|Tap/, 100).catch(() => d.key('Enter'))
			await d.wait(5000)
			await d.shot('hud-phone', 'Running on a phone: the touch buttons')
		},
	},
	{
		id: 'endless',
		name: 'Endless run',
		files: ['src/screens/Game.tsx', 'src/screens/Summary.tsx', 'src/App.tsx'],
		async steps(d) {
			await toCourses(d)
			await d.click('Endless')
			await d.wait(1200)
			await d.shot('endless-start', 'Endless: the start screen')
			await startRunning(d)
			await d.wait(4000)
			await d.shot('endless-hud', 'Endless: running, the HUD')
			await d.run('window.toFinish()')
			await d.wait(4000)
			await d.shot('endless-passing', 'Over the first finish: on to the next')
			await d.wait(3000)
			await d.shot('endless-next', 'The next course, under way')
			await d.release('ArrowRight')
			await d.waitFor(/Run again|Menu/, 120000)
			await d.wait(1500)
			await d.shot(
				'endless-over',
				'Scooped on the second course: the run’s summary',
			)
		},
	},
	{
		id: 'unlock-reveal',
		name: 'Unlock reveal',
		files: ['src/screens/UnlockReveal.tsx', 'src/screens/Game.tsx'],
		async steps(d) {
			// Only Deri: finishing Haga as Deri unlocks someone else.
			await d.run(
				"(await import('/run/src/saved/unlocked.ts')).unlockRunner('bonus:deri')",
			)
			await d.click('Single Player')
			// Clicking a runner picks them, straight to the course select.
			await d.click('Deri')
			await d.wait(800)
			await d.click('Haga')
			await d.wait(1000)
			await startRunning(d)
			await d.wait(3000)
			await d.run('window.toFinish()')
			await d.waitFor(/unlocked/i, 30000)
			await d.wait(1000)
			await d.shot('reveal', 'A new runner unlocked, at the finish')
		},
	},
	{
		id: 'minigame-solo',
		name: 'Minigame on your own (start and result cards)',
		files: ['src/screens/SoloMinigame.tsx', 'src/multiplayer/Round.tsx'],
		async steps(d) {
			await unlockAll(d)
			await toCourses(d)
			await d.click('Fruit Kebab')
			await d.wait(1500)
			await d.shot('solo-start', 'A minigame’s start, on your own')
			await d.key('Enter')
			await d.wait(1000)
			await d.shot('solo-countdown', 'Its countdown')
			await runAbout(d, 6000)
			await d.shot('solo-playing', 'Playing: the HUD')
			await d.waitFor(/Again|again/, 90000)
			await d.wait(1500)
			await d.shot('solo-result', 'Over: the result card')
		},
	},
	{
		id: 'multi-player',
		name: 'Multi Player menu and joining from a computer',
		files: ['src/screens/MultiPlayerScreen.tsx', 'src/multiplayer/Joined.tsx'],
		async steps(d) {
			await d.click('Multi Player')
			await d.shot('multi', 'The Multi Player menu')
			await d.click('Join Game')
			await d.wait(1500)
			await d.shot('join', 'Join Game, on a computer')
			await d.type('ABCD')
			await d.wait(500)
			await d.shot('join-typed', 'A code typed in')
		},
	},
	{
		id: 'lobby',
		name: 'Multi Player lobby',
		files: [
			'src/multiplayer/Lobby.tsx',
			'src/multiplayer/Party.tsx',
			'src/multiplayer/QrCode.tsx',
			'src/multiplayer/NameTag.tsx',
		],
		async steps(d) {
			const code = await makeRoom(d)
			await d.shot('lobby-empty', 'A new Room, nobody in it yet')
			await d.key('w')
			await d.wait(1000)
			await d.shot('lobby-local', 'Someone joined on the keyboard (W)')
			await d.key('ArrowUp')
			await d.wait(1000)
			await d.shot('lobby-two', 'And someone else, on the arrows')
			await d.key('r')
			await d.key('m')
			await d.key('g')
			await d.wait(600)
			await d.shot('lobby-modes', 'R, M and G pressed: the modes changed')
			const phone = await joinPhone(d, code)
			await phone.wait(1000)
			await d.wait(1000)
			await d.shot('lobby-phone', 'A phone joined too')
		},
	},
	{
		id: 'pad',
		name: 'Phone pad',
		files: [
			'src/multiplayer/Pad.tsx',
			'src/multiplayer/PadRunnerEditor.tsx',
			'src/multiplayer/reactions.tsx',
			'src/ui/ArrowPad.tsx',
		],
		async steps(d) {
			const code = await makeRoom(d)
			const phone = await joinPhone(d, code, true)
			await phone.shot('pad-lobby', 'The phone in the lobby: it starts it')
			await phone.click('Make your own').catch(async () => {
				await phone.click('Change runner')
				await phone.click('Make your own')
			})
			await phone.wait(1000)
			await phone.shot('pad-editor', 'Making your own runner, on the phone')
			await phone.goto(`?pad=${code}`)
			await phone.wait(2500)
			await phone.shot('pad-back', 'Back in, after a reload')
			await phone.click('parkrun').catch(() => {})
			await phone.click('Start the race')
			await phone.wait(1500)
			await phone.shot('pad-starting', 'Starting: get ready')
			await phone.wait(2500)
			await phone.touch('→', 200)
			const running = phone.touch('→', 7000)
			await phone.wait(3000)
			await phone.shot('pad-running', 'The race under way: the arrow pad')
			await running
			await d.run('window.toFinish()')
			await phone.touch('→', 6000)
			await d.waitFor('Standings', 60000)
			await phone.wait(800)
			await phone.shot(
				'pad-results',
				'After the round: how it went, and reactions',
			)
			await phone.click('Cheer').catch(() => {})
			await d.wait(500)
			await d.shot(
				'host-reaction',
				'The big screen with a reaction from the phone',
			)
		},
	},
	{
		id: 'round',
		name: 'Multi Player rounds and results',
		files: [
			'src/multiplayer/Round.tsx',
			'src/multiplayer/Results.tsx',
			'src/multiplayer/MinigameBoard.tsx',
			'src/multiplayer/CoursePick.tsx',
		],
		async steps(d) {
			await makeRoom(d)
			await d.key('w')
			await d.wait(800)
			await d.key('w')
			await d.wait(2500)
			await d.shot('round-starting', 'Starting a race Round, from the lobby')
			await d.waitFor('press any key')
			await d.key('d', 200)
			await d.hold('d')
			await d.wait(5000)
			await d.shot('round-running', 'Under way: the Round’s HUD')
			await d.run('window.toFinish()')
			await d.waitFor('Standings', 60000)
			await d.release('d')
			await d.wait(500)
			await d.shot('round-results', 'The Standings after a Round')
			await d.key('Escape').catch(() => {})
			await d.click('Back to the lobby').catch(() => {})
			await d.wait(1500)
			await d.key('r')
			await d.wait(500)
			await d.shot(
				'round-lobby-minigames',
				'Back in the lobby, minigames picked',
			)
			await d.key('w')
			await d.waitFor('press any key')
			await d.wait(500)
			await d.shot('round-minigame', 'A minigame Round, about to start')
			await d.key('d', 200)
			await d.wait(7000)
			await d.shot(
				'round-minigame-running',
				'A minigame Round under way: its clock, and its board with the Round',
			)
			await d.key('Escape')
			await d.wait(600)
			await d.shot(
				'round-minigame-paused',
				'Paused in a minigame Round: how to join still showing',
			)
			await d.key('Escape')
			await d.waitFor('Standings', 150000)
			await d.wait(800)
			await d.shot(
				'round-minigame-results',
				'After a minigame Round: the Standings, and its leaderboard beside them',
			)
		},
	},
	{
		id: 'podium',
		name: 'Podium',
		files: [
			'src/multiplayer/Podium.tsx',
			'src/multiplayer/PodiumPlay.tsx',
			'src/multiplayer/PodiumScene.tsx',
		],
		async steps(d) {
			await d.run('window.testPodium(4)')
			await d.wait(3000)
			await d.shot('podium', 'The Podium, four Players')
			await d.wait(6000)
			await d.shot('podium-later', 'Six seconds on')
			await d.hold('ArrowRight')
			await d.key('ArrowUp', 300)
			await d.wait(1000)
			await d.release('ArrowRight')
			await d.shot('podium-play', 'Running about the Podium')
		},
	},
	{
		id: 'high-scores',
		name: 'High scores',
		files: ['src/screens/HighScoresScreen.tsx'],
		async steps(d) {
			await d.click('High Scores')
			await d.wait(1500)
			await d.shot('scores', 'High scores, as it opens')
			await d.key('ArrowRight')
			await d.wait(1500)
			await d.shot('scores-next', 'The next table along')
		},
	},
	{
		id: 'collectables',
		name: 'Collectables',
		files: ['src/screens/CollectablesScreen.tsx'],
		async steps(d) {
			await d.click('Collectables')
			await d.wait(1000)
			await d.shot('collectables', 'Collectables, none found yet')
			await d.key('ArrowDown')
			await d.key('ArrowRight')
			await d.wait(500)
			await d.shot('collectables-moved', 'Moved about it')
		},
	},
	{
		id: 'instructions',
		name: 'Instructions',
		files: ['src/screens/InstructionsScreen.tsx'],
		async steps(d) {
			await d.click('Instructions')
			await d.wait(1000)
			await d.shot('instructions', 'Instructions')
			await d.size(844, 390, true)
			await d.wait(800)
			await d.shot('instructions-phone', 'On a phone held sideways')
		},
	},
	{
		id: 'options',
		name: 'Options',
		files: ['src/screens/OptionsScreen.tsx'],
		async steps(d) {
			await d.click('Options')
			await d.wait(800)
			await d.shot('options', 'Options')
			await d.click('Sound effects')
			await d.wait(300)
			await d.shot('options-effects-off', 'Sound effects switched off')
			await d.click('Menu music')
			await d.wait(800)
			await d.shot('options-menu-music', 'Picking the menu music')
			await d.key('ArrowDown')
			await d.key('ArrowDown')
			await d.wait(300)
			await d.shot('options-menu-music-moved', 'Two down the tunes')
			await d.key('Escape')
			await d.wait(500)
			await d.shot('options-after-music', 'Back from the tunes with Escape')
			await d.click('High score name')
			await d.wait(800)
			await d.shot('options-name', 'High score name editor')
			// The longest name there can be, in the widest letters.
			await d.type('WWWWWWWWWWWWWWWW')
			await d.wait(200)
			await d.click('Save')
			await d.wait(600)
			await d.shot('options-long-name', 'A sixteen-letter name set')
			await d.click('Clear local data')
			await d.wait(500)
			await d.shot('options-clear-confirm', 'Asked to confirm clearing')
			await d.click('Yes, clear it all')
			await d.wait(500)
			await d.shot('options-cleared', 'After clearing')
			await d.size(844, 390, true)
			await d.wait(800)
			await d.shot('options-phone', 'On a phone held sideways')
			await d.click('Menu music')
			await d.wait(800)
			await d.shot(
				'options-menu-music-phone',
				'Picking the menu music, on a phone',
			)
			await d.key('Escape')
			await d.wait(500)
			await d.click('High score name')
			await d.wait(800)
			await d.shot('options-name-phone', 'High score name editor, on a phone')
			await d.key('Escape')
			await d.wait(500)
			await d.click('Clear local data')
			await d.wait(500)
			await d.shot('options-clear-phone', 'Confirm, on a phone')
		},
	},
	{
		id: 'credits',
		name: 'Credits',
		files: ['src/screens/CreditsScreen.tsx', 'src/ui/CoffeeLink.tsx'],
		async steps(d) {
			await d.click('Credits')
			await d.wait(1000)
			await d.shot('credits', 'Credits')
			await d.wait(5000)
			await d.shot('credits-later', 'Five seconds on')
		},
	},
]

/** A course, run for real on its own: its start screen, HUD, pause and summaries. */
const courseSteps = (id: string) => async (d: Driver) => {
	await unlockAll(d)
	const name = await d.run<string | undefined>(
		`(await import('/run/src/courses/index.ts')).COURSES.find((c) => c.id === ${JSON.stringify(id)})?.name`,
	)
	if (!name) throw new Error(`No course ${id}`)
	await toCourses(d)
	await d.click(name)
	await d.wait(1200)
	await d.shot('start', `${name}: its start screen`)
	await d.key('Enter')
	await d.wait(700)
	await d.shot('countdown', `${name}: the countdown`)
	await d.hold('ArrowRight')
	await d.wait(5000)
	await d.shot('running', `${name}: five seconds in, held right`)
	await d.key('Escape')
	await d.wait(600)
	await d.shot('paused', `${name}: paused`)
	await d.key('Escape')
	await finish(d)
	await d.shot('finished', `${name}: finished, the summary`)
	await d.click('Run again')
	await d.wait(1500)
	await d.waitFor(/Run again/, 120000)
	await d.wait(1500)
	await d.shot('scooped', `${name}: stood still till scooped`)
}

/** A minigame on your own against bots, through to its result card. */
const minigameSteps = (id: string) => async (d: Driver) => {
	await unlockAll(d)
	const name = await d.run<string | undefined>(
		`(await import('/run/src/minigames/index.ts')).MINIGAMES.find((m) => m.id === ${JSON.stringify(id)})?.name`,
	)
	if (!name) throw new Error(`No minigame ${id}`)
	await toCourses(d)
	await d.click(name)
	await d.wait(1500)
	await d.shot('start', `${name}: its start, on your own`)
	await d.key('Enter')
	await d.wait(1000)
	await d.shot('countdown', `${name}: the countdown`)
	await runAbout(d, 6000)
	await d.shot('early', `${name}: a few seconds in`)
	await runAbout(d, 15000)
	await d.shot('middle', `${name}: twenty seconds in`)
	await runAbout(d, 15000)
	await d.shot('late', `${name}: thirty-five seconds in`)
	await d.waitFor(/Again|again/, 90000)
	await d.wait(1500)
	await d.shot('result', `${name}: the result card`)
}

/** The recipe for `target`: a menu's id, `course:<id>` or `minigame:<id>`. */
export function recipeFor(target: string) {
	const [kind, id] = target.split(':')
	if (kind === 'course' && id) return courseSteps(id)
	if (kind === 'minigame' && id) return minigameSteps(id)
	return MENUS.find((menu) => menu.id === target)?.steps
}
