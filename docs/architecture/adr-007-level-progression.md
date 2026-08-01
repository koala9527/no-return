# ADR-007: Data-driven level progression

- **Status:** Accepted
- **Date:** 2026-07-31

## Context

The Vertical Slice ran as one 6000px sandbox with an endlessly respawning enemy. Combat could emit
`VICTORY`, but no owner converted that event into completion, unlock progress, chapter selection, or a
next-level transition.

## Decision

1. `level-config.ts` owns ordered chapter metadata, player/enemy spawns, starting weapons, and pickups.
2. `BattleScene` receives only `levelId`, resolves it through the registry, and treats the configured
   enemy spawn count as the level objective. Combat remains the sole victory arbiter.
3. `LevelProgressStore` owns local completion and linear unlock state. Invalid or unavailable browser
   storage falls back to chapter one so persistence can never block play.
4. Scene routing is `Title -> ChapterSelect/Preload -> Battle -> Victory -> Next/ChapterSelect`.
5. Death restarts the current level while Phaser's global texture cache remains warm.

## Consequences

- The six chapters are playable as separate configured encounters while sharing the current map art.
- A future map or boss schema can extend `LevelConfig` without changing the unlock contract.
- Progress is local to the browser and deliberately contains no combat stats or mutable runtime state.
