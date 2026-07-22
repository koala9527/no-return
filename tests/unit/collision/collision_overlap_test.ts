import { aabbOverlap, circleOverlap } from '@/gameplay/collision/overlap';

/**
 * Story 001 — 重叠检测原语。
 * 覆盖 collision-detection.md AC-B1/AC-B2、Formula 1/2。严格边界 = 一击必杀像素公平锚点。
 */
describe('collision — AABB overlap', () => {
  test('test_gap_zero_returns_false', () => {
    // AC-B1: 贴边 gap=0(a.x+a.width === b.x)→ 不碰撞(严格 <)
    expect(
      aabbOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 0, width: 10, height: 10 }),
    ).toBe(false);
  });

  test('test_overlap_1px_returns_true', () => {
    // AC-B2: 重叠恰 1px → 碰撞
    expect(
      aabbOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 9, y: 0, width: 10, height: 10 }),
    ).toBe(true);
  });

  test('test_vertical_gap_zero_returns_false', () => {
    // y 轴贴边同样不碰撞
    expect(
      aabbOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 0, y: 10, width: 10, height: 10 }),
    ).toBe(false);
  });

  test('test_gdd_example_overlapping_returns_true', () => {
    // GDD Formula 1 示例: (100,100,32,64) vs (120,110,32,64)
    expect(
      aabbOverlap({ x: 100, y: 100, width: 32, height: 64 }, { x: 120, y: 110, width: 32, height: 64 }),
    ).toBe(true);
  });

  test('test_fully_separated_returns_false', () => {
    expect(
      aabbOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 50, y: 50, width: 10, height: 10 }),
    ).toBe(false);
  });
});

describe('collision — circle overlap', () => {
  test('test_gdd_example_overlapping_returns_true', () => {
    // GDD Formula 2 示例: (200,200,r50) vs (230,220,r16), dist=36.06 < 66
    expect(
      circleOverlap({ x: 200, y: 200, radius: 50 }, { x: 230, y: 220, radius: 16 }),
    ).toBe(true);
  });

  test('test_touching_circles_returns_false', () => {
    // 距离恰=半径和(dist=10, r1+r2=10)→ 严格 < → 不碰撞
    expect(
      circleOverlap({ x: 0, y: 0, radius: 5 }, { x: 10, y: 0, radius: 5 }),
    ).toBe(false);
  });

  test('test_overlap_1px_returns_true', () => {
    // 距离 9 < 半径和 10 → 碰撞
    expect(
      circleOverlap({ x: 0, y: 0, radius: 5 }, { x: 9, y: 0, radius: 5 }),
    ).toBe(true);
  });

  test('test_fully_separated_returns_false', () => {
    expect(
      circleOverlap({ x: 0, y: 0, radius: 5 }, { x: 100, y: 0, radius: 5 }),
    ).toBe(false);
  });
});
