import { PickupTargetTracker } from '@/gameplay/collision/pickup-target';

/**
 * Story 004 — 拾取目标选择与 PICKUP_TARGET_CHANGED。
 * 覆盖 collision-detection.md AC5(同源最近)、AC5b(未按键不误拾)、ADR-002 D10。
 */
describe('collision — pickup target tracker (AC5/AC5b, ADR-002 D10)', () => {
  const player = { x: 0, y: 0 };
  const swordA = { id: 1, center: { x: 30, y: 0 } };
  const swordB = { id: 2, center: { x: 50, y: 0 } };

  test('test_enter_publishes_change', () => {
    const t = new PickupTargetTracker();
    expect(t.update(player, [swordA])).toEqual({ target: swordA, phase: 'enter' });
    expect(t.currentTarget).toBe(swordA);
  });

  test('test_nearest_is_target_when_multiple_overlap', () => {
    // AC5 同源: 同时重叠 A(30) B(50) → 目标=A(最近);onPickup 会用它
    const t = new PickupTargetTracker();
    const c = t.update(player, [swordB, swordA]);
    expect(c?.target?.id).toBe(1);
    expect(t.currentTarget?.id).toBe(1);
  });

  test('test_no_change_when_target_stable', () => {
    // AC5b: 重叠期间目标不变 → 不重复发布
    const t = new PickupTargetTracker();
    t.update(player, [swordA]);
    expect(t.update(player, [swordA])).toBeNull();
  });

  test('test_leave_publishes_change', () => {
    const t = new PickupTargetTracker();
    t.update(player, [swordA]);
    expect(t.update(player, [])).toEqual({ target: null, phase: 'leave' });
    expect(t.currentTarget).toBeNull();
  });

  test('test_switch_to_nearer_publishes_change', () => {
    const t = new PickupTargetTracker();
    t.update(player, [swordB]); // 目标 B
    const c = t.update(player, [swordB, swordA]); // A 更近
    expect(c?.phase).toBe('switch');
    expect(c?.target?.id).toBe(1);
  });
});
