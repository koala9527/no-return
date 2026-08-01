import type { Vec2 } from '@/gameplay/collision/types';
import type { WeaponManager } from './weapon-manager';
import type { WeaponPickupField } from './weapon-pickup-field';

export interface WeaponSwapResult {
  pickedUpId: number;
  droppedId: number | null;
  equippedWeaponId: string;
}

/** 原子完成“旧武器落地 + 目标武器装备 + 目标拾取物移除”。 */
export function swapWeaponFromPickup(
  field: WeaponPickupField,
  weapon: WeaponManager,
  pickupId: number,
  dropPosition: Vec2,
): WeaponSwapResult | null {
  const pickup = field.get(pickupId);
  if (pickup === undefined) return null;

  let droppedId: number | null = null;
  if (!weapon.isEmptyHanded()) {
    const oldWeaponId = weapon.getCurrentWeapon().id;
    const oldDurability = weapon.getCurrentDurability();
    if (oldDurability !== null) {
      droppedId = field.spawn(oldWeaponId, dropPosition, oldDurability.current);
    }
  }

  weapon.pickUpWeapon(pickup.weaponId, pickup.durability);
  field.remove(pickup.id);
  return { pickedUpId: pickup.id, droppedId, equippedWeaponId: pickup.weaponId };
}
