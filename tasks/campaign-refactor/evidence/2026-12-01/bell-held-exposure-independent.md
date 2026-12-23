# M01 core：永久把手与新固定件的增量暴露诊断

日期：2026-12-01，Asia/Shanghai。状态：诊断实现已完成；`userReview: pending`、`artReview: pending`、`productionApproved: false`。本次只新增模块、独立单测和本前缀证据，未改held、assembly、session、builder或任何计划。

**结果：新增有限单测14/14 PASS。** 旧session只查assembly会漏掉永久把手的诊断缺口已经用具体点位复现，新模块补上把手与新固定props。通过表示增量保守包络符合所测契约，不表示整套机关、动作、人体或运行时生产通过。

## 冻结交付与调用

| 文件 | SHA256 |
| --- | --- |
| `tools/lib/bell-held-exposure.mjs` | `7758ec5ad9a3d20c0ee4cf142e0f67a435c8a99c08b49609c48b0d1eed847ae7` |
| `tests/tools/bell-held-exposure.test.mjs` | `23bbd96efdf6ffe4f0eb7caf247af5daf4f2f9374a5be2eaa1cf69404ac87580` |
| 只读held geometry | `96b54ae526e18b276c96bc0fa2334aa9192604b47959c4cc59670e4e673c44b9` |
| 只读assembly | `e66b3b13acf1ce6906c9552d92897b46b3b837f4431e4564b1de70b49121ebfa` |
| 只读held-v4计划 | `59fd750d6755a003ec065af573dfd643120b228f579fcaa9c7768d6feb6cde2c` |

```js
import { inspectBellHeldCoreExposure } from './lib/bell-held-exposure.mjs';

const inspectAssembly = (fromMs, toMs, actorEnvelope) =>
  inspectBellHeldCoreExposure(heldGeometry, assembly, fromMs, toMs, actorEnvelope);
// 用此回调传入现有 createBellMotionSession 的第4参。
```

唯一export为用户指定五参数接口。`heldGeometry`必须由现有`compileBellHeldGeometry`编译，`assembly`必须由现有`compileBellAssembly`编译，且source、mechanism、静态件及core运动参数/键帧一致。支持session独立编译assembly时加入floor.supportPatches：补丁不作为危害，效果须已纳入传入的actorEnvelope。误传post/pre assembly或变动机关参数会拒绝，不返回假阴性的“清空”。

时间为core本地ms：`0 <= fromMs <= toMs`，步长`<=250ms`，有限且不超安全时间范围。超core终点的合法调用保持终点；零dt也检查当前姿态，没有自有时钟。`actorEnvelope={min:[xpx,ypx,zw],max:[xpx,ypx,zw]}`须包住这一调用区间的**完整角色运动和支撑高度**，不能仅传脚点或只用弯折路线端点中心代替。

session只需要`possibleExposure`和`componentIds`。返回还保留上游字段、时间裁剪和每段derivativeBounds，并增加：

- `heldHandleComponentIds`：`permanent-handle-0/1`中命中的ID。
- `heldFixedComponentIds`：新增钟体、钟架、托架的命中ID，沿用held sampler ID。
- `intervals[].handleEnvelopes`：两把手的实际保守bounds、各轴padding、`angularRadiusWorld`、`capsuleRadiusWorld`及局部possibleExposure，便于只读审查。
- `kind:'conservative-continuous-held-core-AABB-exposure-not-damage'`、`clipId:'core'`、`supportReferencesExcluded:true`、`actorRigComponentsExcluded:true`、`physicalPoseApproved:false`、`physicsVerified:false`、`productionApproved:false`。

## 连续包络与覆盖范围

先原样调用`inspectBellAssemblyExposure`，保留其moving/static全部结果，然后直接复用其按core keyframes切断、每段不超过4ms的区间与局部smoothstep最大导数。每段中点只从已有held sampler读取完整把手，不另造把手几何。

把手中心线以切向参数r∈[17,29]写为：

```text
P(r,θ) = pivot + [ (140 sinθ + r cosθ)/S,
                  sideOffsetWorld/S,
                  -140 cosθ + r sinθ ]
S = 6144/1254
sideOffsetWorld = -8 or +8
```

相对pivot的XZ运动由正交的140法向与r切向同时转动；最大角速度半径是`R=hypot(140,29)=142.97202523570826 world`。只用29漏掉整根绳摆运动，只用140也会少算切向伸长。

每个key interval的smoothstep导数为`6u(1-u)/T`，局部最大值在该子区间夹住的u=0.5或近端点取得；此值直接复用上游已算出的rate。对中点把手AABB按下列速率乘半段时间向外扩：

```text
vxBound = R * angleRate / S
vyBound = slideRate / S
vzBound = pivotHeightRate + R * angleRate
```

把手capsule半径2world已经在中点实体bounds中，XY为2/S、Z为2；球形厚度无需额外随theta旋转。对整条17→29线段，端点最大旋转半径同时约束中间点。各轴还加`16*Number.EPSILON*max(1,abs(min),abs(max))`向外数值余量，闭AABB包含相切，不用会擦去小重叠的负epsilon。非法/溢出包络拒绝。

新增fixedComponents的10件外接包络持续参与，包含钟下壳/肩/冠、钟架两柱/横梁/吊件、托板/两腿。所有`supportComponents`都不加入，包括原楼板/梯面和`low-beam-v4-support`；低板已有独立player collider。**`cradle-plate`是新托槌固定prop，仍参与诊断**，不与脚下低板混淆。NPC身体/手臂不加入此接口，传入actorEnvelope是本次被检查主体；slot receiver与留鞘仍由外部实体处理。

## 缺口字面复现

[diagnostic-gap.json](bell-held-exposure-01/diagnostic-gap.json)保存实际结果、包络与时间。旧缺口是消费方未把新实体加入诊断，不意味着原assembly自身公式有错。

1. core1300ms，theta0、pivot `[949,634,330.1818181818182]`。用独立算术构造第一把手端点`[949+29/S,634−8/S,330.1818181818182−140]`，以±0.02world小框包住该中心线点。旧inspector返回`possibleExposure:false, componentIds:[]`；新接口返回`true, ['permanent-handle-0']`。这是实际把手材料点，不是只落入粗外接框的假接触。
2. 同一点位在1175及1425ms与两把手端点姿态AABB均不相交，但1300ms把手端部确实穿过。新接口在1175→1425ms的63个≤4ms子区间中报告把手ID，未被“只查端点”漏掉。该250ms调用还保留原head可能暴露，未删旧结果来制造把手独占结论。
3. 另检查空心钟腔中的小框：fixed外接AABB报告`bell-lower-band`可能暴露。这是有意保留的保守限制，**不是把空腔报成已证实碰撞/伤害**。后续若需精确材料接触，应另做形状精化，不能在session里把possibleExposure等同damage。

## 单测与执行证据

仅执行`node --test tests/tools/bell-held-exposure.test.mjs`一次，14/14 PASS、退出码0；原始stdout/stderr、Node版本与当时SHA见 [01-run.json](bell-held-exposure-01/01-run.json)、[01.stdout.txt](bell-held-exposure-01/01.stdout.txt)。没有为流程制造失败日志；原缺口RED见上面的真实旧/新输出。

覆盖：

- 两端无接触而中途经过；冻结时刻独立handle缺口；正确140/29旋转半径。
- 完整17→29杆段两端/中段、两把手、capsule圆端和2world厚度，XY/Z单位和相切/刚好在外检查。
- 三个短窗内独立smoothstep坐标的有限密集包含性检查，覆盖旋转、key跨越、slide和pivot高度；没有扫描整段剧情。
- 固定props全部10个ID，空心钟AABB的假阳性说明；低板/所有supports排除、托槌板保留。
- 原assembly所有结果保留、ID去重；零dt、终点保持、暂停session回调兼容。
- 非法dt/NaN/Infinity/倒置包络/非编译对象拒绝；不匹配source/geometry拒绝；独立supportPatches允许。
- 原计划、编译对象、actor入参不变；输出包络改动不污染输入或下次结果。

交付时再次核验新源码及只读依赖哈希，清单见 [manifest.json](bell-held-exposure-01/manifest.json)。未运行或写入生成页面、浏览器/桌面、完整游戏回归、完整continuous audit；未调整88/17/15/24/24或新v5设计。主代理可接builder继续其runtime QA，不能把本次有限单测升级为人体、物理或生产通过。
