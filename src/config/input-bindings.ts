/**
 * 输入绑定(data-driven,ADR-006 D31)。绝不硬编码于逻辑/HUD;字形按活动设备解析。
 * MVP 无运行时改键(延后);此表为字形来源(缺帧回退 `[key]` 文本 → 剪影)。
 */
export type DeviceKind = 'keyboard-mouse' | 'gamepad' | 'touch';
export type GamepadBrand = 'xbox' | 'playstation' | 'nintendo' | 'generic';

/** 单条绑定。 */
export interface Binding {
  action: string;
  device: DeviceKind;
  key: string; // 物理标识(缺字形帧时回退文本)
  glyphId: string; // 图集帧 id
}

/** 手机横屏 H5 默认设备。 */
export const DEFAULT_DEVICE_KIND: DeviceKind = 'touch';

/** 绑定表:device → action → {key, glyphId}(assets/data/input-bindings.json 的类型化镜像)。 */
export const INPUT_BINDINGS: Readonly<Record<DeviceKind, Readonly<Record<string, { key: string; glyphId: string }>>>> = {
  touch: {
    Attack: { key: '斩', glyphId: 'glyph.touch.attack' },
    HeavySlash: { key: '重', glyphId: 'glyph.touch.heavy' },
    Block: { key: '格', glyphId: 'glyph.touch.block' },
    Dodge: { key: '闪', glyphId: 'glyph.touch.dodge' },
    Pickup: { key: '拾', glyphId: 'glyph.touch.pickup' },
  },
  'keyboard-mouse': {
    Attack: { key: 'J', glyphId: 'glyph.kbm.J' },
    HeavySlash: { key: 'K', glyphId: 'glyph.kbm.K' },
    Block: { key: 'L', glyphId: 'glyph.kbm.L' },
    Dodge: { key: 'Space', glyphId: 'glyph.kbm.Space' },
    Pickup: { key: 'E', glyphId: 'glyph.kbm.E' },
  },
  gamepad: {
    Attack: { key: 'BUTTON_X', glyphId: 'glyph.xbox.X' },
    HeavySlash: { key: 'BUTTON_Y', glyphId: 'glyph.xbox.Y' },
    Block: { key: 'BUTTON_LB', glyphId: 'glyph.xbox.LB' },
    Dodge: { key: 'BUTTON_B', glyphId: 'glyph.xbox.B' },
    Pickup: { key: 'BUTTON_RB', glyphId: 'glyph.xbox.RB' },
  },
};
