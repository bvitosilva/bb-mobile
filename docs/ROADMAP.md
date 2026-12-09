# Roadmap and architecture (v2)

Status: planning only. No code until the grill and architecture review are done.

## Architecture
- **Shared core (JS modules, no DOM)**: `MatchManager`, mini-game logic, seeded RNG, scoring. Runs on both phones and on the server.
- **Renderer/input layer (browser)**: draws one lane per player and maps touch to abstract inputs. Kept separate so the 2D look can later be swapped for 3D.
- **Relay server (Node + WebSocket)**: room codes, message passing, stage-result authority, reconnect handling. Never renders.
- **Net model**: no frame sync. Each phone simulates locally from a shared seed with fixed-timestep logic, and reports its final score; the server trusts reported scores and only compares them (decided with vito; add verification only if public rankings ever exist). The server sends a start time and phones sync clocks to it so both start together. Disconnect: stage pauses 10 s, then the remaining player wins and may continue vs CPU.
- **i18n**: single dictionary, `id` default, `en` toggle.
- **Placeholders**: shapes and generated beeps behind an asset manifest so vito's final art/audio drops in without code changes.

## Phases
0. **Prototype**: single device, 1 vs CPU, landscape split screen, Free Play, 3 to 4 placeholder mini-games, flash-card intro, ID/EN toggle. Includes a latency check on a low-end Android phone (mash rate, rhythm accuracy).
1. **Online 1v1**: relay server, 4-letter room codes, seeded stages, remote player replaces CPU, disconnect handling.
2. **Adventure mode**: 10 stages, hearts, revival prompt, points, results.
3. **Android app**: Capacitor wrapper (orientation lock, keep-awake, haptics), then store release.
4. **Content and polish**: more mini-games from the ideas thread, vito's final art/audio, optional toy-theater intros, 3D exploration.

## Next gates (agreed with vito)
- `/grill-with-docs`-style review of this plan.
- Architecture review before any code.
- Patch notes collected in `PATCH_NOTES.md`; commits only on vito's mark.
