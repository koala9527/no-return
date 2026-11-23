import type { CampaignGrayboxSpec } from '@/gameplay/level/campaign-graybox';

/**
 * 《血夜》独立创作的可游走灰盒。8192² 是暂定世界尺寸；建筑墙体与门洞
 * 经过纯数据移动校验，尚未逐点贴合 AI 水墨地图，故采用独立 graybox 地图 ID。
 */
export const CHAPTER_ONE_GRAYBOX: CampaignGrayboxSpec = {
  playerStart: { x: 4096, y: 7500 },
  exit: { x: 6400, y: 7500 },
  moveSpeed: 260,
  labels: {
    'south-entry': '南坡山道', 'south-gate': '染血山门', 'herb-garden': '避难药圃',
    'scripture-archive': '藏经楼', 'bell-tower': '断钟楼', 'main-temple': '正殿',
    'mountain-exit': '伤员下撤山道', 'luo-hui': '罗回', 'duan-su': '段素', 'a-que': '阿阙', 'shen-ji-ming': '沈既明',
  },
  npcSpawns: [
    { id: 'a-he', name: '阿禾', locationId: 'south-entry', position: { x: 4096, y: 7200 }, prerequisiteFacts: [],
      lines: ['胡婶的鞋。她没法走了，跟几个人躲在药圃。'] },
    { id: 'hu-xing-niang', name: '胡杏娘', locationId: 'herb-garden', position: { x: 6400, y: 6000 }, prerequisiteFacts: ['drainage-open'],
      lines: ['胡杏娘在药圃里等待下撤，阿禾举灯为伤者引路。'] },
  ],
  chapter: {
    id: 'blood-night',
    map: {
      id: 'blood-night-graybox-v1', worldBounds: { x: 0, y: 0, width: 8192, height: 8192 }, actorRadius: 22,
      collisions: [
        // 山门横墙，中央保留 440px 门洞。
        { x: 3000, y: 6500, width: 876, height: 60 }, { x: 4316, y: 6500, width: 984, height: 60 },
        // 经阁四面墙，南面保留 340px 门洞。
        { x: 1250, y: 3400, width: 1800, height: 60 }, { x: 1250, y: 3400, width: 60, height: 1450 },
        { x: 2990, y: 3400, width: 60, height: 1450 }, { x: 1250, y: 4790, width: 780, height: 60 },
        { x: 2370, y: 4790, width: 680, height: 60 },
        // 钟楼南门朝向院落，墙后不可直接穿行。
        { x: 5350, y: 2900, width: 1500, height: 60 }, { x: 5350, y: 2900, width: 60, height: 1450 },
        { x: 6790, y: 2900, width: 60, height: 1450 }, { x: 5350, y: 4290, width: 580, height: 60 },
        { x: 6270, y: 4290, width: 580, height: 60 },
        // 正殿南北通门；战后由南门回接药圃疏散线，北门通外院。
        { x: 3100, y: 700, width: 826, height: 60 }, { x: 4266, y: 700, width: 834, height: 60 },
        { x: 3100, y: 700, width: 60, height: 1650 }, { x: 5040, y: 700, width: 60, height: 1650 },
        { x: 3100, y: 2290, width: 826, height: 60 }, { x: 4266, y: 2290, width: 834, height: 60 },
      ],
      hazards: [],
    },
    entryLocationId: 'south-entry', exitLocationId: 'mountain-exit', initialFacts: ['night-assault'],
    locations: [
      { id: 'south-entry', bounds: { x: 3200, y: 7000, width: 1800, height: 1000 } },
      { id: 'south-gate', bounds: { x: 3000, y: 5700, width: 2300, height: 1200 } },
      { id: 'herb-garden', bounds: { x: 5700, y: 5100, width: 1500, height: 1800 } },
      { id: 'scripture-archive', bounds: { x: 1100, y: 3300, width: 2200, height: 1800 } },
      { id: 'bell-tower', bounds: { x: 5200, y: 2800, width: 1800, height: 1800 } },
      { id: 'main-temple', bounds: { x: 3000, y: 600, width: 2200, height: 1900 } },
      { id: 'mountain-exit', bounds: { x: 5900, y: 7100, width: 1200, height: 700 } },
    ],
    routes: [
      { id: 'approach-gate', from: 'south-entry', to: 'south-gate', points: [{ x: 4096, y: 7500 }, { x: 4096, y: 6200 }] },
      { id: 'approach-archive', from: 'south-gate', to: 'scripture-archive', points: [{ x: 4096, y: 6200 }, { x: 2200, y: 6200 }, { x: 2200, y: 5100 }, { x: 2200, y: 4000 }] },
      { id: 'approach-bell', from: 'scripture-archive', to: 'bell-tower', points: [{ x: 2200, y: 4000 }, { x: 2200, y: 5100 }, { x: 6100, y: 5100 }, { x: 6100, y: 3500 }] },
      { id: 'approach-temple', from: 'bell-tower', to: 'main-temple', points: [{ x: 6100, y: 3500 }, { x: 6100, y: 4600 }, { x: 4096, y: 4600 }, { x: 4096, y: 1500 }] },
      { id: 'temple-to-evacuation', from: 'main-temple', to: 'herb-garden', points: [{ x: 4096, y: 1500 }, { x: 4096, y: 5100 }, { x: 6400, y: 5100 }, { x: 6400, y: 6200 }] },
      { id: 'evacuation-to-exit', from: 'herb-garden', to: 'mountain-exit', points: [{ x: 6400, y: 6200 }, { x: 6400, y: 7500 }] },
      { id: 'evacuation-out', from: 'south-gate', to: 'herb-garden', points: [{ x: 4096, y: 6200 }, { x: 5600, y: 6200 }, { x: 6400, y: 6200 }] },
      { id: 'evacuation-return', from: 'herb-garden', to: 'south-gate', points: [{ x: 6400, y: 6200 }, { x: 5600, y: 6200 }, { x: 4096, y: 6200 }] },
    ],
    checkpoints: [
      { id: 'gate-respite', locationId: 'south-gate', position: { x: 4096, y: 6750 } },
      { id: 'archive-respite', locationId: 'scripture-archive', position: { x: 2200, y: 4870 } },
      { id: 'bell-respite', locationId: 'bell-tower', position: { x: 6100, y: 4370 } },
      { id: 'temple-respite', locationId: 'main-temple', position: { x: 4096, y: 2400 } },
    ],
    dialogues: [
      { id: 'luo-hui-arrival', lines: ['沈师兄说再等一夜。', '门外的伤员等不得了。'] },
      { id: 'duan-su-arrival', lines: ['你若带整本簿子下山，接应的人住哪座屋，谁家地下有能藏人的窖，都在里头。', '有人要问谁写的，叫他来问我。'] },
      { id: 'a-que-arrival', lines: ['沈师兄让我守到天亮。', '第三声一响，山下的人会从东崖上来。东崖底下有军弩。'] },
      { id: 'shen-ji-ming-arrival', lines: ['仔细门槛。', '把刀留下。鞘你带走。'] },
    ],
    moves: [
      { id: 'gate-leaf-intercept', startupFrames: 40, activeFrames: 4, recoveryFrames: 60 },
      { id: 'ash-covered-feint', startupFrames: 30, activeFrames: 12, recoveryFrames: 48 },
      { id: 'three-swing-hammer', startupFrames: 54, activeFrames: 18, recoveryFrames: 36 },
      { id: 'two-edge-turnback', startupFrames: 24, activeFrames: 8, recoveryFrames: 30 },
    ],
    rewards: [
      { id: 'luo-hui-fixed-reward', cardId: 'hold-the-gate', title: '抵门' },
      { id: 'duan-su-fixed-reward', cardId: 'page-after-ash', title: '灰后残页' },
      { id: 'a-que-fixed-reward', cardId: 'bell-hammer-echo', title: '钟槌余响' },
      { id: 'shen-ji-ming-fixed-reward', cardId: 'temple-returning-edge', title: '正殿回锋' },
    ],
    outcomes: [
      { id: 'luo-hui-opens-drainage', facts: ['drainage-open', 'seal-fragment-collected'], text: '罗回打开排水沟，伤者开始下撤；缺角封条被留下。' },
      { id: 'duan-su-keeps-testimony', facts: ['half-report-collected', 'duan-su-signed'], text: '段素留下半份急报并签名，指向钟楼尚未响起的第三声钟。' },
      { id: 'a-que-rings-third-bell', facts: ['third-bell-rung', 'temple-side-key'], text: '第三声钟传向山下，阿阙交出通往正殿的钥匙。' },
      { id: 'shen-ji-ming-yields-order', facts: ['mountain-order-collected', 'lone-city-lead'], text: '守刀人在鞘衬找到封山令与孤城回执编号，回到药圃疏散路线，同阿禾下山。' },
    ],
    encounters: [
      { id: 'luo-hui', chapterId: 'blood-night', role: 'mini-boss', locationId: 'south-gate', spawn: { x: 4096, y: 6200 },
        trigger: { x: 3500, y: 5900, width: 1200, height: 800 }, approachRouteId: 'approach-gate', prerequisiteFacts: ['night-assault'],
        dialogueId: 'luo-hui-arrival', moveId: 'gate-leaf-intercept', outcomeId: 'luo-hui-opens-drainage', rewardId: 'luo-hui-fixed-reward', safeCheckpointId: 'gate-respite' },
      { id: 'duan-su', chapterId: 'blood-night', role: 'mini-boss', locationId: 'scripture-archive', spawn: { x: 2200, y: 4000 },
        trigger: { x: 1700, y: 3650, width: 1000, height: 850 }, approachRouteId: 'approach-archive', prerequisiteFacts: ['drainage-open'],
        dialogueId: 'duan-su-arrival', moveId: 'ash-covered-feint', outcomeId: 'duan-su-keeps-testimony', rewardId: 'duan-su-fixed-reward', safeCheckpointId: 'archive-respite' },
      { id: 'a-que', chapterId: 'blood-night', role: 'mini-boss', locationId: 'bell-tower', spawn: { x: 6100, y: 3500 },
        trigger: { x: 5600, y: 3150, width: 1000, height: 850 }, approachRouteId: 'approach-bell', prerequisiteFacts: ['half-report-collected'],
        dialogueId: 'a-que-arrival', moveId: 'three-swing-hammer', outcomeId: 'a-que-rings-third-bell', rewardId: 'a-que-fixed-reward', safeCheckpointId: 'bell-respite' },
      { id: 'shen-ji-ming', chapterId: 'blood-night', role: 'boss', locationId: 'main-temple', spawn: { x: 4096, y: 1500 },
        trigger: { x: 3500, y: 1100, width: 1200, height: 900 }, approachRouteId: 'approach-temple', prerequisiteFacts: ['temple-side-key'],
        dialogueId: 'shen-ji-ming-arrival', moveId: 'two-edge-turnback', outcomeId: 'shen-ji-ming-yields-order', rewardId: 'shen-ji-ming-fixed-reward', safeCheckpointId: 'temple-respite' },
    ],
  },
};
