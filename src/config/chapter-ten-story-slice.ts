import { BASIC_ENEMY_CONFIG } from './enemy-config';
import type { CampaignStorySliceSpec } from '@/gameplay/level/campaign-encounter-runtime';
import type {
  ChapterFixedCardDefinition,
  StoryDraftNode,
  StorySecretDefinition,
} from './chapter-one-cards';

export const CHAPTER_TEN_FIXED_CARDS: readonly ChapterFixedCardDefinition[] = [
  { id: 'outer-seat-lamp', chapterId: 'no-return', encounterId: 'pan-shou-cheng', isChapterEndCard: false, name: '外席引灯', school: 'wind', glyph: '灯', flavor: '未绷紧的豁口，通往证人席。', description: '行走速度 +6%', effect: { moveMultiplier: 1.06 } },
  { id: 'answer-name-staff', chapterId: 'no-return', encounterId: 'qiu-zheng-yan', isChapterEndCard: false, name: '应名一杖', school: 'calm', glyph: '名', flavor: '活人亲口应名，死籍当庭作废。', description: '弹反窗口 +1 帧', effect: { parryWindowBonus: 1 } },
  { id: 'half-slip-edge', chapterId: 'no-return', encounterId: 'cheng-di', isChapterEndCard: false, name: '半签开锋', school: 'blade', glyph: '签', flavor: '住址折合，骑缝章落定证词。', description: '重斩收招 -2 帧', effect: { heavyRecoveryReduction: 2 } },
  { id: 'third-bell-opens-gate', chapterId: 'no-return', encounterId: 'pei-zhao-chuan', isChapterEndCard: true, name: '第三声开门', school: 'calm', glyph: '钟', flavor: '天岳门第三声钟响，案卷全文公示。', description: '武器磨损 -10%', effect: { wearMultiplier: 0.9 } },
];

export const CHAPTER_TEN_DRAFT_NODES: readonly StoryDraftNode[] = [
  { id: 'ch10-entry-draft', label: '外席初诀', requiredFacts: ['no-return-arrival'], story: '旧盟台石阶下留着三页行诀，择一登台。' },
  { id: 'ch10-after-pan-shou-cheng', label: '引灯余页', requiredFacts: ['witness-seats-opened'], story: '证人席既开，赴唱籍处前再择一诀。' },
  { id: 'ch10-after-qiu-zheng-yan', label: '生籍残笺', requiredFacts: ['hu-xingniang-restored-alive'], story: '胡杏娘名字已改回生籍，赴合验案前再择一次。' },
];

export const CHAPTER_TEN_SECRETS: readonly StorySecretDefinition[] = [
  { id: 'ch10-old-porridge-ladle', name: '北埠旧勺铭', glyph: '勺', hint: '唱籍处西柱后靠着一只刻有旧纪年的木勺。', position: { x: 1520, y: 4980 }, requiredFacts: ['hu-xingniang-restored-alive'], interactions: 1, radius: 120, steps: ['「北埠的第一锅粥」确有其事，只是后来的账再没对上。'], story: '收好证物感言，获得一枚换签机会。' },
  { id: 'ch10-bell-rope-knot', name: '钟楼旧绳结', glyph: '绳', hint: '外席东角石栏缠着与血夜钟楼同款的绳结。', position: { x: 4680, y: 6320 }, requiredFacts: ['witness-seats-opened'], interactions: 1, radius: 120, steps: ['山下听见第三声钟时，案卷已无人能再藏。'], story: '获得一枚换签机会。' },
];

/**
 * 《无归》四 Boss 2D 灰盒竖切配置（G01–G03）：
 * 复用前九章的道岔、布帘、风向、三格、潮位、旧迹、退板七类机制，
 * 绑定 `finalBossEncounterId: 'pei-zhao-chuan'`（九式合盟四阶段终战）。
 */
export const CHAPTER_TEN_STORY_SLICE: CampaignStorySliceSpec = {
  fixedCards: CHAPTER_TEN_FIXED_CARDS,
  draftNodes: CHAPTER_TEN_DRAFT_NODES,
  secrets: CHAPTER_TEN_SECRETS,
  finalBossEncounterId: 'pei-zhao-chuan',
  graybox: {
    playerStart: { x: 4096, y: 7400 },
    exit: { x: 4096, y: 520 },
    moveSpeed: 260,
    labels: {
      'tianyue-steps': '天岳山门石阶',
      'outer-seat': '外席',
      'roll-registry': '唱籍处',
      'joint-verify-desk': '合验案',
      'final-seal-dais': '旧盟台 · 落印台',
      'third-bell-gate': '天岳山阴正路',
      'pan-shou-cheng': '潘守诚',
      'qiu-zheng-yan': '邱正言',
      'cheng-di': '程荻',
      'pei-zhao-chuan': '裴照川',
    },
    npcSpawns: [
      { id: 'hu-xingniang-witness', name: '胡杏娘', locationId: 'outer-seat', position: { x: 3420, y: 6180 }, prerequisiteFacts: ['witness-seats-opened'], lines: ['我站在这里，活人亲口应名。'] },
      { id: 'a-he-witness', name: '阿禾', locationId: 'outer-seat', position: { x: 4720, y: 6180 }, prerequisiteFacts: ['witness-seats-opened'], lines: ['第三声钟一响，山下的人都能听见。'] },
    ],
    chapter: {
      id: 'no-return',
      map: {
        id: 'no-return-graybox-v1',
        worldBounds: { x: 0, y: 0, width: 8192, height: 8192 },
        actorRadius: 22,
        collisions: [
          { x: 3000, y: 6500, width: 876, height: 60 }, { x: 4316, y: 6500, width: 984, height: 60 },
          { x: 1200, y: 3800, width: 1850, height: 60 }, { x: 1200, y: 3800, width: 60, height: 1550 },
          { x: 2990, y: 3800, width: 60, height: 1550 }, { x: 1200, y: 5290, width: 830, height: 60 },
          { x: 2370, y: 5290, width: 680, height: 60 },
          { x: 5250, y: 2900, width: 1650, height: 60 }, { x: 5250, y: 2900, width: 60, height: 1500 },
          { x: 6840, y: 2900, width: 60, height: 1500 }, { x: 5250, y: 4340, width: 680, height: 60 },
          { x: 6270, y: 4340, width: 630, height: 60 },
          { x: 3050, y: 700, width: 826, height: 60 }, { x: 4316, y: 700, width: 824, height: 60 },
          { x: 3050, y: 700, width: 60, height: 1700 }, { x: 5080, y: 700, width: 60, height: 1700 },
          { x: 3050, y: 2340, width: 876, height: 60 }, { x: 4266, y: 2340, width: 874, height: 60 },
        ],
        hazards: [],
      },
      entryLocationId: 'tianyue-steps',
      exitLocationId: 'third-bell-gate',
      initialFacts: ['no-return-arrival'],
      locations: [
        { id: 'tianyue-steps', bounds: { x: 3200, y: 6900, width: 1800, height: 1000 } },
        { id: 'outer-seat', bounds: { x: 3000, y: 5700, width: 2300, height: 1200 } },
        { id: 'roll-registry', bounds: { x: 1100, y: 3700, width: 2100, height: 1800 } },
        { id: 'joint-verify-desk', bounds: { x: 5150, y: 2800, width: 1900, height: 1800 } },
        { id: 'final-seal-dais', bounds: { x: 3000, y: 700, width: 2200, height: 1850 } },
        { id: 'third-bell-gate', bounds: { x: 3500, y: 220, width: 1200, height: 460 } },
      ],
      routes: [
        { id: 'approach-outer', from: 'tianyue-steps', to: 'outer-seat', points: [{ x: 4096, y: 7400 }, { x: 4096, y: 6200 }] },
        { id: 'approach-registry', from: 'outer-seat', to: 'roll-registry', points: [{ x: 4096, y: 6200 }, { x: 2200, y: 6200 }, { x: 2200, y: 4550 }] },
        { id: 'approach-verify', from: 'roll-registry', to: 'joint-verify-desk', points: [{ x: 2200, y: 4550 }, { x: 2200, y: 5500 }, { x: 6100, y: 5500 }, { x: 6100, y: 3600 }] },
        { id: 'approach-dais', from: 'joint-verify-desk', to: 'final-seal-dais', points: [{ x: 6100, y: 3600 }, { x: 6100, y: 4650 }, { x: 4096, y: 4650 }, { x: 4096, y: 1550 }] },
        { id: 'dais-to-third-bell', from: 'final-seal-dais', to: 'third-bell-gate', points: [{ x: 4096, y: 1550 }, { x: 4096, y: 520 }] },
      ],
      checkpoints: [
        { id: 'outer-respite', locationId: 'outer-seat', position: { x: 4096, y: 6720 } },
        { id: 'registry-respite', locationId: 'roll-registry', position: { x: 2200, y: 5400 } },
        { id: 'verify-respite', locationId: 'joint-verify-desk', position: { x: 6100, y: 4440 } },
        { id: 'dais-respite', locationId: 'final-seal-dais', position: { x: 4096, y: 2450 } },
      ],
      dialogues: [
        { id: 'pan-shou-cheng-arrival', lines: ['席还没设完，谁也别进。'] },
        { id: 'qiu-zheng-yan-arrival', lines: ['名册说你已殁，谁来应名？'] },
        { id: 'cheng-di-arrival', lines: ['要验名，就把背面翻出来。'] },
        { id: 'pei-zhao-chuan-arrival', lines: ['北埠的第一锅粥，是我抬的。', '一 · 封场、二 · 驱离、三 · 销名，过后方见落印决胜。'] },
      ],
      moves: [
        { id: 'lantern-cord-close', startupFrames: 34, activeFrames: 8, recoveryFrames: 46 },
        { id: 'answer-roll-charge', startupFrames: 32, activeFrames: 8, recoveryFrames: 48 },
        { id: 'fork-brush-pin', startupFrames: 32, activeFrames: 8, recoveryFrames: 46 },
        { id: 'nine-form-alliance', startupFrames: 26, activeFrames: 8, recoveryFrames: 48 },
      ],
      rewards: [
        { id: 'pan-shou-cheng-fixed-reward', cardId: 'outer-seat-lamp', title: '外席引灯' },
        { id: 'qiu-zheng-yan-fixed-reward', cardId: 'answer-name-staff', title: '应名一杖' },
        { id: 'cheng-di-fixed-reward', cardId: 'half-slip-edge', title: '半签开锋' },
        { id: 'pei-zhao-chuan-fixed-reward', cardId: 'third-bell-opens-gate', title: '第三声开门' },
      ],
      outcomes: [
        { id: 'pan-shou-cheng-open', facts: ['witness-seats-opened'], text: '潘守诚认下旧印，散开台前守卫并引灯开放证人席。' },
        { id: 'qiu-zheng-yan-restore', facts: ['hu-xingniang-restored-alive'], text: '胡杏娘亲自对证，名字当庭改回生籍。' },
        { id: 'cheng-di-seal', facts: ['cross-seam-seal-stamped'], text: '程荻核验半联并盖骑缝章，住址始终折合护密。' },
        { id: 'pei-zhao-chuan-end', facts: ['pei-zhao-chuan-disarmed', 'third-bell-ending'], text: '裴照川当众交械对簿，案卷全文公示，天岳门第三声钟响。' },
      ],
      encounters: [
        { id: 'pan-shou-cheng', chapterId: 'no-return', role: 'mini-boss', locationId: 'outer-seat', spawn: { x: 4096, y: 6200 }, trigger: { x: 3500, y: 5900, width: 1200, height: 800 }, approachRouteId: 'approach-outer', prerequisiteFacts: ['no-return-arrival'], dialogueId: 'pan-shou-cheng-arrival', moveId: 'lantern-cord-close', outcomeId: 'pan-shou-cheng-open', rewardId: 'pan-shou-cheng-fixed-reward', safeCheckpointId: 'outer-respite' },
        { id: 'qiu-zheng-yan', chapterId: 'no-return', role: 'mini-boss', locationId: 'roll-registry', spawn: { x: 2200, y: 4550 }, trigger: { x: 1650, y: 4100, width: 1100, height: 950 }, approachRouteId: 'approach-registry', prerequisiteFacts: ['witness-seats-opened'], dialogueId: 'qiu-zheng-yan-arrival', moveId: 'answer-roll-charge', outcomeId: 'qiu-zheng-yan-restore', rewardId: 'qiu-zheng-yan-fixed-reward', safeCheckpointId: 'registry-respite' },
        { id: 'cheng-di', chapterId: 'no-return', role: 'mini-boss', locationId: 'joint-verify-desk', spawn: { x: 6100, y: 3600 }, trigger: { x: 5550, y: 3200, width: 1100, height: 950 }, approachRouteId: 'approach-verify', prerequisiteFacts: ['hu-xingniang-restored-alive'], dialogueId: 'cheng-di-arrival', moveId: 'fork-brush-pin', outcomeId: 'cheng-di-seal', rewardId: 'cheng-di-fixed-reward', safeCheckpointId: 'verify-respite' },
        { id: 'pei-zhao-chuan', chapterId: 'no-return', role: 'boss', locationId: 'final-seal-dais', spawn: { x: 4096, y: 1550 }, trigger: { x: 3500, y: 1100, width: 1200, height: 950 }, approachRouteId: 'approach-dais', prerequisiteFacts: ['cross-seam-seal-stamped'], dialogueId: 'pei-zhao-chuan-arrival', moveId: 'nine-form-alliance', outcomeId: 'pei-zhao-chuan-end', rewardId: 'pei-zhao-chuan-fixed-reward', safeCheckpointId: 'dais-respite' },
      ],
    },
  },
  gates: [
    { id: 'dais-entry-gate', label: '旧盟台骑缝闸', bounds: { x: 3876, y: 2340, width: 440, height: 60 }, openWhenFacts: ['cross-seam-seal-stamped'], closedHint: '须先过合验案盖妥骑缝章。' },
    { id: 'third-bell-exit-gate', label: '天岳山阴正门', bounds: { x: 3876, y: 700, width: 440, height: 60 }, openWhenFacts: ['pei-zhao-chuan-disarmed'], closedHint: '须先当众解除裴照川武装。' },
  ],
  switches: [
    {
      id: 'final-track-lever',
      encounterId: 'pei-zhao-chuan',
      label: '旧盟台短轨岔柄',
      position: { x: 3320, y: 1700 },
      radius: 90,
      initialDiverted: false,
      primaryHazardIds: [10401],
      divertedHazardIds: [10402],
    },
  ],
  curtainSpecs: [
    {
      encounterId: 'pei-zhao-chuan',
      cycleFrames: 120,
      curtains: [
        { id: 'final-curtain-w', bounds: { x: 3520, y: 1260, width: 160, height: 60 }, label: '西帘' },
        { id: 'final-curtain-e', bounds: { x: 4512, y: 1260, width: 160, height: 60 }, label: '东帘' },
      ],
      trueOrder: [0, 1],
    },
  ],
  windSpecs: [
    {
      encounterId: 'pei-zhao-chuan',
      cycleFrames: 180,
      directions: ['east', 'west'],
      windHazardIdsByDir: { east: [10411], west: [10412] },
      leeSafeZones: [
        { id: 'final-lee-zone', label: '背风石湾', bounds: { x: 4560, y: 1620, width: 320, height: 220 } },
      ],
    },
  ],
  gridSpecs: [
    {
      encounterId: 'pei-zhao-chuan',
      cycleFrames: 90,
      cells: [
        { id: 'final-circle', label: '圆格', bounds: { x: 3420, y: 1920, width: 140, height: 140 }, shape: 'circle' },
        { id: 'final-square', label: '方格', bounds: { x: 4026, y: 1920, width: 140, height: 140 }, shape: 'square' },
        { id: 'final-diamond', label: '菱格', bounds: { x: 4632, y: 1920, width: 140, height: 140 }, shape: 'diamond' },
      ],
      activeSequence: [0, 1, 2],
    },
  ],
  tideSpecs: [
    {
      encounterId: 'pei-zhao-chuan',
      cycleFrames: 180,
      levels: ['low', 'mid', 'high'],
      floodBoundsByLevel: {
        low: [{ x: 3200, y: 2140, width: 1780, height: 80 }],
        mid: [{ x: 3200, y: 2090, width: 1780, height: 130 }],
        high: [{ x: 3200, y: 2040, width: 1780, height: 180 }],
      },
      highBankZones: [
        { id: 'final-high-bank', label: '连通高台', bounds: { x: 4540, y: 920, width: 380, height: 260 } },
      ],
    },
  ],
  trailSpecs: [
    {
      encounterId: 'pei-zhao-chuan',
      cycleFrames: 100,
      marks: [
        { id: 'final-trail-1', label: '旧迹一', bounds: { x: 3400, y: 1460, width: 160, height: 70 } },
        { id: 'final-trail-2', label: '旧迹二', bounds: { x: 3640, y: 1460, width: 160, height: 70 } },
      ],
    },
  ],
  dropBoardSpecs: [
    {
      encounterId: 'pei-zhao-chuan',
      cycleFrames: 120,
      boards: [
        { id: 'final-board-a', label: '西断板', bounds: { x: 3260, y: 1320, width: 180, height: 70 } },
        { id: 'final-board-b', label: '东断板', bounds: { x: 4752, y: 1320, width: 180, height: 70 } },
      ],
      dropSequence: [0, 1],
      stoneRidgeSafeZones: [
        { id: 'final-hearing-ridge', label: '听证席侧石脊', bounds: { x: 3260, y: 920, width: 380, height: 260 } },
      ],
    },
  ],
  combatSpecs: [
    {
      encounterId: 'pan-shou-cheng', weaponId: 'long_saber',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'long_saber', attacks: [{ id: 'lantern-cord-close', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 50, moveSpeed: 180, weaponAttackRange: 68, weaponAttackArcDegrees: 102, alertRadius: 480 },
      hazardSpecs: [{ id: 10421, label: '围灯绳扫', bounds: { x: 3560, y: 6360, width: 1080, height: 70 }, dormantFrames: 110, warningFrames: 45, activeFrames: 24 }],
      disarmText: '潘守诚认下旧印，散开守卫为证人引灯。',
    },
    {
      encounterId: 'qiu-zheng-yan', weaponId: 'spear',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'spear', attacks: [{ id: 'answer-roll-charge', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 48 }], attackCooldownFrames: 50, moveSpeed: 182, weaponAttackRange: 78, weaponAttackArcDegrees: 82, alertRadius: 480 },
      hazardSpecs: [{ id: 10441, label: '唱籍冲线', bounds: { x: 1460, y: 4220, width: 520, height: 80 }, dormantFrames: 105, warningFrames: 45, activeFrames: 24 }],
      disarmText: '胡杏娘当庭亲口应名，名册改回生籍。',
    },
    {
      encounterId: 'cheng-di', weaponId: 'short_knife',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'short_knife', attacks: [{ id: 'fork-brush-pin', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 48, moveSpeed: 185, weaponAttackRange: 62, weaponAttackArcDegrees: 96, alertRadius: 480 },
      hazardSpecs: [{ id: 10461, label: '叉笔封械区', bounds: { x: 5640, y: 3820, width: 920, height: 80 }, dormantFrames: 105, warningFrames: 45, activeFrames: 24 }],
      disarmText: '程荻核验半联并盖骑缝章，住址始终折合护密。',
    },
    {
      encounterId: 'pei-zhao-chuan', weaponId: 'heavy_saber',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG, type: 'boss', weaponId: 'heavy_saber', canDefend: true, canParry: true, chainAttacks: true,
        attacks: [
          { id: 'seal-lift', telegraphFrames: 24, activeFrames: 6, recoveryFrames: 18 },
          { id: 'nine-form-alliance', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 48 },
        ],
        attackCooldownFrames: 46, moveSpeed: 182, weaponAttackRange: 76, weaponAttackArcDegrees: 118, alertRadius: 560,
      },
      hazardSpecs: [
        { id: 10401, label: '主短轨', bounds: { x: 3560, y: 1760, width: 420, height: 70 }, dormantFrames: 110, warningFrames: 45, activeFrames: 24 },
        { id: 10402, label: '空短轨', bounds: { x: 4212, y: 1760, width: 420, height: 70 }, dormantFrames: 110, warningFrames: 45, activeFrames: 24 },
        { id: 10411, label: '东风带', bounds: { x: 3220, y: 1620, width: 220, height: 220 }, dormantFrames: 115, warningFrames: 42, activeFrames: 24 },
        { id: 10412, label: '西风带', bounds: { x: 4320, y: 1620, width: 200, height: 220 }, dormantFrames: 115, warningFrames: 42, activeFrames: 24 },
      ],
      disarmText: '当众核验并收刀，裴照川留下对簿。天岳门第三声钟响。',
    },
  ],
  nextChapterHint: {
    chapterId: 'no-return-ending',
    title: '天岳门第三声钟响',
    reason: '当众核验并收刀，裴照川留下对簿，三路副本存续。',
  },
};
