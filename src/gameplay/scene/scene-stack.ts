import { SCENE_CONFIG } from '@/config/scene-config';
import type { SceneData, SceneKey } from './types';

/**
 * 场景栈(ADR-006 D30,纯逻辑,深度 ≤ 2)。
 *
 * base(gameplay/menu,overlay 存在时暂停但**永不停止**)+ 单一 overlay 槽。
 * pause↔settings 经 **replaceOverlay + returnTo** 互换,深度恒为 2(不升到 3)。
 */
export class SceneStack {
  private _base: SceneKey | null = null;
  private _overlay: SceneKey | null = null;
  private _overlayData: SceneData | null = null;
  private readonly maxDepth: number;

  constructor(maxDepth: number = SCENE_CONFIG.stackMaxDepth) {
    this.maxDepth = maxDepth;
  }

  /** 设置 base(切换根场景;清 overlay)。 */
  setBase(key: SceneKey): void {
    this._base = key;
    this._overlay = null;
    this._overlayData = null;
  }

  /** 压入 overlay(如 pause);超深度或已有 overlay 则拒绝(单槽)。 */
  pushOverlay(key: SceneKey, data?: SceneData): void {
    if (this._overlay !== null) {
      throw new Error(`overlay slot occupied by '${this._overlay}'; use replaceOverlay`);
    }
    if (this.depth() + 1 > this.maxDepth) {
      throw new Error(`scene stack would exceed max depth ${this.maxDepth}`);
    }
    this._overlay = key;
    this._overlayData = data ?? null;
  }

  /** 替换 overlay(pause↔settings;base 保留,深度不变)。 */
  replaceOverlay(key: SceneKey, data?: SceneData): void {
    if (this._overlay === null) {
      throw new Error('no overlay to replace');
    }
    this._overlay = key;
    this._overlayData = data ?? null;
  }

  /** 弹出 overlay(恢复 base)。 */
  popOverlay(): void {
    this._overlay = null;
    this._overlayData = null;
  }

  /** 返回:有 returnTo → 换回该场景;否则弹出(settings→back 派发)。 */
  back(): void {
    const returnTo = this._overlayData?.returnTo;
    if (returnTo !== undefined) {
      this.replaceOverlay(returnTo);
    } else {
      this.popOverlay();
    }
  }

  get base(): SceneKey | null {
    return this._base;
  }

  get overlay(): SceneKey | null {
    return this._overlay;
  }

  get overlayData(): SceneData | null {
    return this._overlayData;
  }

  /** 当前深度(base?1:0 + overlay?1:0)。 */
  depth(): number {
    return (this._base !== null ? 1 : 0) + (this._overlay !== null ? 1 : 0);
  }
}
