/**
 * 场景管理类型(见 `design/gdd/scene-management.md`、ADR-006 D29/D30)。
 */

/** MVP 场景键。 */
export type SceneKey = 'title' | 'menu' | 'gameplay' | 'pause' | 'settings' | 'death' | 'victory';

/** 预加载状态(ADR-006 D29 扩展:含 FAILED/INTERRUPTED)。 */
export type PreloadState = 'IDLE' | 'LOADING' | 'READY' | 'FAILED' | 'INTERRUPTED';

/** 资源组计数(readiness 公式 4.3 输入)。 */
export interface AssetCounts {
  /** 组内资源总数。 */
  total: number;
  /** 已完成(decode+upload)数。 */
  loaded: number;
  /** 关键资源总数(玩家/敌人 sprite、核心音频)。 */
  criticalTotal: number;
  /** 已完成的关键资源数。 */
  criticalLoaded: number;
}

/** 场景切换携带数据(returnTo 用于 pause↔settings 深度 2 派发)。 */
export interface SceneData {
  returnTo?: SceneKey;
}

/** 预加载中断原因。 */
export type InterruptReason = 'gameplay-focus' | 'battle';
