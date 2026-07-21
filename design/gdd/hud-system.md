# HUD 系统

> **Status**: Revised — 架构攻坚 2026-07-21
> **Author**: User + Claude Code
> **Last Updated**: 2026-07-21
> **Implements Pillar**: 武器会损坏（耐久可视化）· 一刀生一刀死（无血条设计）
> **HUD Philosophy**: Minimal-diegetic（水墨/留白，笔墨即 HUD）
> **Creative Director Review (CD-GDD-ALIGN)**: APPROVED 2026-07-18 — 每节皆对齐支柱；极简为真·支柱表达（AC-07「无禁用 UI」守卫测 + 无障碍 opt-in 兜底）。一项非阻塞观察项：武器图标常驻性 vs 角色精灵可读性（留 /art-bible + /ux-design 裁定）。
> **架构 ADR 传播（2026-07-21，用户「全按推荐」拍板）**：本次修订按 6 份 Accepted ADR 传播跨系统契约——① severity 统一 30/10 单一上游枚举、同帧翻转（**ADR-004 D18**），解 B1/B2；② `PLAYER_DIED` 唯一发布者=战斗系统、`KILL_FREEZE_ENTER/KILL_FREEZE_EXIT` 屏息锚点、`PICKUP_TARGET_CHANGED` 归属=碰撞检测系统（**ADR-002**），解 B3/B4；③ 帧为全项目规范单位、HUD 渲染插值为允许 ms 的边界（**ADR-001 D1**）；④ 输入设备字形契约 `getActiveDevice()/getBinding()/INPUT_DEVICE_CHANGED`、运行时改键延后（**ADR-006 D31**），解 B5。**B6（无障碍：耐久指示物对可变水墨背景的 ≥3:1 对比下限）未被任何 ADR 裁决，仍待 art-director + creative-director 于 /art-bible + accessibility-requirements 落地——见 Open Questions。**

## Overview

HUD 系统是《无归》的**战斗信息呈现层**——一个事件驱动的屏幕叠加层，订阅武器系统与玩家控制系统发布的事件，将玩家当前的生存状态以最克制的方式呈现在屏幕上。它不接受输入、不持有游戏逻辑，只做一件事：把「你手中这把刀还能撑多久」这个唯一持续的战斗资源，翻译成玩家一眼可读的画面信号。

作为 Presentation 层的叶子系统，HUD 管理四类呈现职责：

1. **耐久呈现（核心）** — 监听 `DURABILITY_CHANGED`，将当前武器耐久百分比（武器系统公式 3）渲染为水墨风格的边缘指示，并在黄（≤30%）/ 红（≤10%）预警阈值切换视觉状态。这是「武器会损坏」核心卖点的屏上载体。
2. **武器状态呈现** — 监听 `WEAPON_PICKED_UP` / `WEAPON_BROKEN`，切换当前武器图标与空手（Empty-handed）状态提示。
3. **情境提示** — 玩家与可拾取武器重叠时淡入「拾取」提示；武器断裂瞬间短暂高亮断裂反馈。提示仅在相关时出现，不常驻。
4. **系统性反馈** — 监听 `PLAYER_DIED`，配合呈现死亡/转场的 UI 层（与视觉效果系统协作，HUD 只负责其 UI 部分）。

在「没有血条」的设计铁律下，HUD 的定义同样体现在它**不显示什么**：没有生命值、没有等级、没有经验、没有小地图。屏幕上唯一持续存在的 gameplay 读数是武器耐久——而它本身已在刀身（裂纹）与音效（刀鸣退化）上被诊断式地呈现，因此 HUD 的耐久读数是一条**冗余强化通道**，遵循「笔墨即 HUD」与留白原则：极简、边缘化、绝不与战斗争夺注意力。玩家几乎不会主动「看」HUD，但当刀鸣发哑、屏角泛红时，那份「借来的时间即将用尽」的紧迫会被无声地确认。

HUD 是纯呈现系统：它对武器系统（耐久事件）为**硬依赖**——耐久可视化是核心卖点；对玩家控制系统（死亡/动作事件）为**软依赖**。它不被任何系统依赖。

**技术实现已在架构阶段裁决：见 ADR-001（帧时钟/渲染插值/DeathHold>KillStill 优先级）、ADR-002（事件总线归属与 `PLAYER_DIED`/`KILL_FREEZE_*`/`PICKUP_TARGET_CHANGED`）、ADR-004（耐久 severity 契约）、ADR-006（场景/预加载/输入设备字形契约）。**

## Player Fantasy

**你不必低头，眼角替你确认。**

在没有锁定的刀战里，你的眼睛是钉死的——钉在那个想杀你的人身上。他的胯、他的肩、他起手的那一瞬，你一刻都不敢移开：低头看一眼自己的刀，就是一条命。

所以刀身上一点点爬开的裂纹，你其实没空去看；耳边刀鸣从清越磨到沙哑，你也没有余裕去细辨。它们都诚实，却都要你分神——而分神，在这里等于死。

HUD 是唯一不向你讨要那一瞥的通道。它只在屏幕的一角，安静地泛起一线红，从你的余光里爬上来，像一间屋子正在悄悄变冷。你读不到数字，你也不需要数字。你只是**知道**——和你知道一个房间凉了下来是同一种知道——手里这把借来的刀，快要还回去了。

想象最后一个对手，一个使枪的。三个人已经倒下，你的目光锁在他的枪尖上，读他还没刺出的那一下。你已经二十秒没看过自己的刀。可方才那记格挡弹回来是闷的，而屏幕下缘那道红，一直在无声地渗。你不知道还剩几点耐久，你不必知道。你像早有预感似地明白：这把刀只剩诚实的一击了。于是你不再与他对拆——你等他的枪，把刀刃最后的锋芒，全部押在结束他的那一刀上。因为眼角早已替你说过：不会有第二刀。

而这份「直接」，恰恰是留白给的。一块塞满血条、数值、面板的屏幕，你会很快学会无视；一个大多数时候干干净净的角落，当它终于开口——一道墨色的裂，一线渗出的红——你却会在脊背上感到它。HUD 用它 99% 的沉默，换来那 1% 落进你心里的重量。它从不是第一个开口的：你手腕上刀的分量先说，耳边变哑的刀鸣再说，它只在屏幕一角，为这同一件事，无声地点一次头。三处齐声，你于是敢于不看——你信它，因为它从不多话。

## Detailed Design

### Core Rules

**1. 呈现总原则：为余光设计。** HUD 的每个信号优先服务**外周视觉（余光）**而非中央凹。外周对**运动、明度、面积变化**高度敏感，对**色相和精细形状**近乎无感（红色尤甚）。故：危险信号由**运动 + 明度 + 面积**承载，**色相仅作中央凹确认层，绝不单独承载信息**；静止低明度的外周标记不触发注意系统——这正是健康时留白得以保持、HUD 近乎隐形的机制；**显著度随危险上升**。

**2. 屏上元素与常驻律。**

| 元素 | 空间 | 常驻类别 | 显示触发 | 清除触发 |
|------|------|---------|---------|---------|
| 耐久笔触（核心） | 屏幕空间（UI 相机·左下） | **常驻·自适应** | 持械期间始终存在 | 从不隐藏（持械）；空手转空笔态；死亡让位 |
| 当前武器图标 | 屏幕空间（与耐久同簇） | 常驻 | 始终存在 | 死亡让位 |
| 拾取提示 | **世界空间**（浮于武器上方） | 瞬态·情境 | 拾取系统指定与玩家重叠的活动目标 | 重叠结束 / 拾取 / 目标消失 |
| 断裂反馈 | 屏幕边缘（+ 簇内墨裂） | 瞬态·一次性 | `WEAPON_BROKEN` | ~0.3–0.6s 结算完 → 交接空手 |

**3. 刻意不呈现（minimal-diegetic 的定义之半）。** 一律不出现：生命值/血条/任何 HP（一刀生一刀死，无可显示）；等级/经验/分数/连击/计时器/伤害数字；锁定准星/敌人指示器/敌人耐久/威胁标记（用眼读敌是支柱，任何目标 UI 都摧毁「没有锁定」）；小地图/目标标记/罗盘/任务文字；常驻武器**名称**文字（仅图标；名称只在拾取提示内出现）。

**4. 耐久笔触（核心元素）。** 形态为一道**递减的水墨笔触**，坐于左下屏幕边缘、略从画面边缘渗出（画面一角的「钤印」），**非矩形条**（矩形条破坏水墨、读作被本作拒绝的血条）。由 UI 相机渲染、固定屏幕、**不受相机平移/缩放/震动影响**（遵从相机系统「HUD 层不震动」）。**持续·自适应显著度**：健康时**淡、静、细**（近留白）；随耐久下降**获得运动与明度**，运动仅在**阈值跨越瞬间**与**危急（≤10%）单一慢脉冲**出现——「会动=我要死了」成为外周条件反射。**墨即耐久（非色相无障碍编码）**：满=饱满湿实笔；损耗=笔锋渐干、**飞白**；危急=笔触**开裂**（与刀身裂纹同构）；空手=笔触**消失**。**多通道，色相不承重**：①填充/面积 ②运动节律 ③墨形（实→飞白→裂→无）④色相（第 4 增强层，黄=中明度赭、红=暗明度绯，去色后仍可辨）——默认配色须过灰度+色盲模拟。

**5. 耐久分级由上游裁定（三处齐声）。** HUD **不拥有**阈值。武器系统在 `DURABILITY_CHANGED` 中携带**预计算分级枚举 `severity`（healthy/worn/critical）**，按其数据驱动阈值（黄≤30%/红≤10%）裁定一次（**见 ADR-004 D18：severity 为单一上游枚举，边界整数比较 `current×100 ≤ 阈值×max`，恰 30%→worn、恰 10%→critical**）。刀身裂纹、刀鸣退化、HUD 笔触三通道消费同一枚举、**同帧一致翻转**——玩家幻想「三处齐声」依赖于此（ADR-004 D18 令刀身裂纹删除自持 66/33 阈值、改消费同一 severity，「三处齐声」由此成立）。HUD 收 `severity`→映射笔触视觉态，不自行分桶。

**6. 空手态（Empty-handed）。** 断裂后玩家进入空手（不可攻击/格挡，可移动/闪避/拾取）。HUD 将耐久位置转为**空心「空笔」字符（留白环/空心笔形）**——极简、写意（空笔求墨）、无动画，且**消解「空手」与「健康-淡笔」的歧义**。不加闪烁横幅。可选：**首次**空手时一次性自渐隐教学示意。

**7. 拾取提示。** 世界空间浮于目标武器上方（回答「哪一把」）；**恰好一个提示**（拾取系统裁定「真正会被拾起」那把），绝不堆叠；状态镜像（非定时 toast）——重叠即显、离开/拾取/消失即清；内容=**设备正确字形 + 本地化武器名**，字形按活动设备从 `'Pickup'` **当前绑定**解析（`getBinding('Pickup', getActiveDevice().kind).glyphId`→图集帧，**绝不硬编码 'E'**，缺帧回退绑定文本 `[E]`/`[RB]`→通用剪影，见 ADR-006 D31）、**活动设备切换/手柄断连即时重渲染**（`INPUT_DEVICE_CHANGED`）；**运行时改键 MVP 不支持、已延后至未来 UI 系统里程碑（ADR-006 D31）——本条不再承诺「改键即时重渲染」**；淡入 ~120–180ms（刷入，非硬弹出）。

**8. 断裂反馈。** 触发 `WEAPON_BROKEN`，一次性、不可打断/重复；**边缘晕染（peripheral）非中央闪光**——一刀必杀下断裂后一帧可能致命，中央闪光会遮挡逼近的敌人，改为黑/红墨自屏幕边缘迸发，警报由音效+可选手柄震动承载；HUD 只负责簇内墨裂+边缘晕染，屏幕大范围墨飞散归视觉效果系统。

**9. 斩杀静默同步（HUD 屏息）。** 斩杀瞬间全局静默时 HUD **同步屏息**（停脉冲、静置/淡隐，与世界一同凝止）；**订阅 `KILL_FREEZE_ENTER`（进入 KillStill）与 `KILL_FREEZE_EXIT`（返回 Active）——combat 发布的帧对齐冻结/解冻锚点事件（见 ADR-001 D2）**，此为真正的「冻结」信号，**取代此前臆测、并不存在的 `ENEMY_KILLED`**；解冻事件填补了此前 KillStill→Active 无触发源的缺口。**断裂 vs 斩杀撞车**：斩杀静默优先且神圣，断裂音效折入静默之下，HUD 簇内墨裂仍无声播放。玩家自身死亡走独立的 `PLAYER_DIED`→Death 路径，其冻结优先级凌驾 KillStill（DeathHold 100 > KillStill 50，见 ADR-001 D3）。

**10. 数据驱动、调试与无障碍。** 阈值（黄 30/红 10）、`show_durability_numbers`、`infinite_durability` 均属武器系统数据驱动配置，HUD **只读消费、绝不硬编码**。`show_durability_numbers`（默认 false）为 true 时渲染精确整数（BitmapText，避免重栅格化）——调试/无障碍模式。`reduce_hud_motion`（无障碍必需）：移除运动、绝不移除信息（危急脉冲→静态重/裂笔态）；危急脉冲 ≤~1.5Hz、低幅（避光敏）。

**11. HUD 只呈现，不拥有。** 不接受输入、不持 gameplay 逻辑、不跑判定（含拾取重叠检测）。它是状态的**消费者、无一物的作者**：订阅事件→变更预建 GameObject 的帧/色/透明度→呈现。不发布 gameplay 事件。

### States and Transitions

**一个生命周期 FSM 统辖三个正交元素 FSM**（耐久分级与提示显示互不相干）。

**A. HUD 生命周期 FSM**

| 状态 | 含义 | 进入 | 转出 |
|------|------|------|------|
| Boot | 实例化、水合初值、订阅总线 | 场景加载 | Active |
| Active | 正常运行，三元素 FSM 存活 | Boot 完成 | KillStill / Death |
| KillStill | 斩杀静默期簇静置/淡隐 | `KILL_FREEZE_ENTER`（见 ADR-001 D2） | Active（`KILL_FREEZE_EXIT`） |
| Death | HUD 让位：停脉冲、淡隐/冻结 | `PLAYER_DIED`（唯一发布者=战斗系统，见 ADR-002） | Teardown |
| Teardown | **注销全部监听**、销毁 | 场景卸载/重启 | — |

**B. 耐久簇 FSM**

| 从 | 事件 | 到 | 说明 |
|----|------|-----|------|
| Boot | 水合 / 首个 `DURABILITY_CHANGED` | Healthy/Worn/Critical | 映射 severity 所落分级 |
| 任一持械态 | `DURABILITY_CHANGED` | 重映射分级 | **允许跳级**（双刀 60 可一击 Healthy→Critical） |
| 任一持械态 | `WEAPON_BROKEN` | JustBroken→空手 | 即使 Warn/Critical 从未显示也须能触发 |
| JustBroken | 墨裂动画结束 | 空手 | 自动 |
| 空手 | `WEAPON_PICKED_UP` | 新武器分级 | 需新武器 current+max |
| 任一持械态 | `WEAPON_PICKED_UP`（换） | 新武器分级 | 图标+笔量重置 |

**关键规则：** 每个 `DURABILITY_CHANGED` 是**分级重映射**（允许跳级）非「下降一级」；`WEAPON_BROKEN` 须无视先前显示态触发墨裂。调试 `infinite_durability` 开 → 钉在 Healthy 不推进。

**C. 拾取提示 FSM**：`Idle` —(拾取系统设定活动目标)→ `Shown(target)` —(目标清除/拾取/消失)→ `Idle`；`Shown` —(设备变更/改键)→ `Shown`（重渲染字形）。

### Interactions with Other Systems

标记：**[已锁]** 上游已定义 · **[ADR 落地]** 本设计所需契约已由架构 ADR 裁决并落地（2026-07-21，见对应 ADR 编号）。

| 系统 | 接口 / 数据流 | 性质 |
|------|-------------|------|
| **武器系统** | [ADR-004 D18] `DURABILITY_CHANGED{weaponId,current,max,percent,severity,source}`——`severity` 枚举由武器系统裁定、同帧翻转；`WEAPON_PICKED_UP{weaponId,current,max,severity,icon}`（补耐久+severity，使残破武器即时显红）；[已锁] `WEAPON_BROKEN{weaponId,position}`；`getCurrentDurability()→DurabilityView{current,max,percent,severity}` 快照供 Boot 水合；`getCurrentWeapon()` 权威访问器 + `WeaponData.icon`（`weaponId→图标`，含空手图标） | 硬依赖 |
| **输入系统** | [ADR-006 D31] `getActiveDevice()` + `INPUT_DEVICE_CHANGED` + `getBinding('Pickup', device)`（数据驱动绑定，`assets/data/input-bindings.json`）；运行时改键延后、MVP 不支持 | 硬依赖（字形） |
| **拾取/交互归属方** | [ADR-002 D10] `PICKUP_TARGET_CHANGED{weaponId\|null,worldPos,weaponName}`——**归属 = 碰撞检测系统（collision-detection，已跑 overlap+onPickup、就近目标与拾取键同源）**；HUD 只渲染，不跑物理 | 硬依赖 |
| **玩家控制/战斗** | [ADR-002] `PLAYER_DIED`——**唯一权威发布者=战斗系统（生死结算层）**，已从玩家控制冻结事件清单移除，HUD 只订阅其一、无重复处理 | 软依赖 |
| **战斗系统** | [ADR-001 D2] `KILL_FREEZE_ENTER`/`KILL_FREEZE_EXIT` 屏息锚点事件（combat 发布）供 KillStill 进入/退出 | 软依赖 |
| **相机系统** | [已锁·双向] 世界/UI 相机分离；HUD 由独立 UI 相机（`scene.cameras.add`）渲染、固定屏幕、**相机震动不作用于 HUD**（「HUD 层不震动」）；渲染插值读 `renderAlpha`（ADR-001 D1，允许 ms 边界）。**注：拾取提示为世界空间元素、由世界相机渲染，「层不震动」仅适用于屏幕空间簇（耐久簇/断裂晕染）** | 硬依赖 |
| **场景管理** | [已锁] 加载→Boot+订阅；`shutdown()`→**注销全部监听**（防 Phaser 重启重复订阅）；`suspend()`/`resume()`（对话）与暂停期 HUD 可见/动画行为须显式指定 | 硬依赖 |
| **视觉效果** | 对等方：`PLAYER_DIED`（HUD 自淡隐 / VFX 主死亡演出）、`WEAPON_BROKEN`（HUD 簇内墨裂 / VFX 屏幕墨飞散）；约定死亡淡出时长常量与 z 序（HUD 在世界之上、最终死亡黑幕之下） | 软依赖 |

**发布事件：** 无。HUD 是纯消费叶子，不发布 gameplay 事件。

**双向一致性：**
- 相机系统 GDD 已列「HUD 使用独立 UI 相机、HUD 层不震动」✓ 双向一致（拾取提示世界空间例外见上表注）
- 武器系统 `severity` 字段、`WEAPON_PICKED_UP` 补耐久、`getCurrentDurability()`、`WeaponData.icon` 已由 **ADR-004 D18** 落地并驱动武器系统 GDD 传播（Migration Plan step 1/7）✓
- 玩家控制 GDD 已列「HUD 监听 PLAYER_DIED（软依赖）」✓；唯一发布者=战斗系统（ADR-002），玩家控制侧发布已移除
- 输入系统 `getActiveDevice()`/`getBinding()`/`INPUT_DEVICE_CHANGED`（ADR-006 D31）、战斗系统 `KILL_FREEZE_*`（ADR-001）、拾取目标归属 `PICKUP_TARGET_CHANGED`（ADR-002 D10）已落地，须在相应 GDD 补列 HUD 为下游依赖

## Formulas

> **本节纪律：** HUD 是纯呈现消费系统，不计算任何 gameplay 数值。它**引用**上游数学、只**拥有**两条呈现映射公式（F1 填充面积、F2 危急脉冲）。透明度分级下限与起始瞬变属**旋钮**（见 Tuning Knobs），非公式。以下所有呈现数字（0.12、0.15/0.55/0.90、1.2Hz、0.18 等）均为**示例占位**，真值由视觉调参决定并归 Tuning Knobs；唯一的 gameplay 数字（30/10 阈值、durabilityMax）为**引用**，HUD 从不设定。

### 引用（上游拥有，HUD 不得重定义）

| # | 事实 | 拥有者 | HUD 用途 |
|---|------|--------|---------|
| R1 | `durability_percent = durability_current / durabilityMax × 100`，范围 0–100 | 武器系统 **公式 3**（现由 ADR-004 `DurabilityView.percent` 载于 `DURABILITY_CHANGED` 载荷，display-only） | 优先消费载荷所带 `percent`（DRY，避免公式若改非线性时本地重算静默分叉，见评审 R7c）；`max≤0` 等退化时以事件 current+max 本地重算为除零守卫兜底，喂入 F1；定义不分叉 |
| R2 | 分级：`durability_warn_yellow=30 / durability_warn_red=10` → 预计算 `severity` 枚举 {healthy, worn, critical}，整数边界 `current×100 ≤ 阈值×max`（恰 30%→worn、恰 10%→critical，见 **ADR-004 D18**） | 武器系统（旋钮 → 事件字段） | 原样消费，键控全部**定性**通道（墨形/脉冲开关/色相/透明度下限）。**HUD 从不分类** |

**架构原则（定性 vs 连续分工）：** `severity` 枚举拥有**定性 regime**——HUD 据此键控离散通道（墨形、脉冲开关、色相、透明度下限），三通道「三处齐声」因共享同一枚举而**结构性保证同帧翻转**，无需任何跨通道时序逻辑；`durability_percent` 仅驱动 **regime 内连续**渲染（F1 笔触长度）。此分工既满足核心规则 5「不自行分桶」，又满足核心规则 4「递减 / 面积」的连续性。F1/F2/透明度仅在**持械分级态**生效；`JustBroken`/空手为独立 FSM 态、自有静态渲染，不在本节公式域内（P=0 触发 `WEAPON_BROKEN` 转空笔，笔触**不**渲染于面积下限）。

### F1 — 填充面积重映射（带可读性下限；HUD 拥有）

`fill_fraction = area_floor + (1 − area_floor) × (durability_percent / 100)`

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| durability_percent | P | float | 0–100 | **引用** R1（武器系统公式 3），由事件 current+max 本地重算 |
| area_floor | φ_min | float | 0.05–0.20（旋钮） | 最小笔触长度，使近空笔触仍可辨 |
| fill_fraction | φ | float | φ_min–1.0 | 渲染笔触长度（占满笔比例） |

**输出范围：** 钳制 `[φ_min, 1.0]`。不超满，不低于可读下限（归零由 `WEAPON_BROKEN`→空笔处理，非本公式取值）。域为 P∈(0,100]。

**设计理由：** 采用**带下限的线性**而非裸线性——裸线性在深危急（如 2%）时笔触细不可见，恰在最要命时消失。下限以量化精度（本作明确拒绝「你读不到数字，你也不需要数字」）换取外周可读性，而精读本是非目标，故下限零成本。

**示例（φ_min=0.12 占位）：**
- 长刀 50/100 → P=50 → φ = 0.12 + 0.88×0.50 = **0.56**（56% 长度）。配 α_h=0.15，此收缩不可见——正是留白意图。
- 双刀 6/60 → P=10.0 → φ = 0.12 + 0.88×0.10 = **0.208**（≈21% 长度）。裸 10% 是一丝，下限提到可辨的 21%。

### F2 — 危急脉冲（正弦显著度调制，≤1.5Hz；HUD 拥有）

`pulse_multiplier(t) = 1 + a × sin(2π · f · t)`　（仅当 severity = critical 时施加）

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| pulse_amplitude | a | float | 0.08–0.20（旋钮） | 显著度调制深度（分数） |
| pulse_freq | f | float | 0.8–1.5 Hz（旋钮，**硬上限 1.5**） | 振荡频率（恒定，不随耐久变化） |
| time | t | float | ≥0 s | 进入危急后经过时间 |
| pulse_multiplier | m | float | (1−a)…(1+a) | 危急静息显著度的乘子（施于透明度 / 微缩放） |

**输出范围：** 钳制 `[1−a, 1+a]`，乘于 α_c（最终透明度钳 ≤1）。**此振荡是整个 HUD 唯一的持续运动**——即「会动=我要死了」的字面编码。

**光敏安全：** f ≤ 1.5Hz 为 WCAG 2.3.1 通用闪烁阈（3Hz）之半；平滑正弦（非阶跃）+ 低幅（≤0.20 明度调制）远离风险。`reduce_hud_motion` 完全移除（见下）。恒定率（不随 %→0 加速）使 HUD 只需 `severity` 枚举，与「上游预计算、HUD 消费」决策一致。

**示例：** f=1.2Hz, a=0.18 → m∈[0.82,1.18]，施于 α_c=0.90 → 明度在 0.74↔1.0（钳制）间约 1.2 次/秒地呼吸——缓慢、不祥的一息。双刀 6/60（P=10.0，红边界）：武器系统判定 severity=critical（≤10% 的裁定属**它**，非 HUD），故脉冲激活；F1 给 φ=0.21；墨形=裂。

### 透明度与起始瞬变 — 属旋钮，非公式

透明度按 `severity` 取**分级静息下限**（α_h/α_w/α_c，健康近留白 >0、损耗中、危急为粗上限），阈值跨越时以通用缓动 tween 在 τ 内过渡——tween 是标准 UI 插值，下限值与 τ 归 Tuning Knobs。起始瞬变（onset τ、缓动、可选 overshoot）同为旋钮。故本节不将其列为独立公式。

### 减弱运动降级（移除运动，绝不移除信息）

HUD 唯一持续运动为 F2 与起始瞬变。`reduce_hud_motion` 开时：F2 脉冲 → **静态峰值保持**（危急透明度设为脉冲峰值 α_c×(1+a) 钳 ≤1，恒定，非均值）；起始瞬变 → **即时硬切**。危急态仍由**明度峰值 + 静态裂墨形 + 绯色**三通道无歧义表达（全静态，全过灰度/色盲测试）。信息完整，仅运动移除。

### 跨系统引用与传播依赖

- F1/F2 均**内部使用**（仅本 GDD），按注册表规则不登记 `entities.yaml`。
- **传播已落地（ADR-004 D18）：** 本节全部建立在 `severity` 枚举之上；武器系统 GDD 的公式 3 与 `DURABILITY_CHANGED` 契约已由 ADR-004 补 `severity`（及 `percent`、`weaponId`、`source`）字段、删除内联「≤30% 变黄 / ≤10% 变红」的 HUD 侧分桶，severity 预计算契约已落地，本节公式可实现。**帧单位（ADR-001 D1）：** HUD 属渲染插值层，F2 脉冲的时间 `t`、onset τ、淡入淡出等表现时长以 ms 表达属**允许的 ms 边界**（D1 boundary a）；`t` 须累计场景 delta / 与 `renderAlpha` 一致，绝不用墙钟。

## Edge Cases

**边界值**
- **If HUD 本地重算的 percent 与收到的 severity 在边界不一致**（如 percent=30.0 但 severity=critical）：定性通道（墨形/脉冲/色相/透明度下限）**一律服从 severity**，percent 仅用于 F1 长度。理由：单一真源（核心规则 5）；HUD 依自算 percent 分定性态即是 bug。
- **If percent 恰为 30 或 10**：包含/排除比较由上游 severity 预计算裁定并跨三通道一致——**ADR-004 D18 已钉死：整数比较 `current×100 ≤ 阈值×max`，恰 30%→worn、恰 10%→critical（含于下档）**，非 HUD 决定。耐久单调不增、跨越单向，无需迟滞。〔上游·已落地〕
- **If max ≤ 0（R1 除零）**：跳过 percent 计算，保持上次良好笔长，输出开发警告，绝不将 NaN 赋予 alpha/scale/width。理由：NaN 静默毒化 Phaser GameObject；武器系统亦应保证 max≥1。〔上游〕
- **If current > max（percent>100）**：F1 上钳至 1.0，按收到 severity 渲染，警告。
- **If current<0 或 NaN/非数值**：钳至 φ_min（或跳过、保持上次良好），警告，绝不传播 NaN。
- **If DURABILITY_CHANGED 报 current=0 但 WEAPON_BROKEN 尚未处理**：以 F1 φ_min + 危急视觉渲染，**不**塌缩为空笔。理由：空笔仅由 WEAPON_BROKEN 拥有，避免「空笔又弹回」闪烁。

**事件时序与缺失**
- **If DURABILITY_CHANGED 缺 severity（旧契约防御）**：契约已由 **ADR-004 D18** 落地 `severity` 字段，正常路径不再缺失；仍保留防御——若收到无 severity 的载荷视为**契约违规**，大声告警并按 30/10 本地推导为临时降级（违反规则 5、破坏三通道同帧一致，仅作兜底非设计）。〔上游·已落地〕
- **If WEAPON_PICKED_UP 带 {weaponId,current,max} 但无 severity**：已由 **ADR-004 D18** 落地 `WEAPON_PICKED_UP{weaponId,current,max,severity,icon}`，拾取事件携 severity，残破武器（5%）拾起即显红；若旧载荷缺 severity 则大声告警并保持中性非健康态至首个 `DURABILITY_CHANGED`。〔上游·已落地〕
- **If WEAPON_PICKED_UP 完全无 current/max（旧契约防御）**：渲染新图标，但**绝不**默认笔触为 healthy/淡——把残破武器显示为「满」正是会害死玩家的谎言；改拉 `getCurrentDurability()` 快照（ADR-004 含 severity），或保持中性非健康态至首个 DURABILITY_CHANGED。〔上游·已落地〕
- **If Boot 快照 getCurrentDurability() 仅返回 current/max**：快照已由 **ADR-004** 定为返回 `DurabilityView{current,max,percent,severity}`，含 severity；**每条设定 regime 的路径都带 severity**，初始 regime 无须 HUD 分类。〔上游·已落地〕
- **If DURABILITY_CHANGED 在 Boot 读快照与订阅之间触发**：**先订阅、后读快照**；两者写同一派生态，last-write-wins 安全，竞态闭合。
- **If DURABILITY_CHANGED(current=0) 与 WEAPON_BROKEN 同帧**：每帧从 update() 渲染一次（非每事件），WEAPON_BROKEN 最后结算 → 直达空笔，无可见危急残丝。
- **If 单事件跳过非相邻分级（双刀 Healthy→Critical/→断裂）**：绝对重映射到**最终** regime，onset τ-tween 仅为最终 regime 播一次；F2 进入危急即从 t=0 起，即使 worn 从未显示。
- **If WEAPON_BROKEN 在 Healthy 时触发**：无视先前显示态，JustBroken→空笔照常。
- **If 场景重启后到达陈旧/重复 DURABILITY_CHANGED（监听泄漏）**：shutdown() 须按存储 handler 引用 off() 每个监听（禁匿名闭包）。**ADR-004 已把 `weaponId` 纳入 `DURABILITY_CHANGED` 载荷**，可据 weaponId 过滤陈旧事件（纵深）；仍严依赖干净拆卸 + 单武器不变式。〔上游·已落地〕

**同时性与优先级**
- **If 同一击同时触发斩杀与 WEAPON_BROKEN**：KillStill 优先，**抑制/推迟边缘晕染**至屏息结束；簇内墨裂于静止中无声播放，之后结算空笔。（已并入规则 9 视觉侧）
- **If PLAYER_DIED 在危急脉冲中到达**：Death 立即凌驾，F2 于当前相位**停止**（不补完正弦、不 snap 峰/谷），冻结/淡出。优先级 **Death > KillStill > 簇动画**。
- **If KillStill 中到达第二个斩杀（清场多杀）**：刷新/延长静默计时，**不**嵌套叠加静止。
- **If 斩杀在空手/健康时触发（无脉冲可停）**：仍触发簇当前所显之物的屏息冻结——屏息是斩杀节拍的普适反应。
- **If 多个 Pickable 与玩家重叠**：HUD 仅渲染 PICKUP_TARGET_CHANGED 的唯一目标，从不跑重叠/优先级。发布者归属与优先级规则待定。〔上游·阻塞〕
- **If PICKUP_TARGET_CHANGED 目标快速跳变（等距抖动）**：120–180ms 淡入仅用于 Idle→Shown；Shown→Shown 换目标为即时重定位（不重淡），防频闪；建议上游对目标选择加迟滞。

**生命周期**
- **If shutdown() 在 onset-tween/脉冲/晕染中触发**：先杀所有 tween 与 time event 并移除回调，**再**销毁 GameObject，然后 off() 全部监听。理由：tween onComplete 在 destroy() 后触发会对死对象抛错（经典 Phaser 拆卸崩溃）。
- **If suspend()/resume() 在 onset-tween 或脉冲中触发**：冻结场景所属 tween/time，就地恢复（不重启不跳变）。**F2 的 t 须累计场景 delta 而非墙钟**（HUD 渲染插值为允许 ms 的边界，见 ADR-001 D1），否则长暂停后 sin() 跳至远相位、恢复即弹跳。
- **If 暂停菜单浮于仍可见的 HUD 之上**：冻结脉冲/onset 至静态帧，暂停期丢弃/排队 gameplay 事件。（本决策已定：暂停期 HUD 冻结静态）
- **If Teardown 发生于 KillStill 期间**：放弃 KillStill（不恢复 Active），**取消**待触发的静默结束计时，再销毁。
- **If DURABILITY_CHANGED/WEAPON_PICKED_UP 在 PLAYER_DIED 后到达**：忽略——Death 不处理簇更新；死后排队事件不得复活笔触。Death 转换须幂等。

**无障碍与配置**
- **If reduce_hud_motion 在危急脉冲中开启**：危急 alpha snap 至**静态峰值** α_c×(1+a)（钳≤1），非运行相位值、非均值。理由：冻在谷值会在最致命时刻欠预警。
- **If pulse_freq 配置 >1.5Hz**：硬钳至 1.5Hz 并警告——WCAG 光敏**安全**上限，代码强制，非口味旋钮。
- **If area_floor 配置 ≥1.0 或 ≤0**：钳至安全 [0.05,0.20]。
- **If show_durability_numbers 运行时切 true**：显示 floor(percent)（非 round——9.6→「10」与红笔矛盾）经 BitmapText；数字（真值）有意与 F1 floored 笔长（可读性）分歧，勿「修正」。
- **If severity 存在但值无法识别（拼写/null）**：**向最危急视觉失效**（critical），绝不向 healthy/淡。理由：欠预警=死亡，失效方向非对称。
- **If 本地化武器名超提示最大宽**：限定像素宽省略（…），绝不无界换行或溢入战斗视野。
- **If 'Pickup' 字形或武器图标资源缺失**：回退绑定文本（`[Pickup]`）/ 通用武器剪影，绝不渲染缺失纹理框或崩溃。
- **If infinite_durability 为真但 WEAPON_BROKEN 仍触发**：断裂优先→空笔；调试标志不得吞掉真实断裂事件。

## Dependencies

**上游依赖（本系统依赖的系统）：**

| 系统 | 依赖接口 | 数据类型 | 性质 |
|------|---------|---------|------|
| **武器系统** | `DURABILITY_CHANGED{weaponId,current,max,percent,severity,source}`、`WEAPON_PICKED_UP{weaponId,current,max,severity,icon}`、`WEAPON_BROKEN{weaponId,position}`；`getCurrentDurability()→DurabilityView{current,max,percent,severity}` 快照；`getCurrentWeapon()` + `WeaponData.icon`（`weaponId→图标`，含空手图标）（见 ADR-004 D18） | 事件 + 查询 | **硬依赖** — 耐久可视化是核心卖点 |
| **相机系统** | 世界 / UI 相机分离架构约束：HUD 由独立 UI 相机（`scene.cameras.add`）渲染、固定屏幕、**层不震动**；渲染插值读 `renderAlpha`（ADR-001 D1） | 架构约束 | **硬依赖** — 屏幕固定呈现的前提 |
| **场景管理系统** | 生命周期：加载→Boot+订阅；`shutdown()`→拆卸+注销；`suspend()`/`resume()`；暂停期冻结 | 生命周期回调 | **硬依赖** — HUD 生命周期绑定场景会话 |
| **输入系统** | `getActiveDevice()` + `INPUT_DEVICE_CHANGED` + `getBinding('Pickup', device)` 数据驱动绑定查询（见 ADR-006 D31；运行时改键延后） | 查询 + 事件 | **硬依赖** — 拾取提示字形 |
| **拾取/交互归属方** | `PICKUP_TARGET_CHANGED{weaponId\|null,worldPos,weaponName}`——归属=**碰撞检测系统**（见 ADR-002 D10） | 事件 | **硬依赖** — 提示渲染依赖唯一目标裁定 |
| **战斗系统** | `KILL_FREEZE_ENTER`/`KILL_FREEZE_EXIT` 屏息锚点事件（见 ADR-001 D2）供 KillStill 进入/退出 | 事件 | 软依赖 — 屏息是增强 |
| **玩家控制 / 战斗系统** | `PLAYER_DIED`（**唯一权威发布者=战斗系统**，见 ADR-002） | 事件 | 软依赖 — 死亡让位是增强 |
| **视觉效果系统**（垂直切片） | 共享事件对等：死亡淡出时长常量、`WEAPON_BROKEN` 分工、z 序 | 对等协调 | 软依赖 |

**下游依赖（依赖本系统的系统）：** 无。HUD 是呈现叶子，**不发布任何 gameplay 事件**，不被任何系统依赖。

**接口稳定性承诺：**
- HUD **只消费不拥有**接口。它承诺始终为纯消费者：不持 gameplay 逻辑、不接受输入、不发布 gameplay 事件、不跑判定（含拾取重叠）。
- HUD 不对外暴露供他系统依赖的接口，故无签名冻结义务；其"稳定性"体现为**不越界**。

**✅ 跨系统契约（已由架构 ADR 落地，2026-07-21；须随对应 ADR 的 Migration Plan 传播至上游 GDD）：**
1. **武器系统**〔ADR-004 D18〕：`DURABILITY_CHANGED` 含 `severity`（及 `weaponId/percent/source`）；`WEAPON_PICKED_UP{weaponId,current,max,severity,icon}`；`getCurrentDurability()→DurabilityView`（含 severity）；`getCurrentWeapon()` + `WeaponData.icon`。**每条设定 regime 的路径都携带 severity**（核心规则 5）。武器 GDD 须删内联「≤30% 变黄」分桶（ADR-004 Migration step 1/7）。
2. **输入系统**〔ADR-006 D31〕：`getActiveDevice()` + `INPUT_DEVICE_CHANGED` + 数据驱动 `getBinding('Pickup', device)`；运行时改键延后。
3. **拾取归属方**〔ADR-002 D10〕：`PICKUP_TARGET_CHANGED` 由**碰撞检测系统**拥有并发布（与拾取键同源、就近目标）。
4. **PLAYER_DIED**〔ADR-002〕：唯一权威发布者=**战斗系统**（生死结算层），玩家控制侧发布已移除。
5. **战斗系统**〔ADR-001 D2〕：KillStill 订阅 `KILL_FREEZE_ENTER`/`KILL_FREEZE_EXIT`（取代臆测的 `ENEMY_KILLED`），并补列 HUD 为消费者。
6. **`DURABILITY_CHANGED` 增 `weaponId`**〔ADR-004〕：场景重启后陈旧事件防护，已纳入载荷。

**双向一致性检查：**
- 相机系统 GDD 已列「HUD 独立 UI 相机、层不震动」✓ 双向一致（拾取提示为世界空间元素、由世界相机渲染，「层不震动」仅适用屏幕空间簇）
- 武器系统 `severity`/补耐久/`getCurrentDurability()`/`WeaponData.icon` 已由 **ADR-004 D18** 落地并驱动武器 GDD 传播 ✓
- 玩家控制 GDD 已列「HUD 监听 PLAYER_DIED（软依赖）」✓；唯一发布者=战斗系统（ADR-002）
- 输入 / 战斗 / 拾取归属：契约已由 ADR-006/ADR-001/ADR-002 落地，须在对应 GDD 补列 HUD 为下游依赖
- **系统索引**依赖图仅列「HUD ← 武器系统、玩家控制系统」，本设计据实扩展了 Foundation 依赖（相机 / 场景管理 / 输入）与软依赖（战斗 / 视觉效果）——索引条目应据此更新（producer 待办）

## Tuning Knobs

> 全部数据驱动（外部配置），不硬编码。以下为 **HUD 拥有**的呈现旋钮；gameplay 阈值与调试旗标由武器系统拥有，此处仅**引用**。

**HUD 拥有 — 数值旋钮**

| 参数 | 默认 | 安全范围 | 单位 | 影响 | 过高后果 | 过低后果 |
|------|------|---------|------|------|---------|---------|
| **opacity_floor_healthy** (α_h) | 0.15 | 0.10–0.18 | alpha | 健康静息透明度 | 争夺注意、破坏留白 | 笔触消失，失去常驻锚点 |
| **opacity_floor_worn** (α_w) | 0.55 | 0.45–0.65 | alpha | 损耗静息透明度 | worn 太抢眼 | worn 与 healthy 难分 |
| **opacity_floor_critical** (α_c) | 0.90 | 0.85–0.95 | alpha | 危急静息透明度 | 常驻刺眼 | 危急预警不足 |
| **area_floor** (φ_min) | 0.12 | 0.05–0.20 | 比例 | F1 最小笔长 | 压缩动态范围，满/低难分 | 近空笔触细不可见 |
| **onset_duration** (τ) | 0.18 | 0.08–0.30 | 秒 | 阈值跨越过渡时长 | 拖沓、误读为持续运动 | 硬切突兀 |
| **onset_overshoot** | 1.10 | 1.00–1.15 | 倍 | 跨越瞬间的注意"挑" | 过冲夸张 | 跨越不够醒目 |
| **pulse_freq** (f) | 1.2 | 0.8–1.5（**硬上限 1.5**） | Hz | 危急脉冲频率 | **>1.5 光敏危险（代码硬钳）** | 太慢，感知不到"心跳" |
| **pulse_amplitude** (a) | 0.18 | 0.08–0.20 | 比例 | 危急脉冲幅度 | 刺眼/光敏 | 脉冲不可见，失去"会动=要死" |
| **prompt_fadein_ms** | 150 | 120–180 | ms | 拾取提示淡入 | 迟钝 | 硬弹出被误读为战斗危急 |
| **prompt_fadeout_ms** | 200 | 150–250 | ms | 拾取提示淡出 | 拖影滞留 | 骤消突兀 |
| **prompt_max_width_px** | 240 | 160–360 | px | 提示最大宽（超则省略…） | 长名遮挡战斗视野 | 常见名被截断 |
| **break_vignette_decay_ms** | 280 | 200–350 | ms | 断裂边缘晕染衰减 | 遮挡过久 | 断裂警报感不足 |
| **ui_text_scale** | 1.0 | 0.8–2.0 | 倍 | 提示文字缩放（无障碍） | 溢出/遮挡战斗 | CJK 低于最小可读 |

**HUD 拥有 — 布尔 / 配置表**
- **reduce_hud_motion**（默认 false）：移除运动、改静态峰值保持（见公式减弱运动降级）。
- **ink_form_map** = {healthy: 实笔, worn: 飞白, critical: 裂, empty: 空笔} — 资源表，非数值。
- **hue_map** = {healthy: 近墨中性, worn: 赭, critical: 绯} — 色表，**明确非承重**（去色后仍可辨）。

**引用（他系统拥有，不复制）**
- **durability_warn_yellow=30 / durability_warn_red=10** — 武器系统拥有；HUD 消费 `severity` 枚举，**不复制阈值**。
- **show_durability_numbers（false）/ infinite_durability（false）** — 武器系统调试旗标；HUD 遵从渲染。
- **斩杀静默时长 / breath-hold** — 由战斗/音频拥有；HUD KillStill 时长**引用**之，不自定（防三通道漂移）。
- **death_fade_duration** — 与视觉效果系统共享常量。

**参数交互**
- α_h < α_w < α_c 必须严格递增（分级显著度阶梯）；**α_h 必须 >0**（常驻锚点）。
- **pulse_freq 硬上限 1.5Hz 是光敏安全线，非口味**——代码强制钳制，配置不可突破。
- area_floor 与 α_h 联动：健康态低 α 掩盖面积收缩（不花显著度）；调留白时成对考虑。
- reduce_hud_motion 开时，危急亮度仍由 α_c×(1+a) 决定，故 pulse_amplitude 在无运动模式下依然有效。
- HUD **无独立耐久阈值旋钮**——severity 映射时点由武器系统裁定，防三通道漂移。

**高风险提示：** pulse_freq / pulse_amplitude / α_c 共同决定"危急是否被外周捕获、又不违留白/不触发光敏"——首次**无障碍玩测**重点，须与武器系统刀身裂纹、音频刀鸣退化整体校准**三处齐声**。

## Visual/Audio Requirements

> **本节纪律：** HUD 的整个视觉命题是「**笔墨即 HUD**」——同一支笔、同一砚墨落下的又一笔。第一约束是**与武器系统已锁定的墨语读作同一只手**：耐久在刀身（崩口/裂）、在刀鸣（清越→沙哑）、在 HUD 笔触上**三处齐声**。所有色值为**艺术圣经前的临时值**（见 V9）；渲染数字引用 Tuning Knobs。着色器/遮罩/字形栅格化实现委派 technical-artist 与 ui-programmer。

**V0. 墨语基线与黑红值** — HUD 不绘「纸」/留白资源（留白＝背景＋低 α 缺席），只落墨，复用武器系统共享笔刷/墨点图集。临时色值（艺术圣经裁定；红须与武器朱砂**逐值相等**）：焦墨 `#1B1712`（healthy 笔身/图标/提示，α_h=0.15）· 赭 `#9E6B3C`（worn 薄罩，α_w=0.55）· 朱砂-绯 `#A6231A`（critical 裂缝红渗＋断裂晕染，α_c=0.90）。**色相不承重**：承载信息的是 α 阶梯（α_h<α_w<α_c）＋墨形（实→飞白→裂→空）＋面积（F1）＋运动（仅 critical）；红是被「放置」的一笔（沿裂独立朱砂渗），非全局 tint，过灰度+三型色盲仍可辨。**红配给**：只 critical（常驻低渗）＋断裂晕染（一次性）；worn/拾取/图标/空笔无红。

**V1. 耐久笔触逐态规格（核心）** — 一道**钤印笔触**：起笔重压左下屏角并略溢出边缘，收笔轻朝画面中心；F1 长度作用于收笔端（耐久降＝收笔向屏角回缩）。零逐帧（帧/色层/α/水平显影遮罩切换）。
- **healthy 实笔**：饱满湿实中锋，收笔**自然渐隐**（非硬切——硬切读作血条端头），焦墨 @α_h，**静止**。
- **worn 飞白**：收笔端先枯成**飞白**（干笔白丝）并向起笔蔓延，赭薄罩，@α_w。
- **critical 裂**：笔身**开裂**（复用刀身同一崩口母题），沿裂缝**朱砂红渗**，@α_c，**单一慢脉冲**（V2）。
- **empty 空笔**：见 V3。
- 健康既可辨又留白＝「为余光设计」：静止+低α+细+屏角外周低于注意阈（余光主动忽略→留白），但是利落实心笔形，蓄意瞥即可读。

**V2. 危急脉冲——墨的呼吸（非闪烁）** — 实现 F2（f=1.2Hz·上限1.5，a=0.18）：裂缝红渗**约1.2次/秒向外洇开又收回**（浓淡胀缩，非明灭），平滑正弦永不归零，锚在实体形上（调 α/微缩放），明度 0.74↔1.0 呼吸。无色相翻转/无出现消失/无硬边/亚1.5Hz＝一息非频闪，光敏安全。`reduce_hud_motion` 冻结于静态峰值。

**V3. 空笔字符** — 空心留白环/空心笔形（写意「空笔求墨」），负形非填充；静态无动画无色；与 healthy 淡笔的区别是**空心 vs 实心**（类别性墨形差异，非「更淡」），消歧；同屏角槽位；首次可选一次性教学；不承红。

**V4. 断裂边缘晕染（peripheral 非中央闪光）** — 黑/红墨自**屏幕四边向内**迸发、**中央留空**（免遮挡逼近之敌）；沿用刀刃「化墨飞散」墨语但改屏幕空间外周：焦墨压暗四边＋数点不规则朱砂飞溅自屏角洇入（复用墨点图集，非圆粒子），主体**黑墨**、红仅少数点缀（呼应武器断裂「唯一一道红墨竖落」，非红屏）；按 break_vignette_decay_ms=280 衰减；斩杀同击时推迟至静默结束（簇内裂→空笔仍无声播放）；世界之上、死亡黑幕之下；预制边缘帧＋~6–12 墨点。

**V5. 武器图标（最简墨记）** — **一笔写意**（非工笔），每图标一道笔势，中性焦墨静态小，**色相不承重、只以形载身份**；须呼应自身刀光笔势：长刀=宽扫弧、短刀=短促锐顿、双刀=双叠第二笔略淡、长枪=直线尖锋刺、重刀=最重浓压楔、隐藏武器=各一小笔/墨点簇、空手=开掌记或复用空笔环；缺失退通用剪影。

**V6. 拾取提示（世界空间·刷入非 toast）** — **无圆角矩形/面板/投影盒**；文字坐于淡墨晕上、边缘洇入留白；武器名＝CJK 书法 BitmapText 中性焦墨（ui_text_scale），输入字形＝设备正确字形列于名侧；浮于目标武器上方随之移动；淡墨低 α 显著度低于战斗刀光/红；淡入120–180ms 刷入非硬弹、淡出200ms；恰一个、镜像 PICKUP_TARGET、Shown→Shown 即时重定位不重淡；prompt_max_width_px=240 限宽省略不换行。

**V7. 斩杀屏息（KillStill 视觉）** — 斩杀骤静时 HUD 同步屏息：笔触冻结当前帧、critical 洇/脉冲停住（静置不频闪）、全簇静置/淡隐与世界凝止同拍（「提笔的静止」＝寂静的视觉）；边缘晕染抑制；Death 凌驾一切（脉冲于当前相位停、全簇冻结/淡出、让位死亡黑幕）。

**V8. 音频（刻意近零）** — HUD **不创作任何耐久音频**；耐久听觉声部＝刀鸣退化（武器系统）；加 HUD「叮」＝视频游戏家具且搅浑刀鸣，**明确拒绝**。断裂 SFX＋音乐 duck 归武器/音频（HUD 晕染无声）；斩杀静默归战斗/音频（HUD 只同步屏息不发声）；拾取提示**无声**（是标签非事件）。**净结论：HUD 消费寂静，从不发声。**

**V9. 适用水墨原则 + 待艺术圣经裁定** — 已应用（临时继承武器系统）：笔触即 HUD · 红墨即血（配给）· 留白即消失 · **飞白即速度→飞白即损耗**（HUD 专属新义：干笔＝墨少）· 浓淡即分级对比。**艺术圣经须裁定**：①三色值＋HUD 红须与武器红逐值相等 ②飞白双重语义（速度 vs 损耗）确认不混淆 ③钤印屏角溢出约定（哪角/溢出多少）作全项目 diegetic-UI 母题 ④一笔图标语言及每武器图标↔刀光呼应 ⑤提示 CJK 书法字体选型 ⑥α+墨形阶梯灰度/色盲签核（首次无障碍玩测，与刀身裂+刀鸣整体校准）⑦空手用开掌记还是复用空笔环。

**V10. 生产约束（复用共享图集）** — 复用武器系统共享笔刷+墨点图集；一切状态变更＝sprite-frame/tint/α/遮罩 uniform 切换（零逐帧）。Draw call：静息~2（耐久笔+图标）、提示时+1~2（同图集批处理）、晕染+1（一次性），**峰值~5**（<100 内）；内存数张小 sprite+一套 CJK 位图字体（512MB 可忽略）。复用（非新增）：笔刷/飞白/朱砂墨点/崩口母题。

**V11. 资产清单（供 `/asset-spec`）** — 新增：耐久笔 3 墨形（实/飞白/裂）+空笔字符+武器图标（5 基础+隐藏+空手）+提示淡墨晕+断裂边缘晕染预制帧+CJK 书法 BitmapText 字体；复用：共享笔刷/墨点/飞白/崩口母题（不新增）；外部拥有：设备输入字形（输入/UX）。

## UI Requirements

> HUD **就是**本作的 UI 系统之一（Presentation 层），但其元素规格已在 Detailed Design（§C）与 Visual/Audio（§V）定义。本节从 **UI 规格**视角**索引并补全**，不重复已定行为/视觉。

**1. UI 元素清单（索引）**

| 元素 | 位置 | 常驻 | 交互性 | 规格出处 |
|------|------|------|--------|---------|
| 耐久簇（笔触＋武器图标） | 屏幕空间·左下（UI 相机） | 常驻·自适应 | **只读** | §C 规则4-6 / §V1-3,5 |
| 拾取提示 | 世界空间·浮于目标武器 | 瞬态·情境 | **只读**（镜像上游目标） | §C 规则7 / §V6 |
| 断裂边缘晕染 | 屏幕边缘 | 瞬态·一次性 | 无 | §C 规则8 / §V4 |
| 空笔字符 | 屏幕空间·左下（同槽位） | 空手期常驻 | 无 | §C 规则6 / §V3 |

**2. 信息层级（按危险/显著度，低=最留白）** — 1（最高·瞬时）断裂晕染 → 2 危急（≤10%，唯一常驻运动）→ 3 拾取提示 → 4 损耗（≤30%，静态深墨）→ 5 健康（>30%，近留白）；空手以缺席/空心区别。目标：健康态一瞥读作「空画布上一枚淡印」。

**3. 布局与安全区** — 耐久簇固定左下（§C 决策），世界相机平移/缩放/震动均不影响（UI 相机分离）；拾取提示世界空间，worldPos 移出画面则钳至屏幕边缘或隐藏（不渲染于视野外）；所有屏幕空间元素守 title-safe 边距，钤印仅向屏幕外缘溢出、不侵入战斗中心区；HUD z 序＝世界之上、死亡黑幕之下。

**4. 交互性：HUD 不接受任何输入** — 无按钮/焦点/导航/命中区；纯只读呈现。唯一「类交互」的拾取提示只是**镜像**拾取归属方裁定的目标——玩家拾取输入由输入/武器系统处理，HUD 不参与。

**5. 无障碍设置面（暴露于设置 / UI 系统）**
- **reduce_hud_motion**（布尔）：移除运动→静态峰值（§公式降级）。
- **ui_text_scale**（0.8–2.0）：提示缩放；CJK 最小可读下限；超宽省略不换行。
- **show_durability_numbers**（布尔）：作为**无障碍选项**（非仅调试）暴露，显示 floor(percent)。
- **色盲**：默认配色已过灰度/三型色盲（α 阶梯＋墨形承重）；可选色盲预设（艺术圣经）。
- **输入字形**：键鼠/手柄按活动设备即时切换；手柄型别（Xbox/PS/Nintendo）自动＋设置手动覆盖（Web 检测不可靠）。

**6. 本地化** — 拾取提示用**具名占位符的完整本地化格式串**（`按 {key} 拾取 {weapon}` / `Press {key} to pick up {weapon}`），不拼接片段；`{weapon}` 取本地化显示名（loc key）非内部 id，`{key}` 运行时按设备+绑定解析；CJK 书法 BitmapText；RTL 镜像；改键/换设备即时重渲染。

## Acceptance Criteria

> **标签：** [Logic·BLOCKING·单测] · [Integration·BLOCKING] · [Visual·ADVISORY] · [UI·ADVISORY] · [Config·smoke] · [Perf·BLOCKING]。THEN 尽量引用旋钮名（α_h/α_w/α_c、φ_min、a、f）而非字面值，边界判据除外。**⚑上游**＝须待武器系统 `severity` 契约传播后方可实测。
> **故事分型：** 耐久/脉冲/severity/事件时序＝Logic（BLOCKING 单测 `tests/unit/hud/`）；相机/场景/武器交互＝Integration（BLOCKING）；提示/美学/无障碍＝UI/Visual（ADVISORY）。建议拆分，勿让视觉打磨拖累 BLOCKING 门。

**A. 为余光设计 & 不呈现契约（规则1-3）**
- **AC-01** [Logic] GIVEN healthy 且 ≥2s 无新事件，WHEN 空闲渲染，THEN alpha==α_h 且运动驱动数==0 且屏幕坐标逐帧 Δ==0。
- **AC-02** [Visual] GIVEN 健康态叠于战斗背景，WHEN 截图，THEN 评审确认读作近留白、不夺外周注意。
- **AC-03** [Logic] GIVEN healthy→worn→critical，WHEN 逐级应用，THEN α_h<α_w<α_c 且运动驱动数 0/0/1（显著度单调不减）。
- **AC-04** [Logic] GIVEN 持械且 N 帧无事件，WHEN 渲染，THEN 笔触与图标每帧 visible==true。
- **AC-05** [Logic] GIVEN 无非空 PICKUP_TARGET，WHEN 渲染，THEN 提示 visible==false；{target}→显示、{null}→隐藏。
- **AC-06** [Logic] GIVEN WEAPON_BROKEN 一次，WHEN 断裂反馈，THEN 边缘晕染恰一次、下次 BROKEN 前不重入。
- **AC-07** [UI] GIVEN 任意态，WHEN 对照禁列，THEN 血条/等级/经验/分数/连击/计时/伤害数字/锁定准星/敌人指示/小地图/常驻武器名 皆不存在（可加场景图守卫测）。

**B. UI 相机隔离 · severity 键控（规则4-5）**
- **AC-08** [Integration·相机] GIVEN 簇在 UI 相机，WHEN 世界相机 shake/pan/zoom，THEN 簇屏幕坐标每帧 Δ==0（「HUD 层不震动」）。
- **AC-10** [Logic] GIVEN {percent=50,severity=critical}（故意不符），WHEN 映射，THEN 定性通道随 severity（墨形==裂/脉冲开/alpha==α_c）——证明 percent 未驱动分类。
- **AC-11** [Logic] GIVEN {30.0,worn} 与 {30.0,critical}，WHEN 映射，THEN 均随 severity，无 HUD 侧 30/10 重分桶。

**C. F1 填充**
- **AC-12** [Logic] GIVEN percent=50、φ_min，WHEN F1，THEN fill==φ_min+(1−φ_min)×0.50（φ_min=0.12→0.56，ε=1e-6）。
- **AC-13** [Logic] GIVEN percent=10（双刀6/60），WHEN F1，THEN fill==0.208。
- **AC-14** [Logic] GIVEN current>max，WHEN F1，THEN fill 钳 1.0 并警告。
- **AC-15** [Logic] GIVEN max≤0，WHEN F1 除法，THEN 无 NaN 写入（alpha/scale/width isFinite）、保持上次良好、警告。

**D. F2 脉冲 & 减弱运动**
- **AC-16** [Logic] GIVEN critical、a/f，WHEN F2，THEN m==1+a·sin(2πft) 钳[1−a,1+a]（±1→1±a，0→1.0）。
- **AC-17** [Logic] GIVEN severity∈{healthy,worn}，WHEN F2，THEN m==1.0 恒定。
- **AC-18** [Logic] GIVEN pulse_freq 配 2.0，WHEN 加载，THEN 有效 f 硬钳 1.5Hz 并警告。
- **AC-19** [Logic] GIVEN reduce_hud_motion 于 critical，WHEN 渲染，THEN alpha==clamp(α_c×(1+a),≤1) 静态峰值（非相位/均值/谷值），运动数==0。

**E. 空笔（规则6）**
- **AC-20** [Logic] GIVEN WEAPON_BROKEN，WHEN JustBroken 结束，THEN 渲染空笔（frame==empty-brush）且填充笔触不再以 φ_min 渲染。
- **AC-21** [Logic] GIVEN 空笔 vs 健康淡笔，WHEN 比较渲染描述符，THEN 空笔用**不同 texture/frame key**（类别形差，非 alpha 差）。
- **AC-22** [Visual] GIVEN 二者并列，WHEN 截图比较，THEN 评审确认以**形**区分（空心环 vs 实笔）。

**F. 拾取提示（规则7）**
- **AC-23** [Logic] GIVEN 两 Pickable 重叠但 TARGET 恰一，WHEN 渲染，THEN 提示数==1、不堆叠、HUD 未跑优先级。
- **AC-24** [Logic] GIVEN TARGET{worldPos}，WHEN 显示，THEN 锚==worldPos 并跟随；{null} 一帧内清（状态镜像无驻留）。
- **AC-25** [UI] GIVEN 键盘且 'Pickup' 已绑，WHEN 渲染，THEN 字形==当前绑定（非硬编码 'E'）；设备变/改键即时重渲。
- **AC-26** [UI] GIVEN 本地化武器名，WHEN 渲染，THEN 显示名==当前语言名（非 id）；切语言即变（≥2 语言含 CJK）。

**G. 断裂反馈（规则8）**
- **AC-27** [Logic] GIVEN WEAPON_BROKEN，WHEN 反馈，THEN 中央安全区 alpha 贡献==0、反馈对象锚于屏幕边缘。
- **AC-28** [Visual] GIVEN WEAPON_BROKEN，WHEN 截图，THEN 评审确认自边缘发散、中央无遮挡逼近之敌的闪光。

**H. 斩杀屏息 & 死亡优先（规则9）**
- **AC-29** [Integration·战斗] GIVEN 斩杀事件于危急脉冲中，WHEN 入 KillStill，THEN 脉冲冻结（相位保持）、簇静置/淡隐静默时长、随后返 Active。
- **AC-30** [Logic] GIVEN PLAYER_DIED 于危急脉冲中，WHEN Death，THEN F2 当前相位停（不 snap/不补正弦）、簇冻结/淡出；Death>KillStill>簇动画（同帧 kill+death→Death 胜）。
- **AC-31** [Logic] GIVEN KillStill 中第二斩杀，WHEN 到达，THEN 静默计时刷新/延长、不嵌套二次冻结。

**I. 数据驱动 & 无障碍（规则10）**
- **AC-32** [Config] GIVEN 武器配置阈值 30/10，WHEN 初始化，THEN HUD 无硬编码 30/10、只由 severity 派生定性态。
- **AC-33** [Logic] GIVEN severity 为 null/未知/拼错，WHEN 映射，THEN 向 critical 失效（绝不 healthy/淡）。
- **AC-34** [Config] GIVEN reduce_hud_motion 于 critical，WHEN 显示，THEN 移除运动但保留信息（墨形==裂 且 hue==绯 且 alpha 峰值仍在）。
- **AC-35** [Visual] GIVEN 默认配色，WHEN 过灰度+protan/deutan/tritan，THEN 三态仍以 α 阶梯+墨形+面积可辨（首次无障碍玩测）。

**J. HUD 纯度（规则11）**
- **AC-36** [Logic] GIVEN 整场运行，WHEN 监控总线与输入，THEN HUD 发布 gameplay 事件数==0 且输入处理器==0 且无 mutate gameplay 方法、不跑重叠检测。

**K. 跨系统交互**
- **AC-37** [Integration·武器+音频] GIVEN DURABILITY_CHANGED{severity=worn}，WHEN 渲染帧，THEN **同帧**切飞白墨形并施 F1 长度（HUD 侧同帧翻转可单测；三处齐声全通道须集成/玩测）。
- **AC-38** [Integration·武器·⚑上游] GIVEN WEAPON_PICKED_UP{…,current,max,severity=critical}（~5% 战利品），WHEN 处理，THEN 首帧即 critical、绝不显健康/满帧。
- **AC-39** [Integration·场景] GIVEN shutdown()，WHEN 拆卸，THEN 每监听移除（拆卸后发事件→零处理器被调）；重启后每事件处理器数==1（无重复订阅/双渲）。

**L. 边界解析**
- **AC-40** [Logic] 跳级——GIVEN 一次 DURABILITY_CHANGED 使双刀 Healthy→Critical，WHEN 映射，THEN 重映至最终 regime、onset 仅 critical 播一次、F2 自 t=0。
- **AC-41** [Logic] 健康时断裂——GIVEN healthy，WHEN WEAPON_BROKEN，THEN JustBroken→空笔照常。
- **AC-42** [Logic] 死后陈旧——GIVEN 已入 Death，WHEN 陈旧 DURABILITY_CHANGED/PICKED_UP 到达，THEN 忽略（不复活；Death 幂等）。
- **AC-43** [Logic·⚑上游] 水合——GIVEN 从 getCurrentDurability() 中途创建，WHEN Boot 完成且首个实况事件前，THEN 已显正确 regime+F1 长度（不闪健康/满帧）。
- **AC-44** [Logic] 零而未断——GIVEN {current=0} 但 WEAPON_BROKEN 未处理，WHEN 渲染，THEN φ_min+危急视觉、不塌缩空笔（无「空笔又弹回」）。

**M. 性能**
- **AC-45** [Perf] GIVEN 峰值（笔触+图标+提示+晕染+脉冲），WHEN 渲染统计，THEN HUD draw call ≤5/帧、全帧 <100。
- **AC-46** [Perf] GIVEN 稳态 ≥600 帧，WHEN 分配采样，THEN HUD 更新路径每帧堆分配==0（预建对象就地变更）。
- **AC-47** [Perf] GIVEN 60FPS/16.67ms 含危急脉冲，WHEN 目标硬件测量，THEN 维持 60FPS、HUD 更新成本占帧预算极小。

**QA 首查（冒烟门）：** ①启动即正确水合、无 NaN（AC-43/15）②禁列负检查（AC-07）③会害死玩家的谎言：5% 战利品即危急 + 垃圾 severity 向危急失效（AC-38/33）④核心数学（AC-12/16/18）⑤相机隔离（AC-08）。①-③ 失败则不入手测。
**⚑ 上游依赖（shift-left，现在告知 producer）：** AC-37(全)/38/43 须待武器系统 `severity` 契约（DURABILITY_CHANGED + WEAPON_PICKED_UP + 快照）传播后方可实测——记为「已写测·待契约跳过」，勿静默计绿。

## Open Questions

> 核心设计张力已解决；遗留项以**跨系统契约传播**为主——HUD 是消费叶子，其实现被上游契约门控。最高优先级为 severity 契约（阻塞实现）与三处齐声玩测（公平性/无障碍）。

**🔴 跨系统契约（须 `/propagate-design-change`，架构阶段前）**
- **severity 契约传播（阻塞·最高优先）**：`DURABILITY_CHANGED`、`WEAPON_PICKED_UP`、`getCurrentDurability()` 快照三条设定 regime 的路径均须携带武器系统预计算 `severity` 枚举，否则违反核心规则 5、HUD 无法在不分类下正确呈现（尤其残破战利品即时显红）。owner: game-designer + weapon-system；目标：架构阶段前。
- **拾取目标归属（阻塞）**：谁检测重叠、裁定唯一目标、发布 `PICKUP_TARGET_CHANGED`，及优先级规则（武器系统已述「就近」但无发布者）。owner: gameplay-programmer + game-designer；目标：架构阶段。
- **PLAYER_DIED 唯一发布者**：战斗与玩家控制均可能发布，须指定唯一权威源。owner: technical-director；目标：架构阶段。
- **斩杀事件具名**：KillStill 订阅的事件（如 `ENEMY_KILLED`）须战斗系统具名并补列 HUD 依赖。owner: game-designer + combat-system；目标：架构阶段。
- **输入设备接口**：`getActiveDevice()` + `INPUT_DEVICE_CHANGED` + `'Pickup'` 按设备绑定查询。owner: gameplay-programmer；目标：架构阶段。
- **（纵深）`DURABILITY_CHANGED` 增 weaponId**：场景重启后陈旧事件防护。owner: lead-programmer；目标：架构阶段（可选）。

**🟠 架构（ADR）**
- **事件总线归属**：跨系统事件需共享 emitter，但技术偏好禁「全局 gameplay 状态」——须以注入式共享 EventBus / `game.events` registry 调和。owner: technical-director；目标：架构阶段 ADR。
- **HUD 渲染模型确认**：遵相机 GDD in-scene UI 相机（`scene.cameras.add`）；`weaponId→图标`映射数据归属。owner: ui-programmer + lead-programmer；目标：架构阶段 ADR。

**🔴 玩测 / 无障碍（公平性核心）**
- **三处齐声校准（最高玩测优先）**：`pulse_freq`/`pulse_amplitude`/α_c 须与刀身裂纹 + 刀鸣退化整体校准（危急于余光被捕获、又不违留白/不触发光敏）；含默认配色灰度 + protan/deutan/tritan 签核。owner: ux-designer + art-director + qa-lead；目标：首次无障碍玩测（MVP 后）。
- **暂停/对话期 HUD 行为**：暂停已定「冻结静态」；对话（suspend）期是否 dim/hide 待玩测确认。owner: ux-designer + game-designer；目标：MVP 玩测。

**🟠 美术（艺术圣经）**
- **V9 裁定清单**：三临时色值 + HUD 红与武器朱砂逐值相等、飞白双义确认不混淆、钤印屏角约定、一笔图标语言及图标↔刀光呼应、提示 CJK 书法字体、空手记选型。owner: art-director；目标：`/art-bible`（Vertical Slice 前）。
- **武器图标资产范围**：隐藏武器数量 N 未定（影响图标资产清单）。owner: game-designer；目标：Vertical Slice。
- **（观察项·非阻塞，CD-GDD-ALIGN）武器图标常驻性**：俯视角下所持武器多半已在角色精灵上可辨，常驻图标或与世界冗余；但它同时是耐久笔触的身份锚点/槽位与空笔态载体（或有承重）。须确认其常驻价值 vs 角色精灵回读。owner: art-director + ux-designer；目标：`/art-bible` + `/ux-design`。

**🟢 流程**
- **Phase 4 `/ux-design`**：为 `design/ux/hud.md` 创建 UX 规格，UI 故事引用之。owner: ux-designer；目标：Pre-Production。
- **系统索引依赖更新**：索引仅列「HUD ← 武器/玩家控制」，须补相机/场景/输入/战斗/视觉效果依赖。owner: producer；目标：本 GDD 完成后（Phase 5d 一并更新）。
