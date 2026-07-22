import { selectNearestTarget } from '@/gameplay/collision/target-selection';
import { HitLedger } from '@/gameplay/collision/hit-ledger';

/**
 * Story 003 — 攻击命中判定。
 * 覆盖 collision-detection.md AC7(最近目标)、AC-B3(onHit 恰一次)、AC-B4(确定性)。
 */
describe('collision — nearest target selection (AC7)', () => {
  const attacker = { x: 0, y: 0 };

  test('test_selects_nearest_by_center_distance', () => {
    // 30/45/50px → 仅最近 30px 者
    const t = selectNearestTarget(attacker, [
      { id: 3, center: { x: 50, y: 0 } },
      { id: 1, center: { x: 30, y: 0 } },
      { id: 2, center: { x: 45, y: 0 } },
    ]);
    expect(t?.id).toBe(1);
  });

  test('test_equidistant_breaks_tie_by_min_id', () => {
    const t = selectNearestTarget(attacker, [
      { id: 5, center: { x: 40, y: 0 } },
      { id: 2, center: { x: 0, y: 40 } }, // 同距 40
    ]);
    expect(t?.id).toBe(2);
  });

  test('test_empty_returns_null', () => {
    expect(selectNearestTarget(attacker, [])).toBeNull();
  });

  test('test_deterministic_same_input_same_result_AC_B4', () => {
    const candidates = [
      { id: 9, center: { x: 40, y: 0 } },
      { id: 3, center: { x: 0, y: 40 } },
      { id: 7, center: { x: 40, y: 0 } },
    ]; // 三者等距 40 → 取最小 id=3
    const first = selectNearestTarget(attacker, candidates)?.id;
    for (let i = 0; i < 100; i++) {
      expect(selectNearestTarget(attacker, candidates)?.id).toBe(first);
    }
    expect(first).toBe(3);
  });
});

describe('collision — hit ledger (AC-B3, onHit 恰一次)', () => {
  test('test_first_hit_registers_true', () => {
    expect(new HitLedger().registerHit(1)).toBe(true);
  });

  test('test_repeat_hit_same_target_returns_false', () => {
    const l = new HitLedger();
    l.registerHit(1);
    expect(l.registerHit(1)).toBe(false); // 跨 N 帧同目标只一次
    expect(l.registerHit(1)).toBe(false);
  });

  test('test_different_targets_each_register_once', () => {
    const l = new HitLedger();
    expect(l.registerHit(1)).toBe(true);
    expect(l.registerHit(2)).toBe(true);
  });

  test('test_reset_allows_new_attack_hit', () => {
    const l = new HitLedger();
    l.registerHit(1);
    l.reset();
    expect(l.registerHit(1)).toBe(true); // 新攻击可再命中
  });
});
