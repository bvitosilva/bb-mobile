# Mainan Gabut: Master Game Design Document (GDD v3)

Master GDD, kept up to date as the game develops (vito's request, 2026-12-10). Built from the design interview; to be merged with the repo docs (docs/) once the interview is finished. vito's words are decisions; anything marked **Claude proposal** is not decided.
Lenses cited from Schell, *The Art of Game Design*; Rouse, *Game Design: Theory & Practice*; Rogers, *Level Up!*.

## Summary: the ten rules that matter most
1. Mainan Gabut is a quirky 1v1 party game (friend or Ilham the CPU) on your own phone. Pick up and play in minutes.
2. Every mini-game: one verb, readable in 2 s, short, a score cap, a surreal payoff that grows toward a tense finish.
3. Layouts: split screen (own lane) or full-screen shared (first correct wins, same luck for both).
4. Rounds are hidden-score until a 2-3 s reveal. The loser gets a funny punishment. Opponent lane is always visible.
5. Between games it is instant: ~3 s, unskippable flash card, no roulette. Game-show look and SFX.
6. Adventure: random, no repeats, 10 stages, 3 hearts, most hearts wins, tie goes to the mash tie-breaker. No points.
7. Humor: Indonesian daily life (Jakarta, 18-35), government frustration kept legally safe. Never SARA. No real-politician look-alikes.
8. Fair play: tap-rate cap, server-judged races, no ads, no in-app purchases, privacy-light.
9. Playable on mute, colorblind-safe, two-handed.
10. Web first, friends-only Android APK next, then Play Store. 3D isometric look later.

## Already settled before this interview
Own phone each, landscape, P1 host left / P2 right, free-touch controls with a hint each round, flash-card intros, Free Play first, Adventure 10 stages / 3 hearts / one optional free revival, Indonesian default + English toggle, Jackbox-style room code, HTML5 first then Android.

## 1. Essential experience (Lens #1)
- A pick-up-anytime party "board game" on your own phone: friends in one living room, in different houses, or a 9-5 worker alone vs CPU on a break.
- Join any time by room code, web first, free Android app later. More than 2 players maybe in the future.
- Must feel buttery smooth. No lag except unavoidable network delay.
- Mini-games are about relatable Indonesian life (macet, sawit, bad government, Indonesian food). The win condition for the product: players retell a specific element to peers, who then try it.

## 2. Tone and the share moment (Lenses #2, #69)
- Every mini-game should have a surreal, escalating payoff. Reference: Perm Mania (Hyper Bishi Bashi): quirky sound, funny music, the hair grows with every on-beat hit until it covers the screen.
- Hard rule: no SARA (suku, agama, ras, antargolongan), ever.
- Satire target: incompetent government, a shared frustration, but kept **super safe legally**.
- Setting: Jakarta-centric, for ages 18-35, reflecting their social media era.

## 3. Fun and competition (Lenses #3, #17, #34, #38)
- Feelings to aim for: laughing at each other, and the sweat of a close finish (tension rising exponentially toward the end). Serious competitiveness is set aside for now.
- Mix of pure-skill games and luck games (e.g. dice). No comeback or rubber-band mechanics: it's for fun.
- Always 1 vs 1 (player or CPU). No team-ups.

## 4. Playing anytime (Lens #39)
- No friend online: play the CPU. Ghost runs are a fallback only if CPU is hard to do (also useful for solo testing of stages).
- Session: 5-15 minutes, up to ~30 if hooked, depending on mode.
- Between games: Bishi Bashi snappiness, rapid fire. ~3 s budget (about 1 s result, about 2 s flash card). Flash card is not skippable; either player can open the pause menu.

## 5. Coming back (Lenses #40, #44, #49)
- Reasons to return: hone skill, explore mini-games, play someone else. Regular updates add mini-games.
- Later, not now: win/loss vs friend, unlockables, daily challenges, leaderboards.
- Name + avatar (Jackbox-style, Animal Crossing inspired): planned for the Android/iOS stage.
- Now: a working core game.

## 6. Anti-goals (Lens #12)
- Cheating or tool-assisted play (fair play is a rule).
- Ads (none, at least for now). Pay-to-win: hard no.
- Toxic chat: moderation later.

## 7. Inside a round (Lenses #41, #57, #61)
- Every game ramps up; the last seconds are the peak, marked by intense music and a countdown. No screen shake.
- Score is hidden during play and revealed on the results screen.
- Losing is funny: the loser gets a cartoon punishment (something falls on their head, or anything surreal).
- The opponent's lane is always visible live.

## 8. Adventure flow (Fall Guys inspiration)
- Stages are random, rotating mini-games, Fall Guys style. No repeats within a run. No special boss game for now.
- The mini-game pool will grow with updates.
- No roulette or "next game" reveal: go straight to the next stage.
- Framing: TV game show (Fall Guys-style show feel).
- Adventure result: the player with the most hearts wins; a tie goes to the 5 s tie-breaker. Points exist for the show feel only for now (Claude: decide their role later).

## 9. Mini-game mix and layouts (Lenses #35, #34)
- Hands vs head: 50/50 for now, tune later.
- **Core design change:** two layouts.
  - Split screen (current): each player has a lane.
  - Full screen shared: both phones show the same board; first player to answer correctly scores. Used for luck and quiz games like dice. Luck is identical for both players (same seed).
- Backend note (Claude): "first correct" across two phones must be judged by the server with the room's synced clock, so network lag doesn't decide the winner.

## 10. The CPU
- A character with personality named **Ilham** (placeholder name; must be easy to rename, so it lives in one config/i18n string).

## 11. Mini-game checklist (Lens #13, #42)
Every mini-game should have: one verb; understood from the flash card in ~2 s; 5-20 s long; relatable (Jakarta first, not strictly); satire-safe; a growing surreal payoff; fun to lose.

## 12. Fair play and legal safety (Lens #30)
- Server trusts phone scores until leaderboards. Cheater detection later.
- Anti auto-clicker as soon as possible: cap taps at a humanly possible rate (~15/s, Claude proposal for the number).
- Satire: avoid the labels "anggota dewan", "ormas", "pejabat". Fictional buildings that hint at real ones; a DPR silhouette with slight modifications is OK.
- RESOLVED: no look-alike of a real politician. Use outfit/colour hints on an invented character (e.g. pink trousers on a golf course) instead of a face or silhouette of a real person.
- RESOLVED: the besi-theft game uses a generic *gelandangan* (homeless scrap thief) with no ethnic markers (no clothing, accent or look tied to a suku). The premise is "nyuri besi". Game variants vito floated: find the besi (Where's Waldo), swipe trash to find besi, or snatch besi before getting caught.
- New game idea from vito: golf-style precision/timing game, perfect timing = hole-in-one, with the pink-trousers official gag.
- Rule for all games (vito): every mini-game gets a **score cap** so game length is balanced: not as long as the current Ladder, not as short as the current Clock.

## 13. Prototype feedback (change requests for the build thread, not applied)
- Balloon (Letuskan Balon) and Ladder (Panjat Tangga): fine; multi-finger tapping allowed. Add a max score so the round can end early; round length 10 s.
- Clock (Hentikan Jarum): vito's favorite and closest to the vision (exponential speed-up). Clock must always start at 00:00; make the stages longer, it ends too soon now.
- Odd one out (Mana yang Beda?): fine, real art later.
- Reskins decided later, after the design is set.

## 14. Show framing, audio and feedback
- Look/sound: quirky game show. References: Masquerade (Japan), Wipeout, Family 100, Clubhouse Games SFX. Fun, quirky, simple, playful. vito makes the audio.
- Ilham: the only opponent. No voice, no talking, no host or narrator, no personality for now. Default NPC. SFX only.
- Results reveal: 2-3 s, scores shown side by side (Claude proposal accepted: count-up/slam). Can be tuned.
- Haptics: only on big moments, not every hit.
- Hands: always two-handed. A one-handed mode is a later idea.

## 15. Shared-screen games (rules)
- Wrong answer = short lockout (like the Bishi Bashi dice game): one chance, then you can try again on the next draw.
- Ends by a mix of first-to-N points and most points before the timer ends.

## 16. Lobby and onboarding
- Flow: host opens the game, enters Free Play or Adventure, gets a room code and shares it. Friend joins by code. Host presses Start, short countdown, then the game starts. Simple, Among Us lobby as inspiration.
- Free Play: only the host picks the mini-game.
- No tutorial or practice round: go straight into a match, learn by playing (flash card and hint only).
- Pause: freezes both phones. No limit for now (friends only).

## 17. Round, score and match rules (batch 4)
- Every mini-game has a score cap, easy to tune per game. Hitting it ends the round early for both players; the other lane does not wait. If both hit the cap, the faster one wins.
- Target (Claude proposal): ~12 s typical, 8-20 s range; Balloon and Ladder ~10 s with cap.
- Points are cut from Adventure. Only per-game scores remain. Hearts decide the match.
- A stage lost = exactly 1 heart. At 0 hearts, the losing player chooses: free revival or end the match.
- Equal score at the end of a stage: the 5 s mash tie-breaker (Adu Tap).
- After a match: host decides rematch ("Main lagi") or back to lobby, as in Clubhouse Games. The opponent can only leave or vote for rematch. Games are reshuffled on rematch.
- Free Play: after a game, return to stage/mini-game selection.
- Connection: small lag is compensated and play continues. If the connection is lost, the match pauses for up to 1 minute for a reconnect; otherwise everyone returns to the lobby.
- CPU: the player picks Easy/Normal/Hard. The CPU makes human-looking mistakes, like in Bishi Bashi.

## 18. Accessibility and platform
- Rule (for now): the game is fully playable on mute. Every audio cue has a visual cue (learn from Fall Guys).
- Colorblind safety: color-based games must also differ by shape or pattern.
- Odd-one-out art: vito supplies handmade images later. Simple idea: one ugly face among normal faces; or a bowl of bakso among fruits.
- No PWA. Target is the Android app. vito wants Animal Crossing-style **3D elements soon** (characters, 3D animations). Backend/rendering note (Claude): keep rules and rendering separate, as already done; 3D likely means adding a 3D renderer (e.g. Three.js) inside the same HTML5 + Capacitor shell. To be reviewed in the engine thread when 3D work starts.

## 19. Launch roster (vito's picks, 15 games)
In the build now: Letuskan Balon (Balloon), Hentikan Jarum (Clock, vito's favorite), Panjat Tangga (Ladder), Mana yang Beda? (Odd).
Next, with placeholder art: 
- Hujan Sawit (raining sawit; belly-expanding payoff)
- Roach spray, reskinned as rats, or "smash the squirrel" arcade style
- Jump for the meat
- Shake the can to outer space, maybe a protein shaker that bursts out of a stylized bodybuilder's mouth
- Hyper pie throw
- Dice game (full-screen shared)
- Facing which way? (full-screen shared)
- Traffic light, named "Klason Lamer"
- Frozen yoghurt toppings, named "Mukbang Froyo"
- Maling Besi (generic gelandangan scrap thief)
- Golf (precision timing, invented official with pink trousers)
Not in the first roster (vito's list, later): magician girl, rod shaker, super dribbler, last star collector, death conveyor belt, circle what's correct, spaceship warp, UFO, burgers, face complete, mechanical pencil, collect stars.

## 20. Flow, updates, business, privacy (batch 5)
- Adventure length: 10 stages is fine for now ("short runs"), even though the long-term target is a full Fall Guys-style show of 10-15 min. Expand later.
- Difficulty ramps only inside a game (slow start so the player adapts, dramatically faster at the end, as in Clock). No difficulty rise across stages.
- Home flow: after the title, pick "Main Sendiri" or "Lawan Teman". Main Sendiri goes straight to mode selection against Ilham (no room code). Lawan Teman goes to the lobby with a room code.
- Default names: "Penantang-5780" style (random number). Typed name and avatars come later.
- Lag fairness in shared-screen games: server judges by each phone's time since the same go signal, corrected for measured lag. Invisible for now.
- Updates: about 4-8 new mini-games every 2-4 weeks, depending on player numbers. Each new game gets an in-game announcement.
- Release: friends-only APK first, then Play Store. No ads. **No in-app purchases, ever.** A support/donation button may come later.
- Product focus (vito): one perfect, relatable mini-game that spreads organically on social media and in real life, so people get curious and play. Polish that first.
- Visual direction: 3D isometric look like Clubhouse Games and Animal Crossing. vito supplies 3D models and animations.
- Transitions between game sections: required. vito will show how they should look later.
- Privacy and Terms (Claude owns): collect only what is needed to run and refine the game (no unnecessary data). Draft a Privacy Policy and Terms of Service before the Play Store release. Claude proposal: aim to comply with Indonesia's UU PDP (Law 27/2022); get a lawyer to review before publishing; keep no chat logs and no personal accounts at first.

## 21. Carried over from the v2 GDD (still valid)
- Working title "Mainan Gabut" needs a trademark check before release. Original game: no names, characters, art, audio or mini-game concepts taken from any existing game.
- Indonesian by default, English toggle any time (including from the pause menu). All strings in one dictionary file; no text baked into images.
- HTML5 first, Android later via Capacitor (see decisions/0001-html5-capacitor.md). Jackbox-style 4-letter room code or link; the CPU obeys the same input rules as a human.
- Free touch inside your own lane. A small control hint is shown every round. Tilt is optional and never required.
- Flash-card intro of about 3 s: title, big verb, looping demo.
- Ownership: Claude owns backend and engine code. vito has final say on interface, look, feel and how games play; Claude proposes, vito decides.
- Art and audio in the repo are placeholders until vito supplies final assets.
- Superseded by this document: the v2 art direction (side-view 2D diorama, announcer callouts) is replaced by section 20 (3D isometric look) and section 14 (SFX only, no voice); Adventure points and "higher points win" are replaced by section 17 (hearts only).
