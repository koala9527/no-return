/**
 * HUD 配置(ADR-004 severity 消费 + ADR-001 渲染插值边界,data-driven)。
 * 见 `design/gdd/hud-system.md` Formulas/Tuning。呈现数值属旋钮(视觉调参),非 gameplay。
 */
export const HUD_CONFIG = {
  /** F1 最小笔长(近空笔仍可辨;0.05–0.20)。 */
  areaFloor: 0.12,
  /** F2 危急脉冲幅度(0.08–0.20)。 */
  pulseAmplitude: 0.18,
  /** F2 危急脉冲频率(Hz;硬上限 1.5,光敏安全)。 */
  pulseFreqHz: 1.2,
  /** 分级静息透明度下限(健康近留白 / 损耗中 / 危急粗)。 */
  alphaFloor: { healthy: 0.15, worn: 0.55, critical: 0.9 },
  /** 耐久笔触最大长度(px)。 */
  strokeMaxLengthPx: 220,
  /** 无障碍:移除运动(脉冲→静态峰值保持,信息不删)。 */
  reduceMotion: false,
  battle: {
    weaponLabelX: 56,
    weaponLabelY: 626,
    enemyIntentY: 62,
    enemyIntentWidth: 280,
    enemyIntentStrokePx: 7,
    enemyIndicatorPaddingPx: 62,
    enemyIndicatorSizePx: 15,
    encounterBannerFrames: 84,
    pauseButton: { x: 32, y: 32, radius: 20 },
    pausePanel: { width: 620, height: 410 },
    colors: {
      ink: 0x1b1712,
      soot: 0x302820,
      faded: 0x6e655a,
      paper: 0xe7dfcc,
      cinnabar: 0xa6231a,
      jade: 0x8ca5a5,
      gold: 0xb58b3d,
    },
  },
} as const;

/** F2 脉冲频率硬上限(WCAG 2.3.1 通用闪烁阈 3Hz 之半)。 */
export const PULSE_FREQ_HARD_CAP = 1.5;
