---
name: visual-source-of-truth
description: Where 无归 visual identity currently lives (no art bible yet) + the binding ink-wash doctrines every visual decision must honor
metadata:
  type: reference
---

无归 (No Return) has **no art bible yet**. Until one is authored, the canonical visual identity lives in the GDD Visual/Audio Requirements sections — primarily `design/gdd/weapon-system.md` (§Visual/Audio Requirements: 刀光, 断裂, on-blade durability, 水墨原则应用) and `design/gdd/hud-system.md`. Read those before any visual-consistency review.

Binding cross-project ink-wash doctrines (sourced there, treat as law when reviewing any asset):
- **红墨即血 — red is RATIONED**: 朱砂/红墨 only at 斩杀(kill) / 格挡撞击(block-impact) / 断裂(shatter) — and HUD critical + break edge-vignette. Never elsewhere. Irregular ink splatters, NEVER round particles. One pigment across blade splatter, shatter drop, HUD critical.
- **笔触即刀光**: every mark is one brush's gesture (起笔重收笔轻, two ends fade). HUD ink must read as the SAME brush/ink as the blade.
- **留白即消失** (return to unpainted paper) · **飞白即速度** (dry-brush) · **浓淡墨对比即重量**.
- **三处齐声**: durability shows on THREE redundant channels — 刀身裂纹(blade cracks) + 刀鸣退化(blade-ring audio) + HUD 笔触 — all consuming the same `severity` enum {healthy, worn, critical} and flipping same-frame. Never let one channel drift.

See [[art-bible-deferred]] for what is still provisional.
