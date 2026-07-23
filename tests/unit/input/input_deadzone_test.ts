import { applyDeadzone } from '@/gameplay/input/deadzone';

/**
 * ADR-003 / input-system.md Formula 1 —— 摇杆死区过滤。
 * 覆盖负半轴符号正确(评审所指 bug)、边界、除零守卫。
 */
describe('input — 死区过滤 (Formula 1)', () => {
  test('test_positive_axis_renormalized_above_deadzone', () => {
    // sign(0.4)·(0.4−0.15)/(1−0.15) = 0.25/0.85 ≈ 0.2941
    expect(applyDeadzone(0.4, 0.15)).toBeCloseTo(0.2941, 4);
  });

  test('test_negative_axis_sign_and_magnitude_correct', () => {
    // −1·(0.8−0.15)/(1−0.15) = −0.65/0.85 ≈ −0.7647 —— 负轴符号 + 幅值均正确
    expect(applyDeadzone(-0.8, 0.15)).toBeCloseTo(-0.7647, 4);
  });

  test('test_below_deadzone_returns_zero', () => {
    expect(applyDeadzone(0.1, 0.15)).toBe(0);
    expect(applyDeadzone(-0.1, 0.15)).toBe(0);
    expect(applyDeadzone(0, 0.15)).toBe(0);
  });

  test('test_exactly_at_deadzone_returns_zero', () => {
    // |raw| ≤ dz → 0(闭边界)
    expect(applyDeadzone(0.15, 0.15)).toBe(0);
    expect(applyDeadzone(-0.15, 0.15)).toBe(0);
  });

  test('test_full_deflection_maps_to_unit', () => {
    // 满推 → (1−0.15)/(1−0.15) = 1
    expect(applyDeadzone(1, 0.15)).toBeCloseTo(1, 6);
    expect(applyDeadzone(-1, 0.15)).toBeCloseTo(-1, 6);
  });

  test('test_symmetric_around_zero', () => {
    expect(applyDeadzone(0.5, 0.15)).toBeCloseTo(-applyDeadzone(-0.5, 0.15), 6);
  });

  test('test_divide_by_zero_guard_clamps_threshold', () => {
    // dz→1 时分母 1−dz→0;钳到 safeMax(0.25)后有限,不产生 NaN/Infinity
    const out = applyDeadzone(0.5, 1);
    expect(Number.isFinite(out)).toBe(true);
    expect(out).toBeCloseTo((0.5 - 0.25) / (1 - 0.25), 6); // 0.3333
  });

  test('test_negative_threshold_clamped_to_zero', () => {
    // 非法负阈值钳到 0 → 直通(无死区)
    expect(applyDeadzone(0.5, -0.1)).toBeCloseTo(0.5, 6);
  });

  test('test_default_threshold_from_config', () => {
    // 默认取 INPUT_CONFIG.deadzoneThreshold(0.15)
    expect(applyDeadzone(0.4)).toBeCloseTo(0.2941, 4);
  });
});
