import type { EnemyConfig } from '@/gameplay/ai/types';

/**
 * 敌人配置(MVP,data-driven,见 `design/gdd/enemy-ai.md`、entities.yaml、ADR-001 D6/ADR-003 D16/17)。
 *
 * ⚑ 值溯源冲突(注册表为单一源):vision_cone_angle 用 registry **120°**(GDD 散文 60°)、
 * close_awareness_radius 用 registry **48px**(GDD 80)。Ra/perception_tick 无注册表值 → GDD。
 * telegraph/active/recovery、moveSpeed 等玩测占位。
 */

/** 基础近战敌人(sword grunt)。 */
export const BASIC_ENEMY_CONFIG: EnemyConfig = {
  type: 'grunt',
  weaponId: 'long_saber',
  canDefend: false,
  canParry: false,
  attacks: [{ id: 'slash', telegraphFrames: 18, activeFrames: 3, recoveryFrames: 12 }],
  attackCooldownFrames: 60,
  moveSpeed: 180,
  weaponAttackRange: 60,
  attackBuffer: 20,
  visionConeAngle: 120,
  closeAwarenessRadius: 48,
  alertRadius: 400,
  chaseRadius: 300,
  turnRateDegPerS: 360,
  perceptionTick: 6,
  searchDuration: 180,
  alertPauseFrames: 24,
};

/** 精英敌人(可防御/弹反,短 telegraph)。 */
export const ELITE_ENEMY_CONFIG: EnemyConfig = {
  ...BASIC_ENEMY_CONFIG,
  type: 'elite',
  weaponId: 'heavy_saber',
  canDefend: true,
  canParry: true,
  attacks: [{ id: 'heavy_slash', telegraphFrames: 12, activeFrames: 4, recoveryFrames: 18 }],
  defendReactionFrames: 12,
  enemyParryWindow: 6,
};

/** telegraph 绝对机械地板(ADR-001 D5:含精英,低于此 auto-clamp + warn)。 */
export const TELEGRAPH_MIN_FRAMES = 8;
