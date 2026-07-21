# Cross-GDD Review Report

**Date**: 2026-07-18
**GDDs Reviewed**: 10 (all MVP-tier) + game-concept + systems-index + entities.yaml
**Focus**: full (consistency + design theory + scenario)
**Verdict**: **CONCERNS**

> **Method note**: The design-theory pass ran as a dedicated independent agent (complete, verbatim below). The consistency and cross-system-scenario passes were synthesized in the main thread after two review agents hit a timeout and API rate-limiting (429). Confidence is high — the consistency findings are contract gaps authored this session, and the design-theory findings are from the completed agent — but for maximum independence, re-run the consistency + scenario passes in a fresh session when the API is not rate-limited.

---

## Consistency Issues

### Blocking
None. No two GDDs make mutually-impossible claims. All cross-GDD issues below are **unreciprocated contracts** (additive extensions) or **unit reconciliations**, not contradictions.

### Warnings
- ⚠️ **HUD `severity` contract asymmetry** — `hud-system` consumes a precomputed `severity` enum on `DURABILITY_CHANGED` + `WEAPON_PICKED_UP` and a `getCurrentDurability()` snapshot; `weapon-system` currently emits `{current,max}`/`{weaponId}` and exposes only `getCurrentWeapon()`. *(owned: systems-index next-step #3, HUD Open Q; registry `durability_warn_*` anticipate it)* → `/propagate-design-change`.
- ⚠️ **HUD → input** — needs `getActiveDevice()` + `INPUT_DEVICE_CHANGED`; input-system tracks device internally but exposes no query/event. *(owned: HUD Open Q)*
- ⚠️ **HUD → pickup ownership** — needs `PICKUP_TARGET_CHANGED` + a target-resolution owner; no GDD publishes it (weapon-system says "nearest wins" but assigns no publisher). *(owned: HUD Open Q — blocking for impl)*
- ⚠️ **HUD → combat kill event** — KillStill needs a named kill event (`ENEMY_KILLED`?); combat must define/publish it and list HUD as a dependent. *(owned: HUD Open Q)*
- ⚠️ **`PLAYER_DIED` dual publisher** — published by both combat-system and player-control; consumers need one canonical source. *(owned: HUD Open Q)*
- ⚠️ **systems-index dependency drift** — map lists only "HUD ← 武器/玩家控制"; HUD also depends on camera/scene/input/combat. *(owned: HUD Open Q — producer)*
- ⚠️ **Units mismatch (frames vs ms)** — combat/animation hitstop in frames (kill=5≈83ms, parry=8, block=3) vs camera in ms (shake 120ms, death 80–120ms/~400ms); 5f sits only at the low edge of camera's window. *(owned: animation Q4 → Frame-Clock ADR + back-edit camera)*
- ⚠️ **animation `getActionStateView()` extension** — animation needs player-control/enemy-ai to extend their frozen 3-method interface to a frame-locked snapshot + frame-counter freeze; currently unmet. *(owned: animation Q1)*

---

## Game Design Issues

### Blocking
None. Holism verdict: **STRONGLY COHERENT** — pillar alignment and player-fantasy coherence model-grade; deliberate absence of a progression loop is correct.

### Warnings
- ⚠️ **Block may be a dominated action** — block costs 2× durability while dodge (0 cost + iframes + action-cancel) and parry (0 cost + enemy stun) are free. The incentive gradient pushes players away from block, risking the erosion of the weapon system's centerpiece "明知刀撑不过几次格挡仍举刀" gamble-your-life fantasy (weapon-system Player Fantasy). Sharpest design↔fantasy risk. → playtest block-vs-dodge-vs-parry; NEW warning tracked in weapon-system Open Q.
- ⚠️ **Durability faucet under-specified** — enemy-drop durability distribution unresolved (the only economy's master knob) + no empty-handed floor/pity → unrecoverable-spiral risk. *(already owned: weapon-system + combat + camera Open Q — top MVP playtest)*
- ⚠️ **Telegraph determinism unstated** — elite telegraphs (8–12f) sit at/below the human reaction floor; fairness only holds under the learn-by-death model, which REQUIRES each attack's telegraph to be deterministic. No GDD states this as an explicit rule. → elevate "an enemy attack's telegraph_frames is deterministic per attack" to a fairness rule; NEW warning tracked in enemy-ai Open Q.
- ⚠️ **Attention budget at multi-enemy apex** — 4–5 simultaneously-active channels with 2 attackers + backstab tracking + no-lock aim + escalating durability. *(tied to the owned fairness playtest)*
- ⚠️ **Possible 1v1-normal trivialization** — dodge availability (~35–38f) outpaces normal enemy attack cadence (60f); verify single-normal encounters retain tension.
- ⚠️ **双刀 / 短刀 possible trap options** — 双刀 (most fragile, thin combo benefit) and 短刀 (shortest reach in a strike-first ruleset) need explicit justification or re-tune in playtest.

---

## Cross-System Scenario Issues

Scenarios: (1) same-strike kill + weapon-break, (2) telegraph→defense→resolution + hit-stop ownership, (3) weapon-shatter→empty-handed→death mid-dodge-iframe. *(main-thread synthesis; dedicated scenario agent did not complete)*

### Blockers
None that are GDD contradictions. The one hard gap is architectural:
- 🔴→ADR **Frame-clock / hit-stop authority** — hitstop (kill/parry/block), HUD KillStill, camera death-beat (~400ms), and scene suspend all freeze frames, but no single frame-clock authority is specced, and stack-precedence (kill hitstop + death beat + KillStill on one strike) is undefined. Belongs to the **Frame-Clock & Hit-Stop Authority ADR** (owned: animation Q2 — highest architecture priority). Death must supersede all freezes (HUD encodes Death > KillStill > cluster; the global rule belongs in the ADR).

### Warnings
- ⚠️ **Kill-silence vs weapon-break precedence** — HUD asserts kill-silence wins and defers the break edge-vignette; combat/animation/camera/**audio** must ratify. Audio is VS-tier (undesigned) — currently asserted only from HUD's side.

### Info
- ℹ️ **Empty-handed + dodge-iframe** — appears clean (empty-handed retains dodge+iframe; combat queries iframe on resolution), but confirm the shared "alive/armed" state assumptions across weapon/player-control/combat at implementation.

---

## GDDs Flagged (contract propagation — NOT redesign)

| GDD | Reason | Type | Priority |
|-----|--------|------|----------|
| weapon-system.md | Add `severity` to DURABILITY_CHANGED + WEAPON_PICKED_UP; add `getCurrentDurability()`; weaponId→icon map | Consistency | Resolve at/before architecture |
| input-system.md | Expose `getActiveDevice()` + `INPUT_DEVICE_CHANGED` | Consistency | Architecture |
| combat-system.md | Name/publish kill event; confirm single `PLAYER_DIED` publisher; list HUD dependent | Consistency | Architecture |
| player-control.md | Confirm `PLAYER_DIED` ownership; support animation `getActionStateView()` extension | Consistency | Architecture |
| enemy-ai.md | Support `getActionStateView()`; add telegraph-determinism rule | Consistency + Design | Architecture / playtest |
| camera-system.md | Reconcile hitstop units (ms↔frames) in Frame-Clock ADR | Consistency | Architecture |
| systems-index.md | Expand HUD dependency map (camera/scene/input/combat) | Consistency | Producer |

None set to "Needs Revision" — the designs are sound; these are additive contract/propagation items already tracked in Open Questions and resolved during architecture.

---

## Verdict: CONCERNS

No blocking cross-GDD contradictions and no blocking design issues. Warnings are (a) unreciprocated contract gaps resolved by `/propagate-design-change` + architecture, (b) the Frame-Clock & Hit-Stop Authority ADR, and (c) design risks to playtest (block-dominance, durability faucet, telegraph determinism). None hard-block starting architecture; all should be carried into it.

### Recommended before/at architecture
1. `/propagate-design-change` — push HUD + animation contracts into weapon/input/combat/player-control/enemy-ai + systems-index.
2. Prioritize the **Frame-Clock & Hit-Stop Authority ADR** (cross-cuts 5 systems).
3. Carry the three design-risk warnings into the MVP fairness playtest (block-vs-dodge/parry, durability faucet, telegraph determinism).
4. (Independence) Re-run consistency + scenario passes fresh when the API is not rate-limited, to confirm this synthesis.
