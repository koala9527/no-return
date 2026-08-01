import type { Vec2 } from '@/gameplay/collision/types';
import type { FeelWeight } from '@/config/feel-config';

/**
 * 表现层(feel)共享类型。见 `src/config/feel-config.ts` 头注。
 *
 * 契约方向:feel 模块**只读**上游逻辑(帧钟冻结态 + combat 事件),从不回写判定状态,
 * 也从不自己计时墙钟 —— 一切按逻辑帧推进(ADR-001)。
 */

/** 一次命中冲击的生命周期阶段。 */
export type ImpactPhase =
  /** 冻结中:受击者定格 + 白闪 + 冲击环扩张(憋)。 */
  | 'freeze'
  /** 释放帧起的爆发窗:切割闪线 + 墨溅 + 震动(炸)。 */
  | 'burst'
  /** 击退回弹:位移 ease-out 归零(回)。 */
  | 'settle';

/** 单个受击者的冲击态(供渲染层逐帧查询)。 */
export interface ImpactState {
  victimId: number;
  attackerId: number;
  phase: ImpactPhase;
  /** 入射单位向量(target→attacker)。击退方向 = 其反向。 */
  direction: Vec2;
  /** 带符号命中角(度),符号=命中体侧 → 决定墨溅扇形朝向。 */
  signedAngle: number;
  weight: FeelWeight;
  /** 本阶段已历帧数。 */
  framesInPhase: number;
  /** 冻结总帧数(来自 combat,feel 不拥有此数值)。 */
  freezeFrames: number;
  /** 当前击退位移(px,世界空间;已含 ease-out 衰减)。 */
  knockback: Vec2;
}

/** 一枚墨溅粒子(逻辑帧驱动,渲染层只读)。 */
export interface SplatterParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  /** 剩余寿命(帧)。 */
  life: number;
  /** 初始寿命(用于算 alpha 衰减)。 */
  maxLife: number;
}

/** 一道切割闪线(命中释放帧生成,垂直于入射方向)。 */
export interface SlashFlash {
  x: number;
  y: number;
  /** 线段朝向(弧度) —— 垂直于入射向量。 */
  angle: number;
  life: number;
  maxLife: number;
}

/** 地面动作指示贴花(纯数据,渲染层画成扇形)。 */
export interface TelegraphDecal {
  ownerId: number;
  x: number;
  y: number;
  /** 中心朝向(弧度)。 */
  facingAngle: number;
  radius: number;
  /** 充能进度 [0,1] —— 1 = 判定即将生效。 */
  fill: number;
  /** 是否处于「即将命中」闪烁窗。 */
  imminent: boolean;
  /** 敌人(危险,朱砂)或玩家(己方,素白)。 */
  hostile: boolean;
}
