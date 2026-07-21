# ADR-004: Durability & Weapon Contract

## Status

Accepted

## Date

2026-07-21

## Last Verified

2026-07-21

## Decision Makers

technical-director (owner) · game-designer · creative-director · gameplay-programmer ·
combat · weapon-system · enemy-ai · animation · hud-system · player-control ·
scene-management · input · producer. Human approval: "全按推荐" (all 31 agenda
verdicts approved on their recommended direction), 2026-07-21.

## Summary

《无归》的耐久与武器契约存在多处跨系统漂移：severity 阈值一处 30/10 一处 66/33 使
"刀身裂纹/刀鸣/HUD 三处齐声"的核心 HUD 幻想目前为假；武器身份在一击必杀下退化为无意义
的"连击数"；攻击方在挥空/被格挡时是否损耗、重生后武器如何重置、空手是否给保底、格挡有无
专属生态位、敌人防御是否进 MVP、投掷是否实现——均未裁定，阻塞耐久 Logic 单测权威值与武器
平衡校算。本 ADR 将 **severity 统一为 30/10 单一上游枚举（同帧翻转）**、**武器身份重述为
reach/startup/弧/防御能力/耐久（弃连击）**、**攻击方仅斩杀命中扣耐久（挥空/被格挡 0）**、
**重生重置起始满耐久武器**、**空手无保底（夺刀或死）**、**格挡专属生态位 + Blocking→Attacking
反击 + 弹反落空代价**、**敌人防御确定性反应进 MVP（盾卫/精英）**、**投掷显式排除 MVP 并预留键位**，
消解 8 条跨系统评审阻塞（D18–D25）。

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | Phaser 3.90.0 |
| **Domain** | Core (gameplay state / weapon), Combat, Animation (durability visual consumer), UI (HUD durability), Input |
| **Knowledge Risk** | LOW — no engine-specific API is load-bearing here. Durability/severity is pure integer state; severity→visual is a Phaser `Sprite` frame/tint swap (in training data, zero per-frame cost per `VERSION.md`); events ride the existing scene event emitter. |
| **References Consulted** | `docs/architecture/decision-agenda.md` (D18–D25); `design/gdd/weapon-system.md`; `design/gdd/combat-system.md` (§4 防御裁决, §7 耐久联动, Formula 2); `design/gdd/enemy-ai.md` (§Core Rule 2/5, canDefend); `design/gdd/player-control.md` (状态机 92–105); `design/registry/entities.yaml` (weapons, durability_consumption, durability_warn_yellow/red); `docs/architecture/adr-001-frame-clock-hitstop.md` |
| **Post-Cutoff APIs Used** | None. |
| **Verification Required** | None engine-side. Balance values (severity boundaries, attacker cost model, enemy `defend_reaction_frames`, empty-hand→armed median time) are playtest-gated, not engine-gated. |

> **Note**: Knowledge Risk is LOW. This ADR is a data/contract decision, not an
> engine-capability decision; it does not need re-validation on a Phaser point-release,
> only on a design rebalance.

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-001 (Frame-Clock & Hit-Stop Authority — all frame windows here count against the fixed 60 Hz logic tick; ms only at boundaries). ADR-002 (Event Bus Ownership & Combat Resolution — `consumeDurability()` sole caller = combat; `DURABILITY_CHANGED`/`WEAPON_BROKEN`/`PARRY_SUCCESS`/`BLOCK_SUCCESS` publisher ownership). ADR-003 (Entity Action-State & Command Interface — `is_blocking`/`is_parrying` predicates and enemy facing/turn drive the block-counter and enemy-defense contracts). |
| **Enables** | Weapon epic (durability Logic BLOCKING unit tests get authoritative values), HUD durability-bar story, Animation durability-tier consumer story, Enemy-AI shield-guard/elite roster stories. |
| **Blocks** | Weapon-system epic, Combat defense-resolution stories, Enemy-AI defense stories — cannot start until this ADR is Accepted. |
| **Ordering Note** | Can be authored in parallel with ADR-005/006 once ADR-001/002/003 are Accepted. It consumes their primitives but adds no new timing/event/state authority of its own. |

## Context

### Problem Statement

The durability & weapon layer is the load-bearing carrier of two pillars ("武器会
损坏" and "一刀生一刀死"), yet eight cross-system contracts are unresolved. The most
acute is **severity divergence**: `entities.yaml` and `weapon-system.md` set the
worn/critical thresholds at 30 %/10 %, while `animation-system.md` independently holds
`crack_tier_thresholds=[66/33]` reading raw durability. Two CDs already approved these
as a mutually-exclusive contract, so the promised "刀身裂纹 + 刀鸣 + HUD 三处齐声·同帧
翻转" is **currently false** — the single most visible core-selling-point HUD fantasy
does not render coherently. Cost of not deciding:

- **No authoritative durability Logic tests.** Weapon is a Logic BLOCKING system;
  its formulas (consumption, severity boundary, dual-blade billing) cannot be
  unit-tested until the numbers and the attacker/defender cost model are pinned.
- **Weapon choice is a trap.** In 1HK the first landed hit already kills, so
  "combo count" (dual-blade's stated selling point) is worthless while dual-blade
  pays the highest wear for the lowest max durability — a strictly dominated option.
- **Block may be mathematically dominated.** Block costs 2× durability with no
  counter, while dodge (0 cost + i-frames + action-cancel) and parry (0 cost +
  counter window) are free — the signature "赌命格挡" fantasy may never surface.
- **Fairness holes**: no-faucet empty-hand may create unwinnable states; enemy
  defense (shield-guard/elite) is asserted by AC but has no `defend_reaction_frames`
  contract; throwing is half-specified (mouse bound to attack, single-weapon rule
  conflict).

### Current State

- `entities.yaml`: 5 base weapons with `durability_max`, `durability_tier`,
  `wear_multiplier`, `can_block`; `durability_consumption` formula (hit=10,
  block=20, hazard=15, parry=0), `output_range: [0,150]`; constants
  `durability_warn_yellow=30`, `durability_warn_red=10` (percent) with a note that
  severity is owned by weapon-system and consumed by HUD via enum, "HUD 不硬编码此值".
- `weapon-system.md`: Formula 1 consumption; Formula 3 `durability_percent`;
  "≤30% 变黄 / ≤10% 变红" written inline (pushes tiering into HUD, contradicts the
  registry note); Formula 1 example line 163 says dual-blade `wear=1.5` while the
  table says `1.2`; "武器状态不跨场景保留、新场景重分配起始武器" (Edge line 232);
  no-faucet ("夺刀或死", Edge line 222); throwing is a wine-jar exception only.
- `animation-system.md`: `getEquippedWeapon()` (name clash with weapon's
  `getCurrentWeapon()`), self-held `crack_tier_thresholds=[66/33]` reading raw
  durability (violates its own Rule 1: animation is a pure presentation consumer).
- `combat-system.md`: §4 defense resolution is symmetric for enemies but §7 only
  bills `hit=10` on kill; attacker cost on WHIFF/attack-BLOCKED is undefined;
  Open Question "敌人是否也有弹反/格挡" open.
- `enemy-ai.md`: asserts shield-guard `canDefend` and elite parry in AC, but has no
  `defend_reaction_frames`, no enemy `parry_window`, no safe-range invariant.
- `player-control.md`: state machine has `Blocking → Idle/Parrying/Dodging` but
  **no `Blocking → Attacking`** (no block-counter); double-deducts block durability
  (self + combat = 40 instead of 20).

### Constraints

- **Engine**: Phaser 3.90.0. Severity→visual is a 3-frame sprite/tint swap (zero
  per-frame cost); no per-frame durability polling.
- **Time unit**: frames @ 60 Hz (ADR-001). Every window below is frames; ms only at
  render/IO boundaries.
- **Testability**: durability formulas are deterministic integer math; ≥70 %
  coverage, `pnpm test`, no wall-clock.
- **Forbidden patterns**: no hardcoded balance (all values data-driven JSON /
  registry), no `any`, no global gameplay state — weapon state is scene-scoped and
  reset on `unloadWeapon()`.
- **Single source of truth**: severity enum has exactly one owner (weapon-system);
  every other system consumes the enum, never the raw threshold.

### Requirements

- One severity enum {`healthy`,`worn`,`critical`}, one threshold pair (30/10 %),
  same-frame flip across blade-crack + 刀鸣 + HUD.
- Deterministic durability consumption billing per source, per side (attacker vs
  defender), including WHIFF/attack-BLOCKED = 0 for the attacker.
- Weapon identity expressed on axes that matter in 1HK (reach/startup/arc/defense/
  durability), with dual-blade two-segment billing that is not a trap.
- Deterministic retry weapon state (reset to starting weapon, full durability).
- No survivability faucet (夺刀或死), with empty-hand agency preserved (move/dodge/
  i-frame).
- A block niche that dodge/parry cannot squeeze out, with a real cost for a failed
  parry gamble and a `Blocking → Attacking` counter.
- Enemy defense (shield-guard, elite parry) as a **deterministic reaction**
  (`defend_reaction_frames`), not a random `parry_rate`, with a safe-range invariant.
- Throwing explicitly excluded from MVP with a reserved, non-conflicting keybind.

## Decision

Adopt the recommended direction of agenda decisions **D18–D25** as binding. Each is
specified below to implementation grain.

### D18 — Severity is one upstream enum at 30/10; animation deletes its own thresholds

`weapon-system` is the sole owner of durability severity. All visual/audio tiers
(HUD durability bar, blade-crack sprite tier, 刀鸣 degradation) consume the **enum**,
never the raw threshold. `animation-system` deletes `crack_tier_thresholds=[66/33]`.

**Severity enum & boundary (integer-deterministic, avoids float compare):**

```
severity(current, max):
  if current == 0:                         return BROKEN     # triggers WEAPON_BROKEN
  if current * 100 <= WARN_RED   * max:    return 'critical' # ≤10%
  if current * 100 <= WARN_YELLOW* max:    return 'worn'     # ≤30% and >10%
  else:                                    return 'healthy'  # >30%
# WARN_YELLOW = durability_warn_yellow = 30  (percent, registry)
# WARN_RED    = durability_warn_red    = 10  (percent, registry)
```

- Boundary is inclusive on the tier below: exactly 30 % → `worn`, exactly 10 % →
  `critical`. Comparison is `current*100 <= threshold*max` (integer), so 25/100 →
  `worn`, 8/60 (≈13.3 %) → `worn`, 5/60 (≈8.3 %) → `critical`.
- **Same-frame flip**: severity is derived from the *same* `current` that the
  `DURABILITY_CHANGED` payload carries, computed once by weapon-system and broadcast.
  HUD, blade-crack, and 刀鸣 all read the one enum value → they flip on the identical
  logic frame. No consumer re-buckets from a percent.

### D19 — Retry resets to the starting weapon at full durability

Weapon gameplay state does **not** persist across scene boundaries. On scene
`shutdown()`, `unloadWeapon()` clears weapon gameplay state. On the new scene,
`equipStartingWeapon(startingWeaponId)` assigns a **full-durability** starting weapon
(no death-snapshot restore). This is separate from the Phaser **asset cache**, which
*is* retained across the warm-restart (so `T_preload = 0`, per scene-management §3.1
and ADR-006). Asset cache = retained; weapon gameplay state = reset.

### D20 — No survivability faucet (夺刀或死)

No guaranteed weapon drop, no empty-hand active verb. The empty-hand fantasy text is
softened ("只要你还活着，你的手就永远不会空" → framed as intent, not a hard
guarantee), but the mechanic is unchanged: empty-hand keeps move + dodge + i-frame
survival agency and must reach a dropped/environmental weapon or die. **Level-design
constraint (cascaded):** every combat room must place ≥1 reachable weapon within the
empty-hand survival window; enemy drops are *not* a guaranteed faucet.

### D21 — Block gets an exclusive niche, a real parry-fail cost, and a counter

Block is not a strictly-dominated fallback. Three commitments:

1. **Exclusive niche** — block is the *only* answer to situations dodge/parry cannot
   cover: (a) multi-hit / sustained attacks whose active frames exceed one dodge
   i-frame window; (b) cornered (逼墙) positions with no space to dodge; (c) held
   block covers a wider sustained frontal arc (`block_frontal_angle = frontal_angle
   = 60°`) than a single reactive dodge/parry timing.
2. **Blocking → Attacking counter** — add this transition to the player state
   machine. After a successful `BLOCK`, a `block_counter_window` (default 10 frames)
   opens during which `Blocking → Attacking` is available, bypassing normal block
   recovery. This is block's offensive value.
3. **Real parry-fail cost** — a Block just-pressed enters the reactive parry window
   (`parry_window = 6`, ADR-003 D15). If the incoming hit lands *inside* the window
   → `PARRY` (0 durability, attacker takes `parry_counter_stun`). If it lands
   *after* the window while still holding → `BLOCK` (durability `block=20 × wear`).
   A mistimed parry gamble (press whose window lapsed before the hit) degrades to
   `BLOCK` **and** incurs `parry_fail_recovery_frames` (default 18) extra recovery —
   the gamble's cost. We explicitly reject the "block is mathematically dominated"
   absolute framing; MVP ships without block-feedback VFX/audio but adds an
   attacker-readable "was blocked" beat (see D25 event).

### D22 — Enemy defense is deterministic and ships in MVP

Shield-guard and elite stay in the MVP roster. Enemy defense is a **deterministic
reaction**, never a random `parry_rate` (learn-by-death requires reproducibility,
per ADR-001 D4/D5).

- **Shield-guard** (`canDefend=true, canParry=false`): raises guard (enters `Defend`)
  when the player is within `attack_radius` and inside the guard's front cone, after
  `defend_reaction_frames` (default 12) of continuous threat. While guarded, a
  frontal (≤60°) player hit → `BLOCK` (enemy survives). **Bypass:** flank (60–120°)
  and backstab (>120°) always ignore the guard (combat direction rules), and
  `heavy_saber` `shield_break` bypasses a frontal guard. The guard turns to face the
  player at the enemy `turn_rate` (ADR-003 D17), so out-maneuvering it is reliable.
- **Elite** (`canDefend=true, canParry=true`): on entering `Defend`, the first
  `enemy_parry_window` frames (default 6, mirrors player `parry_window`) are a parry
  window — a player frontal active-frame hit landing inside → enemy `PARRY`, player
  takes `parry_counter_stun` (30 frames). After the window → `BLOCK`. **Counter:**
  bait the parry then punish recovery, flank/backstab, or force-out.
- **Safe-range invariant (fairness gate):** `defend_reaction_frames` must be high
  enough that a frame-perfect guard is *not* an unbreakable frontal wall (there must
  always exist a winning flank/fast-angle line), and low enough that the enemy is not
  frozen — bounded well below `telegraph_frames`. Playtest-tuned; `defend_reaction_frames`
  registered as a fairness knob alongside `telegraph_frames`.

### D23 — Throwing is explicitly excluded from MVP

MVP action set = move + melee (boolean) + dodge + block/parry + pickup. **No throw.**
A `Throw` action is reserved in the input action registry but left unmapped/disabled
in MVP; no independent mouse aim (`getAimDirection()` deferred, ADR-003 D12; "用身法
瞄准"). The wine-jar (酒坛) "投掷击晕" special is deferred to Vertical Slice. This
preserves single-weapon Rule 6 (no half-thrown empty-hand state). If throwing returns
in VS it must ship the *full* contract (aim vector, thrown-weapon data, recovery
rule) — no half measure.

### D24 — Weapon identity is reach/startup/arc/defense/durability, not combos

In 1HK the first landed hit kills, so "combo count" is a pseudo-choice. Weapon
identity is restated on axes that matter:

| Weapon | reach | startup | arc | defense | durabilityMax | 身份 |
|--------|-------|---------|-----|---------|---------------|------|
| long_saber (长刀) | long | slow | wide | block | 100 | 范围压制 |
| short_knife (短刀) | short | fast | narrow | block | 90 | 抢先手 |
| dual_blades (双刀) | short | fastest | narrow×2 | block | 60 | 二段捕捉/最脆 |
| spear (长枪) | longest | medium | line | **no block** | 100 | 距离，不能格挡 |
| heavy_saber (重刀) | medium | slowest | wide | block + `shield_break` | 150 | 破盾/最耐 |

- **Dual-blade two-segment billing (de-traps it):** a dual-blade attack is **two
  sequential active windows**, billed **independently**: each window that lands a
  lethal hit bills `KILL_HIT` (`10 × wear = 12`); a window that misses bills `WHIFF`
  (0). A clean single kill therefore costs **12** (one segment), not 24 — dual-blade
  is no longer punished for its combo nature. Its value is segment-2 catching a
  *second* nearest target (or a repositioned one) after segment-1 resolves, not
  combo damage.
- Combo count is removed as a selling point in the weapon GDD.

### D25 — Attacker durability: only a lethal hit costs; WHIFF and attack-BLOCKED are free

Durability billing is split by side and made explicit in the source enum. **The
attacker pays only when the attack lands as a kill.** A missed swing or a swing the
defender blocks costs the attacker nothing (does not punish probing). The **defender**
pays the block cost; parry is free (skill reward).

**Consumption source enum & cost (× `wearMultiplier`):**

```
DurabilitySource       cost   side       notes
─────────────────────  ─────  ─────────  ─────────────────────────────────────
KILL_HIT               10     attacker   only lethal landed hit (D25)
WHIFF                   0     attacker   missed swing — no cost (D25)
ATTACK_BLOCKED          0     attacker   defender blocked it — attacker free (D25)
BLOCK                  20     defender   2× hit; the signature "赌命格挡" cost
HAZARD                 15     n/a        struck environment hazard (owner: combat, D8 stub)
PARRY                   0     defender   skill reward, off-formula path
```

`durability_new = max(0, current − cost(source) × wearMultiplier)`. Reaching 0 → floor
at 0 → `WEAPON_BROKEN`. `PARRY` and `WHIFF`/`ATTACK_BLOCKED` are explicit 0-cost enum
members (not "not called"), so tests can assert them.

### Durability numeric contract (registry-authoritative, drifts resolved)

- `base_durability B = 100` (fixed). `durabilityMax = round(B × tier)` (int).
- Per-weapon `tier` ∈ [0.6, 1.5]; `wearMultiplier` ∈ [0.8, 1.2]:
  long 1.0/1.0 → 100; short 0.9/1.0 → 90; **dual 0.6/1.2 → 60** (wear unified to
  **1.2**, resolving the Formula-1 example's stray 1.5); spear 1.0/1.0 → 100;
  heavy 1.5/0.8 → 150.
- Worked values: long hit `100 − 10×1.0 = 90`; long block `100 − 20×1.0 = 80`;
  dual block `60 − 20×1.2 = 36`; dual hit `60 − 10×1.2 = 48`; heavy hit `150 − 10×0.8
  = 142`.
- Clamp guards: `tier ≥ 0.1`, `wearMultiplier ≥ 0.1`, `durabilityMax ≥ 1`; missing
  JSON field → `>0` default + warning; empty-hand suppresses Formula 3 (no percent).

### Architecture

```
        ┌──────────────────────────────────────────────────────────┐
        │              weapon-system  (STATE + SEVERITY OWNER)       │
        │  WeaponData(JSON)  current durability(int)  severity(enum) │
        │  getCurrentWeapon() getCurrentDurability() getDurabilitySeverity()
        │  canBlock() canParry() isEmptyHanded()                     │
        │  consumeDurability(source)  [sole caller = combat, ADR-002]│
        │  unloadWeapon() / equipStartingWeapon(id)                  │
        └───────┬───────────────┬───────────────┬──────────┬────────┘
   getCurrentWeapon│  DURABILITY_CHANGED│      severity│      │WEAPON_BROKEN
   canBlock/Parry  │  {current,max,%,   │   (enum only)│      │WEAPON_PICKED_UP
   reach/startup   │   severity,source} │              │      │
        ▼          ▼                    ▼              ▼      ▼
   ┌─────────┐ ┌────────────┐   ┌──────────────┐  ┌───────────────┐
   │ combat  │ │    HUD     │   │  animation   │  │ scene-mgmt    │
   │ resolve │ │ bar fill + │   │ blade-crack  │  │ unload/reset  │
   │ + bill  │ │ severity   │   │ tier (enum)  │  │ to starting   │
   │ durab.  │ │ tint(enum) │   │ 刀鸣 (enum)  │  │ weapon (D19)  │
   └────┬────┘ └────────────┘   └──────────────┘  └───────────────┘
        │ enemy Defend (D22): defend_reaction_frames / enemy_parry_window
        ▼
   ┌──────────┐   Blocking→Attacking counter (D21) via ADR-003 state view
   │ enemy-ai │   is_blocking / is_parrying predicates (ADR-003)
   └──────────┘
```

### Key Interfaces

```typescript
// ── weapon-system owns these (frozen signatures; additive extension only) ──
type DurabilitySeverity = 'healthy' | 'worn' | 'critical';

type DurabilitySource =
  | 'KILL_HIT'        // 10 — attacker lethal hit (D25)
  | 'WHIFF'           //  0 — attacker miss (D25)
  | 'ATTACK_BLOCKED'  //  0 — attacker's blow was blocked (D25)
  | 'BLOCK'           // 20 — defender blocked (2×)
  | 'HAZARD'          // 15 — struck hazard
  | 'PARRY';          //  0 — defender parried

interface WeaponData {
  id: string;
  displayName: string;
  category: 'base' | 'hidden';
  // ── D24 identity axes (replace 'combo count') ──
  reach: number;              // px, attack collider length
  startupFrames: number;      // frames to active (frame @60, ADR-001)
  activeFrames: number;       // active-window length
  recoveryFrames: number;     // whiff/recovery punishment window
  attackArcDegrees: number;   // sweep width
  segments: number;           // 1; dual_blades = 2 (two-segment billing)
  // ── durability ──
  durabilityTier: number;     // 0.6–1.5
  wearMultiplier: number;     // 0.8–1.2
  durabilityMax: number;      // = round(100 × tier), int, 60–150
  // ── defense ──
  canBlock: boolean;
  canParry: boolean;
  special: string;            // e.g. 'shield_break'
  weight: 'light' | 'medium' | 'heavy';
  icon: string;               // weaponId → HUD icon
}

interface DurabilityView {
  current: number;            // int, 0..durabilityMax
  max: number;
  percent: number;            // current/max*100 (display only)
  severity: DurabilitySeverity;
}

// authoritative accessor names (replaces animation's getEquippedWeapon())
getCurrentWeapon(): WeaponData;
getCurrentDurability(): DurabilityView;
getDurabilitySeverity(): DurabilitySeverity;
canBlock(): boolean;          // false when empty-handed or spear
canParry(): boolean;
isEmptyHanded(): boolean;
consumeDurability(source: DurabilitySource): void;  // ONLY combat calls this (ADR-002)
unloadWeapon(): void;                                // scene shutdown — clears gameplay state
equipStartingWeapon(weaponId: string): void;         // new scene — full durability (D19)

// ── events (payloads; publisher ownership per ADR-002) ──
DURABILITY_CHANGED  { weaponId, current, max, percent, severity, source }
WEAPON_BROKEN       { weaponId, position }
WEAPON_PICKED_UP    { weaponId, current, max, severity, icon }
BLOCK_SUCCESS       { defenderId, attackerId }   // attacker-readable "was blocked" beat (D21)
```

```
# ── Tuning knobs introduced/owned by this ADR (all data-driven, frame @60fps) ──
block_frontal_angle       = 60   deg   # = combat.frontal_angle; block frontal coverage (D21)
block_counter_window      = 10   frames # Blocking→Attacking window after a BLOCK (D21)
parry_fail_recovery_frames= 18   frames # extra recovery on a mistimed parry gamble (D21)
defend_reaction_frames    = 12   frames # enemy threat→guard-up latency; safe 8–20 (D22)
enemy_parry_window        = 6    frames # elite parry window from Defend entry (D22)
# consumed from registry / other ADRs (not re-owned here):
durability_warn_yellow=30%, durability_warn_red=10% (registry) · parry_window=6,
parry_counter_stun=30 (ADR-003/combat) · frontal_angle=60, backstab_angle=120 (combat)
```

### Implementation Guidelines

- **Sole caller.** `consumeDurability()` is called only by combat's resolution
  layer (ADR-002). Remove `player-control`'s self-deduction — the current double-bill
  (block = 40 instead of 20, hit = 20 instead of 10) is a bug this ADR closes
  (agenda mechanical-fix #42).
- **Severity is computed once.** weapon-system computes severity when `current`
  changes and stamps it into `DURABILITY_CHANGED`. No downstream consumer re-buckets
  from percent — delete the inline "≤30% 变黄 / ≤10% 变红" tiering in the weapon GDD
  and animation's `crack_tier_thresholds` (agenda #56, #62).
- **Colourblind-safe HUD.** The durability warning is carried by an ink-touch model
  keyed on the severity enum, not by a red-only bar (agenda #60). HUD renders the
  enum; it does not own the threshold.
- **Empty-hand suppresses percent.** When `isEmptyHanded()`, Formula 3 is not
  evaluated (no divide-by-zero, no severity).
- **Enemy durability is symmetric but bounded.** Enemies track durability the same
  way; an enemy weapon breaking mid-combat drops them to empty-hand (existing
  enemy-ai edge case). Enemy `BLOCK` bills the enemy defender's durability exactly
  like the player's.
- **Dual-blade billing loop.** Iterate `segments`; each active window resolves
  independently through combat and bills `KILL_HIT` or `WHIFF`. Do not pre-charge
  two segments up front.
- **Throw reservation.** Register `Throw` in the input action enum but leave it
  unmapped and gated `enabled:false` in MVP config; do not wire `getAimDirection()`.

## Alternatives Considered

### Alternative 1: Keep 66/33 blade-crack as an independent progressive tier (D18-B)

- **Description**: HUD + 刀鸣 flip at 30/10, blade-crack sprite uses its own 66/33
  progressive stages; severity becomes a HUD-local derivation.
- **Pros**: richer visual gradient on the blade; more on-weapon feedback steps.
- **Cons**: two sources of truth for the same fact; "三处齐声·同帧翻转" fantasy stays
  broken (crack flips at a different frame than 刀鸣/HUD); animation keeps a threshold
  it should not own (violates its Rule 1).
- **Estimated Effort**: higher (two tier systems to keep in sync forever).
- **Rejection Reason**: the core selling-point fantasy is *simultaneity*; two
  thresholds structurally prevent it. Single upstream enum is simpler and correct.

### Alternative 2: Death-snapshot retry (restore weapon + durability, D19-A)

- **Description**: retry restores the exact weapon and durability at the moment of
  death.
- **Pros**: continuity of the tactical situation; softer punishment.
- **Cons**: contradicts the standing "武器状态不跨场景保留" rule and the "纯粹重来"
  pillar; a near-broken weapon on respawn creates a frustrating death-spiral.
- **Rejection Reason**: reset-to-starting is consistent with the established rule and
  the "越来越熟悉死亡" pure-retry pillar.

### Alternative 3: Hard survivability faucet (D20-B) / probabilistic enemy parry (D22-random)

- **Description**: guarantee a weapon drop (or empty-hand active verb); gate enemy
  parry on a `parry_rate` roll.
- **Pros**: faucet removes unwinnable empty-hand states; `parry_rate` is trivial to
  tune.
- **Cons**: faucet dilutes "夺刀或死" tension and the pillar; a random parry is
  non-deterministic, so the player cannot learn it — it reads as "垃圾 AI 秒了我",
  the exact anti-fantasy ADR-001 fought.
- **Rejection Reason**: no-faucet is CD-defensible with level-design guarantees;
  deterministic reaction is required for learn-by-death fairness.

## Consequences

### Positive

- The "刀身裂纹 + 刀鸣 + HUD 三处齐声·同帧翻转" fantasy becomes true: one enum, one
  frame.
- Durability Logic tests get authoritative numbers (severity boundary, per-source
  billing, dual-blade segments) — the Weapon epic unblocks.
- Weapon choice is a real decision (reach/startup/arc/defense/durability); dual-blade
  stops being a trap.
- Block gains a defensible niche + a counter; the "赌命格挡" fantasy has mechanical
  support.
- Enemy defense is learnable (deterministic), preserving the fairness pillar.
- Probing (whiff/attack-into-block) is not punished — encourages aggressive reads.

### Negative

- Level design now carries a hard constraint (reachable weapon per combat room) to
  keep no-faucet fair — new authoring burden.
- Enemy `defend_reaction_frames` joins the high-priority fairness-knob set that must
  be co-playtested (more tuning surface).
- Block niche and parry-fail cost add player-control state-machine complexity
  (`Blocking → Attacking`, `parry_fail_recovery_frames`).
- Elites shipping with a real parry raises early-encounter difficulty; must be tuned
  with the ADR-001 elite-telegraph floor.

### Neutral

- Weapon differences are re-described, not re-numbered — `durabilityMax` values are
  unchanged; only `wear` example 1.5→1.2 is corrected.
- Throwing is deferred, not cancelled; the keybind is reserved.

## Review Blockers Resolved

Cross-system review blockers this ADR clears (system → decision id):

| System | Decision | Blocker resolved |
|--------|----------|------------------|
| weapon-system + animation + hud-system | **D18** | severity 30/10 vs 66/33 mutual-exclusive contract; "三处齐声·同帧翻转" HUD fantasy was false; animation held thresholds it must not own |
| scene-management + weapon-system | **D19** | retry weapon state undefined (snapshot vs reset); §3.1 asset-cache vs gameplay-state conflation |
| weapon-system + enemy-ai + level-design | **D20** | 空手无保底 vs "手永不空" fantasy contradiction; enemy-drop distribution as implicit faucet |
| weapon-system + combat + player-control | **D21** | block dominated by free dodge/parry; no `Blocking→Attacking`; parry-fail had no cost — "赌命格挡" fantasy unsupported |
| combat + enemy-ai | **D22** | AC asserts shield-guard/elite defense with no `defend_reaction_frames`/enemy `parry_window`/safe-range — a live blocking contract gap |
| input + combat + weapon-system + player-control | **D23** | throwing half-specified (mouse bound to attack, single-weapon conflict); phantom aim-vector requirement |
| weapon-system + combat + animation | **D24** | 1HK makes combo-count a trap; dual-blade dominated; no two-segment billing rule |
| combat + weapon-system + player-control | **D25** | attacker WHIFF/BLOCK durability cost undefined — probing/rhythm cost lever missing |

Design Open Questions closed as a side effect: weapon-system "格挡是否被免费闪避/弹反
挤出" (D21), "敌人掉落武器耐久分布" as faucet (D20), starting-weapon reset half (D19);
combat "敌人是否也有弹反/格挡能力" (D22).

## Risks

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|-----------|
| No-faucet empty-hand dead-end (no reachable weapon) | Medium | High (unwinnable = pillar break) | Level-design invariant: ≥1 reachable weapon per combat room; empty-hand keeps dodge+i-frame; playtest empty-hand→armed median time |
| Enemy shield-guard becomes an unbreakable frontal wall | Medium | High | `defend_reaction_frames` safe-range lower bound; guard turn-rate lets flank always win; `shield_break`; backstab always bypasses; deterministic (learnable) |
| Block niche still dominated by dodge/parry in playtest | Medium | Medium | `Blocking→Attacking` counter + block-only situations (multi-hit/cornered); knob `parry_fail_recovery_frames`; re-tune before adding mechanics |
| Severity boundary off-by-one at exactly 30/10 % | Low | Medium | Integer compare `current*100 <= threshold*max`; boundary AC at 30/30.01/10/10.01 % equivalents |
| Elite parry raises first-encounter unfairness | Medium | Medium | Co-tune with ADR-001 elite-telegraph floor; deterministic window; bait-and-punish counter documented |
| Dual-blade two-segment billing mis-implemented (double-charge) | Low | Medium | Per-window billing loop; unit test: single clean kill costs 12 not 24 |

## Performance Implications

| Metric | Before | Expected After | Budget |
|--------|--------|---------------|--------|
| CPU (frame time) | n/a | +~0 ms — integer math on durability change only; severity computed on change, not per frame | 16.67 ms |
| Memory | n/a | +negligible — 3 sprite tiers/weapon already planned; enum is 1 byte | 512 MB |
| Load Time | n/a | 0 — weapon JSON already loaded; retry reuses asset cache (`T_preload=0`, D19) | — |
| Draw calls | n/a | +0 — severity→visual is a frame/tint swap, not a new draw | <100/frame |

No per-frame durability polling: consumers react to `DURABILITY_CHANGED`. Blade-crack
and 刀鸣 tiers are event-driven enum swaps (zero per-frame cost, per `VERSION.md`).

## Migration Plan

This ADR mostly *authors* contracts (no shipped code yet), but it drives GDD/registry
edits that must land before the Weapon epic:

1. **weapon-system.md**: delete inline "≤30% 变黄 / ≤10% 变红" tiering; unify dual
   `wear=1.2`; add `DurabilitySource` table (KILL_HIT/WHIFF/ATTACK_BLOCKED/BLOCK/
   HAZARD/PARRY); add D24 identity axes to `WeaponData`; add `getCurrentWeapon`/
   `getCurrentDurability`/`getDurabilitySeverity`/`canBlock`/`canParry`/`isEmptyHanded`;
   soften empty-hand fantasy (D20); mark throwing MVP-excluded (D23); dual-blade
   two-segment billing (D24). Verify → weapon Logic AC boundary tests.
2. **animation-system.md**: delete `crack_tier_thresholds=[66/33]`; consume severity
   enum; rename `getEquippedWeapon()` → `getCurrentWeapon()`.
3. **combat-system.md**: attacker bills `KILL_HIT` only; WHIFF/ATTACK_BLOCKED = 0;
   `consumeDurability` sole caller; publish `BLOCK_SUCCESS`; enemy defense resolution
   (D22); remove double-deduction note.
4. **enemy-ai.md**: add `defend_reaction_frames`, `enemy_parry_window`, safe-range
   invariant; shield-guard/elite defense rules; register `defend_reaction_frames` as
   fairness knob.
5. **player-control.md**: add `Blocking → Attacking` transition + `block_counter_window`
   + `parry_fail_recovery_frames`; remove self-deduction; reference ADR-003
   `is_blocking`/`is_parrying`.
6. **entities.yaml**: correct `durability_consumption` note for the split billing;
   append `defend_reaction_frames`/`enemy_parry_window`/`block_counter_window`/
   `parry_fail_recovery_frames` constants; keep `output_range: [0,150]`.
7. **hud-system.md**: consume severity enum; ink-touch (colourblind-safe) warning.

**Rollback plan**: if playtest shows no-faucet (D20) or deterministic enemy defense
(D22) is unfair, revert those two decisions to their B-alternatives (hard faucet /
softer defense) without touching D18/D19/D24/D25 — they are independent. Severity
(D18) and billing (D25) are the load-bearing contracts and should not be rolled back.

## Validation Criteria

- [ ] Unit: `severity(25,100)='worn'`, `severity(8,60)='worn'`, `severity(5,60)='critical'`,
      `severity(30,100)='worn'`, `severity(10,100)='critical'`, `severity(0,x)=BROKEN`.
- [ ] Unit: `DURABILITY_CHANGED.severity` equals `severity(current,max)` on the same
      frame (no consumer re-buckets).
- [ ] Unit: attacker bills `KILL_HIT`=10×wear only; `WHIFF`/`ATTACK_BLOCKED`=0;
      defender `BLOCK`=20×wear; `PARRY`=0.
- [ ] Unit: dual-blade single clean kill costs **12** (one `KILL_HIT` segment), not 24.
- [ ] Unit: long block `100→80`, dual block `60→36`, long hit `100→90`, heavy hit
      `150→142`.
- [ ] Integration: retry loads starting weapon at full durability; no death snapshot;
      `loader.load` not re-invoked (asset cache retained, `T_preload=0`).
- [ ] Integration: shield-guard blocks frontal, dies to flank/backstab/`shield_break`;
      elite parries inside `enemy_parry_window`, blocks after.
- [ ] Integration: `Blocking → Attacking` fires only inside `block_counter_window`
      after a `BLOCK`.
- [ ] Playtest: empty-hand→armed median time within fair bound (no unwinnable rooms);
      block is chosen in its niche situations; enemy defense reads as learnable.

## GDD Requirements Addressed

| GDD Document | System | Requirement | How This ADR Satisfies It |
|-------------|--------|-------------|--------------------------|
| `design/gdd/weapon-system.md` | Weapon | "刀身裂纹/刀鸣/HUD 三处齐声·同帧翻转" (Player Fantasy; Formula 3) | D18: single severity enum at 30/10, computed once, stamped into `DURABILITY_CHANGED` → all three flip same frame |
| `design/gdd/weapon-system.md` | Weapon | "武器状态不跨场景保留、新场景重分配起始武器" (Edge 232) | D19: `unloadWeapon()` + `equipStartingWeapon()` full-durability reset; asset cache retained separately |
| `design/gdd/weapon-system.md` | Weapon | "夺刀或死，不设保底" (Edge 222) | D20: no faucet; empty-hand keeps dodge/i-frame; level-design reachable-weapon invariant |
| `design/gdd/weapon-system.md` | Weapon | weapon identity beyond a single kill; dual-blade "连击换寿命" (Formula 2) | D24: reach/startup/arc/defense/durability axes; dual two-segment independent billing (de-trapped) |
| `design/gdd/combat-system.md` | Combat | §7 durability linkage; attacker cost on whiff/block | D25: `KILL_HIT`=10 only; `WHIFF`/`ATTACK_BLOCKED`=0; sole caller = combat |
| `design/gdd/combat-system.md` | Combat | §4 symmetric defense resolution; block niche; "赌命格挡" | D21: block niche + `Blocking→Attacking` counter + parry-fail cost; `BLOCK_SUCCESS` beat |
| `design/gdd/enemy-ai.md` | Enemy-AI | shield-guard `canDefend` + elite parry (AC 325/327) | D22: deterministic `defend_reaction_frames` + `enemy_parry_window` + safe-range; not random `parry_rate` |
| `design/gdd/player-control.md` | Player-Control | block/parry state machine; no self-deduction | D21/D25: add `Blocking→Attacking`; `consumeDurability` sole caller = combat |
| `design/gdd/hud-system.md` | HUD | durability bar consumes severity, "HUD 不硬编码此值" | D18: HUD renders enum, colourblind-safe ink-touch, owns no threshold |
| `design/gdd/animation-system.md` | Animation | blade-crack tier as pure presentation consumer (Rule 1) | D18: delete `crack_tier_thresholds`; consume severity enum; rename to `getCurrentWeapon()` |
| — | Input | throwing MVP scope; reserved keybind | D23: `Throw` reserved/unmapped; no `getAimDirection()` in MVP |

## Related

- **Depends on** ADR-001 (Frame-Clock & Hit-Stop Authority) — frame unit for all
  windows; ADR-002 (Event Bus Ownership & Combat Resolution) — `consumeDurability`
  sole caller, event publishers; ADR-003 (Entity Action-State & Command Interface) —
  `is_blocking`/`is_parrying` predicates, enemy facing/turn for flanking the guard.
- **Supersedes** animation-system's self-held `crack_tier_thresholds=[66/33]` and
  `getEquippedWeapon()` name.
- Source: `docs/architecture/decision-agenda.md` group「耐久与武器契约」(D18–D25);
  mechanical fixes #42, #49–#61 (weapon), #62 (animation) implement this ADR.
- Code files: to be linked on implementation (`src/gameplay/weapon/*`,
  `src/gameplay/combat/*`).
