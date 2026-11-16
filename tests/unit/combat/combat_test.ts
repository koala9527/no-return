import { CombatSystem } from '@/gameplay/combat/combat-system';
import type { CombatantView, CombatEvents, CombatWeaponProvider, HitResult } from '@/gameplay/combat/types';
import { FrameClock } from '@/core/frame-clock';
import { EventBus } from '@/core/event-bus';
import { applyWear } from '@/gameplay/weapon/durability';
import type { Vec2 } from '@/gameplay/collision/types';
import type { DurabilitySource } from '@/gameplay/weapon/types';

class FakeCombatant implements CombatantView {
  pos: Vec2 = { x: 0, y: 0 };
  facing: Vec2 = { x: 0, y: 1 };
  invincible = false;
  parrying = false;
  blocking = false;
  alive = true;
  private readonly enemy: boolean;
  constructor(
    readonly id: number,
    enemy: boolean,
  ) {
    this.enemy = enemy;
  }
  getPosition(): Vec2 {
    return this.pos;
  }
  getFacing(): Vec2 {
    return this.facing;
  }
  is_invincible(): boolean {
    return this.invincible;
  }
  is_parrying(): boolean {
    return this.parrying;
  }
  is_blocking(): boolean {
    return this.blocking;
  }
  isAlive(): boolean {
    return this.alive;
  }
  isEnemy(): boolean {
    return this.enemy;
  }
}

class FakeWeapon implements CombatWeaponProvider {
  constructor(
    public current: number,
    private readonly wear: number,
    private readonly weight: 'light' | 'medium' | 'heavy' = 'medium',
  ) {}
  consumeDurability(source: DurabilitySource): void {
    this.current = applyWear(this.current, source, this.wear);
  }
  getCurrentWeapon(): { weight: 'light' | 'medium' | 'heavy'; wearMultiplier: number } {
    return { weight: this.weight, wearMultiplier: this.wear };
  }
}

type Captured = { name: keyof CombatEvents; payload: CombatEvents[keyof CombatEvents] };
const EVENT_NAMES: (keyof CombatEvents)[] = [
  'PLAYER_DIED', 'ENTITY_KILLED', 'ENEMY_KILLED', 'VICTORY', 'PARRY_SUCCESS',
  'BLOCK_SUCCESS', 'ATTACK_WHIFFED', 'KILL_FREEZE_ENTER', 'KILL_FREEZE_EXIT',
];

function harness(opts?: { livingEnemies?: number }) {
  const clock = new FrameClock();
  const events = new EventBus<CombatEvents>();
  const captured: Captured[] = [];
  for (const name of EVENT_NAMES) {
    events.on(name, (payload) => captured.push({ name, payload }));
  }
  const combatants = new Map<number, FakeCombatant>();
  const weapons = new Map<number, FakeWeapon>();
  const combat = new CombatSystem({
    clock,
    events,
    getCombatant: (id) => combatants.get(id),
    getWeapon: (id) => weapons.get(id),
    getLivingEnemyCount: () => opts?.livingEnemies ?? 1,
  });
  return { clock, events, captured, combatants, weapons, combat };
}

/** target 置 (0,0) facing;attacker 置 P → target_to_attacker = normalize(P)。 */
function place(target: FakeCombatant, facing: Vec2, attacker: FakeCombatant, attackerPos: Vec2): void {
  target.pos = { x: 0, y: 0 };
  target.facing = facing;
  attacker.pos = attackerPos;
}

describe('combat — 机关与同帧唯一结果', () => {
  test('hazard death reports its actual cause', () => {
    const h = harness({ livingEnemies: 2 });
    h.combatants.set(1, new FakeCombatant(1, false));
    h.combatants.set(100, new FakeCombatant(100, false));
    h.combat.enqueueHit(100, 1, 'HAZARD');
    h.combat.resolveFrame();
    expect(h.captured.find((event) => event.name === 'PLAYER_DIED')?.payload)
      .toEqual(expect.objectContaining({ cause: 'HAZARD', killerId: 100 }));
  });

  test('overlapping hazard and sword cannot count the same enemy twice or win early', () => {
    const h = harness({ livingEnemies: 2 });
    h.combatants.set(1, new FakeCombatant(1, false));
    h.combatants.set(2, new FakeCombatant(2, true));
    h.combatants.set(100, new FakeCombatant(100, false));
    h.combat.enqueueHit(1, 2);
    h.combat.enqueueHit(100, 2, 'HAZARD');
    h.combat.resolveFrame();
    expect(h.captured.filter((event) => event.name === 'ENEMY_KILLED')).toHaveLength(1);
    expect(h.captured.filter((event) => event.name === 'VICTORY')).toHaveLength(0);
  });

  test('two hazards cannot emit player death twice in one frame', () => {
    const h = harness();
    h.combatants.set(1, new FakeCombatant(1, false));
    h.combatants.set(100, new FakeCombatant(100, false));
    h.combat.enqueueHit(100, 1, 'HAZARD');
    h.combat.enqueueHit(100, 1, 'HAZARD');
    h.combat.resolveFrame();
    expect(h.captured.filter((event) => event.name === 'PLAYER_DIED')).toHaveLength(1);
  });
});

describe('combat — resolveHit 纯裁决 (Formula 2)', () => {
  const H = () => harness();

  test('test_AC1_frontal_kill', () => {
    const { combat } = H();
    const a = new FakeCombatant(1, false);
    const t = new FakeCombatant(2, true);
    place(t, { x: 0, y: 1 }, a, { x: 0, y: 10 }); // α=0
    expect(combat.resolveHit(a, t)).toBe('KILL');
  });

  test('test_AC2_iframe_immunity_whiff', () => {
    const { combat } = H();
    const a = new FakeCombatant(1, false);
    const t = new FakeCombatant(2, true);
    place(t, { x: 0, y: 1 }, a, { x: 0, y: 10 });
    t.invincible = true;
    expect(combat.resolveHit(a, t)).toBe('WHIFF');
  });

  test('test_AC3_backstab_ignores_defense', () => {
    const { combat } = H();
    const a = new FakeCombatant(1, false);
    const t = new FakeCombatant(2, true);
    place(t, { x: 0, y: 1 }, a, { x: 0, y: -10 }); // α=180
    t.blocking = true;
    t.parrying = true;
    expect(combat.resolveHit(a, t)).toBe('KILL');
  });

  test('test_AC4_boundary_60_is_frontal_block', () => {
    const { combat } = H();
    const a = new FakeCombatant(1, false);
    const t = new FakeCombatant(2, true);
    place(t, { x: 1, y: 0 }, a, { x: 5, y: 8.660254 }); // dot=0.5 → 60°
    t.blocking = true;
    expect(combat.hitAngle(a, t)).toBeCloseTo(60, 3);
    expect(combat.resolveHit(a, t)).toBe('BLOCK');
  });

  test('test_AC5_boundary_120_is_flank_kill', () => {
    const { combat } = H();
    const a = new FakeCombatant(1, false);
    const t = new FakeCombatant(2, true);
    place(t, { x: 1, y: 0 }, a, { x: -5, y: 8.660254 }); // dot=-0.5 → 120°
    t.blocking = true;
    expect(combat.hitAngle(a, t)).toBeCloseTo(120, 3);
    expect(combat.resolveHit(a, t)).toBe('KILL'); // flank 不可挡
  });

  test('test_AC6_parry_beats_block', () => {
    const { combat } = H();
    const a = new FakeCombatant(1, false);
    const t = new FakeCombatant(2, true);
    place(t, { x: 0, y: 1 }, a, { x: 0, y: 10 });
    t.blocking = true;
    t.parrying = true;
    expect(combat.resolveHit(a, t)).toBe('PARRY');
  });

  test('test_AC9_nan_guard_dot_clamp', () => {
    const { combat } = H();
    const a = new FakeCombatant(1, false);
    const t = new FakeCombatant(2, true);
    place(t, { x: 0, y: 1 }, a, { x: 0, y: -10 }); // dot=-1 → 180,非 NaN
    const angle = combat.hitAngle(a, t);
    expect(Number.isNaN(angle)).toBe(false);
    expect(angle).toBeCloseTo(180, 3);
    expect(combat.resolveHit(a, t)).toBe('KILL');
  });

  test('test_AC10_coincident_d0_is_frontal', () => {
    const { combat } = H();
    const a = new FakeCombatant(1, false);
    const t = new FakeCombatant(2, true);
    place(t, { x: 0, y: 1 }, a, { x: 0, y: 0 }); // 重合
    expect(combat.hitAngle(a, t)).toBe(0);
    expect(combat.resolveHit(a, t)).toBe('KILL');
    t.blocking = true;
    expect(combat.resolveHit(a, t)).toBe('BLOCK'); // 永不背刀
  });

  test('test_AC15_empty_hand_frontal_kill', () => {
    const { combat } = H();
    const a = new FakeCombatant(1, true);
    const t = new FakeCombatant(2, false); // 玩家
    place(t, { x: 0, y: 1 }, a, { x: 0, y: 10 });
    t.blocking = false; // 空手/长枪不可格挡
    expect(combat.resolveHit(a, t)).toBe('KILL');
  });

  test('test_classify_direction_buckets', () => {
    const { combat } = H();
    expect(combat.classifyDirection(60)).toBe(0);
    expect(combat.classifyDirection(120)).toBe(1);
    expect(combat.classifyDirection(150)).toBe(2);
  });
});

describe('combat — hit-stop (ADR-001 D2)', () => {
  test('test_AC11_kill_freezes_victim_not_attacker_and_releases', () => {
    const { combat, clock, captured } = harness();
    combat.requestHitStop('KILL', 2, 1, { x: 0, y: 1 });
    expect(clock.isFrozen(2)).toBe(true); // 受击 husk 冻结
    expect(clock.isFrozen(1)).toBe(false); // 攻击者不冻(多敌公平)
    expect(captured.some((e) => e.name === 'KILL_FREEZE_ENTER')).toBe(true);
    for (let i = 0; i < 5; i++) clock.step(); // masterFrame → 5 = 释放帧
    combat.resolveFrame(); // flush 到期退出
    expect(clock.isFrozen(2)).toBe(false);
    expect(captured.some((e) => e.name === 'KILL_FREEZE_EXIT')).toBe(true);
  });

  test('test_whiff_no_freeze', () => {
    const { combat, clock } = harness();
    combat.requestHitStop('WHIFF', 2, 1, { x: 0, y: 1 });
    expect(clock.isFrozen(2)).toBe(false);
  });

  test('test_hitstop_gradient_frames', () => {
    for (const [result, frames] of [['PARRY', 8], ['KILL', 5], ['BLOCK', 3]] as [HitResult, number][]) {
      const { combat, clock } = harness();
      combat.requestHitStop(result, 2, 1, { x: 0, y: 1 });
      for (let i = 0; i < frames - 1; i++) clock.step();
      expect(clock.isFrozen(2)).toBe(true); // 释放前一帧仍冻
      clock.step();
      expect(clock.isFrozen(2)).toBe(false); // 第 frames 帧释放
    }
  });
});

describe('combat — resolveFrame 结算应用 (ADR-002)', () => {
  test('test_AC7_block_bills_defender', () => {
    const { combat, combatants, weapons, captured } = harness({ livingEnemies: 1 });
    const enemy = new FakeCombatant(1, true);
    const player = new FakeCombatant(2, false);
    place(player, { x: 0, y: 1 }, enemy, { x: 0, y: 10 });
    player.blocking = true;
    combatants.set(1, enemy);
    combatants.set(2, player);
    weapons.set(2, new FakeWeapon(100, 1.0)); // 玩家 long_saber
    combat.enqueueHit(1, 2);
    combat.resolveFrame();
    expect(weapons.get(2)?.current).toBe(80); // 防御方 20×1.0
    expect(captured.some((e) => e.name === 'BLOCK_SUCCESS')).toBe(true);
  });

  test('test_AC8_kill_bills_attacker_and_victory', () => {
    const { combat, combatants, weapons, captured } = harness({ livingEnemies: 1 });
    const player = new FakeCombatant(1, false);
    const enemy = new FakeCombatant(2, true);
    place(enemy, { x: 0, y: 1 }, player, { x: 0, y: 10 });
    combatants.set(1, player);
    combatants.set(2, enemy);
    weapons.set(1, new FakeWeapon(100, 1.0));
    combat.enqueueHit(1, 2);
    combat.resolveFrame();
    expect(weapons.get(1)?.current).toBe(90); // 攻击方 KILL_HIT 10×1.0
    expect(captured.some((e) => e.name === 'ENEMY_KILLED')).toBe(true);
    expect(captured.some((e) => e.name === 'VICTORY')).toBe(true);
    expect(captured.some((e) => e.name === 'PLAYER_DIED')).toBe(false);
  });

  test('test_AC13_victory_suppresses_player_died', () => {
    // 玩家击杀最后敌人 + 同帧被该敌人命中 → VICTORY,抑制 PLAYER_DIED
    const { combat, combatants, captured } = harness({ livingEnemies: 1 });
    const player = new FakeCombatant(1, false);
    const enemy = new FakeCombatant(2, true);
    player.pos = { x: 0, y: 0 };
    enemy.pos = { x: 0, y: 20 };
    combatants.set(1, player);
    combatants.set(2, enemy);
    combat.enqueueHit(1, 2); // 玩家杀敌
    combat.enqueueHit(2, 1); // 敌人同帧命中玩家
    combat.resolveFrame();
    expect(captured.some((e) => e.name === 'VICTORY')).toBe(true);
    expect(captured.some((e) => e.name === 'ENEMY_KILLED')).toBe(true);
    expect(captured.some((e) => e.name === 'PLAYER_DIED')).toBe(false);
  });

  test('test_AC12_mutual_death_when_enemies_remain', () => {
    const { combat, combatants, captured } = harness({ livingEnemies: 2 });
    const player = new FakeCombatant(1, false);
    const enemyA = new FakeCombatant(2, true);
    const enemyB = new FakeCombatant(3, true);
    player.pos = { x: 0, y: 0 };
    enemyA.pos = { x: 0, y: 20 };
    enemyB.pos = { x: 0, y: -20 };
    combatants.set(1, player);
    combatants.set(2, enemyA);
    combatants.set(3, enemyB);
    combat.enqueueHit(1, 2); // 玩家杀 A
    combat.enqueueHit(3, 1); // B 杀玩家(仍剩 B → 非胜利)
    combat.resolveFrame();
    expect(captured.some((e) => e.name === 'ENEMY_KILLED')).toBe(true);
    expect(captured.some((e) => e.name === 'PLAYER_DIED')).toBe(true); // 双死
  });

  test('test_AC14_dead_target_guard', () => {
    const { combat, combatants, captured } = harness();
    const player = new FakeCombatant(1, false);
    const enemy = new FakeCombatant(2, true);
    enemy.alive = false; // 已死
    combatants.set(1, player);
    combatants.set(2, enemy);
    combat.enqueueHit(1, 2);
    combat.resolveFrame();
    expect(captured.some((e) => e.name === 'ENTITY_KILLED')).toBe(false); // 不重复杀
  });

  test('test_attack_whiffed_event_and_zero_bill', () => {
    const { combat, weapons } = harness();
    weapons.set(1, new FakeWeapon(100, 1.0));
    combat.reportAttackWhiffed(1);
    expect(weapons.get(1)?.current).toBe(100); // WHIFF 0 成本
  });
});
