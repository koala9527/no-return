import type { AwarenessInput, AwarenessResult } from './types';

const RAD_TO_DEG = 180 / Math.PI;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
}

/**
 * 敌人感知(ADR-003 D16,纯函数)。
 *
 * `is_aware = d ≤ Ra AND los AND (θ ≤ Cv OR d ≤ Rc)`。
 * θ = `acos(clamp(dot(enemyFacing, normalize(player−enemy)), −1, 1))`(度);
 * clamp 为强制 NaN 守卫(dot≈±1 溢出 = 静默穿防)。d=0 → θ=0(正前方,即时感知)。
 * 背刀盲区 = 锥外 AND 超近身半径。
 */
export function computeAwareness(input: AwarenessInput): AwarenessResult {
  const eps = input.epsilon ?? 1e-4;
  const dx = input.playerPos.x - input.enemyPos.x;
  const dy = input.playerPos.y - input.enemyPos.y;
  const distance = Math.hypot(dx, dy);

  let angleDeg: number;
  if (distance < eps) {
    angleDeg = 0; // 重合 → 正前方
  } else {
    const dirX = dx / distance;
    const dirY = dy / distance;
    const fmag = Math.hypot(input.enemyFacing.x, input.enemyFacing.y);
    const fx = fmag < eps ? 0 : input.enemyFacing.x / fmag;
    const fy = fmag < eps ? 1 : input.enemyFacing.y / fmag;
    const dot = clamp(fx * dirX + fy * dirY, -1, 1);
    angleDeg = Math.acos(dot) * RAD_TO_DEG;
  }

  const inCone = angleDeg <= input.visionConeAngle;
  const inClose = distance <= input.closeAwarenessRadius;
  const inBackArc = !inCone && !inClose;
  const losClear = input.los(input.enemyPos, input.playerPos);
  const isAware = distance <= input.alertRadius && losClear && (inCone || inClose);

  return { distance, angleDeg, inCone, inBackArc, isAware };
}
