import type { AABB, Circle } from './types';

/**
 * AABB 重叠检测(严格不等号)。
 *
 * 见 `design/gdd/collision-detection.md` Formula 1 与 AC-B1/AC-B2、ADR-001。
 * 严格 `<`/`>`:两框恰好贴边(gap=0,如 `a.x + a.width === b.x`)判**不碰撞**;
 * 贴入 1px(重叠 ≥1px)判**碰撞**——「一刀生一刀死」像素级公平的可测锚点。
 *
 * @returns true 表示两框重叠。
 */
export function aabbOverlap(a: AABB, b: AABB): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/**
 * 圆形重叠检测。
 *
 * 见 `design/gdd/collision-detection.md` Formula 2。距离 < 半径和 → 碰撞(严格 `<`)。
 * 用距离平方比较避免开方(性能 + 精度);距离恰等于半径和判**不碰撞**。
 *
 * @returns true 表示两圆重叠。
 */
export function circleOverlap(a: Circle, b: Circle): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distanceSq = dx * dx + dy * dy;
  const radiusSum = a.radius + b.radius;
  return distanceSq < radiusSum * radiusSum;
}
