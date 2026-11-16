# 测试与验证说明

**引擎：** Phaser 3 / TypeScript 5
**框架：** Jest 29 + ts-jest，默认 Node 测试环境
**现状核对：** 2026-11-13，本地未提交改动包含 24 战首章扩展、心诀与彩蛋

## 当前基线

| 检查 | 结果 |
| --- | --- |
| `pnpm test --runInBand` | 扩图版 45 套测试、418 个用例通过；退出码 0 |
| `pnpm typecheck` / `pnpm exec tsc --noEmit` | 全量类型检查通过；退出码 0 |
| `pnpm build` | 构建成功；退出码 0；有大文件分块提示 |
| `pnpm test:chapter-one` | 最新双会话结果和断言数量见[项目现状](../docs/PROJECT_STATUS.md)与本轮浏览器报告 |

开发前的 9 个 TS2307 来自三个无运行消费者的 UI 草稿，已经按原字节归档到 `design/reference/ui-exports/`。没有新增空壳 API、缩小 tsconfig 范围、跳过或删除原有回归测试。

自动化用例通过不等于六章成品或真机质量签核。首章实际流程已有浏览器证据，音频听感与目标设备长时性能仍需单列。详情见[项目现状](../docs/PROJECT_STATUS.md)。

## 目录

```text
tests/
  unit/          纯逻辑与模块测试：公式、状态机、输入、碰撞、武器、章节等
  integration/   当前仅有说明；后续放跨系统与浏览器集成测试
  smoke/         手动关键路径清单
  evidence/      历史截图、验收记录和诊断数据
```

套件数包含 `tests/unit/example/` 中的早期示例。旧截图应按记录日期理解，不是每次修改后的新证据。

## 安装与运行

在仓库根目录使用项目固定的 pnpm 11.15.1：

```powershell
pnpm install --frozen-lockfile
pnpm test --runInBand
pnpm test:watch
pnpm test:coverage --runInBand
pnpm exec tsc --noEmit
pnpm build
```

本次 Node 为 22.23.2。Vite 8.1.5 要求 Node `^20.19.0 || >=22.12.0`，建议新环境使用符合要求的 22.x。若通过 Corepack 管理 pnpm，可使用 `corepack pnpm` 前缀。

当前 Phaser 和 Vite 已在 `package.json` 中；早期“只有测试工具、尚无运行依赖”的说明已经过时。旧环境的 npm/pnpm 路径问题也不应作为当前环境的默认结论。

只运行相关套件，然后再跑全量回归：

```powershell
pnpm test --runInBand tests/unit/weapon/weapon_swap_test.ts
pnpm test --runInBand tests/unit/level/level_progress_test.ts
```

## 首章浏览器验收（推荐）

先运行 `pnpm dev`，再在仓库根目录的另一终端运行：

```powershell
$env:ACCEPTANCE_URL = 'http://localhost:5173/'
pnpm test:chapter-one
```

`tools/verify-chapter-one.mjs` 使用隔离 Chrome 配置，实际键盘/多点触摸走完首章。开发构建仅暴露只读快照，测试不修改坐标、敌人死活或胜利标志。检查覆盖：

- 引导暂停、键盘动作、换刀、暂停输入/机关冻结与主音量。
- 24 场、六段路线的连续通关，近战/竹刺死亡、歇脚点重试、绕行与精英战。
- 18 栋建筑门洞与全部支路的碰撞可达性；浏览器真实进入三座建筑并读取遗闻，五位小 Boss 靠近后出场并冻结战斗。
- 六次唯一抽卡、候选重开/换签、三槽同系组合对真实动作的影响。
- 三处彩蛋的进度门控、唯一奖励、死亡保留与全收集结尾，以及不探索通关。
- 两刀连段、第一刀后仍守式、第二刀破绽、唯一通关与刷新解锁。
- 896×414 横屏双触点、旋转暂停、缓存后离线场景切换。
- 禁用 localStorage 时完整通关、未保存提示与会话内解锁。
- 两个隔离会话无控制台/网络错误，运行请求不访问第三方素材域名。

默认 Chrome 路径为 Windows 标准安装位置，其他位置使用 `CHROME_PATH`。输出 `tests/evidence/chapter-one/browser-verification.json` 与截图；使用 `ACCEPTANCE_OUTPUT` 可指定独立目录。断言失败退出非零并保留失败快照。视口改变后先等 Phaser 刷新输入坐标，再点击；不要移除校验掩盖时序问题。

浏览器无头静音运行，不验收实际听感，也不是手机硬件性能测试。要求先启动开发服务器；生产构建没有只读观察器。

## 历史浏览器截图工具

[tools/capture-visual-acceptance.mjs](../tools/capture-visual-acceptance.mjs)启动临时隔离配置的无头 Chrome，操作标题、选章、战斗、技能和暂停，记录桌面/移动横屏截图。

先运行 `pnpm dev`，再在另一个 PowerShell 终端执行：

```powershell
$env:ACCEPTANCE_URL = 'http://localhost:5173/'
node tools/capture-visual-acceptance.mjs
```

- Chrome 默认路径为 `C:\Program Files\Google\Chrome\Application\chrome.exe`，可通过 `CHROME_PATH` 指定其他安装位置。
- 输出目录相对于**执行时的工作目录**，为 `tests/evidence/screenshots/`。在仓库根执行会重写同名截图；保留历史时，从独立证据目录使用脚本绝对路径执行。
- 脚本使用调试端口 9237，请保持该端口空闲。
- 这是固定坐标/延时的采集器，不会自动证明界面处于预期状态，必须打开截图核对。
- Chrome 以静音启动；它不验收音频听感，也不替代真实手机与完整通关测试。

手动回归见[关键路径](smoke/critical-paths.md)。

## 编写规范与证据

- 文件匹配 `**/*_test.ts`；推荐 `[system]_[feature]_test.ts`。
- 推荐测试名 `test_[scenario]_[expected]`；现有套件也使用英文描述句，新增时优先保持邻近风格。
- 默认 Node 环境适合纯逻辑；涉及 Phaser/DOM 时另行建立浏览器或 DOM 测试环境。
- 控制随机种子与时钟；每例独立初始化/清理；纯逻辑测试通过依赖注入隔离网络、磁盘、数据库。
- 使用明确类型，不引入 `any`。边界测试可直接写要验证的数值。
- 修改行为时先添加复现测试，不要删除/跳过已有测试来获得通过结果。

| 改动 | 最低检查 |
| --- | --- |
| 公式、状态机、碰撞、AI | 可复现的自动化测试 |
| 拾取/切场景/保存等跨模块流程 | 模块测试 + 集成或明确的实际流程记录 |
| UI、动画、特效、手感 | 浏览器操作 + 截图/视频 + 人工判断 |
| 音频 | 实际试听 + 暂停/死亡/切场景验证 |
| 章节配置和数值 | 数据/逻辑测试 + 实际玩测 |

## CI 与覆盖率

[CI](../.github/workflows/tests.yml)现在使用 Node 22.23.2，在所有分支推送/PR 执行冻结锁文件安装、Jest、全量类型检查和 Vite 构建。是否强制阻止合并仍取决于托管平台的分支规则；本次没有声称远端运行记录已通过。

浏览器检查尚未接入 CI，当前按上面的本地命令复跑。覆盖率上传只收集已生成的目录，`pnpm test` 默认不会生成覆盖率。

玩法系统的 70% 覆盖率是既有规范目标，`jest.config.js` 中的 `coverageThreshold` 仍被注释，尚未强制执行。本次没有宣称已达到该覆盖率。
