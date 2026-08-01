import type { Vec2 } from './types';

const EPS = 1e-6;
const ANGLE_EPS_DEGREES = 1e-7;

/** 圆形目标是否进入攻击者面前的扇形判定区。 */
export function isTargetInAttackSector(
  attacker: Vec2,
  facing: Vec2,
  target: Vec2,
  reach: number,
  targetRadius: number,
  arcDegrees: number,
): boolean {
  const dx = target.x - attacker.x;
  const dy = target.y - attacker.y;
  const distance = Math.hypot(dx, dy);
  if (distance > Math.max(0, reach) + Math.max(0, targetRadius)) return false;
  if (distance < EPS) return true;

  const facingLength = Math.hypot(facing.x, facing.y);
  const fx = facingLength < EPS ? 0 : facing.x / facingLength;
  const fy = facingLength < EPS ? 1 : facing.y / facingLength;
  const dot = Math.min(Math.max(fx * (dx / distance) + fy * (dy / distance), -1), 1);
  const angle = (Math.acos(dot) * 180) / Math.PI;
  return angle <= Math.min(Math.max(arcDegrees, 0), 360) / 2 + ANGLE_EPS_DEGREES;
}
