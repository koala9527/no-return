import type { Vec2 } from './types';

/** 可作为攻击/拾取目标的实体:唯一 id + 中心坐标。 */
export interface Targetable {
  id: number;
  center: Vec2;
}

/**
 * 从候选中选出确定性的「最近」目标。
 *
 * 见 `design/gdd/collision-detection.md` AC7 与 Edge(同帧多命中)、ADR-003 D12。
 * 度量:攻击者中心到目标中心的欧氏距离(平方比较,避免开方)。
 * 等距决胜:取**最小实体 id**——保证相同输入每次同结果(**禁用** Arcade 遍历顺序,不可复现)。
 * 与 combat:400(30/45/50px→仅 30px)度量一致。
 *
 * @returns 最近目标;候选为空时返回 null。
 */
export function selectNearestTarget(
  attackerCenter: Vec2,
  candidates: readonly Targetable[],
): Targetable | null {
  let best: Targetable | null = null;
  let bestDistSq = Infinity;
  for (const c of candidates) {
    const dx = c.center.x - attackerCenter.x;
    const dy = c.center.y - attackerCenter.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq || (best !== null && distSq === bestDistSq && c.id < best.id)) {
      best = c;
      bestDistSq = distSq;
    }
  }
  return best;
}
