import { KeyboardEventGate } from '@/gameplay/input/keyboard-event-gate';

describe('keyboard event gate', () => {
  test('rejects replay of the same native event after a different key interleaves', () => {
    const gate = new KeyboardEventGate();
    const enter = { code: 'Enter', repeat: false };
    const otherKey = { code: 'KeyX', repeat: false };
    expect(gate.accept(enter)).toBe(true);
    expect(gate.accept(otherKey)).toBe(true);
    expect(gate.accept(enter)).toBe(false);
  });

  test('accepts a new event object for the same key even with an equal timestamp', () => {
    const gate = new KeyboardEventGate();
    const first = { code: 'Enter', repeat: false, timeStamp: 42 };
    const nextPhysicalPress = { ...first };
    expect(gate.accept(first)).toBe(true);
    expect(gate.accept(nextPhysicalPress)).toBe(true);
  });

  test('rejects auto-repeat without swallowing the next non-repeating event', () => {
    const gate = new KeyboardEventGate();
    const repeated = { repeat: true };
    expect(gate.accept(repeated)).toBe(false);
    expect(gate.accept(repeated)).toBe(false);
    expect(gate.accept({ repeat: false })).toBe(true);
  });

  test('leaves frozen event objects unchanged', () => {
    const gate = new KeyboardEventGate();
    const event = Object.freeze({ code: 'KeyM', repeat: false, timeStamp: 123 });
    const before = { ...event };
    expect(gate.accept(event)).toBe(true);
    expect(gate.accept(event)).toBe(false);
    expect(event).toEqual(before);
    expect(Object.isFrozen(event)).toBe(true);
  });
});
