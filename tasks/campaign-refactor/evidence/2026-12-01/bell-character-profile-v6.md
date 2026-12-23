# 钟楼 v6 统一角色候选

2026-12-01。数据为 `bell-character-profile-v6.json`，采样器为 `tools/lib/bell-character-profile.mjs`。`status: proposal-not-approved`、`userReview/artReview: pending`、`productionApproved: false`。这是新设计骨架；现有角色图只作二维参照，没有把 128px 帧宽、17/15 或 24/24 旧代理换算成人体测量。站、坐、握、撤手、扶柱使用同一套尺寸。

```js
import {
  compileBellCharacterProfile,
  sampleBellCharacter,
} from './tools/lib/bell-character-profile.mjs';

const profile = compileBellCharacterProfile(profileJson);
const pose = sampleBellCharacter(profile, 0, 'grip');
const moving = sampleBellCharacter(profile, 500, {
  keyframes: [
    {timeMs: 0, pose: 'sit'},
    {timeMs: 1000, pose: 'withdraw'},
  ],
});
```

命名姿态为 `stand/sit/grip/withdraw/pillar`。轨道键支持 `timeMs, pose, root?, facing?, handsWorld?, feetWorld?, pelvisLocal?, torsoPitchDegrees?, note?`，不支持更改骨长的逐动作字段。时间单位 ms，位置/目标为 `[图像x, 图像y, 世界z]`；名字带 `World` 的外部手足目标仍遵循此混合坐标契约，不能把 XY 再当作世界单位。`pelvisLocal` 和 JSON 的 `handsLocal/feetLocal` 则是世界单位 `[前, 左, 上]`。默认朝向 `[0,1]` 为图像南，左向为负 X。

| 固定参数 | 世界单位 |
|---|---:|
| 上臂 / 前臂 | 20 / 18 |
| 大腿 / 小腿 | 24 / 32 |
| 躯干 / 颈长 | 24 / 4 |
| 肩半宽 / 髋半宽 | 11 / 7 |
| 手球半径 / 头球半径 | 3 / 7 |
| 足长 × 宽 × 厚 | 14 × 7 × 4 |
| 上臂 / 前臂半径 | 2.25 / 2 |
| 大腿 / 小腿半径 | 4 / 3 |
| 骨盆 / 躯干 / 颈半径 | 6 / 8 / 3 |
| 完整移动预留 XY | 40 × 40 |
| 站姿头顶高度 / 移动预留高度 | 102 |

默认根点为 `[949,585.5061963380336,248]`，比例 `6144/1254`。坐姿骨盆距根点高 36，头顶高 78；站姿骨盆高 60，头顶高 102。`movementEnvelope` 的 40×40×102 是预留盒，有限人体另由 17 个球、胶囊、足盒描述，不可用预留盒代替关节或足底。

返回值含 `root/facing/joints/components/hands/feet/limbs/dimensionsWorld/movementEnvelope/diagnostics/targetsReachable`。`joints` 有 pelvis/chest/head、两侧 shoulder/elbow/wrist/hip/knee/ankle。每个 limb 返回 `start/middle/end/requested`、固定 `lengthsWorld`、`reachable/targetErrorWorld`。不可达目标会钳制实际端点并产生 RED，不拉长骨头。胶囊 `from/to/radiusWorld`、足盒 `vertices/dimensionsWorld` 为有限实体；`bounds` 是保守包络。输入只接受有限普通 JSON，不执行字段文本；编译副本冻结，采样没有内部时钟。

首摆使用该默认坐姿：髋前向 −8，膝/踝前向 16，大腿水平 24，小腿竖直 32，完整双足底 Z248。槌球半径 20 与两侧大腿末端半径 4 的切触决定 rootY，公式和数值见 JSON `lapFitDerivation`。座面接触、手柄和机构检查由 [direct-release-v6.md](direct-release-v6.md) 说明。

命名姿态只提供可确定采样的骨架目标，不承诺默认根点处所有姿态都有支撑；站姿/扶柱预设尤其不是已完成的起身、行走或接触东南柱动作。插值少量样本骨长不变，不等于全过渡碰撞、解剖活动范围、皮肤、负重或动作可读性验收。新骨架不继承旧 1024 握柄证书，也不关闭 M01 或 v5 全流程。

冻结哈希（完整文件清单另见 `bell-direct-release-v6-01/manifest.json`）：

- module：`d906b219f7e9c4d9ae29f0520e4f9884baad1828e1dd35bb82478422a3edd0bc`
- JSON：`3f18252f83035f2b3493799ef60fdd9bbf94c9cf9b7634788135482855b702b2`
