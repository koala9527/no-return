import type { RigPartName } from '@/config/rig-config';
import { POSE_CONFIG } from '@/config/rig-config';
import type { MotionKey } from './animation-selector';

/**
 * PoseSolver —— 纸偶姿态求解(纯逻辑,无 Phaser 依赖)。
 *
 * 单张静帧立绘切成部件后,"动作"= 每个部件绕关节的**角度 + 位移**。本模块把
 * `motion + 相位帧计数 + 行走相位` 解成这些数值。
 *
 * 两条硬约束(ADR-001):
 * - **绝不自计时**。角度是上游权威帧计数的纯函数;`framesInPhase/phaseFrameCount` 由
 *   状态机给,冻结时上游不推进 → 姿态自动定格,与判定帧永不漂移。
 * - **确定性**。无 `Math.random()`、无墙钟;同输入同输出,可单测可重放。
 *
 * 见 `src/config/rig-config.ts`(振幅旋钮)、`animation-selector.ts`(motion 解析)。
 */

/** 单部件姿态增量(相对静帧原姿)。 */
export interface PartPose {
  /** 绕关节旋转(弧度,正 = 朝角色面朝方向前摆)。 */
  rotation: number;
  /** 关节位移(px,源图尺度;x 为角色**前方**正,y 向下正)。 */
  offsetX: number;
  offsetY: number;
  /** 附加缩放(1 = 原样;仅呼吸/挤压用)。 */
  scale: number;
}

/** 整体姿态 = 每部件增量。 */
export type Pose = Record<RigPartName, PartPose>;

/** 求解输入(全部来自权威快照,调用方不得自行计时)。 */
export interface PoseInput {
  motion: MotionKey;
  /** 相位(null = 无动作相位,如 idle/move)。 */
  phase: 'startup' | 'active' | 'recovery' | null;
  framesInPhase: number;
  phaseFrameCount: number;
  /** 行走/呼吸循环相位(弧度);由调用方按逻辑帧累积,见 {@link advanceCycle}。 */
  cyclePhase: number;
  /** 死亡已历帧(motion==='death' 时使用)。 */
  deathFrames?: number;
}

const DEG = Math.PI / 180;

function neutral(): PartPose {
  return { rotation: 0, offsetX: 0, offsetY: 0, scale: 1 };
}

function emptyPose(): Pose {
  return {
    head: neutral(),
    torso: neutral(),
    armFront: neutral(),
    armBack: neutral(),
    legFront: neutral(),
    legBack: neutral(),
    weapon: neutral(),
  };
}

/** 相位归一化进度 [0,1];`phaseFrameCount<=0` 时取 0(防 0 除)。 */
export function phaseProgress(framesInPhase: number, phaseFrameCount: number): number {
  if (phaseFrameCount <= 0) {
    return 0;
  }
  const t = framesInPhase / phaseFrameCount;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/**
 * 推进循环相位一逻辑帧。移动时用 walk 速率,静止时用 idle 呼吸速率。
 * 相位取模 2π 防长时程浮点漂移。
 */
export function advanceCycle(cyclePhase: number, moving: boolean): number {
  const step = moving ? POSE_CONFIG.walk.phasePerFrame : POSE_CONFIG.idle.phasePerFrame;
  const next = cyclePhase + step;
  const TWO_PI = Math.PI * 2;
  return next >= TWO_PI ? next - TWO_PI : next;
}

/** 待机呼吸姿态。 */
function solveIdle(p: Pose, cyclePhase: number): void {
  const c = POSE_CONFIG.idle;
  const s = Math.sin(cyclePhase);
  p.torso.offsetY = -s * c.torsoBobPx;
  p.torso.scale = 1 + s * c.torsoBreathScale;
  p.head.offsetY = -s * c.headBobPx;
  p.armFront.rotation = s * c.armSwayDeg * DEG;
  p.armBack.rotation = -s * c.armSwayDeg * DEG;
  p.weapon.rotation = s * c.weaponSwayDeg * DEG;
}

/** 行走循环:双腿反相摆动 + 双臂反相 + 躯干二倍频起伏。 */
function solveWalk(p: Pose, cyclePhase: number): void {
  const c = POSE_CONFIG.walk;
  const s = Math.sin(cyclePhase);
  p.legFront.rotation = s * c.legSwingDeg * DEG;
  p.legBack.rotation = -s * c.legSwingDeg * DEG;
  // 摆向前方的那条腿抬起(只在正相位抬,负相位是支撑腿)
  p.legFront.offsetY = -Math.max(0, s) * c.legLiftPx;
  p.legBack.offsetY = -Math.max(0, -s) * c.legLiftPx;
  // 躯干起伏是步频的两倍(每一步落地一次)
  p.torso.offsetY = -Math.abs(Math.cos(cyclePhase)) * c.torsoBobPx;
  p.torso.rotation = s * c.torsoLeanDeg * DEG;
  p.head.rotation = -s * c.headCounterDeg * DEG;
  p.head.offsetY = -Math.abs(Math.cos(cyclePhase)) * c.headBobPx;
  p.armFront.rotation = -s * c.armSwingDeg * DEG;
  p.armBack.rotation = s * c.armSwingDeg * DEG;
  p.weapon.rotation = -s * c.weaponSwayDeg * DEG;
}

/**
 * 攻击三段。`recovery` 以 `recoveryEase` 从 active 峰值线性回零 ——
 * 回收比出刀慢,读作"收势",而不是弹簧。
 */
function solveAttack(p: Pose, phase: PoseInput['phase'], t: number, heavyMul: number): void {
  const c = POSE_CONFIG.attack;
  let torso = 0;
  let arm = 0;
  let weapon = 0;
  let lean = 0;
  let legSpread = 0;

  if (phase === 'startup') {
    const e = t * t; // 慢起加速蓄力
    torso = c.startupTorsoDeg * e;
    arm = c.startupArmDeg * e;
    weapon = c.startupWeaponDeg * e;
    legSpread = c.startupLegSpreadDeg * e;
  } else if (phase === 'active') {
    const e = 1 - (1 - t) * (1 - t); // 快出减速,峰值在相位末
    torso = c.startupTorsoDeg + (c.activeTorsoDeg - c.startupTorsoDeg) * e;
    arm = c.startupArmDeg + (c.activeArmDeg - c.startupArmDeg) * e;
    weapon = c.startupWeaponDeg + (c.activeWeaponDeg - c.startupWeaponDeg) * e;
    lean = c.activeLungeLeanPx * e;
    legSpread = c.startupLegSpreadDeg * (1 - e);
  } else if (phase === 'recovery') {
    const decay = 1 - t * c.recoveryEase - t * (1 - c.recoveryEase) * t;
    const k = decay < 0 ? 0 : decay;
    torso = c.activeTorsoDeg * k;
    arm = c.activeArmDeg * k;
    weapon = c.activeWeaponDeg * k;
    lean = c.activeLungeLeanPx * k;
  }

  p.torso.rotation = torso * heavyMul * DEG;
  p.torso.offsetX = lean * heavyMul;
  p.armFront.rotation = arm * heavyMul * DEG;
  p.armBack.rotation = -arm * 0.28 * heavyMul * DEG;
  p.weapon.rotation = weapon * heavyMul * DEG;
  p.head.rotation = torso * c.headFollowRatio * heavyMul * DEG;
  p.legFront.rotation = legSpread * DEG;
  p.legBack.rotation = -legSpread * DEG;
}

/**
 * 求解一帧姿态。
 *
 * @returns 每部件相对静帧的角度/位移增量;渲染层据此摆放部件精灵。
 */
export function solvePose(input: PoseInput): Pose {
  const p = emptyPose();
  const t = phaseProgress(input.framesInPhase, input.phaseFrameCount);

  switch (input.motion) {
    case 'move':
      solveWalk(p, input.cyclePhase);
      break;
    case 'attack':
      solveAttack(p, input.phase, t, 1);
      break;
    case 'heavy':
      solveAttack(p, input.phase, t, 1.3); // 重砍:同曲线放大幅度
      break;
    case 'dash':
      solveAttack(p, input.phase, t, 1.12);
      break;
    case 'dodge': {
      const c = POSE_CONFIG.dodge;
      const e = Math.sin(Math.PI * t); // 进-出对称:压下再起身
      p.torso.rotation = c.torsoDeg * e * DEG;
      p.torso.offsetY = c.crouchPx * e;
      p.head.offsetY = c.crouchPx * e;
      p.legFront.rotation = c.legTuckDeg * e * DEG;
      p.legBack.rotation = -c.legTuckDeg * e * DEG;
      p.armFront.rotation = c.armDeg * e * DEG;
      p.armBack.rotation = -c.armDeg * e * DEG;
      break;
    }
    case 'block':
    case 'parry': {
      const c = POSE_CONFIG.block;
      const e = input.phase === null ? 1 : Math.min(1, t * 3); // 3 帧内立起
      p.torso.rotation = c.torsoDeg * e * DEG;
      p.torso.offsetY = c.crouchPx * e;
      p.armFront.rotation = c.armDeg * e * DEG;
      p.weapon.rotation = c.weaponDeg * e * DEG;
      break;
    }
    case 'pickup': {
      const c = POSE_CONFIG.pickup;
      const e = Math.sin(Math.PI * t);
      p.torso.rotation = c.torsoDeg * e * DEG;
      p.torso.offsetY = c.crouchPx * e;
      p.head.rotation = c.headDeg * e * DEG;
      p.armFront.rotation = c.armDeg * e * DEG;
      break;
    }
    case 'death': {
      const c = POSE_CONFIG.death;
      const df = input.deathFrames ?? 0;
      const e = Math.min(1, c.frames > 0 ? df / c.frames : 1);
      const ease = 1 - (1 - e) * (1 - e); // 加速瘫倒
      p.torso.rotation = c.torsoDeg * ease * DEG;
      p.torso.offsetY = c.sinkPx * ease;
      p.head.rotation = c.headDeg * ease * DEG;
      p.head.offsetY = c.sinkPx * ease * 0.5;
      p.legFront.rotation = c.legSplayDeg * ease * DEG;
      p.legBack.rotation = -c.legSplayDeg * ease * DEG;
      p.weapon.rotation = -c.torsoDeg * 0.4 * ease * DEG;
      break;
    }
    case 'idle':
    default:
      solveIdle(p, input.cyclePhase);
      break;
  }
  return p;
}

/** 受击硬直叠加(与基础姿态相加,不替换 —— 挨打时仍在走/挥)。 */
export function applyStagger(p: Pose, strength: number): Pose {
  const c = POSE_CONFIG.stagger;
  const k = strength < 0 ? 0 : strength > 1 ? 1 : strength;
  p.torso.rotation += c.torsoDeg * k * DEG;
  p.head.rotation += c.headDeg * k * DEG;
  p.armFront.rotation += c.armDeg * k * DEG;
  p.armBack.rotation += c.armDeg * k * DEG;
  return p;
}
