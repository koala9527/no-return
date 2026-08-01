import { KeyboardInputState } from '@/gameplay/input/keyboard-input';

describe('keyboard input state', () => {
  test('merges WASD and arrow keys into normalized movement', () => {
    const keyboard = new KeyboardInputState();
    keyboard.press('KeyW', 1);
    keyboard.press('ArrowRight', 1);
    expect(keyboard.getMoveVector()).toEqual({
      x: 1 / Math.sqrt(2),
      y: -1 / Math.sqrt(2),
    });
    keyboard.release('KeyW');
    expect(keyboard.getMoveVector()).toEqual({ x: 1, y: 0 });
  });

  test('emits one action edge per physical press and tracks hold frames', () => {
    const keyboard = new KeyboardInputState();
    expect(keyboard.press('KeyL', 10)).toBe('Block');
    expect(keyboard.press('KeyL', 11)).toBeNull();
    expect(keyboard.isActionJustPressed('Block')).toBe(true);
    expect(keyboard.getActionHoldFrames('Block', 16)).toBe(6);
    keyboard.clearEdges();
    expect(keyboard.isActionJustPressed('Block')).toBe(false);
    keyboard.release('KeyL');
    expect(keyboard.isActionDown('Block')).toBe(false);
  });

  test('maps combat and pickup bindings', () => {
    const keyboard = new KeyboardInputState();
    expect(keyboard.press('KeyJ', 1)).toBe('Attack');
    expect(keyboard.press('KeyK', 1)).toBe('HeavySlash');
    expect(keyboard.press('KeyQ', 1)).toBe('DashSlash');
    expect(keyboard.press('Space', 1)).toBe('Dodge');
    expect(keyboard.press('KeyE', 1)).toBe('Pickup');
  });

  test('reset clears held movement and actions', () => {
    const keyboard = new KeyboardInputState();
    keyboard.press('KeyA', 2);
    keyboard.press('KeyJ', 2);
    keyboard.reset();
    expect(keyboard.getMoveVector()).toEqual({ x: 0, y: 0 });
    expect(keyboard.isActionDown('Attack')).toBe(false);
  });
});
