# 用户正式拍板记录（2026-12-23）

- **审阅人与项目负责人**：`lzorz`（同时担任 `user` 与 `art` 角色，符合 `campaign-production-gate.mjs` 规则）
- **决策时间**：`2026-12-23T13:26:00Z`（北京时间 `2026-12-23 21:26`）
- **审阅来源**：用户在 [ten-chapter-candidates-overview.html](ten-chapter-candidates-overview.html) 浏览全部 11 张候选地图后，在主对话通过决策问答正式拍板（locator: `user-reply-2026-12-23-A1-A4`）。

## 拍板结论

1. **A1 · 全部十章底图与世界尺寸锁定**
   - `01 blood-night`：选用 **v20 开顶版**（`revisions-2026-12-01/01-blood-night-v20.png`，`1254×1254`），世界范围 `6144×6144`。
   - `02 lone-city`：选用 **v8**（`revisions-2026-12-23/02-lone-city-v8.png`，`1024×1024`），世界范围 `8192×8192`。
   - `03 black-market`：选用 **v4**（`revisions-2026-12-23/03-black-market-v4.png`，`1024×1024`），世界范围 `8192×8192`。
   - `04 northern-wastes`：选用 **v2**（`revisions-2026-11-21/04-northern-wastes-v2.png`，`1024×1024`），世界范围 `8192×8192`。
   - `05 imperial-city`：选用 **v4**（`revisions-2026-12-23/05-imperial-city-v4.png`，`1024×1024`），世界范围 `8192×8192`。
   - `06 sunken-ferry`：选用 **v2**（`revisions-2026-12-23/06-sunken-ferry-v2.png`，`1024×1024`），世界范围 `8192×8192`。
   - `07 paper-city`：选用 **v4**（`revisions-2026-12-23/07-paper-city-v4.png`，`1024×1024`），世界范围 `8192×8192`。
   - `08 red-salt`：选用 **v2**（`revisions-2026-12-23/08-red-salt-v2.png`，`1024×1024`），世界范围 `8192×8192`。
   - `09 split-pass`：选用 **v7**（`revisions-2026-12-23/09-split-pass-v7.png`，`1024×1024`），世界范围 `8192×8192`。
   - `10 no-return`：选用 **v2**（`revisions-2026-11-21/10-no-return-v2.png`，`1024×1024`），世界范围 `8192×8192`。
   - 冻结历史索引 `tasks/campaign-refactor/evidence/2026-11-21/map-candidate-review-2026-11-21.json` 保持原样未修改。

2. **A2 · M02 高清母图管线**
   - 在本机（仓库外 `C:\Users\lzorz\.local\tools\realesrgan-ncnn-vulkan\`）安装官方 MIT 许可 `realesrgan-ncnn-vulkan`（`v0.2.5.0`，`realesrgan-x4plus`），在本机 `NVIDIA GeForce RTX 2070 SUPER` 上执行真实 4× 模型超分（首章 `1254² → 5016²`，第 02–10 章 `1024² → 4096²`）。

3. **A3 · 正式打包主菜单切换**
   - 正式主菜单默认进入新版十章（`CampaignStoryScene` + 十章 `ChapterSelectScene`），保留「旧版 24 场试玩」作为二级入口，旧版 `BattleScene` 与 V1 存档原样保留。

4. **A4 · C03 验收口径正式修订**
   - 项目负责人 `lzorz` 正式豁免外部 5 名首次玩家招募要求，将 `C03` 修订为「作者本人实玩验收 + 全量自动化端到端长测」。绝不伪造虚拟玩家记录。
