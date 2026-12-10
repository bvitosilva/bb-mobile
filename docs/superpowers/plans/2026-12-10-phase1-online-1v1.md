# Phase 1: Online 1v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two people on two phones play one Free Play mini-game against each other through a room code, with the v0 game unchanged for 1 vs CPU.

**Architecture:** A small Node WebSocket relay owns rooms, seeds, start times and the final result. Each phone simulates only its own lane locally from the shared seed (existing fixed-timestep core) and reports its final score. The server trusts reported scores but validates their range, compares them, and runs the tie-breaker. The opponent's lane is drawn from relayed taps and is cosmetic; the server's result is the truth. All room logic is a pure `RoomManager` so it is tested without sockets.

**Tech Stack:** TypeScript, `ws` (server), existing Vite/Vitest, Playwright for the UI smoke check.

**Spec:** `docs/ROADMAP.md` (Net model, Phase 1), `docs/GDD.md`, `docs/RISKS.md` (online abuse row), `PATCH_NOTES.md` for what v0 already does.

## Global Constraints

- Room code: 4 letters, uppercase, no `I`, `O`, `L` (look-alikes), expires after 10 minutes idle.
- P1 = host = left lane (lane 0), P2 = guest = right lane (lane 1), on both phones.
- Main stage 10-30 s from the mini-game's `durationMs`; tie-breaker is the `mash` game, 5 s, then draw if tied again.
- Server trusts client scores (decided with vito) but rejects scores outside `0..maxScore(gameId)` and duplicates.
- Disconnect: stage pauses 10 s, then the remaining player wins and may continue vs CPU.
- No accounts, no names, no chat. Display names are not part of Phase 1.
- Fixed step stays `STEP_MS = 16`. Seeds are 32-bit unsigned integers chosen by the server.
- Indonesian default text with English toggle for every new string (i18n parity test already enforces it).
- Game text/art/UI look is vito's call: new screens use plain placeholders and are proposals.
- Core rules and input stay free of DOM and network code.
- Already done before Phase 1 (architecture review, candidates 1 and 2): each mini-game owns its `cpu` brain, `maxScore` and view type; `Match` is built from `Round`, `Opponent` and `Verdict`. Task 3 uses `def.maxScore` instead of a new table, so `src/net/limits.ts` is not needed.

## Review Focus

- Malformed, non-JSON, oversized (>2 KB) or unknown-type messages: connection stays up, sender gets `error`, room unaffected.
- Joining a full, unknown, expired or own room: clear error, no state change.
- Host leaves before the guest joins, or both leave: room is deleted, no timers leak.
- A score of NaN, negative, huge, or reported twice: rejected, stage not corrupted.
- Guest reports before host, or only one player ever reports: result still arrives (timeout after `durationMs + 5 s`, missing score counts as 0).
- A phone with a wrong clock: start time is synced through ping/pong offset, so a skewed clock does not start the round early or late by its skew.
- A player reconnecting inside the 10 s window gets the stage state back; after 10 s the forfeit stands.

---

### Task 1: Protocol types and validation

**Files:**
- Create: `src/net/protocol.ts`
- Test: `tests/net.protocol.test.ts`

**Interfaces:**
- Produces: `type ClientMsg`, `type ServerMsg`, `parseClientMessage(raw: string): ClientMsg | null`, `MAX_MESSAGE_BYTES = 2048`.
- `ClientMsg`: `{t:'create'} | {t:'join', code:string} | {t:'start', gameId:string} | {t:'tap', x:number, y:number, ms:number} | {t:'score', stage:'main'|'tiebreak', score:number} | {t:'ping', c:number} | {t:'rematch'}`
- `ServerMsg`: `created{code,lane}`, `joined{code,lane}`, `room{players:1|2}`, `stage{stage,gameId,seed,startAt,durationMs}`, `opponentTap{x,y,ms}`, `result{winner:0|1|'draw',scores,tiebreak}`, `opponent{state:'left'|'paused'|'back'}`, `pong{c,s}`, `error{code}` where `code` is one of `bad_message|no_room|room_full|not_host|bad_score|rate_limited`.

- [ ] **Step 1: Write failing tests** `parseClientMessage` returns null for invalid JSON, for messages over 2048 bytes, unknown `t`, missing fields, non-finite numbers, and a `join` code that is not 4 allowed letters; returns the typed message (code upper-cased) for valid input.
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

- [ ] **Step 1: Write failing tests**: only the host's `start` works (`not_host` for the guest); start needs 2 players; both players get the same `stage{seed,startAt,gameId}`; scores from both give `result` with the higher lane winning; unequal scores never start a tie-breaker; equal scores send a `tiebreak` stage (`gameId:'mash'`, 5000 ms), and equal again gives `draw`; a score outside `0..maxScore` or a duplicate gives `bad_score`; if only one player reports, the result arrives after `durationMs + 5000` with the missing score as 0; taps are relayed to the other player only, and `ms` is clamped to the stage length.
- [ ] **Step 2: Run** `npx vitest run tests/net.stage.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** stage state inside `RoomManager`; reject scores above `getGame(gameId).maxScore` (already defined per game and tested against a superhuman player).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** (on vito's go).

### Task 4: Disconnect and reconnect

**Files:**
- Modify: `src/net/rooms.ts`
- Test: `tests/net.disconnect.test.ts`

**Interfaces:**
- Produces: `opponent{state:'paused'}` on drop, `'back'` on return within 10 s, `'left'` plus a `result` with the remaining lane as winner after 10 s. `connect(playerId)` with a known id inside the window restores that player's lane.

- [ ] **Step 1: Write failing tests** for: drop mid-stage pauses and notifies; return within 10 s restores the lane and sends the current `stage`; no return gives the remaining player the win; both players dropping deletes the room after the window; a drop in the lobby (no stage) removes the player immediately.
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
- Produces: on the game menu two plain buttons, `Buat Ruangan` / `Create room` and `Gabung` / `Join`, a lobby showing the code and waiting state, a 4-letter code entry, a pause banner, and a forfeit result. Server URL from `import.meta.env.VITE_SERVER_URL` (default `ws://localhost:8787`).

- [ ] **Step 1: Write failing i18n test** for the new keys in both languages.
- [ ] **Step 2: Run** `npx vitest run tests/i18n.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the UI (placeholders only; vito decides the real look) and wire `OnlineMatch` into the render loop.
- [ ] **Step 4: Browser check**: run the server and the built page, drive two Playwright pages through create, join, play, result. Expected: both pages show the same winner, no console errors. Save screenshots to `/mnt/project-files/build/`.
- [ ] **Step 5: Commit** (on vito's go).
