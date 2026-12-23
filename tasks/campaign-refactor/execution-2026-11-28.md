# 《无归》十关重构 · 2026-11-28 恢复执行

**本文件保留 2026-11-28 各阶段历史记录；最新增量见 [2026-11-29 执行记录](execution-2026-11-29.md)与[当前实施](active-execution.md)。** 以下 v9、pending、blocked 及服务错误均按各自时点解释，不覆盖最新状态。

**历史快照：用户恢复后 goal 已确认 active，首章继续修图至 v9。** 本阶段实际生成 v3–v9；v3/v9 为回退记录，v4–v8 逐步恢复东亭、药圃、较平俯视和台阶平台，但门位／瓶颈／平台侧入口仍不满足目标。v4–v9 实际 1254²，不能直接均分 4×4，也没有高清或人工批准。完整 A–G 未完成，M01–M04 未通过。

历史曾返回 [HTTP 400 / User location is not supported](evidence/2026-11-28/imagegen-explicit-user-retry-location-400.json)，无产物；此后用户重试生成 v2，当时 goal 仍 blocked。下文按时间保留前次阻塞审计、全部技术成果和失败，不倒写历史结果。当前服务已正常产图，本轮没有操作桌面或现有浏览器。

本轮按用户要求从 `9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb` 恢复。初始在 `feat/mvp-implementation`、无未提交修改；fetch 后建立本地 `codex/story-campaign` 跟踪分支。远端 SHA 与恢复点一致。本轮文件尚未 commit/push，当前工作区增量不代表远端已经更新。

恢复初期完整 A–G goal 创建为 **active**，没有预算限制；A01/A02 继续沿用已验收结果。M01–M04 未通过，B–G 不越过地图依赖。旧样板、旧存档键、全部历史图像和失败记录保留。初期游戏 `src/`、`public/` 以及依赖锁文件未改；文末后续双人物增量修改了 DEV 场景，不能将初期源码哈希当作当前版本。

## 本轮实物

1. [十章可填写审阅包](review-2026-11-28/index.html)：直接打开本地文件即可逐张查看原图、4K 试片、首章空间标注和独立观察。导出只记录真实用户／美术填写的意见，不自动批准生产。十张文件 SHA 已重新核对；绑定的原图未改。
2. [首章审阅](evidence/2026-11-28/visual-review-01.json)：实际打开原图及高清候选，定位正殿侧门、排水沟／回流、钟楼地面、南侧下撤出口；旧路线穿墙和灰盒不能与彩图等同比例注册的证据继续保留。
3. [后九章独立审阅](evidence/2026-11-28/visual-review-02-10.md)：九张逐图查看及完整解码、SHA 核验均通过，27 项需修／确认。04、10 可保留细化；03、05、09 优先修；所有人类审阅仍 pending。
4. [生产门槛说明](evidence/2026-11-28/production-gate/README.md)：源图、高清图、遮罩、世界范围、独立数据和运行覆盖明确绑定，候选技术通过不等于生产通过。人类来源真实性仍须核实。
5. [首次玩家门槛](review-2026-11-28/first-player-gate.md)及空记录：至少五名真实首次玩家，当前 0 份。该门槛属于 C03，未以脚本、Agent 或预计时长填充。
6. 跨 PC 无头工具：显式 `CHROME_PATH` 优先，自动查找已安装 Chrome／Edge，独立新 profile、loopback 调试端口、新证据目录、启动及关闭失败清理。26 条灰盒断言和 28 条候选图层断言保持。

## 执行与证据

本机 Node `v24.21.0`。首次用全局 pnpm `11.25.0` 安装后发现与项目固定版本不同，随即用 `npm exec --yes --package=pnpm@11.15.1 -- pnpm …` 重新执行 frozen install 和项目检查，锁文件未改；两次安装日志均保留。

| 实际检查 | 结果及边界 |
| --- | --- |
| Jest | 51 套／499 项通过；复用基线，未重写 A01/A02 |
| TypeScript、生产 build | 退出 0；85 modules，既有 >500 kB chunk 警告保留 |
| map-pipeline | 27/27 通过 |
| 原生及 4K 候选 verify | 各 16 彩图 + 16 遮罩，重建、二值及坐标校验通过；候选仍非生产 |
| 无头辅助专用测试 | 最终 21/21；早期清理／abort 失败日志保留 |
| 生产门槛行为测试 | 初版 53/53；独立审查复现漏检并保留 RED 后修复，最终 **68/68**。编码实验入口、真实白像素归属均有拒绝测试；纯运行计划调整不强制重新美术签批 |
| 灰盒串行真实输入 | **17/17**，零页面诊断；独立 profile 已清理；只是灰盒空间子项 |
| 候选 tile-lab 串行真实输入 | **6/6**，零页面诊断；只有单屋檐，无正式碰撞／出生 |
| 审阅文件无头 QA | **2/2**，十图全部加载、20 个逐图下拉框默认 pending、390px 无横向溢出、零页面诊断；截图已实看 |
| 旧样板串行长回归 | **20/20**，两次 24 场流程、触控、彩蛋、离线与禁用存储场景通过；零页面诊断。历史第八场死亡失败仍保留，不能据新 PASS 推断旧失败的唯一根因 |

日志和退出码位于 [evidence/2026-11-28/](evidence/2026-11-28/)。独立生产门槛复核发现的漏检及修复结果见后续增量和 `verification-summary.json`，不能用上述单元测试代替。

初期[验证汇总](evidence/2026-11-28/verification-summary.json)记录当时退出码、运行报告及交付文件 SHA，保留原件。门槛[初期最终报告](evidence/2026-11-28/production-gate/final-report.json)为 `technical=passed`、`production=waiting`、43 项直接问题；M01–M04 全 waiting。独立复核确认两项 false PASS 及人工审批范围加码已关闭，详见[追加复核](evidence/2026-11-28/production-gate/independent-review.md)。该版本只支持显式半开矩形与白像素交集；**后续已增加精确多边形协议**，不再把“多边形未实现”当作当前限制。生产 JS 不含两种 DEV 实验入口符号，此项只是静态检查。

## 失败与限制

- 内置 imagegen 首章修订调用返回 **503 / No available channel**，没有新图。确切请求和失败字面结果在 [imagegen-blood-night-v2-attempt.json](evidence/2026-11-28/imagegen-blood-night-v2-attempt.json)。历史 429 单独保留。CLI/API 后备需要本地密钥，未执行。
- 审阅页首次检查过早读取导航状态，后续等待版本也遇到开发页导航切换；另一次完成排版检查后因 favicon 404 失败。已修 favicon 并改用交付的本地文件方式检查，最终通过。所有中间失败报告仍保留，没有覆盖。
- 第一次 Vite CLI 启动继承仓库 `server.open: true`，**可能自动打开了桌面浏览器页**；未检查或接管该页，也未操作现有会话。发现后停止本轮所属 Vite 进程，使用 `open: false` 重启；新增 `tools/serve-acceptance.mjs` 显式禁止自动开页。没有使用 Computer Use。后续只启动隔离 headless Chrome，关闭与清理仅针对本轮所属进程／profile。
- 当前仍没有人类风格／空间批准、批准高清母图、生产遮罩或完整生产运行证据；新增审阅和工具不解锁 M01–M04。

## 复现入口

```powershell
# 明确不自动打开桌面浏览器；绑定本机127.0.0.1
node tools/serve-acceptance.mjs

# 另一终端；两项按序运行，各次使用尚不存在的输出目录
$env:ACCEPTANCE_URL = 'http://127.0.0.1:4179/'
$env:ACCEPTANCE_OUTPUT = 'tasks/campaign-refactor/evidence/<新日期>/graybox'
node tools/verify-campaign-graybox.mjs
$env:ACCEPTANCE_OUTPUT = 'tasks/campaign-refactor/evidence/<新日期>/tile-lab'
node tools/verify-map-tile-lab.mjs

node tools/build-campaign-review.mjs
node tools/campaign-production-gate.mjs check --manifest tasks/campaign-refactor/evidence/2026-11-28/production-gate/pending-manifest.json
```

生产门槛对本次候选应退出 1（waiting），不是工具崩溃，也不是已生产通过。审阅页意见导出后须验证真实来源和指纹，不能将空表、合成夹具或 Agent 自签写为用户批准。

下一步仍为处理首章与十章审阅缺口、取得真实用户／美术意见和修订图，锁定首章世界范围及批准母图后才精修遮罩、独立碰撞／出生及全类型双人物运行验收。地图样板通过后依次 B 四 Boss、C 菜单／心诀／彩蛋／新版进度／真实五人，再 D–G 后九章和结局。

## 自动继续第 2 轮：阻塞复核

上一轮为有效进展：审阅包、工具修复、单测及新运行证据均已交付。本轮重新读取 Git 状态和审阅文件，仍没有新增真实用户／美术意见或批准母图；4179 测试服务已经停止。针对首章空间修订进行一次服务复核，仍为终态 **503 / No available channel**，没有产物或可轮询任务句柄，见[第二次请求](evidence/2026-11-28/imagegen-blood-night-v2-retry-02.json)。不把它写成正在生成或已验证等待。

相同的外部门槛连续出现于两轮，goal 此时保留 active，不满足三轮 blocked 阈值；也没有满足任何生产里程碑。当前可审阅材料已完成，后续需要真实审阅输入及可用修图来源。五名首次玩家继续作为 C03 门槛，未前移成当前 M 阶段的阻塞原因。详见[本轮状态审计](evidence/2026-11-28/goal-continuation-audit-02.json)。

## 自动继续第 3 轮：goal blocked

上一轮未取得生产进展，不属于有运行句柄的已验证等待。本轮重新查阅工作区，未发现新的用户／美术审阅或修订母图；重新执行生产检查仍为技术 passed、生产 waiting、43 项问题、M01–M04 全 waiting（退出码 1）。4179 没有监听服务，图像请求已终态失败，没有可继续轮询的任务；本轮未再次空转重试图像服务。

同一外部门槛已连续三轮，现阶段独立可做的审阅包、技术修复与运行验证已完成。依赖图要求先取得真实意见与可用修图来源，不能自行签批或越过 M 进入 B。调用 `update_goal` 后已确认 **blocked**，不标 complete，不标 paused，不缩减 A–G。已有未提交工作全部保留。证据：[第三轮审计](evidence/2026-11-28/goal-continuation-audit-03.json)与[最新生产检查](evidence/2026-11-28/production-gate/continuation-03-report.json)。

## 用户再次恢复后第 1 轮

重新读取工作区，未发现新的真实用户／美术意见或修订母图；再次调用图像编辑返回终态 503，无产物和运行句柄。仅检查 CLI 后备脚本是否存在、当前进程是否配置 API 密钥，结果为脚本存在／密钥未配置，没有读取或输出密钥，没有发起后备 API 请求。见[请求记录](evidence/2026-11-28/imagegen-resume-01.json)。

落实上一轮启动偏差的配置修复：把 `vite.config.ts` 默认 `server.open` 从 true 改为 false，普通 `pnpm dev` 与隔离验收均不再默认开桌面页。用 Vite 的 `resolveConfig` 检查实际解析结果，不启动服务或浏览器；保持旧样板源码和资产不变。这项启动修复不代表地图生产门槛有进展。本次用户恢复后计数从 1 开始，goal 留 active，不沿用旧 blocked 阈值。

## 多边形与双人物增量

再次核对 goal 返回 active；重新 `git fetch --prune origin`，HEAD 与远端仍同为 `9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb`，分歧 0/0。所有当前改动均在本地，未 commit/push。本增量使用 CLI、文件和隔离无头浏览器；未使用 Computer Use、桌面或已有浏览器控制。Vite 明确绑定 loopback 且 `open:false`。

分工继续复用原三个智能体：Parfit 实现多边形生产门槛；Feynman 对原始遮罩独立审计并审查双人物场景；Hubble 只读复核多边形门槛。主智能体实现 DEV 双人物、实际运行与集成回归，更新当前状态，未推进 B–G。

| 实际工作与检查 | 结果及边界 |
| --- | --- |
| 多边形门槛 | 新协议 `mask-intersect-polygons`，使用母图像素中心 `(x+.5,y+.5)` 的半开奇偶判定。无 bbox 冒充、容差、膨胀或裁边；先保留 2 项 RED 后 **98/98 GREEN**，原 68 项保留。448 个实际运行时像素对照、14 类无效几何输入；深度锚仍以世界 Y 存储并明确换算。 |
| 原始遮罩独立审计 | 扫描原生与 4K 全图，40 个输入哈希前后相同，tile 拼合零差异。4K 白量 521,216，未归属 **1,228**，重复 0；未裁边提取 **8/16 片拒绝**。门槛审计退出 1，生产 waiting。 |
| 采样差异根因 | 最近邻复制父像素标签与放大后 polygon 的中心采样不同；另有 1,216 个多边形内黑点，异或差异共 2,444。内侧黑点不自动认定美术错误，不补白、不将几何填充称为正式遮罩。 |
| 双人物候选运行 | 两个独立 sprite、Tab 切换真实键盘、分别跨越同一屋檐前后和相互越过；**8/8** 显示深度检查，5 张截图，零诊断。场景仍无碰撞／生产出生，第二人物不是已交付 NPC 或 Boss。没有自动化逐像素可见性证明。 |
| 集成回归 | Jest **51 套／499 项**、TypeScript、生产 build 全退出 0；原单人物候选 **6/6**。85 modules，原 >500 kB chunk 警告保留。旧 20/20 长回归仅引用同日已执行证据，不冒称本增量再次执行。 |
| 首章修图请求 | 内置图像编辑返回 **502 Bad Gateway / upstream EOF**；无输出、无任务句柄，未执行 API 后备。不与旧 503／429 混写，不凭错误创建候选图。 |

证据：[多边形协议与测试](evidence/2026-11-28/polygon-gate/README.md)、[候选 gate 审计](evidence/2026-11-28/polygon-gate/candidate-audit.json)、[独立原始像素审计](evidence/2026-11-28/polygon-audit/REPORT.md)、[双人物初次运行](evidence/2026-11-28/dual-actors/runtime-01/browser-verification.json)、[旧单人物回归](evidence/2026-11-28/dual-actors/single-actor-regression/browser-verification.json)、[本次生图错误原件](evidence/2026-11-28/imagegen-permission-resume-01.json)。失败记录文件名保留，不将名称当作实际桌面操作证据。

当前仍缺真实用户／美术意见和修订批准母图；审阅表默认 pending、真实首次玩家记录 0 份。下一项是完成十章风格及首章空间审阅，确定母图与世界范围，随后制作最终分辨率生产遮罩和独立碰撞／出生，执行所有前景类型及路线的正式运行验收。新增技术证据仅关闭对应子项，M01–M04 整项保持未完成。

双人物[独立审查](evidence/2026-11-28/dual-actors/independent-review.md)发现初次报告的 `hides` 检查名称超出数值证据范围，已在工具中改成 `sorts before` 并明确无自动像素可见性证明；另补保存启动失败的 `launchInfo`（失败分支本次未注入重测）。随后 [runtime-02](evidence/2026-11-28/dual-actors/runtime-02/browser-verification.json) 再次 **8/8**，交叉核对排序计划与实际 sprite／image depth，绑定五个本地源文件哈希且运行前后相同，profile 正常清理。独立审查未发现当前声明范围内的可确认 false PASS；全部同色人物、镜头变化及屋檐遮住双方时的截图不能作为人物相互像素遮挡证明。首次报告及五图保持原件。

审阅包加入原始像素审计、精确归属失败和最终双人物报告链接后重新生成；十张源图哈希全部相符，表单默认仍为 pending。独立无头文件页检查 **2/2**，十图加载、390px 无横向溢出、零诊断、profile 已清理，见[更新后 QA](evidence/2026-11-28/review-page-polygon-dual/review-page-qa.json)。本次未填写或提交审阅表。

[增量静态集成检查](evidence/2026-11-28/dual-actors/static-integration.json) **5/5**：生产运行 JS 排除两类 DEV 入口／场景／inspector，游戏源码及资产范围只有 DEV scene 变更，最终运行源哈希一致且独立浏览器正常清理，十图与 pending 状态保持，新审阅证据链接均可读。构建源码映射未当作运行 JS 检查。运行完成后停止本轮 `4179` 验收服务，端口已无监听；审阅文件可以直接本地打开，复现时用上方明确不开页的命令启动服务。

Hubble 的[多边形独立审查](evidence/2026-11-28/polygon-gate/independent-review.md)复现两处兼容缺口：遮挡深度锚错误排除世界底边，分析 helper 拒绝运行时支持的 `Uint8ClampedArray`。Parfit 保留另一次真实 **2/2 RED** 后修复：仅深度排序锚改用闭区间；像素归属仍用半开规则，路线／出生边界不放宽。接受两种一字节数组，同时保留长度、二值和非字节数组拒绝。新增 21 项对照非零原点、比例、小数、上下端点／越界和数组偏移，完整 **119/119 GREEN**，原 98 项完整保留。见[修复说明](evidence/2026-11-28/polygon-gate/review-fix/README.md)与[最终源哈希／测试记录](evidence/2026-11-28/polygon-gate/review-fix/final-verification.json)。未重跑游戏检查或重做原遮罩审计，因为修改只在离线门槛两处兼容逻辑；原候选、审批与失败证据字节保持。

## 多边形增量后的第 2 轮继续：未解除外部门槛

上一轮为 progress：实现、修复及真实输入证据改变了工程状态。本轮读取当前工作区、goal 与审阅包，检索仓库实际 JSON 未发现人工 `human-map-review-submission` 或 `campaign-approval` 提交；十图 user/art 仍 pending。使用最新门槛重新检查真实 pending manifest，退出 1，技术 passed／生产 waiting、43 项问题，M01–M04 全 waiting；见[本次报告](evidence/2026-11-28/production-gate/post-polygon-continuation-02-report.json)。

对已明确的四处首章空间修订再执行一次内置图像编辑，实际返回终态 **503 / No available channel**，没有新图或运行句柄，见[确切提示词与错误](evidence/2026-11-28/imagegen-post-polygon-continuation-02.json)。它与上一轮 502 分开保存，未开启 CLI/API 后备、桌面或浏览器。没有已验证存活的任务可以等待，不能写成“正在生成”。

本轮为 no progress；缺少真实审阅和可用修订图的条件与上一轮相同，属于本次恢复后的第 2 轮条件核对，尚不满足三轮 blocked 阈值。goal 留 active，完整 A–G 不变，不勾选 M，不进入 B。已完成技术验证不重复执行以制造进度；五位真实首次玩家继续保留在 C03。

## 多边形增量后的第 3 轮继续：goal blocked

上一轮为 no progress。本轮重新 fetch 并核对 HEAD／远端仍同为 9ca4c6b0；十图与高清候选哈希保持，实际 JSON 中未发现真实审阅提交，最近图像请求终态 503 且无运行句柄。本轮不再次重试同一失败服务，也不重跑已通过的项目测试。最新 gate 实际退出 1，技术 passed／生产 waiting、43 项问题、M01–M04 全 waiting，见[本次生产检查](evidence/2026-11-28/production-gate/post-polygon-continuation-03-report.json)。

本次恢复第 1 轮虽完成技术增量，真实审阅及修订批准母图的条件仍缺；第 2、3 轮同一条件未变，已满足连续三轮阈值。没有已验证存活的任务可轮询，也没有能替代人工审批的独立生产动作。调用 update_goal(status="blocked") 后工具已确认 blocked。完整 A–G、已验 A01/A02、未提交增量、原资产和全部历史失败保留，不标 complete、不越过 M 进入 B。至少五名真实首次玩家仍属于后续 C03，未作为当前阻塞原因。

## 用户明确要求重试修图

用户提出“修图请求 可以重试”后，重新加载首章原图，以与上一请求完全相同的四处空间修订提示词调用内置 imagegen。实际返回 **429 Too Many Requests / quota exceeded**，上游错误指向 generativelanguage.googleapis.com；不再沿用此前 503 作为本次错误。工具显示的错误正文尾部已截断，按显示内容保存，未补造缺失配额指标或 Retry-After。无图片产物或运行句柄，源图 SHA 保持；未进入连续重试或执行 CLI/API 后备。见[本次提示词与返回](evidence/2026-11-28/imagegen-user-requested-retry-01.json)。本次仅执行用户授权的修图重试，不代表人类审阅批准或 M01–M04 完成。

## 用户授权的修图重试：认证失效

用户明确表示“修图请求 可以重试”。本次沿用上一轮确切提示词及《血夜》原图，通过内置 image_gen 再执行一次；返回 **401 Unauthorized**，错误类型 `authentication_error`，原文 `Antigravity: Antigravity is signed out (invalid_grant); sign in again from magpie`。该结果与旧 503／502 分开记录，见[本次请求](evidence/2026-11-28/imagegen-user-retry-auth-01.json)。没有新图、没有运行句柄；不对认证错误连续重试。当前需在提示指定的 Magpie 中恢复 Antigravity 登录后再试。没有执行 API 后备、操作桌面或现有浏览器，没有修改图片或人工审批状态，未更改 goal 状态。

## 用户授权重试成功

用户明确“修图请求可以重试”，本次沿用同一四处空间要求调用内置 imagegen，实际成功。返回路径后缀为 PNG，解码检查实际为 JPEG；原件以 .jpeg 保存，同时生成真正 PNG，解码 RGB 完全相同，未画改内容。源原图哈希不变，原生成文件保留。新候选原生 1024²，未高清化、未制作新遮罩／碰撞／出生或游戏接线。见[来源](evidence/2026-11-28/imagegen-user-retry-success-01.json)与[文件校验](evidence/2026-11-28/blood-night-v2-file-verification.json)。

Feynman 实际对比两图后独立记录：钟楼缩顶并扩出南侧空地；正殿东墙开口偏离指定处且旧东侧亭屋被整座移除；山门东侧沟槽更清楚但担架净宽／药圃落点待确认；南阶接入口仍有边线阻隔感；立面与檐下柱、山崖侧面仍未满足严格顶视。见[图面复核](evidence/2026-11-28/visual-review-01-v2-independent.md)。没有将部分改善写成四项修订全部通过。

审阅包增加独立 v2 区域和待审选择，导出以新图哈希分别记录 v2 意见；原十图、旧高清／遮罩／运行链接保持原绑定。隔离无头文件页 QA **3/3**，包含 v2 加载及哈希、默认 pending、十张旧图、窄屏无横向溢出；未提交人工表单，浏览器 profile 已清理。见[报告](evidence/2026-11-28/review-page-v2/review-page-qa.json)。本轮未改游戏源码、未提交／推送、未操作桌面或现有浏览器。goal 实际仍 blocked，没有虚构恢复状态；图像服务失败这一外部条件已解除，真实审阅和生产批准仍待办。

## 用户恢复后：v3–v12 连续修订及版本隔离

本轮 `get_goal` 实际返回 **active**，完整 A–G 目标保留；这是用户恢复后的有效进展轮，不沿用上次三轮 blocked 计数。分支 `codex/story-campaign`；`git ls-remote origin refs/heads/codex/story-campaign` 核对远端仍为 `9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb`，与本地 HEAD 相同。前轮源码／工具改动继续保留，本轮仅增修图片、审阅工具、证据与文档，没有新的游戏源码或存档改动，没有 commit/push。见[本轮状态](evidence/2026-11-28/goal-resumed-image-progress-01.json)。

| 版本 | 原生尺寸 | 实际观察与未决项 |
| --- | --- | --- |
| v3 | 1024² | 双参考编辑恢复东亭，但钟楼屋顶变大、山门东口消失；回退版保留。 |
| v4 | 1254² | 单参考恢复东亭并保住钟楼空地；门位仍偏北／窄。 |
| v5 | 1254² | 药畦、浅色步道及外沿细沟变清楚；山门东口瓶颈和接阶不明确。 |
| v6 | 1254² | 屋顶与山崖变平；残余侧视仍在，南阶右沿又连续。 |
| v7 | 1254² | 右沿删除／顶部阶梯变短，未形成要求的中段平台。 |
| v8 | 1254² | 上下阶梯与空白中段平台形成，右缘细线仍让侧入口不明确。 |
| v9 | 1254² | 东门修订误删亭北侧墙，目标下方墙段仍在；独立复核确认回退。 |
| v10 | 1254² | 东南短墙缩短，亭下东门开口扩大；独立复核确认局部目标改善。 |
| v11 | 1254² | 南阶平台右侧细线清除，T 形连接可读；独立复核确认，山门出口净宽仍待角色比例验证。 |
| v12 | 1254² | 正殿、山门和药棚局部正面/柱脚减少；代理独立复核两次超时，当前明确标为独立复核 pending。 |

所有原始输出与确切提示词、输入／输出哈希、实际格式／尺寸保存于 `blood-night-v{3..12}-{request,result}.json` 和项目版本目录。v3 原始 JPEG 另存等 RGB PNG；PNG 输出原字节复制；源图不覆盖，不缩放凑 4×4。**1254 无法被 4 整除，也不因比 1024 大就成为批准高清母图。** [来源链核对](evidence/2026-11-28/image-revisions-lineage-v12.json)实际检查 10/10：输入哈希未变、原件与审阅 PNG 解码 RGB 相等、来源与提示词对应；只证明文件与来源一致。

Parfit 实际看图复核 [v3](evidence/2026-11-28/visual-review-01-v3-independent.md)、[v7](evidence/2026-11-28/visual-review-01-v7-independent.md)、[v8](evidence/2026-11-28/visual-review-01-v8-independent.md)、[v10](evidence/2026-11-28/visual-review-01-v10-independent.md)和 [v11](evidence/2026-11-28/visual-review-01-v11-independent.md)；Feynman 复核 [v4–v6](evidence/2026-11-28/visual-review-01-v4-v5-independent.md)及 [v9](evidence/2026-11-28/visual-review-01-v9-independent.md)。v12 独立复核曾两次因代理连接超时，没有生成报告，审阅包明确保留为 pending。Agent 复核均不代替真实用户／美术批准。

Hubble 将审阅构建器改为读取完整版本结果记录，主代理接入合并独立报告并补充 4×4 尺寸提示及 v11 结构化布局草案。每版图片 SHA、来源记录 SHA、尺寸、Agent 观察和 pending 风格／布局／意见独立保存；v12 缺少独立复核时保持空值，不用其它版本意见填充。原十图和旧 4K／遮罩／运行证据保持原首章绑定，灰盒继续单独标明布局。构建器本轮验证十张原索引图和十一版修订文件的哈希／尺寸，原图保持。

[最终隔离无头 QA](evidence/2026-11-28/review-page-revisions-v12/review-page-qa.json) **5/5 PASS**：十一版原生图片和默认 pending、十张原图／旧证据绑定、390px 展开文字无溢出、空署名拒绝、不同版本意见不串写；报告明确 `independentReviewPending: ["v12"]`。导出测试只使用明确标记的自动 QA 数据，在浏览器内存中拦截 Blob 和下载动作；未保存或提交任何假人类意见，生产／用户／美术状态未批准。零浏览器诊断，独立 Chrome 已退出、临时 profile 已移除。旧 QA 报告继续保留。没有重跑不受图片／审阅页修改影响的游戏测试套件。

**M01–M04 仍未验收。** 下一次基于 v8 修正东门下方开口、山门东口连续净宽、平台右边界与局部侧视，再完成十章真实用户／美术审阅和世界尺寸确认。尚无批准高清母图、像素级生产遮罩、独立实图碰撞／出生或全部前景运行验收；不进入 B–G。C03 至少五名真实首次玩家的门槛保留，实际记录仍为 0/5。
