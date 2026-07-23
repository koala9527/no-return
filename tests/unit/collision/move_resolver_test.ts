import { resolveMove, makeMoveResolver } from '@/gameplay/collision/move-resolver';
import type { AABB } from '@/gameplay/collision/types';

/**
 * 移动解算沿墙滑动(player-control.md Edge)。
 */
describe('collision — MoveResolver 沿墙滑动', () => {
  const mover: AABB = { x: 0, y: 0, width: 20, height: 20 }; // 右缘 20
  const rightWall: AABB = { x: 25, y: -50, width: 10, height: 200 }; // 左缘 25

  test('test_no_obstacle_passes_desired', () => {
    expect(resolveMove(mover, { x: 10, y: 5 }, [])).toEqual({ x: 10, y: 5 });
  });

  test('test_small_move_within_gap_allowed', () => {
    // 右移 3 → 右缘 23 < 25,不碰
    expect(resolveMove(mover, { x: 3, y: 0 }, [rightWall])).toEqual({ x: 3, y: 0 });
  });

  test('test_move_into_wall_blocks_axis', () => {
    // 右移 10 → 右缘 30 > 25,X 阻挡
    expect(resolveMove(mover, { x: 10, y: 0 }, [rightWall])).toEqual({ x: 0, y: 0 });
  });

  test('test_slides_along_wall', () => {
    // 斜向撞右墙:X 挡,Y 保留(沿墙滑)
    expect(resolveMove(mover, { x: 10, y: 5 }, [rightWall])).toEqual({ x: 0, y: 5 });
  });

  test('test_make_resolver_center_based', () => {
    const resolver = makeMoveResolver({ x: 10, y: 10 }, [rightWall]);
    // 中心 (10,10) → box 左上 (0,0) 宽高 20;右移 10 → 阻挡
    expect(resolver({ x: 10, y: 10 }, { x: 10, y: 5 })).toEqual({ x: 0, y: 5 });
  });

  test('test_make_resolver_no_obstacles_is_identity', () => {
    const resolver = makeMoveResolver({ x: 10, y: 10 }, []);
    expect(resolver({ x: 100, y: 100 }, { x: 7, y: -3 })).toEqual({ x: 7, y: -3 });
  });
});
