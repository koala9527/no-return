**M01同一槌抱持/送钟 v3：有界两轮设计，RED冻结，不可接为完成序列**

2026-12-01，Asia/Shanghai。本轮结论是 **`integrationBlocked:true`**，不是几何通过。已给出有限双臂、固定双握把、有限钟壳/击面、托架、独立pre/post时序与同一机构采样接口；两轮实际冲突均保留，停止继续搬钟架或增加承重机构。`userReview/artReview:pending`，`productionApproved/physicsVerified/skeletonVerified/animationVerified:false`，没有通过M01/M04/B门槛。

最终数据：[bell-held-strike-v3.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3.json)。SHA256：`38bd5c7f8703a3724260427db036bd1d154a061ff04689dcd683e39a3b163bf7`。冻结源v2 JSON仍为 `7defe9e7a93de6fe771ca68ad1c02979c3f6324583ef8eee54d74961bcf43425`，MD仍为 `0217ebf04fd11e4d440f9681321b785a9a3e22d03b08da08ba69ae4d53f63cbf`。未修改v2、源码、图片、主slot、Parfit扶柱或生成包；只写本JSON/MD及 `bell-held-strike-v3-evidence/`。

本轮实际用view_image查看1254²的v14。钟楼半层、四柱与南短梯可见，但图中未画出本文握把、实体钟、托架、架绳或真实身体姿态；这些都是新设计，需要独立资产和美术批准。来源为[正文89行](C:/Code/no-return/design/narrative/01-blood-night.md:89)的坐姿怀抱、[101行](C:/Code/no-return/design/narrative/01-blood-night.md:101)的同槌放出/三摆、[107行](C:/Code/no-return/design/narrative/01-blood-night.md:107)的托稳送钟、[111行](C:/Code/no-return/design/narrative/01-blood-night.md:111)的下楼返身，以及[GDD54行](C:/Code/no-return/design/gdd/campaign-ten-chapters.md:54)。本文没有把正文动作简化成“够距就通过”。

**可执行数据接口与禁止接入条件**

`clips.pre.keyframes`、`clips.post.keyframes`沿用 `{id,timeMs,angleDegrees,slideWorld,pivotHeightWorld}`；每段角、slide、Z使用同一个 `3u²−2u³`。`motion`其余值继续引用v2：S=6144/1254，pivot基准[949,634]、slide轴[0,−1]、摆面轴[1,0]、中心绳长140、外露120、球半径20、原两带滑槽及连接件。**从头到尾同一球/绳/槽/架，不脱开，不在相位边界复制新槌。** 新握把在pre/core/post全程存在，不能只在握持时出现。

pre为0–5700ms，末点与旧t0的pivot/head/ropeEnd逐值完全相同；core仍是原12键、原局部0–13300ms；post从旧13300的整机构原姿态逐值接续，局部0–11800ms。global可将core偏移5700，但不得重写原key数据或在楼层切换重置时钟。post还需等待900ms插鞘、留置状态、扶柱与双方让位的显式条件；这些条件没有在此做统一runtime。

主代理可读取这份数据渲染RED预览，但不应自动播放为完成的剧情。最终 `integration.readiness = RED_GEOMETRY_BLOCKED_DO_NOT_AUTOPLAY_AS_VALID_STORY`。没有通过整机构到新钟体的净空，不能只播放球头并把绳/槽/梁隐藏。

编译适配仅可在调用方内存克隆v2，给克隆plan.motion与motion参数设置同一clip keys，旧文件不写。现有assembly compiler校验低板 `bottom=deck` 的旧关系，不能把新top248直接塞入原footBeam字段；应保留原编译基线，另传核心248的support patch，并在绘制中明确替换旧中立低板参考为独立v3低板。此处只记录接口风险，未修改module。

**同一NPC/低板/工具约束**

NPC完整40框、root `[975,588]`不缩小。低板XY仍 `[966,583,14,10]`，楼板仍240；中立底244/顶248，press2后242/246，press4后240/244。完整人体使用240到248+88=336的保守包络，未用坐姿/弯腰降低碰撞体。旧v2底240的低板压2/4会分别穿楼板2/4world，作为RED保留，不挖recess。

slot绑定当时文件哈希 `bd956417ca316fa5b4441770f76f03a8871bd175e06365c0d7faa8c91867cebc`。固定cheek为 `[964.8,589.8,1.2,1.4]`、Z240–250；留置鞘从 `[959.01953125,590.5,246]`到 `[968,590.5,246]`、中心线44、半径1。整个cheek与留置shaft进入本次占地检查，未给手臂/槌开bore豁免。

玩家post入口 `[963,596]`，第二轮让位路线为 `[963,596]→[963,602]→[936,602]→[936,580]`，2400ms。起点完整44框与cheek净距只有 **1.517703world**，保留低余量提醒；其后先南退再西行避开新钟体。按smoothstep路程参数的最大指令速度168.421world/s，低于200参考；这不是实际控制器/真人操作见证。完整矩形路线并集检查未发现地面缺口或柱/新道具重叠。

此前条件NPC回程 `[977,599]→[975,599]→[975,588]` 的完整40框静态路线见证保留，但最终已置 **`active:false`**。主代理转发的Parfit协调报告给出终点 `[979.05,601.05]`、掌点 `[985,608,310]`；两者未连接，本稿不注入旧起点、不伪造中间返位。Parfit的17/17 finitearm仅按消息记录，159ms无板支撑下降及负重仍未验。主slot30/30、runtime02 6/6也只按消息记录；slot旧JSON validation绑定旧core，不转称新core执行，更不传承为本稿全序列通过。

**有限握点与同槌几何**

持有候选姿态θ32°、pivot `[949,588,420]`，head约 `[964.142029,588,301.273267]`。同球固定两根半径2、切向范围17–29world的握杆，侧向world Y分别−8/+8。切向 `T=[cosθ,0,sinθ]`，握点 `head+26*T+[0,±8,0]`：

```text
左：[968.6423154550563,586.3671875,315.0511674081637]
右：[968.6423154550563,589.6328125,315.0511674081637]
```

双肩Z308、相对root的Y偏移±12world，上臂24、前臂24、臂/手半径3，均为新增人体假设。等长两段IK求肘，不伸长骨段；超48直接失败。初始肩手距32.187223world，第二轮最大已采样39.848707world；手球与槌球面初始净距4.202941world。握杆根部与球、手与其自己的握杆为明确预期接触；仅腕部6world终端握持区可另列接触，不能把整臂/球/槽互穿豁免。

这些数据给出了有限可视身体代理，但没有坐姿骨盆、腿、膝、怀抱面、重心或实际皮肤骨架。pre先松手，再抬升整机构、移到旧起点、降下，新增了明显的准备节拍；这不等于正文“槌从怀里荡出来马上扫梯”已经忠实实现。

**两轮结果与确切RED**

第一轮（北向送钟）冻结在 [01-proposal.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3-evidence/01-proposal.json)。post8400ms同pivot向北移到Y584.4，出现两处实际实体点相交：

| 失败 | 实际见证 | 解释 |
| --- | --- | --- |
| 右侧撑进入NPC | `[976,589.8,320]` | 位于未缩小40框的XY范围 `[970.917969..979.082031,583.917969..592.082031]` 与Z240–336内部 |
| 槽进入托板 | `[962.365509,589.8,280.919181]` | R161、φ24°实体槽点位于托板XY `[961,586,6,4]`、Z277.273267–281.273267内部 |

初轮还发现把柱/托脚当球帽胶囊且端点Z240，会穿进楼板；第二轮显式改为底端平截的柱体，不把球帽埋板说成无害。此为新道具几何定义修订，原四柱不动。

第二轮（西侧钟、同Y角度送）冻结在 [02-proposal.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3-evidence/02-proposal.json)。有限钟壳中心 `[951.8015018819484,588]`，底部开口，Z280–316的壁为外R32/内R28；上肩Z316–334逐渐收至外R20/内R16，顶Z334–338。新增两柱简架、横梁与短吊杆，不发明更复杂动力系统。post持稳后θ32→28，在9000ms到达钟东侧：球心 `[962.414783,588,304.387337]`，轴距52=32+20，实体外切。

此轮仍失败：

| 失败 | 实际见证 | 解释 |
| --- | --- | --- |
| 横梁穿外露绳 | pre0，绳r=77.825775处 `[957.417430,588,354]` | 与新增横梁中心线重合；绳半径1.5、梁半径4，有限半径总侵入5.5world |
| 升降槽穿钟壳 | pre1550，R171、φ0°点 `[949,593.4,283.094388]` | 到钟轴29.806014world，严格位于实体壳半径28–32及Z280–316内；不是AABB假阳性 |

四处实体见证有独立断言脚本 [exact-witnesses.mjs](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3-evidence/exact-witnesses.mjs) 和 [03-exact-result.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3-evidence/03-exact-result.json)。退出码0表示这些失败断言得到证实，**不是候选通过**。

钟面外切本身可计算，但smoothstep终点法向速度为0，因此没有敲击冲量或第三声证明；不能命名为bellstrike通过。托架只有有限几何支承面，升降机构、绳张力、握把强度、两手承重、落稳阻尼仍未知。

**检查范围及脚本自身限制**

第二轮检查pre1425、core3326、post2950，共 **7701个≤4ms区间**。使用完整旧moving+固定frame/栏柱/坡板/楼板，新握把全程加入，新增钟/架/托板与主cheek加入；留置shaft在post加入。中点体积以smoothstep速度导数界膨胀，并做球/胶囊到静态盒的精确距离细化。原框架未出现剩余候选对；这只描述该有限计算，不是整体物理/人体证明。

第二轮保留 **1504条组件对记录**：1500条为新钟/横梁与整机构的保守候选，4条为有限前臂末端与自身握把的未解决保守包络。不能把1500条都称独立真实碰撞；上表精确点单独证明两处实质冲突。完整双人路线矩形检查通过5个旧条件分段，但最新Parfit端点不在该见证里。

手臂用有限IK、端/中点盒及2world外扩，尚无覆盖全部IK导数的通用证明，四条腕/柄记录未清。运动人体使用中点体积与补充路线包络，未提供统一所有身体/动作相位的连续证书。没有以采样数掩盖这些限制。

首轮审计器曾把槽格绘制线误当无半径胶囊，六个距离结果成为null；首轮记录原样保留，不据其距离宣称通过。第二轮将槽格作为实体解析包络，同时独立实体点确认第一轮槽/托板冲突。首轮手/臂到槌外接盒的保守假阳性也在第二轮改用球/线段距离细化；这不撤销真实槽/人体失败。

证据： [01.stdout.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3-evidence/01.stdout.txt)、[01-result.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3-evidence/01-result.json)、[02.stdout.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3-evidence/02.stdout.txt)、[02-result.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3-evidence/02-result.json)、[03-exact.stdout.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3-evidence/03-exact.stdout.txt)。第一轮脚本已据当时分支重建为 `01-audit-reconstructed.mjs`，明确标重建；第二轮源码原样保存 `02-audit.mjs`。不执行JSON自带代码。

后续最小决策是明确是否另开设计轮重做钟及支撑与整槽升降的关系，再解决坐姿抱持/直接释放及接握承重。当前数据可作为失败预览和约束输入，不能接成唯一通过方案。新增钟体/简架/握把/托板都需艺术重绘；原图、原12键、原失败记录继续保留。
