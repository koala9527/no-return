import type { Vec2 } from '@/gameplay/collision/types';
import type { WeaponStateProvider } from '@/gameplay/player/types';
import { applyWear, computeSeverity, durabilityPercent, WARN_RED, WARN_YELLOW } from './durability';
import type {
  DurabilitySeverity,
  DurabilitySource,
  DurabilityView,
  WeaponData,
  WeaponEmit,
} from './types';

/**
 * WeaponManager —— 当前武器 + 耐久状态(实现 `WeaponStateProvider`)。
 *
 * 见 `design/gdd/weapon-system.md`、ADR-004(耐久契约)、ADR-002(事件唯一发布者)。
 *
 * - `consumeDurability(source)` **唯一调用方 = combat**(裁决层);player-control 不自扣。
 * - 断裂(current→0)→ 发 `WEAPON_BROKEN` → 空手态。
 * - severity 由本系统**一次**算出并戳入 `DURABILITY_CHANGED`(三处齐声同帧翻转,不下游分桶)。
 * - 纯逻辑 + 事件注入缝(默认 no-op),可确定性单测。
 */
export class WeaponManager implements WeaponStateProvider {
  private readonly registry: Readonly<Record<string, WeaponData>>;
  private readonly warnYellow: number;
  private readonly warnRed: number;
  private readonly emit: WeaponEmit;
  private readonly positionProvider: () => Vec2;
  private readonly wearMultiplier: () => number;

  private currentWeaponId: string | null = null;
  private current = 0;

  constructor(deps: {
    registry: Readonly<Record<string, WeaponData>>;
    warnYellow?: number;
    warnRed?: number;
    emit?: WeaponEmit;
    positionProvider?: () => Vec2;
    /** 心诀提供的额外磨损系数，默认 1；仍由 combat 调用 consumeDurability。 */
    wearMultiplier?: () => number;
  }) {
    this.registry = deps.registry;
    this.warnYellow = deps.warnYellow ?? WARN_YELLOW;
    this.warnRed = deps.warnRed ?? WARN_RED;
    this.emit = deps.emit ?? ((): void => undefined);
    this.positionProvider = deps.positionProvider ?? ((): Vec2 => ({ x: 0, y: 0 }));
    this.wearMultiplier = deps.wearMultiplier ?? (() => 1);
  }

  // ============ 装备 / 拾取 ============

  /** 装备起始武器(满耐久,D19)。 */
  equipStartingWeapon(weaponId: string): void {
    const weapon = this.requireWeapon(weaponId);
    this.currentWeaponId = weaponId;
    this.current = weapon.durabilityMax;
    this.emitPickedUp(weapon);
  }

  /** 拾取武器(保留传入 current — 敌人掉落可能残缺)。 */
  pickUpWeapon(weaponId: string, current: number): void {
    const weapon = this.requireWeapon(weaponId);
    this.currentWeaponId = weaponId;
    this.current = Math.max(0, Math.min(current, weapon.durabilityMax));
    this.emitPickedUp(weapon);
  }

  /** 卸下(场景 shutdown)→ 空手态。 */
  unloadWeapon(): void {
    this.currentWeaponId = null;
    this.current = 0;
  }

  // ============ combat 唯一调用的耐久扣减 ============

  /**
   * 施加一次耐久扣减 —— **唯一调用方 = combat**(ADR-004 D25)。
   * 发 `DURABILITY_CHANGED`(含一次算出的 severity);归零发 `WEAPON_BROKEN` → 空手。
   */
  consumeDurability(source: DurabilitySource): void {
    if (this.currentWeaponId === null) {
      return; // 空手,无耐久可扣(combat 已按 canBlock/isEmptyHanded 门控)
    }
    const weapon = this.registry[this.currentWeaponId];
    this.current = applyWear(this.current, source, weapon.wearMultiplier * this.wearMultiplier());
    const severity = this.armedSeverity(this.current, weapon.durabilityMax);

    this.emit('DURABILITY_CHANGED', {
      weaponId: weapon.id,
      current: this.current,
      max: weapon.durabilityMax,
      percent: durabilityPercent(this.current, weapon.durabilityMax),
      severity,
      source,
    });

    if (this.current === 0) {
      const brokenId = weapon.id;
      this.currentWeaponId = null;
      this.emit('WEAPON_BROKEN', { weaponId: brokenId, position: this.positionProvider() });
    }
  }

  // ============ 只读访问 ============

  /** 当前武器数据(空手抛错 — 调用方须先查 isEmptyHanded)。 */
  getCurrentWeapon(): WeaponData {
    if (this.currentWeaponId === null) {
      throw new Error('getCurrentWeapon called while empty-handed');
    }
    return this.registry[this.currentWeaponId];
  }

  /** 耐久视图(空手 → null,抑制百分比/分级避免除零)。 */
  getCurrentDurability(): DurabilityView | null {
    if (this.currentWeaponId === null) {
      return null;
    }
    const weapon = this.registry[this.currentWeaponId];
    return {
      current: this.current,
      max: weapon.durabilityMax,
      percent: durabilityPercent(this.current, weapon.durabilityMax),
      severity: this.armedSeverity(this.current, weapon.durabilityMax),
    };
  }

  /** 当前分级(空手 → null)。 */
  getDurabilitySeverity(): DurabilitySeverity | null {
    if (this.currentWeaponId === null) {
      return null;
    }
    const weapon = this.registry[this.currentWeaponId];
    return this.armedSeverity(this.current, weapon.durabilityMax);
  }

  // ============ WeaponStateProvider ============

  /** 可否格挡(空手/长枪 false)。 */
  canBlock(): boolean {
    return this.currentWeaponId !== null && this.registry[this.currentWeaponId].canBlock;
  }

  /** 可否弹反(空手/长枪 false)。 */
  canParry(): boolean {
    return this.currentWeaponId !== null && this.registry[this.currentWeaponId].canParry;
  }

  /** 是否空手。 */
  isEmptyHanded(): boolean {
    return this.currentWeaponId === null;
  }

  getAttackFrames(): { startup: number; active: number; recovery: number } {
    const weapon = this.getCurrentWeapon();
    return {
      startup: weapon.startupFrames,
      active: weapon.activeFrames,
      recovery: weapon.recoveryFrames,
    };
  }

  // ============ 内部 ============

  private requireWeapon(weaponId: string): WeaponData {
    const weapon = this.registry[weaponId];
    if (weapon === undefined) {
      throw new Error(`unknown weaponId: ${weaponId}`);
    }
    return weapon;
  }

  /** 武装态 severity(BROKEN 哨兵映射为 critical 用于视图/载荷)。 */
  private armedSeverity(current: number, max: number): DurabilitySeverity {
    const severity = computeSeverity(current, max, this.warnYellow, this.warnRed);
    return severity === 'BROKEN' ? 'critical' : severity;
  }

  private emitPickedUp(weapon: WeaponData): void {
    this.emit('WEAPON_PICKED_UP', {
      weaponId: weapon.id,
      current: this.current,
      max: weapon.durabilityMax,
      severity: this.armedSeverity(this.current, weapon.durabilityMax),
      icon: weapon.icon,
    });
  }
}
