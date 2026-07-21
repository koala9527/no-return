# Smoke Test: Critical Paths

**Purpose**: Run these checks in under 15 minutes before any QA hand-off.
**Run via**: `/smoke-check` (which reads this file).
**Update**: Add entries as core systems are implemented.

## Core Stability (always run)
1. Game boots to the main menu with no console errors (Phaser boot + first Scene)
2. A test/combat scene can be entered from the menu
3. Input responds (keyboard + gamepad) without freezing

## Core Mechanic (update per sprint — currently pre-implementation)
4. [MVP] Player moves 8-directionally; camera follows; facing updates (no lock-on)
5. [MVP] A landed strike kills an enemy in one hit; an enemy strike kills the player in one hit
6. [MVP] Weapon durability drops on attack/block/hazard; at 0 the weapon shatters → empty-handed → can pick up a fallen weapon
7. [MVP] HUD durability stroke reflects severity (healthy/worn/critical) and does NOT move under camera shake

## Data Integrity (once implemented — Alpha)
8. Save completes without error
9. Load restores correct chapter / progress state

## Performance
10. Sustained 60 FPS in a combat scene on target hardware
11. Draw calls < 100 / frame during combat (HUD peak ~5)
12. No memory growth over 5 minutes of the core loop (512 MB ceiling)
