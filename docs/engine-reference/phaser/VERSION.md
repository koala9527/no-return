# Phaser — Version Reference

| Field | Value |
|-------|-------|
| **Engine** | Phaser 3 |
| **Engine Version** | 3.90.0 (pinned) |
| **Language** | TypeScript 5.x |
| **Build Tool** | Vite |
| **Project Pinned** | 2026-07-21 |
| **LLM Knowledge Cutoff** | January 2026 |
| **Risk Level** | LOW — Phaser 3.x API is stable and within LLM training data |

## Note

Phaser 3 is a mature, stable JavaScript/TypeScript game framework whose core API
(Scenes, GameObjects, Arcade Physics, Cameras, Input, Loader, Tweens) is well
within the LLM's training data. Version-pinned reference snapshots are therefore
optional at LOW risk.

- **Pin the exact minor version** (e.g. `3.87.0`) in `package.json` when the project
  is scaffolded, and update the table above. WebSearch was unavailable at setup time
  to confirm the current latest 3.x release — verify before pinning.
- **Do NOT adopt Phaser 4** without an explicit engine-upgrade decision. This project
  is deliberately on Phaser 3 (`.claude/docs/technical-preferences.md`); Phaser 4 has
  API differences that would invalidate GDD/architecture assumptions.

## Key API Areas For This Project (Phaser 3)

- **Scenes** — gameplay scene + a dedicated **UI camera** (`this.cameras.add`) for the
  HUD: screen-fixed, unaffected by world-camera shake/zoom (see `camera-system.md` +
  `hud-system.md` — "HUD 层不震动").
- **Arcade Physics** — AABB/collision for the collision-detection system.
- **Input** — keyboard + Gamepad plugin; active-device detection drives HUD input glyphs
  (`getActiveDevice()` / device-changed — see input-system contract gap).
- **GameObjects** — Sprite (frame/tint swap for durability states — zero per-frame cost),
  Container, Graphics, **BitmapText** (durability numbers / pickup prompts — avoids
  `Text` canvas re-rasterization).
- **Loader** — texture atlases (shared ink/brush atlas across weapon + HUD), bitmap
  fonts, audio.
- **Tweens / time events** — HUD onset transitions + the critical pulse. **Kill all tweens
  and `off()` listeners on scene `shutdown()`** to avoid the double-subscribe / callback-
  on-destroyed-object teardown footgun (see hud-system Edge Cases).

## Performance Budget (from technical-preferences.md)
60 FPS / 16.67 ms frame budget · < 100 draw calls/frame · 512 MB memory ceiling
(WebGL with Canvas fallback). Forbidden: `any` type, hardcoded balance values,
global gameplay state, synchronous file loading in gameplay scenes.

## Verified Sources
- Official docs: https://docs.phaser.io/ (Phaser 3 API)
- API reference: https://docs.phaser.io/api-documentation/api-documentation
- GitHub: https://github.com/phaserjs/phaser

Run `/setup-engine refresh` to populate fuller reference docs if agents suggest
incorrect Phaser APIs.
