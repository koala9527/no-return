import type { Vec2 } from '@/gameplay/collision/types';
import { FEEL_CONFIG } from '@/config/feel-config';
import type { TelegraphDecal } from './types';

/** 贴花计算所需的动作快照(玩家 `ActionStateView` / 敌人 `EnemyActionStateView` 的公共子集)。 */
export interface DecalActionView {
  phase: 'startup' | 'active' | 'recovery' | 'telegraph' | 'none' | null;
  framesInPhase: number;
  phaseFrameCount: number;
}

/**
 * TelegraphDecals —— 地面动作指示贴花求解(纯函数式,无 Phaser 依赖)。
 *
 * 见 `design/gdd/enemy-ai.md`(telegraph 帧)、`design/gdd/animation-system.md`。
 *
 * 为什么贴地而不是贴身:俯视视角下,画在**地面**的扇形同时给出「方向 + 范围 + 剩余时间」三个信息,
 * 且因为压在角色精灵之下(depth 低于角色),不会遮挡动作本身。这是玩家预读敌人意图的主渠道 ——
 * 缺了它,敌人出手在视觉上就是"突然发生"。
 *
 * 贴花是上游权威帧计数器的**纯函数**:自身不计时、不缓存状态(ADR-001 —— 动画/表现绝不自计时,
 * 否则会与判定帧漂移)。
 */
export class TelegraphDecals {
  private readonly cfg = FEEL_CONFIG.telegraph;

  /**
   * 敌人 telegraph 贴花。仅在 `telegraph`(≡玩家 startup)相位产出,其余相位返回 null。
   *
   * `fill` 从 0 线性充满到 1 —— 满 = 判定即将生效,配合最后 `imminentFrames` 帧的闪烁,
   * 给玩家一个可靠的闪避/格挡时机锚点。
   *
   * @param ownerId 敌人实体 id
   * @param pos 敌人世界位置
   * @param facing 连续朝向向量
   * @param view 敌人动作快照(权威帧计数来源)
   * @param attackRange 攻击距离(px)
   */
  solveEnemy(
    ownerId: number,
    pos: Vec2,
    facing: Vec2,
    view: DecalActionView,
    attackRange: number,
  ): TelegraphDecal | null {
    if (view.phase !== 'telegraph' && view.phase !== 'startup') {
      return null;
    }
    if (view.phaseFrameCount <= 0) {
      return null;
    }
    const fill = Math.min(1, view.framesInPhase / view.phaseFrameCount);
    const remaining = view.phaseFrameCount - view.framesInPhase;
    return {
      ownerId,
      x: pos.x,
      y: pos.y,
      facingAngle: Math.atan2(facing.y, facing.x),
      radius: attackRange * this.cfg.fanRadiusScale,
      fill,
      imminent: remaining <= this.cfg.imminentFrames,
      hostile: true,
    };
  }

  /**
   * 玩家攻击贴地残影。仅在 `active` 相位产出 —— 玩家不需要预警自己,
   * 这枚贴花的作用是让「我这一刀扫到了哪片地」在事后可读(命中范围反馈)。
   */
  solvePlayer(
    ownerId: number,
    pos: Vec2,
    facing: Vec2,
    view: DecalActionView,
    reach: number,
  ): TelegraphDecal | null {
    if (view.phase !== 'active' || view.phaseFrameCount <= 0) {
      return null;
    }
    const fill = Math.min(1, view.framesInPhase / view.phaseFrameCount);
    return {
      ownerId,
      x: pos.x,
      y: pos.y,
      facingAngle: Math.atan2(facing.y, facing.x),
      radius: reach * this.cfg.fanRadiusScale,
      fill,
      imminent: false,
      hostile: false,
    };
  }

  /** 扇形半角(弧度)。 */
  getHalfAngleRad(): number {
    return (this.cfg.fanHalfAngleDeg * Math.PI) / 180;
  }

  /**
   * 贴花当前描边不透明度。`imminent` 期按 2 帧周期闪烁 —— 用 `framesInPhase` 的奇偶
   * 而非墙钟,保证与判定帧同拍。
   */
  strokeAlpha(decal: TelegraphDecal, framesInPhase: number): number {
    const base = decal.hostile ? this.cfg.strokeAlpha : this.cfg.playerFanAlpha;
    if (!decal.imminent) {
      return base;
    }
    return Math.floor(framesInPhase / 2) % 2 === 0 ? 1 : base;
  }

  /** 贴花当前填充不透明度(随 fill 线性增长;玩家残影则随 fill 淡出)。 */
  fillAlpha(decal: TelegraphDecal): number {
    if (decal.hostile) {
      return this.cfg.fillAlpha * decal.fill;
    }
    return this.cfg.playerFanAlpha * (1 - decal.fill); // 挥过即散
  }

  /** 贴花颜色。 */
  color(decal: TelegraphDecal): number {
    return decal.hostile ? this.cfg.color : this.cfg.playerColor;
  }
}
