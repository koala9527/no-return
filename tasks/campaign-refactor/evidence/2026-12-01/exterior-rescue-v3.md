# M01 救伤担架 v3：冻结候选与连续几何复核

状态：`PASS-CANDIDATE-GEOMETRY`，仅针对这份候选平面几何。`userReview/artReview=pending`、`productionApproved=false`、`physicsVerified=false`。A 分圃方案是主代理探索假设，未被真实人类或美术批准。源图、v1/v2、既有页面与生产代码未改。

冻结交付：

| 文件 | SHA256 |
| --- | --- |
| `exterior-rescue-v3.json` | `9196654d9ac89faf7f63235f6389b13798b6f1658647f5a8f91a756ea6c0985e` |
| `tools/lib/stretcher-route-study.mjs` | `4481d549dc5e073ce114ffc3c2bbf368d5b89252478994013a90e83c489909c6` |

路径以仓库或本报告所在 evidence 目录为基准。最终文件、源文件和日志哈希见 `exterior-rescue-v3-final-verification.json`；冻结后的独立核算见 `exterior-rescue-v3-proof-review.json`。冻结后未再次修改 plan/module。

## 可消费接口

```js
import {
  createStretcherRouteSession,
  sampleStretcherRoute,
  validateStretcherRoute,
} from './tools/lib/stretcher-route-study.mjs';

const certificate = validateStretcherRoute(plan);
const session = createStretcherRouteSession(plan);
session.play();
const pose = session.advance(16); // dtMs: finite, 0..250; longer frames subdivide
session.pause();                 // subsequent advance does not change pose
session.retry();                 // returns to time0 and pauses
const reviewPose = sampleStretcherRoute(plan, 44547.846889952154);
```

`snapshot/play/pause/retry/advance/seek` 返回同一姿态结构，包括中心、角度、`transportEnvelope.polygon`、`vehicle.polygon`、两抬手中心与完整脚框、`support`、`legal/failures`。时间单位毫秒，位置单位原始 1254 图像像素。`seek` 会暂停并标注 `manualReviewSeek=true`，不能把跳过的路线称作实际播放。session 私有复制 plan，并在允许播放前验证全路线；失败方案不能播放。

主代理页面应把 `plan.ground` 按 ID/basis 区分继承地面、新转弯台、新覆盖通道、固定障碍及未盖水支沟。API 不选择室内单元、不移动生产角色、不发救伤战果；`storyFactsWritten=false`。本报告未执行浏览器或接管主代理的原速运行验证。

## 已跑结果及保留的 RED

| 执行 | 真实结果 | 保存证据 |
| --- | --- | --- |
| 初次行为 RED | 12 项中 10 pass、2 fail，exit 1 | `exterior-rescue-v3-tests-red.txt` / `-red-exit.txt` |
| 缓存修正后 GREEN | 12/12，exit 0 | `exterior-rescue-v3-tests-green.txt` / `-green-exit.txt` |
| 最终 plan 重新绑定后的完整测试 | 12/12，0 fail/cancel/skip/todo，exit 0 | `exterior-rescue-v3-tests-final.txt` / `-final-exit.txt` |
| 最终连续几何 | 29 阶段全部通过；143 次区间检查，0 失败 | `exterior-rescue-v3-run-002.json` |
| 冻结后来源、增量、旧转弯与时间覆盖检查 | PASS，exit 0；哈希未变 | `exterior-rescue-v3-proof-review.json` / `-cli.txt` / `-exit.txt` |

最终行为测试实际命令：`node --test tasks/campaign-refactor/evidence/2026-12-01/exterior-rescue-v3.test.mjs`。冻结复核命令：`node tasks/campaign-refactor/evidence/2026-12-01/exterior-rescue-v3-proof-review.mjs`。复核脚本使用独占写入，已有证据存在时会拒绝覆盖。

最初两个 RED 测试暴露同一个实际 false PASS：读取过 plan 后往同一对象插入障碍，原缓存只按对象身份复用，忽略新障碍。完整40脚框伸出旋转包络的反例因此也被误放行。最终缓存同时绑定序列化内容；这两个行为测试均转绿。初版模块、plan、builder 与运行记录保留于 `run-001-*`，最终快照另存 `run-002-*`，没有覆盖历史。

行为测试还覆盖：旋转两端合法而中途撞物；多边形内部地面孔洞；相邻地面并集接缝；真实多边形与 AABB 区别；很薄障碍穿越；无法证明的保守区间必须失败；暂停/重试/dt 边界；非法方案不能播放；外部变更不能改变 session 私有数据；非有限时间、缩水脚框和时间/姿态断裂拒绝；完整路线到终点。测试中的全程推进是 CLI 模拟时间，不是98秒墙钟运行或真人运输测试。

## 414,748 转弯对照与全路线

在 `turn-7` 中点 `t=44547.846889952154ms`，中心 `[414,748]`、角度45°：用原 v1 地面，180×44包络与完整抬手脚框进入未支持区；用 v3 新地面，同姿态合法。原 v2 保存的180×44多边形与本次名义包络逐点匹配，原 RED 未撤销。

新增转弯台 `rescue-turn-platform-7=[392,726,44,44]`。岩块 `ex-archive-south-rocks=[254,712,134,65]` 原样保留，岩东缘388与平台西缘392相隔4图像像素。通过依赖新支撑设计，不是缩小演员、删岩、放宽碰撞或把原图空白直接当已建地面。

将全路线恢复为旧 v1 支撑后仍有61条失败见证记录，包括端点、中点与连续扫掠；这是跨阶段的见证数，不是61个独立根因。该对照固定新版演员和障碍，仅替换支撑面，不能冒充旧 v2 完整姿态原样通过。

连续中心路线为：

```text
270,634 → 270,589 → 380,589 → 380,615 → 420,615
→ 420,704 → 414,704 → 414,748 → 438,748 → 438,762
→ 580,762 → 580,786 → 624,786 → 624,940 → 750,940 → 780,940
```

共29阶段、`98222.009569378ms`。每段平移与原地转弯用 smoothstep，端点速度为0；候选平均平移80world/s、转向30°/s，瞬时峰值为平均的1.5倍。山门院先在624,940转向，再水平过750,940候选出沟口，结束780,940，不在东北杂物区内转动。

## 地面增量与水沟语义

相对 v1，完整保留全部继承 floor/obstacle 对象和 ID；`removeObstacleIds=[]`。新增21片支持面与3个障碍，均在 `plan.ground` 带 ID/basis；冻结复核逐项比较并检查唯一 ID。

| 增量 | ID | basis / 含义 |
| --- | --- | --- |
| 11个44×44图像像素转弯台 | `rescue-turn-platform-2..12` | `new-design-not-drawn` |
| 10段24图像像素宽的覆盖通道 | `rescue-covered-lane-2..11` | `new-design-not-drawn` |
| v2 A 药苗盆栽阻挡 | `v2A-herb-planters` | `new-design-not-drawn`，相对v1新增、继承v2提案 |
| 2个未盖水支沟阻挡 | `rescue-uncovered-water-branch-0..1` | `new-open-water-blocker` |

`branchCovers` 的三处候选覆盖面是 `[246,610,66,16]`、`[292,577,24,53]`、`[292,577,68,24]`；仅这些覆盖范围支持走人。它们在既有注册地面上的覆盖作用用于剔除相应水支沟阻挡，不授权其余水面通行，也不证明承重结构已设计或真实水沟已建。原短窗沟仍为障碍，未覆盖水支沟仍阻挡整框。

12图像像素宽的水支沟与人员运输通道分别表达。人走候选盖板/干沟底面，不钻水支管。图中没有完整描绘新方台、盖板、边缘、排水和承重结构；源图也未被修改。连通结论限于所列候选支持面，不解决坡度、台阶高差、低门槛和沟口工程。

## 连续证书的无缺口边界

独立阅读模块与只读 `floorComplement` 后，当前冻结数据下未发现以采样替代整段证明的缺口：

1. 地面取矩形并集的完整补集作禁入区，内部孔洞也保留；不是只测中心或四角。
2. 固定角度平移的每个凸多边形，取起终点凸包得到完整扫掠。smoothstep 在单段单调，凸包覆盖其全部中间姿态。
3. 转动区间用中点形状，并按“中心最大位移 + 几何最大半径×最大角差”外扩。角度和中心均沿同一单调参数变化，端点界覆盖整段。两抬手框保持世界轴对齐，只随根中心移动；其中心转动半径也被界覆盖。
4. SAT 只在找到外扩后仍分离的轴时判安全；包围盒只作 broad phase。不能证明时二分，深度/最小区间耗尽即 FAIL，不会用端点或中点合法替代。
5.29个阶段的时间、中心和角度严格衔接，每阶段两端另检。143是包含父区间的总检查次数；成功二叉细分树对应86个接受叶区间，连续覆盖0至98222.009569378ms，没有时间缺口。叶数由已保存各阶段成功树的节点数推导，未声称保存了额外逐叶运行轨迹。

这是 IEEE754 浮点下、SAT `EPS=1e-9` 与严格正面积重叠语义的几何证书。它绑定当前候选数据；不宣称任意外部非凸几何、极端数值或未注册障碍也已验证。

## 尺寸依据与未闭合项

原图1254²对应假设世界宽6144，比例为6144/1254。**180×44world 是沿用 v2 的总运输预留，床体仍为100×36world，并非180长的实体床。** 两抬手脚框各40×40world，转动时保持世界轴对齐，伸出名义运输包络的部分单独验碰撞/支持。现有玩家44尺寸没有缩减，但本运输 session 的活动演员是两名40抬手，不额外声称独立44玩家全程同行净空。

v2静态抬手参考根 `[250,634]/[290,634]` 距中心各20图像像素≈97.9904world，已超出180总预留。本轮明确新提根偏移±70world，即初始 `[255.712890625,634]/[284.287109375,634]`；没有悄悄把旧静态姿态当作已接续。携带高度40world、握持跨度、速度均为新设计假设。脚框与抬高床体的投影关系不等于肢体接触证明，尚无骨架/手把/腿步/负重物理或真实足掌支持验证。

v14在本轮实际以 view_image 复看，其原始SHA为 `390fc6f24833add5d7892e73753ad726a37049196ed7b2ca33145a5ebde048c8`，仍是开顶研究图，非高清通过。正文第25、51、63、79/85、97/105/109行的药圃伤者、隔墙可听、窗沟、山门出沟和钟楼观察关系约束保留；“分圃暂置”仍需人类确认。平面路线未证明钟楼视线、伤者搬入/抬起/放下、救伤剧情时序或被雨夜地形支持。

最重要下步是主代理用冻结哈希完成原速播放/暂停/重试/关键转弯页面证据，并让人类看见这些新增地面与尺寸假设。地形高度、覆盖结构、局部杂草根部等未注册碰撞、真实接触与美术可读性仍待审。此次候选通过不得计为M01生产通过或用户/美术批准。
