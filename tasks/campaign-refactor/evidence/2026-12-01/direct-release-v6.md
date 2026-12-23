# v6 怀中直接释放：有限首摆切片

2026-12-01。`direct-release-v6.json` 与 `tools/lib/bell-direct-release.mjs` 已冻结供页面采样。新候选只覆盖坐姿怀中持槌、撤手和首摆；状态为 `proposal-not-approved`，user/art 均 pending，`productionApproved/physicsVerified/poseApproved: false`。本轮不修改原 v2–v5 计划、源码或批准状态。

```js
const profile = compileBellCharacterProfile(profileJson);
const study = compileBellDirectRelease(planJson, profile);
const frame = sampleBellDirectRelease(study, timeMs);
```

两个编译函数分别从 `bell-character-profile.mjs`、`bell-direct-release.mjs` 导入。输入必须绑定同一 profile ID 和比例；文件 SHA 由构建/验证器按 JSON `profileSource/sourceBindings` 读字节核对，采样模块自身不读文件。时间为局部 ms，有限时间钳至 0–2600；无内部时钟。消费者直接读 `frame`，不再给旧 pivot 或旧 12 键做 override。

| 时段 | `phase` | 动作 |
|---|---|---|
| 0 ≤ t < 800 | `seated-lap-grip` | 同一槌在怀位，双手接本侧永久柄 |
| 800 ≤ t < 1200 | `direct-release-and-withdraw` | 槌开始首摆，双手从初始握点撤到坐姿休止点 |
| 1200 ≤ t < 2400 | `first-stair-swing` | 手已撤回，同一槌继续向楼梯南侧摆出 |
| 2400 ≤ t ≤ 2600 | `first-swing-end-hold` | 首摆末端暂停 |

`releaseTimeMs=800`、`withdrawEndMs=1200`、`firstSwingEndMs=2400`。精确 t800 是连续释放边界，`withdrawFraction=0`、`grip.closed=true`；随后 `closed=false`。这只是动画相位，不是握力模拟或伤害事件。撤手目标取初始握点到固定休止点，不追随已经摆出的握把。

悬点固定 `[949,607,420]`；XY 为 v14 原图像素、Z 为世界，`S=6144/1254`。水平摆轴 `[0,1]`，YZ 竖平面；`slideWorld=0`、绳至头心 140、外露绳 120、绳半径 1.5、头球半径 20。四键为 `(0,-32°)/(800,-32°)/(2400,+32°)/(2600,+32°)`；每段 `s(u)=3u²−2u³`。800–2400ms 的峰值角速度 60°/s 出现在 1600ms。没有释放前升架或回到旧起点。

```text
head(t) = [949, 607 + 140*sin(theta)/S, 420 - 140*cos(theta)]
ropeEnd = [949, 607 + 120*sin(theta)/S, 420 - 120*cos(theta)]
```

初始槌心 `[949,591.8579710239613,301.27326653810036]`，1600ms 为 `[949,607,280]`，末端 `[949,622.1420289760387,301.27326653810036]`。槌心从怀位连续向现有梯段移动；播放器可演示此轨迹，但没有玩家躲闪路线或通行成功结论。

`frame` 包含 `timeMs/durationMs/phase/releaseTimeMs/lapHead/sameHeadId/motion/character/components/handles/staticComponents/supportComponents/supportDiagnostics/grip/diagnostics/sourceBindings/units`。`lapHead` 是 `{x,y,z}`；`sameHeadId='head'`。`character` 为统一 profile 的有限全体积，单位见该 profile 说明。组件 XYZ/包络同为图像 XY、世界 Z，长度/半径是世界单位。

组件身份不删除：原 108 个移动 ID 加 `permanent-handle-0/1`，共 110；原 135 固定件、10 个 v4 钟/托架器件、4 个新座腿和旧 v5 receiver，共 150；原 72 支撑组件（同 ID 低板显式重定位）加座面，共 73。有限人体另有 17 件。内部原 XZ 槽/绳/头组件整体绕悬点转 +90° 成 YZ；原静态架和悬架横梁不旋转，竖直 rack 保留。原地面、短梯、栏柱与四柱不改，旋转安装及连接尺寸是新设计。

永久双柄侧偏 `[+8,-8]` world，与默认南向肩的左右一致；各沿负切向从 17 至 29 world、半径 2、握点 26。双手是半径 3 的有限球，不能把两柄当作所有人体接触均允许的区域。新骨架的完整同柄交集尚未认证，不继承旧 1024 证据。

本轮保留并修正了三项真实失败：

1. 初稿骨盆穿座面 2 world：保留 `01-initial-samples.json` 和两份初稿 JSON；当前座面 Z274–278，坐姿骨盆底 Z278，几何切触。
2. 原 `head-guide-link` R158 起点穿 `upper-leg-1`：Dewey run02 的真实有限胶囊净距 −0.5955740893544013 world，交内见证 `[4642.0819448056345,2888.1782286075304,284.0261102302993]`。作者旧输出只记录 AABB 重叠的条目现明确升级为真实 RED。旧数据留在 `03-before-link-fix.json`。新连杆起点为同一槌心 R140，终点仍原 R166/西偏 5.4 图像像素滑销，半径仍 1，长度 27.640457→37.094405 world。头内杆段明确作为结构连接，未删件或豁免腿；安装强度仍未知。
3. 两座腿穿独立低板：Dewey run03 的交盒分别为 `[946.2,585.2,244]..[946.8,585.8,248]` 和 `[951.2,585.2,244]..[951.8,585.8,248]`。旧数据留在 `04-before-seat-plate-fix.json`。完整 14×10 低板整体南移 4 图像像素，最终 `[942,587,14,10]`、Z244–248；四座腿、双足和角色不变。座腿与板北缘间隔 1.2 图像像素，即 5.879426 world。

当前座面 `[946,582,6,4]`、Z274–278，四腿 Z240–274。`supportDiagnostics.feet` 返回实际完整足底投影包含和 `gapWorld`，`seat` 返回骨盆投影包含和表面间隔，均有 `geometricContact`、`loadApproved:false`。双足静止接触 Z248，骨盆静止接触 Z278。南移后足底北余量仅 **1.681077 world**，这只支持当前固定足位的有限几何观察，不能推广成踏步/回转余量或压力动作通过。

字面日志在 `bell-direct-release-v6-01/`：作者初轮及修复后 9/9 检查（521 个 5ms 样本）、`05-author-rerun-independent.*` 为作者执行 Dewey 原 15 项测试的 15/15、exit0，不能称为 Dewey 独立运行。`verify-repairs.mjs` / `06-repairs.stdout.json` 可重放旧连杆 RED、旧座腿穿板及新方案：当前 link/人体在 521 个样本中的最小有限胶囊净距 **+6.839697290046786 world**，t0、upper-leg-1；独立旧见证和两旧交盒仍可复现。该脚本另检查坏 `firstSwingEndMs` 拒绝，输出源哈希。

Dewey 最终 `bell-direct-release-independent-run-04` 已完成 **15/15 GREEN、exit0**；实际 `execution.json` 记录 `changedDuringRun:[]`，四份作者文件与本文冻结哈希相符，旧 run01/02/03 完整性检查无错误。最终独立测试 SHA `a728af29014289b0ee1d71a3b3581c3d066f4e239425d51a00fd077bd7bb6bca`。这次独立样本间隔为 20ms，另含明确关键时刻与其邻域连续性检查；作者 5ms 检查不替代独立报告，也不扩大独立覆盖范围。

这些结果是确定性动画与有限样本/精确实体反例检查，不是所有时间、整机构自碰撞、完整握柄交集或真实承载的证书。精确盒检查也不等于复杂钟体空腔全部通过。新低板相对旧位置已西移 24、南移 4 图像像素，旧 receiver `[964.8,589.8,1.2,1.4]` 保留，**两者仍脱节**；首摆没有插入刀鞘，不把旧留鞘状态隐藏后转称通过。快回、第三摆、玩家闪避、起身扶柱、插鞘、送钟、归置与撤离尚未串接，本结果不关闭 v5 全流程或 M01。

冻结哈希：

- module：`7d76fe92fd093313549a32d1374e288f4b2d7c4d04e36ad21cd38226b9589984`
- JSON：`beb7988ab715ebeabddf03b76edb1508dda78b67c9624da3bc31ae894d8c038a`
- profile 的 SHA 及完整证据绑定见 `bell-direct-release-v6-01/manifest.json`。只新增本轮文件，没有写主页面、生成包或生产接线。
