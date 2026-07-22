# Story 001: 重叠检测原语(AABB + 圆形 + 像素边界)

> **Epic**: 碰撞检测系统
> **Status**: Ready
> **Layer**: Foundation
> **Type**: Logic
> **Estimate**: M
> **Manifest Version**: 2026-07-21

## Context

**GDD**: `design/gdd/collision-detection.md`(Formula 1/2、边界语义、AC-B1/B2)
**Requirement**: `TR-collision-001`(待 `/architecture-review` 登记)— AABB/圆形重叠检测,严格边界
**ADR Governing**: ADR-001(Frame-Clock)— 检测在固定 60Hz 逻辑 tick,确定性、可注入时钟
**Engine**: Phaser 3.90.0 | **Risk**: MEDIUM
**Engine Notes**: Arcade `{fps:60, fixedStep:true}` 须实装验证(ADR-001);内部 AABB 用严格 `<`/`>`
**Manifest 规则**: Required=帧@60fps 检测;Forbidden=墙钟依赖;数据驱动尺寸(不硬编码)

## Acceptance Criteria
- [ ] AC-B1:两碰撞体恰好贴边(gap=0,`x1+w1==x2`)→ 判**不碰撞**(严格 `<`/`>`)
- [ ] AC-B2:两碰撞体重叠恰 1px → 判**碰撞**
- [ ] AABB 公式:`(x1<x2+w2)&&(x1+w1>x2)&&(y1<y2+h2)&&(y1+h1>y2)`
- [ ] 圆形公式:`distance(c1,c2) < (r1+r2)`

## Implementation Notes
纯函数 `aabbOverlap(a, b): boolean` 与 `circleOverlap(a, b): boolean`,输入几何原语(x/y/w/h 或 x/y/r),无副作用、可注入。像素边界是「一刀生一刀死」公平锚点——严格不等号是硬契约。尺寸下界见 story-005(clamp);本 story 假设合法输入。

## Out of Scope
- story-002: 碰撞组装配 / 阻挡解算
- story-003: 攻击命中判定(onHit)
- story-005: 尺寸 clamp

## QA Test Cases
- **AC-B1**: Given 框A(0,0,10,10)、框B(10,0,10,10)(gap=0) · When aabbOverlap · Then false · Edge: `x1+w1==x2` 精确相等
- **AC-B2**: Given 框A(0,0,10,10)、框B(9,0,10,10)(重叠1px) · When aabbOverlap · Then true · Edge: 重叠恰 1px
- **AABB**: Given 示例(100,100,32,64)vs(120,110,32,64) · Then true
- **圆形**: Given (200,200,r50)vs(230,220,r16),dist=36.06 · Then true(<66);dist 恰=r1+r2 → false(严格 `<`)

## Test Evidence
**Type**: Logic → `tests/unit/collision/collision_overlap_test.ts` — 必须存在且通过
**Status**: [ ] Not yet created

## Dependencies
- Depends on: None(检测原语,最底层)
- Unlocks: story-002, story-003
