import type { ButtonSpec } from '@/gameplay/input/touch-button';

/** 触控布局(横屏,设计空间 1280×720)。 */
export interface TouchLayout {
  /** 设计空间宽(与 game-config 一致)。 */
  designWidth: number;
  /** 设计空间高。 */
  designHeight: number;
  joystick: {
    /** 拇指最大行程(px)。 */
    maxRadius: number;
    /** 径向死区(== gamepad_deadzone,input-system.md §66)。 */
    deadzone: number;
    /** 静息态提示环锚点 x(未触摸时显示)。 */
    homeX: number;
    /** 静息态提示环锚点 y。 */
    homeY: number;
    /** 移动区右界:x ≤ 此值且未命中按钮的按下 → 起摇杆(左半屏走位区)。 */
    zoneMaxX: number;
  };
  /** 技能按钮(右下拇指可及簇)。 */
  buttons: ButtonSpec[];
}

/**
 * 手机横屏 H5 触控布局 —— data-driven(禁硬编码于逻辑,见 gameplay-code 规则)。
 *
 * 左半屏 = 浮动摇杆走位区;右下 = 技能按钮簇(Attack/Dodge/Block/HeavySlash/Pickup)。
 * 坐标为 1280×720 设计空间;Phaser Scale.FIT 等比缩放到实际屏幕,拇指相对位置不变。
 * 数值为 UI 布局(非 gameplay 平衡值);按钮 id 对应 input-system 逻辑动作。
 */
export const TOUCH_CONFIG: TouchLayout = {
  designWidth: 1280,
  designHeight: 720,
  joystick: {
    maxRadius: 110,
    deadzone: 0.15,
    homeX: 220,
    homeY: 520,
    zoneMaxX: 560,
  },
  buttons: [
    { id: 'Attack', x: 1120, y: 600, radius: 78 },
    { id: 'Dodge', x: 968, y: 636, radius: 58 },
    { id: 'Block', x: 1176, y: 468, radius: 62 },
    { id: 'HeavySlash', x: 1004, y: 470, radius: 56 },
    { id: 'Pickup', x: 870, y: 526, radius: 48 },
    { id: 'DashSlash', x: 840, y: 640, radius: 44 },
  ],
};
