**南山门柱后净空 v2：独立结构候选及连续包络记录**

记录日期：2026-11-29，Asia/Shanghai。结论：新增柱南 **33×33 原图像素**连续平台，可以在本文固定的 6144 世界宽假设下容纳指定停步、回转、进退路线，以及从平台中心发起的一次 50 世界单位任意方向闪避包络。原 7px 缝和 v1 的 9.5px 凹位不能据此改判通过。新方案仍有 80 单位突进失败、原长刀射程不足以演示拟定遮蔽、游戏攻击不识别墙柱、第一轮门挡刀动作未完成等限制。

本报告与[结构化 JSON](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/gate-pillar-clearance-v2.json)是一项 Agent 设计提案。`status: proposal-not-approved`，`userReview: pending`，`artReview: pending`，`productionApproved: false`，`BGatePassed/M01Approved/M04Approved: false`。没有批准世界大小、NPC 体型、出生或兵器参数，没有实现 AI、伤害、奖励或生产接线。这里的 GREEN 仅表示所列候选几何断言成立。

**绑定与依据。** 本轮实际通过 `view_image` 查看了 [v14 原图](C:/Code/no-return/design/validation/ink-maps-2026-11-20/revisions-2026-11-29/01-blood-night-v14.png)。其尺寸为 1254×1254，SHA-256 为 `390fc6f24833add5d7892e73753ad726a37049196ed7b2ca33145a5ebde048c8`。主代理处理的 v17 不会自动成为本方案图源；下面的新增地面、门框与墙肩也没有被宣称已画在 v14 上。

依据分为三类：正文要求来自[血夜正文第35行](C:/Code/no-return/design/narrative/01-blood-night.md:35)、[第43行](C:/Code/no-return/design/narrative/01-blood-night.md:43)、[第45行](C:/Code/no-return/design/narrative/01-blood-night.md:45)以及 [GDD 第52行](C:/Code/no-return/design/gdd/campaign-ten-chapters.md:52)；可见结构依据是 v14 的柱、门楼和南阶及已有结构草案；新增平台尺寸、墙肩调整、门铰、刀枢轴、相位与时间均为本次 `new-design`。正文要求的“退回阶上—贴柱让开—门边右肋空档”约束了路线次序，但没有给出这些数值。没有从亮度、白区或遮罩提取地面/碰撞。

完整源码绑定及哈希见 JSON `sourceBindings`。v1 JSON SHA-256 为 `785e343e1e212a7989441dc450188f8abff5487db06965b337da5a52fdc1a062`，结构草案 JSON 为 `9a4d61d03280ba42202aa55b8518e2395e36d6a826852241f0512504a9491c17`；它们均保持原文件。这里的 `supersedes` 只表示提供新的南门候选，旧版及失败仍保留供比较，不覆盖藏经楼方案。

**尺度计算与动作证据。** 所有位置、bounds、polygon、path 均是 1254 原图像素，原点左上，x 向右、y 向下；bounds 为 `[x,y,w,h]`。换算仅用 `S=6144/1254=4.899521531100478` 世界单位/图像像素，无像素中心额外偏移。玩家移动脚框为 44×44 世界单位，即 8.98046875×8.98046875 图像像素，half 为 4.490234375。旧 enemy 40×40 仅作第二人的容量参照，即 8.1640625×8.1640625，half 为 4.08203125；不批准为罗回体型。这些框不是圆、受击框或角色 128 宽精灵帧。

| 量 | 来源与单位 | 本轮使用 |
| --- | --- | --- |
| 玩家/旧 enemy half 22/20 | [battle-scene.ts:62](C:/Code/no-return/src/scenes/battle-scene.ts:62)，相邻第63行 | 完整移动 AABB 44/40 世界单位 |
| 逻辑频率 60Hz、基础速度 200、加速参数 3 帧 | [player-config.ts:6](C:/Code/no-return/src/config/player-config.ts:6)、[第12行](C:/Code/no-return/src/config/player-config.ts:12)、[第14行](C:/Code/no-return/src/config/player-config.ts:14) | 稳态一步 200/60=3.3333333333 世界单位，0.6803385417 图像像素 |
| 闪避 500、active 6 帧 | [player-config.ts:45](C:/Code/no-return/src/config/player-config.ts:45)、[第51行](C:/Code/no-return/src/config/player-config.ts:51) | 无卡自由位移 50 世界单位，10.205078125 图像像素 |
| 突进 600、active 8 帧 | [player-config.ts:57](C:/Code/no-return/src/config/player-config.ts:57)、[第59行](C:/Code/no-return/src/config/player-config.ts:59) | 无卡自由位移 80 世界单位，16.328125 图像像素 |
| 方向与位移提交 | [player-controller.ts:107](C:/Code/no-return/src/gameplay/player/player-controller.ts:107)、[第129行](C:/Code/no-return/src/gameplay/player/player-controller.ts:129)、[第273行](C:/Code/no-return/src/gameplay/player/player-controller.ts:273) | 实际零方向当帧位移为0，不能用3帧标量缓动臆造刹车滑行 |
| 长刀 reach60、arc60° | [weapon-config.ts:14](C:/Code/no-return/src/config/weapon-config.ts:14) | 现有占位武器参照，未改成下文170/80°压力刀域 |

新净空边长推导是 `44 + 2×50 + 4×(200/60) = 157.3333333333 world = 32.1119791667 image px`，向上取整为 **33px / 161.6842105263 world**。其中“两侧各留两步”是明确的设计容差选择，不是网络延迟、停步距离定律或生产硬门槛。采用44脚框和一次50位移作为容量目标，是为了使完整停步/转向之外还保有实际已有动作的退让余地；没有按图宽百分比设阈值。

平台净空 `clearSquareBounds=[583,1050,33,33]`，中心 `[599.5,1066.5]`。从中心做满50位移后，各轴最坏方向仍留 1.8046875px / 8.8421052632 world，超过所选两步 1.3606770833px。任意方向位移圆盘与完整脚框、双步容差的 Minkowski 包络落在32.1119791667px方形内，该方形完全位于33px净空。这是连续方向包络，另有八向真实控制器探针补充；不只凭八个采样方向作推断。AABB 不随面向旋转，停步转向的精灵、刀与动画视觉空间尚待验证。

| 对照 | 净宽与世界换算 | 居中后单侧静态余量 | 实际结果 |
| --- | --- | --- | --- |
| 原几何不改 `original-7px` | 7px / 34.2966507177 world | −0.990234375px | 居中脚框同时压柱与墙肩；向北/南一步也各有2处冲突 |
| v1旧凹位 `v1-9_5px` | 9.5px / 46.5454545455 world | 0.259765625px | 静态框可放；南/北稳态一步都撞。真实从静止行走，第1帧仅走1.1111111111world，第2、3帧受阻 |
| 新平台 `v2-33px-landing` | 33px / 161.6842105263 world | 12.009765625px | 中心静态、南北一步、指定路线与一次50闪避包络无冲突；不保证80突进 |

**实际需改的结构与美术内容。** 四柱位置、尺寸全部保留，包括西南柱 `[584,1036,14,14]`；南阶 `[598,1057,50,60]` 原位保留。只在新 variant 中把西南门肩由 `[573,1057,25,9]` 整体南移26px至 `[573,1083,25,9]`，保持25×9实体；补西墙脚 `[573,1066,10,26]`，补连续底层 `[573,1066,25,26]`。这些变更形成柱南停步平台，既不删除柱，也不缩脚框。旧凹位保留原两块墙肩形状供失败对照，不与新方案叠加。

这一外扩涉及门楼西南边缘，须美术重绘地面、墙脚、投影、基底与落差，并确认与 v14 岩岸/台基相容。原图没有证明新位置有承重地面。不能仅将叠层染绿而把它当成图中既有可走区。

门框也作一处明确的新设计：v1铰点 `[613,1043]` 改为 `[602,1034]`，即西11、北9px；扇长35、厚2px保持。采用局部门板 `[0,-1,35,2]`，0°闭合向东，90°打开向北：

```text
x = hx + u*cos(theta) + v*sin(theta)
y = hy - u*sin(theta) + v*cos(theta)
closed = [[602,1033],[637,1033],[637,1035],[602,1035]]
open   = [[601,1034],[601,999],[603,999],[603,1034]]
```

固定构造全部改用 JSON `fixedDoorFrame`：短铰座 `[598,1033,4,2]`、接膝 `[596,1033,2,3]`、东侧固定框板 `[637,1033,28,2]`。东板封住门扇之外的绕行空缺。这是整体替换 v1 的虚拟支座，不能与旧支座并用。门板全扫掠由360个0.25°保守凸多边形覆盖；在铰与闭合止口处仅对指定门框允许小接合盒，**任何角色都不享有该豁免**。完整扫掠未发现越地面或碰柱/非接合框的冲突。

门铰调整的理由是让罗回参照体仍在门扇东侧，并让刀枢轴可落在柱东北外侧；保留原铰点的旧横刀源 `[624,1034]` 到旧/新藏身点的中心射线都不经过柱，旧版不能声称已经遮刀。这次必须重绘独立门板、门闩、铰座及固定框板，并验证手部动作，不是给旧图中的门扇补一个旋转参数就能兑现。

**两人、进退与相位。** JSON有19段相位，总滑条时长15.75秒，全部是手动审阅编排。`g2-dialogue` 的1秒只是滑条占位，`requiresHumanAdvance:true`。按弧长插值的路线端点逐段连续；时间不构成真实战斗窗口、NPC速度或动画批准。

玩家完整主线是 `[623,1105]→[620,1105]→[620,1085]→[620,1054]`；开门时退回 `[620,1085]`；门回闭后经 `[620,1075]→[599.5,1075]→[599.5,1066.5]` 停步转向；再经 `[589.5,1066.5]→[589.5,1060]` 进入指定柱影；第二次横刀及恢复后，经 `[609,1060]→[609,1045]` 接近；最后 `[609,1105]→[623,1105]` 沿南阶退回。完整坐标、各段时间及包络在 `phases`，不能用省略后的路线绕过中间折点。

门开闭时罗回参照体沿 `hinge+[20*cos(theta−25°),−20*sin(theta−25°)]` 移动，并沿明确直线路段到 `[609,1032]`。此处面向东，右肋参照 `[609,1036]`，手/刀枢轴 `[600,1037]`。手连线与近身刀尖参照线均未穿静态结构；近身终点 `[609,1045]` 到右肋44.0956937799世界单位。但脚点到手枢轴约50.44世界单位，人物肢体、执刀姿态与托门接触尚未做动画验证，不能据此宣布正文动作成立。

柱影到窗口路线34.5px / 169.0334928230world；以200稳态速度计算下界0.8451674641秒，编排给1.3秒。所有玩家编排段最高速度约181.2823world/s，没有用更小脚框或超200的线性速度凑进路线；这不等于已验证加速、转角输入、玩家反应或真实窗口时长。另有两体错向走位容量见证：玩家 `[589,1060]→[610,1060]`，40参照体 `[610,1074]→[589,1074]`，完整脚框互不相交，也不碰结构；它只是平台容量对照，不新增生产出生。

**柱后横刀具体定义与未实现项。** 停步平台不等于刀的安全区。指定藏身脚点是 `[589.5,1060]`；在44脚框外，每轴再容许±两步偏移，形成 `coverGuardBox=[583.6490885416666,1054.1490885416667,11.701822916666668,11.701822916666668]`。

刀域原点 `[600,1037]`，采用屏幕顺时针角：0°东、90°南。第一次横刀扇形为 heading60°、全角80°，角域20°–100°；第二次朝柱横刀 heading110°、全角80°，角域70°–150°。两者 reach170world / 34.697265625px，仅在对应 `phase.attackId` 指定的固定相位出现，其他时段不显示伤害域。

**170是遮蔽压力范围，不是现有长刀或获准罗回刀程。** 其推导是最远受保护框角162.478609world，加一步3.333333world，再向上取整到10world。选择它是为了让完整目标框处于未遮蔽刀域内，从而检验“确实被柱挡住”，不能把射程不足导致的碰不到算作柱的功劳。现有长刀60world够不到这处受保护框，仍作为明确反例保留；没有把170、80°写回武器配置。刀长、手枢轴与门/人体比例都需要人类和动作设计另审。

几何阻断规则是从刀源发射径向线段，裁到柱/墙/门框/当前门板的第一个正交点，保留其之前的刀域。不能只从原扇形减去柱矩形，否则柱后仍会错误保留刀域。为避免把门框遮挡冒充柱遮挡，本次单独检查西南柱 `[584,1036,14,14]`：受保护框四顶点均在原始凸扇形内，且从刀源到每顶点均先正长度穿柱。刀源在柱底线y1050北侧，整目标框在南侧；凸障碍的该侧投影影区为凸集，因此四角及分离关系证明整框位于柱影，不是只测中心。最紧射线入柱点为 `[598,1049.4114269710124]`，仍早于柱底y1050。此证明仅适用于指定刀源、框与固定攻击相位，不覆盖接近过程或任意刀动画。

真实 [attack-sector.ts:7](C:/Code/no-return/src/gameplay/collision/attack-sector.ts:7) 到第26行只判断距离/角度，没有墙柱输入。内存调用的字面结果是 `returns=true while candidate pillar-shadow=true`。调用仅以候选手枢轴作隔离探针；不代表游戏已接入手骨原点。**候选射线截断不等于游戏阻刀，当前实现仍失败。** 这也不是把环境AABB改当圆：源函数的目标半径只是原攻击判定输入，平台与遮蔽证明始终使用完整方形移动脚框。

第一轮退阶后的玩家框到刀源最近距离226.3161354277world，大于170，因此固定横刀相位确实够不到完整玩家脚框。但正文的“第一刀被门板挡住”尚未制作：初接近点改为y1054后，本方案仅验证退阶及后续横刀距离，未验证刀尖碰门、门刮衣角或托门接触。不能用本次净空结果关闭这些动作问题。

**失败保留与字面结果。** `retainedV1Failures` 原样保存 v1 的2个南门失败和5个藏经楼失败，未重新改判：50px整扇碰两柱、原柱南7px缺口不足；书架/案间两体并排不足、直线退位穿灰、右沉过西碰倒盆、退位起点已在灰带、向案侧直斜线碰空盆。`newFailures` 另有8项，保留本轮接近点重叠、80突进北/南/西、旧凹位真实一步失败、旧刀源不经过柱、现引擎无遮蔽、现有60射程不能演示遮蔽。

首次沿用y1050接近点时，新门铰所带动的罗回参考框与玩家框相交；连续检查记录接近22、对白720、开门初段12，共754个失败区间。修正只把初接近终点与对应连接改为y1054，没有缩人或抹掉历史。以下为 `validationHistory[0].literalStdout` 中的原字面记录节选：

```text
DOOR cells=360 failures=0
PHASES count=19 intervals=13680 temporalFailures=754 exactFailures=0
CONTINUITY failures=0
UNEXPECTED_FAILURES 754; user/art pending; production false; attack engine occlusion absent
```

修正后 `validation.literalStdout`：

```text
GREEN-02 DOOR cells=360 failures=0
PHASES count=19 intervals=13680 temporalFailures=0 exactFailures=0
CONTINUITY failures=0
CLEARANCE formula=32.11197916666667px chosen=33px
COMPARE original-7px stationary=2 northStep=2 southStep=2 halfMargin=-0.990234375
COMPARE v1-9_5px stationary=0 northStep=1 southStep=1 halfMargin=0.259765625
COMPARE v2-33px-landing stationary=0 northStep=0 southStep=0 halfMargin=12.009765625
CAPACITY all-heading-single-dodge-plus-two-step-guard failures=0
CAPACITY dash80-north failures=1
CAPACITY dash80-south failures=1
CAPACITY dash80-west failures=2
CAPACITY dash80-east failures=0
CAPACITY reference-two-body-counterpass failures=0
SHADOW all4 guarded vertices rawInside=true pillarBlocked=true
CONTACT handLine=0 ribLine=0
UNEXPECTED_FAILURES 0; user/art pending; production false; attack engine occlusion absent
FIRST_RETREAT nearestFootBoxWorld=226.31613542767695 reach=170 rawSectorCannotReach=true
```

小型内存源码复现用 `typescript.transpileModule` 加载真实 `PlayerController` / `resolveMove`；使用完整地面补集与静态柱墙/门框，没有注入动态门板。动态门板与双体时间关系另由连续几何验证，不能称为已运行游戏。真实帧探针记录在 `movementEvidence.actualProbes`，字面节选：

```text
REAL actual-free-dodge totalWorld=[50.00000000000001,0] blocked=0
REAL actual-free-dash totalWorld=[80,0] blocked=0
REAL v2-dodge-N distanceWorld=49.99999999999818 blocked=0
REAL v2-dodge-NE distanceWorld=50.00000000000073 blocked=0
REAL v2-dodge-E distanceWorld=50.00000000000091 blocked=0
REAL v2-dodge-SE distanceWorld=50.00000000000073 blocked=0
REAL v2-dodge-S distanceWorld=49.99999999999818 blocked=0
REAL v2-dodge-SW distanceWorld=50.00000000000073 blocked=0
REAL v2-dodge-W distanceWorld=50.00000000000091 blocked=0
REAL v2-dodge-NW distanceWorld=50.00000000000073 blocked=0
REAL v2-dash-N distanceWorld=50 blocked=3
REAL v2-dash-S distanceWorld=50 blocked=3
REAL v2-dash-W distanceWorld=50 blocked=3
REAL v1-old-gap-walk-N distanceWorld=1.1111111111113132 blocked=2
REAL v1-old-gap-walk-S distanceWorld=1.1111111111113132 blocked=2
REAL attack-sector returns=true while candidate pillar-shadow=true (no wall argument)
```

完整行走探针还记录起步三帧为1.111、2.222、3.333world，零输入下一帧位移0，再反向可满步；并未把累积位移误当刹停距离。北/南/西80突进实走50world、3次受阻仍是失败，不以最后停在合法位置称动作完整。东向80在当前几何可走，但没有扩写成任意方向保证。

**可重放方法与证据边界。** JSON自包含 `validation.reproduceJavascript` 和 `movementEvidence.replayProbeJavascript` 两个函数字符串，前者做连续几何并刷新传入对象的派生预览字段，后者只在内存转译现有源码、返回逐帧轨迹；它们不写文件、不启动浏览器。阅读函数字符串后可在仓库根Node进程中调用，避免把生成数据另写回本报告：

```js
const fs = require('fs');
const D = JSON.parse(fs.readFileSync(
  'tasks/campaign-refactor/evidence/2026-11-29/gate-pillar-clearance-v2.json', 'utf8'));
const geometry = eval('(' + D.validation.reproduceJavascript + ')')(D);
const probes = eval('(' + D.movementEvidence.replayProbeJavascript + ')')(D);
console.log(JSON.stringify({ geometry, probes }, null, 2));
```

直线路段使用两端完整AABB凸包与地面补集/障碍做分离轴检查；地面补集通过从整张1254方形减去全部floor矩形构造，检查整个脚框与内部洞，不只测四角。每相位720区间，对中点角色框每轴加总路径长度/1440的保守位移，旋转门板加 `2R*sin(intervalAngle/4)` 的保守膨胀，覆盖区间内全部时刻及折线拐角。完整0°–90°门扫掠单独用360区间同类包络检查。所存0.25°刀域裁切轮廓仅供可视预览，整框柱影结论依赖上面的解析凸性证明，不依赖稀疏射线采样。容差在 `validation.tolerances` 明列。

本次没有跑全套测试、游戏、桌面或浏览器。连续几何与静态源码探针尚不能决定世界大小、动画读区、战斗节奏、托门动作或实操舒适度。旧版记录保留在 `validationHistory`，源探针未涉及动态门板，不能将两种验证拼称游戏端全程实测。

**renderer schema 增量。** JSON `rendererDelta` 可直接提供主代理接入规则：

| 项 | 必须读取/处理 |
| --- | --- |
| 新选项与绑定 | `optionId=gate-pillar-clearance-v2`，单独加载本JSON及其SHA；保留v1选项及原绑定。图源仍v14 |
| 几何 | 直接取 `geometryVariants[id=v2-33px-landing].layer`，或只对原始capturedUnit应用一次delta；不能把旧9.5凹位作底再叠delta。固定支座换成全部3块`fixedDoorFrame` |
| 失败对照 | 原7px/旧9.5px读取 `validation.result.comparison` 的mid及步长失败；不得把新路线绑定旧几何并显示通过 |
| 人物 | `playerPath`/`npcPath`按累计弧长采样；单点路径静止。`npcPath=null`用该相位`npcMotion`与门角推导，铰点是`[602,1034]`，不可硬编码v1 |
| 门与扫掠 | 使用上文旋转矩形公式；`fullSweep.polygons`每个独立子路径进入同一path后一次fill，避免串点和重复透明叠深。接合盒不作玩家可穿洞 |
| 刀相位 | 仅`phase.attackId`非空时取对应`attacks`；别的相位清刀域。attack角为屏幕顺时针，door正角向北，符号不同 |
| 刀截断 | 先淡画raw sector，再按射线第一个正交点裁切。阻挡为当前layer障碍+固定框+当前门板；本案攻击时门90°，openPolygon与其外接AABB等价 |
| 轮廓精度 | `previewClippedPolygon`是0.25°近似。精细轮廓可加入所有阻挡角点的角度及两侧微偏角、sector端角再排序求firstHit；不可只从扇形减柱框 |
| 空间标签 | 显示33px净空、`coverGuardBox`与柱影射线为不同对象。保留80突进失败、170压力刀域/现有60、游戏无墙遮蔽、人类pending等标签 |
| 交互 | 手动相位/滑条，不自动play；对白保留人工推进语义。页面不声明已运行物理或自动判hit |

交付JSON的SHA-256为 `276e0ae62677e0de4a3b37e14062cea5d2bf5531672b70c77ea6c1ecb38319cb`。本轮仅新增同名JSON和本MD。待艺术修改的核心是西南平台/墙肩与基底、完整门框/可动门及连接层次；四柱和南阶保留。人类审批、艺术审批、世界尺度及游戏阻刀验证仍待完成。
