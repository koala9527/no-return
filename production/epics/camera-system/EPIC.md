# Epic: 相机系统

> **Layer**: Foundation
> **GDD**: design/gdd/camera-system.md
> **Architecture Module**: Camera(俯视角跟随、死区、look-ahead、震动、死亡镜头)
> **Status**: Ready
> **Stories**: Not yet created — run `/create-stories camera-system`

## Overview

Foundation 层的相机:俯视角跟随玩家、死区、方向 look-ahead 安全边距、边界钳制、斩杀震动、
玩家死亡凝止镜头。look-ahead 是「一击必杀」公平的相机侧保障(防致命敌人被挡出屏)。封装 Phaser
相机 API,公平边距由帧率无关死区盒 + 逻辑帧 look-ahead 承载。

## Governing ADRs

| ADR | Decision Summary | Engine Risk |
|-----|-----------------|-------------|
| ADR-005: Camera Strategy | look-ahead 逻辑帧计算(`lookahead_distance_px=100`,不变式 `deadzone_half+lookahead ≤ 反应边距`);封装 Phaser;玩家死凝止无 shake(`death_hold_frames=24`);震动守卫(duration≤0 钳≥1帧、峰值±8px) | MEDIUM |
| ADR-001: Frame-Clock | look-ahead/死区追回在逻辑帧;render-delta lerp 仅表现插值 | MEDIUM |

## GDD Requirements(GDD+ADR 追溯,TR-ID 待 /architecture-review)

| 需求 | 来源 | ADR 覆盖 |
|------|------|----------|
| 边界钳制(小关卡分支:`level_size≤视野→camera=level_size/2`) | GDD Formula 4(机械修复) | ADR-005 ✅ |
| 死区 + look-ahead 安全边距(致命敌人不出屏) | GDD Open Q(公平) | ADR-005 ✅ |
| 震动守卫(除零→NaN 防护、峰值 ±8px、边界内钳) | GDD Formula 3(机械修复) | ADR-005 ✅ |
| 玩家死亡凝止无 shake(死亡路径不调 shake()) | GDD Rule7 / ADR-005 D28 | ADR-005 ✅ |
| HUD 层不震动(独立 UI 相机、显式 ignore-list) | GDD §相机分离 | ADR-005 ✅ |

## Definition of Done

- 所有 stories 经 `/story-done` 关闭
- `camera-system.md` 验收标准验证(含钳制边界、look-ahead 不变式)
- Logic stories 有通过的 `tests/unit/camera/` 单测;死区/震动为 Visual/Feel(截图 + 签核)

## Next Step

Run `/create-stories camera-system`。
