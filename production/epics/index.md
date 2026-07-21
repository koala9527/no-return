# Epics Index

Last Updated: 2026-07-21
Engine: Phaser 3.90.0
Manifest Version: 2026-07-21

> 追溯说明:`architecture.md` 主文档与 `tr-registry.yaml` 待 `/architecture-review` 补;
> 当前 epic/story 经 **GDD + ADR 直接追溯**(story → GDD 需求 → 6 份 Accepted ADR)。

| Epic | Layer | System | GDD | Governing ADRs | Stories | Status |
|------|-------|--------|-----|----------------|---------|--------|
| 碰撞检测系统 | Foundation | collision-detection | `collision-detection.md` | ADR-002, ADR-001 | Not yet created | Ready |
| 输入系统 | Foundation | input-system | `input-system.md` | ADR-003, ADR-006, ADR-001 | Not yet created | Ready |
| 场景管理系统 | Foundation | scene-management | `scene-management.md` | ADR-006, ADR-002, ADR-001 | Not yet created | Ready |
| 相机系统 | Foundation | camera-system | `camera-system.md` | ADR-005, ADR-001 | Not yet created | Ready |

## Layer Progress

| Layer | Epics | Status |
|-------|-------|--------|
| Foundation | 4 / 4 | ✅ 已定义 |
| Core | 0 / 3 | 待 `/create-epics layer:core`(武器/战斗/玩家控制) |
| Feature | 0 | 待 Core 近完成 |
| Presentation | 0 | 待 Feature+Core |

## Next Step

`/create-stories collision-detection`(依赖顺序第一,7 系统依赖它),逐个 epic 建 stories。
