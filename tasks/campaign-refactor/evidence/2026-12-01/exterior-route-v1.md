# 血夜全章连续外路 v1 · 候选交付

数据已冻结，可交主代理构建连续行走页面。`exterior-route-v1.json` SHA-256：
`c5e29208abbeb192489445ba24a973e9681b8bb9b67dc9d9539a22def0f4b4dc`。

本轮实际 `view_image` 查看 v14 全图，阅读首章正文、十章规格、五单元结构、连续钟梯、南门 v2、v11-r2 路线与灰盒失败历史。CLI 最终 **25 PASS / 0 FAIL**；保留 **4条旧缺口/断路见证**和首轮 **17 PASS / 5 FAIL**。这证明当前自行设计的静态候选可按所给路线走通，`userReview/artReview=pending`、`productionApproved=false`。没有浏览器、桌面、图片生成或生产改动；主代理的后续浏览器验证另行记账。

## 可消费接口

- 页面使用 `buildInteriorModel(plan.proposal, {resolveMove, baseMoveSpeed})`；`proposal` 包含全部 pending/source/尺度字段。`plan.units` 是相同数据的兼容副本，检查器验证一致；**不要再次把 groundAdditions 加入 proposal**。
- 唯一 unit 为 `chapter`，ground 为首层，南起点 `[623,1224]`。合并五个 interior ground 后为 **101块floor / 93块独立obstacle**；新增部分为81块走廊floor、26块obstacle。另保留 half 的2块floor/9障碍、stair 的1块floor/2障碍和4条原连续接缝。没有 F 切层和 unit 选择/传送。
- `landmarks` 有11项，格式 `{id,label,position:[x,y],radius,layerId}`。它们是观察点，不是生产出生、战斗触发或安全检查点。
- `portals` 有11项，显式给出所在图像位置、轴和开口跨度。都是同坐标ground连接；只钟楼4条 `walkConnections` 负责切层。
- `routeWaypoints` 有11组轴向路线；`runtimeItinerary` 有20个顺序步骤，格式 `{id,waypoints,expectedLayer,action?,probeClosedGate?}`。每步先走全部waypoints、检查末端层，随后执行probe（若有）再执行action。全程只允许最初在南起点初始化。
- `dynamicGate` 是新画设计候选：bounds `[800,446,10,44]`、unlockPoint `[824,468]`、interactionRadius `12`。不放入静态obstacles；由 session 在关闭时添加。新门肩保留在静态几何内。
- `06-open-side-gate.probeClosedGate=true`：到 `[824,468]` 后左行800ms，要求停在 `x>=814.490234375`；实际CLI为`815.1555989583338`。走回 `[824,468]` 再F打开。随后穿门到 `[780,468]`、返回、关闭、再开。F只改变实验门碰撞，不发故事钥匙/战果。

每个坐标都是 **v14原图1254像素坐标**。`worldWidthHypothesis=6144`，比例 `6144/1254=4.899521531100478`，完整44世界移动框对应 `8.98046875px`；半宽 `4.490234375px`。不是把页面画布当世界。`bodyHalfWorld=22`为可读别名，模型使用`actorHalfSizeWorld=22`。

## 路线与可见证据

1. 南阶 `[623,1224]` → T平台 `[623,1152]` → 南门 `[623,1024]` → 院 `[623,950]` → 北门 `[624,860]` → 路口 `[624,786]`。两门下层沿用开顶结构假设，不能关闭v11屋顶下未知连接的原始审批缺口。
2. 路口向西沿可见山路，绕开藏经楼南侧岩块，从东口 `[348,589]` 入室，终点 `[204,580]`。原书架、桌、五柱、新内墙和窗沟均保留；段素没有移到院中。
3. 原路退回路口，沿中央岩竹群南侧弯路至钟楼 `[949,699]`。实际用4条原seam上stair/half、回旋后下楼，再回同一南口。
4. 钟楼底层先向西绕梯脚，沿 `[886,673]→[886,560]→[949,560]` 走平台下候选地面，再从北开口到 `[949,468]`，向西至侧门 `[824,468]`。没有强走旧x851石旁窄缝，也没有把半层地板/栏杆/机关参考合入底层。
5. 开实验侧门，经东小门楼南面的露明开口，沿殿前院到南阶 `[625,358]`，进入正殿 `[625,236]`。门楼屋顶、倒木、石块、供桌与四柱均保留阻挡；沈既明仍在殿内。
6. 从殿前中央南阶回山门院，经东墙缺口、药圃外围路，绕棚屋与菜畦回T平台，下到图内出口 `[623,1224]`。另给药圃反向回院及南门下撤见证。药圃不穿棚屋或种植畦。

**全部外路宽度是人工候选带，不是逐像素净宽测量。** 图像只提供路径/结构关系线索，独立障碍由人工保守包络定义；没有读取亮度、遮罩或屋顶轮廓生成可走集。注册floor以外全部不可走。完整地面并集的补集保留内洞，不用脚点或四角检查冒充整框覆盖。

## 明示的结构变更

- 南门继承已有 v2 的未批准设计：南肩南移26px、25×26px新基底、墙延长、三块固定门框。增加v2门扇90°开启的精确轴向包络 `[601,999,2,35]`。不删四柱；只测开启后交通，未声称罗回已开门或门扇扫掠通过。
- 正殿外院东露明开口新增实验锁门与两肩。原图没有画这套门；必须另行美术/空间审阅。
- 外部阶、平台、门下接口用可走低阈值/同层地面候选接合；高度未测。钟楼北接口新增22px净地带，对应声明跨度 `[938,960]`。
- 既有钟楼平台下新地面、藏经楼新增内墙/窗沟及其他结构假设继承自原proposal；它们仍不是原图真实未知内地面的恢复。没有导入后续held/slot机关和演员到本章ground，未删除原ground支柱或梯栏。

## 执行与失败保留

实际命令（仓库根目录）：

```powershell
node tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1-build.mjs
node tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1-check.mjs exterior-route-v1-run-001
node tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1-build.mjs --revise-preserved
node tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1-check.mjs exterior-route-v1-run-002
node tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1-check.mjs exterior-route-v1-run-003
node tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1-build.mjs --revise-preserved
node tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1-check.mjs exterior-route-v1-run-004
```

| 记录 | 退出码 / 结果 | 解释 |
| --- | --- | --- |
| run-001 | 1 / 17 PASS、5 FAIL | 两个根因：北口声明多1px；药圃`[880,1096]`附近全框入菜畦0.490234375px。后三条失败是正反路线及连续重放的相同碰撞传播，不说成五个独立缺陷。 |
| run-002 | 0 / 23 PASS | 北口声明改为实际22px；药圃转角y1096→1100。不缩角色、不移菜畦。补proposal/itinerary并重放。 |
| run-003 | 0 / 25 PASS | 数据与run-002相同；增加全段±0.3px误差包络及离散轴向输入。 |
| run-004 | 0 / 25 PASS | 增加闭门800ms探测接口及实际CLI重放。最终冻结版。 |

每次报告和`-plan.json`另存；run-002起另存当时`-build.mjs/-check.mjs`快照。run-001未存当时脚本全文，报告内有当时脚本hash和完整失败plan，不能声称它有精确代码快照。生成器只有找到字节相同的旧plan快照才允许`--revise-preserved`更新自己的主JSON。

最终检查直接加载、TypeScript转译并执行当前真实 `resolveMove/overlap/PLAYER_CONFIG`，复用 `buildInteriorModel/createChapterRouteStudy`。静态证明使用轴向扫掠整框和floor补集；**173个连续段**通过。每段再向四侧膨胀0.3px，覆盖独立XY终点误差及先X后Y的L形校正。不是只抽样几个点。

主线单session8046帧（逻辑134.10s）走完南门→藏经楼→钟楼half往返→侧门→正殿→药圃→南出口。完整消费itinerary10068帧（逻辑167.80s），含闭门probe、开门穿行、返回关门/再开和药圃反向。离散单位方向、先X后Y、0.3px误差的全序列11352帧（逻辑189.20s）通过，末点`[623.0733506944564,1223.8561197915876]`。这都是CLI模拟逻辑时间，**不是浏览器墙钟或真实首次玩家时间**。

离散输入在接近目标时松键，使真实3帧加速能实现小于稳态一帧0.6803px的0.3px误差。页面自动输入也需在短步附近松键/复测，不应以瞬移纠正坐标。

最小名义AABB净距是药圃东畦右边段的 **0.509765625px，约2.4976world**；计入0.3px误差后保守余量 **0.209765625px，约1.0278world**。该数值只对当前保守矩形与路线成立，窄口仍需图面、角色可读性和实际输入审阅，尤其不能外推担架。脚框完整保留，障碍未为通过而删除。

4条保留RED见证：旧五单元任意ground均不含完整脚框的`[623,1224]`、`[623,950]`、`[949,488]`；旧布局点`[851,551]`的完整44框与当前独立石包络相交。后者是对本候选保守石包络的反例，不是像素测绘事实。v11原两处`routeGaps.polyline=null`完整复制为历史，旧文档不改。

## 仍未闭合

- **藏经楼与药圃邻接**：正文胡婶咳声“隔一堵墙”，v14两处相距较远。本案只接路，未擅移胡婶或把窗沟当已解决；需要明确避难区/空间修订的人类审阅。
- **排水沟和担架**：`[947,1000]`只是药圃外路救伤交接口；可见弯路不是正文沟道。没有担架尺寸、抬人转弯和沟剖面，完整44单人可走不代表伤员通行。
- **剧情门控**：中央南阶仍可绕入正殿；药圃路也能绕过南门。侧门F只空间实验，不能宣称故事顺序、钥匙或首战封锁成立。
- **高度、遮挡、美术**：除了钟楼已有短梯假设，其他阶道未实现高差；v14开顶研究不证明屋顶显隐、独立内外地面、高清/32片或生产配准。
- **动态遭遇**：没有验证门扇运动、灰盆、灯/双人刀域或完整钟楼救险。四场保留室内/半层，当前空场通行不能替代其几何/时序与B实现。
- **世界与生产**：6144仍假设；没有生产出生、存档、跨章、敌人、战果或人类批准。图内南出口不代表实现图外下山转换。主代理可用此冻结数据做真实连续页面测试，之后的失败另存，不改本轮历史。

源码/图像/结果最终绑定见 `exterior-route-v1-final-verification.json`。
