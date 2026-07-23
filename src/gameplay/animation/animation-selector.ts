import type { Vec2 } from '@/gameplay/collision/types';
import type { ActionPhase } from '@/gameplay/player/types';
import type { DurabilitySeverity } from '@/gameplay/weapon/types';
import { ANIMATION_CONFIG } from '@/config/animation-config';

/**
 * 动画选择器(纯逻辑,`design/gdd/animation-system.md`)。
 *
 * 动画是上游状态机**权威逻辑帧计数器的纯函数**,绝不自计时(ADR-001)。此模块把动作状态快照
 * 解析为确定性 `clipKey + frameIndex`,供精灵渲染器 `setFrame()`(禁 `anims.play()` 自动推进 ——
 * 会与判定帧漂移)。精灵资源就位前为可测契约层。玩家 `ActionStateView` 与敌人 `EnemyActionStateView`
 * 均结构满足 {@link AnimView}。
 */

/** 动画输入视图(玩家/敌人快照的公共结构子集)。 */
export interface AnimView {
  state: string;
  action: string | null;
  phase: ActionPhase | null;
  framesInPhase: number;
  phaseFrameCount: number;
}

/** 动作动画键。 */
export type MotionKey = 'idle' | 'move' | 'attack' | 'heavy' | 'dash' | 'block' | 'parry' | 'dodge' | 'pickup' | 'death';

const TWO_PI = Math.PI * 2;
const SECTOR = TWO_PI / 8; // 45°

function normalizeAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= TWO_PI;
  while (x < -Math.PI) x += TWO_PI;
  return x;
}

/**
 * 连续朝向向量 → 8 方向象限(0=+x,每 45°),带 22.5° 边界迟滞。
 * `prevOctant` 提供时:当前角落在上一象限中心 ±(22.5°+迟滞)内则**保持**(去抖);零向量保持上一象限。
 */
export function facingToOctant(v: Vec2, prevOctant?: number, hysteresisDeg: number = ANIMATION_CONFIG.octantHysteresisDeg): number {
  if (Math.hypot(v.x, v.y) < 1e-6) {
    return prevOctant ?? 0;
  }
  const angle = Math.atan2(v.y, v.x);

  if (prevOctant !== undefined) {
    const prevDiff = Math.abs(normalizeAngle(angle - prevOctant * SECTOR));
    if (prevDiff <= SECTOR / 2 + (hysteresisDeg * Math.PI) / 180) {
      return prevOctant;
    }
  }

  let best = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < 8; i++) {
    const d = Math.abs(normalizeAngle(angle - i * SECTOR));
    if (d < bestDiff) {
      bestDiff = d;
      best = i;
    }
  }
  return best;
}

/**
 * 状态 → 动作键(解析优先级 Death > Dodging > Parrying > Attacking/Blocking > Moving > Idle)。
 * 兼容玩家态(Idle/Moving/Attacking/Blocking/Parrying/Dodging/Pickup/Disabled)与敌人态
 * (Dead/Alert/Approach/Attack/Defend/Stagger/Search/Idle)。
 */
export function selectMotion(view: AnimView): MotionKey {
  switch (view.state) {
    case 'Dead':
      return 'death';
    case 'Dodging':
      return 'dodge';
    case 'Parrying':
      return 'parry';
    case 'Attacking':
    case 'Attack': // 敌人攻击态
      return view.action === 'HeavySlash' ? 'heavy' : view.action === 'DashSlash' ? 'dash' : 'attack';
    case 'Blocking':
    case 'Defend': // 敌人防御态
      return 'block';
    case 'Pickup':
      return 'pickup';
    case 'Moving':
    case 'Approach': // 敌人追击
    case 'Search':
      return 'move';
    case 'Idle':
    case 'Alert':
    case 'Reposition':
    case 'Stagger': // 硬直(占位;VA 专属顿姿待资源)
    case 'Disabled':
    default:
      return 'idle';
  }
}

/** 组装 clipKey = `weaponSet.motion[.phase].octant`(phase 为空时省略)。 */
export function buildClipKey(weaponSet: string, motion: MotionKey, phase: ActionPhase | null, octant: number): string {
  return phase !== null ? `${weaponSet}.${motion}.${phase}.${octant}` : `${weaponSet}.${motion}.${octant}`;
}

/** 该相位是否关键(活跃帧 1:1;敌人预告 telegraph 由调用方标 `isTelegraph`)。 */
export function isCriticalPhase(view: AnimView, isTelegraph = false): boolean {
  return view.phase === 'active' || (isTelegraph && view.phase === 'startup');
}

/**
 * 帧下标(帧同步核心,Rule 3)。关键阶段(活跃/敌人预告)**严格 1:1**(吸附当前逻辑帧,绝不落后判定);
 * 非关键阶段按 `framesInPhase / phaseFrameCount` **归一化采样**复用美术。
 * @param clipFrameCount 该 clip 的美术帧数(资源清单)
 */
export function frameIndex(view: AnimView, clipFrameCount: number, isTelegraph = false): number {
  if (clipFrameCount <= 0) {
    return 0;
  }
  if (view.phase === null) {
    return 0;
  }
  if (isCriticalPhase(view, isTelegraph)) {
    return Math.min(view.framesInPhase, clipFrameCount - 1); // 1:1
  }
  const t = view.phaseFrameCount > 0 ? view.framesInPhase / view.phaseFrameCount : 0;
  return Math.min(Math.floor(t * clipFrameCount), clipFrameCount - 1); // 归一化采样
}

/** 耐久裂纹叠加层档位(按 severity:健康 0 / 损耗 1 / 危急 2)。 */
export function crackTierFromSeverity(severity: DurabilitySeverity | null): 0 | 1 | 2 {
  if (severity === 'critical') return 2;
  if (severity === 'worn') return 1;
  return 0;
}
