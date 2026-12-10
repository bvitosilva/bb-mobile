# Patch notes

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
