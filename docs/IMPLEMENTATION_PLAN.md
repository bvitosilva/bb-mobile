# Implementation Plan: Bishi Bash Mobile (Phase 0 HTML5 Prototype → Phase 1 Godot 4)

## Goal Description

Build **Bishi Bash Mobile**, a 2-player *Bishi Bashi Special*-inspired 2D party game, stored in your **GitHub repository** so you can access and continue building it from anywhere in the cloud:

- **Phase 0 (First Build — HTML5 Prototype):** A zero-build, pure HTML5 + CSS + ES-Module JavaScript prototype in `prototype/` (playable immediately in PC browsers, Android Chrome, and **GitHub Pages**). Its classes (`MatchManager`, `MiniGameBase`, `CpuBrain`, `AssetLoader`, `ArcadeButtonBar`, and all 8 starter mini-games + Tie-Breaker) mirror the exact Godot 4 architecture 1:1 so porting to Godot requires zero redesign.
- **Phase 1 (Expansion — Godot 4 Android APK):** Port the verified Phase 0 logic & scenes into Godot 4 (GDScript) in `godot/` for native Android `.apk` export and full ~85 mini-game pack expansion.
- **Phase 2 (Online — 2P Room Code):** Add 4-letter Room Code WebSocket multiplayer across two separate Android devices.

See [GDD.md](GDD.md) for full game design rules, 60-second walkthrough, and the ~85 mini-game feasibility mapping.

---

## User Review Required

> [!IMPORTANT]
> **No Engine Install Needed for Phase 0**
> Because Phase 0 is pure HTML5/JS (no npm/bundler build step required), you can test it right away in Chrome on your laptop or Android phone—and even host it for free on **GitHub Pages** directly from your GitHub repo!

---

## Architecture Overview (1:1 HTML5 ↔ Godot 4 Mirror)

```mermaid
flowchart TD
    Title["Title Screen"] --> Lobby["Lobby Setup (Casual / Challenge 1-3 Hearts, CPU Difficulty)"]
    Lobby --> Roulette["Stage Roulette & 3s Control Prompt"]
    Roulette --> Container["MatchContainer (Side-by-Side Landscape Canvas + 3 Arcade Buttons)"]
    Container --> MiniGame["Active MiniGameBase (1 of 8 Starter Games)"]
    MiniGame --> Scoreboard["Stage Scoreboard (Cumulative Score + Hearts Update)"]
    Scoreboard --> Check{"Match Over?\n(0 Hearts or Final Stage)"}
    Check -->|No| Roulette
    Check -->|Tied Score| TieBreaker["5s Tie-Breaker Frenzy"]
    TieBreaker --> Winner["Final Champion Screen"]
    Check -->|Winner Decided| Winner
```

| Module | Phase 0 (HTML5 ES Modules) | Phase 1 (Godot 4 GDScript) | Responsibility |
| :--- | :--- | :--- | :--- |
| Match State | `prototype/src/core/MatchManager.js` | `godot/scripts/autoload/match_manager.gd` | Casual/Challenge modes, 1–3 hearts, cumulative scores, stage history |
| Registry | `prototype/src/core/MiniGameRegistry.js` | `godot/scripts/autoload/minigame_registry.gd` | Metadata, prompt text, active buttons, random non-repeating stage picker |
| Base Game | `prototype/src/core/MiniGameBase.js` | `godot/scripts/core/minigame_base.gd` | Standardized lifecycle (`start`, `update`, `onPlayerButton`, `getCpuHint`, `finish`) |
| CPU AI | `prototype/src/core/CpuBrain.js` | `godot/scripts/core/cpu_brain.gd` | Easy / Normal / Hard reaction delay, tap rate, and error simulation |
| Input Bar | `prototype/src/ui/ArcadeButtonBar.js` | `godot/scenes/ui/arcade_button_bar.tscn` | Multi-touch Red / Green / Blue buttons + PC `A`/`S`/`D` keyboard bindings |
| Assets | `prototype/src/core/AssetLoader.js` | `godot/scripts/autoload/asset_loader.gd` | Checks `assets/` for custom images/audio; falls back to placeholder shapes |

---

## Proposed Changes

### Phase 0: HTML5 Prototype (`prototype/`)

#### [NEW] `prototype/index.html` & `prototype/styles/main.css`
- Mobile-first **Landscape** viewport (`100dvh`, `touch-action: manipulation`, `user-select: none` so rapid multi-finger mashing on Android Chrome never zooms or selects text!).
- Portrait orientation guard overlay (*"Rotate device to Landscape to play"* when held vertically on a phone).
- Clean **Title Screen**, **Lobby Setup** (Casual 3/5/7/10 stages vs Challenge 1–3 Hearts, CPU Easy/Normal/Hard), **Practice Mode** (jump directly into any of the 8 mini-games), **3s Pre-Stage Control Prompt**, **Side-by-Side HUD + Split Canvas**, **Stage Scoreboard**, and **Final Champion Screen**.
- Ergonomic bottom **3-Button Arcade Bar**: Red (left thumb) + Green & Blue (right thumb) using `PointerEvent` (`pointerdown` / `pointerup`) for true simultaneous multi-touch on Android.

#### [NEW] `prototype/src/core/` (`MatchManager.js`, `MiniGameRegistry.js`, `MiniGameBase.js`, `CpuBrain.js`, `AudioManager.js`)
- `MatchManager`: Exact Casual & Challenge (1–3 hearts) state machine, `+500` stage win bonus (`+250` each on draw), cumulative score tracking, and tie-breaker detection.
- `AudioManager`: Optional Web Audio API retro arcade bleeps (countdown, button press, correct, wrong, stage win) with Mute toggle and drop-in `assets/audio/` override support.
- `CpuBrain`: Polls `activeGame.getCpuHint(1)` and triggers `onPlayerButton(1, color, true)` using Easy/Normal/Hard human-like reaction & mash profiles.

#### [NEW] `prototype/src/minigames/` (8 Starter Mini-Games + Tie-Breaker)
Each file implements `MiniGameBase` (`init`, `update(dt)`, `render(ctx, width, height)`, `onPlayerButton(playerIdx, color, isPressed)`, `getCpuHint(playerIdx)`):
1. `SodaRocket.js` (*Mash Green*): Rapidly mash Green to build soda pressure & launch altitude (`10s`).
2. `BalloonPop.js` (*Alternate Red ↔ Blue*): Rapidly alternate Red and Blue; double-tap same color stalls `0.2s`. First to 100% pops (`12s`).
3. `BurgerStacker.js` (*Sequence Match*): 5-layer color recipe (`R/G/B`); match bottom-up to complete burgers (`15s`).
4. `TotemCleaver.js` (*Reaction Match*): Chop falling Red/Green/Blue totem stack from the bottom (`12s`).
5. `UfoSnap.js` (*Reflex Spotting*): Spot colored UFOs zipping through the scan gap and hit matching button (`15s`).
6. `AfroBeat.js` (*Rhythm*): Notes drop down 3 colored tracks at `120 BPM`; hit on beat to grow placeholder afro (`15s`).
7. `CannonToss.js` (*Trajectory Timing*): Oscillating target plate; fire `Red` (Short), `Green` (Mid), or `Blue` (Long) arc (`15s`).
8. `NumberDash.js` (*Speed Puzzle*): Numbers `1..9` spread across 3 color columns (`R | G | B`); tap the column containing the next sequential number (`15s`).
9. `TieBreaker.js` (*Sudden Death*): 5-second pure 3-button tug-of-war mash if cumulative scores tie at the end.

#### [NEW] `prototype/tests/match_manager.test.mjs` (Node/Browser Automated Logic Tests)
- Unit tests verifying Casual Mode cumulative totals, Challenge Mode 1–3 heart deductions & early KO, tie-breaker triggering, and headless tick simulations of all 9 mini-game classes.

---

### Phase 1: Godot 4 Port (`godot/` — After Phase 0 Gameplay Feels Right)

Once you play and tune the HTML5 prototype on your phone:
1. Port `MatchManager.js` → `match_manager.gd`, `MiniGameBase.js` → `minigame_base.gd`, `CpuBrain.js` → `cpu_brain.gd`, and each mini-game `*.js` → `godot/scripts/minigames/*.gd` + `.tscn`.
2. Configure Godot 4 `gl_compatibility` mobile renderer, `sensor_landscape`, and Android Export Templates for standalone `.apk` builds.
3. Expand beyond the 8 starter mini-games toward the full ~85 *Bishi Bashi* roster in themed packs.

### Phase 2: 2P Online Room-Code Multiplayer
- Add a lightweight WebSocket room-code relay (`CREATE` -> 4-letter code, `JOIN` -> code) and swap `CpuBrain` for `RemotePlayerInput` so 2 players on separate Android devices see identical synchronized gameplay.

---

## Verification Plan

### Automated Tests
- Run browser/Node smoke test suite (`prototype/tests/run_tests.html` or headless browser check) verifying:
  - `MatchManager` Casual Mode scoring + tie-breaker trigger.
  - `MatchManager` Challenge Mode 1–3 heart KO logic.
  - Deterministic simulation of all 8 starter mini-games + Tie-Breaker completing cleanly without runtime errors.

### Manual Verification
1. **Desktop Browser Test:** Serve `prototype/` locally (or via GitHub Pages) and test all screens + all 8 mini-games with `A`/`S`/`D` keys or mouse clicks.
2. **Android Phone Browser Test:** Open the prototype URL on Android Chrome (rotate to Landscape), verify multi-touch on Red + Green/Blue buttons simultaneously, verify no accidental pinch-zoom or text selection during frantic mashing, and verify both Casual & Challenge (1–3 Hearts) modes play smoothly end-to-end.
