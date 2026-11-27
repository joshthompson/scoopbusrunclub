---
name: polish-reply
description: Answer the owner's comments and rejections on polish plans (the threads on /run/dev/polish), close the changes they've settled, note their design choices so reviews stop raising them, and offer to close or update other changes those choices bear on. Use when asked to answer, reply to or go through polish comments or feedback.
---

# Polish reply

The owner reads the polish plans (`docs/polish/round-<n>/<kind>-<id>.json`, made by the `polish` skill) at `/run/dev/polish`, and answers changes there the way they'd review a pull request. Each answer goes into the change's `thread`. Its format, and what each kind of entry means, is in `src/dev/polish/types.ts` (`Entry`). This skill answers them.

Only the **current round**'s plans are talked about: the highest `docs/polish/round-<n>/`, which `npx tsx .claude/skills/polish/round.mts` prints. Earlier rounds are archived. Never write to them, though their threads are worth reading for what the owner settled then.

The owner's entries:

- A **comment** is a question, a correction, or what they'd rather have.
- A **reject** says the change is wrong because the thing is that way **on purpose**, and why.
- A **fine** closes the change as fine as it is. The page closes it itself, and it needs no answer. It's the owner's view on this one change only, not a rule for others, so don't propose from it.
- An **accept** or **decline** answers one of your proposals. The page does the work of an accepted close itself, and a decline needs nothing. An accepted update arrives as a comment ("Yes, update it as you suggest"), for you to carry out.

The owner wrote these. Never edit or remove their entries. Change no game code. Your outputs are your entries, the plans' fields, and the "On purpose" list. Everything runs from `apps/run-game`.

## Steps

### 1. Find what's waiting

```sh
npx tsx .claude/skills/polish-reply/waiting.mts
```

This lists every change with an owner comment or reject that has no answer from you yet, with its whole thread. Read each change in full in its plan, and read the code at its `where`, before answering it.

Show the owner you're on them: `/run/dev/polish` shows a spinner on each change you mark, till you mark it done.

```sh
npx tsx .claude/skills/polish/working.mts start <change id> ... --doing answering
```

### 2. Answer each one

Once a change's answer is saved, stop its spinner: `npx tsx .claude/skills/polish/working.mts done <change id>`. Stop every one you started before you report, answered or not.

Append one `answer` entry per change: `{ "by": "claude", "kind": "answer", "text": …, "at": … }`. Get `at` from `date +%Y-%m-%dT%H:%M`. Write it in plain English, in a few sentences, with no code words unless the owner used them. Say what you did, not what you'll do. When the answer changes the change's `status`, set the same status on the entry too (`"status": "skipped"`), so the page shows "closed it".

**A reject.** If the reason is clear, close the change: `status` to `skipped`. Then note the choice where the next review will see it:

- **Only this part:** add a line to the plan's `fine` list, saying what's on purpose and why ("The pause menu's dark green panel: on purpose, it matches the bus.").
- **Across the game:** for a style, a habit or a rule that other parts share, add a bullet to "On purpose" in `.claude/skills/polish/SKILL.md`, written like the one there. If a code name or file can catch it, add a pattern for it to `ON_PURPOSE` in `.claude/skills/polish/check.mts` too. Keep the pattern narrow: run the check on every plan and look at what it catches. It skips changes that already have a thread.

If you're unsure which it is, take the narrower one, and say so in the answer.

Say in the answer what you noted, and where ("Noted as on purpose for every course, so reviews won't raise it again"). If the reason is unclear, or it seems to clash with a real bug the change is about, don't close it. Ask instead, with `"asks": true`.

**A comment.** Do what it needs:

- **A question:** answer it, from the code where you can. Leave the change open.
- **A correction, or something they'd rather have:** rewrite the change to suit. Update whichever of `simple`, `steps`, `where`, `check`, `priority` and `effort` need it, to the `polish` skill's bar (precise, with old and new values). Say in the answer what changed.
- **"Not needed", "it's fine" or "already done":** close it, `skipped` or `done` (done only if the code really does it now). If it's a design choice, note it as for a reject.
- **Something you can't settle without them:** ask, with `"asks": true`.

### 3. Offer the same for other changes

A choice the owner has just made often bears on changes in other plans: another "add a scroll cue" after they said lists shouldn't have one, or another "make the font bigger" after they said the small font is on purpose.

After answering, search every plan in the current round for open (`todo`) changes the choice bears on: by what they suggest, not only by shared words. Read each candidate. For each one it really bears on, append a `proposal` entry to that change:

```json
{ "by": "claude", "kind": "proposal", "action": "close", "from": "<the change the owner commented on>", "text": "…", "at": "…" }
```

- `action` is `close` when the choice makes the change unwanted, and `update` when the change should still happen but differently.
- `text` says why, in plain English, with the owner's own reason. For an update, it says exactly what you'd change.
- Leave the change's `status` alone: the owner decides with the page's buttons.

Don't propose on a change whose last entry is already a proposal, or where the owner has declined a proposal with the same `from`. Fewer sure proposals are better than many doubtful ones.

### 4. Check and report

Run `npx tsx .claude/skills/polish/check.mts <kind>-<id>` for every plan you touched, and fix what it reports until it says `fine`. If you changed `check.mts`, run it on every plan.

Report, in a few lines each:

- each change answered and what you did (closed, rewritten, asked)
- each design choice noted, and where
- each proposal, with its link: `http://localhost:3011/run/dev/polish#<kind>-<id>/<change id>`

The owner accepts or declines proposals on the page. If they answer one in the chat instead, record it for them. For a yes to a close, append `{ "by": "owner", "kind": "accept", "text": "Yes, close it. (Said in Claude Code.)", "status": "skipped", … }` and set the change to `skipped`. For a yes to an update, make the update and answer it. For a no, append a `decline`.
