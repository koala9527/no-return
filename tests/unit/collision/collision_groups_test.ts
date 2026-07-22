import { CollisionGroup, interactionBetween } from '@/gameplay/collision/collision-groups';

/**
 * Story 002 — 碰撞组交互矩阵(数据层)。
 * 覆盖 collision-detection.md 交互矩阵、Static×Static=❌、ADR-002 D8(标签仅表类型)。
 * 阻挡解算(AC2)由 Phaser Arcade collider 内置,属集成测试,在 BattleScene 落地后补。
 */
const G = CollisionGroup;

describe('collision — interaction matrix (ADR-002 D8)', () => {
  test('test_player_attack_hits_enemy_body', () => {
    expect(interactionBetween(G.PlayerAttack, G.EnemyBody)).toBe('hit');
  });

  test('test_player_body_blocks_static', () => {
    expect(interactionBetween(G.PlayerBody, G.Static)).toBe('block');
  });

  test('test_player_body_pickup', () => {
    expect(interactionBetween(G.PlayerBody, G.Pickable)).toBe('pickup');
  });

  test('test_body_hazard_triggers', () => {
    expect(interactionBetween(G.PlayerBody, G.Hazard)).toBe('hazard');
    expect(interactionBetween(G.EnemyBody, G.Hazard)).toBe('hazard');
  });

  test('test_static_x_static_is_none', () => {
    // GDD: Static×Static=❌(允许美术重叠布局)
    expect(interactionBetween(G.Static, G.Static)).toBe('none');
  });

  test('test_player_attack_x_static_is_none', () => {
    // 武器不撞环境(GDD 矩阵 ❌)
    expect(interactionBetween(G.PlayerAttack, G.Static)).toBe('none');
  });

  test('test_body_self_is_none', () => {
    expect(interactionBetween(G.PlayerBody, G.PlayerBody)).toBe('none');
  });

  test('test_matrix_is_symmetric', () => {
    const all = Object.values(G);
    for (const a of all) {
      for (const b of all) {
        expect(interactionBetween(a, b)).toBe(interactionBetween(b, a));
      }
    }
  });
});
