import type { Vec2 } from '@/gameplay/collision/types';
import type { ActionStateView } from '@/gameplay/player/types';

/**
 * 敌人 AI 类型(见 `design/gdd/enemy-ai.md`、ADR-001 D6、ADR-003 D16/D17)。
 */

/** 敌人状态。 */
export type EnemyState = 'Idle' | 'Alert' | 'Approach' | 'Attack' | 'Defend' | 'Stagger' | 'Search' | 'Dead';

/** 攻击相位(telegraph≡玩家 startup,对称 ADR-003)。 */
export type EnemyAttackPhase = 'telegraph' | 'active' | 'recovery' | 'none';

/** D6 同帧优先级层。 */
export type AiTier = 'Dead' | 'Stagger' | 'BackstabReact' | 'Attack' | 'Approach' | 'Search' | 'Reposition';

/** 单次攻击定义(data-driven)。 */
export interface EnemyAttack {
  id: string;
  telegraphFrames: number;
  activeFrames: number;
  recoveryFrames: number;
}

/** 敌人配置(data-driven;默认取 entities.yaml)。 */
export interface EnemyConfig {
  type: string;
  weaponId: string;
  canDefend: boolean;
  canParry: boolean;
  attacks: EnemyAttack[];
  attackCooldownFrames: number; // 60
  moveSpeed: number; // 180 px/s
  weaponAttackRange: number; // 武器 reach
  weaponAttackArcDegrees: number;
  attackBuffer: number; // 20;attackRadius = weaponAttackRange + attackBuffer
  visionConeAngle: number; // 120(registry 半角)
  closeAwarenessRadius: number; // 48(registry)
  alertRadius: number; // 400
  chaseRadius: number; // 300
  turnRateDegPerS: number; // 360 → 6°/frame
  perceptionTick: number; // 6
  searchDuration: number; // 180
  alertPauseFrames: number; // 24
  defendReactionFrames?: number; // 12
  enemyParryWindow?: number; // 6
  defendDurationFrames?: number;
  defendCooldownFrames?: number;
  /** 一组攻击依次连段，最后一刀之后才进入组间冷却。 */
  chainAttacks?: boolean;
  /** 首领在末刀后摇/弹反硬直以外保持正面守式；侧后方仍能一击杀。 */
  guardOutsideOpening?: boolean;
}

/** 敌人对称只读快照(与玩家 ActionStateView 同形,combat/animation 消费)。 */
export type EnemyActionStateView = Omit<ActionStateView, 'state' | 'action'> & {
  state: EnemyState;
  action: string | null;
};

/** 注入的玩家只读视图(每帧)。 */
export interface PlayerView {
  getPosition(): Vec2;
  getFacing(): Vec2;
  getActionStateView?(): ActionStateView;
}

/** 感知输入。 */
export interface AwarenessInput {
  enemyPos: Vec2;
  enemyFacing: Vec2;
  playerPos: Vec2;
  alertRadius: number;
  visionConeAngle: number;
  closeAwarenessRadius: number;
  los: (from: Vec2, to: Vec2) => boolean;
  epsilon?: number;
}

/** 感知结果。 */
export interface AwarenessResult {
  distance: number;
  angleDeg: number;
  inCone: boolean;
  inBackArc: boolean;
  isAware: boolean;
}
