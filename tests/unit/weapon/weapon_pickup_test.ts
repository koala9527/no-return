import { WeaponPickupField } from '@/gameplay/weapon/weapon-pickup-field';
import { PickupTargetTracker } from '@/gameplay/collision/pickup-target';

describe('weapon — WeaponPickupField', () => {
  test('test_spawn_get_remove', () => {
    const field = new WeaponPickupField();
    const id = field.spawn('long_saber', { x: 100, y: 100 }, 100);
    expect(field.count).toBe(1);
    expect(field.get(id)).toMatchObject({ weaponId: 'long_saber', durability: 100 });
    field.remove(id);
    expect(field.count).toBe(0);
    expect(field.get(id)).toBeUndefined();
  });

  test('test_overlapping_filters_by_radius', () => {
    const field = new WeaponPickupField();
    field.spawn('long_saber', { x: 0, y: 0 }, 100); // 距玩家 0
    field.spawn('spear', { x: 200, y: 0 }, 90); // 距玩家 200 > 46
    const near = field.overlapping({ x: 0, y: 0 }, 46);
    expect(near).toHaveLength(1);
    expect(near[0].center).toEqual({ x: 0, y: 0 });
  });

  test('test_overlapping_returns_targetable_shape', () => {
    const field = new WeaponPickupField();
    const id = field.spawn('short_knife', { x: 10, y: 10 }, 90);
    const near = field.overlapping({ x: 10, y: 10 }, 46);
    expect(near[0]).toEqual({ id, center: { x: 10, y: 10 } });
  });

  test('test_integration_tracker_selects_nearest_pickup', () => {
    // 拾取场 + collision tracker:所见即所拾(最近)
    const field = new WeaponPickupField();
    const near = field.spawn('short_knife', { x: 20, y: 0 }, 90); // 更近
    field.spawn('spear', { x: 40, y: 0 }, 100);
    const tracker = new PickupTargetTracker();
    const change = tracker.update({ x: 0, y: 0 }, field.overlapping({ x: 0, y: 0 }, 46));
    expect(change?.phase).toBe('enter');
    expect(tracker.currentTarget?.id).toBe(near); // 最近的短刀
    // 拾起后移除 → tracker 空 → leave
    field.remove(tracker.currentTarget!.id);
    const change2 = tracker.update({ x: 0, y: 0 }, field.overlapping({ x: 0, y: 0 }, 46));
    expect(change2?.phase).toBe('switch'); // 切到长枪(仍在范围)
  });

  test('test_rearm_data_from_pickup', () => {
    const field = new WeaponPickupField();
    const id = field.spawn('dual_blades', { x: 5, y: 5 }, 36); // 残破拾取
    const p = field.get(id);
    expect(p?.weaponId).toBe('dual_blades');
    expect(p?.durability).toBe(36); // 保留残破耐久重新武装
  });
});
