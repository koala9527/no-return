# 战斗系统

> **Status**: Revised — 架构攻坚 2026-07-21
> **Author**: User + Claude Code
> **Last Updated**: 2026-07-21
> **Implements Pillar**: 一刀生一刀死（核心载体）；为环境机关提供致死裁决入口（"环境即武器"的裁决通道，机关系统本体为非 MVP）
> **Risk**: 最高 — 核心卖点，需早期原型充分测试
> **Creative Director Review (CD-GDD-ALIGN)**: CONCERNS (accepted) 2026-07-14 — 与三大支柱最深度对齐，战斗系统即"一刀生一刀死"机制本体；关注点均为公平/手感数值需跨系统玩测（预告帧长、方位角度阈值、hit-stop 梯度、背刀听觉兜底），已登记为全项目最高优先级原型验证项，非设计缺陷
> **架构攻坚修订 (2026-07-21)**: 依据 2026-07-20 独立对抗性评审（8 阻塞 / 9 建议）与 6 份 Accepted ADR（全按推荐拍板）施加机械修复与 ADR 契约传播。核心裁决来源：
> - **ADR-001 Frame-Clock & Hit-Stop Authority** — 帧为规范单位（@60fps）、hit-stop 冻结作用域（受击尸壳+世界视觉，绝不冻结存活攻击者）、`KILL_FREEZE_ENTER/EXIT` 事件、死亡节拍接线。
> - **ADR-002 Event Bus Ownership & Combat Resolution Authority** — `PLAYER_DIED` 唯一发布者=combat、三相 collect→resolve→apply 结算模型与同帧 tie-break、`ENTITY_KILLED`/`ENEMY_KILLED` 命名与带符号载荷、机关致死单一 owner、胜利事件。
> - **ADR-003 Entity Action-State & Command Interface** — `getActionStateView()` 原子快照 + `is_invincible/is_parrying/is_blocking` 谓词、连续单位向量朝向、退化输入 clamp 守卫。
> - **ADR-004 Durability & Weapon Contract** — 攻击方仅斩杀命中扣耐久、`DurabilitySource` 枚举、格挡专属生态位 + `Blocking→Attacking`、敌人确定性防御（`defend_reaction_frames`/`enemy_parry_window`）。
> - **ADR-005 Camera Strategy** — 玩家死亡镜头凝止无 shake（D28）、方位安全边距 look-ahead。

## Overview

战斗系统是《无归》的心脏——它把"一刀生一刀死"从设计理念变成可裁决的机制。当玩家的刀锋进入活跃帧、当敌人的攻击擦过身体、当环境机关触发致命判定，这个系统在毫秒之间裁定：谁活，谁死。

战斗系统本身不处理输入、不驱动动画、不做碰撞几何计算——它是这些系统之上的**裁决层与规则层**，管理三个核心职责：

1. **命中裁决（Hit Resolution）** — 当玩家控制系统进入攻击活跃帧，战斗系统向碰撞系统注册攻击判定区（`enableAttackCollider`），接收 `onHit(attacker, target)` 回调，并根据方向、距离、目标状态裁定这次攻击是否致命
2. **一击必杀规则（One-Hit-Kill）** — 任何成功命中的攻击即致死。没有血量条、没有伤害数值。命中即死，无论玩家还是敌人。多目标重叠时只命中最近的一个（借碰撞系统既定规则）
3. **生死结算（Life/Death Arbitration）** — 统一处理死亡时机、方向判定（背刀）、无敌帧交互、武器耐久联动、胜利/死亡优先级，并发布 `ENTITY_KILLED`、`ENEMY_KILLED`、`PLAYER_DIED`、`VICTORY` 等事件驱动下游系统。生死结算采用 **collect→resolve→apply 三相模型**（见 ADR-002），确保同帧对称与确定性测试

该系统消费玩家控制系统的动作状态（`getActionStateView()` 原子快照，含 `state/action/phase/facing/invincible`，见 ADR-003）、武器系统的攻击属性与耐久（`getCurrentWeapon()`/`consumeDurability()`，见 ADR-004）、碰撞系统的命中回调；它是敌人 AI 攻击玩家的裁决通道（AI 亦提供 `getActionStateView()` 供 combat 查询敌方朝向/防御/无敌），也为 HUD、动画、相机提供生死事件（斩杀震动、死亡刀鸣）。

在一击必杀的设计下，战斗系统的绝对准则是**公平与可读**：每一次死亡玩家都必须能理解"我为什么死"——是背后被偷袭、是硬直被抓、是空手送死，而非系统误判。哪怕 1 帧、1 像素的错误裁决，都会摧毁整个游戏赖以成立的信任。

**技术实现将在架构阶段通过 ADR 记录。**

## Player Fantasy

生与死之间，只隔着一刀的距离。

在《无归》的战斗里，你不是在"消耗"敌人的血条，你是在**赌命**。每一次交锋都是一道单选题：先出刀的人活，慢半拍的人死。没有第二次机会，没有残血硬撑，没有"再挨两下没关系"。你逼近一个持刀的守卫，你们都清楚——这一照面，只有一个人能走出去。

这种紧张感来自**绝对的对称**：能一刀杀死敌人的刀，也能一刀杀死你。所以你不会莽撞地冲进人群，你会像真正的杀手一样思考：那个人背对着我，我能不能无声地绕到他身后，一刀了结？这三个人同时警觉了，我该先杀谁、往哪个方向脱身？我的刀只剩最后一丝锋芒，这一下必须一击致命，否则断刀即是我的死期。

最深的满足是**干净**。不是华丽的连段，而是一次精准到近乎残忍的了断：读准敌人出刀的瞬间，一记弹反卸掉他的攻势，反手一刀切开他的门户——整个过程不到一秒，安静得只剩刀鸣。当那一刀落下，音乐戛然而止，画面凝固，你知道你赢得了这条命。

而当你死时，游戏给你同样的尊重：同样的刀鸣，同样的静默，同样的凝固。你会清楚地知道自己输在哪——背后那一刀、硬直里的破绽、空手时的孤注一掷。死亡从不含糊，因为在这个世界里，每一次死亡都是一堂课，让你下一次走得更远。

## Detailed Design

### 核心规则 (Core Rules)

**1. 命中裁决流程（Hit Resolution Pipeline）**
```
玩家控制进入攻击活跃帧 (isInActiveFrames()==true)
  → 战斗系统读取 getFacing() + 武器攻击范围
  → 向碰撞系统注册攻击判定区 enableAttackCollider(attackArea)
  → 碰撞系统检测重叠，回调 onHit(attacker, target)
  → 战斗系统裁决：目标是否无敌？方向如何？→ 致死 or 无效
  → 致死：发布 ENTITY_KILLED / PLAYER_DIED + 触发武器耐久消耗
```

**2. 一击必杀（One-Hit-Kill）—— 绝对规则**
- 任何成功命中且未被防御/无敌抵消的攻击 = 目标立即死亡
- 无血量、无伤害数值、无受伤状态。实体只有两种战斗结果：存活 / 死亡
- 玩家与敌人**完全对称**：同一套裁决规则适用于双方
- 攻击判定区重叠多个目标时，**只结算距离攻击者最近的一个**（碰撞系统既定规则，防群杀破坏平衡）

**3. 方向判定（Directional / 背刀）**
命中时比较攻击者朝向与目标朝向的夹角，分三类：
| 命中方位 | 夹角（目标面向 vs 受击方向） | 结果 |
|---------|------------------------|------|
| **正面** | 目标正面朝向攻击者（±60°内） | 目标若在格挡/弹反姿态可防御；否则致死 |
| **侧面** | 60°–120° | 致死，无法格挡（格挡只挡正面） |
| **背面（背刀）** | >120° | 必死，无视格挡姿态（背后无从防御） |

**4. 防御裁决（与玩家控制的格挡/弹反联动）**
命中目标时，若目标正处于防御状态，通过目标的 `getActionStateView()` 谓词（`is_parrying`/`is_blocking`，见 ADR-003）与防御类型裁定：
| 目标状态 | 命中来自正面 | 结果 |
|---------|------------|------|
| 弹反窗口内（`is_parrying==true`，`parry_window=6` 帧，玩家控制公式3 / 敌方 `enemy_parry_window=6`） | 是 | **弹反成功**：攻击被化解，攻击者进入 `parry_counter_stun` 硬直，防御者 0 耐久消耗（`PARRY` source），攻击者不扣耐久（`ATTACK_BLOCKED`=0） |
| 普通格挡姿态（`is_blocking==true`） | 是 | **格挡成功**：攻击被挡下，防御者消耗武器耐久（`BLOCK`=20×wear，见 ADR-004）；攻击者不扣耐久（`ATTACK_BLOCKED`=0，见 ADR-004 D25） |
| 无防御 / 侧背面命中 | — | **致死** |
| 持长枪（`canBlock()==false`）| 是 | 无防御能力，致死 |

> **敌人防御（对称适用，见 ADR-004 D22）**：盾卫（`canDefend=true, canParry=false`）在玩家进入 `attack_radius` 且处于其正面锥内、持续威胁 `defend_reaction_frames`（默认 12 帧）后进入 `Defend`，正面命中→`BLOCK`（存活）；侧/背刀与重刀 `shield_break` 恒绕过。精英（`canParry=true`）进入 `Defend` 后前 `enemy_parry_window`（默认 6 帧）为弹反窗口，玩家正面命中落入→敌人 `PARRY`、**玩家（攻击者）吃 `parry_counter_stun`（30 帧）**，窗口后→`BLOCK`。敌人防御是**确定性反应**（非随机 `parry_rate`），确保 learn-by-death 可复现（见 ADR-001 D4/D5）。安全范围不变式：`defend_reaction_frames` 须使帧完美防御不成为不可破的正面墙（侧/快角恒有解），亦不使敌人僵直（远低于 `telegraph_frames`）。

**5. 无敌帧交互（与玩家控制闪避联动）**
- 命中目标时通过目标 `getActionStateView().invincible`（即 `is_invincible` 谓词，见 ADR-003）查询无敌状态；闪避前 3 帧（`dodge_startup`）非无敌、`is_invincible` 返回 false（见 ADR-003 D14）
- 无敌帧内（`is_invincible==true`）：攻击**完全无效**，攻击穿过，不触发死亡也不触发防御
- 无敌帧仅免疫常规攻击伤害，**不阻止剧情/系统性死亡**（如场景切换、剧情杀）

**6. 空手即死（与武器系统联动）**
- 玩家空手时被任何攻击命中（正面无格挡能力）= 立即死亡
- 空手无攻击判定（无法反击），仅能靠移动/闪避求生
- 这是设计意图的高危状态，紧张来源

**7. 武器耐久联动（与武器系统，`consumeDurability()` 唯一调用方=combat，见 ADR-004 D25）**
战斗系统是耐久扣减的**唯一裁决与调用层**（玩家控制不再自行扣减，修正此前"双扣→格挡实扣 40、命中实扣 20"的错误）。攻击方**仅在斩杀命中时**扣耐久，挥空/被格挡均 0 消耗（不惩罚试探）。按裁决结果映射 `DurabilitySource` 枚举：

| 裁决结果 | 攻击方 `consumeDurability(source)` | 防御方 `consumeDurability(source)` |
|---------|-----------------------------------|-----------------------------------|
| **KILL** | `KILL_HIT`（10×wear） | — |
| **WHIFF**（挥空/无敌穿过） | `WHIFF`（0） | — |
| **BLOCK**（被格挡） | `ATTACK_BLOCKED`（0） | `BLOCK`（20×wear） |
| **PARRY**（被弹反） | `ATTACK_BLOCKED`（0） | `PARRY`（0，技术奖励） |

- `PARRY`/`WHIFF`/`ATTACK_BLOCKED` 是显式 0 消耗枚举成员（非"不调用"），便于测试断言（见 ADR-004）
- 双刀为**两段独立活跃窗口**，逐窗口独立计费：命中致死段计 `KILL_HIT`、未命中段计 `WHIFF`；一次干净单杀=12（单段），非 24（见 ADR-004 D24）
- **攻击命中同时耐久归零**：该次攻击先结算（一击必杀生效），随后武器断裂（`ENTITY_KILLED` 事件先于 `WEAPON_BROKEN`）

**8. 生死结算优先级（collect→resolve→apply 三相模型，见 ADR-002 D7/D9）**
- **三相结算**：整帧先 **collect**（收集所有 `onHit` 配对与裁决结果），再 **resolve**（统一按胜利优先→同帧对称裁定），最后 **apply**（同帧同时应用所有 KILL）。逐对 `onHit` 回调**不即时广播死亡**，仅登记待结算，消除回调迭代顺序导致的非确定 tie-break
- **胜利优先于死亡**：同一帧内玩家击杀最后一个敌人且自身也被命中 → 判定**玩家完全存活**、不播死亡表现、直进胜利转场；该帧**不发布 `PLAYER_DIED`**，改发布独立 `VICTORY` 事件（见 ADR-002 D9）
- **同帧互杀=双死（严格同帧）**：双方同帧互相命中且均非无敌/防御 → **均判定死亡**（一刀换一刀，符合"绝对对称"支柱）。同帧容差窗口固定为 0（孤儿旋钮 `attacker_priority_window` 已删除，见 ADR-002 D7）
- **"死者取消命中"仅跨帧生效**：攻击者被更快攻击杀死→其后续帧攻击判定取消；但**同一帧的对称互中不因此变为单方存活**（严格双死），避免依赖处理顺序
- 死亡结算立即生效并广播事件，不可撤销

### 状态与转换 (States and Transitions)

战斗系统对每个战斗实体维护战斗状态：

| 状态 | 描述 | 转入条件 |
|------|------|---------|
| **Neutral** | 无攻击判定，可被命中 | 初始 / 攻击结束 / 防御结束 |
| **Attacking** | 攻击判定区激活中（对应玩家控制活跃帧） | 玩家控制/AI 进入攻击活跃帧 |
| **Defending** | 格挡/弹反姿态，正面命中可被防御 | 进入格挡（玩家控制/AI） |
| **Invincible** | 无敌帧，免疫常规攻击 | 闪避无敌帧内 |
| **Dead** | 已死亡，退出战斗 | 被致死裁决命中 |

**关键转换：**
```
Neutral ──[进入攻击活跃帧]──→ Attacking ──[活跃帧结束]──→ Neutral
Neutral ──[进入格挡]──→ Defending ──[弹反窗口内正面命中]──→ 触发弹反 → Neutral
Neutral/Attacking ──[闪避]──→ Invincible ──[无敌帧结束]──→ Neutral
任意状态(非Invincible/成功Defending) ──[被致死命中]──→ Dead（不可逆）
```

### 与其他系统的交互 (Interactions with Other Systems)

| 系统 | 接口/数据流 | 方向 |
|------|-----------|------|
| **玩家控制系统** | 查询 `getActionStateView()` 原子快照（`state`/`action`/`phase`/`facing`/`invincible`）+ `is_parrying`/`is_blocking` 谓词（见 ADR-003）；保留冻结签名 `getCurrentAction()`/`getFacing()`/`isInActiveFrames()` | 战斗 → 玩家控制 |
| **碰撞系统** | 调用 `enableAttackCollider(attackArea)`；接收 `onHit(attacker, target)` 回调（三相 collect 阶段登记，不即时致死） | 战斗 ↔ 碰撞 |
| **武器系统** | 读取 `getCurrentWeapon()`（reach/startup/arc/耐久）；命中/格挡后由 combat 唯一调用 `consumeDurability(source)`；`canBlock()`/`canParry()`/`isEmptyHanded()`（见 ADR-004） | 战斗 ↔ 武器 |
| **敌人 AI 系统** | AI 通过战斗系统发起攻击（同一裁决通道）；combat 查询敌方 `getActionStateView()`（朝向/防御/无敌）；AI 接收 `ENTITY_KILLED` 判断战斗结束（见 ADR-003 mechanical fix #81） | AI ↔ 战斗 |
| **环境机关系统（非 MVP，stub）** | 机关命中经 combat `resolve_hit` 裁决致死，`resolve_hit` 带"伤害来源类型"参处理无朝向滚石/火海；combat 为唯一 owner（见 ADR-002 D8）| 机关 → 战斗 |
| **动画系统** | 发布 `ENTITY_KILLED`/`KILL_FREEZE_ENTER`/`KILL_FREEZE_EXIT`/受击事件供播放死亡/受击动画；动画为纯消费者、读 `getActionStateView()` 帧快照 | 战斗 → 动画 |
| **相机系统** | 敌人斩杀：相机 shake 在 **release 帧（`KILL_FREEZE_EXIT`）** 触发、绝不在冻结期间（见 ADR-001 D2）；**玩家死亡：凝止无 shake**（见 ADR-005 D28）| 战斗 → 相机 |
| **HUD 系统** | 发布 `PLAYER_DIED`、`ENEMY_KILLED`（HUD KillStill 需具名击杀事件）| 战斗 → HUD |
| **场景管理系统** | 发布 `PLAYER_DIED`（唯一发布者=combat）/`VICTORY` 事件；combat 拥有同帧胜负仲裁，场景消费单一权威结果、不再重仲裁（见 ADR-002 D9）| 战斗 → 场景 |

**发布事件（唯一权威发布者=combat，见 ADR-002）：**
- `ENTITY_KILLED` — 载荷：`{ attacker, target, result, direction, signedAngle, weaponWeight }`（`signedAngle` 带符号/叉积符号以区分左右体侧血迸，供 VFX §1；`weaponWeight` 供红墨分档）
- `ENEMY_KILLED` — 敌人死亡具名事件（或 `ENTITY_KILLED{isEnemy:true}`），供 HUD KillStill 判定
- `PLAYER_DIED` — **唯一发布者=combat**（玩家控制不再发布，见 ADR-002 mechanical fix #43）
- `VICTORY` — 胜利时刻独立事件（玩家存活、该帧不发 `PLAYER_DIED`，见 ADR-002 D9）
- `PARRY_SUCCESS` — 载荷含 `parry_counter_stun` 帧数
- `BLOCK_SUCCESS` — 载荷 `{ defenderId, attackerId }`，攻击者可读的"被格挡"反馈拍（见 ADR-004 D21）
- `ATTACK_WHIFFED` — 挥空事件（与裁决结果枚举 `WHIFF` 语义不同：`ATTACK_WHIFFED` 是"整个活跃窗口无命中"的挥空事件，`WHIFF` 是单次 `onHit` 被无敌穿过的裁决结果）
- `KILL_FREEZE_ENTER { attackerId, victimId, freezeFrames, direction, atMasterFrame }` / `KILL_FREEZE_EXIT { attackerId, victimId, atMasterFrame }` — hit-stop 帧对齐锚点事件（见 ADR-001 D2）

## Formulas

### 1. 方向判定（背刀）

`hit_angle = angle_between(target_facing, target_to_attacker)`

> **⚠️ 架构攻坚修复（B1，最致命，见 ADR-002 / mechanical fix #38）**：原公式 `angle_between(target_facing, attacker_to_target)` 方位向量写反，会把正面迎敌判为背刀秒杀、转身背对判为可格挡，彻底摧毁"我为什么死"的公平根基。已改为 `target_to_attacker`（受击/来袭方向），与表头（"目标面向 vs 受击方向"）、示例一致。`entities.yaml:222/226` 由 registry 专人同步修正。

`target_to_attacker = normalize(attacker_pos - target_pos)`（自目标指向攻击者，即来袭方向）

| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| target_facing | θt | vector | 连续单位向量（见 ADR-003 D12） | 目标当前朝向（MVP=移动方向）|
| target_to_attacker | θa | vector | 连续单位向量 | 目标指向攻击者的方向（来袭方向） |
| hit_angle | α | float | 0°–180°（**度**） | 两向量夹角 |

**分类输出（阈值绑定命名常量，禁硬编码，见 mechanical fix #39/R8e）：**
- `α ≤ frontal_angle`（60°）→ 正面（frontal，可防御）
- `frontal_angle < α ≤ backstab_angle`（60°–120°）→ 侧面（flank，致死不可挡）
- `α > backstab_angle`（120°）→ 背面（back-stab，必死无视防御）

**边界归属（固定，见 mechanical fix #39）：** α **恰等于 60°** 归 frontal（可防御）；α **恰等于 120°** 归 flank（致死不可挡，非背刀）。比较用 `α <= frontal_angle` 与 `α <= backstab_angle`，epsilon = 1e-4 度。

**示例：** 目标朝北，攻击从正南方来（攻击者在目标正南，`target_to_attacker` 指向南）→ α=180° → 背刀必死；攻击从正北方来 → α=0° → 正面可防御。

### 2. 命中裁决（核心裁决函数）

**朝向表示与退化输入守卫（见 ADR-003 / mechanical fix #39/#40）：**
- 朝向为**连续单位向量**（键鼠亦走同一角度管线，见 ADR-003 D12）
- `α` 经 `dot = clamp(dot(target_facing, target_to_attacker), -1, 1)` 后 `α = degrees(acos(dot))`——**acos 前必须钳制 dot 到 [-1,1]**，防止正对/正背（dot≈±1，最常见的正面/背刀）浮点溢出→NaN→静默落入 `else` 分支穿防击杀
- **d=0（攻击者/目标重合）**：`target_to_attacker` 无定义，此时判为正面（α=0，可防御），不落背刀
- **零朝向（实体从未移动，facing=(0,0)）**：沿用上次非零朝向；若从无非零朝向，取一确定世界方向（默认朝下 (0,1)），保证 `acos` 有定义

```
resolve_hit(attacker, target, source_type = ENTITY):   # source_type 供机关致死，见 ADR-002 D8
  if target.is_invincible:                    return WHIFF   # 无敌帧穿过（凭 getActionStateView().invincible）
  if hit_angle > backstab_angle (120°):       return KILL    # 背刀无视防御
  if target.is_parrying AND α ≤ frontal_angle: return PARRY  # 弹反化解
  if target.is_blocking AND α ≤ frontal_angle: return BLOCK  # 格挡消耗耐久
  else:                                       return KILL    # 其余=致死
```

**输出：** 枚举 {WHIFF, PARRY, BLOCK, KILL}
**说明：** 判定顺序即优先级——无敌 > 背刀 > 弹反 > 格挡 > 致死。背刀优先于弹反/格挡（背后无从防御）。防御谓词 `is_parrying`/`is_blocking`/`is_invincible` 来自目标 `getActionStateView()`（玩/敌对称，见 ADR-003）。`resolve_hit` 在三相 **resolve** 阶段调用，结果登记待 **apply**，不即时广播死亡（见 Formula 4）。

### 3. 最近目标选择（多目标）

`hit_target = argmin(distance(attacker, t) for t in overlapping_targets)`

| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| overlapping_targets | T | set | 0–N | 攻击判定区重叠的所有目标 |
| distance | d | float | ≥0 px | 攻击者到目标中心距离 |

**输出：** 单个目标（或空）
**示例：** 判定区覆盖 3 个敌人，距离分别 30/50/45px → 只命中 30px 的那个（一击必杀防群杀）

### 4. 同帧结算裁决（三相 collect→resolve→apply，见 ADR-002 D7/D9）

```
resolve_frame():
  # 相① collect — 收集本帧所有 onHit 配对，逐对跑 resolve_hit 登记结果（不即时致死）
  results = [ resolve_hit(a, t, src) for (a, t, src) in this_frame_onHit_pairs ]

  # 相② resolve — 按优先级裁定本帧最终生死
  if player_kills_last_enemy AND player_hit_this_frame:
      return VICTORY   # 胜利优先：玩家完全存活、不发 PLAYER_DIED、发布 VICTORY
  # 死者取消命中仅跨帧生效：已在本帧被判 KILL 的攻击者，其本帧攻击仍与对方对称结算（严格双死）

  # 相③ apply — 同帧同时应用所有 KILL（同帧互杀=双死，容差窗口=0）
  apply all KILL results simultaneously
```

**输出：** 每个实体的最终生死状态 + 至多一个 `VICTORY`
**同帧容差窗口固定为 0**：孤儿旋钮 `attacker_priority_window` 已删除（见 ADR-002 D7）——严格同帧互中即双死，契合"绝对对称"支柱且确定性最简。
**示例：** 玩家与敌人同帧互中且非无敌 → 双双死亡；若该敌人是最后一个 → 发布 `VICTORY`（玩家存活，不发 `PLAYER_DIED`）。

> **说明：** 这些是裁决逻辑（布尔/枚举），非连续数值公式——符合战斗系统作为"规则层"的定位。攻击范围/帧数等数值在武器系统与玩家控制系统中定义，战斗系统只消费。所有帧数以 **帧@60fps** 为规范单位（见 ADR-001 D1），毫秒仅在相机/HUD 渲染边界出现。

## Edge Cases

- **If 玩家与敌人同帧互相命中（均无防御/无敌）**：双方均死亡（一刀换一刀，严格同帧双死）。理由：符合"绝对对称"美学，同帧容差窗口=0，三相 apply 同时应用（见 ADR-002 D7）。**注**：与下条"死者取消命中"不冲突——取消仅**跨帧**生效，同一帧的对称互中恒双死，不依赖处理顺序。

- **If 玩家击杀最后一个敌人的同帧自身被命中**：判定玩家**完全存活**，发布 `VICTORY` 事件，该帧**不发布 `PLAYER_DIED`**、无死亡表现、直进胜利转场（见 ADR-002 D9）。理由：胜利优先于死亡，且胜利须有可观测输出。

- **If 攻击命中的同时武器耐久归零**：该次攻击先结算致死，随后武器断裂。理由：武器系统既定，玩家应获得最后一击战果。

- **If 攻击判定区同时覆盖多个目标**：只命中距离最近的一个。理由：碰撞系统既定，防群杀破坏一击必杀平衡。

- **If 目标在闪避无敌帧内被命中**：攻击完全无效（穿过）。理由：无敌帧是核心保命机制，必须绝对可靠。

- **If 攻击从背面命中正在格挡的目标**：致死（背刀无视格挡）。理由：背后无从防御，奖励绕后走位。

- **If 攻击从侧面（60–120°）命中格挡目标**：致死（格挡只挡正面）。理由：格挡是有方向的防御，不能全向无敌。

- **If 弹反窗口与格挡姿态在同一帧**：优先判定弹反（parry_window 内）。理由：弹反是格挡的精确子集，玩家赌对了应得弹反回报。

- **If 玩家空手时被命中**：立即死亡（无防御能力）。理由：武器系统既定，空手是高危状态。

- **If 环境机关命中处于无敌帧的玩家（非 MVP，stub）**：机关致死经 combat `resolve_hit(source_type=HAZARD)` 裁决——常规机关可被无敌帧闪过、遵守胜利优先；combat 是机关致死的**唯一 owner**（见 ADR-002 D8）。理由：统一走战斗裁决通道契合公平支柱。机关系统本体为非 MVP，此路径先 stub，不阻塞实体对实体核心战斗。（→ 见 Open Questions 与 ADR-002 D8）

- **If 攻击活跃帧结束前目标才进入判定区**：仍触发命中（活跃帧内任意时刻重叠即判定）。理由：活跃帧是判定窗口，窗口内命中有效。

- **If 攻击者在活跃帧中死亡（被更快的攻击杀死）**：其攻击判定在**后续帧**立即取消，不再造成伤害；但**同一帧**的对称互中仍按严格双死结算（见 ADR-002 D7）。理由：跨帧取消防幽灵命中，同帧对称防非确定 tie-break。

- **If 目标已处于 Dead 状态时再次被命中**：忽略（死亡不可叠加/不可逆）。理由：一击必杀下死亡是终态，重复命中无意义。

- **If 场景 suspend() 时正有攻击判定区激活**：由帧钟推入 `GLOBAL` 冻结源（见 ADR-001 D2），冻结判定状态，resume() 清除冻结恢复（判定不丢失、不误触发）。`suspend()`（可逆冻结）与 `shutdown()`（终态，驱动 `clearActiveHitboxes()` + `off()` 解订阅）绑定不同生命周期事件（见 R8d）。理由：与玩家控制暂停行为一致，冻结路径走帧钟而非墙钟。

- **If 攻击判定区注册但碰撞系统未回调 onHit（挥空）**：活跃帧结束后发布 `ATTACK_WHIFFED` 事件，触发挥空硬直（玩家控制 recovery），攻击方计 `WHIFF`（0 耐久）。理由：挥空必须有代价，这是一击必杀张力来源。（注：事件 `ATTACK_WHIFFED`=整窗无命中，与裁决枚举 `WHIFF`=单次命中被无敌穿过，语义不同）

- **If 敌人 AI 攻击与玩家攻击判定区互相重叠但目标不同**：各自独立裁决（A 攻击 B、B 攻击 C 互不干扰）。理由：裁决基于 attacker→target 配对，非区域互斥。

## Dependencies

**上游依赖（本系统依赖的系统）：**

| 系统 | 依赖接口 | 数据类型 | 依赖性质 |
|------|---------|---------|---------|
| **玩家控制系统** | `getActionStateView()` 原子快照（含 facing/invincible）+ `is_parrying`/`is_blocking` 谓词；冻结签名 `getCurrentAction()`/`getFacing()`/`isInActiveFrames()`（见 ADR-003） | 快照/枚举/向量/布尔 | 硬依赖 — 攻击判定与方向源于玩家动作状态 |
| **碰撞检测系统** | `enableAttackCollider(attackArea)`；`onHit(attacker, target)` 回调（三相 collect 登记） | 几何/回调 | 硬依赖 — 命中检测的物理基础 |
| **武器系统** | `getCurrentWeapon()`（reach/startup/arc/耐久）；`consumeDurability(source)`；`canBlock()`/`canParry()`/`isEmptyHanded()`（见 ADR-004） | 数值/布尔/无返回 | 硬依赖 — 攻击范围与耐久规则 |
| **敌人 AI 系统** | 敌方 `getActionStateView()`（朝向/防御/无敌）；`defend_reaction_frames`/`enemy_parry_window`（见 ADR-004 D22） | 快照/帧 | 硬依赖 — 敌人防御裁决与背刀检测 |

**下游依赖（依赖本系统的系统）：**

| 系统 | 依赖接口 | 数据类型 | 依赖性质 |
|------|---------|---------|---------|
| **敌人 AI 系统** | 通过战斗系统发起攻击；监听 `ENTITY_KILLED` 判断战斗结束 | 调用/事件 | 硬依赖 — AI 攻击经同一裁决通道 |
| **环境机关系统（非 MVP，stub）** | 机关命中经 combat `resolve_hit(source_type=HAZARD)` 裁决致死；combat 为唯一 owner（见 ADR-002 D8） | 调用 | 软依赖（stub）— 非 MVP，待机关系统落地 |
| **动画系统** | 监听 `ENTITY_KILLED`/`KILL_FREEZE_ENTER`/`KILL_FREEZE_EXIT`/受击事件 | 事件 | 硬依赖 — 死亡/受击表现 |
| **相机系统** | 敌人斩杀 shake 绑 `KILL_FREEZE_EXIT`（release 帧）；玩家死凝止无 shake（见 ADR-005 D28） | 事件 | 软依赖 — 斩杀镜头反馈 |
| **HUD 系统** | 监听 `PLAYER_DIED`、`ENEMY_KILLED` | 事件 | 软依赖 — 死亡/击杀反馈 |
| **场景管理系统** | 监听 `PLAYER_DIED`/`VICTORY` 事件（combat 唯一权威仲裁） | 事件 | 硬依赖 — 死亡→重生、胜利→切关 |

**接口稳定性承诺：**
- 事件 `ENTITY_KILLED`、`ENEMY_KILLED`、`PLAYER_DIED`、`VICTORY`、`PARRY_SUCCESS`、`BLOCK_SUCCESS`、`ATTACK_WHIFFED`、`KILL_FREEZE_ENTER`、`KILL_FREEZE_EXIT` 名称固定（UPPER_SNAKE_CASE），发布者唯一=combat（见 ADR-002）
- 命中裁决枚举 {WHIFF, PARRY, BLOCK, KILL} 语义固定

**双向一致性检查：**
- ✅ 碰撞系统 GDD 已定义 `enableAttackCollider(attackArea)` + `onHit(attacker, target)` 回调 + "只命中最近目标"规则 → 双向一致
- ✅ 玩家控制系统 GDD 冻结签名 `getCurrentAction()`/`getFacing()`/`isInActiveFrames()`，并可加性扩展 `getActionStateView()` + `is_invincible`/`is_parrying`/`is_blocking` 谓词（见 ADR-003 / mechanical fix #75）→ 双向一致
- ✅ 武器系统 GDD 已定义 `consumeDurability(source)`（唯一调用方=combat）、`getCurrentWeapon()`、`canBlock()`、空手即死、命中同帧断裂规则（见 ADR-004）→ 双向一致；`consumeDurability` 双扣 bug 已修（唯一调用方=combat）
- ✅ 相机系统 GDD 斩杀震动绑 `KILL_FREEZE_EXIT`（release 帧）、玩家死亡凝止无 shake（见 ADR-001 D2 / ADR-005 D28）→ 双向一致
- ✅ 场景管理 GDD "胜利优先于死亡"由 combat 唯一仲裁、发布 `VICTORY`/`PLAYER_DIED`，scene 消费单一结果、不再重仲裁、删"血量归零"幽灵措辞（见 ADR-002 D9 / mechanical fix #26）→ 双向一致
- ✅ 玩家控制 `dodge_iframe_check`（无敌帧 `[dodge_startup, dodge_startup+iframe_duration]=[3,12]`，见 ADR-001 D5）已注册于 entities.yaml，本系统命中裁决引用 → 一致
- ✅ 敌人 AI 系统已 Designed 并闭环 `canDefend`（盾卫/精英 `canDefend`、普通敌人无，见 enemy-ai:231 / ADR-004 D22）；敌方 `getActionStateView()` 与防御时序契约已定 → 双向一致（此前"敌人 AI 尚未设计"陈旧引用已删）
- ⚠️ 环境机关系统为非 MVP、GDD 未落地——combat 已裁定为唯一 owner 并 stub `resolve_hit(source_type=HAZARD)` 路径，待机关系统设计时对齐（见 ADR-002 D8）

## Tuning Knobs

战斗系统是规则/裁决层，多数数值（攻击范围、帧数、耐久）由武器系统与玩家控制系统拥有。本系统拥有的可调参数集中在**方向判定阈值**与**裁决反馈**，是"公平性"玩测的关键旋钮。**所有帧数以帧@60fps 为规范单位（见 ADR-001 D1），毫秒仅在相机边界出现。**

| 参数名称 | 默认值 | 安全范围 | 单位 | 影响 | 设置过高的后果 | 设置过低的后果 |
|---------|--------|---------|------|------|---------------|---------------|
| **frontal_angle** | 60 | 40–75 | 度 | 正面可防御的夹角范围（Formula 1/2 绑定常量） | 格挡防御面太宽，难被绕过 | 正面太窄，格挡形同虚设 |
| **backstab_angle** | 120 | 100–150 | 度 | 背刀（无视防御）起始夹角（Formula 1/2 绑定常量） | 背刀区太小，绕后难奏效 | 背刀区太大，侧面也秒杀不公平 |
| **hitstop_kill** | 5 | 2–10 | 帧 | 斩杀命中的定格帧数 | 打击感拖沓 | 斩杀无重量感 |
| **hitstop_parry** | 8 | 4–14 | 帧 | 弹反成功的定格帧数（最长） | 弹反节奏中断 | 弹反的"高光"不足 |
| **block_hitstop** | 3 | 1–6 | 帧 | 格挡命中的定格帧数（最短，正式登记，见 ADR-001 / mechanical fix #46；entities.yaml:313 已具名） | 格挡顿挫过重 | 格挡无挡下分量 |
| **parry_counter_stun** | 30 | 15–60 | 帧 | 弹反后攻击者硬直帧数（反击窗口） | 弹反回报过强，一夫当关 | 弹反回报不足，风险不值 |

> **已删除旋钮 `attacker_priority_window`**（原默认 0，0–2 帧）：孤儿旋钮，Formula 4 严格同帧从不引用它，且名"优先"与内容"均死亡"自相矛盾。同帧互杀容差固定为 0（严格双死），见 ADR-002 D7。

**顿帧梯度（帧@60fps，权威值来自 entities.yaml，见 ADR-001 D2）：** 弹反 `hitstop_parry`(8) > 斩杀 `hitstop_kill`(5) > 格挡 `block_hitstop`(3) > 挥空(0)。

**本系统裁决消费、但由 ADR-004 拥有的旋钮（不在此重复拥有）：** `defend_reaction_frames`(12)、`enemy_parry_window`(6)、`parry_fail_recovery_frames`(18)、`block_counter_window`(10)——见 ADR-004 D21/D22。

**参数交互：**
- `frontal_angle` 与 `backstab_angle` 之间是"侧面"区（致死不可挡）。两者共同定义防御的方向覆盖，必须成对调整——中间的侧面区过大或过小都影响绕后策略的价值
- `hitstop_kill` 与相机系统斩杀震动需时序对齐：**震动在 `KILL_FREEZE_EXIT`（release 帧）触发、绝不在冻结期间**（见 ADR-001 D2），否则打击感割裂——跨系统联调
- `parry_counter_stun` 是弹反"高风险高回报"的回报旋钮，与玩家控制的 `parry_window`（风险旋钮）成对平衡：窗口越窄（越难），硬直应越长（回报越高）

**高风险联调提示：** 一击必杀下，方向判定阈值直接决定"我为什么死"的公平感。`frontal_angle`/`backstab_angle` 必须与敌人 AI 攻击行为、玩家控制走位手感整体玩测。这是全项目最需要早期原型验证的旋钮组。

## Visual/Audio Requirements

战斗系统是裁决层，本身不生产美术资源，但它的每一次裁决都是全游戏最重要的感官支点——**一击必杀的每一次结算都是"谁活谁死"的高光帧**。本节定义四种命中结果（KILL/PARRY/BLOCK/WHIFF）的视听表现、死亡时刻的水墨语言、音乐切刀鸣规则、hit-stop 编排，以及致命攻击预告的公平性表现。所有表现沿用武器系统与玩家控制系统既定的水墨语言（刀光=单笔笔触、红墨配给、飞白归留白、刀鸣、残影），只做扩展不做冲突。

> 具体粒子/笔触/血溅规格由视觉效果系统 GDD 拥有，音效采样由音频系统 GDD 拥有，震动时机/幅度由相机系统 GDD 拥有。本节定义战斗结果驱动这些系统的触发契约与手感意图。

### 1. VFX 按命中裁决结果

命中裁决返回 WHIFF/PARRY/BLOCK/KILL 四种结果，每种有唯一、不可混淆的视觉签名。**可读性是公平性的载体**：玩家必须一眼分辨被挡下、被弹反、还是被杀，以及最关键的——从哪个方位被杀。

**KILL（斩杀）——方位可读性是本系统最高优先级：** 沿用既定"起笔重收笔轻"，斩杀笔触的**起笔重墨落点 = 刀刃入体点 = 死亡方位的视觉锚**。

| 致命方位 | 红墨签名（入体点+走向） | 玩家读到的信息 |
|---------|----------------------|--------------|
| **正面（±60°）** | 红墨自胸口正面绽开，笔触横贯正面（迎面）。正面本可格挡/弹反，正面被杀=防御失败/未防御 | "我该挡的，没挡住" |
| **侧面（60–120°）** | 红墨自体侧斜向迸出，笔触自侧翼切入。目标朝向明显偏离来向（~90°） | "他从侧面来，格挡挡不到" |
| **背面（背刀 >120°）** | 独立偷袭签名：硬红墨竖线自后颈/背脊垂落（呼应武器断裂竖直垂落红墨），红溅向身前穿透 | "我背对着他，无从防御" |

- **入体点即真相**：斩杀定格帧必须让红墨起笔点清晰可见，侧面/背面杀不给"迎面对峙"错觉——笔触角度诚实反映几何，这是"我为什么死"的公平根基。
- **红墨配给（关键约束/设计张力解决）**：一击必杀下每场遭遇都以斩杀收场，若每次满屏泼墨则红色贬值、违背既定"红墨配给"。裁决：斩杀红按**武器重量分档**——轻/中兵器=单点决断红（4-8 墨点，中等尺度非满屏），重刀=完整泼墨+冲击环。因格挡出白火花、弹反无红，红几乎只花在斩杀上——**红一出现就意味一条命或一把刀正被郑重花掉**。满屏泼墨保留给重刀/处决/关键叙事杀。

**PARRY（弹反）——扩展既定语言：** 干净白环脉冲（无红）+ 白飞白 fleck-burst 迸散 + 背景冻结全静止并抽色至单色（全游戏最屏息一刻，比斩杀更静）。被弹反者进入硬直（`parry_counter_stun` 30 帧）应有明确"破绽/踉跄"体态（可加淡墨残影表示重心被卸），把反击窗口视觉化。零红=毫发无损的美学奖励。

**BLOCK（格挡）：** 红墨小溅（4-8 墨点，代表刃上受损见血）+ 少量硬白火花，~200ms 消退。格挡红=刃上小溅，与斩杀红=体内绽开在位置/体量上区分。格挡姿态可加武器边缘稳定浓墨轮廓。

**WHIFF（挥空）——承诺落空的"空"：** 刀光笔触照常完整画出但穿过空气、无撞击点，收笔轻墨尾径直消散于留白，无火花无红无冲击环。**无 hit-stop**——失重感本身就是惩罚。可选：弧线末端一滴淡墨滴落空地（克制使用）。

### 2. 死亡时刻——归于纸面

死亡是核心感官 payoff，**玩家死与敌人死完全对称**（同样刀鸣、静默、凝固）。实体死亡时身体化飞白墨点向上飘散融入留白（与武器断裂共用"归于纸面"语言，生命与兵器同源）。

死亡序列（时序，帧@60fps，见 ADR-001 D2/D3、mechanical fix #64）：① **入体定格 f0**（`hitstop_kill` 5 帧，红墨入体点绽开冻结=方位可读关键帧；发布 `KILL_FREEZE_ENTER`，**同帧 f0：音乐硬切静默 + 刀鸣**——刀落即静默，保签名同时性）→ ② **release 帧 f5**（`KILL_FREEZE_EXIT`；**敌人死：相机 shake(强,0.012,120ms) 在此触发**、绝不在冻结期间；**玩家死：凝止无 shake**，见 ADR-005 D28）→ ③ 化墨归白（轮廓自入体点碎为飞白飘散退入留白，~300-500ms）→ ④ 去饱和至近黑白再回色（标记"一条命被花掉"）。

> **hit-stop 冻结作用域（见 ADR-001 D2）**：斩杀 hit-stop 冻结**受击尸壳 + 世界视觉层**（背景抽色/相机），**绝不冻结存活攻击者的帧计数器**——玩家斩杀 A 的 5 帧冻结期内仍可闪避第二攻击者 B（多敌公平漏洞已封）。签名帧死亡姿态锁在受击尸壳上。

**敌人死 vs 玩家死（分量对称 + 施加/承受的诗意区分，见 ADR-005 D28）：**
- 玩家死亡入体定格**可略长**（给足读图时间），并加**致命笔触"回放残影"**（定格中沿刀刃入体轨迹留一道淡墨路径，钉住"从哪个方位、哪个角度来"）；相机可微推近致命入体点（构图指向凶手方位），**但不 shake**（凝止更贴"那一刻你不欢呼，你在呼吸"，且守"你不会越来越强"反支柱，见 ADR-005 D28）
- 玩家死亡定格必须同时呈现**致命方位（红墨入体点+走向）与我的朝向**——一眼读出"背对/该挡没挡/硬直被抓"；背刀死用竖脊红线签名明确区分
- **同帧互杀**：双方同帧化墨，两道刀鸣同时/极短错位"叠鸣"；若最后一敌判胜利，发布 `VICTORY`——**玩家完全存活、无死亡溶解表现、直进胜利转场**（见 ADR-002 D9；此前"玩家晚 1-2 帧溶解"的写法与"存活"机械/情绪双重矛盾，已裁定为玩家存活）

### 3. 音频

**音乐硬切→刀鸣规则（全游戏最重要音频时刻）：** 任何 KILL 结算同帧，战斗配乐硬切至绝对静默，只留一声刀鸣响彻空场（静默本身是乐器）。玩家死与敌人死**共用同一刀鸣采样**（生死镜像听觉锚）。刀鸣音质接入武器耐久退化——满耐久=清越长鸣，≤30%=发闷短延，≤10%=沙哑破裂（将断之刀连死亡之鸣都是哑的）。静默约与化墨序列同长（~400-600ms）后配乐软性淡回。

**各结果音频签名（格挡闷/弹反鸣对比教学）：**
| 结果 | 音频 |
|------|------|
| **KILL** | 音乐硬切静默 + 单声刀鸣（耐久调制音质） |
| **PARRY** | 弹反"歌唱"：清越上扬金属交鸣，比斩杀刀鸣更亮更短促无闷音 |
| **BLOCK** | 闷重钝响（muffled thud），无金属清鸣，带刀身受力低频 |
| **WHIFF** | 破空声（whoosh），无撞击声无刀鸣——纯粹"空" |

刀鸣只在命中/斩杀时响，挥空绝不出刀鸣（强化 WHIFF 的空）。BLOCK 红溅配闷响、PARRY 干净配清鸣：音画一致强化"红=损耗、白=无损"。

### 4. Hit-Stop 编排

Hit-stop 是既定首要打击感工具（相机震动最小化以不破坏水墨静帧）。帧数为 60 FPS（帧为规范单位，见 ADR-001 D1）：

| 结果 | Hit-stop | 相机 | 红墨 | 手感意图 |
|------|---------|------|------|---------|
| **KILL** | `hitstop_kill` **5 帧** | 敌人死：`shake(强,0.012,120ms)` 在 **release 帧（`KILL_FREEZE_EXIT`）** 爆发+归位；玩家死：凝止无 shake（ADR-005 D28） | 单点决断红/泼墨，定格中冻结 | 世界屏息→刀鸣（f0）→释放震动（f5），"落定"重量 |
| **PARRY** | `hitstop_parry` **8 帧（最长）** | **无震动**（弹反要极静）；背景冻结抽单色 | 零红 | 最长定格最静高光，"时间凝滞" |
| **BLOCK** | `block_hitstop` **3 帧（短，已具名注册）** | 无/极轻 | 刃上小红溅 | 短促顿挫=挡下分量，远轻于斩杀 |
| **WHIFF** | **0 帧** | 无 | 无 | 无物接住这一刀，失重/暴露硬直即惩罚 |

**弹反(8) > 斩杀(5) > 格挡(3) > 挥空(0)** 的定格梯度让玩家**闭眼靠手感就能分辨结果**。斩杀 hit-stop 与相机 shake 精确时序对齐：**冻结期（f0–f5）绝对静止，release 帧（`KILL_FREEZE_EXIT`）触发震动爆发**，顿挫与冲击不重叠（见 ADR-001 D2）。同帧互杀：双方各触发斩杀 hit-stop，敌人侧相机 shake 仅一次，两声刀鸣叠鸣。**"最静最白的一刻是弹反，最重最红的一刻是斩杀"。**

### 5. 致命攻击预告——公平性表现

一击必杀下**"看不懂的死=廉价的死"会摧毁全游戏信任**。每一次致命攻击在活跃帧之前必须有可读的水墨预兆（用水墨语言而非红圈/感叹号）。

- **敌人启动帧=蓄墨（起笔）**：持械臂/武器边缘凝聚渐浓墨韵，墨越浓蓄越久=攻击越重（重斩预兆比普攻更浓更长）。这是玩家读节奏、决定闪避/格挡/弹反的**唯一诚实信号**，帧长须与玩家控制 `parry_window`、闪避启动对齐可玩测。
- **攻击线预示**：致命攻击轨迹在活跃帧前以极淡飞白虚线预描"刀将走的那一笔" 1-2 帧（帮玩家判断往哪闪能绕到侧后），不遮挡不喧宾。
- **背刀/侧面威胁可读性（最关键）**：侧/背杀不可防御，玩家求生靠走位与朝向——敌人转向对准背/侧的过程必须清晰可见（朝向变化=身体墨形转动，不瞬移）；**视野外/背后敌人蓄势加听觉预兆**（低沉气声/脚步墨点声），俯视角+无锁定下听觉是背刀公平性的兜底。
- **弹反预告白线**（继承玩家控制）：可弹反窗口前武器边缘闪白线预告；标记玩测可调，但一击必杀下倾向保留（宁可预告偏宽，不要弹反靠"猜"）。

**公平性验收锚点：** 每次玩家死亡，回放该死亡的入体红墨方位+致命笔触残影+死前~30 帧敌人蓄墨预兆，都应能让玩家复盘出"我在哪一刻、因何而死、当时该做什么"。预兆帧长（蓄墨/攻击线）属跨系统玩测旋钮（太短=猝死不公平，太长=战斗拖沓失去凌厉），与 `frontal_angle`/`backstab_angle`、敌人 AI 攻击节奏一并作为**全项目最高优先级早期原型验证项**。

> **红墨总配给复核**：格挡（刃上小溅）+ 斩杀（入体绽开）是战斗中仅有的两处出红；弹反、挥空、闪避、预兆均零红。全流程红墨集中在"见血=有人受损/死亡"语义上，密度受控，黑红配色的"红"始终稀缺而致命。

## UI Requirements

战斗系统本身几乎无专属 UI——它是裁决层，反馈通过 VFX/音频（见 Visual/Audio）和 HUD 系统的事件订阅呈现。**一击必杀的关键 UI 原则是"少即是多"**：没有血条、没有伤害数字、没有连击计数，因为这些会削弱"一刀定生死"的纯粹紧张感。

- **无血量条**：玩家与敌人均无血量 UI。生死是二元的，不需要进度条。这是核心设计选择，不是遗漏。
- **无伤害数字**：命中即死，没有可显示的数值。
- **命中结果反馈**：WHIFF/PARRY/BLOCK/KILL 的反馈完全通过 VFX + 音频传达（弹反白环、格挡闷响、斩杀刀鸣），不显示文字提示。
- **死亡/胜利转场**：由场景管理系统负责（死亡→重生界面、胜利→切关），战斗系统仅发布 `PLAYER_DIED`/胜利事件。
- **威胁可读性（非 UI 元素）**：敌人即将攻击的预警通过敌人动画的"起手墨聚"传达（见 Visual/Audio），而非 UI 警示标记——保持写意画面的纯净。

> **📌 UX Flag — 战斗系统**：本系统刻意**无 UI**（无血条/伤害数字），这是"一击必杀纯粹性"的核心设计决策。所有战斗反馈依赖 VFX/音频/相机的多感官协同。若 Phase 4 运行 `/ux-design`，战斗反馈的"公平可读性"（玩家能否在无 UI 下理解生死因果）应作为最高优先级 UX 关注点验证。相关的死亡/击杀统计等元 UI 归 HUD 系统。

## Acceptance Criteria

**一击必杀核心：**

**GIVEN** 玩家攻击活跃帧命中一个无防御的敌人，**WHEN** 命中裁决，**THEN** 敌人立即死亡（无血量扣减），发布 `ENTITY_KILLED`。

**GIVEN** 敌人攻击命中一个无防御的玩家，**WHEN** 命中裁决，**THEN** 玩家立即死亡，发布 `PLAYER_DIED`（玩家与敌人对称）。

**GIVEN** 玩家空手时被敌人正面命中，**WHEN** 命中裁决，**THEN** 玩家立即死亡（无格挡能力）。

**方向判定（公式 1、2）：**

**GIVEN** 敌人朝北，玩家从正南方（α=180°）攻击，**WHEN** 命中裁决，**THEN** 背刀必死，无视敌人格挡姿态。

**GIVEN** 敌人正面格挡（朝向玩家，α≤60°），玩家正面攻击，**WHEN** 命中裁决，**THEN** 返回 BLOCK（敌人存活，消耗其武器耐久）。

**GIVEN** 敌人格挡但玩家从侧面（60°<α≤120°）攻击，**WHEN** 命中裁决，**THEN** 致死（格挡只挡正面）。

**防御裁决：**

**GIVEN** 玩家在弹反窗口内（parry_window≤6 帧）正面挡下敌人攻击，**WHEN** 命中裁决，**THEN** 返回 PARRY（0 耐久消耗，敌人进入硬直），发布 `PARRY_SUCCESS`。

**GIVEN** 玩家格挡窗口已过（>6 帧）但仍在格挡姿态，正面挡下攻击，**WHEN** 命中裁决，**THEN** 返回 BLOCK（消耗耐久 2×）。

**GIVEN** 玩家持长枪（canBlock=false），**WHEN** 正面被命中，**THEN** 无防御，致死。

**无敌帧：**

**GIVEN** 玩家在闪避无敌帧内（dodge_iframe_check==true）被命中，**WHEN** 命中裁决，**THEN** 返回 WHIFF（攻击穿过，玩家存活）。

**多目标与同帧：**

**GIVEN** 攻击判定区覆盖 3 个敌人（距离 30/45/50px），**WHEN** 命中裁决，**THEN** 只有 30px 的敌人死亡。

**GIVEN** 玩家与敌人同帧互相命中且均无防御/无敌，**WHEN** 帧结算，**THEN** 双方均死亡。

**GIVEN** 玩家击杀最后一个敌人的同帧自身被命中，**WHEN** 帧结算，**THEN** 判定玩家胜利（胜利优先于死亡）。

**武器耐久联动：**

**GIVEN** 玩家攻击命中致死时武器耐久恰好归零，**WHEN** 结算，**THEN** 先判定敌人死亡，随后武器断裂。

**挥空与硬直：**

**GIVEN** 玩家攻击活跃帧结束且未命中任何目标，**WHEN** 活跃帧结束，**THEN** 发布 `ATTACK_WHIFFED`，进入攻击硬直（玩家控制 recovery）。

**GIVEN** 攻击者在活跃帧中被更快的攻击杀死，**WHEN** 攻击者死亡，**THEN** 其攻击判定立即取消，不造成命中。

**边界：**

**GIVEN** 目标已处于 Dead 状态，**WHEN** 再次被命中，**THEN** 忽略（死亡不可逆）。

**GIVEN** 场景 suspend() 时有攻击判定区激活，**WHEN** resume()，**THEN** 判定状态恢复，不丢失不误触发。

**性能与公平：**

**GIVEN** 战斗进行中，**WHEN** 每帧命中裁决，**THEN** 裁决在同帧完成（无延迟），60 FPS 稳定，无 1 帧/1 像素误判。

## Open Questions

- **无预警死亡的公平性（最高优先级，跨系统）** 空手 + 一击必杀下，玩家可能在夺刀途中被秒杀；方向判定阈值（frontal/backstab_angle）决定"我为什么死"的公平感。必须与敌人 AI 攻击预警、玩家控制走位整体玩测。owner: game-designer + enemy-ai + combat-system，目标：垂直切片早期原型（全项目最需验证）。

- **环境机关能否被无敌帧闪过？** 机关致死是否被闪避无敌帧免疫需分类——常规机关（可闪过）vs 系统性/剧情性致死机关（无视无敌）。owner: combat-system + 环境机关系统，目标：机关系统设计时对齐。

- **同帧互杀的容差窗口（attacker_priority_window）** 严格同帧双死（=0）还是给 1-2 帧容差？影响"抢刀"手感与挫败感。owner: game-designer，目标：MVP 玩测。

- **弹反反击窗口（parry_counter_stun=30 帧）是否足够？** 弹反后敌人硬直时长决定弹反回报是否"值得赌"，与 parry_window 风险成对平衡。owner: game-designer，目标：垂直切片玩测。

- **hit-stop 与相机震动的时序对齐** 斩杀 hit-stop（5 帧）与相机 shake(0.012/120ms) 需精确对齐否则打击感割裂。owner: game-designer + 引擎，目标：垂直切片打磨。

- **敌人是否也有弹反/格挡能力？** 本 GDD 的防御裁决对称适用于敌人，但敌人 AI 是否使用格挡/弹反是 AI 行为设计问题。owner: enemy-ai 系统，目标：敌人 AI 设计时确定。
