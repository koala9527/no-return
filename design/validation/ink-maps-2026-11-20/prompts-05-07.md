# 05—07 章生成提示词与调用来源

使用方式：内置 `image_gen`。所有调用 `transparent_background=false`。图像锚为 `C:/Code/GameProject/no-return/design/validation/ink-maps-2026-11-20/01-blood-night.png`；锚图仅用于水墨风格，不应该固定章节几何。生成后的图像在项目中被重新编码为真实 PNG；原生 1024×1024 分辨率保持不变。

## 05 皇城，第一次生成，弃用

`referenced_image_paths`：首章锚图。

生成源：`C:/Users/lv/.codex/generated_images/01a1f6fd-ecdb-72b2-9faa-9c5dba158325/call_z84gOlglC1YuoGRH9PEEQIgo.png`。

弃用原因：尽管提示要求不复制布局，生成器仍沿用了寺庙、悬崖和路线。

```text
Use case: stylized-concept. Asset type: ONE full chapter map validation image for Chinese wuxia game 《无归》, chapter 05 Imperial City. Image 1 is a STYLE REFERENCE ONLY: use the exact same warm rice paper, restrained burnt ink brushwork, dry-brush details and DIRECT OVERHEAD camera. Do NOT copy its monastery layout. Make a different ancient Chinese imperial administrative palace district with a southern gate courtyard, a western archive courtyard with two large stationary folding-screen footprints, an eastern seal-vault and quiet stone court, and a larger northern final audience court with paired document tables. Three distinct smaller pale combat courtyards and a larger clear final court are connected by a continuous main route, covered corridor footprints and optional returning loop alleys; threshold gaps and exits are obvious. Leave broad empty pale paper to walk through. Architecture and walls form elegant top-view roof plans with expressive sparse Chinese shui-mo hand-painted ink wash, frayed dry-brush edges and flying white. STRICT TRUE ORTHOGRAPHIC 90-degree overhead: roof tops and floor plans, no side faces, no angled camera, no horizon, no isometric view. Whole connected landscape fills the single square canvas, no panel or surrounding map border. VISUAL LOCK: warm rice paper #E7DFCC, burnt ink #1B1712, light gray ink #6E655A, at most tiny dilute old ochre accents. At least half the image remains pale negative space. No red, blue, green or saturated colors. No golden palace, no clean CAD, no vector, no western fantasy painting. No character, person, NPC, human silhouette, text, calligraphy, numbers, pseudo lettering, stamps, labels, grid, UI, compass, title, watermark, inset or collage. No active attacks, no glowing effects; this is static scenery with space for future dynamic characters and screens. Native highest available detail; generate the single chapter 05 map only.
```

## 05 皇城，第二次生成，选用

不传图像锚，避免复制布局；风格使用相同文字规范。

生成源：`C:/Users/lv/.codex/generated_images/01a1f6fd-ecdb-72b2-9faa-9c5dba158325/call_MNHPwdbLmh3EPrsktB5UfGJF.png`。

```text
Use case: stylized-concept. Produce ONE brand-new full-chapter map validation image: Chapter 05 Imperial City of the ancient Chinese wuxia game 《无归》. The map is a wide ordered imperial administrative compound viewed DIRECTLY FROM VERTICALLY ABOVE. Distinctive NEW layout: a palace district extending from a SOUTHWEST gate to a large NORTHEAST final audience court, a central cross-shaped pale stone plaza, a northwestern double archive block divided by stationary folding screens, a southeastern seal-vault courtyard with two document tables, one eastern service alley and a western garden loop reconnecting with the central plaza. Four clear fight courts embedded along the route, with stone corridors and three or four large flat roof-plan shapes. Formal architecture with faded civic gravity, not a mountain monastery. NO cliffs, no mountain edge, no bamboo forest, no stair ascending a cliff, no winding wilderness trails. STRICT ORTHOGRAPHIC 90 DEGREE OVERHEAD TOP VIEW; the roofs and paving are top-plan shapes, NO visible vertical wall faces, NO isometric angle, NO horizon. Whole single connected map edge-to-edge on square canvas. Medium: authentic hand-painted Chinese shui-mo INK WASH on warm rice paper #E7DFCC; sparse burnt black #1B1712 architectural brush outlines, diluted gray #6E655A roof washes, rough dry-brush flying-white texture. More than half of view is pale paper with gently indicated navigable paving and clear open court floors, so dark game characters will remain readable. At most extremely dilute old ochre; otherwise monochrome warm paper + ink. NO saturated colors, no red, no green, no blue, no gold. Same restrained ink vocabulary throughout. No people or NPCs, no symbols resembling people, NO WORDS of any language, no calligraphy, no labels, no numerical markings, no stamps, no signs, no UI, no compass, no grid, no decorative map frame, no collage, no inset. Not a CAD plan or clean vector. Native highest available detail. This must read as an open explorable palace district with connected courtyards, main and side routes, and space for dynamic screens and future bosses.
```

## 06 沉渡，选用

`referenced_image_paths`：首章锚图。

生成源：`C:/Users/lv/.codex/generated_images/01a1f6fd-ecdb-72b2-9faa-9c5dba158325/call_VjpTopmBmtbae51p0aLzvro1.png`。

```text
Use case: stylized-concept. Asset type: ONE full-chapter top-down map validation image, Chapter 06 Sunken Ferry of Chinese wuxia game 《无归》. Input Image 1: STYLE REFERENCE ONLY for the warm rice-paper ink wash medium. REPLACE ALL OF ITS GEOMETRY: remove every monastery roof, courtyard, mountain rock and cliff, replace the entire world with a flooded riverside and river islands. New map composition: a broad pale river meanders from upper-left toward lower-right. A connected chain of flood-safe high banks and low causeways runs from a southwest ferry approach, through a cable-ferry landing with a single small empty wooden boat seen vertically from above, a western broken-stela sluice court, a central reed-net raft station, and a large northeast tide-gauge stone-altar court with a dry safe-ring bypass. Several curved side footpaths through sparse reeds rejoin the main high-bank route. Three smaller clear landing/combat spaces plus one larger final stone court; all routes visibly join, no detached inaccessible islands. Calm STATIC water indicated with a few diluted ink ripple contours; NO green or blue water, NO foaming active attack or movable gate effects. Medium and palette must match the style reference: warm rice paper #E7DFCC, sparse burnt-black #1B1712 brush outlines, feathery gray #6E655A wash, frayed dry-brush flying white, very sparse dilute ochre. At least half the view pale negative space. STRICT 90 degree direct overhead orthographic roof/floor/boat plan; no side faces, no perspective or isometric view, no horizon. Full connected landscape on a single square canvas. No bright colors, no red green blue, no digital fantasy painting, no clean CAD, no vector. No people, NPCs, human silhouettes, writing, labels, letters, numerical markings, pseudo text, stamps, calligraphy, UI, grids, borders, inset maps or collage. Highest available native detail. Keep the new map clearly different from the reference and let dark future characters read cleanly against pale traversable banks.
```

## 07 纸城，第一次生成，弃用

`referenced_image_paths`：首章锚图。

生成源：`C:/Users/lv/.codex/generated_images/01a1f6fd-ecdb-72b2-9faa-9c5dba158325/call_3c3l0YE0ZomdTbrJEwDTu7uv.png`。

弃用原因：保留了首章中央寺庙及南侧门庭，章节辨识不足。

```text
Use case: stylized-concept. Asset type: ONE single full-chapter explorable top-down map validation image for chapter 07 Paper City of Chinese wuxia game 《无归》. Input Image 1 is a STYLE REFERENCE ONLY: match its warm rice-paper ground, sparse burnt-black linework, gray ink wash and vertical overhead view. REPLACE THE ENTIRE GEOMETRY AND SUBJECT. NO mountains, cliffs, bamboo, monastery, temple or wilderness. Create a dense but navigable ordinary ancient Chinese paper-makers and identity-registry residential district: an irregular RECTILINEAR STREET NETWORK with a main S-shaped alley from the lower-left district entry to the upper-right large final registry court, multiple small roofs arranged around four different open courts. Southwest roll-call colonnade court with a single bare wooden peg post; northwest paper-making workshop court with shallow rectangular pulp vats and flat drying racks; southeast hanging-blank-paper rack courtyard with open side passage; northeast final ledger-verification court with two facing small desks and a larger public floor area. White paper sheets on thin frames must be COMPLETELY BLANK, no squiggles. Optional narrow loop alleys rejoin the main route, one shared courtyard for exploration, open gaps through walls and roofs that clearly show walkable thresholds. Three smaller combat clearings and one larger final court remain uncluttered, spacious and pale. No isolated inaccessible building islands. All shapes viewed TRUE 90-degree ORTHOGRAPHIC DIRECT OVERHEAD, roof/floor plans only, no vertical side faces, no camera tilt, no horizon, no isometric projection. Single square complete map, no outer decorative frame. Hand-painted Chinese shui-mo dry-brush ink wash with feathered gray washes and expressive imperfect architectural brush gestures, not CAD or vector. Palette warm rice paper #E7DFCC, burnt ink #1B1712, dilute gray #6E655A, only very sparse dilute old ochre; at least half the view remains pale paper traversable space. NO red green blue saturated colors. No people, NPCs, human silhouettes, written words, characters, letters, numbers, calligraphy, pseudo writing, stamps, seals, UI, grid, compass, map labels, title, watermark, collage or inset. Static empty environment for later dynamic characters, movable paper walls and bosses; no active hazards or action effects. Native highest available detail. A completely new urban layout matching the same subdued ink-game art direction.
```

## 07 纸城，第二次生成，已存档但未通过

不传图像锚。

生成源：`C:/Users/lv/.codex/generated_images/01a1f6fd-ecdb-72b2-9faa-9c5dba158325/call_MPGI2xqaxNno0I54cAJ7feDl.png`。

```text
Use case: stylized-concept. Produce ONE completely new full-chapter top-down map validation image for Chapter 07 Paper City of the Chinese wuxia game 《无归》. New original composition: a mundane ancient Chinese PAPERMAKING AND PUBLIC REGISTRY neighborhood, irregular city block with ten small simple roof plans arranged around FOUR OFFSET COURTS along an S-shaped alley. The main entry is at LEFT CENTER, the main exit at RIGHT TOP. The lower-left court is a roll-call colonnade with bare peg posts, the upper-left court holds shallow paper pulp vats and flat drying racks, the lower-right courtyard holds big BLANK WHITE SHEETS stretched on thin wooden drying frames, and the upper-right final public court has two facing ledger desks with completely BLANK pages. Smaller meandering side alleys and one rectangular service garden connect the four spaces into loops. A slightly wider central junction separates the courts, no grand central temple. Clear doorway gaps, continuous routes, three smaller combat spaces and one larger final court; leave pale walkable streets and floors uncluttered. NO central monastery or temple, NO cliffs, NO mountains, NO bamboo, NO monumental symmetric palace plan. STRICT TRUE ORTHOGRAPHIC 90-DEGREE VERTICAL OVERHEAD: only top-plan roofs and street paving, no vertical side faces, no isometric or angled camera, no horizon. Full single connected landscape across one square canvas with no outside border. Authentic sparse Chinese shui-mo brush drawing: warm rice paper #E7DFCC, burnt ink #1B1712, delicate gray ink washes #6E655A, imperfect dry-brush strokes and flying-white speckle. At least half the scene is pale negative space for future dark characters; shade the roof plans with gray wash, not heavy solid black areas. At most tiny dilute old ochre, otherwise warm paper and ink only. NO saturated color, no red, green, blue or gold. No characters, NPCs or human silhouettes. No writing, lettering, numeric marks, calligraphy, pseudo text, stamps, labels, grid, compass, UI, watermark, inset or collage. Every sheet and sign is completely blank. Static scenery only; paper walls can be added dynamically later, do not draw moving hazards. Native highest available detail. This is an empty playable urban map validation, not a decorative fantasy illustration or clean vector/CAD plan.
```

## 07 纸城，去箭头修正，HTTP 429 未生成

`referenced_image_paths`：`C:/Users/lv/.codex/generated_images/01a1f6fd-ecdb-72b2-9faa-9c5dba158325/call_MPGI2xqaxNno0I54cAJ7feDl.png`。

```text
Use case: precise-object-edit. Edit target: Image 1, the overhead warm-paper Chinese ink urban map. Make exactly this correction and preserve all other pixels/layout/art style/camera/palette as closely as possible: REMOVE the two thick solid-black directional arrow annotations (one at the center-left outside the entrance pointing right, one at the top near the right courtyard pointing down). Replace only the arrows with the same unmarked warm rice-paper texture. Also make the narrow central garden bed blank light gray wash with sparse tiny reed strokes so none of its irregular marks resemble text. Keep every building roof, open court, vat, blank paper rack, desk, path, doorway, paper texture and ink wash unchanged. No replacement arrows, no marker symbols, no writing, no text or UI anywhere. Output the full unchanged-size square map with the annotations removed.
```

字面结果：`image generation failed: http 429 Too Many Requests`，返回消息中有 `You have exhausted your capacity on this model. Your quota will reset after 4h43m17s.`。没有输出图像。
