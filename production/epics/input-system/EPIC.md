# Epic: 输入系统

> **Layer**: Foundation
> **GDD**: design/gdd/input-system.md
> **Architecture Module**: Input(键盘/手柄、死区、缓冲、命令、设备契约)
> **Status**: Ready
> **Stories**: Not yet created — run `/create-stories input-system`

## Overview

Foundation 层的输入底座:键盘/手柄读取、摇杆死区过滤、每动作独立输入缓冲、上下文 FSM、
以及 HUD 硬依赖的设备字形契约。一击必杀下走位即生死,输入公平性(死区、缓冲、延迟)是支柱级要求。

## Governing ADRs

| ADR | Decision Summary | Engine Risk |
|-----|-----------------|-------------|
| ADR-003: Action-State & Command Interface | 每动作独立缓冲槽 + FIFO;`consumeBufferedAction(action)` 唯一消费者=player-control;弹反从 Block 早帧派生(删独立 Parry) | LOW |
| ADR-006: Scene/Preload/Input-Device | `getActiveDevice()`/`getBinding()`/`INPUT_DEVICE_CHANGED`;绑定走 `input-bindings.json`;字形回退;MVP 无运行时重绑定 | MEDIUM |
| ADR-001: Frame-Clock | 缓冲时间源=可注入单调帧钟(非墙钟);输入→响应 ≤1 帧 | MEDIUM |

## GDD Requirements(GDD+ADR 追溯,TR-ID 待 /architecture-review)

| 需求 | 来源 | ADR 覆盖 |
|------|------|----------|
| 摇杆死区过滤(`filtered=sign(raw)·(\|raw\|−dz)/(1−dz)`,负半轴正确) | GDD Formula 1(机械修复) | ADR-003 ✅ |
| 每动作独立缓冲 + FIFO 消费 | GDD Core Rules | ADR-003 ✅ |
| 弹反=Block 早帧派生(单键) | GDD | ADR-003 ✅ |
| 设备契约 getActiveDevice/绑定查询 + INPUT_DEVICE_CHANGED | GDD §7(HUD 硬依赖) | ADR-006 ✅ |
| 上下文 FSM(Gameplay/Dead/Pause…按里程碑分级) | GDD Edge/上下文 | ADR-006 ✅ |
| 输入→状态转换 ≤1 帧(端到端延迟 AC) | GDD Overview/AC | ADR-001 ✅ |

## Definition of Done

- 所有 stories 经 `/story-done` 关闭
- `input-system.md` 验收标准验证(含死区负半轴、缓冲 FIFO 边界)
- Logic stories 有通过的 `tests/unit/input/` 单测

## Next Step

Run `/create-stories input-system`。
