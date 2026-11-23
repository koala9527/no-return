# 十章地图统一生成约束

这一批是**地图生成验证**。2026-11-19 批次未满足统一水墨风格，不作为正式视觉标准；新批次由内置 ImageGen 分章重新生成，不对旧彩图做去色滤镜冒充重制。

共同视觉依据为[美术圣经](../../art/art-bible.md)。第一张《血夜》作为其他九张的**风格输入**，不复制其建筑布局。每章的完整请求、内置工具结果路径和审图记录随该章归档。

```text
Use case: stylized-concept.
Asset type: full-chapter playable map generation VALIDATION for 《无归》.
One independent map per chapter, not a collage or reference illustration.
Style reference: 01-blood-night.png, style only; preserve paper/brush/camera,
but give each chapter a distinct narrative layout and environmental identity.
Warm rice paper #E7DFCC, burnt ink #1B1712, light ink #6E655A,
very sparse diluted old ochre; dry-brush flying white and soft ink wash.
Substantial pale navigable negative space; black character silhouettes
and attack tells must remain legible at the eventual gameplay camera scale.
TRUE DIRECT OVERHEAD 90-degree ORTHOGRAPHIC camera, no horizon,
no isometric or tilted side faces; Chinese roofs read as roof plans.
Continuous main route, returning exploration branches, story buildings,
three minor encounter spaces, one major encounter space, entrance and exit.
Empty environment: no characters, NPCs, text, lettering, numbers, seals,
calligraphy, labels, compass, grid, watermark, UI, outer frame or panels.
No saturated red/green/blue fields, no cinematic lighting, no colored
Western fantasy battlemap, no photorealism, no CAD/vector substitute.
Keep dynamic gates, moving hazards and actors as runtime objects;
static mother image only supplies static environmental surfaces.
```

工具原生输出像素数、编码和 SHA-256 均如实记录。由 Sharp 重新编码成真正 PNG 只是文件格式规范化；不代表高清放大。地图验证还需证明统一风格、章节区分、连通空间、切片可重建、遮罩配准与运行场景可读；前三项图像审核不能代替后几项技术或游戏实测。
