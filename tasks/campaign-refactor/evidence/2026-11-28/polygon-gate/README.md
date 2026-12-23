# 多边形生产门槛增量 · 2026-11-28

本次仅扩展 `tools/campaign-production-gate.mjs`、`tests/tools/campaign-production-gate.test.mjs`，所有新证据与临时测试夹具放在本目录。`src`、`map-pipeline.mjs`、实际候选图像/遮罩、layout、审批和此前 `production-gate/` 证据均未改动。

此增量取代此前文档“多边形尚不支持”的限制；其他审批、运行覆盖和 C03 边界不变。它实现 M03 的多边形像素归属校验能力，**不代表真实 M03 已通过**。

## 使用与归属协议

CLI 不变：

```powershell
node tools/campaign-production-gate.mjs check --manifest PATH_TO_MANIFEST.json
node --test tests/tools/campaign-production-gate.test.mjs
node tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/audit-candidate.mjs
```

在已有 `pilot.mask.groups` 引用的 `occlusion-groups` JSON 中，将 `ownership.kind` 明确写为 `mask-intersect-polygons`，每个组提供 `polygon`：

```json
{
  "ownership": { "kind": "mask-intersect-polygons" },
  "groups": [
    {
      "id": "example-roof",
      "type": "roof",
      "polygon": [[0,0],[8,0],[8,3],[3,3],[3,8],[0,8]],
      "depthAnchorY": 200
    }
  ]
}
```

以上只是组字段示意，省略原有 schemaVersion/kind/status/binding，不能作为完整审批或生产清单。真实 group 文件变更仍要求按既有资产绑定更新实际审阅；不得把候选声明直接改为 approved。

- 顶点为母图左上原点的**像素坐标** `[x,y]`，允许小数和非凸单环，至少三个顶点；所有坐标必须是有限数值且在 `[0,width] × [0,height]` 内。缺少坐标、字符串/null、非有限值、越界均拒绝。
- 与 `campaign-occlusion.ts` 一样，用有符号鞋带和检查零面积；共线、重复单点、零有符号面积的蝴蝶形均拒绝。没有额外宣称实现多环/孔洞/复杂多边形拓扑有效性验证；单环的填充语义就是现有运行时的奇偶规则。
- 每个白像素按中心 `(x+0.5,y+0.5)` 判定。交边条件为 `(yi > y) !== (yj > y)`，射线条件为 `x < (xj-xi)*(y-yi)/(yj-yi)+xi`；每次相交翻转 inside。没有 epsilon、边缘扩张、重采样或候选边缘剔除。
- 边界归属由上述半开规则决定，不能统一把所有边界都算内部。例如矩形左/上边上的像素中心计入，右/下边不计入；相邻组共享边不应产生重复归属。正反顶点顺序不会改变结果。
- 多边形模式不要求 `pixelBounds`。即使有旧 bbox 字段，也**不参与归属或裁剪**。加速范围只从实际 polygon 顶点推导，最终仍逐点运行多边形包含判定；不能以 bbox 覆盖掩盖非凸缺口或重叠。
- 实际二值 PNG 中每个白像素必须恰好归属一个组。gate 将任意未归属或重复归属设为生产 waiting，返回总白点数、各组计数和最多八个问题坐标示例。计数完整，示例截断不影响拒绝判定；多归属像素在各相关组内都计数，不能把各组和误读为唯一白点数。
- 既有 `mask-intersect-pixel-bounds` 保持不变。缺失或不明确的 `polygon` 简写仍拒绝，不能隐式切换语义。

**深度锚单位保持原 gate 契约**：group JSON 的 `depthAnchorY` 是世界 Y；运行时 `extractTileOcclusion` 输入的同名字段则是母图像素 Y。主线程接线时转换：

```text
runtimePixelY = (gateWorldY - worldBounds.y) * imageHeight / worldBounds.height
gateWorldY = worldBounds.y + runtimePixelY * worldBounds.height / imageHeight
```

本次新纯函数 `analyzePolygonMaskOwnership({width,height,pixels}, groups)` 只处理单通道二值像素与多边形几何，不将深度锚、审批或生产结论混入技术审计。函数对无效几何/编码抛错，对有效几何返回包括未归属/重复在内的真实计数；**调用方不能把函数返回当作生产通过**。正式 gate 另外检查深度锚、来源、审批、完整运行证据，并在计数非零时拒绝。

## RED → GREEN 与运行时对照

- `red.execution.json`、`red.stdout.txt`、`red.stderr.txt`：先新增有效多边形分区及非凸缺口行为测试，旧实现 **2 项失败，退出码 1**；实现尚未改动时保存了源码/受保护文件 SHA。
- `green.execution.json` 和对应 stdout/stderr：**98 项通过，0 失败，退出码 0**。原 68 项完整保留，新增 30 项。
- 7 组几何 × 8×8 像素，共 **448 个位置**，逐位置将单白点 tile 交给**实际** `src/gameplay/level/campaign-occlusion.ts` 的 `extractTileOcclusion()`，比较 gate 的唯一 owner、未归属和重复判定。覆盖非凸分区、穿过中心的共享边/对角线、水平边界、分数坐标、图像边缘、tile 边界、反向顶点顺序和重复闭合点。
- 14 类无效顶点/零面积输入分别与实际运行时拒绝行为对照；另有门槛集成用例，证明有效 bbox 不能掩盖缺失 polygon、非有限坐标、零面积、非凸缺口或实际重叠。
- 测试通过 TypeScript `transpileModule()` 在内存编译当前运行时，再用 data URL 加载，未改 `src` 或生成磁盘 JS。正向审批和运行报告仍完全为合成夹具，不能冒充真实生产来源。

原 68 项中的 URL 解码、防哈希/源图过期、矩形归属、运行覆盖、纯计划/非视觉构建免重新美术审批、资产改变仍使审批失效、同一人可承担两种审阅角色等行为仍通过。C03 至少五名真实首次玩家仍独立 deferred，不阻挡 M01–M04；未新增人数或其他开产约束。

## 真实 4K 候选审计

`audit-candidate.mjs` 是可重跑的只读脚本；JSON 输出为 `candidate-audit.json`，命令/时刻/退出码及脚本 SHA 在 `candidate-audit.execution.json`。它读取原 `chapter-one-layout.json` 的八个组，将 1024 坐标 ×4 映射到 4096 遮罩；实际世界仍为旧候选的 8192²，**不把该范围或映射当成已批准**。

| 实际检查 | 结果 |
| --- | --- |
| 原始白像素 | 521,216 |
| 未归属白像素 | **1,228** |
| 重复归属白像素 | 0 |
| 原有 32 切片 `verifyMap()` | 技术通过 |
| gate 与实际运行时包含函数 | 总计数、各组计数完全一致 |
| 未过滤遮罩送入实际提取器 | 16 个 tile 中 **8 个拒绝**，记录其原始错误 |
| 过滤/剔除白像素 | **0** |
| 审计退出码 | **1**，表示实际归属失败 |
| 生产状态 | **waiting** |

脚本为调用当前运行时私有 `containsPixel`，只在内存转译文本末尾加 export，源码文件字节不变；不是复制一份判定函数来互相印证。另调用实际公开提取器，提供原始遮罩 tile 与合成不透明色像素以隔离几何；因此没有声明实际场景、视觉效果或浏览器运行通过。完整输入 SHA 和未归属坐标示例随报告保存，前后核对原文件及解码像素哈希，**未调用场景中的 `trimNearestNeighborFringe()`**。

本轮来源几何、旧候选遮罩及审批缺口仍然存在；不能为了通过而过滤 1,228 个白点、扩大多边形或伪造审批。本工具现在能计算并拒绝该缺口，实际生产资产修复和真实审阅由主线程后续完成。

## 保存与范围

`final-verification.json` 汇总本轮测试/审计、静态检查、文件哈希及历史证据和受保护源文件字节比较。新测试临时文件仅生成于本目录 `.fixture-*`，结束时验证绝对路径后清理。此前 `production-gate/` 的 README、53/68 测试记录、pending 报告、独立审阅和 final 报告均原样保留；本 README 是此次增量说明。

本轮仅 CLI/文件操作，未启动浏览器或 Computer Use，未新建 goal，未派 agent，未 commit。
