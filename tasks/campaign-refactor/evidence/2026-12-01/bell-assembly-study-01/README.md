**钟楼 assembly 独立模块与限定验证，2026-12-01（Asia/Shanghai）**

本轮仅新增 [bell-assembly-study.mjs](C:/Code/no-return/tools/lib/bell-assembly-study.mjs) 和此证据目录。原计划、接触方案、核心/session/builder、图片及生成包均未写入。没有运行浏览器、Computer Use、游戏回归、生产碰撞或伤害系统。

冻结计划 JSON SHA-256：`7defe9e7a93de6fe771ca68ad1c02979c3f6324583ef8eee54d74961bcf43425`。MD：`0217ebf04fd11e4d440f9681321b785a9a3e22d03b08da08ba69ae4d53f63cbf`。原9项失败、3份 validationHistory 和旧三条带均保留。模块不执行计划或接触文件中的 replayJavascript，不依赖其已有 PASS 推导结果。

模块 SHA-256：`e66b3b13acf1ce6906c9552d92897b46b3b837f4431e4564b1de70b49121ebfa`。此次验证绑定核心 SHA-256：`c8d15607e903a5a9d7c872e9fa07254820737a973b719251d7aa2f0d98f4f110`。所有绑定及图像字节核验详见 [manifest.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-assembly-study-01/manifest.json)。源码可能由主代理后续接入；报告只覆盖所列哈希。

**消费接口**

```js
import { compileBellMotion } from './lib/bell-mechanism-study.mjs';
import {
  compileBellAssembly, sampleBellAssembly, inspectBellAssemblyExposure
} from './lib/bell-assembly-study.mjs';

// 文件读取方先核 raw plan / image SHA，编译器本身没有文件 IO。
const motion = compileBellMotion(plan.motion);
const assembly = compileBellAssembly(plan, motion);
const inspectAssembly = (fromMs, toMs, actorEnvelope) =>
  inspectBellAssemblyExposure(assembly, fromMs, toMs, actorEnvelope);
// 可直接作为 createBellMotionSession 的第4参。
const frame = sampleBellAssembly(assembly, clockMs);
```

`actorEnvelope = {min:[xpx,ypx,zw],max:[xpx,ypx,zw]}`，必须覆盖本次调用全过程的完整人体，包括完整脚框所跨坡面、横木支撑上缘及途中运动；模块不从 layer 名称推断免疫，也不替核心补算任意曲线路线。对外时钟非负，一次 inspect 最长250ms。sample 与 motion 一样在端点之外保持端点姿态；结束后检查仍包含停泊机关及静态构件。

sample 返回 `components`、`staticComponents`、`supportComponents`、`motion`、`timeMs`。所有组件都有 `id, group, shape, bounds:{min,max}`；有中心线的组件另给 `lines:[[{x,y,z},{x,y,z}],…]`。XY均为原1254图像px，Z、半径、绳长为world；不要把Z再除以S，也不要再套相机倍率改变物理量。球类另有 `center/radiusWorld`。槽格另给 `bandIndex/anglesDegrees/radialRangeWorld`，绘制边线为弧格四边的弦近似，实际 bounds 用弧的解析极值，不能把两带整体填成一个实心大框。

当前冻结计划生成 **108 moving + 135 static + 72 support references**。ID稳定如下：

| 类别 | ID/筛选方式 |
| --- | --- |
| 球头/绳/升降杆/滑架 | `head`, `rope`, `suspension-rack`, `carriage-crossbar` |
| 两条槽带，共96格 | `guide-${bandIndex}-${startDegrees}`；bandIndex为0/1，startDegrees为−48,−46,…,46；例如 `guide-1--2`, `guide-1-0`；推荐按 `shape==='arc-cell-bound'` 与 `bandIndex` 分组 |
| 销与槌槽连接杆 | `follower`, `head-guide-link` |
| 左右侧撑 | `guide-side-brace--1`, `guide-side-brace-1` |
| 左右端拉杆 | `guide-end-tie--1`, `guide-end-tie-1` |
| 槽架上横杆/升降连接 | `guide-top-crossbar`, `guide-rack-link` |
| 原柱栏墙 | 保留 baseline 障碍ID；上下同XY支撑柱只保留完整高度的一份 |
| 梯栏 | `stair-west-edge@0`…`@52`、`stair-east-edge@0`…`@52`；每格为局部坡高保守盒 |
| 顶架 | `north-crossbridge`, `south-crossbridge`, `west-overhead-rail`, `east-overhead-rail`, `top-track-0/1`, `track-hanger-0`…`3`, `front-track-bridge`, `rear-track-bridge` |
| 支撑绘制参考 | `deck-slab`, `bell-continuous-stair-slab@0`…`@69`, `foot-beam-neutral-reference` |

**inspect 包含全部 moving 和全部135个 static。** 静态柱、栏、墙、梁、轨道和吊杆没有层豁免，也没有“机构接合”对人物的豁免。楼板、坡板、中立横木只在 `supportComponents`，明确排除于危险暴露，否则站立的接地切触会被误读为持续机关暴露。支撑是否合法、横木是否可踩必须由调用方另判；`supportReferencesExcluded:true` 明示此范围。横木没有已定义的连续下沉/复位/卡住键帧，只显示中立姿态，不伪造这部分动画、动力或卡锁。

inspect 返回 `possibleExposure, componentIds, intervals, staticComponentIds`。`intervals`包含**全部分段，包括空命中段**，因此不得用 `intervals.length>0` 当命中。各段包含 `fromMs/toMs/componentIds/movingComponentIds/staticComponentIds/derivativeBounds`。组件ID表示保守盒可能接触，既不是精确体积碰撞裁决，也不是CombatSystem命中/伤害。

**连续包络方法和输入拒绝**

所有区间在键帧边界切开，再均分到每段≤4ms。角、悬点slide和Z共享核心 smoothstep。单段取中点几何，然后以该段 `max 6u(1-u)/keyDuration` 得到slide速度、竖直速度、角速度上界，各轴按速度上界×半段时间向外膨胀。随θ转动的rope/head/follower/link使用其最大连接半径乘角速度；固定形状的槽带、撑、拉杆、架横杆只随悬点平移；滑架横杆Z固定。伸缩杆端点一个跟随pivotZ、一个固定610，对整个杆盒使用pivotZ速度界仍保守。

绳外露段120world，半径1.5；槽带159–163/169–173，中间槽口保持空白，滑销R166；槽按≤2°弧格、显式含sin/cos极值，非仅角端点抽样。闭盒相交包括切触，数值膨胀只向外。独立90个时刻/边缘点见证补测了中点和端点以外的体积，没有把离散抽样当数学连续性证明；连续性保证来自上述导数界。

编译拒绝非有限数字、非plain JSON、访问器、尺寸/范围非法、重复ID、motion/plan关键字段不一致、未支持的结构种类、导数/膨胀溢出等。`suspension.zWorld`旧字符串只接受严格的 `[pivotZ,有限数值]`语法，再用Number读取数值；无eval/Function。未消费文字里的传动公式。对解析对象只能检查数值绑定，不能认证原文件字节；调用方必须执行manifest中的文件哈希约束。

**限定CLI验证与原样日志**

重放：[verify.mjs](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-assembly-study-01/verify.mjs)，只读执行，无输出文件副作用。独立预期包括固定几何常量、解析点/弧极值、各组件实体见证及反例；未调用计划中的自带检查函数。

```text
node tasks/campaign-refactor/evidence/2026-12-01/bell-assembly-study-01/verify.mjs
```

首轮 [01.stdout.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-assembly-study-01/01.stdout.txt)：12 PASS / 1 FAIL。失败为 `Number.MIN_VALUE`级键帧时长虽然有限，但导数可溢出，编译未拒绝。首轮模块哈希 `93993cf9e3862cd9c8795d07abaa5969bdc37f3a72f9963dd9b93946098a46f3`。

修复为编译时验证各键间peak derivative与最大半段膨胀均有限，并显式拒绝非smoothstep easing。未改测试预期或计划。第二轮 [02.stdout.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-assembly-study-01/02.stdout.txt)：**13 PASS / 0 FAIL**，2026-12-01T04:19:13.256Z，即北京时间12:19:13。红绿两份日志均保留。没有复跑全套门槛/游戏回归。

测试确认：120外露绳与slide/升降同源；108 moving ID跨键不变；槽空隙未填实；全部moving有自身实体见证；static独立参与；所有键均切段；≤4ms；停泊后仍检测；端点不相交但中途穿过的4ms压力曲线会报警；非法输入拒绝。原7500ms“头清槽未清”、旧y608槌头接触以及同XY楼下/half的数值高差仍可重现。

**与 bell-contact-v2 的只读对照，未合并**

初读接触JSON哈希为 `49b4dd11a588cd6661440e6017d1f32aff15bed3fd42deec29e07c9f2555f7e0`。并行任务随后补了独立比对记录，当前验证绑定为 `269fec5790b6deb66e174dd7ca8f9829db2d5fc063b2629e43cb6bf881b54c17`；本任务没有修改接触文件。两次CLI运行各自的开始/结束源哈希一致。

| 项 | 冻结机制计划 | 接触v2 | 接入限制 |
| --- | --- | --- | --- |
| NPC操作脚点 | `[975,588]` | `[977,601]` | 不能复用彼此路线净空结论 |
| 玩家槽侧脚点 | `[963,595]` | `[963,590]` | 接触方案保留的刀鞘会占据机制脚框的一部分；不能直接替换脚点 |
| 横木 | `[966,583,14,10]`低板，可踩，z240–244 | `[969,594,10,2]`全框实体；toe抬起尚待姿态，高度null | 支撑/障碍语义相反；机制NPC扶柱路线会穿过接触方案实体横木 |
| 槽与工具 | `[967,590.5,242]`；44world斜向够距假设 | 口`[969,595]`、Z待定；沿+x插入48.995world刚性鞘、有留置支架设计 | 距离检查不等于口轴、支架、止挡及锁定验证；不可共用卡槽状态 |
| 扶柱 | NPC到`[977,599]`；手目标`[984,608,280]`，未建完整手路 | NPC从`[977,601]`到`[978,602]`；手路`[979,600]→[980,602]→[984,608]`，Z待定 | 冻结手目标z280位于栏240–300高度内，半径2手代理会同时穿东/南栏；仍是未解决冲突 |
| 后续送钟、下楼交钥 | 尚无完整同槌接握/钟体/动作 | 有部分静态脚路，钟体、接握与时序接口为空 | 不能把静态路线PASS升级成机构、送钟、正文动作通过 |

本轮测试直接确认扶柱点落在栏杆闭体积中；原“手伸距32足够”只说明距离，不关闭手掌/腕/前臂连续通行。不能降低/删除原栏来制造通过；需另行设计握点面法线、手臂体积及抬手/撤手轨迹，并按统一角色和横木方案复查。

起手`held`仍不是抱槌释放；最终北停泊仍不是可持握的槌柄/扶托接口；没有钟体、真正bellstrike、冲量、绳张力、材料承载、动画或人类操作验证。半层240、体高88、栏高60和6144换算仍是假设。头/绳/槽/架诊断覆盖扩大只改变预览暴露范围，**不关闭任何原RED/story缺口**，不批准M01/M04/B门槛。`userReview/artReview:pending`、`productionApproved:false`、`physicsVerified:false`保持。
