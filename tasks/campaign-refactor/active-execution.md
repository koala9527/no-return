# 《无归》十关重构 · 当前实施记录

## 2026-12-23 阶段包 3 完成：40 Boss 外观区分与铭牌、十章音频主题与合成音效、40 卡两页图鉴、手机横屏适配与发布说明

- **40 位 Boss 外观辨识与角色缩放（[campaign-boss-visuals.ts](../../src/config/campaign-boss-visuals.ts)、[fighter-avatar.ts](../../src/gameplay/animation/fighter-avatar.ts)）**：
  - `FighterAvatar` 新增向后兼容可选参数 `{ tint, scale }`；全部 **40 位 Boss** 配置独特克制水墨色调与称号（30 位小 Boss `scale 1.0`、9 位章节大 Boss `scale 1.22` + 压阵脚环、终战裴照川 `scale 1.3` + 双环），战斗中实时渲染头顶称号铭牌。
- **十章音频主题与战斗/机关/第三声钟响音效（[audio-config.ts](../../src/config/audio-config.ts)、[battle-audio.ts](../../src/scenes/components/battle-audio.ts)）**：
  - 保留既有 `battleMusic` 与基础 4 音效，新增 6 种 WebAudio 合成短音（`switch_toggle`、`secret_found`、`gate_open`、`phase_shift`、`third_bell`、`player_death`）与 10 章独立音色参数 `CHAPTER_AUDIO_THEMES`。
  - [campaign-story-scene.ts](../../src/scenes/campaign-story-scene.ts) 接入 `BattleAudio`、弹窗/死亡自动压低背景乐、顶栏 `声音(V)` / `KeyV` 静音切换。
- **40 张 V2 心诀两页总览图鉴（[chapter-menus.ts](../../src/scenes/components/chapter-menus.ts)、[title-scene.ts](../../src/scenes/title-scene.ts)）**：
  - 新增 `showCampaignCodex` 4×5 宣纸网格，按 1–5 章 / 6–10 章分两页展示全部 40 张固定 Boss 心诀及 `已录 / 待得` 状态，支持 `←`/`→` 翻页及跳转「九诀与套装一览」。
- **文档与运行手册**：新增 [PLAYTEST-AND-RELEASE.md](../../docs/PLAYTEST-AND-RELEASE.md)（一键本地启动、完整键鼠/触屏对照、4× 瓦片复现步骤与诚实边界）。
- **验证结果（2026-12-23）**：
  - `tsc --noEmit`：exit 0；`vite build`：**109 modules，exit 0**，`dist/art/maps/` 实测包含全部 **320 张** PNG 瓦片。
  - `jest --runInBand`：**59/59 套、534/534 项 PASS**（含新增 [campaign_stage3_test.ts](../../tests/unit/level/campaign_stage3_test.ts) 全 10 章 40 Boss 零卡/组合双构筑模拟通关，40/40 图鉴入库且 V1 原封不动）。
  - 工具测试：`map-pipeline` + `record-human-map-approval` **30/30 PASS**。
  - 全部 **6 套**隔离无头浏览器实测（**40/40 PASS、0 浏览器诊断**）：`verify-production-menu.mjs` **4/4**、[verify-ten-chapter-e2e.mjs](../../tools/verify-ten-chapter-e2e.mjs) **5/5**（含 40 卡图鉴翻页、`KeyV` 静音切换、`luo-hui`/`pan-shou-cheng` 外观铭牌及 `844×390` 手机横屏）、首章 **13/13**、D01/D02 **4/4**、E01–E03 **6/6**、F01–G04 **8/8**。
  - 截图已实看：[01-codex-40.png](evidence/2026-12-23/stage3-e2e/01-codex-40.png)、[02-boss-visual-blood-night.png](evidence/2026-12-23/stage3-e2e/02-boss-visual-blood-night.png)、[03-no-return-hd-ink.png](evidence/2026-12-23/stage3-e2e/03-no-return-hd-ink.png)、[04-mobile-landscape.png](evidence/2026-12-23/stage3-e2e/04-mobile-landscape.png)。
- **Goal 收口**：全部可自动化工程目标（阶段包 1 + 2 + 3）均已闭环并通过回归，现可由负责人 `lzorz` 直接按 [PLAYTEST-AND-RELEASE.md](../../docs/PLAYTEST-AND-RELEASE.md) 启动本地成品包实玩体验。

## 2026-12-23 阶段包 1–2 完成：M01 人类审批落盘、M02 RTX 2070S Real-ESRGAN 4× 全量超分、M03 320 张正式瓦片、M04 水墨遮挡上线、A3 正式主菜单与 A4 C03 豁免修订

- **用户正式拍板记录（`lzorz`，`2026-12-23T13:26:00Z`）**：见 [user-decision-2026-12-23.md](evidence/2026-12-23/user-decision-2026-12-23.md)（A1–A4）。
- **M01 · 十章人类审批记录落盘**：新建独立索引 [map-candidate-review-2026-12-23.json](evidence/2026-12-23/map-candidate-review-2026-12-23.json)（冻结的 `2026-11-21` 索引未修改），通过 [record-all-approvals-2026-12-23.mjs](../../tools/record-all-approvals-2026-12-23.mjs) 生成全部 **20 份** `user + art` 审批 JSON（`evidence/2026-12-23/approvals/{01..10}-{user,art}.json`）。首章锁定 `v20` + `6144×6144`，第 02–10 章锁定最新版候选 + `8192×8192`。
- **M02 · 真实 GPU 模型 4× 超分**：在仓库外 `C:\Users\lzorz\.local\tools\realesrgan-ncnn-vulkan\` 安装官方 `realesrgan-ncnn-vulkan v0.2.5.0`（`realesrgan-x4plus`），经 [upscale-ten-chapters-hd.mjs](../../tools/upscale-ten-chapters-hd.mjs) 在本机 **NVIDIA GeForce RTX 2070 SUPER** 完成全部 10 章真实 4× 超分（首章 `5016×5016` 耗时 `12.4s`，第 02–10 章 `4096×4096` 各 `~7.6s`，总计 `~81s`），全部 provenance JSON、日志及许可记录落盘于 `evidence/2026-12-23/hd/`。
- **M03 · 原分辨率黑白遮罩与 320 张正式瓦片导出**：经 [export-ten-chapters-tiles.mjs](../../tools/export-ten-chapters-tiles.mjs) 在 4× 高清原分辨率直接光栅化单通道 `0/255` 二值遮罩（覆盖 `roof`/`canopy`/`wall-edge`），全部 10 章通过 `analyzePolygonMaskOwnership`（**`unassigned: 0`、`duplicate: 0`**，累计提取 `3,570,373` 个前景遮挡白像素）及 `verifyMap`，导出 `320` 张 PNG 瓦片至本地 `public/art/maps/<chapterId>/`。
- **M04 · 真实水墨瓦片与前后遮挡渲染上线**：新增 [campaign-map-renderer.ts](../../src/gameplay/level/campaign-map-renderer.ts) 并接入 [campaign-story-scene.ts](../../src/scenes/campaign-story-scene.ts)；16 张底图瓦片铺于 `depth -10`，前景遮挡裁片按世界坐标 `depthAnchorY` 参与人物/Boss/NPC 的 Y 深度排序；底图上方灰盒矩形调淡为导引叠层，实看 [04-blood-night-ink-map.png](evidence/2026-12-23/production-menu/04-blood-night-ink-map.png) 水墨质感与层次清晰。
- **A3 · 正式生产主菜单切换与 bug 修复**：[main.ts](../../src/main.ts) 将 `CampaignStoryScene` 晋升为正式场景（实验性 `CampaignMapTileLabScene`/`CampaignMapLabScene` 仍仅 DEV 动态导入并被 `dist/` 剥离）；[title-scene.ts](../../src/scenes/title-scene.ts) 默认主入口改为「开始/继续十章新篇」，保留「旧版 24 场试玩」为二级入口；[chapter-select-scene.ts](../../src/scenes/chapter-select-scene.ts) 改为 2×5 十章卷宗（支持章尾卡携带切换 `Tab`/点击）并保留旧版六章切换视图。实测中抓获并修复旧版卷宗卡片隐形热区遮挡右上角「新版十章」按钮的真实 bug，同时优化了两页文字对比度描边。
- **A4 · C03 验收口径正式修订**：项目负责人 `lzorz` 豁免外部 5 名首次玩家招募，修订为「作者本人实玩验收 + 全量自动化端到端长测」。
- **验证结果（2026-12-23）**：
  - `tsc --noEmit`：exit 0；`vite build`：**108 modules，exit 0**。
  - `jest --runInBand`：**58/58 套、531/531 项 PASS**（含新增 [campaign_production_assets_test.ts](../../tests/unit/level/campaign_production_assets_test.ts)）。
  - 工具测试：`map-pipeline` + `record-human-map-approval` **30/30 PASS**。
  - 全部 **5 套**隔离无头浏览器实测（**35/35 PASS、0 浏览器诊断**）：[verify-production-menu.mjs](../../tools/verify-production-menu.mjs) **4/4**、首章 **13/13**、D01/D02 **4/4**、E01–E03 **6/6**、F01–G04 **8/8**（全部 10 章均断言 16 张真实水墨瓦片加载完成且提取出前景遮挡裁片）。
- **大文件策略**：`public/art/maps/`（`229.9 MB`）、`hd-2026-12-23/`（`176.2 MB`）与 `masks-2026-12-23/` 保留于本机磁盘且已写入 `.gitignore`，避免污染 Git 历史，随时可由提交的脚本一键复现。
- **距离最终发布剩余（阶段包 3 视听打磨 + 正式地图碰撞精配）**：40 Boss 个性化外观区分、十章环境/战斗/机关/第三声钟响音效与 BGM、各章碰撞体与真实水墨底图墙体逐一精配、作者本人全流程实玩复核。

## 2026-12-23 第四轮收尾（工程终刺）：F01–F03、G01–G04 十章全部 2D 竖切与十章地图总览页

- **本地提交保护**：第三轮 E01–E03 与 02/06/07/08 P1 候选已本地提交于 `codex/story-campaign` **`b344ac0`**（未 push）。
- **轨道 B · Phase 3 通用机关与裴照川四阶段终战控制器（G02–G03）**：
  - 扩展 [campaign-encounter-runtime.ts](../../src/gameplay/level/campaign-encounter-runtime.ts)：新增 `CampaignTrailSpec` / `solveTrailDangerState`（追墨旧迹三印预警，F01 严页与终战第三轮复用）、`CampaignDropBoardSpec` / `solveDropBoardState`（折栈退板与永久石脊安全区校验，F03 季衡与终战第三轮复用），并新增可选 `finalBossEncounterId` 字段校验。
  - 新增 [campaign-final-boss.ts](../../src/gameplay/level/campaign-final-boss.ts)（`CampaignFinalBossController`）：严格顺序推进 `seal`（内台木槛）→ `expel`（高台末端）→ `erase`（听证席侧）→ `final-seal`（落印案侧，唯一 `canAcceptDisarm() === true` 阶段）；支持 `pause`/`resume`、`failCurrentPhase`（保留已过轮次并重排本轮）、`resetAll`。
- **轨道 B · 第 7–10 章 2D 灰盒竖切与场景接线**：
  - 新增 [chapter-seven-story-slice.ts](../../src/config/chapter-seven-story-slice.ts)（`F01 纸城`）、[chapter-eight-story-slice.ts](../../src/config/chapter-eight-story-slice.ts)（`F02 赤盐`，含升斗停口开关与 NE 北墙真实抗卡死侧梯通道 `side-ladder-bypass`）、[chapter-nine-story-slice.ts](../../src/config/chapter-nine-story-slice.ts)（`F03 裂关`，写入三路驿站收件回执）、[chapter-ten-story-slice.ts](../../src/config/chapter-ten-story-slice.ts)（`G01–G03 无归`，复用道岔/布帘/风向/三格/潮位/旧迹/退板七类机制并绑定 `pei-zhao-chuan`）。
  - 注册至 [campaign-story-slices.ts](../../src/config/campaign-story-slices.ts)，[campaign-chapters.ts](../../src/config/campaign-chapters.ts) 1–10 章灰盒竖切全部 `delivered: true`。
  - [campaign-story-scene.ts](../../src/scenes/campaign-story-scene.ts) 已接线 `trailSpecs`、`dropBoardSpecs`、`CampaignFinalBossController`（前 3 轮阻断提前击杀、显示阶段指示与目标安全区、快照导出 `finalBoss`）。
- **轨道 A · 十章候选地图总览 HTML**：
  - 新增并运行 [build-ten-chapter-overview.mjs](../../tools/build-ten-chapter-overview.mjs)，产出 [ten-chapter-candidates-overview.html](evidence/2026-12-23/ten-chapter-candidates-overview.html)，汇总全部 **11 张**最新未批准候选 PNG（`01 v13/v20`、`02 v8`、`03 v4`、`04 v2`、`05 v4`、`06 v2`、`07 v4`、`08 v2`、`09 v7`、`10 v2`）、实测尺寸/体积/SHA-256、`pending` 状态与审批 CLI 模板。冻结索引未改动。
- **验证结果（2026-12-23）**：
  - `tsc --noEmit`：exit 0；`vite build`：**88 modules，exit 0**，已校验生产包剥离 `CampaignStoryScene` 与 `campaignStory`；`git diff --check`：exit 0。
  - `jest --runInBand`：**57/57 套、530/530 项 PASS**（含新增 [campaign_f01_g04_test.ts](../../tests/unit/level/campaign_f01_g04_test.ts)：10 章全校验、**40 唯一 Boss（30 小/10 大）/40 唯一固定牌/40 唯一招式**、F01–F03 机关、G02–G03 四阶段终战及零卡/组合构建解械、G04 十章 V2 图鉴 40 张且 V1 原封不动）。
  - 工具测试：`map-pipeline` + `record-human-map-approval` **30/30 PASS**；`campaign-production-gate.test.mjs` 首次 `117/119`、单独复跑 `118/119`（均为不同随机 `.fixture-*` 的 Windows `EBUSY` 临时文件解锁瞬态冲突，全部 119 项断言均已通过）。
  - 四套隔离无头浏览器全量回归（**共 31/31 PASS、0 浏览器诊断**）：首章 **13/13**、D01/D02 **4/4**、E01–E03 **6/6**、F01–G04 [verify-campaign-f01-g04.mjs](../../tools/verify-campaign-f01-g04.mjs) **8/8**（截图已复核 `04-no-return-intro.png`，见 [campaign-f01-g04/](evidence/2026-12-23/campaign-f01-g04/)）。
- **仍待人类完成的 2 项硬门槛（诚实保持未勾选）**：
  1. **`M01–M04` 正式美术生产门槛**：十章候选图 `userReview / artReview` 均为 `pending`、`productionApproved: false`；本机未安装 Real-ESRGAN / waifu2x；尚未完成 32 瓦片正式绑定。
  2. **`C03` 真实首次玩家验收**：当前 **0/5**，不可用自动化脚本伪造。

## 2026-12-23 断点收口与双轨启动

- **中断原因还原**：2026-12-01/02 的 3 次 Codex goal 自动续跑均因上游 API 断流（SSE idle timeout、Cloudflare 530、EOF 502）中止，goal 状态转为 `blocked`。此前 2026-12-01 20:55 已完整落盘至 [spatial-v7-progress.md](evidence/2026-12-01/spatial-v7-progress.md)。
- **三项中断半成品收口封存（不改冻结源码）**：
  - `temple-gate-v3`：[temple-gate-v3-study.html](review-2026-11-28/temple-gate-v3-study.html) 无头运行 **16/16 PASS、899 观测**（[stdout](evidence/2026-12-01/temple-gate-v3-runtime-01.stdout.txt)）。
  - `bell-rescue-v8`：作者模块与方案冻结，2026-12-23 实跑 `node --test tests/tools/bell-rescue-v8.test.mjs` 为 **10/10 PASS、exit 0**（仍属候选范围，不代表原 40 运动包络或剧情验收）。
  - `bell-player-v8`：[bell-player-v8-run-009.json](evidence/2026-12-01/bell-player-v8-run-009.json) 记录 **451 帧、0 失败**（`productionApproved: false`）。
- **2026-12-23 用户确认策略**：
  1. **冻结 3D 运动学研究**：停止钟楼 `v8/v9` 3D 骨骼/孔径细化，聚焦 2D 游戏本体与 2D 地图。
  2. **双轨解耦推进**：轨道 A（`M01–M04`）保持**未勾选**，等待真实用户在 [review-2026-11-28/index.html](review-2026-11-28/index.html) 裁定美术与世界尺寸；轨道 B 在 `src/` 基于独立 2D 灰盒契约开发首章《血夜》四 Boss 竖切（`B01–B05`），不宣称 `M04` 生产地图完成。
  3. **基线核验与本地 Checkpoint**：`jest --runInBand`（**51 套／499 项**）、`tsc --noEmit`、`vite build`（85 modules，既有 chunk 警告）、`git diff --check` 全部退出码 0；在 `codex/story-campaign` 做本地 checkpoint 提交 `e432713`（不 push）。

## 2026-12-23 轨道 B 增量：《血夜》四 Boss 2D 竖切（独立灰盒）

- **新增纯逻辑与配置（不改动旧版 24 场入口、V1 存档或 `CHAPTER_ONE_CAMPAIGN` 夹具）**：
  - [campaign-encounter-runtime.ts](../../src/gameplay/level/campaign-encounter-runtime.ts)：脱离 Phaser 的 `CampaignEncounterRuntime` 与 `validateStorySliceSpec`，严格分离「战斗击败（`outcome` 演出态，不开门/不发奖/不推检查点）」与「收束提交（`commitOutcome` 原子幂等写入事实、开动态门障、发固定奖、推进安全点）」。
  - [chapter-one-story-slice.ts](../../src/config/chapter-one-story-slice.ts)：绑定独立灰盒 `blood-night-graybox-v1`，配置 `drainage-gate` / `temple-side-gate` 两道动态门障及四场 Boss 战斗与机关（罗回门扇横扫、段素交错炭灰带、阿阙三摆错峰扫掠与两侧永久安全通道、沈既明二锋回身双拍连段）。
  - [campaign_encounter_runtime_test.ts](../../tests/unit/level/campaign_encounter_runtime_test.ts)：覆盖 B01–B05 契约校验、真实 `CombatSystem` 同帧胜负优先、重复命中与幂等提交、暂停冻结、武器磨损及死亡重试持久化。
- **新增可玩 DEV 入口与视觉修正**：
  - [campaign-story-scene.ts](../../src/scenes/campaign-story-scene.ts) 与 `src/main.ts` 仅 DEV 动态入口 `?campaignStory=1`；复用 `FrameClock`、`EventBus`、`PlayerController`、`WeaponManager`、`CombatSystem`、`EnemyAI`、`HazardField`、`TouchControls`、`FighterAvatar`、`CameraController`。
  - 实看截图后修复两处可读性问题：弹窗正文启用 `useAdvancedWrap: true` 防止中文越框、弹窗期间隐藏触控层并置于顶层（depth `1010/1011`），以及宣纸浅底上为摇杆与技能按钮增加半透明焦墨衬底（depth `990`）。
- **验证结果（2026-12-23）**：
  - `jest --runInBand`：**52 套／503 项 PASS**（exit 0）。
  - `tsc --noEmit`：exit 0；`vite build`：exit 0（85 modules，产包 `index-BQImayIR.js` 未变动，已校验剥离 `CampaignStoryScene` / `campaignStory`）；`git diff --check`：exit 0。
  - [verify-campaign-story-slice.mjs](../../tools/verify-campaign-story-slice.mjs)（隔离无头 Chrome，真实键鼠/触控）：**10/10 PASS、0 浏览器诊断**（证据：[campaign-story-slice/](evidence/2026-12-23/campaign-story-slice/)；另注：首轮复测曾在贪心战斗循环中出现 1 次 35s 超时失败，二次复跑 29s 通过，后续验收可继续优化脚本走位策略）。
- **明确边界**：**M01–M04 仍保持未勾选**（待用户在 [review-2026-11-28/index.html](review-2026-11-28/index.html) 裁定十章水墨图与世界尺寸）；当前 `?campaignStory=1` 属轨道 B 独立灰盒竖切，尚未绑定 M04 正式 32 瓦片地图，也不替代 C03 的 ≥5 名真实首次玩家验收。

## 2026-12-23 并行推进：轨道 B（C01 心诀/彩蛋 + C02 V2 存档）与轨道 A（M01 裁定单/M02 工具审计）

- **轨道 B · C01（心诀、套装组合、彩蛋与换签）**：
  - 新增 [chapter-one-cards.ts](../../src/config/chapter-one-cards.ts)（四张首章 Boss 固定牌、三次免费三选一节点、三处灰盒可选遗闻彩蛋）与 [campaign-card-run.ts](../../src/gameplay/cards/campaign-card-run.ts)（`CampaignCardRun`、`computeCampaignCardEffects` 含 GDD §4 钳制、`CampaignSecretJournal`）。旧版 `CardRun` / `SecretJournal` / `card-config.ts` 未改动。
  - 单元测试 [campaign_card_run_test.ts](../../tests/unit/cards/campaign_card_run_test.ts) PASS。
- **轨道 B · C02（V2 十章独立进度与 V1 只读迁移）**：
  - 新增 [campaign-chapters.ts](../../src/config/campaign-chapters.ts) 与 [campaign-progress.ts](../../src/gameplay/level/campaign-progress.ts)（独立键 `no-return.campaign-progress.v2`，只读检查 `no-return.level-progress.v1`，旧第六关 `no-return` 完成不会越级解锁新版终章），并增量接入 [game-session.ts](../../src/gameplay/level/game-session.ts)。同步更新 [battle_audio_test.ts](../../tests/unit/scene/battle_audio_test.ts) 测试桩。
  - 单元测试 [campaign_progress_test.ts](../../tests/unit/level/campaign_progress_test.ts)（覆盖全部四组真实 V1 夹具）PASS。
- **轨道 B · 场景接线与实测**：
  - [campaign-story-scene.ts](../../src/scenes/campaign-story-scene.ts) 已接线心诀 `KeyC` / 探查 `KeyF` / 拾遗 `KeyM`、真实数值修正、Boss 固定掉落、V2 通关图鉴登记及两次连续重试快照；实看截图微调 `cardHud` 位置消除顶栏微重叠。
  - 扩展 [verify-campaign-story-slice.mjs](../../tools/verify-campaign-story-slice.mjs) 为 13 项真实输入检查，并加入门扇危险带避让策略：**23s、13/13 PASS、0 浏览器诊断**（证据：[campaign-story-slice/](evidence/2026-12-23/campaign-story-slice/)；`02-entry-draft.png` 与 `05-secret-discovered.png` 已实看确认无重叠）。
- **轨道 A · M01 裁定单与 M02 就绪审计（无伪造审批）**：
  - 输出一页裁定清单 [track-a-review-brief.md](evidence/2026-12-23/track-a-review-brief.md)。本机 `Node v24.21.0`、`sharp 0.35.3`；PATH **未安装** `realesrgan-ncnn-vulkan` / `waifu2x-ncnn-vulkan`。
  - 新增显式人类审批记录 CLI [record-human-map-approval.mjs](../../tools/record-human-map-approval.mjs) 及单测 [record-human-map-approval.test.mjs](../../tests/tools/record-human-map-approval.test.mjs)（拒绝 `agent/codex/pending` 等非人类/占位署名）。
- **汇总验证（2026-12-23）**：
  - `jest --runInBand`：**54/54 套、513/513 项 PASS**（修改 `battle_audio_test.ts` 后单独复验 **3/3 PASS**，exit 0）。
  - `tsc --noEmit`：exit 0；`vite build`：**88 modules，exit 0**（已校验剥离 `CampaignStoryScene` / `campaignStory`）；`git diff --check`：exit 0。
  - `node --test tests/tools/map-pipeline.test.mjs tests/tools/record-human-map-approval.test.mjs`：**30/30 PASS**；`node --test tests/tools/campaign-production-gate.test.mjs`：**119/119 PASS**。
  - **仍待推进**：`M01–M04` 保持未勾选待你拍板（见 [track-a-review-brief.md](evidence/2026-12-23/track-a-review-brief.md)）；`C03` 真实首次玩家仍为 **0/5**。

## 2026-12-23 第二轮并行推进：轨道 B（D01 孤城 + D02 黑市 + 可复用机关）与轨道 A（03/05/09 新候选重绘）

- **本地提交保护**：上一轮 C01/C02 + 轨道 A 裁定单已本地提交于 `codex/story-campaign` **`503d035`**（未 push）。
- **轨道 A · 三章 P1 候选重绘（均 `userReview/artReview: pending`、`productionApproved: false`，不改动冻结索引）**：
  - [03-black-market-v4.png](../../design/validation/ink-maps-2026-11-20/revisions-2026-12-23/03-black-market-v4.png)（1024² PNG，SHA `28b71357e383…`）：转正交 90° 顶视并打通中央院与双桥；西院天平仍略带侧视图标感。
  - [05-imperial-city-v4.png](../../design/validation/ink-maps-2026-11-20/revisions-2026-12-23/05-imperial-city-v4.png)（1024² PNG，SHA `b4f2bf153ac3…`）：消除斜立面与密集放射地砖线，拉开 NE 大院层级；屋瓦平行线仍偏制图（二修遇 503 未重试）。
  - [09-split-pass-v7.png](../../design/validation/ink-maps-2026-11-20/revisions-2026-12-23/09-split-pass-v7.png)（1024² PNG，SHA `dc9c490ccad0…`）：三臂道具区分明显，**东西双环回流旁路完整可读**；南台下缘略贴底边（二修遇 503 未重试）。
  - 完整来源与视觉复核：[revisions-03-05-09-lineage.json](evidence/2026-12-23/revisions-03-05-09-lineage.json)、[visual-review-03-05-09-candidates.md](evidence/2026-12-23/visual-review-03-05-09-candidates.md)。
- **轨道 B · 通用机制与 D01 孤城 / D02 黑市 2D 灰盒竖切**：
  - 扩展 [campaign-encounter-runtime.ts](../../src/gameplay/level/campaign-encounter-runtime.ts)：新增可复用 `CampaignSwitchSpec`（同步切换 Hazard ID 与碰撞阻挡）与 `CampaignCurtainDecoySpec` / `solveCurtainHemState`（布帘压脚真身周期），供 D01/D02 及终战 G02 复用；支持按章节注入 `fixedCards` / `draftNodes` / `secrets`。
  - 新增 [chapter-two-story-slice.ts](../../src/config/chapter-two-story-slice.ts)（`lone-city-graybox-v1`，许砧/柳栓+空轨道岔/魏百炼/韩炉）、[chapter-three-story-slice.ts](../../src/config/chapter-three-story-slice.ts)（`black-market-graybox-v1`，黄秤/殷双鱼+布帘压脚/孟火/阮青衣）、[campaign-story-slices.ts](../../src/config/campaign-story-slices.ts)；更新 [campaign-chapters.ts](../../src/config/campaign-chapters.ts) 标记 `lone-city` 与 `black-market` 为 `delivered: true`（轨道 B 灰盒范围）。
  - 泛化 [campaign-story-scene.ts](../../src/scenes/campaign-story-scene.ts) 与 [main.ts](../../src/main.ts)（DEV `?campaignStory=blood-night|lone-city|black-market`），支持 `KeyF` 切道岔、渲染布帘真假脚标记、通关直达下一已交付章。首测抓获并修复 `src/main.ts` 生产包泄漏 `campaignStory` 字符串的问题（移入 `import.meta.env.DEV` 分支后重新构建校验通过）。
- **验证结果（2026-12-23）**：
  - `jest --runInBand`：**55/55 套、517/517 项 PASS**（含新增 [campaign_d01_d02_test.ts](../../tests/unit/level/campaign_d01_d02_test.ts) 4/4 PASS）。
  - `node --test tests/tools/map-pipeline.test.mjs tests/tools/record-human-map-approval.test.mjs`：**30/30 PASS**；`tsc --noEmit` exit 0；`vite build`：**88 modules，exit 0**（已校验剥离 `CampaignStoryScene` 与 `campaignStory`）；`git diff --check` exit 0。
  - 首章回归 [verify-campaign-story-slice.mjs](../../tools/verify-campaign-story-slice.mjs)：**13/13 PASS、0 诊断（27s）**；新增 [verify-campaign-d01-d02.mjs](../../tools/verify-campaign-d01-d02.mjs)：**4/4 PASS、0 诊断（12s）**（截图已实看：[campaign-d01-d02/](evidence/2026-12-23/campaign-d01-d02/)）。
  - **明确边界**：`M01–M04` 仍未勾选待人工审阅；`C03` 真实首次玩家仍为 **0/5**；`D01/D02` 为独立灰盒竖切，正式 32 瓦片绑定仍依赖 M04。

## 2026-12-23 第三轮并行推进：轨道 A（02/06/07/08 全 P1 候选补齐）与轨道 B（E01–E03 + 风向/三格/潮位机关）

- **本地提交保护**：上一轮 D01/D02 + 03/05/09 候选已本地提交于 `codex/story-campaign` **`aedefdb`**（未 push）。
- **轨道 A · 其余 4 章 P1 候选全部重绘完成（`userReview/artReview: pending`、`productionApproved: false`，冻结索引未改）**：
  - [02-lone-city-v8.png](../../design/validation/ink-maps-2026-11-20/revisions-2026-12-23/02-lone-city-v8.png)（1024² PNG，SHA `727ed2adbcda…`）
  - [06-sunken-ferry-v2.png](../../design/validation/ink-maps-2026-11-20/revisions-2026-12-23/06-sunken-ferry-v2.png)（1024² PNG，SHA `be824280175d…`；二修遇 503 未重试）
  - [07-paper-city-v4.png](../../design/validation/ink-maps-2026-11-20/revisions-2026-12-23/07-paper-city-v4.png)（1024² PNG，SHA `6a99c41446e6…`；二修遇 503 未重试）
  - [08-red-salt-v2.png](../../design/validation/ink-maps-2026-11-20/revisions-2026-12-23/08-red-salt-v2.png)（1024² PNG，SHA `4362db9337ba…`）
  - 至此，**02–09 原先 7 张先修后审 P1 候选已全部产出新修订版**（`04/10` 原已达保留细化），见 [visual-review-02-06-07-08-candidates.md](evidence/2026-12-23/visual-review-02-06-07-08-candidates.md) 与 [track-a-review-brief.md](evidence/2026-12-23/track-a-review-brief.md)。
- **轨道 B · E01–E03 2D 灰盒竖切与终战 G02 第二轮机关**：
  - 扩展 [campaign-encounter-runtime.ts](../../src/gameplay/level/campaign-encounter-runtime.ts) 新增 `CampaignWindSpec`（`solveWindState`）、`CampaignGridStepSpec`（圆/方/菱形状编码，`solveGridStepState`）、`CampaignTideSpec`（低/中/高潮位与恒干高岸，`solveTideState`）并纳入 `validateStorySliceSpec` 安全性校验。
  - 新增 [chapter-four-story-slice.ts](../../src/config/chapter-four-story-slice.ts)（`E01 北荒`）、[chapter-five-story-slice.ts](../../src/config/chapter-five-story-slice.ts)（`E02 皇城`）、[chapter-six-story-slice.ts](../../src/config/chapter-six-story-slice.ts)（`E03 沉渡`），注册至 [campaign-story-slices.ts](../../src/config/campaign-story-slices.ts) 并在 [campaign-chapters.ts](../../src/config/campaign-chapters.ts) 标记 `delivered: true`（灰盒范围）。
  - [campaign-story-scene.ts](../../src/scenes/campaign-story-scene.ts) 已接线风向背风湾、圆/方/菱封步格与三潮高岸/水位渲染及判定。
- **验证结果（2026-12-23）**：
  - `tsc --noEmit`：exit 0；`vite build`：**88 modules，exit 0**（已校验剥离 DEV 场景与 `campaignStory`）；`git diff --check`：exit 0。
  - `jest --runInBand`：**56/56 套、523/523 项 PASS**（含新增 [campaign_e01_e03_test.ts](../../tests/unit/level/campaign_e01_e03_test.ts) **6/6 PASS** 及 `campaign_d01_d02_test.ts` 更新断言后 **4/4 PASS**）。
  - 隔离无头浏览器全套回归（共 **23/23 PASS、0 诊断**）：首章 [verify-campaign-story-slice.mjs](../../tools/verify-campaign-story-slice.mjs) **13/13**、D01/D02 [verify-campaign-d01-d02.mjs](../../tools/verify-campaign-d01-d02.mjs) **4/4**、E01–E03 [verify-campaign-e01-e03.mjs](../../tools/verify-campaign-e01-e03.mjs) **6/6**（截图见 [campaign-e01-e03/](evidence/2026-12-23/campaign-e01-e03/)）。
  - **明确边界**：`M01–M04` 仍未勾选待人工审阅；`C03` 真实首次玩家仍为 **0/5**；前 6 章竖切均为独立 2D 灰盒，待 M04 正式 32 瓦片绑定。

**当前状态（2026-12-01）：完整 A–G goal 为 active。** 工具确认仍在执行，上一轮为实际 progress，不累计 blocked。首章外观候选至 v13，开顶地面研究另存 v14–v20；v17清字且保留主要结构，v18–v19铺地超范围及局部纠正均留存，v20清掉南院两侧残余石缝但中央带/非目标屋面被重画，仍待人类裁定。分支 `codex/story-campaign`，本轮 `git ls-remote` 核对 HEAD／远端同为 `9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb`；本地增量未 commit/push。A01/A02 复用，**第一个未完成项仍为 M01，M01–M04 均未验收**。当前工作只用CLI、文件及隔离无头测试，没有使用桌面或现有浏览器。

## 最新增量：路线v2、担架转运与同一人物三摆

**2026-12-01最新增量：** 完整A–G goal继续active，首个未完成仍M01，M01–M04/user/art待验、真实首次玩家0/5。新增全章路线v2（原生29/29、1244观测，独立9/9）、救伤转运v3（29阶段原速98.222秒、UI5/5、外部计时98.463秒）与同一人物三摆/新板槽v7（独立12/12、UI6/6）。全部为候选范围，成功/失败/旧版保留；尚无完整玩家三摆躲闪/插鞘手姿/扶柱送钟/返程，分圃/转弯台/盖沟面仍未落图或获批。详见[本轮汇总](evidence/2026-12-01/spatial-v7-progress.md)。

- [全章路线v2](review-2026-11-28/chapter-route-v2-study.html)修复门层/初态、异层标记和输入留证，null契约RED后9/9；最终runtime03为29/29。触屏、多指释放、失焦及关门压人实际覆盖。历史操作提示未注明历史的P3保留，未影响实际位置。
- [救伤转运](review-2026-11-28/stretcher-route-review.html)沿A分圃探索案完成完整包络29阶段编排播放，新增地面和盖沟需画图；旧缓存2RED、旧转角RED、run01及新run02独立计时均保留。
- [三摆/新卡槽](review-2026-11-28/bell-sequence-v7-review.html)共用同一profile和9秒时钟，板/孔/完整鞘/托条可见。仅固定轴向限制实际下压0.4；玩家前段躲闪和后续救援仍缺。两个UI失败及最终6/6均留存。
- 具体进展、来源与边界见[spatial-v7报告](evidence/2026-12-01/spatial-v7-progress.md)。仅CLI/文件/隔离无头；本地与远端9ca4c6b0，未commit/push。

## 前序增量：全章连续外路与统一人物首摆

- [全章连续试走](review-2026-11-28/chapter-route-study.html)把五处ground合并为唯一chapter，保持钟楼四条原连续接缝，加入独立外部地面/障碍、药圃回流和实验侧门。候选CLI25/25；最终[原生无头run02](evidence/2026-12-01/chapter-route-runtime-02/verification.json)25/25、1235观测、11地点全到，零诊断/profile删除。首轮短按未减速导致路点振荡超时保留，修输入节奏后通过，未放宽地图或容差。图面实看，未用房间选择/坐标注入。
- [统一人物与首摆](review-2026-11-28/bell-direct-release-review.html)固定同一20/18双臂、24/32双腿及手足体积，从怀位直接摆向梯段，悬点固定，无旧升架换位；独立15/15、审阅UI4/4。保留真实连杆穿腿、座腿穿板反例及修复。新板与旧slot脱节、第二/第三摆、玩家躲闪、扶柱/送钟/返程未接，不能继承旧v5握柄证明或视作完整救险。
- 外路仍有正文空间缺口：藏经楼与药圃不邻接、担架与排水沟未建、中央路可绕侧门、钟楼之外阶道高度未建。完整44单人通行不代表担架/战斗/生产地图验收。详见[外路报告](evidence/2026-12-01/exterior-route-v1.md)与[本轮汇总](evidence/2026-12-01/spatial-v6-progress.md)。
- 另存[邻接v2两案](evidence/2026-12-01/exterior-route-v2-proposal.md)：推荐东廊分圃/救护点，替代案为主药圃迁位，均需补画与人类审阅；8项有限检查包含保留担架转弯RED，未接运行/改v1，不能称救伤沟通过。
- 此次实际progress，完整A–G active，M01–M04/user/art仍pending，首次玩家0/5。复用A01/A02；继续完成首章空间与统一动作，再依原门槛进行高清/32片/生产碰撞和遮挡。

## 前序增量：插鞘v5避板、完整把手诊断与角色来源

- [v5报告](evidence/2026-12-01/bell-slot-v5.md)仅修玩家锚至959.5/596.5、容差0.5，完整44不缩，孔/鞘/板等7项保持。全容差域/走廊/工具往返经独立确认；新[试走](review-2026-11-28/bell-slot-v5-study.html)加入低板/新道具独立玩家阻挡，最终原生无头7/7、499观测、零诊断/profile删除。旧v3压板角RED及v4路线保留。
- 新held-exposure补永久2柄/10固定件连续告警，14/14且独立源码复核；保守AABB可能误报，不是伤害。原六组腕柄未决由[完整交集证明](evidence/2026-12-01/bell-grip-contact-v5-review.md)限定闭合：手腕交集半径<4.645位于6区，近端前臂全程分离；旧run02不回写，不迁移到新骨架。
- [角色与支撑页](review-2026-11-28/bell-character-support-review.html)区分真实FighterAvatar/二维素材、44/40移动框与88/臂长候选，页面QA2/2。新双足13项有限检查不等于完整腿/坐姿；上下板各7600ms。旧凸包计算错误已另存更正，真实足掌凸包余量仅0.786013。正文直接释放和统一骨架仍未解。
- 下一步建立同一角色profile并重做直接释放/支撑/动作接续；允许确定性运动学，不增加真实物理仿真为新强制门槛。完整A–G active、M01–M04待验、用户/美术pending、首次玩家0/5。

## 前序增量：北钟v4、三视图及返程接口审计

- [v4报告](evidence/2026-12-01/bell-held-strike-v4.md)另存北侧钟／2px浅托板／完整40随槌北移，保留v3四处穿入。有限采样器23/23、接触法则5/5；整钟壳数学检查支持8400ms单次相切，入射30、回退−7.5仅指定运动学。原v4旧dwell描述冻结，新消费者明确override优先。
- [三视图](review-2026-11-28/bell-held-v4-review.html)只检查独立片段，最终隔离无头5/5、零诊断/profile清理。主连续扫描7551区间剩3组头/托板/钟面的保守接触候选；不是整体机构、骨骼、支撑或剧情通过。
- [返程独立审查](evidence/2026-12-01/bell-v4-return-contact.md)确认扶柱终点977599，峰值979.05/601.05不能作终点。2801区间、9/10且exit2，4项RED/接口反例及6组未解手腕/握柄接触：玩家完整44压低板角、NPC上8world板的脚支持、17/15→24/24骨架跳变、旧固定NPC穿撑；送钟时足框超板另待审。v4返程仍inactive，不自动换骨架或接剧情。
- 最新本地/远端HEAD仍9ca4c6b0，未commit/push。此次为实际progress；A01/A02复用，M01–M04仍未验，真实首次玩家0/5，完整A–G保持active。

## 前序增量：唯一低板布局、连续插鞘与扶柱／送钟复核

- 主代理选择mechanism-v2低板XY作为v3探索基线，原contact实体木方案保留，不混用PASS。[卡槽v3](evidence/2026-12-01/bell-slot-v3.md)记录旧板底240压2/4会穿deck的反例，另提出中立244–248、完整行程到底240。新水平孔Y590.5/Z246、固定floor-cheek和刚性44中心线/半径1鞘统一；真实蹲身/手臂、锁扣承压及8world低板跨边仍未验。
- [插鞘与留置试走](review-2026-11-28/bell-slot-v3-study.html)按真实坡面弧长及普通3帧加速行走，等待整机构停车后用真实F插鞘，Esc逆路取消、暂停冻结，留置后增加实体阻挡，再踩拒绝。独立slot测试首轮18/28、10RED后修为30/30；surface-walk9/9。最终[无头运行03](evidence/2026-12-01/bell-slot-runtime-03/verification.json)6/6、60观测、零诊断/profile删除。运行01把颊板阻挡误作鞘阻挡的失败、02已通过但NPC被低板遮住的截图及最终显示修复均保留。原JSON validation仍绑定修前core，新测试/运行另绑定修后版本，不改历史hash。
- [扶柱v3](evidence/2026-12-01/bell-pillar-grip-v3.md)把同布局975588→977599再补步到979.05,601.05，有限掌面接柱北面985608/Z310；不删栏或缩人。17/17检查、401连续区间，包含玩家/留鞘/颊板；旧280穿栏、只升点仍穿栏、原脚位臂长不足、穿柱0.01四RED保留。离板159ms下降、真实承重/步态、槌组件停泊接口仍未完成，不把静态几何证书当救险演出。
- [抱槌／送钟v3](evidence/2026-12-01/bell-held-strike-v3.md)两轮结果为**RED，不接入有效剧情**：侧撑入NPC、滑槽入托板、横梁穿绳、整槽穿钟壳均有实体见证。7701区间的1504保守记录不等于1504实际碰撞；钟面外切末速0也不等于敲响第三声。新扶柱终点未接旧回程，旧回程明确inactive。下一步须重设计钟体/支撑与整槽运动关系及怀抱直接释放，不能只拼接pre/post或隐藏组件。
- 本增量分类progress；M01–M04/user/art仍待验，真实首次玩家0/5，B–G完整依赖不变。没有改游戏源码、图像或原12键，没有Computer Use/桌面/现有浏览器操作。

## 前序增量：同槌连续三摆与整机构诊断

- 新增[钟楼运动方案](evidence/2026-12-01/bell-mechanism-v2.md)和[键盘试走页](review-2026-11-28/bell-motion-study.html)。同一槌/绳/弧槽/架共用12键与一个时钟；不是原三条静态危险带。楼梯保持y652/y602连续接缝，候选坡面在y608到顶；完整44脚框采用最低至最高地面+88的竖向包络，并显式纳入4world低板。悬点滑动、坡顶和人体范围的初版接入错误保留为[RED](evidence/2026-12-01/bell-motion-pre-integration/verification.json)。
- 新[assembly模块](../../tools/lib/bell-assembly-study.mjs)产生108移动组件、135静态组件、72支撑参考；运行诊断含槌、120world外露绳、两条实体弧槽、滑销、连接杆、撑架及柱栏。按键拆分、每段≤4ms并按导数上界扩张，属于保守可能接触，不是精确伤害。地面/低板支撑参考另走地面语义，横木下沉、卡住、机构自碰撞与受力未实现。模块专项13/13，溢出输入RED保留。
- 隔离无头[最终运行03](evidence/2026-12-01/bell-motion-runtime-03/verification.json) **9/9、224观测**，零浏览器诊断且profile已清理。真实键盘完成等待→进身→退回、运行中跨两接缝、停步时钟推进、鼠标/键盘暂停与失焦；明确重现“槌头清空但滑槽仍挡人”，半层命中/同XY楼下不命中且上层机构保持可见。原运行01的7/7与02的9/9均保留。独立审查P2/P3已修：琥珀组件告警、最近24条事件；最终核心/session单测67/67，审查仅源码复核和主代理运行验证分别记账。运行仍按200平面速度，未按坡面斜长修正或接真实3帧加速，不继承纸面时间预算。
- [接触独立对照](evidence/2026-12-01/bell-contact-v2.md)确认两案的横木、槽口、阿阙/玩家脚位和刀鞘方向不兼容，未混合其PASS。原扶柱点Z280低于栏顶300，有限手标记同时交叠两栏；起手槌距怀位323.15world，停泊球底比人体顶高113.01world。怀中释放、近柱抓扶、刚性鞘连续插入/可靠留置、同槌接手与钟体敲击、随后下楼返身交钥仍未闭合。不能以本页替代正文动作、B04或M01–M04验收。

## 前序增量：修图重试、南门退让与供桌取灯

- 用户授权修图重试后，内置imagegen另存v17–v19，原件均为1254² PNG，确切请求、输入输出SHA及原样复制校验分别落盘。v17以v14为输入，独立复核确认五柱、双长架、中案等主要结构仍在，伪字已变为普通册脊。v18新增三处超目标石缝（藏经楼东院、南院窄带外、下方T平台）；v19尝试纠正，不能据最新版本自动优选。所有历史失败和RGB差异保留，没有缩放凑4×4或转绑旧碰撞/遮罩。详见[本次执行记录](execution-2026-12-01.md)。
- 南门新增[v2提案](evidence/2026-11-29/gate-pillar-clearance-v2.md)及[独立对照页](review-2026-11-28/gate-clearance-review.html)。保留四柱，另提33×33px退让平台、南移墙肩与新门铰/门框；19阶段、门全摆幅和完整44/40框已形成候选。实际控制器探针与几何检查只证明该方案的容量，80突进北/南/西失败仍在。170world刀域是压力假设，现有60长刀和无遮蔽的attack-sector未改；不能声称游戏已靠柱挡刀。最终隔离页面QA[8/8](evidence/2026-11-29/gate-clearance-page-03/verification.json)，初次转义失败及后续截图发现的描边/遮柱问题保留。
- 正殿新增[v2取灯提案](evidence/2026-11-29/temple-lamp-contact-v2.md)及[独立对照页](review-2026-11-28/temple-contact-review.html)。保留供桌台座整块阻挡，新增有支撑的连体承灯面，候选灯心627,208；29主阶段及5取消阶段表达支撑→抓持→原位提起→抽离，接回原12路线。旧156.78world缺口保持；新手点/灯外框/符号lift不是骨骼或实际高度。581平面断言和1664原resolver小步记录为附条件结果，26条支撑投影交叠明确列出。最终页面QA[9/9](evidence/2026-11-29/temple-contact-page-01/qa-02/verification.json)，实际高度、臂长、提起净空仍未验。
- 两个新方案均只绑定v14；图像尚未画入新平台或承灯构件，世界6144未批准。新页为手动方案审阅，不执行AI、伤害或战果。主审阅页保留十原图及所有修订，新增两页入口；用户/美术审阅pending，首次玩家仍0/5，B–G依赖不变。
- 12-01另存[v20](../../design/validation/ink-maps-2026-11-20/revisions-2026-12-01/01-blood-night-v20.png)，[独立审图](evidence/2026-12-01/visual-review-01-v20-independent.md)确认清纹改善且未见明显丢柱/缩架，中央带规整化和东西亭/药棚屋面额外重画须公开审阅。第三位代理[独立重放两空间方案](evidence/2026-11-29/contact-v2-independent-review.md)确认声明范围内无新增几何误判；一处P3派生距离重放缺项已用[独立补充脚本](evidence/2026-12-01/replay-gate-first-retreat.mjs)复算，原记录不改。最新包10原图+20修订，量尺v13–v20；最终QA见[执行记录](execution-2026-12-01.md)。

## 最新增量：连续短梯与四场器物／双人空间

- 钟楼新增[连续短梯方案](evidence/2026-11-29/bell-stair-space-v1.json)及[试走页](review-2026-11-28/bell-stair-study.html)：保留原F版，另用ground/stair/half三层，在y652/y602明确接缝处按方向步行切层，XY不跳转。中段可停、可退，侧边不可滑进楼下，同XY底层不误切。最终[真实键盘9/9](evidence/2026-11-29/bell-stair-runtime-03/verification.json)，298采样，零诊断/profile已清理；没有层高／爬梯动画／实际槌摆或生产遮挡。
- 主代理给钟楼三摆做[占地假设](evidence/2026-11-29/encounter-space-bell-v1.json)：等待点646→632→612，末摆退净后进身；旧y608与第三摆完整脚框交叠反例保留。手动相位叠图不计时、不伤害，不证明同一槌绳／滑槽能产生三条投影。阿阙扶柱距离约194.56世界单位、卡槽接触及双人下梯仍欠设计。
- Hubble 的[南门／藏经楼方案](evidence/2026-11-29/encounter-space-gate-archive-v1.md)包含34阶段、门扇全摆幅、两盆倾倒／灰带及连续双人时序，7失败方案和RED保留。原柱南7px缝小于8.98px玩家宽；另列门肩退让分支后每侧余量仅0.2598px，不默认批准或修改基线。藏经楼11px架案缝不能双人并行，候选改为分时走位。
- Parfit 的[正殿／钟楼报告](evidence/2026-11-29/encounter-space-temple-bell-review-v1.md)给灯三站、12路线／27段及二刀参考扇形，保留初稿三处人物／灯冲突。供桌取灯156.78世界单位的接触缺口、收势窗口及真实灯影未通过。[四场空间相位页](review-2026-11-28/encounter-space-review.html)展示结构差异、器物和完整双人框；最终[页面QA6/6](evidence/2026-11-29/encounter-space-page-02/verification.json)只证明数据／交互显示。
- Dewey独立检查连续接缝、双层支撑、往返与故障注入，发现异常resolver可返回超长／反向位移；主代理增加提交前位移合同检查。74新＋36旧联合[110/110 GREEN](evidence/2026-11-29/bell-stair-unit/run-004.execution.json)，全部旧RED保留。旧一项错误文案断言调整以接受更早拒绝，位置保留／恢复断言未削减。图像及生产状态未改，M01–M04未通过，B–G依赖与0/5首次玩家门槛保持。

## 前序增量：五处室内结构与局部试走

- Hubble 新建[结构候选](evidence/2026-11-29/interior-structure-proposal.json)及[设计记录](evidence/2026-11-29/interior-structure-proposal.md)：南北山门、藏经楼、钟楼、正殿五单元／六层，21块地面、71个障碍包络、9处低槛、64段闭合往返与两条梯端连接。只绑定 v14 原图，6144仍是假设；新增室墙、窗沟、平台下层明确标注为新设计，没有从遮罩／像素亮度推导碰撞。
- 主代理新增[室内结构试走页](review-2026-11-28/interior-study.html)。左侧只显示当前层的结构，右侧单独对照 v14；复用真实 `resolveMove`、44²脚框和200基础速度，地面并集的补集也阻挡完整脚框。钟楼只能在各层明确梯端按新一次 F 上下楼，半层不能借用楼下院地。五单元各自重置，未连接成全章；旧角色只是临时参照，没有 Boss／机关／连续梯段／屋顶或生产遮挡。
- [Parfit 独立复核](evidence/2026-11-29/interior-structure-independent.md)实际看图并检查全部路线，确认局部静态几何自洽；同时保留藏经楼17px局部颈口、药圃邻接、钟楼连续楼梯交手、门扇和灯／双人包络等未完成项。层起点不是生产出生，F端点映射不等于槌摆／爬梯验收。
- Hubble 独立测试发现源图边界移动会先提交非法位置；主代理修为完整脚框移动前钳制、合法后提交，保留[29/30失败记录](evidence/2026-11-29/interior-study-unit/run-02.execution.json)。另修 Parfit 发现的 WASD／方向键同向别名重复计权。最终验证结果见[本日执行记录](execution-2026-11-29.md)，全部旧失败保留。
- 当前工作仍属 M01 空间研究；M01–M04、用户／美术、真实高清、正式16+16、独立生产碰撞／出生及全章运行均未通过。C03真实首次玩家 **0/5**，B–G依赖不变。分支／远端本轮再查同为 `9ca4c6b0`，本地增量未提交。

## 前序增量：室内语义、地面候选与实际源码量尺

- [室内制作审计](evidence/2026-11-29/interior-grounding-review.md)明确罗回门洞、段素室内案边、阿阙半层楼梯、沈既明殿内柱间四处叙事位置，不能用 r2 的四块露天地面替代。当前基础图烘焙屋顶，只隐藏提取副本仍是屋顶；需真实内层地面及另存屋顶／动态机关，生产格式与像素／运行等效验收须另验证，16+16 门槛未改。
- 内置 imagegen 从 v13 生成 **v14 开顶地面研究**，五处目标是正殿、藏经楼、钟楼平台与南北山门。[独立复核](evidence/2026-11-29/visual-review-01-v14-independent.md)记录五处意图成立，但架内伪字、密网格需修；藏经楼地面扩展、院心新增铺地、门槛及层关系仍待审。
- **v15** 清理伪字和密纹，[独立复核](evidence/2026-11-29/visual-review-01-v15-independent.md)却发现藏经楼西侧两柱丢失、南段书架缩短；**v16** 尝试按 v14 恢复，两柱出现但位置与两段架体足迹仍漂移。v15/v16 按回退候选保留，不将图面更净等同结构通过。三版均为 1254² PNG，原件／确切提示词／来源哈希保存，未缩放成生产尺寸。
- Hubble [源码量尺审计](evidence/2026-11-29/spatial-scale-source-audit.md)及[80项参数 JSON](evidence/2026-11-29/spatial-scale-source-audit.json)区分 148.48² 精灵帧、44² 移动／机关受击 AABB、近战半径与中心夹角、200 无卡／220 轻身／260 实验速度；4096/6144/8192 只作条件换算，不能以放大解决钟楼楼层错位。
- 新增[室内与尺度审阅页](review-2026-11-28/scale-study.html)：按原图比较 v13–v16，叠加旧角色身体帧和两个人物量尺，可切世界范围、建筑、朝向、名义相机，分别移动 A/B。原 PNG 未编辑，无物理、战斗、层／遮挡或审批功能，人物不能作为正式美术。独立审查修正近战说明及加载前输入异常；[最终隔离无头 QA](evidence/2026-11-29/scale-study-qa-v16/verification.json) **5/5 PASS**，证明页面交互与换算，非玩法验收。
- 所有室内范围、门槛、楼梯层连接、动态机关及世界尺寸仍待具体设计／用户美术审阅／运行验证。旧 r2 gap 不自动关闭，旧 4K／遮罩／灰盒证据不转绑。真实审批仍 pending，首次玩家仍 0/5，M01–M04 保持未勾选。
- Parfit [v16 独立报告](evidence/2026-11-29/visual-review-01-v16-independent.md)确认精确恢复未达成：北柱右下／南柱右上偏，北架上端下移，南架部分补回但下端缩短。最终审阅包包含十张原图与16个修订（首章v2–v16十五版＋皇城v3），[最新无头QA](evidence/2026-11-29/review-page-revisions-v16/review-page-qa.json) **6/6**，全部独立意见绑定；截图已看，旧13版QA保留为前序证据。[本轮goal审计](evidence/2026-11-29/goal-progress-interiors.json)分类progress，goal仍active，无人工审批。

## 前序增量：2026-11-29 局部修图、布局纠错和多章审阅

- Hubble 已完成 [v12 独立复核](evidence/2026-11-28/visual-review-01-v12-independent.md)：三处立面减少，但误删山门院内西北／东北两组物件。主智能体用 v12 作目标、v11 仅作物件参照，生成 [v13](../../design/validation/ink-maps-2026-11-20/revisions-2026-11-29/01-blood-night-v13.png)；[Parfit 独立复核](evidence/2026-11-29/visual-review-01-v13-independent.md)确认两组物件恢复，三处立面改善及重点开口未见明显回退。药棚檐下小方块身份仍 ambiguous，未擅自恢复；这仍不是人类批准。
- 皇城新增 [v3 候选](../../design/validation/ink-maps-2026-11-20/revisions-2026-11-29/05-imperial-city-v3.png)。[Parfit 独立复核](evidence/2026-11-29/visual-review-05-v3-independent.md)确认东北殿顶和中央减墨有改善，厚院缘、屏风侧面、写意笔触和三小一大仍待修；西南中段构筑物被改成小屋顶的语义变化已记录。原十图索引未替换，这不是 E02 章生产。
- 两张新图实测均为 **1254² PNG**，未缩放、裁边或冒充高清母图。[新图来源核验](evidence/2026-11-29/new-image-lineage.json)通过 2/2：输入哈希、确切请求、原件及 PNG 像素一致；所有人类／高清／生产批准仍 pending/false。请求与结果在 `evidence/2026-11-29/{blood-night-v13,imperial-city-v3}-{request,result}.json`。
- Parfit 在 v11 布局原稿发现正殿多边形圈入倒木见证点 `(500,447)`；Hubble 新建 [r2](evidence/2026-11-28/blood-night-v11-layout-review-r2.json)，保留旧稿。主代理[几何验证](evidence/2026-11-29/layout-r2-verification.json)与[独立关闭复核](evidence/2026-11-29/layout-r2-independent-closure.md)确认仅移除条带内 1,312 个像素中心、无新增区域，其他场地与路线不变。两处门楼断点仍为 null，五个检查点及路线净空均 ambiguous。原结构 PASS 从未验证图像语义或实际可达。
- Hubble [独立检查构建器](evidence/2026-11-29/review-builder-independent.md)发现同尺寸跨章图片可误挂为“生成原件”；修复增加章／版本／日期归属约束，保留 RED 后 **11/11 GREEN**，旧 v2/v3 JPEG 原件兼容。[修复记录](evidence/2026-11-29/review-builder-original-binding-fix.md)保留字面证据。
- 审阅页新增按章隔离的修订意见和 v11 r2 路线叠图：四场、六条主路、一条支路、两个未连接虚框、五个检查点。线条只表示草案，不画穿屋顶的虚假连接。最终构建成功，[无头 QA](evidence/2026-11-29/review-page-revisions/review-page-qa.json) **6/6 PASS**：十张原图、十三个修订候选（首章十二版＋皇城一版）、原尺寸／哈希／独立意见／r2、390px 无溢出、空署名拒绝和跨章 v3 合成导出。合成 Blob 拦截且未保存为人工提交；截图已实际查看。加入 v13 和局部关闭链接后的[原件归属集成复测](evidence/2026-11-29/review-builder-integrated.stdout.txt)仍 **11/11**。
- 真实用户／美术审批仍 pending，C03 首次玩家仍 **0/5**。完整 A–G 依赖不变。仅使用文件、CLI、内置图像工具及独立 profile 无头验证，不操作桌面或已有浏览器。详见[本日执行记录](execution-2026-11-29.md)。

## 前序增量：首章 v2–v12 与独立复核

- v2（1024²）改善钟楼地面与排水线，但误删东亭；v3（1024²）恢复东亭却回退钟楼与山门出口，作为失败候选保留。
- v4（1254²）恢复东亭并保住钟楼空地；v5（1254²）补出可辨认的药畦、宽浅色步道和外沿细沟。[v4/v5 独立复核](evidence/2026-11-28/visual-review-01-v4-v5-independent.md)仍指出东门偏北／窄、山门东口瓶颈、南阶平台和混合俯视问题。
- v6（1254²）压平屋顶和崖壁侧面，但南阶边线再次连续；v7（1254²）去掉阶梯右侧边线，未按请求完整画出“上下两段阶梯之间的平坦平台”，须继续核对连接与高差，不能宣称精确修复。
- v8（1254²）实际补出上下两段阶梯之间的空白平台，右侧细边线仍待核对；v9（1254²）尝试扩大东门却误删亭北侧墙，下方目标墙段仍存，作为回退版保留。之后 v10 以 v8 为基础修订，不能把“最新”当“最好”或人工批准。详见[v8 独立复核](evidence/2026-11-28/visual-review-01-v8-independent.md)、[v9 独立复核](evidence/2026-11-28/visual-review-01-v9-independent.md)。
- v10（1254²）从 v8 正确缩短东南短墙并扩大亭下开口；v11（1254²）清除南阶平台右侧细线，独立复核确认 T 形连接可读；v12（1254²）减少三处侧视，但独立复核确认误删两组院内物件，见本日增量。不能把生成结果当作艺术通过。
- 原始文件、确切提示词、输入／输出哈希、实测格式与尺寸分别保存在 `evidence/2026-11-28/blood-night-v{3..12}-{request,result}.json` 和[版本目录](../../design/validation/ink-maps-2026-11-20/revisions-2026-11-28/)。JPEG 原件另存等 RGB 的 PNG；没有插值、裁边或覆盖旧图。1254 不能被 4 整除，这些图不是可直接交付的 4×4 母图，也未获高清批准。
- 主智能体修图／集成；Parfit 独立审 v3、v7、v8、v11；Feynman 独立审 v4–v6、v9、v10；Hubble 完成 v12 独立复核、逐版审阅包改造及 v11 原始／r2 布局草案，Parfit 独立复核布局并发现倒木交叠。Feynman 的 v12 任务曾两次终态断流，由 Hubble 接替，不把失败任务算成已完成复核。Agent 静态观察不能代替真实用户／美术批准。旧 4K／遮罩／运行报告只绑定原图，不转移到新版本。
- 真实用户／美术意见仍 pending；C03 首次玩家记录仍为 0/5。M01–M04 通过前不进入 B–G 实装。继续使用文件、CLI、隔离无头验证，无桌面或现有浏览器操作。
- [文件来源链](evidence/2026-11-28/image-revisions-lineage-v12.json) 已核对 v3–v12；前一版[审阅页 QA](evidence/2026-11-28/review-page-revisions-v12/review-page-qa.json) **5/5 PASS**，覆盖当时十一版图片、原十图、独立意见与拦截式合成导出、窄屏和空署名拒绝，当时 v12 独立复核 pending。该报告绑定旧包，不能代表本日新增内容。没有真实审阅提交，也没有把文件核验记作地图生产通过。
- [v11 布局结构验证](evidence/2026-11-28/blood-night-v11-layout-verification.json) **PASS**：4 个场地、6 条主路线、1 条支路、2 个保留断点、5 个检查点和 12 个序列节点均绑定 v11 哈希且坐标在 1254² 图内；所有净空、可玩性、出生、碰撞、运行和人工审批状态仍保持 `ambiguous`/`false`。该检查只验证数据边界，不证明路线不穿屋顶或实际可达。

## 历史修图失败与恢复（原件保留）

内置服务曾返回 503／502，以及 [429 / quota exceeded](evidence/2026-11-28/imagegen-user-requested-retry-01.json)、[401 / authentication_error](evidence/2026-11-28/imagegen-user-retry-auth-01.json)、[400 / User location is not supported](evidence/2026-11-28/imagegen-explicit-user-retry-location-400.json)，各次无产物／运行句柄。401 当时提示 `Antigravity is signed out (invalid_grant); sign in again from magpie`；429 尾部截断按原样保存。这些是已保存的历史响应，不是当前服务状态。之后用户授权重试，成功生成 [v2 与来源](evidence/2026-11-28/imagegen-user-retry-success-01.json)。v2 完成时 goal 仍 blocked；用户随后恢复，新一轮 active 如上。没有自动修改人工审批或把成功出图当作 M01 通过。

## 最新增量：原始多边形审计与双人物候选运行

- Parfit 扩展生产门槛到显式 `mask-intersect-polygons`：逐像素中心判定与实际运行时一致，不用 bbox 代替多边形，不裁边、不加容差；保留 2 项 RED，初版 **98/98**。与实际提取器对照 448 个像素位置及 14 类无效几何输入。Hubble 独立复核再发现深度锚底边误拒与 clamped 字节数组兼容问题，另保留 2 项 RED 后修复，最终 **119/119**，原测试完整保留。见[协议](evidence/2026-11-28/polygon-gate/README.md)及[审查修复记录](evidence/2026-11-28/polygon-gate/review-fix/README.md)。
- Feynman 独立扫描原生与 4K 原遮罩，并对全部 16 片执行严格提取：**1,228 个未归属白像素、0 重复归属、8 片拒绝**。原因是最近邻复制父像素中心标签与放大后多边形的细像素中心采样不同；另有 1,216 个多边形内黑点，两种采样总差异 2,444。所有源资产保持原字节，不自动删白或补白。见[完整审计](evidence/2026-11-28/polygon-audit/REPORT.md)。
- 主智能体在 DEV 候选场景增加第二个独立人物，Tab 切换真实键盘控制，分别按脚底 Y 排序。双人物真实往返及相互换位检查 **8/8**，原单人物检查 **6/6**；都是单一候选屋檐的实际 sprite／image 显示深度观察，不能代表逐像素视觉、全类型、碰撞或生产出生验收。见[最终双人物报告](evidence/2026-11-28/dual-actors/runtime-02/browser-verification.json)与[独立审查](evidence/2026-11-28/dual-actors/independent-review.md)。首次报告保留；最终报告修正了夸大为“隐藏”的检查名称，绑定本地输入哈希并核对运行前后不变。
- 集成回归：**51 套／499 项 Jest、类型检查、生产构建通过**，既有 chunk 体积警告保留。本次 `src/` 仅 DEV 候选场景变更；旧游戏入口、`public/` 和存档实现保留。此前“src 全未改”只描述早期增量。
- 继续使用 CLI、文件与独立 profile 的隔离无头测试；`server.open:false`，不使用 Computer Use、桌面或现有浏览器控制。审阅包仍全部 pending，五名真实首次玩家仍是后续 C03 门槛。当时修图失败见[原始记录](evidence/2026-11-28/imagegen-permission-resume-01.json)，文件名不代表本轮已操作桌面。

下一步以[当前审阅包](review-2026-11-28/index.html)逐项处理首章剩余空间与十图风格问题，取得真实用户／美术审阅并确定世界范围与批准高清母图；之后才制作最终分辨率遮罩和独立碰撞／出生数据。已有候选证据可复用，不将灰盒数据搬到彩图上。

**历史：多边形增量后的第 2 轮继续核对**：上一轮为有效进展；本轮未发现新人工提交或修订母图。再试首章修图返回终态 **503 / No available channel**，无产物／句柄，见[字面失败](evidence/2026-11-28/imagegen-post-polygon-continuation-02.json)。当时 gate 对候选仍为技术 passed、生产 waiting、43 项问题，退出 1。无可继续轮询的运行任务；当轮分类为 no progress，goal 仍 active，未沿用更早 blocked 轮数。首次玩家门槛仍在 C03。

## 2026-11-28 恢复执行

- 初始检出 `feat/mvp-implementation`，工作区干净；`git fetch --prune origin` 后确认远端 `codex/story-campaign` 仍为 `9ca4c6b0`。已建立本地同名跟踪分支。未覆盖已有修改。
- 用户明确重新启动，已创建完整 A–G goal。复用 A01/A02；**第一个未完成项仍为 M01，M01–M04 未验收，不提前进入 B**。下文 11 月 20–23 日记录保留为历史，不把旧 paused 或 active 描述当当前状态。
- 多智能体分工：主智能体处理首章空间审阅、文件审阅页与集成检查；Hubble 独立审阅 02–10 九张当前候选；Parfit 实现生产门槛与假通过风险测试；Feynman 修正跨 PC 的独立无头浏览器启动及证据目录。源码、美术原图和既有失败记录复用。
- 首章实际看图后记录四处空间缺口：正殿东侧钥匙门、山门到药圃的排水沟／下撤连接、钟楼安全交战地面、南阶出口。既有灰盒与彩图布局不同，原生标注的穿墙路线继续保留为失败证据。见[首章审阅](evidence/2026-11-28/visual-review-01.json)。
- [本轮审阅包](review-2026-11-28/index.html)包含十张原图、哈希、首章独立标记和 4K 试片，允许真实用户／美术填写并导出意见；默认全部 pending，导出也不自动标生产完成。由 `node tools/build-campaign-review.mjs` 可重建。
- 使用内置 imagegen 尝试首章修订，实际返回 **HTTP 503 / No available channel**，无产物。与历史 429 分开记录，提示词及字面错误在[本轮失败记录](evidence/2026-11-28/imagegen-blood-night-v2-attempt.json)。没有用脚本涂改原图冒充生成结果。
- 新增 `tools/campaign-production-gate.mjs` 将图片、世界范围、人工审阅、高清／遮罩来源、独立碰撞／出生和运行覆盖绑定哈希。真实候选技术切片可通过、生产仍 waiting；人工身份和原始记录真实性仍须核实，哈希不等于真实参与。至少五名真实首次玩家属于 C03 独立门槛。
- 本机新运行：灰盒 **17/17**、候选单屋檐 **6/6**、旧样板长回归 **20/20**，均零页面诊断；候选不据此升级生产。此前灰盒与旧样板 FAIL 报告保留，未断言旧失败唯一根因。
- 验证与最终状态汇总在[本轮执行记录](execution-2026-11-28.md)。没有使用 Computer Use 或接管现有浏览器会话。首次启动 Vite 继承 `server.open: true`，可能自动打开桌面页；发现后停止所属服务并以 `open: false` 重启，后续使用 `tools/serve-acceptance.mjs` 明确禁止自动开页。没有操作可能打开的页面，完整偏差记录保留。

## 历史：2026-11-23 停工时的目标与顺序

用户于 2026-11-23 要求停止 goal、保存并 commit/push；管理工具已确认状态 **paused**，自动推进停止，不标为工程完成。停工前实际读取状态为 blocked；此前文档的 active 描述已经过时。范围保留完整 A–G：恢复后先完成统一水墨地图验证与首章地图生产样板，再交付四 Boss 首章、五分钟体验／心诀组合／新版进度，依次实施后九章和终战。旧结果及失败证据仍保留，不在此次停工继续实现新功能。

用户追加要求：实施保持在项目目录、CLI 与隔离无界面测试进程中，不使用 Computer Use 操作用户桌面或现有浏览器会话。测试沿用独立 Chrome profile，最终浏览器检查串行运行。

已验 A01、A02 和地图工具直接复用，不重写。当前先落实 M01「先定可玩空间，再生成图」：独立灰盒可以继续实施；高清生产、逐像素遮罩、Boss 实战和五位真实新玩家时长仍分别保留验收门槛。

## 当前增量：首章故事空间灰盒

开发运行 `pnpm dev --host 127.0.0.1`，打开终端给出的本地地址并附 `?campaignLab=1`。普通 URL 仍进入旧标题，正式构建不开放该参数。

WASD／方向键行走，F／E 看附近 NPC 或 Boss 开场白，Enter 收起，R 回起点，M 切全图／随行，Esc 返回。横屏下方提供相同的触控操作。

`blood-night-graybox-v1` 使用独立几何坐标：南坡山道 → 染血山门 → 藏经楼 → 断钟楼 → 正殿，另设药圃往返支路和正殿回药圃、伤员下撤山道。四处 Boss 场地对应罗回、段素、阿阙与沈既明，四个歇脚点和阿禾／胡杏娘落点单独配置。8192² 仅是待玩测的世界尺寸，不与 1024² 位图或旧版首章混用。

本增量有实墙、门洞、碰撞半径、镜头、触控和对白。它没有提交 Boss 战果、开排水沟、敲钟或持钥匙开门；胡杏娘标为待剧情。旧角色暂用于观察镜头，人物水墨统一仍待美术验证。

| 智能体 | 本轮职责 |
| --- | --- |
| 主智能体 | DEV 入口、真实浏览器路线／触控／旧入口验收、中文记录与接线回滚 |
| baseline_contract | 独立灰盒配置、移动、引用与实体可达校验、失败／通过测试 |
| ink_maps_05_07 | 独立 Phaser 灰盒场景、世界/UI 相机、真实键盘与触控对白 |
| quality_review | 只读独立审查、复现几何与输入问题 |
| map_pipeline | M02 高清生产前的实际磁盘统计与内存预算 |
| ink_maps_08_10 | 仅一次终章生图服务复核，保存 429 字面返回 |

## 验证进度

- 最终源码完整单测：`pnpm test --runInBand`，49 套／478 项通过，退出码 0，详见[最终 Jest](evidence/2026-11-20/restart/final-jest.txt)。`pnpm typecheck` 退出码 0；生产构建 85 modules、退出码 0，仍有既存的 500 kB chunk 提示。地图工具 27 项另有独立日志。
- 旧菜单抽卡回归先以同一个原生 Enter 对象被重放为 RED，再接入实例 `WeakSet` gate。四项 gate 单测、独立浏览器同一轮 Enter/X 输入及另一个新 Enter 恢复行囊均通过；[短浏览器证据](evidence/2026-11-20/restart/menu-input-green.txt)。Gate 按原生对象去重，不按墙钟去抖。
- 空间子项在最新串行浏览器验收 **17/17 通过**：四处遭遇开场白及安全点、真实键盘行走／归位、实墙碰撞、阿禾对话停步、正殿经药圃到下撤出口、默认旧标题、横屏触控及零诊断。最终日志和截图在[灰盒浏览器证据](evidence/2026-11-20/restart/graybox-browser-final-serial/)。早先一次全图运行于第 14 项遇到 CDP 超时，未覆盖此最终独立串行结果。
- 新增的生产构建入口以独立 preview 和 headless Chrome 检查；可视截图在[生产标题](evidence/2026-11-20/restart/production-entry-verified.png)，报告无开发 inspector、零运行时诊断，画面熵为 4.6877；dist 的运行 JS 中 `CampaignMapLabScene`、`blood-night-graybox-v1`、`campaignLab` 均不存在。验证脚本首版在纹理上传前截出空白，保留该探测文件，最终改为等待纹理并检测截图非空后重跑。
- 本轮旧首章 24 场长浏览器复测**未通过**：到第 8 场「竹影守卫」死亡，报告仅 7 项通过，命令退出码 1。它不是旧的抽卡挂起问题；独立审查认定已有终态快照不足以定位唯一原因，所需动作／状态追踪还未收集。[失败报告](evidence/2026-11-20/restart/legacy-browser-final/browser-verification.json) 保留；不可引用旧 A01 的 20 项基线通过记录替代这次结果，也不能将本次长回归写成通过。
- 本地高清环境只读盘点未找到已安装的学习型超分工具／推理运行时；Intel UHD Graphics 驱动为 32.0.101.6733，真实可用显存和推理后端仍未测。没有下载、安装、推理或发起图像服务请求。沿用[已测磁盘与像素预算](map-production-budget.md)，M02 仍待选工具并做单章高分辨率试验。

![生产构建仍进入既有标题界面](evidence/2026-11-20/restart/production-entry-verified.png)

证据目录：[restart/](evidence/2026-11-20/restart/)。实现决策见 [ADR-012](../../docs/architecture/adr-012-campaign-spatial-graybox.md)。

## 图像服务与生产门槛（截至 2026-11-21）

11 月 20 日的 HTTP 429 与“九张图、缺终章”是历史快照，不代表当前资产状态。11 月 21 日索引已有十章候选，审图对象见 `evidence/2026-11-21/map-candidate-review-2026-11-21.json`；《裂关》更新到 v5 候选。索引仍标明用户审批 pending、全部生产审批 false、运行时地图验证 false；《孤城》《黑市》《纸城》《裂关》还有严格俯视、三小一大布局或路线复核缺口。M01 未通过，M02–M04 仍未通过；不以候选图、原生切片、灰盒或候选运行图层代替生产图。

11 月 21 日已有 Real-ESRGAN x4 CPU 的 4096² 首章输出与 16+16 技术导出，但推理记录未保存子进程退出码；遮罩是 1024 候选最近邻放大，不是生产遮罩。独立碰撞／出生草案也未以批准地图坐标重验。它们只提供试验材料与预算依据，等待美术／用户审阅及真实图像空间重标后才可升级。

## 历史恢复说明（2026-11-23停工快照，当前状态以上方为准）

先收集并处理地图审阅门槛：用户／美术需要逐章确认统一水墨风格和章节空间；之后锁定《血夜》真实世界范围，并在批准母图上重做独立碰撞、NPC 出生锚、遮挡组和切片遮罩，再跑 M02–M04 正式场景验收。候选深度实验已证明 Phaser 可按脚底 Y 正反排序，但不声称生产通过。原灰盒复测在路线末段失败；停工核对又找到后续 `graybox-route-smoke-settled` 的 17/17 PASS 报告，两者均保留，不能删除失败或将其唯一根因写成已确认。B–G 仍按计划依赖待开工，首次玩家样本必须由至少五名真实玩家参与，不能用自动脚本代替。

```text
继续读取 tasks/campaign-refactor/active-execution.md、plan.md 和 todo.md。
自动 goal 已停止（paused），需要用户在另一 PC 明确开始后续工作；完整 A–G 范围不缩减。
复用 A01/A02 与地图工具；保持旧标题和旧存档。
DEV 的 ?campaignLab=1 是独立空间灰盒，只用真实键盘/触控验收。
不要把灰盒、候选多边形或1024原生切片等同生产高清地图或M04通过。
按证据完成M01–M04后再推进B–G，每章三小一大，地图与人物统一宣纸水墨。
```

## 2026-11-21 增量：候选图层深度运行验证

为验证已有 Phaser 纹理切片／前景提取是否能按角色脚底深度切换层级，增加仅 DEV 动态导入的 `?campaignTileLab=1` 入口；普通入口仍到旧标题，生产 JS 中不含 tile-lab 场景、检查器或 URL 参数。第一次运行 `node tools/verify-map-tile-lab.mjs` 以退出码 1 超时，原因是验证器请求的 tile-lab 参数此前未在 `main.ts` 接线。增加独立路由后重跑，6 项全部通过：16+16 候选资源加载、真实方向键四向移动、角色在候选屋檐深度锚前后及反向返回时 Phaser 实际 depth 顺序翻转、无浏览器诊断。最终报告与四张截图在 `evidence/2026-11-21/map-tile-lab-candidate/`；报告保留首轮失败与最终 PASS 状态。

候选报告同时确认：4096×4096 母图／遮罩仍是待审预览，遮罩由最近邻放大；该场景没有生产碰撞注册，出生位置只是布局演示。此证据只证明候选深度穿越技术子项，不证明真实高清母图、正式遮罩、独立碰撞、生产出生锚、主支路可达或 M01–M04 完成。M01 十章审图／用户审批仍待办，M02–M04 与 B–G 顺序保持未通过，不提前进入 B01。

本增量改动：`src/main.ts`（DEV 动态路由）、`tasks/campaign-refactor/todo.md`（记录候选运行子项，不勾选 M04）。验证：候选 headless 脚本 6/6、`pnpm exec jest tests/unit/level/campaign_occlusion_test.ts --runInBand` 15 项、`pnpm test --runInBand` 51 套／499 项、`pnpm typecheck`、`pnpm build` 均退出码 0。生产构建仍有既存大于 500 kB 的 chunk 警告。未使用桌面／现有浏览器控制，未提交。

同日重新串行运行原 `tools/verify-campaign-graybox.mjs` 的附加回归在第 12 个路线检查前失败：已有 11 项通过（默认入口等最终项尚未执行），角色从钟楼往药圃路线在目标 `(6100, 5100)` 附近停滞于 `(5809.881, 5097.140)`，命令退出码 1，零浏览器诊断。完整失败报告与已采集截图在 `evidence/2026-11-21/graybox-route-smoke/browser-verification.json`。这次观察不足以断言是关卡碰撞或输入原因；先前 `17/17` 仍是其原始验收证据，但当前复测不通过，不删除或覆盖任何旧报告。

## 2026-11-23 停工保存与跨 PC 交接

- 自动 goal 的真实工具状态为 `paused`；保存动作不等于 M 或十关重构完成。此轮不继续生图、Boss 实现或后续章节。
- 重新打开已有证据确认：候选墨色角色图层报告 PASS 6/6、零诊断；灰盒原短按运行 FAIL 11 项，另有后续 settled 报告 PASS 17/17；旧首章长回归仍 FAIL 7 项／第八场死亡。此次不重新运行浏览器，也不抢占用户桌面。
- 地图候选索引保留《裂关》v6 的未通过结论及 v5 旧图；《黑市》登记已有 v3 待审候选；《皇城》v2 仍为未入选负向试验。修复《皇城》来源记录中被截断的 RGB SHA-256，实际 JPEG／PNG 像素重新核对，不修改图片。
- 原高清源、32 张 4K 技术切片、原生切片、提示词、来源、单测与运行成功／失败报告一并保存。113 个游戏源码文件的字节哈希在保存前冻结，后续检查须完全一致。
- 当前验证命令、字面 stdout/stderr、退出码与复现入口放在 `evidence/2026-11-23/pc-handoff/`；最终结果见[交接记录](handoff-2026-11-23.md)。历史四角色工件与回滚限制也在那里列明。
