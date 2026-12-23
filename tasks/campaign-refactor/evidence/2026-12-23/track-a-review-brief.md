# 轨道 A：M01 人类审阅裁定单与 M02 本机工具审计（2026-12-23）

**状态：全部十章 `userReview / artReview` 仍为 `pending`，`M01–M04` 未勾选。** 本页只整理既有事实与决策入口，不代签人类审批。

打开交互式总览：[review-2026-11-28/index.html](../../review-2026-11-28/index.html)

---

## 一、首章《血夜》定稿需裁定 2 项

1. **底图候选选择**（均 1254×1254 PNG，暂未获准，均不可直接均分 4×4）：
   - **外观版 `v13`**：[01-blood-night-v13.png](../../../../design/validation/ink-maps-2026-11-20/revisions-2026-11-29/01-blood-night-v13.png) — 保留屋顶全貌、恢复两组院内物件，但缺少开顶室内地面。
   - **开顶版 `v20`**：[01-blood-night-v20.png](../../../../design/validation/ink-maps-2026-11-20/revisions-2026-12-01/01-blood-night-v20.png) — 清掉南院残余石缝、五柱双架保留；中央带规整化及非目标屋面重画待你裁定。
   - **或选择定向再修 1 版**：把南门 33px 退让平台、供桌承灯面、东廊分圃/盖沟/转弯台、正殿中央封栅画入图面后再高清导出。
2. **世界尺寸拍板**（选其一，须能匹配最终 4×4 高清母图）：
   - `6144 × 6144`（与 `1254²` 比例及当前空间研究一致，推荐）
   - `8192 × 8192`（与当前独立灰盒 `blood-night-graybox-v1` 一致）
   - `4096 × 4096`（与既有 Real-ESRGAN x4 试验尺寸一致，体积最小）

---

## 二、第 02–10 章候选择要（来源：[visual-review-02-10.md](../2026-11-28/visual-review-02-10.md)）

| 章 | 当前版本 | 优先级 / 核心待修项 | 建议 |
| --- | --- | --- | --- |
| 02 孤城 | v7 | P1：部分小屋/仓房下侧厚边、两处小战区读形偏弱 | 先修后审 |
| 03 黑市 | v3 / **新候选 v4** | 新 v4 已转 90° 顶视并打通中央院；剩西院天平侧视图标感、线稿偏规整 | **待你审 v4**（见 [复核](visual-review-03-05-09-candidates.md)） |
| 04 北荒 | v2 | 留白与顶视基础最好，待补场地职责/出入口结构 | 可保留细化 |
| 05 皇城 | 原 / v3 / **新候选 v4** | 新 v4 消除斜墙并拉开 NE 大院层级；剩屋瓦排线偏制图（二修遇 503） | **待你审 v4**（见 [复核](visual-review-03-05-09-candidates.md)） |
| 06 沉渡 | 原候选 | P1：水陆潮位与大场地待分离 | 先修后审 |
| 07 纸城 | v3 | P1：粗边线笔触偏硬、场地层级不足 | 先修后审 |
| 08 赤盐 | 原候选 | P1：偏细密建筑图、盐壳可走带与井架待拆 | 先修后审 |
| 09 裂关 | v6 / **新候选 v7** | 新 v7 补齐三站区分与东西双回流；剩南台贴底边（二修遇 503） | **待你审 v7**（见 [复核](visual-review-03-05-09-candidates.md)） |
| 10 无归 | v2 | 留白与顶视基础较好，待补听证场职责与安全点 | 可保留细化 |

---

## 三、M02 本机工具就绪审计（2026-12-23 只读）

- **Node / Sharp**：`Node v24.21.0`，`sharp 0.35.3`。
- **管线与门槛测试**：
  - `node --test tests/tools/map-pipeline.test.mjs`：**27/27 PASS**
  - `node --test tests/tools/campaign-production-gate.test.mjs`：**119/119 PASS**
- **本地学习型超分工具**：本机 PATH **未安装** `realesrgan-ncnn-vulkan` / `waifu2x-ncnn-vulkan`（仅存在 WindowsApps `python.exe` 占位入口）。M02 正式高清化前需决定：在本机安装 Real-ESRGAN（补齐退出码/许可/画质复核）或采用其它经批准的高清母图导出方案。

---

## 四、你拍板后的锁定命令

已新增 [record-human-map-approval.mjs](../../../../tools/record-human-map-approval.mjs)（拒绝 `agent/codex/pending` 等占位署名）：

```powershell
node tools/record-human-map-approval.mjs `
  --role user `
  --reviewer <你的署名> `
  --at <ISO时间如2026-12-23T18:00:00Z> `
  --chapter blood-night `
  --map blood-night-v20 `
  --world-bounds '{"x":0,"y":0,"width":6144,"height":6144}' `
  --source design/validation/ink-maps-2026-11-20/revisions-2026-12-01/01-blood-night-v20.png `
  --record tasks/campaign-refactor/evidence/2026-12-23/track-a-decision.md `
  --locator 'user-reply-2026-12-23' `
  --out tasks/campaign-refactor/evidence/2026-12-23/approvals/01-user.json
```

收到你回复（例如：`首章选 v20 + 6144`，`03/05/09 优先修`）后，我会立刻记录你的真实决定并推进对应章节定向修图与 M02–M04。
