# ADR-009: Battle refinement, encounter archetypes, and complete input

- **Status:** Accepted
- **Date:** 2026-07-31

## Context

The levelized vertical slice had six chapters, but its playable battle remained effectively one repeated
grunt encounter. Keyboard bindings existed only as display data, active pickup did not swap an equipped
weapon, weapon timing and attack arcs were not consumed by player collision, and a multi-frame enemy
attack could resolve against a block more than once. Pause, death, enemy intent, audio state, and
off-screen encounter navigation had no player-facing presentation.

## Decision

1. Keep one input contract and merge touch with a frame-based keyboard state. WASD/arrows move; J/K/Q,
   L, Space, and E trigger attack, heavy attack, dash slash, block, dodge, and pickup. The active device
   controls glyphs and touch-control visibility.
2. Resolve an armed pickup only on the Pickup action's active frame. Drop the old weapon at the player
   position with its current durability, then equip and remove the selected world pickup atomically.
3. Define each chapter as a sequential list of grunt, elite, and boss encounters. AI configuration,
   weapon drop durability, visual identity, labels, and chapter atmosphere are data-driven.
4. Make elites and the final boss react to sufficiently long player startup frames. Their defense begins
   with a short parry window and degrades to block; an enemy parry applies the configured player stagger.
5. Use the equipped weapon's normal-attack timing and attack arc in authoritative hit checks. A
   `HitLedger` permits one resolution per target per attack window, and the arc includes a documented
   floating-point boundary tolerance.
6. Keep pause as a BattleScene overlay backed by `SceneFlow`: fixed logic does not advance, input resets,
   and resume/restart/chapter-selection are explicit commands. Death disables the player immediately and
   presents a short deterministic visual beat before warm restart.
7. Present weapon durability, enemy name/intent, encounter reveal, and off-screen enemy direction on the
   UI camera. Chapter mist, motes, repeated floor art, and edge-clustered props remain world-camera only.
8. Load one looped battle music asset. Hit, kill, parry, and block events trigger small procedural Web
   Audio accents when supported; locked or unavailable audio fails silently without affecting gameplay.

## Consequences

- Every declared combat action is reachable on keyboard and touch.
- Weapons differ in more than reach and durability, while visual phases remain synchronized to the same
  authoritative timing snapshot.
- Repeated active-frame overlap can no longer multiply block wear or combat events.
- Later chapters introduce mechanical pressure rather than only increasing encounter count.
- The 6000px world communicates encounter direction and chapter identity without filling the combat
  reading zone with decorative clutter.
- Multiplayer and simultaneous multi-enemy encounters remain outside this decision; encounters continue
  sequentially to preserve the current single-enemy combat ownership model.
