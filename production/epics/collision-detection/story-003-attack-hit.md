# Story 003: 攻击命中判定(onHit 恰一次 + 最近目标 + 确定性)

> **Epic**: 碰撞检测系统
> **Status**: Ready
> **Layer**: Foundation
> **Type**: Logic
> **Estimate**: L
> **Manifest Version**: 2026-07-21

## Context

**GDD**: `design/gdd/collision-detection.md`(攻击判定规则、Edge 同帧多命中、AC1/AC3/AC7/AC-B3/AC-B4)
**Requirement**: `TR-collision-003`(待登记)— 攻击命中检测、单次触发、确定性最近目标
**ADR Governing**: ADR-001(帧钟/活跃帧/可注入时钟)· 次:ADR-002(onHit 仅重叠事件)
**Engine**: Phaser 3.90.0 | **Risk**: MEDIUM
**Engine Notes**: 活跃帧以逻辑帧计(取自 animation 活跃帧数据);确定性靠注入固定帧时钟
**Manifest 规则**: Required=帧@60fps、确定性(相同输入同帧同结果);Forbidden=Arcade 遍历顺序裁决、墙钟

## Acceptance Criteria
- [ ] AC1/AC3:攻击判定区在活跃帧内与身体重叠 ≥1px → `onHit(attacker,target)` **恰一次**(不断言死亡)
- [ ] AC-B3:一次挥砍活跃窗口横跨 N 逻辑帧、持续重叠同目标 → onHit **恰一次**(首次重叠帧触发,随后禁用碰撞体)
- [ ] AC7:攻击区覆盖多目标 → 只**攻击者中心到目标中心距离最小**者触发 onHit;等距取**最小实体 ID**
- [ ] AC-B4:相同位置/尺寸/时序输入,注入固定帧时钟重放 M 次 → 每次同一逻辑帧触发相同事件序列
- [ ] 目标已死时立即禁用攻击碰撞体,不再触发后续 onHit

## Implementation Notes
攻击碰撞体在活跃帧启用(`enableAttackCollider`)。命中记账:每次攻击对同一目标只触发一次——首次重叠帧触发 `onHit` 后禁用碰撞体。多目标:计算攻击者中心到各候选目标中心欧氏距离,取最小;等距用 `min(entityId)` 决胜(**禁用** Arcade 遍历顺序,不可复现)。此度量与 combat:400(30/45/50px→仅30px)对齐。确定性:所有时序走注入的 `IFrameClock`(ADR-001),无 `Date.now()`/墙钟。

## Out of Scope
- 致死/无敌帧裁决(战斗系统 ADR-002)
- story-001: 底层重叠原语
- story-004: 拾取

## QA Test Cases
- **AC1**: Given 玩家攻击区活跃帧 overlap 敌身 1px · When 判定 · Then onHit(player,enemy) 触发次数==1
- **AC-B3**: Given 活跃窗口 6 帧持续重叠同敌 · When 6 帧执行 · Then onHit 总次数==1(首帧);第2-6帧不重复
- **AC7**: Given 攻击区覆盖 3 敌,中心距 30/45/50px · When 判定 · Then 仅 30px 者 onHit;两敌等距 40px → 取 min(id)
- **AC-B4**: Given 固定输入 + 注入帧时钟 · When 重放 100 次 · Then 事件序列逐次逐帧相同(确定性)
- Edge: 目标死亡标记后攻击碰撞体禁用 → 无后续 onHit

## Test Evidence
**Type**: Logic → `tests/unit/collision/collision_attack_hit_test.ts` — 必须存在且通过
**Status**: [ ] Not yet created

## Dependencies
- Depends on: story-001, story-002
- Unlocks: 战斗系统 epic(消费 onHit)
