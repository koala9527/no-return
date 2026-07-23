import type { Vec2 } from '@/gameplay/collision/types';

/**
 * 武器系统类型(见 `design/gdd/weapon-system.md`、ADR-004、control-manifest)。
 */

/** 耐久分级枚举(武器系统唯一所有者;HUD/刀身裂/刀鸣三处齐声消费,不自行分桶)。 */
export type DurabilitySeverity = 'healthy' | 'worn' | 'critical';

/**
 * 耐久扣减来源(ADR-004 D25 分侧计费)。
 * WHIFF/ATTACK_BLOCKED/PARRY 为**显式 0 成本枚举成员**(非「不调用」),便于单测断言。
 */
export type DurabilitySource = 'KILL_HIT' | 'WHIFF' | 'ATTACK_BLOCKED' | 'BLOCK' | 'HAZARD' | 'PARRY';

/** 武器静态数据(data-driven,见 `src/config/weapon-config.ts`)。 */
export interface WeaponData {
  id: string;
  displayName: string;
  category: 'base' | 'hidden';
  /** 攻击几何(⚑ 无注册表值,玩测占位)。 */
  reach: number;
  startupFrames: number;
  activeFrames: number;
  recoveryFrames: number;
  attackArcDegrees: number;
  /** 结算段数(双刀=2,其余=1);combat 逐活跃窗独立计费。 */
  segments: number;
  /** 耐久系数,durabilityMax = round(100 × durabilityTier)。 */
  durabilityTier: number;
  /** 磨损倍率(注册表:长1.0/短1.0/双1.2/枪1.0/重0.8)。 */
  wearMultiplier: number;
  /** 最大耐久(= round(100 × tier),注册表 durability_max)。 */
  durabilityMax: number;
  canBlock: boolean;
  canParry: boolean;
  special: string;
  weight: 'light' | 'medium' | 'heavy';
  icon: string;
}

/** 耐久只读视图(空手时为 null)。 */
export interface DurabilityView {
  current: number;
  max: number;
  percent: number;
  severity: DurabilitySeverity;
}

/** 武器系统事件名(唯一发布者=武器系统,ADR-002)。 */
export type WeaponEventName = 'DURABILITY_CHANGED' | 'WEAPON_BROKEN' | 'WEAPON_PICKED_UP';

/** 武器事件载荷映射。 */
export interface WeaponEventPayload {
  DURABILITY_CHANGED: {
    weaponId: string;
    current: number;
    max: number;
    percent: number;
    severity: DurabilitySeverity;
    source: DurabilitySource;
  };
  WEAPON_BROKEN: { weaponId: string; position: Vec2 };
  WEAPON_PICKED_UP: {
    weaponId: string;
    current: number;
    max: number;
    severity: DurabilitySeverity;
    icon: string;
  };
}

/** 事件发射缝(注入 EventBus;默认 no-op)。 */
export type WeaponEmit = <K extends WeaponEventName>(name: K, payload: WeaponEventPayload[K]) => void;
