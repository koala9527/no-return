import { normalizeMoveInput, approach, normalize } from '@/gameplay/player/movement';

/**
 * 玩家移动数学(player-control.md Formula 1、2)。
 */
describe('player — 对角线归一化 (Formula 2)', () => {
  test('test_keyboard_diagonal_normalizes_to_unit', () => {
    const v = normalizeMoveInput({ x: 1, y: 1 }); // 模 √2 → 单位
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 6);
    expect(v.x).toBeCloseTo(0.7071, 4);
  });

  test('test_analog_stick_below_unit_preserved', () => {
    // 摇杆半推(模 0.5 ≤1)→ 原样保留,不放大
    expect(normalizeMoveInput({ x: 0.5, y: 0 })).toEqual({ x: 0.5, y: 0 });
  });

  test('test_zero_input_stays_zero', () => {
    expect(normalizeMoveInput({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });

  test('test_3_4_5_triangle_normalizes', () => {
    const v = normalizeMoveInput({ x: 3, y: 4 });
    expect(v.x).toBeCloseTo(0.6, 6);
    expect(v.y).toBeCloseTo(0.8, 6);
  });
});

describe('player — 加速逼近 (Formula 1)', () => {
  const step = 200 / 3; // base_move_speed / accel_frames

  test('test_approaches_target_without_overshoot', () => {
    expect(approach(0, 200, step)).toBeCloseTo(66.667, 2);
    expect(approach(180, 200, step)).toBe(200); // 钳到目标,不越过
  });

  test('test_reaches_target_in_accel_frames', () => {
    let s = 0;
    for (let i = 0; i < 3; i++) s = approach(s, 200, step);
    expect(s).toBeCloseTo(200, 6); // 3 帧后稳态 200
  });

  test('test_decelerates_toward_zero', () => {
    expect(approach(200, 0, step)).toBeCloseTo(133.333, 2);
  });

  test('test_at_target_is_stable', () => {
    expect(approach(200, 200, step)).toBe(200);
  });
});

describe('player — 单位化', () => {
  test('test_normalizes_nonzero', () => {
    expect(normalize({ x: 0, y: 5 })).toEqual({ x: 0, y: 1 });
  });

  test('test_zero_returns_zero', () => {
    expect(normalize({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });
});
