/**
 * 动画配置(纯表现,data-driven)。见 `design/gdd/animation-system.md`、ADR-001/003。
 * 动画不拥有任何权威数值 —— 帧/朝向/时长全从上游读取。
 */
export const ANIMATION_CONFIG = {
  /** 朝向象限数(8 方向)。 */
  octantCount: 8,
  /** 两象限边界(22.5°)去抖迟滞(度) —— 防近对角输入抖动闪烁。 */
  octantHysteresisDeg: 8,
  /** 默认武器集(缺武器时兜底)。 */
  defaultWeaponSet: 'long_saber',
  /** 4×4 方向动作表的运行时呈现参数。 */
  avatar: {
    frameSizePx: 128,
    feetYPx: 114,
    displayScale: 1.16,
    shadowWidthPx: 76,
    walkCyclePerFrame: 0.34,
    idleCyclePerFrame: 0.065,
    weaponLengthPx: 72,
    afterimageCount: 3,
    afterimageSpacingPx: 13,
    attack: {
      light: { windBackPx: 9, lungePx: 30, windDeg: 126, sweepDeg: 92, bodyWindDeg: 8, bodyFollowDeg: 13, trailPx: 30 },
      heavy: { windBackPx: 15, lungePx: 42, windDeg: 164, sweepDeg: 116, bodyWindDeg: 13, bodyFollowDeg: 19, trailPx: 42 },
      dash: { windBackPx: 5, lungePx: 58, windDeg: 105, sweepDeg: 78, bodyWindDeg: 6, bodyFollowDeg: 10, trailPx: 58 },
    },
    dodge: { liftPx: 8, squashX: 1.16, squashY: 0.78, trailPx: 54, rollTurns: 1 },
    guard: { crouchPx: 4, weaponDeg: -88, weaponRadiusPx: 9 },
    death: { frames: 24, rotationDeg: 82, sinkPx: 14 },
  },
} as const;
