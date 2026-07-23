import { INPUT_CONFIG } from '@/config/input-config';

/**
 * 摇杆死区过滤(Deadzone Filter)。
 *
 * 见 `design/gdd/input-system.md` Formula 1、ADR-003(设备级公平)。
 *
 * ```
 * filtered = sign(raw) · (|raw| − dz) / (1 − dz)     当 |raw| > dz
 * filtered = 0                                        当 |raw| ≤ dz
 * ```
 *
 * - **负半轴正确**:`sign(raw)` 保号 + 幅值对称重归一化(修复评审所指负轴符号 bug)。
 * - **除零守卫**:`dz → 1` 时分母 `1 − dz → 0`;先将 dz 钳到安全上界
 *   {@link INPUT_CONFIG.deadzoneSafeMax}(0.25),分母恒 ≥ 0.75。安全域 0.05–0.25 内不触此路径。
 *
 * @param raw 原始轴值,范围 [-1, 1]。
 * @param threshold 死区阈值 dz(默认取配置);内部钳到 [0, safeMax]。
 * @returns 过滤后的轴值,范围 [-1, 1](死区内为 0)。
 */
export function applyDeadzone(raw: number, threshold: number = INPUT_CONFIG.deadzoneThreshold): number {
  const dz = Math.min(Math.max(threshold, 0), INPUT_CONFIG.deadzoneSafeMax);
  const magnitude = Math.abs(raw);
  if (magnitude <= dz) {
    return 0;
  }
  return (Math.sign(raw) * (magnitude - dz)) / (1 - dz);
}
