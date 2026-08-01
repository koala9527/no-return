/**
 * 场景管理配置(ADR-006,data-driven)。
 */
export const SCENE_CONFIG = {
  /** 场景栈最大深度(base + 1 overlay;拒绝堆叠第三个)。 */
  stackMaxDepth: 2,
  /** readiness 完成度阈值(2% 非关键容差)。 */
  preloadThreshold: 0.98,
} as const;
