# Epic: 场景管理系统

> **Layer**: Foundation
> **GDD**: design/gdd/scene-management.md
> **Architecture Module**: SceneFlow(加载/切换、事件驱动预加载、生命周期、warm-respawn)
> **Status**: Ready
> **Stories**: Not yet created — run `/create-stories scene-management`

## Overview

Foundation 层的场景协调枢纽:场景加载与切换、事件驱动的粗粒度预加载、暂停/恢复/关闭生命周期、
死亡→重开的 warm-respawn。消费 combat 的 `VICTORY`/`PLAYER_DIED` 驱动转场;为 HUD/player-control
提供 suspend/resume/shutdown 生命周期。

## Governing ADRs

| ADR | Decision Summary | Engine Risk |
|-----|-----------------|-------------|
| ADR-006: Scene/Preload/Input-Device | 事件驱动粗粒度预加载(替代帧分片);FAILED/INTERRUPTED 状态;`A_total==0⟹ready`(防 NaN 挂起);warm-respawn 资产缓存保留 vs 状态重置;pause→settings returnTo | MEDIUM |
| ADR-002: Event Bus & Combat Resolution | 消费 combat 单一 `VICTORY`/`PLAYER_DIED`(不再自仲裁);场景 shutdown 驱动下游 off() | LOW |
| ADR-001: Frame-Clock | 生命周期通知 + 暂停当帧原子冻结 gameplay | MEDIUM |

## GDD Requirements(GDD+ADR 追溯,TR-ID 待 /architecture-review)

| 需求 | 来源 | ADR 覆盖 |
|------|------|----------|
| 事件驱动预加载(idle 整批 + 单帧 hitch 离战斗路径) | GDD Formula 4.2(机械修复) | ADR-006 ✅ |
| readiness `A_total==0⟹ready=true`(防死亡画面 NaN 挂起) | GDD Formula 4.3(机械修复) | ADR-006 ✅ |
| 预加载状态机含 FAILED/INTERRUPTED | GDD 状态机 | ADR-006 ✅ |
| warm-respawn:Phaser 缓存保留 + gameplay 状态重置起始武器 | GDD §3.1 | ADR-006/004 ✅ |
| HUD/player 生命周期通知 suspend/resume/shutdown | GDD §7(机械修复) | ADR-002 ✅ |
| 消费 combat VICTORY/PLAYER_DIED、删冗余仲裁 | GDD Edge 8 | ADR-002 ✅ |

## Definition of Done

- 所有 stories 经 `/story-done` 关闭
- `scene-management.md` 验收标准验证(含 readiness 边界、生命周期顺序)
- Logic stories 有通过的 `tests/unit/scene/` 单测(注入并发事件断言目标场景选择)

## Next Step

Run `/create-stories scene-management`。
