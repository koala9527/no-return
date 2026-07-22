---
name: project-mvp-scope
description: The 10-system MVP GDD scope for 《无归》 and the known forward-referenced Environment Hazard system gap
metadata:
  type: project
---

《无归》(Phaser 3 / TypeScript, 武侠 top-down one-hit-kill) MVP GDD scope is exactly 10 systems:
collision-detection, input-system, scene-management, camera-system, weapon-system, combat-system,
player-control, animation-system, enemy-ai, hud-system.

**环境机关系统 (Environment Hazard / Mechanism System) is NOT among the 10** but is referenced by
collision-detection (defines a Hazard collision group, `createHazardCollider`, `onHazardTriggered`,
top slot in collision_layer_priority, and hazard-death acceptance criteria). It is the technical owner
of the core pillar "环境即武器" (悬崖/滚石/火海/竹刺/毒沼/冰面/河流). As of 2026-07-20 no GDD owns
environmental-death resolution — collision routes `onHazardTriggered` to a system that does not exist.

**Why:** collision-detection's own acceptance criteria assert "玩家立即死亡" on hazard overlap, but
combat-system owns `onHit` death while hazard death is orphaned. Confirmed 2026-07-20 as a THREE-way
contradiction with no owner: (1) combat-system claims "机关命中经战斗系统裁决致死" (routes through its
resolve_hit — but resolve_hit needs a facing/parry/block, undefined for a boulder); (2) collision-detection
routes `onHazardTriggered` to 环境机关系统 (no GDD) and asserts UNCONDITIONAL immediate death (no iframe/
priority check); (3) weapon-system routes hazard durability `consumeDurability('hazard')` (cost 15) directly
机关→武器, bypassing combat. So hazard death respects iframes+victory-priority per combat but is unconditional
per collision — incompatible. Also enemy-ai.md now EXISTS and closed its canDefend question (盾卫/精英 defend),
yet combat-system.md still says "敌人AI尚未设计" and lists that as an open question — stale cross-ref.

**How to apply:** When reviewing any GDD that references hazards / 机关 / 环境死亡, treat 环境机关系统
as a known forward reference and check whether death-resolution ownership has been assigned (either the
hazard system gets a GDD, or `onHazardTriggered` is explicitly routed to combat-system). See
[[user-language-chinese]] for reply language.
