# Polish round 4

A full pass over everything, started 2026-12-02 after round 3's multiplayer zoom-out fixes. It's the first full pass since round 2, so most of the minigames and menus have changed a lot since they were last looked at (Scoop Slam, Skate Jam, the lobby and Fika Defence most of all). It looks for what's new or still rough, and checks that round 2's and round 3's changes landed as meant.

## Recipe follow-ups

The reviews found states the recipes in `src/dev/polish/menus.ts` don't reach. These were fixed during the round:

- `runner-editor` and `minigame-solo` had stopped working (the Edit button reads "E Edit"; the course list opens on the races).
- Race screens and every course: `finished` was shot during the first-medal reveal, and `scooped` was the finished summary again.
- The title screen's corner links, the credits' coffee link and phone sizes, and the instructions panel's phone shot (taken mid slide-in).
- `app.mts --steps` now refuses a target too, which used to send its shots into `./<target>/`.

Still to add, worth doing before the next round:

- **Minigames generally:** a way to set the player count (the recipe always plays 4, which hid faults at odd counts and at 7 or 8), and shots of the mid-play announcements ("Red point!", "Match point!").
- **Courses:** `finish-banner` and `finish-line` are never saved (the summary comes within ~150 ms of `toFinish`). Rocket Launch needs a dev hook to beat the boss, so its real finish is never seen. `tour.mts` frames at or past the finish restart the run, and there's no longer a zoomed-out tour (round 3's `zoomtour.mts` is gone).
- **Scoop Slam:** the wooden chair hit and screen crack, and the wrap-up plate after the bell.
- **Red Light, Green Light:** a run that plays well (it always loses), which needs a dev hook for the light schedule.
- **Memory Dunk:** later rounds (narrow platforms), which needs a bot that survives.
- **Fika Defence, Hungry Goose, Bomb Hat, Jump Rope:** a shot just after the moose, standing in the other nest, the "is out!" blast, and the winner with the rope still turning.
- **Round:** Standings with 6 to 8 players and a mid-round joiner, a team results board, a mixed Pick and Choose pool, and minigame scores that aren't 0.
- **Lobby, pad, podium:** minigame "How far" wording and its open list, the join hint with both keys taken; the pad watched sideways and a minigame's start; the podium's edge wrap and a two-Player tie.
- **Runner select:** many custom runners, the last card and a "Coming soon" one, and tapping a locked card on a phone (the driver can't match it).
- **Course select, Multi Player, high scores, collectables, Endless, unlock reveal:** the Minigames tab on a phone; a rejected key and a dead Join click; your row below the ten; a found card's details and everything found; the cleared banner frame by frame and "Restart run?"; three unlocks in a row and a long name.
