import type { Vec2, AABB } from '@/gameplay/collision/types';

/**
 * 相机数学(纯函数,ADR-005 Formula 2–4)。
 * 公平相关量(死区边距、look-ahead、shake 峰值钳、边界钳)确定性可测;
 * Phaser 拥有死区×lerp 逐帧合成与 shake 衰减曲线(D27),此处为稳态模型 + 守卫。
 */

const FIXED_DT_MS = 1000 / 60;

function normalize(v: Vec2): Vec2 {
  const m = Math.hypot(v.x, v.y);
  return m < 1e-6 ? { x: 0, y: 0 } : { x: v.x / m, y: v.y / m };
}

function lerpScalar(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * look-ahead 偏移(ADR-005 D26,逻辑时钟):朝速度方向偏置 `distance` px,平滑逼近。
 * 速度≈0 → 目标 0(回中)。
 */
export function computeLookahead(prev: Vec2, velocity: Vec2, distancePx: number, lerp: number): Vec2 {
  const dir = normalize(velocity);
  const desired = { x: dir.x * distancePx, y: dir.y * distancePx };
  return { x: lerpScalar(prev.x, desired.x, lerp), y: lerpScalar(prev.y, desired.y, lerp) };
}

/** 跟随点 = 物理中心 + look-ahead。 */
export function computeFollowPoint(bodyCenter: Vec2, lookahead: Vec2): Vec2 {
  return { x: bodyCenter.x + lookahead.x, y: bodyCenter.y + lookahead.y };
}

/**
 * 边界钳制(Formula 4,含小关卡分支)。
 * 关卡某轴 ≤ 视野 → 该轴相机固定居中(禁平移);否则钳到 `[half, size−half]`。
 */
export function clampCameraCenter(target: Vec2, viewport: Vec2, level: AABB): Vec2 {
  const halfW = viewport.x / 2;
  const halfH = viewport.y / 2;
  const cx =
    level.width <= viewport.x
      ? level.x + level.width / 2
      : Math.min(Math.max(target.x, level.x + halfW), level.x + level.width - halfW);
  const cy =
    level.height <= viewport.y
      ? level.y + level.height / 2
      : Math.min(Math.max(target.y, level.y + halfH), level.y + level.height - halfH);
  return { x: cx, y: cy };
}

/**
 * 死区越界量(Formula 2 稳态语义):`max(0, |pos−center| − deadzoneHalf)`,钳到 `viewportHalf − deadzoneHalf`。
 * 玩家在死区内 → 0(相机不动)。逐轴。
 */
export function cameraShift(playerPos: Vec2, center: Vec2, deadzoneHalf: Vec2, viewportHalf: Vec2): Vec2 {
  const sx = Math.min(Math.max(0, Math.abs(playerPos.x - center.x) - deadzoneHalf.x), viewportHalf.x - deadzoneHalf.x);
  const sy = Math.min(Math.max(0, Math.abs(playerPos.y - center.y) - deadzoneHalf.y), viewportHalf.y - deadzoneHalf.y);
  return { x: sx, y: sy };
}

/** 震动峰值(px):`min(intensity × viewport, maxOffset)`(硬钳 ±maxOffset)。 */
export function shakePeakPx(intensity: number, viewportSize: number, maxOffsetPx: number): number {
  return Math.min(intensity * viewportSize, maxOffsetPx);
}

/** 震动时长守卫:`<1` 帧 → 钳为 1 + 告警(禁 ≤0 传入 Phaser 防除零 NaN 整屏崩坏)。 */
export function clampShakeDurationFrames(frames: number): { frames: number; warned: boolean } {
  return frames < 1 ? { frames: 1, warned: true } : { frames, warned: false };
}

/** 帧 → ms(仅 shake 边界)。 */
export function framesToMs(frames: number): number {
  return frames * FIXED_DT_MS;
}
