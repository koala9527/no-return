/**
 * 碰撞组与交互矩阵(数据层)。
 *
 * 见 `design/gdd/collision-detection.md` Core Rules 2/3(碰撞组 + 交互矩阵)、ADR-002 D8。
 * **矩阵标签仅表交互类型(用于装配 Phaser 碰撞组连线),不裁决生死** —— 致死归战斗系统。
 * 实际 Phaser `collider`/`overlap` 装配在场景内完成(见 story-002 集成部分),
 * 本模块提供数据驱动的矩阵查询,供装配与单测使用。
 */

/** 碰撞组。见 collision-detection.md Core Rules 2。 */
export enum CollisionGroup {
  PlayerBody = 'PlayerBody',
  PlayerAttack = 'PlayerAttack',
  EnemyBody = 'EnemyBody',
  EnemyAttack = 'EnemyAttack',
  Static = 'Static',
  Hazard = 'Hazard',
  Pickable = 'Pickable',
}

/**
 * 交互类型(ADR-002:仅表类型,不表死亡)。
 * - `block` = Collider 物理阻挡模式
 * - `hit` = Overlap 并触发 `onHit`(致死由战斗系统裁决)
 * - `hazard` = Overlap 并触发 `onHazardTriggered`(致死路由战斗系统,可无敌帧闪)
 * - `pickup` = Overlap 并驱动拾取目标选择 / `onPickup`
 * - `none` = 不注册碰撞
 */
export type InteractionKind = 'block' | 'hit' | 'hazard' | 'pickup' | 'none';

function pairKey(a: CollisionGroup, b: CollisionGroup): string {
  return [a, b].sort().join('|'); // 排序 → 对称
}

// 仅登记非 none 的交互对(其余默认 none)。见 GDD 交互矩阵表。
const INTERACTIONS: ReadonlyMap<string, InteractionKind> = new Map([
  [pairKey(CollisionGroup.PlayerBody, CollisionGroup.EnemyBody), 'block'],
  [pairKey(CollisionGroup.PlayerBody, CollisionGroup.Static), 'block'],
  [pairKey(CollisionGroup.PlayerBody, CollisionGroup.EnemyAttack), 'hit'],
  [pairKey(CollisionGroup.PlayerBody, CollisionGroup.Hazard), 'hazard'],
  [pairKey(CollisionGroup.PlayerBody, CollisionGroup.Pickable), 'pickup'],
  [pairKey(CollisionGroup.PlayerAttack, CollisionGroup.EnemyBody), 'hit'],
  [pairKey(CollisionGroup.EnemyBody, CollisionGroup.Static), 'block'],
  [pairKey(CollisionGroup.EnemyBody, CollisionGroup.Hazard), 'hazard'],
]);

/**
 * 查询两碰撞组之间的交互类型(对称)。
 * 未登记的组合(含 Static×Static、Body×自身、Attack×Static 等)返回 `none`。
 */
export function interactionBetween(a: CollisionGroup, b: CollisionGroup): InteractionKind {
  return INTERACTIONS.get(pairKey(a, b)) ?? 'none';
}
