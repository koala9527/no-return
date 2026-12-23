本审计于 **2026-11-29（Asia/Shanghai）**完成，供 M01 v13／v14 的人工尺度审阅使用。结论是：现有代码足以提供角色、刀程、闪避和视野的量尺，但**不能据此批准 4096、6144 或 8192 中任何一个世界尺寸，也不能证明 v11/r2 的钟楼露天地带能忠实承担正文的楼上三摆**。后一个问题首先缺少楼层、楼梯与三次扫掠的可执行关系，扩大平面面积本身不能补足。

状态：`status: source-audit-not-approval`；`userReview: pending`；`artReview: pending`；`productionApproved: false`；世界大小、碰撞、出生与战斗可行性均未验证。只新增本文件与[参数 JSON](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/spatial-scale-source-audit.json)，未运行游戏、浏览器、物理模拟、测试套件或审阅包构建。源文件逐项证据及读取时的 SHA-256 收录于 JSON；后续源码变化应重新核对这些绑定。

**1．单位与版本边界**

下文的“图像像素”指 1254×1254 PNG 的原始坐标；“世界像素”指控制器积分、碰撞与射程采用的逻辑长度，不是米，也不等于屏幕 CSS 像素；“设计像素”指 1280×720 画布／相机视口；逻辑帧为 60 Hz。引用的常量含玩测占位，不能因为已经写进代码就视为平衡完成。

实际文件字节 SHA-256 与 PNG IHDR 尺寸已核对，三个图均为 1254²；本轮不新增看图结论、不重画场地。图像字节校验不等于地面或碰撞验证。

| 来源 | 实际 SHA-256 | 本报告用途 |
| --- | --- | --- |
| [v11](C:/Code/no-return/design/validation/ink-maps-2026-11-20/revisions-2026-11-28/01-blood-night-v11.png) | `37d5f4a852f201668bee0fb62f30d87bc68b9e4761b0b42c82384c3929c1df00` | 仅与 r2 结构草案绑定 |
| [v13](C:/Code/no-return/design/validation/ink-maps-2026-11-20/revisions-2026-11-29/01-blood-night-v13.png) | `44c9057cfe6f58a5c032e7feff12d701e2c2000232812ee441e678f761cd7bda` | 本轮尺度讨论的候选图，不继承 r2 几何为运行数据 |
| [v14](C:/Code/no-return/design/validation/ink-maps-2026-11-20/revisions-2026-11-29/01-blood-night-v14.png) | `390fc6f24833add5d7892e73753ad726a37049196ed7b2ca33145a5ebde048c8` | 同日开顶地面 study；五处新地面是新设计，需独立描边、审阅 |
| [v11/r2 草案](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-review-r2.json) | `a42a2bfcfc609476e8c67b7b8c7a44d0bc51ebaa21d1214ee2c5647f124b35b5` | 钟楼 129×43、藏经楼 83×116、正殿非凸多边形的唯一几何来源 |

v14 的[结果记录](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/blood-night-v14-result.json)将它标为 `roof-open-interior-ground-study-not-approved-master`。不能把旧屋顶脚印、生成提示中的定位框、白色区域或 r2 院地直接变成新室内合法走区。JSON 对 v13、v14 的已批准走区均留空；这表示尚未提供数据，**不表示整幅图可走**。旧灰盒的建筑、出生和路线坐标未投影到彩图。

**2．实际角色量尺：显示、脚点、移动阻挡和受击分别处理**

| 参数／语义 | 当前值与单位 | 源码证据与展示约束 |
| --- | --- | --- |
| 方向动作表 | `public/art/actors/player/sheet-transparent.png`，实测 512×512；4×4，单帧 128×128 纹理像素 | [preload-scene.ts:53](C:/Code/no-return/src/scenes/preload-scene.ts:53)加载真实资源，54–55 指定帧大小；[action-choreography.ts:66](C:/Code/no-return/src/gameplay/animation/action-choreography.ts:66)行序为下／左／右／上。静态量尺可取第 0 帧，不能缩放整个 512² 表冒充单角色。 |
| 中性姿态显示帧 | `128×1.16 = 148.48` 世界像素见方 | [animation-config.ts:13](C:/Code/no-return/src/config/animation-config.ts:13)的帧大小、脚点、倍率；[fighter-avatar.ts:55](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:55)实际设置。含透明边缘，不是人物不透明轮廓或占地面积。 |
| 脚点／精灵原点 | 源帧 `(64,114)`；归一化 `(0.5,0.890625)` | 同上。中性姿态帧相对脚点为 `x=-74.24,y=-132.24,w=148.48,h=148.48`，脚点下还有 16.24 世界像素。不能以帧中心定位角色。 |
| 移动静态阻挡 | 玩家半宽／半高 22，即脚点居中的 **44×44 AABB**；敌人半宽／半高 20，即 40×40 | [battle-scene.ts:62](C:/Code/no-return/src/scenes/battle-scene.ts:62)、[battle-scene.ts:309](C:/Code/no-return/src/scenes/battle-scene.ts:309)、敌人注入在 769；[move-resolver.ts:40](C:/Code/no-return/src/gameplay/collision/move-resolver.ts:40)将 halfSize 变成 AABB。变量名 RADIUS 不表示移动采用圆形。 |
| 近战受击范围 | 玩家 `targetRadius=22`，敌人 20；判定是距离余量与目标中心夹角 | [battle-scene.ts:949](C:/Code/no-return/src/scenes/battle-scene.ts:949)、966–972；[attack-sector.ts:7](C:/Code/no-return/src/gameplay/collision/attack-sector.ts:7)。先测中心距 `≤ reach + targetRadius`，再测中心夹角 `≤ arc/2`；半径不扩张角度边界。可画虚线参考圆，但不能宣称这是完整的圆与扇形相交算法，更不能画成 148.48² 受击框。 |
| 环境机关受击 | 玩家同样用脚点居中的 44×44 AABB 与机关 bounds 重叠 | [hazard-field.ts:59](C:/Code/no-return/src/gameplay/environment/hazard-field.ts:59)、[battle-scene.ts:996](C:/Code/no-return/src/scenes/battle-scene.ts:996)。这与近战受击是两条不同判定路径；现有周期矩形机关不等于三摆槌。 |
| 影子与武器显示 | 影宽配置 76；独立武器贴图最长边显示为 72 世界像素 | [animation-config.ts:17](C:/Code/no-return/src/config/animation-config.ts:17)、[fighter-avatar.ts:102](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:102)、151–154。它们都不是碰撞或刀程权威。 |

动作编舞会另行位移、升降、旋转、挤压身体，见 [fighter-avatar.ts:111](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:111)至 143；战斗画面还叠加受击表现偏移，见 [battle-scene.ts:1103](C:/Code/no-return/src/scenes/battle-scene.ts:1103)至 1120。因此静态 HTML 应将“脚点／逻辑位置”固定为量尺原点，注明精灵采用中性姿态，不把出刀身体前探或影子偏移加进物理射程。当前显示帧不构成屋内净空的几何硬门槛，但会影响柱子、槌影和地纹的可读性。

**3．移动、闪避与武器：200／220／260 不互换**

| 参数 | 实际数值／推导 | 证据和限制 |
| --- | --- | --- |
| 固定逻辑频率 | 60 Hz；`1000/60` ms／帧 | [frame-clock.ts:16](C:/Code/no-return/src/core/frame-clock.ts:16)，181–187 的累积步进；暂停／顿帧会改变现实耗时。 |
| 战斗基础行走 | 200 世界像素／秒，稳态每帧 3.3333；加减速参数 3 帧 | [player-config.ts:12](C:/Code/no-return/src/config/player-config.ts:12)、14；[player-controller.ts:283](C:/Code/no-return/src/gameplay/player/player-controller.ts:283)至 298。低幅模拟输入会降低实际位移；对角输入归一化见 [movement.ts:15](C:/Code/no-return/src/gameplay/player/movement.ts:15)。 |
| 条件行走 220 | `200×1.1`，仅装备 `light-step` 等产生该倍率的当前构筑 | [card-config.ts:36](C:/Code/no-return/src/config/card-config.ts:36)、[card-run.ts:27](C:/Code/no-return/src/gameplay/cards/card-run.ts:27)至 45，战斗注入见 [battle-scene.ts:311](C:/Code/no-return/src/scenes/battle-scene.ts:311)。220 是条件推导值，不能标成无卡基础移速。 |
| 灰盒行走 260 | 260 世界像素／秒 | [chapter-one-graybox.ts:10](C:/Code/no-return/src/config/chapter-one-graybox.ts:10)；[campaign-graybox.ts:128](C:/Code/no-return/src/gameplay/level/campaign-graybox.ts:128)至 148。每次最多 250 ms，按不超过 4 世界像素的小步处理 AABB 与边界。不是战斗控制器。 |
| 切片实验行走 260 | 260 世界像素／秒，delta 最多 50 ms | [campaign-map-tile-lab-scene.ts:189](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:189)至 198：直接更新坐标，只钳世界范围；111、249 明确没有注册碰撞。不能用于通行证明。 |
| 基础格挡移动 | `200×0.4=80` 世界像素／秒稳态 | [player-config.ts:19](C:/Code/no-return/src/config/player-config.ts:19)、[player-controller.ts:284](C:/Code/no-return/src/gameplay/player/player-controller.ts:284)；卡牌另加格挡系数。 |
| 基础闪避 | 500 世界像素／秒 × 6 位移帧 = **50 世界像素**无阻挡位移 | [player-config.ts:39](C:/Code/no-return/src/config/player-config.ts:39)至 51；[player-controller.ts:232](C:/Code/no-return/src/gameplay/player/player-controller.ts:232)至 258、277–298。前摇3、收招8、冷却20帧；无敌窗 `[3,13)` 共10帧，实际实现见 446–448。无敌期比位移期长，不能画成全程移动。无方向输入向后闪避。 |
| 基础突进斩 | 600 世界像素／秒 × 8 位移帧 = **80 世界像素**无阻挡位移；动作3／8／10帧 | [player-config.ts:34](C:/Code/no-return/src/config/player-config.ts:34)、55–59；[player-controller.ts:280](C:/Code/no-return/src/gameplay/player/player-controller.ts:280)。仍经注入碰撞解算，不是忽略墙体的位移。 |
| 当前构筑示例 | 两风闪避×1.18 →59；游龙突进×1.12 →89.6；长锋射程+10；三风无敌+3帧 | [card-config.ts:22](C:/Code/no-return/src/config/card-config.ts:22)至 23、37–39；[card-run.ts:30](C:/Code/no-return/src/gameplay/cards/card-run.ts:30)至 43。示例不是新章节全部心诀的最大值；应保存测试时的装备列表，不能直接以 GDD 中的倍率上限冒充此函数已实现的钳制。 |

角色控制器本身可以在未注入 resolver 时不受阻挡（[player-controller.ts:78](C:/Code/no-return/src/gameplay/player/player-controller.ts:78)）。实际战斗注入的是轴分离 AABB：先试目标 X，再试目标 Y，重叠的轴置零，见 [move-resolver.ts:15](C:/Code/no-return/src/gameplay/collision/move-resolver.ts:15)。不是连续扫掠解算，也不是“撞到墙前最近点”。[overlap.ts:12](C:/Code/no-return/src/gameplay/collision/overlap.ts:12)使用严格不等号，恰好贴边不碰撞，任意正重叠即碰撞。战斗渲染更新还会把玩家逻辑位置钳到半径边界并写回（[battle-scene.ts:1096](C:/Code/no-return/src/scenes/battle-scene.ts:1096)至 1098），与灰盒每小步钳边的时序不同。

| 武器 | reach（世界像素） | 扇面（度） | 普通斩前摇／生效／收招（帧） | 对当前半径20敌人的最大中心距离 |
| --- | ---: | ---: | --- | ---: |
| 长刀（起始） | 60 | 60 | 4／3／12 | 80 |
| 短刀 | 45 | 50 | 3／2／8 | 65 |
| 双刀 | 50 | 45 | 3／2／10 | 70 |
| 长枪 | 90 | 30 | 6／3／14 | 110 |
| 重刀 | 70 | 70 | 14／4／24 | 90 |

表源：[weapon-config.ts:12](C:/Code/no-return/src/config/weapon-config.ts:12)至 45；第9行明确 reach／帧数／角度为玩测占位。最大中心距离还必须满足朝向和生效帧；不是墙后也可安全击中的承诺。普通斩采用武器帧数，[player-controller.ts:301](C:/Code/no-return/src/gameplay/player/player-controller.ts:301)至 313；重斩与突进采用动作配置，但当前战斗的射程仍取所持武器。攻击扇形与调用处没有墙体视线或楼层高度参数，因此不能把它直接用于验证上下楼的槌击隔离。

旧战斗 Boss 的 range88、arc125°、两刀38／5／8和28／5／66、移动165可作为**旧实现对照**，见 [chapter-one-config.ts:24](C:/Code/no-return/src/config/chapter-one-config.ts:24)。它既不是阿阙的槌长，也不能证明新正文的二锋／三摆已经接入。

**4．三种候选世界宽度的条件换算**

仅为比较，假设整幅1254²等比映射至 W²，`s=W/1254` 世界像素／图像像素，所有像素坐标使用连续几何坐标，不增加半像素偏移。本表不调用生产碰撞栅格化、不以亮度判路。r2 的[藏经楼框](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-review-r2.json:237)和[钟楼框](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-review-r2.json:259)是露明地面结构建议，尚未扣除角色、道具和危险区。

| 条件量 | W=4096 | W=6144 | W=8192 |
| --- | ---: | ---: | ---: |
| s | 3.266348 | 4.899522 | 6.532695 |
| 钟楼129×43 →世界宽×深 | 421.36×140.45 | 632.04×210.68 | 842.72×280.91 |
| 藏经楼83×116 →世界宽×深 | 271.11×378.90 | 406.66×568.34 | 542.21×757.79 |
| 正殿r2外接框262×142 →世界宽×深 | 855.78×463.82 | 1283.67×695.73 | 1711.57×927.64 |
| 正殿实际多边形30364 →世界像素² | 323954.34 | 728897.27 | 1295817.37 |
| 44宽脚部AABB在原图上的宽度 | 13.47 | 8.98 | 6.74 |
| 中性148.48显示帧在原图上的边长 | 45.46 | 30.30 | 22.73 |
| 60刀程在原图上的长度 | 18.37 | 12.25 | 9.18 |
| 50闪避位移在原图上的长度 | 15.31 | 10.21 | 7.65 |

正殿 r2 为 `[[494,365],[756,365],[756,455],[738,455],[738,507],[576,507],[576,435],[494,435]]`，是殿前院而非已知殿内空间。不能把262×142外接框全部算入走区；西南条带82×16已为倒木退让删除。北侧全宽带只有70图像像素深，换算228.64／342.97／457.29；底部保留条带宽162，换算529.15／793.72／1058.30。非凸拐角需要对真实角色占地求净空；总面积增大不会自动解除拐角或门口瓶颈。

钟楼的短轴可给出一个可复算的**条件示例**：假设129×43框恰好是完整无障碍平台，两侧是不可越的平行界面，则44深角色中心的可用纵向跨度是 `43s−44`，分别96.45／166.68／236.91。若角色居中，朝单侧的余量为48.23／83.34／118.45。4096条件下，比完整50纵向闪避少1.77；6144与8192条件下，该特定空地例子能容纳此位移。单向完整闪避的包络为44+50=94；从中央能向两侧各完整闪避的包络为44+2×50=144。**这不判定4096不合格，也不判定另两版合格**：框边尚非真实墙，方向可改变，闪避允许被墙截停，敌人、槌、栏杆、入口及安全等待区尚未放入。不存在由本例推出的通用最低面积或任意比例门槛。

藏经楼需在上述271.11／406.66／542.21宽度里实际放入书案、炭盆、灰带、段素和玩家，并检验灰带外的连续侧行与回案近身路线。r2是屋檐旁露明区域，不能为满足需求偷偷加上西侧屋顶面积；v14新增室内应重新量取。正殿还需灯柱、门槛、第一刀后调整位和第二刀回转区；其必要空间来自攻击几何与时序，不来自“大场比小场大若干百分比”。

**5．相机与走路时间是放大地图的另一面**

正式画布1280×720，见 [game-config.ts:13](C:/Code/no-return/src/config/game-config.ts:13)；[camera-config.ts:7](C:/Code/no-return/src/config/camera-config.ts:7)给出同样视口、480×270死区、探索／战斗跟随0.1／0.04、向前看100。实际战斗设置见 [battle-scene.ts:460](C:/Code/no-return/src/scenes/battle-scene.ts:460)。探索zoom1，战斗目标zoom1.055，见 [feel-config.ts:95](C:/Code/no-return/src/config/feel-config.ts:95)、[battle-scene.ts:826](C:/Code/no-return/src/scenes/battle-scene.ts:826)。

按最终zoom名义计算，战斗视野约 **1213.27×682.46世界像素**。4096候选正殿外接框在尺寸上小于此视野；6144两轴已略超；8192明显超出。藏经楼8192条件的纵深757.79也超过名义战斗视高。这里比较的是尺寸，不保证入口、Boss、地纹与玩家能同时入镜：相机跟随、100前看、HUD遮挡、战斗推近过程仍需实测。控制器钳相机中心时使用配置视口、没有zoom入参，见 [camera-controller.ts:80](C:/Code/no-return/src/gameplay/camera/camera-controller.ts:80)，因此应采集实际 `camera.worldView`，不要把名义算式当最终可读区域。

独立灰盒的相机视口1280×425、follow zoom0.85，名义世界视野1505.88×500，见 [campaign-map-lab-scene.ts:235](C:/Code/no-return/src/scenes/campaign-map-lab-scene.ts:235)。切片实验zoom0.5，见 [campaign-map-tile-lab-scene.ts:354](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:354)。它们都不能替代正式战斗视野证明。切片实验强制4096²栅格对应8192²世界（同文件367–375），那是旧实验输入约束，不是新图尺寸审批。

100图像像素的一段直线，在忽略加速、障碍与交手时，200基础行走需1.633／2.450／3.266秒；220条件行走需1.485／2.227／2.969秒；260灰盒需1.256／1.884／2.513秒。世界变大时角色与刀程在地图上变小、同一绘制路段耗时变长，视野覆盖的原图范围变小。这些代价需与[首章路线预算](C:/Code/no-return/design/gdd/campaign-ten-chapters.md:173)一起记录；钟楼50秒包含剧情与交手，不能当成单纯走路预算反推比例。

**6．钟楼楼上三摆的具体缺口与结论**

[正文89行](C:/Code/no-return/design/narrative/01-blood-night.md:89)将阿阙放在半层楼、脚踩横木；[101–103行](C:/Code/no-return/design/narrative/01-blood-night.md:101)要求钟槌扫楼梯、玩家到末一级才看清滑槽、第三摆扫膝，等地板槌影退净后进入脚边空地，以刀鞘卡住横木，并有柱子与坠楼关系；111行再下楼交侧钥。[GDD54行](C:/Code/no-return/design/gdd/campaign-ten-chapters.md:54)明确两次高位、一次低位、不同地纹和末摆后接近卡槽；[182行](C:/Code/no-return/design/gdd/campaign-ten-chapters.md:182)还区分楼下歇脚处与上楼见阿阙。

当前[故事契约7–15行](C:/Code/no-return/src/gameplay/level/campaign-contract.ts:7)只提供二维AABB／路线与单组动作前摇、生效、收招；[灰盒79行](C:/Code/no-return/src/config/chapter-one-graybox.ts:79)的`three-swing-hammer`为54／18／36帧，按60Hz算0.9／0.3／0.6秒，但这只是数据，既没说明三摆各自的时间，也没实现槌长、枢轴、两高一低的扫掠、楼梯层、滑槽或卡槽互动。灰盒`hazards: []`在42行；[灰盒场景22行](C:/Code/no-return/src/scenes/campaign-map-lab-scene.ts:22)明确只游走／对白，84–98只走路，264–269触发对白。本轮检索`three-swing-hammer`在`src`仅发现配置定义及遭遇引用，未找到对应执行器。

因此，**r2所圈露天南院无法仅凭现有证据被认定为正文楼上交手的忠实载体**。它可以继续作为楼下接近／候场的空间提案；若将三摆搬到院心，则涉及叙事与机制改编，需要明确的人类决定。若保留正文，应针对可见半层平台与真实楼梯另建候选地面，标清脚点所处层、槌扫梯范围、末阶读招、卡槽接近和下楼路线。v14开顶study提供了讨论这种新地面的独立来源，但其五处地面不是旧屋顶下被证实的碰撞资料，也未实现动态横木／槌／层隔离；它不能自动关闭此缺口。

**7．决定世界大小前需要的运行证据（本轮未执行）**

1. **先锁定测试来源与空间语义。** 为选定PNG记录版本、SHA、实际尺寸；单独确认v14平台／楼梯是否采用。人工按可见真实地面、墙、柱、栏杆和门槛绘制测试几何，注明层与动态物件。保留不确定处，禁止由亮度、屋顶框、旧灰盒坐标或断点直连补齐走区。
2. **用真实控制器测完整身体通行。** 在三个候选W下使用200无卡基础、明确装备的220条件值，分别记录44²脚框中心轨迹、碰撞轴、最窄截面、斜向拐角、贴墙滑动、50闪避与80突进的实际终点。测试出生／检查点不压墙、不压危险区。44只是轴向平行墙间几何下界；等宽通道无横向余量，不是操作可用性的自动通过条件。必须带resolver；260无碰撞演示不可替代。另测真实高位移动作的角点／薄墙端点行为，不从静态直线尺推断扫掠安全。
3. **先把三摆变成可执行招式，再测尺度。** 明确槌的枢轴、长度／厚度、三次扫掠角度与逐帧时窗、高低规则、可站层、卡槽和柱子。逐帧记录危险集合与完整角色占地，而非仅中心点。证明存在符合正文的上梯→两高一低读招／避让→末摆退净→抵达卡槽路径；能等待且不必穿越屋顶、墙或未定义楼层。记录从安全位至卡槽实际路径长度L与收招可用时间T，使用实际加速／动作时序检验到达；稳态`L/v`只能作下界参考。不要把单组54／18／36平均分给三摆，也不要只测从院心向左右躲。
4. **核定近身与信息是否同时可用。** 无卡长刀60、目标半径、50闪避为基线，再测项目允许的卡牌／武器差异。记录槌影与高低地纹何时可见，末阶、卡槽和对手是否被精灵／栏杆／屋檐／HUD遮住；采集实际worldView和进入战斗的zoom过程。正殿两刀、藏经楼灰带／书案、山门门扇分别使用自身几何，不能拿钟楼结果替代全部四场。
5. **按真实章节链路复核代价。** 从检查点走到开战、失败重试、战果门控到下一场，并测侧钥路线与疏散支路。分别统计走路、对白、交手、读招等待时间，与已有剧情节奏预算比较。选择世界大小应依据上述可复现的通过／失败及人类手感与叙事判断；此报告不指定任意占屏比例、通行余量百分比或单一面积门槛。

**8．给纯 HTML 量尺的使用约定**

JSON提供逐项`parameter/value/unit/evidence`，证据含仓库路径与一基行号，并有源文件SHA索引。`source`、`derived`与`proposal`分开标识：源码常量是量尺依据，乘积和三档换算是推导，W与版本几何选择仍是提案。

若原PNG以CSS宽度C显示、保持等比且不裁切，`世界长度→CSS长度 = L×C/W`；`图像位置→CSS位置 = p×C/1254`，另加图像在容器内的实际偏移。中性精灵用单帧源矩形128²，按148.48世界长度缩放，并把脚原点对齐选定逻辑点；44²脚框居中，刀程扇形以同一脚点为圆心。60刀程与“对半径20目标的80中心距”分开显示。不要再给脚框／刀程乘1.16，也不要在整图量尺上额外乘游戏相机zoom；相机视野应作为另一项世界矩形参考。

量尺拖点、切W、静态叠图只说明相对尺寸；不执行碰撞、不证明屋内连通、不闭合r2的路线缺口，不输出审批。v13与v14可共用角色参数，但走区与观察必须各自绑定图像SHA。v11/r2的三个示例应标为历史条件比较，不覆盖到v14新室内作为有效边界。

覆盖限制：这是源码与结构数据审计，未重新视觉量取v13/v14；资产校验采用文件字节SHA与PNG头尺寸，未以图像分割提取轮廓；未执行动作控制器复现或运行游戏，50／80等是源码公式推导的无阻挡位移；未验证三摆、整章碰撞、世界大小或人类审批。所有建议仍待后续明确的运行证据和人工裁定。
