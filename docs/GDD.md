# Game Design Document: Bishi Bash Mobile (Working Title)

> [!NOTE]
> Structured after the **An Ant's Life GDD** format (Overview, Control, Scoring Systems, Sensory Feedback, Entities, Stage Breakdown, and Sixty Seconds of Play) so high- and low-level design decisions stay crystal clear without requiring coding knowledge.

---

## 1. Overview & High Concept

- **High Concept:** A frantic, humorous 2-player competitive party game for Android inspired by PS1's *Bishi Bashi Special*. Two players compete head-to-head across rapid-fire 10–15 second mini-games using only **three oversized arcade buttons (Red, Green, Blue)**. Scores cumulate stage by stage until one champion is crowned.
- **Target Platform & Phasing:**
  - **Phase 0 (HTML5 Prototype):** Pure HTML5/CSS/JS playable immediately in any PC or Android browser (including via GitHub Pages) with zero engine installs, using identical architecture so logic moves cleanly to Godot 4.
  - **Phase 1 (Godot 4 Android APK):** Full Godot 4 (GDScript) port for native Android `.apk` sideloading & expansion.
  - **Phase 2 (2P Online):** Room-code multiplayer across two Android devices.
- **Orientation:** **Locked Landscape** — both players are displayed side-by-side on screen (`Player 1` on the left, `Player 2` on the right), with ergonomic thumb arcade buttons along the bottom.
- **Player Modes:**
  - **Phase 0 & 1 (Offline):** `1P vs CPU` (playable immediately on 1 device with adjustable CPU difficulty: Easy / Normal / Hard).
  - **Phase 2 (Online):** `2P Online` on two separate Android devices via a 4-letter Room Code over a lightweight cloud relay.
- **Visual & Audio Direction (Milestone 1):** Clean, high-contrast **placeholder geometric shapes** with clear labels and animations, backed by a drop-in `assets/` folder structure so custom sprites and audio can replace placeholders anytime without modifying code.

---

## 2. Control & Human-Device Interface

Every mini-game in the entire game uses **strictly 3 arcade buttons** so players never relearn controls:

| Button | Color | Ergonomic Landscape Position | Keyboard Testing (Windows PC) |
| :--- | :--- | :--- | :--- |
| **Left / Action 1** | **Red** | Bottom-Left (Left Thumb) | `A` or `J` / `1` |
| **Center / Action 2** | **Green** | Bottom-Right Inner (Right Thumb) | `S` or `K` / `2` |
| **Right / Action 3** | **Blue** | Bottom-Right Outer (Right Thumb) | `D` or `L` / `3` |

### Interface Rules
1. **Zero Menu Clutter During Gameplay:** During a mini-game, only the two side-by-side player lanes, a top central HUD (Stage #, Timer, P1 vs P2 live mini-game score), and the 3 colored buttons are visible.
2. **Pre-Stage 3-Second Prompt:** Before every mini-game starts, a quick visual card shows:
   - Mini-game title & 1-line rule (e.g., *"Alternate RED & BLUE to pump the balloon!"*)
   - Highlighted active button icon(s) (`[RED]` `[BLUE]`)
   - Countdown: `3... 2... 1... BASH!`
3. **Tactile Feedback on Press:** Buttons visibly depress/flash on touch, with optional Android haptic pulse (toggleable in Settings).

---

## 3. Scoring, Hearts & Match Modes

Every match tracks **Cumulative Match Score** across stages. Players choose between two match rulesets in the Lobby:

### Mode A: Casual Mode (No Hearts)
- **Stage Count:** Configurable by host (`3`, `5`, `7`, or `10` stages; default `5`).
- **Elimination:** None — both players play every stage.
- **Cumulative Scoring:**
  - Every mini-game outputs a raw stage score (`0+`) for each player.
  - Stage Winner earns a **Stage Win Bonus** (`+500 pts`). Tie on a stage gives `+250 pts` each.
  - `Total Score = Sum of (Stage Raw Score + Stage Win Bonus)` across all stages.
- **Tie-Breaker:** If Total Scores are tied after the final stage, a 5-second sudden-death **Tie-Breaker Mash** decides the winner.

### Mode B: Challenge Mode (Classic Bishi Bashi Arcade)
- **Starting Hearts:** Host configures **1 to 3 Hearts** per player (default `3`).
- **Stage Penalty:** Losing a stage deducts **1 Heart** from the losing player (stage ties deduct 0 hearts).
- **Cumulative Scoring:** Raw stage scores and stage bonuses still accumulate on the scoreboard just like Casual Mode.
- **Match End Condition:**
  - A player hits **0 Hearts** → the surviving player wins immediately!
  - Or all stages in the set (`10` max) are cleared → highest Cumulative Score wins (or Tie-Breaker Mash if tied).

---

## 4. Sensory Feedback (Visual & Audio Hooks)

Because Milestone 1 uses placeholder shapes, clarity comes from strong **visual juice** and structured **audio hook slots**:

- **Visual Feedback:**
  - Screen shake on explosive actions (balloon pop, soda launch, wrong-button penalty).
  - Floating `+100` / `MISS!` / `STUN!` popups in each player's lane.
  - Color-coded progress bars, pulsing beat rings, and animated placeholder characters (squash-and-stretch rectangles/circles).
- **Audio Hooks (Ready for Custom Drop-In Files):**
  - `sfx_button_red/green/blue`, `sfx_countdown_tick`, `sfx_go`, `sfx_correct`, `sfx_wrong`, `sfx_stage_win`, `sfx_heart_lost`, `sfx_match_win`, plus per-minigame SFX & background BGM slots.
  - Silent-safe fallback if a custom audio file isn't placed yet (optional simple procedural tone toggle for testing feedback).

---

## 5. Entities & CPU AI

- **Player 1 (Local Human):** Cyan/Blue trim lane on the **Left** half of the screen.
- **Player 2 (CPU in Phase 1 / Remote Human in Phase 2):** Orange/Coral trim lane on the **Right** half of the screen.
- **CPU AI Behavior (`Easy` / `Normal` / `Hard`):**
  - Never cheats or reads inputs; uses simulated human reaction time (`ms`), mash speed (`taps/sec`), and accuracy (`%`) per difficulty tier so matches feel exciting and fair.
  - Easily swappable with `RemotePlayerInput` in Phase 2 without changing any mini-game code.

---

## 6. Sixty Seconds of Play (User Experience Walkthrough)

1. **0:00 – 0:08 (Title & Match Setup):** Player opens the app in Landscape. Taps **Play vs CPU** (or **Online** in Phase 2). Picks **Challenge Mode**, sets **Hearts = 3**, **CPU = Normal**, and taps **START MATCH**.
2. **0:08 – 0:13 (Stage 1 Roulette & Intro):** A snappy stage banner spins and lands on **"Balloon Pop"**. A 3-second visual prompt highlights `RED` and `BLUE`: *"Alternate RED & BLUE to burst!"*
3. **0:13 – 0:25 (Stage 1 Action):** Player 1 rapidly alternates left thumb (Red) and right thumb (Blue). Their placeholder balloon swells from small to huge, wobbling violently! At 9.2 seconds, *POP!* Confetti particles burst in P1's lane before the CPU's balloon finishes.
4. **0:25 – 0:31 (Stage Scoreboard):** Scoreboard slides in: P1 earns `1,000 + 500 Win Bonus = 1,500 pts` (3 Hearts); CPU earns `720 pts` and loses 1 Heart (`3 -> 2 Hearts` with a crack animation).
5. **0:31 – 0:35 (Stage 2 Intro):** Banner lands on **"Burger Stacker"**. Prompt highlights all 3 buttons: *"Match the burger layers bottom-to-top!"*
6. **0:35 – 0:50 (Stage 2 Action):** A 5-layer color recipe appears (`Red, Green, Blue, Red, Green`). P1 taps cleanly through 3 burgers, stumbles once on a wrong tap (`0.4s STUN`), while CPU finishes right behind.
7. **0:50 – 1:00 (Cumulative Totals Update):** Stage 2 results add directly onto each player's running total (`P1: 2,850` vs `CPU: 1,940`), building tension toward Stage 3!

---

## 7. Milestone 1 Mini-Games (8 Starter Pack + Tie-Breaker)

These 8 mini-games cover **all 5 core Bishi Bashi mechanical archetypes**:

| # | Mini-Game | PS1 Inspiration | Archetype | Duration | 3-Button Controls | Win / Scoring Rule |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Soda Rocket** | *Shake That Soda* | Pure Mash | 10s | Mash **Green** rapidly | Altitude reached (`m × 10` pts) |
| 2 | **Balloon Pop** | *Burst The Balloon* | Alternation Mash | 12s | Alternate **Red ↔ Blue** (same key twice stalls 0.2s) | First to 100% pop + time bonus (`max 1500`) |
| 3 | **Burger Stacker** | *The Big Hamburger* | Sequence Match | 15s | Match recipe colors (**Red / Green / Blue**) bottom-up | `+100` per burger + `+20` per layer (`0.4s` stun on miss) |
| 4 | **Totem Cleaver** | *Totem Pole Cleaver* | Reaction Match | 12s | Tap **Red / Green / Blue** matching bottom block | `+25` per block chopped (`0.4s` stun on miss) |
| 5 | **UFO Snap** | *Is That A UFO?* | Reflex Spotting | 15s | Press **Red / Green / Blue** matching passing UFO | `+200` + speed bonus per catch; `-50` on false press |
| 6 | **Afro Beat** | *Perm Mania* | Rhythm / Beat | 15s | Hit **Red / Green / Blue** when note hits ring | Perfect `+100×combo`, Good `+50` (grows placeholder afro) |
| 7 | **Cannon Toss** | *Uncle Launcher* | Trajectory Timing | 15s | **Red**=Short, **Green**=Mid, **Blue**=Long shot onto moving plate | Bullseye `+300`, Edge `+150`, Miss `0` |
| 8 | **Number Dash** | *Step on 1 Thru 9* | Speed Puzzle | 15s | Tap column (**Red / Green / Blue**) holding next number `1..9` | `+100` per number + clear bonus (`+300`) |
| TB | **Tie-Breaker Frenzy** | *Tie Breaker* | Sudden Death | 5s | Mash **any** Red/Green/Blue button | Tug-of-war bar; higher tap count wins match |

---

## 8. Feasibility Study: Adapting All ~85 *Bishi Bashi Special* Mini-Games

Based on research into *Super Bishi Bashi* and *Hyper Bishi Bashi* (~85 mini-games on PS1), **~95% of them map cleanly** into our 3-button side-by-side 2D framework using the 5 archetypes above plus a **2-Button Move + 1-Button Action** pattern (`Red = Left, Blue = Right, Green = Action`):

- **Pack 2 Candidates (Mashing & Reflex):** *Car Destroyer* (Breakout: Red=Left, Blue=Right, Green=Boost), *Eat-o-rama / Super Gulper* (Mash + swallow timing), *Mechanical Pencil Basher* (Mash without snapping lead), *Hyper Pie Throw* (Green=Run, Red/Blue=Throw), *Yes or No* (Red=No, Blue=Yes quiz/reflex).
- **Pack 3 Candidates (Timing & Rhythm):** *Martian Pinball* (Red=Left Flipper, Blue=Right Flipper, Green=Bump), *Horse Speeder* (Green=Gallop speed meter, Red/Blue=Dodge lanes), *Dancing Stage* (3-lane rhythm), *Jump for the Meat* (Hold Green to charge pogo jump), *Punch or Dodge* (Red=Dodge, Green=Block, Blue=Punch).
- **Pack 4 Candidates (Memory & Puzzle):** *Uncle Bean* (Red=Left, Green=Center, Blue=Right lane catch), *Wonder Oven* (Recipe ingredient select), *Facial Slot Machine* (Red/Green/Blue stop each reel), *Dice, Dice, More Dice* (Pick highest/matching die lane), *Arrow Basher* (3-color directional reflex).
- **Adaptations Needed (~5%):** PS1 *Handle Champ* steering-wheel mini-games require mapping wheel rotation to `Red = Turn Left / Blue = Turn Right / Green = Gas`, which plays well in 2D once adapted.

---

## 9. Drop-In Custom Art & Audio Replacement Guide (Future)

Every mini-game reads optional custom assets from a predictable path before falling back to placeholder shapes:
```text
assets/
├── ui/                 # custom buttons (btn_red.png, btn_green.png, btn_blue.png), title_bg.png
├── audio/
│   ├── sfx/            # countdown.ogg, win.ogg, wrong.ogg, button_press.ogg, etc.
│   └── bgm/            # lobby.ogg, stage_fast.ogg, results.ogg
└── minigames/
    ├── soda_rocket/    # can.png, bg.png, sfx_shake.ogg, sfx_launch.ogg
    ├── balloon_pop/    # balloon.png, pump.png, sfx_pump.ogg, sfx_pop.ogg
    └── ...
```
Replacing any placeholder later is as simple as dropping an appropriately named `.png` or `.ogg`/`.wav` into the matching folder.
