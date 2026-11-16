import type { AABB, Vec2 } from '@/gameplay/collision/types';
import type { EnemyConfig } from '@/gameplay/ai/types';
import type { HazardSpec } from '@/gameplay/environment/hazard-field';
import type { ChapterCheckpoint } from './chapter-journey';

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
  /** 具名遭遇的显式参数；省略时使用种类默认值。 */
  config?: EnemyConfig;
  /** 具名小 Boss 或章节 Boss 的剧情出场。 */
  storyIntro?: { title: string; subtitle: string; dialogue: readonly string[] };
}

/** 带正门的故事建筑；展示、碰撞门洞和探索提示统一读取此配置。 */
export interface ChapterBuilding {
  id: string;
  districtId: string;
  name: string;
  story: string;
  type: 'gate' | 'hall' | 'shrine' | 'tower' | 'garden';
  footprint: AABB;
  entrance: { x: number; width: number };
  walls: readonly AABB[];
  /** 从主路到门内的可走支路，同样用于铺路和碰撞测试。 */
  approach: readonly Vec2[];
}

/** 章节地图与逻辑障碍共用同一世界坐标系。 */
export interface LevelLayout {
  bounds: AABB;
  backgroundKey: string;
  obstacles: readonly AABB[];
  buildings: readonly ChapterBuilding[];
  /** 可直接走通的长路段；渲染器以此铺设主路。 */
  routes?: readonly (readonly Vec2[])[];
}

/** 当前遭遇的短提示；操作字形由表现层按活动输入设备补充。 */
export interface EncounterGuide {
  title: string;
  text: string;
}

/** 一段可体验的山道；菜单与地图路标共用，预算不是强制计时门槛。 */
export interface ChapterSection {
  id: string;
  title: string;
  subtitle: string;
  afterDefeated: number;
  encounterCount: number;
  bounds: AABB;
  trail: readonly Vec2[];
  targetSeconds: number;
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
  openingDialogue?: readonly string[];
  objective: string;
  playerStart: Vec2;
  startingWeaponId: LevelWeaponId;
  enemyEncounters: readonly LevelEnemyEncounter[];
  weaponPickups: readonly LevelWeaponPickup[];
  atmosphere: LevelAtmosphere;
  layout?: LevelLayout;
  checkpoints?: readonly ChapterCheckpoint[];
  hazards?: readonly HazardSpec[];
  encounterGuides?: readonly EncounterGuide[];
  ending?: readonly string[];
  sections?: readonly ChapterSection[];
  /** 目前只由第一章启用局内心诀，不改变其他章节原型。 */
  cardDrafts?: boolean;
}

/** 选关界面消费的进度视图。 */
export interface LevelSelectState {
  level: LevelConfig;
  isUnlocked: boolean;
  isCompleted: boolean;
}
