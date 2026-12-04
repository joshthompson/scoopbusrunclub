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
async function finish(d: Driver, settleMs = 1500) {
	await d.run('window.toFinish()')
	await d.hold('ArrowRight')
	await d.waitFor(/Run again|Next:/, 30000)
	await d.release('ArrowRight')
	await d.wait(settleMs)
	await pastReveal(d)
}

/**
 * A first medal (always, on a fresh profile) is revealed over the summary
 * with a Continue: past it, to the summary itself.
 */
async function pastReveal(d: Driver) {
	if (!/Continue/.test(await d.text())) return
	await d.key('Enter')
	await d.wait(1500)
}

/** Waits till the page no longer says `text` (an old card going), for at most `maxMs`. */
async function waitGone(d: Driver, text: RegExp, maxMs = 10000) {
	for (let t = 0; t < maxMs; t += 250) {
		if (!text.test(await d.text())) return
		await d.wait(250)
	}
}

/** From a summary, Run again, and stood still till the bus scoops: the scooped summary. */
async function scoopedAgain(d: Driver) {
	await d.click('Run again')
	// The finished summary is still up for a moment: wait for the new run first.
	await waitGone(d, /Run again/)
	await d.waitFor(/Run again/, 120000)
	await d.wait(1500)
}

/** Whether a minigame's result card (or a course's summary) is up. */
const isOver = async (d: Driver) => /Again|again/.test(await d.text())

/**
 * Running about a minigame for `ms`, now one way, now the other, jumping.
 * `jumpOnly` stays put and jumps every 1.5 s, for a game of timing (Jump Rope).
 */
async function runAbout(d: Driver, ms: number, jumpOnly = false) {
	for (let t = 0; t < ms; t += 1500) {
		if (jumpOnly) {
			await d.key('ArrowUp', 100)
			await d.wait(1400)
			continue
		}
		const way = (t / 1500) % 2 ? 'ArrowLeft' : 'ArrowRight'
		await d.hold(way)
		await d.key('ArrowUp', 300)
		await d.wait(1100)
		await d.release(way)
	}
}

/**
 * Running about a minigame till the page says `text` (a clock reading, say),
 * for at most `maxMs`. Whether it did, or the game ended first.
 */
async function runAboutUntil(
	d: Driver,
	text: RegExp,
	maxMs: number,
	jumpOnly = false,
) {
	for (let t = 0; t < maxMs; t += 1500) {
		const page = await d.text()
		if (text.test(page)) return true
		if (/Again|again/.test(page)) return false
		await runAbout(d, 1500, jumpOnly)
	}
	return false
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

/**
 * In a lobby, W to start the Round: if the lobby says it's waiting for
 * someone, they ready (the arrows) and W again.
 */
async function startFromLobby(d: Driver) {
	await d.key('w')
	await d.wait(600)
	// "Waiting for everyone to be ready…", or for a few by number: "Waiting for P2 to be ready…".
	if (/Waiting for .+ to be ready/.test(await d.text())) {
		await d.key('ArrowUp')
		await d.wait(400)
		await d.key('w')
	}
}

/** A phone joined to Room `code`, named and running as someone (Tess as Keith, to begin with), in its lobby. */
async function joinPhone(
	d: Driver,
	code: string,
	shots = false,
	name = 'Tess',
	runner = 'Keith',
) {
	const phone = await d.tab(`?pad=${code}`, PHONE)
	await phone.wait(1500)
	if (shots) await phone.shot('pad-name', 'The phone, just joined: its name')
	// A busy computer can be slow to load the tab.
	await phone.waitFor('Your name', 40000)
	await phone.click('Your name')
	await phone.type(name)
	await phone.click('Next')
	await phone.wait(1500)
	if (shots) await phone.shot('pad-runner', 'The phone: picking a runner')
	await phone.click(runner)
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
			// Down past the menu's last item, Options, into the corners.
			for (let i = 0; i < 5; i++) await d.key('ArrowDown')
			await d.wait(300)
			await d.shot('title-credits', 'The Credits corner picked')
			await d.key('ArrowRight')
			await d.wait(300)
			await d.shot('title-site', 'The scoopbus.run corner picked')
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
			'src/screens/runnerSelect/shared.tsx',
			'src/ui/RestStrip.tsx',
			'src/ui/RunnerStage.tsx',
			'src/ui/RunStrip.tsx',
		],
		async steps(d) {
			await d.click('Single Player')
			await d.shot('select-new', 'First time: nothing unlocked yet')
			// Left from the first card wraps round to the New runner card.
			await d.key('ArrowLeft')
			await d.wait(500)
			await d.shot('select-new-card', 'Left from the first card: New runner')
			await d.key('ArrowRight')
			await d.key('ArrowRight')
			await d.key('ArrowDown')
			await d.shot('select-moved', 'Moved about the grid with the arrows')
			// Right, past the Club's last column, into the unlocks: a locked runner.
			for (let i = 0; i < 4; i++) await d.key('ArrowRight')
			await d.wait(500)
			await d.shot('select-locked', 'Into the unlocks: a locked runner picked')
			// Enter on it: its Locked button shakes.
			await d.key('Enter')
			await d.wait(100)
			await d.shot(
				'select-locked-enter',
				'Enter on a locked runner: Locked shakes',
			)
			await d.run('window.unlockAll()')
			await d.wait(800)
			await d.shot('select-unlocked', 'Everyone unlocked')
			// A custom runner made and saved: picked, with its Edit button.
			await d.click('+ New')
			await d.wait(800)
			await d.run("document.querySelector('input')?.focus()")
			await d.type('Bartholomew X')
			await d.click('Save')
			await d.wait(1000)
			await d.shot(
				'select-custom',
				'A custom runner saved: picked, with Edit over Select Character',
			)
			// E on your own runner: its editor.
			await d.key('e')
			await d.wait(600)
			await d.shot('select-e', 'E on your own runner: its editor')
			await d.key('Escape')
			await d.wait(600)
			// Touch is read when the page loads: resize first, then reload and come back.
			await d.size(844, 390, true)
			await d.goto('')
			await d.touch('Single Player')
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
			for (let i = 0; i < 9; i++) await d.key('ArrowDown')
			await d.wait(400)
			await d.shot('editor-scrolled', 'Scrolled to the last rows')
			// Saving with no name.
			await d.key('Enter')
			await d.wait(120)
			await d.shot('editor-empty-name', 'Saving with no name')
			// Name it and save, then edit it from the select: the Delete tag.
			await d.run("document.querySelector('input')?.focus()")
			await d.type('Pip')
			await d.key('Enter')
			await d.wait(800)
			// The button reads "E Edit", its key first.
			await d.click(/Edit$/)
			await d.wait(800)
			await d.key('ArrowUp')
			for (let i = 0; i < 3; i++) await d.key('ArrowRight')
			await d.wait(300)
			await d.shot(
				'editor-delete-selected',
				'Editing a saved runner: Delete picked',
			)
			await d.key('Enter')
			await d.wait(400)
			await d.shot('editor-delete-question', 'Delete asks first')
			await d.key('Escape')
			// Phone: reload so touch is on. Pip is saved, so there's one to edit.
			await d.size(844, 390, true)
			await d.goto('')
			await d.touch('Single Player')
			await d.wait(800)
			await d.touch('+ New')
			await d.touch(/^Make/)
			await d.wait(800)
			await d.shot('editor-phone', 'On a phone held sideways')
			await d.touch(/Runners/)
			await d.wait(800)
			await d.touch('Pip')
			await d.touch(/Edit$/)
			await d.wait(800)
			await d.touch('Delete')
			await d.wait(400)
			await d.shot('editor-phone-delete', 'The delete question, on a phone')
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
			// Courses start open, so lock them all (kept in the browser) to see it as new.
			await d.run('window.lockAll()')
			await d.goto('')
			await toCourses(d)
			await d.shot('courses-new', 'First time: only the first course open')
			// Down twice from Endless: a locked course (Kristineberg).
			await d.key('ArrowDown')
			await d.key('ArrowDown')
			await d.wait(800)
			await d.shot('courses-locked', 'A locked course picked')
			await d.key('Enter')
			await d.wait(600)
			await d.shot('courses-locked-enter', 'Enter on a locked course')
			// Everything open, with scores and medals saved (an entry needs its id).
			await d.run('window.unlockAll()')
			await d.run(
				`localStorage.setItem('scoopbus-run:high-scores', JSON.stringify({endless:[{id:'a',runner:'Extremelylongrunnername',score:123456,date:'2026-01-01',courses:9},{id:'b',runner:'Keith',score:9000,date:'2026-01-01'}],haga:[{id:'d',runner:'Keith',score:6200,date:'2026-01-01'}]})); localStorage.setItem('scoopbus-run:medals', JSON.stringify({haga:'gold',endless:'silver'}))`,
			)
			await d.goto('')
			await toCourses(d)
			await d.wait(800)
			await d.shot('courses-endless', 'Everything open: Endless picked')
			for (let i = 0; i < 7; i++) await d.key('ArrowDown')
			await d.wait(1200)
			await d.shot('courses-middle', 'Seven down: a course picked, its preview')
			await d.key('Tab')
			for (let i = 0; i < 5; i++) await d.key('ArrowDown')
			await d.wait(1200)
			await d.shot('courses-minigame', 'Tab to the minigames, and down them')
			await d.size(844, 390, true)
			await d.goto('')
			await d.touch('Single Player')
			await d.key('Enter')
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
			await waitGone(d, /Run again/)
			await d.wait(1000)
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
			await d.key('Enter')
			await d.wait(1000)
			await d.hold('ArrowRight')
			await d.wait(2500)
			await d.shot('hud-phone', 'Running on a phone: the touch buttons')
			await d.touch('II', 100)
			await d.wait(600)
			await d.shot('pause-phone', 'Paused on a phone')
			await d.touch('Resume', 100)
			await finish(d)
			await d.shot('finished-phone', 'The summary on a phone')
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
			// Over the line as for real: a dance, then the banner over the finish.
			await d.run('window.toFinish()')
			await d.waitFor(/cleared!/i, 30000)
			await d.wait(250)
			await d.shot(
				'endless-finish-fade',
				'Just over the finish: the banner and fade',
			)
			await d.wait(1000)
			await d.shot(
				'endless-finish-fade-late',
				'A second on: the fade further along',
			)
			await d.wait(2100)
			await d.shot('endless-passing', 'Over the first finish: on to the next')
			await d.wait(3000)
			await d.shot('endless-next', 'The next course, under way')
			await d.key('Escape')
			await d.wait(600)
			await d.shot('endless-pause', 'Paused in Endless: Restart wipes the run')
			await d.key('Escape')
			await d.release('ArrowRight')
			await d.waitFor(/Run again|Menu/, 120000)
			await d.wait(1500)
			await d.shot(
				'endless-over',
				'Scooped on the second course: the run’s summary',
			)
			// A long run: course after course, then the scrolling Course scores table.
			await d.click('Go again')
			await d.wait(1500)
			await d.hold('ArrowRight')
			for (let i = 0; i < 12; i++) {
				await d.run('window.toFinish()')
				await d.waitFor(/cleared!|Run again|Menu/i, 30000)
				if (/Run again|Menu/.test(await d.text())) break
				await d.wait(3600)
			}
			await d.waitFor(/Run again|Menu/, 120000)
			await d.release('ArrowRight')
			await d.wait(1500)
			await d.shot('endless-over-long', 'A long run: the summary')
			await d.click('Course scores')
			await d.wait(800)
			await d.shot('endless-scores-table', 'Course scores, with many rows')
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
			await d.wait(400)
			await d.shot('reveal-popping', 'The reveal just as it pops in')
			await d.wait(1000)
			await d.shot('reveal', 'A new runner unlocked, at the finish')
			// Resized with the reveal already up (resizing first breaks the menu clicks).
			await d.size(844, 390, true)
			await d.wait(800)
			await d.shot('reveal-phone', 'The reveal on a phone held sideways')
			await d.key('Enter')
			await d.wait(1500)
			await d.shot('reveal-continued', 'After Continue: the summary')
		},
	},
	{
		id: 'minigame-solo',
		name: 'Minigame on your own (start and result cards)',
		files: ['src/screens/SoloMinigame.tsx', 'src/multiplayer/Round.tsx'],
		async steps(d) {
			await unlockAll(d)
			await toCourses(d)
			// The list opens on the races: over to the minigames' tab.
			await d.click(/^Minigames/)
			await d.wait(300)
			await d.click('Fruit Kebab')
			await d.wait(1500)
			await d.shot('solo-start', 'A minigame’s start, on your own')
			await d.key('Enter')
			await d.wait(1000)
			await d.shot('solo-countdown', 'Its countdown')
			await runAbout(d, 4500)
			if (!(await isOver(d))) {
				await d.key('Escape')
				await d.wait(500)
				await d.shot('solo-pause', 'Paused part-way through')
				await d.key('Escape')
				await d.wait(300)
			}
			await runAbout(d, 1500)
			await d.shot('solo-playing', 'Playing: the HUD')
			await d.waitFor(/Again|again/, 90000)
			await d.wait(1500)
			await d.shot('solo-result', 'Over: the result card')
			// Another kind of result each: a survival one, and a team one.
			for (const [minigame, shot, caption] of [
				[
					'Pogo',
					'solo-result-survival',
					'A survival result: where you came, how long',
				],
				['Beach Volleyball', 'solo-result-team', 'A team result: won or lost'],
			]) {
				// The result card's way back to the list (Escape no longer is).
				await d.click(/choose another/i)
				await d.wait(800)
				if (!(await d.buttons()).some((b) => b.startsWith(minigame)))
					await d.click(/^Minigames/).catch(() => {})
				await d.wait(300)
				await d.click(minigame)
				await d.wait(1500)
				await d.key('Enter')
				await d.wait(1000)
				await runAbout(d, 3000)
				await d.waitFor(/Again|again/, 120000)
				await d.wait(1500)
				await d.shot(shot, caption)
			}
			// On a phone: reload with touch on. Run ▶ opens the start card.
			await d.size(844, 390, true)
			await d.goto('')
			await d.touch('Single Player')
			await d.key('Enter')
			await d.wait(800)
			await d.touch(/^Minigames/)
			await d.wait(300)
			await d.touch('Beach Volleyball')
			await d.wait(500)
			// The run it was last on is already picked, and a touch starts it.
			if ((await d.buttons()).some((b) => /^(Run|Play) ▶/i.test(b)))
				await d.touch(/^(Run|Play) ▶/i, 150)
			await d.wait(1500)
			await d.shot('phone-start', 'A minigame’s start, on a phone')
			await d.key('Enter')
			await d.wait(6500)
			await d.shot('phone-playing', 'Playing, on a phone: the touch buttons')
			await d.waitFor(/Again|again/, 120000)
			await d.wait(1500)
			await d.shot('phone-result', 'Over, on a phone: the result card')
		},
	},
	{
		id: 'multi-player',
		name: 'Multi Player menu and joining from a computer',
		files: ['src/screens/MultiPlayerScreen.tsx', 'src/multiplayer/Joined.tsx'],
		async steps(d) {
			await d.click('Multi Player')
			await d.shot('multi', 'The Multi Player menu')
			await d.key('ArrowDown')
			await d.wait(300)
			await d.shot('multi-join-picked', 'Join Game picked with the arrows')
			await d.key('ArrowDown')
			await d.wait(300)
			await d.shot('multi-back-picked', 'Back picked')
			await d.click('Join Game')
			await d.wait(1500)
			await d.shot('join', 'Join Game, on a computer')
			// Enter on a code that's too short.
			await d.type('AB')
			await d.key('Enter')
			// Inside the shake (300 ms), so it shows.
			await d.wait(100)
			await d.shot('join-short-code', 'Enter on a short code')
			await d.type('CD')
			await d.wait(500)
			await d.shot('join-typed', 'A code typed in')
			await d.key('Enter')
			await d.wait(1500)
			await d.shot('joining', 'Joining a Room')
			await d.wait(12000)
			await d.shot('joining-waiting', 'Still looking, 12 s in')
			await d.wait(15000)
			await d.shot('joining-failed', 'Can’t find the Room')
			// On a phone: reload with touch on.
			await d.size(844, 390, true)
			await d.goto('')
			await d.click('Multi Player')
			await d.wait(500)
			await d.shot('multi-phone', 'Multi Player on a phone held sideways')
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
			// The pencil by a name: a long one typed.
			await d.click('Change your name')
			await d.wait(500)
			await d.shot('lobby-name-dialog', 'The pencil clicked: change your name')
			await d.type('Bartholomew Longname')
			await d.key('Enter')
			await d.wait(600)
			await d.shot('lobby-name-long', 'A long name set')
			await d.key('r')
			await d.key('m')
			await d.key('g')
			await d.wait(600)
			await d.shot('lobby-modes', 'R, M and G pressed: the modes changed')
			// M again till Pick and Choose is the mode: its caption can clip.
			for (let i = 0; i < 6 && !/Pick and Choose/.test(await d.text()); i++) {
				await d.key('m')
				await d.wait(300)
			}
			await d.shot('lobby-pick-and-choose', 'Pick and Choose picked')
			// Everyone ready and W: the countdown, and Escape cancelling it.
			await startFromLobby(d)
			await d.wait(1200)
			await d.shot('lobby-countdown', 'Starting in N, with its Cancel button')
			await d.key('Escape')
			await d.wait(600)
			await d.shot('lobby-cancelled', 'Escape: the countdown cancelled')
			const phone = await joinPhone(d, code)
			await phone.wait(1000)
			await d.wait(1000)
			await d.shot('lobby-phone', 'A phone joined too')
			// Two more phones: a busy Room of five.
			await joinPhone(d, code, false, 'Bo', 'Anna')
			await joinPhone(d, code, false, 'Cy', 'August')
			await d.wait(1500)
			await d.shot('lobby-five-players', 'Five Players in the Room')
			// A new Room with a phone first: the phone's the Starter.
			await d.goto('')
			const code2 = await makeRoom(d)
			await joinPhone(d, code2)
			await d.wait(1500)
			await d.shot(
				'lobby-phone-starter',
				'A phone joined first: it’s the Starter',
			)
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
			// The lobby scrolled to its end, and the minigames' section.
			const scrollAll =
				'document.querySelectorAll("div").forEach(e=>{if(e.scrollHeight>e.clientHeight+40&&getComputedStyle(e).overflowY!=="visible")e.scrollTop=SCROLL})'
			await phone.run(scrollAll.replace('SCROLL', 'e.scrollHeight'))
			await phone.shot('pad-lobby-end', 'Lobby scrolled to the end: How far?')
			await phone.click('Minigames').catch(() => {})
			await phone.wait(500)
			await phone.shot(
				'pad-lobby-minigames',
				'Minigames picked: How to race hidden',
			)
			await phone.run(scrollAll.replace('SCROLL', '0'))
			await phone.click('Races')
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
			// The same screen with the phone held sideways.
			await phone.size(844, 390, true)
			await phone.wait(600)
			await phone.shot(
				'pad-results-landscape',
				'The results screen on a phone held sideways',
			)
			await phone.size(390, 844, true)
			await phone.click('Cheer').catch(() => {})
			await d.wait(500)
			await d.shot(
				'host-reaction',
				'The big screen with a reaction from the phone',
			)
			// A phone at the pad with no Room code yet.
			const entry = await d.tab('?pad', PHONE)
			await entry.wait(1200)
			await entry.shot('pad-join', 'No Room yet: the code form')
			// A fresh Room with two phones: the second not ready, then Ready, which locks.
			await d.goto('')
			const code2 = await makeRoom(d)
			await joinPhone(d, code2)
			const second = await joinPhone(d, code2, false, 'Bo', 'Mia')
			await second.shot('pad-ready-not', 'A second phone: not ready yet')
			await second.click('Ready')
			await second.wait(800)
			await second.shot('pad-ready-locked', 'Ready tapped: locked in')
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
			// A second Player, on the arrows, so the Standings have two rows.
			await d.key('ArrowUp')
			await d.wait(600)
			await startFromLobby(d)
			await d.wait(2500)
			await d.shot(
				'round-lobby-starting',
				'Starting a race Round, from the lobby',
			)
			await d.waitFor('press any key')
			await d.shot('round-starting', 'The Round’s own start screen')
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
			await startFromLobby(d)
			await d.waitFor('press any key')
			await d.wait(500)
			await d.shot('round-minigame', 'A minigame Round, about to start')
			await d.key('d', 200)
			await d.wait(1800)
			await d.shot('round-minigame-countdown', 'The minigame’s countdown')
			await d.wait(2500)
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
			// Pick and Choose: the next Round picked by the Players (CoursePick).
			await d.key('Escape').catch(() => {})
			await d.click('Back to the lobby').catch(() => {})
			await d.wait(1500)
			for (let i = 0; i < 6 && !/Pick and Choose/.test(await d.text()); i++) {
				await d.key('m')
				await d.wait(300)
			}
			await startFromLobby(d)
			// Pick and Choose asks for the first course before its start
			// screen: whoever's choosing jumps to take the one under the cursor.
			await d.waitFor(/pick the next|press any key/i, 30000)
			if (/pick the next/i.test(await d.text())) {
				await d.shot(
					'round-first-pick',
					'Pick and Choose: the first Round picked',
				)
				await d.key('w')
				await d.key('ArrowUp')
			}
			await d.waitFor('press any key', 30000)
			await d.key('d', 200)
			await d.hold('d')
			await d.wait(1500)
			await d.run('window.toFinish()')
			await d.waitFor(/pick the next/i, 90000)
			await d.release('d')
			await d.wait(800)
			await d.shot('round-pick', 'Pick and Choose: picking the next Round')
			await d.key('ArrowRight')
			await d.key('ArrowRight')
			await d.key('ArrowDown')
			await d.wait(500)
			await d.shot(
				'round-pick-moved',
				'Pick and Choose: moved about the choices',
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
			await d.wait(500)
			await d.shot('podium-entrance-1', 'Half a second in: the entrances')
			await d.wait(700)
			await d.shot('podium-entrance-2', 'A second and a bit in')
			await d.wait(1800)
			await d.shot('podium', 'The Podium, four Players')
			await d.wait(6000)
			await d.shot('podium-later', 'Six seconds on')
			await d.hold('ArrowRight')
			await d.key('ArrowUp', 300)
			await d.wait(1000)
			await d.release('ArrowRight')
			await d.shot('podium-play', 'Running about the Podium')
			await d.run('window.testPodium(8)')
			await d.wait(2500)
			await d.shot(
				'podium-eight',
				'Eight Players: full Standings, crowded path',
			)
			await d.run('window.testPodium(1)')
			await d.wait(2500)
			await d.shot('podium-one', 'One Player: two bare steps')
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
			// The tables are the online ones: `testHighScores()` fills every one
			// with made-up scores (a long name, yours in or below the ten) and
			// opens them, sending nothing.
			await d.run('window.testHighScores()')
			await d.wait(500)
			await d.shot('scores-full', 'Ten rows: the scroll area')
			await d.key('ArrowDown')
			await d.key('ArrowDown')
			await d.wait(500)
			await d.shot('scores-full-scrolled', 'Scrolled down')
			await d.key('ArrowRight')
			await d.key('ArrowRight')
			await d.wait(1200)
			await d.shot('scores-course', 'A course table')
			await d.size(844, 390, true)
			await d.wait(800)
			await d.shot('scores-phone', 'On a phone held sideways')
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
			// Some finds saved: a found card, the headings mid-scroll, and the Back button.
			await d.run(
				`localStorage.setItem('scoopbus-run:collected', JSON.stringify({'fika:koshary':120,'barcode':2,'hat:pharaoh':1,'hat:redTeamHat':1,'pumpkin':1,'ride:goat':2,'ride:lifeboat':1,'ride:toilet':1}))`,
			)
			await d.goto('')
			await d.click('Collectables')
			await d.wait(1000)
			await d.shot('collectables-found', 'Some found: the first of them picked')
			for (let i = 0; i < 12; i++) await d.key('ArrowDown')
			await d.wait(500)
			await d.shot('collectables-hats', 'Down through the Hats')
			for (let i = 0; i < 8; i++) await d.key('ArrowDown')
			await d.wait(500)
			await d.shot('collectables-rides', 'Into the Rides: headings mid-scroll')
			await d.size(844, 390, true)
			await d.wait(800)
			await d.shot('collectables-phone', 'On a phone held sideways')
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
			await d.wait(500)
			// Touch is read when the screen opens: open it again to get the touch controls.
			await d.click('Back')
			await d.wait(800)
			await d.click('Instructions')
			// Past the panel's slide in, or its top looks clipped.
			await d.wait(2000)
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
			// It opens on Back: up to Buy me a coffee, its cup and link mark.
			await d.key('ArrowUp')
			await d.wait(400)
			await d.shot('coffee-picked', 'Buy me a coffee picked')
			await d.size(667, 375, true)
			await d.wait(800)
			await d.shot('credits-phone-small', 'On a small phone held sideways')
			await d.size(390, 844, true)
			await d.wait(800)
			await d.shot('credits-phone-upright', 'On a phone held upright')
		},
	},
]

/**
 * A course, run for real on its own: its start screen, HUD, pause and
 * summaries, a glider's flight, and a phone's start and run. Shared by every
 * course, so what only some have (a boss, a glider) is looked for first.
 */
const courseSteps = (id: string) => async (d: Driver) => {
	await unlockAll(d)
	const course = await d.run<{ name: string; boss: boolean; glider: boolean }>(
		`const c = (await import('/run/src/courses/index.ts')).COURSES.find((c) => c.id === ${JSON.stringify(id)}); return c && { name: c.name, boss: !!c.boss, glider: c.ride === 'glider' }`,
	)
	if (!course) throw new Error(`No course ${id}`)
	const { name, boss, glider } = course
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
	if (boss) {
		// toFinish can't get past a boss's room: no summary comes. Stand in it
		// and let the bus scoop instead.
		await d.run('window.toFinish()')
		await d.wait(3000)
		await d.shot('finish-boss', `${name}: toFinish, held in the boss’s room`)
		await d.release('ArrowRight')
		await d.waitFor(/Run again|Next:/, 120000)
		await d.wait(1500)
		await d.shot('scooped', `${name}: stood still till scooped`)
	} else {
		// The finish line itself, before the summary covers it.
		await d.run('window.toFinish()')
		await d.hold('ArrowRight')
		for (const [ms, shot] of [
			[250, 'finish-banner'],
			[350, 'finish-line'],
		] as const) {
			await d.wait(ms)
			if (/Run again|Next:/.test(await d.text())) break
			await d.shot(shot, `${name}: running over the finish line`)
		}
		await d.waitFor(/Run again|Next:/, 30000)
		await d.release('ArrowRight')
		// A tall or far-off finish: the camera needs a while to settle.
		await d.wait(2500)
		await pastReveal(d)
		await d.shot('finished', `${name}: finished, the summary`)
		await scoopedAgain(d)
		await d.shot('scooped', `${name}: stood still till scooped`)
	}
	if (glider) {
		// A real flight: the run-up, boarding, a dive and a climb, then
		// hands off over the sea till the bus scoops.
		await d.click('Run again')
		await d.wait(2600)
		await d.hold('ArrowRight')
		await d.wait(1500)
		await d.shot('run-up', `${name}: the run-up to the gliders`)
		await d.wait(1200)
		await d.shot('boarding', `${name}: boarding a glider`)
		await d.hold('ArrowDown')
		await d.wait(900)
		await d.release('ArrowDown')
		await d.shot('dive', `${name}: diving`)
		await d.hold('ArrowUp')
		await d.wait(2500)
		await d.release('ArrowUp')
		await d.shot('climb', `${name}: climbing`)
		await d.wait(11000)
		await d.waitFor(/Run again|Next:/, 60000)
		await d.release('ArrowRight')
		await d.wait(1500)
		await d.shot('scooped-by-bus', `${name}: scooped over the sea`)
	}
	// On a phone: reload with touch on, and the bus off so there's time to look.
	await d.size(844, 390, true)
	await d.goto('')
	await unlockAll(d)
	await toCourses(d)
	await d.click(name)
	await d.wait(1200)
	await d.shot('phone-start', `${name}: the start screen on a phone`)
	await d.key('Enter')
	await d.wait(1000)
	await d.run('window.busOff()')
	await d.hold('ArrowRight')
	await d.wait(3000)
	await d.shot('running-phone', `${name}: running on a phone`)
}

/**
 * What only some minigames have, played after the early shot: a banner, a
 * phase, a mishap. Each looks for its moment for a while and shoots it if the
 * game's still on, so a game that has ended just skips it.
 */
const MINIGAME_MOMENTS: Record<
	string,
	(d: Driver, name: string) => Promise<void>
> = {
	'fika-defence': async (d, name) => {
		if (await runAboutUntil(d, /0:(29|28|27)/, 30000)) {
			await d.wait(400)
			await d.shot('moose-banner', `${name}: the Moose banner`)
		}
		if (await runAboutUntil(d, /0:1[3-5]/, 30000)) {
			await d.wait(400)
			await d.shot('frenzy-banner', `${name}: the frenzy banner`)
		}
	},
	'feed-me': async (d, name) => {
		// Its 90 s outlast the shared middle and late shots (the party ends
		// it first), so its own: cooking under way, the chefs' banner at
		// 75 s, then down to the party under the mountain.
		if (await runAboutUntil(d, /1:0[0-5]/, 40000)) {
			await d.shot('cooking', `${name}: half a minute in`)
		}
		if (await runAboutUntil(d, /0:3[0-5]/, 40000)) {
			await d.shot('cooking-late', `${name}: a minute in`)
		}
		if (await runAboutUntil(d, /Chefs on the menu/i, 50000)) {
			await d.wait(200)
			await d.shot('chefs', `${name}: chefs on the menu`)
		}
		if (await runAboutUntil(d, /0:0[3-6]/, 20000)) {
			await d.shot('chefs-late', `${name}: the last few seconds of chefs`)
		}
		if (await runAboutUntil(d, /Party time/i, 40000)) {
			await d.wait(300)
			await d.shot('party', `${name}: the party under the mountain`)
		}
	},
	'hungry-goose': async (d, name) => {
		if (await runAboutUntil(d, /0:(10|09|08)/, 50000)) {
			for (let i = 0; i < 3; i++) {
				await d.wait(150)
				await d.shot(`frenzy-${i + 1}`, `${name}: the last ten seconds`)
			}
		}
	},
	'iceberg-bump': async (d, name) => {
		// Stand still: the penguins come at 8 s, a couple after "early".
		await d.wait(2200)
		for (let i = 0; i < 6 && !(await isOver(d)); i++) {
			await d.shot(`penguins-${i + 1}`, `${name}: the penguins come`)
			await d.wait(450)
		}
	},
	jughead: async (d, name) => {
		await d.run('window.__random = Math.random; Math.random = () => 0.6')
		try {
			// `MISHAPS` in src/minigames/jughead.ts.
			await d.waitFor(/erupts|burst|blows|snaps|gone!/i, 30000)
			await d.shot('mishap-banner', `${name}: a mishap announced`)
		} catch {
			console.log('  no mishap banner seen')
		} finally {
			await d.run('Math.random = window.__random')
		}
	},
	'skate-jam': async (d, name) => {
		if (await runAboutUntil(d, /Double points/, 70000))
			await d.shot('double', `${name}: double points`)
	},
	'scoop-slam': async (d, name) => {
		// El Pingüino first comes 15 s in, "¡El Pingüino!" up as he does.
		if (await runAboutUntil(d, /Pingüino/, 20000))
			await d.shot('el-pinguino', `${name}: El Pingüino comes`)
	},
	'potato-rain': async (d, name) => {
		if (await runAboutUntil(d, /Bonus time/, 60000))
			await d.shot('bonus-time', `${name}: bonus time`)
	},
}

/** A minigame on your own against bots, through to its result card. */
const minigameSteps = (id: string) => async (d: Driver) => {
	await unlockAll(d)
	const name = await d.run<string | undefined>(
		`(await import('/run/src/minigames/index.ts')).MINIGAMES.find((m) => m.id === ${JSON.stringify(id)})?.name`,
	)
	if (!name) throw new Error(`No minigame ${id}`)
	// A game of timing needs its jumps timed: Jump Rope, jumping on the beat.
	const jumpOnly = id === 'jump-rope'
	// Iceberg Bump: running about tips you off in 3 s. Stand still instead.
	const standStill = id === 'iceberg-bump'
	const about = (ms: number) =>
		standStill ? d.wait(ms) : runAbout(d, ms, jumpOnly)
	await toCourses(d)
	// The list opens on the races: over to the minigames' tab.
	await d.click(/^Minigames/)
	await d.wait(300)
	await d.click(name)
	await d.wait(1500)
	await d.shot('start', `${name}: its start, on your own`)
	await d.key('Enter')
	await d.wait(1000)
	await d.shot('countdown', `${name}: the countdown`)
	await d.wait(2500)
	if (!(await isOver(d)))
		await d.shot('go', `${name}: just after the countdown`)
	await about(4000)
	// Bots finish a game in 7 to 18 s: what's left is only shot while it's on.
	if (!(await isOver(d))) {
		await d.shot('early', `${name}: a few seconds in`)
		await d.key('Escape')
		await d.wait(500)
		await d.shot('paused', `${name}: paused`)
		await d.key('Escape')
		await d.wait(300)
		await MINIGAME_MOMENTS[id]?.(d, name)
	}
	if (!(await isOver(d))) {
		await about(15000)
		if (!(await isOver(d))) await d.shot('middle', `${name}: twenty seconds in`)
	}
	if (!(await isOver(d))) {
		await about(15000)
		if (!(await isOver(d)))
			await d.shot('late', `${name}: thirty-five seconds in`)
	}
	await d.waitFor(/Again|again/, 90000)
	await d.wait(1500)
	await d.shot('result', `${name}: the result card`)
	// On a phone: reload with touch on. Run ▶ opens the start card.
	await d.size(844, 390, true)
	await d.goto('')
	await unlockAll(d)
	await d.touch('Single Player')
	await d.key('Enter')
	await d.wait(800)
	await d.touch(/^Minigames/)
	await d.wait(300)
	await d.touch(name)
	await d.wait(500)
	if ((await d.buttons()).some((b) => /^(Run|Play) ▶/i.test(b)))
		await d.touch(/^(Run|Play) ▶/i, 150)
	await d.wait(1500)
	await d.shot('phone-start', `${name}: its start, on a phone`)
	await d.key('Enter')
	await d.wait(1000)
	// A touch button to start it, if Enter doesn't.
	const startButton = (await d.buttons()).find((b) =>
		/^(start|go|tap)/i.test(b),
	)
	if (startButton) await d.touch(startButton, 100)
	await d.wait(5000)
	await d.shot('phone-playing', `${name}: playing on a phone`)
}

/** The recipe for `target`: a menu's id, `course:<id>` or `minigame:<id>`. */
export function recipeFor(target: string) {
	const [kind, id] = target.split(':')
	if (kind === 'course' && id) return courseSteps(id)
	if (kind === 'minigame' && id) return minigameSteps(id)
	return MENUS.find((menu) => menu.id === target)?.steps
}
