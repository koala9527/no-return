/**
 * 手感/表现层配置(纯表现,data-driven,禁硬编码)。
 *
 * 见 `design/gdd/combat-system.md`(hit-stop 梯度)、`design/gdd/camera-system.md`(震动三档)、
 * ADR-001 D2/D3(逐实体冻结 + 定格视觉优先级)、ADR-005 D27/D28(震动锚点 / 死亡凝止无震)。
 *
 * 本文件**不含任何权威判定数值** —— 冻结帧数由 `combat-config` 拥有,朝向/相位由状态机拥有。
 * 这里只描述「同一份逻辑状态该被画成什么样」。帧@60fps 为规范单位。
 */
export const FEEL_CONFIG = {
  /** 命中冲击(打击感三段:憋 freeze → 炸 burst → 回 settle)。 */
  impact: {
    /** 冻结期受击者白闪交替周期(帧) —— 2 帧一换,读作「定格且发烫」。 */
    flashPeriodFrames: 2,
    /** 冻结期受击者缩放挤压(定格姿态,ADR-001 D3)。 */
    freezeSquashX: 1.12,
    freezeSquashY: 0.9,
    /** 击退距离(px),按攻击武器重量分档。 */
    knockbackPxByWeight: { light: 9, medium: 14, heavy: 20 },
    /** 击退回弹帧数(释放帧起算,ease-out 归零)。 */
    knockbackRecoveryFrames: 7,
    /** 震动档位按武器重量分派(释放帧下发,ADR-005 D27)。 */
    shakeTierByWeight: { light: 'weak', medium: 'medium', heavy: 'strong' },
    /** 释放帧起的爆发窗(切割线 + 墨溅生成窗,帧)。 */
    burstFrames: 3,
    /** 切割闪线:垂直于刀弧的高亮短线,极短命。 */
    slashFlash: { frames: 2, lengthPx: 150, widthPx: 7, color: 0xfff6e2 },
    /** 血墨飞溅(朱砂),沿 signedAngle 反向扇形喷出。 */
    splatter: {
      count: 16,
      spreadDeg: 62,
      minSpeedPxPerFrame: 2.2,
      maxSpeedPxPerFrame: 6.4,
      lifeFrames: 24,
      dragPerFrame: 0.9,
      minRadiusPx: 2,
      maxRadiusPx: 6,
      color: 0xa6231a,
    },
    /** 冻结期径向压缩线(冲击波),释放帧到达最大半径。 */
    shockRing: { maxRadiusPx: 74, widthPx: 5, color: 0xe7dfcc },
  },

  /** 主动技能表现：蓄势、刀光、闪避残烟与防御反馈。 */
  skillFx: {
    slash: {
      light: { halfAngleDeg: 58, radiusScale: 1.08, underWidthPx: 18, bodyWidthPx: 9, coreWidthPx: 2 },
      heavy: { halfAngleDeg: 78, radiusScale: 1.3, underWidthPx: 28, bodyWidthPx: 14, coreWidthPx: 4 },
      hostile: { halfAngleDeg: 52, radiusScale: 1.0, underWidthPx: 16, bodyWidthPx: 8, coreWidthPx: 2 },
      paperColor: 0xf5ead2,
      coreColor: 0xffffff,
      enemyColor: 0xb52b22,
      inkColor: 0x120e0a,
    },
    charge: { rings: 3, maxRadiusPx: 38, color: 0xe7dfcc, enemyColor: 0xa6231a },
    dodge: { smokePuffs: 5, spacingPx: 13, maxRadiusPx: 15, color: 0x211b16 },
    guard: { radiusPx: 46, arcDeg: 94, widthPx: 6, color: 0xdce9e7 },
    burst: {
      parryFrames: 14,
      blockFrames: 9,
      parryRadiusPx: 76,
      blockRadiusPx: 48,
      rayCount: 10,
      parryColor: 0xf4f6ea,
      blockColor: 0x8ca5a5,
    },
  },

  /** 立体感(俯视 2.5D 深度线索)。 */
  depth: {
    /**
     * 落地投影。**阴影不跟随 bob/lunge 的垂直偏移** —— 精灵上下动而影子不动,
     * 才读出「离地高度」。这是俯视视角最强的单点立体线索。
     */
    shadow: {
      /** 横向半径 = 精灵显示宽 × 此比例。 */
      radiusRatioX: 0.34,
      /** 纵向半径 = 横向半径 × 此比例(压扁成椭圆 = 地面透视)。 */
      flattenY: 0.38,
      /** 基础不透明度。 */
      alpha: 0.36,
      /** 影心相对脚底的 y 偏移(px)。 */
      groundOffsetY: 4,
      /** 每 px 离地高度对影子的缩小系数(离地越高影越小越淡)。 */
      liftShrinkPerPx: 0.006,
      /** 每 px 离地高度对影子的淡出系数。 */
      liftFadePerPx: 0.008,
      color: 0x0a0806,
    },
    /** 边缘压暗(把注意力收到画面中心 + 制造纵深)。 */
    vignette: { alpha: 0.55, innerRatio: 0.52, color: 0x0d0a07, steps: 7 },
    /** 视差层滚动系数(相对世界相机 scrollX)。 */
    parallax: { far: 0.22, mid: 0.55 },
    /** 战斗态相机微推近(与 combatMode 滞后共享时机)。 */
    zoom: { explore: 1.0, combat: 1.055, lerpPerFrame: 0.035 },
    /** 前景遮挡带:y 大于玩家的道具压在玩家之上(遮挡 = 最强深度线索)。 */
    foregroundDepthBias: 12,
    backgroundDepthBias: 3,
    atmosphere: {
      mistBands: 5,
      mistBandHeightPx: 82,
      moteRadiusPx: 2.4,
      moteDriftPxPerFrame: 0.16,
      moteSwayPx: 18,
      moteSwayFrames: 150,
    },
  },

  /** 动作指示(地面贴花 —— 玩家读敌人意图的主渠道)。 */
  telegraph: {
    /** 敌人 telegraph 期地面扇形半角(度)。 */
    fanHalfAngleDeg: 46,
    /** 扇形半径相对攻击距离的放大(略大于实际判定,给出「危险区」读感)。 */
    fanRadiusScale: 1.15,
    /** 扇形填充最终不透明度(从 0 线性充满)。 */
    fillAlpha: 0.3,
    /** 扇形描边不透明度(始终可见,提前告知方向)。 */
    strokeAlpha: 0.62,
    strokeWidthPx: 2.5,
    /** 危险色(朱砂)。 */
    color: 0xa6231a,
    /** 充满(即将 active)前的最后 N 帧闪烁提示。 */
    imminentFrames: 4,
    /** 玩家攻击的贴地扇形残影不透明度。 */
    playerFanAlpha: 0.22,
    playerColor: 0xe7dfcc,
  },
} as const;

/** 武器重量档(与 `weapon/types` 的 `weight` 对齐)。 */
export type FeelWeight = 'light' | 'medium' | 'heavy';
