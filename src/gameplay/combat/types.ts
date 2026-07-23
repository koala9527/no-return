import type { Vec2 } from '@/gameplay/collision/types';
import type { DurabilitySource } from '@/gameplay/weapon/types';

/**
 * 战斗系统类型(见 `design/gdd/combat-system.md`、ADR-002、control-manifest)。
 */

/** 命中结果(一击必杀:任何未化解的命中 = 死)。 */
export type HitResult = 'KILL' | 'PARRY' | 'BLOCK' | 'WHIFF';

/** 命中来源。MELEE=近战(有方位);HAZARD=环境(无攻击者朝向);SYSTEMIC=剧情/系统杀(绕一切)。 */
export type HitSourceType = 'MELEE' | 'HAZARD' | 'SYSTEMIC';

/**
 * 战斗只读视图 —— player 与 enemy 对称满足(ADR-003)。
 * 谓词由 combat 命中时查询裁决,实体不自判。
 */
export interface CombatantView {
  readonly id: number;
  getPosition(): Vec2;
  getFacing(): Vec2; // 连续单位向量(D12)
  is_invincible(): boolean;
  is_parrying(): boolean;
  is_blocking(): boolean;
  isAlive(): boolean; // 死亡不可叠加/逆转
  isEnemy(): boolean; // 路由 ENEMY_KILLED vs PLAYER_DIED / VICTORY
}

/** 武器耐久提供者(combat 是 consumeDurability 唯一调用方,ADR-004 D25)。 */
export interface CombatWeaponProvider {
  consumeDurability(source: DurabilitySource): void;
  getCurrentWeapon(): { weight: 'light' | 'medium' | 'heavy'; wearMultiplier: number };
}

/** 战斗配置(data-driven,默认取 entities.yaml)。 */
export interface CombatConfig {
  frontalAngle: number; // 60
  backstabAngle: number; // 120
  angleEpsilon: number; // 1e-4
  hitstopFrames: Readonly<Record<HitResult, number>>; // {KILL:5,PARRY:8,BLOCK:3,WHIFF:0}
  mutualKillWindow: number; // 0(严格同帧双死)
}

/** 战斗系统唯一发布的事件(ADR-002)。 */
export interface CombatEvents extends Record<string, unknown> {
  PLAYER_DIED: { cause: HitSourceType; killerId: number; direction: Vec2 };
  ENTITY_KILLED: { attackerId: number; targetId: number; result: HitResult; signedAngle: number; weaponWeight: string };
  ENEMY_KILLED: { enemyId: number; signedAngle: number; weaponWeight: string };
  VICTORY: { lastEnemyId: number };
  PARRY_SUCCESS: { defenderId: number; attackerId: number; counterStunFrames: number };
  BLOCK_SUCCESS: { defenderId: number; attackerId: number };
  ATTACK_WHIFFED: { attackerId: number };
  KILL_FREEZE_ENTER: { attackerId: number; victimId: number; freezeFrames: number; direction: Vec2; atMasterFrame: number };
  KILL_FREEZE_EXIT: { attackerId: number; victimId: number; atMasterFrame: number };
}

/** 默认战斗配置(entities.yaml)。 */
export const DEFAULT_COMBAT_CONFIG: CombatConfig = {
  frontalAngle: 60,
  backstabAngle: 120,
  angleEpsilon: 1e-4,
  hitstopFrames: { KILL: 5, PARRY: 8, BLOCK: 3, WHIFF: 0 },
  mutualKillWindow: 0,
};
