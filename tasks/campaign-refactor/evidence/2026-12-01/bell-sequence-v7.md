# v7 三摆、当前脚板与新槽接口候选

2026-12-01。新增 `tools/lib/bell-sequence-v7.mjs`、`bell-sequence-v7.json`；唯一人物仍使用冻结的 `bell-character-profile-v6.json`，v6 原数据/采样器均只读。候选已能从怀中直接首摆连续播放到快回、更低第三摆、进身、插鞘及留鞘阻挡再踩。范围优先到新 slot 接口；扶柱、托槌送钟、钟声与返程尚未接续。`status:proposal-not-approved`，user/art pending，`productionApproved:false`。

```js
import { compileBellCharacterProfile } from './tools/lib/bell-character-profile.mjs';
import { compileBellSequenceV7, sampleBellSequenceV7 } from './tools/lib/bell-sequence-v7.mjs';

const profile = compileBellCharacterProfile(profileV6Json);
const sequence = compileBellSequenceV7(planV7Json, profile, directReleaseV6Json);
const frame = sampleBellSequenceV7(sequence, timeMs);
```

`sequence.durationMs=9000`。单一外部时钟，有限时间钳到 0..9000，没有层切换重置或内部自动播放。XY 全为 v14 原图像素、Z/长度/半径为 world，`worldPerImage=6144/1254`。核心依赖 `bell-character-profile.mjs`、`bell-direct-release.mjs`、`bell-mechanism-study.mjs`、`bell-assembly-study.mjs`；页面打包需包含这些只读依赖。编译器不读文件或执行文本；消费者按 `profileSource/baseSource/sourceBindings` 另行核对原文件 SHA。

| 时段 ms | 相位 | 可播放状态 |
|---|---|---|
| 0–600 | `seated-lap` | 同一初始怀位、脚板中立 |
| 600–800 | `first-press` | 板真实下压 0→2，双足随板，骨盆保持座面 |
| 800–1200 | `direct-release-withdraw` | 同一槌直接摆出，双手撤回 |
| 1200–2400 | `first-outgoing` | 首摆至 +32°，全摆时长1600ms |
| 2400–3200 | `fast-return` | +32°→−20°，800ms |
| 3200–3500 | `second-press-lower` | 板2→4，悬点420→408，槌/绳/槽/连接件连续下降 |
| 3500–4700 | `third-lower-swing` | −20°→+32°，低位第三摆 |
| 4700–5500 | `clear-shadow-unload` | +32°→+45°停泊，板4→2→0，悬点回420 |
| 5500–6400 | `enter-slot-window` | 独立全44玩家短路线进入新槽侧 |
| 6400–7300 | `insert-new-slot` | 完整44长刀鞘沿−X连续插入 |
| 7300–7500 | `sheath-retained` | 同一完整刀鞘留置 |
| 7500–8600 | `attempt-press-blocked` | 7500–8000请求下压0→2，实体孔/托条几何限制实际最多0.4；保持至8600 |
| 8600–9000 | `release-blocked-pressure` | 实际板回中立，刀鞘仍留置 |

相位区间前闭后开，最后包含9000。所有数值均为本轮设计假设，不是正文或源代码自带时长。首摆/快回/第三摆 smoothstep 峰值角速度分别60/97.5/65°每秒；快回全幅缩短，因此用实际角速度同时说明“更快”，不只比较时长。共享 `head`、绳长140、外露绳120、头球20。没有释放前升架或回旧起点。

悬点 XY 固定 `[949,607]`，摆平面 YZ。第二次下压的凸轮关系为：`pivotZ=420−6*max(actualDepthWorld−2,0)`。去摆/回摆位于Z420，第三摆位于Z408。第一摆角0在1600ms，槌心 `[949,607,280]`；第三摆角0约4006.9462403704556ms，槌心 `[949,607,268]`，同一XY低12world。原楼板Z240，第三摆头体范围248..288；这是有限体积候选，不能由“膝盖”文案给予玩家豁免。玩家前两摆后仰/上末级动作尚未采样。

板保持 `[942,587,14,10]`、厚4、中立Z244..248、最大压量4，最低板底240不进入楼板。角色仍20/18双臂、24/32双腿、完整40移动预留；每次采样只改变两足目标Z为真实板顶，IK返回固定骨长下的新膝/踝，骨盆和座面不下沉。返回 `supportDiagnostics.feet` 检查完整足底投影/高度，`seat` 检查骨盆与原座面；均明确 `loadApproved:false`。没有将角色整体随板平移或缩腿。

直接降低v6机构会使原弧槽进入楼板：旧外带R169..173、pivot408的真实材料点 `[943.6,607.0060914376778,237.00000260447894]` 在原 slab Z228..240内，已保留几何RED。v7将槽两带半径显式改为147..151与157..161，槽151..157、滑销R154，保持槽宽6、滑销半径1.5、连杆半径1。最低槽底Z247。槌到滑销仍由同一实体连杆连接，起点仍槌心R140。

作者初轮还发现新下降机构的北端拉杆穿左臂：3380ms上臂净距−0.6211840429391957world、前臂−0.363332466097225world。原输入/模块和字面失败保存在 `bell-sequence-v7-author-01/01-*`。修复把整套槽/侧撑/端拉杆/顶横杆/架连接安装平面由西偏5.4整体改为西偏8像素，即X941；连接一起更新，角色和杆半径不变，不只改碰撞包络。

新槽直接服务当前板：旧receiver同ID显式迁至 `[956.8,594.8,1.2,1.4]`、Z240..250，不保留在旧无关位置冒充接通。孔轴X，中心YZ `[595.5,246]`、半径1.4；板内孔中心随板压量向下移动，固定receiver孔不动。两件返回 `shape:'box-with-bore'`、`bounds`和`bore`；材料应画成“外盒减明确圆柱孔”，不能把外盒全部挖空或把外盒重叠直接当穿入。孔X范围、圆截面及封底在JSON中明确。

刀鞘实体 `v7-retained-sheath` 长44、半径1、轴−X，端点从 `[959,595.5,246]` 进至 `[954.5,595.5,246]`，柄始终在tip东侧44/S。留置后不删除、不缩短。t0就保留在外侧待插位，意为候选工具布置；玩家有限手姿/持物支持尚未制作，不能称为已演示手掌握住刀鞘。

独立Dewey指出：仅两个r1.4孔容纳r1鞘时，整鞘可下移0.4，板可下压0.8，两孔截面仍各为1+.4=1.4，故原0.4上限缺定位依据。该RED另存 `03-two-hole-red.json` 及 `03-before-rest-*`。v7新增可见实体 `v7-sheath-rest`，`[958.5,594.8,4.5,1.4]`、Z240..245，固定于原楼板，位于receiver东侧。完整X轴鞘在中心Z246时底面Z245与托顶相切；整体下移0.4会真实穿入托条0.4。板下降0.4后移动孔上壁接触刀鞘上侧，新的阻挡约束由这些实体支持，未偷偷固定世界Z。它仍是明确保持X轴方向的运动学接口，不是任意旋转、摩擦或受力稳定证明。

玩家候选从5500ms起active：`[960.8,603,240]`→`[965,601.5,240]`，900ms，之后保持。全44×44、Z240..342保守直立盒未缩小。作者检查短路线位于原半层楼板内，与NPC完整40预留及原/新组件保守包络无正体积重叠；新托条南缘596.2，终点玩家北缘597.009765625。这个局部接口不能代表从楼梯底已避过三摆的完整玩家路线。

返回结构供页面直接使用：

- `motion/character/components/handles/staticComponents/supportComponents`：运动、有限人体和实体。现为111移动、151固定、73支撑；原v6全部333个ID保留，加刀鞘与托条两个新ID。同ID几何改变有旧源哈希和RED历史。
- `plate`：`desiredDepthWorld/actualDepthWorld/blocked/topZWorld/bottomZWorld/bounds/bore/camPivotZWorld`。下压目标与实体受挡后的实际值分别展示。
- `slot`：`state` 为 `not-ready/ready/inserting/retained-blocking`；含 `readyTimeMs/insertStartMs/insertEndMs/insertionFraction/sheath/receiver/rest/plateBore/retained/latchCompressionWorld`。`noV5CertificateTransfer:true`。
- `player`：`active/position/bounds/fullSizeWorld`。未active时为候选起点参考，不能渲染为已完成前段动作。
- `supportDiagnostics/grip/diagnostics`：实际足座几何接触、撤手比例和剩余问题。自己的手与柄接触仍未认证完整相交集，不迁移v5握柄证书。

作者最终运行 `node tasks/campaign-refactor/evidence/2026-12-01/bell-sequence-v7-author-01/verify.mjs`，`04.stdout.json` **9/9、exit0**。实际451个20ms样本（明确关键时刻均已在格点中；早前进度消息误写453，以此字面日志为准），另有同角求根和相位边界两侧微步。检查固定骨长/支持、三摆数学关系、完整ID、有限胶囊与精确盒、全44短路线、孔/完整鞘/实体托条、连续性及非法输入。旧RED不覆盖。有限样本通过不等于全机构全时间净空；所有机构自接触/复杂钟体空腔/新握柄完整交集不在该检查结论内。

Dewey最终独立 `bell-sequence-v7-independent-run-02` **12/12 GREEN、exit0**，`changedDuringRun:[]`；实际execution/stdout已读取，新增托条切触、旧下移反例穿托条0.4、玩家/NPC有限体、guide材料包络等补查均在该轮测试中。测试SHA `85b8a93ccee41ab149cbe9870efd1c451a7e73dfa99ec27aee1c0b5683c38322`。独立结论同样限三摆运动学、实际压板及轴向槽几何，不迁移v5握柄或槽认证。

冻结模块SHA `4b30e29ca8f061f62721ddc0bb401b62a32255ab267dd581ec393fee0d13898e`；JSON SHA `c3f45d508e326f49c9fbe0014671eed17e9fb1da19c1a81af3c12bd20274e59d`。文档、作者RED/GREEN与独立运行绑定见 `bell-sequence-v7-author-01/manifest.json`。

当前只优先交付“三摆+当前板槽接口”。扶柱、同一槌托起送钟、归置和钥匙返程没有用默认姿态填充。后续可以沿本时间轴追加新候选，不应把未完成动作或人类/美术批准写成通过。本轮没有写生产源码、旧采样器、页面、主文档或提交。
