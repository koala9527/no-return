import { CHAPTER_TWO_STORY_SLICE } from '@/config/chapter-two-story-slice';
import { CHAPTER_THREE_STORY_SLICE } from '@/config/chapter-three-story-slice';
import { CAMPAIGN_STORY_SLICES } from '@/config/campaign-story-slices';
import {
  CampaignEncounterRuntime,
  solveCurtainHemState,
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

describe('D01 孤城 & D02 黑市 2D vertical slices + G02 mechanism reuse', () => {
  test('CHAPTER_TWO_STORY_SLICE and CHAPTER_THREE_STORY_SLICE pass full validation', () => {
    expect(validateStorySliceSpec(CHAPTER_TWO_STORY_SLICE)).toEqual([]);
    expect(validateStorySliceSpec(CHAPTER_THREE_STORY_SLICE)).toEqual([]);
    expect(Object.keys(CAMPAIGN_STORY_SLICES)).toEqual(expect.arrayContaining(['blood-night', 'lone-city', 'black-market']));
  });

  test('D01 switch-empty-track toggles active hazard IDs and collision barriers in lockstep', () => {
    const rt = new CampaignEncounterRuntime(CHAPTER_TWO_STORY_SLICE);
    rt.checkTrigger({ x: 4096, y: 6200 });
    rt.confirmIntro();
    rt.onCombatEnemyDefeated('xu-zhen');
    rt.commitOutcome();

    expect(rt.checkTrigger({ x: 2200, y: 4550 })?.id).toBe('liu-shuan');
    rt.confirmIntro();

    // Default: main track hazard 9401 active, empty track 9402 disabled, primary barrier active
    const beforeIds = rt.activeEncounterHazardIds('liu-shuan');
    expect(beforeIds.has(9401)).toBe(true);
    expect(beforeIds.has(9402)).toBe(false);
    expect(rt.activeCollisionBlocks().some((b) => b.x === 2450 && b.y === 4200)).toBe(true);
    expect(rt.activeCollisionBlocks().some((b) => b.x === 1880 && b.y === 4200)).toBe(false);

    // Out of range switch does not toggle
    expect(rt.toggleNearbySwitch({ x: 2900, y: 4720 }).toggled).toBe(false);

    // In range toggles switch -> hazard swaps to 9402 and barrier swaps to 1880
    const res = rt.toggleNearbySwitch({ x: 1760, y: 4720 });
    expect(res).toMatchObject({ toggled: true, switchId: 'switch-empty-track', diverted: true });
    const afterIds = rt.activeEncounterHazardIds('liu-shuan');
    expect(afterIds.has(9401)).toBe(false);
    expect(afterIds.has(9402)).toBe(true);
    expect(rt.activeCollisionBlocks().some((b) => b.x === 2450 && b.y === 4200)).toBe(false);
    expect(rt.activeCollisionBlocks().some((b) => b.x === 1880 && b.y === 4200)).toBe(true);

    // Commit liu-shuan opens old-furnace-gate
    expect(rt.isGateOpen('old-furnace-gate')).toBe(false);
    rt.onCombatEnemyDefeated('liu-shuan');
    rt.commitOutcome();
    expect(rt.isGateOpen('old-furnace-gate')).toBe(true);

    // Complete wei-bai-lian & han-lu -> reaches black-market exit
    rt.checkTrigger({ x: 6100, y: 3600 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('wei-bai-lian'); rt.commitOutcome();
    rt.checkTrigger({ x: 4096, y: 1550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('han-lu'); rt.commitOutcome();
    expect(rt.tryCompleteAtExit(CHAPTER_TWO_STORY_SLICE.graybox.exit).completed).toBe(true);
  });

  test('D02 curtain-hem mechanic deterministically marks one true curtain and unlocks escort lane', () => {
    const spec = CHAPTER_THREE_STORY_SLICE.curtainSpecs![0];
    const s0 = solveCurtainHemState(spec, 0);
    const s1 = solveCurtainHemState(spec, 120);
    const s2 = solveCurtainHemState(spec, 240);
    expect(s0.trueCurtainId).toBe('curtain-east');
    expect(s1.trueCurtainId).toBe('curtain-west');
    expect(s2.trueCurtainId).toBe('curtain-mid');
    expect(s0.curtains.filter((c) => c.isTrueHem)).toHaveLength(1);

    const rt = new CampaignEncounterRuntime(CHAPTER_THREE_STORY_SLICE);
    rt.checkTrigger({ x: 4096, y: 6200 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('huang-cheng'); rt.commitOutcome();
    expect(rt.isGateOpen('escort-lane-gate')).toBe(false);
    rt.checkTrigger({ x: 2200, y: 4550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('yin-shuang-yu'); rt.commitOutcome();
    expect(rt.isGateOpen('escort-lane-gate')).toBe(true);
    rt.checkTrigger({ x: 6100, y: 3600 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('meng-huo'); rt.commitOutcome();
    rt.checkTrigger({ x: 4096, y: 1550 }); rt.confirmIntro(); rt.onCombatEnemyDefeated('ruan-qing-yi'); rt.commitOutcome();
    expect(rt.tryCompleteAtExit(CHAPTER_THREE_STORY_SLICE.graybox.exit).completed).toBe(true);
  });

  test('continuous V2 progression across Ch1 -> Ch2 -> Ch3 unlocks northern-wastes with 12 codex cards and leaves V1 untouched', () => {
    const storage = makeStorage();
    storage.setItem('no-return.level-progress.v1', '{"version":1,"highestUnlocked":2,"completedLevelIds":["blood-night"]}');
    const store = new CampaignProgressStore(storage);

    store.completeChapter('blood-night');
    store.completeChapter('lone-city');
    store.completeChapter('black-market');

    expect(store.isUnlocked('northern-wastes')).toBe(true);
    expect(store.isUnlocked('imperial-city')).toBe(false);
    expect(store.getContinueChapterId()).toBe('northern-wastes');
    expect(store.getCodexCardIds()).toHaveLength(12);
    expect(storage.map.get('no-return.level-progress.v1')).toBe('{"version":1,"highestUnlocked":2,"completedLevelIds":["blood-night"]}');
  });
});
