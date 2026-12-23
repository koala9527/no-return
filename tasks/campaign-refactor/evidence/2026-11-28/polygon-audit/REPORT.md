# 真实 4K 候选遮罩：多边形像素归属审计

2026-11-28；只读 CLI；结果目录：[run-tFfRmF](run-tFfRmF/)。审计完成，**现有候选遮罩不满足“所有白像素唯一归属实际多边形”的条件**。它仍是未批准候选，本报告不形成美术批准、生产遮罩、碰撞/出生验收或 M01–M04 通过。

## 本次实际执行与语义来源

读取当前 `design/validation/ink-maps-2026-11-20/chapter-one-layout.json` 的 8 个 occlusionGroups，将每个 polygon 顶点及 depthAnchorY 乘 4，以映射 1024² 标注到原始 4096² 候选遮罩。世界尺寸仍取候选清单中的 8192²；仅作为其已有坐标注册信息，不代表该范围已获批准。

直接读取并用 TypeScript 5.9.3 transpile 实际 [campaign-occlusion.ts](/C:/Code/no-return/src/gameplay/level/campaign-occlusion.ts:51)。在证据目录的副本末尾**只附加私有 containsPixel 的 export**，没有修改判定函数或原文件。实际源码采用半开奇偶规则，在母图像素中心 `(x+0.5,y+0.5)` 测试；其 AABB 预筛选与中心点使用见原文件第 127–132 行。完整 source 快照及编译后的模块保存在运行目录，可审计语义来源。

本次逐一扫描 1,048,576 个原生像素和 16,777,216 个 4K 像素；每个像素执行实际函数的多边形判定。随后用真实色图 tile 和**未裁边的原始遮罩 tile**，直接调用同一实际模块的 `extractTileOcclusion()`，覆盖全部 16 片。没有执行 DEV 场景的 `trimNearestNeighborFringe()`，没有生成或保存任何修正遮罩。

读取实际 PNG，经 Sharp 0.35.3 检查单帧、灰度中性、完全不透明、每个遮罩像素严格为 0 或 255。母遮罩与 tile 文件 hash 符合原清单；16 片重新对照母遮罩逐像素差异 **0**。40 个输入文件（源码、布局、母图/遮罩、清单及所有色图/遮罩 tile）的 SHA-256 前后完全相同。没有读取正在编辑的 production gate 或其测试，没有修改 src、生产工具或原始资料；未启动浏览器、Computer Use、goal、子 agent，未 commit。

## 全图 counts 与 bbox

坐标均为左上原点、从 0 开始的**整数像素索引**。bbox 用 `{x,y,width,height}`；表内区间两端均包含，不与多边形的连续坐标边界混淆。

| 项目 | 1024 原遮罩 | 4096 候选遮罩 |
| --- | ---: | ---: |
| 总像素 | 1,048,576 | 16,777,216 |
| 白像素 | 32,576 | 521,216 |
| 黑像素 | 1,016,000 | 16,256,000 |
| 唯一归属白像素 | 32,576 | 519,988 |
| 未归属白像素 | 0 | **1,228** |
| 重复归属白像素 | 0 | **0** |
| 黑像素中心落在 polygon 内 | 0 | **1,216** |
| 多边形内像素中心总量 | 32,576 | 521,204 |

| 4K 集合 | bbox | 包含端点的范围 |
| --- | --- | --- |
| 所有白像素 | `{x:472,y:612,width:2800,height:2796}` | x=472..3271，y=612..3407 |
| 未归属白像素 | `{x:1732,y:648,width:1540,height:2758}` | x=1732..3271，y=648..3405 |
| 重复归属白像素 | null | 空集 |
| 黑像素中心在 polygon 内 | `{x:1734,y:621,width:1536,height:2779}` | x=1734..3269，y=621..3399 |

1,228 个未归属白点形成 135 个八邻接分量；距最近实际多边形边界最小 0、最大 **2.042726168534013** 个 4K 像素，均值 0.6405607537479379，P95=1.4644401106037561。其中 6 点恰在边界，按实际半开规则在外，不能因距离为 0 而当作“已归属”。1,216 个内侧黑点形成 137 个八邻接分量，最大边界距离 2.0984174286109，其中 8 点边界距离为 0。重复白点列表、bbox、分量均为空，没有省略异常或按阈值忽略它们。

## 按 group 计数

“复制白量”按原生父像素的实际唯一 group 归因；**不是给当前未归属点补造 owner**。每个未归属坐标在机器记录中仍为 `groupIds: []`，另存 `nearestNeighbourParent.groupIds` 解释其来源。

| group | 原生白量 | 4×复制白量 | 当前唯一白量 | 未归属（按父 group） | 内侧黑量 |
| --- | ---: | ---: | ---: | ---: | ---: |
| main-hall-roof | 13,718 | 219,488 | 219,138 | **350** | 338 |
| west-archive-roof | 5,978 | 95,648 | 95,648 | 0 | 0 |
| bell-tower-roof | 2,298 | 36,768 | 36,241 | **527** | 545 |
| south-gate-front-roof | 4,592 | 73,472 | 73,344 | **128** | 128 |
| south-gate-back-roof | 1,586 | 25,376 | 25,272 | **104** | 104 |
| herb-shed-roof | 1,959 | 31,344 | 31,225 | **119** | 101 |
| main-court-west-roof | 1,323 | 21,168 | 21,168 | 0 | 0 |
| main-court-east-roof | 1,122 | 17,952 | 17,952 | 0 | 0 |
| 合计 | 32,576 | 521,216 | 519,988 | **1,228** | **1,216** |

未归属点的 group 来源 bbox：

| group | x 范围 | y 范围 |
| --- | --- | --- |
| main-hall-roof | 1732..2383 | 648..946 |
| bell-tower-roof | 3020..3271 | 1744..1995 |
| south-gate-front-roof | 1796..2395 | 3288..3405 |
| south-gate-back-roof | 1900..2159 | 2800..2888 |
| herb-shed-roof | 2592..2895 | 3152..3244 |

按 group 的完整内侧黑 bbox、唯一白 bbox、polygon 中心数量、group×tile 交叉表在 [group-counts.json](run-tFfRmF/group-counts.json)。按最近边逐条计数、边的索引以及 row/column/`x mod 4,y mod 4` 分布在 [coordinate-distributions.json](run-tFfRmF/coordinate-distributions.json)；异常落在上述五个非矩形组的斜边附近。三个轴对齐矩形组为零差异，与原生整数边界经整数倍缩放的结果一致。

## 按 tile 计数及实际严格提取结果

每片 1024²，tile 编号 row/col 从 0 开始。每片重复归属均为 0。PASS 仅表示该片原始提取器没有抛错；其中 5 片全黑，不能把这个 PASS 当作场景或生产通过。

| tile | 白量 | 唯一白量 | 未归属 | 内侧黑量 | 原始 extractor |
| --- | ---: | ---: | ---: | ---: | --- |
| r00-c00 | 0 | 0 | 0 | 0 | PASS，空片 |
| r00-c01 | 107,344 | 107,166 | 178 | 166 | FAIL，首点 (1736,696) |
| r00-c02 | 112,144 | 111,972 | 172 | 172 | FAIL，首点 (2366,648) |
| r00-c03 | 0 | 0 | 0 | 0 | PASS，空片 |
| r01-c00 | 71,344 | 71,344 | 0 | 0 | PASS |
| r01-c01 | 21,168 | 21,168 | 0 | 0 | PASS |
| r01-c02 | 26,192 | 26,009 | 183 | 189 | FAIL，首点 (3021,1744) |
| r01-c03 | 28,528 | 28,184 | 344 | 356 | FAIL，首点 (3268,1744) |
| r02-c00 | 24,304 | 24,304 | 0 | 0 | PASS |
| r02-c01 | 14,560 | 14,508 | 52 | 52 | FAIL，首点 (1912,2800) |
| r02-c02 | 10,816 | 10,764 | 52 | 52 | FAIL，首点 (2146,2800) |
| r02-c03 | 0 | 0 | 0 | 0 | PASS，空片 |
| r03-c00 | 0 | 0 | 0 | 0 | PASS，空片 |
| r03-c01 | 30,976 | 30,912 | 64 | 64 | FAIL，首点 (1812,3292) |
| r03-c02 | 73,840 | 73,657 | 183 | 165 | FAIL，首点 (2882,3152) |
| r03-c03 | 0 | 0 | 0 | 0 | PASS，空片 |

完整 bbox 与交叉计数见 [tile-counts.json](run-tFfRmF/tile-counts.json)。8 次 FAIL 的原始异常堆栈均保存在 [raw-extractor-results.json](run-tFfRmF/raw-extractor-results.json)，未将错误吞成 PASS，也未先裁边再声称原遮罩通过。

## 根因：最近邻复制的中心标签与放大后的多边形中心判定不同

这次依据实际文件与实际源码验证了完整链条：

1. 1024 原遮罩与原 polygon 在 `(u+0.5,v+0.5)` 的并集光栅逐像素一致，差异 **0**；原生白点没有未归属或重复。
2. 4096 遮罩对每个 `(x,y)` 都满足 `M4096[x,y] = M1024[floor(x/4),floor(y/4)]`，全图差异 **0**。16 tile 对照母遮罩也差异 **0**。
3. 放大 polygon 后，实际运行时判断的是 `(x+0.5,y+0.5)`；反变换回 1024 坐标是 `((x+0.5)/4,(y+0.5)/4)`。这与最近邻父中心 `(floor(x/4)+0.5,floor(y/4)+0.5)` 每轴可相差 `-0.375,-0.125,+0.125,+0.375` 个原生像素，或 `-1.5,-0.5,+0.5,+1.5` 个 4K 像素。
4. 原生父中心在斜边内时，整块 4×4 被复制成白；其中细中心可以越过放大后的斜边，形成 1,228 个未归属白点。父中心在外时，整块复制黑，其中部分细中心落到内侧，形成 1,216 个内侧黑点。全图精确中心光栅与已有最近邻遮罩的异或差异合计 **2,444**，白量净差仅 12，不能仅比白点总数。
5. 每个未归属点的原生父像素都是白且恰好有一个 owner，最近边也都来自该父 group；没有任何有效白点被转移到别的组。其边界距离均小于理论中心位移上界 `sqrt(1.5²+1.5²)=2.121320343559643`。所有内侧黑点的父像素都是黑。该证据排除了本批计数由切片错位、最近邻复制损坏或跨组覆盖造成的解释。

最大未归属距离样例：像素索引 `(3156,1824)`，中心 `(3156.5,1824.5)`；父像素 `(789,456)` 为白，父中心映射到 4K 是 `(3158,1826)`，父 owner 为 `bell-tower-roof`。细中心位移 `(-1.5,-1.5)`，实际判定无 owner，距该组第 1 条边 `[(3144,1836),(3272,1744)]` 约 2.042726 像素。完整父点、中心、最近边和投影见坐标 JSON。

DEV 场景原有 2.2 像素内存裁边阈值确实覆盖本批 1,228 个点，但本次没有调用裁边。删除这些白点只处理一个方向的差异，不恢复另 1,216 个内侧中心；“原始严格提取会失败”与“DEV 派生缓冲可显示候选”可以同时成立。内侧黑点在真实逐像素美术遮罩中可能是刻意留空，因此本报告只称其为**相对当前保守 polygon 并集的采样差异**，不建议自动补白或将 polygon 整体填满。

## 后续正式遮罩制作可复用的规范

以下为可复用制作/验收约束，不是本次对候选的生产批准；无需改动现有生产工具即可作为后续工件说明。

1. **以批准的最终分辨率资产为坐标基准。** 明确母图像素尺寸、mapId、世界范围、像素到世界变换、源图/遮罩/组定义 hash。1024→4096 的 polygon 几何比例映射只改变坐标，不证明 1024 二值标签复制后仍与细像素归属一致；不能用“nearest-neighbour 保持二值”替代 final-resolution 像素归属检查。
2. **声明并统一像素中心与边界语义。** 左上原点，像素 `(x,y)` 的归属点为 `(x+0.5,y+0.5)`，polygon 顶点使用连续像素边界坐标；采用当前提取器半开奇偶规则。共享边/顶点也按同一判定实现处理，不另加 epsilon、膨胀 polygon 或按距离兜底。标注者可以选择多边形、逐像素 owner 或精确 fragment，但数据须足以直接判断每个实际白点的唯一 group。
3. **在最终 4096 网格逐像素制作并审阅遮罩。** 遮罩为无损 PNG，0/255、中性灰、不透明、无抗锯齿灰值。白点必须贴合批准的前景像素，不能靠本候选的保守多边形替代屋檐/叶片边缘审阅；黑点允许位于组的 polygon 内，前提是最终美术设计如此。正式制作不得自动套用本次 1,228 点删白或 1,216 点补白清单。
4. **对未修饰原始工件执行严格归属检查。** 每个实际白像素恰好一个 owner：未归属=0，重复=0。保存全图、每片、每组计数和失败坐标；tile 边界的坐标仍使用母图坐标。原生图层提取器必须直接接收正式 mask 原始内容，不先裁边、补点或跳过错误。空 tile 的 PASS 与非空提取结果分开说明。
5. **保留工件与语义证据。** 锁定判定源码 hash，记录分辨率/中心规则，校验源 PNG、16+16 tile 字节及逐像素重建；先保存原错误，再以新版本制作修正工件并重验。本审计脚本可针对新的明确输入复制为新证据审计，但不得覆盖现有输入或将新结果倒写历史日志。
6. **生产门槛独立。** 像素归属为必要技术条件，不证明艺术质量、前后深度锚正确、完整遮挡类别、真实角色往返/多人物顺序、独立碰撞/出生或路线可达；这些仍按已授权生产验收流程完成。候选 status、pending 审批及历史失败保留。

## 证据与复现

- [audit.mjs](audit.mjs)：本次独立审计脚本；每次调用创建新的 run-* 目录，旧结果不覆盖。
- [audit.json](run-tFfRmF/audit.json)：机器总账、counts、bbox、输入语义、根因布尔核对及候选失败状态。
- [unassignedWhite-coordinates.json](run-tFfRmF/unassignedWhite-coordinates.json)：全部 1,228 个未归属白点，包括母图/局部坐标、tile、父像素、中心偏差、最近边距离。
- [duplicateWhite-coordinates.json](run-tFfRmF/duplicateWhite-coordinates.json)：完整空列表，0 重复白点。
- [blackInsidePolygons-coordinates.json](run-tFfRmF/blackInsidePolygons-coordinates.json)：全部 1,216 个反向采样差异点。
- [coordinate-distributions.json](run-tFfRmF/coordinate-distributions.json)：逐行/列、mod-4 相位、最近边、RLE 及八邻接分量统计。
- [group-counts.json](run-tFfRmF/group-counts.json)、[tile-counts.json](run-tFfRmF/tile-counts.json)：group/tile 双向交叉表与 bbox。
- [raw-extractor-results.json](run-tFfRmF/raw-extractor-results.json)：16 片实际提取结果，包括 8 个原始错误堆栈及成功片 fragment 计数/哈希。
- [input-hashes.json](run-tFfRmF/input-hashes.json)：40 个输入文件 SHA-256、前后不变证明。
- [campaign-occlusion.source.ts](run-tFfRmF/campaign-occlusion.source.ts)、[实际 transpile 模块](run-tFfRmF/campaign-occlusion.audit-runtime.mjs)：语义证据。
- [execution.json](run-tFfRmF/execution.json)、[stdout.txt](run-tFfRmF/stdout.txt)、[stderr.txt](run-tFfRmF/stderr.txt)：实际命令、版本、起止时间、退出码与原始输出；退出 0 表示审计完成，候选归属仍 FAIL。
- [verify-audit.mjs](verify-audit.mjs)、[cross-check.json](run-tFfRmF/cross-check.json)：再次用实际 predicate 和原 PNG 复核所有异常坐标，核对直方图/RLE/分量/组片总账及输入哈希。自检 PASS 不代表候选 PASS。
- [inspection-errors.txt](inspection-errors.txt)：初始只读搜索的三个错误路径原始输出，已纠正定位且未覆盖旧证据。

在 `C:/Code/no-return` 执行：

```powershell
node tasks/campaign-refactor/evidence/2026-11-28/polygon-audit/audit.mjs
# 以新输出目录替换下方 run-tFfRmF；cross-check.json 采用 wx，拒绝覆盖已有复核。
node tasks/campaign-refactor/evidence/2026-11-28/polygon-audit/verify-audit.mjs run-tFfRmF
```

无需 Vite、浏览器、桌面会话、Python 或旧 PC Temp 路径。只依赖项目现有 TypeScript/Sharp 和 Node；source/mask 输入从仓库相对位置读取，写入范围只在本 evidence 目录。
