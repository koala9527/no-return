# 南山门／藏经楼相位页独立只读审阅

日期：2026-11-29，Asia/Shanghai。最终读取时间：2026-11-29T11:17:04.940Z（UTC）。范围仅为 tools/build-encounter-space-review.mjs 如何消费 gate/archive 候选及现有产物的数据绑定；不审正殿／钟楼设计，不扩展架构或运行验证。

**结论：列出的核心渲染读取项未发现当前数据下的错配；发现1项P3失败说明展示错误。** 路长采样、罗回弧线、门板旋转、完整扫掠各子路径、盆与灰状态、选项间墙肩恢复及无自动播放均符合当前方案。相位页仍是只读编排，不是实际战斗，也不批准几何、B门槛、M01/M04或生产。

userReview / artReview：**pending**；productionApproved：**false**。本轮只新增本报告，原候选JSON/MD、builder与产物均未修改；没有生成页面、启动浏览器/桌面、运行headless UI或全套测试。

## 唯一可操作发现

**P3：原柱后失败的修订内容被转成 [object Object]，反例条目不能正确阅读。**

位置：[build-encounter-space-review.mjs:45](C:/Code/no-return/tools/build-encounter-space-review.mjs:45)。表达式先执行 f.id + '：' + (f.note || f.remedy || f.minimalRevision || ...)。gate-true-pillar-cover-on-baseline 没有 note/remedy，minimalRevision 是对象，于是字符串拼接已经将其转为 [object Object]。后面的第54行 typeof 检查无法恢复对象，因为接收到的已经是字符串。

直接以现有数据执行该映射的字面结果：

```text
gate-true-pillar-cover-on-baseline：[object Object]
```

影响局限于失败详情展示：原7px缝、8.98px身体和修订槽低余量在页面其他文字中仍能读到，完整JSON/MD也有链接；没有改变墙肩或身体几何，不是生产边界放宽。但该失败列表自身丢失了精确修订信息，不能据列表证明反例已完整呈现。

**最小修正建议：先取 detail，再格式化，再拼前缀。** 例如保持现有优先级，先取 f.note || f.remedy || f.minimalRevision || f.literalFailures || '保留失败，详见数据'；将非字符串 detail 用 JSON.stringify(detail) 转成字符串，最后再拼 f.id。不改候选数据、不改变几何/审批。也可以针对这个条目展示 minimalRevision.note、removedRegionBounds、geometricMinimumRetreat 与 selectedRetreat。无需为此扩展组件或重做相位架构。

## 核心项逐项核对

| 项目 | 源码位置 | 独立判断及依据 |
| --- | --- | --- |
| 来源与审批绑定 | 13–22 | 要求三个候选 productionApproved=false、user/art pending，图像SHA与基线一致；gateArchive.baseline SHA必须等于实际基线SHA。原图字节也复算SHA。现有HTML内嵌数据与导出JSON相同，gateArchive对象与原候选JSON一致。没有把条件几何结果升级为生产批准。 |
| 分支及基线选择 | 35、39 | gate/archive取各自 encounter.options；对应单元取 gateArchive.baseline.capturedUnits。每次draw重新structuredClone基线obstacles，修订选项才删除精确targetObstacle并添加全部retainBounds。切回基线不会累积上次退让；removedRegionBounds只画说明叠层，没有添加floor。 |
| 层与身体尺寸 | 32、39–40、51 | 当前两单元均只有ground且为layers[0]，所以索引0当前正确。halfP=22/scale、halfN=20/scale实得4.490234375、4.08203125，与候选actors字段相同；画的是脚点居中AABB，未用帧宽或圆替代。不是动态通用多层审计，未提出额外重构。 |
| arc-length路径 | 34、42 | 总段长×u，再逐段扣除并插值；单点保持，零长段不产生NaN。当前滑条将u限制在0–1，采样函数不额外钳制不会影响此页面输入。没有按顶点数均分时间。 |
| npcPath/null与门弧 | 42 | 有npcPath取同一采样器；null时从npcMotion.hinge/radius/angleOffsetDegrees和线性门角计算 x=hx+r cosφ，y=hy−r sinφ。符合图像y向下、正门角向北的约定，没有把罗回弧线替成弦或丢NPC。 |
| 旋转矩形 | 43 | corners(door.localBounds)全部使用x=hx+u cosθ+v sinθ、y=hy−u sinθ+v cosθ；厚度和铰点均保留。局部框[0,-1,35,2]在0°/90°对应方案闭开矩形，没有以门外接框代替实体门。 |
| fullSweep | 43 | 仅在整个循环前beginPath；每个pg首点moveTo、后续lineTo、各自closePath；最后一次fill。没有跨多边形串点，也没有逐格透明度累积变深。实读360个凸面均同向非零绕序，因此Canvas默认nonzero填充表现为这些面的并集，不会因相反绕序抵消成洞。没有用fullSweep.bounds当实际扇形。 |
| 盆状态 | 44 | upright读取uprightBounds，tipped读取tippedBounds，tipping按u逐分量线性插值；空盆始终用自己的bounds。倾倒包络另画，未以当帧小矩形冒充整个倾倒包络；这是形状编排，不是刚体翻倒。props[0]/[1]与当前JSON的有灰盆/空盆顺序相符。 |
| 灰持久与倒拖 | 41、44 | 每次draw先重置局部ashActive，再读当前phase.ashActive；true时画两块完整regions。a-tip-right-dip开始即true，直到a-return-door都true；拖回先前阶段恢复false，不依赖播放历史，没有因为返程或u=0清灰。当前regions的polygon恰是其bounds矩形，画bounds与数据一致。 |
| 无自动播放 | 28、36、53、56 | 仅选项、阶段、阶段内滑条与起终点事件调用draw；fillPhases把u设0。未设置requestAnimationFrame、timer或自动推进阶段。对白天然保持到手动操作，不会按一秒占位自行结束；末点不会自动回到NPC开场。 |
| 时间语义 | 28、53 | 本页选择phase后操作该阶段内比例，显示durationSeconds，并明确无自动播放；不是全局秒时间线。当前做法忠实表达阶段姿态，不应称已按真实战斗时序执行整场。 |
| 反例、余量及状态标签 | 26–29、43–45、53–55 | 有编排/非控制器/非动态物理/非AI/非伤害提示，原7px缺口、修订后每侧0.2598px、案架11px不能双人并排均保留；没有缩身体。唯一反例文本错误见上述P3。页面状态固定productionApproved=false和scriptedOnly=true。 |

## 小型内存复核的字面结果

使用Node CLI读取文件，在内存提取builder原样的point函数，通过vm执行少数确定输入；没有执行builder顶层写盘代码，也没有模拟DOM或打开浏览器。此项只是检查采样数学，不替代主代理headless UI QA。

```text
path=[[0,0],[2,0],[2,8]]
u=0 -> [0,0]
u=0.25 -> [2,0.5]
u=0.5 -> [2,3]
u=1 -> [2,8]
singleton [[7,9]],u=0.5 -> [7,9]
zero-length [[0,0],[0,0],[2,0]],u=0.5 -> [1,0]
extracted point source present in generated HTML -> true

g-second-swing,u=0.5: theta=45
npc formula -> [631.7938524157182,1036.1595971334866]
fullSweep polygon count=360
signed-area min=75.68846854212461 max=78.0176002830267
allSameNonzeroWinding=true

HTML embedded data == output JSON -> true
output gateArchive == source proposal JSON -> true
all 5 sourceBindings current SHA checks -> true
renderer halfP/halfN -> [4.490234375,4.08203125]
proposal halfP/halfN -> [4.490234375,4.08203125]
userReview=pending artReview=pending productionApproved=false
```

门弧结果是对第42行公式与当前相位数据的内存复算；未声称读取过画布或浏览器运行对象。图形绕序检查支持第43行默认nonzero路径并集判断，不是像素渲染截图验证。

## 文件绑定与覆盖限制

| 文件 | SHA-256 |
| --- | --- |
| tools/build-encounter-space-review.mjs | 830029356338c734b6afbec7f38b2f79cf2f9deb66ed0f7dbeb18aa92c00529c |
| tasks/campaign-refactor/review-2026-11-28/encounter-space-review.html | 20838ef42565e31c933026d58b10e6c7131bf70a269b6e3c942e36890cddc049 |
| tasks/campaign-refactor/review-2026-11-28/encounter-space-review.json | 576b395fadfa12b39aa810e7fcceced10bb9b434bca335acc36acd2afe556108 |
| 原encounter-space-gate-archive-v1.json | 785e343e1e212a7989441dc450188f8abff5487db06965b337da5a52fdc1a062 |
| 原encounter-space-gate-archive-v1.md | 5bb286d5a59777b2b32642e196314f6df4179e31e23fea0dd41853e2e4f7f972 |

builder在首次读到末次复核期间SHA均为830029356338c734b6afbec7f38b2f79cf2f9deb66ed0f7dbeb18aa92c00529c，未观察到并行变化；报告行号绑定这一版本。原JSON仍为上一轮交付SHA 785e343e1e212a7989441dc450188f8abff5487db06965b337da5a52fdc1a062，没有因本轮漂移。

本报告没有运行浏览器/桌面/headless UI，没有验证Canvas实际抗锯齿、遮挡层级、文字裁切、触屏/键盘交互、viewport缩放或截图读感；这些由主代理UI QA覆盖。没有重跑连续几何自检、物理resolver、真实战斗或全套测试。门闩、拇指、手腕等姿态点没有在此renderer画出，因此当前页面仍只能作为足迹/器物相位说明，不能据两框断言持门、制腕姿态已经审过；这是覆盖限制，不在本轮扩展实现。

建议只修第45行对象格式化，再沿用主代理现有UI QA核对该失败条目。其余所列核心消费项未发现需要在本轮修改的错误；user/art仍pending，productionApproved仍false。
