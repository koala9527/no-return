# 动画系统

> **Status**: Revised — 架构攻坚 2026-07-21
> **Author**: User + Claude Code
> **Last Updated**: 2026-07-21
> **Implements Pillar**: 一刀生一刀死（动画即预告，战斗可读性载体）、没有锁定（8 方向朝向表现）、水墨写意（斩杀凝固 / 背景静止人物高速）
> **技术路线**: 逐帧精灵表（sprite sheet）+ 8 方向朝向集
> **架构契约**: 本 GDD 已按 6 份 Accepted ADR（2026-07-21，用户"全按推荐"拍板）修订。核心传播：帧钟/顿帧作用域/telegraph 确定性（ADR-001）、事件唯一发布者与结算权威（ADR-002）、`getActionStateView()` 原子快照与连续朝向向量（ADR-003）、severity 30/10 单一枚举（ADR-004）、死亡镜头 shake vs 凝止（ADR-005）。动画为纯表现消费者，仍不拥有任何权威数值。
> **Creative Director Review (CD-GDD-ALIGN)**: APPROVED 2026-07-17 — 支柱对齐极强（CD 评"最强之一"）；反支柱"你不会成长得越来越强"被主动防御；两项 CONCERNS 已修复（C1 死亡对称性 AC-HD-10 / C2 slow_mo_ratio 反支柱约束标注）

## Overview

动画系统是《无归》的表现层引擎，负责把玩家控制系统与敌人 AI 的抽象动作状态，翻译成屏幕上每一帧可见的角色姿态。在一款没有血条、一击定生死的游戏里，动画不是装饰——它是玩家赖以活命的信息来源。敌人抬刀的那一帧、刀锋进入活跃判定的那一帧、你闪避无敌的那一帧，全部由这个系统渲染成清晰、可预测、逐帧对齐的画面。

该系统管理四个核心职责：
1. **状态到动画的映射** — 消费玩家控制/敌人 AI 的当前状态与动作（Idle/Moving/Attacking/Blocking/Parrying/Dodging/Disabled），选择并播放对应的精灵序列帧
2. **8 方向朝向表现** — 根据实体朝向（俯视角八方向）选择正确朝向的精灵集；在"没有锁定"的设计下，朝向必须一眼可读
3. **帧对齐（Frame-Sync）** — 动画的启动/活跃/硬直分段必须与动作状态机的帧计数逐帧对齐，尤其"活跃帧"要有不可误读的视觉标志——这是战斗公平性的生命线
4. **生死表现与顿帧** — 渲染受击/死亡动画，并在斩杀瞬间执行 hit-stop（顿帧凝固），呼应"斩杀瞬间画面凝固、音乐戛然而止、只剩刀鸣"的美术支柱

动画系统本身不裁决命中、不消耗耐久、不读取输入——它是一个纯粹的**表现消费者与视觉可读性层**。它订阅玩家控制系统的 `PLAYER_ACTION_STARTED`、战斗系统的 `ENTITY_KILLED`/`PLAYER_DIED`，读取武器系统的当前武器（决定播放哪套武器动画）与耐久档位（决定刀刃裂纹外观），并向相机/视觉效果系统提供顿帧时机的锚点。

在"一刀生一刀死"和"没有锁定"的双重设计下，动画的绝对准则与战斗系统一致：**公平与可读**。玩家每一次死亡都必须能从画面上回溯"我为什么死"——是没看懂敌人抬刀的预告，还是自己出刀的硬直被抓。动画一旦与判定帧错位、朝向表现一旦含糊，摧毁的就是整个游戏赖以成立的信任。

**技术实现将在架构阶段通过 ADR 记录。**

## Player Fantasy

**动画是敌人递给你的唯一一句话。**

你活下来，靠的不是手快，是**看得懂**。守卫的肩先沉了半寸，刀锋才刚要抬起——就在那一帧，你已经知道他要往哪儿劈、什么时候落。第一次照面你读不懂，你死；第十次，你的眼睛替你先出了刀。在这个没有锁定、没有血条的世界里，屏幕上没有数字告诉你危险，只有他的身姿：抬刀的预告、探身的方向、收势的破绽。动画就是敌人开口说的话，读懂的人活，读错的人死。

而当你动起来，背景几乎静止了——风不动，尘不落，整幅画卷屏住呼吸，只有你和他在电影般的高速里交错而过。你的每一个动作都干净利落到近乎无声，快得像一道墨迹甩过宣纸。

最后你记住的，是它停下的那一帧。刀落，音乐戛然而止，画面凝固成一幅水墨——黑与红悬在留白里，只剩一声刀鸣久久不散。那一刻你不欢呼，你在呼吸。你知道这一帧是你挣来的：早半拍你还没看清，晚半拍，凝固的就是你自己。

## Detailed Design

### Core Rules

**1. 系统定位：纯表现消费者**
动画系统不拥有任何权威数值。所有帧数、朝向、命中方位、顿帧时长都从上游所有者（玩家控制/敌人 AI/战斗/武器）**读取**，绝不复制或重新定义。它读状态、渲染画面，仅此而已。这条是所有其他规则的地基——防止数值漂移。

**2. 状态→动画选择规则**
每渲染帧，动画从一个确定性元组解析出唯一精灵片段：
```
clipKey = weaponSet · motionKey · phase · facingOctant
  weaponSet    ∈ {long_saber, short_knife, dual_blades, spear, heavy_saber, empty_hand, <hidden_id>}
  motionKey    = action(普攻/重斩/冲刺斩/格挡/弹反/闪避) 若处于动作态；否则 Idle | Moving
  phase        ∈ {Startup, Active, Recovery}（动作）; {loop}（Idle/Moving）
  facingOctant ∈ {N,NE,E,SE,S,SW,W,NW}
```
- 耐久裂纹层与断裂层作为**叠加层**渲染在武器部分之上，不进入基础 key。
- **解析优先级**（源状态机已只发一个状态，此为动画侧兜底/裁决顺序）：`Death > Dodging(闪避取消硬切) > Parrying > Attacking/Blocking > Moving > Idle`。
- **缺片段兜底**（永不显示空白帧）：① 最近已绘朝向 → ② 该动作 Active 帧 → ③ 该武器 Idle，并**记录内容缺口警告**（生产期暴露缺失精灵表）。

**3. 帧同步规则（核心）——被驱动，非自计时**
动画帧是源状态机**权威逻辑帧计数器**的纯函数，绝不用独立动画时钟推进。
- **禁止**对任何战斗相关片段使用 Phaser `sprite.anims.play()` 自动推进（它跑在可变 render delta 上，会与判定帧漂移）；改为每逻辑帧计算 `frameIndex` 后 `setFrame()`。仅待机呼吸等**纯装饰循环**可用自动播放。
- **帧对应（混合策略）**：关键阶段（**活跃帧、敌人预告帧**）严格 1:1——每个逻辑帧一张唯一绘制帧，且判定生效那帧有专属姿态；非关键阶段（启动/硬直/移动/待机）允许按 `framesInPhase / phaseFrameCount` **归一化采样**复用美术。
- **固定时间步**：战斗以固定步长（60fps）模拟。渲染卡顿/掉帧时，逻辑计数器权威——恢复渲染时精灵**吸附到当前逻辑帧对应的精灵下标**（可见跳帧），**绝不允许落后于判定**。
- **活跃窗口内禁止插值/混合**（会模糊判定生效那一帧的"tell"）；仅 Idle↔Moving 移动过渡允许 2–3 帧缓动。

**4. 8 方向朝向规则**
- `octant = round(θ / 45°) mod 8`（E=0°，逆时针为正）。
- **两象限边界（22.5°）去抖**：半数偏向**上一帧象限**（迟滞 hysteresis），防近对角输入抖动闪烁。
- **朝向锁定**：Idle/Moving/Startup 阶段每帧重选象限（朝向随移动）；`isFacingLocked()` 变 true（Active 起）瞬间**冻结象限**为该帧快照值，保持到 Recovery——视觉呼应战斗系统"活跃帧不可转身砍"。

**5. 预告 / 可读性保证（公平性核心）**
- **活跃 = 唯一剪影**：活跃帧姿态必须区别于同武器的启动/硬直，且携带**唯一的全强度笔刷拖尾**（其他阶段不得渲染该拖尾）。
- **敌人预告帧锁**：敌人"蓄墨"启动片段长度**恰等于 `telegraph_frames`**（由敌人 AI 拥有，动画只读不复制），绝不压缩/拉伸；且启动姿态须向攻击落点象限倾身，让方向在 Active 前就可读。
- **最小可读帧底线** `min_telegraph_render_frames`：即使卡顿，启动+活跃保证最少渲染帧数；不足时优先显示预告姿态。
- 顿帧只在**命中已裁决后**触发，绝不在敌人启动阶段触发，因此永不吃掉预告。

**6. 顿帧 hit-stop：冻结帧钟，而非渲染器**
- 顿帧实现为**暂停相关实体的逻辑帧计数器**，而非动画独立暂停——因动画是帧钟的纯函数，冻结源时钟则动画、判定、逻辑**一起免费同步冻结**。
- **战斗请求**冻结（战斗拥有 `hitstop_kill=5f` / `hitstop_parry=8f` / `block_hitstop=3f` 等值并知道结果，唯一调用方=combat）；**冻结作用域 = 受击尸壳（victim husk）+ WORLD_VISUAL 层（背景去饱和/相机），绝不冻结击杀者或任何在场 live 实体自身的帧计数器**（见 ADR-001 D2，取代此前"攻击者与目标"的 pairwise 表述——玩家斩杀 A 时须保持 live 以便闪避第二攻击者 B）。签名级击杀定格落在 victim husk 上（见 VA-4）。
- 冻结通过 ADR-001 定义的**共享帧钟 `IFrameClock`**（`isFrozen(id)` / 冻结源栈 `GLOBAL | WORLD_VISUAL`，动画不拥有它，仅只读）实现；场景 `suspend()`、暂停菜单（`GLOBAL`）与顿帧/DeathHold（`WORLD_VISUAL`）统一为该帧钟的冻结源。冻结源在 never-frozen 的 master frame `M >= expiresAtMasterFrame` 时自动释放。
- 冲击顺序：冻结期间绝对静止；相机 `shake` 在**冻结释放那一帧**（`KILL_FREEZE_EXIT`，见 ADR-001）触发（顿挫与冲击不重叠）。动画/战斗以 `KILL_FREEZE_EXIT` 作为相机/VFX 订阅锚点。
- 单位统一为**帧 @60fps**（ADR-001 D1 定帧为规范单位，ms 仅在相机/HUD 渲染边界转换）。

**7. 生死表现：逻辑死与视觉死解耦**
一击必杀下裁决不能等动画，故拆为：**逻辑死是瞬时数据标记，视觉死是在"尸壳"上播放的时间线**。
- 实体生命周期：`Alive → Dead(逻辑死，仍渲染) → Despawned`。致命命中瞬间战斗翻 Dead 标记（移出裁决、禁判定、停 AI）并发 `ENTITY_KILLED`/`PLAYER_DIED`，**但不销毁精灵**。
- **死亡片段**按战斗的 `direction`（frontal ≤60° / flank 60–120° / backstab >120°）× 死者冻结象限选择：背刀=背刺倒地，正面=面朝倒下——姿态本身佐证"我为什么死"。
- **死亡四步序列**（对称是锁定规则；对称范围见 ADR-005 D28——除 shake 外逐节拍对称）：① 入体定格（顿帧 `hitstop_kill=5f`，方位可读关键帧，`f0` 触发 `KILL_FREEZE_ENTER`）+ **同帧 `f0` 音乐硬切静默 + 刀鸣起** → ② `f5` 冻结释放帧（`KILL_FREEZE_EXIT`）：**敌死触发相机 shake**（**玩家死为凝止无 shake**，见 ADR-005 D28）→ ③ 化墨归白（剪影碎为飞白墨点散入留白，确定帧数见 AC-HD-10）→ ④ 去饱和→回色（"一条命被花掉"，确定帧数见 AC-HD-10）。**注：音乐硬切/刀鸣绑 `f0`（`KILL_FREEZE_ENTER`），shake 绑 `f5`（`KILL_FREEZE_EXIT`），二者绝不打包同帧——否则"刀落即静默"晚 5 帧毁签名同时性。**
- 动画发 `DEATH_ANIM_COMPLETE`；**销毁/场景切换由场景管理决定**（因"胜利优先于死亡"须由它裁决）。
- **无受击硬直反应**（任何干净命中即致死）；唯二非致死反应：弹反后敌人 Stagger（时长 = 上游 `parry_counter_stun`）、格挡成功的 2–3 帧冲击顿姿（Blocking 上的叠加姿态）。

**8. 武器切换与耐久裂纹**
- **原子切换**：整套武器动画集仅在 locomotion 边界（Idle/Moving）切换，**绝不在动作中途**。
- `WEAPON_BROKEN` 若在动作 Active/Recovery 触发：以断裂武器渲染完当前 Recovery，在断裂帧播**碎裂叠加层**，回到 Idle/Moving 时切 `empty_hand`。
- **裂纹叠加层**：按武器系统的 `durability_current/durability_max` 比例映射裂纹档（数据驱动的 tint/贴花叠加，非新基础表），任意帧切换、无中断；`setTint` 仅做临断红色脉冲预警（乘算，画不出裂纹线）。
- **空手集**只含移动/闪避/拾取片段，无攻击/格挡/弹反（呼应玩家控制空手禁用），这些态空手时不可达。

### States and Transitions

动画状态与玩家控制 1:1 镜像（AI 实体则镜像敌人 AI），动画**无独立转换**——跟随源状态机，仅有下列打断规则：

| 动画状态 | 镜像源 | 进入自 | 可被打断 |
|---------|--------|--------|---------|
| **Idle** | Idle | Moving、任意 Recovery 结束、Parrying/Dodging 结束 | Moving, Attacking, Blocking, Dodging |
| **Moving** | Moving | Idle、Dodging 结束 | Idle, Attacking, Blocking, Dodging |
| **Attacking**(Startup/Active/Recovery) | Attacking | Idle, Moving | **Dodging（硬切，任意阶段）**、Death |
| **Blocking**(持续) | Blocking | Idle, Moving | Parrying, Dodging, Death |
| **Parrying** | Parrying | Blocking（parry_window 内） | 仅 Death → 否则 → Idle |
| **Dodging**(Startup/i-frame/Recovery) | Dodging | 任意状态 | 仅 Death |
| **Disabled/Death** | Disabled | 任意状态（被杀） | 仅场景拆卸 |

**打断规则：**
```
任意动作片段 ──[PLAYER_DODGED]──→ Dodging   // 硬切，无混合；从被打断姿势"撕裂"迸出残影（残影种子=被打断帧的快照，零新美术）
任意状态 ──[自身 ENTITY_KILLED/PLAYER_DIED]──→ Death   // 覆盖一切，含 Dodging
Blocking ──[PLAYER_PARRIED]──→ Parrying ──→ Idle
Attacking(Recovery 结束 + 缓冲输入)──→ 下一 Attacking   // 源驱动，动画只重新 key
```
- 闪避取消是**硬切**（无交叉淡入）——须读作瞬间脱离；70% 透明残影是无歧义的无敌帧提示。
- **敌人镜像**：Idle/Alert/Approach→locomotion；Attack(telegraph=Startup/Active)→攻击片段（规则5）；Defend→Blocking/Parrying；Stagger→弹反硬直片段；Death→死亡序列。

### Interactions with Other Systems

**事件 vs 轮询（混合）——事件锁存"发生了什么变化"，轮询读"你在其中的哪一点"：**

| 读取 | 方式 | 用途 |
|------|------|------|
| `PLAYER_ACTION_STARTED` | 事件 | 选片段并复位到帧 0 |
| `PLAYER_DODGED` | 事件 | 触发闪避片段 + 残影种子 |
| `PLAYER_PARRIED` | 事件 | 弹反白环闪 + 抽色帧 |
| `ENTITY_KILLED`/`PLAYER_DIED` | 事件 | 死亡片段 + 顿帧路径 |
| `facing` | 每帧轮询 | 8 向选集（侧锋墨扫瞄准反馈需实时）；`facing` 为**连续单位向量**（见 ADR-003 D12），动画本地量化+迟滞为象限 |
| `phase` + `framesInPhase`/`phaseFrameCount` | 每帧轮询 | **承重轮询**：驱动帧下标；事件丢失也绝不使时间点错位 |
| `invincible` | 每帧轮询 | 70% 透明切换 |
| 武器 `severity` 枚举 | 事件（`DURABILITY_CHANGED`）| 裂纹叠加档；消费 `getDurabilitySeverity()`→{healthy/worn/critical}（**不再轮询 `durability_tier`——那是耐久上限倍率非磨损比**；阈值 30/10 由武器单源拥有，见 ADR-004 D18） |

**消费接口（上游提供）：**
| 系统 | 接口 | 说明 |
|------|------|------|
| **玩家控制/敌人 AI** | `getActionStateView()` → {state, action, phase, framesInPhase, phaseFrameCount, facing, invincible} 的**原子快照**（`facing`=连续单位向量；契约见 ADR-003，为**新增方法、可加性交付**，不改被冻结的现有 3 签名） | 单次读取保证同一逻辑帧、无撕裂、可测试 |
| **武器系统** | `getCurrentWeapon()`（含 id + 身份轴）+ `getDurabilitySeverity()`→severity 枚举（替代旧名 `getEquippedWeapon()`/`durability_tier`，见 ADR-004 D18） | 独立于动作视图，随拾取变化 |
| **战斗系统** | 订阅 `ENTITY_KILLED`/`PLAYER_DIED`（唯一发布者=combat，见 ADR-002）；读 `direction`（frontal/flank/backstab）；`requestHitStop(result, victimId)` 由战斗调用（动画不自调，见 ADR-001 D2） | 死亡片段方位 + 顿帧时长来源 |
| **共享帧钟 `IFrameClock`**（ADR-001） | `isFrozen(id)`、`localFrame(id)`、冻结源栈（`GLOBAL`/`WORLD_VISUAL`） | 顿帧/暂停/suspend/DeathHold 统一冻结 |

**暴露接口（下游消费）：**
- `getAttachPoint(socketId)` → 世界坐标插槽（`weaponTip / weaponBase / handAnchor / bodyCenter`），供刀光 VFX 与**死亡方位锚**（起笔重墨落点=刀刃入体点）帧精确定位。
- `getCurrentFrameSnapshot()` → {textureKey, frameName, transform, tint, alpha}，供残影/VFX 克隆当前帧为减 α 剪影（零新美术）。
- `DEATH_ANIM_COMPLETE` 事件 → 场景管理据此裁决销毁/切场景。
- 相机所需极少：`isFrozen()`（读自 HitStopService）+ `shake()`（由战斗触发）。

**依赖缺口（契约已定，交付待实现）**：玩家控制此前仅公布 `getCurrentAction()/getFacing()/isInActiveFrames()`，不足以驱动帧锁动画。ADR-003 已裁定**可加性扩展** `getActionStateView()`（含 phase/framesInPhase/facingLocked，`facing`=连续向量）而不改被冻结的现有 3 签名；帧计数器冻结契约由 ADR-001（`IFrameClock` 逐实体 `localFrame(id)`/`isFrozen(id)`）定义；敌人 AI 对等只读快照见 ADR-003。契约已解锁，惟具体交付仍待 player-control / enemy-ai 实现（见 Dependencies 与 Open Questions Q1）。

**发布事件：** `DEATH_ANIM_COMPLETE`

## Formulas

> 说明：动画系统是纯表现消费者，真正**拥有**的公式极少。上游时序值（帧数、顿帧、预告帧）由各所有者拥有，动画只读不复制。下列 F1–F3 为动画拥有；F4 为消费查表（数值属 combat）。

### F1 — 8 方向象限选择（带迟滞）

`octant = round(θ / 45°) mod 8`（E=0, 逆时针；`0=E,1=NE,2=N,3=NW,4=W,5=SW,6=S,7=SE`）
迟滞去抖：`Δ(a,b) = ((a−b+180) mod 360) − 180`

```
o_new = o_prev              若 |Δ(θ, 45·o_prev)| ≤ 22.5 + octant_hysteresis_bias
      = round(θ/45) mod 8   否则
```

| 变量 | 符号 | 类型 | 范围 | 说明 |
|------|------|------|------|------|
| 朝向角 | θ | float | [0°,360°) | 每帧读自 `getActionStateView().facing`（连续单位向量，见 ADR-003 D12）；`θ = atan2(facing.y, facing.x)` 归一到 [0,360)。**退化守卫**：零向量（`|facing|≈0`）→ 沿用上次非零 θ，否则回落 `spawn_default_octant`（不产生 NaN） |
| 上一象限 | o_prev | int | {0..7} | 动画侧保留状态 |
| 迟滞偏置 | octant_hysteresis_bias | float | [2°,10°]，默认 5° | 动画拥有；边界额外余量 |

**输出范围：** 离散 {0..7}。bias→0 退化为纯最近（闪烁回归）；bias→22.5° 象限永不释放（死锁），故安全上限 10°。首帧无 o_prev 时直接取最近。
**示例：** bias=5°, o_prev=E(0)。θ=24°：|Δ(24,0)|=24≤27.5 → **保持 E**（不闪）；θ=28°：28>27.5 → **切 NE**。

### F2 — 阶段→精灵帧映射（混合）

```
分支 A — 关键阶段（活跃帧、敌人预告）：严格 1:1
    spriteFrame = framesInPhase
    不变式：drawnFrameCount == phaseFrameCount

分支 B — 非关键阶段（启动/硬直/Idle/Moving）：归一化采样
    spriteFrame = clamp(floor(framesInPhase / phaseFrameCount × drawnFrameCount), 0, drawnFrameCount−1)
```

| 变量 | 类型 | 范围 | 说明 |
|------|------|------|------|
| framesInPhase | int | [0, phaseFrameCount−1] | 本阶段已过逻辑帧（源拥有） |
| phaseFrameCount | int | [1,∞) 典型 3–24 | 阶段逻辑帧长（源拥有，如 telegraph_frames/dash_active_frames） |
| drawnFrameCount | int | [1,∞) 典型 2–8 | 该片段绘制帧数（动画/美术拥有） |
| spriteFrame | int | [0, drawnFrameCount−1] | 输出，传给 `setFrame()` |

**输出范围：** [0, drawnFrameCount−1]。关键阶段因不变式恒在范围内、每逻辑帧一专属姿态（"tell" 落在自己帧）；不变式被违反 = **构建期内容错误**（不在运行时 clamp 掩盖）。drawnFrameCount=1 → 全阶段静态复用。
**示例：** 预告 phaseFrameCount=18→drawnFrameCount=18, framesInPhase=7 → spriteFrame=7（不拉伸）。硬直 phaseFrameCount=12, drawnFrameCount=4, framesInPhase=9 → floor(9/12×4)=3。

### F3 — 最小预告渲染底线（可读性，仅渲染侧，不改逻辑）

`keyPose[i] = round(i·(W−1)/(m−1))`, i=0…m−1；约束 `m ≤ W`（W<m 时 m:=W）
卡顿时：logic 处于预告窗口，维护游标 i；`framesInPhase ≥ keyPose[i]` → 绘 `keyPose[i]` 并 i++（拒绝直接吸附到 Active），否则正常吸附到 framesInPhase。

| 变量 | 类型 | 范围 | 说明 |
|------|------|------|------|
| W (telegraph_frames) | int | 每攻击 | **源拥有（敌人 AI）**，只读 |
| min_telegraph_render_frames | int | [4,8] 默认 6，钳 ≤ W | **动画拥有**，最少必显预告姿态数 |
| R_startup | int | [0,∞) | 预告窗口内实际渲染次数 |
| N_shown | int | [0, m] | 输出保证 = min(m, R_startup) |

**输出保证：** N_shown = min(m, R_startup) 个均匀分布的预告姿态，升序绘于 Active 前。无卡顿时退化为 F2 分支 A（全保真）；严重卡顿仍显 R_startup 个可读姿态而非一闪即到 Active；构造上渲染不晚于 logic 进入 Active 收敛到 Active 姿态，判定帧永不落后。
**示例：** W=12, m=6 → keyPose=[0,2,5,7,10,11]。卡顿后 framesInPhase=8、i=1：8≥2 → 绘第 2 帧（非第 8）→ 逐次绘 5,7,10,11 收敛。仅 3 次渲染 → 显 {0,2,5}，N_shown=3。

### F4 — 顿帧时长（消费查表，动画不拥有数值）

`freezeDuration = hitstop[result]`

| result | freezeDuration（帧 @60fps） | 拥有者 |
|--------|--------------------------|--------|
| KILL | `hitstop_kill` = 5 | combat-system（已注册） |
| PARRY | `hitstop_parry` = 8 | combat-system（已注册） |
| BLOCK | `block_hitstop` = 3 | combat-system（**已具名注册于 entities.yaml**，见 ADR-004） |
| WHIFF | 0 | 无冻结 |

应用（动画是纯消费者，不存数值、不自调冻结）：**由 combat 调用 `requestHitStop(result, victimId)`**（见 ADR-001 D2 / Dependencies 表）——combat 拥有结果并按注册值 push 一个 `{scope:'WORLD_VISUAL', entityIds:[victimId], expiresAtMasterFrame: M+frames}` 冻结源；**作用域=受击尸壳+WORLD_VISUAL，绝不含攻击者**。动画仅响应帧钟冻结（`IFrameClock.isFrozen`）。相机 shake 在释放帧 `KILL_FREEZE_EXIT`（= `expiresAtMasterFrame`）触发，绝不与冻结重叠。

**输出范围：** 离散 {0,3,5,8} 帧。非计算/插值，纯查表；combat 改注册值时动画行为自动跟随、零改动——即预期解耦。
**示例：** result=PARRY → freezeDuration=hitstop_parry=8 → combat 冻结 victim husk（+WORLD_VISUAL）8 帧、攻击者保持 live，第 9 帧（`KILL_FREEZE_EXIT` 释放）触发相机 shake。动画从未存过"8"，它来自 combat。

### 动画拥有的调参默认值

| 值 | 默认 | 安全范围 | 效果 |
|----|------|---------|------|
| `octant_hysteresis_bias` | 5° | 2–10°（硬上限 <22.5°） | 象限边界防抖硬度；过高朝向迟钝/死锁，过低闪烁 |
| `min_telegraph_render_frames` | 6 | 4–8，恒钳 ≤ telegraph_frames | 卡顿下预告可读底线；越高保证越多但耗渲染落后预算 |
| `drawnFrameCount`（关键阶段） | = phaseFrameCount | 必须相等（不变式，构建期校验） | 保证活跃/预告 1:1 保真 |
| `drawnFrameCount`（非关键阶段） | 2–4（动作）/ 4–8（循环） | ≥1 | 非战斗关键阶段的美术复用密度，永不影响判定 |

## Edge Cases

> 决策：顿帧作用域由 ADR-001 D2 裁定——**冻结受击尸壳（victim husk）+ WORLD_VISUAL 层，绝不冻结击杀者/在场 live 实体自身**（取代此前 `hit_stop_scope=pairwise` 的"攻击者+目标"表述）。玩家斩杀 A 时保持 live 以闪避第二攻击者 B（多敌闪避公平漏洞由此闭合）；背景本就近乎静止，视觉上已达"凝固"。

**同时性 (Simultaneity)**
- **若 双方同一逻辑帧互杀**：单次 KILL 冻结 = max(5,5)=5f（绝不相加）；同帧双死的裁决/tie-break 由 combat 拥有（`mutual_kill_window`，见 ADR-002 D7），动画只消费结果；两支死亡剪辑各 key 自身冻结象限、两具尸壳各被 WORLD_VISUAL 冻结；**攻击向量方位必须在双方翻 Dead 前于冻结首帧快照**（否则位置/朝向失效无法再算）；相机 shake 于 release 帧只触发一次。
- **若 同帧收到两个不同时长 hit-stop**：取 max，不累加、非"最后写入胜"；shake 取最强事件（KILL>PARRY>BLOCK）。
- **若 KILL 落在进行中的冻结内**：新 KILL 将剩余冻结延长为 max(remaining,5)，不叠加。
- **若 parry 与 kill 同帧同实体对解算**：PARRY 优先（防御先行），入伤被否定；冻结 = max(8,5)=8f。⚑ 上游契约：combat 须保证 parry-before-damage 固定解算序。
- **若 WEAPON_BROKEN 与击杀同帧**：击杀 Active 仍渲染完整武器，shatter 延到 Recovery 入帧。

**打断竞态 (Interrupt races)**
- **若 dodge-cancel 恰落在 Active hitbox live 帧**：语义由 ADR-003 D14 裁定——**取消即时、立即关闭已生效 hitbox（闪避=纯逃生）**；张力靠 `dodge_cooldown` 稀缺 + 前 3 帧非无敌维持，而非延迟生效。**动画移除此前的 +1 帧规则与 `dodge_cancel_latency_frames` 所有权**（该值决定 hitbox 是否结算，属 combat/player-control 权威，非动画所有）。动画侧只做硬切残影。
- **若 dodge-cancel 到达时正处冻结**：按 ADR-001 D2，击杀者自身不被冻结（顿帧只冻 victim husk+WORLD_VISUAL），故玩家击杀 A 时闪避 B 立即生效、无须缓存；缓存仅在 `GLOBAL` 冻结（暂停/suspend/DeathHold）下发生，release 后按输入缓冲消费。残影从中断姿势播种。⚑ 缓冲窗口 `cancel_input_buffer_frames`（对齐输入系统 150ms 缓冲）。
- **若 PLAYER_DIED 发生在 dodge i-frame 剪辑中**（来自无视 i-frame 的环境/系统性死亡）：死亡覆盖硬切；死亡象限 = 死亡帧冻结象限。⚑ 上游契约：须定义 dodge 的 facing 来源（建议 = 闪避位移方向）。
- **若 死亡事件到达时已有死亡剪辑在播（double-kill）**：忽略第二次，husk 继续第一支剪辑不重选；第二次 KILL 的冻结仍按 max 参与。

**帧同步病理 (Frame-sync)**
- **若 单次渲染卡顿跨越整个动作**：只按当前逻辑帧 `setFrame` 采样最终姿势，不补播中间帧；但敌人 telegraph 受 `min_telegraph_render_frames` 保护。⚑ 上游契约澄清：telegraph 阶段须做**软逻辑节流**（逻辑推进速度 ≤ 最小渲染帧），否则卡顿越过 telegraph 后 floor 无从补绘。
- **若 后台切回产生巨大 delta**：固定步长 + 追帧上限防 spiral；超出直接对齐当前。⚑ 新调参 `max_catchup_frames`，建议 `PAUSE_ON_BLUR=true`。
- **若 挂起期间到达事件**：入队，resume 后处理；hit-stop 从 resume 起计，shake 延到 resume 后 release 帧。
- **若 framesInPhase 越界（上游 bug）**：clamp 到 phaseFrameCount−1（保持末帧），绝不 wrap/越界读；dev 构建 assert。

**朝向 / 武器 / 空手**
- **若 首帧 facing 恰压 22.5° 边界且无先前象限**：确定性回落 `spawn_default_octant`（顶视建议朝下 South），不随机。⚑ 新调参 `spawn_default_octant`。
- **若 一帧内真实 180° 转向跨两边界**：允许直接跳象限（5° 迟滞只抑制单边界小幅振荡）。
- **若 武器在 killing blow 的 Active 中段断裂**：该击 Active+Recovery 全程渲染完整武器（动作原子性），shatter+empty_hand 仅在回 Idle/Moving 时切。
- **若 拾取恰在剪辑需要新集的同帧完成**：武器集只在 Idle/Moving 边界原子交换，动作中拾取 → 交换延后，进行中剪辑续用旧集。
- **若 拾取与 WEAPON_BROKEN 同帧于 Idle/Moving 边界**：pickup 覆盖 broken（你此刻已持新武器）；若拾取的与断裂的是同一集 → 走 empty_hand。⚑ 需"pickup 覆盖 broken"优先级契约。
- **若 隐藏武器缺 anchor 条目**：该帧抑制武器渲染（不可见）而非 0 偏移悬浮；dev assert。⚑ anchor 表完整性进 CI。
- **若 耐久 tier 一帧跨两阈值**：crack overlay 直接跳到最终更差 tier，跳过中间态。

**内容缺口 (Content gaps)**
- **若 运行时缺 (weapon,action,octant) 精灵表**：回退链 镜像相邻象限 → 最近已授权象限 → 该 action 默认象限 → magenta 占位+assert；**绝不崩溃**。⚑ 资产完整性 gate 进 CI。
- **若 缺罕见 direction×octant 死亡剪辑**：回退该象限 frontal 死亡 → 通用死亡；逻辑死不受影响。
- **若 telegraph 的 drawnFrameCount ≠ telegraph_frames（1:1 不变式被违反）**：运行时降级为 normalized-sample 保命 + 响亮 assert；⚑ 该不变式违反应为 **CI ship-blocking**。

**尸壳生命周期 (Death husk)**
- **若 husk 死亡剪辑仍在播时场景切换/卸载**：scene-management 立即强制 despawn，跳过剩余帧；死亡剪辑完成是 best-effort，**绝不阻塞转场**。
- **若 camera-follow 目标刚死亡**：follow 在实体翻 Dead 瞬间解绑（非 husk despawn 时），回落"保持最后位置"或移交玩家。⚑ camera 契约 detach-on-Dead-flip。
- **若 另一实体触发的 hit-stop 期间存在正在播死亡剪辑的 husk**：按 ADR-001 D2 的 `WORLD_VISUAL` 作用域，只有该次命中的 victim husk 被冻结；非当事方 husk 继续推进其死亡剪辑，不被冻结。
- **设计意图声明**：KILL 冻结期间 husk 定格在死亡剪辑 f0（冲击定格姿势），shake 于 release 触发后剪辑才推进——**顿帧天然落在最有力冲击姿势上，是特性非 bug**。

**跨类别交叉**
- **若 hit-stop 在敌人 telegraph 阶段中途开始**：telegraph 的 `min_telegraph_render_frames` 渲染下限随时钟一并冻结，release 后继续，不消耗 floor 配额——防止顿帧"偷走"可读性帧。

## Dependencies

**上游硬依赖（动画消费，无它不可运作）：**

| 系统 | 接口/数据流 | 硬/软 | 状态 |
|------|------------|-------|------|
| **玩家控制系统** | `getActionStateView()`（state/action/phase/framesInPhase/phaseFrameCount/facing/invincible 原子快照，`facing`=连续向量）；订阅 `PLAYER_ACTION_STARTED`/`PLAYER_DODGED`/`PLAYER_PARRIED`/`PLAYER_DIED`（后者唯一发布者=combat，见 ADR-002） | 硬 | ✅ 契约已定（ADR-003 可加性新增，不改冻结的 3 签名）；交付待实现 |
| **敌人 AI 系统** | 对等只读快照（AI 实体状态/相位/朝向，见 ADR-003）；`telegraph_frames` 的所有者，动画只读 | 硬 | ✅ 契约已定（ADR-003）；交付待实现 |
| **武器系统** | `getCurrentWeapon()`（id + 身份轴）+ `getDurabilitySeverity()`→severity 枚举（见 ADR-004 D18）；订阅 `WEAPON_BROKEN`（碎裂锚点由动画本地经 `getAttachPoint` 派生，无需武器带位置载荷） | 硬 | ✅ 已 Designed（公布 `getCurrentWeapon`/`getDurabilitySeverity`） |
| **战斗系统** | 订阅 `ENTITY_KILLED`/`PLAYER_DIED`；读 `direction`（frontal/flank/backstab）；`requestHitStop(result, victimId)` 由 combat 调用（唯一调用方）；`hitstop_kill/parry/block_hitstop` 数值来源 | 硬 | ✅ 已 Designed |
| **共享帧钟 `IFrameClock`**（ADR-001） | `isFrozen(id)` + `localFrame(id)` + 冻结源栈（顿帧/暂停/suspend/DeathHold 统一） | 硬（共享基础设施） | ✅ **ADR-001 已 Accepted** |

**下游依赖（依赖动画的系统）：**

| 系统 | 动画提供 | 硬/软 | 状态 |
|------|---------|-------|------|
| **视觉效果系统** | `getAttachPoint(socketId)`（weaponTip/weaponBase/handAnchor/bodyCenter）；`getCurrentFrameSnapshot()`（残影零新美术） | 硬 | 未设计（Vertical Slice） |
| **相机系统** | `isFrozen()`（经 `IFrameClock`）；**detach-on-Dead-flip** 契约（见 ADR-005）；死亡镜头 shake 归属见 ADR-005 D28 | 软 | ✅ 已 Designed（detach 规则见 ADR-005） |
| **场景管理系统** | `DEATH_ANIM_COMPLETE` 事件门控 despawn/转场 | 硬 | ✅ 已 Designed |
| **HUD 系统** | 裂纹叠加为动画所有；HUD 的耐久条读同一 `durability_current/max` | 软 | 未设计（MVP 下一个） |

**双向一致性动作项：**
- 玩家控制 GDD 交互表已列"动画系统"，但须将其**发布接口从 3 个扩展为 `getActionStateView()`** 并新增帧计数器冻结契约 → 记入 Open Questions。
- 敌人 AI GDD 须新增对等只读接口条目。
- 相机 GDD 须补 `detach-on-Dead-flip`。
- 武器 GDD 须明确公布 `getDurabilityTier()`。

**发布事件：** `DEATH_ANIM_COMPLETE`（场景管理消费）

## Tuning Knobs

**动画拥有的调参（可在配置中调，无需改代码）：**

| 旋钮 | 默认 | 安全范围 | 影响 / 越界后果 | 交互 |
|------|------|---------|----------------|------|
| `octant_hysteresis_bias` | 5° | 2–10°（硬上限 <22.5°） | 象限防抖硬度。过高朝向迟钝/死锁；过低边界闪烁 | 与 8 向选集耦合 |
| `min_telegraph_render_frames` | 6 | 4–8，恒钳 ≤ `telegraph_frames` | 卡顿下预告可读底线。过高耗渲染落后预算；过低卡顿时预告不可读 → 不公平 | 受敌人 AI `telegraph_frames` 上限约束 |
| `hit_stop_scope` | `pairwise` | {pairwise, global} | 斩杀顿帧作用域。global=全屏子弹时间但多敌时打断他人预告 | 与相机/VFX 冻结协调 |
| `dodge_cancel_latency_frames` | 1 | 0–2 | 闪避取消生效延迟。0=更跟手但"免费命中+闪避"歧义风险 | ⚑ feel，需 game-designer 确认 |
| `cancel_input_buffer_frames` | 9（~150ms） | 6–12 | 冻结期缓存取消输入的窗口。过短冻结中输入丢失 | 对齐输入系统 150ms 缓冲 |
| `max_catchup_frames` | 5 | 2–8 | 巨大 delta 时追帧上限，防 spiral-of-death。过高卡顿后瞬移 | 配合 `PAUSE_ON_BLUR` |
| `PAUSE_ON_BLUR` | true | {true,false} | 失焦即暂停逻辑时钟。false 则后台回来大跳帧 | — |
| `spawn_default_octant` | South（朝下） | 8 向枚举 | 无先前朝向时的确定性回落。影响出生/复位朝向 | — |
| `weapon_shatter_overlay_duration` | 12f | 6–20f | 断裂碎裂特效时长。纯观感 | 呼应"归于纸面"VFX |
| `crack_tier_thresholds` | [66%, 33%] | 各 10–90% 递减 | 裂纹档切换的耐久比例阈值（读武器耐久，阈值动画拥有）。注意区别于武器 `durability_tier` 磨损系数 | 读武器 `durability_current/max` |
| `frame_resolution` | 128×128 | 64–256 | 精灵帧尺寸。越大越清晰但吃显存（256² 约 94MB/角色，威胁 512MB 上限） | 与压缩纹理管线耦合 |
| `slow_mo_ratio` | 1（关） | 1–3（整数） | 慢动作：每 N 个固定 tick 推进 1 逻辑帧。须整数以保持帧锁 | 与固定步长耦合。**反支柱约束：一旦启用必须对称作用（含玩家死亡），且只为"致死可读性"服务，绝不作为击杀奖励的子弹时间——否则违背"你不会成长得越来越强"** |
| `max_concurrent_combatants` | 12 | 6–16 | 同屏战斗实体上限（**与战斗/AI 共享预算**，非动画独占）。约束绘制调用 | 共享预算 |

**明确不拥有（只读上游，不得复制/覆盖）：** `parry_window`(6)、`dodge_startup`(3)、`iframe_duration`(10)、`dash_active_frames`(8)（玩家控制）；`telegraph_frames`(敌人 AI)；`hitstop_kill`(5)/`hitstop_parry`(8)（战斗）；`block_hitstop`(⚑ 待 combat 认领)；`parry_counter_stun`（上游）；武器耐久数值（武器系统）。**关键阶段 `drawnFrameCount` 必须 == `phaseFrameCount`（不变式，构建期校验，非自由旋钮）。**

## Visual/Audio Requirements

> 定位声明：本节规定动画资产的**视觉语言与音频挂点**，不规定 shader/VFX 实现（归 technical-artist）、不规定音频系统架构（Vertical Slice 未设计，本节只定义**意图与触发挂点**）。所有"活跃=唯一剪影"的公平性法则（Detailed Design 规则5）在此翻译为可绘制的笔墨规格。一句话贯穿全节：**墨要说人话——每一帧的浓淡、拖尾、飞白都必须先服务可读性，再服务美感。**
> **已采纳决策**：① 新增动画事件 `KILL_FREEZE_ENTER` / `ACTIVE_ENTER` 作为音频/VFX 帧级对齐锚点；② 敌我区分采用"敌方蓄墨红晕"方案（占用"预警红"语义）。

### VA-1 姿态语言与剪影法则

**三阶段的水墨读法：**

| 阶段 | 墨相 | 笔法意图 | 拖尾 | 可读目标 |
|------|------|---------|------|---------|
| **Startup 蓄墨** | 淡墨/干笔起势，重心压低蓄力 | 慢、沉、"屏息" | **禁止任何全强度拖尾**（仅极淡重心位移虚影） | "要出手 + 往哪出"在 Active 前读到 |
| **Active 出锋** | **浓墨+飞白**，全速甩笔 | 一笔到底、不可回改的爆发 | **唯一的全强度笔刷拖尾**（在此且仅在此出现） | 一眼判定"刀锋此刻在哪、活跃帧就是这帧" |
| **Recovery 收势** | 中墨→化开，笔力衰减晕开 | 收不住的余势、露破绽 | 拖尾快速衰减为残迹（≤2 帧淡出） | 读到"他现在收不了手"的破绽窗口 |

**Active "tell" 不可误读（规则5的视觉落地，公平性生命线）：**
- **拖尾 = 阶段专属图层**，由 `getAttachPoint(weaponTip/weaponBase)` 两点驱动的刀锋轨迹绘制（VFX 消费锚点）。Startup/Recovery 帧不得渲染此层——拖尾**存在与否**本身即"活跃/非活跃"二值信号。
- **三重冗余编码**（不靠颜色单通道，照顾色觉障碍）：① 拖尾有无（形状）② 墨密度跳变（Startup 淡→Active 浓的明度阶跃）③ 剪影轮廓差异（**纯黑剪影测试**下 Active 姿态外轮廓须与同武器 Startup/Recovery 可区分）。
- **飞白 = 速度的笔触证据**：Active 浓墨拖尾内嵌飞白，密度随武器速度上升（短刀细密、重刀粗疏），只在 Active 出现。
- **活跃窗口内禁止插值**（规则3锁）——Active 每张绘制帧须是独立完成姿态，判定生效那帧要有专属"最锋利"姿态（顿帧天然落在它上，见 VA-4）。

**敌人预告（蓄墨）合法性底线：**
- 敌人 Startup 倾身方向 = 攻击落点象限（规则5），姿态有明确探身/沉肩指向落点。
- **敌方蓄墨带一抹预警红晕（玩家蓄墨不带）**——即时"这是威胁"语义 + 敌我区分（见 VA-3 红语义）。
- 预告帧背景留白须保持最干净，禁止 VFX 遮挡蓄墨轮廓。

### VA-2 八方向视觉一致性

**跨 8 象限必须锁死一致的量：** 重心高度线/着地锚点；`weaponTip/weaponBase/handAnchor` 四锚点拓扑与语义；同动作 Startup/Active/Recovery 帧数；同武器同阶段的墨密度基调。

**镜像 vs 手绘裁决（正式 ruling）：**

| 内容类别 | 裁决 | 理由 |
|---------|------|------|
| **Idle/Moving/待机呼吸/闪避位移** | ✅ **允许水平镜像**（绘 4 向镜像出 8） | 对称体态，无利手/刀弧语义 |
| **所有攻击 Active（普攻/重斩/冲刺斩活跃帧）** | ⛔ **必须逐象限手绘，禁止镜像** | 刀弧有向：镜像会让顺锋/刀刃朝向/拖尾旋向读反，摧毁"唯一 tell"可信度 |
| **Startup 蓄墨/Recovery 收势** | ⚖️ **手绘优先，可有限镜像** | 蓄墨倾身有方向语义；预算紧张时近对称姿态可镜像，须人工校验倾身指向。Active 无此豁免 |
| **格挡/弹反/死亡序列** | ⛔ **逐象限手绘**（死亡还 × frontal/flank/backstab） | 弹反白环、入体点、倒地朝向都是方位证据 |

一句话：**能镜像的都是"体态"，不能镜像的都是"有向的刀"。**

### VA-3 色彩与水墨处理

**黑红语义分工（红是稀有信号非底色）：**
- **黑（浓墨）= 一切实体**，画面默认黑白水墨——红一出现即有绝对视觉优先级。
- **红只在三种时刻出现且互不混淆**：① **斩杀红**（斩杀瞬间血溅化墨的一抹朱，最饱和、面积最小、停留最久）② **预警红**（敌人蓄墨红晕 / 武器临断 `setTint` 红脉冲，低饱和呼吸明灭）③ **环境杀机红**（属环境系统，本节仅登记语义占用防污染）。**弹反不属红时刻——为纯月白**（干净白环闪 + 抽色帧，无红；见美术圣经 §4，对齐武器系统「干净白环…无红溅」）。
- **红的面积律**：越致命越小越纯。斩杀红是"针尖上的一滴朱"，严禁大面积红底。

**留白作为主动构图**：战斗背景近乎全留白（呼应"背景几乎静止"+ pairwise 顿帧）——留白是让高速墨迹有地方甩；也是死亡归宿（化墨归白散入留白）。

**去饱和→回色（死亡第④步）**：锚在③化墨归白之后，去饱和到近纯灰短暂停留再缓回色——读作"一条命被花掉"。玩家死与敌人死同序同时长（规则7对称锁），去饱和曲线一致。⚑ 实现（全屏后处理 vs 精灵 tint）归 technical-artist；本节只锁时机、对称性、"先塌陷再回暖"曲线意图。

### VA-4 签名级斩杀定格

全游戏记忆点——"你记住的是它停下的那一帧"：
- **定格姿态**：顿帧 `hitstop_kill=5f` 落在刀刃入体冲击帧（Active"最锋利"专属姿态）；husk 定格死亡剪辑 f0。攻击者出锋定格 + 被杀者入体定格，两具剪影在留白里对峙成画。
- **起笔重墨落点 = 死亡方向锚**：`getAttachPoint` 的刀刃入体点是定格视觉重心，最浓一团墨落此，也是斩杀红出血点。视觉动线：重墨吸睛 → 拖尾引导 → 攻击者收势。
- **方位在冻结首帧快照**（Edge Cases 同时性条款）：入体点、双方冻结象限、攻击向量在翻 Dead 前锁定。
- **飞白散化（③化墨归白 ~300–500ms）**：定格保持 5 帧后（释放帧触发相机 shake），被杀剪影从入体点碎为飞白墨点，沿攻击向量反方向 + 重力扩散散入留白；粒子起点密度最高在入体点向外衰减。
- **节奏总谱（跨系统对齐点）：**
  1. `f0` 入体定格：**顿帧起** + **音乐硬切静默** + 刀鸣起（触发 `KILL_FREEZE_ENTER`）。画面绝对静止。
  2. `f5`（冻结释放帧）：**相机 shake** 触发（顿挫与冲击不重叠）+ 定格解除。
  3. `f5 → +300~500ms`：化墨归白，飞白扩散，刀鸣尾音在留白衰减。
  4. 之后：去饱和→回色。
  - 斩杀红在②~③间浮现，在留白中停留最久——玩家"挣来这一帧"的最后落点。

### VA-5 动画事件的音频需求

> 音频系统 Vertical Slice 未设计。本表定义**动画事件需要哪些声音、由谁触发**，作为音频系统未来契约挂点。约定：**动画锚定"何时响"，音频拥有"响什么/混音"。**

| 声音 | 触发挂点 | 触发方 | 音色意图 | 优先级 |
|------|---------|--------|---------|--------|
| **刀鸣** ⭐ | 死亡序列第②步 / 顿帧首帧 `f0`（新事件 `KILL_FREEZE_ENTER`） | 动画 | 单一金属刀鸣，长尾，在静默中独响 | **签名级** |
| **音乐硬切静默** ⭐ | 与刀鸣同帧 `f0`（`KILL_FREEZE_ENTER`） | 动画发信号，音频层执行 duck→cut | 戛然而止到绝对零，持续到化墨归白结束才淡回 | **签名级** |
| **挥刀破空 whoosh** | **Active 首帧**（新事件 `ACTIVE_ENTER`） | 动画 | 随武器变化：短刀尖、重刀钝、长枪撕风 | 高 |
| **武器碎裂** | `WEAPON_BROKEN` 后断裂帧（`weapon_shatter_overlay_duration=12f`） | 动画 | 兵器崩断 + "归于纸面"纸裂/墨落音 | 高 |
| **弹反成功** | `PLAYER_PARRIED` → 白环闪 + 抽色帧 | 动画消费 | 清越金石交击 + 短促滞空 | 中 |
| **格挡冲击** | 格挡成功 2–3 帧冲击顿姿 | 动画 | 沉闷钝响，比弹反闷 | 中 |
| **闪避残影** | `PLAYER_DODGED`（残影种子帧） | 动画 | 极轻布/风声，近乎无声 | 低 |
| **脚步** | Moving 循环着地关键帧（可选） | 动画 | 建议极简或省略——留白美学下过密脚步破坏"屏息" | 低/可选 |
| **相机 shake 冲击音** | 顿帧释放帧 `f5` | 相机/战斗（非动画拥有） | 低频冲击垫音，与 shake 合拍 | 中 |
| **京剧锣鼓/Boss 层** | 非动画事件 | 音频系统 | 本表仅登记，动画不触发 | — |

**给音频系统的硬约束：** ① 刀鸣与音乐硬切必须同一逻辑帧 `f0`（由 `KILL_FREEZE_ENTER` 作唯一时间源）；② 静默是内容不是 bug——音乐 cut 后沉默持续到化墨归白结束，音频系统不得用环境音填补。

### VA-6 必须先在美术圣经里定死的原则（Art-bible 前置项）

> 无美术圣经不能开始动画资产量产。⛔ = 开产前必须定，⚠️ = 首个 Boss/垂直切片前须定。

- ⛔ **墨阶标准**：浓/中/淡墨/飞白的离散明度台阶与用法（VA-1 全依赖它）。
- ⛔ **拖尾视觉规格**：形状语言、飞白密度-速度映射、衰减曲线、"全强度"量化定义（唯一 tell 的载体）。
- ⛔ **红的语义表与面积律**：四类红各自色值/饱和/面积上限/停留时长。
- ⛔ **剪影可读性标准**：纯黑填充下区分 Startup/Active/Recovery 及 8 象限朝向的验收方法（公平性美术验收闸门，应进 CI 资产 gate）。
- ⛔ **角色比例与写意体态基准**：头身比、留白与实体面积配比、高速墨迹动态夸张上限。
- ⚠️ **飞白散化粒子语汇**：飞白墨点形态/扩散/入留白消失（斩杀与武器归纸复用同一语汇）。
- ⚠️ **敌我视觉区分法则**：已定敌方蓄墨红晕；辅以轮廓/墨相细微差，不靠颜色单通道。
- ⚠️ **帧尺寸/画布/锚点规范**：`frame_resolution` 128×128 默认，四锚点画布坐标、着地线位置（决定精灵表规格与显存，须与 technical-artist 会商压缩管线）。
- ⚠️ **去饱和/回色曲线基调**：死亡第④步色彩塌陷-回暖曲线情绪基准。

**协调项**：拖尾/飞白/去饱和实现交 technical-artist 评估；新增动画事件 `KILL_FREEZE_ENTER`/`ACTIVE_ENTER` 须与 combat/animation 事件契约对齐（记入 Open Questions）。

> 📌 **Asset Spec** — Visual/Audio 需求已定义。美术圣经批准后，运行 `/asset-spec system:animation-system` 从本节产出逐资产视觉描述、尺寸与生成提示词。

## UI Requirements

动画系统**无专属 UI**。角色/武器动画均为**世界空间（world-space）表现**，不绘制任何菜单/HUD 元素。

武器耐久的可视化分两层、各有其主：
- **世界空间裂纹叠加**（动画拥有，见 VA-3 / 规则8）——刀刃上的裂纹与临断红脉冲，长在角色身上。
- **HUD 耐久条**（HUD 系统拥有，MVP 下一个待设计）——屏幕空间的数值/条形显示。

二者读**同一** `durability_current/max`（武器系统所有），互不复制。动画绝不绘制 HUD；HUD 绝不绘制世界空间特效。

## Acceptance Criteria

> 每条独立可验，QA 无需读 GDD。标注：story type（Logic/Integration/Visual-Feel/Config）、gate（BLOCKING/ADVISORY）、`[GAP]`=依赖上游 `getActionStateView()` + Frame-Clock ADR，实现前只能对 mock 快照单测，集成判定保持 RED。上游数值（telegraph_frames、hitstop_kill=5、hitstop_parry=8、block_hitstop）由上游拥有，动画只断言"读取并匹配"，不定义。

### G1 — 帧同步与确定性（公平性核心）

- **AC-FS-1 [GAP]** GIVEN 攻击 Active 阶段且 phaseFrameCount==drawnFrameCount，WHEN framesInPhase=k（k∈[0,phaseFrameCount−1]），THEN 渲染帧下标恰为 k，活跃帧间零插值。*Logic · 单测 · BLOCKING*
- **AC-FS-2** GIVEN 同一脚本化逻辑帧序列从干净状态重放两次，WHEN 驱动帧选择器，THEN 两次输出的 (textureKey,frameName) 有序列表逐字节相等，不依赖 wall-clock/delta/RNG。*Logic · 单测 · BLOCKING*
- **AC-FS-3** GIVEN 任意战斗片段播放中，THEN 该片段 `anims.isPlaying==false`（仅 `setFrame()`）；自动播放仅限装饰性 Idle 呼吸/Moving 循环。*Logic · 单测 · BLOCKING*
- **AC-FS-4** GIVEN 渲染卡顿跳过若干渲染帧而逻辑从 A 推进到 B（B>A）于 Active 窗口内，WHEN 渲染恢复，THEN 精灵吸附到逻辑帧 B（可见跳帧），且任意采样点显示下标 ≥ 当前 live 逻辑帧下标。*Logic · 单测 · BLOCKING*
- **AC-FS-5** GIVEN 参考攻击的黄金对照表（逐逻辑帧→期望精灵下标），WHEN 驱动该攻击，THEN 任一帧偏差 ≥1 即失败并报告出错帧。*Logic · 单测 · BLOCKING* —— **1 帧错位的绊线，应进 regression-suite 永久守护。**
- **AC-FS-6 [GAP]** GIVEN 非关键阶段 phaseFrameCount=P、drawnFrameCount=D，WHEN framesInPhase=f，THEN spriteFrame==clamp(floor(f/P×D),0,D−1) 且恒在 [0,D−1]。*Logic · 属性测试 · BLOCKING*
- **AC-FS-7** GIVEN 某关键阶段片段 drawnFrameCount≠phaseFrameCount，WHEN 资产校验运行，THEN 校验失败（CI ship-blocking）+ 响亮 assert；运行时可降级避免崩溃但构建不通过。*Logic/资产门 · 单测+CI · BLOCKING*
- **AC-FS-8** GIVEN 上游 bug 使 framesInPhase≥phaseFrameCount，THEN 输出 clamp 到末帧（不 wrap/不越界读），dev 构建 assert。*Logic · 边界测试 · BLOCKING*

### G2 — 状态/片段选择

- **AC-CS-1 [GAP]** GIVEN 完整快照 (weaponSet,motionKey,phase,facingOctant)，WHEN 解析，THEN 返回恰一个匹配四字段的 clipKey，对已存在片段不依赖历史。*Logic · 单测 · BLOCKING*
- **AC-CS-2** GIVEN 多状态同时符合，THEN 遵循固定优先级 Death>Dodging>Parrying>Attacking/Blocking>Moving>Idle。*Logic · 单测 · BLOCKING*
- **AC-CS-3** GIVEN 运行时缺 (weapon,action,octant) 精灵，THEN 走回退链（镜像相邻象限→最近已授权象限→action 默认象限→magenta 占位）始终返回可渲染帧 + 内容缺口警告，绝不崩溃/空白帧。*Logic · 缺失夹具测试 · BLOCKING*
- **AC-CS-4** GIVEN 一次完整渲染 pass，THEN 不写任何权威值（耐久/hitbox/动作态/朝向源），动画只读/订阅上游。*Integration · 只读替身+setter 间谍 · BLOCKING*

### G3 — 朝向（8 向象限+迟滞）

- **AC-FA-1** GIVEN 朝向角 θ 且首帧无迟滞，THEN octant==round(θ/45°)mod8（0=E…7=SE）。*Logic · θ 扫描测试 · BLOCKING*
- **AC-FA-2** GIVEN bias=5°、上一象限 E(0)，WHEN θ=24°（|Δ|=24≤27.5）THEN 保持 E；θ=28°（>27.5）切 NE；跨边界抖动带内零切换。*Logic · 单测 · BLOCKING*
- **AC-FA-3 [GAP]** GIVEN 进入 Active 时象限快照为 X，WHEN facing 于 Active/Recovery 继续变化，THEN 渲染象限冻结在 X 直到 Recovery 结束（无转身砍）。*Logic · 单测 · BLOCKING*
- **AC-FA-4** GIVEN 首帧 θ 恰压 22.5° 边界且无先前象限，THEN 确定性回落 spawn_default_octant(South)，非随机、跨运行可复现。*Logic · 单测 · BLOCKING*
- **AC-FA-5** GIVEN 任意攻击 Active 帧的授权精灵集，WHEN QA 美术审 8 象限，THEN 每象限为独立手绘（刀弧/刀刃朝向/拖尾旋向正确），非水平翻转。*Visual-Feel · 截图+lead 签核（production/qa/evidence/）· ADVISORY（不可自动化）*

### G4 — 预告/可读性（公开公平契约）

- **AC-TR-1 [GAP]** GIVEN 敌人攻击 telegraph_frames=W，WHEN 正常无卡顿播 Startup（蓄墨），THEN 恰跨 W 逻辑帧，绝不压缩/拉伸。*Integration · 断言 Startup 帧跨==上游 telegraph_frames · BLOCKING*
- **AC-TR-2** GIVEN W=12、m=6、keyPose=[0,2,5,7,10,11]、卡顿仅 R_startup 次渲染，WHEN R_startup=3，THEN 恰 N_shown=min(6,3)=3 个均匀预告姿态升序（{0,2,5}）于 Active 前渲染，绝不直跳 Active 姿态。*Logic · F3 单测 · BLOCKING*
- **AC-TR-3** GIVEN 同武器 Startup/Active/Recovery 帧压为纯黑剪影，THEN Active 轮廓可与 Startup/Recovery 区分，且全强度拖尾层仅 Active 出现。*Visual-Feel · 剪影截图+lead 签核 · ADVISORY*（拖尾层部分见 AC-TR-4）
- **AC-TR-4** GIVEN 攻击循环 Startup→Active→Recovery，THEN 拖尾叠加层可见 当且仅当 phase==Active。*Logic · 单测 · BLOCKING*
- **AC-TR-5** GIVEN 敌人处 Startup 且中途到达 hit-stop（他方 pairwise 事件触发），WHEN 帧钟冻结，THEN telegraph 的 min_telegraph_render_frames 预算随钟冻结、release 后完整恢复（不消耗配额）；hit-stop 仅在命中裁决后触发。*Integration · 注入冻结测试 · BLOCKING*

### G5 — 顿帧与死亡

- **AC-HD-1** GIVEN 已裁决结果，WHEN 动画请求冻结，THEN freezeDuration==上游注册值：KILL→5f/PARRY→8f/BLOCK→2–3f/WHIFF→0f；动画读取值、不存字面量。*Logic · 单测（断言值源自 combat 而非本地常量）· BLOCKING*
- **AC-HD-2 [GAP]** GIVEN A 杀 B 时无关 husk C 正播死亡剪辑，WHEN 冻结生效，THEN 仅 A、B 逻辑计数冻结，C 继续推进（pairwise），证明冻结作用于共享帧钟而非全局渲染暂停。*Integration · 三实体测试 · BLOCKING*
- **AC-HD-3** GIVEN 5 帧 KILL 冻结起于 f0，THEN shake() 恰于 release 帧 f5 触发一次，f0–f4 绝不触发。*Integration · shake 触发帧间谍 · BLOCKING*
- **AC-HD-4** GIVEN 同实体对同帧两个不同时长 hit-stop（PARRY=8、KILL=5），或新 KILL 落在进行中冻结，THEN 有效冻结=max（8；剩余延长为 max(remaining,5)），绝不累加/非最后写入胜；shake 取最强事件（KILL>PARRY>BLOCK）。*Logic · 重叠测试 · BLOCKING*
- **AC-HD-5 [GAP]** GIVEN 致命命中，WHEN 实体翻 Dead，THEN hitbox/裁决参与在翻 Dead 帧即刻关闭，而精灵/husk 继续播死亡剪辑，翻 Dead 时不销毁精灵。*Integration · 断言 hitbox-off 帧==Dead-flip 帧且精灵仍在 · BLOCKING*
- **AC-HD-6** GIVEN 致命命中 direction∈{frontal≤60°,flank60–120°,backstab>120°} 与死者冻结象限，THEN 选中片段匹配 (direction×octant)（背刀⇒背刺倒地），且二者在冻结首帧快照（Dead 翻转前）。*Logic · direction×octant→片段表 · BLOCKING*
- **AC-HD-7** GIVEN 死亡剪辑播完，THEN 发 DEATH_ANIM_COMPLETE 且动画不自行 despawn；GIVEN 剪辑中途场景卸载，THEN husk 立即强制 despawn（剪辑完成 best-effort，绝不阻塞转场）。*Integration · 单测 · BLOCKING*
- **AC-HD-8** GIVEN 一次 KILL，WHEN 死亡序列播放，THEN f0 画面冻结 + KILL_FREEZE_ENTER 触发（音乐硬切静默 + 刀鸣起）画面绝对静止；f5（release）shake 触发且冻结解除；随后化墨归白 ~300–500ms；静默持续到化墨归白结束。*事件/时序半 → Integration 自动化 BLOCKING；观感半（静默冲击/飞白/刀鸣音色）→ Visual-Feel 视频截取+lead 签核 ADVISORY*
- **AC-HD-9** GIVEN 双方同逻辑帧互杀，THEN 冻结=max(5,5)=5f（不累加），各死亡剪辑 key 自身冻结象限，攻击向量/象限于冻结首帧（双方翻 Dead 前）快照，shake 于 release 触发一次。*Logic · 同时性测试 · BLOCKING*
- **AC-HD-10** GIVEN 一次普通敌人 KILL 序列与一次普通玩家 DEATH 序列，THEN 二者 4 步时间线完全相同——顿帧帧数（5f）、化墨归白时长、去饱和→回色曲线逐项相等，任一不对称即失败。*Logic · 对称性单测 · BLOCKING* —— **守护"你不会成长得越来越强"反支柱的结构性闸门（Rule 7 对称锁的可验证化）。**

### G6 — 武器/耐久

- **AC-WD-1** GIVEN 动作中（Startup/Active/Recovery）到达换武器请求，THEN 进行中片段续用旧集，换装延后到下个 Idle/Moving 边界一帧原子换（绝无中途/部分换）。*Logic · 单测 · BLOCKING*
- **AC-WD-2** GIVEN WEAPON_BROKEN 于 Active/Recovery 触发，THEN 当前 Active+Recovery 以完整武器渲染，碎裂叠加于断裂帧播（weapon_shatter_overlay_duration=12f），回 Idle/Moving 时切 empty_hand。*Logic · 断裂时间线测试 · BLOCKING*
- **AC-WD-3** GIVEN empty_hand 装备，WHEN 请求 attack/block/parry motionKey，THEN 无该片段/不可达（呼应玩家控制空手禁用）。*Logic · 单测 · BLOCKING*
- **AC-WD-4** GIVEN crack_tier_thresholds=[66%,33%] 与武器耐久比，WHEN 跨阈值（含一帧跨两档），THEN 裂纹档任意帧更新不打断基础片段、直跳最差适用档跳过中间；裂纹为 tint/贴花层非新基础表。*Logic · 比例扫描测试 · BLOCKING*
- **AC-WD-5** GIVEN 武器近断，THEN 裂纹线由叠加贴花绘制（非 setTint），setTint 红仅作乘算近断脉冲，二者视觉可区分。*Visual-Feel · 截图+lead 签核 · ADVISORY*

### G7 — 性能（显存=第一风险）

- **AC-PF-1** GIVEN max_concurrent_combatants=12 全在战斗（多 Active 拖尾最坏况），WHEN 在目标最低配浏览器持续测量，THEN 帧时 95 分位 ≤16.67ms（60FPS）无持续掉帧。*Integration/性能 · tests/performance/ · BLOCKING*
- **AC-PF-2** GIVEN 同 12 战斗最坏况，WHEN profile 一帧，THEN 绘制调用 <100（基础+拖尾/裂纹/碎裂叠加已批处理）。*Integration/性能 · BLOCKING*
- **AC-PF-3** GIVEN frame_resolution=128×128 与在役阵容全 8 向集，WHEN 代表性战斗场景测量常驻显存，THEN <512MB；静态预算校验确认单角色表占用（256²≈94MB/角色威胁上限，128² 默认须成立）。*Integration/性能 + Config · 运行时显存捕获 + 尺寸 smoke · 运行时 BLOCKING / 尺寸 smoke ADVISORY*
- **AC-PF-4** GIVEN husk 长会话反复生成/销毁（大量击杀），WHEN 30+ 分钟 soak 采样显存，THEN despawn 后回落基线（无单调增长）。*Integration/soak · 里程碑前跑 · BLOCKING（release 门）*

### 汇总（gate 与可自动化）

- **BLOCKING 且现可单测（对 mock 快照）：** AC-FS-1..8、CS-1/2/3、FA-1/2/3/4、TR-2/4、HD-1/4/6/9、WD-1/2/3/4。
- **BLOCKING 但需 Integration（真实上游/帧钟）：** CS-4、TR-1/5、HD-2/3/5/7/8(时序半)、PF-1/2/3/4。
- **ADVISORY 不可自动化（截图+lead 签核）：** FA-5、TR-3、HD-8(观感半)、WD-5。
- **`[GAP]` 阻塞于上游接口（player-control/enemy-ai 交付 `getActionStateView()` + Frame-Clock ADR 落地前集成判定 RED，勿仅凭 stub 单测判 Frame-Sync/Death 故事 Done）：** AC-FS-1、FS-6、CS-1、FA-3、TR-1、HD-2、HD-5 —— 动画 epic 最大测试就绪风险。

## Open Questions

| # | 问题 | 所有者 | 时机 | 优先级 |
|---|------|--------|------|--------|
| Q1 | **阻塞性接口缺口**：player-control / enemy-ai 须将发布接口扩展为 `getActionStateView()`（state/action/phase/framesInPhase/phaseFrameCount/facing/invincible 原子快照）+ 帧计数器冻结契约。否则动画无法帧锁，公平契约失效 | player-control / enemy-ai | **动画实现前必须** | 🔴 最高 |
| Q2 | **ADR：Frame-Clock & Hit-Stop Authority**（最高优先）——共享帧钟/HitStopService，帧计数确定性门控 vs Phaser `timeScale`（强烈建议前者，可测试+帧确定+可选择性）；顿帧/暂停/suspend 统一为冻结源栈。跨 combat/player-control/animation/camera/collision | technical-director（架构阶段） | 架构阶段，先于实现 | 🔴 最高 |
| Q3 | **ADR：实体生命周期** Alive→Dead(husk)→Despawned；场景管理拥有 despawn 时机（"胜利优先于死亡"） | technical-director | 架构阶段 | 🟠 高 |
| Q4 | **单位不一致**：combat 顿帧用帧（kill=5/parry=8），camera 用 ms（80–120ms）。建议 **帧@60fps 为规范单位**，仅在 camera 边界转 ms。须在 Q2 ADR 中收敛并回改 camera GDD | technical-director + camera | Q2 ADR 内 | 🟠 高 |
| Q5 | **block_hitstop 待命名+注册**：combat 已定义格挡冲击顿帧值（梯度"格挡(2-3)"）但未命名为具名常量、未入注册表。须 combat 将其命名 `block_hitstop` 并注册（同 hitstop_kill/parry） | combat / game-designer | 注册表更新 | 🟢 低 |
| Q6 | **新增动画事件** `KILL_FREEZE_ENTER`（刀鸣+音乐硬切唯一时间源）/ `ACTIVE_ENTER`（破空/拖尾）——已采纳，须与 combat/animation 事件契约对齐 | animation + combat | 实现前 | 🟡 中 |
| Q7 | **telegraph 可读性软节流语义**：min_telegraph_render_frames 是"保证至少绘 N 帧"，须对 telegraph 阶段做软逻辑节流（逻辑推进 ≤ 最小渲染帧），否则卡顿越过后 floor 无从补绘。须写入契约 | enemy-ai + animation | Q2 ADR 内 | 🟡 中 |
| Q8 | **镜像 vs 手绘内容成本 + 8 向显存**：攻击 Active 逐象限手绘（不镜像），威胁 512MB 上限（256²≈94MB/角色）。须美术圣经定墨阶/拖尾规格 + **ADR：压缩纹理管线（KTX2/Basis）**；须核对 Phaser 3 pinned minor 版本 | art-director + technical-artist | 美术圣经 + 架构 | 🟠 高 |
| Q9 | **dodge 的 facing 来源**：闪避非攻击，facing 不由 Active-start 锁定。建议 = 闪避位移方向，死亡帧冻结此值 | player-control | 实现前 | 🟡 中 |
| Q10 | **dodge_cancel_latency_frames** feel 决策（0 更跟手但"免费命中+闪避"歧义风险 / 1 更安全） | game-designer | 玩测 | 🟡 中 |
| Q11 | **camera detach-on-Dead-flip**：相机 follow 目标死亡时须在翻 Dead 瞬间解绑（非 husk despawn 时） | camera | camera GDD 补 | 🟢 低 |
| Q12 | **武器 `getDurabilityTier()`**：武器系统须明确公布耐久档接口供裂纹叠加读取 | weapon | 实现前 | 🟢 低 |
| Q13 | **全项目最高优先级玩测**：预告帧长/方位/可读性。本 GDD 的 Player Fantasy 与整个公平契约都假设 telegraph 可读——若玩测为难度收紧/缩短预告，Framing A（读招）最先破裂，须让 fantasy 与调参保持诚实 | game-designer + creative-director | 原型玩测 | 🔴 最高 |
| Q14 | **Phaser 3 pinned minor 版本**：technical-preferences 仅写"3.x"。压缩纹理加载与 `setTintFill` 行为版本敏感，须钉死具体小版本 | technical-director | setup | 🟡 中 |
