# 《无归》十章统一水墨地图生成验证

这是地图生成系统的**实际验证**，不是将出图降格为“仅供参考”。本轮按[十关重构计划](../../../tasks/campaign-refactor/plan.md)和[美术圣经](../../art/art-bible.md)，由三个图像智能体与主智能体逐章重新生成。旧批次保留为[未通过的首轮记录](../../reference/map-previews-2026-11-19/README.md)。

## 最新状态（2026-11-23 停工核对）

目前已有十章候选图片，不再是前一轮记录的“九张且缺第十章”；文件、哈希、逐章复核、审批状态见[候选审阅清单](../../../tasks/campaign-refactor/evidence/2026-11-21/map-candidate-review-2026-11-21.json)和[当前索引十图总览](overview-candidates-2026-11-21-current.png)。《孤城》v7、《黑市》v3、《纸城》v3、《裂关》v6 均未获用户／生产批准，《裂关》v5 另保留；《皇城》v2 是未入选的负向试验。**十张候选待审不代表 M01 通过。** 用户／美术审阅与各章玩法路线验证均待办。自动 goal 已按用户要求停止（paused），跨 PC 说明见[交接记录](../../../tasks/campaign-refactor/handoff-2026-11-23.md)。

《血夜》另有一次真正运行的 Real-ESRGAN_x4plus CPU 高清化试验：1024×1024 输入生成 4096×4096 候选，随后输出 16 张 1024×1024 彩图和 16 张同尺寸遮罩，现有导出工具可对其无损重组并校验 0/255 二值像素。细节、源图／模型许可和用户审阅仍待确认；试验记录未留存推理子进程退出码。该批遮罩从 1024 临时候选以最近邻方法放大，**不是像素级生产遮罩**；候选母图、切片及遮罩均不得算作 M03 验收资产。机器记录在 `candidates-2026-11-21/high-resolution-trial-report.json`，独立碰撞／出生草案在 `candidates-2026-11-21/chapter-one-independent-collision-spawn-candidate.json`；其 8192×8192 坐标范围仍是候选，尚未在 4K 图上运行。

前景像素提取、深度比较与像素／世界坐标注册已有纯逻辑实现；另有 DEV `?campaignTileLab=1` Phaser 候选场景及单屋檐真实输入往返 6/6 证据。该场景没有生产碰撞注册或正式出生锚；角色墨色 tint 也不是人物水墨资产交付。候选最近邻遮罩有 1,228 个未归属边缘像素，仅在实验的内存派生遮罩中剔除，没有修复源遮罩。独立空间审计发现灰盒与新图布局不能直接等同，旧标注的路线也有与可见门洞不符之处；见 `tasks/campaign-refactor/evidence/2026-11-21/spatial-audit/observations.json`。不能声明实图碰撞、出生、完整前后穿行、首章路线或 M04 已验收；恢复后仍须批准母图、重做结构数据和正式运行复测。

此前关于 HTTP 429、九张图及原生 1024 像素试切的描述均是 **2026-11-20 当时快照**，不再代表今天的文件计数或生图服务状态；历史逐字结果仍保留于下文来源记录，未启动自动重试。

![十章地图生成验证及逐章状态](overview-10-chapters.png)

## 逐章结论（2026-11-20 快照；最新修订见候选审阅清单）

| 章节 | 实际文件 | 图像验证状态 | 尚需处理 |
| --- | --- | --- | --- |
| 01 血夜 | [01-blood-night.png](01-blood-night.png) | 图像初审通过 | 角色墨阶、真实路线、正式碰撞、遮挡像素及高清细节。 |
| 02 孤城 | [02-lone-city.png](02-lone-city.png) | 镜头待复核 | 部分棚顶支柱和侧边不够严格顶视。 |
| 03 黑市 | [03-black-market.png](03-black-market.png) | 镜头待复核 | 秤臂／布帘有侧面图示感，黑角色在浓墨巷道的对比度待测。 |
| 04 北荒 | [04-northern-wastes.png](04-northern-wastes.png) | 镜头未通过 | 旗、帐篷和车需改为顶面表现；修正请求返回 429。 |
| 05 皇城 | [05-imperial-city.png](05-imperial-city.png) | 图像初审通过 | 规整瓦线与角色枯笔一致性、动态屏风和封步格阵待测。 |
| 06 沉渡 | [06-sunken-ferry.png](06-sunken-ferry.png) | 图像初审通过 | 潮位和舟／网架分离，桥面与高岸碰撞及可达性待测。 |
| 07 纸城 | [07-paper-city.png](07-paper-city.png) | 标注未通过 | 图中两枚方向箭头需去除；内置编辑返回 429。 |
| 08 赤盐 | [08-red-salt.png](08-red-salt.png) | 图像初审通过 | 升斗与井架的动态拆分、关卡数据和实测待做。 |
| 09 裂关 | [09-split-pass.png](09-split-pass.png) | 布局未通过 | 仍复制首章院落且露侧壁；独立 Y 形三路驿站重制返回 429。 |
| 10 无归 | 无产物 | 尚未生成 | 独立听证广场请求返回 429，保留提示词待继续执行。 |

“图像初审通过”只说明 Agent 对当前画面的纸墨、无标注、主要镜头和章节空间初审结果，不代表用户已批准、运行游戏已验证或生产门槛全部满足。逐项机器可读状态见 [validation-results.json](validation-results.json)，尺寸、格式、哈希和诊断色度统计见 [inventory.json](inventory.json)。

## 统一生成和逐章审图证据

- [统一水墨生成约束](shared-style-prompt.md)及[首章确切请求](prompt-01.md)。
- [02–04 完整请求与来源](prompts-02-04.md)／[逐图审读](review-02-04.md)。
- [05–07 完整请求与来源](prompts-05-07.md)／[逐图审读](review-05-07.md)。
- [08–10 完整请求与失败调用](prompts-08-10.md)／[逐图审读和 429 字面返回](review-08-10.md)。

2026-11-20 的各章独立生成或由内置工具定向编辑，不对旧彩图滤镜去色；Sharp 仅将原生生成结果转码成真正 PNG、制作总览及执行确定性切片。该历史批次为原生 **1024 × 1024**；后来新增的《血夜》4096² CPU 高清候选见上方状态，不把它混入原生批次或当作批准母图。风格图锚曾导致一些输出照搬首章布局；相应章节转为共用文字风格约束、独立描述布局，并保留迭代记录。

## 《血夜》技术验证

![首章空间与候选遮挡标注](chapter-one-layout-check.png)

[空间标注](chapter-one-layout.json)以源图左上角为原点，记录四处故事地点、候选出生点、主支路和八组保守屋顶多边形。验证暂用 8192×8192 世界范围，比例为每源像素 8 世界单位；这个暂定尺寸不替换现版 21600×4400 地图，也没有证明五分钟节奏或路线碰撞已正确。

二值候选遮罩由结构标注确定性栅格化生成：白色是可提取到前景的像素，黑色留在基础地图。它只验证文件管线，不是完整精修遮罩；通行碰撞、出生合法性和动态机关状态继续独立定义。正式渲染必须按遮挡组深度锚和角色脚底 Y 排序。

已实际导出 [32 张原生切片与清单](chapter-one-native-tiles/manifest.json)：16 张 `colour/*.png` 和 16 张 `mask/*.png`，每张 256×256。工具校验了无漏片、黑白值、文件格式、世界坐标与逐像素无损重建；这个结果证明原生图裁切和配对校验可运行，不代表真实高清化或游戏内遮挡已通过。

```powershell
# 在仓库根目录运行；生成标注遮罩／总览／图像清单，不改原生地图画面。
node design/validation/ink-maps-2026-11-20/build-validation.mjs all

# 导出目录须尚不存在；重新验证已有产物直接运行 verify。
node tools/map-pipeline.mjs export --map design/validation/ink-maps-2026-11-20/01-blood-night.png --mask design/validation/ink-maps-2026-11-20/chapter-one-occlusion-candidate.png --config design/validation/ink-maps-2026-11-20/chapter-one-export.json --out design/validation/ink-maps-2026-11-20/chapter-one-native-tiles
node tools/map-pipeline.mjs verify --dir design/validation/ink-maps-2026-11-20/chapter-one-native-tiles
node --test tests/tools/map-pipeline.test.mjs
```

恢复后的顺序：审阅已有十章候选并处理失败／待复核项 → 用户审阅统一风格及空间 → 确定真实高清细化方案与许可 → 精修像素级遮罩及独立碰撞／出生 → 正式场景验证遮挡与主支路 → 通过 M 地图门槛后继续 B01。当前不自动执行；历史图像服务失败不影响复用已完成的测试、数据契约和导出工具。
