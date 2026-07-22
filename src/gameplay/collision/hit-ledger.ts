/**
 * 攻击命中记账 — 保证一次攻击对同一目标只触发一次 `onHit`。
 *
 * 见 `design/gdd/collision-detection.md` 攻击判定规则 / AC-B3、ADR-001。
 * 一次攻击的活跃窗口可横跨 N 逻辑帧、与同目标持续重叠,但只在**首次重叠帧**记为命中一次;
 * 每次新攻击开始时 `reset()`。确定性:纯集合记账,无墙钟 / 随机。
 */
export class HitLedger {
  private readonly hitTargets = new Set<number>();

  /**
   * 尝试登记一次对 `targetId` 的命中。
   * @returns true = 本次攻击对该目标的**首次**命中(应触发 onHit);false = 已命中过(忽略)。
   */
  registerHit(targetId: number): boolean {
    if (this.hitTargets.has(targetId)) {
      return false;
    }
    this.hitTargets.add(targetId);
    return true;
  }

  /** 本次攻击是否已对该目标命中过。 */
  hasHit(targetId: number): boolean {
    return this.hitTargets.has(targetId);
  }

  /** 新攻击开始时清空记账。 */
  reset(): void {
    this.hitTargets.clear();
  }
}
