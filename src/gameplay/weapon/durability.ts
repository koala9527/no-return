import type { DurabilitySeverity, DurabilitySource } from './types';

/**
 * 耐久纯函数(见 `design/gdd/weapon-system.md` Formula 1–3、ADR-004 D25/D18)。
 * 整数计费,确定性,可单测。
 */

/** 基础耐久(注册表权威)。 */
export const BASE_DURABILITY = 100;
/** 耐久黄色预警阈值(%)。entities.yaml durability_warn_yellow。 */
export const WARN_YELLOW = 30;
/** 耐久红色预警阈值(%)。entities.yaml durability_warn_red。 */
export const WARN_RED = 10;

/**
 * 分侧计费成本表(ADR-004 D25)。WHIFF/ATTACK_BLOCKED/PARRY 为**显式 0 成本**成员。
 * 攻击方仅斩杀命中(KILL_HIT=10)扣;防御方格挡(BLOCK=20)扣;弹反(PARRY=0);挥空/被格挡 0。
 */
const CONSUMPTION_COST: Readonly<Record<DurabilitySource, number>> = {
  KILL_HIT: 10,
  WHIFF: 0,
  ATTACK_BLOCKED: 0,
  BLOCK: 20,
  HAZARD: 15,
  PARRY: 0,
};

/** 该来源的基础扣减成本(未乘 wear)。 */
export function consumptionCost(source: DurabilitySource): number {
  return CONSUMPTION_COST[source];
}

/** durabilityMax = round(100 × tier);tier≥0.1 守卫、结果≥1(Formula 2 除零守卫 #52)。 */
export function computeDurabilityMax(tier: number): number {
  return Math.max(1, Math.round(BASE_DURABILITY * Math.max(tier, 0.1)));
}

/** 施加一次磨损:`max(0, current − cost(source) × wear)`(Formula 1,下限 0 触发断裂)。 */
export function applyWear(current: number, source: DurabilitySource, wearMultiplier: number): number {
  const cost = consumptionCost(source) * wearMultiplier;
  return Math.max(0, current - cost);
}

/** 耐久百分比(Formula 3),max≥1 除零守卫。 */
export function durabilityPercent(current: number, max: number): number {
  return (current / Math.max(max, 1)) * 100;
}

/**
 * 耐久分级(Formula/枚举,唯一上游源)。整数比较避浮点误差。
 * current=0 → 'BROKEN' 哨兵(触发 WEAPON_BROKEN,非 HUD 分级);黄≤30%、红≤10%。
 */
export function computeSeverity(
  current: number,
  max: number,
  warnYellow = WARN_YELLOW,
  warnRed = WARN_RED,
): DurabilitySeverity | 'BROKEN' {
  if (current === 0) {
    return 'BROKEN';
  }
  const safeMax = Math.max(max, 1);
  if (current * 100 <= warnRed * safeMax) {
    return 'critical';
  }
  if (current * 100 <= warnYellow * safeMax) {
    return 'worn';
  }
  return 'healthy';
}
