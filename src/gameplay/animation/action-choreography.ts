import { ANIMATION_CONFIG } from '@/config/animation-config';
import type { Vec2 } from '@/gameplay/collision/types';
import type { ActionPhase } from '@/gameplay/player/types';
import type { MotionKey } from './animation-selector';

/** 单帧角色根节点与独立武器的表现参数。 */
export interface ChoreographyPose {
  forwardPx: number;
  sidePx: number;
  liftPx: number;
  bodyRotation: number;
  scaleX: number;
  scaleY: number;
  weaponAngleOffset: number;
  weaponRadiusPx: number;
  trailPx: number;
  frameColumn: number;
}

/** 编舞输入，全部来自权威动作快照或确定性循环相位。 */
export interface ChoreographyInput {
  motion: MotionKey;
  phase: ActionPhase | null;
  framesInPhase: number;
  phaseFrameCount: number;
  cyclePhase: number;
  deathFrames?: number;
}

const DEG = Math.PI / 180;
const TWO_PI = Math.PI * 2;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function phaseProgress(frames: number, count: number): number {
  return count <= 0 ? 0 : clamp01(frames / count);
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

function neutral(): ChoreographyPose {
  return {
    forwardPx: 0,
    sidePx: 0,
    liftPx: 0,
    bodyRotation: 0,
    scaleX: 1,
    scaleY: 1,
    weaponAngleOffset: 0,
    weaponRadiusPx: 15,
    trailPx: 0,
    frameColumn: 0,
  };
}

/** 角色循环相位；移动步频快于待机呼吸。 */
export function advanceAvatarCycle(cycle: number, moving: boolean): number {
  const step = moving ? ANIMATION_CONFIG.avatar.walkCyclePerFrame : ANIMATION_CONFIG.avatar.idleCyclePerFrame;
  return (cycle + step) % TWO_PI;
}

/** 连续方向映射到动作表行：下、左、右、上。 */
export function directionRow(facing: Vec2): 0 | 1 | 2 | 3 {
  if (Math.abs(facing.x) > Math.abs(facing.y)) return facing.x < 0 ? 1 : 2;
  return facing.y < 0 ? 3 : 0;
}

/** 三段动作映射到连续的 0..1 时间轴，用于闪避等跨相位编舞。 */
export function actionTimeline(phase: ActionPhase | null, phaseT: number): number {
  const t = clamp01(phaseT);
  if (phase === 'startup') return t * 0.25;
  if (phase === 'active') return 0.25 + t * 0.4;
  if (phase === 'recovery') return 0.65 + t * 0.35;
  return 0;
}

/** 求解攻击、闪避、格挡、移动和死亡的细分动作曲线。 */
export function solveChoreography(input: ChoreographyInput): ChoreographyPose {
  const pose = neutral();
  const t = phaseProgress(input.framesInPhase, input.phaseFrameCount);
  const avatar = ANIMATION_CONFIG.avatar;

  if (input.motion === 'move') {
    pose.frameColumn = Math.floor(((input.cyclePhase % TWO_PI) / TWO_PI) * 4) % 4;
    pose.liftPx = -Math.abs(Math.sin(input.cyclePhase * 2)) * 2.5;
    pose.bodyRotation = Math.sin(input.cyclePhase) * 1.8 * DEG;
    return pose;
  }

  if (input.motion === 'idle') {
    const breath = Math.sin(input.cyclePhase);
    pose.liftPx = -Math.max(0, breath) * 1.4;
    pose.scaleX = 1 - breath * 0.008;
    pose.scaleY = 1 + breath * 0.014;
    return pose;
  }

  if (input.motion === 'attack' || input.motion === 'heavy' || input.motion === 'dash') {
    const cfg = input.motion === 'heavy' ? avatar.attack.heavy : input.motion === 'dash' ? avatar.attack.dash : avatar.attack.light;
    if (input.phase === 'startup') {
      const e = t * t;
      pose.forwardPx = -cfg.windBackPx * e;
      pose.sidePx = -4 * e;
      pose.bodyRotation = -cfg.bodyWindDeg * e * DEG;
      pose.weaponAngleOffset = -cfg.windDeg * e * DEG;
      pose.scaleX = 1 + 0.05 * e;
      pose.scaleY = 1 - 0.07 * e;
    } else if (input.phase === 'active') {
      const e = easeOutCubic(t);
      pose.forwardPx = -cfg.windBackPx + (cfg.lungePx + cfg.windBackPx) * e;
      pose.bodyRotation = (-cfg.bodyWindDeg + (cfg.bodyFollowDeg + cfg.bodyWindDeg) * e) * DEG;
      pose.weaponAngleOffset = (-cfg.windDeg + (cfg.sweepDeg + cfg.windDeg) * e) * DEG;
      pose.weaponRadiusPx = 16 + Math.sin(Math.PI * t) * 14;
      pose.trailPx = cfg.trailPx * Math.sin(Math.PI * clamp01(t + 0.12));
      pose.scaleX = 1 + 0.1 * Math.sin(Math.PI * t);
      pose.scaleY = 1 - 0.08 * Math.sin(Math.PI * t);
    } else if (input.phase === 'recovery') {
      const decay = (1 - t) ** 2;
      pose.forwardPx = cfg.lungePx * decay;
      pose.bodyRotation = cfg.bodyFollowDeg * decay * DEG;
      pose.weaponAngleOffset = cfg.sweepDeg * decay * DEG;
      pose.weaponRadiusPx = 15 + 6 * decay;
    }
    return pose;
  }

  if (input.motion === 'dodge') {
    const u = actionTimeline(input.phase, t);
    const wave = Math.sin(Math.PI * u);
    pose.liftPx = -avatar.dodge.liftPx * wave;
    pose.bodyRotation = TWO_PI * avatar.dodge.rollTurns * u;
    pose.scaleX = 1 + (avatar.dodge.squashX - 1) * wave;
    pose.scaleY = 1 + (avatar.dodge.squashY - 1) * wave;
    pose.trailPx = avatar.dodge.trailPx * wave;
    pose.weaponAngleOffset = -70 * DEG * wave;
    return pose;
  }

  if (input.motion === 'block' || input.motion === 'parry') {
    pose.liftPx = avatar.guard.crouchPx;
    pose.scaleX = 1.06;
    pose.scaleY = 0.94;
    pose.weaponAngleOffset = avatar.guard.weaponDeg * DEG;
    pose.weaponRadiusPx = avatar.guard.weaponRadiusPx;
    return pose;
  }

  if (input.motion === 'pickup') {
    const wave = Math.sin(Math.PI * actionTimeline(input.phase, t));
    pose.liftPx = 8 * wave;
    pose.bodyRotation = 10 * DEG * wave;
    pose.weaponRadiusPx = 9;
    return pose;
  }

  if (input.motion === 'death') {
    const u = clamp01((input.deathFrames ?? 0) / avatar.death.frames);
    const e = easeOutCubic(u);
    pose.bodyRotation = avatar.death.rotationDeg * DEG * e;
    pose.liftPx = avatar.death.sinkPx * e;
    pose.scaleY = 1 - 0.18 * e;
    pose.weaponAngleOffset = -65 * DEG * e;
  }
  return pose;
}
