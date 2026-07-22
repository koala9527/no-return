/** clamp 结果:有效尺寸 + 是否触发了 clamp(供调用方输出告警)。 */
export interface ClampedSize {
  width: number;
  height: number;
  clamped: boolean;
}

/**
 * 碰撞体尺寸下界守卫。
 *
 * 见 `design/gdd/collision-detection.md` AC9 / Edge。0 或负数一律 clamp 到最小有效值 1×1;
 * `clamped=true` 时调用方应输出告警日志。有效尺寸(≥1)不变。
 */
export function clampColliderSize(width: number, height: number): ClampedSize {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  return { width: w, height: h, clamped: w !== width || h !== height };
}
