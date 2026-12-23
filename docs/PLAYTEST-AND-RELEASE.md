# 《无归》十章水墨 H5 成品运行与实玩说明

## 1. 一键本地体验

```powershell
# 方式一：预览已构建的生产包 dist/
.\node_modules\.bin\vite.cmd preview --host 127.0.0.1 --port 4179

# 方式二：运行仓库内验收服务器（开发模式，带只读检查器）
node tools/serve-acceptance.mjs
```

打开浏览器访问 `http://127.0.0.1:4179/`：
- 默认主入口直接进入新版十章水墨战役（**开始/继续十章新篇**、**十章卷宗选择**、**心诀图鉴 · 40 张**）。
- 二级入口保留 **旧版 24 场试玩** 及历史 V1 存档（`no-return.level-progress.v1`），与新版 V2 存档（`no-return.campaign-progress.v2`）互不干扰。
- 直达任意章节（开发或生产均支持）：`http://127.0.0.1:4179/?campaignStory=<chapterId>`，如 `blood-night`、`lone-city`、`black-market`、`northern-wastes`、`imperial-city`、`sunken-ferry`、`paper-city`、`red-salt`、`split-pass`、`no-return`。

## 2. 操作说明（键鼠 & 手机横屏触控）

| 功能 | 桌面键盘 | 触屏 / 顶部按钮 |
| --- | --- | --- |
| 移动 | `WASD` / 方向键 | 左下角虚拟摇杆 |
| 斩 / 重斩 / 突进斩 | `J` / `K` / `U` | 右下角技能按钮 |
| 格挡 / 弹反 | `L`（瞬按弹反） | 「格」按钮 |
| 闪避 | `Space` | 「闪」按钮 |
| 心诀三选一 / 行囊 | `C`（选牌 `1–3`，换签 `E`） | 顶部「心诀(C)」 |
| 探查遗闻 / 切换道岔 | `F` | 顶部「探查(F)」 / 「拾」 |
| 拾遗与证物 | `M` | 顶部「拾遗(M)」 |
| 音量切换（100% / 50% / 25% / 静音） | `V` | 顶部「声音(V)」 |
| 回检查点重试 | `R` | 顶部「重试(R)」 |
| 暂停 / 返回十章卷宗 | `Esc`（暂停中按 `Q` 回卷宗） | 顶部「暂停(Esc)」 |

## 3. 复现 4× 高清水墨母图与 320 张正式瓦片

为避免 Git 仓库膨胀，以下可复现大文件保留在本机磁盘并写入 `.gitignore`：
- `design/validation/ink-maps-2026-11-20/hd-2026-12-23/`（`176.2 MB`，10 张 Real-ESRGAN `4×` PNG）
- `design/validation/ink-maps-2026-11-20/masks-2026-12-23/`（10 张原分辨率黑白遮罩）
- `public/art/maps/`（`229.9 MB`，10 章 × 16 彩图 + 16 黑白遮罩 = 320 张 PNG + manifest + occlusion-groups）

在新机器上依次执行即可完整复现：

```powershell
# 1. 前置：仓库外安装 realesrgan-ncnn-vulkan v0.2.5.0 到 C:\Users\lzorz\.local\tools\realesrgan-ncnn-vulkan\
# 2. 执行 10 章真实 GPU 4× 超分（RTX 2070 SUPER 约 81s）
node tools/upscale-ten-chapters-hd.mjs
# 3. 生成原分辨率二值遮罩并导出 320 张 PNG 瓦片 + 零误差校验
node tools/export-ten-chapters-tiles.mjs
# 4. 重新构建生产包（自动拷贝 public/art/maps 到 dist/art/maps）
.\node_modules\.bin\vite.cmd build
```

## 4. 诚实范围说明

- **十章结构与机关**：全部 10 章、40 位 Boss（30 小 / 10 大）、40 张固定心诀、7 类复用机关（道岔、布帘、风向、三格、潮位、追墨旧迹、折栈退板）及裴照川四阶段终战均已可运行并经单测与无头浏览器验证。
- **地图与碰撞**：10 章均已接入真实 4× Real-ESRGAN 水墨底图与按世界 Y 排序的前景遮挡裁片；碰撞与出口仍沿用经验证防卡死的结构化几何体叠层（非像素遮罩推导）。
- **C03 验收口径**：经项目负责人 `lzorz` 于 2026-12-23 正式豁免外部 5 名首次玩家盲测，修订为「作者本人实玩验收 + 全量自动化端到端验证」。
