import { INPUT_CONFIG } from '@/config/input-config';
import {
  INPUT_BINDINGS,
  DEFAULT_DEVICE_KIND,
  type Binding,
  type DeviceKind,
  type GamepadBrand,
} from '@/config/input-bindings';

/** 活动输入设备(ADR-006 D31)。 */
export interface InputDevice {
  kind: DeviceKind;
  brand: GamepadBrand | null; // 非手柄为 null
  padIndex: number | null;
  source: 'auto' | 'manual-override';
}

/** 设备变更原因。 */
export type DeviceChangeCause = 'input-switch' | 'manual-override' | 'disconnect';

/** 设备变更事件(HUD 据此重渲染字形)。 */
export interface DeviceChangeEvent {
  previous: InputDevice;
  current: InputDevice;
  cause: DeviceChangeCause;
}

/**
 * InputDeviceManager —— 设备字形契约(ADR-006 D31,输入系统加性扩展,不改冻结拉取 API)。
 *
 * `getActiveDevice`/`getBinding`(数据驱动)供 HUD 拾取提示解析字形(绝不硬编码 'E')。
 * 离散输入切换设备 kind(摇杆噪声不切);手柄断连回退键鼠。运行时改键 MVP 延后。纯逻辑 + 事件缝。
 */
export class InputDeviceManager {
  private active: InputDevice;
  private readonly emit: (e: DeviceChangeEvent) => void;
  private readonly deadzone: number;

  constructor(deps?: { initialKind?: DeviceKind; emit?: (e: DeviceChangeEvent) => void; deadzone?: number }) {
    this.active = {
      kind: deps?.initialKind ?? DEFAULT_DEVICE_KIND,
      brand: (deps?.initialKind ?? DEFAULT_DEVICE_KIND) === 'gamepad' ? 'generic' : null,
      padIndex: null,
      source: 'auto',
    };
    this.emit = deps?.emit ?? ((): void => undefined);
    this.deadzone = deps?.deadzone ?? INPUT_CONFIG.deadzoneThreshold;
  }

  /** 当前活动设备。 */
  getActiveDevice(): InputDevice {
    return { ...this.active };
  }

  /**
   * 解析动作绑定(默认活动设备)。缺绑定 → 回退 `{key:'?', glyphId:''}`(HUD 再走 [key]文本→剪影链)。
   */
  getBinding(action: string, device: DeviceKind = this.active.kind): Binding {
    const entry = INPUT_BINDINGS[device][action];
    if (entry === undefined) {
      return { action, device, key: '?', glyphId: '' };
    }
    return { action, device, key: entry.key, glyphId: entry.glyphId };
  }

  /** 离散输入(justPressed,非轴噪声)来自异 kind 设备 → 切换活动设备。 */
  notifyDiscreteInput(kind: DeviceKind): void {
    if (kind === this.active.kind) {
      return;
    }
    this.flip(kind, 'input-switch');
  }

  /** 轴输入:仅当幅值 ≥ 死区且异 kind 才切换(防摇杆漂移误切)。 */
  notifyAxis(kind: DeviceKind, magnitude: number): void {
    if (Math.abs(magnitude) < this.deadzone || kind === this.active.kind) {
      return;
    }
    this.flip(kind, 'input-switch');
  }

  /** 手柄品牌手动覆盖(settings 唯一 MVP 输入项;品牌嗅探不可靠)。 */
  setDeviceOverride(brand: GamepadBrand | null): void {
    const previous = { ...this.active };
    this.active = { ...this.active, brand, source: 'manual-override' };
    this.emit({ previous, current: { ...this.active }, cause: 'manual-override' });
  }

  /** 活动手柄断连 → 回退键鼠,大声反馈(HUD 重渲染字形)。 */
  onGamepadDisconnect(): void {
    if (this.active.kind !== 'gamepad') {
      return;
    }
    this.flip('keyboard-mouse', 'disconnect');
  }

  private flip(kind: DeviceKind, cause: DeviceChangeCause): void {
    const previous = { ...this.active };
    this.active = {
      kind,
      brand: kind === 'gamepad' ? 'generic' : null,
      padIndex: kind === 'gamepad' ? 0 : null,
      source: 'auto',
    };
    this.emit({ previous, current: { ...this.active }, cause });
  }
}
