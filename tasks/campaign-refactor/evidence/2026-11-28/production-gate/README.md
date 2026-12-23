# M01–M04 生产门槛检查

此工具只读清单和证据，复用 `tools/map-pipeline.mjs` 的 `verifyMap()`，不运行游戏，也不授予用户或美术审批。仓库旧候选资料保持原样。

```powershell
node tools/campaign-production-gate.mjs --help
node tools/campaign-production-gate.mjs check --manifest tasks/campaign-refactor/evidence/2026-11-28/production-gate/pending-manifest.json
node --test tests/tools/campaign-production-gate.test.mjs
```

默认根目录是工具所在仓库，与启动命令的 cwd 无关；可以用 `--root REPOSITORY` 校验独立工件目录。清单文件路径相对 cwd；清单内**所有** `path`（包括嵌套证据）相对仓库根，使用 `/`，禁止绝对路径、`..`、反斜杠及逃逸的符号链接。文件引用统一为 `{ "path": "...", "sha256": "64位小写SHA-256" }`，摘要是实际文件字节，不是 JSON 标准化值或图像像素值。工具不下载 URL；审批的远程来源须有本地原始导出，另存 locator。

stdout 始终是 JSON（`--help` 除外），不自动落盘。退出码：

| 退出码 | 意义 |
| --- | --- |
| 0 | 本次清单的全部 M01–M04 证据检查通过 |
| 1 | 生产等待：缺失、pending、过期、校验失败或运行覆盖不全 |
| 2 | 命令行、根目录或清单文件读取/JSON 解析错误；同样不是通过 |

报告 `technical` 仅表示现有切片 `verifyMap()` 的结果；`production` 是整个门槛结果。不能以 `technical.status === "passed"` 解锁生产。`maskOwnership` 另行报告实际遮罩解码和归属计算的状态、语义及像素计数。`milestones` 保留各项直接问题及前置依赖；`issues` 有 stage/code/path/message，便于主线程逐项处理。M01 未过会使后续里程碑等待，但独立的技术校验仍会执行并报告。

## 当前样例和实际执行

`pending-manifest.json` 已填写十章当前索引、源图文件及真实 SHA，首章现有高清图、遮罩、32 切片清单、碰撞/出生草案和旧运行报告。所有人工审批均为 pending；其余九章的稳定 ID、世界范围未猜填。首章 `8192²` 和候选 mapId 只是旧注册信息，旁有 pending 状态，不能当作批准范围。

旧高清试验、遮罩来源、碰撞/出生草案和运行报告不符合新生产证据协议，故有意原样引用，方便观察拒绝原因。不能只改它们的 status、kind 或标题来“升级”；需要重新制作、审阅和运行，并保存真实来源。

- 首轮实际运行：`tests-first.execution.json` 和对应 stdout/stderr；53 项通过，0 失败，退出码 0。
- 真实候选检查：`pending-check.execution.json`、`pending-report.json` 和 stderr；退出码 1。现有 4096²、32 张切片 `technical=passed`，`production=waiting`，M01–M04 全为 waiting，43 条直接问题。
- 单测中的小图、审批、人物和运行观察全为**合成夹具**。测试通过不是实际生产审批，也不是新的游戏运行证据。夹具仅在本目录 `.fixture-*` 下生成，结束前检查绝对路径并清理。

### 独立审阅后的修复记录

上述 53 项结果、原 pending 报告及 `verification.json` 均保留原始字节；它们是修复前的历史记录。`independent-review.md` 发现编码实验 URL 和实际遮罩归属的两个 false PASS，不能继续用旧 53 项全绿证明这两点安全。

- `review-red.execution.json`、`review-red.stdout.txt`、`review-red.stderr.txt`：修改实现前新增两个编码 URL 用例和真实 PNG 解码归属用例，**3 项失败，退出码 1**，均复现旧实现错误放行。实际遮罩为 22 白点、18 在所有框外、2 被多个框覆盖，声明仍为 0。
- `review-green.execution.json` 和对应 stdout/stderr：修复实现与正向夹具后，**68 项通过，0 失败，退出码 0**。原 53 项全部保留；新增测试覆盖编码名字/值、实际未归属和重复归属、黑区框重叠、缺失/多边形语义等待，以及审批与运行绑定分离。
- 正向夹具保留原 22 个白点，用三个相邻半开水平矩形覆盖它们，实际未归属和重复归属均为 0。负向回归仍单独重建原三个错误小框，刷新所有下游哈希，确保拒绝原因是几何矛盾，而非过期绑定。
- `final-report.json` 是修复后重新运行原 `pending-manifest.json` 的新报告；实际为 **technical=passed、production=waiting、43 条问题、退出码 1**。该真实候选尚无有效生产遮罩来源/组，`maskOwnership=not-run`，不能读成像素归属通过。`final-check.execution.json` 记录实际命令、退出码和输出引用。旧 `pending-report.json` 不覆盖。`final-verification.json` 记录本轮测试、静态检查、文件摘要及历史证据字节核对。

## 清单填写协议

根对象：`schemaVersion: 1`、`kind: "campaign-production-gate"`、`status: "ready"`、`candidateIndex` 文件引用、`candidateRoot` 图像目录、`reviews` 和 `pilot`。pending 对象 `{ "status": "pending", "path": null, "sha256": null }` 可用于待填位置，检查始终拒绝它。

`candidateIndex` 沿用现有索引格式：`schemaVersion: 1`、`requiredMaps: 10`、`candidates` 恰好覆盖 `01`–`10`。索引仅选择被审阅的源图，不能凭历史 `userReview` / `productionApproved` 布尔值批准生产。历史 pending 被保留；要形成当前已通过的审阅，必须另行提供以下与所选源图、世界范围绑定的真实审批。换候选时更新索引引用的实际 SHA。

每条 `reviews` 包含：

- `candidateChapterId`：索引编号 `01`–`10`，每章恰好一条。
- `chapterId`、`mapId`：唯一的稳定小写 ID；不要将编号与章稳定 ID 混淆。
- `status: "ready"`、`worldBounds: {x,y,width,height}`：安全整数，宽高正数，范围须经审批。
- `source`：选中 PNG 的文件引用，路径、SHA、字节数、尺寸必须与索引及磁盘一致。
- `approvals.user`、`approvals.art`：两种角色各自的审批 JSON 文件引用；**可以来自同一位真实人类**，不要求两位不同自然人，不新增人数门槛。

以下称为 **base binding**，用于把证据固定到同一审阅对象：

```json
{
  "chapterId": "blood-night",
  "mapId": "由主线程填写已批准的地图ID",
  "sourceSha256": "所选源图的实际SHA-256",
  "worldBounds": { "x": 0, "y": 0, "width": 8192, "height": 8192 }
}
```

上例仅展示字段，不是对 ID、范围或图像的审批。任何源图、ID、世界范围变化都要求重新审阅，旧 binding 不会被自动更新。

审批 JSON 字段：`schemaVersion: 1`、`kind: "campaign-approval"`、`status: "approved"`、`role: "user" | "art"`、`reviewer: {type:"human",id:实际审批者标识}`、`approvedAt`（带时区 ISO 时间，不可未来）、`binding`、`scopes`、`origin: {kind,locator,record}`。用户 origin.kind 为 `user-message`，美术为 `art-review`，`record` 是真实原始消息/审阅记录的本地文件引用，locator 定位原始消息或审阅位置。

审图审批 scopes 必须含 `source-style`、`world-layout`，binding 为 base binding。审批记录中的 pending、Agent 身份、缺少原始来源或哈希不符都不能通过。

## 首章生产资料

`pilot` 要求 `candidateChapterId: "01"`、`status: "ready"`、与首章审阅一致的 `binding`，另有 `highResolution`、`mask`、`tiles`、`collision`、`spawns`、`approvals`、`runtime`。

所有下列结构化记录均含 `schemaVersion: 1`；除另行说明，`status` 必须为 `production`。生产资料中的源文件引用仍采用 path/SHA 格式。

| 资料 | 字段和要求 |
| --- | --- |
| `highResolution.image` | 实际高清 PNG 引用；必须比原图两个方向都大，纵横比相同 |
| `highResolution.provenance` | `kind: high-resolution-provenance`；binding 为 base 加 `highResolutionSha256`（下称 HD binding）；method 只能是 `model-super-resolution` 或 `manual-detailing`；tool.name/version、execution.command/log、license 文件引用必填；模型方法另填 model.name/sha256（权重摘要） |
| 高清 execution | startedAt、finishedAt（带时区 ISO）、wallClockMs（与起止差精确相同且正数）、exitCode 数字 0；不能补猜旧试验丢失的退出码 |
| `mask.image` | 真实最终尺寸二值无损 PNG 引用，必须与实际色图和切片像素一致 |
| `mask.groups` | `kind: occlusion-groups`；binding 为 HD 加 maskSha256；非空 groups 含唯一 id、type、pixelBounds（母图像素半开矩形）、depthAnchorY（世界 Y）；必须在像素/世界范围内；首章包含 roof/canopy/wall-edge，可以增加其他类别。精确矩形归属使用 `ownership: {kind:"mask-intersect-pixel-bounds"}`，语义见下文 |
| `mask.provenance` | `kind: mask-provenance`；binding 为 HD 加 maskSha256、occlusionGroupsSha256；method=`pixel-authored`、resampling=`none`、unassignedWhitePixels=0，并提供实际制作来源 sourceRecord 文件引用 |
| `tiles.manifest` | 原工具导出的 manifest.json 文件引用；必须通过原 verify；chapterId/mapId/worldBounds 和原图文件/像素摘要均与本清单一致 |
| 切片 metadata | 导出 config.metadata 填 purpose=`production`、notFinal=false、userApproval=`approved`、maskMethod=`pixel-authored`、collisionStatus=`production`、spawnStatus=`production`。这些声明只是必要条件，不能代替独立证据 |
| `collision`、`spawns` | 各自独立 JSON 引用；kind 分别 `collision-data`、`spawn-data`；binding 为 HD binding；derivation=`independent-world-data`、derivedFromMask=false、非空 data 对象、sourceRecord 文件引用。对象内具体游戏数据格式由主线程确定；本工具不实现导航或碰撞系统 |

原工具固定的 `maskMeaning.white = depth-sorted-foreground-candidate` 是既存导出协议字面值，原 `verifyMap()` 要求它；不能据这个固定词误拒新资产。生产状态由上表 metadata、来源、审批和运行证据联合决定。

### 实际遮罩归属与多边形限制

检查器解码 `mask.image` 的实际 PNG 字节，校验中性二值/不透明像素，再逐白像素计算 group 的覆盖数；不把 `unassignedWhitePixels: 0` 或运行报告的 `render:mask-ownership` 声明当成计算结果。所有组框之外的白像素必定未归属，任何归属形式都不能用声明 0 消除此矛盾。

当前支持的精确语义是 `mask-intersect-pixel-bounds`：对每个组，归属像素恰好是该组 `pixelBounds` 内的白像素，矩形使用 `[x,x+width) × [y,y+height)`，原点为母图左上角。每个白像素必须恰有一个归属组。共享矩形边界不会重复计数；仅黑像素上的框重叠不会导致失败。报告同时给出实际白点数、框外白点数、多个框覆盖的白点数；只有该精确语义成立时，才把后两者解释为未归属/重复归属数。

**真实组若使用多边形、裁切片段或独立 ownership 数据，不能只把 bbox 标成精确矩形。** 当前检查器尚未实现这些语义：它仍能拒绝框外白像素，但仅有 bbox 即使覆盖所有白点也返回 waiting；多个 bbox 重叠本身不等于多边形重复归属。后续接入真实多边形须定义与渲染端一致的母图坐标、像素中心/边界包含规则、孔洞、跨 tile 片段及唯一归属，并按实际定义计算归属。不能忽略多边形细节后以矩形覆盖充当完整证明。本次没有扩大为多边形渲染实现。

### 审批只绑定资产，运行报告绑定完整运行版本

**asset binding** 为 base 加以下 SHA 字段：

`highResolutionSha256`、`maskSha256`、`occlusionGroupsSha256`、`tilesManifestSha256`、`collisionSha256`、`spawnSha256`。

`pilot.approvals.user/art` 使用相同审批协议，绑定 asset binding；scopes 必须含 `high-resolution-detail`、`mask-edges`、`independent-data`。源图、高清图、世界空间、遮罩/组、切片资产、碰撞或出生改变会使旧审批失效。**人工审批不再要求 `runtime-coverage` scope，也不校验 `runtimePlanSha256` 或 `runtimeBuildSha256`。** 旧审批即使包含额外运行字段，也不再据这些字段要求重新美术审阅；真实资产字段仍严格匹配。

**完整 bundle binding** 为 asset binding 再加 `runtimeBuildSha256`、`runtimePlanSha256`，用于运行报告；运行计划只去掉其自身 `runtimePlanSha256`，避免自引用。

仅整理计划说明、补充纯测试用例或修改非视觉构建时，资产审批可保留。旧运行报告仍会因计划/构建 SHA 变化被拒；新增用例必须有对应真实运行证据，不能只改报告哈希来伪造观察。测试中的重绑定只操作合成夹具，用于验证这个边界。

若构建真正改变可见内容，则要将变更纳入相应资产/视觉版本并重新取得该内容的审批。工具不能从构建摘要推断视觉是否变化，不能借“仅技术变更”声明规避实际资产审阅；也不因任意构建或计划字节变化一律要求人工重审。

## 实际运行证据

`runtime.build` 是实际加载的生产程序工件（单文件，或包含全部加载代码/资产摘要的构建清单）的文件引用。`runtime.plan` 是 JSON 引用，`kind: "runtime-plan"`，绑定完整 bundle 去掉 runtimePlanSha256，避免自引用。计划必须包含：

- 非空 `routes`，每条有唯一 id 和 kind；kind 至少覆盖 main、branch-return、building、exit、checkpoint。
- 非空且唯一的 `collisionCaseIds` 和 `dynamicCaseIds`。

`runtime.reports` 是非空报告引用数组。每份报告必须包含：

- `kind: "campaign-runtime-report"`、`status: "passed"`、`classification: "production"`、完整 bundle binding。
- `scene: {kind:"production",id,entrypoint}`；entrypoint 必须能由 `new URL()` 解析，实验、candidate、graybox、campaignLab/campaignTileLab 入口被拒。额外按游戏的 `URLSearchParams.get()` 语义解码参数名和值，拒绝 `campaignLab=1` 或 `campaignTileLab=1`，包括 `?%63ampaignTileLab=%31`；不再只依赖原始字符串正则。
- `execution`：真实输入 mode=`real-input`，runner=`isolated-browser` 或 `manual`，正确起止时间/wallClockMs、exitCode=0 和真实 log 文件引用。
- `diagnostics: []`；非空 `checks`，每项唯一 id、status=`passed`、非空 observed 对象、非空 evidence 文件引用数组。任一附带失败/pending 检查会使该报告拒绝，不能只挑其中的 PASS 计数。

所有通过报告的 checks.id 合集必须覆盖：

| 类别 | 必需 check ID |
| --- | --- |
| 每种遮挡类型 | `occlusion:<type>:front-to-back`、`occlusion:<type>:back-to-front`，从 groups 的所有 type 取得 |
| 双人物 | `dual-actor:front-to-back`、`dual-actor:back-to-front`；每项额外提供 actors（至少两个唯一 id，kind 为 player/boss/npc，含 player） |
| 横纵遍历 | `traversal:horizontal`、`traversal:vertical` |
| 渲染 | `render:seams`、`render:unoccluded`、`render:mask-ownership` |
| 每条路线 | `route:<routeId>` |
| 每项碰撞 | `collision:<caseId>` |
| 每项动态机关 | `dynamic:<caseId>:transition` 和 `dynamic:<caseId>:retry` |

## 信任与范围限制

SHA 证明文件一致性，不证明审批者身份，也不证明 observed 内容真实。此工具拦截缺字段、过期绑定、候选/实验类型、改动文件、实际矩形遮罩归属矛盾和覆盖缺口；原始人类审批、高清质量、组定义是否与渲染端相符、具体碰撞正确性及真实运行画面仍由主线程和审阅者核实。可从文件计算的遮罩归属已由工具实际计算，不以信任边界代替校验。不会从任意日志文字推断批准，更不会把结构齐全的测试夹具变成真实审批。

这是一次只读校验，不是原子发布锁；发布前应在固定工件快照上重新执行。构建清单的内容真实性和完整性由构建过程负责。被引用的原始截图/日志允许不同格式，检查器不做 OCR 或视频识别。

**C03 独立留待后续**：至少五名真实首次玩家；将来需单独验证参与者类型、去重身份、首次接触声明、带时区墙钟及菜单/支路/死亡重试/有效时间等记录，Agent 或自动脚本不能计数。本工具明确返回 `c03.status=deferred`、`blocksM01M04=false`，没有把这五人要求错误前移到 M 阶段，也没有宣称 C03 已验收。

本次未启动游戏、浏览器、桌面控制、goal 或子 agent，未 commit，未改现有候选、地图工具、计划或待办。
