/**
 * 纸偶骨架配置(数据驱动;`design/gdd/animation-system.md`)。
 *
 * 现状:`char_*_armed` 是**单张静帧立绘**,没有任何逐帧序列。所以此前"动作"只能靠整体
 * tint + setScale 挤压伪造 —— 读起来就是贴图在闪,而不是角色在动。
 *
 * 修法:把同一张贴图按矩形切成部件(头 / 躯干 / 前后臂 / 前后腿 / 武器),各自绕**关节**
 * 旋转。Phaser 侧用 `setCrop` 裁同一纹理 + `setOrigin(pivot/tex)` 把原点搬到关节,
 * 无需图集、无需新素材。
 *
 * 坐标全部是**源图像素**(左上原点),由 alpha 实测边界得出,不是估的:
 * - wugui 1024²:内容 bbox y[53,908] x[69,692];脚簇 x[402,495]/[614,673];刀身 x≤352。
 * - grunt 1024²:内容 bbox y[155,849] x[239,1000];脚簇 x[239,348]/[591,703];兵器 x≥620。
 *
 * 已知代价:`armFront`/`weapon` 的矩形与 `torso` 在源图上有重叠,躯干贴图里残留一份静止
 * 的手臂像素。摆幅小(≤12°)且手臂精灵盖在其上,几乎不可见;彻底消除需预切带 alpha 蒙版的
 * 部件贴图(见 `production/` 待办),不在本次范围。
 */

/** 部件名(绘制顺序见 `RIG_DRAW_ORDER`)。 */
export type RigPartName = 'head' | 'torso' | 'armFront' | 'armBack' | 'legFront' | 'legBack' | 'weapon';

/** 源图矩形(像素)。 */
export interface RigRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 一个部件:裁剪矩形 + 关节枢轴(源图像素;枢轴允许落在矩形之外)。 */
export interface RigPart {
  crop: RigRect;
  pivot: { x: number; y: number };
}

/** 一套角色骨架。 */
export interface RigSpec {
  texW: number;
  texH: number;
  /** 根锚点 = 双脚中点(世界坐标对齐到此处)。 */
  root: { x: number; y: number };
  parts: Record<RigPartName, RigPart>;
}

/** 角色骨架集 id(与贴图 key `char_<set>_armed` 对应)。 */
export type RigSetId = 'wugui' | 'grunt';

export const RIG_SPECS: Record<RigSetId, RigSpec> = {
  wugui: {
    texW: 1024,
    texH: 1024,
    root: { x: 485, y: 900 },
    parts: {
      head: { crop: { x: 395, y: 40, w: 270, h: 300 }, pivot: { x: 520, y: 335 } },
      torso: { crop: { x: 330, y: 335, w: 370, h: 320 }, pivot: { x: 505, y: 650 } },
      armFront: { crop: { x: 370, y: 400, w: 110, h: 220 }, pivot: { x: 455, y: 415 } },
      armBack: { crop: { x: 600, y: 395, w: 95, h: 190 }, pivot: { x: 628, y: 410 } },
      legFront: { crop: { x: 354, y: 655, w: 170, h: 253 }, pivot: { x: 445, y: 670 } },
      legBack: { crop: { x: 524, y: 655, w: 170, h: 253 }, pivot: { x: 600, y: 670 } },
      weapon: { crop: { x: 69, y: 600, w: 285, h: 290 }, pivot: { x: 415, y: 600 } },
    },
  },
  grunt: {
    texW: 1024,
    texH: 1024,
    root: { x: 470, y: 845 },
    parts: {
      head: { crop: { x: 340, y: 150, w: 200, h: 195 }, pivot: { x: 455, y: 340 } },
      torso: { crop: { x: 250, y: 340, w: 460, h: 320 }, pivot: { x: 450, y: 655 } },
      armFront: { crop: { x: 540, y: 340, w: 180, h: 140 }, pivot: { x: 555, y: 395 } },
      armBack: { crop: { x: 255, y: 380, w: 110, h: 180 }, pivot: { x: 300, y: 395 } },
      legFront: { crop: { x: 490, y: 660, w: 225, h: 189 }, pivot: { x: 560, y: 675 } },
      legBack: { crop: { x: 250, y: 660, w: 210, h: 189 }, pivot: { x: 360, y: 675 } },
      weapon: { crop: { x: 620, y: 150, w: 390, h: 250 }, pivot: { x: 700, y: 370 } },
    },
  },
} as const;

/**
 * 层级:parent → children。武器挂在前臂下(手腕跟着肩走),头/双臂挂在躯干下,
 * 双腿挂在根下。这样躯干一倾,头与持刀手自动跟随 —— 单层平铺做不到。
 */
export const RIG_HIERARCHY: Record<RigPartName, RigPartName | null> = {
  legBack: null,
  legFront: null,
  torso: null,
  head: 'torso',
  armBack: 'torso',
  armFront: 'torso',
  weapon: 'armFront',
} as const;

/** 同层绘制顺序(先画者在后)。后腿 → 后臂 → 躯干 → 头 → 前腿 → 前臂 → 武器。 */
export const RIG_DRAW_ORDER: readonly RigPartName[] = [
  'legBack',
  'armBack',
  'torso',
  'head',
  'legFront',
  'armFront',
  'weapon',
] as const;

/**
 * 姿态振幅旋钮(角度制,度;位移为源图像素)。全部是**表现值**,
 * 不含任何权威 gameplay 数值(相位帧数仍由 player/enemy config 拥有)。
 */
export const POSE_CONFIG = {
  /** 行走循环:腿前后摆、臂反相摆、躯干上下起伏 + 微幅侧倾。 */
  walk: {
    /** 每逻辑帧推进的循环相位(弧度);一个完整步周期 ≈ 28 帧。 */
    phasePerFrame: 0.224,
    legSwingDeg: 22,
    /** 摆到前方时小腿抬起造成的额外上移(px)。 */
    legLiftPx: 10,
    armSwingDeg: 14,
    torsoBobPx: 6,
    torsoLeanDeg: 3,
    headCounterDeg: 2.5,
    headBobPx: 2,
    weaponSwayDeg: 6,
  },
  /** 待机呼吸:极小幅度,但必须有 —— 完全静止的角色读作贴纸。 */
  idle: {
    phasePerFrame: 0.055,
    torsoBobPx: 2.2,
    torsoBreathScale: 0.014,
    headBobPx: 1.4,
    armSwayDeg: 2.2,
    weaponSwayDeg: 3,
  },
  /** 攻击三段:憋(后拉)→ 出(前挥 + 武器过冲)→ 回(回位)。 */
  attack: {
    startupTorsoDeg: -9,
    startupArmDeg: -34,
    startupWeaponDeg: -30,
    startupLegSpreadDeg: 6,
    activeTorsoDeg: 13,
    activeArmDeg: 52,
    /** 武器过冲:比手臂多转,读作刀尖甩出去。 */
    activeWeaponDeg: 46,
    activeLungeLeanPx: 5,
    recoveryEase: 0.5,
    headFollowRatio: 0.35,
  },
  /** 闪避:整体下沉 + 收腿 + 含胸。 */
  dodge: { crouchPx: 9, torsoDeg: 11, legTuckDeg: 26, armDeg: 18 },
  /** 格挡 / 招架:武器立起挡在身前。 */
  block: { torsoDeg: -6, armDeg: -46, weaponDeg: -62, crouchPx: 4 },
  /** 拾取:前俯下探。 */
  pickup: { torsoDeg: 26, armDeg: 44, headDeg: 12, crouchPx: 6 },
  /** 死亡瘫倒(与 death-sequence 的四步并行;此处只给躯体姿态)。 */
  death: { torsoDeg: 74, legSplayDeg: 30, headDeg: 22, sinkPx: 16, frames: 26 },
  /** 受击硬直:被打得向后仰。 */
  stagger: { torsoDeg: -16, headDeg: -10, armDeg: -14 },
} as const;
