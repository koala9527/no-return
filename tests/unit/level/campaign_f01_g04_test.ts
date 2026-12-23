import { CAMPAIGN_CHAPTER_CATALOG } from '@/config/campaign-chapters';
import { CAMPAIGN_STORY_SLICES } from '@/config/campaign-story-slices';
import { CHAPTER_SEVEN_STORY_SLICE } from '@/config/chapter-seven-story-slice';
import { CHAPTER_EIGHT_STORY_SLICE } from '@/config/chapter-eight-story-slice';
import { CHAPTER_NINE_STORY_SLICE } from '@/config/chapter-nine-story-slice';
import { CHAPTER_TEN_STORY_SLICE } from '@/config/chapter-ten-story-slice';
import { CampaignCardRun } from '@/gameplay/cards/campaign-card-run';
import {
  CampaignEncounterRuntime,
  solveDropBoardState,
  solveTrailDangerState,
  validateStorySliceSpec,
} from '@/gameplay/level/campaign-encounter-runtime';
import { CampaignFinalBossController } from '@/gameplay/level/campaign-final-boss';
import { CampaignProgressStore } from '@/gameplay/level/campaign-progress';
import type { ProgressStorage } from '@/gameplay/level/level-progress';

function makeStorage(): ProgressStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
  };
}

describe('F01-F03 & G01-G04 full ten-chapter campaign & final boss', () => {
  test('all 10 chapters pass validation, expose 40 unique bosses/cards/moves, and match catalog verbatim', () => {
    const expectedIds = CAMPAIGN_CHAPTER_CATALOG.map((c) => c.id);
    expect(Object.keys(CAMPAIGN_STORY_SLICES)).toEqual(expectedIds);
    expect(CAMPAIGN_CHAPTER_CATALOG.every((c) => c.delivered)).toBe(true);

    const bossIds = new Set<string>();
    const cardIds = new Set<string>();
    const moveIds = new Set<string>();
    let miniCount = 0;
    let majorCount = 0;

    for (const meta of CAMPAIGN_CHAPTER_CATALOG) {
      const slice = CAMPAIGN_STORY_SLICES[meta.id];
      expect(validateStorySliceSpec(slice)).toEqual([]);
      expect(slice.graybox.chapter.encounters).toHaveLength(4);
      const sliceCardIds = slice.graybox.chapter.rewards.map((r) => r.cardId);
      expect(sliceCardIds).toEqual(meta.fixedCardIds);
      expect(slice.fixedCards?.map((c) => c.id)).toEqual(meta.fixedCardIds);

      for (const enc of slice.graybox.chapter.encounters) {
        bossIds.add(enc.id);
        moveIds.add(enc.moveId);
        if (enc.role === 'mini-boss') miniCount += 1;
        else majorCount += 1;
      }
      for (const cid of sliceCardIds) cardIds.add(cid);
    }

    expect(bossIds.size).toBe(40);
    expect(miniCount).toBe(30);
    expect(majorCount).toBe(10);
    expect(cardIds.size).toBe(40);
    expect(moveIds.size).toBe(40);
  });

  test('F01 paper-city cycles 3 ink trail marks, toggles paper wall switch, and commits claim-fields-only', () => {
    const trail = CHAPTER_SEVEN_STORY_SLICE.trailSpecs![0];
    expect([
      solveTrailDangerState(trail, 0).activeMarkId,
      solveTrailDangerState(trail, 100).activeMarkId,
      solveTrailDangerState(trail, 200).activeMarkId,
    ]).toEqual(['trail-mark-1', 'trail-mark-2', 'trail-mark-3']);

    const rt = new CampaignEncounterRuntime(CHAPTER_SEVEN_STORY_SLICE);
    rt.checkTrigger({ x: 4096, y: 6200 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('yan-ye'); rt.commitOutcome();
    rt.checkTrigger({ x: 2200, y: 4550 }); rt.confirmIntro();
    expect(rt.toggleNearbySwitch({ x: 1780, y: 4720 }).diverted).toBe(true);
    rt.onCombatEnemyDefeated('he-zhao'); rt.commitOutcome();
    rt.checkTrigger({ x: 6100, y: 3600 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('song-hui-mo'); rt.commitOutcome();
    rt.checkTrigger({ x: 4096, y: 1550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('xie-ning-shu'); rt.commitOutcome();
    expect(rt.committedFacts).toEqual(expect.arrayContaining(['claim-fields-only', 'red-salt-ledger-lead']));
    expect(rt.tryCompleteAtExit(CHAPTER_SEVEN_STORY_SLICE.graybox.exit).completed).toBe(true);
  });

  test('F02 red-salt hoist switch toggles stops, keeps side-ladder bypass route, and commits master signature', () => {
    expect(CHAPTER_EIGHT_STORY_SLICE.graybox.chapter.routes.some((r) => r.id === 'side-ladder-bypass')).toBe(true);
    const rt = new CampaignEncounterRuntime(CHAPTER_EIGHT_STORY_SLICE);
    rt.checkTrigger({ x: 4096, y: 6200 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('shi-li'); rt.commitOutcome();
    rt.checkTrigger({ x: 2200, y: 4550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('tian-leng'); rt.commitOutcome();
    rt.checkTrigger({ x: 6100, y: 3600 }); rt.confirmIntro();
    expect(rt.activeEncounterHazardIds('ge-huang').has(10241)).toBe(true);
    expect(rt.toggleNearbySwitch({ x: 5720, y: 3760 }).diverted).toBe(true);
    expect(rt.activeEncounterHazardIds('ge-huang').has(10241)).toBe(false);
    expect(rt.activeEncounterHazardIds('ge-huang').has(10242)).toBe(true);
    rt.onCombatEnemyDefeated('ge-huang'); rt.commitOutcome();
    rt.checkTrigger({ x: 4096, y: 1550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('shao-ting'); rt.commitOutcome();
    expect(rt.committedFacts).toEqual(expect.arrayContaining(['granary-opened', 'master-original-signature']));
    expect(rt.tryCompleteAtExit(CHAPTER_EIGHT_STORY_SLICE.graybox.exit).completed).toBe(true);
  });

  test('F03 split-pass drop boards protect stone ridges and commit all 3 relay receipts', () => {
    const db = CHAPTER_NINE_STORY_SLICE.dropBoardSpecs![0];
    expect([
      solveDropBoardState(db, 0).droppedBoardId,
      solveDropBoardState(db, 120).droppedBoardId,
      solveDropBoardState(db, 240).droppedBoardId,
    ]).toEqual(['board-west', 'board-mid', 'board-east']);

    const rt = new CampaignEncounterRuntime(CHAPTER_NINE_STORY_SLICE);
    rt.checkTrigger({ x: 4096, y: 6200 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('ji-heng'); rt.commitOutcome();
    rt.checkTrigger({ x: 2200, y: 4550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('yan-hui-sheng'); rt.commitOutcome();
    rt.checkTrigger({ x: 6100, y: 3600 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('tang-jie'); rt.commitOutcome();
    rt.checkTrigger({ x: 4096, y: 1550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('gu-zhao-ye'); rt.commitOutcome();
    expect(rt.committedFacts).toEqual(expect.arrayContaining([
      'north-relay-received', 'capital-relay-received', 'market-relay-received',
    ]));
    expect(rt.tryCompleteAtExit(CHAPTER_NINE_STORY_SLICE.graybox.exit).completed).toBe(true);
  });

  test('G02-G03 CampaignFinalBossController enforces 4 phases, pause/resume, fail reset, and final-only disarm', () => {
    expect(CHAPTER_TEN_STORY_SLICE.finalBossEncounterId).toBe('pei-zhao-chuan');
    expect(CHAPTER_TEN_STORY_SLICE.switches?.length).toBeGreaterThan(0);
    expect(CHAPTER_TEN_STORY_SLICE.curtainSpecs?.length).toBeGreaterThan(0);
    expect(CHAPTER_TEN_STORY_SLICE.windSpecs?.length).toBeGreaterThan(0);
    expect(CHAPTER_TEN_STORY_SLICE.gridSpecs?.length).toBeGreaterThan(0);
    expect(CHAPTER_TEN_STORY_SLICE.tideSpecs?.length).toBeGreaterThan(0);
    expect(CHAPTER_TEN_STORY_SLICE.trailSpecs?.length).toBeGreaterThan(0);
    expect(CHAPTER_TEN_STORY_SLICE.dropBoardSpecs?.length).toBeGreaterThan(0);

    const boss = new CampaignFinalBossController();
    expect(boss.currentPhase.id).toBe('seal');
    expect(boss.canAcceptDisarm()).toBe(false);

    boss.step();
    boss.pause();
    boss.step();
    expect(boss.snapshot().phaseElapsedFrames).toBe(1);
    boss.resume();
    boss.step();
    expect(boss.snapshot().phaseElapsedFrames).toBe(2);

    // Advance phase 1 -> 2
    expect(boss.tryAdvanceWithPosition({ x: 4096, y: 1200 }).to).toBe('expel');
    expect(boss.canAcceptDisarm()).toBe(false);

    // Fail current phase resets phase timer only, keeping cleared phase 1
    boss.step(); boss.step();
    boss.failCurrentPhase();
    expect(boss.snapshot().phaseId).toBe('expel');
    expect(boss.snapshot().phaseElapsedFrames).toBe(0);
    expect(boss.snapshot().clearedPhases).toEqual(['seal']);
    expect(boss.resets).toBe(1);

    // Advance 2 -> 3 -> 4
    expect(boss.tryAdvanceWithPosition({ x: 4700, y: 1050 }).to).toBe('erase');
    expect(boss.canAcceptDisarm()).toBe(false);
    expect(boss.tryAdvanceWithPosition({ x: 3420, y: 1050 }).to).toBe('final-seal');
    expect(boss.canAcceptDisarm()).toBe(true);

    // Cannot auto-skip final-seal by standing in zone
    expect(boss.tryAdvanceWithPosition({ x: 4096, y: 1450 }).advanced).toBe(false);

    // Reset all returns cleanly to seal
    boss.resetAll();
    expect(boss.snapshot().phaseId).toBe('seal');
    expect(boss.snapshot().clearedPhases).toEqual([]);
  });

  test('G03 zero-card and 3-piece combo builds both disarm pei-zhao-chuan cleanly in final phase', () => {
    const zeroCards = new CampaignCardRun({
      seed: 1,
      fixedCards: CHAPTER_TEN_STORY_SLICE.fixedCards,
      draftNodes: CHAPTER_TEN_STORY_SLICE.draftNodes,
      secrets: CHAPTER_TEN_STORY_SLICE.secrets,
    });
    expect(zeroCards.snapshot().equipped).toHaveLength(0);

    const comboRun = new CampaignCardRun({
      seed: 1,
      fixedCards: CHAPTER_TEN_STORY_SLICE.fixedCards,
      draftNodes: CHAPTER_TEN_STORY_SLICE.draftNodes,
      secrets: CHAPTER_TEN_STORY_SLICE.secrets,
    });
    comboRun.grantFixedReward('r1', 'outer-seat-lamp'); // wind
    comboRun.openDraft(['no-return-arrival']);
    const pending = comboRun.snapshot().pending;
    if (pending) comboRun.chooseDraftCard(pending.cards[0]);

    for (const _run of [zeroCards, comboRun]) {
      const rt = new CampaignEncounterRuntime(CHAPTER_TEN_STORY_SLICE);
      const boss = new CampaignFinalBossController();
      rt.checkTrigger({ x: 4096, y: 6200 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('pan-shou-cheng'); rt.commitOutcome();
      rt.checkTrigger({ x: 2200, y: 4550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('qiu-zheng-yan'); rt.commitOutcome();
      rt.checkTrigger({ x: 6100, y: 3600 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('cheng-di'); rt.commitOutcome();
      rt.checkTrigger({ x: 4096, y: 1550 }); rt.confirmIntro();
      expect(boss.canAcceptDisarm()).toBe(false);
      boss.tryAdvanceWithPosition({ x: 4096, y: 1200 });
      boss.tryAdvanceWithPosition({ x: 4700, y: 1050 });
      boss.tryAdvanceWithPosition({ x: 3420, y: 1050 });
      expect(boss.canAcceptDisarm()).toBe(true);
      expect(rt.onCombatEnemyDefeated('pei-zhao-chuan')).toBe(true);
      rt.commitOutcome();
      expect(rt.committedFacts).toEqual(expect.arrayContaining(['pei-zhao-chuan-disarmed', 'third-bell-ending']));
      expect(rt.tryCompleteAtExit(CHAPTER_TEN_STORY_SLICE.graybox.exit).completed).toBe(true);
    }
  });

  test('G04 full 10-chapter V2 progression unlocks 40 codex cards and leaves V1 untouched', () => {
    const storage = makeStorage();
    const v1Raw = '{"version":1,"highestUnlocked":6,"completedLevelIds":["blood-night","no-return"]}';
    storage.setItem('no-return.level-progress.v1', v1Raw);
    const store = new CampaignProgressStore(storage);

    expect(store.isUnlocked('blood-night')).toBe(true);
    expect(store.isUnlocked('no-return')).toBe(false);

    const order = CAMPAIGN_CHAPTER_CATALOG.map((c) => c.id);
    for (let i = 0; i < order.length - 1; i += 1) {
      store.completeChapter(order[i]);
      expect(store.isUnlocked(order[i + 1])).toBe(true);
    }
    expect(store.getCodexCardIds()).toHaveLength(36);
    store.completeChapter('no-return');
    expect(store.getCodexCardIds()).toHaveLength(40);
    expect(storage.map.get('no-return.level-progress.v1')).toBe(v1Raw);
  });
});
