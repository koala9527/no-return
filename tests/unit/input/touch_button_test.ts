import { TouchButtonPad, type ButtonSpec } from '@/gameplay/input/touch-button';

/**
 * 触摸按钮组(input-system.md §134、ADR-003 D13/D15)。
 * 覆盖:圆形命中、多点独立、justPressed/Released 边缘 + clearEdges、按住帧数(弹反派生)、reset。
 */
describe('input — 触摸按钮组', () => {
  const specs: ButtonSpec[] = [
    { id: 'Attack', x: 1120, y: 600, radius: 78 },
    { id: 'Dodge', x: 968, y: 636, radius: 58 },
    { id: 'Block', x: 1176, y: 468, radius: 62 },
  ];

  test('test_press_inside_returns_action_and_marks_down', () => {
    const pad = new TouchButtonPad(specs);
    expect(pad.press(0, 1120, 600, 10)).toBe('Attack'); // 命中圆心
    expect(pad.isDown('Attack')).toBe(true);
    expect(pad.justPressed('Attack')).toBe(true);
  });

  test('test_press_outside_any_button_returns_null', () => {
    const pad = new TouchButtonPad(specs);
    expect(pad.press(0, 100, 100, 10)).toBeNull(); // 左侧空白 → 摇杆区,非按钮
    expect(pad.isDown('Attack')).toBe(false);
  });

  test('test_press_just_outside_radius_misses', () => {
    const pad = new TouchButtonPad(specs);
    // Attack r=78;(1120+79,600) 距圆心 79 > 78 → 不命中
    expect(pad.press(0, 1199, 600, 10)).toBeNull();
  });

  test('test_clear_edges_resets_just_pressed_but_keeps_down', () => {
    const pad = new TouchButtonPad(specs);
    pad.press(0, 1120, 600, 10);
    pad.clearEdges();
    expect(pad.justPressed('Attack')).toBe(false); // 边缘已清
    expect(pad.isDown('Attack')).toBe(true); // 仍按住
  });

  test('test_multitouch_independent_buttons', () => {
    // 摇杆 + 技能并发的核心:不同指针按不同键,互不干扰。
    const pad = new TouchButtonPad(specs);
    expect(pad.press(0, 1120, 600, 5)).toBe('Attack');
    expect(pad.press(1, 968, 636, 5)).toBe('Dodge');
    expect(pad.isDown('Attack')).toBe(true);
    expect(pad.isDown('Dodge')).toBe(true);
    // 释放指针 0 只抬 Attack
    expect(pad.release(0)).toBe('Attack');
    expect(pad.isDown('Attack')).toBe(false);
    expect(pad.isDown('Dodge')).toBe(true);
  });

  test('test_second_press_on_held_button_returns_null', () => {
    const pad = new TouchButtonPad(specs);
    pad.press(0, 1120, 600, 10);
    expect(pad.press(1, 1120, 600, 11)).toBeNull(); // 已被按住
  });

  test('test_release_sets_just_released_edge', () => {
    const pad = new TouchButtonPad(specs);
    pad.press(0, 1120, 600, 10);
    pad.clearEdges();
    expect(pad.release(0)).toBe('Attack');
    expect(pad.justReleased('Attack')).toBe(true);
    expect(pad.isDown('Attack')).toBe(false);
    pad.clearEdges();
    expect(pad.justReleased('Attack')).toBe(false);
  });

  test('test_hold_frames_for_parry_derivation_D15', () => {
    // Block 按住帧数:弹反窗口 frames_since_block_pressed <= parry_window(6)
    const pad = new TouchButtonPad(specs);
    pad.press(0, 1176, 468, 10); // Block @10
    expect(pad.getHoldFrames('Block', 10)).toBe(0);
    expect(pad.getHoldFrames('Block', 16)).toBe(6); // 弹反窗末位
    expect(pad.getHoldFrames('Block', 17)).toBe(7); // 超窗 → 普通格挡(combat 裁定)
  });

  test('test_hold_frames_zero_when_not_down', () => {
    const pad = new TouchButtonPad(specs);
    expect(pad.getHoldFrames('Block', 10)).toBe(0);
    pad.press(0, 1176, 468, 10);
    pad.release(0);
    expect(pad.getHoldFrames('Block', 20)).toBe(0); // 已抬起
  });

  test('test_reset_clears_all_state', () => {
    const pad = new TouchButtonPad(specs);
    pad.press(0, 1120, 600, 10);
    pad.press(1, 968, 636, 10);
    pad.reset();
    expect(pad.isDown('Attack')).toBe(false);
    expect(pad.isDown('Dodge')).toBe(false);
    expect(pad.justPressed('Attack')).toBe(false);
  });
});
