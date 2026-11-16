import { fillFraction, pulseMultiplier, DurabilityHud, formatDurability } from '@/gameplay/hud/durability-hud';

test('fractional card wear has a short readable label without changing the combat value', () => {
  const view = { current: 72.80000000000001, max: 100 };
  expect(formatDurability(view.current, view.max)).toBe('72.8/100');
  expect(formatDurability(100, 100)).toBe('100/100');
  expect(formatDurability(86.4, 150)).toBe('86.4/150');
  expect(view.current).toBe(72.80000000000001);
});

describe('hud — F1 填充笔长', () => {
  test('test_fill_with_floor', () => {
    expect(fillFraction(50, 0.12)).toBeCloseTo(0.56, 6); // 0.12 + 0.88×0.5
    expect(fillFraction(0, 0.12)).toBeCloseTo(0.12, 6); // 下限
    expect(fillFraction(100, 0.12)).toBeCloseTo(1.0, 6);
    expect(fillFraction(150, 0.12)).toBeCloseTo(1.0, 6); // percent 钳 100
  });
});

describe('hud — F2 危急脉冲', () => {
  test('test_pulse_at_t0_is_one', () => {
    expect(pulseMultiplier(0, 0.18, 1.2)).toBeCloseTo(1, 6);
  });

  test('test_pulse_clamped_within_amplitude', () => {
    for (let t = 0; t < 2; t += 0.05) {
      const m = pulseMultiplier(t, 0.18, 1.2);
      expect(m).toBeGreaterThanOrEqual(1 - 0.18 - 1e-9);
      expect(m).toBeLessThanOrEqual(1 + 0.18 + 1e-9);
    }
  });

  test('test_freq_hard_capped_at_1_5', () => {
    // freq 3 应等同于 1.5(硬上限,光敏安全)
    expect(pulseMultiplier(1 / 12, 0.1, 3)).toBeCloseTo(pulseMultiplier(1 / 12, 0.1, 1.5), 6);
  });
});

describe('hud — DurabilityHud 模型', () => {
  test('test_healthy_state', () => {
    const hud = new DurabilityHud();
    hud.onDurabilityChanged({ current: 50, max: 100, percent: 50, severity: 'healthy' });
    expect(hud.getState()).toBe('Healthy');
    expect(hud.getFillFraction()).toBeCloseTo(0.56, 4);
    expect(hud.getInkForm()).toBe('solid');
    expect(hud.getRestingAlpha()).toBe(0.15);
    expect(hud.computeAlpha(0)).toBe(0.15); // 非危急无脉冲
  });

  test('test_worn_state', () => {
    const hud = new DurabilityHud();
    hud.onDurabilityChanged({ current: 25, max: 100, percent: 25, severity: 'worn' });
    expect(hud.getState()).toBe('Worn');
    expect(hud.getInkForm()).toBe('drybrush'); // 飞白
    expect(hud.getRestingAlpha()).toBe(0.55);
  });

  test('test_critical_state_pulses', () => {
    const hud = new DurabilityHud();
    hud.onDurabilityChanged({ current: 6, max: 60, percent: 10, severity: 'critical' });
    expect(hud.getState()).toBe('Critical');
    expect(hud.getInkForm()).toBe('cracked'); // 裂
    expect(hud.computeAlpha(0)).toBeCloseTo(0.9, 6); // 静息
    expect(hud.computeAlpha(1 / (4 * 1.2))).toBeCloseTo(1.0, 6); // 峰值 0.9×1.18 钳 1.0
  });

  test('test_weapon_broken_empty_hand', () => {
    const hud = new DurabilityHud();
    hud.onDurabilityChanged({ current: 50, max: 100, percent: 50, severity: 'healthy' });
    hud.onWeaponBroken();
    expect(hud.getState()).toBe('EmptyHanded');
    expect(hud.isEmptyHanded()).toBe(true);
    expect(hud.getInkForm()).toBe('empty'); // 空笔环
    expect(hud.getFillFraction()).toBe(0);
  });

  test('test_max_zero_keeps_last_and_warns', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const hud = new DurabilityHud();
    hud.onDurabilityChanged({ current: 80, max: 100, percent: 80, severity: 'healthy' });
    const fillBefore = hud.getFillFraction();
    hud.onDurabilityChanged({ current: 0, max: 0, percent: 0, severity: 'critical' }); // max≤0
    expect(hud.getFillFraction()).toBe(fillBefore); // 保持上次,不 NaN
    expect(hud.getState()).toBe('Healthy');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('test_current_over_max_clamps_fill', () => {
    const hud = new DurabilityHud();
    hud.onDurabilityChanged({ current: 120, max: 100, percent: 120, severity: 'healthy' });
    expect(hud.getFillFraction()).toBeCloseTo(1.0, 6); // 上钳
  });

  test('test_missing_severity_derives_and_warns', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const hud = new DurabilityHud();
    hud.onDurabilityChanged({ current: 5, max: 100 }); // 无 severity/percent → 5% → critical
    expect(hud.getState()).toBe('Critical');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('test_pickup_retains_severity', () => {
    const hud = new DurabilityHud();
    hud.onWeaponPickedUp({ current: 3, max: 60, severity: 'critical' }); // 残破武器拾起即红
    expect(hud.getState()).toBe('Critical');
    expect(hud.getInkForm()).toBe('cracked');
  });
});
