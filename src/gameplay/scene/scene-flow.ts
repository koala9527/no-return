import { PreloadMachine } from './preload-state';
import { SceneStack } from './scene-stack';
import type { SceneKey } from './types';

/** 场景生命周期目标(玩家/HUD 等,由场景管理 suspend/resume/shutdown 通知)。 */
export interface SceneLifecycleTarget {
  suspend(): void;
  resume(): void;
}

/**
 * SceneFlow —— 场景协调枢纽(ADR-006 Foundation)。
 *
 * 消费 combat 单一 `VICTORY`/`PLAYER_DIED`(不自仲裁,ADR-002);驱动 warm-respawn(缓存保留、
 * 武器状态重置 ADR-004 D19)、pause↔settings 深度 2 转场、以及对下游的 suspend/resume/shutdown 生命周期。
 *
 * 纯逻辑 + 依赖注入(warm-respawn 回调 + 生命周期目标);可确定性单测。
 */
export class SceneFlow {
  private readonly stack: SceneStack;
  private readonly preload: PreloadMachine;
  private readonly onWarmRespawn: () => void;
  private readonly lifecycleTargets: SceneLifecycleTarget[];
  private paused = false;

  constructor(deps: {
    onWarmRespawn: () => void;
    lifecycleTargets?: SceneLifecycleTarget[];
    initialBase?: SceneKey;
  }) {
    this.stack = new SceneStack();
    this.preload = new PreloadMachine();
    this.onWarmRespawn = deps.onWarmRespawn;
    this.lifecycleTargets = deps.lifecycleTargets ?? [];
    this.stack.setBase(deps.initialBase ?? 'gameplay');
  }

  /**
   * death→retry 保暖重生(ADR-006 §3.1):**纹理缓存保留** → 预加载空组即时旁路(loader 绝不调用,
   * `T_preload=0` by construction);**gameplay 武器状态重置**到起始武器(ADR-004 D19)经回调施加。
   */
  warmRespawn(): void {
    // 缓存保留 → 空预加载旁路(loader 不调,可 spy 断言)
    this.preload.start({ total: 0, loaded: 0, criticalTotal: 0, criticalLoaded: 0 });
    this.preload.consume();
    this.stack.setBase('gameplay');
    this.onWarmRespawn(); // 武器重置 + 玩家/相机复位
  }

  /** warm-respawn 是否触发过 loader(应恒 false —— 缓存保留)。 */
  respawnCalledLoader(): boolean {
    return this.preload.enteredLoading;
  }

  // ── 暂停 / 设置(深度 2 returnTo)──

  /** 暂停:gameplay 作为 base 保留,压入 pause overlay;通知下游 suspend。 */
  pause(): void {
    if (this.paused) {
      return;
    }
    this.stack.pushOverlay('pause');
    this.paused = true;
    for (const t of this.lifecycleTargets) {
      t.suspend();
    }
  }

  /** 从暂停恢复:弹出 overlay,通知下游 resume。 */
  resumeFromPause(): void {
    if (!this.paused) {
      return;
    }
    this.stack.popOverlay();
    this.paused = false;
    for (const t of this.lifecycleTargets) {
      t.resume();
    }
  }

  /** 暂停中打开设置:overlay 换为 settings(base=gameplay 保留,深度不变),携 returnTo=pause。 */
  openSettings(): void {
    this.stack.replaceOverlay('settings', { returnTo: 'pause' });
  }

  /** 设置返回:按 returnTo 换回 pause。 */
  settingsBack(): void {
    this.stack.back();
  }

  // ── 查询 ──

  getStackDepth(): number {
    return this.stack.depth();
  }

  getBase(): SceneKey | null {
    return this.stack.base;
  }

  getOverlay(): SceneKey | null {
    return this.stack.overlay;
  }

  isPaused(): boolean {
    return this.paused;
  }

  /** 场景 shutdown:清生命周期通知(下游 off())。 */
  shutdown(): void {
    this.lifecycleTargets.length = 0;
  }
}
