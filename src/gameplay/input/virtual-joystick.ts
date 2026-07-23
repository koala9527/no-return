import type { Vec2 } from '@/gameplay/collision/types';
import { applyDeadzone } from './deadzone';

/** 移动轴。 */
export type Axis = 'horizontal' | 'vertical';

/** 虚拟摇杆配置(data-driven,见 `src/config/touch-config.ts`)。 */
export interface JoystickConfig {
  /** 拇指相对基座的最大行程(px);超出则钳到此半径,幅值封顶 1。 */
  maxRadius: number;
  /** 径向死区(归一化 0..1);幅值 ≤ 此值视为无输入(防误触/漂移)。 */
  deadzone: number;
}

/**
 * 虚拟摇杆(浮动式)—— 手机横屏 H5 的移动输入源。
 *
 * 见 `design/gdd/input-system.md`(§134 `getAxisValue`、Formula 1 死区)、ADR-003 D12(连续单位向量朝向)。
 *
 * - **浮动锚点**:拇指落下处即基座(`press`);拖动更新拇指(`move`);抬起归位(`release`)。
 * - **径向死区**:对**幅值**过 {@link applyDeadzone}(保留方向),而非逐轴 —— 摇杆语义正确。
 * - 产出与 GDD 承诺一致的 `getAxisValue('horizontal'/'vertical')` / 连续方向向量(供 player-control 走位与朝向)。
 * - 纯逻辑、无 Phaser 依赖 —— 单测直接构造并喂坐标。
 */
export class VirtualJoystick {
  private _active = false;
  private pointerId: number | null = null;
  private baseX = 0;
  private baseY = 0;
  private thumbX = 0;
  private thumbY = 0;
  private readonly maxRadius: number;
  private readonly deadzone: number;

  constructor(config: JoystickConfig) {
    this.maxRadius = config.maxRadius;
    this.deadzone = config.deadzone;
  }

  /** 是否有拇指按住。 */
  get active(): boolean {
    return this._active;
  }

  /** 占用该摇杆的指针 id(未激活为 null)。 */
  getPointerId(): number | null {
    return this.pointerId;
  }

  /** 拇指落下:锚定基座于落点(浮动式),占用该指针。 */
  press(pointerId: number, x: number, y: number): void {
    this._active = true;
    this.pointerId = pointerId;
    this.baseX = x;
    this.baseY = y;
    this.thumbX = x;
    this.thumbY = y;
  }

  /** 拖动:仅占用指针有效;更新拇指坐标(未钳制,钳制在读取时进行)。 */
  move(pointerId: number, x: number, y: number): void {
    if (!this._active || pointerId !== this.pointerId) {
      return;
    }
    this.thumbX = x;
    this.thumbY = y;
  }

  /** 抬起:仅占用指针有效;释放并归位(向量归零)。 */
  release(pointerId: number): void {
    if (pointerId !== this.pointerId) {
      return;
    }
    this._active = false;
    this.pointerId = null;
    this.thumbX = this.baseX;
    this.thumbY = this.baseY;
  }

  /** 硬复位(场景切换)。 */
  reset(): void {
    this._active = false;
    this.pointerId = null;
    this.baseX = 0;
    this.baseY = 0;
    this.thumbX = 0;
    this.thumbY = 0;
  }

  /**
   * 过滤后的轴向量:方向单位向量 × 径向死区后的幅值,各分量 ∈ [-1, 1]。
   * 未激活 / 拇指重合基座 → 零向量。
   */
  getVector(): Vec2 {
    if (!this._active) {
      return { x: 0, y: 0 };
    }
    const dx = this.thumbX - this.baseX;
    const dy = this.thumbY - this.baseY;
    const distance = Math.hypot(dx, dy);
    if (distance === 0) {
      return { x: 0, y: 0 };
    }
    const rawMagnitude = Math.min(distance / this.maxRadius, 1);
    const magnitude = applyDeadzone(rawMagnitude, this.deadzone);
    return { x: (dx / distance) * magnitude, y: (dy / distance) * magnitude };
  }

  /** 单轴取值(input-system.md §134 `getAxisValue`)。 */
  getAxis(axis: Axis): number {
    const v = this.getVector();
    return axis === 'horizontal' ? v.x : v.y;
  }

  /** 过滤后向量的幅值 ∈ [0, 1]。 */
  getMagnitude(): number {
    const v = this.getVector();
    return Math.hypot(v.x, v.y);
  }

  /**
   * 连续单位方向向量(ADR-003 D12 朝向 = 移动方向)。
   * 不受死区影响(死区只压幅值);未激活 / 重合 → 零向量。
   */
  getDirection(): Vec2 {
    if (!this._active) {
      return { x: 0, y: 0 };
    }
    const dx = this.thumbX - this.baseX;
    const dy = this.thumbY - this.baseY;
    const distance = Math.hypot(dx, dy);
    if (distance === 0) {
      return { x: 0, y: 0 };
    }
    return { x: dx / distance, y: dy / distance };
  }

  /** 基座坐标(渲染用)。 */
  getBasePosition(): Vec2 {
    return { x: this.baseX, y: this.baseY };
  }

  /** 拇指坐标,钳制在基座 maxRadius 内(渲染用)。 */
  getThumbPosition(): Vec2 {
    const dx = this.thumbX - this.baseX;
    const dy = this.thumbY - this.baseY;
    const distance = Math.hypot(dx, dy);
    if (distance <= this.maxRadius || distance === 0) {
      return { x: this.thumbX, y: this.thumbY };
    }
    const scale = this.maxRadius / distance;
    return { x: this.baseX + dx * scale, y: this.baseY + dy * scale };
  }
}
