import { CHAPTER_ONE_STORY_SLICE } from '@/config/chapter-one-story-slice';
import { WEAPON_REGISTRY } from '@/config/weapon-config';
import { EventBus } from '@/core/event-bus';
import { FrameClock } from '@/core/frame-clock';
import { CombatSystem } from '@/gameplay/combat/combat-system';
import type { CombatantView, CombatEvents } from '@/gameplay/combat/types';
import { HazardField } from '@/gameplay/environment/hazard-field';
import {
  CampaignEncounterRuntime,
  validateStorySliceSpec,
} from '@/gameplay/level/campaign-encounter-runtime';
import { WeaponManager } from '@/gameplay/weapon/weapon-manager';

function makeActor(id: number, enemy: boolean, aliveRef: { alive: boolean }, pos = { x: 0, y: 0 }): CombatantView {
  return {
    id,
    getPosition: () => pos,
    getFacing: () => ({ x: 0, y: -1 }),
    is_invincible: () => false,
    is_parrying: () => false,
    is_blocking: () => false,
    isAlive: () => aliveRef.alive,
    isEnemy: () => enemy,
  };
}

describe('Chapter 1 four-Boss 2D vertical slice runtime (B01–B05)', () => {
  test('CHAPTER_ONE_STORY_SLICE passes full graybox, gate, combat, and hazard validation', () => {
    expect(validateStorySliceSpec(CHAPTER_ONE_STORY_SLICE)).toEqual([]);
    expect(CHAPTER_ONE_STORY_SLICE.graybox.chapter.encounters.map((e) => e.id)).toEqual([
      'luo-hui',
      'duan-su',
      'a-que',
      'shen-ji-ming',
    ]);
  });

  test('B01: Luo Hui separates combat defeat from drainage gate unlock and checkpoint commit', () => {
    const rt = new CampaignEncounterRuntime(CHAPTER_ONE_STORY_SLICE);
    expect(rt.isGateOpen('drainage-gate')).toBe(false);
    expect(rt.isGateOpen('temple-side-gate')).toBe(false);
    expect(rt.activeCollisionBlocks().some((b) => b.x === 5450 && b.y === 6020)).toBe(true);

    // Triggering before combat
    const enc = rt.checkTrigger({ x: 4096, y: 6350 });
    expect(enc?.id).toBe('luo-hui');
    expect(rt.phase).toBe('intro');
    expect(rt.observedDialogues).toContain('luo-hui-arrival');

    // Intro freezes elapsed clock
    rt.stepFrame(false);
    expect(rt.elapsedFrames).toBe(0);

    // Confirm intro -> combat
    expect(rt.confirmIntro()).toBe(true);
    expect(rt.phase).toBe('combat');
    rt.stepFrame(false);
    expect(rt.elapsedFrames).toBe(1);

    // Death before defeat retries without opening drainage
    rt.recordPlayerDeath();
    expect(rt.deaths).toBe(1);
    expect(rt.phase).toBe('idle');
    expect(rt.isGateOpen('drainage-gate')).toBe(false);
    expect(rt.grantedRewardIds).toEqual([]);

    // Retry & defeat Luo Hui
    expect(rt.checkTrigger({ x: 4096, y: 6350 })?.id).toBe('luo-hui');
    rt.confirmIntro();
    expect(rt.onCombatEnemyDefeated('luo-hui')).toBe(true);
    expect(rt.phase).toBe('outcome');
    // Gate, facts, reward, and checkpoint MUST NOT change yet before commitOutcome()
    expect(rt.isGateOpen('drainage-gate')).toBe(false);
    expect(rt.committedFacts).not.toContain('drainage-open');
    expect(rt.grantedRewardIds).toEqual([]);
    expect(rt.activeCheckpoint.id).toBe('player-start');

    // Commit outcome opens gate atomically
    const res = rt.commitOutcome();
    expect(res).toMatchObject({
      committed: true,
      encounterId: 'luo-hui',
      rewardId: 'luo-hui-fixed-reward',
      checkpointId: 'gate-respite',
    });
    expect(rt.isGateOpen('drainage-gate')).toBe(true);
    expect(rt.committedFacts).toContain('drainage-open');
    expect(rt.committedFacts).toContain('seal-fragment-collected');
    expect(rt.activeCollisionBlocks().some((b) => b.x === 5450 && b.y === 6020)).toBe(false);

    // Re-entering resolved trigger does nothing
    expect(rt.checkTrigger({ x: 4096, y: 6350 })).toBeNull();
    expect(rt.grantedRewardIds).toEqual(['luo-hui-fixed-reward']);
  });

  test('B02: CombatSystem integration enforces single resolution, mutual-kill victory priority, idempotent commit, pause freeze, and weapon wear', () => {
    const rt = new CampaignEncounterRuntime(CHAPTER_ONE_STORY_SLICE);
    rt.checkTrigger({ x: 4096, y: 6350 });
    rt.confirmIntro();

    const clock = new FrameClock();
    const bus = new EventBus<CombatEvents>();
    const playerWeapon = new WeaponManager({ registry: WEAPON_REGISTRY });
    playerWeapon.equipStartingWeapon('long_saber');
    const wearBefore = playerWeapon.getCurrentDurability()!.current;

    const playerAlive = { alive: true };
    const enemyAlive = { alive: true };
    const player = makeActor(1, false, playerAlive, { x: 4096, y: 6250 });
    const enemy = makeActor(2, true, enemyAlive, { x: 4096, y: 6200 });

    const seenEvents: string[] = [];
    bus.on('ENEMY_KILLED', () => {
      enemyAlive.alive = false;
      seenEvents.push('ENEMY_KILLED');
      rt.onCombatEnemyDefeated('luo-hui');
    });
    bus.on('PLAYER_DIED', () => {
      playerAlive.alive = false;
      seenEvents.push('PLAYER_DIED');
    });

    const combat = new CombatSystem({
      clock,
      events: bus,
      getCombatant: (id) => (id === 1 ? player : id === 2 ? enemy : undefined),
      getWeapon: (id) => (id === 1 ? playerWeapon : undefined),
      getLivingEnemyCount: () => (enemyAlive.alive ? 1 : 0),
    });

    // Duplicate kill candidates + same-frame mutual kill -> victory precedence wins once
    combat.enqueueHit(1, 2, 'MELEE');
    combat.enqueueHit(1, 2, 'MELEE');
    combat.enqueueHit(2, 1, 'MELEE');
    combat.resolveFrame();

    expect(seenEvents).toEqual(['ENEMY_KILLED']);
    expect(rt.phase).toBe('outcome');
    expect(playerAlive.alive).toBe(true);
    expect(playerWeapon.getCurrentDurability()!.current).toBeLessThan(wearBefore);

    // Duplicate defeat callback ignored
    expect(rt.onCombatEnemyDefeated('luo-hui')).toBe(false);

    // Double commitOutcome is strictly idempotent
    expect(rt.commitOutcome().committed).toBe(true);
    expect(rt.commitOutcome().committed).toBe(false);
    expect(rt.grantedRewardIds).toEqual(['luo-hui-fixed-reward']);

    // Pausing freezes elapsed clock and hazards
    const hazards = new HazardField(rt.getCombatSpec('a-que')!.hazardSpecs);
    const snapBefore = hazards.snapshot();
    const framesBefore = rt.elapsedFrames;
    rt.stepFrame(true);
    expect(rt.elapsedFrames).toBe(framesBefore);
    expect(hazards.snapshot()).toEqual(snapBefore);
  });

  test('B03–B05: full sequential progression through Duan Su, A Que (3-swing hazards + side gate), and Shen Ji Ming (2-beat duel + exit)', () => {
    const rt = new CampaignEncounterRuntime(CHAPTER_ONE_STORY_SLICE);

    // Early entry to later encounters is blocked by prerequisites
    expect(rt.checkTrigger({ x: 2200, y: 4000 })).toBeNull();
    expect(rt.checkTrigger({ x: 6100, y: 3500 })).toBeNull();
    expect(rt.checkTrigger({ x: 4096, y: 1500 })).toBeNull();

    // Early exit fails cleanly with missing facts
    const earlyExit = rt.tryCompleteAtExit(CHAPTER_ONE_STORY_SLICE.graybox.exit);
    expect(earlyExit.completed).toBe(false);
    expect(earlyExit.missingFacts.length).toBeGreaterThan(0);

    // 1. Luo Hui
    rt.checkTrigger({ x: 4096, y: 6350 });
    rt.confirmIntro();
    rt.onCombatEnemyDefeated('luo-hui');
    rt.commitOutcome();

    // 2. B03: Duan Su persists across subsequent death/retry
    expect(rt.checkTrigger({ x: 2200, y: 4000 })?.id).toBe('duan-su');
    rt.confirmIntro();
    rt.onCombatEnemyDefeated('duan-su');
    rt.commitOutcome();
    expect(rt.committedFacts).toContain('half-report-collected');
    expect(rt.committedFacts).toContain('duan-su-signed');
    expect(rt.activeCheckpoint.id).toBe('archive-respite');

    // Simulate death while exploring toward Bell Tower, then restore from snapshot
    rt.recordPlayerDeath();
    const resumed = new CampaignEncounterRuntime(CHAPTER_ONE_STORY_SLICE, rt.retrySnapshot());
    expect(resumed.committedFacts).toContain('half-report-collected');
    expect(resumed.committedFacts).toContain('duan-su-signed');
    expect(resumed.resolvedEncounterIds).toEqual(['luo-hui', 'duan-su']);
    expect(resumed.deaths).toBe(1);
    expect(resumed.checkTrigger({ x: 2200, y: 4000 })).toBeNull();

    // 3. B04: A Que has 3 staggered bell-hammer hazards and safe side lane; unlocks temple side gate
    const aQueSpec = resumed.getCombatSpec('a-que')!;
    expect(aQueSpec.hazardSpecs).toHaveLength(3);
    const bellHazards = new HazardField(aQueSpec.hazardSpecs);
    const phasesSeen = new Set<string>();
    for (let f = 0; f < 300; f += 1) {
      const snap = bellHazards.snapshot();
      snap.forEach((h) => phasesSeen.add(h.phase));
      // Safe side lane x=5550 must never be hit by bell-hammer hazards
      expect(bellHazards.hits([{ id: 1, position: { x: 5550, y: 3600 }, radius: 22, alive: true }])).toEqual([]);
      bellHazards.step();
    }
    expect(phasesSeen).toEqual(new Set(['dormant', 'warning', 'active']));

    expect(resumed.isGateOpen('temple-side-gate')).toBe(false);
    expect(resumed.checkTrigger({ x: 6100, y: 3500 })?.id).toBe('a-que');
    resumed.confirmIntro();
    resumed.onCombatEnemyDefeated('a-que');
    resumed.commitOutcome();
    expect(resumed.isGateOpen('temple-side-gate')).toBe(true);
    expect(resumed.committedFacts).toContain('third-bell-rung');
    expect(resumed.committedFacts).toContain('temple-side-key');

    // 4. B05: Shen Ji Ming has 2-beat alternating cadence and retries preserve prior facts
    const shenSpec = resumed.getCombatSpec('shen-ji-ming')!;
    expect(shenSpec.enemyConfig.attacks).toHaveLength(2);
    expect(shenSpec.enemyConfig.attacks[0].recoveryFrames).not.toBe(shenSpec.enemyConfig.attacks[1].recoveryFrames);
    expect(shenSpec.enemyConfig.chainAttacks).toBe(true);

    expect(resumed.checkTrigger({ x: 4096, y: 1500 })?.id).toBe('shen-ji-ming');
    resumed.confirmIntro();
    resumed.recordPlayerDeath();
    const retryFinal = new CampaignEncounterRuntime(CHAPTER_ONE_STORY_SLICE, resumed.retrySnapshot());
    expect(retryFinal.activeCheckpoint.id).toBe('bell-respite');
    expect(retryFinal.isGateOpen('temple-side-gate')).toBe(true);
    expect(retryFinal.committedFacts).toContain('half-report-collected');

    expect(retryFinal.checkTrigger({ x: 4096, y: 1500 })?.id).toBe('shen-ji-ming');
    retryFinal.confirmIntro();
    retryFinal.onCombatEnemyDefeated('shen-ji-ming');
    retryFinal.commitOutcome();
    expect(retryFinal.committedFacts).toContain('mountain-order-collected');
    expect(retryFinal.committedFacts).toContain('lone-city-lead');
    expect(retryFinal.grantedRewardIds).toEqual([
      'luo-hui-fixed-reward',
      'duan-su-fixed-reward',
      'a-que-fixed-reward',
      'shen-ji-ming-fixed-reward',
    ]);

    const exitRes = retryFinal.tryCompleteAtExit(CHAPTER_ONE_STORY_SLICE.graybox.exit);
    expect(exitRes).toEqual({ completed: true, missingFacts: [] });
    expect(retryFinal.chapterComplete).toBe(true);
  });
});
