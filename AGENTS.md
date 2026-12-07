# Testing in a Browser — Muted, and Cleaned Up

Launch every browser you test with muted: pass `--mute-audio` to Chrome (or Chrome for Testing), headless or not. The games play music and sound effects, and a multiplayer test opens a tab per player, all playing at once out of the owner's speakers.

`--mute-audio` doesn't mute speech. On a Mac the system says it, out loud. The game and the site stay quiet in headless Chrome (they check for `HeadlessChrome` in the user agent, in `apps/run-game/src/speech.ts` and `apps/web/src/utils/speech.ts`). A headed Chrome isn't caught by that check, so in any driver you write, also stub speech before the page loads: `Page.addScriptToEvaluateOnNewDocument` with `SpeechSynthesis.prototype.speak = function () {}`. The polish, minigame and course-art-pass drivers already do. Keep any new speech code behind the same check.

Give each headless Chrome a throwaway profile: `--user-data-dir=<your scratchpad>/chrome-<random>`. When the driver is done, kill that Chrome and delete its profile in a `finally`, so a failed run cleans up too: `chrome.kill()`, then `rmSync(dir, { recursive: true, force: true })`. Leftover profiles from earlier sessions filled the disk on 2026-11-17 (118 of them, 10 GB), and a full disk fails every shell command with ENOSPC.

When you finish browser testing, sweep the profiles that no running Chrome still uses, your own and earlier sessions':

```sh
for d in /private/tmp/claude-$(id -u)/*scoopbusrunclub/*/scratchpad/chrome*; do
  pgrep -f -- "--user-data-dir=$d" >/dev/null || rm -rf "$d"
done
```

---

# Run-game Polish — Show What You're Working On

`/run/dev/polish` (run-game's dev server) lists the polish plans in `apps/run-game/docs/polish/round-<n>/` (the highest round is current; earlier ones are archived), and shows a spinner on whatever Claude is working on. Whenever you make, answer or review one, and however you were asked, mark it first and unmark it when you've finished (or given up). Run these from `apps/run-game`:

```sh
npx tsx .claude/skills/polish/working.mts start course-slopes-1            # making a change
npx tsx .claude/skills/polish/working.mts start course-slopes-1 --doing answering
npx tsx .claude/skills/polish/working.mts start course-slopes --doing reviewing  # a whole part
npx tsx .claude/skills/polish/working.mts done course-slopes-1
```

A Stop hook (`.claude/settings.json`) clears whatever a session left marked when it finishes replying. That's only a backstop, so still mark work done yourself.

---

# Commit Messages and PR Titles — Conventional Commits

Write every commit message and PR title as `type(scope): subject`, for example `feat(web): add date bingo` or `fix(api, web): handle a cancelled parkrun`. The scope is required. Use one or more Nx project names (`web`, `api`, `game`, `run-game`, `results-scraper`), or `shared`, `cloudflare-worker-proxy` or `repo` for root-level tooling and docs. `commitlint.config.js` holds the rules. A commit-msg hook (`.husky/commit-msg`) checks commits, and CI checks PR titles, since squash merges use the title as the commit message. Never add a `Co-authored-by` trailer, for a person or an AI. The hook rejects it.

---

# Analytics Tracking — Mixpanel

The website (`apps/web`) uses **Mixpanel** for all product analytics. Don't introduce any other analytics tools, SDKs or tracking libraries without explicit instruction. The game (`apps/game`) and the results-scraper extension aren't tracked.

---

## Before You Add or Modify Any Tracking

⛔ **Do not write Mixpanel tracking code without reading this file first.**

### Mandatory checklist before writing any Mixpanel code

- [ ] Go through `@/utils/analytics` — never import `mixpanel-browser` in a feature file
- [ ] No CDP: events go straight to Mixpanel from the browser
- [ ] Tracking is **anonymous and stores nothing on the device**. That's how the site gets by without a consent banner for its (mostly Swedish, so EU) visitors. Don't enable anything that writes to cookies, localStorage, sessionStorage or IndexedDB, and don't identify anyone, without asking first. Either change would need a consent banner.
- [ ] Review the tracking plan below before adding new events

---

## Tech Stack

| Detail | Value |
|---|---|
| **Platform** | SolidJS SPA (Vite, `@solidjs/router`) on GitHub Pages at scoopbus.run |
| **Mixpanel SDK** | `mixpanel-browser`, core build (`mixpanel-browser/src/loaders/loader-module-core`, no session replay) |
| **SDK version** | ^2.83.0 |
| **Tracking method** | client-side |
| **CDP (if any)** | none |
| **Consent required** | No banner. Nothing is stored and nobody is identified (see checklist). This was the owner's choice, not a legal review. |
| **Mixpanel project token location** | `.github/workflows/deploy-web.yml` → `VITE_MIXPANEL_TOKEN` (build-time env). It's unset locally, so dev builds leave Mixpanel out entirely. |

---

## Mixpanel Initialization

**File:** `apps/web/src/utils/analytics.ts`. `initAnalytics()` is called once from `apps/web/src/index.tsx`, after render. The SDK is a dynamic import, so it's its own ~36 KB gzip chunk and never blocks the page.

```ts
mixpanel.init(MIXPANEL_TOKEN, {
	debug: import.meta.env.DEV,
	track_pageview: 'url-with-path', // page view on load and every route change
	disable_persistence: true,       // distinct id in memory only: no cookie, no localStorage
	batch_requests: false,           // the batch queue lives in localStorage even with persistence off
	ip: false,                       // no geolocating visitors from their IP
})
```

**Do not:**
- Initialize Mixpanel anywhere else, or create more instances
- Import `mixpanel-browser` in feature files. Use `track()` from `@/utils/analytics`.
- Import the default `mixpanel-browser` entry. It bundles session replay (~130 KB gzip against ~36 KB).
- Turn on `batch_requests`, persistence, `autocapture` or session recording without re-checking that nothing gets stored on the device

---

## Mixpanel Identity

**None, on purpose.** Each page load is a new anonymous visitor with an in-memory `$device:` id, which stays the same across in-app route changes. The site has no public accounts. The admin login (`components/admin/AuthGuard.tsx`) isn't identified either.

- Don't call `mixpanel.identify()`, `mixpanel.reset()`, `mixpanel.alias()` or `mixpanel.people.*`
- Don't register super properties that identify a visitor

---

## Mixpanel Tracking Plan

### Naming conventions

- Mixpanel event names: `snake_case`, object + past-tense verb (e.g. `calendar_subscribed`, `custom_racer_created`)
- Mixpanel property names: `snake_case` (e.g. `subscribe_method`, `racer_speed`)
- No abbreviations in Mixpanel event or property names
- Boolean Mixpanel properties: use the `is_` prefix (e.g. `is_first_time`)
- Never use `$` or `mp_` prefixes. Those are reserved for Mixpanel's own events and properties.
- Never build event names at runtime. Put the variable part in a property.

### Current Mixpanel events

| Mixpanel Event | Trigger | Key Properties | File |
|---|---|---|---|
| `$mp_web_page_view` (automatic) | First load, then every change of route path (query-string-only changes don't count) | `current_url_path`, `current_page_title`, `current_url_search`, `$current_url`, UTM params | `apps/web/src/utils/analytics.ts` (`track_pageview`) |
| `link_clicked` | Any `<a href>` clicked or middle-clicked, site-wide, from one capture-phase listener. Off-site links go by beacon. | `link_url` (path if internal, full URL if external, scheme only for `mailto:`/`tel:`), `link_text`, `link_area` (`header`, `mobile_navigation`, `page`, from `data-link-area`), `is_external`. A link's `data-link-url` replaces `link_url` (the Profile button sends `profile`, not whose page it is) | `apps/web/src/utils/analytics.ts` |
| `header_runner_clicked` | A runner in the header canvas is clicked | `runner_type` (`member`, `guest`, `custom_racer`), `member_name` (members only; custom racer names are free text) | `components/header/ScoopBusHeader.tsx` |
| `header_pumpkin_clicked` | A carved pumpkin lying on the header's path is clicked (goes to `/pumpkins`) | none (its name is free text) | `components/header/ScoopBusHeader.tsx` |
| `header_background_clicked` | The header is clicked away from any runner (goes home) | none | `components/header/ScoopBusHeader.tsx` |
| `mobile_menu_opened` | The mobile nav's "more pages" menu is opened | none | `components/MobileNav.tsx` |
| `member_starred` / `member_unstarred` | A visitor confirms a member page is them (or disconnects it), which adds (or removes) the mobile nav's Profile button. Starring someone else while already starred swaps the profile over. Which member isn't sent: it would identify the visitor. | `is_swap` (`member_starred` only) | `pages/MemberPage.tsx` |
| `custom_racer_created` | A custom racer is saved (after the API succeeds) | `racer_speed` | `pages/CustomRacerAddPage.tsx` |
| `replay_played` | Play is pressed on a 2D replay | `parkrun_event`, `parkrun_event_number`, `replay_speed`, `is_restart`, `is_from_start` | `pages/ReplayPage.tsx` |
| `replay_finished` | A 2D replay plays to the last finisher | `parkrun_event`, `parkrun_event_number`, `replay_speed` | `pages/ReplayPage.tsx` |
| `replay_view_changed` | The 2D / 3D toggle is switched | `parkrun_event`, `parkrun_event_number`, `replay_view` (`2d`, `3d`) | `pages/ReplayPage.tsx` |
| `replay_speed_changed` | A replay speed button is pressed | `parkrun_event`, `parkrun_event_number`, `replay_speed` | `pages/ReplayPage.tsx` |
| `replay_scrubbed` | The replay slider is let go after dragging | `parkrun_event`, `parkrun_event_number` | `pages/ReplayPage.tsx` |
| `replay_fullscreen_entered` | The 3D replay is made fullscreen | `parkrun_event`, `parkrun_event_number` | `pages/ReplayPage.tsx` |
| `live_kilometre_marker_clicked` | A kilometre or finish marker on a live event's map is opened (home feed, `/live/:id` or its admin page) | `kilometre`, `is_finish`, `is_reached` (passed already, or a projection), `live_status` (`setup`, `live`, `finished`) | `components/live/LiveMap.tsx` |
| `live_replay_played` | Play is pressed on a finished live event's replay, or the home feed's Watch Replay starts it (`/live/:id?replay`) | `replay_speed`, `is_restart` | `pages/LivePage.tsx` |
| `calendar_subscribe_opened` | The Subscribe modal is opened | none | `components/CalendarSubscribe.tsx` |
| `calendar_subscribed` | Apple or Google is picked (on click: the calendar app's answer isn't visible), or the link is copied | `subscribe_method` (`apple`, `google`, `copy`), `is_with_results` | `components/CalendarSubscribe.tsx` |
| `calendar_month_changed` | Previous / next / this month on the calendar page | `month_change` (`previous`, `next`, `today`) | `pages/CalendarPage.tsx` |
| `notifications_enabled` / `notifications_disabled` | Notification settings are saved | none | `notifications/NotificationsPage.tsx` |
| `test_notification_sent` | A test notification is sent successfully | none | `notifications/NotificationsPage.tsx` |
| `furbies_released` | A furby button lets the furbies out | none | `components/FurbyButton.tsx` |
| `halloween_mode_enabled` | A pumpkin beside a Halloween (31 October) parkrun's name turns Halloween mode on | none | `components/PumpkinButton.tsx` |
| `pumpkin_carved` | A carved pumpkin is saved on `/pumpkins/carve` (after the API succeeds; its names are free text and not sent) | `carved_pixel_count` | `pages/PumpkinPage.tsx` |
| `scoopies_ballot_submitted` | A Scoopies ballot is cast on `/scoopies` (after the API succeeds). Who was nominated isn't sent: with the reasons, it's the secret ballot | `nominated_category_count`, `explained_category_count` | `pages/ScoopiesPage.tsx` |
| `list_expanded` | A "show all" / "+N more" list is opened | `list_name` (`latest_results`, `member_celebration`, `poker_hand`, `stopwatch_bingo`, `position_bingo`, `alphabet`, `sweden`) | `components/LatestResults.tsx`, `pages/MemberPage.tsx`, `pages/PokerPage.tsx`, the bingo pages |
| `date_bingo_leap_day_toggled` | The "Include 29 February" checkbox on Date Bingo is switched | `is_leap_day_included` | `pages/DateBingoPage.tsx` |
| `graph_option_changed` | A checkbox under the member graph | `graph_option` (`personal_bests`, `course_personal_bests`, `other_celebrations`, `walks_filtered`), `is_enabled` | `components/GraphSVG.tsx` |
| `graph_range_changed` | The member graph's run range slider is let go, or "Show all" is pressed (any member with three or more runs) | `shown_run_count`, `total_run_count`, `is_showing_latest` | `components/GraphSVG.tsx` |
| `graph_club_added` / `graph_club_removed` | A club is added to or removed from the largest clubs graph | `club_name` | `components/LargestClubsGraph.tsx` |
| `graph_clubs_reset` | The largest clubs graph is reset | none | `components/LargestClubsGraph.tsx` |
| `projection_window_changed` | The projection slider on the largest clubs page is let go | `projection_weeks` | `pages/LargestClubsPage.tsx` |
| `table_sorted` | A sortable table column is clicked | `sort_column`, `sort_direction` | `components/ui/Table.tsx` |
| `connection_selected` | A pair is picked on the connections page | `first_member_name`, `second_member_name`, `selection_source` (`graph`, `table`) | `pages/ConnectionsPage.tsx` |
| `connection_member_pinned` | A member is pinned on the connections graph | `member_name` | `pages/ConnectionsPage.tsx` |
| `compare_member_added` / `compare_member_removed` | A member is added to or removed from a comparison | `member_name`, `member_count` | `pages/ComparePage.tsx` |
| `wrapped_story_finished` | The Wrapped story runs or is tapped past its last slide | `wrapped_year`, `slide_count`, `is_preview` | `pages/WrappedExplorePage.tsx` |
| `wrapped_story_closed` | The Wrapped story is closed early (✕ or Escape) | `wrapped_year`, `slide_count`, `slide_number`, `is_preview` | `pages/WrappedExplorePage.tsx` |
| `wrapped_music_toggled` | The Wrapped music button is pressed | `wrapped_year`, `slide_count`, `is_preview`, `is_muted` | `pages/WrappedExplorePage.tsx` |
| `wrapped_image_shared` | A Wrapped picture is shared from the system share sheet (not on cancel) or saved, from a story slide or the year's page | `wrapped_year`, `is_preview`, `share_method` (`share`, `download`), `share_source` (`story`, `page`); from the story also `slide_name` (the slide's id, e.g. `total-runs`), `slide_number`, `slide_count` | `components/wrapped/WrappedShare.tsx` |
| `sandbox_song_played` | A sandbox page's music is started | `sandbox_page` (`badger`, `leek_scoop`, `zombo`, `dance`) | `sandbox/*` |
| `guestbook_signed` | The ScoopDance guestbook is signed (nothing written is sent) | none | `sandbox/dance/ScoopDancePage.tsx` |
| `scoopcoin_wallet_connected` / `scoopcoin_wallet_reset` | ScoopCoin's pretend wallet is connected or reset | none | `sandbox/coin/ScoopCoinPage.tsx` |
| `scoopcoin_traded` | A ScoopCoin trade goes through | `trade_side`, `token_symbol` | `sandbox/coin/ScoopCoinPage.tsx` |
| `scoopbay_listing_viewed` | A Scoop Bay listing is opened | `listing_id` | `sandbox/scoopbay/ScoopBayPage.tsx` |
| `scoopbay_bid_placed` | A valid Scoop Bay bid is placed | `listing_id`, `bid_amount` | `sandbox/scoopbay/ScoopBayPage.tsx` |
| `sticker_downloaded` / `sticker_pack_downloaded` | A Scoopmoji sticker or a whole pack is downloaded | `sticker_name`, `sticker_pack` | `sandbox/scoopmoji/ScoopmojiPage.tsx` |

`track()` drops everything on `/admin`, so admin only gets page views even where it reuses a tracked component.

---

## How to Add a New Mixpanel Event

1. **Check the tracking plan above.** If the event already exists, use it rather than making a duplicate.
2. **Name the event** using the conventions above.
3. **Define its properties.** Only use what's at hand when the event fires. Member names are public parkrun data and fine to include. Nothing else personal.
4. **Place the call** after the action succeeds (after the API response), not on click or submit:
   ```ts
   import { track } from '@/utils/analytics'

   // Track [what happened] in Mixpanel
   track('custom_racer_created', { racer_speed: speed })
   ```
5. **Update this file** by adding the event to the table above.
6. **Verify in Mixpanel Live View.** Dev has no token, so build with one and preview:
   `VITE_MIXPANEL_TOKEN=<token> pnpm --filter @scoopbus/web build && npx vite preview --outDir apps/web/dist`.
   There's only one Mixpanel project, so test events land in the real data.

---

## What Not to Do

- **Do not introduce other analytics tools.** All tracking goes through Mixpanel.
- **Do not store anything on the device or identify visitors** (see the checklist). That would need a consent banner.
- **Do not track PII as Mixpanel properties.** No emails, phone numbers, IP addresses or free-text input.
- **Do not fire Mixpanel events inside loops or animation frames.** With batching off, every event is a network request.
- **Do not track page loads by hand.** `track_pageview` already covers every route.
