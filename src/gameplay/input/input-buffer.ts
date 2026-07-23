import { INPUT_CONFIG } from '@/config/input-config';

/** 逻辑动作标识(如 'Attack' | 'Dodge' | 'Block' | 'HeavySlash')。 */
export type ActionId = string;

/**
 * 输入缓冲 —— 每动作独立单槽 + 帧号有效性(见 `design/gdd/input-system.md` F2、ADR-003 D13)。
 *
 * 模型:
 * - **每逻辑动作各持一个独立槽(容量 1)**;不同动作**不共享槽位**——硬直末先按 Dodge 求生、
 *   又慌按 Attack 时,二者各入各自槽、均不被对方挤掉(走位即生死,求生输入不应被覆盖)。
 * - 同一动作窗口内再次按下 → **覆盖自身旧槽**(保留最近意图)。
 * - **唯一消费者 = 玩家控制系统动作状态机**:`consumeBufferedAction(action)`(input 只入队、不消费;
 *   combat 不直接消费)。
 * - 时间源 = 可注入单调帧钟(ADR-001 帧计数,非墙钟),保确定性单测。
 *
 * 有效性:`is_valid = (currentFrame − bufferedFrame) < windowFrames`。
 * 窗口 = 0 时缓冲禁用(任何 `Δ ≥ 0` 均无效,合法硬核配置)。
 */
export class InputBuffer {
  /** 动作 → 缓冲记录时的帧号(每动作至多一条)。 */
  private readonly slots = new Map<ActionId, number>();
  private readonly windowFrames: number;

  /**
   * @param windowFrames 缓冲窗口帧数;默认取配置(9 帧@60fps)。0 = 禁用缓冲。
   */
  constructor(windowFrames: number = INPUT_CONFIG.bufferWindowFrames) {
    this.windowFrames = windowFrames;
  }

  /**
   * 记录一次动作输入到其独立槽(覆盖该动作自身旧槽 —— 保留最近意图)。
   * @param action 逻辑动作。
   * @param currentFrame 当前帧号(来自帧钟 masterFrame)。
   */
  buffer(action: ActionId, currentFrame: number): void {
    this.slots.set(action, currentFrame);
  }

  /**
   * 该动作是否有仍在窗口内的有效缓冲(只读,不消费)。
   * @param action 逻辑动作。
   * @param currentFrame 当前帧号。
   */
  isBufferValid(action: ActionId, currentFrame: number): boolean {
    const bufferedFrame = this.slots.get(action);
    if (bufferedFrame === undefined) {
      return false;
    }
    return currentFrame - bufferedFrame < this.windowFrames;
  }

  /**
   * 消费该动作缓冲槽 —— **唯一消费者 = 玩家控制系统**(ADR-003 D13)。
   * 命中即清空该槽(无论有效与否,过期槽也一并清理)。
   * @returns true = 存在有效缓冲并已消费;false = 无有效缓冲。
   */
  consumeBufferedAction(action: ActionId, currentFrame: number): boolean {
    const valid = this.isBufferValid(action, currentFrame);
    this.slots.delete(action);
    return valid;
  }

  /**
   * 清空所有动作槽 —— 场景切换 / 复位时由 scene-management 触发
   * (`resetInputState()`,input-system.md §229/§262)。
   */
  reset(): void {
    this.slots.clear();
  }
}
