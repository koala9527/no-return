import type { CampaignChapter } from '@/gameplay/level/campaign-contract';

/**
 * 罗回山门竖切的数据契约夹具，尚未替换旧版 24 场首章或接入 BattleScene。
 * 使用新地图暂定的 8192×8192 世界坐标；路线和碰撞仅用于契约测试，
 * 不是生成地图逐点验收后的正式墙体，故使用独立 fixture 地图 ID。
 */
export const CHAPTER_ONE_CAMPAIGN: CampaignChapter = {
  id: 'blood-night',
  map: {
    id: 'blood-night-contract-fixture', worldBounds: { x: 0, y: 0, width: 8192, height: 8192 },
    actorRadius: 22,
    collisions: [{ x: 800, y: 800, width: 512, height: 512 }],
    hazards: [],
  },
  entryLocationId: 'south-entry', exitLocationId: 'drainage-exit', initialFacts: ['night-assault'],
  locations: [
    { id: 'south-entry', bounds: { x: 3584, y: 7040, width: 1024, height: 640 } },
    { id: 'south-gate', bounds: { x: 3072, y: 5888, width: 2048, height: 1024 } },
    { id: 'respite', bounds: { x: 4608, y: 4864, width: 1536, height: 768 } },
    { id: 'drainage-exit', bounds: { x: 4608, y: 3840, width: 1536, height: 512 } },
  ],
  routes: [
    { id: 'approach-gate', from: 'south-entry', to: 'south-gate', points: [{ x: 4096, y: 7360 }, { x: 4096, y: 6400 }] },
    { id: 'gate-to-respite', from: 'south-gate', to: 'respite', points: [{ x: 4096, y: 6400 }, { x: 5376, y: 6400 }, { x: 5376, y: 5248 }] },
    { id: 'respite-to-drainage', from: 'respite', to: 'drainage-exit', points: [{ x: 5376, y: 5248 }, { x: 5376, y: 4096 }] },
  ],
  checkpoints: [{ id: 'south-gate-respite', locationId: 'respite', position: { x: 5376, y: 5248 } }],
  dialogues: [{ id: 'luo-hui-arrival', lines: ['沈师兄说再等一夜。', '门外的伤员等不得了。'] }],
  moves: [{ id: 'gate-leaf-intercept', startupFrames: 40, activeFrames: 4, recoveryFrames: 60 }],
  rewards: [{ id: 'luo-hui-fixed-reward', cardId: 'hold-the-gate', title: '抵门' }],
  outcomes: [{ id: 'luo-hui-opens-drainage', facts: ['drainage-open', 'a-he-safe', 'seal-fragment-collected'], text: '罗回开闩，带阿禾从排水沟抬伤员；守刀人收好缺角封条。' }],
  encounters: [{
    id: 'luo-hui', chapterId: 'blood-night', role: 'mini-boss', locationId: 'south-gate',
    spawn: { x: 4096, y: 6400 }, trigger: { x: 3584, y: 6016, width: 1024, height: 768 },
    approachRouteId: 'approach-gate',
    prerequisiteFacts: ['night-assault'], dialogueId: 'luo-hui-arrival', moveId: 'gate-leaf-intercept',
    outcomeId: 'luo-hui-opens-drainage', rewardId: 'luo-hui-fixed-reward', safeCheckpointId: 'south-gate-respite',
  }],
};
