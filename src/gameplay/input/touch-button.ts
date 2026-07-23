import type { ActionId } from './input-buffer';

/** 单个触摸按钮的静态规格(圆形命中区)。 */
export interface ButtonSpec {
  /** 逻辑动作(如 'Attack' | 'Dodge' | 'Block' | 'HeavySlash')。 */
  id: ActionId;
  /** 圆心 x(设计空间 px)。 */
  x: number;
  /** 圆心 y(设计空间 px)。 */
  y: number;
  /** 命中半径(px);拇指友好取较大值。 */
  radius: number;
}

interface ButtonState {
  spec: ButtonSpec;
  /** 按住该键的指针 id;null=未按。 */
  downPointerId: number | null;
  /** 按下时的帧号(供 getHoldFrames)。 */
  pressFrame: number;
  /** 本帧刚按下(边缘,clearEdges 清)。 */
  justPressedFlag: boolean;
  /** 本帧刚抬起(边缘,clearEdges 清)。 */
  justReleasedFlag: boolean;
}

/**
 * 触摸技能按钮组 —— 手机横屏 H5 的动作输入源。
 *
 * 见 `design/gdd/input-system.md`(§134 `isActionJustPressed`/`getActionHoldFrames`)、
 * ADR-003 D13(justPressed→入缓冲)、D15(Block 按住帧数派生弹反)。
 *
 * - **多点独立**:不同指针可同时按住不同键(摇杆 + 技能并发)。圆形命中(拇指友好)。
 * - **边缘检测**:`justPressed`/`justReleased` 为**每帧标志**,poll 后由 `clearEdges()` 清
 *   —— 解耦异步 pointer 事件与固定步 update(帧号相等法在异步下不可靠)。
 * - **按住帧数**:`getHoldFrames` 用真实帧戳(单调),跨异步间隙仍准 —— 供弹反窗口派生(D15)。
 * - 纯逻辑、无 Phaser 依赖 —— 单测直接构造并喂坐标/帧号。
 */
export class TouchButtonPad {
  private readonly buttons: ButtonState[];

  constructor(specs: readonly ButtonSpec[]) {
    this.buttons = specs.map((spec) => ({
      spec,
      downPointerId: null,
      pressFrame: -1,
      justPressedFlag: false,
      justReleasedFlag: false,
    }));
  }

  /**
   * 处理一次按下:命中首个「含该点且未被按住」的按钮。
   * @returns 命中的动作 id(供调用方入缓冲);未命中任何按钮 → null。
   */
  press(pointerId: number, x: number, y: number, frame: number): ActionId | null {
    for (const b of this.buttons) {
      if (b.downPointerId !== null) {
        continue; // 已被按住(含自身重复按)
      }
      const dx = x - b.spec.x;
      const dy = y - b.spec.y;
      if (dx * dx + dy * dy <= b.spec.radius * b.spec.radius) {
        b.downPointerId = pointerId;
        b.pressFrame = frame;
        b.justPressedFlag = true;
        return b.spec.id;
      }
    }
    return null;
  }

  /**
   * 处理一次抬起:释放该指针按住的按钮。
   * @returns 被释放的动作 id;该指针未按住任何按钮 → null。
   */
  release(pointerId: number): ActionId | null {
    for (const b of this.buttons) {
      if (b.downPointerId === pointerId) {
        b.downPointerId = null;
        b.justReleasedFlag = true;
        return b.spec.id;
      }
    }
    return null;
  }

  /** 该动作是否正被按住。 */
  isDown(action: ActionId): boolean {
    const b = this.find(action);
    return b !== undefined && b.downPointerId !== null;
  }

  /** 该动作本帧是否刚按下(边缘;poll 后经 clearEdges 复位)。 */
  justPressed(action: ActionId): boolean {
    const b = this.find(action);
    return b !== undefined && b.justPressedFlag;
  }

  /** 该动作本帧是否刚抬起(边缘)。 */
  justReleased(action: ActionId): boolean {
    const b = this.find(action);
    return b !== undefined && b.justReleasedFlag;
  }

  /**
   * 自按下以来的帧数(未按住返回 0)。供 Block 按住时机派生弹反(ADR-003 D15:
   * `frames_since_block_pressed <= parry_window` 时命中来袭 → 弹反)。
   */
  getHoldFrames(action: ActionId, frame: number): number {
    const b = this.find(action);
    if (b === undefined || b.downPointerId === null) {
      return 0;
    }
    return Math.max(0, frame - b.pressFrame);
  }

  /** 清除本帧边缘标志 —— 每帧 update 末尾(poll 之后)调用。 */
  clearEdges(): void {
    for (const b of this.buttons) {
      b.justPressedFlag = false;
      b.justReleasedFlag = false;
    }
  }

  /** 硬复位(场景切换):清所有按住与边缘状态。 */
  reset(): void {
    for (const b of this.buttons) {
      b.downPointerId = null;
      b.pressFrame = -1;
      b.justPressedFlag = false;
      b.justReleasedFlag = false;
    }
  }

  private find(action: ActionId): ButtonState | undefined {
    return this.buttons.find((b) => b.spec.id === action);
  }
}
