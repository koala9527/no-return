# Technical Preferences

## Engine & Language

- **Engine**: Phaser 3
- **Language**: TypeScript
- **Rendering**: WebGL / Canvas fallback
- **Physics**: Arcade Physics (built-in)

## Input & Platform

- **Target Platforms**: Mobile Web (landscape H5) — primary; desktop browsers — secondary
- **Input Methods**: Touch (virtual joystick + on-screen skill buttons), Keyboard/Gamepad (secondary)
- **Primary Input**: Touch (virtual joystick left, skill buttons right)
- **Gamepad Support**: Supported (secondary)
- **Touch Support**: Full — landscape-locked; multi-touch (movement + skills concurrent)
- **Platform Notes**: Top-down view, mobile-first landscape H5. Design space 1280×720
  (16:9), `Phaser.Scale.FIT`. Virtual joystick + skill-button layout in `src/config/touch-config.ts`.
  Device-glyph contract (ADR-006 `getActiveDevice`) must add a `'touch'` device type.

## Naming Conventions

- **Classes**: PascalCase (e.g., `CombatSystem`, `WeaponManager`)
- **Variables**: camelCase (e.g., `weaponDurability`, `playerPosition`)
- **Signals/Events**: UPPER_SNAKE_CASE (e.g., `WEAPON_BROKEN`, `ENEMY_KILLED`)
- **Files**: kebab-case (e.g., `combat-system.ts`, `weapon-manager.ts`)
- **Scenes**: PascalCase + "Scene" suffix (e.g., `BattleScene`, `MenuScene`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `MAX_WEAPON_DURABILITY`)

## Performance Budgets

- **Target Framerate**: 60 FPS
- **Frame Budget**: 16.67ms
- **Draw Calls**: < 100 per frame
- **Memory Ceiling**: 512MB (browser context)

## Testing

- **Framework**: Jest + @testing-library/jest-dom
- **Minimum Coverage**: 70% for gameplay systems
- **Required Tests**: Combat formulas, weapon durability, one-hit-kill mechanics, environmental hazards

## Forbidden Patterns

- Global state for gameplay logic (use scene-level state or ECS)
- Hardcoded balance values (must be data-driven config files)
- Synchronous file loading in gameplay scenes
- `any` type in TypeScript (except for third-party interop)

## Allowed Libraries / Addons

- Phaser 3.x (core framework)
- TypeScript 5.x
- Vite (build tool)
- Jest (testing)
- ESLint + Prettier (code quality)

## Architecture Decisions Log

- [No ADRs yet — use /architecture-decision to create one]

## Engine Specialists

- **Primary**: general-purpose (Phaser not in specialist list)
- **Language/Code Specialist**: general-purpose
- **Shader Specialist**: general-purpose (WebGL shaders)
- **UI Specialist**: general-purpose (Phaser UI)
- **Additional Specialists**: gameplay-programmer (combat, one-hit mechanics)
- **Routing Notes**: Use general-purpose agent for Phaser-specific implementation, gameplay-programmer for game systems design

### File Extension Routing

| File Extension / Type | Specialist to Spawn |
|-----------------------|---------------------|
| `.ts` (game code) | general-purpose |
| `.glsl`, `.frag`, `.vert` (shaders) | technical-artist |
| UI scenes / HUD | ui-programmer |
| Game scenes | gameplay-programmer |
| Physics / collision | gameplay-programmer |
| General architecture review | lead-programmer |
