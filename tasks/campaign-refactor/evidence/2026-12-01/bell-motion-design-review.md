**钟楼连续机关：core / assembly / session 独立设计审查**

2026-12-01，Asia/Shanghai。范围为当前候选源码、方案JSON/正文和已生成预览的数据绑定。只读审查，未运行模块、单测、builder、浏览器或键盘QA；CLI仅读取文件、核对SHA及独立计算键帧几何。本报告不继承正在进行的 `bell-motion-runtime-01` 结果，也不替Hubble的全组件验证签字。唯一写入为本文件。

**结论：在当前冻结参数和session调用契约内，未发现已证实的连续运动包络漏检。** slide、坡顶、完整脚框和低横木支撑高度已接入，不能继续把修复前的缺项列为现存错误。静态柱栏/上架以及绳、槽、随动件均进入人物暴露检查。但“整机构”仅表示人物对所列组件的保守检查，不表示机关自碰撞、楼板合法性、真实姿态或正文演出通过。下面是仍需保留的具体问题与证据边界。

**1. 连续界与坐标：当前公式覆盖已建模分量，结论有明确前提。**

- [core:114](C:/Code/no-return/tools/lib/bell-mechanism-study.mjs:114) 对头球使用平移悬点极值、sin/cos临界值和球半径，跨键帧切段；没有仅比较帧端点。XY为图像px，Z/半径为world，比例为 `6144/1254=4.899521531100478`。
- [assembly:302](C:/Code/no-return/tools/lib/bell-assembly-study.mjs:302) 在单个键帧区间求 `6u(1-u)/Δt` 的局部最大值；[320行](C:/Code/no-return/tools/lib/bell-assembly-study.mjs:320) 按键和≤4ms切分，在中点包络各方向增加“速度上界×半区间时长”。此处速度上界是位移的一阶导数界。XY分量为 `(|slideAxisᵢ|·vSlide + |horizontalAxisᵢ|·R·vAngle)/S`，Z为 `vPivotZ+R·vAngle`；固定Z滑车不加竖向平移。闭边界及向外数值pad不会用容差吞掉小交叠。
- 头R140、外露绳R120、滑销R166、连接杆两端最大R均有角速度项。弧槽本体/端部拉杆按固定角度随悬点平移，其 `angularRadiusWorld:0` 符合当前模型，并非漏算摆角；侧撑/顶杆/架连杆同理。槽按≤2°实体径向带解析包络，不把空槽填成整块。胶囊外接盒及槽分块盒可能误报，不能把possible当精确碰撞。
- [core:77](C:/Code/no-return/tools/lib/bell-mechanism-study.mjs:77) 使用全脚框南北两端地面高度；[149行](C:/Code/no-return/tools/lib/bell-mechanism-study.mjs:149) 又对整段扫掠XY补入support patch，因此两端均在板外、途中越过板的情况也保守覆盖。保留base minZ并提高maxZ，不是把站低板的人下半身删掉。
- [session:41](C:/Code/no-return/tools/lib/bell-motion-session.mjs:41) 每60Hz步先取真实移动前后状态，再把同一 `actorEnvelope` 传给assembly。当前200world/s对应3.333world/步；[interior:108](C:/Code/no-return/tools/lib/interior-study.mjs:108) 的≤4world子步和位移方向约束、X后Y resolver使轨迹留在端点分量包络内。602/652接缝保留XY及clock，不按layer或heightTag免疫。任意折线路径不能直接只给首尾复用此契约。

**2. 静态frame已纳入，但检测对象必须说清。**

[assembly:149](C:/Code/no-return/tools/lib/bell-assembly-study.mjs:149) 将四柱扩至ground→680、半层栏240→300；地面墙、分段梯栏、桥梁、纵梁、轨道、吊件和前后轨桥均进入 `staticComponents`。ground中的重复柱脚/梯脚须与对应实体同占地才省去重复条目，并非省略物体。[327行](C:/Code/no-return/tools/lib/bell-assembly-study.mjs:327) 不按当前层过滤静态件。

不过该行计算的是 **static component ↔ actorEnvelope**；移动件也只与actorEnvelope比较。没有任何移动机关↔静态架/栏、移动件彼此或机关↔支撑板的配对循环。因此 `assemblyExposureSteps===0` 不能关闭“槌绳槽是否撞架/撞栏/穿楼板”。Hubble关于这些配对的验证是另一份证据，不能由session零人物暴露反推。现有 `limits` 已写明self-collision等未验证；建议后续摘要固定称“人物—已建模组件暴露”。这不是本次发现的导数漏检。

**3. support slabs / neutral footbeam 是reference；actor floor patch确实纳入。**

[assembly:180](C:/Code/no-return/tools/lib/bell-assembly-study.mjs:180) 单列deck slab、按坡面切片的stair slab及 `foot-beam-neutral-reference`，后者 `motionUnspecified:true`。它们不在静态/移动hazard循环中，返回值明确 `supportReferencesExcluded:true`。这是本轮指定语义，不应为把踩地判成危险而重新加进hazard。

[builder:22](C:/Code/no-return/tools/build-bell-motion-study.mjs:22) 则把half的 `[966,583,14,10]`、顶高244加入floor patch；当前预览JSON具有同一patch，人物上界可到332world。**reference被排除不等于人物可忽略低板高度。** 这只能保守表示站低板时的暴露；踏上/下低板、板下实体、2/4world下沉、cam/卡锁尚无运动解。rampTopY608、切层602消除了旧坡顶解释差异，但零hazard仍不能证明支撑合法或机关不穿板。`half-stair-head`不是另一块一直伸到y616的Z240水平实板，不能后续重复建板。

**4. 可操作的显示/留证缺口：有告警数据，不应只看绿色人物或声明字段。**

| 位置 | 当前可见性/数据行为 | 建议与边界 |
| --- | --- | --- |
| [builder:73](C:/Code/no-return/tools/build-bell-motion-study.mjs:73)、[75行](C:/Code/no-return/tools/build-bell-motion-study.mjs:75) | 平面图保留跨层静态轮廓、上架和全部moving descriptors；没有切层即隐藏绳/槽/架的分支。 | 后续截图须同时能辨认头、绳、导槽/销/杆/撑、悬架轨道与栏柱；源码接线不等于截图可辨认性已验收。 |
| [builder:74](C:/Code/no-return/tools/build-bell-motion-study.mjs:74)、[80行](C:/Code/no-return/tools/build-bell-motion-study.mjs:80) | 平面仅画neutral footbeam reference；XZ只画static+moving，遗漏全部supportComponents。地面仅两根水平虚线，不能表达y608坡折及楼板厚度。 | 若用预览审支撑/穿板，需可选支撑参考及能表达Y坡面的剖面/读数。不能把当前XZ叠图当楼板/坡面三维通过；不同Y投影相交也不等于3D碰撞。 |
| [builder:76](C:/Code/no-return/tools/build-bell-motion-study.mjs:76)、[77行](C:/Code/no-return/tools/build-bell-motion-study.mjs:77)、[82行](C:/Code/no-return/tools/build-bell-motion-study.mjs:82) | 头和人物变红只依赖 `exactContact`（头球）。7500ms导槽侵入反例仍可画绿色人物。 | P2显示歧义：建议给assembly possible独立颜色/标记，明确它是保守告警；现有[84行](C:/Code/no-return/tools/build-bell-motion-study.mjs:84)风险文本已有整机构计数和本步ID，所以不是整个工具漏报或实际false PASS。 |
| [session:52](C:/Code/no-return/tools/lib/bell-motion-session.mjs:52) | `assemblyExposureSteps`累计，但 `lastAssemblyExposure`逐步覆盖；24条recentExposure只保存头的历史。一次guide-only接触后再走一步，组件/时刻可能消失，只剩累计次数。 | P3留证缺口：后续可保存有限长assembly事件记录。QA若只读最后一步会丢归因；不要把“本步无候选”写成整段无接触。 |
| [builder:86](C:/Code/no-return/tools/build-bell-motion-study.mjs:86) | `visibleUpperMechanism:true`为常量，`renderedMovingComponentIds`来自descriptor清单。 | 二者证明数据/绘图分支接线，不是像素可见、遮挡正确或真实槌影退净的证据。页面已声明前后遮挡、真实槌影未实现。 |

**5. 独立键帧算术与未关闭的正文/接触缺口。**

本次从当前JSON读取参数，独立使用 `pivot + (140·sinθ/S, 0, −140·cosθ)` 及slide平移计算，未调用作者模块或重放验证；CLI退出0：

| 项目 | 本次结果 | 意义 |
| --- | --- | --- |
| t0槌心 | `(928.7949761547673,634,231.18686881570153)` | 至假设怀位 `(975,588,280)` 为 **323.15166842646386world**；`held`不能证明正文“从怀里荡出”。 |
| t7500，玩家stair `(949,604)`，完整44框 | XY `[944.509765625,599.509765625]→[953.490234375,608.490234375]`，Z `[237.3259943181818,328]` | 全脚框坡面高度被保留。 |
| 同刻头球与上述人体 | 球心 `(969.2050238452327,600,321.00505063388334)`；球—框净距 **56.994949366116415world** | 槌头已清。 |
| 同刻导槽实体 | 外径173处点 `(949,605.4,247)` 在人体内；同角度径向带内部也进入人体 | 不能在7500提前开进场窗口。当前完整assembly模型含此材料，不能退回head-only判断。 |

正文[89](C:/Code/no-return/design/narrative/01-blood-night.md:89)、[101](C:/Code/no-return/design/narrative/01-blood-night.md:101)、[103](C:/Code/no-return/design/narrative/01-blood-night.md:103)、[107行](C:/Code/no-return/design/narrative/01-blood-night.md:107)仍要求怀抱释放、横木触发、槌影退净进身、失衡扶柱、再托稳送钟。当前曲线在9300后停车，缺怀抱接入与停车后抓持/钟面接触；smoothstep在快回中点2275也瞬时零角速，连续位置/速度不等于正文动态可信或动力学已解。不得用足尖点、手点、任意鞘长或危险投影替代动画。

[contact对照:116](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-contact-v2.md:116)所保留的冲突仍有效：mechanism低板 `[966,583,14,10]` 可踩，contact横木 `[969,594,10,2]` 阻脚且高度未定；起位、槽侧脚点、槽轴和鞘不同。mechanism末位 `(977,599)` 的40框与contact实体木交集仍为 `[972.91796875,594.91796875,6.08203125,1.08203125]`（引用该报告已记录结果，本次未重跑路线）。两案局部结果不能相加。

另一个具体未解决接触是 [mechanism:122](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.md:122) 的扶柱点 `(984,608,280)`：自身栏体Z240–300，点在柱/东南栏角上；[contact:127](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-contact-v2.md:127) 已用有限手标记保留栏冲突。脚框距点28world小于32world伸手代理，只是距离，不是手/前臂连续可达。session没有阿阙40框、手/鞘/钟，不能关闭上述冲突；不要求把这些缺项冒充本轮已实现组件。

**6. 运行范围与来源复核。**

session在暂停/失焦时停仿真，单次elapsed最多收250ms，末尾13300ms保持停车；重放保留人物位置、重置本次暴露计数，但历史steps/crossings未随重放清空。页面已说明是实验控制。故其时间是仿真时间，不是后台墙钟，也不是Boss重试/战果验证。200平面速度、缺坡面斜长降速和3帧加速已披露，不能拿键盘到点时长替代方案的人类反应/行走预算。

真实 [HazardField:43](C:/Code/no-return/src/gameplay/environment/hazard-field.ts:43) 仍是帧周期，命中为2D角色脚框；[attack-sector:7](C:/Code/no-return/src/gameplay/collision/attack-sector.ts:7) 是2D距离/方向角。当前候选没有让heightTag赋免疫，也没有把这些生产判定升级成此处的竖向连续模型；不得继承生产伤害、实际武器或B/M01通过。

只读核对结果：当前预览JSON记录的 **12/12 sourceBindings** 与磁盘一致；方案自己的 **10/10 sourceBindings** 一致。plan.baseline.unit等于原bell unit，baseline.stair等于旧newLayer，walkConnections相等；预览ground/half的floors与obstacles仍等于原数据。此刻未发现来源错配。Builder使用的移动布局与assembly内嵌baseline来自两条读取路径，今后任何布局改动仍应核对几何一致，单纯各自记录hash不自动证明相等。

本次读取版本SHA-256如下；只绑定本报告读取时的版本，非后续修改自动复核：

| 文件 | SHA-256 |
| --- | --- |
| `tools/lib/bell-mechanism-study.mjs` | `c8d15607e903a5a9d7c872e9fa07254820737a973b719251d7aa2f0d98f4f110` |
| `tools/lib/bell-assembly-study.mjs` | `e66b3b13acf1ce6906c9552d92897b46b3b837f4431e4564b1de70b49121ebfa` |
| `tools/lib/bell-motion-session.mjs` | `dc5d734e93021ca09b5081634e3370f00a8f9577f7aef05e1ccd049c3e07836a` |
| `tools/build-bell-motion-study.mjs` | `1bd8622e002ca0caef07a1520ed06bc67a2ee1d771f0cd86546b8ac7e923e843` |
| `bell-mechanism-v2.json` | `7defe9e7a93de6fe771ca68ad1c02979c3f6324583ef8eee54d74961bcf43425` |
| `bell-contact-v2.json` | `269fec5790b6deb66e174dd7ca8f9829db2d5fc063b2629e43cb6bf881b54c17` |

状态仍为candidate / pending；本报告不改变任何生产、人类或美术审批，不关闭原失败，不声称单测或runtime PASS。

**2026-12-01追加复核：P2/P3源码修订已落实，支撑剖面观察继续保留。**

本次只读复核更新后的builder/session及实际interior快照语义，未运行模块、测试、builder或浏览器，未评判尚待重建的runtime03。上文旧问题、旧行号、旧hash均保留，以下结论只绑定本次新版本。

| 原观察 | 本次源码证据 | 复核结论 |
| --- | --- | --- |
| P2：guide-only告警时人物仍绿 | [builder:77](C:/Code/no-return/tools/build-bell-motion-study.mjs:77) 以 `lastAssemblyExposure?.possibleExposure` 选择琥珀填充/边框，`exactContact` 为真时优先红色；[82行](C:/Code/no-return/tools/build-bell-motion-study.mjs:82) 的XZ人物复用同一 `actorFill/actorStroke`。图例[53行](C:/Code/no-return/tools/build-bell-motion-study.mjs:53)区分本步无告警、组件保守告警和槌球端点接触。 | **原P2在源码层面关闭。** 琥珀不冒充精确碰撞，红色仍只表示头球精确端点接触。未看新运行截图，不声称颜色实际可辨认性或runtime03通过。 |
| P3：下一清空步覆盖组件归因 | [session:54](C:/Code/no-return/tools/lib/bell-motion-session.mjs:54) 仅在assembly possible时追加事件，达到24条先移除最旧一条，保存起止时间、两端layer/position、组件ID和kind；后续无告警步不清空历史。[snapshot:18](C:/Code/no-return/tools/lib/bell-motion-session.mjs:18) 深拷贝返回，入列时也拷贝组件ID。实际[interior:89](C:/Code/no-return/tools/lib/interior-study.mjs:89)已拷贝position，因此此接线的历史坐标不会跟随后续走动被改写。 | **原P3在源码层面关闭。** `reset`第26行、`startMotion`第33行均清空新历史；snapshot对外修改不回写内部记录。只保留最近24个有告警的固定步，是有限诊断历史，不是整场完整事件档案。 |
| 人物—组件与机构自撞混读 | [builder:84](C:/Code/no-return/tools/build-bell-motion-study.mjs:84) 明示“人物—组件检查含绳/槽/架/柱栏，不查机构自撞”，同时显示最近组件事件的起始时间和IDs；页面快照仍公开完整24条数组。 | 范围说明已落实，末步清空后仍可见最近事件归因；不得由零人物暴露推导机构自碰撞通过。 |
| XZ没有支撑板厚/Y坡面 | [builder:53](C:/Code/no-return/tools/build-bell-motion-study.mjs:53) 新增“本投影未画楼板厚度或Y方向坡面，不能据此验支撑/穿板”。[80行](C:/Code/no-return/tools/build-bell-motion-study.mjs:80)仍未绘制supportComponents。 | **仅补齐显式限制，观察不关闭。** 支撑剖面仍未实现，零hazard仍不证明楼板/坡面/上下低板合法。 |

本次改动未更改core/assembly hash；低横木floor patch仍由builder第22行加入人物高度包络，support references仍排除hazard。独立检查未发现这两项修订引入新的具体缺陷。Dewey测试和runtime03结果不在本次复核声明内；上文起手抱槌、7500ms导槽、扶柱/栏、两方案不兼容及生产状态的结论均不被本次显示/留证修复关闭。

| 本次读取文件 | 新SHA-256 | 与原审查关系 |
| --- | --- | --- |
| `tools/lib/bell-motion-session.mjs` | `e581f451812b14ed29e0658bf87a83b4d3e9d30e9ebf71a1626e5fb17fc9569d` | 原 `dc5d734e…` 保留于上表；本次新增事件历史。 |
| `tools/build-bell-motion-study.mjs` | `02506406f7532abd142f9f8a23eeb41162838849cb33bc7a785abe93a2316816` | 原 `1bd8622e…` 保留于上表；本次新增颜色、事件显示及范围说明。 |
| `tools/lib/bell-mechanism-study.mjs` | `c8d15607e903a5a9d7c872e9fa07254820737a973b719251d7aa2f0d98f4f110` | 未变化。 |
| `tools/lib/bell-assembly-study.mjs` | `e66b3b13acf1ce6906c9552d92897b46b3b837f4431e4564b1de70b49121ebfa` | 未变化。 |
