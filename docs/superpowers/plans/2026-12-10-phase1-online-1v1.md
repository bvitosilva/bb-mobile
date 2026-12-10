# Phase 1: Online 1v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two people on two phones play Free Play mini-games against each other through a room code ("Lawan Teman"), while "Main Sendiri" (1 vs Ilham, no server, no room code) keeps working as in v0.

**Architecture:** A small Node WebSocket relay owns rooms, seeds, start times and the final result. Each phone simulates only its own lane locally from the shared seed (existing fixed-timestep core) and reports its final score. The server trusts reported scores but validates their range, compares them, and runs the tie-breaker. The opponent's lane is drawn from relayed taps and is cosmetic; the server's result is the truth. All room logic is a pure `RoomManager` so it is tested without sockets.

**Tech Stack:** TypeScript, `ws` (server), existing Vite/Vitest, Playwright for the UI smoke check.

**Spec:** the master GDD v3 (`docs/GDD.md`, working copy `/mnt/project-files/design/mainan-gabut-gdd.md`, sections 9, 12, 15-17, 20), `docs/ROADMAP.md` (Net model), `docs/RISKS.md` (online abuse row), `PATCH_NOTES.md` for what v0 already does. Revised 2026-12-10 to match GDD v3.

## Global Constraints

- Room code: 4 letters, uppercase, no `I`, `O`, `L` (look-alikes), expires after 10 minutes idle.
- P1 = host = left lane (lane 0), P2 = guest = right lane (lane 1), on both phones.
- Entry (GDD 20): after the title, "Main Sendiri" goes to mode selection against Ilham with no server; "Lawan Teman" goes to the lobby with a room code.
- Names (GDD 20): default `Penantang-NNNN` (random 4 digits); no typed names or avatars yet. Names are 1-20 characters of letters, digits and `-` and are shown on the HUD and reveal.
- Free Play (GDD 16): only the host picks the mini-game; no hearts or points. After a game everyone returns to mini-game selection. Adventure (hearts, random stages) is a later phase and is not part of this plan.
- Rounds (GDD 17): each game has a `scoreCap` (already in the code). Reaching it ends the round early for both players; if both reach it, the faster one (smaller `atMs`) wins; equal scores go to the 5 s `mash` tie-breaker (Adu Tap), a tie after that is a draw. Scores stay hidden until a 2-3 s reveal (already in the code).
- Tap rate: the client already drops taps above 15 per second per lane; the server also rejects scores above `getGame(id).scoreCap`.
- Server trusts client scores (decided with vito), validates range and duplicates, judges "who finished first" from each phone's `atMs` (time since the shared go signal), never from arrival order.
- Disconnect (GDD 17): the match pauses for up to 60 s for a reconnect; after that everyone returns to the lobby. Small lag is absorbed and play continues.
- After a match (GDD 17): the host decides "Main lagi" (rematch, games reshuffled) or back to the lobby; the guest can only leave or vote for rematch, and the votes must match (see Decisions below).
- Shared-screen games (dice and similar, GDD 9, 15) are later; their messages (`answer`, server-judged by `atMs`) are designed after the first one is picked, so none are built here.
- No accounts, no chat. Opponent display name for solo is `Ilham`, defined once in the i18n dictionary (`cpu.name`).
- Fixed step stays `STEP_MS = 16`. Seeds are 32-bit unsigned integers chosen by the server.
- Indonesian default text with English toggle for every new string (i18n parity test already enforces it).
- Look and feel is vito's call: new screens use plain placeholders and are proposals. Everything must stay playable on mute with visual cues for any audio cue (GDD 18).
- Core rules and input stay free of DOM and network code.
- Already done (architecture review and the GDD v3 pass): each mini-game owns its `cpu` brain, `scoreCap` and view type; `Match` is built from `Round`, `Opponent` and `Verdict`; score caps with early finish; 15 taps/s limiter; hidden scores with reveal; Ilham, default names and human-like CPU mistakes; the home screen.

## Decisions from vito (2026-12-10)

- Rematch: the guest's vote has to match the host's. A rematch starts only when the host chooses "Main lagi" and the guest also votes "Main lagi"; if the guest leaves or votes otherwise, everyone returns to the lobby.
- If the host disconnects for good (after the 60 s window), all players are thrown out to the main menu / title screen. The guest never becomes host.
- Still open (placeholder for now): the loser's cartoon punishment inside the 2-3 s reveal.

## Review Focus

- Malformed, non-JSON, oversized (>2 KB) or unknown-type messages: connection stays up, sender gets `error`, room unaffected.
- Joining a full, unknown, expired or own room: clear error, no state change.
- Host leaves before the guest joins, or both leave: room is deleted, no timers leak.
- A score of NaN, negative, huge, or reported twice: rejected, stage not corrupted.
- Guest reports before host, or only one player ever reports: result still arrives (timeout after `durationMs + 5 s`, missing score counts as 0).
- A phone with a wrong clock: start time is synced through ping/pong offset, so a skewed clock does not start the round early or late by its skew.
- Clock stopper: the opponent's tap time must not reach a phone before the round is resolved, or the second player could copy it and win. The server holds back relayed `opponentTap` messages for the clock until both have stopped or the lap ends (test: no `opponentTap` is delivered mid-round for `clock`).
- A player reconnecting inside the 60 s window gets the stage state back; after 60 s everyone is sent back to the lobby.

---

### Task 1: Protocol types and validation

**Files:**
- Create: `src/net/protocol.ts`
- Test: `tests/net.protocol.test.ts`

**Status:** a first version of this task exists locally (create/join without names, score without `atMs`/`capped`, no `lobby`); amend it with the fields below, tests first.

**Interfaces:**
- Produces: `type ClientMsg`, `type ServerMsg`, `parseClientMessage(raw: string): ClientMsg | null`, `MAX_MESSAGE_BYTES = 2048`.
- `ClientMsg`: `{t:'create', name:string} | {t:'join', code:string, name:string} | {t:'start', gameId:string} | {t:'tap', x:number, y:number, ms:number} | {t:'score', stage:'main'|'tiebreak', score:number, atMs:number, capped:boolean} | {t:'ping', c:number} | {t:'rematch'} | {t:'lobby'}`. `atMs` is ms of play since the go signal when the phone finished (cap reached or timer end).
- `ServerMsg`: `created{code,lane}`, `joined{code,lane}`, `room{players:[{name:string}, {name:string}?]}`, `end{stage}` (the round is over for everyone, report your score now), `stage{stage,gameId,seed,startAt,durationMs}`, `opponentTap{x,y,ms}`, `result{winner:0|1|'draw',scores,tiebreak}`, `opponent{state:'left'|'paused'|'back'}`, `pong{c,s}`, `error{code}` where `code` is one of `bad_message|no_room|room_full|not_host|bad_score|rate_limited`.

- [ ] **Step 1: Write failing tests** (add to the existing ones) names are 1-20 characters of letters, digits and `-` (otherwise null), `score` needs a whole `atMs >= 0` and a boolean `capped`; and `parseClientMessage` returns null for invalid JSON, for messages over 2048 bytes, unknown `t`, missing fields, non-finite numbers, and a `join` code that is not 4 allowed letters; returns the typed message (code upper-cased) for valid input.
- [ ] **Step 2: Run** `npx vitest run tests/net.protocol.test.ts`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement** types and `parseClientMessage` with hand-written checks (no schema library).
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** (only after vito's go): `feat(net): protocol types and message validation`.

### Task 2: Rooms (create, join, codes, expiry)

**Files:**
- Create: `src/net/rooms.ts`
- Test: `tests/net.rooms.test.ts`

**Interfaces:**
- Consumes: `ClientMsg`, `ServerMsg` from Task 1, `Rng` from `src/core/rng.ts`.
- Produces: `class RoomManager { constructor(deps: {now(): number; rng: Rng; send(playerId: string, msg: ServerMsg): void; setTimer(ms: number, fn: () => void): () => void}); connect(playerId: string): void; disconnect(playerId: string): void; handle(playerId: string, msg: ClientMsg): void; roomCount(): number }`
- `generateCode(rng: Rng): string` (4 letters from `ABCDEFGHJKMNPQRSTUVWXYZ`).

- [ ] **Step 1: Write failing tests**: create gives `created{lane:0}` and a valid code; join gives `joined{lane:1}` and both players get `room{players:2}`; joining an unknown code gives `no_room`; third player gets `room_full`; joining your own room gives `bad_message`; host leaving an empty room deletes it (`roomCount()` is 0); codes never collide while a room exists; a room idle for 10 minutes is deleted (fake `now` and timers).
- [ ] **Step 2: Run** `npx vitest run tests/net.rooms.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `RoomManager` with injected clock and timers (no `Date`, no `setTimeout` directly), plus `generateCode`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** (on vito's go).

### Task 3: Stage flow (start, seed, scores, result, tie-breaker)

**Files:**
- Modify: `src/net/rooms.ts`
- Test: `tests/net.stage.test.ts`

**Interfaces:**
- Consumes: `getGame(id)` from `src/core/games`, `STEP_MS`.
- Produces: stage messages as in Task 1. `startAt = now() + 3000 + 500` (3 s flash card plus a 500 ms network margin).

- [ ] **Step 1: Write failing tests**: only the host's `start` works (`not_host` for the guest); start needs 2 players; after a result only the host's `rematch` (reshuffled stage) or `lobby` is accepted; both players get the same `stage{seed,startAt,gameId}`; scores from both give `result` with the higher lane winning; unequal scores never start a tie-breaker; if one phone reports `capped:true` the server sends `end{stage}` to the other, which reports its current score; when both are capped the smaller `atMs` wins; equal scores send a `tiebreak` stage (`gameId:'mash'`, 5000 ms), and equal again gives `draw`; a score outside `0..scoreCap` or a duplicate gives `bad_score`; if only one player reports, the result arrives after `durationMs + 5000` with the missing score as 0; taps are relayed to the other player only, and `ms` is clamped to the stage length.
- [ ] **Step 2: Run** `npx vitest run tests/net.stage.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** stage state inside `RoomManager`; reject scores above `getGame(gameId).scoreCap` (defined per game, and no player can exceed it because reaching it ends the round).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** (on vito's go).

### Task 4: Disconnect and reconnect (60 s)

**Files:**
- Modify: `src/net/rooms.ts`
- Test: `tests/net.disconnect.test.ts`

**Interfaces:**
- Produces: `opponent{state:'paused'}` on drop, `'back'` on return within 60 s, and after 60 s everyone is sent back to the lobby (no forfeit win in Free Play), except that a host who never returns sends everyone to the title screen. `connect(playerId)` with a known id inside the window restores that player's lane.

- [ ] **Step 1: Write failing tests** for: drop mid-stage pauses and notifies; return within 60 s restores the lane and sends the current `stage`; no return sends everyone to the lobby; a host who does not return sends everyone to the title screen; both players dropping deletes the room after the window; a drop in the lobby (no stage) removes the player immediately.
- [ ] **Step 2: Run** `npx vitest run tests/net.disconnect.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with the injected `setTimer`; cancel the timer on return.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** (on vito's go).

### Task 5: WebSocket relay server

**Files:**
- Create: `server/index.ts`, `server/limits.ts`
- Modify: `package.json` (`ws`, `@types/ws`, `tsx` as dev dependency; scripts `server` and `server:test`)
- Test: `tests/server.integration.test.ts`

**Interfaces:**
- Produces: `startServer(opts: {port: number}): Promise<{port: number; close(): Promise<void>}>`. Per-connection token bucket: 60 messages/s burst 120, then `rate_limited` and close at 5x. Max 200 rooms.

- [ ] **Step 1: Write failing integration test** starting the server on port 0, connecting two real `ws` clients, creating and joining a room, starting a stage, reporting scores and receiving the same `result`; plus a flooding client getting `rate_limited`.
- [ ] **Step 2: Run** `npx vitest run tests/server.integration.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** a thin adapter: parse with `parseClientMessage`, route to `RoomManager`, map sockets to player ids, real `Date.now` and `setTimeout`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** (on vito's go).

### Task 6: Clock sync and net client

**Files:**
- Create: `src/net/clock.ts`, `src/net/client.ts`
- Test: `tests/net.clock.test.ts`, `tests/net.client.test.ts`

**Interfaces:**
- Produces: `estimateOffset(samples: {sent:number; recv:number; server:number}[]): number` (offset to add to local time to get server time, using the lowest-RTT sample); `class NetClient { constructor(socket: SocketLike, now: () => number); on(listener: (msg: ServerMsg) => void): void; send(msg: ClientMsg): void; serverNow(): number; syncClock(rounds?: number): Promise<void> }` where `SocketLike` is the minimal `send/onmessage/onclose/readyState` subset so tests use a fake.

- [ ] **Step 1: Write failing tests**: offset is correct for a client 5 s ahead and 5 s behind with symmetric latency; the lowest-RTT sample wins; `NetClient` parses incoming JSON, ignores malformed server messages, and `serverNow()` applies the offset.
- [ ] **Step 2: Run** `npx vitest run tests/net.clock.test.ts tests/net.client.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** (on vito's go).

### Task 7: Online match driver

**Files:**
- Create: `src/net/online-match.ts` (adapters only; `Match`, `Round`, `Opponent` and `Verdict` already exist from the architecture refactor)
- Test: `tests/net.online-match.test.ts`

**Interfaces:**
- Consumes: `Match` with `localLane`, `opponent`, `verdict` options; `Opponent` (`act(game, dtMs): TapInput[]`); `Verdict` (`decide(stage, scores): VerdictResult | null`); `NetClient` from Task 6.
- Produces: `class RemoteOpponent implements Opponent` (queues relayed `opponentTap` messages, returns them as taps on the opponent lane, cosmetic only); `class ServerVerdict implements Verdict` (returns `null` until the server's `result`/`tiebreak` message arrives, and sends the local final score once per stage); `startOnlineMatch(client: NetClient, stage: StageMsg, localLane: Lane, now: () => number): { match: Match; step(realNowMs: number, taps: TapInput[]): void }` which holds the first step until `startAt` on the server clock. A fresh `RemoteOpponent` is made for the tie-breaker stage.

- [ ] **Step 1: Write failing tests**: nothing steps before `startAt` on the server clock even if the local clock is skewed; relayed taps appear on the opponent lane; the local final score is sent once per stage; the match shows the server's winner even if the local simulation disagrees; opponent `left` ends the match with a win for the local player.
- [ ] **Step 2: Run** `npx vitest run tests/net.online-match.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the three adapters.
- [ ] **Step 4: Run** `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** (on vito's go).

### Task 8: Placeholder online screens and browser check

**Files:**
- Modify: `index.html`, `src/ui/main.ts`, `src/core/i18n.ts`, `tests/i18n.test.ts`
- Create: `src/ui/online.ts`

**Interfaces:**
- Produces: "Lawan Teman" (already on the home screen) opens a plain lobby with two buttons `Buat Ruangan` / `Create room` and `Gabung` / `Join`, a room code display, a 4-letter code entry, the two names, the host's game picker, a pause banner, and the rematch / lobby buttons. Server URL from `import.meta.env.VITE_SERVER_URL` (default `ws://localhost:8787`).

- [ ] **Step 1: Write failing i18n test** for the new keys in both languages.
- [ ] **Step 2: Run** `npx vitest run tests/i18n.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the UI (placeholders only; vito decides the real look) and wire `OnlineMatch` into the render loop.
- [ ] **Step 4: Browser check**: run the server and the built page, drive two Playwright pages through create, join, play, result. Expected: both pages show the same winner, no console errors. Save screenshots to `/mnt/project-files/build/`.
- [ ] **Step 5: Commit** (on vito's go).
