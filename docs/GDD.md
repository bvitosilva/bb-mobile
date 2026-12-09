# Game Design Document (v2, reset 2026-12-09)

Working title: **Mainan Gabut** (name chosen by vito; still needs a trademark check before release). An original 1v1 arcade party game for phones, inspired in spirit by fast micro-game compilations. Not a clone: no names, characters, art, audio or mini-game concepts are taken from any existing game.

## Pillars
1. **Zero-barrier onboarding.** Every mini-game is understood in under 3 seconds: bold icon, one verb, looping demo.
2. **Tactile input intensity.** Mashing, alternating taps, precision stops, rhythm, swipes, holds. Physical effort over rule memorisation. Phone sensors (haptics, optional tilt) are bonuses.
3. **Absurdist comedy.** Visual humour, surreal scenarios, exaggerated faces.
4. **Breakneck pacing.** No downtime: victory fanfare rolls straight into the next challenge.

## Audience
Indonesian millennials and Gen Z; casual party groups, couch gatherings, arcade fans. 1 to 2 players. Genre: arcade party / mini-game compilation.

## Language
Indonesian by default, English toggle available at any time (including mid-match from the pause menu). All strings live in one dictionary file; no text baked into images.

## Platform and flow (decided with vito)
- HTML5 first, installable later as an Android app (Capacitor). See [decision 0001](decisions/0001-html5-capacitor.md).
- **Each player uses their own phone, landscape.** Every phone shows the same split screen: **Player 1 on the left, Player 2 on the right.** Player 1 is always the host.
- Jackbox-style join: host creates a room and shares a 4-letter code (or link); the second player opens the site and types the code. No shared TV screen.
- **1 vs CPU** uses the identical layout. CPU levels: Easy, Normal (default), Hard. The CPU obeys the same input rules as a human.
- Controls: **free touch inside your own lane** (tap, mash, swipe, drag, hold, release). Each mini-game shows only the controls it uses, plus a **small on-screen control hint during every round**. Tilt (gyro) is optional and never required.

## Stage structure (every mini-game)
1. **Quirky intro title** + rules (flash card, about 3 s): title with exclamation marks, big verb, looping animated demo. A toy-theater skit intro is a later add-on.
2. **Frantic execution**, 10 to 30 s, both players simultaneously, own lane each.
3. **Tie-breaker** if tied at timeout: 5 s tap-mash sudden death.
4. **Result**: winner, points / heart change, then straight into the next stage.

## Modes
- **Free Play (build first).** Host picks any mini-game from a card grid (or Random). One stage, 1v1. No hearts, no points.
- **Adventure (later).** Target length 10 to 15 minutes. Start with 10 randomly drawn stages (no repeats until the pool runs out), then tune the count up if matches run short. Each player has 3 hearts. The loser of each stage loses a heart. Winning a stage awards base points plus a performance bonus (values tuned later). At 0 hearts a prompt offers a **free revival** (refills to 3 hearts, once per match, no point cost); declining ends that player's run. After all stages, the player still alive wins; otherwise higher points win.

## Mini-game archetypes (catalog lives in the ideas thread, not here)
- Pure speed / mashing: alternate two zones fast.
- Precision timing: stop at an exact cue or alignment window.
- Spatial aim and launch: time presses to align trajectory and power.
- Reflex sorting: match incoming colour/direction cues to left / centre / right.
- Arena survival / sumo: mash to push rivals out or pass hazards before detonation.
- Toddler-style sensory-motor play: stacking, shape sorting, pouring, poking, squishing, pop-the-bubble.

## Art and audio direction (vito designs; placeholders for now)
Warm sunlit diorama of handcrafted toys and felt boards, shallow depth-of-field blur on active pieces, exaggerated expressions, bold game-show energy. Clean uncluttered HUD, minimal and modern (Clubhouse-Games-like in cleanliness only; no assets or layouts copied). Fixed side-view 2D camera, split into lanes. Upbeat synth carnival music, slapstick foley, loud announcer callouts that escalate in the last 5 s. **All art and audio in the repo are placeholders until vito supplies final assets.**

## Ownership
Claude owns backend and engine code. vito has final say on interface, look, feel and how games play; Claude proposes, vito decides.
