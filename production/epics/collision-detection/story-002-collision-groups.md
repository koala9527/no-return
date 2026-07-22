# Story 002: 碰撞组装配与阻挡解算

> **Epic**: 碰撞检测系统
> **Status**: Ready
> **Layer**: Foundation
> **Type**: Integration
> **Estimate**: M
> **Manifest Version**: 2026-07-21

## Context

**GDD**: `design/gdd/collision-detection.md`(交互矩阵、检测模式、AC2、Static×Static)
**Requirement**: `TR-collision-002`(待登记)— 7 碰撞组、Collider/Overlap 模式、阻挡解算
**ADR Governing**: ADR-002(事件总线)— 矩阵标签仅表交互**类型**、不裁决生死
**Engine**: Phaser 3.90.0 | **Risk**: LOW
**Engine Notes**: Phaser Arcade `collider`(阻挡)vs `overlap`(检测);碰撞组连线按矩阵装配
**Manifest 规则**: Required=检测层不裁决死亡;Forbidden=在 collision 发布生死事件

## Acceptance Criteria
- [ ] 7 碰撞组(Player/Enemy Body/Attack、Static、Hazard、Pickable)按交互矩阵装配
- [ ] Static×Static=❌(不注册碰撞,允许美术重叠)
- [ ] AC2:身体×静态 → Collider 模式:解算后 AABB 穿透=0、法向速度归零、切向保留(可沿墙滑)
- [ ] `✅ 阻挡`=Collider;`✅ *重叠`=Overlap(触发回调,不产生物理)
- [ ] Hazard 组作 MVP **接口桩**(行为/致死延后 VS,见 D8)

## Implementation Notes
用 Phaser physics group + `this.physics.add.collider/overlap` 按矩阵连线。阻挡走 collider(Arcade 自动分离到接触点+保留切向——不要断言「位置不变」)。重叠走 overlap 只触发回调,致死路由战斗系统。Hazard 组注册但行为 stub。

## Out of Scope
- story-003: 攻击命中 onHit 逻辑
- story-004: 拾取目标 / onPickup
- Hazard 致死行为(VS,环境机关系统)

## QA Test Cases
- **AC2**: Given 玩家身体 overlap 静态墙 · When 尝试穿过 · Then 解算后穿透=0、法向速度=0、切向速度保留;沿墙移动不被完全锁死
- **Static×Static**: Given 两静态物重叠 · Then 不触发碰撞(不注册)
- **矩阵**: Given Player Attack × Enemy Body · Then Overlap 模式(onHit);Player Attack × Static · Then ❌(不注册)

## Test Evidence
**Type**: Integration → `tests/integration/collision/collision_groups_test.ts` OR 阻挡解算单测
**Status**: [ ] Not yet created

## Dependencies
- Depends on: story-001(重叠原语)
- Unlocks: story-003, story-004
