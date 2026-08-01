import type { Vec2 } from '@/gameplay/collision/types';
import { KEYBOARD_INPUT_CONFIG } from '@/config/input-bindings';
import type { ActionId } from './input-buffer';

type Direction = keyof typeof KEYBOARD_INPUT_CONFIG.movement;

interface ActionState {
  down: boolean;
  pressedFrame: number;
  justPressed: boolean;
}

const ACTION_BY_CODE = new Map<string, ActionId>(
  Object.entries(KEYBOARD_INPUT_CONFIG.actions).flatMap(([action, codes]) =>
    codes.map((code) => [code, action] as const),
  ),
);

const DIRECTION_BY_CODE = new Map<string, Direction>(
  Object.entries(KEYBOARD_INPUT_CONFIG.movement).flatMap(([direction, codes]) =>
    codes.map((code) => [code, direction as Direction] as const),
  ),
);

/** 纯逻辑键盘状态：负责边缘、按住帧和八方向移动，不依赖 Phaser。 */
export class KeyboardInputState {
  private readonly heldCodes = new Set<string>();
  private readonly actions = new Map<ActionId, ActionState>();

  press(code: string, frame: number): ActionId | null {
    if (this.heldCodes.has(code)) return null;
    this.heldCodes.add(code);

    const action = ACTION_BY_CODE.get(code);
    if (action === undefined) return null;
    this.actions.set(action, { down: true, pressedFrame: frame, justPressed: true });
    return action;
  }

  release(code: string): ActionId | null {
    this.heldCodes.delete(code);
    const action = ACTION_BY_CODE.get(code);
    if (action === undefined) return null;
    const state = this.actions.get(action);
    if (state !== undefined) state.down = false;
    return action;
  }

  getMoveVector(): Vec2 {
    const axis = (positive: Direction, negative: Direction): number =>
      Number(this.isDirectionDown(positive)) - Number(this.isDirectionDown(negative));
    const x = axis('right', 'left');
    const y = axis('down', 'up');
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  isActionJustPressed(action: ActionId): boolean {
    return this.actions.get(action)?.justPressed ?? false;
  }

  isActionDown(action: ActionId): boolean {
    return this.actions.get(action)?.down ?? false;
  }

  getActionHoldFrames(action: ActionId, frame: number): number {
    const state = this.actions.get(action);
    return state?.down ? Math.max(0, frame - state.pressedFrame) : 0;
  }

  clearEdges(): void {
    for (const state of this.actions.values()) state.justPressed = false;
  }

  reset(): void {
    this.heldCodes.clear();
    this.actions.clear();
  }

  private isDirectionDown(direction: Direction): boolean {
    return KEYBOARD_INPUT_CONFIG.movement[direction].some((code) => this.heldCodes.has(code));
  }
}
