# Patch notes

## Unreleased (Phase 1 online 1v1, tasks 1-4: server logic, no network yet)
### Added
- `src/net/protocol.ts`: messages now carry names (1-20 letters, digits, dash), scores carry `atMs` and `capped`, plus `lobby`, `end{stage}`, `closed` and `room{players:[{name}]}`.
- `src/net/rooms.ts` (`RoomManager`, pure, injected clock and timers): 4-letter room codes, create and join, 10 min idle expiry, ping/pong server clock.
- Stage flow: host-only start (needs 2 players), shared seed and `startAt = now + 3.5 s`, scores validated against `scoreCap`, higher score wins, both capped means smaller `atMs` wins, equal scores start a 5 s mash tie-breaker, equal again is a draw, missing score counts 0 after duration + 5 s. Taps relay to the opponent only (withheld for the clock game). Rematch needs both votes and reshuffles the game; only the host can return to the lobby.
- Disconnects: a drop mid-game pauses for 60 s; returning restores the lane and replays the round from its flash card; a guest who stays away is removed (host back to lobby); a host who stays away sends everyone to the title screen (`closed`). A guest drop in the lobby removes them at once; a host drop in the lobby closes the room.
- `server/index.ts` + `server/limits.ts` (`npm run server`, port 8787 or `PORT`): thin `ws` relay over `RoomManager`; per-connection token bucket (burst 120, 60/s) with `rate_limited` and a drop after 5 refusals, 2 KB message cap, max 200 rooms (`server_full`). `ws`, `@types/ws`, `tsx` added as dev dependencies.
- `src/net/client.ts` (`NetClient`, `ClockSync`, lowest-latency ping sample) and `parseServerMessage` (the browser validates what the server sends).
- `src/net/online.ts` (`RemoteOpponent`, `ServerVerdict`) and `src/net/session.ts` (`OnlineSession`): one phone's room state and Match per stage, taps forwarded, `end` stops the round, restart after a reconnect. Core hooks: `Match.endRound()`, `Verdict.decide` now also gets `{atMs, capped}`.
- Placeholder online screens (`src/ui/online-ui.ts`, wired in `main.ts`): "Lawan Teman" opens Create room / Join with code, then a lobby (code, both names, host picks the game), play with the opponent's lane mirrored live, reveal, result with Main lagi (both must vote) and host-only Kembali ke ruang. Paused text while the friend is gone; host loss returns to the friend screen. 16 new i18n keys (ID and EN).
- 29 new tests (212 in total) plus a two-browser run (host and guest on localhost) that played a full balloon round and showed matching results.
### Known limits (v0)
- The Clock game online: the opponent's hand is not shown (taps are withheld on purpose), only the server result counts.
- The server URL is `ws://<page host>:8787` unless `VITE_SERVER_URL` is set; no hosting yet, so friends can only play over the same network until a relay is deployed.

## 2026-12-10 (art batch 2: P01-P03, P22-P43)
### Added
- Home, game picker and score-reveal backdrops (`public/art/home-bg.png`, `game-picker-bg.png`, `score-reveal-bg.png`) wired into the home screen, game menu and reveal.
- 29 cut-out UI objects in `public/art/ui/` (buttons, icons, game tiles, difficulty badges, nameplates, timer badge, panel, code tile, empty slot, lock, ribbon, flags) made with `tools/cutout.py` (white background removed, shadow kept translucent). Timer, panel, code tile, empty slot, lock, ribbon and flags are loaded in `UI_ART` but not shown yet (lobby and result panels later).
- Tests that every backdrop and UI object exists and is a real transparent PNG.
### Changed
- Home buttons, game picker (tiles on pedestals, difficulty badges with selected ring) and HUD nameplates now use the new art. Text over the slanted plates is a plain placeholder for vito to restyle. The Adu Tap tile and fifth pedestal are not used yet.

## 2026-12-10 (GDD v3 pass, clock rebuild, review fixes, Phase 1 Task 1)
### Changed (GDD v3 pass on the v0 prototype)
- Score caps with early finish: each game has `scoreCap`; reaching it ends the round for both players and scores are clamped to it. Balloon and Ladder now last at most 10 s (caps 6 pops / 45 rungs), Odd cap 10 correct. `maxScore` is renamed `scoreCap`. Cap numbers are first guesses for vito to tune.
- Tap-rate limit: local taps above 15 per second are dropped (small burst of 3 allowed for multi-finger), new `TapLimiter` used by `Round`.
- Scores are hidden while playing (no numbers in the lanes, only progress), then revealed side by side with a 2.5 s count-up and a small slam (`src/ui/reveal.ts`), then the result panel.
- CPU opponent is named Ilham (one i18n string `cpu.name`); the player gets a default name `Penantang-NNNN`. HUD shows both names.
- CPU acts more human: it hesitates now and then, and the ladder CPU sometimes taps the same side twice.
- Home screen after the title: "Main Sendiri" goes on to mode select; "Lawan Teman" shows "Segera hadir!" until online play exists. Plain placeholder buttons, look is vito's call.
- Phase 1 plan revised to GDD v3 and vito's answers (rematch votes must match, host disconnect sends everyone to the title) (names, caps and `atMs` for early finish, 60 s reconnect pause, host-only game pick and rematch, solo needs no room code).
- Clock stopper rebuilt to vito's description (Hyper Bishi Bashi style): the hand runs one "hour" from 00:00; whoever stops closer to 01:00 wins a point (01:59 beats 01:51), then 01:00 to 02:00 and so on. Each hour is faster (2.6 s, then x0.82 each round, floor 0.45 s). Ends at 5 round wins or 20 s. A lane that never stops loses the round. The opponent's stopped hand is hidden until the round is shown (otherwise the second player could copy it). The old instant-tap exploit is gone by design (the target is at the end of the lap). All numbers are first guesses to tune.
- Tests: 143.
### Changed (code review and architecture)
- Code-quality review fixes (`/thermo-nuclear-code-quality-review`), behaviour unchanged:
  - `Match` takes `opponents: (def, stage) => Opponent | null` (default `cpuOpponents(difficulty, seed)`) instead of a three-way `opponent` option, so every stage gets a fresh opponent adapter; removed the non-null assertions and added `Match.activeDef`, which replaces three "tie-breaker or main game" conditionals in the renderer.
  - `main.ts`: one `show(screen)` function toggles the panels instead of each screen hiding the others by hand; the difficulty key is a typed map instead of a string cast.
  - Clock stopper now extends the shared timed-game base instead of re-implementing scores/elapsed (about 12 lines removed).
  - `parseClientMessage` rejects over-long strings before encoding them.
  - Tests: 117 passed.
### Added
- Phase 1 Task 1: `src/net/protocol.ts`, the client/server message types and `parseClientMessage` (rejects bad JSON, over 2048 bytes, unknown types, bad fields, scores that are negative or not whole numbers, taps outside the lane, bad room codes). Room codes use 23 letters without I, O, L. 12 new tests (115 total).

## 2026-12-10 (architecture refactor, Phase 1 plan)
### Changed
- Architecture refactor (review candidates 1 and 2), behaviour unchanged for players:
  - Each mini-game module now owns its CPU brain (`cpu`), score ceiling (`maxScore`) and view type. `src/core/cpu.ts` is gone; shared helpers are in `src/core/games/cpu-kit.ts`; `oddIndex` is exported from the odd-one-out module.
  - `Match` is now built from `Round` (flash card plus fixed steps, `src/core/round.ts`), an `Opponent` adapter (CPU today, remote online) and a `Verdict` adapter (`src/core/verdict.ts`: local comparison today, server online). New options `localLane`, `opponent`, `verdict`; new phase `waiting` while a verdict is pending. `CpuBrain` is renamed `Opponent`.
- Tests: 103 (was 88), including a test that no superhuman player can beat a game's `maxScore`.
### Added
- `docs/superpowers/plans/2026-12-10-phase1-online-1v1.md`: Phase 1 (online 1v1) implementation plan, 8 tasks, waiting for vito's review. No Phase 1 code yet.

## 2026-12-10 (title, mode select, art)
### Added
- Mode select screen using vito's art (`public/mode-select.png`). Left board (Main Bebas / Free Play) opens the game menu. Right board (Petualangan / Adventure) is locked: tapping it shows a "Segera hadir!" / "Coming soon!" toast. Flow is now title, mode select, game menu.
- Flash-card intros and split-screen backdrops from vito's art for all four games and the tie-breaker (`public/art/*-intro.png`, `*-bg.png`), wired through an art manifest (`src/ui/art.ts`) with a test that every game has both files. Plain placeholder countdown in the bottom-right of each card. Art text is Indonesian only.
- Tie-breaker now gets its own 3 s flash card (Adu Tap) before the 5 s mash, new phase `tiebreak-intro`.
- Placeholder shapes are drawn on top of vito's backdrops; some overlap the art (for example the odd-one-out grid extends past the art's band). Layout to be decided by vito.
- All art moved into `public/art/`. Art is about 14 MB of PNG in total, which is heavy for mobile; suggest WebP conversion later (vito's call, originals untouched).
- i18n keys mode.free, mode.adventure, mode.soon. 88 tests in total.
- `@types/node` dev dependency for the art manifest test.
- Title screen using vito's art (`public/title.png`, untouched). An invisible tap target sits over the "Main Yuk!" pill in the art and opens the game menu. The art's text is Indonesian only (no English version yet).
## 2026-12-10 (design interview)
### Changed
- docs/GDD.md is now the master GDD (v3), merged from vito's design interview and the v2 GDD. Changes of rules vs v2: no points in Adventure (hearts decide, mash tie-breaker on a tie), score cap per mini-game with early finish, hidden score until a 2-3 s reveal, full-screen shared-screen games, Ilham as the silent default CPU, 3D isometric look, SFX only.
### Notes for vito
- Docs only; no code changed. Build-change requests from your prototype feedback are in GDD section 13.

## 2026-12-09 (v0 prototype)
### Added
- v0 prototype scaffold: TypeScript + Vite + Vitest (`npm test`, `npm run typecheck`, `npm run build`).
- `src/core` (no DOM): seeded RNG, fixed-timestep stepper (16 ms), Match state machine (3 s flash-card intro, play, 5 s mash tie-breaker, result), CPU brains with Easy/Normal/Hard, ID/EN dictionary (Indonesian default).
- 4 placeholder mini-games: Letuskan Balon (tap mash), Panjat Tangga (alternate left/right), Hentikan Jarum (timing), Mana yang Beda? (odd one out), plus the mash tie-breaker.
- `src/ui`: landscape split-screen canvas, plain flat-colour placeholders, menu (game, difficulty, language), result screen, control hint every round, tap to lane mapping.
- 77 tests, written before the code they cover.
- GitHub Actions CI (`.github/workflows/ci.yml`): type check, tests and build on every push and pull request.
### Fixed
- Hentikan Jarum: tapping the instant a round started gave a perfect score (spamming scored 300/300). The hand now starts each round at a seeded offset, same for both lanes.
### Notes for vito
- All looks are plain placeholders; no audio yet (needs your call on the asset manifest and sounds).
- Free Play only, 1 vs CPU, P1 on the left. No hearts or points yet.

## 2026-12-09 (update)
### Changed
- ROADMAP.md: net model now trusts client-reported scores, fixed-timestep sim, server-synced start time.
- Renamed working title to "Mainan Gabut" across README and docs; RISKS.md name row updated.
- Adventure target length set to 10 to 15 minutes, starting at 10 stages.

## 2026-12-09
### Added
- docs/ROADMAP.md: architecture and new phase plan (prototype, online 1v1, Adventure, Android, content).
- docs/RISKS.md: legal and long-term risk review.
- docs/decisions/0001-html5-capacitor.md: engine decision (one HTML5 codebase, Capacitor for Android).
### Changed
- docs/GDD.md rewritten for the new vision: own-phone landscape split screen, Free Play and 10-stage Adventure with hearts and free revival, free-touch controls, flash-card intros, ID/EN.
- README.md updated.
### Removed
- docs/IMPLEMENTATION_PLAN.md (old Godot-port plan, replaced by ROADMAP.md).
