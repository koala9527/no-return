# 十关重构多智能体执行记录 · 2026-11-20

> 历史批次记录：下文 blocked 状态属于已结束的旧 goal。用户于同日重新启动完整 A–G 实施，当前 goal 为 active；后续结果见[本轮执行记录](active-execution.md)。以下历史命令、结果和原始证据保留原样。

## 当前状态

用户要求十张图承担地图生成系统的验证，而不是仅当参考。主任务已建立 goal 并启动多智能体，目标为十章统一水墨重制、逐章审图、现版基线、首章最小数据契约及 4×4 地图／二值遮罩工具。**2026-11-20 续跑阻塞审计后，goal 状态已更新为 blocked：同一生图 HTTP 429 持续三个 goal 回合，地图未全数生成或过审；完整目标和全部未完成项保留。** 后续高清化和游戏内接线尚待完成。

分支为 `codex/story-campaign`，从 `feat/mvp-implementation` 的 `2fb60c55df42fc3e6d4d7660210f422e7c9e9846` 创建；本轮未 commit/push。旧版运行入口和已有未提交小说、规格均保留。A02 配置使用独立的 `blood-night-contract-fixture`，未装配进旧 `BattleScene`。

## 智能体实际分工

| 工作单元 | 交付与验证 | 状态 |
| --- | --- | --- |
| 主智能体 | 建立 goal、首章新地图与统一提示约束、空间及候选遮挡标注、真实图导出、总览、文档整合与最终回归 | 本轮可执行部分完成，负责保留剩余门槛 |
| 基线／契约 | A01 回归、四组 V1 夹具、A02 罗回最小契约及失败测试、回滚副本 | 完成，独立复核的两个 P2 已修复 |
| 地图工具 | 4×4 无损切片、二值遮罩验证、世界坐标清单、CLI 错误处理、TDD 与副本回滚 | 工具部分完成，27 项通过 |
| 第 02–04 章图像 | 三张实际新图与迭代；逐章无文字／镜头／布局审查 | 两张镜头待复核，《北荒》视角未过 |
| 第 05–07 章图像 | 三张实际新图与迭代；保留弃用原因和生成来源 | 《皇城》《沉渡》初审通过，《纸城》箭头未过 |
| 第 08–10 章图像 | 两张实际新图；标签修正、重复布局与 429 记录 | 《赤盐》初审通过，《裂关》未过，《无归》未生成 |
| 独立只读复核 | 检查契约、导出工具、测试及图像状态真实性；复现远程错误触发与围墙出生两项问题 | 修复后重跑 29 项契约测试，两项复现均正确拒绝 |

图像生成由三个工作单元并行执行；代码单元独占各自新增文件，主智能体统一维护计划和清单。过程中的初版测试数保留在各自证据中，最终汇总以下方为准。

## 已完成的验证

| 阶段 | 命令或输入 | 实际结果 | 退出码 |
| --- | --- | --- | ---: |
| BASELINE 旧版单元测试 | `pnpm test --runInBand` | `Test Suites: 45 passed, 45 total`；`Tests: 418 passed, 418 total` | 0 |
| BASELINE 类型／构建 | `pnpm typecheck`、`pnpm build` | 均通过；构建仍有超过 500 kB 分块的既有提示 | 0 |
| BASELINE 实际浏览器 | `ACCEPTANCE_URL=http://127.0.0.1:4179/`，执行 `pnpm test:chapter-one` | `PASS: 20 browser checks`；含键盘、触屏、建筑／彩蛋、重试、正常及受限存储；控制台与网络无错误 | 0 |
| A02 RED／GREEN | 罗回契约 + 旧存档夹具 | 首先复现模块缺失与后续逻辑失败；最终契约 29 项 + 夹具 2 项通过 | RED 1／GREEN 0 |
| 工具 RED／GREEN | `node --test tests/tools/map-pipeline.test.mjs` | 首批 23 项实现缺失时全部失败；最终 `tests 27 / pass 27 / fail 0 / skipped 0` | RED 1／GREEN 0 |
| 实际图像导出 | 首章原生 1024×1024 图 + 相同尺寸的候选二值遮罩 + 8192×8192 暂定世界范围 | `EXPORTED 16 colour + 16 mask PNG tiles: blood-night 1024x1024` | 0 |
| 实际图像独立验证 | `node tools/map-pipeline.mjs verify --dir design/validation/ink-maps-2026-11-20/chapter-one-native-tiles` | `VERIFIED 16 colour + 16 mask PNG tiles: blood-night 1024x1024; exact reassembly, binary masks and world coordinates` | 0 |
| MODIFIED 最终完整测试 | `pnpm test --runInBand` | `Test Suites: 47 passed, 47 total`；`Tests: 449 passed, 449 total` | 0 |
| MODIFIED 类型／构建 | `pnpm typecheck`、`pnpm build` | 均通过，未新增依赖或修改锁文件 | 0 |
| ROLLBACK 契约副本 | 执行契约证据目录的 `ROLLBACK.sh` | `ROLLBACK PASS: 5 new files removed; 3 baseline source hashes preserved` | 0 |
| ROLLBACK 工具副本 | 执行地图工具证据目录的 `ROLLBACK.sh` | `ROLLBACK_OK: additive tool and test files restored to absent baseline` | 0 |

回滚均在独立副本执行并复核哈希，工作区保留修改后的源代码。工具清单检查了源图和瓦片哈希、逐像素拼回、二值纯黑／白、真实 PNG 编码、世界坐标、缺片／重复／额外文件和路径边界；这些检查不证明图中道路在游戏里可通行。

## 地图验证结果

[新批次总览、逐章状态和复现命令](../../design/validation/ink-maps-2026-11-20/README.md)是本轮地图系统验证入口。实际保存 9 张原生 1024×1024 PNG，共 16,270,336 字节；没有执行高清放大。文件 SHA-256 和逐章状态见该目录 `inventory.json` 与 `validation-results.json`。

- 图像初审通过 4 张：《血夜》《皇城》《沉渡》《赤盐》。仍需用户审阅及角色运行镜头验证。
- 镜头待复核 2 张：《孤城》棚顶与《黑市》秤臂／布帘有侧面图示感。
- 明确未通过 3 张：《北荒》含斜视物件，《纸城》有方向箭头，《裂关》照搬首章院落并露侧壁。
- 尚无产物 1 张：《无归》的独立听证广场请求返回 HTTP 429。其提示词和字面错误已保存，没有用旧图代替。

针对未过项的定向生图／编辑调用返回 HTTP 429，消息在请求时提示约 4 小时 43–47 分钟后重置；这不是已恢复的证据。失败项与新图一起归档，整体状态仍为 `incomplete`。没有自动改用 API/CLI 或程序擦字冒充成功。

两个续跑回合又分别得到 `4h6m50s`、`4h3m4s` 的 HTTP 429 返回，没有新图或仍在执行的生成句柄。上一回合归类为 no progress，而非已验证的后台等待。记录见 `evidence/2026-11-20/generation-retries.json`；逐项完成／阻塞审计见同目录 `goal-blocked-audit.json`。当前目标中可独立执行的基线、最小契约和切片工具均有交付；余下十章图像生成与修正依赖服务恢复。生产阶段 M02–M04 保留原依赖与验收，不为绕过生图故障提前打勾。

《血夜》另有 32 张 **原生技术切片**：16 张彩色 PNG 共 1,595,563 字节；16 张黑白候选遮罩共 4,103 字节，各片 256×256。遮罩来自八组保守屋顶多边形，只是配准与导出验证。它不覆盖所有竹叶／屋檐边缘，也不定义碰撞或可走区；M03 高清生产样板和 M04 运行验收继续未勾选。

## 证据入口

- [最终检查命令与退出码](evidence/2026-11-20/final-checks.json)，以及同目录的 `final-jest.txt`、`final-typecheck.txt`、`final-build.txt`、`final-map-pipeline.txt`。
- [基线、契约与回滚详情](evidence/2026-11-20/baseline-contract/VERIFICATION.txt)。
- [地图工具 RED／GREEN、补丁与回滚详情](evidence/2026-11-20/map-pipeline/VERIFICATION.txt)。
- [本轮汇总验证记录](evidence/2026-11-20/VERIFICATION.txt)。
- [原生切片清单](../../design/validation/ink-maps-2026-11-20/chapter-one-native-tiles/manifest.json)。
- [交付物复核结果](evidence/2026-11-20/final-deliverables-audit.json)：15 份文档、88 处本地相对链接、9 张新图及哈希、4 份原始文档快照、8 个源码／夹具哈希和两个回滚副本均通过；`git diff --check` 退出 0。原索引的 8 处既有 Markdown 行尾空格照原文保留。

## 接续顺序

1. 图像服务恢复后，使用已归档的独立布局提示补生成《无归》，修正《北荒》《纸城》《裂关》，并复核《孤城》《黑市》。重复布局问题采用共用文字风格规范而非直接复制首章图锚。
2. 对整批图像审图后，选定实际高清细化流程；不使用插值扩大像素数冒充高清完成。先处理首章一套正式、逐像素对齐的遮挡图与独立碰撞。
3. 在独立场景装配地图、人物和八组前景深度锚，实测前后穿行、门洞、出生点、机关状态和路线；通过后再开始 B01 罗回山门的剧情竖切。

后续 Agent 复用说明：

```text
继续《无归》codex/story-campaign，先读 execution-2026-11-20.md 与 todo.md。
不要重写已通过的 A01、A02 和 map-pipeline 工具。
goal 当前为 blocked；服务恢复且恢复 goal 后，优先补齐第10章和逐章失败项。
用 validation-results.json 的真实状态驱动总览，已保存图不是已通过图。
新图通过后再做高清细化、正式像素遮罩和运行场景；不要把候选屋顶多边形、
1024原生32张切片或contract-fixture当作高清生产、实图碰撞或M04已完成。
```
