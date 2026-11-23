# 《无归》 No Return

> 刀出无归，人去无还。

使用 **Phaser 3 + TypeScript + Vite** 开发的俯视角武侠动作游戏。核心是“一击必杀、武器会损坏、断刀后夺刀再战”。当前程序以**手机横屏 H5** 为主要交互形态，同时支持桌面浏览器键盘操作。

**2026-11-23 跨 PC 检查点：** 十关重构工作保存于 `codex/story-campaign`；用户要求停止自动 goal，工具状态为 `paused`，不是工程完成。继续开发先读[交接记录](tasks/campaign-refactor/handoff-2026-11-23.md)和[当前执行记录](tasks/campaign-refactor/active-execution.md)。A01/A02 复用已验结果，M01–M04 与 B–G 仍未验收；候选图、灰盒和 4K 技术试片不是生产交付。

## 现在开发到哪了？

**截至 2026-11-13：第一章《血夜》已扩展为六段、24 场的可通关切片，并接入心诀组合与可选彩蛋；第二至六章仍是原型，还不是六章内容齐备的完整游戏。**

既有扩图样板：**南山门 → 竹影道 → 演武坪 → 藏经阁 → 问心阶 → 正殿**，地图 21600×4400、面积扩大 3.6 倍；18 栋建筑可进入阅读遗闻，五位小 Boss 有靠近出场对白。保留 24 场顺序遭遇、六次免费三选一、九张心诀与三系组合、三处可选彩蛋。先读[第一章体验说明](docs/CHAPTER_ONE_PLAYTEST.md)，再看[项目现状](docs/PROJECT_STATUS.md)、[继续开发指南](docs/DEVELOPMENT_GUIDE.md)及[院落探索规格](design/gdd/chapter-one-exploration.md)。

| 已有功能 | 当前边界 |
| --- | --- |
| 普攻、重斩、突进斩、闪避、格挡/弹反、一击必杀 | 核心逻辑已有测试；手感和平衡仍需玩测 |
| 长刀、短刀、双刀、长枪、重刀；耐久、断裂、掉落、拾取与替换 | 武器差异已接入；长枪不支持格挡/弹反 |
| 首章六段布局、竹刺、检查点、心诀抽卡和组合、三处彩蛋、师兄决战 | 当前逐个交战；第二至六章没有套用首章完成声明 |
| 中文引导、首领读招、暂停/音量、死亡原因、通关结语 | 尚无多结局与完整设置页；歇脚点是本次会话状态 |
| 方向动作帧、刀光、残影、命中停顿、相机反馈与音频接线 | 角色共享基础动作表；音画还需统一打磨 |
| 浏览器保存已完成章节和解锁进度 | 不是战斗中途存档，也不是云存档 |

## 第一次了解项目，按这个顺序读

1. **[项目现状（中文）](docs/PROJECT_STATUS.md)**：已有、部分完成、待做、实测结果和文档冲突。
   - 想先玩：**[第一章体验说明](docs/CHAPTER_ONE_PLAYTEST.md)**，含路线、操作、失败与通关说明。
2. **[继续开发指南（中文）](docs/DEVELOPMENT_GUIDE.md)**：代码地图、修改入口、建议顺序与验收方式。
3. **[游戏总体设计](design/gdd/game-concept.md)**：世界观、六章故事、最终愿景；它不是当前功能清单。
4. **[系统设计索引](design/gdd/systems-index.md)**、[美术规范](design/art/art-bible.md)：系统规划与视觉方向。
5. **[测试说明（中文）](tests/README.md)**、[冒烟检查（中文）](tests/smoke/critical-paths.md)：每次改动后如何检查。

## 本地运行

建议使用 **Node.js 22.12+ 的 22.x 版本**和项目固定的 **pnpm 11.15.1**。本次实际验证环境为 Node.js `22.23.2`、pnpm `11.15.1`。

在仓库根目录执行：

```powershell
node --version
pnpm --version
pnpm install --frozen-lockfile
pnpm dev
```

默认访问 [http://localhost:5173/](http://localhost:5173/)。在“章节选择”中进入第一章；资源就绪后可点击“启程”或按 Enter 跳过序幕。进场先显示操作说明，确认前敌人和机关都不行动。已通关时标题页另有“重玩第一章 · 样板”。

若环境通过 Corepack 管理 pnpm，可先执行 `corepack enable`，或使用 `corepack pnpm install --frozen-lockfile`、`corepack pnpm dev`。保留 `pnpm-lock.yaml`，不要混用另一套锁文件。

### 操作方式

| 动作 | 键盘 | 触控 |
| --- | --- | --- |
| 移动与朝向 | WASD / 方向键 | 左侧虚拟摇杆 |
| 普通攻击 | J | 斩 |
| 重斩 | K | 重 |
| 突进斩 | Q | 突 |
| 格挡 / 时机弹反 | L | 格 |
| 闪避 | Space | 闪 |
| 拾取 / 替换附近武器 | E | 拾 |
| 心诀 / 行囊 / 待选抽卡 | C | 左上角“心诀” |
| 路线 / 彩蛋线索与回忆 | M | 左上角“拾遗” |
| 探查附近彩蛋 | F | “探查”按钮 |
| 候选选择 / 换签 | 1–3、左右键 / Enter、R | 卡面 / 对应按钮 |
| 暂停 / 继续 | Esc | 左上角暂停按钮 / 面板按钮 |
| 确认引导 / 重试 / 重玩 | Enter | 面板主按钮 |

当前朝向跟随移动方向，不是鼠标瞄准。使用键盘后触控按钮会收起，切回触控可重新显示。手柄已有设备类型和字形定义，但尚未看到实际采集输入并接入战斗的实现。

## 常用检查命令

```powershell
pnpm test --runInBand
pnpm typecheck
pnpm build
pnpm preview
```

扩图版本地结果：**45 套测试 / 418 个用例通过，完整浏览器 20 项检查通过**。类型检查、构建、回滚与实际快跑计时见[项目现状](docs/PROJECT_STATUS.md)和证据报告。浏览器验收使用真实键盘/触控推进，不直接修改战斗状态。

保持开发服务器运行后，可复跑：

```powershell
$env:ACCEPTANCE_URL = 'http://localhost:5173/'
pnpm test:chapter-one
```

默认需要已安装 Chrome（可用 `CHROME_PATH` 指定路径），产物写入 `tests/evidence/chapter-one/`。核心素材随项目分发，不再从第三方素材站加载。真机手感、长时性能与音频听感仍需玩家玩测；详见[测试说明](tests/README.md)。

## 目录速览

| 目录 | 用途 |
| --- | --- |
| `src/scenes/` | 真正在运行的 Phaser 页面与战斗装配 |
| `src/gameplay/`、`src/core/` | 玩家、战斗、武器、AI、输入、帧时钟与事件等逻辑 |
| `src/config/` | 章节、武器、敌人、操作、音画参数 |
| `src/data/`、`data/`、`public/art/` | 资源清单、地图碰撞/摆放数据、本地美术 |
| `tests/` | 自动化测试、检查清单、历史截图证据 |
| `design/`、`docs/architecture/` | 游戏设计与架构决策 |
| `production/` | 历史任务、阶段门记录和工作日志 |
| `.claude/` | 开发工作室工具模板，不是游戏运行代码 |

## 原模板说明与许可证

仓库基于 Claude Code Game Studios 工作室模板。原英文 README 已原样保留在 [README.template.en.md](README.template.en.md)，供查阅其代理、技能和工作流；运行游戏不依赖启动这些代理。

许可证见 [LICENSE](LICENSE)。
