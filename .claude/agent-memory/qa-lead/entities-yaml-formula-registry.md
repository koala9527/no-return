---
name: entities-yaml-formula-registry
description: design/registry/entities.yaml is the canonical formula registry — GDD tuning tables must match it; check it for contested values
metadata:
  type: reference
---

`design/registry/entities.yaml` is the project's canonical formula/parameter registry. It holds named check expressions the GDDs reference, e.g.:

- `parry_window_check` — `frames_since_block_pressed <= parry_window` (parry_window default **6 frames** ~100ms@60fps)
- `dodge_iframe_check` — `dodge_startup <= frames_since_dodge <= dodge_startup + iframe_duration` (dodge_startup 3, iframe_duration 10)
- directional/backstab — `classify(angle_between(target_facing, attacker_to_target)) by frontal_angle/backstab_angle`

**How to apply:** When a tuning value or formula appears in two GDDs (or in different units), treat the registry as the tie-breaker/source of truth and flag GDD tables that diverge from it. Note the registry itself can carry bugs — e.g. `dodge_iframe_check`'s inclusive upper bound yields 11 iframes while iframe_duration says 10 (off-by-one). Related: [[gdd-consistency-selfchecks-stale]].
