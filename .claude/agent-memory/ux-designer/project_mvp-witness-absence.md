---
name: project-mvp-witness-absence
description: At MVP, 2 of the HUD's 3 durability "witnesses" are absent (audio #14 + VFX #13 are Vertical Slice / Not Started) — the minimal-HUD tuning must not be locked without an MVP salience posture decision
metadata:
  type: project
---

The 无归 HUD's minimal/near-invisible design is justified by durability redundancy across **three witnesses** (see [[project-ux-thesis-minimal-diegetic]]): on-blade cracks (visual), degrading 刀鸣 blade-ring (audio), HUD stroke (screen). Verified against `design/gdd/systems-index.md` (2026-07-20 review): the two non-HUD witnesses do NOT reliably ship at MVP.

- **刀鸣 audio degradation** is owned by **音频系统 (#14)** = Vertical Slice, **Not Started**. Absent at MVP.
- **On-blade cracks** are *described* in `weapon-system.md` (3 wear-state sprites) but ownership is ambiguous — could be weapon/animation (both MVP) or **视觉效果系统 (#13)** = Vertical Slice, Not Started. At best a single co-witness at MVP.
- **HUD (#10)** is MVP. So at MVP the HUD is the **sole or near-sole** durability signal.

The HUD's default tuning (α_h=0.15, motion only at ≤10% critical, "99% silence, players almost never look at it") is calibrated for the *three-witness* world. Shipping that tuning at MVP — whose stated purpose (systems-index) is "验证核心玩法—武器耐久" — yields a near-invisible sole durability readout for the exact mechanic MVP must validate.

**Why:** The 3-witness redundancy is the load-bearing justification for restraint, but redundancy is a Vertical-Slice property, not an MVP one. Non-obvious because each GDD reads as internally complete; the gap only appears when you cross milestone ownership with witness ownership.
**How to apply:** Before locking HUD tuning/stories, force a decision: (a) commit on-blade cracks to MVP as a guaranteed co-witness, (b) define an MVP-elevated-salience HUD profile that relaxes as witnesses come online in VS, or (c) formally accept degraded MVP durability validation. Re-check `systems-index.md` status column before trusting any "三处齐声" claim — the enum-synchronized same-frame flip is real in DATA but the *channels themselves* may not exist yet.
