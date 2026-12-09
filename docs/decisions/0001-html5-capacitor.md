# Engine choice: Godot port vs one HTML5 codebase (Dec 2026)

## Recommendation
Drop the Godot 4 port. Build one HTML5/JS codebase that runs in the browser (GitHub Pages) and ships to Android wrapped with Capacitor (v8 is current). Reorder the phases so online 2P comes right after the prototype, and the Android wrapper comes last.

Revisit Godot only if Phase 0 fails a concrete test on a cheap Android phone: tap latency during mashing feels laggy, or the rhythm game can't stay on beat.

## Why, for a game focused on 2-player online play
1. **One set of game logic, on both clients and the server.** Online play needs both phones (and ideally the relay server, to settle who won a stage) to run the same rules. With JS, the Node relay can import the same `MatchManager` and mini-game modules. With Godot, the rules live in GDScript on the clients and the server would be a third codebase or a headless Godot instance.
2. **A friend can join from a link.** Send a room code URL and they play in the browser, no APK install. With the Godot plan, web players need a Godot web export (works on GitHub Pages since Godot 4.3, but it is a multi-MB WASM download and slower to start).
3. **No double work.** The current plan writes all 8 starter games in JS, then rewrites them in GDScript. Every tuning change during the port has to be made twice. With one codebase the prototype simply becomes the game.
4. **The game is light.** 2D, side-by-side canvas, 3 buttons, 10 to 15 second rounds. That is well within what a Canvas 2D page in Android's WebView handles at 60 fps.
5. **The online model is simple either way.** Don't sync frames. Each phone runs its own copy of the mini-game from a shared seed, sends button presses or score updates through the relay, and the relay decides the stage result. That design is engine-neutral, so Godot's built-in multiplayer API doesn't buy much here.

## What you give up (tradeoffs)
| | One HTML5 codebase + Capacitor | Keep plan: HTML5 then Godot 4 |
|---|---|---|
| Codebases to maintain | 1 (plus a thin relay that reuses it) | 2 after the port (JS prototype is thrown away) |
| Web play / join by link | Native, instant | Needs Godot web export, heavier load |
| Android touch + audio latency | WebView adds a little; needs testing for rhythm game | Best |
| Performance headroom for rich art, particles, many sprites | Enough for this style, less headroom | More headroom |
| Tooling for animation/scenes | Code only (or add a library like PixiJS later) | Godot editor, scene tree, animation tools |
| APK size | Small (a few MB) | Larger (Godot runtime, ~20+ MB) |
| Play Store / native features (haptics, keep-awake, orientation lock) | Capacitor plugins | Built in |
| Time to first online match | Shorter | Longer (port first) |

The biggest real risk of the HTML5 route is input and audio latency in the WebView. It matters most for AfroBeat (rhythm) and mashing games. Mitigations: use `pointerdown` (already planned), schedule rhythm notes off the Web Audio clock instead of frame time, and judge timing with a looser window. For online play, network latency (50 to 150 ms) is bigger than WebView latency anyway, which is why each phone should simulate locally.

## Suggested plan changes (not made yet)
- Phase 0: HTML5 prototype as planned, plus a 15-minute latency check on a low-end Android phone (mash rate, rhythm accuracy).
- Phase 1: Online 2P. Node WebSocket relay with 4-letter room codes, shared game modules, `RemotePlayerInput` in place of `CpuBrain`, seeded RNG so both phones see the same stage order and patterns.
- Phase 2: Android app via Capacitor (orientation lock, keep-awake, haptics), then Play Store.
- Remove the Godot sections and the "1:1 Godot mirror" table from the Implementation Plan and README.

Sources: [Godot web export docs](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html), [Godot 4.3 web export progress report](https://godotengine.org/article/progress-report-web-export-in-4-3/), [Capacitor support policy (v8)](https://capacitorjs.com/docs/v8/main/reference/support-policy)
