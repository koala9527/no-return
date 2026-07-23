import { VirtualJoystick } from '@/gameplay/input/virtual-joystick';

/**
 * 虚拟摇杆(input-system.md §134 / Formula 1、ADR-003 D12)。
 * 覆盖:方向×死区幅值、超程钳制、死区内归零、连续方向向量、指针隔离、渲染钳。
 * maxRadius=50, deadzone=0.15 便于手算对齐 deadzone 工作例。
 */
describe('input — 虚拟摇杆', () => {
  const config = { maxRadius: 50, deadzone: 0.15 };

  test('test_press_move_produces_deadzoned_axis_vector', () => {
    // Arrange
    const stick = new VirtualJoystick(config);
    // Act — 落于 (100,100),推到 (140,100):Δ=(40,0),dist=40,dir=(1,0),rawMag=0.8
    stick.press(0, 100, 100);
    stick.move(0, 140, 100);
    // Assert — applyDeadzone(0.8,0.15)=(0.8−0.15)/0.85≈0.7647
    expect(stick.getAxis('horizontal')).toBeCloseTo(0.7647, 4);
    expect(stick.getAxis('vertical')).toBeCloseTo(0, 6);
    expect(stick.active).toBe(true);
  });

  test('test_beyond_max_radius_clamps_magnitude_to_one', () => {
    const stick = new VirtualJoystick(config);
    stick.press(0, 100, 100);
    stick.move(0, 300, 100); // dist=200 > 50 → rawMag=1 → applyDeadzone(1,.15)=1
    expect(stick.getAxis('horizontal')).toBeCloseTo(1, 6);
    // 渲染拇指钳到基座 50px 内
    expect(stick.getThumbPosition()).toEqual({ x: 150, y: 100 });
  });

  test('test_within_deadzone_returns_zero_vector', () => {
    const stick = new VirtualJoystick(config);
    stick.press(0, 100, 100);
    stick.move(0, 105, 100); // dist=5 → rawMag=0.1 ≤ 0.15 → 0
    expect(stick.getMagnitude()).toBe(0);
    expect(stick.getVector()).toEqual({ x: 0, y: 0 });
  });

  test('test_direction_is_continuous_unit_vector_D12', () => {
    const stick = new VirtualJoystick(config);
    stick.press(0, 100, 100);
    stick.move(0, 130, 140); // Δ=(30,40) dist=50 → dir=(0.6,0.8)
    const dir = stick.getDirection();
    expect(dir.x).toBeCloseTo(0.6, 6);
    expect(dir.y).toBeCloseTo(0.8, 6);
    expect(Math.hypot(dir.x, dir.y)).toBeCloseTo(1, 6); // 单位向量
  });

  test('test_release_zeroes_and_deactivates', () => {
    const stick = new VirtualJoystick(config);
    stick.press(0, 100, 100);
    stick.move(0, 140, 100);
    stick.release(0);
    expect(stick.active).toBe(false);
    expect(stick.getVector()).toEqual({ x: 0, y: 0 });
    expect(stick.getDirection()).toEqual({ x: 0, y: 0 });
  });

  test('test_inactive_stick_is_zero', () => {
    const stick = new VirtualJoystick(config);
    expect(stick.getVector()).toEqual({ x: 0, y: 0 });
    expect(stick.getAxis('vertical')).toBe(0);
  });

  test('test_move_ignores_non_owning_pointer', () => {
    const stick = new VirtualJoystick(config);
    stick.press(0, 100, 100);
    stick.move(1, 300, 300); // 别的指针 → 忽略
    expect(stick.getVector()).toEqual({ x: 0, y: 0 });
    expect(stick.getPointerId()).toBe(0);
  });

  test('test_release_ignores_non_owning_pointer', () => {
    const stick = new VirtualJoystick(config);
    stick.press(0, 100, 100);
    stick.move(0, 140, 100);
    stick.release(1); // 非占用指针 → 不释放
    expect(stick.active).toBe(true);
    expect(stick.getAxis('horizontal')).toBeCloseTo(0.7647, 4);
  });

  test('test_negative_direction_sign_correct', () => {
    const stick = new VirtualJoystick(config);
    stick.press(0, 100, 100);
    stick.move(0, 60, 60); // Δ=(−40,−40) → 左上
    const v = stick.getVector();
    expect(v.x).toBeLessThan(0);
    expect(v.y).toBeLessThan(0);
    expect(v.x).toBeCloseTo(v.y, 6); // 对称
  });
});
