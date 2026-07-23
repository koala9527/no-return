import { InputDeviceManager, type DeviceChangeEvent } from '@/gameplay/input/input-device';

function make(initialKind?: 'keyboard-mouse' | 'gamepad' | 'touch') {
  const events: DeviceChangeEvent[] = [];
  const mgr = new InputDeviceManager({ initialKind, emit: (e) => events.push(e) });
  return { mgr, events };
}

describe('input — 设备字形契约 (ADR-006 D31)', () => {
  test('test_default_active_device_is_touch', () => {
    const { mgr } = make();
    expect(mgr.getActiveDevice().kind).toBe('touch'); // 手机横屏 H5 默认
  });

  test('test_getBinding_resolves_active_device_glyph', () => {
    const { mgr } = make();
    expect(mgr.getBinding('Pickup')).toEqual({ action: 'Pickup', device: 'touch', key: '拾', glyphId: 'glyph.touch.pickup' });
  });

  test('test_getBinding_explicit_device', () => {
    const { mgr } = make();
    expect(mgr.getBinding('Pickup', 'keyboard-mouse').key).toBe('E'); // 绝不硬编码
    expect(mgr.getBinding('Pickup', 'gamepad').glyphId).toBe('glyph.xbox.RB');
  });

  test('test_missing_binding_fallback', () => {
    const { mgr } = make();
    expect(mgr.getBinding('Nonexistent')).toEqual({ action: 'Nonexistent', device: 'touch', key: '?', glyphId: '' });
  });

  test('test_discrete_input_flips_device_and_emits', () => {
    const { mgr, events } = make('keyboard-mouse');
    mgr.notifyDiscreteInput('gamepad');
    expect(mgr.getActiveDevice().kind).toBe('gamepad');
    expect(events).toHaveLength(1);
    expect(events[0].cause).toBe('input-switch');
    mgr.notifyDiscreteInput('gamepad'); // 同 kind → 不切
    expect(events).toHaveLength(1);
  });

  test('test_axis_below_deadzone_never_flips', () => {
    const { mgr, events } = make('keyboard-mouse');
    mgr.notifyAxis('gamepad', 0.1); // < 0.15 → 漂移,不切
    expect(mgr.getActiveDevice().kind).toBe('keyboard-mouse');
    expect(events).toHaveLength(0);
    mgr.notifyAxis('gamepad', 0.5); // ≥ 死区 → 切
    expect(mgr.getActiveDevice().kind).toBe('gamepad');
    expect(events).toHaveLength(1);
  });

  test('test_manual_override_sets_brand', () => {
    const { mgr, events } = make('gamepad');
    mgr.setDeviceOverride('playstation');
    expect(mgr.getActiveDevice().brand).toBe('playstation');
    expect(mgr.getActiveDevice().source).toBe('manual-override');
    expect(events[0].cause).toBe('manual-override');
  });

  test('test_gamepad_disconnect_falls_back_to_kbm', () => {
    const { mgr, events } = make('gamepad');
    mgr.onGamepadDisconnect();
    expect(mgr.getActiveDevice().kind).toBe('keyboard-mouse');
    expect(events[0].cause).toBe('disconnect');
    // 非手柄断连无效
    mgr.onGamepadDisconnect();
    expect(events).toHaveLength(1);
  });
});
