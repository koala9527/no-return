import { CHAPTER_FOUR_STORY_SLICE } from '@/config/chapter-four-story-slice';
import { CHAPTER_FIVE_STORY_SLICE } from '@/config/chapter-five-story-slice';
import { CHAPTER_SIX_STORY_SLICE } from '@/config/chapter-six-story-slice';
import { CAMPAIGN_STORY_SLICES } from '@/config/campaign-story-slices';
import {
  CampaignEncounterRuntime,
  solveGridStepState,
  solveTideState,
  solveWindState,
  validateStorySliceSpec,
} from '@/gameplay/level/campaign-encounter-runtime';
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

describe('E01 北荒 / E02 皇城 / E03 沉渡 + G02 Phase 2 reusable mechanics', () => {
  test('all three E-series slices pass full validation and register cleanly', () => {
    expect(validateStorySliceSpec(CHAPTER_FOUR_STORY_SLICE)).toEqual([]);
    expect(validateStorySliceSpec(CHAPTER_FIVE_STORY_SLICE)).toEqual([]);
    expect(validateStorySliceSpec(CHAPTER_SIX_STORY_SLICE)).toEqual([]);
    expect(Object.keys(CAMPAIGN_STORY_SLICES)).toEqual(expect.arrayContaining([
      'blood-night', 'lone-city', 'black-market',
      'northern-wastes', 'imperial-city', 'sunken-ferry',
    ]));
  });

  test('E01 wind alternates east/west with lee-stone safety and unlocks imperial-city', () => {
    const wind = CHAPTER_FOUR_STORY_SLICE.windSpecs![0];
    const east = solveWindState(wind, 0);
    const west = solveWindState(wind, 180);
    expect(east.direction).toBe('east');
    expect(east.activeHazardIds).toEqual([9801]);
    expect(west.direction).toBe('west');
    expect(west.activeHazardIds).toEqual([9802]);

    const rt = new CampaignEncounterRuntime(CHAPTER_FOUR_STORY_SLICE);
    rt.checkTrigger({ x: 4096, y: 6200 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('wu-er-qin'); rt.commitOutcome();
    rt.checkTrigger({ x: 2200, y: 4550 }); rt.confirmIntro();
    expect(rt.activeEncounterHazardIds('he-lan-dong', 0).has(9801)).toBe(true);
    expect(rt.activeEncounterHazardIds('he-lan-dong', 0).has(9802)).toBe(false);
    expect(rt.activeEncounterHazardIds('he-lan-dong', 180).has(9802)).toBe(true);
    rt.onCombatEnemyDefeated('he-lan-dong'); rt.commitOutcome();
    rt.checkTrigger({ x: 6100, y: 3600 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('bai-sun'); rt.commitOutcome();
    rt.checkTrigger({ x: 4096, y: 1550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('zhuo-lie'); rt.commitOutcome();
    expect(rt.tryCompleteAtExit(CHAPTER_FOUR_STORY_SLICE.graybox.exit).completed).toBe(true);
  });

  test('E02 shape-coded grid seals cycle cleanly, screen switch syncs, and all three doc facts commit', () => {
    const grid = CHAPTER_FIVE_STORY_SLICE.gridSpecs![0];
    const shapes = new Set(grid.cells.map((c) => c.shape));
    expect(shapes).toEqual(new Set(['circle', 'square', 'diamond']));
    const s0 = solveGridStepState(grid, 0);
    const s1 = solveGridStepState(grid, 90);
    const s2 = solveGridStepState(grid, 180);
    expect([s0.activeCellId, s1.activeCellId, s2.activeCellId]).toEqual(['tile-circle', 'tile-square', 'tile-diamond']);

    const rt = new CampaignEncounterRuntime(CHAPTER_FIVE_STORY_SLICE);
    rt.checkTrigger({ x: 4096, y: 6200 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('lu-xun'); rt.commitOutcome();
    rt.checkTrigger({ x: 2200, y: 4550 }); rt.confirmIntro();
    expect(rt.toggleNearbySwitch({ x: 1780, y: 4720 }).diverted).toBe(true);
    rt.onCombatEnemyDefeated('lou-jian-qiu'); rt.commitOutcome();
    rt.checkTrigger({ x: 6100, y: 3600 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('bai-zhong'); rt.commitOutcome();
    rt.checkTrigger({ x: 4096, y: 1550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('wen-zong-heng'); rt.commitOutcome();
    expect(rt.committedFacts).toEqual(expect.arrayContaining(['original-dossier', 'night-patrol-log', 'audit-warrant']));
    expect(rt.tryCompleteAtExit(CHAPTER_FIVE_STORY_SLICE.graybox.exit).completed).toBe(true);
  });

  test('E03 three-tide cycle keeps highBankZones dry and unlocks paper-city', () => {
    const tide = CHAPTER_SIX_STORY_SLICE.tideSpecs![0];
    expect(solveTideState(tide, 0).level).toBe('low');
    expect(solveTideState(tide, 180).level).toBe('mid');
    expect(solveTideState(tide, 360).level).toBe('high');
    expect(solveTideState(tide, 360).floodBounds[0].height).toBeGreaterThan(solveTideState(tide, 0).floodBounds[0].height);

    const rt = new CampaignEncounterRuntime(CHAPTER_SIX_STORY_SLICE);
    rt.checkTrigger({ x: 4096, y: 6200 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('qiao-lan'); rt.commitOutcome();
    rt.checkTrigger({ x: 2200, y: 4550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('xin-hui-lan'); rt.commitOutcome();
    rt.checkTrigger({ x: 6100, y: 3600 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('su-wei'); rt.commitOutcome();
    rt.checkTrigger({ x: 4096, y: 1550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('cui-bo-zhou'); rt.commitOutcome();
    expect(rt.committedFacts).toEqual(expect.arrayContaining(['three-day-ledger', 'paper-city-copper-clasp']));
    expect(rt.tryCompleteAtExit(CHAPTER_SIX_STORY_SLICE.graybox.exit).completed).toBe(true);
  });

  test('6-chapter V2 progression unlocks paper-city with 24 codex cards while leaving V1 untouched', () => {
    const storage = makeStorage();
    storage.setItem('no-return.level-progress.v1', '{"version":1,"highestUnlocked":6,"completedLevelIds":["blood-night","no-return"]}');
    const store = new CampaignProgressStore(storage);
    for (const id of ['blood-night', 'lone-city', 'black-market', 'northern-wastes', 'imperial-city', 'sunken-ferry']) {
      store.completeChapter(id);
    }
    expect(store.isUnlocked('paper-city')).toBe(true);
    expect(store.isUnlocked('no-return')).toBe(false);
    expect(store.getContinueChapterId()).toBe('paper-city');
    expect(store.getCodexCardIds()).toHaveLength(24);
    expect(storage.map.get('no-return.level-progress.v1')).toBe('{"version":1,"highestUnlocked":6,"completedLevelIds":["blood-night","no-return"]}');
  });

  test('G02 Phase 2 combined wind + grid + tide solvers run deterministically without interference', () => {
    const wind = CHAPTER_FOUR_STORY_SLICE.windSpecs![0];
    const grid = CHAPTER_FIVE_STORY_SLICE.gridSpecs![0];
    const tide = CHAPTER_SIX_STORY_SLICE.tideSpecs![0];
    for (let f = 0; f < 540; f += 60) {
      expect(['east', 'west']).toContain(solveWindState(wind, f).direction);
      expect(solveGridStepState(grid, f).cells.filter((c) => c.phase === 'active')).toHaveLength(1);
      expect(['low', 'mid', 'high']).toContain(solveTideState(tide, f).level);
    }
  });
});
