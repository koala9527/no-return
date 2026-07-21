# Integration Tests

Cross-system tests and save/load round-trips. One subdirectory per system pairing
(e.g. `tests/integration/combat-weapon/`).

Use these for BLOCKING Integration-type acceptance criteria — e.g. HUD's
`DURABILITY_CHANGED{severity}` → same-frame ink-form flip (hud-system **AC-37**),
camera-shake HUD isolation (**AC-08**), scene-shutdown listener teardown (**AC-39**).

- File naming: `[systemA]_[systemB]_[feature]_test.ts`
- Prefer driving through the real event bus / public interfaces over reaching into internals.
- DOM-dependent integration (Phaser Scenes) needs jsdom — add `jest-environment-jsdom`
  and set `/** @jest-environment jsdom */` per file when that work begins.
