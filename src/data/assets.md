# Spatial & Asset Registry

Generated registry for the current asset set. This file explains how the generated assets connect so a coding agent can wire the game correctly. It is a source-of-truth reference for generated maps, characters, props, HUD widgets, placement zones, relationships, and audio names.

## TypeScript Handles

Generated data:

```ts
import {
  allDataFiles,
  common,
  mapHuanlanShrineInk,
  mapTianyueGate,
  charWuguiArmed,
  charGruntArmed,
  charEliteArmed,
  charBossTraitorArmed,
  propLongSaber,
  propShortKnife,
  propDualBlades,
  propSpear,
  propHeavySaber,
} from "../data";
```

Generated asset helpers:

```ts
import {
  getAssetUrl,
  getPropData,
  getPropGroupUrl,
  getPropItemUrl,
  getAudio,
  playAudio,
  preloadAudio,
  stopAudio,
} from "../Game";
```

Generated HUD widget factories:

```ts
import { createStartScreenWidget } from "../widgets/HudStartScreen";
import { createChapterSelectWidget } from "../widgets/HudChapterSelect";
import { createPickupPromptWidget } from "../widgets/HudBattleWidgetsPickupChevron";
```

---

## Asset Relationship Graph

### Map Topology & Room Transitions

| From Map | Connector / Placement | To Map | Direction / Side | Generated Coordinate | Gameplay Notes |
|---|---|---|---|---|---|
| `hud_chapter_select` | Button Region `chapter1` | `map_tianyue_gate` | Transition / Load | `[414, 58, 730, 204]` | Click Chapter 1 ("Blood Night") on the scroll interface to load the Tianyue Gate arena. |
| `map_tianyue_gate` | Southern Stairs | Exit / Chapter Complete | South / Bottom | `[850, 420, 990, 580]` | Player spawns here. Defeating the boss clears Chapter 1. |

### Prop, Clue, and State Links

| Asset / Item | Used In | Starts As / Trigger | Becomes / Records | Related HUD or Character |
|---|---|---|---|---|
| `prop_long_saber` | `map_huanlan_shrine_ink` | Ground Pickup | Equipped weapon, swaps player to `char_wugui_armed` state | `char_wugui` / `hud_battle_widgets` |
| `prop_short_knife` | `map_huanlan_shrine_ink` | Ground Pickup | Equipped weapon, fast attacks | `char_wugui` |
| `prop_dual_blades` | `map_huanlan_shrine_ink` | Ground Pickup | Equipped weapon, fast combos | `char_wugui` |
| `prop_spear` | `map_huanlan_shrine_ink` | Ground Pickup | Equipped weapon, long reach | `char_wugui` |
| `prop_heavy_saber` | `map_huanlan_shrine_ink` | Ground Pickup | Equipped weapon, armor break | `char_wugui` / `char_elite_armed` |
| `hud_battle_widgets.durability_full` | Combat UI | Default HUD state | Degrades to `durability_warn` on hits | `hud_battle_widgets` |

### Character Role Links

| Character | Gender / Age | Planned Role | Primary Map(s) | Patrol / Spawn Placements | Portrait Lookup | Dialogue / Evidence Links |
|---|---|---|---|---|---|---|
| `char_wugui` | Male / Adult | Player (Nameless Hero) | `map_huanlan_shrine_ink`, `map_tianyue_gate` | Spawn: `[700, 470, 760, 520]` (Huanlan), `[850, 420, 990, 580]` (Tianyue) | `getAssetUrl("char_wugui")` | Holds the weapon durability status on HUD |
| `char_grunt` | Male / Adult | Basic Enemy (Sword-school Grunt) | `map_huanlan_shrine_ink` | Zone: `[220, 200, 420, 800]` | `getAssetUrl("char_grunt")` | Armed version uses `prop_long_saber` |
| `char_elite` | Male / Adult | Elite Enemy (Elite Guard Swordsman) | `map_huanlan_shrine_ink` | Zone: `[220, 200, 420, 800]` | `getAssetUrl("char_elite")` | Armed version carries `prop_heavy_saber` |
| `char_boss_traitor` | Male / Adult | Chapter 1 Boss (Traitor Senior Disciple) | `map_tianyue_gate` | Spawn: `[310, 390, 365, 455]` | `getAssetUrl("char_boss_traitor")` | Duel triggers in northern courtyard third |

### HUD Flow Links

| Phase | HUD Asset | Opens From | Runtime Data Needed | Leads To |
|---|---|---|---|---|
| Title Screen | `hud_start_screen` | Game boot / default state | None | `hud_chapter_select` via "Chapters" click |
| Chapter Selection | `hud_chapter_select` | `hud_start_screen` menu navigation | Chapter Lock State, active chapter ID | `map_tianyue_gate` via Chapter 1 selection |
| Combat Gameplay | `hud_battle_widgets` | Map load | Weapon durability state, parry trigger, target proximity | Battle Scene HUD overlays |

---

## 1. Maps

### Map: `mapHuanlanShrineInk`

- **Asset ID:** `map_huanlan_shrine_ink`
- **Data File:** `./src/data/map_huanlan_shrine_ink.json`
- **Import Handle:** `mapHuanlanShrineInk`
- **Map Type:** `base_map`
- **Plan Link:** Elevated mountain shrine clearing painted as minimal ink-wash.
- **Gameplay Rules / Intent:** Ink-wash remake of the huanlan-shrine arena. Replaces the base map in BattleScene. Open walkable center arena, impassable stone terrace boundary ring, waterfall strip on the right is blocked. Player spawns center-south, enemies spawn in the north half. Map edges are hard bounds.

#### Walkable Boundaries

- Ground Floor: Box `[180, 0, 1000, 1000]`

#### Map Obstacles & Masks

- **Walkable Areas (Obstacles with Depth):**
  - **Stone torii gate:** Box `[517, 219, 638, 328]` | Collider Box: `[588, 233, 630, 254]`, `[588, 295, 630, 317]` | Gameplay relevance: Serves as a major line-of-sight block and tactical cover.
  - **Rectangular stone chest:** Box `[249, 371, 316, 455]` | Collider Box: `[261, 379, 305, 449]` | Gameplay relevance: Altar chest, blocks player or projectiles.
  - **Pine tree:** Box `[304, 550, 489, 679]` | Collider Box: `[402, 592, 476, 632]` | Gameplay relevance: Central tactical movement obstacle.
  - **Square stone pedestal:** Box `[575, 701, 672, 765]` | Collider Box: `[610, 709, 661, 757]` | Gameplay relevance: Interactive loot chest point.
  - **Wooden bench:** Box `[766, 449, 832, 539]` | Collider Box: `[790, 457, 822, 533]` | Gameplay relevance: Soft cover behind player spawn.
  - **Rocky cliff:** Box `[3, 810, 261, 1000]` | Collider Box: `[196, 815, 253, 993]` | Gameplay relevance: Blocked waterfall cliff.
  - **Wooden signpost:** Box `[87, 696, 142, 749]` | Collider Box: `[104, 706, 134, 739]` | Gameplay relevance: Minor prop collision.
- **Boundaries (Absolute Block):**
  - **Terrace wall segment 1:** Box `[93, 0, 197, 71]`
  - **Terrace wall segment 2:** Box `[95, 132, 198, 360]`
  - **Terrace wall segment 3:** Box `[95, 389, 199, 643]`
  - **Terrace wall segment 4:** Box `[102, 669, 199, 824]`
- **Ground Patches (Interactive Footprints):**
  - **Waterfall water flow:** Box `[66, 876, 284, 940]` | Collider Box: `[74, 881, 276, 935]` | Wet footstep sound effects.

#### Placement Targets

| ID | Label | Type | Suggested Content | Box | Grid | Gameplay Intent / Plan Link |
|---|---|---|---|---|---|---|
| `player-spawn-point-huanlan` | Player Spawn Point | `character` | Player Character | `[700, 470, 760, 520]` | `[1 x 1]` | Player starts here looking north toward opponents. |
| `enemy-spawn-zone-north` | Enemy Spawn Zone | `zone` | Elite Enemies / Grunts | `[220, 200, 420, 800]` | `[6 x 2]` | Spawn zone for enemy waves. |
| `stone-terrace-wall-boundary` | Stone Terrace Wall | `zone` | Impassable Stone Wall | `[100, 0, 195, 820]` | `[8 x 1]` | Boundary block along the northern edge. |
| `waterfall-blocked-area` | Waterfall Blocked Area | `zone` | Cliff Wreckage | `[0, 800, 300, 1000]` | `[2 x 3]` | High-right impassable torrent. |
| `broken-torii-gate-prop` | Broken Torii Gate | `single_prop` | Broken Stone Torii Gate | `[525, 222, 630, 325]` | `[1 x 1]` | Obstacle placement overlay reference. |
| `lone-pine-tree-prop` | Lone Pine Tree | `single_prop` | Gnarled Pine Tree | `[310, 555, 480, 675]` | `[1 x 1]` | Center-right cover landmark. |
| `stone-offering-pedestal-prop` | Stone Offering Pedestal | `single_prop` | flat stone chest | `[255, 375, 310, 450]` | `[1 x 1]` | Flat offering platform. |
| `stone-shrine-chest-prop` | Stone Shrine Chest | `single_prop` | Loot Chest | `[580, 705, 665, 760]` | `[1 x 1]` | High value interaction/clue location. |
| `resting-bench-prop` | Resting Bench | `single_prop` | Wooden Bench | `[775, 455, 825, 535]` | `[1 x 1]` | Cozy resting bench near spawn. |

---

### Map: `mapTianyueGate`

- **Asset ID:** `map_tianyue_gate`
- **Data File:** `./src/data/map_tianyue_gate.json`
- **Import Handle:** `mapTianyueGate`
- **Map Type:** `base_map`
- **Plan Link:** Ruined mountain-gate courtyard of a massacred sword school.
- **Gameplay Rules / Intent:** Chapter 1 "Blood Night" arena. Player enters from the southern stairs. The open flagstone courtyard center is the combat arena. The collapsed north gate tower, side practice racks, and lanterns act as boundaries. A boss duel with the traitor senior triggers in the northern third. Dried-cinnabar burn-scars are visual details only (walkable).

#### Walkable Boundaries

- Courtyard Arena Floor: Box `[220, 0, 1000, 1000]`

#### Map Obstacles & Masks

- **Walkable Areas (Obstacles with Depth):**
  - **Stone bench:** Box `[314, 388, 362, 456]` | Collider Box: `[327, 396, 356, 449]` | Gameplay relevance: Center-north cover element.
  - **Left gate ruins:** Box `[6, 121, 272, 490]` | Collider Box: `[183, 131, 265, 490]` | Gameplay relevance: Blocked collapsed Gate Tower.
  - **Right gate ruins:** Box `[13, 490, 277, 798]` | Collider Box: `[169, 504, 252, 793]` | Gameplay relevance: Blocked debris on right gate.
  - **Spiked barricade:** Box `[354, 89, 469, 166]` | Collider Box: `[424, 97, 465, 158]` | Gameplay relevance: Western boundary defense rack.
  - **Collapsed barricade:** Box `[459, 54, 550, 148]` | Collider Box: `[496, 64, 546, 142]` | Gameplay relevance: Additional boundary block on left.
  - **Mid-left barricade:** Box `[533, 35, 657, 122]` | Collider Box: `[606, 45, 648, 114]` | Gameplay relevance: Boundary along mid-left.
  - **Bottom-left barricade:** Box `[695, 25, 850, 112]` | Collider Box: `[784, 37, 850, 109]` | Gameplay relevance: Corner defensive fence.
  - **Upper pagoda lantern:** Box `[335, 837, 467, 902]` | Collider Box: `[417, 860, 460, 898]` | Gameplay relevance: Upper-right boundary structure.
  - **Mid-right stone rubble:** Box `[505, 853, 616, 924]` | Collider Box: `[533, 861, 606, 927]` | Gameplay relevance: Middle-right rubble wall.
  - **Lower pagoda lantern:** Box `[645, 869, 783, 930]` | Collider Box: `[728, 873, 773, 914]` | Gameplay relevance: Lower-right boundary structure.
  - **Bottom-right stone rubble:** Box `[792, 771, 933, 899]` | Collider Box: `[878, 835, 924, 892]`, `[834, 780, 879, 823]` | Gameplay relevance: Absolute bottom-right blocker.
  - **Left entry post:** Box `[835, 343, 967, 437]` | Collider Box: `[910, 352, 949, 379]`, `[869, 394, 908, 422]` | Gameplay relevance: Southern stairs left balustrade post.
  - **Right entry post:** Box `[849, 593, 985, 656]` | Collider Box: `[930, 613, 966, 647]` | Gameplay relevance: Southern stairs right balustrade post.
- **Boundaries (Absolute Block):**
  - **Background mountains:** Box `[0, 0, 398, 1000]`

#### Placement Targets

| ID | Label | Type | Suggested Content | Box | Grid | Gameplay Intent / Plan Link |
|---|---|---|---|---|---|---|
| `player-spawn-point-1` | Player Spawn Point | `character` | Player Character | `[850, 420, 990, 580]` | `[1 x 1]` | Spawn at southern courtyard entrance steps. |
| `boss-spawn-traitor-senior` | Traitor Senior Boss | `character` | `char_boss_traitor_armed` | `[310, 390, 365, 455]` | `[1 x 1]` | Traitor boss position triggers combat scene. |
| `courtyard-combat-arena` | Courtyard Combat Arena | `zone` | Combat Ring | `[300, 180, 850, 820]` | `[10 x 8]` | Main dodging/slashing platform. |
| `left-gate-tower-rubble` | Left Gate Tower Rubble | `zone` | Gate Rubble | `[15, 120, 250, 480]` | `[3 x 2]` | Blocked gateway rubble (North-west). |
| `right-gate-tower-rubble` | Right Gate Tower Rubble | `zone` | Gate Rubble | `[20, 500, 250, 810]` | `[3 x 2]` | Blocked gateway rubble (North-east). |
| `west-practice-racks-barrier` | West Practice Racks Barrier | `zone` | Fence Colliders | `[350, 30, 850, 170]` | `[1 x 4]` | Bounds the western edge. |
| `east-lanterns-barrier` | East Lanterns Barrier | `zone` | Toppled Stone Lanterns | `[330, 750, 920, 930]` | `[1 x 4]` | Bounds the eastern edge. |

---

## 2. Characters & Animations

### `charWugui`

- **Asset ID:** `char_wugui`
- **Data File:** `./src/data/char_wugui_armed.json`
- **Import Handle:** `charWugui`
- **Gender / Age:** Male / Young-Adult
- **Visual Appearance:** The nameless hero Wugui. Lean economical swordsman silhouette in near-pure charcoal ink, tattered plain dark robe with a single loose sash, straw sandals, hair tied in a simple high knot. Grave, restrained posture.
- **Plan Role:** Playable protagonist.
- **Primary Map / Placement:** Spawns on `map_huanlan_shrine_ink` (`[700, 470, 760, 520]`) and `map_tianyue_gate` (`[850, 420, 990, 580]`).
- **Gameplay Rules / Intent:** Used as player character base. Handled as unarmed (empty-brush state) initially; pickups swap player visually to `char_wugui_armed`.
- **Renderer Data:** `charWuguiArmed.spriteSheets`
- **Portrait Lookup:** `getAssetUrl("char_wugui")` — static pose from `common.json`.
- **Animations:**
  - `Breathing Idle`: `char_wugui_armed_default_animation` (8 frames) | Trigger: Idle state armed.
  - `Walk Loop`: `char_wugui_walk` (12 frames) | Trigger: Walking forward while armed.
- **Facing Note:** Mirror-flips sprite columns using engine coordinates depending on horizontal vector direction.
- **Related Systems:** Controlled by PlayerController. Integrates with Durability indicator and item pickups.

---

### `charGrunt`

- **Asset ID:** `char_grunt`
- **Data File:** `./src/data/char_grunt_armed.json`
- **Import Handle:** `charGrunt`
- **Gender / Age:** Male / Adult
- **Visual Appearance:** Stockier silhouette than the hero. Layered dark robe with a heavier padded shoulder wrap and a rope belt, carrying more ink mass, head wrapped in a plain cloth band. Armed with long saber in mid-guard stance.
- **Plan Role:** Basic Enemy Grunt.
- **Primary Map / Placement:** `enemy-spawn-zone-north` on `map_huanlan_shrine_ink`.
- **Gameplay Rules / Intent:** Common combat enemy (using `prop_long_saber`). Patrols and chases player; swings with short telegraph slashes.
- **Renderer Data:** `charGruntArmed.spriteSheets`
- **Portrait Lookup:** `getAssetUrl("char_grunt")` — static pose from `common.json`.
- **Animations:**
  - `Breathing Idle`: `char_grunt_armed_default_animation` (8 frames) | Trigger: Stance waiting loop.
  - `Walk Loop`: `char_grunt_walk` (12 frames) | Trigger: Patrol/chase walk loop.
- **Related Systems:** AI Controller system.

---

### `charElite`

- **Asset ID:** `char_elite`
- **Data File:** `./src/data/char_elite_armed.json`
- **Import Handle:** `charElite`
- **Gender / Age:** Male / Adult
- **Visual Appearance:** Broad, heavy silhouette with massive ink mass. Lamellar-hinted chest wrap, wide shoulder mantle, dried-cinnabar cord accents at the collar. Giant heavy saber held resting on shoulder.
- **Plan Role:** Elite Swordsman Guard.
- **Primary Map / Placement:** Northern spawn zone of `map_huanlan_shrine_ink`.
- **Gameplay Rules / Intent:** Heavy armored defender. Capable of blocking/parrying player strikes. Attacks with high damage telegraph slashes.
- **Renderer Data:** `charEliteArmed.spriteSheets`
- **Portrait Lookup:** `getAssetUrl("char_elite")` — static pose from `common.json`.
- **Animations:**
  - `Breathing Idle`: `char_elite_armed_default_animation` (8 frames) | Trigger: Defending guard idle.
  - `Walk Loop`: `char_elite_walk` (12 frames) | Trigger: Slow, rhythmic approach stride.
- **Related Systems:** AI combat system.

---

### `charBossTraitor`

- **Asset ID:** `char_boss_traitor`
- **Data File:** `./src/data/char_boss_traitor_armed.json`
- **Import Handle:** `charBossTraitor`
- **Gender / Age:** Male / Middle-Aged
- **Visual Appearance:** The traitor senior disciple. Tall, sharp silhouette wearing sword-school robe but flowing outer coat, long unbound hair, torn school sash stained with dried-cinnabar streaks. Contemptuous reverse grip saber ready pose.
- **Plan Role:** Chapter 1 Boss.
- **Primary Map / Placement:** Spawns at `[310, 390, 365, 455]` in `map_tianyue_gate`.
- **Gameplay Rules / Intent:** Mirror-style master duelist. Fast dashes and multi-hit strings. High-stakes duel where combat demands extreme precision.
- **Renderer Data:** `charBossTraitorArmed.spriteSheets`
- **Portrait Lookup:** `getAssetUrl("char_boss_traitor")` — static pose from `common.json`.
- **Animations:**
  - `Breathing Idle`: `char_boss_traitor_armed_default_animation` (8 frames) | Trigger: Contemptuous idle breath.
  - `Walk Loop`: `char_boss_traitor_walk` (12 frames) | Trigger: Controlled stalking walk cycle.
- **Related Systems:** Boss duel controller, custom AI combat pattern.

---

## 3. Props & Clues

### Prop group: `weapons_loot`

- **Data File:** Available inside static asset registry directories.
- **Group Lookup:** `getPropData("weapons_loot")`
- **Gameplay Rules / Intent:** Dropped items or ground spawns representing collectible weapons. Walking within proximity of a weapon triggers the Contextual Pickup Prompt. Pressing the mapped interact key swaps player weapon state.

| Item Name | Label / Intent | Placement / Consumer | Interaction / State Link | Lookup |
|---|---|---|---|---|
| `prop_long_saber` | Long Saber (slow, long reach) | Ground Pickup / Player | Equipped weapon; swap to armed | `getAssetUrl("prop_long_saber")` |
| `prop_short_knife` | Short Knife (fastest, short range) | Ground Pickup / Player | Equipped weapon; fast slashing | `getAssetUrl("prop_short_knife")` |
| `prop_dual_blades` | Twin Blades (rapid combos, low durability) | Ground Pickup / Player | Equipped weapon; double strikes | `getAssetUrl("prop_dual_blades")` |
| `prop_spear` | Long Spear (thrust, unblockable) | Ground Pickup / Player | Equipped weapon; straight thrusts | `getAssetUrl("prop_spear")` |
| `prop_heavy_saber` | Heavy War Saber (cleaver, shield break) | Ground Pickup / Player | Equipped weapon; heavy breaker | `getAssetUrl("prop_heavy_saber")` |

---

## 4. HUD Widgets

### `hud_start_screen`

- **File:** `./src/widgets/HudStartScreen.ts`
- **Factory Export:** `createStartScreenWidget`
- **HUD Image Lookup:** `getAssetUrl("hud_start_screen")`
- **Plan Flow Role:** Main title screen background layout.
- **Opens / Closes:** Loaded immediately on launch. Clicking options transitions to Chapter Select or triggers fast start.
- **Gameplay Rules / Intent:** Full-screen 16:9 title painting with negative space. Prompts calligraphy titles and selection buttons (开始 / 章节 / 设置). Blocks world input during render.
- **Expected Runtime Data:** Selection highlights, language configuration options.
- **Regions / Hotspots:**
  - `menuCanvasScroll`: `container`, bbox `[36, 567, 882, 874]`, handles dynamic title & options overlay text rendering.
  - `embeddedSword`: `icon`, bbox `[632, 693, 935, 796]`, triggers fast start cinematic slash on interaction.
  - `cinnabarSealStamp`: `icon`, bbox `[890, 37, 936, 68]`, displays game credits/studio seal info.
- **Handler Stubs:** `onMenuOptionClick`, `onSwordClick`, `onSealClick`, `onBackgroundClick`
- **Blocks World Input:** Yes.

---

### `hud_chapter_select`

- **File:** `./src/widgets/HudChapterSelect.ts`
- **Factory Export:** `createChapterSelectWidget`
- **HUD Image Lookup:** `getAssetUrl("hud_chapter_select")`
- **Plan Flow Role:** Chapter selection handscroll menu.
- **Opens / Closes:** Opens from Title Screen clicks. Closes when loading selected chapter level.
- **Gameplay Rules / Intent:** Renders a horizontal handscroll divided into six selectable panels. Handles interactive text displays and lock indicators with faded opacity for locked stages.
- **Expected Runtime Data:** Chapter list locks, active levels list.
- **Regions / Hotspots:**
  - `chapter1`: `button`, bbox `[414, 58, 730, 204]`, launches Chapter 1 (血夜).
  - `chapter2`: `button`, bbox `[414, 204, 730, 352]`, launches Chapter 2 (孤城).
  - `chapter3`: `button`, bbox `[414, 352, 730, 501]`, launches Chapter 3 (黑市).
  - `chapter4`: `button`, bbox `[414, 501, 730, 649]`, launches Chapter 4 (北荒).
  - `chapter5`: `button`, bbox `[414, 649, 730, 796]`, launches Chapter 5 (皇城).
  - `chapter6`: `button`, bbox `[414, 796, 730, 942]`, launches Chapter 6 (无归).
- **Handler Stubs:** `onChapterSelect`
- **Blocks World Input:** Yes.

---

### `hud_battle_widgets`

- **File:** `./src/widgets/HudBattleWidgetsPickupChevron.ts`
- **Factory Export:** `createPickupPromptWidget` (specifically for `pickup_chevron`)
- **HUD Image Lookup:** `getAssetUrl("hud_battle_widgets")` (atlas file)
- **Plan Flow Role:** Battle HUD status overlay elements.
- **Opens / Closes:** Persistent during active gameplay segments. Context prompt opens automatically when player is close to ground weapons.
- **Gameplay Rules / Intent:** Features durability meters mapping to standard state updates, unarmed hollow ring symbols, parry bursts, and context-sensitive key bindings for ground pickups.
- **Expected Runtime Data:** Current durability score, weapon proximity boolean.
- **Regions / Hotspots:**
  - `pickupPromptChevronAnchor`: `container`, bbox `[20, 24, 980, 976]`, displays interactive key indicators (e.g. 'E') over ground items.
- **Handler Stubs:** `onPickupActionTriggered`
- **Blocks World Input:** No.

---

## 5. Audio

### `music_battle_ink`

- **Data File:** `./src/data/common.json`
- **Audio Name:** `music_battle_ink`
- **Lookup:** `getAudio("music_battle_ink")`
- **Plan Link:** Combat background theme.
- **Gameplay Rules / Intent:** Instrumental wuxia dueling theme. Sparse guqin strings over driving taiko war-drums (96 BPM in 4/4). Ducks to complete silence during instant-kill parry moments, resuming post-kill sequences. Seamlessly loops.
