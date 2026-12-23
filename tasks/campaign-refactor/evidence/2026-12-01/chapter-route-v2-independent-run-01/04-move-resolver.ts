import type { AABB, Vec2 } from './types';
import { aabbOverlap } from './overlap';

/**
 * 移动解算 —— 轴分离沿墙滑动(见 `design/gdd/player-control.md` Edge「斜向撞墙沿墙滑动」)。
 *
 * 复用 {@link aabbOverlap}。先试 X 分量(碰撞则钳 0),再在已应用 X 的基础上试 Y。
 * 保留可通行分量 → 贴墙不卡死、斜撞墙沿墙滑。确定性、纯逻辑。
 *
 * @param moverBox 移动体当前 AABB(左上角 + 宽高)
 * @param desired 期望位移(px)
 * @param obstacles 静态阻挡 AABB 列表
 * @returns 实际允许位移(被阻挡轴取 0)
 */
export function resolveMove(moverBox: AABB, desired: Vec2, obstacles: readonly AABB[]): Vec2 {
  let allowedX = desired.x;
  const afterX: AABB = { ...moverBox, x: moverBox.x + allowedX };
  if (obstacles.some((o) => aabbOverlap(afterX, o))) {
    allowedX = 0;
  }

  let allowedY = desired.y;
  const afterY: AABB = { ...moverBox, x: moverBox.x + allowedX, y: moverBox.y + allowedY };
  if (obstacles.some((o) => aabbOverlap(afterY, o))) {
    allowedY = 0;
  }

  return { x: allowedX, y: allowedY };
}

/**
 * 构造一个中心坐标制的移动解算器(注入 PlayerController 的 `MoveResolver`)。
 *
 * 玩家以中心点表示;此适配器按 `halfSize` 生成 AABB 并解算沿墙滑动。
 *
 * @param halfSize 移动体半宽/半高
 * @param obstacles 静态阻挡
 * @returns `(from, delta) => allowedDelta`
 */
export function makeMoveResolver(
  halfSize: Vec2,
  obstacles: readonly AABB[],
): (from: Vec2, delta: Vec2) => Vec2 {
  return (from: Vec2, delta: Vec2): Vec2 => {
    const box: AABB = {
      x: from.x - halfSize.x,
      y: from.y - halfSize.y,
      width: halfSize.x * 2,
      height: halfSize.y * 2,
    };
    return resolveMove(box, delta, obstacles);
  };
}
