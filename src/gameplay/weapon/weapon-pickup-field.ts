import type { Vec2 } from '@/gameplay/collision/types';
import type { Targetable } from '@/gameplay/collision/target-selection';

/** 世界中的可拾取武器(敌人掉落 / 环境武器)。 */
export interface WeaponPickup {
  id: number;
  weaponId: string;
  position: Vec2;
  /** 拾起时保留的耐久(残破武器拾起即显红,ADR-004)。 */
  durability: number;
}

/**
 * 武器拾取场 —— 世界可拾取武器登记(gameplay 侧;拾取目标选择由 collision `PickupTargetTracker` 裁定)。
 *
 * 见 `design/gdd/player-control.md`(空手无保底:夺刀或死)、`design/gdd/weapon-system.md`(拾取)、
 * ADR-002 D10(拾取目标归属 collision)。本类只登记世界武器 + 出半径内候选(Targetable),
 * **不**裁定「拾哪把」(那是 collision 的 nearest 选择,防「显示 A 拾 B」)。纯逻辑,可测。
 */
export class WeaponPickupField {
  private readonly pickups = new Map<number, WeaponPickup>();
  private nextId = 1;

  /** 投放一把世界武器,返回其 id。 */
  spawn(weaponId: string, position: Vec2, durability: number): number {
    const id = this.nextId++;
    this.pickups.set(id, { id, weaponId, position: { ...position }, durability });
    return id;
  }

  /** 移除(被拾起 / 消失)。 */
  remove(id: number): void {
    this.pickups.delete(id);
  }

  /** 取拾取数据(重新武装用:weaponId + durability)。 */
  get(id: number): WeaponPickup | undefined {
    return this.pickups.get(id);
  }

  /** 全部世界武器(渲染用)。 */
  all(): WeaponPickup[] {
    return [...this.pickups.values()];
  }

  get count(): number {
    return this.pickups.size;
  }

  /**
   * 玩家半径内的可拾取候选(Targetable:id + center),供 `PickupTargetTracker.update` 选最近。
   * 圆形范围(距离平方比较)。
   */
  overlapping(playerCenter: Vec2, radius: number): Targetable[] {
    const r2 = radius * radius;
    const out: Targetable[] = [];
    for (const p of this.pickups.values()) {
      const dx = p.position.x - playerCenter.x;
      const dy = p.position.y - playerCenter.y;
      if (dx * dx + dy * dy <= r2) {
        out.push({ id: p.id, center: p.position });
      }
    }
    return out;
  }
}
