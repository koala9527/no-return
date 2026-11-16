import type { Vec2 } from '@/gameplay/collision/types';

/**
 * 玩家控制系统共享类型与依赖接口。
 * 见 `design/gdd/player-control.md`、ADR-003(动作状态接口)、control-manifest。
 */

/** 动作状态机的状态(GDD States and Transitions)。 */
export type EntityState =
  | 'Idle'
  | 'Moving'
  | 'Attacking'
  | 'Blocking'
  | 'Parrying'
  | 'Dodging'
  | 'Pickup'
  | 'Stagger'
  | 'Disabled';

/**
 * 逻辑动作 id(与输入层按钮 id 对齐:Attack/Dodge/Block/HeavySlash 由触控提供;
 * DashSlash/Pickup 由独立键位或触控按钮触发。
 */
export type ActionId = 'Attack' | 'HeavySlash' | 'DashSlash' | 'Block' | 'Dodge' | 'Pickup';

/** 动作三段相位。 */
export type ActionPhase = 'startup' | 'active' | 'recovery';

/** 局内心诀的有限数值修正；不包含血量、免死或伤害倍率。 */
export interface CombatModifiers {
  moveMultiplier: number;
  dodgeSpeedMultiplier: number;
  dodgeCooldownReduction: number;
  dodgeIframeBonus: number;
  dashMultiplier: number;
  reachBonus: number;
  arcBonus: number;
  attackRecoveryReduction: number;
  heavyStartupReduction: number;
  heavyRecoveryReduction: number;
  parryWindowBonus: number;
  blockMoveBonus: number;
  wearMultiplier: number;
}

/**
 * 动作状态只读原子快照(ADR-003 · control-manifest)。
 * player-control 与 enemy-ai 对称实现;单帧一致(不返回撕裂状态)。
 */
export interface ActionStateView {
  state: EntityState;
  action: ActionId | null;
  phase: ActionPhase | null;
  /** 当前相位已历帧数(帧@60fps)。 */
  framesInPhase: number;
  /** 当前相位总帧数。 */
  phaseFrameCount: number;
  /** 归一化连续朝向(ADR-003 D12)。 */
  facing: Vec2;
  invincible: boolean;
}

/**
 * 输入源契约(input-system.md §134;`TouchControls` 结构契合)。
 * player-control 是 `consumeBufferedAction` 的**唯一消费者**(ADR-003 D13)。
 */
export interface PlayerInputSource {
  /** 过滤后移动向量(死区后,各分量 [-1,1])。 */
  getMoveVector(): Vec2;
  /** 连续单位朝向(移动方向,D12)。 */
  getFacing(): Vec2;
  /** 该动作本帧是否刚按下(边缘)。 */
  isActionJustPressed(action: ActionId): boolean;
  /** 该动作是否正被按住。 */
  isActionDown(action: ActionId): boolean;
  /** 该动作按住帧数(Block 派生弹反,D15)。 */
  getActionHoldFrames(action: ActionId): number;
  /** 消费该动作缓冲槽(唯一消费者=player-control)。 */
  consumeBufferedAction(action: ActionId): boolean;
}

/**
 * 武器状态查询(硬依赖武器系统;MVP 注入桩)。
 * 见 ADR-004:空手无保底、长枪 canBlock=false。
 */
export interface WeaponStateProvider {
  /** 当前武器可否格挡(长枪=false)。 */
  canBlock(): boolean;
  /** 是否空手(禁用攻击类动作,保留移动/闪避/拾取)。 */
  isEmptyHanded(): boolean;
  /** 当前武器的普通攻击三段时序。 */
  getAttackFrames(): { startup: number; active: number; recovery: number };
}

/**
 * 移动解算器(注入碰撞系统的阻挡/沿墙滑动;默认恒等=无阻挡)。
 * @param from 当前位置
 * @param delta 本帧期望位移
 * @returns 实际允许位移(被阻挡时取可通行分量)
 */
export type MoveResolver = (from: Vec2, delta: Vec2) => Vec2;
