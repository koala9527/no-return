import type { EnemyConfig } from '@/gameplay/ai/types';
import type { LevelEnemyKind } from '@/gameplay/level/types';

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
  weaponAttackArcDegrees: 92,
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
  defendDurationFrames: 20,
  defendCooldownFrames: 84,
  attackCooldownFrames: 48,
  moveSpeed: 205,
  weaponAttackRange: 72,
  weaponAttackArcDegrees: 110,
  alertRadius: 460,
};

/** 最终叛徒首领：轮换快斩与压迫重斩，一击必杀规则下靠读招复杂度而非血条增厚。 */
export const TRAITOR_BOSS_CONFIG: EnemyConfig = {
  ...BASIC_ENEMY_CONFIG,
  type: 'boss',
  weaponId: 'dual_blades',
  canDefend: true,
  canParry: true,
  attacks: [
    { id: 'traitor_cross', telegraphFrames: 10, activeFrames: 4, recoveryFrames: 12 },
    { id: 'traitor_feint', telegraphFrames: 16, activeFrames: 3, recoveryFrames: 8 },
  ],
  attackCooldownFrames: 34,
  moveSpeed: 225,
  weaponAttackRange: 84,
  weaponAttackArcDegrees: 130,
  attackBuffer: 24,
  visionConeAngle: 150,
  closeAwarenessRadius: 72,
  alertRadius: 560,
  chaseRadius: 430,
  turnRateDegPerS: 480,
  searchDuration: 260,
  alertPauseFrames: 12,
  defendReactionFrames: 8,
  enemyParryWindow: 8,
  defendDurationFrames: 24,
  defendCooldownFrames: 54,
};

export const ENEMY_CONFIG_BY_KIND: Readonly<Record<LevelEnemyKind, EnemyConfig>> = {
  grunt: BASIC_ENEMY_CONFIG,
  elite: ELITE_ENEMY_CONFIG,
  boss: TRAITOR_BOSS_CONFIG,
};

/** 战斗呈现与掉落参数。数值独立于 AI 裁决，便于按类型调读感。 */
export const ENEMY_ARCHETYPE_PRESENTATION = {
  grunt: { displayName: '刀客', intentLabel: '斩', tint: 0xc8645b, scale: 1, dropDurabilityRatio: 0.48 },
  elite: { displayName: '执刃者', intentLabel: '破', tint: 0xc29a54, scale: 1.08, dropDurabilityRatio: 0.68 },
  boss: { displayName: '叛徒', intentLabel: '绝', tint: 0x7fa7a0, scale: 1.18, dropDurabilityRatio: 0.92 },
} as const satisfies Readonly<Record<LevelEnemyKind, {
  displayName: string;
  intentLabel: string;
  tint: number;
  scale: number;
  dropDurabilityRatio: number;
}>>;

/** telegraph 绝对机械地板(ADR-001 D5:含精英,低于此 auto-clamp + warn)。 */
export const TELEGRAPH_MIN_FRAMES = 8;
