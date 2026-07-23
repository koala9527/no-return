import type { WeaponData } from '@/gameplay/weapon/types';

/**
 * 武器注册表(MVP 5 把,data-driven,见 `design/gdd/weapon-system.md`、ADR-004、entities.yaml)。
 *
 * durabilityMax = round(100 × durabilityTier)(注册表 durability_max);wearMultiplier 注册表权威
 * (双刀冲突 1.5/1.2 → 裁定 1.2)。canParry 由 GDD D24 身份表派生(= canBlock,长枪 false)。
 *
 * ⚑ reach/startup/active/recovery/arc 无注册表值 → 玩测占位(按重量分级)。
 */
export const WEAPON_REGISTRY: Readonly<Record<string, WeaponData>> = {
  long_saber: {
    id: 'long_saber', displayName: '长刀', category: 'base',
    reach: 60, startupFrames: 4, activeFrames: 3, recoveryFrames: 12, attackArcDegrees: 60, segments: 1,
    durabilityTier: 1.0, wearMultiplier: 1.0, durabilityMax: 100,
    canBlock: true, canParry: true, special: '', weight: 'medium', icon: '刀',
  },
  short_knife: {
    id: 'short_knife', displayName: '短刀', category: 'base',
    reach: 45, startupFrames: 3, activeFrames: 2, recoveryFrames: 8, attackArcDegrees: 50, segments: 1,
    durabilityTier: 0.9, wearMultiplier: 1.0, durabilityMax: 90,
    canBlock: true, canParry: true, special: '', weight: 'light', icon: '匕',
  },
  dual_blades: {
    id: 'dual_blades', displayName: '双刀', category: 'base',
    reach: 50, startupFrames: 3, activeFrames: 2, recoveryFrames: 10, attackArcDegrees: 45, segments: 2,
    durabilityTier: 0.6, wearMultiplier: 1.2, durabilityMax: 60,
    canBlock: true, canParry: true, special: '', weight: 'light', icon: '双',
  },
  spear: {
    id: 'spear', displayName: '长枪', category: 'base',
    reach: 90, startupFrames: 6, activeFrames: 3, recoveryFrames: 14, attackArcDegrees: 30, segments: 1,
    durabilityTier: 1.0, wearMultiplier: 1.0, durabilityMax: 100,
    canBlock: false, canParry: false, special: '', weight: 'medium', icon: '枪',
  },
  heavy_saber: {
    id: 'heavy_saber', displayName: '重刀', category: 'base',
    reach: 70, startupFrames: 14, activeFrames: 4, recoveryFrames: 24, attackArcDegrees: 70, segments: 1,
    durabilityTier: 1.5, wearMultiplier: 0.8, durabilityMax: 150,
    canBlock: true, canParry: true, special: 'shield_break', weight: 'heavy', icon: '巨',
  },
};

/** MVP 起始武器。 */
export const STARTING_WEAPON_ID = 'long_saber';

/** 拾取半径(px):玩家中心到世界武器中心 ≤ 此值即可拾取候选。 */
export const PICKUP_RADIUS = 46;
