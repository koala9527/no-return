---
name: foundation-revision-cluster
description: The 4 Foundation GDDs (collision/input/scene/camera) all got NEEDS REVISION 2026-07-20; shared root-cause blockers recur across them
metadata:
  type: project
---

On 2026-07-20 an independent adversarial design-review round put all four Foundation
GDDs at **NEEDS REVISION**: collision-detection (7 blocking), input-system (6),
scene-management (9, scope XL), camera-system (7). Review logs live in
`design/gdd/reviews/*-review-log.md`.

**Why:** These are the Foundation bottleneck — 7+ downstream systems depend on them,
so contract errors propagate. creative-director asked producer to treat "契约稳定化"
as its own workstream.

**How to apply — the same root causes recur, batch fixes across GDDs:**
- **Frame-Clock ADR** (fixed step vs delta) is an unresolved shared dependency behind
  camera lerp frame-rate drift, scene 4.2 T_budget hardcoded 16.67ms, and hitstop/
  death-beat timing. See [[parry-window-ownership]] — registry keeps timing in FRAMES.
- **ms-vs-frames unit drift**: collision attack_collider_duration (ms), input
  parry_window (100ms), camera death beat (ms) all conflict with the registry's
  frame-based timing constants. Fix toward frames everywhere.
- **Phantom non-MVP dependency "UI 系统" (#16 Not Started)**: input & scene both list
  it as a hard dep; real MVP presentation layer is hud-system. Re-tier to HUD.
- **Death→respawn loop**: input B5 (no Restart mapping in Dead context) + scene
  warm-respawn weapon snapshot-vs-reset (B4) both touch the death→immediate-retry core
  loop. See [[mvp-scope]] — 环境机关 (hazard) still ownerless for death resolution.
- **Wall-clock AC**: every GDD had time-based ACs (<1000ms, <0.5ms/frame) that violate
  coding-standards determinism → split into deterministic unit + perf benchmark.
- **combat-system owns lethal/same-frame arbitration** (combat:178-185, :48): collision
  and scene wrongly re-assert death/victory; route to combat's single authoritative event.
