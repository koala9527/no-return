/**
 * 相机系统常量(ADR-005,data-driven,禁硬编码)。
 * 帧@60fps 为规范单位;ms 仅在 shake 边界换算。见 `design/gdd/camera-system.md`、entities.yaml。
 */
export const CAMERA_CONFIG = {
  /** 视野(设计分辨率)。 */
  viewport: { width: 1280, height: 720 },
  /** 死区(480×270,相机静止区)。 */
  deadzone: { width: 480, height: 270 },
  /** 探索态跟随 lerp(表现瞬态,非公平边距)。 */
  followLerpExplore: 0.1,
  /** 战斗态跟随 lerp(柔化)。 */
  followLerpCombat: 0.04,
  /** 战斗模式滞后帧(30f=500ms 迟滞,防抖切)。 */
  combatModeCooldownFrames: 30,
  /** 单帧位移超此值 → 硬切(centerOn)不 lerp(传送/重生)。 */
  teleportSnapThreshold: 640,

  /** look-ahead 距离(px,ADR-005 D26;量化 ≤ 反应边距,玩测标定占位)。 */
  lookaheadDistancePx: 100,
  /** look-ahead 平滑 lerp(逻辑时钟,防转向甩镜)。 */
  lookaheadLerp: 0.08,

  /** 震动三档(intensity 相对视宽;durationFrames)。strong=敌死、weak=重击;medium=机关(MVP 无调用者)。 */
  shake: {
    strong: { intensity: 0.006, durationFrames: 7 },
    medium: { intensity: 0.004, durationFrames: 6 },
    weak: { intensity: 0.0025, durationFrames: 5 },
  },
  /** 峰值偏移硬钳(px)。 */
  shakeMaxOffsetPx: 8,

  /** 死亡定格帧(hitstop_kill,entities.yaml)。 */
  hitstopKillFrames: 5,
  /** 死亡后停留帧(~400ms,凝止)。 */
  deathHoldFrames: 24,
} as const;

/** 震动档位。 */
export type ShakeTier = 'strong' | 'medium' | 'weak';
