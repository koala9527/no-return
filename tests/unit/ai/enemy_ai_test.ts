import { computeAwareness } from '@/gameplay/ai/perception';
import { arbitrateAttackTokens } from '@/gameplay/ai/attack-token';
import { EnemyAI } from '@/gameplay/ai/enemy-ai';
import { BASIC_ENEMY_CONFIG, TRAITOR_BOSS_CONFIG } from '@/config/enemy-config';
import { FrameClock } from '@/core/frame-clock';
import type { Vec2 } from '@/gameplay/collision/types';
import type { EnemyConfig, PlayerView } from '@/gameplay/ai/types';
import type { ActionStateView } from '@/gameplay/player/types';
import { makeMoveResolver } from '@/gameplay/collision/move-resolver';

const clear = (): boolean => true;

test('enemy movement uses the same solid collision resolver as the player', () => {
  const clock = new FrameClock();
  const enemy = new EnemyAI({
    entityId: 2, clock, config: BASIC_ENEMY_CONFIG, los: clear,
    initialPosition: { x: 0, y: 0 }, initialFacing: { x: 1, y: 0 },
    move: makeMoveResolver({ x: 20, y: 20 }, [{ x: 45, y: -100, width: 30, height: 200 }]),
  });
  const player: PlayerView = { getPosition: () => ({ x: 200, y: 0 }), getFacing: () => ({ x: -1, y: 0 }) };
  for (let i = 0; i < 120; i++) { clock.step(); enemy.update(player); }
  expect(enemy.getPosition().x).toBeGreaterThan(0);
  expect(enemy.getPosition().x).toBeLessThanOrEqual(25);
});

class FakePlayer implements PlayerView {
  pos: Vec2 = { x: 0, y: 0 };
  facing: Vec2 = { x: 0, y: 1 };
  action: ActionStateView = {
    state: 'Idle', action: null, phase: null, framesInPhase: 0, phaseFrameCount: 0, facing: { x: 1, y: 0 }, invincible: false,
  };
  getPosition(): Vec2 {
    return this.pos;
  }
  getFacing(): Vec2 {
    return this.facing;
  }
  getActionStateView() {
    return this.action;
  }
}

describe('ai — 感知 (ADR-003 D16)', () => {
  const base = { alertRadius: 400, visionConeAngle: 120, closeAwarenessRadius: 48, los: clear };

  test('test_AC3_aware_in_cone', () => {
    const r = computeAwareness({ ...base, enemyPos: { x: 0, y: 0 }, enemyFacing: { x: 1, y: 0 }, playerPos: { x: 300, y: 0 } });
    expect(r.isAware).toBe(true);
  });

  test('test_AC4_aware_out_of_cone_but_close', () => {
    const r = computeAwareness({ ...base, enemyPos: { x: 0, y: 0 }, enemyFacing: { x: 1, y: 0 }, playerPos: { x: -40, y: 0 } });
    expect(r.isAware).toBe(true); // d=40 ≤ Rc=48
  });

  test('test_AC5_backstab_blind_zone', () => {
    const r = computeAwareness({ ...base, enemyPos: { x: 0, y: 0 }, enemyFacing: { x: 1, y: 0 }, playerPos: { x: -200, y: 0 } });
    expect(r.isAware).toBe(false); // 锥外 + 超近身
    expect(r.inBackArc).toBe(true);
  });

  test('test_AC6_los_blocked', () => {
    const r = computeAwareness({ ...base, los: () => false, enemyPos: { x: 0, y: 0 }, enemyFacing: { x: 1, y: 0 }, playerPos: { x: 300, y: 0 } });
    expect(r.isAware).toBe(false);
  });
});

describe('ai — 攻击令牌仲裁 (ADR-001 D6 tie-break)', () => {
  test('test_AC10_tie_break_by_ascending_id', () => {
    const granted = arbitrateAttackTokens([{ id: 5, distance: 100 }, { id: 2, distance: 100 }], 1);
    expect(granted.has(2)).toBe(true);
    expect(granted.has(5)).toBe(false);
  });

  test('test_nearest_wins', () => {
    const granted = arbitrateAttackTokens([{ id: 5, distance: 50 }, { id: 2, distance: 100 }], 1);
    expect(granted.has(5)).toBe(true);
  });
});

function makeEnemy(cfg: EnemyConfig, opts?: { facing?: Vec2; los?: (f: Vec2, t: Vec2) => boolean; token?: () => boolean }): {
  enemy: EnemyAI;
  clock: FrameClock;
  player: FakePlayer;
} {
  const clock = new FrameClock();
  const player = new FakePlayer();
  const enemy = new EnemyAI({
    entityId: 2,
    clock,
    config: cfg,
    los: opts?.los ?? clear,
    initialPosition: { x: 0, y: 0 },
    initialFacing: opts?.facing ?? { x: 1, y: 0 },
    hasAttackToken: opts?.token,
  });
  return { enemy, clock, player };
}

function tick(enemy: EnemyAI, player: PlayerView, clock: FrameClock, n = 1): void {
  for (let i = 0; i < n; i++) {
    clock.step();
    enemy.update(player);
  }
}

describe('ai — 首领两刀连段', () => {
  const duel: EnemyConfig = {
    ...BASIC_ENEMY_CONFIG, canDefend: true, chainAttacks: true, guardOutsideOpening: true,
    attacks: [
      { id: 'first', telegraphFrames: 8, activeFrames: 2, recoveryFrames: 2 },
      { id: 'last', telegraphFrames: 8, activeFrames: 2, recoveryFrames: 40 },
    ],
  };

  test('first recovery chains immediately, last recovery exposes a real opening', () => {
    const { enemy, player, clock } = makeEnemy(duel);
    player.pos = { x: 50, y: 0 };
    tick(enemy, player, clock);
    expect(enemy.getActionStateView().action).toBe('first');
    expect(enemy.is_blocking()).toBe(true);
    tick(enemy, player, clock, 12);
    expect(enemy.getActionStateView().action).toBe('last');
    expect(enemy.getActionStateView().phase).toBe('startup');
    tick(enemy, player, clock, 10);
    expect(enemy.getActionStateView().phase).toBe('recovery');
    expect(enemy.is_blocking()).toBe(false);
    tick(enemy, player, clock, 40);
    expect(enemy.getState()).toBe('Alert');
    expect(enemy.is_blocking()).toBe(true);
  });

  test('parry breaks the whole chain and death remains terminal', () => {
    const { enemy, player, clock } = makeEnemy(duel);
    player.pos = { x: 50, y: 0 };
    tick(enemy, player, clock, 13);
    enemy.onParried();
    expect(enemy.is_blocking()).toBe(false);
    tick(enemy, player, clock, 31);
    expect(enemy.getActionStateView().action).toBe('first');
    enemy.onKilled(); tick(enemy, player, clock, 100);
    expect(enemy.getState()).toBe('Dead');
    expect(enemy.is_blocking()).toBe(false);
  });
});

describe('ai — EnemyAI 状态机 (D6)', () => {
  test('test_AC2_dead_overrides_all', () => {
    const { enemy, player } = makeEnemy(BASIC_ENEMY_CONFIG);
    player.pos = { x: 50, y: 0 }; // 攻击范围内
    enemy.onKilled();
    expect(enemy.decideAction()).toBe('Dead');
    expect(enemy.getState()).toBe('Dead');
  });

  test('test_AC1_stagger_beats_attack', () => {
    const { enemy, player, clock } = makeEnemy(BASIC_ENEMY_CONFIG);
    player.pos = { x: 50, y: 0 };
    tick(enemy, player, clock, 1); // 感知玩家
    enemy.onParried(); // 被弹反 → 硬直
    expect(enemy.decideAction()).toBe('Stagger'); // tier2 胜 tier4
  });

  test('test_enters_attack_when_in_range_and_ready', () => {
    const { enemy, player, clock } = makeEnemy(BASIC_ENEMY_CONFIG);
    player.pos = { x: 50, y: 0 }; // ≤ attackRadius(80),锥内
    tick(enemy, player, clock, 1);
    expect(enemy.getState()).toBe('Attack');
    expect(enemy.getAttackPhase()).toBe('telegraph');
  });

  test('test_approaches_when_out_of_range', () => {
    const { enemy, player, clock } = makeEnemy(BASIC_ENEMY_CONFIG);
    player.pos = { x: 200, y: 0 }; // > attackRadius(80),≤ chase(300)
    tick(enemy, player, clock, 1);
    expect(enemy.getState()).toBe('Approach');
  });

  test('test_AC8_telegraph_clamp_and_warn', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const cfg: EnemyConfig = { ...BASIC_ENEMY_CONFIG, attacks: [{ id: 'x', telegraphFrames: 5, activeFrames: 2, recoveryFrames: 2 }] };
    const { enemy, player, clock } = makeEnemy(cfg);
    player.pos = { x: 50, y: 0 };
    tick(enemy, player, clock, 1); // 进入攻击
    expect(enemy.getActionStateView().phaseFrameCount).toBe(8); // 5 → 钳到 8
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('test_AC7_telegraph_aim_locks_at_start', () => {
    const { enemy, player, clock } = makeEnemy(BASIC_ENEMY_CONFIG, { facing: { x: 1, y: 0 } });
    player.pos = { x: 50, y: 0 };
    tick(enemy, player, clock, 1); // 进入攻击,朝向锁定 = 指向玩家 (1,0)
    expect(enemy.getState()).toBe('Attack');
    const locked = enemy.getFacing();
    player.pos = { x: 0, y: 50 }; // 玩家瞬移
    tick(enemy, player, clock, 2);
    expect(enemy.getFacing()).toEqual(locked); // 锁定不重瞄
  });

  test('test_prelock_rotation_capped_at_turn_rate', () => {
    // 预锁相位(Approach)朝玩家转向 ≤ 6°/frame(turn_rate 360/60)
    const { enemy, player, clock } = makeEnemy(BASIC_ENEMY_CONFIG, { facing: { x: 1, y: 0 } });
    player.pos = { x: 0, y: 200 }; // 垂直方向(90°),Approach
    tick(enemy, player, clock, 1);
    const f = enemy.getFacing();
    const angleDeg = (Math.atan2(f.y, f.x) * 180) / Math.PI;
    expect(angleDeg).toBeCloseTo(6, 1); // 单帧转 6°
  });

  test('test_AC9_cooldown_gate', () => {
    const cfg: EnemyConfig = { ...BASIC_ENEMY_CONFIG, attacks: [{ id: 'x', telegraphFrames: 8, activeFrames: 2, recoveryFrames: 2 }] };
    const { enemy, player, clock } = makeEnemy(cfg);
    player.pos = { x: 50, y: 0 };
    tick(enemy, player, clock, 1); // Attack
    // 推进直到攻击结束(cooldown 生效)
    for (let i = 0; i < 40 && enemy.getAttackPhase() !== 'none'; i++) tick(enemy, player, clock, 1);
    expect(enemy.getAttackPhase()).toBe('none');
    tick(enemy, player, clock, 1); // 仍在范围内但冷却中
    expect(enemy.getState()).toBe('Approach'); // 冷却门:不立即再攻击
  });

  test('test_AC12_freeze_aware_phase_counter', () => {
    const { enemy, player, clock } = makeEnemy(BASIC_ENEMY_CONFIG);
    player.pos = { x: 50, y: 0 };
    tick(enemy, player, clock, 3); // 进攻击 telegraph 若干帧
    const before = enemy.getActionStateView().framesInPhase;
    clock.pushFreeze({ scope: 'WORLD_VISUAL', entityIds: [2], priority: 50 }); // 冻结该敌 husk
    tick(enemy, player, clock, 4); // 冻结期间
    expect(enemy.getActionStateView().framesInPhase).toBe(before); // 相位计数不进
  });

  test('boss alternates its configured attack patterns', () => {
    const cfg: EnemyConfig = { ...TRAITOR_BOSS_CONFIG, attackCooldownFrames: 0 };
    const { enemy, player, clock } = makeEnemy(cfg);
    player.pos = { x: 50, y: 0 };
    tick(enemy, player, clock, 1);
    expect(enemy.getActionStateView().action).toBe('traitor_cross');
    for (let i = 0; i < 80 && enemy.getAttackPhase() !== 'none'; i++) tick(enemy, player, clock, 1);
    tick(enemy, player, clock, 1);
    expect(enemy.getActionStateView().action).toBe('traitor_feint');
  });

  test('elite reacts to a long startup, parries briefly, then only blocks', () => {
    const cfg: EnemyConfig = {
      ...TRAITOR_BOSS_CONFIG,
      defendReactionFrames: 2,
      enemyParryWindow: 2,
      defendDurationFrames: 5,
      defendCooldownFrames: 10,
    };
    const { enemy, player, clock } = makeEnemy(cfg);
    player.pos = { x: 50, y: 0 };
    player.action = {
      state: 'Attacking', action: 'HeavySlash', phase: 'startup', framesInPhase: 1,
      phaseFrameCount: 14, facing: { x: -1, y: 0 }, invincible: false,
    };
    tick(enemy, player, clock, 2);
    expect(enemy.getState()).toBe('Defend');
    expect(enemy.is_parrying()).toBe(true);
    tick(enemy, player, clock, 2);
    expect(enemy.is_parrying()).toBe(false);
    expect(enemy.is_blocking()).toBe(true);
  });

  test('test_AC11_search_timeout_to_idle', () => {
    let losClear = true;
    const cfg: EnemyConfig = { ...BASIC_ENEMY_CONFIG, searchDuration: 5 };
    const { enemy, player, clock } = makeEnemy(cfg, { los: () => losClear });
    player.pos = { x: 200, y: 0 };
    tick(enemy, player, clock, 1); // aware → Approach
    expect(enemy.getState()).toBe('Approach');
    losClear = false; // 失去视线
    tick(enemy, player, clock, 1);
    expect(enemy.getState()).toBe('Search');
    tick(enemy, player, clock, 6); // 超 search_duration
    expect(enemy.getState()).toBe('Idle');
  });
});
