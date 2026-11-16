import { HUD_CONFIG, PULSE_FREQ_HARD_CAP } from '@/config/hud-config';
import { computeSeverity } from '@/gameplay/weapon/durability';
import type { DurabilitySeverity } from '@/gameplay/weapon/types';

/**
 * HUD 耐久呈现(纯逻辑 + 模型,见 `design/gdd/hud-system.md`)。
 *
 * HUD **只呈现不拥有**:消费武器系统预计算的 `severity` 枚举(三处齐声同帧翻转),
 * 不自行分桶阈值。仅拥有两条呈现映射(F1 笔长、F2 危急脉冲)。
 */

/** 墨形(severity 定性通道:实笔→飞白→裂→空)。 */
export type InkForm = 'solid' | 'drybrush' | 'cracked' | 'empty';
/** HUD 分级态。 */
export type HudState = 'Healthy' | 'Worn' | 'Critical' | 'EmptyHanded';

/** 心诀可产生小数磨损；HUD 最多显示一位小数，不改变战斗持有的精确耐久。 */
export function formatDurability(current: number, max: number): string {
  return `${Number(current.toFixed(1))}/${max}`;
}

/**
 * F1 — 填充笔长:`fill = area_floor + (1 − area_floor) × (percent/100)`(带下限线性)。
 * 深危急仍可见(下限);percent 钳 [0,100]。
 */
export function fillFraction(percent: number, areaFloor: number): number {
  const clampedPct = Math.min(Math.max(percent, 0), 100);
  return areaFloor + (1 - areaFloor) * (clampedPct / 100);
}

/**
 * F2 — 危急脉冲:`m(t) = 1 + a·sin(2π·f·t)`,钳 `[1−a, 1+a]`。
 * f 硬上限 {@link PULSE_FREQ_HARD_CAP}(1.5Hz,光敏安全);恒定率(不随 %→0 加速)。
 * @param tSeconds 累计场景时间(秒,ADR-001 渲染插值边界,非墙钟)
 */
export function pulseMultiplier(tSeconds: number, amplitude: number, freqHz: number): number {
  const f = Math.min(freqHz, PULSE_FREQ_HARD_CAP);
  const m = 1 + amplitude * Math.sin(2 * Math.PI * f * tSeconds);
  return Math.min(Math.max(m, 1 - amplitude), 1 + amplitude);
}

/**
 * DurabilityHud —— 耐久笔触呈现模型(消费武器事件,产出渲染态)。
 * 定性通道(墨形/脉冲/透明度下限)一律服从上游 `severity`;percent 仅驱动 F1 笔长。
 */
export class DurabilityHud {
  private readonly cfg = HUD_CONFIG;
  private state: HudState = 'EmptyHanded';
  private severity: DurabilitySeverity | null = null;
  private percent = 0;
  private fill = 0;

  /** 消费 `DURABILITY_CHANGED`(权威载荷带 percent + severity)。 */
  onDurabilityChanged(payload: { current: number; max: number; percent?: number; severity?: DurabilitySeverity }): void {
    this.hydrate(payload.current, payload.max, payload.percent, payload.severity);
  }

  /** 消费 `WEAPON_PICKED_UP`(补耐久 + severity,残破武器拾起即显红)。 */
  onWeaponPickedUp(payload: { current: number; max: number; severity?: DurabilitySeverity }): void {
    this.hydrate(payload.current, payload.max, undefined, payload.severity);
  }

  /** 消费 `WEAPON_BROKEN` → 空手态(笔触转空笔环)。 */
  onWeaponBroken(): void {
    this.state = 'EmptyHanded';
    this.severity = null;
    this.percent = 0;
    this.fill = 0;
  }

  private hydrate(current: number, max: number, percent?: number, severity?: DurabilitySeverity): void {
    if (max <= 0) {
      // eslint-disable-next-line no-console
      console.warn('[HUD] durabilityMax<=0; keeping last stroke (NaN guard).');
      return; // 保持上次良好态,绝不将 NaN 赋 alpha/scale
    }
    const rawPct = percent ?? (current / max) * 100;
    this.percent = Math.min(rawPct, 100); // current>max 上钳

    let sev = severity;
    if (sev === undefined) {
      // eslint-disable-next-line no-console
      console.warn('[HUD] DURABILITY payload missing severity (contract violation); deriving 30/10 as fallback.');
      const derived = computeSeverity(current, max);
      sev = derived === 'BROKEN' ? 'critical' : derived;
    }
    this.severity = sev;
    this.fill = fillFraction(this.percent, this.cfg.areaFloor);
    this.state = sev === 'critical' ? 'Critical' : sev === 'worn' ? 'Worn' : 'Healthy';
  }

  // ── 渲染查询 ──

  getState(): HudState {
    return this.state;
  }

  getSeverity(): DurabilitySeverity | null {
    return this.severity;
  }

  getFillFraction(): number {
    return this.fill;
  }

  isEmptyHanded(): boolean {
    return this.state === 'EmptyHanded';
  }

  /** 墨形(定性,服从 severity)。 */
  getInkForm(): InkForm {
    switch (this.state) {
      case 'EmptyHanded':
        return 'empty';
      case 'Critical':
        return 'cracked';
      case 'Worn':
        return 'drybrush';
      default:
        return 'solid';
    }
  }

  /** 分级静息透明度下限。 */
  getRestingAlpha(): number {
    return this.severity === null ? 0 : this.cfg.alphaFloor[this.severity];
  }

  /**
   * 当前透明度(F2 脉冲仅施于 critical;`reduce_hud_motion` → 静态峰值保持)。最终钳 ≤1。
   * @param tSeconds 累计场景秒
   */
  computeAlpha(tSeconds: number): number {
    const base = this.getRestingAlpha();
    if (this.state !== 'Critical') {
      return base;
    }
    if (this.cfg.reduceMotion) {
      return Math.min(base * (1 + this.cfg.pulseAmplitude), 1); // 静态峰值保持(信息不删,运动删)
    }
    return Math.min(base * pulseMultiplier(tSeconds, this.cfg.pulseAmplitude, this.cfg.pulseFreqHz), 1);
  }
}
