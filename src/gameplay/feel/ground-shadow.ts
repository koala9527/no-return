import { FEEL_CONFIG } from '@/config/feel-config';

/** 一枚落地投影的绘制参数(渲染层画椭圆)。 */
export interface ShadowSpec {
  /** 影心世界坐标 —— **不含**精灵的 bob / lunge 垂直偏移。 */
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  alpha: number;
}

/**
 * GroundShadow —— 落地投影求解(纯函数,无 Phaser 依赖)。
 *
 * 俯视 2.5D 缺立体感的第一原因是精灵"漂"在地面上。修法不是更好的贴图,而是一枚影子:
 *
 * **精灵上下动、影子不动** —— 视觉系统据此反解出"离地高度"。所以本模块刻意把
 * `liftPx`(精灵的垂直视觉偏移)只用于**缩小并淡化**影子,绝不写进影心 y。
 * 一旦影子跟着精灵一起上下平移,高度线索立刻消失,又变回贴纸。
 *
 * 见 `design/gdd/camera-system.md`(视角约定)、`src/config/feel-config.ts`(旋钮)。
 */
export class GroundShadow {
  private readonly cfg = FEEL_CONFIG.depth.shadow;

  /**
   * 求解一枚投影。
   *
   * @param groundX 实体逻辑位置 x(世界)
   * @param groundY 实体**脚底**逻辑位置 y(世界;不含视觉偏移)
   * @param displayWidth 精灵当前显示宽度(px) —— 影子横向半径由此派生
   * @param liftPx 精灵相对地面的视觉垂直抬升(bob + 攻击 lunge 的 y 分量,取绝对值)
   * @param scaleMul 额外缩放系数(如闪避压缩时收紧影子)
   */
  solve(groundX: number, groundY: number, displayWidth: number, liftPx = 0, scaleMul = 1): ShadowSpec {
    const lift = Math.abs(liftPx);
    const shrink = Math.max(0.45, 1 - lift * this.cfg.liftShrinkPerPx);
    const fade = Math.max(0.12, 1 - lift * this.cfg.liftFadePerPx);
    const radiusX = displayWidth * this.cfg.radiusRatioX * shrink * scaleMul;
    return {
      x: groundX,
      y: groundY + this.cfg.groundOffsetY, // 只在脚底,永不随 lift 移动
      radiusX,
      radiusY: radiusX * this.cfg.flattenY,
      alpha: this.cfg.alpha * fade,
    };
  }

  /** 投影颜色。 */
  get color(): number {
    return this.cfg.color;
  }
}
