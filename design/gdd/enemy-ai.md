# 敌人 AI 系统

> **Status**: Revised — 架构攻坚 2026-07-21
> **Author**: User + Claude Code
> **Last Updated**: 2026-07-21
> **Creative Director Review (CD-GDD-ALIGN)**: CONCERNS (accepted) 2026-07-14 — 强对齐三大支柱，敌人作为对称杀手落实一击必杀/蓄墨公平契约/攻击令牌；闭环战斗系统"敌人防御能力"Open Question（盾卫/精英具备 canDefend）。关注点均为跨系统玩测数值（telegraph_frames 甜点、背后听觉兜底）与寻路架构选择，非设计缺陷，已登记 Open Questions。
> **架构攻坚修订 (2026-07-21)**: 依 2026-07-20 NEEDS REVISION 评审（9 阻塞）施加机械修复 + 传播 6 份 Accepted ADR 契约——ADR-001（固定帧时钟/telegraph 确定性/telegraph_min_frames/AI 逐 tick 优先级）、ADR-002（事件总线/攻击令牌生命周期/ENTITY_KILLED 载荷）、ADR-003（getActionStateView 原子快照/视锥感知/朝向连续向量/telegraph 起始锁定）、ADR-004（敌人防御确定性反应 defend_reaction_frames/enemy_parry_window）。骨架与设计方向保留，仅补齐被 ADR 裁定的契约层。
> **Implements Pillar**: 一刀生一刀死（公平的对手）、没有锁定（可读的威胁）
> **Risk**: 高 — 一击必杀的公平性对手方，决定"我为什么死"的可读性

## Overview

敌人 AI 系统是《无归》的对手方引擎——它让每一个敌人成为"一刀生一刀死"这道单选题的另一半。在一击必杀的世界里，敌人不需要复杂的血量管理或伤害计算，它们需要的是**可读的威胁**：玩家必须能看懂敌人何时进攻、从哪个方位进攻，才能做出闪避、格挡或抢先出刀的生死决策。

该系统管理三个核心职责：

1. **感知（Perception）** — 敌人通过距离判断和视线检测（碰撞系统 `checkLineOfSight`）感知玩家，进入警觉、追击或攻击状态。俯视角+无锁定下，敌人的朝向变化与蓄势必须可见/可闻（背后敌人有听觉预兆）
2. **决策（Behavior）** — 基于与玩家的距离和当前状态，敌人选择行为：巡逻、接近、攻击、（部分敌人）格挡/弹反、被弹反后的硬直恢复。行为通过行为树或状态机驱动
3. **攻击执行（Attack）** — 敌人经**战斗系统同一裁决通道**发起攻击（与玩家共享一击必杀规则，绝对对称），攻击前必须播放可读的"蓄墨"预告，这是玩家生存的唯一诚实信号

敌人 AI 不做命中裁决（那是战斗系统的职责），不做碰撞几何（碰撞系统），不驱动动画（动画系统）——它是**决策层**，输出"敌人此刻想做什么"，由其他系统执行与裁决。

在一击必杀下，敌人 AI 的绝对准则与战斗系统一致：**公平与可读**。一个杀死玩家的敌人攻击，必须是玩家"本可以躲开但没躲开"的攻击，而非无预警的猝杀。敌人攻击的预告帧长是全项目最需要早期原型验证的旋钮——它直接决定战斗是凌厉的杀手对决，还是令人挫败的随机死亡。

**技术实现将在架构阶段通过 ADR 记录。**

## Player Fantasy

在《无归》里，敌人不是等你砍的血包，而是**和你一样只有一条命的杀手**。

当你推开一扇门，看见屋里那个持刀的守卫缓缓转身——你们都明白，这一照面只有一个人能活。他不会莽撞地冲上来，他会像你一样掂量距离、寻找角度。你能从他微微下沉的重心、缓缓抬起的刀，读出他要出手了——那一瞬间的蓄势，就是他给你的、也是唯一的一次机会：躲、挡、还是抢先一刀。

最好的敌人让你死得心服口服。你不会觉得"这什么破 AI 乱杀我"，你会懊恼"我该看见他绕到我背后的"。每一个敌人都是一道你能解开的题：这个刀客出刀快但直，我可以侧身闪；那个长枪手够得远但不能格挡，我贴近就赢；三个人围上来时，我得先解决最靠近的，往门口方向突围。

而当你终于读懂他们的节奏、干净利落地了结一场必死的遭遇——那种满足，来自你战胜的是一个**真正想杀死你、也真的能杀死你**的对手。

## Detailed Design

### Core Rules

**1. 感知（Perception）**
- 敌人**每逻辑帧决策**，视线检测（碰撞系统 `checkLineOfSight(enemyPos, playerPos)`，判断视线是否被静态环境阻挡）按 `perception_tick` 间隔分摊，不每帧全算（帧为规范单位、固定 60Hz 逻辑，见 ADR-001 D1/D6）
- **方向性感知（视锥）**：敌人只在玩家落入其朝向视锥半角 `vision_cone_angle`（默认 60°）内、**或**距离 ≤ `close_awareness_radius`（近身全向察觉，默认 80px）时才即时感知；视锥外且超近身半径=**背刀盲区**（见 Formula 1、ADR-003 D16）。此即整套背刀公平幻想的感知层落地——纯径向的旧公式已作废
- 三个感知圈（数据驱动半径）：
  | 感知圈 | 半径（默认） | 触发 |
  |--------|------------|------|
  | 警觉圈（Alert） | 400px | 进入 + 有视线 + 在视锥内或近身 → Idle→Alert |
  | 追击圈（Chase） | 300px | 进入 + 有视线 → 追击玩家 |
  | 攻击圈（Attack） | 武器攻击范围 +20px 缓冲 | 进入 → 发起攻击 |
- **视线丢失**：玩家离开视线（被墙阻挡或超出警觉圈）后，敌人保持"最后已知位置"追击 `search_duration`（默认 180 帧 = 3s @60fps），未找到则返回巡逻
- **背后感知兜底**：玩家在敌人视锥外**且**超出 `close_awareness_radius` 时=背刀盲区，敌人感知延迟（可被背刀）；一旦玩家进入近身半径即全向察觉，防止永久贴正背不被发现。敌人自身的蓄势/转向仍必须有听觉预兆（战斗系统既定的背刀公平性兜底），避免玩家无预警被背后敌人杀死

**2. 行为决策（Behavior）**
基于当前状态与玩家距离，敌人每决策周期选择一个行为：
| 行为 | 触发条件 | 说明 |
|------|---------|------|
| 巡逻（Patrol） | 无玩家感知 | 沿预设路径或原地待机 |
| 警觉（Alert） | 玩家进警觉圈 | 转向玩家，短暂停顿（给玩家反应时间） |
| 接近（Approach） | 玩家在追击圈、攻击圈外 | 向玩家移动，调整朝向与站位 |
| 攻击（Attack） | 玩家进攻击圈 + 攻击冷却就绪 | 播放蓄墨预告 → 经战斗系统发起攻击 |
| 防御（Defend，部分敌人） | 玩家攻击逼近 + 敌人具备 canDefend | 格挡/弹反（对称适用战斗裁决） |
| 硬直恢复（Stagger） | 被弹反 / 攻击后摇 | 无法行动的暴露窗口（玩家反击机会） |
| 退避（Reposition，部分敌人） | 攻击冷却中 + 玩家过近 | 后撤拉开距离，避免无脑贴身 |

**3. 攻击执行（Attack）—— 蓄墨预告是核心公平契约**
- 敌人攻击**必须**先播放"蓄墨"预告（`telegraph_frames`，数据驱动），才进入活跃帧
- `telegraph_frames` 是全项目最高优先级公平性旋钮：太短=猝死不公平，太长=战斗拖沓；下限受命名常量 `telegraph_min_frames`（=8，见 Formula 4、ADR-001 D5）约束
- **telegraph 确定性（公平前提）**：蓄墨按敌人**自身逻辑帧计数**推进，每种攻击的预告帧数与视觉签名**确定性固定**（同一攻击每次同帧、同 keyPose）。这是精英预告可低于反应下限仍公平（learn-by-death 预测模型）的前提；渲染侧另有 `min_telegraph_render_frames` 保底。见 ADR-001 D4/D5
- **蓄墨朝向锁定（无锁定核心反制）**：敌人在 `telegraph` **起始帧锁定攻击朝向**（仅保留起始前极小预锁/追踪容差），蓄墨期间**不再持续重新瞄准**——玩家的侧身闪、绕到侧后因此可靠受奖（对称于玩家"活跃帧朝向锁定，不能中途转向"，player-control）。敌人转向速率受 `turn_rate_deg_per_s` 上限约束。见 ADR-003 D17
- 攻击经**战斗系统同一裁决通道**发起（与玩家共享一击必杀、方向判定、命中裁决规则——绝对对称）
- 敌人攻击也遵守方向判定：玩家从敌人背后攻击=背刀必死（敌人同样无从防御背后）。方向判定用**连续单位向量/夹角**（键鼠与手柄同一裁决管线、退化输入靠 clamp 守卫），非 8 向枚举。见 ADR-003 D12
- 攻击冷却（`attack_cooldown`）防止敌人连续无缝攻击，给玩家操作空间

**4. 多敌协同（Group Behavior）—— 攻击令牌生命周期见 ADR-002 D11**
- 多个敌人同时面对玩家时，避免"全部同时攻击"导致无解——通过**攻击令牌（attack token）**限制：同一时刻最多 `max_simultaneous_attackers`（默认 2）个敌人处于攻击状态
- **令牌生命周期（ADR-002 D11 采纳"响应优先"方案 A）**：
  - **获取仲裁**：多个合格者竞争时，**最近的合格敌人**取得令牌（若玩测显示单一敌人垄断压力，再叠加"等待最久者"公平轮换）
  - **释放时点**：令牌在攻击者进入**后摇起始帧（recovery-start）**释放，而非活跃帧结束或冷却结束——让接替者尽早补位
  - **令牌池归属**：每遭遇战（encounter）一个令牌池；敌人死于蓄墨中时其占用的令牌立即回收（对称于玩家死亡取消，见 Edge Cases）
  - **错峰 windup（不可协商）**：两个持令牌者的蓄墨必须**错峰**，避免 `max=2` 时两刀同帧落下造成无解猝死
- 未持令牌的敌人保持接近/退避/**包抄**，并占据**互不重叠的环绕扇区/钳形站位**（具体避让算法延至寻路 ADR，见 Open Questions #3），等待令牌释放
- 这让"以一敌多"成为可解的空间走位问题（呼应玩家幻想"先解决最近的，往门口突围"），而非数值碾压

**5. 敌人类型差异（数据驱动）**
不同敌人通过配置差异化，不硬编码：
| 敌人原型 | 武器 | 行为特征 |
|---------|------|---------|
| 刀客 | 短刀/长刀 | 快速接近，出刀快而直，无防御 |
| 长枪兵 | 长枪 | 远距离突刺，不能格挡，怕贴身 |
| 盾卫 | 重刀+盾 | 缓慢，会格挡正面，需背刀/破盾 |
| 高手（精英） | 各类 | 会弹反、会退避、蓄墨更短（更难读） |

**6. 敌人防御（部分敌人）—— 确定性反应，进 MVP，见 ADR-004 D22**
敌人防御是**确定性反应**，绝非随机 `parry_rate`（learn-by-death 要求可复现，见 ADR-001 D4/D5）：
- **盾卫（`canDefend=true, canParry=false`）**：玩家进入 `attack_radius` 且落在盾卫正面锥内、持续威胁达 `defend_reaction_frames`（默认 12 帧）后举盾进入 `Defend`；防御期间玩家**正面（≤60°）**命中 → `BLOCK`（盾卫存活）。**破防通路**：侧翼（60–120°）与背刀（>120°）恒无视盾（战斗方向规则），`heavy_saber` 的 `shield_break` 可破正面盾。盾卫以 `turn_rate_deg_per_s` 转向对准玩家，故绕侧可靠奏效
- **精英（`canDefend=true, canParry=true`）**：进入 `Defend` 后前 `enemy_parry_window`（默认 6 帧，镜像玩家 `parry_window`）为弹反窗；玩家正面活跃帧命中落入窗内 → 敌人 `PARRY`，玩家吃 `parry_counter_stun`（30 帧，战斗系统旋钮）；窗后 → `BLOCK`。**反制**：诱其弹反后抓后摇、侧翼/背刀、或逼出
- **安全范围不变式（公平门禁）**：`defend_reaction_frames` 须**高到**帧完美防御不构成"永远打不穿的正面墙"（恒存在制胜侧翼/快角线路），又**低到**敌人不至于呆滞；恒钳制远低于 `telegraph_frames`。与 `telegraph_frames` 并列登记为公平性旋钮，玩测校准

### States and Transitions

| 状态 | 描述 | 转入条件 |
|------|------|---------|
| **Idle/Patrol** | 未感知玩家 | 初始 / 视线丢失超时 |
| **Alert** | 感知到玩家，转向停顿 | 玩家进警觉圈 + 有视线 |
| **Approach** | 向玩家移动 | 玩家在追击圈、攻击圈外 |
| **Attack** | 蓄墨预告 → 活跃帧（经战斗系统） | 玩家进攻击圈 + 冷却就绪 + 持攻击令牌 |
| **Defend** | 格挡/弹反姿态（部分敌人） | 玩家攻击逼近 + canDefend |
| **Stagger** | 硬直（被弹反/攻击后摇） | 被弹反 / 攻击活跃帧结束 |
| **Search** | 追向最后已知位置 | 视线丢失 |
| **Dead** | 已死亡 | 被战斗系统致死裁决 |

**关键转换：**
```
Idle ──[玩家进警觉圈+视线]──→ Alert ──→ Approach ──[进攻击圈+令牌]──→ Attack
Attack ──[活跃帧结束]──→ Stagger(后摇) ──[冷却]──→ Approach/Reposition
Attack ──[被玩家弹反]──→ Stagger(30帧,战斗系统 parry_counter_stun) ──→ Approach
Approach/Attack ──[视线丢失]──→ Search ──[超时未找到]──→ Idle
任意状态 ──[被致死命中]──→ Dead
```

**同一 tick 转换优先级（总序，权威 — 见 ADR-001 D6）：**
多条转换条件在同一决策 tick 同真时，按**威胁优先**自上而下取第一个满足者（镜像战斗/玩家控制的显式优先级哲学，保证相同世界态产出相同行为、支撑 learn-by-death 可预测性）：

```
1. Dead            — 本/前 tick 被致死（覆盖一切）
2. Stagger         — 被弹反 / 攻击后摇（无法行动）
3. Backstab-react  — 玩家进入背后视锥：转向/蓄势（听觉预兆触发）
4. Attack          — 在攻击圈内 AND 冷却就绪 AND 持攻击令牌
5. Approach/Chase  — 玩家在追击圈内、攻击圈外
6. Search          — 视线丢失（追向最后已知位置 search_duration）
7. Reposition/Patrol — 默认 / 冷却退避 / 无感知
```
同一层内的平手按**升序 entity id** 确定性决胜。决策节拍由 `perception_tick` 分摊（LoS/决策跨帧摊销），但每次 tick 触发时上述排序确定性求值。

### Interactions with Other Systems

| 系统 | 接口/数据流 | 方向 |
|------|-----------|------|
| **碰撞检测系统** | 调用 `checkLineOfSight(enemyPos, playerPos)` 判断视线；移动阻挡 | AI → 碰撞 |
| **战斗系统** | 经同一裁决通道发起攻击；监听 `ENTITY_KILLED`（自身死亡/战斗结束）；防御裁决对称适用 | AI ↔ 战斗 |
| **玩家控制系统** | 读玩家位置、朝向、当前动作（判断玩家是否逼近攻击）| 玩家控制 → AI |
| **武器系统** | 读敌人所持武器的攻击范围/canBlock（决定攻击圈与是否可格挡）；敌人死亡掉落武器为 Pickable | 武器 → AI |
| **动画系统** | 发布行为/攻击状态供播放动画；蓄墨预告需动画+VFX 表现（战斗系统 Visual/Audio 定义） | AI → 动画 |
| **场景管理系统** | 场景 `shutdown()` 时清理 AI 实例；`suspend/resume` 冻结 AI 决策 | 场景 → AI |
| **关卡系统** | 关卡定义敌人配置（类型、数量、初始位置、巡逻路径） | 关卡 → AI |

**发布事件：** `ENEMY_ALERTED`、`ENEMY_ATTACK_TELEGRAPH`（蓄墨开始，供 VFX/音频——权威载荷 schema 见下）、`ENEMY_STAGGERED`

### 对外接口契约（解阻 combat 与 animation 史诗 — 见 ADR-003 / ADR-001）

敌人 AI 须向战斗与动画系统暴露以下方法，二者已被 animation-system Q1 列为 🔴 最高 BLOCKING（动画帧同步/死亡测试全悬于此）：

```typescript
// 面向 animation：每帧原子状态快照（与玩家侧 getActionStateView 同签名，见 ADR-003）
getActionStateView(): {
  state: EnemyState;        // Idle|Alert|Approach|Attack|Defend|Stagger|Search|Dead
  action: string;          // 当前攻击/动作 id
  phase: 'telegraph' | 'active' | 'recovery' | 'none';
  framesInPhase: number;   // 当前相位已历帧（读敌人自身逻辑帧计数，冻结感知）
  phaseFrameCount: number; // 当前相位总帧（telegraph 相位 == telegraph_frames）
  facing: Vector2;         // 连续单位向量（ADR-003 D12）
  invincible: boolean;
}
// 帧计数冻结契约：顿帧/暂停时敌人自身帧计数按 ADR-001 D2 冻结（受击尸壳/GLOBAL 源覆盖）

// 面向 combat：命中裁决所需（攻击方等价接口，对称于玩家侧）
getFacing(): Vector2;            // 冻结签名，连续单位向量（ADR-003 D12）
isInActiveFrames(): boolean;     // 是否处于攻击活跃帧
getAttackPhase(): 'telegraph' | 'active' | 'recovery' | 'none';
getAttackerIdentity(): EntityId; // 攻击方身份（供 combat 裁决/事件载荷）
```

### `ENEMY_ATTACK_TELEGRAPH` 权威载荷 schema（唯一定义，三处一致 — 见修复 #84）

```typescript
ENEMY_ATTACK_TELEGRAPH {
  attackerId: EntityId;
  attackerPos: Vector2;      // 攻击方位置（供 VFX/音频定位）
  weaponId: string;          // 所持武器（决定蓄墨浓度/时长）
  telegraphFrames: number;   // 本次攻击预告帧数（确定性固定，见 ADR-001 D4/D5）
  offscreen: boolean;        // 玩家视野外标志 → 触发听觉预兆强化（背刀公平兜底）
}
```
Visual/Audio 与 States 章节对本事件的引用均以此 schema 为准，不再各自罗列字段。

## Formulas

### 1. 感知判定（方向性视锥 — 见 ADR-003 D16）

`is_aware = (d ≤ Ra) AND los AND ( θ ≤ Cv  OR  d ≤ Rc )`

其中朝向夹角 `θ = acos( clamp( dot(enemy_facing, normalize(player_pos − enemy_pos)), −1, +1 ) )`（度）。`clamp` 到 `[-1,+1]` 是防 `acos` 在正对/正背（dot≈±1）浮点溢出 NaN 的强制守卫（见 ADR-003 D12）；当 `d = 0`（敌我重合）时 `θ` 取 0（视为正前，即时感知）。

| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| distance | d | float | ≥0 px | 敌人到玩家距离 |
| alert_radius | Ra | float | 200–600 px | 警觉圈半径 |
| line_of_sight | los | bool | true/false | 视线是否未被阻挡（碰撞系统返回） |
| player_angle | θ | float | 0–180° | 玩家相对敌人朝向的夹角 |
| vision_cone_angle | Cv | float | 30–120°（默认 60°） | 视锥半角，超出即背刀盲区 |
| close_awareness_radius | Rc | float | 40–120 px（默认 80px） | 近身全向察觉半径，防永久贴正背 |

**输出：** 布尔（true=感知到玩家），无需钳制（纯逻辑与）
**示例：**
- 距离 350px < 400px、视线通畅、θ=40° ≤ 60° → 感知
- 距离 350px 但被墙阻挡 → 未感知（los=false）
- 距离 350px、θ=150°（正背）、350 > 80px 近身半径 → **背刀盲区，未感知**（玩家可背刀）
- 距离 60px、θ=150°（正背）但 60 ≤ 80px 近身半径 → 全向察觉，感知（防贴脸）

### 2. 攻击圈判定

`in_attack_range = distance <= (weapon_attack_range + attack_buffer)`

| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| distance | d | float | ≥0 px | 敌人到玩家距离 |
| weapon_attack_range | Rw | float | 30–150 px | 敌人武器攻击范围（武器系统） |
| attack_buffer | b | float | 20 px | 攻击缓冲（防止边缘反复进出） |

**输出：** 布尔
**示例：** 长枪范围 120px + 缓冲 20 = 140px 内发起攻击；短刀范围 40px + 20 = 60px 内才攻击（须贴近）

### 3. 攻击令牌分配（多敌协同）

`can_attack = (current_attackers < max_simultaneous_attackers) AND has_cooldown_ready`

| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| current_attackers | n | int | 0–N | 当前处于攻击状态的敌人数 |
| max_simultaneous_attackers | M | int | 1–4（默认 2） | 同时攻击上限 |
| cooldown_ready | cd | bool | true/false | 该敌人攻击冷却是否就绪 |

**输出：** 布尔（是否可发起攻击）
**示例：** 已有 2 个敌人攻击中（M=2）→ 第 3 个敌人等待令牌，保持包抄；令牌释放后接替

### 4. 蓄墨预告时长（公平性核心旋钮 — 见 ADR-001 D4/D5）

`active_frame_start = telegraph_frames`（攻击从蓄墨开始，经过 telegraph_frames 帧后进入活跃帧；按敌人自身逻辑帧计数确定性推进）

| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| telegraph_frames | Tf | int | 8–40 帧（registry 权威，entities.yaml） | 蓄墨预告帧数（数据驱动，按敌人/攻击） |
| telegraph_min_frames | Tmin | int | =8（常量地板） | 全体（含精英）绝对机械下限，低于则自动钳制+告警 |

**输出范围：** 8 帧（精英，难读）– 40 帧（普通敌人，易读）@ 60fps ≈ 133–667ms。范围与注册表 `telegraph_frames`（8–40）一致。
**`telegraph_min_frames` 推导（取代含糊的"~200ms"）：** 由可测不变式派生——须满足 `telegraph_frames ≥ dodge_startup(3)`，且已**学会**确定性签名的玩家能启动闪避、以无敌窗 `[dodge_startup, dodge_startup+iframe_duration] = [3,12]` 覆盖活跃帧。8 帧恰好给出该 learn-by-death 闪避窗，亦为注册表下界。
**示例：** 普通刀客 telegraph=18 帧（300ms，玩家可读并反应）；精英高手 telegraph=10 帧（166ms，接近反应极限，更难躲，靠确定性签名 learn-by-death 而非实时反应保证公平）。
**设计校验（ADR-001 D4/D5）：**
- **确定性**：每种攻击的 `telegraph_frames` 与视觉签名**确定性固定**（同一攻击每次同帧、同 keyPose），逻辑节流推进、动画 1:1 采样关键相位；这是精英低于反应下限仍公平的唯一前提
- **精英豁免**：精英可取 `[8,12]` 帧，**低于**普通敌人的 ~200ms（12f）舒适反应下限，但**永不低于 `telegraph_min_frames=8`**（Souls 式"首遇即一课"）
- 渲染侧另有 `min_telegraph_render_frames`（=6，animation 拥有，恒钳 ≤ telegraph_frames）保底可读性

## Edge Cases

- **If 玩家躲到敌人视线被墙完全阻挡处**：敌人追向"最后已知位置"，到达后搜索 `search_duration`（3s），未发现则返回巡逻。理由：AI 不应有"透视墙壁"的作弊感知，视线丢失须有真实后果。

- **If 玩家绕到敌人正背后且敌人未转向**：敌人感知延迟（背后视锥外），但敌人转向/蓄势必须有听觉预兆。玩家可背刀必杀。理由：背刀是玩家的合法战术，但敌人被杀也须符合"可读"——对玩家而言这是奖励，对敌人是对称的背刀规则。

- **If 多个敌人同时进入攻击圈**：攻击令牌限制同时最多 `max_simultaneous_attackers`（2）个攻击，其余包抄/退避。理由：防止"全体同帧攻击"造成无解猝死，让以一敌多成为走位问题。

- **If 敌人在蓄墨预告中玩家已闪避离开攻击圈**：攻击照常完成（挥空 WHIFF，经战斗系统），敌人进入后摇硬直。理由：蓄墨=承诺，敌人也须为落空的攻击付出硬直代价（对称于玩家挥空）。

- **If 敌人攻击被玩家弹反**：敌人进入 30 帧硬直（战斗系统 `parry_counter_stun`），暴露反击窗口。理由：弹反的回报必须通过敌人的可见硬直兑现。

- **If 敌人处于 Stagger 硬直时被玩家攻击**：正常裁决致死（硬直中无防御）。理由：硬直是暴露窗口，这是弹反/抓后摇的战术价值。

- **If 玩家在敌人 Alert 停顿期间抢先攻击**：敌人可能来不及防御被杀。理由：Alert 停顿是给玩家的先手机会，先发制人是合法策略。

- **If 敌人追击玩家时路径被静态环境阻挡**：沿障碍寻路绕行（或简单沿墙滑动，视寻路实现，架构阶段 ADR 决定）；无路径则返回搜索。理由：敌人不应卡在墙角抖动。

- **If 玩家死亡瞬间敌人正在蓄墨攻击**：战斗结束（玩家死），敌人攻击取消，转入待机/胜利姿态。理由：玩家已死，无需继续裁决。

- **If 敌人所持武器在攻击中断裂（耐久归零）**：敌人同样进入空手状态——空手敌人无法攻击，转为退避或拾取附近武器（若配置允许）。理由：武器损坏规则对称适用于敌人（呼应"武器会损坏"支柱）。

- **If 精英敌人的 telegraph_frames 配置低于机械地板**：自动钳制到 `telegraph_min_frames`（=8 帧）并告警。精英允许 `[8,12]` 帧（低于普通敌人 ~200ms 舒适下限），但绝不低于 8；其公平性由**确定性视觉签名 + learn-by-death**（ADR-001 D4/D5）保证，而非实时反应。理由：再难的敌人也必须"学会后可躲"，否则违背公平支柱。

- **If 场景 `suspend()`（暂停）时敌人正在攻击活跃帧**：冻结 AI 状态与帧计数，`resume()` 从冻结点继续。理由：暂停不应吞掉或跳过敌人攻击判定（对称于玩家控制的暂停处理）。

- **If 关卡未给敌人配置巡逻路径**：敌人原地待机作为默认巡逻行为，输出警告。理由：缺失配置不应崩溃，退化为静态待机。

- **If `max_simultaneous_attackers` 配置为 0**：钳制为 1（至少允许一个敌人攻击），警告。理由：0 会导致敌人永不攻击，破坏战斗。

## Dependencies

**上游依赖（本系统依赖的系统）：**

| 系统 | 依赖接口 | 数据类型 | 依赖性质 |
|------|---------|---------|---------|
| **碰撞检测系统** | `checkLineOfSight(from, to)` 返回布尔；移动阻挡检测 | 布尔/几何 | 硬依赖 — 感知与寻路的物理基础 |
| **战斗系统** | 经同一裁决通道发起攻击；方向判定/命中裁决/防御裁决对称适用；监听 `ENTITY_KILLED` | 调用/事件 | 硬依赖 — AI 攻击必须经战斗裁决，不自行判定生死 |
| **玩家控制系统** | 读玩家位置、朝向、当前动作（判断是否逼近/攻击） | 位置/朝向/枚举 | 硬依赖 — AI 决策的感知输入 |
| **武器系统** | 读敌人武器的攻击范围/canBlock；耐久归零时敌人空手 | 数值/布尔 | 硬依赖 — 攻击圈与防御能力由武器决定 |
| **关卡系统** | 关卡提供敌人配置（类型/数量/位置/巡逻路径） | 配置数据 | 硬依赖 — 敌人布置由关卡定义（关卡未设计，暂用测试配置） |

**下游依赖（依赖本系统的系统）：**

| 系统 | 依赖接口 | 数据类型 | 依赖性质 |
|------|---------|---------|---------|
| **动画系统** | 监听行为/攻击状态、`ENEMY_ATTACK_TELEGRAPH` 播放蓄墨动画 | 事件/状态 | 硬依赖 — 蓄墨预告的视觉表现 |
| **战斗系统** | 接收 AI 发起的攻击进行裁决 | 调用 | 硬依赖 — 双向（AI 是战斗的攻击方之一） |
| **Boss 系统（未设计）** | Boss 特殊机制扩展敌人 AI 基础行为 | 继承/扩展 | 下游 — Boss 建立在 AI 之上 |

**接口稳定性承诺：**
- AI 不做命中裁决（战斗系统职责）、不做碰撞几何（碰撞系统）、不驱动动画（动画系统）——严格保持决策层定位
- `ENEMY_ATTACK_TELEGRAPH` 事件（蓄墨开始）是公平性契约的核心，签名稳定供 VFX/音频/动画订阅

**双向一致性检查：**
- ✅ 碰撞系统 GDD 已定义 `checkLineOfSight(from, to)` 返回布尔（collision-detection.md:84, 193）→ 双向一致
- ✅ 战斗系统 GDD 已定义"AI 攻击经战斗系统同一裁决通道"及 `ENTITY_KILLED` 监听（combat-system.md:122, 237）→ 双向一致，本 GDD 确认对称
- ⚠️ 关卡系统尚未设计——本 GDD 假设关卡提供敌人配置，需在关卡设计时确认双向一致
- ⚠️ 战斗系统 Open Question "敌人是否也有弹反/格挡能力" → 本 GDD 明确回答：**部分敌人（盾卫/精英）具备防御，普通敌人无**，通过 canDefend/canParry 数据配置；防御为**确定性反应**（`defend_reaction_frames`/`enemy_parry_window`），已由 **ADR-004 D22** 裁定进 MVP。已闭环该 Open Question

### 敌人配置 Schema（enemy-ai 自持，见修复 #82）

coding-standards 禁硬编码平衡值。**字段 schema 由 enemy-ai（消费方契约所有者）自持**，仅**实例放置数据**（初始位置/巡逻路径点/数量）交关卡系统——对 AI 逻辑的前向引用可接受，不必等未设计的关卡系统。

```typescript
interface EnemyConfig {
  type: string;                 // 'saber' | 'spearman' | 'shieldguard' | 'elite'
  weaponId: string;             // 决定 attack_radius / canBlock（武器系统）
  canDefend: boolean;           // 盾卫/精英=true
  canParry: boolean;            // 精英=true
  attacks: Array<{              // 每种攻击独立 telegraph（确定性固定，ADR-001 D4/D5）
    id: string;
    telegraphFrames: number;    // 8–40，精英 [8,12]，≥ telegraph_min_frames(8)
    activeFrames: number;
    recoveryFrames: number;
  }>;
  attackCooldownFrames: number; // 攻击间冷却，默认 60
  moveSpeed: number;            // px/s，默认 180
  visionConeAngle: number;      // 视锥半角，默认 60°
  turnRateDegPerS: number;      // 转向速率上限（ADR-003 D17）
  defendReactionFrames?: number;// 仅 canDefend；默认 12（ADR-004 D22）
  enemyParryWindow?: number;    // 仅 canParry；默认 6（ADR-004 D22）
  patrolPath?: Vector2[];       // 实例数据——缺省则原地待机（见 Edge Cases）
}
```

## Tuning Knobs

**注意：** 敌人 AI 的公平性旋钮（尤其 `telegraph_frames`）是全项目最高优先级的早期原型验证项。全部数据驱动，不硬编码。

| 参数名称 | 默认值 | 安全范围 | 单位 | 影响 | 设置过高的后果 | 设置过低的后果 |
|---------|--------|---------|------|------|---------------|---------------|
| **telegraph_frames**（每敌/每攻击） | 18 | 8–40 | 帧 | 蓄墨预告时长 | 战斗拖沓，失去凌厉杀手感 | 猝死不公平，玩家来不及反应 |
| **telegraph_min_frames**（常量地板，ADR-001 D5） | 8 | 常量 | 帧 | 全体绝对蓄墨下限 | — | 低于则自动钳制+告警（含精英） |
| **alert_radius** | 400 | 200–600 | px | 警觉圈半径 | 敌人过早察觉，无潜行空间 | 敌人迟钝，贴脸才反应 |
| **chase_radius** | 300 | 150–500 | px | 追击圈半径 | 敌人纠缠不休 | 容易脱战，战斗松散 |
| **attack_cooldown**（每敌） | 60 | 30–120 | 帧 | 攻击间冷却 | 敌人消极不攻击 | 敌人连续攻击无喘息，压迫过度 |
| **search_duration** | 180 | 60–300 | 帧 | 视线丢失后追击时长 | 敌人死缠，难脱战 | 太易甩脱，潜行过强 |
| **max_simultaneous_attackers** | 2 | 1–4 | 个 | 同时攻击敌人数上限 | 围杀无解，挫败 | 多敌战斗过于安全，无压力 |
| **alert_pause_frames** | 24 | 6–45 | 帧 | 警觉后攻击前停顿 | 敌人呆滞 | 感知即秒杀，无反应窗口 |
| **enemy_move_speed**（每敌） | 180 | 100–260 | px/s | 敌人移动速度 | 追得上玩家闪避，压迫过强 | 敌人追不上，战斗拖延 |
| **perception_tick**（ADR-001 D1/D6，修复 #83） | 6 | 1–12 | 帧 | 感知/决策节拍；LoS 按此分摊（决策每逻辑帧、LoS 每 tick） | 感知迟钝、反应滞后 | 性能预算吃紧（视线检测过密） |
| **vision_cone_angle**（ADR-003 D16） | 60 | 30–120 | 度 | 视锥半角（超出=背刀盲区） | 背刀窗口过窄，绕背难 | 视野过窄，敌人易被正面骗过 |
| **close_awareness_radius**（ADR-003 D16） | 80 | 40–120 | px | 近身全向察觉半径 | 贴脸背刀失效，绕背无用 | 可永久贴正背不被发现 |
| **turn_rate_deg_per_s**（每敌，ADR-003 D17） | 360 | 120–720 | 度/s | 敌人转向速率上限（蓄墨起始锁定后受此约束） | 秒速对准，绕背无效 | 转向迟缓，被轻易绕圈 |
| **defend_reaction_frames**（仅 canDefend，ADR-004 D22） | 12 | 8–20 | 帧 | 威胁→举盾/防御的确定性延迟 | 从不及时格挡 | 帧完美防御=打不穿的正面墙 |
| **enemy_parry_window**（仅 canParry，ADR-004 D22） | 6 | 4–10 | 帧 | 精英进入 Defend 后的弹反窗（镜像玩家 parry_window） | 弹反过易，正面无解 | 几乎从不弹反 |
| **parry_counter_stun**（引用战斗系统） | 30 | — | 帧 | 被弹反后硬直 | （见战斗系统，此处引用不重复定义） | — |

**参数交互：**
- `telegraph_frames` 与玩家控制的 `parry_window`(6帧)、闪避启动(3帧)+无敌(10帧) 必须整体玩测：蓄墨太短则玩家的弹反/闪避窗口来不及触发
- `alert_radius` > `chase_radius` > `attack_radius`（攻击圈=武器范围+20px），三圈递减
- 精英敌人 `telegraph_frames` 取低值（8–12）提升难度，普通敌人取高值（18–24）保证可读
- `max_simultaneous_attackers` 与 `attack_cooldown` 联动：同时攻击者越多，单个冷却应越长，维持整体压力恒定

**跨系统玩测旋钮组（最高优先级）：**
`telegraph_frames` + 战斗系统 `frontal_angle`/`backstab_angle` + 玩家控制 `parry_window`/闪避帧 = "我为什么死"公平感的核心。必须整体原型验证（战斗系统与本 GDD Open Questions 均已登记）。

## Visual/Audio Requirements

敌人 AI 是决策层，本身不生产美术资源，但它输出的行为状态驱动动画与 VFX/音频。**敌人攻击的蓄墨预告是全游戏最重要的公平性视听契约**——其表现语言由战斗系统 Visual/Audio 章节（"致命攻击预告"）定义，本节明确 AI 状态与这些表现的触发映射，不重复定义规格。

> 蓄墨/攻击线/背刀听觉兜底的具体水墨规格由战斗系统 GDD 拥有；敌人动画由动画系统 GDD 拥有；本节定义 **AI 行为状态 → 视听触发** 的映射契约。

**1. 攻击预告（蓄墨）— 公平性核心**
- AI 进入 Attack 状态的启动帧发布 `ENEMY_ATTACK_TELEGRAPH`（含攻击方位/武器/telegraph_frames），驱动战斗系统定义的"蓄墨"表现：持械臂边缘凝聚渐浓墨韵，越浓越久=攻击越重
- 重攻击的蓄墨比轻攻击更浓更长（视觉 telegraph_frames 差异化）
- 攻击线预示：活跃帧前极淡飞白虚线预描"刀将走的那一笔"1-2 帧（战斗系统定义）

**2. 背刀/侧面威胁可读性（俯视角+无锁定兜底）**
- 敌人**转向对准玩家背/侧的过程必须可见**（朝向变化=身体墨形转动，不瞬移朝向）
- **背后敌人蓄势的听觉预兆**（低沉气声/脚步墨点声）——俯视角下玩家可能看不到身后，听觉是背刀公平性的兜底（战斗系统既定要求，AI 负责在 `ENEMY_ATTACK_TELEGRAPH` 中标记"玩家视野外"以触发听觉强化）

**3. 状态可读性**
- **Alert（警觉）** — 敌人转向玩家 + 短暂停顿，姿态可见（给玩家先手信号）
- **Stagger（硬直/被弹反）** — 明确的踉跄/破绽体态（战斗系统定义的淡墨残影表重心被卸），可视化 30 帧反击窗口
- **Search（搜索）** — 警觉但未锁定的巡视姿态，与 Idle 巡逻区分
- **敌人死亡** — 化飞白墨点归于留白（战斗系统统一死亡语言，敌人玩家对称）

**4. 音频映射**
- `ENEMY_ALERTED` → 敌人察觉的短促音效（如低喝、抽刀声）
- `ENEMY_ATTACK_TELEGRAPH` → 蓄势音（重攻击伴更明显的起手气声/兵器摩擦），背后敌人强化听觉
- `ENEMY_STAGGERED` → 被弹反的踉跄闷响
- 敌人死亡 → 共用战斗系统刀鸣（生死镜像）

📌 **Asset Spec** — 视听需求已定义。艺术圣经批准后，可运行 `/asset-spec system:enemy-ai` 生成敌人原型（刀客/长枪兵/盾卫/精英）的每资产视觉规格与生成提示。

## UI Requirements

敌人 AI 系统**刻意无 UI**，与战斗系统的"少即是多"原则一致：

- **无敌人血条**（一击必杀，敌人只有生/死二态）
- **无敌人状态图标**（警觉/攻击不用 UI 标记，而通过敌人的水墨姿态与蓄墨预告传达）——保持写意画面纯净
- **无威胁指示器/警告箭头**：背后威胁靠听觉兜底（见 Visual/Audio），不靠 UI 箭头。这是刻意的沉浸设计，把"读威胁"变成玩家技能而非 UI 依赖

> 📌 **UX Flag — 敌人 AI**：本系统无 UI，威胁可读性完全依赖敌人姿态/蓄墨/听觉。若 Phase 4 运行 `/ux-design`，"玩家能否在无 UI 辅助下读懂多敌威胁与背后威胁"应作为高优先级 UX 验证项，尤其确认俯视角下背后威胁的听觉兜底是否足够（否则可能需最小化的方向性听觉/边缘视觉提示，作为公平性保底）。

## Acceptance Criteria

**感知：**

**GIVEN** 玩家进入敌人警觉圈（400px）且视线无阻挡，**WHEN** 感知周期执行，**THEN** 敌人从 Idle 转入 Alert，转向玩家。

**GIVEN** 玩家与敌人之间有静态墙体，**WHEN** 敌人调用 `checkLineOfSight`，**THEN** 返回 false，敌人不进入追击（视线阻挡）。

**GIVEN** 玩家离开视线，**WHEN** 超过 `search_duration`（180 帧）未重新发现，**THEN** 敌人从 Search 返回 Idle/Patrol。

**行为决策：**

**GIVEN** 玩家在攻击圈外、追击圈内，**WHEN** 决策周期执行，**THEN** 敌人选择 Approach，向玩家移动。

**GIVEN** 玩家进入攻击圈且攻击冷却就绪且敌人持攻击令牌，**WHEN** 决策执行，**THEN** 敌人进入 Attack（先蓄墨预告）。

**攻击执行（公平性核心）：**

**GIVEN** 敌人发起攻击，**WHEN** 进入攻击流程，**THEN** 必先播放 `telegraph_frames`（默认 18 帧）蓄墨预告并发布 `ENEMY_ATTACK_TELEGRAPH`，之后才进入活跃帧。

**GIVEN** 敌人攻击活跃帧命中玩家，**WHEN** 裁决执行，**THEN** 经战斗系统同一裁决通道（非 AI 自行判定），玩家死亡。

**GIVEN** 玩家从敌人正背后攻击（>120°），**WHEN** 命中裁决，**THEN** 背刀必死，敌人无法防御（对称适用战斗方向规则）。

**GIVEN** 敌人在蓄墨预告中玩家已闪避离开攻击圈，**WHEN** 攻击完成，**THEN** 挥空（WHIFF），敌人进入后摇硬直。

**防御（部分敌人）：**

**GIVEN** 盾卫敌人（canDefend）面对玩家正面攻击，**WHEN** 玩家攻击命中正面，**THEN** 敌人可格挡（对称适用战斗防御裁决）；玩家需背刀或破盾。

**GIVEN** 精英敌人具备弹反，**WHEN** 玩家攻击落入敌人弹反窗口，**THEN** 敌人弹反成功，玩家进入硬直（对称）。

**多敌协同：**

**GIVEN** 4 个敌人同时进入攻击圈、`max_simultaneous_attackers=2`，**WHEN** 决策执行，**THEN** 最多 2 个敌人同时攻击，其余包抄/退避。

**被弹反：**

**GIVEN** 敌人攻击被玩家弹反，**WHEN** 弹反结算，**THEN** 敌人进入 30 帧硬直（`parry_counter_stun`），暴露反击窗口。

**武器对称：**

**GIVEN** 敌人武器耐久归零断裂，**WHEN** 断裂结算，**THEN** 敌人进入空手状态，无法攻击，转为退避/拾取（武器损坏规则对称适用）。

**暂停：**

**GIVEN** 场景 `suspend()` 时敌人正在攻击活跃帧，**WHEN** 暂停，**THEN** 冻结 AI 状态与帧计数，`resume()` 从冻结点继续。

**性能：**

**GIVEN** 场景中 10 个活跃敌人 AI，**WHEN** 游戏以 60 FPS 运行，**THEN** AI 决策总耗时 < 2ms/帧（视线检测按 `perception_tick` 分摊，不每帧全算）。

## Open Questions

- **`telegraph_frames` 的公平基线（最高优先级，跨系统）** — 蓄墨预告帧长需与玩家控制 `parry_window`(6)/闪避帧、战斗系统方向阈值整体原型验证，确定"可躲但不拖沓"的甜点。owner: game-designer + combat-system + enemy-ai，目标：垂直切片早期原型（全项目最需验证）。
- **背后威胁的听觉兜底是否足够公平？** — 俯视角+无锁定下，玩家可能看不见背后蓄势的敌人。纯听觉预兆是否足够，还是需最小化的边缘视觉提示？owner: enemy-ai + ux-designer，目标：MVP 玩测。
- **寻路方案（架构决策）** — 敌人绕过障碍是用网格寻路（A*）、导航网格，还是简单沿墙滑动？影响性能与行为质量。owner: ai-programmer，目标：架构阶段 ADR。
- **敌人 AI 决策频率** — 每帧决策 vs 按 tick 决策（性能 vs 响应）的平衡点。owner: ai-programmer，目标：架构阶段 ADR + 性能玩测。
- **精英敌人弹反的可读性** — 敌人弹反玩家攻击时，玩家能否读懂"我被弹反了、该防反击"？需与战斗系统弹反 VFX 对称设计。owner: enemy-ai + combat-system，目标：垂直切片。
- **（跨 GDD 评审新增 2026-07-18）预告帧确定性作为公平规则** — 精英预告 8–12f 处于人类反应下限，公平性仅在「learn-by-death」预测模型下成立，而该模型要求每种攻击的 `telegraph_frames` **确定性固定**（同一攻击每次同帧）。当前无 GDD 将此列为显式规则。→ 应将「敌人每种攻击的预告帧确定性固定」升格为显式公平规则。owner: enemy-ai + combat-system，目标：垂直切片早期原型。
