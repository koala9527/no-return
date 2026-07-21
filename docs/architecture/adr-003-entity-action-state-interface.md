# ADR-003: Entity Action-State & Command Interface

## Status

Accepted

## Date

2026-07-21

## Last Verified

2026-07-21

## Decision Makers

technical-director (owner) · player-control · combat · animation · enemy-ai · input.
Human approval: "全按推荐" (agenda decisions D12–D17 approved on their recommended
direction), 2026-07-21.

## Summary

combat 与 animation 两个下游需要从 player-control / enemy-ai 读取攻击方的朝向、活跃帧、
防御与无敌状态,但这些接口评审判定「未承诺」,导致背刀裁决、防御化解、帧同步动画全部悬空。
本 ADR 确立一套**对称的目标动作-状态只读接口**(`getActionStateView()` 原子快照 +
`is_invincible/is_parrying/is_blocking` 谓词)、**连续单位向量朝向**、以及**输入命令契约**
(每动作独立缓冲 + 单一消费者、单键派生弹反、闪避取消语义)。所有时间以帧@60fps(ADR-001)。

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | Phaser 3.90.0 |
| **Domain** | Player systems, AI, Input, Animation, Combat |
| **Knowledge Risk** | LOW — 纯 TypeScript 接口/状态机契约,不依赖引擎特定 API;输入取 Phaser Keyboard/Gamepad plugin(训练数据内) |
| **References Consulted** | `design/gdd/player-control.md`(接口冻结清单, Formula 2 归一化, 闪避 Formula 4)、`design/gdd/combat-system.md`(背刀夹角, 防御谓词)、`design/gdd/animation-system.md`(getActionStateView 需求 Q1)、`design/gdd/input-system.md`(缓冲/弹反)、`design/gdd/enemy-ai.md`(视锥/turn_rate)、`design/registry/entities.yaml`、ADR-001 |
| **Post-Cutoff APIs Used** | None |
| **Verification Required** | (1) 确认 Phaser Gamepad plugin 品牌检测(Xbox/PS/Nintendo)可靠性(见 ADR-006 设备契约);(2) 摇杆连续向量量化/迟滞参数经玩测校准 |

## Context

评审在 player-control / combat / animation / enemy-ai / input 交叉发现:combat `resolve_hit`
需读目标 `is_invincible/is_parrying/is_blocking` + 朝向,但 player-control 冻结接口只有
`getCurrentAction/getFacing/isInActiveFrames`、enemy-ai 无对等快照 → 背刀与防御裁决悬空;
`getFacing()` 朝向表示未定(八向 vs 连续向量),键鼠 8 向 vs 手柄 360° 造成设备级不公平,
正对/正背 `acos` 溢出 NaN → 静默穿防击杀;输入缓冲模型自相矛盾(每动作独立 vs 全局单槽)、
`consumeBufferedAction` 签名在 input/player-control 分叉、弹反输入双模型;闪避取消 recovery
与「承诺」幻想冲突、取消帧 hitbox 致死语义未定且所有权错置于 animation。

## Decision

### D12 · 朝向 = 连续单位向量(全项目统一)
`getFacing(): Vector2`(归一化)为**冻结签名**。全项目走同一连续角度管线;combat 背刀用连续夹角
(`frontal_angle=60°` / `backstab_angle=120°`,combat 最高优先级公平旋钮不变);键鼠输入也经
统一量化 + 迟滞进入该管线(不降为象限)。**退化输入 clamp 守卫**:`dot` 先钳制 `[-1,1]` 再
`acos`(消 NaP);零向量(未移动实体)默认朝向常量;`d=0`(重合)按最小实体 id 决胜。
**MVP**:朝向 = 移动方向,鼠标**不独立瞄准**(「用身法瞄准」);`getAimDirection()` 随投掷回归
预留(ADR-004 D23),MVP 不实现。

### D13 · 输入缓冲 = 每动作独立槽 + FIFO
每个逻辑动作各一缓冲槽,**FIFO 消费**(硬直末先按的求生 Dodge 不被后按 Attack 覆盖/挤掉)。
签名统一 `consumeBufferedAction(action: ActionId): boolean`;**唯一消费者 = player-control
动作状态机**(input 只入队、不消费,combat 不直接消费)。时间源 = 可注入单调时钟(ADR-001 帧计数,
非场景本地墙钟),保确定性单测。

### D14 · 闪避可取消 recovery(纯逃生)
闪避可取消 startup/active/recovery。张力靠**稀缺 + 脆弱窗**维持:`dodge_cooldown=20` 帧、
**前 3 帧非无敌**(`is_invincible` 返回 `false`)。取消**即时**、立即关闭已生效 hitbox(纯逃生,
被取消攻击的 hitbox 不再致死)。**移除 animation 侧 `dodge_cancel_latency` 所有权**,取消/hitbox
结算语义归 player-control(状态机)+ combat(hitbox 权威)。须与 whiff 惩罚(ATTACK_WHIFFED,0 顿帧)
显式对齐:recovery 可取消但闪避稀缺 + 前摇脆弱,不架空「出刀即承诺」。

### D15 · 弹反 = 从 Block 按下时机派生(单键)
弹反不是独立动作,而是 Block 的早帧结果:按下 Block 后 `parry_window=6` 帧(entities.yaml)内
命中来袭 → 弹反;续按/超窗 → 普通格挡(优雅退化)。**input 删除独立 `Parry` 动作**、删除
「长按 >200ms = 持续格挡」的输入侧裁定(输入层看不到敌人攻击落点、无权裁弹反);`parry_window`
统一为帧、input 引用注册表值。弹反成败最终由 combat 命中时裁定(发 `PARRY_SUCCESS`)。

### D16 · 敌人方向感知 = 真视锥 + 近身全向
感知公式增方向项:`is_aware = d≤Ra AND checkLineOfSight AND (在视锥内 OR d≤close_awareness_radius)`。
新增旋钮 `vision_cone_angle`(视锥半角)、`close_awareness_radius`(近身全向,防永久贴正背不被发现)。
背刀盲区 = 视锥外;量化后向感知过渡延迟(帧)。

### D17 · 敌人 windup 瞄准锁定
telegraph **起始帧锁定**朝向;仅在预锁相位给极小追踪容差(不在活跃帧持续重新瞄准,否则「侧身闪、
绕侧后」核心反制失效)。新增旋钮 `turn_rate_deg_per_s`(可按敌人类型覆盖)。

### 对称目标状态只读接口(player-control + enemy-ai 均实现)

```ts
interface ActionStateView {
  state: EntityState;        // Neutral | Attacking | Blocking | Dodging | Staggered | Dead …
  action: ActionId | null;
  phase: 'startup' | 'active' | 'recovery' | null;
  framesInPhase: number;     // 帧@60fps(ADR-001)
  phaseFrameCount: number;   // 当前相位总帧数
  facing: Vector2;           // 归一化(D12)
  invincible: boolean;
}
getActionStateView(): ActionStateView;   // 原子快照,单帧一致
getFacing(): Vector2;                     // 冻结签名(D12)
isInActiveFrames(): boolean;
// 防御谓词(弹反/格挡成败由 combat 命中时裁定,非自判)
is_invincible(): boolean;
is_parrying(): boolean;   // 持防御 + 在 parry_window 内
is_blocking(): boolean;
```

combat `resolve_hit` 与 animation 帧下标经此消费;敌方同样暴露供 combat 查询敌人朝向/防御/无敌。
帧计数器冻结契约见 ADR-001(hit-stop 逐实体作用域)。

## Consequences

**正面**:两个硬下游(combat/animation)解锁;设备级公平(统一连续向量);退化输入不再静默穿防;
求生输入不被覆盖;闪避保命体验保留而不架空承诺;弹反单键低操作负担。
**代价/风险**:`getActionStateView()` 须每帧原子一致(不可返回撕裂状态);player-control/enemy-ai
须对称实现该接口(加性契约,不改现有冻结签名);连续向量量化/迟滞参数需玩测。

### Review Blockers Dissolved

| 阻塞(系统) | 决策 |
|---|---|
| getActionStateView / 防御谓词未承诺(combat/animation/player/enemy) | 接口节 |
| getFacing 表示未定、设备级不公平、acos NaN 穿防(player/combat) | D12 |
| 输入缓冲自相矛盾 + consumeBufferedAction 签名分叉(input/player) | D13 |
| 闪避取消 vs 承诺幻想 + 取消帧 hitbox 致死语义 + 所有权错置(player/combat/animation) | D14 |
| 弹反双输入模型 + 输入层越权裁弹反 + parry_window 双源(input/player) | D15 |
| 敌人无视锥、背刀盲区不存在(enemy-ai) | D16 |
| 敌人 windup 持续重瞄使绕侧失效(enemy-ai) | D17 |

## ADR Dependencies

**Depends On**: ADR-001(帧单位 / 逐实体帧计数器冻结)。
**Consumed By**: ADR-002(结算读取动作状态)、ADR-004(格挡/弹反耐久联动)、ADR-005(朝向驱动相机)。

## GDD Requirements Addressed

player-control(接口扩展、朝向、缓冲、闪避取消、弹反派生)、combat(防御谓词消费、背刀连续夹角)、
animation(getActionStateView 消费、帧下标)、enemy-ai(视锥/turn_rate、对称接口)、input(缓冲签名、
删独立 Parry、parry_window 引用注册表)。机械修复联署:player-control 接口段/状态机、input 缓冲段。
