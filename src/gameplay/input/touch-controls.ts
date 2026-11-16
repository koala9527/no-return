import Phaser from 'phaser';
import type { Vec2 } from '@/gameplay/collision/types';
import type { IFrameClock } from '@/core/frame-clock';
import { VirtualJoystick } from './virtual-joystick';
import { TouchButtonPad } from './touch-button';
import { InputBuffer, type ActionId } from './input-buffer';
import { TOUCH_CONFIG, type TouchLayout } from '@/config/touch-config';
import { KEYBOARD_INPUT_CONFIG, type DeviceKind } from '@/config/input-bindings';
import { KeyboardInputState } from './keyboard-input';

/** art-bible 色板(见 design/art/art-bible.md)。 */
const INK = {
  paper: 0xe7dfcc, // 宣纸
  faint: 0x6e655a, // 淡墨
  cinnabar: 0xa6231a, // 朱砂
} as const;

/** 按钮字形(占位系统楷/衬线;正式版改 art-bible 楷体 BitmapText)。 */
const BUTTON_GLYPH: Record<string, string> = {
  Attack: '斩',
  Dodge: '闪',
  Block: '格',
  HeavySlash: '重',
  Pickup: '拾',
  DashSlash: '突',
};

/**
 * TouchControls —— 手机横屏 H5 屏上触控:虚拟摇杆(左)+ 技能按钮(右)。
 *
 * 组合纯逻辑 {@link VirtualJoystick} + {@link TouchButtonPad} + {@link InputBuffer} + 帧钟,
 * 接 Phaser pointer 事件驱动之,并暴露 `design/gdd/input-system.md` §134 承诺的输入接口
 * 供 player-control 消费。渲染走 Graphics(屏幕固定 HUD 层,`scrollFactor(0)`,不随世界相机)。
 *
 * 生命周期:scene `SHUTDOWN` 时 off() 所有监听 + 销毁图元(避免双订阅 / 回调打到已销毁对象)。
 */
export class TouchControls {
  private readonly scene: Phaser.Scene;
  private readonly clock: IFrameClock;
  private readonly buffer: InputBuffer;
  private readonly layout: TouchLayout;
  private readonly joystick: VirtualJoystick;
  private readonly pad: TouchButtonPad;
  private readonly keyboard = new KeyboardInputState();
  private readonly onDeviceInput: (kind: DeviceKind) => void;
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private visible = true;
  private touchUiVisible = true;

  constructor(
    scene: Phaser.Scene,
    clock: IFrameClock,
    buffer: InputBuffer,
    layout: TouchLayout = TOUCH_CONFIG,
    onDeviceInput: (kind: DeviceKind) => void = (): void => undefined,
  ) {
    this.scene = scene;
    this.clock = clock;
    this.buffer = buffer;
    this.layout = layout;
    this.onDeviceInput = onDeviceInput;
    this.joystick = new VirtualJoystick(layout.joystick);
    this.pad = new TouchButtonPad(layout.buttons);

    this.gfx = scene.add.graphics();
    this.gfx.setDepth(1000).setScrollFactor(0); // HUD 层:屏幕固定,不随世界相机

    // 按钮字形标签(一次创建,固定屏幕)
    for (const b of layout.buttons) {
      const label = scene.add
        .text(b.x, b.y, BUTTON_GLYPH[b.id] ?? b.id, {
          fontFamily: 'serif',
          fontSize: '40px',
          color: '#E7DFCC',
        })
        .setOrigin(0.5)
        .setDepth(1001)
        .setScrollFactor(0);
      this.labels.push(label);
    }

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
    scene.input.keyboard?.on('keydown', this.onKeyDown, this);
    scene.input.keyboard?.on('keyup', this.onKeyUp, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.visible) return;
    this.onDeviceInput('touch');
    const frame = this.clock.masterFrame;
    // 先判技能按钮命中;命中即入该动作缓冲(ADR-003 D13:input 只入队,player-control 消费)。
    const hit = this.pad.press(pointer.id, pointer.x, pointer.y, frame);
    if (hit !== null) {
      this.buffer.buffer(hit, frame);
      return;
    }
    // 未命中按钮且落在左半走位区 → 起浮动摇杆。
    if (pointer.x <= this.layout.joystick.zoneMaxX && !this.joystick.active) {
      this.joystick.press(pointer.id, pointer.x, pointer.y);
    }
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.visible) return;
    this.joystick.move(pointer.id, pointer.x, pointer.y);
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    this.joystick.release(pointer.id);
    this.pad.release(pointer.id);
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (!this.visible) return;
    if (KEYBOARD_INPUT_CONFIG.preventDefault.includes(event.code as never)) event.preventDefault();
    const action = this.keyboard.press(event.code, this.clock.masterFrame);
    if (action !== null) this.buffer.buffer(action, this.clock.masterFrame);
    if (action !== null || this.hasKeyboardMovement()) this.onDeviceInput('keyboard-mouse');
  }

  private onKeyUp(event: KeyboardEvent): void {
    if (KEYBOARD_INPUT_CONFIG.preventDefault.includes(event.code as never)) event.preventDefault();
    this.keyboard.release(event.code);
  }

  // ---- 公开输入接口(input-system.md §134;供 player-control 消费)----

  /** 过滤后的移动向量(死区后),各分量 ∈ [-1, 1]。 */
  getMoveVector(): Vec2 {
    const keyboard = this.keyboard.getMoveVector();
    return keyboard.x !== 0 || keyboard.y !== 0 ? keyboard : this.joystick.getVector();
  }

  /** 单轴移动值。 */
  getAxisValue(axis: 'horizontal' | 'vertical'): number {
    const move = this.getMoveVector();
    return axis === 'horizontal' ? move.x : move.y;
  }

  /** 连续单位朝向(ADR-003 D12:MVP 朝向 = 移动方向)。 */
  getFacing(): Vec2 {
    return this.getMoveVector();
  }

  /** 该动作本帧是否刚按下(边缘)。 */
  isActionJustPressed(action: ActionId): boolean {
    return this.pad.justPressed(action) || this.keyboard.isActionJustPressed(action);
  }

  /** 该动作是否正被按住。 */
  isActionDown(action: ActionId): boolean {
    return this.pad.isDown(action) || this.keyboard.isActionDown(action);
  }

  /** 该动作按住帧数(供 Block 弹反派生,ADR-003 D15)。 */
  getActionHoldFrames(action: ActionId): number {
    return Math.max(
      this.pad.getHoldFrames(action, this.clock.masterFrame),
      this.keyboard.getActionHoldFrames(action, this.clock.masterFrame),
    );
  }

  /** 消费该动作缓冲槽 —— 唯一消费者语义(player-control 调用)。 */
  consumeBufferedAction(action: ActionId): boolean {
    return this.buffer.consumeBufferedAction(action, this.clock.masterFrame);
  }

  /** 复位所有输入态(场景切换 `resetInputState()`)。 */
  resetInputState(): void {
    this.joystick.reset();
    this.pad.reset();
    this.keyboard.reset();
    this.buffer.reset();
  }

  /** 每帧 poll 之后调用:清边缘标志。 */
  endFrame(): void {
    this.pad.clearEdges();
    this.keyboard.clearEdges();
  }

  /** 显示对象(Graphics + 字形标签)—— 供场景分配到 UI 相机(HUD 层不随世界相机/不震动)。 */
  getDisplayObjects(): Phaser.GameObjects.GameObject[] {
    return [this.gfx, ...this.labels];
  }

  /** 显示或隐藏整组触控控件；结算弹层期间隐藏但保留实例。 */
  setVisible(visible: boolean): void {
    this.resetInputState();
    this.visible = visible;
    this.applyDisplayVisibility();
  }

  /** 键鼠接管时只收起触控图元，键盘监听和动作状态继续工作。 */
  setTouchUiVisible(visible: boolean): void {
    this.touchUiVisible = visible;
    if (!visible) {
      this.joystick.reset();
      this.pad.reset();
    }
    this.applyDisplayVisibility();
  }

  /** 重绘摇杆 + 按钮(每帧)。 */
  draw(): void {
    if (!this.visible || !this.touchUiVisible) return;
    const g = this.gfx;
    g.clear();

    // 摇杆:激活画基座环 + 拇指;静息画可见提示环 + 方向箭头
    const js = this.layout.joystick;
    if (this.joystick.active) {
      const base = this.joystick.getBasePosition();
      const thumb = this.joystick.getThumbPosition();
      g.lineStyle(3, INK.faint, 0.7);
      g.strokeCircle(base.x, base.y, js.maxRadius);
      g.fillStyle(INK.paper, 0.45);
      g.fillCircle(thumb.x, thumb.y, 44);
      g.lineStyle(2, INK.paper, 0.85);
      g.strokeCircle(thumb.x, thumb.y, 44);
      // 连线:基座→拇指（方向感）
      g.lineStyle(2, INK.paper, 0.35);
      g.lineBetween(base.x, base.y, thumb.x, thumb.y);
    } else {
      // 静息态:更明显的提示环 + 四方向箭头
      g.lineStyle(2, INK.paper, 0.5);
      g.strokeCircle(js.homeX, js.homeY, js.maxRadius);
      g.fillStyle(INK.paper, 0.12);
      g.fillCircle(js.homeX, js.homeY, js.maxRadius);
      // 内圈拇指提示
      g.lineStyle(2, INK.paper, 0.35);
      g.strokeCircle(js.homeX, js.homeY, 44);
      g.fillStyle(INK.paper, 0.18);
      g.fillCircle(js.homeX, js.homeY, 44);
    }

    // 按钮:按下 → 朱砂实心高亮，静息 → 宣纸半透明（提高可见度）
    for (const b of this.layout.buttons) {
      const down = this.pad.isDown(b.id);
      g.fillStyle(down ? INK.cinnabar : INK.paper, down ? 0.7 : 0.28);
      g.fillCircle(b.x, b.y, b.radius);
      g.lineStyle(3, down ? INK.cinnabar : INK.paper, down ? 1.0 : 0.65);
      g.strokeCircle(b.x, b.y, b.radius);
      // 按下时额外外光晕
      if (down) {
        g.lineStyle(8, INK.cinnabar, 0.3);
        g.strokeCircle(b.x, b.y, b.radius + 10);
      }
    }
  }

  /** off() 监听 + 销毁图元。 */
  destroy(): void {
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);
    this.scene.input.keyboard?.off('keydown', this.onKeyDown, this);
    this.scene.input.keyboard?.off('keyup', this.onKeyUp, this);
    this.gfx.destroy();
    for (const label of this.labels) {
      label.destroy();
    }
    this.labels.length = 0;
  }

  private hasKeyboardMovement(): boolean {
    const move = this.keyboard.getMoveVector();
    return move.x !== 0 || move.y !== 0;
  }

  private applyDisplayVisibility(): void {
    const display = this.visible && this.touchUiVisible;
    this.gfx.setVisible(display);
    for (const label of this.labels) label.setVisible(display);
  }
}
