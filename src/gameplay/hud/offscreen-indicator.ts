import type { AABB, Vec2 } from '@/gameplay/collision/types';

export interface OffscreenIndicator {
  x: number;
  y: number;
  angle: number;
}

/** 将离屏世界目标投影到屏幕安全边缘；目标已在视野内时返回 null。 */
export function solveOffscreenIndicator(
  target: Vec2,
  worldView: AABB,
  screen: { width: number; height: number },
  paddingPx: number,
): OffscreenIndicator | null {
  const inside = target.x >= worldView.x && target.x <= worldView.x + worldView.width &&
    target.y >= worldView.y && target.y <= worldView.y + worldView.height;
  if (inside) return null;

  const centerX = worldView.x + worldView.width / 2;
  const centerY = worldView.y + worldView.height / 2;
  const dx = target.x - centerX;
  const dy = target.y - centerY;
  const ratioX = dx / Math.max(worldView.width / 2, 1);
  const ratioY = dy / Math.max(worldView.height / 2, 1);
  const scale = 1 / Math.max(Math.abs(ratioX), Math.abs(ratioY), 1);
  const px = screen.width / 2 + ratioX * scale * (screen.width / 2);
  const py = screen.height / 2 + ratioY * scale * (screen.height / 2);
  return {
    x: Math.min(Math.max(px, paddingPx), screen.width - paddingPx),
    y: Math.min(Math.max(py, paddingPx), screen.height - paddingPx),
    angle: Math.atan2(dy, dx),
  };
}
