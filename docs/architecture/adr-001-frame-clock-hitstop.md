# ADR-001: Frame-Clock & Hit-Stop Authority

## Status

Accepted

## Date

2026-07-21

## Last Verified

2026-07-21

## Decision Makers

technical-director (owner) · game-designer · gameplay-programmer · animation ·
camera · enemy-ai · combat · player-control. Human approval: "全按推荐" (all 31
agenda verdicts approved on their recommended direction), 2026-07-21.

## Summary

《无归》has no project-wide time base: camera lerp, hit-stop, telegraph fairness,
i-frames, input buffering and high-refresh frame windows all hang on an undecided
clock, and no deterministic unit test can be written for the Logic BLOCKING
systems until it exists. This ADR establishes a **fixed 60 Hz logic clock as the
single authority for all gameplay time (frames are the canonical unit; ms only at
render/IO boundaries)**, a **per-entity frame counter with a scoped freeze model**
where hit-stop never freezes a live actor's own counter, deterministic
logic-throttled telegraphs with an explicit elite floor, wired death-beat freeze,
and a fixed per-tick enemy-AI priority list.

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | Phaser 3.90.0 |
| **Domain** | Core (timing / scheduling), Input, Animation, Camera |
| **Knowledge Risk** | MEDIUM — Phaser 3 core loop is in training data, but the exact Arcade `fixedStep`/`fps` config and `TimeStep` delta-smoothing behaviour at 3.90.0 must be confirmed against the pinned build |
| **References Consulted** | `docs/engine-reference/phaser/VERSION.md`; `design/gdd/animation-system.md` (§6 顿帧, §F4, adopted `hit_stop_scope`); `design/gdd/enemy-ai.md` (Formula 4, telegraph); `design/gdd/combat-system.md` (§309 death sequence, Tuning hit-stop gradient); `design/registry/entities.yaml` (frame constants) |
| **Post-Cutoff APIs Used** | None. We do **not** depend on Phaser's variable per-render `delta` for gameplay timing — a self-owned fixed-step accumulator drives logic. Arcade Physics `fixedStep: true` / `fps: 60` is used only to align physics with the logic tick. |
| **Verification Required** | (1) Confirm Phaser 3.90.0 `Scene.update(time, delta)` `delta` is milliseconds and that `this.game.loop` exposes a clampable delta (we clamp ourselves regardless). (2) Confirm Arcade config `{ fps: 60, fixedStep: true }` is honoured at 3.90.0. (3) Confirm high-refresh (120/144 Hz) render does not force >1 logic step unless accumulated wall-time warrants it. |

> **Note**: Knowledge Risk is MEDIUM — re-validate if the project upgrades engine
> versions (especially any move toward Phaser 4).

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | None — this is the foundational timing ADR. |
| **Enables** | ADR-002 (Event Bus Ownership & Combat Resolution — same-frame tie-break needs the fixed tick), ADR-003 (Entity Action-State & Command Interface — `getActionStateView` frame counter is defined here), ADR-005 (Camera Strategy — frame-rate independence + death-beat shake anchor), ADR-006 (Scene/Preload — `T_budget` = frame budget) |
| **Blocks** | Combat epic, Player-Control epic, Enemy-AI epic, Animation epic — every Logic BLOCKING unit test needs the injectable clock defined here before it can be authored. |
| **Ordering Note** | Must be Accepted **first** among the six root ADRs. It is the base of the other five. |

## Context

### Problem Statement

A one-hit-kill 武侠 game lives or dies on **frame-precise fairness**: a 6-frame
parry window, a 10-frame i-frame window, an 8–40 frame telegraph, and a 5/8/3/0
hit-stop gradient are all meaningless unless "one frame" is a fixed, agreed
quantity. Today it is not. Consequences of not deciding now:

- **No deterministic tests.** player-control, combat and enemy-ai are Logic
  BLOCKING systems (test evidence gate). Without a fixed, injectable clock their
  formulas cannot be unit-tested deterministically, so their stories cannot pass
  Done.
- **High-refresh unfairness.** On a 144 Hz display, a naive "6 render frames"
  parry window is ~42 ms instead of 100 ms — the core fairness contract silently
  shrinks by 2.4×.
- **Multi-enemy death.** The adopted `hit_stop_scope = pairwise` freezes the
  *player* for 5 frames when they kill enemy A; a second attacker B keeps
  advancing, so a player who correctly reads B is killed by their own kill
  reward — violating the "every death is traceable/avoidable" pillar.
- **Telegraph render drop.** An 8–12 frame elite telegraph does not survive
  dropped render frames; learn-by-death fairness requires a deterministic visual
  signature.
- **Death beat unwired + AI non-determinism** compound the above.

### Current State

- `design/registry/entities.yaml` already expresses every combat timing in
  **frames** (`telegraph_frames=18`, `hitstop_kill=5`, `hitstop_parry=8`,
  `block_hitstop=3`, `parry_window=6`, `dodge_startup=3`, `iframe_duration=10`,
  `min_telegraph_render_frames=6`) — but no system owns the clock those frames
  count against.
- `animation-system.md` has provisionally adopted `hit_stop_scope = pairwise`
  (§Tuning, line 319) and "冻结主体 = 攻击者与目标" (§6, line 76), and defines
  `requestHitStop` / `HitStopService` / `isFrozen()` while explicitly deferring
  ownership of the shared frame clock to "架构 ADR (Frame-Clock & Hit-Stop
  Authority)" (line 292). This ADR is that authority and **supersedes** the
  pairwise-freezes-attacker portion (see Decision §D2).
- `enemy-ai.md` States table lists transition triggers but publishes **no
  same-tick priority order** (Open Questions: decision frequency deferred to ADR).
- `combat-system.md` §309 specifies a 4-step death sequence keyed on
  `hitstop_kill=5` but is not wired to `PLAYER_DIED` / a hold state.

### Constraints

- **Engine**: Phaser 3.90.0, WebGL/Canvas. Phaser's scene loop is variable-delta;
  we must impose fixed-step ourselves.
- **Performance**: 60 FPS / 16.67 ms frame budget · <100 draw calls · 512 MB.
  The fixed-step accumulator must not spiral on a slow frame.
- **Testability**: gameplay systems require ≥70 % coverage and deterministic
  Logic tests (`tests/unit/**/*_test.ts`, `pnpm test`). No time-dependent
  assertions, no wall-clock.
- **Forbidden patterns** (technical-preferences): no global gameplay state, no
  hardcoded balance values, no `any`, no synchronous IO in gameplay scenes.

### Requirements

- One canonical time unit (frame @ 60 Hz) across combat/player/AI/animation.
- Deterministic, injectable logic stepping for unit tests.
- Hit-stop that gives kill/parry weight **without** removing a live actor's
  defensive agency against a *different* threat.
- Telegraphs whose visual signature is deterministic per attack (learn-by-death).
- A published, total same-tick priority order for enemy AI.
- Frame-rate-independent fairness windows on 60/120/144 Hz displays.

## Decision

Six coupled rulings (agenda decisions D1–D6), adopted on their recommended
directions.

### D1 — Fixed-step 60 Hz logic clock; frames are canonical, ms only at boundaries

Gameplay logic advances in a **fixed 60 Hz tick** (`FIXED_DT_MS = 1000/60 =
16.6667 ms`, 1 frame ≡ this tick). All gameplay durations — attack/telegraph
phases, i-frames, parry window, hit-stop, buffer expiry, AI cooldowns — are
expressed and stored in **integer frames**. Milliseconds are permitted **only** at
three boundaries: (a) camera/HUD render interpolation, (b) input end-to-end
latency instrumentation, (c) loader/preload budget (`T_budget`, ADR-006). Any
conversion is `ms = frames × 16.6667` and is one-directional out of the logic
layer.

Render may run faster than 60 Hz; render reads **interpolated** presentation
state via `renderAlpha ∈ [0,1)`. Logic state is never interpolated.

**Fixed-step accumulator** (driven from `BattleScene.update(time, delta)`):

```
FIXED_DT_MS  = 1000 / 60          // 16.6667 ms — the frame
MAX_ACCUM_MS = 250                // spiral-of-death clamp: ≤ 15 logic steps per render frame

accumulator += clamp(delta, 0, MAX_ACCUM_MS)
while (accumulator >= FIXED_DT_MS) {
    frameClock.step()             // advances master frame + all un-frozen entity counters by 1
    accumulator -= FIXED_DT_MS
}
renderAlpha = accumulator / FIXED_DT_MS
```

- **Determinism / test seam**: `frameClock.step()` is a pure advance driven by an
  injected clock. Unit tests call `step()` N times instead of relying on wall
  time — this is what unblocks every Logic BLOCKING suite.
- **Frame-rate independence**: because `parry_window=6` etc. count fixed ticks,
  6 frames == 100 ms at 60/120/144 Hz alike. This closes the high-refresh
  frame-window-shrink blocker.
- **Physics alignment**: configure Arcade Physics `{ fps: 60, fixedStep: true }`
  so collision resolution shares the logic cadence (verify at 3.90.0).

### D2 — Per-entity frame counters; hit-stop freeze scope = victim husk + world-visual, never a live actor

Every entity owns its **own logic frame counter** `E_i`, advanced by
`frameClock.step()` **unless** a covering freeze source is active. There is a
single **master frame** `M` (monotonic, never frozen) that drives freeze expiry
and scheduling.

Hit-stop is a **scoped freeze source**, not a render pause (animation §6 rule
retained: freezing the source clock freezes animation + judgement + logic
together for free). The authoritative scope **supersedes** animation's
`pairwise` "attacker + target":

> **Hit-stop freezes the struck victim (husk) counter + the WORLD_VISUAL layer
> (background desaturate / camera). It does NOT freeze the killer's (or any
> surviving live actor's) frame counter.**

Rationale (D2 recommendation B): the player killing enemy A must stay mechanically
live so they can still dodge a second attacker B during the 5-frame freeze —
resolving the multi-enemy fairness hole — while the frozen background + frozen
victim husk + camera hold still deliver the "背景静止、只有你高速" fantasy (arguably
*more* strongly than freezing the player would). The signature-frame kill pose
lives on the **victim husk** (locked on the sharpest impact frame, animation
VA-4), not on the attacker.

Freeze-source model:

```typescript
type FreezeScope = 'GLOBAL' | 'WORLD_VISUAL';
type EntityId    = number;

interface FreezeSource {
  id: number;
  scope: FreezeScope;                 // GLOBAL = pause/suspend/scene-transition/DeathHold
                                      // WORLD_VISUAL = hit-stop cosmetic + named husk(s)
  entityIds?: EntityId[];             // WORLD_VISUAL: the victim husk id(s) to freeze
  expiresAtMasterFrame?: number;      // undefined => manual clear (pause/suspend)
  priority: number;                   // DeathHold=100 > HitStop=50 (higher wins visual state)
}

// Master fixed-step driver — one per BattleScene, injectable in tests.
interface IFrameClock {
  readonly masterFrame: number;                 // monotonic, never frozen
  readonly renderAlpha: number;                 // [0,1) render interpolation factor
  localFrame(id: EntityId): number;             // entity's own logic frame (freeze-aware)
  isFrozen(id: EntityId): boolean;              // true if any active source covers id
  worldVisualFrozen(): boolean;                 // camera/VFX/background query
  pushFreeze(src: Omit<FreezeSource,'id'>): number;   // returns handle id
  clearFreeze(handle: number): void;
  step(): void;                                 // TEST SEAM — advance one fixed tick
}
```

Coverage rule per tick: entity `i` advances iff no active source covers it.
`GLOBAL` covers all entities + world visual. `WORLD_VISUAL` covers only its listed
husk id(s) + the world-visual pseudo-layer. Sources auto-expire when
`M >= expiresAtMasterFrame` (so the never-frozen master clock always releases
hit-stop; a paused game — no expiry — is cleared manually).

**Combat is the only caller** (combat owns the result and the values):

```typescript
// combat-system, on resolution. WHIFF => no-op (0 frames).
requestHitStop(result: 'KILL' | 'PARRY' | 'BLOCK', victimId: EntityId): void
// maps via registry: KILL->hitstop_kill(5), PARRY->hitstop_parry(8), BLOCK->block_hitstop(3)
// pushes { scope:'WORLD_VISUAL', entityIds:[victimId],
//          expiresAtMasterFrame: M + frames, priority: 50 }
// The attacker id is deliberately absent -> attacker stays live (D2).
```

Hit-stop gradient (authoritative, frames @60fps, values from
`entities.yaml`): **PARRY 8 > KILL 5 > BLOCK 3 > WHIFF 0**. Camera shake fires on
the **release frame** (`expiresAtMasterFrame`), never during the freeze — see
events below and ADR-005.

Frame-aligned anchor events (formalising animation's adopted names, payloads are
combat-published):

```
KILL_FREEZE_ENTER { attackerId, victimId, freezeFrames, direction, atMasterFrame }
KILL_FREEZE_EXIT  { attackerId, victimId, atMasterFrame }   // == release frame; camera-shake + step-3 化墨 anchor
```

### D3 — Death beat is IN MVP; wire it to a DeathHold freeze source

The `combat-system.md §309` 4-step death sequence stays in MVP and is wired, not
cut. On `PLAYER_DIED` (and symmetrically on an enemy `ENTITY_KILLED`) a
`DeathController` pushes a **DeathHold** freeze:

```
on PLAYER_DIED { victimId = player } ->
    pushFreeze({ scope:'WORLD_VISUAL', entityIds:[player], priority:100,
                 expiresAtMasterFrame: M + hitstop_kill(5) })   // step ①: 入体定格 5f
    // step ② at release frame (M+5): music hard-cut + 刀鸣 + camera shake  (KILL_FREEZE_EXIT)
    // steps ③化墨归白 (~300–500ms) / ④去饱和→回色 run on the death timeline thereafter
```

Freeze-source priority: **DeathHold (100) > KillStill (50)** — if the player dies
on the same tick a kill freeze is active, DeathHold supersedes it (the player is
the victim; their husk holds, the world holds). The *mechanical* victory/defeat
result and any observable victory event are owned by ADR-002; this ADR owns only
the **timing/freeze** wiring. (Camera "shake vs stillness" on player death is
D28 → **ADR-005 Camera**, out of scope here.)

### D4 — Telegraph is logic-throttled (deterministic keyPose), with a render floor

Enemy telegraph advances on the **enemy's own logic frame counter** (fixed 60 Hz),
so every telegraph keyPose is deterministically reachable and the visual signature
of a given attack is identical every occurrence. During the telegraph and active
phases, animation samples logic frames **1:1** (animation rule 3 — no
interpolation in critical phases); only non-critical phases normalize-sample.

`min_telegraph_render_frames = 6` (`entities.yaml`) is a **render-side floor**
only (≥ this many distinct poses shown even under render drops, invariant
`≤ telegraph_frames`); it never alters logic. When hit-stop begins mid-telegraph,
the render floor freezes with the clock and resumes after release without
consuming its budget (animation edge case, line 280) — hit-stop cannot steal
readability frames.

### D5 — Telegraph determinism is a fairness rule; elites may go below the reaction floor down to a mechanical floor

Adopt the deterministic + learn-by-death model. Two registered values:

- **`telegraph_min_frames = 8`** — the **absolute mechanical floor** for ALL
  enemies including elites. Below this, auto-clamp + warn. It is derived, not
  free: it must satisfy `telegraph_frames ≥ dodge_startup(3)` with enough margin
  that a player who has *learned* the deterministic signature can start a dodge
  and have i-frames (`[dodge_startup, dodge_startup+iframe_duration] = [3,12]`)
  cover the active frame. 8 frames gives that learned-play evade window; it is
  also the registry lower bound for `telegraph_frames`.
- **Elite exemption**: elites may set `telegraph_frames` in `[8,12]`, i.e.
  **below** the ~200 ms (12f) comfortable-reaction floor that applies to normal
  enemies (recommended ≥18), **but never below `telegraph_min_frames=8`**. This
  is the explicit "Souls-style, first-death-is-a-lesson" ruling — fair only
  *because* D4 guarantees a fixed visual signature to learn.

This promotes enemy-ai Open Question (line 356, "预告帧确定性作为公平规则") to a
binding rule.

### D6 — Enemy AI same-tick priority (total order, published)

Each decision tick evaluates transitions **top-down**; the first satisfied state
wins (threat-priority, mirroring combat/player-control's explicit-priority
philosophy). This total order is authoritative for single-entity determinism and
learn-by-death predictability:

```
1. Dead            — killed this/prior tick (overrides everything)
2. Stagger         — being parried / post-attack recovery (cannot act)
3. Backstab-react  — player detected in back arc: turn/telegraph (audio tell fires)
4. Attack          — in attack range AND cooldown ready AND holds attack token
5. Approach/Chase  — player in chase radius, outside attack range
6. Search          — line-of-sight lost (pursue last-known for search_duration)
7. Reposition/Patrol — default / cooldown reposition / no perception
```

Ties within a tier are broken deterministically by ascending entity id. Decision
cadence is amortized by `perception_tick` (LoS/decision spread across frames) but
the *ordering* above is evaluated deterministically whenever a tick fires.

### Architecture

```
                 Phaser 3.90.0 render loop  (variable delta, may be 60/120/144 Hz)
                              │  Scene.update(time, delta)
                              ▼
        ┌───────────────────────────────────────────────┐
        │  Fixed-step accumulator (D1)                   │
        │  accumulator += clamp(delta,0,250ms)           │
        │  while(acc >= 16.6667) frameClock.step(); ...  │
        └───────────────────────────────────────────────┘
                              │ step()  (0..15 times / render frame)
                              ▼
        ┌───────────────────────────────────────────────┐
        │  IFrameClock  (injectable, single authority)   │
        │  masterFrame M ── never frozen (drives expiry) │
        │  entity counters E_i ── freeze-aware (D2)      │
        │  freeze-source stack: GLOBAL | WORLD_VISUAL    │
        └───────────────────────────────────────────────┘
             │ localFrame/isFrozen        ▲ requestHitStop / pushFreeze
             ▼                            │
  ┌──────────────┬──────────────┬─────────┴────┬──────────────┐
  │ player-ctrl  │ combat       │ enemy-ai      │ animation    │
  │ i-frames,    │ resolution,  │ telegraph(D4) │ getActionSta │
  │ parry win,   │ hit-stop(D2),│ tick prio(D6) │ teView reads │
  │ buffers (E_i)│ death(D3)    │ (E_i)         │ E_i, 1:1     │
  └──────────────┴──────────────┴───────────────┴──────────────┘
                              │ renderAlpha (D1)
                              ▼
                    camera / HUD interpolation (ms allowed)
```

### Key Interfaces

Canonical `IFrameClock` and `FreezeSource` shown in D2 above. Additional contracts
this ADR fixes:

```typescript
// Registry-backed hit-stop map (combat owns values; no hardcoding elsewhere)
const HITSTOP_FRAMES = { KILL: 5, PARRY: 8, BLOCK: 3, WHIFF: 0 } as const; // from entities.yaml

// Telegraph floors (enemy-ai owns; animation reads render floor only)
const TELEGRAPH_MIN_FRAMES        = 8;  // mechanical floor, all enemies (D5)
const MIN_TELEGRAPH_RENDER_FRAMES = 6;  // render readability floor (D4), <= telegraph_frames
```

### Implementation Guidelines

1. Implement `IFrameClock` as a plain injectable class (no Phaser singleton
   dependency) so unit tests construct it directly and call `step()`.
2. `BattleScene.update` does nothing but feed the accumulator and trigger render
   interpolation; **no gameplay logic runs outside `frameClock.step()`**.
3. Store every duration as an integer frame count sourced from
   `entities.yaml`/config — never a literal ms in gameplay code (forbidden
   pattern). The only `16.6667` literal lives in the clock itself.
4. Pause / suspend / scene-transition push `GLOBAL` freeze sources with no expiry;
   hit-stop and DeathHold push scoped sources with `expiresAtMasterFrame`.
5. Camera shake and death step-② subscribe to `KILL_FREEZE_EXIT` (release frame),
   never to `KILL_FREEZE_ENTER`.
6. Animation must delete its provisional "attacker+target" freeze wording and
   read the D2 scope; it remains a pure consumer (owns no frame values).

## Alternatives Considered

### Alternative 1: Variable-delta with frame-rate-independent scaling (D1 option B)

- **Description**: Run all logic on Phaser's per-render `delta`, scale every
  duration by real time.
- **Pros**: Silky on high-refresh displays; no accumulator.
- **Cons**: **Non-deterministic** — identical inputs yield different outcomes at
  different frame rates, so a 6-frame parry becomes ~42 ms at 144 Hz; Logic
  BLOCKING systems become effectively untestable.
- **Estimated Effort**: Lower up front, far higher in QA/balance.
- **Rejection Reason**: One-hit-kill fairness and deterministic tests are
  non-negotiable; frames-as-canonical is the only defensible base. All three
  review groups independently recommended fixed-step.

### Alternative 2: Pairwise hit-stop that freezes attacker + target (animation's provisional D2 option A)

- **Description**: Freeze both participants of a kill for `hitstop_kill`.
- **Pros**: Gives the attacker tactile kill weight directly; simplest scope.
- **Cons**: Freezes the player mid-multi-fight, so a second attacker's active
  frame can kill a player who correctly read it — the exact "unfair death" the
  pillars forbid.
- **Rejection Reason**: Violates traceable-death pillar; D2 option B delivers the
  same "time stops" feel via world + husk freeze without disarming the player.

### Alternative 3: Global (full-screen) hit-stop / bullet-time (`hit_stop_scope = global`)

- **Description**: Freeze the entire scene on a kill.
- **Pros**: Maximum cinematic punch.
- **Cons**: In multi-enemy fights it freezes *other* enemies' telegraphs,
  destroying their readability and the whole fairness model.
- **Rejection Reason**: Background is already near-static (留白 composition), so
  global freeze buys little and breaks concurrent telegraphs.

### Alternative 4: Longer "read" telegraph for first encounters (D5 option B)

- **Description**: Give first-encounter/elite attacks an extended read window so
  even a first death is reaction-fair.
- **Pros**: No learn-by-death "cheap first death".
- **Cons**: Net new mechanic + content cost; complicates the deterministic model.
- **Rejection Reason**: MVP cost control (recommended A). Re-openable if playtests
  show first-encounter elite deaths feel like "trash AI killed me" — this is the
  one D5 knob flagged for post-prototype human review.

## Consequences

### Positive

- Single canonical time unit; `entities.yaml` frame values become directly
  authoritative and testable.
- Deterministic, injectable stepping unblocks all Logic BLOCKING suites.
- Frame-rate-independent fairness on 60/120/144 Hz.
- Multi-enemy dodge fairness restored; "only you move fast" fantasy intact.
- Telegraph signatures deterministic → learn-by-death is honest.
- Enemy AI single-entity behaviour is reproducible.

### Negative

- We accept a self-owned accumulator instead of leaning on Phaser's loop (small
  complexity + the spiral-of-death clamp to reason about).
- The attacker gets **no** mechanical hit-stop weight on their own kills (D2); kill
  impact is carried entirely by world/husk freeze + camera + audio. Must be
  validated in feel playtests.
- Render interpolation adds a presentation layer (`renderAlpha`) that camera/HUD
  code must respect to look smooth above 60 Hz.
- Elite `[8,12]` telegraphs are fair **only** if D4 determinism holds in
  implementation — a hard dependency, not a soft one.

### Neutral

- Animation's provisional `hit_stop_scope`/freeze-subject wording is superseded,
  not deleted — it becomes a downstream read of this ADR.

## Review Blockers Dissolved

Cross-system blockers this ADR clears (system → decision id):

| Blocker | System(s) | Decision |
|---|---|---|
| No deterministic clock → no Logic BLOCKING unit tests can be written | player-control, combat, enemy-ai | D1 |
| High-refresh frame-window shrink (parry 6f = 42 ms @144 Hz) | combat, player-control, input | D1 |
| Hit-stop frame gradient (KILL5/PARRY8/BLOCK3/WHIFF0) unimplementable without freeze authority | combat, animation | D1 + D2 |
| Multi-enemy dodge fairness hole (own kill freeze → death by attacker B) | combat, player-control, animation | D2 |
| Per-entity frame-counter freeze contract undefined (animation §292 "架构 ADR 待建") | animation, all | D1 + D2 |
| Death beat unwired (no PLAYER_DIED subscription / hold state / stack priority) | camera, scene-management, combat, animation | D3 |
| Telegraph fairness under dropped render frames | enemy-ai, animation | D4 |
| Elite telegraph below reaction floor undecided; determinism-as-fairness rule missing (enemy-ai Open Q line 356) | enemy-ai, combat, animation | D4 + D5 |
| Enemy AI same-tick behaviour diverges (no published priority order) | enemy-ai | D6 |

## Risks

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|-----------|
| Phaser 3.90.0 loop/delta or Arcade `fixedStep` behaves differently than assumed | Medium | High | Clamp delta ourselves regardless; add an integration test asserting N logic steps per known wall-time; verify config at scaffold |
| Spiral of death on slow frames | Low | High | `MAX_ACCUM_MS=250` (≤15 steps/frame); log when clamp engages |
| Attacker feels weightless without own-kill hit-stop (D2 trade) | Medium | Medium | Feel playtest; world+husk+camera+audio must carry impact; revisit if it reads flat |
| Elite `[8,12]` telegraph feels like unfair first death (D5) | Medium | Medium | Flagged for post-prototype human/CD review; D4 determinism must ship first; per-attack fixed signatures |
| Render interpolation desyncs presentation from logic | Low | Medium | Logic never interpolated; only presentation reads `renderAlpha`; camera ADR consumes it explicitly |

## Performance Implications

| Metric | Before | Expected After | Budget |
|--------|--------|---------------|--------|
| CPU (frame time) | n/a | ≤ ~0.2 ms clock/step overhead; logic steps bounded ≤15/render frame | 16.67 ms |
| Memory | n/a | Negligible (one clock + small freeze-source stack) | 512 MB |
| Load Time | n/a | Unaffected | — |
| Network | n/a | N/A (single-player) | — |

## Migration Plan

1. Introduce `IFrameClock` + fixed-step accumulator in `BattleScene`; wire Arcade
   `{ fps:60, fixedStep:true }`. Verify N-steps-per-wall-time integration test.
2. Route all entity state machines to read `frameClock.localFrame(id)` instead of
   any ad-hoc timers; move every ms literal to frame counts from config.
3. Implement scoped freeze model; combat calls `requestHitStop`; publish
   `KILL_FREEZE_ENTER/EXIT`.
4. Wire `DeathController` on `PLAYER_DIED`/`ENTITY_KILLED` (D3); DeathHold>KillStill.
5. Update `animation-system.md` (§6/§Tuning `hit_stop_scope`) and `enemy-ai.md`
   (publish D6 priority list, register `telegraph_min_frames=8`) to reference this
   ADR; combat/player-control drop any self-owned timing wording.
6. Author Logic BLOCKING unit tests using `step()` for parry/i-frame/telegraph/
   hit-stop gradients.

**Rollback plan**: the accumulator + `IFrameClock` are isolated behind one
interface; reverting to variable-delta means swapping the driver — but doing so
re-opens every blocker above, so rollback is a last resort, not a pivot.

## Validation Criteria

- [ ] Same input sequence produces identical logic state across 60/120/144 Hz
      render (deterministic replay test).
- [ ] `parry_window=6` measures 100 ms ±1 frame at all three refresh rates.
- [ ] Killing enemy A while attacker B's active frame lands during the 5-frame
      freeze: a correctly-timed dodge survives (multi-enemy fairness test).
- [ ] Hit-stop gradient observable as PARRY8 > KILL5 > BLOCK3 > WHIFF0 in frame
      logs; camera shake fires on release frame only.
- [ ] Elite telegraph at 8 frames is evadable by a learned dodge; auto-clamp+warn
      fires below 8.
- [ ] Enemy AI given identical world state picks the same action every run
      (priority-order determinism test).
- [ ] `pnpm test` Logic suites for combat/player-control/enemy-ai pass using the
      injected clock, no wall-clock/random.

## GDD Requirements Addressed

| GDD Document | System | Requirement | How This ADR Satisfies It |
|-------------|--------|-------------|--------------------------|
| `design/gdd/enemy-ai.md` | Enemy AI | "telegraph_frames 是全项目最高优先级公平旋钮…必须 ≥ 玩家反应窗口才公平" + Open Q line 356 "预告帧确定性作为公平规则" | D4 logic-throttled deterministic keyPose + D5 `telegraph_min_frames=8` floor with elite `[8,12]` exemption; determinism promoted to binding rule |
| `design/gdd/enemy-ai.md` | Enemy AI | States/Transitions table lacks same-tick priority (Open Q: decision cadence → ADR) | D6 publishes the total per-tick priority order + `perception_tick` amortization |
| `design/gdd/combat-system.md` | Combat | Hit-stop gradient "弹反(8)>斩杀(5)>格挡(2-3)>挥空(0)"; "hitstop_kill 与相机 shake 时序对齐(定格结束帧触发震动)" | D1 frame unit + D2 scoped freeze via master-frame expiry; `KILL_FREEZE_EXIT` release-frame shake anchor |
| `design/gdd/combat-system.md` | Combat | §309 死亡序列 keyed on `hitstop_kill=5`, symmetric player/enemy | D3 wires DeathHold on `PLAYER_DIED`/`ENTITY_KILLED`, priority DeathHold>KillStill |
| `design/gdd/player-control.md` | Player Control | Logic BLOCKING i-frame `[3,12]` + `parry_window=6` must be deterministically testable and frame-rate-independent | D1 fixed 60 Hz injectable clock; counters read `localFrame` |
| `design/gdd/animation-system.md` | Animation | §6/§F4 "顿帧冻结帧钟而非渲染器" + `hit_stop_scope` + `getActionStateView` frame counter + `min_telegraph_render_frames=6` freeze-through | D1 defines the shared clock animation reads; D2 fixes freeze scope (supersedes pairwise/attacker+target); D4 render floor freezes with clock |
| `design/registry/entities.yaml` | Registry | `hitstop_kill=5`, `hitstop_parry=8`, `block_hitstop=3`, `telegraph_frames=18`, `min_telegraph_render_frames=6`, `parry_window=6`, `dodge_startup=3`, `iframe_duration=10` all in frames | D1 makes "frame" a defined 60 Hz unit these values count against; no ms in gameplay code |

## Related

- Enables ADR-002 (Event Bus Ownership & Combat Resolution Authority) — same-frame
  tie-break and `PLAYER_DIED` sole-publisher build on this tick.
- Enables ADR-003 (Entity Action-State & Command Interface) — `getActionStateView`
  frame counter + freeze contract originate here.
- Enables ADR-005 (Camera Strategy) — frame-rate independence, `renderAlpha`
  interpolation, and the death-beat shake/stillness (D28) decision.
- Enables ADR-006 (Scene, Preload & Input-Device Contract) — `T_budget` frame
  budget derives from D1.
- Supersedes provisional wording in `design/gdd/animation-system.md`
  (`hit_stop_scope = pairwise`, "冻结主体 = 攻击者与目标").
