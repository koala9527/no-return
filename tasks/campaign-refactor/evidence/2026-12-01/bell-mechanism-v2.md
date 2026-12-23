**钟楼M01：同一槌、绳与随动滑槽候选 v2**

2026-12-01，Asia/Shanghai。配套[JSON](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json)已完成；最终为 **12个连续键帧**。它使用同一球形槌头、同一绳、同一弧槽和滑销，由滑动/升降悬点与一根水平转轴产生去摆、快回、下降后第三摆。原楼板、四柱、栏边及短梯的XY范围没有改动。检查结论限于选定高度假设下的运动学、保守空间包络和行走时间预算。

**不是完整正文动作验收。** 怀里释放、足踩横木到传动机构的真实动作、钟体/最终送钟及下楼返身交钥未完成；快回中间有一个瞬时零角速节拍，需要动作与动力学审阅。`status: proposal-not-approved`，`userReview/artReview: pending`，`productionApproved/M01Approved/M04Approved/BGatePassed: false`。没有修改生产代码、源图、旧方案或其他文件，没有运行游戏、桌面、现有浏览器或Computer Use。

**图与正文依据。** 本轮实际使用view_image查看[v14](C:/Code/no-return/design/validation/ink-maps-2026-11-20/revisions-2026-11-29/01-blood-night-v14.png)。钟楼位于图的右中部，能看到四角柱顶、半层板面、南短梯及其侧边构件；画面没有给出楼板厚度、柱/栏高度、绳长、动力传动或独立下层美术，因此不能从这些轮廓恢复真实三维机关。新悬架/绳/槽必须另做资产与美术审阅。图为1254²，SHA-256：`390fc6f24833add5d7892e73753ad726a37049196ed7b2ca33145a5ebde048c8`。

叙事约束来自[正文89行](C:/Code/no-return/design/narrative/01-blood-night.md:89)、[101行](C:/Code/no-return/design/narrative/01-blood-night.md:101)、[103行](C:/Code/no-return/design/narrative/01-blood-night.md:103)、[107行](C:/Code/no-return/design/narrative/01-blood-night.md:107)、[111行](C:/Code/no-return/design/narrative/01-blood-night.md:111)：半层抱槌、横木下沉、去重回快、槌下滑槽、再沉后扫膝、等影退净进身卡鞘、扶柱、送钟和交钥。[GDD54行](C:/Code/no-return/design/gdd/campaign-ten-chapters.md:54)要求两高一低及末摆退净后进横木卡槽。正文规定关系和顺序，未规定本文数值。

已读取[原结构草案](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json)、[连续短梯方案](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json)、[旧三摆占地](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/encounter-space-bell-v1.json)及既有独立审计。原F端点映射不用于本提案，连续连接仍是y652/y602，x933–966；跨缝不重置机关时间、不免疫、不换槌。

**供预览消费的最终motion。** 原图XY以px为单位；Z向上，以world为单位。唯一换算 `S=6144/1254=4.899521531100478`。44玩家框为8.98046875px，旧40参照框为8.1640625px；没有缩人、删柱，也没有把两者当受击圆或精灵帧宽。

```js
motion: {
  worldPerImage: 6144/1254,
  pivotImage: [949,634],
  horizontalAxis: [1,0],  // 摆动竖平面的水平轴，单位向量
  slideAxis: [0,-1],     // 悬点沿Y北滑
  ropeLengthWorld: 140,  // 悬点到球心，不是外露绳长
  headRadiusWorld: 20,
  exposedRopeLengthWorld: 120,
  ropeRadiusWorld: 1.5,
  floor: {
    groundHeightWorld: 0,
    halfHeightWorld: 240,
    stairBottomY: 652,
    stairTopY: 602,      // 仍是逻辑跨层接缝
    rampTopY: 608,       // 在此达到240；之后为平顶落地
    deckThicknessWorld: 12
  },
  actorBodyHeightWorld: 88,
  npcBodyHeightWorld: 88,
  easing: "s(u)=3*u*u-2*u*u*u"
}
```

每两个键之间对 `angleDegrees`、`slideWorld`、`pivotHeightWorld`用同一个smoothstep插值。除表列停留外，不在相位边界造新物体或跳坐标；结束后保持最后姿态，不自动循环。绳中心线长度始终140，球表面之前的外露绳段120。角色高度88只是44的两倍这一初始立体代理，未从精灵或批准的骨骼测得；本轮没有蹲伏、后仰体积变化或闪避无敌。

| id | timeMs | angle° | slideWorld | 悬点Y（px） | pivotZ（world） |
| --- | ---: | ---: | ---: | ---: | ---: |
| held | 0 | −45 | 0 | 634 | 330.1818181818 |
| outgoing-start | 700 | −45 | 0 | 634 | 330.1818181818 |
| outgoing-end | 1900 | +45 | 0 | 634 | 330.1818181818 |
| fast-return-center | 2275 | 0 | 34.2966507177 | 627 | 368.3636363636 |
| fast-return-end | 2650 | −45 | 68.5933014354 | 620 | 472 |
| upper-staging | 3650 | −45 | 166.5837320574 | 600 | 472 |
| second-depression-start | 5650 | −45 | 166.5837320574 | 600 | 472 |
| lowered-third-start | 6350 | −45 | 166.5837320574 | 600 | 420 |
| third-end | 7500 | +45 | 166.5837320574 | 600 | 420 |
| raised-clearance | 8200 | +45 | 166.5837320574 | 600 | 560 |
| parked-north | 9300 | +45 | 362.5645933014 | 560 | 560 |
| window-end-hold | 13300 | +45 | 362.5645933014 | 560 | 560 |

上表完整精度以JSON为准。早先发给主代理的11键中间版已经被此12键替代；JSON `validationHistory`保留修改原因。`held`只是原接口里的“待摆”ID，不表示已在阿阙怀里。

令插值后的滑程为d，角度转弧度为θ：

```text
pivot = [949, 634 - d/S, pivotZ]
head  = [pivot.x + 140*sinθ/S, pivot.y, pivot.z - 140*cosθ]
ropeSurfaceEnd = [pivot.x + 120*sinθ/S, pivot.y, pivot.z - 120*cosθ]
```

这是一套受凸轮/导向约束的运动规律，不是自由重力单摆。去摆1200ms，快回两个375ms半段合计750ms，第三摆1150ms；角速峰值分别112.5、180、117.3913°/s。位置和一阶速度在各键连续，二阶加速度并不连续；中回键的角速瞬时为0。所谓“快回”只证明总时间和峰值更快，不能据此批准动作读感、绳张力、动力或机构能量。

**完整机构，不仅槌球。** `mechanism`给出同一组件的细节，全部为new-design：

- 球头直径40world，绳半径1.5world；球心摆长140。球顶绳接点与头部连接销的少量嵌入分别是指定机械接触，不是角色豁免。
- 槌下弧槽在与XZ摆面平行的平面，Y比悬点南移5.4px。槽角范围−48°至+48°，两条实体径向带为159–163、169–173world，中间6world槽口容纳R166、半径1.5world的滑销。导槽不是另外一条任意危险带。
- 滑销使用**同一个θ(t)**和**同一个pivot(t)**。槽上任意点为 `[pivot.x+R*sinφ/S,pivot.y+5.4,pivot.z−R*cosφ]`。头部连接杆从R158、Y偏移0接到R166、Y偏移5.4px，半径1world。φ仅用于槽实体弧形，运动滑销的φ严格等于θ。
- 两侧撑位于悬点X±27px、Y+5.4px，Z从pivotZ−120到pivotZ+12，半径2world；端拉杆连接弧槽端板。上横杆位于pivotZ+10至+14；连接杆把横杆接到升降悬架。槽、销、撑、绳和槌都随同一悬点抬高/北滑，不能在末摆后单独清空。
- 顶部框架使用原四柱的XY，新增柱高680world假设；固定横桥及纵梁Z652–668，下挂轨道Z612–628，轨道两端Y555/Y640有横桥与吊杆，移动横杆Z608–612。伸缩杆从pivot到610world，半径3world。南端相对原柱轴有25.5px悬臂，承载未验证。
- 可踩横木是`[966,583,14,10]`，顶244world、厚4world，包含40参照完整脚框。下沉2/4world仅作为第一/第二触发输入，不能推导出槽架52world落差的能量。侧向凸轮/封闭传动连线是设计关系，尚无可信资产和动力学。

球与槽面的足够分离为 `5.4*S−2−20=4.457416world`；绳与槽面22.957416world，球与侧撑的X分离11.292132world。滑销与槽口每侧1.5world是未批准的机械余隙，不是美术或制造容差门槛。绳接点、销在槽口、端板螺接和横杆轨道接合有明确命名；没有把角色或任意结构冲突放入豁免名单。该检查不是通用CAD自相交、材料强度或摩擦解算。

**层高、坡面与完整人体。** 原half deck在y608结束，而切层在y602。如果把坡面一直线性升到y602，则y608处只有211.2world，低于楼板底228，角色会从实体板下顶上来。这是保留的冲突。选定修订不动XY：

```text
ground: z=0
stair:  z=240*clamp((652-y)/44,0,1)
half:   z=240
```

y608→602是平顶落地段。`half-stair-head`原矩形表示同一坡/接片的支撑覆盖，其y>608部分不能再额外做成Z240水平实板。完整44/40框必须仍受原floor并集及栏柱限制；half栏外没有地面，楼下地面不能补给half。这个三维解释需要美术/结构批准，当前仅候选。

半层栏杆选定Z240–300，梯栏相对坡面上伸60，围墙上伸120；四柱0–680。所有这些高度都未知于v14。把栏高提高到100world重算会出现槌、槽及连杆冲突，结果保留在`validation.railHeightSensitivity`，不得为了显示绿色直接认定原栏就只有60。

人体暴露代理采用完整移动脚框在坡面覆盖处的**最低地面至最高地面+88**，与低横木重叠还包含244world板顶。中心脚点高度只能用于另一种明确声明的身体模型，不能冒充此保守包络。相位、layer和“高/低”字符串都不参与豁免。

第一摆t1300与第二摆t2275的槌心各在当地坡面以上92world，球体范围72–112world；第三摆t6925在half以上40world，球体范围20–60world，与候选膝带24–36相交。高低体积含义完全是新增人体高度假设；正文的后仰动画未实现。

同XY`[949,600]`在t6925：楼下人体Z0–88，槌球Z260–300，实际垂直分离172world；半层人体Z240–328则被同一球体覆盖。地板下是否可站仍先查ground floor，不能仅凭高度称任何同XY可用。旧`[949,608]`脚框到球心最近距离17.196172world，小于半径20，是真实球—框相交，失败保留。

**等待、进身、卡槽及时间预算。** 下等待点`[949,646]`，上等待点`[949,616]`；不把旧y608当安全点。阿阙40参照位为half的`[975,588]`，从旧949,579移动到新的横木上是明确设计选择，未批准NPC体型、生产出生或姿态。

候选手动操作见证为：

| 时间ms | 玩家路径/状态 | 约束 |
| --- | --- | --- |
| 0–3850 | `[949,646]`等待 | 先看到整组件抬高/移至上段，不靠高标签穿槌 |
| 3850–5250 | `[949,646]→[949,616]` | 连续上梯，不用F、瞬移或无敌 |
| 5250–9500 | `[949,616]`等待 | 槌头去侧面仍不能穿过低槽；等整组件北撤 |
| 9500–10900 | `[949,616]→[949,596]→[963,596]→[963,595]` | 经过y608坡折点与y602接缝，clock不重置 |
| 10900–11400 | 卡槽候选侧停留 | 只给作用位置，不执行卡住/胜负 |
| 11400–12900 | 按相反路线回`[949,616]` | 完整返程存在，人物未缩小 |

连续路径的全框floor并集减障碍检查无踩空/压柱，P/N包络未重叠。**这是输入可实现的候选路线和预算，不是已经由真人或键盘运行完成的路线。** 本任务没有执行主代理的新运行库。

速度依据为[player-config.ts:12](C:/Code/no-return/src/config/player-config.ts:12)的200world/s，[第14行](C:/Code/no-return/src/config/player-config.ts:14)的3帧加速，[player-controller.ts:273](C:/Code/no-return/src/gameplay/player/player-controller.ts:273)之后的60Hz移动积分。44/40来自[battle-scene.ts:62](C:/Code/no-return/src/scenes/battle-scene.ts:62)及相邻第63行。地表斜长用于保守预算，不把投影距离当完整爬升距离：

- 上移30px，但沿坡面长度219.958268world。以200速度、起步损失1逻辑帧计算约1116.458ms。3650–5650的2秒间隔再扣200ms读招假设与2帧微停，剩 **650.209ms**。
- 从上等待到卡槽侧的路径长度190.942619world；基础行走加起步约971.380ms。9500–10900的1400ms编排本身有约428.620ms余量，低横木另预留40ms。
- 9300–13300的4秒退净区间，按往返两次上述路线、每次2帧转角、200ms读招、300ms插鞘，以及每次8world的低板上/下额外路程（40ms）合计2589.426ms，剩 **1410.574ms**。200ms、2帧和300ms是明确设计预算，未当作人的通用反应速度。

只用目前预览的200平面速度会比这里的斜长预算快；不可因此宣称真实上楼速度已批准。4world低板能否踩上、插鞘动作耗时和误操作恢复仍需运行/动作审阅。13300之后机关保持停泊，不在玩家尚未退走时自动重启。

卡槽点`[967,590.5,242]`，玩家脚点`[963,595]`。脚框边缘几乎贴到槽并不证明刀鞘够长：给定手代理`[963,595,264]`，直线工具长度需要36.799355world，原32world假设实际不足4.799355，作为失败保留。改用44world鞘代理（以一份脚框宽作为显式设计尺寸选择），余7.200645world；不是取自已批准武器资产。最后一段插入横木为预期接触，手/工具动画、可操作方向与触发距离尚未实现。

扶柱也不沿用旧194.56world隔空距离：在停槌且卡住之后，阿阙另走`[975,588]→[977,599]`，约54.778316world。完整40框与柱/栏及停在963,595的玩家不相交；到东南柱面点`[984,608,280]`最近脚框边缘距28.017792world，落在另设32world手伸代理内。这里只证明一条近柱路线和几何距离，不能称已经做出失衡扶柱动画；之后下楼再回来的完整双人编排仍未设计。

**为何必须检查整槽。** t7500时，玩家若抢到`[949,604]`，槌球已在右侧，球—人体分离56.994949world；但同一弧槽的实体点`[949,605.4,247]`仍处在人体内。因此“末摆槌头离开”不能作为窗口条件。方案必须7500–8200抬升整槽架，再8200–9300整体北移至Y560。停泊后槽最低387world，槌最低441.005world，完整路线同时按实体和时间检查；不能仅将头渲染隐藏或换layer。

**连续检查方法与字面结果。** 自包含算法在JSON `validation.replayJavascript`，可在仓库根Node中读JSON、人工检查函数后调用；无浏览器、无源码写入。只给两文件，未新增测试脚本。

```js
const fs = require('fs');
const D = JSON.parse(fs.readFileSync(
  'tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json', 'utf8'));
const result = eval('(' + D.validation.replayJavascript + ')')(D);
console.log(JSON.stringify(result, null, 2));
```

0–13300ms分2660个5ms区间，所有键及路线阶段边界均对齐。槌球、绳胶囊、伸缩杆、滑销、连杆、撑和槽实体在每区间取中点保守盒，再按smoothstep全段最大一阶导数给位移膨胀；弧槽分2°小段，显式含cos极值。身体全框/坡面高度包络加200world/s区间位移界。地面采用完整矩形减floor并集，非只测中心/四角。区间覆盖全部时刻，不能误称为密采样就保证连续安全。

保守头盒与南栏出现4个候选区间时，进一步使用**精确球心到栏AABB距离−20半径−区间运动界**；连续下界分别7.334735、7.261637、7.637473、8.433941world，均正。另以2ms连续距离界复核球—西南栏，最小下界8.809598world。没有因此删栏、缩头或用小数凑静态零接触。保守盒本身最小间隔为0，并不矛盾；精确球不是其完整外接立方体。

```text
CONTINUOUS intervals=2660 remainingOverlapKeys=0 sphereRefinements=4
FULL_FLOOR_HULL failures=0; NPC_40_legal=true; simultaneousBodies=0
CONSERVATIVE_ACTOR_MIN world=11.300737251922728 at={"t":1900,"component":"guide-1--2","who":"player"}
BROAD_BOX_MIN world=0; refined=true; no claim AABB boxes never overlap
EXACT_SPHERE_RAIL_LOWER_BOUND world=8.809598111854008
SAME_XY groundSeparationWorld=172 halfHeadContact=true; OLD_y608 distance=17.196172248804032 radius=20
HEAD_CLEAR_GUIDE_NOT_CLEAR headGap=56.994949366117 guidePointInsideBody=true
TOOL32 FAIL required=36.799355051715885; TOOL44 candidateRemaining=7.200644948284115
APPROVAL user=pending art=pending production=false; dynamics=false human=false
MANUAL_UPPER remainingMs=650.2086605351254; MANUAL_IN_JAM_OUT withLowPlateAllowanceRemainingMs=1410.5738055549382; noHumanRun=true
```

上述净空仅针对JSON里的定高框架、原XY结构及指定双人路线。槽面与槌4.457world、滑销单侧1.5world等机械间隙不能上升为制造或操作舒适性结论。静态框架的柱梁端部、横桥及轨道吊杆按指定接合相连；没有求材料形变、绳张力、惯性、摩擦、台阶步态或人类误差。

**保留的失败与修订。** `retainedV1`保存旧三条带及原反例、独立审计：第一`[933,630,33,8]`、第二`[933,616,33,8]`、第三`[933,598,33,8]`仍只是未由同一机关产生的旧占地，绝不拿来替换当前槌轨迹。旧“ground不同层不命中”只作为历史语义，本次用真实高度差重新举证。

- 原652→602线性升坡与y608楼板打架；保留XY，改为608到顶、602跨层。不是让人物在板里走。
- 初版2600ms球心到西南栏距离11.628538world，小于半径20，真实撞栏；3100ms槽体R170、φ−35°的实体点位于南栏中。这些RED的旧motion/mechanism、精确见证和结果保存于`validationHistory`。
- 初版顶部伸缩杆613与横桥底612冲突；调整固定梁高度并补真实端吊杆/横桥，未把杆裁短藏起来。
- 抬高快回终点后的中间版本，回摆中心相对坡面124.727world，存在变成头顶掠过的语义缺口；增加2275ms中点恢复92，明确保留瞬时零角速的动力学限制。
- 旧y608仍被当前真实槌球碰到；头清了槽没清；100world栏高压力复算冲突；32world工具不够，均保留。
- 起手头离所设怀位约323world，未完成从怀里释放；并未凭`held`名称通过。钟体接触、第三声动作与阿阙交钥路线也未关闭。

**主代理接入约束。** 我初读通用库时发现尚未消费slideWorld、rampTopY，人体仍只用中心地面高，已即时告知；未修改库，也不认证主代理之后的修订。

必须在采样和连续包络中一起应用滑动悬点；rope/head/guide使用同一时间和角度。Space起钟、P暂停、R重置应使角色与机关共享明确时钟，跨y602/652不能重置或清接触。显示非当前层实体时也须保留数值高度语义；若只显示当前层而隐藏危险，不代表危险消失。head-only预览必须醒目标“仅槌头暴露，未包含绳/槽/架”，不得继承本报告全组件结论。仍只记录接触，不接CombatSystem伤害、胜负、AI、奖励或生产出生。

建议俯视图同时给XZ剖面；用屏幕表示高度时不得再把camera缩放乘进world尺寸。槌头可用半径20球，绳显示到120长度的球面接点，避免把绳画成穿过球心；槽体两实体带和中间空槽需分别画，滑销始终R166、同θ。新平台/桥梁/传动结构不能通过把v14叠到底图而声称已经画好。

**待艺术与下一轮问题。** 优先验证60栏高、240楼板高及680柱高是否合场景比例；顶部悬臂、升降架、下挂弧槽、侧撑、横木与卡槽需独立资产。保持四柱/楼板/短梯XY的前提本轮成立，但高度和承重尚未批准。若人类不接受快回中心的停速节拍或起手抱槌缺口，须重新设计接触与驱动曲线，并保留本轮结果，不能将“运动学可放下”当成正文忠实度通过。

JSON SHA-256：`7defe9e7a93de6fe771ca68ad1c02979c3f6324583ef8eee54d74961bcf43425`。来源绑定在本轮末检查均未变化，图像尺寸与SHA一致。最终只新增本JSON和MD；没有新chat、子agent、生产改动或提交。
