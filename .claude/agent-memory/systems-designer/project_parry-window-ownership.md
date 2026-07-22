---
name: project-parry-window-ownership
description: parry_window is registry-owned by player-control in FRAMES; input-system GDD conflictingly re-declares it in milliseconds
metadata:
  type: project
---

`parry_window` is a cross-system fairness value. The registry (`design/registry/entities.yaml`)
owns it as a variable of `parry_window_check`, source = `design/gdd/player-control.md`, default
**6 frames (~100ms)**, unit = frames.

**Conflict found 2026-07-20:** `design/gdd/input-system.md` Tuning Knobs re-declares `parry_window`
as an input-system-owned knob in **milliseconds** (default 100ms, range 50–200). This is a dual
definition + unit mismatch (frames vs ms desync under non-strict 60fps).

**Why:** parry timing is combat/player-control fairness, not input's. Input only reports Space
`justDown` / hold-duration; combat derives parry via `parry_window_check`. The whole project times
in FRAMES (telegraph_frames=18, hitstop_kill=5, etc. — see registry constants), so parry must too.

**How to apply:** When reviewing any GDD that mentions parry timing, enforce a single frame-based
owner (player-control) and reject ms-denominated re-definitions. Same trap likely applies to
`input_buffer_window` (combat consumes buffered actions but it's unregistered). See
[[project-mvp-scope]] and [[user-language-chinese]].
