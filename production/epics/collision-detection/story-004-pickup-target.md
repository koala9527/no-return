# Story 004: 拾取目标选择与 PICKUP_TARGET_CHANGED

> **Epic**: 碰撞检测系统
> **Status**: Ready
> **Layer**: Foundation
> **Type**: Integration
> **Estimate**: M
> **Manifest Version**: 2026-07-21

## Context

**GDD**: `design/gdd/collision-detection.md`(拾取交互、AC5/AC5b、D10)
**Requirement**: `TR-collision-004`(待登记)— 拾取目标 owner + 事件 + onPickup 同源
**ADR Governing**: ADR-002(事件总线 D10)— collision 是拾取目标唯一 owner,发 `PICKUP_TARGET_CHANGED`
**Engine**: Phaser 3.90.0 | **Risk**: LOW
**Engine Notes**: 事件走 Phaser EventEmitter;场景 shutdown 须 off() 拆卸
**Manifest 规则**: Required=`PICKUP_TARGET_CHANGED` 发布者=collision;提示目标==实际拾取物(同源)

## Acceptance Criteria
- [ ] collision 持续维护重叠拾取目标选择(复用最近规则,与拾取键同源)
- [ ] 目标进入/离开 → 发布 `PICKUP_TARGET_CHANGED{weaponId, displayName, phase: enter|leave}`
- [ ] AC5:玩家 overlap Pickable 期间按拾取键 → `onPickup(item)` 恰一次,且 item == 当前 PICKUP_TARGET(同源,防「显示A拾B」)
- [ ] AC5b(负例):overlap 但**未**按键 → 发 PICKUP_TARGET_CHANGED(提示归 HUD),但**不** onPickup

## Implementation Notes
每帧对 Player Body × Pickable 的 overlap 集合选最近目标(中心距,同 story-003 度量),目标变化时发 `PICKUP_TARGET_CHANGED`。按拾取键时 `onPickup` 的对象**必须**是当前发布的目标(同一选择函数,单一真源)。HUD 消费事件显示提示——collision 不画 UI。

## Out of Scope
- 拾取提示 UI 渲染(HUD 系统)
- 武器切换逻辑(武器系统)

## QA Test Cases
- **AC5**: Given 玩家 overlap 武器A(最近) · When 按拾取键 · Then onPickup(武器A) 次数==1,且 == 当前 PICKUP_TARGET
- **AC5b**: Given overlap 武器A 未按键 · Then PICKUP_TARGET_CHANGED{enter,武器A} 发布,onPickup 次数==0
- **同源**: Given 同时 overlap 武器A(30px)、武器B(50px) · Then PICKUP_TARGET=武器A;按键 onPickup==武器A(非B)
- Edge: 离开重叠 → PICKUP_TARGET_CHANGED{leave}

## Test Evidence
**Type**: Integration → `tests/integration/collision/collision_pickup_test.ts` OR 目标选择单测
**Status**: [ ] Not yet created

## Dependencies
- Depends on: story-001, story-002
- Unlocks: 武器系统(onPickup)、HUD(PICKUP_TARGET_CHANGED)
