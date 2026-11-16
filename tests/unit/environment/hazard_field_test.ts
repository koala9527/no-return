import { HazardField, type HazardSpec } from '@/gameplay/environment/hazard-field';
import { CombatSystem } from '@/gameplay/combat/combat-system';
import { EventBus } from '@/core/event-bus';
import { FrameClock } from '@/core/frame-clock';
import type { CombatantView, CombatEvents } from '@/gameplay/combat/types';

const spike: HazardSpec = {
  id: 101, label: '竹刺', bounds: { x: 40, y: 40, width: 80, height: 40 },
  dormantFrames: 3, warningFrames: 2, activeFrames: 2,
};

describe('HazardField', () => {
  test('cycles dormant → warning → active with exact half-open boundaries', () => {
    const field = new HazardField([spike]);
    const phases = [field.snapshot()[0].phase];
    for (let i = 0; i < 7; i++) { field.step(); phases.push(field.snapshot()[0].phase); }
    expect(phases).toEqual(['dormant', 'dormant', 'dormant', 'warning', 'warning', 'active', 'active', 'dormant']);
  });

  test('only active overlapping live actors are hit, touching an edge is not overlap', () => {
    const field = new HazardField([spike]);
    const actors = [
      { id: 1, position: { x: 80, y: 60 }, radius: 10, alive: true },
      { id: 2, position: { x: 30, y: 60 }, radius: 10, alive: true },
      { id: 3, position: { x: 80, y: 60 }, radius: 10, alive: false },
    ];
    expect(field.hits(actors)).toEqual([]);
    for (let i = 0; i < 5; i++) field.step();
    expect(field.hits(actors)).toEqual([{ hazardId: 101, targetId: 1 }]);
    expect(field.hits([{ ...actors[1], position: { x: 30.1, y: 60 } }])).toHaveLength(1);
  });

  test('a fresh retry starts safely and zero/negative cycle durations are rejected', () => {
    const field = new HazardField([spike]);
    for (let i = 0; i < 5; i++) field.step();
    expect(new HazardField([spike]).snapshot()[0].phase).toBe('dormant');
    expect(() => new HazardField([{ ...spike, warningFrames: 0 }])).toThrow();
    expect(() => new HazardField([spike, spike])).toThrow();
  });

  test('combat remains the death authority and dodge invincibility beats a hazard', () => {
    const field = new HazardField([spike]);
    const events = new EventBus<CombatEvents>();
    const deaths = jest.fn();
    events.on('PLAYER_DIED', deaths);
    let invincible = true;
    const player: CombatantView = {
      id: 1, getPosition: () => ({ x: 80, y: 60 }), getFacing: () => ({ x: 0, y: 1 }),
      is_invincible: () => invincible, is_parrying: () => true, is_blocking: () => true,
      isAlive: () => true, isEnemy: () => false,
    };
    const combat = new CombatSystem({ clock: new FrameClock(), events,
      getCombatant: (id) => id === 1 ? player : field.getCombatant(id),
      getWeapon: () => undefined, getLivingEnemyCount: () => 2 });
    combat.enqueueHit(101, 1, 'HAZARD'); combat.resolveFrame();
    expect(deaths).not.toHaveBeenCalled();
    invincible = false;
    combat.enqueueHit(101, 1, 'HAZARD'); combat.resolveFrame();
    expect(deaths).toHaveBeenCalledWith(expect.objectContaining({ cause: 'HAZARD' }));
  });
});
