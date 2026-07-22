---
name: project-ux-thesis-minimal-diegetic
description: 无归's core UX thesis — 「笔墨即 HUD」 minimal-diegetic restraint, no lock-on, durability-only persistent readout via three witnesses
metadata:
  type: project
---

《无归》(No Return) is a wuxia one-hit-kill top-down action game (Phaser 3, PC, keyboard primary + full gamepad). Its UX north star is 「笔墨即 HUD」 (the brushstroke IS the HUD): minimal-diegetic, ink-styled (水墨/留白), peripheral, must never pull the eye off the fight. The HUD is framed as the "second witness."

Immovable constraints that shape every UX decision:
- **No lock-on (没有锁定)**: the player's gaze is welded to the enemy; looking away can get them killed. Design for "sense in 余光 (peripheral vision), never force a foveal look."
- **No health bar, no minimap, no XP/level.** The ONLY persistent gameplay readout is **weapon durability** (warning thresholds: yellow ≤30%, red ≤10%).
- Durability is corroborated by **three independent witnesses**: on-blade cracks (world-space visual, on the character), degrading 刀鸣 blade-ring (audio), and the HUD mark (screen-space). Redundancy across independent channels is deliberate — do not duplicate a channel.
- **空手 (empty-handed)** is a lethal post-break state (can't attack/block; must re-arm).
- Palette is 黑红 (black-red); combat backgrounds are near-static ink. Default yellow→red durability coding is NOT colorblind-safe, so redundant non-color cues (value/area/shape/motion/audio) are mandatory.

**Why:** Stated design pillars for the game, established while I advised on the HUD System GDD Detailed Design (2026-07-18). Restraint is the explicit thesis — any added screen element must be justified against 留白.
**How to apply:** For any 无归 UX task (HUD, feedback systems, menus, onboarding, accessibility) default to restraint, peripheral-first encoding, and channel redundancy. Justify every persistent element added. Never rely on color alone. Treat "eyes on enemy" as the top-priority constraint. Reserve sustained motion for the single most critical state so motion stays meaningful.
