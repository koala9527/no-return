# ADR-008: Directional avatar and layered skill effects

- **Status:** Accepted
- **Date:** 2026-07-31

## Context

Battle characters were built by cropping one 1024px static illustration into overlapping body parts.
The result retained duplicated pixels, had no true directional gait, and made attacks read as a tinted
image rotating rather than a fighter committing weight to a strike.

The repository already contains a generated, transparent 4x4 player sheet with 16 directional frames.
Its pipeline report passes strict QC with no empty, edge-touching, or clamped frames, body-scale CV
`0.0423`, and normalized anchor-y standard deviation `0.0077`.

## Decision

1. Stop loading `char_wugui_armed` and `char_grunt_armed` in the playable path. Load the local 4x4
   directional sheet as `fighter_directional` instead.
2. Render body, held weapon, and afterimages as independent layers through `FighterAvatar`. Player and
   enemy share the directional skeleton for now and are separated by stable faction tint.
3. Derive root compression, lunge, recovery, weapon pivot, dodge roll, guard stance, and death collapse
   from the authoritative action phase snapshot through the pure `action-choreography` solver.
4. Advance locomotion cycles only in the fixed logic loop. Rendering never owns gameplay timing.
5. Keep effects layered: ground telegraphs and dust below actors, bodies and weapons in actor space,
   slash ribbons/parry bursts above actors, and the impact release flash on the independent UI camera.
6. Preserve combat hit geometry and event ownership. This change is presentation-only.

## Consequences

- Movement has real four-direction frame changes and stable feet instead of cropped static-image limbs.
- Attack anticipation, release, and recovery remain frame-synchronous with hitboxes and hit-stop.
- New body action sheets can replace the shared directional body later without changing combat logic or
  effect choreography.
- Historical paper-rig files remain in the repository for comparison but have no runtime consumer.
