# Patch notes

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
