# ADR-006: Scene, Preload & Input-Device Contract

## Status

Accepted

## Date

2026-07-21

## Last Verified

2026-07-21

## Decision Makers

technical-director (owner) · producer (scope: preload model, runtime-rebind
defer) · game-designer · gameplay-programmer (input-device contract owner) ·
ui-programmer (HUD glyph consumer) · lead-programmer. Human approval: "全按推荐"
(all 31 agenda verdicts approved on their recommended direction), 2026-07-21.
Resolves agenda decisions **D29, D30, D31** (adrGroup =「场景与预加载」).

## Summary

《无归》's scene layer carries three unshipped contracts: a per-frame "sliced"
preload model that Phaser's `LoaderPlugin` physically cannot honour (loads are
async/event-driven, atlas decode + `texImage2D` upload is atomic), a pause menu
that structurally cannot reach settings (`scene_stack_max_depth = 2`), and an
MVP HUD that hard-depends on an input-device glyph contract the input system does
not expose. This ADR replaces the sliced preload with an **event-driven,
coarse-grained model** (idle-scene whole-group preload + `FAILED`/`INTERRUPTED`
states), routes **pause→settings as a depth-2 replacement transition carrying
`returnTo`**, and defines the **input-device contract** (`getActiveDevice()` /
`INPUT_DEVICE_CHANGED` / data-driven `getBinding()`) while **deferring runtime
rebinding** out of MVP.

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | Phaser 3.90.0 |
| **Domain** | Core (scene lifecycle / loading), Input |
| **Knowledge Risk** | MEDIUM — Phaser 3 `SceneManager`, `LoaderPlugin` and `Input.Gamepad` are in training data, but the exact 3.90.0 behaviour of `load.on('filecomplete')` granularity, `scene.launch`/`pause`/`stop` ordering, and `Gamepad` disconnect events must be confirmed against the pinned build |
| **References Consulted** | `docs/engine-reference/phaser/VERSION.md`; `design/gdd/scene-management.md` (§3.1 warm respawn, §4.2/4.3 preload formulas, §6 stack, transition table); `design/gdd/input-system.md` (§Action Mapping, §Context, Formula 2 buffer); `design/gdd/hud-system.md` (§7 pickup-prompt glyph, AC-25, §依赖表); `docs/architecture/adr-001-frame-clock-hitstop.md` (T_budget owner) |
| **Post-Cutoff APIs Used** | None. No streaming/Worker upload path in MVP (explicitly deferred to a future ADR). Preload uses stock `LoaderPlugin` + scene `preload()` only. |
| **Verification Required** | (1) Confirm Phaser 3.90.0 fires `load.on('complete')` once per scene `preload()` batch and that decode+GPU upload completes before `create()`. (2) Confirm `scene.stop(key)` + `scene.launch(key2)` while a base scene is `pause()`-d keeps the base paused and holds stack depth at 2. (3) Confirm `Input.Gamepad` `connected`/`disconnected` events fire on the pinned build; confirm brand detection from `Gamepad.id` is unreliable (justifies manual override). |

> **Note**: Knowledge Risk is MEDIUM — re-validate if the project upgrades engine
> versions (especially any move toward Phaser 4).

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-001 (Frame-Clock & Hit-Stop Authority) — `T_budget = 16.67 ms` (the 60 Hz render/frame budget) and all frame↔ms boundary conversions are owned there; ADR-004 (Durability & Weapon Contract) — warm-respawn resets *gameplay* weapon state to the starting weapon (D19), which this ADR's asset-cache-vs-gameplay-state split (§3.1) relies on. |
| **Enables** | HUD epic (pickup-prompt glyph rendering), Settings/Pause UI epic, cold-start loading-indicator work. |
| **Blocks** | Scene-management epic, HUD pickup-prompt story, Settings screen story — none can start until this ADR is Accepted (the device contract and preload states are their interface). |
| **Ordering Note** | ADR-001 must be Accepted first (frame budget). Independent of ADR-002/003/005 — may proceed in parallel. |

## Context

### Problem Statement

Three review blockers sit in the scene/preload/input layer, each capable of
shipping a broken core promise:

1. **Preload fiction (D29).** `scene-management.md` §4.2 specifies a per-frame
   "sliced" preload ("每帧最多加载 1 个小资源或 0.1 个大资源") gated by a
   `should_preload` frame-budget check. Phaser's `LoaderPlugin` is asynchronous
   and event-driven; it exposes **no per-frame time-sliced upload API**, and an
   atlas `decode` + `texImage2D` GPU upload is an **atomic** main-thread
   operation. The "no loading bar" player fantasy is built on an unimplementable
   mechanism, and the state machine has no `FAILED` / `INTERRUPTED` states, so
   preload failure and battle-time interruption are undefined.
2. **Pause cannot reach settings (D30).** The transition table has `menu→settings`
   but no `pause→settings`, and `scene_stack_max_depth = 2` structurally forbids
   `gameplay→pause→settings` (that needs depth 3). Almost every game lets the
   player change settings while paused.
3. **HUD hard-depends on a missing device contract (D31).** The MVP HUD
   (`hud-system.md` §7, AC-25) hard-depends on `getActiveDevice()` +
   `INPUT_DEVICE_CHANGED` + per-device binding lookup and forbids hard-coding
   `'E'`. The input system exposes **none** of these — it is pure-pull, event-less,
   with a "固定映射表" that reads as a hard-coded, non-data-driven binding. Worse,
   settings claims to include input config, input says it does **not** support
   runtime rebinding, and HUD assumes instant re-render on rebind — a three-way
   contradiction that would leave a permanently-failing QA test.

Cost of not deciding: scene-switch determinism cannot be tested, the pickup
prompt (a can-kill-you UI element) cannot be implemented, and the settings screen
is blocked.

### Current State

- `scene-management.md` §4.2 sliced preload + `should_preload` per-frame gate;
  `PreloadState = { IDLE, LOADING, READY }` (no `FAILED`/`INTERRUPTED`); §4.3
  readiness formula divides `A_loaded / A_total` with `A_total ∈ [1, N]` — a
  scene with `A_total = 0` (title/menu/pause/death/victory/settings, all marked
  "需要预加载 = 否") yields `0/0 = NaN` and can hang the death screen.
- §3.1 warm respawn conflates two things: Phaser's **texture cache** (must be
  retained → `T_preload = 0`) and **gameplay weapon state** (must reset per
  ADR-004 D19).
- Transition table: `menu→settings` via `launch()`, `settings→menu` via
  `stop()+resume()`; no `pause→settings`.
- `input-system.md`: pure-pull query API, no device query, no events, fixed
  mapping table, Edge Case "按住 Space > 200ms = 持续格挡" and an independent
  `Parry` action + `parry_window` knob (both removed by ADR-003 D15 — out of
  scope here but noted so we do not re-introduce them). "Open Questions: 无 — 所有
  设计问题已解决" is **false** and is revoked by this ADR.
- `hud-system.md` §7 / AC-25 / §6 / rule7: pickup glyph resolved from
  `'Pickup'` current binding per active device, **plus** "改键即时重渲染"
  (instant re-render on rebind) — the rebind half is unbuildable in MVP.

### Constraints

- **Engine**: Phaser 3.90.0. `LoaderPlugin` is async/event-driven; GPU atlas
  upload is atomic on the main thread; no time-sliced upload primitive.
- **Performance**: 60 FPS / 16.67 ms frame budget (`T_budget`, owned by ADR-001)
  · 512 MB. A single atlas upload may cost one frame; that hitch is only
  acceptable off the combat hot path.
- **Testability**: scene lifecycle + preload must have deterministic Logic tests
  (`tests/unit/**/*_test.ts`, `pnpm test`); no wall-clock, no real network.
- **Forbidden patterns**: no hardcoded balance/config values (bindings must be
  data-driven), no `any`, no synchronous IO in gameplay scenes.

### Requirements

- An implementable preload model on stock Phaser with defined failure and
  interruption behaviour, preserving "no loading bar" on the warm path.
- `A_total = 0` must never produce `NaN`/hang; empty-preload scenes switch
  instantly.
- Pause→settings→back with the scene stack never exceeding depth 2.
- A device-glyph contract the HUD can consume without hardcoding `'E'`, with
  bindings sourced from data (not code).
- Runtime rebinding explicitly out of MVP, with every "instant re-render on
  rebind" clause removed so no QA test is permanently red.

## Decision

Three coupled contracts. All timing is expressed in **frames @ 60 fps** (ADR-001);
`T_budget = 16.67 ms` is the only value that stays in ms because it is a render
boundary, and it is **owned by ADR-001** — this ADR references it, never
redefines it.

### D29 — Event-driven, coarse-grained preload

**Model.** Delete the per-frame sliced-loading fiction (§4.2 `should_preload`
gate and "每帧 0.1 个大资源"). Preloading is **event-driven and coarse-grained**:
an *idle scene* (`title`, `menu`) preloads the **entire asset group** of the next
gameplay scene in one `LoaderPlugin` batch, driven by Phaser loader events, and
accepts a **single one-frame hitch** when a large atlas performs its atomic GPU
upload. Because the hitch lands in an idle scene (no combat, no fairness window),
it is invisible to the player. **Gameplay-critical atlases MUST be uploaded
during idle-scene preload and MUST NOT upload mid-combat.**

**State machine (extended).**

```
PreloadState:
  IDLE ──START(group)──▶ LOADING
  LOADING ──loader 'complete' + readiness()──▶ READY
  LOADING ──loader 'loaderror' on CRITICAL asset──▶ FAILED
  LOADING ──INTERRUPT(reason)──▶ INTERRUPTED
  INTERRUPTED ──RESUME──▶ LOADING
  READY ──consumed by scene.start──▶ IDLE
  FAILED ──fallback──▶ IDLE (in the last stable scene)
```

- **FAILED**: a *critical* asset (`A_critical`, e.g. player/enemy sprite, core
  audio) `loaderror`s → abort the pending switch, **fall back to the last stable
  scene**, surface the existing "资源加载失败，请重试" prompt. Non-critical
  `loaderror` does **not** enter `FAILED`; it is tolerated by the readiness
  threshold below (placeholder + background retry).
- **INTERRUPTED**: idle-scene preload is paused when focus must go to gameplay
  (e.g. `gameplay` resumes from `pause`, or a battle spins up while a lookahead
  chunk is loading). `LoaderPlugin` is paused; on return to idle it `RESUME`s.
  Interruption never drops already-loaded assets.

**Events (bus, per ADR-002 naming):**

```
SCENE_PRELOAD_STARTED     { sceneKey, groupId, assetTotal, criticalTotal }
SCENE_PRELOAD_COMPLETE    { sceneKey, groupId }
SCENE_PRELOAD_FAILED      { sceneKey, groupId, failedKeys: string[], fallbackScene }
SCENE_PRELOAD_INTERRUPTED { sceneKey, reason: 'gameplay-focus' | 'battle' }
SCENE_PRELOAD_RESUMED     { sceneKey }
```

**Readiness formula (Formula 4.3, corrected).**

```
ready(scene) =
  (A_total == 0)                                    -> true    // empty-preload bypass
  else (A_critical == A_total_critical)
        AND (P_complete >= P_threshold)
where P_complete = A_loaded / A_total               // only evaluated when A_total > 0
```

| Symbol | Type | Range | Unit | Description |
|--------|------|-------|------|-------------|
| `A_total` | int | 0–N | count | total assets in the group |
| `A_loaded` | int | 0–N | count | assets fully loaded (decoded + uploaded) |
| `A_total_critical` | int | 0–M | count | critical subset size (M ≤ N) |
| `A_critical` | int | 0–M | count | critical assets loaded |
| `P_complete` | float | 0.0–1.0 | ratio | completion; **undefined and unused when `A_total = 0`** |
| `P_threshold` | float | 0.95–1.0 | ratio | default **0.98** (2 % non-critical tolerance) |

- **`A_total == 0` ⟹ `ready = true`** (title/menu/pause/death/victory/settings).
  This eliminates the `0/0 = NaN` hang; these scenes take an **instant-switch
  bypass** and never call `loader.load` (so `T_preload = 0` by construction).
- Boundary: `A_total = 1, A_loaded = 1 ⟹ P_complete = 1.0 ⟹ ready` (given
  criticals met). `A_total = 50, A_loaded = 49, criticals met ⟹ P_complete =
  0.98 ⟹ ready`.

**Warm-respawn asset-cache vs gameplay-state split (§3.1).** These are two
different things and MUST be handled separately:

- **Phaser texture/audio cache = RETAINED** across `death→gameplay` retry. The
  retry hits already-cached textures, so `loader.load` is **not called** ⟹
  `T_preload = 0` **by construction, not by timing luck**. This is the technical
  basis of the warm-respawn fantasy.
- **Gameplay weapon state = RESET** to the starting weapon per **ADR-004 (D19)**
  (`weapon:232` — weapon state does not persist across scenes). Retry restores no
  death-moment durability snapshot.

The invariant "`death→gameplay` retry ⟹ `loader.load` was never called" is a
**testable assertion** (spy on the loader), not a performance measurement.

**"No loading bar" verification.** Verified against **real frame rate** on the
`title → menu → gameplay` path: the loading indicator (ink brush) may appear
**only** on a cold first-entry when preload exceeds the cold-start threshold; it
is **unreachable** on `death→retry`, `pause→resume`, and every warm path (assert
in code, per §Visual). No per-frame `should_preload` budget math remains.

**Deferred**: true seamless streaming / Web Worker texture upload is **out of MVP
scope** and, if ever pursued, gets its own ADR. MVP accepts the one-frame
idle-scene hitch.

### D30 — pause→settings as a depth-2 replacement transition

**Do NOT raise `scene_stack_max_depth` to 3.** Instead, settings is reached from
pause by a **replacement transition carrying `returnTo`**, keeping the stack at
depth 2 (base + one overlay).

**Structure.** `gameplay` stays `pause()`-d (the base, retained) throughout.
The single overlay slot is swapped between `pause` and `settings`:

```
gameplay (paused, base)                      depth 1 base + …
   └─ pause (overlay)          ── open settings ──▶  settings (overlay)   // depth stays 2
   └─ settings (overlay)       ── back ──────────▶  pause (overlay)       // returnTo
```

**Transition-table additions / unification.** `settings` always carries
`SceneData.returnTo`; its back action dispatches on it:

| From | To | Method | Data |
|------|----|--------|------|
| `pause` | `settings` | `scene.stop('pause')` + `scene.launch('settings', { returnTo: 'pause' })` — `gameplay` stays paused | `{ returnTo: 'pause' }` |
| `settings` | `pause` | `scene.stop('settings')` + `scene.launch('pause')` | — |
| `menu` | `settings` | `scene.stop('menu')`? **no** — `menu` is the base here; use `scene.launch('settings', { returnTo: 'menu' })` (menu retained as base) | `{ returnTo: 'menu' }` |
| `settings` | `menu` | `scene.stop('settings')` + `scene.resume('menu')` | — |

Rule: **the base scene under the overlay is never stopped**; only the overlay
slot is swapped. From `pause`, the base is `gameplay` (paused). From `menu`, the
base is `menu` (paused). Depth is 2 in both cases. `settings.init(data)` reads
`data.returnTo` and the back button routes accordingly (no hard-coded target).

**Three-way rebind inconsistency resolved here (couples to D31).** Because
runtime rebinding is deferred (D31), the settings **input** section in MVP is
**display-only / device-brand override** (see D31 manual override), not a
key-remapping editor. This removes the settings↔input↔HUD contradiction: settings
does not mutate bindings, input needs no `setBinding`, HUD needs no rebind
re-render.

### D31 — Input-device contract; runtime rebinding deferred

**Add the device contract** the HUD hard-depends on. **Defer** runtime rebinding.

**Interfaces (input system, additive — do not change the frozen pull API):**

```typescript
type DeviceKind   = 'keyboard-mouse' | 'gamepad';
type GamepadBrand = 'xbox' | 'playstation' | 'nintendo' | 'generic';

interface InputDevice {
  kind:   DeviceKind;
  brand:  GamepadBrand | null;   // null when kind === 'keyboard-mouse'
  padIndex: number | null;       // Phaser gamepad index, null for kbm
  source: 'auto' | 'manual-override';
}

interface Binding {
  action:  string;   // logical action, e.g. 'Pickup'
  device:  DeviceKind;
  key:     string;   // physical id, e.g. 'E' (kbm) / 'BUTTON_RB' (pad)
  glyphId: string;   // atlas frame id, e.g. 'glyph.kbm.E' / 'glyph.xbox.RB'
}

// New input-system surface:
getActiveDevice(): InputDevice
getBinding(action: string, device?: DeviceKind): Binding   // device defaults to active
setDeviceOverride(brand: GamepadBrand | null): void        // manual pad-brand override
// Event:
INPUT_DEVICE_CHANGED { previous: InputDevice, current: InputDevice,
                       cause: 'input-switch' | 'manual-override' | 'disconnect' }
```

**Data-driven bindings (kills the "hard-coded 固定映射表" objection).** Bindings
are loaded at boot from an external config, e.g.
`assets/data/input-bindings.json`, keyed `device → action → { key, glyphId }`.
`getBinding` reads this table; the mapping is data, not code. There is **no**
`setBinding` / rebind API in MVP.

**Active-device switch rule.** `getActiveDevice()` flips `kind` when a
**discrete input** (`justPressed`, not axis noise) arrives from a device of a
different `kind` than the current active one. Axis motion below `gamepad_deadzone`
(0.15) never flips the active device (prevents stick-drift flicker). On flip, emit
`INPUT_DEVICE_CHANGED { cause: 'input-switch' }`.

**Disconnect rule (loud feedback).** If the active gamepad `disconnect`s, flip
active device to `keyboard-mouse` and emit `INPUT_DEVICE_CHANGED { cause:
'disconnect' }`. Downstream (HUD) reacts loudly (re-render glyphs, optional
prompt). Movement state resets to idle on disconnect (existing input Edge Case).

**Brand detection + manual override.** Web `Gamepad.id` brand sniffing is
unreliable, so `getActiveDevice().brand` is a best-effort auto-guess overridable
via `setDeviceOverride(brand)` (surfaced in settings as the *only* MVP input
option, per D30). Override sets `source: 'manual-override'` and emits
`INPUT_DEVICE_CHANGED { cause: 'manual-override' }`.

**Glyph resolution + fallback (HUD side).** HUD resolves the pickup prompt as:
`getBinding('Pickup', getActiveDevice().kind).glyphId` → atlas frame. Fallback
chain (per `hud-system.md` §232): missing glyph frame → binding **text**
`[E]`/`[RB]` (from `Binding.key`) → generic silhouette. **Never hardcode `'E'`;
never render a missing-texture box.** The prompt re-renders on
`INPUT_DEVICE_CHANGED` (device swap) — this is device-glyph re-render, **not**
rebind re-render.

**Runtime rebinding DEFERRED — remove every "instant re-render on rebind"
clause.** MVP has no runtime key remapping. The following are **deleted/deferred**
(mechanical fixes cascaded to the GDDs):

- `hud-system.md` §7 pickup-prompt "改键即时重渲染", AC-25 "…改键即时重渲",
  §6 localization "改键…即时重渲染" → drop the *rebind* half; keep the
  *device-swap* re-render (driven by `INPUT_DEVICE_CHANGED`).
- `input-system.md` "Open Questions: 无 — 所有设计问题已解决" → **revoked**;
  replace with "runtime rebinding deferred to a future UI-systems milestone".

This guarantees no permanently-red QA test (there is no rebind path to fail), and
device-glyph correctness (the real MVP requirement) still ships.

### Architecture

```
        boot: load assets/data/input-bindings.json (DATA-DRIVEN)
                              │
                              ▼
                     ┌─────────────────┐   INPUT_DEVICE_CHANGED
   physical input ─▶ │  InputManager   │ ───────────────┐  {input-switch|
   (kbm / gamepad)   │  getActiveDevice│                │   manual-override|
                     │  getBinding     │                │   disconnect}
                     └─────────────────┘                ▼
                                                 ┌──────────────┐
                                                 │  HUD (pickup │ glyphId→atlas
                                                 │  prompt)     │  →[key] text→silhouette
                                                 └──────────────┘
   ┌──────────────────────────────────────────────────────────────┐
   │ SceneManager (Foundation, depth ≤ 2)                          │
   │                                                               │
   │  idle scene ──START(group)─▶ LOADING ─'complete'/readiness─▶  │
   │     (title/menu)                 │  'loaderror'(crit)  READY  │
   │                                  ├──────────────▶ FAILED ─▶ fallback(last stable)
   │                                  └── INTERRUPT ─▶ INTERRUPTED ⇄ RESUME
   │                                                               │
   │  base (paused) + ONE overlay slot  [pause ⇄ settings via returnTo]
   │  death→gameplay: cache RETAINED (T_preload=0) · weapon RESET(ADR-004)
   └──────────────────────────────────────────────────────────────┘
```

### Implementation Guidelines

- Preload uses stock Phaser `Scene.preload()` + `this.load.on('complete' | 'loaderror')`.
  Classify each queued asset as critical/non-critical via the asset group
  manifest; only critical `loaderror` transitions to `FAILED`.
- Empty-preload scenes (`A_total == 0`) take the instant-switch bypass — assert
  `loader.load` is never invoked for them.
- `setDeviceOverride` and `getActiveDevice` are the only new *mutating*/query
  input surfaces; the frozen pull API (`isActionDown`, `getAxisValue`, …) is
  untouched (additive change).
- Bindings config is validated at boot; a missing action/glyph logs a warning and
  uses the fallback chain — never throws into the render path.
- `INPUT_DEVICE_CHANGED` debounce: coalesce multiple same-frame device signals
  into one event per logic tick (ADR-001 tick) to avoid glyph re-render thrash.

## Alternatives Considered

### Alternative 1 (D29): Streaming / Web-Worker texture upload for true seamless loading

- **Description**: Upload atlases off the main thread via a Worker + `ImageBitmap`
  to achieve a genuinely hitch-free "no loading bar".
- **Pros**: True seamless loading, no idle-scene hitch.
- **Cons**: Large scope, post-cutoff API risk on Phaser 3.90.0, off-main-thread
  GPU upload support is uneven across browsers, hard to test deterministically.
- **Estimated Effort**: High (multi-week, its own ADR).
- **Rejection Reason**: Out of MVP scope; the coarse-grained idle-scene model
  meets "no loading bar" on every warm path today. Deferred to a future ADR.

### Alternative 2 (D30): Raise `scene_stack_max_depth` to 3

- **Description**: Allow `gameplay→pause→settings` as a true 3-deep stack.
- **Pros**: Conceptually simplest mental model (settings literally on top of pause).
- **Cons**: More retained scene memory, more complex pop/navigation logic, opens
  the door to deeper nesting; unnecessary for the single use case.
- **Estimated Effort**: Low code, but higher long-term navigation/memory risk.
- **Rejection Reason**: The depth-2 `returnTo` replacement satisfies the use case
  at lower memory and complexity; keeps the hard depth cap intact.

### Alternative 3 (D31): Ship runtime rebinding in MVP

- **Description**: Full key-remap editor in settings, `setBinding` API, HUD
  instant re-render on rebind.
- **Pros**: Matches HUD's original "改键即时重渲染" assumption; player-facing feature.
- **Cons**: Expands input scope significantly; the real MVP requirement is only
  *device-glyph* correctness, not remapping; risks a permanently-failing QA test
  if half-built.
- **Estimated Effort**: High relative to the device contract alone.
- **Rejection Reason**: Device-glyph contract is the true MVP dependency; runtime
  rebinding is deferred with its clauses removed so nothing is left half-wired.

## Consequences

### Positive

- Preload is implementable on stock Phaser; failure and interruption are defined;
  `NaN`-hang on the death screen is impossible (`A_total == 0` bypass).
- Warm respawn is guaranteed `T_preload = 0` **by construction** (cache retained,
  loader never called) and is asserted by test — not left to timing luck.
- Pause→settings works with the scene stack never exceeding depth 2; memory cap
  intact.
- HUD pickup prompt has a concrete, data-driven glyph contract; `'E'` is never
  hardcoded; device swap and disconnect are handled loudly.
- No permanently-red QA test: the rebind path is removed, not half-built.

### Negative

- Accepts a **single one-frame hitch** during idle-scene atlas upload (invisible
  by placement, but real). True seamless loading is deferred.
- Players cannot remap keys in MVP (only pad-brand override). This is a scope cut.
- The device-switch/disconnect debounce adds a small amount of input-layer state.

### Neutral

- `PreloadState` grows from 3 to 5 states; the transition table gains
  `pause↔settings` rows and `settings` gains a `returnTo` dispatch.
- Bindings move from an in-code table to `assets/data/input-bindings.json`.

## Risks

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|-----------|
| A critical atlas is large enough that its idle-scene upload hitch is perceptible even off the combat path | Medium | Low | Split oversized atlases; measure real frame rate on title→menu→gameplay; keep gameplay-critical atlases uploaded during idle preload only |
| Phaser 3.90.0 `stop+launch` on the overlay slot momentarily unpauses the base `gameplay` scene | Low | Medium | Verify against pinned build (Verification Required #2); if so, explicitly re-`pause()` the base immediately after the swap |
| `Gamepad.id` brand sniffing misidentifies a controller | High | Low | Manual `setDeviceOverride` in settings; glyph fallback to text never blocks the prompt |
| A critical asset silently mis-tagged as non-critical → scene enters with a missing player sprite | Low | High | Asset-group manifest review; readiness requires `A_critical == A_total_critical`; integration test with a forced critical `loaderror` |

## Performance Implications

| Metric | Before | Expected After | Budget |
|--------|--------|---------------|--------|
| CPU (frame time), warm path | n/a (unimplementable) | 0 preload cost; `T_preload = 0` | 16.67 ms (ADR-001) |
| CPU (frame time), idle atlas upload | undefined | ≤ 1 frame hitch, idle scene only | 16.67 ms (ADR-001) |
| Memory (scene stack, pause+settings) | — | base + one overlay ≤ depth-2 budget | 512 MB |
| Load Time (death→retry) | risk of 1000 ms cold reload | ≤ 300 ms warm (cache retained) | ≤ 300 ms (§3.1) |

## Migration Plan

This ADR drives GDD revisions (mechanical fixes already enumerated on the agenda:
#18, #19, #23, #24, #28, #29, #30). Steps:

1. `scene-management.md`: rewrite §4.2 to the event-driven coarse-grained model;
   add `FAILED`/`INTERRUPTED` to the state machine; correct Formula 4.3 with the
   `A_total == 0 ⟹ ready` bypass; rewrite §3.1 to split cache (retained) vs
   gameplay state (reset per ADR-004). Add `pause↔settings` `returnTo` rows.
2. `input-system.md`: add `getActiveDevice`/`getBinding`/`setDeviceOverride`/
   `INPUT_DEVICE_CHANGED`; externalize bindings to `assets/data/input-bindings.json`;
   revoke "所有设计问题已解决"; add "runtime rebinding deferred".
3. `hud-system.md`: keep device-swap glyph re-render, drop the *rebind* half of
   §7 / AC-25 / §6.
4. Author unit tests: empty-preload bypass, warm-respawn loader-never-called,
   readiness boundaries, device-switch/disconnect events, `returnTo` dispatch,
   depth-2 invariant.

**Rollback plan**: if the depth-2 `returnTo` swap proves buggy on the pinned
Phaser build, fall back to Alternative 2 (raise depth to 3) — localized to the
transition table and stack cap; no interface change to input or HUD.

## Validation Criteria

- [ ] `death→gameplay` retry: spy confirms `loader.load` is **never** called;
      switch completes ≤ 300 ms (`T_preload = 0`).
- [ ] `ready()` returns `true` immediately for every `A_total == 0` scene; no
      `NaN` reaches any branch.
- [ ] Critical `loaderror` → `FAILED` → fallback to last stable scene; non-critical
      `loaderror` → scene still becomes `READY` at `P_complete ≥ 0.98`.
- [ ] `gameplay→pause→settings→back→pause→resume`: scene stack depth never exceeds
      2 at any point; `gameplay` stays paused throughout.
- [ ] Pressing gamepad after keyboard emits exactly one `INPUT_DEVICE_CHANGED
      { cause: 'input-switch' }` per tick; stick drift below deadzone emits none.
- [ ] Gamepad disconnect while active emits `INPUT_DEVICE_CHANGED { cause:
      'disconnect' }`; HUD glyph re-renders to keyboard.
- [ ] Pickup prompt renders the active device's glyph; with the glyph frame
      removed, it renders `[E]`/`[RB]` text, never a missing-texture box, never a
      hardcoded `'E'`.
- [ ] No test in the suite asserts runtime-rebind behaviour (there is no such path).

## Review Blockers Resolved

This ADR clears the following review blockers (system + agenda decision id):

| System | Blocker | Resolved by |
|--------|---------|-------------|
| scene-management | Sliced preload unimplementable on Phaser `LoaderPlugin`; missing `FAILED`/`INTERRUPTED`; "no loading bar" built on a fiction | **D29** — event-driven coarse-grained model + two new states |
| scene-management | Formula 4.3 `A_total = 0 ⟹ 0/0 = NaN` hangs death/menu/etc. scene switch (determinism) | **D29** — `A_total == 0 ⟹ ready` bypass |
| scene-management + weapon-system | §3.1 conflates Phaser asset cache (retain) with gameplay weapon state (reset) → warm-respawn `T_preload` ambiguity | **D29** (+ ADR-004 **D19**) — explicit cache-vs-state split |
| scene-management | No `pause→settings`; `scene_stack_max_depth = 2` structurally forbids it | **D30** — depth-2 `returnTo` replacement transition |
| input-system + hud-system | HUD hard-depends on `getActiveDevice()`/`INPUT_DEVICE_CHANGED`/per-device binding that input does not expose; "固定映射表" reads as hardcoded | **D31** — device contract + data-driven `getBinding` |
| settings ↔ input ↔ hud | Three-way rebind contradiction (settings has input config / input has no runtime rebind / HUD assumes instant re-render) → permanently-red QA test | **D31** (+ **D30**) — rebinding deferred, clauses removed, settings input = brand override only |

## GDD Requirements Addressed

| GDD Document | System | Requirement | How This ADR Satisfies It |
|-------------|--------|-------------|--------------------------|
| `design/gdd/scene-management.md` | Scene Mgmt | §3.1 "death→retry 必须保暖切换，`T_preload = 0`，绝不冷重载" | Cache retained by construction (loader never called); weapon state reset per ADR-004; asserted by loader spy |
| `design/gdd/scene-management.md` | Scene Mgmt | §Visual "加载指示器绝不出现在保暖路径" / "无加载条" | Event-driven model verified against real frame rate; indicator reachable only on cold first-entry, asserted unreachable on warm paths |
| `design/gdd/scene-management.md` | Scene Mgmt | Formula 4.3 readiness must be deterministic and not hang | `A_total == 0` bypass removes `NaN`; readiness boundaries testable |
| `design/gdd/scene-management.md` | Scene Mgmt | Tuning `scene_stack_max_depth = 2`; §Edge "拒绝堆叠第三个场景" | `pause↔settings` via `returnTo` overlay swap holds depth at 2 |
| `design/gdd/hud-system.md` | HUD | §7 / AC-25 "字形按活动设备从 'Pickup' 当前绑定解析，绝不硬编码 'E'" | `getActiveDevice()` + data-driven `getBinding('Pickup')` + fallback chain |
| `design/gdd/hud-system.md` | HUD | §7 device swap re-render; disconnect loud feedback | `INPUT_DEVICE_CHANGED` (input-switch / disconnect) drives glyph re-render |
| `design/gdd/input-system.md` | Input | Bindings must be data-driven (no hardcoded mapping) | Bindings externalized to `assets/data/input-bindings.json`, read by `getBinding` |
| `design/gdd/input-system.md` | Input | Settings claims input config vs input "no runtime rebinding" | Runtime rebinding deferred; settings input = pad-brand override only |

## Related

- **Depends on** ADR-001 (Frame-Clock & Hit-Stop Authority — `T_budget` owner).
- **Depends on** ADR-004 (Durability & Weapon Contract — D19 warm-respawn weapon reset).
- Independent of ADR-002 (Event Bus), ADR-003 (Action-State), ADR-005 (Camera);
  uses ADR-002's `UPPER_SNAKE_CASE` event-bus naming for the preload/device events.
- Cascades mechanical fixes #18, #19, #23, #24, #28, #29, #30 into the GDDs.
