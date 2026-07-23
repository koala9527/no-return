import type { Vec2, AABB } from '@/gameplay/collision/types';
import { CAMERA_CONFIG, type ShakeTier } from '@/config/camera-config';
import {
  clampCameraCenter,
  clampShakeDurationFrames,
  computeFollowPoint,
  computeLookahead,
  framesToMs,
  shakePeakPx,
} from './camera-math';

/** 相机跟随状态。 */
export type CameraFollowState = 'Following' | 'CombatStable' | 'DeathHold' | 'Resetting';

/** 震动命令(消费后下发 Phaser `camera.shake`)。 */
export interface ShakeCommand {
  tier: ShakeTier;
  intensity: number; // 已按 ±maxOffset 钳制后的等效 intensity
  durationMs: number;
  peakPx: number;
}

/**
 * CameraController —— 相机逻辑核心(ADR-005;帧率无关部分,可注入单测)。
 *
 * 计算逻辑时钟 look-ahead + 跟随点 + 边界钳制 + combat 模式滞后 + 死亡凝止 + 震动命令(带守卫)。
 * 死区×lerp 逐帧合成与 shake 衰减由 Phaser 拥有(D27);此类产出**目标跟随点**与**震动命令**,
 * 由场景侧薄适配器下发给 Phaser Camera。
 *
 * 契约:玩家死亡路径**绝不产生 shake**(D28,凝止);震动峰值硬钳 ±8px;duration≤0 钳 1 帧。
 */
export class CameraController {
  private readonly cfg = CAMERA_CONFIG;
  private state: CameraFollowState = 'Following';
  private levelBounds: AABB;

  private lookahead: Vec2 = { x: 0, y: 0 };
  private followPoint: Vec2 = { x: 0, y: 0 };

  private combatMode = false;
  private combatRequested = false;
  private combatCooldown = 0;

  private deathTimer = 0;
  private pendingShake: ShakeCommand | null = null;
  private onDeathHoldComplete: (() => void) | null = null;

  constructor(bounds: AABB, initialCenter?: Vec2) {
    this.levelBounds = { ...bounds };
    if (initialCenter) {
      this.followPoint = { ...initialCenter };
    }
  }

  /** 场景管理注入关卡边界(ADR-006 生命周期)。 */
  init(bounds: AABB): void {
    this.levelBounds = { ...bounds };
  }

  /** 每固定逻辑步(ADR-001):推进 look-ahead / 跟随点 / 死亡计时 / combat 滞后。 */
  stepLogic(bodyCenter: Vec2, velocity: Vec2): void {
    if (this.state === 'DeathHold') {
      this.deathTimer -= 1;
      if (this.deathTimer <= 0) {
        this.state = 'Following';
        this.onDeathHoldComplete?.();
      }
      return; // 凝止:跟随点冻结,不动
    }

    // combat 模式滞后:进入即时,退出等冷却
    if (!this.combatRequested && this.combatCooldown > 0) {
      this.combatCooldown -= 1;
      if (this.combatCooldown === 0) {
        this.combatMode = false;
      }
    }
    this.state = this.combatMode ? 'CombatStable' : 'Following';

    const viewport = { x: this.cfg.viewport.width, y: this.cfg.viewport.height };
    this.lookahead = computeLookahead(this.lookahead, velocity, this.cfg.lookaheadDistancePx, this.cfg.lookaheadLerp);
    const raw = computeFollowPoint(bodyCenter, this.lookahead);
    this.followPoint = clampCameraCenter(raw, viewport, this.levelBounds);
  }

  /** 战斗模式(lerp 0.1↔0.04):进入即时,退出经 combat_mode_cooldown(30f)滞后。 */
  setCombatMode(active: boolean): void {
    this.combatRequested = active;
    if (active) {
      this.combatMode = true;
      this.combatCooldown = 0;
    } else {
      this.combatCooldown = this.cfg.combatModeCooldownFrames;
    }
  }

  /** 当前跟随 lerp(战斗态更柔)。 */
  getFollowLerp(): number {
    return this.combatMode ? this.cfg.followLerpCombat : this.cfg.followLerpExplore;
  }

  /**
   * 请求震动(ADR-005 D27)。玩家死亡态**拒绝**(D28);峰值钳 ±8px;duration≤0 钳 1 帧;
   * 同帧多次取最高档(不叠加)。
   */
  shake(tier: ShakeTier, durationFrames?: number): void {
    if (this.state === 'DeathHold') {
      return; // 凝止无震(D28)
    }
    const def = this.cfg.shake[tier];
    const dur = clampShakeDurationFrames(durationFrames ?? def.durationFrames);
    if (dur.warned) {
      // eslint-disable-next-line no-console
      console.warn(`[Camera] shake('${tier}') durationFrames<1; clamped to 1.`);
    }
    const peakPx = shakePeakPx(def.intensity, this.cfg.viewport.width, this.cfg.shakeMaxOffsetPx);
    const effectiveIntensity = peakPx / this.cfg.viewport.width; // 反算等效 intensity 保 ±8px
    const cmd: ShakeCommand = { tier, intensity: effectiveIntensity, durationMs: framesToMs(dur.frames), peakPx };
    if (this.pendingShake === null || cmd.peakPx > this.pendingShake.peakPx) {
      this.pendingShake = cmd; // 最高档胜
    }
  }

  /** 取出并清空待下发震动命令(场景侧每帧调用 → Phaser camera.shake)。 */
  consumeShake(): ShakeCommand | null {
    const cmd = this.pendingShake;
    this.pendingShake = null;
    return cmd;
  }

  /**
   * 死亡镜头(D28):进入 DeathHold 凝止 `hitstop_kill(5) + death_hold_frames(24)` 帧,**无震动**;
   * 完成触发 onDeathHoldComplete(场景管理 death→retry,ADR-006)。
   */
  playDeathBeat(): void {
    this.state = 'DeathHold';
    this.deathTimer = this.cfg.hitstopKillFrames + this.cfg.deathHoldFrames;
    this.pendingShake = null; // 清任何在途震动
  }

  /** 注册死亡凝止完成回调。 */
  setOnDeathHoldComplete(cb: () => void): void {
    this.onDeathHoldComplete = cb;
  }

  getState(): CameraFollowState {
    return this.state;
  }

  isDeathHold(): boolean {
    return this.state === 'DeathHold';
  }

  /** 目标跟随点(场景侧驱动 Phaser follow proxy)。 */
  getFollowPoint(): Vec2 {
    return { ...this.followPoint };
  }

  /** 死亡结束/重生复位。 */
  reset(): void {
    this.state = 'Following';
    this.lookahead = { x: 0, y: 0 };
    this.deathTimer = 0;
    this.pendingShake = null;
  }
}
