/**
 * 输入系统旋钮 —— data-driven 配置(禁止在逻辑内硬编码,见 gameplay-code 规则)。
 *
 * 权威源:`design/gdd/input-system.md`(§Tuning Knobs / Formula 1、2)与
 * `design/registry/entities.yaml`(gamepad_deadzone)。此处为该注册表的类型化镜像,
 * 修改数值请回溯 GDD/registry 契约。
 */
export const INPUT_CONFIG = {
  /** 摇杆死区阈值(归一化)。默认 0.15,安全域 0.05–0.25(input-system.md §66 / entities.yaml gamepad_deadzone)。 */
  deadzoneThreshold: 0.15,
  /** 死区除零守卫上界:dz→1 时(分母 1−dz→0)先钳到此值(input-system.md §148)。 */
  deadzoneSafeMax: 0.25,
  /** 输入缓冲窗口(帧@60fps)。默认 9 帧 = 150ms(input-system.md §70,帧为规范单位见 ADR-001)。 */
  bufferWindowFrames: 9,
} as const;
