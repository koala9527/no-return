import { PlayerController } from '@/gameplay/player/player-controller';
import { computeCardEffects } from '@/gameplay/cards/card-run';
import { WeaponManager } from '@/gameplay/weapon/weapon-manager';
import { WEAPON_REGISTRY } from '@/config/weapon-config';
import type { ActionId, PlayerInputSource } from '@/gameplay/player/types';

function fighter(ids: string[]) {
  let effects = computeCardEffects(ids);
  const buffer = new Set<ActionId>(); const held = new Set<ActionId>();
  const input: PlayerInputSource = {
    getMoveVector: () => ({ x: 1, y: 0 }), getFacing: () => ({ x: 1, y: 0 }),
    isActionJustPressed: () => false, isActionDown: (action) => held.has(action),
    getActionHoldFrames: () => 0,
    consumeBufferedAction: (action) => buffer.delete(action),
  };
  const weapon = new WeaponManager({ registry: WEAPON_REGISTRY, wearMultiplier: () => effects.wearMultiplier });
  weapon.equipStartingWeapon('long_saber');
  const player = new PlayerController({ input, weapon, modifiers: () => effects });
  const step = (frames: number) => { for (let i = 0; i < frames; i++) player.update(); };
  return { player, weapon, step, buffer, held, change: (cards: string[]) => { effects = computeCardEffects(cards); } };
}

describe('equipped card effects reach combat components', () => {
  test('wind movement really travels faster, and removing it restores the original speed', () => {
    const f = fighter(['light-step']); f.step(60);
    expect(f.player.getSpeed()).toBeCloseTo(220);
    expect(f.player.getPosition().x).toBeGreaterThan(210);
    f.change([]); f.step(3);
    expect(f.player.getSpeed()).toBeCloseTo(200);
  });
  test('wind trio reduces cooldown, speeds the dodge, and extends only its invincible window', () => {
    const f = fighter(['light-step', 'snow-step', 'roaming-dragon']);
    f.buffer.add('Dodge'); f.step(1);
    expect(f.player.getDodgeCooldown()).toBe(16);
    expect(f.player.is_invincible()).toBe(false);
    f.step(3); expect(f.player.getSpeed()).toBeCloseTo(590);
    f.step(10); expect(f.player.is_invincible()).toBe(true);
    f.step(3); expect(f.player.is_invincible()).toBe(false);
    expect(f.player.getState()).not.toBe('Disabled');
  });
  test('blade trio shortens heavy startup/recovery and normal recovery', () => {
    const f = fighter(['long-edge', 'swift-hand', 'break-army']);
    f.buffer.add('HeavySlash'); f.step(1);
    expect(f.player.getActionStateView().phaseFrameCount).toBe(11);
    f.step(15); expect(f.player.getActionStateView().phase).toBe('recovery');
    expect(f.player.getActionStateView().phaseFrameCount).toBe(18);
    f.step(20); f.buffer.add('Attack'); f.step(8);
    expect(f.player.getActionStateView().phase).toBe('recovery');
    expect(f.player.getActionStateView().phaseFrameCount).toBe(10);
  });
  test('calm trio widens actual parry and block movement but not permanent invulnerability', () => {
    const f = fighter(['focus', 'iron-stance', 'sheathed-edge']);
    f.held.add('Block'); f.step(9);
    expect(f.player.is_parrying()).toBe(true);
    expect(f.player.getSpeed()).toBeCloseTo(104);
    expect(f.player.is_invincible()).toBe(false);
    f.step(2); expect(f.player.is_parrying()).toBe(false);
    expect(f.player.is_blocking()).toBe(true);
  });
  test('calm trio reduces real weapon wear; unequipping returns to the standard cost', () => {
    const f = fighter(['focus', 'iron-stance', 'sheathed-edge']);
    f.weapon.consumeDurability('BLOCK');
    expect(f.weapon.getCurrentDurability()?.current).toBeCloseTo(86.4);
    f.change([]); f.weapon.consumeDurability('BLOCK');
    expect(f.weapon.getCurrentDurability()?.current).toBeCloseTo(66.4);
    f.weapon.consumeDurability('WHIFF'); expect(f.weapon.getCurrentDurability()?.current).toBeCloseTo(66.4);
  });
  test('suspension freezes boosted actions and recovery still resumes correctly', () => {
    const f = fighter(['roaming-dragon']); f.buffer.add('DashSlash'); f.step(4);
    expect(f.player.getSpeed()).toBeCloseTo(672);
    f.player.suspend(); const pos = f.player.getPosition(); f.step(120);
    expect(f.player.getPosition()).toEqual(pos);
    f.player.resume(); f.step(30); expect(f.player.getState()).toBe('Moving');
  });
});
