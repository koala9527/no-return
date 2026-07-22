import type { AABB, Vec2 } from './types';

/**
 * 线段是否与 AABB 相交(slab method)。
 * 见 `design/gdd/collision-detection.md` AC6(视线遮挡)。
 */
export function segmentIntersectsAABB(from: Vec2, to: Vec2, box: AABB): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const minX = box.x;
  const minY = box.y;
  const maxX = box.x + box.width;
  const maxY = box.y + box.height;

  let tMin = 0;
  let tMax = 1;

  // X slab
  if (dx !== 0) {
    const tx1 = (minX - from.x) / dx;
    const tx2 = (maxX - from.x) / dx;
    tMin = Math.max(tMin, Math.min(tx1, tx2));
    tMax = Math.min(tMax, Math.max(tx1, tx2));
  } else if (from.x < minX || from.x > maxX) {
    return false; // 平行于 Y 轴且在 X slab 外
  }

  // Y slab
  if (dy !== 0) {
    const ty1 = (minY - from.y) / dy;
    const ty2 = (maxY - from.y) / dy;
    tMin = Math.max(tMin, Math.min(ty1, ty2));
    tMax = Math.min(tMax, Math.max(ty1, ty2));
  } else if (from.y < minY || from.y > maxY) {
    return false; // 平行于 X 轴且在 Y slab 外
  }

  return tMin <= tMax;
}

/**
 * 视线检测:`from`→`to` 是否畅通(未被任一 Static 障碍遮挡)。
 *
 * 见 `design/gdd/collision-detection.md` AC6、ADR-001。**仅 Static 遮挡视线**。
 * @returns true = 视线畅通;false = 被遮挡。
 */
export function checkLineOfSight(from: Vec2, to: Vec2, staticObstacles: readonly AABB[]): boolean {
  for (const box of staticObstacles) {
    if (segmentIntersectsAABB(from, to, box)) {
      return false;
    }
  }
  return true;
}
