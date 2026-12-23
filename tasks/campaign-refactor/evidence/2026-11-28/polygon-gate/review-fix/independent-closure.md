# P2 / P3 独立关闭复核

日期：2026-11-28（Asia/Shanghai）。本轮仅复核上级 [independent-review.md](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/independent-review.md) 的 P2 深度锚端点与 P3 字节数组兼容问题，以及此次修复/新增测试是否放宽其他生产边界。

**结论：P2、P3 均可关闭。本次修复范围内未发现需要继续保留的缺陷，未发现对其他生产门槛的放宽。** 这是代码审查问题的关闭，不是候选、美术、玩法或 M01–M04 验收通过。人类 user/art 审批仍 pending，不因合成测试通过而改变。

只新增本文件；未改源码、测试、既有审查、RED/GREEN、候选或审批。未复跑 119 项测试、项目全套测试、候选审计、浏览器或游戏；未提交。未等待或依赖 Parfit 的 `review-fix/final-verification.json`，关闭依据为直接阅读的当前源码、测试、RED/GREEN 字面记录及本轮独立哈希核对。

## P2：深度锚底边误拒——关闭

修复位置：[campaign-production-gate.mjs:332](C:/Code/no-return/tools/campaign-production-gate.mjs:332)。对照：[campaign-occlusion.ts:95](C:/Code/no-return/src/gameplay/level/campaign-occlusion.ts:95)、[世界 Y 映射:143](C:/Code/no-return/src/gameplay/level/campaign-occlusion.ts:143)。

gate 已把遮挡排序锚上端点从 `< world.y + world.height` 改为 `<=`，保留 `Number.isFinite`、合法 world bounds 和下端点 `>= world.y`。现在世界闭区间 `[world.y, world.y + world.height]` 与运行时像素闭区间 `[0,imageHeight]` 通过既有公式一致对应。源码注释明确该字段是排序边界，不是可行走点。

新增测试不是空跑：[底边回归:621](C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:621) 实际调用运行时提取器，要求返回 1 个裁片、1 个白像素，深度锚由像素 8 转回世界 880，再让完整 gate 接受相同资料。两个 ownership 模式共用修复；[转换测试:647](C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:647) 分别覆盖世界 Y `80 / 80.25 / 480 / 879.75 / 880` 对应像素 Y `0 / 0.0025 / 4 / 7.9975 / 8`，使用非零世界原点和 100 世界单位/像素，并断言实际裁片世界矩形。

拒绝边界保留：[越界/非有限测试:671](C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:671) 检查 79.75、-1、880.25、NaN 和正负 Infinity；[文件输入测试:685](C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:685) 另检查 JSON 数字 `1e400`、缺失值和字符串。测试注释正确区分“NaN/Infinity 经 JSON 序列化变为 null”和运行时直接接收非有限数，没有把前者伪称为后者。

此修复仅改变深度排序锚的合法端点；没有改变多边形像素中心/半开归属、路线或出生边界。测试中“negative world Y”是在本夹具 world.y=80 时的越界案例，不能泛化为禁止所有负原点世界；源码仍按相对 world bounds 判断。

## P3：Uint8ClampedArray 被拒——关闭

修复位置：[campaign-production-gate.mjs:147](C:/Code/no-return/tools/campaign-production-gate.mjs:147)。对照：[运行时数组类型:170](C:/Code/no-return/src/gameplay/level/campaign-occlusion.ts:170)。

新函数现接受 `Uint8Array`（包括 Buffer）或 `Uint8ClampedArray`，与运行时一致；仍检查精确元素长度，并逐像素要求实际值为 0/255。未加入普通数组强制转换、扩展到多字节数组、重采样或原缓冲写操作。

[类型回归:634](C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:634) 使用真实运行时接受的 clamped 单白点缓冲，对照原 Buffer 结果，并检查输入不变。[严格性测试:700](C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:700) 对两种允许数组继续拒绝中灰 128 和短缓冲，同时拒绝普通 Array、Uint16Array、Float32Array、Int8Array，均与运行时对照。[子数组测试:719](C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:719) 检查非零 byte offset 的 64 元素视图、首尾两白点，以及包含两端哨兵的完整 backing buffer 未改变。

关闭依据覆盖原误拒与其直接输入边界；没有把 clamped 数组在构造前的数据历史当作本函数可验证的内容。本函数判定的是传入缓冲的实际字节。

## 修复范围与生产边界

本轮做了两项仅在内存中的源码核对，无磁盘回退：

1. 从当前 gate 文本撤回这两处条件变更和对应注释，得到 SHA-256 `ee9c858f38e99e07e6c1a147b5627a7373a7e2b40f7af004b339ea605fbda272`，与上一轮已审版本**逐字节完全一致**。因此 gate 没有夹带其他逻辑修改。
2. 从当前测试文本移除新增尾部 helper/测试，并把临时 fixture 根目录从 `polygon-gate/review-fix` 还原到 `polygon-gate`，得到 SHA-256 `500c79d897438a01bac26b4fdf84e1d20090522fe99f4d4ec7a7e2bd3a0af01a`，与原 98 项版本**逐字节完全一致**。原测试和断言没有因修复被删除或弱化。

生产状态仍要求汇总 `issues.length === 0`；来源/哈希绑定、人类审批、candidate/pending 拒绝、独立数据与真实运行报告覆盖均未改动。多边形/矩形实际白像素未归属与重复归属拒绝也未改动。新增端点兼容和 clamped 类型支持不消除这些门槛。

测试中的 downstream hash 刷新只作用于合成夹具，沿用原 helper；没有修改真实审批。原 98 项测试中的 pending 审批、候选来源、旧绑定、DEV 入口、缺失运行覆盖等拒绝案例全部保留，并出现在新 GREEN 记录。**没有依据从本次关闭推出原候选已经生产通过。**

## RED / GREEN 与版本证据

直接读取 [red.stdout.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/review-fix/red.stdout.txt)、[red.execution.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/review-fix/red.execution.json)、[green.stdout.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/review-fix/green.stdout.txt)、[green.execution.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/review-fix/green.execution.json)。两份 stderr 均为 0 字节。

| 已保存记录 | 字面结果 | 本次解释 |
| --- | --- | --- |
| RED | 2 tests / 0 pass / 2 fail；exitCode 1 | 失败分别为底边锚被拒与 clamped 编码被拒，准确命中原 P2/P3。 |
| GREEN | 119 tests / 119 pass / 0 fail / 0 skipped / 0 cancelled；exitCode 0 | 是修复者已运行的工具测试，本复核未重跑。 |
| 日志测试名独立比较 | 原 98、现 119、缺失 0、新增 21 | 与源码尾部新增测试数量一致。 |
| GREEN 绑定 | gate / tests / runtime 三份当前 SHA 全部匹配 | 当前审阅版本即该 GREEN 所绑定版本；runtime 源码保持旧哈希。 |

GREEN 保存时段：`2026-11-28T06:32:13.411Z` 至 `2026-11-28T06:32:37.508Z`，Node `v24.21.0`。新增 21 项组成：2 个原问题回归、10 个两种 ownership 的锚转换、6 个越界/非有限拒绝、1 个原始 JSON/缺失/字符串拒绝、1 个严格数组校验、1 个 clamped 子数组不变性。

| 固定文件 | SHA-256 |
| --- | --- |
| tools/campaign-production-gate.mjs | `041c8af633ed7a2deb097cf877a2c083df2bdda21b1fc98dd31d5894deff0852` |
| tests/tools/campaign-production-gate.test.mjs | `810548df67f9961983d1334aa2d963427f4f3e4d42edf9571402b227dbcd5094` |
| src/gameplay/level/campaign-occlusion.ts | `1ca29a1e8d2d3f3442d3f6e606b8720ff9936e7107f67fad9ba7ae41dafa0e39` |
| 上级 independent-review.md | `ddb1adeaccf2792b29a48dc0e03cc6e7db4683a3201635cf3536f6522c56a4d3` |
| review-fix/red.stdout.txt | `a920f70253cc8ccd1722015851ae9fa22812173e03efe1e9705b57866100e5d1` |
| review-fix/red.execution.json | `670770dee1cfec96d45dba13f862600a38f04f9f8e59e05c2854bd76a275622a` |
| review-fix/green.stdout.txt | `c8f0d60115307a4fe0c439c255d388ecb8dbd913e7e9d9139d1f9407862b813b` |
| review-fix/green.execution.json | `9cf2281bd6e8511e047c63f29bf3faed21d657651e7eba2d34382a6fad087068` |
| review-fix/README.md | `ac0e07f495f6b89e5bc88f62f911c1eb9f3100415adc027b547c0e25b6aea16a` |

本次独立哈希/测试名核对的 CLI 均退出 0。关键字面结果：

```json
{"recordedOriginal":98,"recordedCurrent":119,"oldNamesMissing":[],"addedNames":21}
{"method":"reverse-only-two-fixes-and-associated-comments-in-memory","reconstructedPriorGateSha256":"ee9c858f38e99e07e6c1a147b5627a7373a7e2b40f7af004b339ea605fbda272","priorGateSha256":"ee9c858f38e99e07e6c1a147b5627a7373a7e2b40f7af004b339ea605fbda272","exactMatch":true,"filesWritten":0}
```

## 关闭边界

P2/P3 之外沿用上轮报告的覆盖限制，本轮不重新审查其他功能，也不重跑当前 pending manifest 或 4K 审计。旧候选 1,228 个未归属白像素属于上轮已存审计结果，此次代码兼容修复没有改资产；本报告不作新的像素计数声明。

本轮关闭仅绑定上表版本和所读 RED/GREEN 记录。真实美术、世界范围、正式遮罩、碰撞/出生、人物前后遮挡与运行验收仍需各自真实证据；人类审批状态不由本 Agent 改变。原问题报告与失败记录完整保留。
