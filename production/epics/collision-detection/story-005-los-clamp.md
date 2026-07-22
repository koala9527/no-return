# Story 005: 视线检测与退化输入守卫

> **Epic**: 碰撞检测系统
> **Status**: Ready
> **Layer**: Foundation
> **Type**: Logic
> **Estimate**: S
> **Manifest Version**: 2026-07-21

## Context

**GDD**: `design/gdd/collision-detection.md`(checkLineOfSight、AC6、AC9、尺寸 clamp Edge)
**Requirement**: `TR-collision-005`(待登记)— 视线查询 + 尺寸 clamp 守卫
**ADR Governing**: ADR-001(帧钟/确定性)· 相关:enemy-ai 消费 checkLineOfSight
**Engine**: Phaser 3.90.0 | **Risk**: LOW
**Engine Notes**: 视线=线段-对-AABB 射线检测(非 Arcade 内置重叠);须自实现
**Manifest 规则**: Required=退化输入 clamp 守卫、数据驱动;Forbidden=硬编码尺寸

## Acceptance Criteria
- [ ] AC6:`checkLineOfSight(from, to)` — 路径与 **Static** 环境相交 → 返回 `false`;否则 `true`(仅 Static 遮挡视线)
- [ ] AC9:碰撞体尺寸设为 0 或 -1 → 均 clamp 到 1×1 像素(最小有效值 1),并输出警告日志
- [ ] 视线擦角边界:射线恰切过 Static 角点的输出明确定义

## Implementation Notes
`checkLineOfSight` = 线段(from→to)对 Static 组各 AABB 的射线-盒相交测试(slab method 或 Phaser `Geom.Intersects.LineToRectangle`),任一 Static 相交即 false。**仅 Static 遮挡**(Hazard/Enemy Body 不阻挡视线,除非后续 GDD 扩展)。尺寸 clamp:碰撞体初始化时 `w = max(1, w)`、`h = max(1, h)`,输入 ≤0 告警。

## Out of Scope
- story-003: 攻击命中
- story-004: 拾取
- 敌人 AI 如何使用视线结果(enemy-ai epic)

## QA Test Cases
- **AC6**: Given 敌→玩家视线穿过 Static 墙 · When checkLineOfSight · Then false;无遮挡 · Then true
- **AC6 边界**: Given 射线恰切 Static 角点 · Then 输出确定(按实现定义,文档化)
- **AC9**: Given 尺寸=0 · When 初始化 · Then clamp 到 1×1 + 告警;尺寸=-1 · Then 同样 1×1 + 告警
- Edge: 有效尺寸=1 不变(不被 clamp)

## Test Evidence
**Type**: Logic → `tests/unit/collision/collision_los_clamp_test.ts` — 必须存在且通过
**Status**: [ ] Not yet created

## Dependencies
- Depends on: story-001
- Unlocks: 敌人 AI(checkLineOfSight)
