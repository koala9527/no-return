import { InputBuffer } from '@/gameplay/input/input-buffer';

/**
 * ADR-003 D13 / input-system.md Formula 2 —— 输入缓冲。
 * 覆盖帧号有效性边界、每动作独立单槽(求生输入不被挤掉)、覆盖自身槽、window=0 禁用、复位。
 */
describe('input — 缓冲有效性 (Formula 2)', () => {
  test('test_within_window_is_valid_and_consumable', () => {
    const buf = new InputBuffer(9);
    buf.buffer('Attack', 55);
    expect(buf.isBufferValid('Attack', 60)).toBe(true); // Δ5 < 9
    expect(buf.consumeBufferedAction('Attack', 60)).toBe(true);
  });

  test('test_past_window_is_expired', () => {
    const buf = new InputBuffer(9);
    buf.buffer('Attack', 55);
    expect(buf.isBufferValid('Attack', 66)).toBe(false); // Δ11 ≥ 9
    expect(buf.consumeBufferedAction('Attack', 66)).toBe(false);
  });

  test('test_window_boundary_is_strict_less_than', () => {
    const buf = new InputBuffer(9);
    buf.buffer('Attack', 55);
    expect(buf.isBufferValid('Attack', 63)).toBe(true); // Δ8 < 9
    expect(buf.isBufferValid('Attack', 64)).toBe(false); // Δ9 不 < 9
  });

  test('test_missing_slot_is_invalid', () => {
    const buf = new InputBuffer(9);
    expect(buf.isBufferValid('Attack', 10)).toBe(false);
    expect(buf.consumeBufferedAction('Attack', 10)).toBe(false);
  });
});

describe('input — 每动作独立单槽 (D13)', () => {
  test('test_dodge_and_attack_each_keep_own_slot', () => {
    // 硬直末先按 Dodge 求生、又慌按 Attack —— 二者各入各槽,互不挤掉。
    const buf = new InputBuffer(9);
    buf.buffer('Dodge', 10);
    buf.buffer('Attack', 10);
    expect(buf.isBufferValid('Dodge', 12)).toBe(true);
    expect(buf.isBufferValid('Attack', 12)).toBe(true);
    // 消费 Dodge 不影响 Attack(求生输入非独占)
    expect(buf.consumeBufferedAction('Dodge', 12)).toBe(true);
    expect(buf.isBufferValid('Attack', 12)).toBe(true);
  });

  test('test_repress_overwrites_own_slot_latest_intent', () => {
    const buf = new InputBuffer(9);
    buf.buffer('Attack', 10);
    buf.buffer('Attack', 15); // 覆盖自身槽 → 保留最近意图
    // 若仍用旧帧 10:Δ(20−10)=10 已过期;用新帧 15:Δ5 有效 → 证明已覆盖
    expect(buf.isBufferValid('Attack', 20)).toBe(true);
  });
});

describe('input — 边界配置与复位', () => {
  test('test_zero_window_disables_buffer', () => {
    const buf = new InputBuffer(0);
    buf.buffer('Attack', 10);
    expect(buf.isBufferValid('Attack', 10)).toBe(false); // Δ0 不 < 0
    expect(buf.consumeBufferedAction('Attack', 10)).toBe(false);
  });

  test('test_consume_clears_slot', () => {
    const buf = new InputBuffer(9);
    buf.buffer('Attack', 10);
    expect(buf.consumeBufferedAction('Attack', 12)).toBe(true);
    expect(buf.consumeBufferedAction('Attack', 12)).toBe(false); // 已清空
  });

  test('test_reset_clears_all_slots', () => {
    const buf = new InputBuffer(9);
    buf.buffer('Dodge', 10);
    buf.buffer('Attack', 10);
    buf.reset();
    expect(buf.isBufferValid('Dodge', 11)).toBe(false);
    expect(buf.isBufferValid('Attack', 11)).toBe(false);
  });
});
