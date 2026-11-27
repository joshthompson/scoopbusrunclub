# Keeping the race smooth

Plan only: nothing here is built yet.

The aim: the race runs at the screen's own refresh rate on every device. When a device can't keep up, the game draws less, rather than stuttering or going into slow motion.

Most of the work is in ScoopJS (`~/Projects/scoopjs`), and the rest is in run-game. ScoopJS changes ship as a new `@joshthompson/scoopjs` release, which run-game then picks up. Never point run-game at a `link:` to it.

## How it works now

- **Ticks run on a timer.** `Scene` runs a Tick every `frameRate` ms with `window.setInterval` (`packages/core/src/Scene.ts`, in the constructor). run-game sets `frameRate: TICK_MS`, which is 1000 / 60 (`src/game/constants.ts`, `createRaceScene` in `src/draw/RaceView.tsx`).
- **Painting runs on the display.** The Canvas Renderer repaints in `requestAnimationFrame`, at most once a display frame, and only after something's changed (`invalidate` in `packages/core/src/canvasPainter.ts`).
- **The backing store follows the screen.** `fit()` sizes it to the canvas's CSS size × CSS scale × `devicePixelRatio`, capped only by `maxBackingArea` (16,000,000 pixels, for iOS).
- **There's a frame meter.** `?fps=1`, or the debug menu, shows the mean fps, p95 and worst frame time (`src/draw/FrameMeter.tsx`). It measures display frames only. It can't say whether a Tick or a paint was the slow part.

## What goes wrong

1. **Judder even on fast devices.** The timer isn't in step with the display. At 60 Hz, some display frames get two Ticks and others none, so a runner moving at a steady speed jumps unevenly. At 120 Hz, every other display frame repeats the last one.
2. **Slow motion on slow devices.** A Tick that runs late just runs late, and the timer never catches up. When Ticks plus painting take more than 16.7 ms, the race runs slower than real time. Race times and the music drift apart.
3. **Nothing to give up when painting is the bottleneck.** On a 3× phone the race canvas has about 9 times the pixels of 1×. That's a lot for pixel art that's drawn `pixelated` anyway. On top of that, a CSS `filter` on the whole canvas (`silhouetteFilter`) and full-screen overlays are paid for every frame.

## Phase 1: Ticks on the display (ScoopJS)

This fixes problems 1 and 2 on every device, so it comes first.

Replace the `setInterval` in `Scene` with a loop driven by `requestAnimationFrame`, using a fixed-step accumulator:

```ts
const MAX_TICKS_PER_FRAME = 4

let last: number | undefined
let owed = 0
const frame = (now: number) => {
	if (this.visible.get()) {
		owed += now - (last ?? now)
		let ticks = 0
		while (owed >= this.frameRate && ticks < MAX_TICKS_PER_FRAME) {
			this.runTick() // today's setInterval body
			owed -= this.frameRate
			ticks++
		}
		// Too far behind to catch up: drop the rest, rather than spiral
		if (ticks === MAX_TICKS_PER_FRAME) owed = 0
	}
	last = this.visible.get() ? now : undefined
	this.animationFrame = requestAnimationFrame(frame)
}
```

- **Ticks stay a fixed length.** The game's physics is unchanged, and a Host and its Remote Players still agree on what a Tick is.
- **Catch-up is capped.** After a long frame, up to 4 Ticks run at once. Past that, the game slows down for that frame, so one bad frame doesn't make the next one worse.
- **Nothing is owed while the Scene isn't visible.** Coming back on screen, it carries on from where it was. That's what it does today.
- **The `'display'` frame clock's loop merges into this one.** Frames then step in the same callback, just before the paint.
- **Keep a `tickClock: 'timer'` option.** It runs the old `setInterval`, for anything that has to keep ticking where `requestAnimationFrame` doesn't run (see Open questions), and for comparing the two.

Check that it's done:

- Ticks per second stays at 60 (±1) on 60, 90, 120 and 144 Hz screens, and with CPU throttling at 4× in DevTools.
- A runner moving at a steady speed moves the same distance every display frame at 60 Hz. Record a screen and step through it.
- The ScoopJS tests and benchmarks (`bench/`) still pass. Update `docs/guide/scenes.md` ("Ticks and the frame rate").

## Phase 2: Measure (ScoopJS and run-game)

Before choosing what to give up, know which part is slow.

- **ScoopJS: `scene.stats`.** A signal, updated about once a second: Tick time (p95), Ticks per second, Ticks dropped by the catch-up cap, paint time (p95), and the backing store's size and density. The Canvas Renderer times `paint()`, and `Scene` times `runTick()`.
- **run-game: show these in the frame meter.** Add a second line under the fps, for example `tick 2.1 · paint 9.8 ms · 1170×2532 @3×`.

## Phase 3: A cap on the canvas's density (ScoopJS)

Add `maxDensity?: Accessor<number>` to `CanvasRenderer` and `CanvasPainterOptions`. In `fit()`, include it in the `Math.min(...)` that works out `wanted`, and invalidate when it changes. The existing `settleMs` delay before a resize means a change doesn't flicker.

Document that whole-number caps (1, 2, 3) keep pixel art's rows of pixels even.

## Phase 4: An adaptive quality setting (run-game)

A small module, for example `src/draw/quality.ts`, that turns frame times into a quality level the race reads.

**Target.** Measure the display's refresh interval: the median `requestAnimationFrame` interval over the first second of the race, rounded to a common rate (60, 90, 120, 144 Hz). The budget is that interval. Re-measure if the window moves to another screen (`devicePixelRatio` changes).

**Levels**, from best to worst:

| Level | Density cap | Effects |
|---|---|---|
| 0 | none (the screen's) | everything |
| 1 | 2 | everything |
| 2 | 1.5 | everything |
| 3 | 1 | everything |
| 4 | 1 | cheap effects only (below) |

**Stepping down.** Go down one level when the p95 frame time is over 1.15× the budget for 2 seconds running, or when Phase 1's catch-up cap drops Ticks. Only step down for a slow paint. If `scene.stats` says the Ticks are what's slow, a lower density won't help, so log it instead (see Open questions).

**Stepping up.** Go up one level after 5 seconds with p95 under 0.7× the budget. If a level goes back down within 10 s of stepping up to it, don't step up to it again this race. This stops it flipping back and forth.

**Starting point.** Start each race at the level the last race on this device ended on, kept in `localStorage` (wrapped in try/catch). A slow phone then doesn't stutter for the first few seconds of every race.

**What level 4 turns off.** These are the candidates. Confirm each with `scene.stats` and a phone before adding it to the list.

- `silhouetteFilter` on the race canvas (`RaceView.tsx`). A CSS `filter` on a canvas that size is costly on phones. Swap it for a flat, darkened overlay.
- Snow and fog (`OVER_TYPES`, `src/draw/backdropControllers.ts`): fewer particles.
- Full-screen overlays: `Heartbeat` and `EruptionSky` (`src/draw/eruption.tsx`).

Shakes and zooms done with `transform` are cheap. Leave them alone.

**Debug menu.** Add a quality override to the debug menu ("auto", or a fixed level 0–4) for testing. Show the current level in the frame meter.

## Order and size

1. Phase 1, Ticks on the display: ScoopJS, then a release. Medium. The biggest win.
2. Phase 2, measuring: small. Ship it in the same ScoopJS release as Phase 1.
3. Phase 3, the density cap: small. Can also go in that release.
4. Phase 4, the adaptive quality setting: run-game only, once the release is in. Medium.

## Open questions

- **A Host in a hidden tab.** `requestAnimationFrame` doesn't run at all in a hidden tab. Today's `setInterval` is throttled there, to once a second or less, which is already close to stopped. Decide whether a Host should fall back to a timer when `document.hidden` (see `tickClock: 'timer'` above), or pause the Round for everyone.
- **Smoothing between Ticks.** On 90/120/144 Hz screens, Ticks at 60 Hz still repeat or skip a display frame. ScoopJS could pass the painter how far it is to the next Tick (0–1), so the camera glides between Ticks. Doing it for every Sprite means keeping each one's last position, which is a bigger change. Try it for the camera only, after Phase 1, and see whether it's noticeable.
- **When the Ticks are what's slow.** The quality setting only makes painting cheaper. If phones turn out to be slow in the Ticks themselves (lots of Controllers, `onEnterFrame` work), that needs its own look: profiling the game's controllers, not the renderer.
