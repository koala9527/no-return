# ADR-005: Camera Strategy

## Status

Accepted

## Date

2026-07-21

## Last Verified

2026-07-21

## Decision Makers

technical-director (owner) · lead-programmer (D27 co-decision) · game-designer ·
creative-director (D28 stillness, pillar guardian) · camera · combat · animation ·
enemy-ai · player-control. Human approval: "全按推荐" (all 31 agenda verdicts
approved on their recommended direction), 2026-07-21.

## Summary

《无归》's no-lock, one-hit-kill camera has three undecided contracts: whether it
provides directional **look-ahead** so a wall-hugging off-screen enemy cannot land
an unseen killing blow, whether deadzone×lerp + shake are **implemented via Phaser
built-ins or hand-rolled** (which governs headless testability and frame-rate
independence), and whether the **player-death camera shakes or holds still**. This
ADR decides: **(D26)** add a small, logic-clock-driven directional look-ahead as
the primary off-screen-death safety margin, backed by the enemy-AI off-screen
audio tell as secondary insurance; **(D27)** wrap Phaser built-ins
(`setDeadzone` / `startFollow` / `camera.shake` / `centerOn`) with the
fairness-critical margin carried by the frame-rate-independent deadzone box + the
logic-clock look-ahead (not by the lerp transient); **(D28)** the player-death
camera **holds still, no shake** — shake is the language of *inflicted* violence
(enemy death / hazard / heavy hit), stillness the language of *endured* violence.

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | Phaser 3.90.0 |
| **Domain** | Camera (Scene2D), Rendering, Input (look-ahead reads aim/move dir) |
| **Knowledge Risk** | MEDIUM — Phaser 3 `Camera` (`startFollow`, `setDeadzone`, `setBounds`, `shake`, `centerOn`, `setZoom`, `roundPixels`) is in training data, but two behaviours must be confirmed at 3.90.0: (1) whether `startFollow`'s lerp is applied per render frame with a **fixed** (non-delta-scaled) coefficient, making it frame-rate dependent; (2) `camera.shake` internal decay curve + its `t/duration` division (the `duration<=0` NaN footgun). |
| **References Consulted** | `docs/engine-reference/phaser/VERSION.md` (UI-camera / `cameras.add`, shake); `docs/architecture/adr-001-frame-clock-hitstop.md` (fixed 60 Hz clock, `renderAlpha`, `DeathHold` freeze source, `KILL_FREEZE_EXIT` release-frame shake anchor); `design/gdd/camera-system.md` (Rules 1–7, Formulas 1–4, Tuning); `design/gdd/enemy-ai.md` (`ENEMY_ATTACK_TELEGRAPH.offscreen` audio-tell flag); `design/registry/entities.yaml` (`hitstop_kill=5`) |
| **Post-Cutoff APIs Used** | None. All APIs used (`Camera.startFollow/setDeadzone/setBounds/shake/centerOn/setZoom/roundPixels`, `cameras.add`) predate the cutoff and are stable Phaser 3 surface. |
| **Verification Required** | (1) Confirm `startFollow(target, roundPixels, lerpX, lerpY)` at 3.90.0 applies lerp **per render frame** with a fixed coefficient (frame-rate dependent) — if so, the steady-state visible forward margin must be measured at 60/120/144 Hz (fairness). (2) Confirm `camera.shake(duration, intensity)` `duration` is **ms** and that `duration<=0` divides by zero → NaN scroll → whole-screen render corruption (drives the ≥1-frame clamp). (3) Confirm `roundPixels=true` rounds only final render, not internal sub-pixel scroll accumulation (else low-lerp <0.5px/frame rounds to 0 → ~12px dead-band stair-stepping). (4) Confirm `centerOn` hard-snaps scroll (skips lerp) for respawn/teleport. |

> **Note**: Knowledge Risk is MEDIUM — re-validate if the project upgrades engine
> versions (especially any move toward Phaser 4, whose camera API differs).

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-001 (Frame-Clock & Hit-Stop Authority) — the fixed 60 Hz logic clock, `renderAlpha` render interpolation, the `DeathHold` freeze source, and the `KILL_FREEZE_EXIT` release-frame shake anchor are all defined there and consumed here. **Must be Accepted before this ADR can be implemented.** |
| **Enables** | Camera epic (all AC rewrites — steady-state assertions, off-screen fairness test, death-beat wiring), HUD epic (world-camera / UI-camera separation contract, "HUD 层不震动"). |
| **Blocks** | Camera epic stories cannot start until Accepted (they reference this ADR for `startFollow` vs hand-rolled, shake units, look-ahead, death stillness). coding-standards mandates every system have an ADR — camera had **none** (`docs/architecture/` held only `tr-registry.yaml`); this ADR satisfies that requirement. |
| **Ordering Note** | ADR-002 (Event Bus / Combat Resolution) owns `PLAYER_DIED` as the sole-publisher event the camera subscribes to; ADR-006 (Scene/Preload) owns the `init(bounds)` lifecycle and the `death→retry` transition the camera's `onDeathHoldComplete` callback hands off to. This ADR consumes both contracts but does not redefine them. |

## Context

### Problem Statement

The camera GDD explicitly flags its own most-likely-to-break-in-playtest gap: in a
no-lock, one-hit-kill game the camera follows only the player with a deadzone +
bounds clamp, so a **wall-hugging lethal enemy can be entirely off-screen** when it
strikes (camera GDD Open Questions, line 405). A death you "never saw" violates the
"每次死亡可回溯 / 我判断失误而非我根本没看到" pillar. Two further contracts are
undecided and block the camera epic:

- **Implementation authority.** Whether the deadzone×lerp composition and the shake
  decay curve are Phaser-owned or hand-rolled decides headless testability, which
  camera AC can be automated, and — critically — whether follow is frame-rate
  independent (ADR-001 D1 requires fairness windows identical at 60/120/144 Hz).
  The camera GDD deferred this to "the Camera ADR" (Overview line 30; mechanical
  fixes #31, #32, #37).
- **Death-beat symmetry conflict.** animation's AC-HD-10 + Rule 7 lock the
  player-death timeline to be item-by-item symmetric with enemy death **including
  shake**, but the camera GDD (Rule 7) specifies death uses **stillness, not
  shake**. AC-HD-10 must FAIL against the camera unless one side yields (agenda
  D28). This guards the "你不会越来越强" anti-pillar.

Cost of not deciding: the camera epic cannot author its AC (steady-state vs
single-frame, off-screen fairness, death wiring), the "unseen death" fairness hole
ships untested, and animation's symmetry AC is a permanent red test.

### Current State

- **Follow / deadzone / bounds / shake** are all specified in the GDD against
  Phaser built-ins (`startFollow`, `setDeadzone`, `setBounds`, `camera.shake`,
  `setZoom`, `roundPixels`) but the GDD says "组合归属 … 由 Phaser 拥有" **provisionally,
  pending this ADR** (Rules 1, 2, 5; Formulas 2, 3).
- **No look-ahead** exists. The camera locks to `body.center` + deadzone; nothing
  biases the view toward the direction of travel/aim.
- **Shake values are internally inconsistent**: Rule 5 + Formula 3 (revised
  2026-07-21) use `intensity_strong = 0.006` (7.68 px peak, ≤ the `shake_max_offset_px = 8`
  budget) and `duration` in **frames** (7/6/5), but the **Tuning Knobs table still
  lists `shake_intensity_strong = 0.012`** (line 298) and AC line 365 still calls
  `shake('strong', 120)` in **ms** with `0.012`. These are stale and must be pinned.
- **Death beat**: the camera subscribes `PLAYER_DIED` → `playDeathBeat()` →
  `DeathHold`; the *freeze* is wired by ADR-001 D3 (`DeathHold` source,
  `expiresAtMasterFrame = M + hitstop_kill(5)`, priority DeathHold(100) > KillStill(50)).
  Whether that beat **shakes** is the open D28 question.
- `enemy-ai.md` already carries an `offscreen: boolean` on `ENEMY_ATTACK_TELEGRAPH`
  that "触发听觉预兆强化(背刀公平兜底)" — a ready-made secondary safety net for D26.

### Constraints

- **Engine**: Phaser 3.90.0, WebGL/Canvas. Phaser's `startFollow` lerp runs on the
  render loop (variable delta); this ADR must reconcile it with ADR-001's fixed
  60 Hz fairness requirement.
- **Performance**: 60 FPS / 16.67 ms · camera budget **< 0.2 ms/frame** (< 1.2 %),
  < 100 draw calls, 512 MB. Camera adds no draw calls (it moves scroll, not
  geometry).
- **Testability**: camera is presentation, but the **fairness-relevant** quantities
  (deadzone margin, look-ahead offset, shake peak clamp, death-stillness) must have
  deterministic, ideally headless-assertable AC. Hand-rolled math is trivially
  unit-testable; Phaser-owned internals are not — this is the core D27 trade.
- **Forbidden patterns** (technical-preferences): no hardcoded balance values
  (shake tiers / lerp / look-ahead / hold frames must be config knobs), no `any`,
  no global gameplay state.
- **Pillars**: no-lock legibility ("像剑术大师一样观察"), traceable death, and the
  anti-pillar "你不会越来越强" (death is endured, not celebrated).

### Requirements

- A bounded, tunable forward safety margin so lethal threats in the direction of
  travel/aim are on-screen before they can strike (frame-rate independent).
- A single implementation authority for follow/deadzone/shake with defined
  testability and confirmed frame-rate independence at 60/120/144 Hz.
- Shake with a hard peak clamp (±8 px), a `duration<=0` NaN guard, and canonical
  frame-unit durations + intensities that resolve the 0.006/0.012 conflict.
- A player-death camera beat that is symmetric *in weight* with enemy death yet
  distinguishes inflicted (shake) from endured (stillness) violence.
- All camera durations in **integer frames @ 60 Hz**; ms only at the Phaser
  `camera.shake` boundary and the render-interpolation boundary (ADR-001 D1).

## Decision

Three coupled rulings (agenda decisions D26, D27, D28), adopted on their
recommended directions.

### D26 — Directional look-ahead is the PRIMARY off-screen-death safety margin; AI audio-tell is secondary

Add a small, tunable **directional look-ahead** that biases the followed point in
the direction of the player's motion (MVP: movement direction; when independent aim
returns with throwing — ADR-004/D23 — it reads aim direction). This shifts the view
*toward the danger the player is moving into*, widening the on-screen forward margin
so a wall-hugging lethal enemy in that direction is visible before its active frame.

**Look-ahead is computed on the fixed 60 Hz logic clock** (ADR-001 D1), so the
forward margin it grants is identical at 60/120/144 Hz:

```
// per fixed logic step (frameClock.step); NOT per render frame
desiredLookahead = normalize(playerVelocity) * lookahead_distance_px   // 0 when speed ~ 0
lookahead        = lerp(lookahead, desiredLookahead, lookahead_lerp)   // smoothed, avoids snap on turns
followPoint      = playerBody.center + lookahead                        // this is what Phaser follows
```

- `lookahead_distance_px` (new knob, default **100**, safe range **0–200 px**) is
  **quantized so the total forward visibility margin stays ≥ the player's reaction
  distance**: with `deadzone_half_x = 240 px` the player already sees 240 px ahead
  before the camera pans; look-ahead adds up to `lookahead_distance_px` more in the
  travel direction. The invariant is `deadzone_half + lookahead_distance_px ≤` the
  distance the fastest closing enemy covers in the player's minimum reaction window
  (dodge_startup 3 + iframe cover, per ADR-001 D5). This is the "量化 ≤ 反应边距"
  constraint — calibrate against player-control's real `base_move_speed` and the
  fastest enemy approach speed in a fairness playtest before locking the default.
- `lookahead_lerp` (new knob, default **0.08**, range 0.02–0.2) smooths look-ahead
  so a direction reversal does not whip the view; it advances on the logic clock
  like the follow lerp.
- **Secondary insurance (B fallback, already present)**: the enemy-AI
  `ENEMY_ATTACK_TELEGRAPH.offscreen` flag fires an intensified **audio tell** when a
  telegraphing enemy is off-screen, and AI spawn/telegraph rules must not initiate a
  lethal attack from fully off-screen without that tell. Look-ahead is the primary
  visual margin; the audio tell + spawn rule are the backstop for the residual case
  (enemy directly behind travel direction).

Rationale (D26 rec "A 为主 + B 兜底"): a small look-ahead is the cheapest, most
direct way to close the camera's self-identified fairness hole, and putting it on
the logic clock keeps the margin hardware-independent. AI-side insurance alone
would leave the camera blind by design.

### D27 — Wrap Phaser built-ins; fairness margin carried by deadzone + logic-clock look-ahead, not by the lerp transient

Adopt **A (封装 Phaser 内置)**. `CameraController` wraps `startFollow` +
`setDeadzone` + `setBounds` + `camera.shake` + `centerOn` + `setZoom` + `roundPixels`
rather than hand-rolling deadzone/lerp/shake. This minimizes implementation and
maintenance cost and keeps sub-pixel scroll + shake decay as engine-owned, battle-
tested code.

Reconciling with ADR-001 frame-rate independence — the resolution is **where the
fairness-critical quantity lives**:

> The player's guaranteed forward visibility is carried by **(a) the deadzone box
> — a 480×270 px region that is identical at any refresh rate — plus (b) the
> look-ahead offset, computed on the fixed 60 Hz logic clock (D26).** Phaser's
> `startFollow` lerp performs only the **cosmetic catch-up transient** outside the
> deadzone; the lerp being render-delta-driven changes only how *quickly* the
> camera re-centers, never the guaranteed on-screen margin.

Concretely:
- `startFollow(followTarget, roundPixels=true, follow_lerp, follow_lerp)` where
  `followTarget` is a proxy whose position is the D26 `followPoint`
  (`playerBody.center + lookahead`), updated each **fixed logic step**. Phaser
  interpolates render frames between logic positions; high-refresh smoothness comes
  from Phaser's own render cadence + `renderAlpha` (ADR-001), **not** from an extra
  lerp layer.
- `setDeadzone(480, 270)` owns the deadzone→pan composition (the GDD's Formula 2 is
  now explicitly a *steady-state model for reasoning*, not a hand-rolled per-frame
  formula — mechanical fix #31).
- `roundPixels=true` rounds only final render (sharp 水墨 lines); internal scroll
  accumulates in float (guards the <0.5 px/frame → 0 dead-band; **Verification #3**).
- **Fairness verification gate**: measure the steady-state *visible forward margin*
  at 60/120/144 Hz. If Phaser's fixed-coefficient render-lerp makes that margin vary
  by **more than ±1 reaction frame** across refresh rates, switch the follow to a
  fully logic-tick-driven proxy (compute camera scroll ourselves each step, set via
  `centerOn`/`scrollX/Y`) — this **fallback path B is isolated behind the same
  `CameraController` wrapper**, so the swap touches one class and no callers. This is
  the reversibility hedge: wrap now, escalate to hand-rolled follow only if the
  measured margin fails.

**Shake** stays Phaser-owned (`camera.shake(durationMs, intensity)`) with three ADR
guards the wrapper enforces:
1. **Frame→ms at the boundary only**: `shake(tier, durationFrames)` converts
   `durationMs = durationFrames × 16.6667` (ADR-001-permitted render/IO boundary).
2. **`duration<=0` guard**: clamp to ≥1 frame + warn; never pass ≤0 to Phaser
   (else internal `remaining/duration` → NaN → whole-screen render corruption;
   **Verification #2**).
3. **Peak clamp**: `peak_px = min(intensity × viewport_size, shake_max_offset_px)`,
   `shake_max_offset_px = 8`; at boundary clamp shake into the level bounds so a
   wall-hugging kill never flashes outside the level (GDD Edge Case).

Determinism note: shake is cosmetic and uses `random(-1,1)` — it is **excluded from
Logic AC**; camera AC assert the *steady-state / clamp / wiring* facts (peak ≤ 8 px,
duration clamp, no-shake-on-death, deadzone margin), not per-frame shake offsets.

### D28 — Player-death camera HOLDS STILL (no shake); AC-HD-10 relaxed to "symmetric in every beat except shake"

The player-death camera beat uses **stillness, not shake**. Shake is reserved for
*inflicted* violence — **enemy death, hazard hit, heavy hit** (Rule 5); the player's
own death is *endured*, and Player Fantasy writes "那一刻你不欢呼，你在呼吸". A strong
shake on your own death would read as a *victory/impact* cue — exactly the
"越来越强" anti-pillar the design forbids.

Wiring (freeze is ADR-001 D3; this ADR owns the **no-shake stillness spec + the
hold + the handoff**):

```
on PLAYER_DIED (sole publisher = combat, ADR-002):
  camera.playDeathBeat() -> enter DeathHold state
  // ADR-001 D3: DeathController pushes DeathHold freeze
  //   { scope:'WORLD_VISUAL', entityIds:[player], priority:100,
  //     expiresAtMasterFrame: M + hitstop_kill(5) }   // step ①: 凝止 5f (~83ms)
  // worldVisualFrozen()==true  -> camera holds, no follow, NO shake
  after freeze release (M+5):
    hold position for death_hold_frames (default 24, ~400ms)   // step: 停留
    // NO camera.shake() is ever issued on this path
  on hold complete:
    onDeathHoldComplete()  ->  scene-management owns death->retry hard-cut (ADR-006)
```

- The player-death path **must never call `camera.shake()`**; DeathHold rejects new
  shakes while `worldVisualFrozen()` (GDD state-machine rule).
- **AC-HD-10 (animation) is relaxed** from "player death item-by-item symmetric with
  enemy death *including shake*" to **"symmetric in every beat *except* shake"** —
  weight-symmetry (freeze frames, 化墨归白, 去饱和→回色, music hard-cut, timing) is
  preserved and each beat keeps a deterministic frame duration @60fps (co-resolved
  with mechanical fix #67); only the shake beat is asymmetric by design (inflicted
  vs endured). Enemy death **keeps** its strong shake on the `KILL_FREEZE_EXIT`
  release frame (ADR-001 D2); player death does not.

Rationale (D28 rec B): stillness better renders "呼吸/承受" and still upholds the
anti-pillar, while "分量对称 + 施加/承受的诗意区分" satisfies the symmetry intent
combat/animation require without the literal shake. This is a creative-guardian
ruling (CD + combat + animation + camera co-signed), not a unilateral technical
call.

### Architecture

```
        combat (ADR-002 sole publisher)          scene-management (ADR-006)
                 │  PLAYER_DIED                          ▲  init(bounds) / shutdown()
                 │  setCombatMode(bool)                  │  onDeathHoldComplete()
                 │  shake('strong'|'weak', frames)       │
                 ▼                                       │
        ┌───────────────────────────────────────────────┴───────────┐
        │  CameraController  (wraps Phaser Camera — D27)             │
        │                                                            │
        │  Following / Combat-Stable / DeathHold / Resetting         │
        │  (shake = concurrent offset, orthogonal, not an FSM state) │
        │                                                            │
        │  ── per fixed logic step (ADR-001 D1) ──                   │
        │  followPoint = body.center + lookahead   (D26)             │
        │  lookahead   = lerp(.., vel*dist, lookahead_lerp)          │
        │                                                            │
        │  ── Phaser-owned (D27) ──                                  │
        │  startFollow(followTarget, roundPixels, lerp, lerp)        │
        │  setDeadzone(480,270) · setBounds · setZoom(1.0)           │
        │  camera.shake(frames*16.6667 ms, intensity)  [±8px, dur≥1] │
        │  centerOn(target)  ← snapToTarget()/recenter() (teleport)  │
        └───────────────────────────┬────────────────────────────────┘
                                     │ world-camera scroll
                                     ▼
     world camera  ── HUD on a SEPARATE UI camera (cameras.add): screen-fixed,
                       does NOT shake ("HUD 层不震动")  ── ADR consumed by HUD epic
                                     ▲
        enemy-ai:  ENEMY_ATTACK_TELEGRAPH.offscreen → audio tell (D26 secondary)
```

### Key Interfaces

```typescript
type ShakeTier          = 'strong' | 'medium' | 'weak';
type CameraFollowState  = 'Following' | 'CombatStable' | 'DeathHold' | 'Resetting';
interface Bounds        { x: number; y: number; width: number; height: number; }

interface ICameraController {
  // Lifecycle — owned by scene-management (ADR-006)
  init(bounds: Bounds): void;              // setBounds + setZoom(1.0) + setDeadzone
  shutdown(): void;                        // clear follow, clear shake, reset

  // Follow — target is playerBody; controller adds look-ahead on the logic clock (D26)
  follow(playerBody: IPhysicsBody): void;  // follows body.center (physics-centre contract)
  snapToTarget(): void;                    // centerOn, skip lerp (respawn/teleport)
  recenter(): void;                        // alias of snapToTarget

  // Combat mode — lerp 0.1 <-> 0.04 with combat_mode_cooldown (30f) hysteresis
  setCombatMode(active: boolean): void;

  // Shake — duration in FRAMES; converted to ms only at the Phaser boundary (D27)
  //   player-death path MUST NOT call this (D28)
  shake(tier: ShakeTier, durationFrames: number): void;

  // Death beat — subscribed to PLAYER_DIED (sole publisher = combat, ADR-002)
  playDeathBeat(): void;                   // enter DeathHold; NO shake (D28)
  // fires when hold completes -> scene-management death->retry (ADR-006)
  readonly onDeathHoldComplete: Signal<void>;

  // Frame-rate independence hook (ADR-001) — driven each fixed logic step
  stepLogic(frameClock: IFrameClock, playerVelocity: Vector2): void;
}

// Canonical camera constants (config-driven; no hardcoding — technical-preferences).
// Frames @60fps are canonical; ms shown only for the shake boundary.
const CAMERA = {
  // Follow / deadzone
  FOLLOW_LERP_EXPLORE:      0.10,          // clamp domain [0.01, 1.0]
  FOLLOW_LERP_COMBAT:       0.04,
  DEADZONE:                 { w: 480, h: 270 },
  COMBAT_MODE_COOLDOWN_F:   30,            // 30f == 500ms hysteresis (was ms; now frames — ADR-001)
  TELEPORT_SNAP_THRESHOLD:  640,           // px == viewport_half; > this => snap not lerp

  // Look-ahead (D26 — NEW)
  LOOKAHEAD_DISTANCE_PX:    100,           // range 0..200; quantise <= reaction margin
  LOOKAHEAD_LERP:           0.08,          // range 0.02..0.2

  // Shake (D27 — resolves the 0.006 vs stale 0.012 conflict; body values are authoritative)
  SHAKE: {
    strong: { intensity: 0.006,  durationFrames: 7 },  // ~7.68px peak (enemy death only)
    medium: { intensity: 0.004,  durationFrames: 6 },  // hazard (no MVP caller)
    weak:   { intensity: 0.0025, durationFrames: 5 },  // heavy hit
  },
  SHAKE_MAX_OFFSET_PX:      8,             // hard peak clamp + boundary in-set

  // Death beat (D28 — freeze itself owned by ADR-001 D3)
  HITSTOP_KILL_F:           5,             // registry authority (entities.yaml)
  DEATH_HOLD_FRAMES:        24,            // ~400ms post-freeze still hold
} as const;
```

### Implementation Guidelines

1. `CameraController` is a thin wrapper over one Phaser `Camera`; the follow target
   is a proxy point (`body.center + lookahead`) updated in `stepLogic` on the fixed
   clock, **not** re-read per render frame.
2. Store every duration as integer frames from config; the only ms conversion is
   `durationFrames × 16.6667` inside `shake` at the `camera.shake` boundary.
3. `shake` guards: clamp `durationFrames` to ≥1 + warn on ≤0; clamp peak to
   `SHAKE_MAX_OFFSET_PX`; in-set the offset at level bounds. Multiple same-frame
   shakes take the highest tier (no stacking).
4. The player-death code path calls `playDeathBeat()` and **never** `shake()`;
   assert this in an AC (no `camera.shake` invocation on `PLAYER_DIED`).
5. Look-ahead default (100 px) is a **calibration placeholder** — lock it only after
   the D26 fairness playtest measures the fastest-closing-enemy reaction margin
   against real `base_move_speed`.
6. HUD renders on a **separate UI camera** (`scene.cameras.add`), screen-fixed and
   shake-exempt; the wrapper's shake affects the world camera only.
7. Run the D27 frame-rate-independence gate (60/120/144 Hz forward-margin measure)
   before locking `startFollow` lerp; keep the hand-rolled-follow fallback behind the
   wrapper.

## Alternatives Considered

### Alternative 1: No look-ahead — rely solely on AI spawn rules + audio tells (D26 option B)

- **Description**: Camera never biases toward travel direction; off-screen lethality
  is prevented purely by enemy-AI spawn/telegraph rules + the `offscreen` audio tell.
- **Pros**: Zero camera complexity; view stays perfectly player-centred.
- **Cons**: Leaves the camera blind *by design* to the exact direction the player is
  moving into; pushes the entire fairness burden onto AI rules that are harder to
  guarantee across all level layouts.
- **Estimated Effort**: Lower (camera), higher (AI rule coverage + QA).
- **Rejection Reason**: A small logic-clock look-ahead is the most direct, testable
  margin; AI insurance is kept as the *secondary* net, not the sole one (rec A+B).

### Alternative 2: Hand-roll deadzone + lerp + shake (D27 option B)

- **Description**: Implement deadzone, lerp, and linear-decay shake ourselves for
  full determinism and headless unit tests, driving everything on the fixed clock.
- **Pros**: Fully deterministic and headless-testable; frame-rate independence by
  construction; no reliance on unverified Phaser internals.
- **Cons**: Must self-prove frame-rate independence, sub-pixel accumulation, and
  divide-by-zero guards Phaser already handles; larger surface, more maintenance.
- **Estimated Effort**: Significantly higher up front.
- **Rejection Reason**: MVP cost control (rec A). The fairness-critical margin is
  already frame-rate independent via the deadzone + logic-clock look-ahead, so the
  render-delta lerp only affects a cosmetic transient. Hand-rolled follow is kept as
  an isolated **fallback** if the D27 verification gate fails — reversibility without
  paying the cost up front.

### Alternative 3: Player death shakes, literal symmetry with enemy death (D28 option A)

- **Description**: Player death fires the same strong shake as enemy death so the
  timelines are item-by-item identical (satisfies AC-HD-10 as originally written).
- **Pros**: Trivial symmetry; no AC relaxation; one death codepath.
- **Cons**: A shake on *your own* death reads as impact/triumph — the "越来越强"
  anti-pillar; contradicts "你不欢呼，你在呼吸".
- **Rejection Reason**: Violates the endured-vs-inflicted distinction the pillars
  demand; weight-symmetry (option B) preserves the intent of AC-HD-10 without the
  tonal error.

### Alternative 4: Dynamic zoom for legibility

- **Description**: Zoom out in multi-enemy fights to reveal more battlefield.
- **Pros**: More on-screen threats without look-ahead.
- **Cons**: Variable zoom changes the pixel-distance judgement a one-hit-kill game
  depends on ("距离误判即死亡"); breaks the deadzone's fixed pixel size and the
  "背景几乎静止" framing.
- **Rejection Reason**: Zoom is release-locked at 1.0 (GDD Rule 3); range exists for
  prototyping only. Look-ahead solves legibility without destabilising distance cues.

## Consequences

### Positive

- The camera's self-identified "unseen death" fairness hole gets a primary,
  frame-rate-independent, tunable margin (look-ahead) + a secondary AI audio net.
- One implementation authority (Phaser wrapper) with the lowest MVP cost, and the
  fairness margin provably independent of refresh rate (deadzone + logic-clock
  look-ahead).
- Shake values pinned (0.006/0.004/0.0025, frames 7/6/5, ±8 px clamp,
  `duration≤0` NaN guard), resolving the 0.006-vs-0.012 GDD conflict.
- Player death reads as endured, not triumphant — the anti-pillar holds while weight
  symmetry with enemy death is preserved; AC-HD-10 becomes green-able.
- coding-standards "every system has an ADR" satisfied for the camera.

### Negative

- Phaser's `startFollow` lerp is render-delta driven; we accept a cosmetic
  transient that is *not* frame-rate independent and must pass a measurement gate
  (fallback: hand-rolled follow behind the wrapper).
- Look-ahead adds a knob and a turn-reversal smoothing concern; the default (100 px)
  is a placeholder pending a fairness playtest.
- Shake internals stay Phaser-owned → per-frame shake offset is not headless-
  assertable (we assert steady-state/clamp/wiring instead).
- Player/enemy death codepaths intentionally diverge on shake — a maintained
  asymmetry that reviewers must not "fix" back to symmetric.

### Neutral

- The camera GDD's provisional "组合由 Phaser 拥有" wording (Rules 1/2/5, Formulas
  2/3) is now ADR-ratified rather than provisional; Formula 2 is reframed as a
  steady-state reasoning model, not a per-frame implementation formula.
- `combat_mode_cooldown` is restated from 500 ms to 30 frames (ADR-001 unit
  alignment) — same duration, canonical unit.

## Risks

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|-----------|
| Phaser `startFollow` render-lerp makes the visible forward margin vary across 60/120/144 Hz | Medium | High | D27 verification gate measures margin at all three refresh rates; swap to logic-tick follow (fallback B, behind wrapper) if it varies > ±1 reaction frame |
| Look-ahead default (100 px) mis-calibrated vs real move/enemy speeds → still an unseen death, or nauseating over-lead | Medium | High | Placeholder default; lock only after D26 fairness playtest against `base_move_speed`; AI `offscreen` audio tell backstops the residual |
| `camera.shake(duration≤0)` NaN → whole-screen render corruption | Low | High | ≥1-frame clamp + warn in the wrapper; never pass ≤0 to Phaser |
| `roundPixels` rounds internal scroll → ~12 px dead-band / stair-step at low lerp | Medium | Medium | Verify roundPixels affects only final render; keep float scroll accumulation (Verification #3) |
| Look-ahead whips view on rapid direction reversals | Medium | Low | `lookahead_lerp` smoothing (0.08) on the logic clock; tune in feel playtest |
| Reviewers "restore" symmetric death shake, breaking the anti-pillar | Low | Medium | D28 rationale documented; AC-HD-10 relaxation explicit; asserted by a no-shake-on-death AC |

## Performance Implications

| Metric | Before | Expected After | Budget |
|--------|--------|---------------|--------|
| CPU (frame time) | ~0 (no camera) | ≤ ~0.2 ms/frame (follow + deadzone + look-ahead vector + optional shake) | 16.67 ms |
| Draw Calls | n/a | +0 (camera moves scroll, adds no geometry) | < 100 |
| Memory | n/a | Negligible (one Camera + one UI camera + small state) | 512 MB |
| Load Time | n/a | Unaffected | — |
| Network | n/a | N/A (single-player) | — |

## Migration Plan

1. Introduce `CameraController` wrapping Phaser `Camera`; wire `init(bounds)` /
   `shutdown()` to scene-management (ADR-006), `follow(playerBody)` to player-control.
2. Add the D26 look-ahead: `stepLogic(frameClock, playerVelocity)` computes
   `followPoint` each fixed step; register `lookahead_distance_px` / `lookahead_lerp`
   as config knobs.
3. Pin shake config (0.006/0.004/0.0025, frames 7/6/5, `shake_max_offset_px=8`);
   update GDD **Tuning table** (line 298: 0.012→0.006 etc.) and **AC** (line 365:
   `shake('strong',120ms,0.012)` → `shake('strong', 7 frames)`), and the `medium`
   MVP-no-caller note — this is mechanical fix #32/#35 completion.
4. Subscribe `PLAYER_DIED` (ADR-002) → `playDeathBeat()`; enter DeathHold via the
   ADR-001 D3 freeze; enforce **no shake** on this path; fire `onDeathHoldComplete`
   → scene-management death→retry (ADR-006). Update animation AC-HD-10 to the
   relaxed "symmetric except shake" wording (co-resolve mechanical fix #67).
5. Run the D27 frame-rate-independence gate (60/120/144 Hz forward-margin measure);
   if it fails, activate the hand-rolled-follow fallback inside the wrapper.
6. Author camera AC: deadzone steady-state margin, look-ahead forward margin,
   shake peak ≤ 8 px + `duration≤0` clamp, no-shake-on-`PLAYER_DIED`,
   snap-on-teleport.

**Rollback plan**: the wrapper isolates Phaser; reverting D27 to hand-rolled follow
swaps the follow internals of one class with no caller changes. D26 look-ahead is a
knob set to 0 to disable. D28 is a design ruling, not code to roll back.

## Validation Criteria

- [ ] With look-ahead enabled, a wall-hugging enemy in the player's travel direction
      is on-screen ≥ the player's minimum reaction window before its active frame
      (off-screen-death fairness test).
- [ ] Steady-state visible forward margin varies ≤ ±1 reaction frame across
      60/120/144 Hz (D27 frame-rate-independence gate) — else fallback activates.
- [ ] `shake('strong', 7)` peaks ≤ 8 px and decays to 0; `shake(_, 0)` clamps to 1
      frame + warns, never NaNs the screen.
- [ ] `PLAYER_DIED` produces a still DeathHold (5f freeze + 24f hold) with **zero**
      `camera.shake` calls; enemy death still shakes on `KILL_FREEZE_EXIT`.
- [ ] Player in deadzone (480×270) → camera fully static (background truly still).
- [ ] Teleport/respawn (> 640 px single-frame displacement, or explicit
      `snapToTarget`) hard-centres via `centerOn`, no long slide.
- [ ] Camera per-frame cost < 0.2 ms at 60 FPS with follow + look-ahead + active
      shake.

## GDD Requirements Addressed

| GDD Document | System | Requirement | How This ADR Satisfies It |
|-------------|--------|-------------|--------------------------|
| `design/gdd/camera-system.md` | Camera | Open Q line 405 "无预警死亡的公平性：静止相机+仅跟随玩家 → 敌人可能从盲区边缘致命一击" | D26 logic-clock directional look-ahead as primary frame-rate-independent forward margin + enemy-AI `offscreen` audio tell as secondary insurance |
| `design/gdd/camera-system.md` | Camera | Overview line 30 + Rules 1/2/5 "技术实现（封装 vs 自研、帧率无关性）延至 ADR-005"; mechanical fixes #31/#32/#37 | D27 wraps Phaser `setDeadzone`/`startFollow`/`camera.shake`; fairness margin carried by deadzone + logic-clock look-ahead; Formula 2 reframed as steady-state model; shake decay Phaser-owned with ±8 px clamp + `duration≤0` guard |
| `design/gdd/camera-system.md` | Camera | Rule 5 + Tuning line 298 shake value conflict (body 0.006 vs Tuning 0.012; AC line 365 ms) | D27 pins authoritative 0.006/0.004/0.0025 intensities, 7/6/5-frame durations, `shake_max_offset_px=8`; `shake(tier, durationFrames)` with frame→ms only at the Phaser boundary |
| `design/gdd/camera-system.md` | Camera | Rule 7 "玩家之死镜头用凝止而非震动" | D28 player-death holds still, never calls `shake()`; DeathHold rejects shakes while `worldVisualFrozen()` |
| `design/gdd/animation-system.md` | Animation | AC-HD-10 + Rule 7 death timeline "逐项对称含 shake" conflicts with camera stillness | D28 relaxes AC-HD-10 to "symmetric in every beat except shake"; weight-symmetry + deterministic per-beat frame durations preserved (co-resolve mechanical fix #67), only shake asymmetric (inflicted vs endured) |
| `design/gdd/combat-system.md` | Combat | 斩杀"同帧 shake + 音乐戛然而止"于释放帧对齐；`PLAYER_DIED` 唯一发布者 | Enemy-death shake fires on `KILL_FREEZE_EXIT` release frame (ADR-001 D2); camera subscribes `PLAYER_DIED` (sole publisher = combat, ADR-002) and does not self-adjudicate death |
| `design/gdd/enemy-ai.md` | Enemy AI | `ENEMY_ATTACK_TELEGRAPH.offscreen` "触发听觉预兆强化（背刀公平兜底）" | D26 adopts the `offscreen` audio tell as the secondary off-screen-lethality net behind the primary look-ahead margin |
| `design/registry/entities.yaml` | Registry | `hitstop_kill=5` (frames) "死亡节拍 step① 定格 + shake 于释放帧对齐" | D28 death hold consumes `hitstop_kill=5` for the freeze (via ADR-001 D3) but suppresses shake on the player-death path |

## Related

- Depends on ADR-001 (Frame-Clock & Hit-Stop Authority) — fixed 60 Hz logic clock,
  `renderAlpha`, `DeathHold` freeze source, `KILL_FREEZE_EXIT` release-frame anchor.
- Consumes ADR-002 (Event Bus Ownership & Combat Resolution) — `PLAYER_DIED` sole
  publisher the camera subscribes to.
- Consumes ADR-006 (Scene, Preload & Input-Device Contract) — `init(bounds)`
  lifecycle + `death→retry` hard-cut the `onDeathHoldComplete` callback hands off to.
- Serves the HUD epic — world-camera / UI-camera separation ("HUD 层不震动").
- Ratifies provisional wording in `design/gdd/camera-system.md` (Rules 1/2/5,
  Formulas 2/3 "组合由 Phaser 拥有"); completes mechanical fixes #31, #32, #33, #35,
  #37 (camera) and co-resolves #67 (animation AC-HD-10).
