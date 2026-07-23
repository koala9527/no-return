import { EventBus } from '@/core/event-bus';

interface TestEvents extends Record<string, unknown> {
  HIT: { id: number };
  DIED: { who: string };
}

describe('core — EventBus (ADR-002)', () => {
  test('test_on_emit_delivers_payload', () => {
    const bus = new EventBus<TestEvents>();
    let received: number | null = null;
    bus.on('HIT', (p) => {
      received = p.id;
    });
    bus.emit('HIT', { id: 7 });
    expect(received).toBe(7);
  });

  test('test_multiple_handlers_all_called', () => {
    const bus = new EventBus<TestEvents>();
    let count = 0;
    bus.on('DIED', () => (count += 1));
    bus.on('DIED', () => (count += 1));
    bus.emit('DIED', { who: 'player' });
    expect(count).toBe(2);
  });

  test('test_off_removes_handler', () => {
    const bus = new EventBus<TestEvents>();
    let count = 0;
    const h = (): void => {
      count += 1;
    };
    bus.on('HIT', h);
    bus.off('HIT', h);
    bus.emit('HIT', { id: 1 });
    expect(count).toBe(0);
  });

  test('test_emit_with_no_handlers_is_noop', () => {
    const bus = new EventBus<TestEvents>();
    expect(() => bus.emit('HIT', { id: 1 })).not.toThrow();
    expect(bus.hasListeners('HIT')).toBe(false);
  });

  test('test_clear_removes_all', () => {
    const bus = new EventBus<TestEvents>();
    bus.on('HIT', () => undefined);
    bus.clear();
    expect(bus.hasListeners('HIT')).toBe(false);
  });
});
