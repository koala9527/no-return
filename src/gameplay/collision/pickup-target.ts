import { selectNearestTarget, type Targetable } from './target-selection';
import type { Vec2 } from './types';

/** 拾取目标变化事件载荷。见 ADR-002 D10(`PICKUP_TARGET_CHANGED`)。 */
export interface PickupTargetChange {
  target: Targetable | null;
  phase: 'enter' | 'leave' | 'switch';
}

/**
 * 拾取目标跟踪器 — collision 是拾取目标的唯一 owner(ADR-002 D10)。
 *
 * 见 `design/gdd/collision-detection.md` AC5/AC5b、ADR-002 D10。
 * 每帧用 `update()` 传入当前重叠的 Pickable 候选,选最近(与攻击命中**同一度量、同源**);
 * 目标变化时返回 `PICKUP_TARGET_CHANGED` 载荷(否则 null)。`onPickup` 必须以 `currentTarget`
 * 为准,保证「所见即所拾」(防「显示 A 拾取 B」致死)。
 */
export class PickupTargetTracker {
  private current: Targetable | null = null;

  /** 当前拾取目标 —— `onPickup` 必须以此为准。 */
  get currentTarget(): Targetable | null {
    return this.current;
  }

  /**
   * 用当前重叠的 Pickable 候选更新目标选择。
   * @returns 目标变化时返回事件载荷;无变化返回 null(不重复发)。
   */
  update(playerCenter: Vec2, overlapping: readonly Targetable[]): PickupTargetChange | null {
    const next = selectNearestTarget(playerCenter, overlapping);
    const prevId = this.current?.id ?? null;
    const nextId = next?.id ?? null;
    if (prevId === nextId) {
      return null;
    }
    this.current = next;
    let phase: PickupTargetChange['phase'];
    if (prevId === null) {
      phase = 'enter';
    } else if (nextId === null) {
      phase = 'leave';
    } else {
      phase = 'switch';
    }
    return { target: next, phase };
  }
}
