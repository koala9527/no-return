---
name: gdd-consistency-selfchecks-stale
description: GDD "双向一致性检查"/Dependencies sections are frozen-at-authoring and go stale — verify cross-system contracts against real files, don't trust the ✓ claims
metadata:
  type: project
---

Each MVP GDD carries a self-authored "双向一致性检查" (bidirectional consistency) block and a Dependencies section. These are frozen at authoring time and drift out of date as sibling GDDs are written.

**Why:** Observed 2026-07-20 during player-control adversarial review — player-control.md claims "战斗系统尚未设计" but combat-system.md is Status: Designed and already consumes its interface; combat-system.md claims "敌人 AI 尚未设计" but enemy-ai.md is Status: Designed. The 2026-07-18 cross-review (design/gdd/gdd-cross-review-2026-07-18.md) itself recommends re-running consistency in a fresh session.

Further confirmed 2026-07-20 during hud-system adversarial review:
- **Dual-publisher conflict:** BOTH combat-system.md (frozen line 245) AND player-control.md (frozen lines 122/236) freeze `PLAYER_DIED` as their OWN published event. Neither GDD's self-check notes the other. A subscriber (HUD) can double-handle death.
- **Registry ahead of producer body:** the `severity` durability contract is registered in entities.yaml (durability_percent / durability_warn_yellow=30 / durability_warn_red=10, all `referenced_by: hud-system`, added 2026-07-18) and consumed by hud-system.md — but the PRODUCER weapon-system.md body was never propagated: Formula 3 still frames thresholding as HUD-side ("HUD 耐久条变黄"), `DURABILITY_CHANGED` payload + frozen interface unchanged (no `severity`), and no `getCurrentDurability()` / weaponId→icon map. systems-index lists "传播 severity 契约" as a still-pending next step.

**How to apply:** When doing a QA/design review, never accept a GDD's own "✓ 双向一致" as evidence. Verify each cross-system contract against the actual sibling GDD + [[entities-yaml-formula-registry]]. Watch especially for: interface methods a consumer needs that the provider's "frozen interface" section doesn't enumerate; the same tunable defined in two systems in different units (frames vs ms); single-slot shared resources (input buffer) with two claimed consumers; the same event name frozen as an OUTPUT by two systems (dual-publisher). Critically: a registry `referenced_by` entry — or a consumer GDD's claim of a contract — does NOT mean the producer GDD actually implements it; the registry/consumer can be updated ahead of the producer's body. Always confirm the producer's Formulas/frozen-interface/event-payload text.
