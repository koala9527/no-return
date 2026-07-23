import { WeaponManager } from '@/gameplay/weapon/weapon-manager';
import { computeSeverity, computeDurabilityMax, applyWear } from '@/gameplay/weapon/durability';
import { WEAPON_REGISTRY } from '@/config/weapon-config';
import type { WeaponEventName, WeaponEventPayload } from '@/gameplay/weapon/types';

type Captured = { name: WeaponEventName; payload: WeaponEventPayload[WeaponEventName] };

function makeManager(): { mgr: WeaponManager; events: Captured[] } {
  const events: Captured[] = [];
  const mgr = new WeaponManager({
    registry: WEAPON_REGISTRY,
    emit: (name, payload) => events.push({ name, payload }),
    positionProvider: () => ({ x: 5, y: 7 }),
  });
  return { mgr, events };
}

describe('weapon — 耐久纯函数 (Formula 1–3, ADR-004)', () => {
  test('test_durability_max_round_tier', () => {
    expect(computeDurabilityMax(1.5)).toBe(150);
    expect(computeDurabilityMax(0.6)).toBe(60);
    expect(computeDurabilityMax(0.9)).toBe(90);
    expect(computeDurabilityMax(1.0)).toBe(100);
  });

  test('test_apply_wear_costs', () => {
    expect(applyWear(100, 'KILL_HIT', 1.0)).toBe(90);
    expect(applyWear(100, 'BLOCK', 1.0)).toBe(80);
    expect(applyWear(60, 'BLOCK', 1.2)).toBe(36); // 60 − 20×1.2
    expect(applyWear(60, 'KILL_HIT', 1.2)).toBe(48); // 60 − 10×1.2 = 12
    expect(applyWear(150, 'KILL_HIT', 0.8)).toBe(142);
  });

  test('test_zero_cost_members', () => {
    expect(applyWear(50, 'WHIFF', 1.2)).toBe(50);
    expect(applyWear(50, 'ATTACK_BLOCKED', 1.2)).toBe(50);
    expect(applyWear(50, 'PARRY', 1.2)).toBe(50);
  });

  test('test_severity_boundaries_30_10', () => {
    expect(computeSeverity(31, 100)).toBe('healthy');
    expect(computeSeverity(30, 100)).toBe('worn'); // ≤30%
    expect(computeSeverity(25, 100)).toBe('worn');
    expect(computeSeverity(11, 100)).toBe('worn');
    expect(computeSeverity(10, 100)).toBe('critical'); // ≤10%
    expect(computeSeverity(8, 60)).toBe('worn'); // 13.3%
    expect(computeSeverity(5, 60)).toBe('critical'); // 8.3%
    expect(computeSeverity(0, 100)).toBe('BROKEN');
  });
});

describe('weapon — WeaponManager (ADR-004 D25)', () => {
  test('test_AC1_kill_hit_long_saber_and_event', () => {
    const { mgr, events } = makeManager();
    mgr.equipStartingWeapon('long_saber');
    events.length = 0;
    mgr.consumeDurability('KILL_HIT');
    expect(mgr.getCurrentDurability()).toEqual({ current: 90, max: 100, percent: 90, severity: 'healthy' });
    const changed = events.find((e) => e.name === 'DURABILITY_CHANGED');
    expect(changed?.payload).toMatchObject({ current: 90, max: 100, severity: 'healthy', source: 'KILL_HIT' });
  });

  test('test_AC2_block_long_saber', () => {
    const { mgr } = makeManager();
    mgr.equipStartingWeapon('long_saber');
    mgr.consumeDurability('BLOCK');
    expect(mgr.getCurrentDurability()?.current).toBe(80);
  });

  test('test_AC3_block_dual_blades_wear_1_2', () => {
    const { mgr } = makeManager();
    mgr.pickUpWeapon('dual_blades', 60);
    mgr.consumeDurability('BLOCK');
    expect(mgr.getCurrentDurability()?.current).toBe(36);
  });

  test('test_AC4_dual_blades_single_kill_bills_one_segment', () => {
    const { mgr } = makeManager();
    mgr.pickUpWeapon('dual_blades', 60);
    mgr.consumeDurability('KILL_HIT'); // 12
    mgr.consumeDurability('WHIFF'); // 0
    expect(mgr.getCurrentDurability()?.current).toBe(48); // 12 total, NOT 24
  });

  test('test_AC5_kill_heavy_saber_wear_0_8', () => {
    const { mgr } = makeManager();
    mgr.equipStartingWeapon('heavy_saber');
    mgr.consumeDurability('KILL_HIT');
    expect(mgr.getCurrentDurability()?.current).toBe(142);
  });

  test('test_AC6_zero_cost_members_leave_current', () => {
    const { mgr } = makeManager();
    mgr.equipStartingWeapon('long_saber');
    mgr.consumeDurability('WHIFF');
    mgr.consumeDurability('ATTACK_BLOCKED');
    mgr.consumeDurability('PARRY');
    expect(mgr.getCurrentDurability()?.current).toBe(100);
  });

  test('test_AC9_break_at_zero_emits_weapon_broken', () => {
    const { mgr, events } = makeManager();
    mgr.pickUpWeapon('dual_blades', 3); // 3 − 12 → 0
    events.length = 0;
    mgr.consumeDurability('KILL_HIT');
    expect(mgr.isEmptyHanded()).toBe(true);
    const broken = events.find((e) => e.name === 'WEAPON_BROKEN');
    expect(broken?.payload).toEqual({ weaponId: 'dual_blades', position: { x: 5, y: 7 } });
  });

  test('test_AC10_spear_cannot_block_or_parry', () => {
    const { mgr } = makeManager();
    mgr.equipStartingWeapon('spear');
    expect(mgr.canBlock()).toBe(false);
    expect(mgr.canParry()).toBe(false);
  });

  test('test_AC11_empty_hand_suppression', () => {
    const { mgr } = makeManager();
    mgr.pickUpWeapon('dual_blades', 3);
    mgr.consumeDurability('KILL_HIT'); // breaks
    expect(mgr.isEmptyHanded()).toBe(true);
    expect(mgr.canBlock()).toBe(false);
    expect(mgr.canParry()).toBe(false);
    expect(mgr.getCurrentDurability()).toBeNull();
    expect(mgr.getDurabilitySeverity()).toBeNull();
  });

  test('test_AC12_pickup_retains_durability', () => {
    const { mgr } = makeManager();
    mgr.pickUpWeapon('short_knife', 45);
    expect(mgr.getCurrentDurability()).toEqual({ current: 45, max: 90, percent: 50, severity: 'healthy' });
    mgr.equipStartingWeapon('short_knife');
    expect(mgr.getCurrentDurability()?.current).toBe(90); // full (D19)
  });
});
