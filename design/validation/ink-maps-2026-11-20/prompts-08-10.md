# 第 08–10 章内置生图请求记录

工具：内置 `image_gen`。所有请求均指定 `transparent_background: false`。方形原生输出为 1024×1024；未使用插值放大。

## 08《赤盐》首次生成

风格输入：`C:\Code\GameProject\no-return\design\validation\ink-maps-2026-11-20\01-blood-night.png`。

输出原件：`C:\Users\lv\.codex\generated_images\01a1f6fe-5cf6-76f1-a398-07c4b407df30\call_5wckYTFEISJEIST64ESEIBD2.png`。原件带英文标注，已判定需要修正。

```text
Use case: stylized-concept. Asset type: full-chapter playable-map generation VALIDATION image for Chinese wuxia game 《无归》, Chapter 08 Red Salt, an old salt-mining and grain-accounting industrial site. Generate ONE distinct new complete square map at highest available native resolution. Input image 1 is a STYLE ONLY reference: match its warm textured rice paper #E7DFCC, restrained burnt-black #1B1712 linework, diluted gray #6E655A ink wash, dry brush, flying-white negative strokes, delicate sepia age. Do NOT copy its monastery layout or any buildings. Same sparse hand-painted Chinese shui-mo ink and paper throughout; very little pale ochre, absolutely no red expanses, no green or blue colors. At least half the area should remain pale, traversable paper negative space so future dark character silhouettes are readable. View locked to TRUE ORTHOGRAPHIC 90-degree direct overhead, roof plans only, never isometric, no cliff side walls or horizon. Salt plain terrain: a southern arrival gate and wooden-stake marsh loop, western shallow crystal channels surrounded by dry stable walkways, a center-north round hoist pit with clearly legible three landing alcoves and a safety ladder path, an eastern grain-weight warehouse and weighing beam yard with a larger clear duel space, northern grain transport exit. Draw three smaller separate empty combat clearings near stakes/channels/hoist and one larger warehouse arena, all connected by a broad sinuous pale main path with optional exploration loops that rejoin. Chalky salt crust drawn with light sparse broken ink and muted paper, minor weathered roof sheds, grain stacks, old weight blocks. Distinct land use and an expansive connected landscape, no isolated disconnected platforms. Machinery should be static and no moving-state effects. Image occupies full canvas edge to edge, no scroll border or surrounding frame. NO people, NPCs, monsters or animal figures; NO lettering, calligraphy, pseudo-writing, stamps, signs, numbers, logo or watermark; NO grid, UI, labels, title, compass, inset or multiple panels. This is a unified ink-wash playable-map validation, not a colorful tabletop battlemap and not a decorative landscape picture.
```

## 08《赤盐》清除标注

编辑输入为上一节原件。

输出原件：`C:\Users\lv\.codex\generated_images\01a1f6fe-5cf6-76f1-a398-07c4b407df30\call_bKgdcnLiFUuWef25K81ILumG.png`。

项目文件：`08-red-salt.png`，仅转换为真实 PNG 编码。

```text
Use case: precise-object-edit. This is the Chapter 08 saltworks map edit target. Remove ALL English text labels completely and restore the underlying blank rice paper perfectly, including 'grain transport path', 'grain-weight warehouse', 'Hoist pit', and 'weighing beam yard'. No replacement writing, no marks, no text anywhere. Preserve absolutely all non-text map geometry, objects, placement, paths, ink brushwork and warm rice-paper colors. Keep exact square composition and same resolution. Deliver the clean environment artwork only, with zero lettering, zero labels, zero numbers or pseudo-writing. Do not label any feature or add new objects.
```

## 09《裂关》首次生成（未通过）

风格输入为首章锚图。

输出原件：`C:\Users\lv\.codex\generated_images\01a1f6fe-5cf6-76f1-a398-07c4b407df30\call_IkUwURKK3HtaXD0OYnG3ojl1.png`。

项目文件：`09-split-pass.png`；此文件是**未通过的失败样本**，不是最终地图。

```text
Create ONE new square full environment map, highest available native resolution, Chinese wuxia game chapter 09 mountain relay pass. Input image 1 is only a paper-and-ink STYLE SAMPLE, not a layout to reproduce. Match its warm pale rice paper #E7DFCC, fine burnt-black #1B1712 brush lines and restrained gray ink wash #6E655A, dry-brush flying-white texture, almost no other color. This is hand-painted shui-mo game environment artwork. Never draw any text, labels, names, numbers, diagrams, Chinese calligraphy or stamps: all surfaces are blank, no annotation anywhere. Camera vertically downward at exactly 90 degrees, true orthographic roof-plan view, NO isometric or perspective, NO horizon or visible cliff side faces. Chapter identity: a mountain relay-road network with three distinct branching messenger routes on a broad stable stone spine, wooden footbridges connecting adjacent top-down cliff rims, a relay lantern/tone-frame shelter, a saddle-changing roof shed, three small route handoff pavilions, and one large clear junction courtyard near a northern stone pass gate. A safe continuous pale-paper path from the south connects all three empty smaller encounter spaces, then the large northern duel clearing, with optional looped return paths and obvious threshold connections. Cliffs appear only as sparse overhead rim contour brush marks with unpainted paper drop below, not 3D cliff walls. Show stable stone alternate paths alongside fragile timber bridge sections so route options read. At least half the image remains pale open navigable paper, no large solid dark rock regions. Static environment with no characters, horses, animals, crowds, weapons-in-action or motion effects. Use sparse distinct terrain and structures rather than copying the monastery in the sample. Full canvas edge-to-edge map with no frame or decorative border. NO title, NO legend, NO writing whatsoever, NO arrows, NO grid, NO symbols functioning as UI, NO image panels, NO watermark. Near-monochrome water-ink on cream paper only; no red lantern glow or blue mist.
```

## 09《裂关》重新生成请求（429，无产物）

此请求未传输入图，以避免模型继续沿用首章布局。

```text
Use case: stylized-concept. Make one square CHINESE INK WASH OVERHEAD GAME MAP of a mountain courier pass for wuxia game 《无归》 chapter 09. Native highest resolution. Completely NEW asymmetric layout: a central Y-shaped broad pale stone spine starts at bottom center and splits toward top left, top right and far center; the top center arm ends in a LARGE OVAL uncovered stone duel court and a very small gate roof. Three smaller uncovered circular encounter clearings sit on the three arms, with small rectangular relay sheds alongside them. Thin timber footbridges and a SECOND RETURN LOOP connect the branching roads over sparse overhead fissures; show saddle-changing yard, signal-frame platform and handoff pavilions as top view shapes. DO NOT make a monastery, palace, temple compound or a large square walled enclosure. Terrain itself must dominate, buildings small, no dominant palace roof. Orthographic 90 degree VERTICAL TOP DOWN, like looking down on roof plan; no horizon, no wall side surfaces, no tilted perspective. Cliff edges only appear as thin flat overlapping ink contours seen from above, no vertical cliff faces. Warm unprinted rice paper #E7DFCC with subtle fibers, pure Chinese shui-mo brushwork, sparse burnt-black #1B1712, very light gray #6E655A diluted wash; pen-and-brush dry black outlines with fuzzy ink edges and white gaps. At least 60 percent pale paper negative space. Nearly monochrome; NO red, blue, green, bright colors or golden highlights. Continuous navigable paths, exploration loops, clear entry/exit, all empty spaces ready for future black character silhouettes. NO people, NPC, horses, animals, creatures or human silhouettes. ABSOLUTELY ZERO TEXT ANYWHERE: no labels, letters, numbers, writing, pseudo-writing, title, calligraphy, stamp, legend or watermark. No arrows, grid, UI, frames, scroll borders, panels or inset. Full image is one connected expansive map environment edge to edge, drawn with restrained expressive Chinese brush ink, not a clean CAD diagram or colorful digital fantasy painting.
```

## 10《无归》首次生成请求（429，无产物）

未传输入图，使用同一纸色和墨色文字约束生成独立空间。

```text
Use case: stylized-concept. Generate ONE new square detailed map for 《无归》 chapter 10 final public hearing at Tianyue's ruined alliance terrace. Exact 90-degree orthographic overhead roof-plan camera, no isometric angle or wall side surfaces. Warm ivory rice paper #E7DFCC and sparse expressive Chinese shui-mo burnt-black ink #1B1712 with light gray #6E655A wash only; pale weathered ochre almost imperceptible, no red or other color. At least 60% pale paper negative space. NEW distinct layout: a broad uncovered elongated terraced hearing plaza runs horizontally through the middle; three small roofed public entry pavilions on southern arms lead to separated outer witness benches, a naming dais, and a document-verification table courtyard; a large circular open final-duel area with a small single stone seal table at the north end. Keep seats empty, all papers blank, tables unmarked. A narrow mountain-road exit leaves toward upper left; two optional side return paths along stone walls connect all entry and witness zones. Sparse dead trees, broken old gate remains, low weathered boundary walls, paving hinted by broken brush strokes. No large dominant temple roof or monastery layout: mostly open civic hearing space with small architectural islands. Continuous clear main paths, obvious door openings, three smaller encounter courtyards and one larger final arena. All objects static. Zero people, NPC, humans, animals or figures. ABSOLUTELY NO TEXT, lettering, labels, numbers, calligraphy, stamps, pseudo-writing, legend, title, watermark, grid, UI, border, compass or inset. Full-canvas single coherent map environment, no collage or framing, no 3D perspective and no saturated digital-painting colors. This is a clean ink-wash GAME MAP VALIDATION image with future dark character readability.
```
