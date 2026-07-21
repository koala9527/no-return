# ADR-002: Event Bus Ownership & Combat Resolution Authority

## Status

Accepted

## Date

2026-07-21

## Last Verified

2026-07-21

## Decision Makers

technical-director (owner) · combat · player-control · collision-detection ·
scene-management · animation · HUD · enemy-ai. Human approval: "全按推荐"
(agenda decisions D7–D11 approved on their recommended direction), 2026-07-21.

## Summary

生死事件与同帧结算此前无单一权威:`PLAYER_DIED` 被 combat 与 player-control **双发布**
(下游被触发两次)、同帧胜负靠回调到达顺序仲裁(非确定)、环境机关致死三方契约冲突、
拾取提示目标无 owner、攻击令牌生命周期不完整。本 ADR 确立 **combat 为生死结算与生死事件的
唯一权威**,采用 **collect→resolve→apply 三相结算模型**保证同帧对称与确定性,并钉死全项目
事件总线的唯一发布者与载荷契约。

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | Phaser 3.90.0 |
| **Domain** | Core (combat resolution), Events, Scene flow |
| **Knowledge Risk** | LOW — 用 Phaser `EventEmitter`(`this.game.events` 全局总线 / 场景 `this.events`),API 在训练数据内且稳定 |
| **References Consulted** | `design/gdd/combat-system.md`(§3 生死结算, Formula 4 resolve_frame)、`design/gdd/scene-management.md`(转场触发)、`design/gdd/collision-detection.md`(onPickup)、`design/gdd/enemy-ai.md`(Formula 3 攻击令牌)、`design/registry/entities.yaml`(`mutual_kill_window`)、ADR-001 |
| **Post-Cutoff APIs Used** | None |
| **Verification Required** | (1) 确认全局事件总线选型(`game.events` vs 自建 mitt);(2) 确认 Phaser 场景 `shutdown` 时监听器 `off()` 时序,避免跨场景重复订阅 |

## Context

评审(2026-07-20)在 combat / scene-management / HUD / collision / animation 多份 GDD 交叉
发现:`PLAYER_DIED` 双发布者;combat 的即时式 `resolve_hit` 与批处理式 `resolve_frame` 两套
互斥结算模型且同帧平手规则未定(依赖回调顺序 = 非确定,违反确定性测试标准);"胜利时刻"
被同时写成玩家存活与玩家溶解;环境机关致死在 collision(直接致命)/ combat(可闪)/ weapon
(绕过战斗扣耐久)三处冲突且无 owner;拾取提示的连续目标无发布者(AC-05/23/24/26 不可实现);
攻击令牌只有获取门槛、无释放/再分配/池作用域规则。这些都压在「一击必杀」的公平与确定性上。

## Decision

**D-核心:combat 是生死结算与生死事件的唯一权威。** 所有生死判定、方向(背刀)、无敌帧交互、
耐久联动、胜利/死亡优先级由 combat 裁决并发布事件;其它系统只**消费**,不得自行发布生死事件。

### D7 · 三相结算模型 + 同帧 tie-break
每逻辑帧(ADR-001 固定 60Hz tick)combat 执行 **collect → resolve → apply**:
1. **collect** — 收集当帧所有命中对 `{attackerId, targetId, sourceType}`(不立即结算)。
2. **resolve** — 统一裁决:胜利优先 > 同帧对称双死 > 防御化解。默认**严格同帧双死**
   (`mutual_kill_window=0`,entities.yaml);「死者取消命中」仅**跨帧**生效(本帧已收集的命中照常结算)。
3. **apply** — 一次性应用死亡/事件。
删除孤儿旋钮 `attacker_priority_window`。tie-break 确定:同帧多结果按 `mutual_kill_window`
(0 = 双死);需非零互杀容差时改用具名 `mutual_kill_window` 而非攻击者优先。

### D8 · 环境机关致死 → 经 combat 裁决
机关致死走 combat(**可被无敌帧闪、遵守胜利优先**),不走 collision 直接致命。
`resolve_hit(attacker, target, sourceType)` 增加 `sourceType ∈ {MELEE, HAZARD, …}`;
无朝向来源(滚石/火海,HAZARD)跳过背刀方位、按无敌帧/防御裁决。环境机关系统属 Vertical Slice
(非 MVP),MVP 阶段 Hazard 碰撞组作稳定接口 **stub**,不阻塞实体对实体核心战斗。

### D9 · 胜利时刻 = 玩家存活
玩家同帧杀死最后一敌又被命中 → **VICTORY**:玩家完全存活、无死亡表现、直进胜利转场。
该帧**不发 `PLAYER_DIED`**,发独立 `VICTORY` 事件。删除 scene-management 的「血量归零」幽灵措辞。

### D10 · 拾取目标归属 = collision-detection
collision-detection 拥有**持续重叠目标选择**(复用其 onPickup 的最近规则,与拾取键同源),
发布 `PICKUP_TARGET_CHANGED`。保证「提示的目标 == 按键实际拾取物」,杜绝「显示 A 拾起 B」致死。

### D11 · 攻击令牌生命周期(enemy-ai)
最近合格者获取令牌;在 **recovery-start** 释放;池作用域 = **每遭遇战**;两持有者 windup **错峰**
(不同帧命中);非令牌敌人占**不同包围扇区**(避让算法细节延至 pathfinding ADR)。

### 事件契约表(唯一发布者 + 载荷)

| 事件 | 唯一发布者 | 载荷 | 主要消费者 |
|------|-----------|------|-----------|
| `PLAYER_DIED` | combat | `{cause, killerId, direction}` | scene-management, HUD, animation, camera |
| `ENTITY_KILLED` | combat | `{attackerId, targetId, result, signedAngle, weaponWeight}` | animation, HUD, VFX |
| `ENEMY_KILLED` | combat | `{enemyId, signedAngle, weaponWeight}`(HUD KillStill 具名、按 target 过滤) | HUD, animation |
| `VICTORY` | combat | `{lastEnemyId}` | scene-management |
| `KILL_FREEZE_ENTER` / `KILL_FREEZE_EXIT` | combat | `{victimId, frames}`(见 ADR-001) | animation, camera, HUD |
| `PICKUP_TARGET_CHANGED` | collision-detection | `{weaponId, displayName, phase: enter\|leave}` | HUD, weapon |
| `DURABILITY_CHANGED` / `WEAPON_PICKED_UP` / `WEAPON_BROKEN` | weapon | 见 ADR-004 | HUD, animation |

`signedAngle` 带符号(叉积符号区分左/右翼),供 Visual/Audio「红墨从正确体侧迸出」。

## Consequences

**正面**:生死事件单一权威 → 下游订阅一次、不重复触发;三相模型给同帧对称与确定性单测;
胜利/死亡语义无歧义、可观测、AC 可测;拾取「所见即所拾」。
**代价/风险**:combat 成为结算枢纽,须严格保持三相边界(collect 阶段不得产生副作用);
全局事件总线须在场景 `shutdown` 正确 `off()`(HUD 已有该拆卸契约)。

### Review Blockers Dissolved

| 阻塞(系统) | 决策 |
|---|---|
| PLAYER_DIED 双发布者(combat/player-control/HUD/animation) | D-核心 |
| 结算模型自相矛盾 + 同帧平手非确定(combat) | D7 |
| 环境机关致死三方冲突无 owner(collision/combat/weapon) | D8 |
| 胜利时刻存活 vs 溶解、无可观测胜利事件(combat/scene) | D9 |
| 拾取目标幽灵归属、PICKUP_TARGET_CHANGED 无 owner(collision/weapon/HUD) | D10 |
| 攻击令牌生命周期不完整(enemy-ai) | D11 |
| ENEMY_KILLED 命名 / 带符号载荷(HUD/animation) | 事件契约表 |

## ADR Dependencies

**Depends On**: ADR-001(帧时钟 / KILL_FREEZE 事件 / hit-stop 作用域)。
**Consumed By**: ADR-003(结算读取动作状态视图)、ADR-004(耐久联动)、ADR-005(生死事件驱动相机)、ADR-006(VICTORY/PLAYER_DIED 驱动转场)。

## GDD Requirements Addressed

combat-system(生死结算、Formula 4、事件清单)、scene-management(转场触发、胜负仲裁去重)、
collision-detection(PICKUP_TARGET_CHANGED)、enemy-ai(攻击令牌)、HUD(KillStill 具名事件)、
animation(斩杀节拍事件源)。机械修复联署:combat 事件段、scene §7 通知表、collision 拾取事件。
