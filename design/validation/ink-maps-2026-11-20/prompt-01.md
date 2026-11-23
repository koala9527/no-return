# 01《血夜》内置 ImageGen 请求与审图

生成结果：`C:/Users/lv/.codex/generated_images/01a1aa99-eeca-7ea3-83ab-9ea8e1c059b8/call_rsSGMlLfYi9J1OJU3g8e3g1s.png`。

项目资产：[01-blood-night.png](01-blood-night.png)。原生输出为 1024×1024 JPEG；项目版本以 Sharp 无缩放转码为真实 PNG，保持像素尺寸不变。内置工具模式，无 CLI/API 替代路径。

## 完整请求

```text
Use case: stylized-concept. Asset type: full-chapter top-down playable map validation image for the Chinese wuxia game 《无归》, Chapter 01 Blood Night at Tianyue mountain monastery. Generate ONE SINGLE map image, square, highest available native resolution. This is a serious map-generation validation, not an illustration on a scroll. VISUAL LOCK for all ten chapters: warm rice paper #E7DFCC everywhere, Chinese shui-mo dry-brush ink wash, feathered edges, flying-white negative strokes, restrained burnt-black #1B1712 and thin gray #6E655A; very sparse diluted old ochre only; NO saturated color, no red, no green, no blue. At least half the view remains pale navigable paper negative space. Hand-painted expressive sparse ink, NOT clean vector or CAD, NOT Western fantasy digital painting. TRUE ORTHOGRAPHIC DIRECT OVERHEAD looking vertically down 90 degrees, NO horizon, NO isometric or angled walls, no vertical side faces. Roof plans and stone paths read from above. The whole map is ONE connected landscape occupying the full canvas edge-to-edge, NO outside frame or panel. Story layout: southern stone stair entrance into an open mountain gate court, a small medicinal herb shed and drainage side path for evacuating injured people (do NOT draw the people), western charred scripture archive and tucked side room, eastern wooden bell-tower footprint and safe ladder path, north central main temple courtyard for a duel and rear mountain exit. Three distinct smaller clear combat spaces linked by a continuous meandering pale path, a larger northern duel court, several optional small roofed courtyards and loop paths rejoining the main route; lightweight rocks, sparse bamboo and burnt timber create navigable exploration rather than a narrow corridor. Architecture is modest ancient Chinese monastery roofs reduced to sparse brush gestures. Keep foreground objects separated and thresholds obvious for later collision/occlusion masks. Empty environment, no characters, no NPCs, no silhouettes, no text whatsoever, no labels, no letters, no numerical symbols, no calligraphy, no stamps, no watermark, no grid, no UI, no title, no inset, no compass. Desired output is a detailed consistent Chinese INK-WASH GAME MAP on warm paper, ready for visual validation; do not add visual effects or attack telegraphs.
```

## Agent 逐图审读

- 观察到暖宣纸、近单色墨线、低饱和墨洗与大量可读空地，纸色和笔触可作为其余九章的共同生成锚点。
- 观察到南端阶梯与山门院、西侧档房、东侧塔楼、北侧正殿大院和后山小径。主支路存在视觉回流，图中未见文字、人物、UI 和大片红色。
- 图像主要按屋顶平面呈现，未采用旧《裂关》的斜视悬崖镜头。建筑偏工整线描，后续仍需在游戏镜头下验证与角色枯笔动作是否协调，不能把单张审图称为全套风格已最终批准。
- 章内四处交手空间、出生点、疏散路线和候选屋檐遮挡已另写入 [chapter-one-layout.json](chapter-one-layout.json)。这是生成图上的结构标注，未覆盖运行游戏的地图配置。
- 本轮暂以原生分辨率验证切片。AI 高清细节补绘、逐像素遮罩边缘、正式碰撞与角色穿行验收继续保留为未过门槛。
