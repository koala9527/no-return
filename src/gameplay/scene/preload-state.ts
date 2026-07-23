import { SCENE_CONFIG } from '@/config/scene-config';
import type { AssetCounts, PreloadState } from './types';

/**
 * 预加载 readiness(ADR-006 D29 Formula 4.3,修正版,纯函数)。
 *
 * ```
 * ready = (A_total == 0) ? true                                  // 空预加载旁路(消 0/0=NaN 挂起)
 *       : (A_critical == A_total_critical) AND (P_complete >= P_threshold)
 * ```
 * `A_total==0` → true(title/menu/pause/death/victory/settings 即时切换,绝不触 loader)。
 */
export function computeReadiness(counts: AssetCounts, threshold: number = SCENE_CONFIG.preloadThreshold): boolean {
  if (counts.total === 0) {
    return true; // 空预加载旁路:永不产生 NaN
  }
  const pComplete = counts.loaded / counts.total;
  return counts.criticalLoaded === counts.criticalTotal && pComplete >= threshold;
}

/**
 * 预加载状态机(ADR-006 D29,可注入单测)。
 *
 * ```
 * IDLE ──start(总数>0)──▶ LOADING ──complete+readiness──▶ READY ──consume──▶ IDLE
 *   └──start(总数=0)──▶ READY(旁路,loader 不调)
 * LOADING ──criticalError──▶ FAILED ──fallback──▶ IDLE(回退到上一稳定场景)
 * LOADING ──interrupt──▶ INTERRUPTED ──resume──▶ LOADING
 * ```
 *
 * `enteredLoading` 是「loader.load 是否被调用」的代理 —— warm-respawn 缓存保留时应恒为 false
 * (`T_preload=0` by construction,ADR-006 §3.1 可测断言)。
 */
export class PreloadMachine {
  private _state: PreloadState = 'IDLE';
  private _enteredLoading = false;
  private readonly threshold: number;

  constructor(threshold: number = SCENE_CONFIG.preloadThreshold) {
    this.threshold = threshold;
  }

  get state(): PreloadState {
    return this._state;
  }

  /** 是否曾进入 LOADING(= loader.load 被调用的代理)。 */
  get enteredLoading(): boolean {
    return this._enteredLoading;
  }

  /** 开始预加载:空组即时旁路到 READY(不触 loader);否则进 LOADING。 */
  start(counts: AssetCounts): PreloadState {
    if (counts.total === 0) {
      this._state = 'READY'; // 空预加载旁路
      return this._state;
    }
    this._state = 'LOADING';
    this._enteredLoading = true;
    return this._state;
  }

  /** loader 'complete':readiness 满足 → READY。 */
  complete(counts: AssetCounts): PreloadState {
    if (this._state === 'LOADING' && computeReadiness(counts, this.threshold)) {
      this._state = 'READY';
    }
    return this._state;
  }

  /** 关键资源 loaderror → FAILED(非关键不触发)。 */
  criticalError(): PreloadState {
    if (this._state === 'LOADING') {
      this._state = 'FAILED';
    }
    return this._state;
  }

  /** 战斗抢焦点 → INTERRUPTED(已加载资源不丢)。 */
  interrupt(): PreloadState {
    if (this._state === 'LOADING') {
      this._state = 'INTERRUPTED';
    }
    return this._state;
  }

  /** 回到 idle 场景 → 续加载。 */
  resume(): PreloadState {
    if (this._state === 'INTERRUPTED') {
      this._state = 'LOADING';
    }
    return this._state;
  }

  /** scene.start 消费 READY → IDLE。 */
  consume(): PreloadState {
    if (this._state === 'READY') {
      this._state = 'IDLE';
    }
    return this._state;
  }

  /** FAILED 回退到上一稳定场景 → IDLE。 */
  fallback(): PreloadState {
    if (this._state === 'FAILED') {
      this._state = 'IDLE';
    }
    return this._state;
  }
}
