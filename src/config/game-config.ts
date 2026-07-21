/**
 * 引擎级常量 —— 画布尺寸与底色。
 *
 * 注意:这些是**引擎 bootstrap 配置**,不是 gameplay 平衡值。
 * gameplay 数值(耐久 / 帧窗 / 伤害等)一律走各系统自己的 data-driven config,
 * 待对应 GDD 契约与架构 ADR 落定后再引入(见 docs/architecture/pre-architecture-contract-todo.md)。
 *
 * - 尺寸 1280×720 与相机 / HUD GDD 公式的视野基线一致。
 * - 底色引 art-bible 色板「焦墨」。
 */
export const GAME_CONFIG = {
  /** 设计分辨率宽(px)—— 相机 / HUD GDD 视野基线 */
  width: 1280,
  /** 设计分辨率高(px) */
  height: 720,
  /** 画布底色 —— art-bible「焦墨」 */
  backgroundColor: '#1B1712',
} as const;
