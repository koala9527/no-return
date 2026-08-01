import { WEAPON_REGISTRY } from '@/config/weapon-config';
import { WeaponManager } from '@/gameplay/weapon/weapon-manager';
import { WeaponPickupField } from '@/gameplay/weapon/weapon-pickup-field';
import { swapWeaponFromPickup } from '@/gameplay/weapon/weapon-swap';

describe('weapon swap transaction', () => {
  test('drops the equipped weapon with preserved durability before pickup', () => {
    const field = new WeaponPickupField();
    const weapon = new WeaponManager({ registry: WEAPON_REGISTRY });
    weapon.equipStartingWeapon('long_saber');
    weapon.consumeDurability('KILL_HIT');
    const oldDurability = weapon.getCurrentDurability()!.current;
    const targetId = field.spawn('spear', { x: 20, y: 30 }, 44);

    const result = swapWeaponFromPickup(field, weapon, targetId, { x: 10, y: 12 });

    expect(result?.equippedWeaponId).toBe('spear');
    expect(weapon.getCurrentDurability()?.current).toBe(44);
    expect(field.get(targetId)).toBeUndefined();
    expect(field.all()).toContainEqual(expect.objectContaining({
      id: result?.droppedId,
      weaponId: 'long_saber',
      durability: oldDurability,
      position: { x: 10, y: 12 },
    }));
  });

  test('empty-handed pickup does not create a dropped weapon', () => {
    const field = new WeaponPickupField();
    const weapon = new WeaponManager({ registry: WEAPON_REGISTRY });
    const targetId = field.spawn('short_knife', { x: 1, y: 2 }, 33);
    const result = swapWeaponFromPickup(field, weapon, targetId, { x: 0, y: 0 });
    expect(result?.droppedId).toBeNull();
    expect(field.count).toBe(0);
  });
});
