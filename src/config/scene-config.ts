/**
 * 场景管理配置(ADR-006,data-driven)。
 */
export const SCENE_CONFIG = {
  /** 场景栈最大深度(base + 1 overlay;拒绝堆叠第三个)。 */
  stackMaxDepth: 2,
  /** readiness 完成度阈值(2% 非关键容差)。 */
  preloadThreshold: 0.98,
  /** warm-respawn 武器重置目标(ADR-004 D19:武器状态不跨场景持久)。 */
  startingWeaponId: 'long_saber',
} as const;
