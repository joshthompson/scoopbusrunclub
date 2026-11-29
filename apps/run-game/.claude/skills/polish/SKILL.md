---
name: polish
description: Go over one part of run-game (a course, a minigame, or a menu or screen) for everything that would make it feel finished, and write each fix up as a precise plan, with screenshots, for the /run/dev/polish page. Use for a polish pass or polish review of a level, minigame or menu. It plans changes and writes no game code.
---

# Polish

One part of the game gets a **review**: seen in the real game, gone over for every rough edge, and each fix written up as a **change** precise enough for someone else to make without looking again. A change has two sides: the **simple** side, for the owner, in plain English with no code words, and the **precise** side, for whoever makes it: the file, line, old value and new value. Changes are saved as a **plan**, `<round>/<kind>-<id>.json`, and shown at `/run/dev/polish` on the dev server.

Plans come in **rounds**, each a pass over the whole game: `docs/polish/round-<n>/`, written `<round>` below. The highest is the current round, the only one you write. Earlier rounds are archived and read-only. `npx tsx .claude/skills/polish/round.mts` prints the current round's folder. Start a new round (`round.mts next`) only when the owner asks for one.

A review changes no game code. Its only outputs are the plan, its screenshots, and better recipes in `src/dev/polish/menus.ts` where a recipe missed something.

The **target** is the argument:

- `course:<id>` for a course (its id in `src/courses/<file>.ts`, such as `course:gamla-stan`)
- `minigame:<id>` for a minigame (`minigame:fruit-kebab`)
- a menu's id, for a menu or screen. `npx tsx .claude/skills/polish/app.mts --list` lists them.

The plan's format is in `src/dev/polish/types.ts`, and its comments are the rules for each field. Everything below runs from `apps/run-game`, with `<s>` as your scratchpad.

While you review, `/run/dev/polish` shows a spinner on the part. Start it before step 1, and stop it once you've reported, or if you stop early:

```sh
npx tsx .claude/skills/polish/working.mts start <kind>-<id> --doing reviewing
npx tsx .claude/skills/polish/working.mts done <kind>-<id>
```

## Steps

### 1. Read the part

Read the code that makes the target:

- **Course:** `src/courses/<file>.ts`, its `courses/kit/<course>*.ts`, and what its controllers draw.
- **Minigame:** `src/minigames/<camelId>.ts` and `src/draw/<camelId>.ts`.
- **Menu:** the `files` of its entry in `src/dev/polish/menus.ts`.

If `<round>/<kind>-<id>.json` already exists, this is a **re-review**. Keep every change's `id`, `status` and `thread` (the owner's talk with Claude about it, from `/run/dev/polish`). Don't raise again a change the owner rejected, or one closed after talk, and treat their reasons as on purpose for this part. Mark a `todo` change `done` if the code now does what it asked, and refresh the `line` of each one that's still to do. Number new changes after the highest id. Leave out anything in the plan's `fine` list unless it has got worse.

If not, but an **earlier round** has a plan for the part (the latest is in the highest `docs/polish/round-<n>/` that has one), this is a **new round's review**. Start a new plan with changes numbered from 1, and read the old one first, all of it:

- **Rejected, or closed after talk:** the owner's settled it. Don't raise it again, and treat their reasons in its `thread` as on purpose for this part. A `fine` line that says something's on purpose binds the same way.
- **Done:** made since that review, often by someone working from its steps alone. Look hard at each one in your shots: did it land as its `simple` side meant, does it fit what's around it, and did it break or crowd anything nearby? A fix that went wrong is a finding, and its `simple` side says which earlier change it follows up.
- **Its other `fine` lines:** looked at then. Look again, since a lot has changed, but raise them only if they're worse now.

Then review the part as it is now with fresh eyes. A new round is for what's new or still rough, not a checklist of the old plan.

**Done when** you can say what the part is for, what the player does there, and which file draws each thing on screen.

### 2. See it

Capture it in the real game:

```sh
npx tsx .claude/skills/polish/app.mts <target> <s>/polish/<kind>-<id>/app
```

This plays the target's recipe from `menus.ts` and writes a PNG for each moment, plus `sheet.png` with all of them. For a course or minigame, the recipe covers the real screens around it: start, countdown, HUD, pause, summary and result card. Then add the kind's own views:

- **Course:** a tour of the whole course, a frame every 250 m: `npx tsx .claude/skills/course-art-pass/tour.mts <id> <s> --as polish`. Tour the set pieces too, passing the `x`s from the course's section constants.
- **Minigame:** shots under way and whole games played out: `npx tsx .claude/skills/minigame/play.mts shot <id> <s> --players 4 --at 30 600 1800 3000`, then `... sim <id> <s> --players 1 4 8`.
- **Menu:** every state the recipe missed (an error, a long name, a full room, the last item), captured either way: add it to the recipe in `menus.ts` if it's worth seeing next time, or write a one-off `--steps <file.js>` (the `Driver` interface in `menus.ts` lists what a step can do).

Read every sheet, and open the full-size PNG wherever a sheet is too small to judge. `app.mts` prints errors thrown in the page. Each one is a finding.

**Done when** every screen and state of the part has been seen in a shot you've read: start to finish of a course, start to result of a minigame, every item of a menu.

### 3. Find what needs polish

Go over each shot through [the lens](#the-lens), passing over everything [on purpose](#on-purpose). For each finding, note the shot it shows in, what's wrong, and what better looks like. The browser's muted, so check sounds in the code (`play('…')` calls from `src/sfx.ts`), where something lands, scores or ends.

**Done when** every shot has either findings or a line in `fine`, and every finding points at a shot that shows it. A hunch with no shot to show it isn't a finding.

### 4. Plan each change

For each finding, read the code at the spot, then write the change, its fields as `types.ts` describes them. The bar is **precise**: whoever makes it shouldn't have to look anything up.

- `where` names the exact line, with text from that line as `match`, and a `note` naming the function, constant or bit of JSX.
- `steps` say what to set, with old and new values: `PANEL_PAD` from `12` to `16`, the colour `#2b3a4a` to `#344a5e`, `'Press any key'` to `'Press any key to start'`, quoted in full.
- New art gets its size in cells, what's in it, which export to add it to, and a note to draw it with the `pixel-art` skill.
- A change touching shared code (`src/ui/Menu.tsx`, `src/draw/`) says what else it'll change, so the effect elsewhere isn't a surprise.
- `check` says which recipe or tour to run again, and what the shot should show.

Then write `simple` last: what's wrong now, what it'll be like after, and why that's better, for someone who's never seen the code. Set `priority` by how many players see it and how often, not by how easy it is.

Split a finding that needs two unrelated edits into two changes. Merge findings that one edit fixes into one change.

**Done when** each change could be handed to someone who's never seen the game and they'd make the right edit.

### 5. Save the plan

1. Copy each PNG the plan uses into `<round>/shots/<kind>-<id>/`, renamed for what it shows (`start-screen.png`, `x4500-cave-mouth.png`). These are the changes' shots, plus two to six `overview` shots for the lie of the land. Leave every other shot out.
2. Box the trouble on each change's shot: `box` is `[x, y, width, height]` in that PNG's own pixels. Course and minigame frames, and desktop recipe shots, are 960 × 540. Phone shots are their viewport's size.
3. Write `<round>/<kind>-<id>.json`, with `reviewed` as today's date and `commit` from `git rev-parse --short HEAD`. Order `changes` high priority first.
4. Run `npx tsx .claude/skills/polish/check.mts <kind>-<id>`, and fix what it reports until it says `fine`.

If you changed `menus.ts`, run `npx tsc --noEmit -p .` and `npx biome check --write src/dev/polish`.

**Done when** `check.mts` says `fine`.

### 6. Report

Give the plan's summary, its change count by priority, the three changes that matter most in a line each, and the page: `http://localhost:3011/run/dev/polish#<kind>-<id>` (on `pnpm dev`).

Then stop the part's spinner: `npx tsx .claude/skills/polish/working.mts done <kind>-<id>`.

## The lens

Each heading is an `area`. Go through every one for every part.

- **art**: For courses, use `course-art-pass`'s lens: bare, repeated, borrowed, seams, floating, empty set pieces, light. For menus, look for art that's blurry or scaled off the 2 px grid, and for colours, panels or fonts that aren't the game's.
- **animation**: things that pop in or vanish with no transition, things that should move but sit still, and stutters, jumps or loops with a visible seam.
- **layout**: text clipped, overflowing or wrapping badly, things off-centre or out of line, uneven spacing, crowding, and text too small to read at 960 × 540.
- **text**: typos, unclear or wordy copy, inconsistent names and capitals. Terms should match `GLOSSARY.md` at the repo root and the rest of the game. Look for instructions that don't match the real controls.
- **feel**: a hit, a jump, a landing, a pickup or a win that happens with no weight to it: no squash, no particles, no shake, no sound.
- **feedback**: the player not knowing what just happened, why they lost, what scored, what to press, or what's next.
- **gameplay**: a hazard hidden behind art or arriving with no warning, a difficulty spike, a dull stretch, a bot that can't play it, or a game that ends wrong in `sim`.
- **phone**: touch buttons covering the action, targets too small to tap, and anything that only works with a keyboard.
- **consistency**: the same job done differently here than elsewhere in the game, such as button styles, key hints, panel titles or result layouts.
- **bug**: wrong state, errors in the page, things drawn in the wrong order, and glitches.

## On purpose

These are the owner's choices. They look like candidates for polish, but they're meant to be this way. Leave them out of `changes`, and out of `fine` too, since there's nothing to report:

- **The purple parkrun sign at the start of every course** (`createParkrunSign` in `src/draw/sprites.tsx`, `src/assets/signs/purple-sign.png`). It's the real parkrun sign, and it's the same on every course on purpose. Don't suggest a course its own sign, a recolour, or a restyle of it.

- **In every minigame, names turn into arrows as the countdown runs out** (`usesMarkers` and `TagMarker`, in `src/multiplayer/Round.tsx` and `NameTag.tsx`). Through the countdown the names are laid out left to right, each just over any in its way, with a stem down to its player's head (`stackTags`); over its last quarter second each squashes down into a small arrow in the player's colour, its point on their head, and from "Go!" on there are only arrows, left to overlap rather than lifted clear. Paused, they're shaded like the race. Don't suggest bringing names back in a minigame, lifting the arrows apart, or a different animation. Races have names. The pause menu's **Markers** setting (Arrows or Labels, saved, in `Round.tsx`'s `showsArrows`) swaps either way on purpose: arrows in races, names all through a minigame.

- **Name tags (and result chips) in each player's own colour, even in team games.** With lots of players, their colour is how they find themselves. Don't suggest colouring them by team (round 1, `minigame-beach-volleyball-1`).

The owner says so on `/run/dev/polish`, by rejecting a change as on purpose, and the `polish-reply` skill notes it. When the owner says something a review raised is on purpose, add it here, and add a pattern for it to `ON_PURPOSE` in `check.mts` so a plan that raises it fails the check.

## Many parts at once

Give each part its own helper running this skill with its target, at most four at a time: each starts its own Vite and Chrome. Each writes only its own plan and shot folder, and starts and stops its own part's spinner. Have a helper that wants a recipe change in `menus.ts` report it rather than make it, then make those changes yourself afterwards, so two helpers never edit the file at once.
