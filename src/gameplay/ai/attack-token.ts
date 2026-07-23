/**
 * 攻击令牌仲裁(ADR-002 D11 / ADR-001 D6 tie-break,纯函数)。
 *
 * 同时可攻击的敌人数受 `max_simultaneous_attackers` 限;最近者优先,同距按**升序 entityId**
 * 决胜 —— 单帧确定性(learn-by-death 可预测)。
 *
 * @param candidates 攻击资格候选(id + 到玩家距离)
 * @param capacity 令牌容量(≥1)
 * @returns 获得令牌的 entityId 集合
 */
export function arbitrateAttackTokens(
  candidates: readonly { id: number; distance: number }[],
  capacity: number,
): Set<number> {
  const cap = Math.max(1, Math.floor(capacity));
  const sorted = [...candidates].sort((a, b) => {
    if (a.distance !== b.distance) {
      return a.distance - b.distance; // 最近优先
    }
    return a.id - b.id; // 同距升序 id 决胜
  });
  return new Set(sorted.slice(0, cap).map((c) => c.id));
}
