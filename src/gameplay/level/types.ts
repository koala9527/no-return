import type { Vec2 } from '@/gameplay/collision/types';

/** 当前可用的基础武器 ID。 */
export type LevelWeaponId = 'long_saber' | 'short_knife' | 'dual_blades' | 'spear' | 'heavy_saber';

/** 关卡内预放置的可拾取武器。 */
export interface LevelWeaponPickup {
  weaponId: LevelWeaponId;
  position: Vec2;
}

export type LevelEnemyKind = 'grunt' | 'elite' | 'boss';

/** 顺序遭遇中的一名敌人。标签用于战斗 HUD，省略时使用敌人类型名。 */
export interface LevelEnemyEncounter {
  position: Vec2;
  kind: LevelEnemyKind;
  label?: string;
}

/** 章节氛围参数，仅影响呈现，不参与战斗裁决。 */
export interface LevelAtmosphere {
  groundTint: number;
  mistColor: number;
  mistAlpha: number;
  accentColor: number;
  moteColor: number;
  moteCount: number;
}

/** 单章关卡的静态、数据驱动定义。 */
export interface LevelConfig {
  id: string;
  chapter: number;
  chapterLabel: string;
  title: string;
  tagline: string;
  intro: readonly string[];
  objective: string;
  playerStart: Vec2;
  startingWeaponId: LevelWeaponId;
  enemyEncounters: readonly LevelEnemyEncounter[];
  weaponPickups: readonly LevelWeaponPickup[];
  atmosphere: LevelAtmosphere;
}

/** 选关界面消费的进度视图。 */
export interface LevelSelectState {
  level: LevelConfig;
  isUnlocked: boolean;
  isCompleted: boolean;
}
