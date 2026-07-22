import { checkLineOfSight, segmentIntersectsAABB } from '@/gameplay/collision/line-of-sight';
import { clampColliderSize } from '@/gameplay/collision/size-guard';

/**
 * Story 005 — 视线检测与退化输入守卫。
 * 覆盖 collision-detection.md AC6(视线,仅 Static)、AC9(尺寸 clamp)。
 */
describe('collision — line of sight (AC6)', () => {
  const wall = { x: 40, y: -10, width: 10, height: 100 }; // 竖墙:x∈[40,50], y∈[-10,90]

  test('test_blocked_by_static_returns_false', () => {
    expect(checkLineOfSight({ x: 0, y: 0 }, { x: 100, y: 0 }, [wall])).toBe(false);
  });

  test('test_clear_path_short_of_wall_returns_true', () => {
    // 线段只到 x=30,未及墙 x=40 → 畅通
    expect(checkLineOfSight({ x: 0, y: 0 }, { x: 30, y: 0 }, [wall])).toBe(true);
  });

  test('test_no_obstacles_returns_true', () => {
    expect(checkLineOfSight({ x: 0, y: 0 }, { x: 100, y: 0 }, [])).toBe(true);
  });

  test('test_segment_parallel_outside_slab_no_intersect', () => {
    // 水平线在墙上方(y=-50)→ 不相交
    expect(segmentIntersectsAABB({ x: 0, y: -50 }, { x: 100, y: -50 }, wall)).toBe(false);
  });
});

describe('collision — size clamp guard (AC9)', () => {
  test('test_zero_clamps_to_1', () => {
    expect(clampColliderSize(0, 0)).toEqual({ width: 1, height: 1, clamped: true });
  });

  test('test_negative_clamps_to_1', () => {
    expect(clampColliderSize(-1, -5)).toEqual({ width: 1, height: 1, clamped: true });
  });

  test('test_valid_size_unchanged', () => {
    expect(clampColliderSize(32, 64)).toEqual({ width: 32, height: 64, clamped: false });
  });

  test('test_min_valid_1_not_clamped', () => {
    expect(clampColliderSize(1, 1)).toEqual({ width: 1, height: 1, clamped: false });
  });
});
