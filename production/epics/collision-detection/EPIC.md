# Epic: 碰撞检测系统

> **Layer**: Foundation
> **GDD**: design/gdd/collision-detection.md
> **Architecture Module**: Collision(AABB/圆形检测、分层、拾取目标发布)
> **Status**: Ready
> **Stories**: 5 created(见下方 Stories 表)

## Overview

Foundation 层的碰撞检测枢纽:AABB 与圆形重叠检测、分层碰撞组、视线检测、拾取目标的持续选择与发布。
7 个下游系统(战斗/武器/玩家/敌人/机关等)依赖其接口稳定性。本 epic 只负责**检测与信号**,
生死裁决归战斗系统(ADR-002)。

## Governing ADRs

| ADR | Decision Summary | Engine Risk |
|-----|-----------------|-------------|
| ADR-002: Event Bus & Combat Resolution | collision 拥有 `PICKUP_TARGET_CHANGED` 持续目标发布;机关致死经 combat(`sourceType`);检测层不裁决死亡 | LOW |
| ADR-001: Frame-Clock & Hit-Stop | 检测在固定 60Hz 逻辑 tick;确定性命中裁决(中心距 + 最小 id 决胜) | MEDIUM |

## GDD Requirements(GDD+ADR 追溯,TR-ID 待 /architecture-review)

| 需求 | 来源 | ADR 覆盖 |
|------|------|----------|
| AABB / 圆形重叠检测(严格边界:gap=0 不命中、overlap=1px 命中) | GDD §Formulas/AC | ADR-001 ✅ |
| 分层碰撞组装配(Static×Static 统一规则) | GDD §Detailed | ADR-002 ✅ |
| 确定性命中裁决(中心距度量 + 等距最小 id 决胜) | GDD 边界/AC | ADR-001 ✅ |
| 每次挥砍 onHit 恰好一次(跨物理步) | GDD AC | ADR-001 ✅ |
| `PICKUP_TARGET_CHANGED` 持续目标发布(与拾取键同源) | GDD §拾取 | ADR-002 ✅ |
| 机关组作 MVP stub(Hazard 行为延后 VS) | GDD AC4/AC10 | ADR-002 ✅ |
| 性能 < 0.5ms/帧(宽相:空间网格/四叉树) | GDD AC8 | ADR-001 ✅ |

## Definition of Done

- 所有 stories 经 `/story-done` 关闭
- `collision-detection.md` 全部验收标准验证
- Logic stories 有通过的 `tests/unit/collision/` 单测
- 命中裁决确定性(相同输入同帧同结果)有单测证据

## Stories

| # | Story | Type | Status | ADR |
|---|-------|------|--------|-----|
| 001 | 重叠检测原语(AABB+圆形+像素边界) | Logic | Ready | ADR-001 |
| 002 | 碰撞组装配与阻挡解算 | Integration | Ready | ADR-002 |
| 003 | 攻击命中判定(onHit 恰一次+最近+确定性) | Logic | Ready | ADR-001/002 |
| 004 | 拾取目标选择与 PICKUP_TARGET_CHANGED | Integration | Ready | ADR-002 |
| 005 | 视线检测与退化输入守卫 | Logic | Ready | ADR-001 |

> 依赖顺序:001 → 002 → {003, 004} → 005。
> Hazard 行为 + 空间网格宽相/性能基准延后(VS / 待碰撞宽相 ADR)。

## Next Step

`/dev-story production/epics/collision-detection/story-001-overlap-primitives.md`(实现 + TDD 单测)。
