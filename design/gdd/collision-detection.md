# 碰撞检测系统

> **Status**: Revised — 架构攻坚 2026-07-21
> **Author**: User + Claude Code
> **Last Updated**: 2026-07-21
> **Implements Pillar**: 核心机制支撑（一刀生一刀死、环境即武器）
> **架构契约**: 见 ADR-001（Frame-Clock & Hit-Stop Authority）、ADR-002（事件总线归属与结算权威）、ADR-003（实体动作-状态与命令接口）

> **契约边界（务必先读）**：本系统只做**空间重叠检测**并发布**可观测事件/回调**；它**不裁决生死**。
> 致死/无敌帧/胜利优先等判定归**战斗系统**（见 ADR-002 / 议程 D8）。下文所有交互矩阵标签、
> 回调与 AC 仅断言"本系统检测到重叠并触发了对应事件恰当次数"，不断言任何实体死亡。

## Overview

碰撞检测系统是《无归》的底层物理判定引擎，负责检测游戏世界中所有实体（玩家、敌人、武器、环境物体）之间的空间交叉关系。它使用 Phaser 3 Arcade Physics 提供 AABB（轴对齐边界框）和圆形碰撞体检测，支持分层碰撞组以区分不同类型的交互（攻击判定、移动碰撞、环境触发）。

该系统自动运行于每一帧，玩家不直接感知它，但它是"一击必杀"和"环境即武器"两大核心卖点的技术基础。没有精确的碰撞检测，玩家的每一次挥刀、每一次闪避、每一次被环境机关击中，都无法准确判定。在一个没有锁定、一刀定生死的游戏中，哪怕 1 像素的误判都会摧毁游戏体验。

**技术实现将在架构阶段通过 ADR 记录。**

## Player Fantasy

玩家不会意识到碰撞检测系统的存在，但他们会**感受到它的精确性**。

当玩家在千钧一发之际侧身闪过敌人的刀锋，刀尖与衣袖擦过却毫发无伤 — 这一瞬间的紧张感来自于碰撞检测的毫米级精度。当玩家计算好距离，一刀斩出，刀刃恰好切中敌人的颈部而非挥空 — 这种掌控感来自于碰撞系统对攻击范围的准确判定。

在《无归》中，碰撞检测不是技术细节，而是**生死线**。它让"一刀生一刀死"从概念变成可感知的体验：每一次攻击是否命中、每一次闪避是否成功、每一次被环境机关触碰是否致命，都由这个系统在 16.67 毫秒内裁决。

玩家永远不应该质疑"我明明打中了"或"我明明躲开了"。碰撞检测的完美是**信任感**的基础。

## Detailed Design

### Core Rules

1. **碰撞体类型**
   - **AABB（矩形碰撞体）**：用于角色、敌人、大型环境物体（边界框）
   - **圆形碰撞体**：用于触发区、机关形状、部分范围性环境效果（火海/爆炸的**危险区形状**）。**注意**：圆形碰撞体**不**用于玩家的多目标 AoE——战斗系统已定案单目标最近命中、无玩家群攻（combat-system.md:56「防群杀破坏平衡」）。唯一的多目标路径是 Hazard 组（可同时波及范围内多个实体，见 Edge Cases）。
   - 每个游戏对象可配置一个主碰撞体（用于移动阻挡）+ 多个子碰撞体（用于攻击判定、触发器）

2. **碰撞组（Collision Groups）**
   - **Player Body** — 玩家角色身体（移动碰撞）
   - **Player Attack** — 玩家攻击判定区（武器挥砍范围）
   - **Enemy Body** — 敌人身体（移动碰撞）
   - **Enemy Attack** — 敌人攻击判定区
   - **Environment Static** — 静态环境障碍物（墙、石头）
   - **Environment Hazard** — 致命环境（火海、竹刺、悬崖）
   - **Pickable** — 可拾取物体（武器、道具）

3. **碰撞交互矩阵**

> **矩阵语义（见 ADR-002 / 议程 D8）**：标签仅表示交互**类型**（用于装配 Phaser 碰撞组连线），
> **不表示生死裁决**。`✅ 阻挡` = Collider 物理阻挡模式；`✅ onHit重叠` = Overlap 模式并触发
> `onHit(attacker,target)`（致死与否由战斗系统裁决）；`✅ onHazardTriggered重叠` = Overlap 模式
> 并触发 `onHazardTriggered(entity)`（危险致死同样路由至战斗系统裁决，可被无敌帧闪避，见 D8）；
> `✅ 拾取重叠` = Overlap 模式并驱动拾取目标选择/`onPickup`；`❌` = 不注册碰撞（不检测）。

| 组 A \ 组 B | Player Body | Player Attack | Enemy Body | Enemy Attack | Static | Hazard | Pickable |
|------------|-------------|---------------|------------|--------------|--------|--------|----------|
| **Player Body** | ❌ | ❌ | ✅ 阻挡 | ✅ onHit重叠 | ✅ 阻挡 | ✅ onHazardTriggered重叠 | ✅ 拾取重叠 |
| **Player Attack** | ❌ | ❌ | ✅ onHit重叠 | ❌ | ❌ | ❌ | ❌ |
| **Enemy Body** | ✅ 阻挡 | ✅ onHit重叠 | ✅ 阻挡 | ❌ | ✅ 阻挡 | ✅ onHazardTriggered重叠 | ❌ |
| **Enemy Attack** | ✅ onHit重叠 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Static** | ✅ 阻挡 | ❌ | ✅ 阻挡 | ❌ | ❌ | ❌ | ❌ |
| **Hazard** | ✅ onHazardTriggered重叠 | ❌ | ✅ onHazardTriggered重叠 | ❌ | ❌ | ❌ | ❌ |
| **Pickable** | ✅ 拾取重叠 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

> **Static × Static = ❌（不检测）**——与下文 Edge Cases「两个静态物体重叠」一致（静态物之间从不碰撞，
> 允许美术重叠布局）。此为唯一权威规则，实现者据此装配碰撞组。
>
> **Hazard 组的行为契约延后至 Vertical Slice（见议程 D8 / Blocking 5）**：MVP 阶段保留 Hazard 碰撞
> 组作为稳定接口桩，但其致死行为与相关 AC（见 AC4/AC10）随环境机关系统（systems-index #11，Not Started）
> 同步落地；机关致死裁决路由至已拥有致死权的战斗系统，而非本系统或尚不存在的机关系统。

4. **检测模式**
   - **Collider（物理阻挡）**：用于移动碰撞，产生物理推挤
   - **Overlap（重叠检测）**：用于攻击判定、触发器，不产生物理效果

5. **攻击判定规则**
   - 攻击判定区在攻击动作的活跃帧（Active Frames）内启用；活跃帧以**逻辑帧**计（固定 60 Hz，见 ADR-001），取自 animation-system 的活跃帧数据，不使用墙钟毫秒。
   - 每次挥砍对同一目标只触发**恰好一次** `onHit(attacker, target)`：即使一次攻击的活跃窗口横跨 N 个物理步、与同一目标持续重叠，也只在**首次重叠帧**触发一次（防止单帧/多帧多次判定）。
   - 触发后立即禁用该攻击的碰撞体，直到下次攻击。
   - **本系统只发布重叠事件**：`onHit` 是否致死、能否被无敌帧穿过，全部由战斗系统裁决（见 ADR-002 / combat-system.md:48、:77）。"重叠为真、死亡为假"（无敌帧内攻击穿过）是合法状态。

### States and Transitions

碰撞检测系统本身无状态，但碰撞体有启用/禁用状态：

| 状态 | 描述 | 触发条件 |
|------|------|---------|
| **Active** | 碰撞体启用，参与检测 | 默认状态；攻击动作进入活跃帧 |
| **Inactive** | 碰撞体禁用，不参与检测 | 攻击已命中；角色死亡；对象被销毁 |

**状态转换：**
- `Inactive → Active`：攻击动作开始、对象生成
- `Active → Inactive`：攻击命中、动作结束、对象销毁

### Interactions with Other Systems

| 依赖系统 | 接口定义 | 数据流向 |
|---------|---------|---------|
| **战斗系统** | 战斗系统调用 `enableAttackCollider(attackArea)` 启用攻击判定；碰撞系统检测到重叠后触发 `onHit(attacker, target)` 回调（**仅重叠事件，生死由战斗系统裁决**，见 ADR-002）。机关危险重叠触发的 `onHazardTriggered(entity)` **同样路由至战斗系统**裁决致死（可被无敌帧闪避、遵守胜利优先，见 D8） | 战斗系统 → 碰撞系统（启用攻击区）；碰撞系统 → 战斗系统（命中/危险重叠事件） |
| **玩家控制系统** | 玩家移动时，碰撞系统阻挡静态环境；碰撞系统持续维护**拾取目标选择**并发布 `PICKUP_TARGET_CHANGED`（见 ADR-002 / D10——本系统是拾取目标的唯一 owner）；玩家按拾取键时触发 `onPickup(item)`，其目标**必等于**当前 `PICKUP_TARGET_CHANGED` 目标（同源，防"显示 A 拾取 B"） | 玩家控制 → 碰撞系统（移动/拾取指令）；碰撞系统 → 玩家控制/HUD（阻挡反馈、拾取目标事件、拾取回调） |
| **敌人 AI 系统** | AI 查询 `checkLineOfSight(from, to)` 判断视线是否被阻挡；碰撞系统返回布尔值（仅 Static 遮挡视线，见 AC6） | AI 系统 → 碰撞系统（视线查询）；碰撞系统 → AI 系统（查询结果） |
| **环境机关系统**（VS，Not Started） | 机关激活时，碰撞系统检测范围内的 Player Body 或 Enemy Body，触发 `onHazardTriggered(entity)`；**致死裁决转交战斗系统**（见 D8） | 机关系统 → 碰撞系统（激活危险区）；碰撞系统 → 战斗系统（危险重叠事件） |

## Formulas

### 1. AABB 碰撞检测（Phaser 内置）

Phaser 3 Arcade Physics 内部使用的 AABB 碰撞检测公式：

`aabb_collision = (x1 < x2 + w2) AND (x1 + w1 > x2) AND (y1 < y2 + h2) AND (y1 + h1 > y2)`

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| object1_x | x1 | float | 可越界（见注1）| 物体 1 的 X 坐标 |
| object1_y | y1 | float | 可越界（见注1）| 物体 1 的 Y 坐标 |
| object1_width | w1 | float | ≥1（clamp 下界，见注2）| 物体 1 的宽度（像素）|
| object1_height | h1 | float | ≥1（clamp 下界，见注2）| 物体 1 的高度（像素）|
| object2_x | x2 | float | 可越界（见注1）| 物体 2 的 X 坐标 |
| object2_y | y2 | float | 可越界（见注1）| 物体 2 的 Y 坐标 |
| object2_width | w2 | float | ≥1（clamp 下界，见注2）| 物体 2 的宽度（像素）|
| object2_height | h2 | float | ≥1（clamp 下界，见注2）| 物体 2 的高度（像素）|

> **注1（坐标范围与 Edge 自洽）**：x/y **允许**超出 `[0,场景]`——碰撞检测在越界坐标下仍正常工作（物理阻挡是否生效取决于场景边界设置，属场景管理系统责任，见 Edge Cases）。故变量表不再声明 x/y 上界为场景尺寸。
> **注2（尺寸下界与 clamp 自洽）**：宽/高的**有效最小值为 1**；输入 0 或负数一律 clamp 到 1×1 并告警（见 Edge Cases 与 AC）。取消原「1–200」的硬上界：长兵器判定箱的宽/高须对照 weapon-system 的 `attackRange` 外部 JSON（weapon-system:99 长刀、:104 竹竿「超远范围」）核定，**不得**用固定 200px 静默截断长兵器命中箱。若需性能护栏，上界改为随武器数据配置而非硬编码。

**输出范围：** 布尔值（true = 碰撞，false = 未碰撞）

**示例：**
- 玩家位置 (100, 100)，尺寸 32×64
- 敌人位置 (120, 110)，尺寸 32×64
- 检测：(100 < 152) AND (132 > 120) AND (100 < 174) AND (164 > 110) = **true（碰撞）**

> **边界语义（严格不等号，见 AC「gap=0/overlap=1px」）**：AABB 使用严格 `<`/`>`。故**贴边**（两框恰好接触、gap=0，如 `x1+w1 == x2`）判为**不碰撞**；**贴入 1px**（重叠 ≥1px）判为**碰撞**。这条边界是"一刀生一刀死"像素级公平承诺的可测锚点。

---

### 2. 圆形碰撞检测（Phaser 内置）

`circle_collision = distance(c1, c2) < (r1 + r2)`

其中距离公式：`distance = sqrt((x2 - x1)² + (y2 - y1)²)`

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| circle1_x | x1 | float | 0–场景宽度 | 圆 1 中心 X 坐标 |
| circle1_y | y1 | float | 0–场景高度 | 圆 1 中心 Y 坐标 |
| circle1_radius | r1 | float | 5–100 | 圆 1 半径（像素）|
| circle2_x | x2 | float | 0–场景宽度 | 圆 2 中心 X 坐标 |
| circle2_y | y2 | float | 0–场景高度 | 圆 2 中心 Y 坐标 |
| circle2_radius | r2 | float | 5–100 | 圆 2 半径（像素）|

**输出范围：** 布尔值（true = 碰撞，false = 未碰撞）

**示例：**
- 范围攻击中心 (200, 200)，半径 50
- 敌人中心 (230, 220)，半径 16
- 距离 = sqrt((30)² + (20)²) = 36.06
- 检测：36.06 < (50 + 16) = **true（碰撞）**

---

### 3. 每帧碰撞检测预算（真实代价模型）

> **替换说明（见议程 D1 / ADR-001 与机械修复 #2）**：旧公式 `target_fps × frame_budget_ms × ccf` 量纲无效——`frame_budget_ms ≡ 1000/target_fps`，二者之积恒为 ~1000 且与帧率无关，`active_colliders` 从未进入公式，输出单位是 ms/秒而非"次/帧"。现替换为真实代价模型。

碰撞检测在**固定 60 Hz 逻辑步**内运行（见 ADR-001；Arcade Physics 配置 `{ fps: 60, fixedStep: true }` 使碰撞解算与逻辑帧同拍）。每个逻辑帧分配给碰撞的预算与最大可承受检测数：

`available_ms = frame_budget_ms × ccf`

`max_checks = floor(available_ms / cost_per_check)`

**宽相（Broad-phase）策略**：朴素两两检测为 O(n²)（n=100 时 4950 对，超预算）。采用**空间网格（uniform grid）**做宽相剔除，把每帧候选对数降到近似 O(n·k)（k=单格邻域平均实体数，典型 k≤8），使**最坏情况 `active_colliders = 100` 也落入预算**。窄相（AABB/圆形精确重叠）只对宽相幸存的候选对执行。

> 宽相数据结构的具体选型（uniform grid vs 四叉树）与帧率无关性对接属实现细节，**须另立碰撞宽相 ADR**裁定；本 GDD 只固定"必须有宽相、n=100 最坏入预算"这一契约。

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| frame_budget_ms | fb | float | 16.6667（固定，= 1000/60，见 ADR-001）| 每逻辑帧预算（毫秒，仅作性能记账，非逻辑单位）|
| collision_cost_factor | ccf | float | 0.02–0.05 | 碰撞检测可占的帧预算比例 |
| cost_per_check | cpc | float | 0.002–0.01 | 单次窄相检测的参考耗时（毫秒，机型相关，须基准测得）|
| active_colliders | ac | int | 10–100 | 场景中活跃碰撞体数量（决定宽相候选对规模）|
| available_ms | am | float | 派生 | 分配给碰撞的每帧毫秒预算 |
| max_checks | mc | int | 派生 | 每逻辑帧可承受的最大窄相检测数 |

**输出范围：** `max_checks` 为派生值，随 `ccf`、`cost_per_check` 与参考机型变动，**无固定 [10–200] 声明**（旧文该范围不可达）。宽相保证的契约是：`ac ≤ 100` 时实际窄相检测数 ≤ `max_checks`。

**示例：**
- 帧预算 16.6667ms，碰撞占比 3%（ccf=0.03）→ `available_ms = 16.6667 × 0.03 = 0.5ms`
- 参考机型单次窄相 `cost_per_check = 0.01ms` → `max_checks = floor(0.5 / 0.01) = 50 次/帧`
- 场景 `ac = 100`：朴素两两 = 4950 对（超 50 预算）；经空间网格宽相剔除后候选对 ≈ 100×k（k≤8 时 ≤ 数百，再由粗筛落入 `max_checks`）→ **窄相检测数入 50 预算**。

## Edge Cases

- **If 单帧内多个攻击判定同时命中同一目标**：按**确定性度量**只处理一个——取**攻击者中心到目标中心的欧氏距离**最小者；若距离完全相等，取**目标实体 ID 最小者**决胜。**不**使用"碰撞检测顺序"（Arcade 遍历顺序是实现定义、不可复现，违反确定性测试标准）。理由：防止单帧多重判定，并保证相同输入每次得到相同结果。

- **If 攻击判定区尚未禁用时目标已死亡**：立即禁用该攻击的碰撞体，不再触发后续 `onHit` 回调（死亡状态由战斗系统裁决并通知，见 ADR-002）。理由：已判定出局的实体不应继续参与碰撞检测。

- **If 玩家和敌人同时被环境机关触发**：两者各自触发 `onHazardTriggered(entity)`，分别路由至战斗系统裁决，**本检测层无优先级差异**（致死与否、是否被无敌帧闪避由战斗系统决定，见 D8）。理由：环境危险对所有实体一视同仁地触发检测事件。

- **If 碰撞体尺寸设置为 0 或负数**：一律 clamp 到最小有效值 1×1 像素（-1 与 0 均如此），并输出警告日志。理由：零/负尺寸碰撞体会导致检测算法异常。

- **If 两个静态物体重叠**：允许重叠，**不注册碰撞**（Static×Static = ❌，与交互矩阵一致）。理由：静态环境布局可能有重叠美术元素，不影响玩法。

- **If 碰撞体被移动到场景边界外**：碰撞检测仍正常工作（坐标可越界，见变量表注1），但物理阻挡可能失效（取决于场景边界设置）。标记为场景管理系统责任。

- **If 玩家和敌人身体碰撞体重叠且双方都在移动**：产生推挤效果，速度较快的一方推开较慢的一方。若速度相同，双方各退半步。理由：防止角色重叠穿模。（**注**：身体推挤能否把实体推入 Hazard 致死，属支柱级创意决策，随 Hazard 组于 Vertical Slice 落地时由 game-designer/CD 裁定，见议程 D8——本 MVP 不定义该击杀向量。）

- **If 攻击判定区覆盖多个目标**：只命中**攻击者中心到目标中心距离**最近的一个目标；等距时取**目标实体 ID 最小者**决胜（与上文同帧多命中同一度量）。此度量与 combat-system 可测距离范本对齐（combat:400，30/45/50px→仅最近 30px 者判定）。理由：一击必杀机制下单目标最近命中，群体攻击会破坏平衡（combat-system.md:56）。

- **If 可拾取物体与玩家身体重叠但玩家未按拾取键**：触发拾取提示 UI，但不自动拾取。理由：防止误拾导致武器切换。

## Dependencies

**上游依赖（本系统依赖的系统）：**
- 无 — 碰撞检测系统是 Foundation 层，零依赖

**下游依赖（依赖本系统的系统）：**

| 系统 | 依赖接口 | 数据类型 |
|------|---------|---------|
| **玩家控制系统** | `setColliderEnabled(collider, enabled)` <br> `onCollision(body, obstacle)` 回调 <br> `PICKUP_TARGET_CHANGED` 事件（本系统为 owner，见 D10）| 启用/禁用碰撞体；碰撞事件通知；拾取目标变更通知 |
| **战斗系统** | `enableAttackCollider(attackArea)` <br> `onHit(attacker, target)` 回调 <br> `onHazardTriggered(entity)` 回调（危险重叠事件，致死裁决归战斗系统，见 D8）| 攻击/危险判定启用；重叠事件通知（**非死亡裁决**）|
| **敌人 AI 系统** | `checkLineOfSight(from, to)` <br> 返回布尔值 | 视线阻挡查询（仅 Static 遮挡）|
| **环境机关系统**（VS，Not Started） | `createHazardCollider(area)` <br> `onHazardTriggered(entity)` 回调 | 危险区域创建；重叠事件通知（行为/AC 延后至 VS，见 D8）|
| **武器系统** | `onPickup(item)` 回调（目标 = 当前 `PICKUP_TARGET_CHANGED` 目标，同源）| 拾取事件通知 |
| **动画系统** | 间接依赖 — 通过玩家控制和战斗系统 | 无直接接口 |
| **HUD 系统** | 间接依赖 — 通过武器系统的拾取提示 | 无直接接口 |

**依赖性质：**
- **硬依赖（Hard Dependency）**：战斗系统、玩家控制系统、敌人 AI 系统 — 这些系统无法在没有碰撞检测的情况下运作
- **软依赖（Soft Dependency）**：环境机关系统、武器系统 — 增强功能，但核心逻辑可独立测试

## Tuning Knobs

| 参数名称 | 默认值 | 安全范围 | 单位 | 影响 | 设置过高的后果 | 设置过低的后果 |
|---------|--------|---------|------|------|---------------|---------------|
| **player_body_width** | 32 | 16–64 | 像素 | 玩家身体碰撞箱宽度 | 难以穿过狭窄通道，容易被击中 | 碰撞不准确，穿模 |
| **player_body_height** | 64 | 32–96 | 像素 | 玩家身体碰撞箱高度 | 容易被击中，视觉不协调 | 碰撞不准确 |
| **attack_collider_active_frames** | 6 | 3–12 | 逻辑帧 | 攻击判定区活跃时长（**取自 animation 活跃帧数据**，见 ADR-001）| 攻击判定窗口过长，过于宽容 | 攻击难以命中，体验挫败 |
| **pickup_range** | 48 | 24–96 | 像素 | 拾取触发距离 | 误拾频繁 | 需要精确对齐才能拾取，体验差 |
| **collision_debug_draw** | false | true/false | 布尔 | 是否显示碰撞体边框（调试用）| 影响视觉沉浸感 | 无法调试碰撞问题 |
| **collision_layer_priority** | [见下表] | N/A | 枚举 | 多碰撞同时发生时的优先级 | 改变游戏平衡 | 改变游戏平衡 |

**碰撞层优先级（collision_layer_priority）：**
1. Environment Hazard（最高优先级 — 环境危险优先判定）
2. Player Attack / Enemy Attack（攻击判定）
3. Player Body / Enemy Body（身体碰撞）
4. Pickable（拾取）
5. Environment Static（静态阻挡 — 最低优先级）

**参数交互：**
- `player_body_width` 和 `player_body_height` 必须与角色视觉尺寸匹配，偏差不超过 ±20%
- `attack_collider_active_frames` 以逻辑帧计（固定 60 Hz，见 ADR-001），取自 animation-system 的攻击活跃帧数据，**不使用毫秒**（消除 60fps 下 ms↔帧 的 off-by，如旧 100ms=6 帧的换算歧义）
- `pickup_range` 应 **≥** `player_body_width` 的 1.5 倍，否则拾取体验不自然。**边界自洽**：默认 48 = 1.5×32（成立）、上限 96 = 1.5×64（成立），用 `≥` 而非 `>` 使不变式在整个调优空间成立

## Visual/Audio Requirements

无 — 碰撞检测系统是纯技术层，无视觉/音频需求。

调试可视化（开发阶段）：
- 通过 `collision_debug_draw` 参数启用时，在碰撞体周围绘制彩色边框
- 颜色编码：绿色（未碰撞）、红色（碰撞中）、黄色（攻击判定区）

## UI Requirements

无 — 碰撞检测系统无 UI 需求。拾取提示 UI 由 HUD 系统负责（本系统只发布 `PICKUP_TARGET_CHANGED`，见 D10）。

## Acceptance Criteria

> **契约原则（见 ADR-002 / Blocking 1）**：碰撞属 Logic 故事（阻塞级单元测试）。本节所有 AC 只断言**本系统的可观测输出**（重叠布尔、回调/事件触发次数），**不断言任何实体死亡**——致死/无敌/胜利判定归战斗系统，其 AC 另测。所有帧断言以固定 60 Hz 逻辑帧计（见 ADR-001），性能 AC 移至基准测试。

### 本系统输出 AC

**AC1（命中重叠→onHit 恰一次）** **GIVEN** 玩家攻击判定区与敌人身体碰撞体重叠 ≥1px，**WHEN** 攻击动作处于活跃帧，**THEN** 触发 `onHit(player, enemy)` 回调**恰好一次**（致死与否由战斗系统裁决，本 AC 不断言死亡）。

**AC2（身体×静态阻挡解算）** **GIVEN** 玩家身体碰撞体与静态环境碰撞体重叠，**WHEN** 玩家尝试移动穿过障碍物，**THEN** 解算后两 AABB 不重叠（穿透 = 0）、法向速度归零、切向速度保留（可沿墙滑行）。（不再断言"位置不改变"——Arcade 会分离到接触点并保留切向运动，贴墙滑行是正确行为。）

**AC3（敌方攻击重叠→onHit 恰一次）** **GIVEN** 敌人攻击判定区与玩家身体碰撞体重叠 ≥1px，**WHEN** 敌人攻击动作处于活跃帧，**THEN** 触发 `onHit(enemy, player)` 回调**恰好一次**（致死与否由战斗系统裁决）。

**AC5（拾取：按键才触发）** **GIVEN** 玩家身体碰撞体与可拾取物体碰撞体重叠期间，**WHEN** 玩家按下拾取键，**THEN** 触发 `onPickup(item)` 回调**恰一次**，且其目标等于当前 `PICKUP_TARGET_CHANGED` 目标（同源）。

**AC5b（拾取负例：未按键不触发）** **GIVEN** 玩家身体与可拾取物体重叠但玩家**未**按拾取键，**THEN** 发布 `PICKUP_TARGET_CHANGED`（显示拾取提示的责任在 HUD），但**不**触发 `onPickup`。

**AC6（视线查询）** **GIVEN** AI 调用 `checkLineOfSight(enemyPos, playerPos)`，**WHEN** 视线路径与 Static 环境碰撞，**THEN** 返回 `false`；否则返回 `true`。

**AC7（多目标确定性最近命中）** **GIVEN** 攻击判定区覆盖 3 个敌人，**WHEN** 攻击判定执行，**THEN** 只有**攻击者中心到目标中心距离最小**的 1 个敌人触发 `onHit`；若两敌等距，取**实体 ID 最小者**（度量与 combat:400 的 30/45/50px 范本一致，仅最近 30px 者被判定）。

**AC9（尺寸 clamp：-1 与 0 均→1×1）** **GIVEN** 碰撞体尺寸设置为 0 或 -1，**WHEN** 碰撞系统初始化该碰撞体，**THEN** 均 clamp 到 1×1 像素（最小有效值 1 不变）并输出警告日志。

### 像素/帧精度边界 AC（一击必杀公平锚点，见 Blocking 2）

**AC-B1（贴边 gap=0 不触发）** **GIVEN** 两碰撞体恰好贴边（gap = 0，如 `x1+w1 == x2`），**WHEN** 检测执行，**THEN** 判为**不碰撞**（严格 `<`/`>`）。

**AC-B2（贴入 1px 触发）** **GIVEN** 两碰撞体重叠恰 1px，**WHEN** 检测执行，**THEN** 判为**碰撞**。

**AC-B3（跨 N 物理步同目标 onHit 恰一次）** **GIVEN** 一次攻击的活跃窗口横跨 N 个逻辑帧、与同一目标持续重叠，**WHEN** 该窗口执行，**THEN** `onHit(attacker, target)` 对该目标**恰好触发一次**（首次重叠帧触发，随后禁用该碰撞体）。

**AC-B4（确定性复现）** **GIVEN** 完全相同的实体位置/尺寸/攻击时序输入，**WHEN** 用注入的固定帧时钟（ADR-001）重放 M 次，**THEN** 每次在**同一逻辑帧**触发相同的重叠事件序列（无随机、无墙钟依赖）。

### Hazard AC（延后至 Vertical Slice，见 D8 / Blocking 5）

**AC-H1（VS）** **GIVEN** 已注册的 Hazard 碰撞组与 Player/Enemy Body 重叠，**WHEN** 检测执行，**THEN** 对每次重叠触发 `onHazardTriggered(entity)` **恰一次**（test-double，**不**断言死亡；致死裁决路由至战斗系统）。*本 AC 与 Hazard 组行为随环境机关系统于 Vertical Slice 落地，MVP 阶段仅作接口桩验证。*

### 性能基准（非 AC，移至 tests/performance/）

**PERF-1** 场景 `active_colliders = 100`（最坏布局）时，经空间网格宽相后每逻辑帧窄相检测数 ≤ `max_checks`（见 Formula 3）。以基准测试记录：参考机型、最坏布局、帧窗、p95/p99 分位。**不**作为墙钟 AC（原 AC8「<0.5ms/帧」是墙钟断言，违反 coding-standards 禁时间断言、CI 必 flake，故降级为性能基准）。

## Open Questions

以下此前登记的问题已由架构攻坚（2026-07-21）裁决：

- **同帧多命中/多目标最近命中如何确定性裁决？** — 已解决（见 ADR-003 / 议程 D12 与本文 Edge Cases）：采用攻击者中心到目标中心欧氏距离，等距取最小实体 ID；替换不可复现的"碰撞检测顺序"。
- **Formula 3 每帧检测预算量纲无效、AC8 墙钟断言？** — 已解决（见 ADR-001 / 机械修复 #2）：替换为 `available_ms=fb×ccf`、`max_checks=available_ms/cost_per_check` 真实代价模型，指定空间网格宽相，AC8 降级为 tests/performance 基准。
- **攻击活跃窗口用 ms 还是帧？** — 已解决（见 ADR-001 / D1）：全部逻辑时序以固定 60 Hz 逻辑帧计，`attack_collider_active_frames` 取自 animation 活跃帧。
- **拾取提示"重叠未按键"无事件机制、target 与实际拾取物可能不一致？** — 已解决（见 ADR-002 / D10）：碰撞检测为拾取目标 owner，发布 `PICKUP_TARGET_CHANGED`，与 `onPickup` 同源。
- **环境机关致死归属？** — 已解决（见 ADR-002 / D8）：机关致死裁决路由至已拥有致死权的战斗系统（可被无敌帧闪避）；Hazard 组行为与 AC 延后至 Vertical Slice 随环境机关系统落地。

**仍待非本系统裁决（已指派 owner）：**
- 身体推挤能否把实体推入 Hazard 致死（有意击杀向量 vs 禁止）——支柱级创意决策，随 Hazard 组于 Vertical Slice 由 game-designer/CD 裁定（见 D8）。
- 武器撞击环境机关的耐久信号源（Player Attack×Static/Hazard 目前为 ❌，不产生撞击重叠）——Hazard 组落地时与 weapon/combat owner 确认是否补 Overlap 信号（见评审 Recommended 10）。
