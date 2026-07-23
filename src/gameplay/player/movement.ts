import type { Vec2 } from '@/gameplay/collision/types';

/**
 * 玩家移动数学(纯函数,见 `design/gdd/player-control.md` Formula 1、2)。
 */

/**
 * 对角线归一化(Formula 2):`normalized = raw / max(|raw|, 1)`。
 *
 * - 键鼠 8 向 `(1,1)`(模 √2)→ 单位向量(对角不加速)。
 * - 摇杆模拟量(模 ≤1,已过死区)→ 原样保留(÷1),analog 幅值不被放大。
 *
 * @returns 方向向量;模 = min(|raw|, 1)。零输入 → 零向量。
 */
export function normalizeMoveInput(raw: Vec2): Vec2 {
  const magnitude = Math.hypot(raw.x, raw.y);
  if (magnitude <= 1) {
    return { x: raw.x, y: raw.y };
  }
  return { x: raw.x / magnitude, y: raw.y / magnitude };
}

/**
 * 线性逼近(Formula 1 缓动):`current` 每帧朝 `target` 移动至多 `step`,不越过。
 *
 * 移动速度不瞬时启停,在 `accel_frames` 帧内线性逼近 `target_speed`
 * (`step = base_move_speed / accel_frames`),表达 2–3 帧「笔转」缓动而保持精确可瞄准。
 *
 * @param current 当前值
 * @param target 目标值
 * @param step 每帧最大变化量(≥0)
 */
export function approach(current: number, target: number, step: number): number {
  if (current < target) {
    return Math.min(current + step, target);
  }
  if (current > target) {
    return Math.max(current - step, target);
  }
  return target;
}

/** 单位化(零向量返回零)。用于朝向 / 位移方向。 */
export function normalize(v: Vec2): Vec2 {
  const magnitude = Math.hypot(v.x, v.y);
  if (magnitude === 0) {
    return { x: 0, y: 0 };
  }
  return { x: v.x / magnitude, y: v.y / magnitude };
}
