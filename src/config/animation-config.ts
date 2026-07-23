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
} as const;
