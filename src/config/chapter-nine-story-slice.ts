import { BASIC_ENEMY_CONFIG } from './enemy-config';
import type { CampaignStorySliceSpec } from '@/gameplay/level/campaign-encounter-runtime';
import type {
  ChapterFixedCardDefinition,
  StoryDraftNode,
  StorySecretDefinition,
} from './chapter-one-cards';

export const CHAPTER_NINE_FIXED_CARDS: readonly ChapterFixedCardDefinition[] = [
  { id: 'ridge-drop-board', chapterId: 'split-pass', encounterId: 'ji-heng', isChapterEndCard: false, name: '石脊退板', school: 'wind', glyph: '脊', flavor: '板落木栓抬，石脊永不塌。', description: '闪避冷却 -2 帧', effect: { dodgeCooldownReduction: 2 } },
  { id: 'second-echo-beat', chapterId: 'split-pass', encounterId: 'yan-hui-sheng', isChapterEndCard: false, name: '二响余拍', school: 'calm', glyph: '哨', flavor: '听见一声，等第二声过完。', description: '弹反窗口 +1 帧', effect: { parryWindowBonus: 1 } },
  { id: 'empty-hook-swap', chapterId: 'split-pass', encounterId: 'tang-jie', isChapterEndCard: false, name: '空钩换手', school: 'blade', glyph: '囊', flavor: '信囊挂空钩，侧身截错刀。', description: '重斩蓄势 -2 帧', effect: { heavyStartupReduction: 2 } },
  { id: 'three-post-lamps', chapterId: 'split-pass', encounterId: 'gu-zhao-ye', isChapterEndCard: true, name: '三驿分灯', school: 'wind', glyph: '驿', flavor: '三路收件齐备，火烧不尽众证。', description: '突进斩速度 +10%', effect: { dashMultiplier: 1.1 } },
];

export const CHAPTER_NINE_DRAFT_NODES: readonly StoryDraftNode[] = [
  { id: 'ch9-entry-draft', label: '石脊初诀', requiredFacts: ['split-pass-arrival'], story: '栈口绳索上挂着三页行诀，择一前行。' },
  { id: 'ch9-after-ji-heng', label: '绕路余页', requiredFacts: ['ridge-route-carved'], story: '三向绕路已刻，赴传音架前再择一诀。' },
  { id: 'ch9-after-yan-hui-sheng', label: '灯绳残笺', requiredFacts: ['public-relay-lit'], story: '公用传灯已亮，往换鞍棚前再择一次。' },
];

export const CHAPTER_NINE_SECRETS: readonly StorySecretDefinition[] = [
  { id: 'ch9-spare-mail-seal', name: '备用邮蜡', glyph: '蜡', hint: '换鞍棚西柱后挂着一盒未拆封的驿站邮蜡。', position: { x: 5580, y: 4100 }, requiredFacts: ['public-relay-lit'], interactions: 1, radius: 120, steps: ['三路驿站各自保留一枚印模，哪怕烧毁一处仍能对验。'], story: '收好备用邮蜡，获得一枚换签机会。' },
  { id: 'ch9-north-receipt-stub', name: '北岸收条', glyph: '条', hint: '石脊高台东角卡着北岸先遣骑兵留下的回执。', position: { x: 4680, y: 6320 }, requiredFacts: ['ridge-route-carved'], interactions: 1, radius: 120, steps: ['北荒、皇城接驿与黑市皆已做好接件准备。'], story: '获得一枚换签机会。' },
];

/** 《裂关》四 Boss 2D 灰盒竖切配置（F03，含折栈退板 `CampaignDropBoardSpec` 与永久石脊安全区，章末写入三路收件回执）。 */
export const CHAPTER_NINE_STORY_SLICE: CampaignStorySliceSpec = {
  fixedCards: CHAPTER_NINE_FIXED_CARDS,
  draftNodes: CHAPTER_NINE_DRAFT_NODES,
  secrets: CHAPTER_NINE_SECRETS,
  graybox: {
    playerStart: { x: 4096, y: 7400 },
    exit: { x: 6500, y: 7400 },
    moveSpeed: 260,
    labels: {
      'pass-entry': '高崖栈口',
      'stone-ridge': '石脊',
      'echo-frame': '传音架',
      'saddle-swap-shed': '换鞍棚',
      'three-way-relay': '三向接递站',
      'no-return-exit': '赴无归山门',
      'ji-heng': '季衡',
      'yan-hui-sheng': '燕回声',
      'tang-jie': '唐节',
      'gu-zhao-ye': '顾照野',
    },
    npcSpawns: [
      { id: 'relay-rider', name: '北路驿骑', locationId: 'stone-ridge', position: { x: 3420, y: 6180 }, prerequisiteFacts: ['ridge-route-carved'], lines: ['三路各自收到副本，再也没有人能一把火烧光！'] },
    ],
    chapter: {
      id: 'split-pass',
      map: {
        id: 'split-pass-graybox-v1',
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
          { x: 3050, y: 700, width: 2090, height: 60 }, { x: 3050, y: 700, width: 60, height: 1700 },
          { x: 5080, y: 700, width: 60, height: 1700 }, { x: 3050, y: 2340, width: 876, height: 60 },
          { x: 4266, y: 2340, width: 874, height: 60 },
        ],
        hazards: [],
      },
      entryLocationId: 'pass-entry',
      exitLocationId: 'no-return-exit',
      initialFacts: ['split-pass-arrival'],
      locations: [
        { id: 'pass-entry', bounds: { x: 3200, y: 6900, width: 1800, height: 1000 } },
        { id: 'stone-ridge', bounds: { x: 3000, y: 5700, width: 2300, height: 1200 } },
        { id: 'echo-frame', bounds: { x: 1100, y: 3700, width: 2100, height: 1800 } },
        { id: 'saddle-swap-shed', bounds: { x: 5150, y: 2800, width: 1900, height: 1800 } },
        { id: 'three-way-relay', bounds: { x: 3000, y: 600, width: 2200, height: 1950 } },
        { id: 'no-return-exit', bounds: { x: 5850, y: 7000, width: 1300, height: 800 } },
      ],
      routes: [
        { id: 'approach-ridge', from: 'pass-entry', to: 'stone-ridge', points: [{ x: 4096, y: 7400 }, { x: 4096, y: 6200 }] },
        { id: 'approach-echo', from: 'stone-ridge', to: 'echo-frame', points: [{ x: 4096, y: 6200 }, { x: 2200, y: 6200 }, { x: 2200, y: 4550 }] },
        { id: 'approach-saddle', from: 'echo-frame', to: 'saddle-swap-shed', points: [{ x: 2200, y: 4550 }, { x: 2200, y: 5500 }, { x: 6100, y: 5500 }, { x: 6100, y: 3600 }] },
        { id: 'approach-relay', from: 'saddle-swap-shed', to: 'three-way-relay', points: [{ x: 6100, y: 3600 }, { x: 6100, y: 4650 }, { x: 4096, y: 4650 }, { x: 4096, y: 1550 }] },
        { id: 'relay-to-no-return-exit', from: 'three-way-relay', to: 'no-return-exit', points: [{ x: 4096, y: 1550 }, { x: 4096, y: 5200 }, { x: 6500, y: 5200 }, { x: 6500, y: 7400 }] },
      ],
      checkpoints: [
        { id: 'ridge-respite', locationId: 'stone-ridge', position: { x: 4096, y: 6720 } },
        { id: 'echo-respite', locationId: 'echo-frame', position: { x: 2200, y: 5400 } },
        { id: 'saddle-respite', locationId: 'saddle-swap-shed', position: { x: 6100, y: 4440 } },
        { id: 'relay-respite', locationId: 'three-way-relay', position: { x: 4096, y: 2450 } },
      ],
      dialogues: [
        { id: 'ji-heng-arrival', lines: ['这条栈走不得，回去。'] },
        { id: 'yan-hui-sheng-arrival', lines: ['听见一声，等第二声过完。'] },
        { id: 'tang-jie-arrival', lines: ['把袋子留下，名字我给你写。'] },
        { id: 'gu-zhao-ye-arrival', lines: ['今天只放一条栈，来件也只收一份。', '点亮空驿，三路副本才能发往旧盟台。'] },
      ],
      moves: [
        { id: 'board-drop-cut', startupFrames: 34, activeFrames: 8, recoveryFrames: 46 },
        { id: 'double-echo-slash', startupFrames: 32, activeFrames: 8, recoveryFrames: 48 },
        { id: 'mail-pouch-tether', startupFrames: 32, activeFrames: 8, recoveryFrames: 46 },
        { id: 'three-station-intercept', startupFrames: 26, activeFrames: 8, recoveryFrames: 48 },
      ],
      rewards: [
        { id: 'ji-heng-fixed-reward', cardId: 'ridge-drop-board', title: '石脊退板' },
        { id: 'yan-hui-sheng-fixed-reward', cardId: 'second-echo-beat', title: '二响余拍' },
        { id: 'tang-jie-fixed-reward', cardId: 'empty-hook-swap', title: '空钩换手' },
        { id: 'gu-zhao-ye-fixed-reward', cardId: 'three-post-lamps', title: '三驿分灯' },
      ],
      outcomes: [
        { id: 'ji-heng-ridge', facts: ['ridge-route-carved'], text: '季衡将过栈人引上石脊，刻下三向绕路。' },
        { id: 'yan-hui-sheng-lamp', facts: ['public-relay-lit'], text: '燕回声点亮公用传灯，三地准备分别收件。' },
        { id: 'tang-jie-seal', facts: ['mail-pouches-sealed'], text: '唐节给三个信囊各打邮印并签下回条。' },
        { id: 'gu-zhao-ye-relay', facts: ['north-relay-received', 'capital-relay-received', 'market-relay-received', 'no-return-lead'], text: '顾照野放行三路并署证词，北荒、皇城、黑市三份收件回执齐备。' },
      ],
      encounters: [
        { id: 'ji-heng', chapterId: 'split-pass', role: 'mini-boss', locationId: 'stone-ridge', spawn: { x: 4096, y: 6200 }, trigger: { x: 3500, y: 5900, width: 1200, height: 800 }, approachRouteId: 'approach-ridge', prerequisiteFacts: ['split-pass-arrival'], dialogueId: 'ji-heng-arrival', moveId: 'board-drop-cut', outcomeId: 'ji-heng-ridge', rewardId: 'ji-heng-fixed-reward', safeCheckpointId: 'ridge-respite' },
        { id: 'yan-hui-sheng', chapterId: 'split-pass', role: 'mini-boss', locationId: 'echo-frame', spawn: { x: 2200, y: 4550 }, trigger: { x: 1650, y: 4100, width: 1100, height: 950 }, approachRouteId: 'approach-echo', prerequisiteFacts: ['ridge-route-carved'], dialogueId: 'yan-hui-sheng-arrival', moveId: 'double-echo-slash', outcomeId: 'yan-hui-sheng-lamp', rewardId: 'yan-hui-sheng-fixed-reward', safeCheckpointId: 'echo-respite' },
        { id: 'tang-jie', chapterId: 'split-pass', role: 'mini-boss', locationId: 'saddle-swap-shed', spawn: { x: 6100, y: 3600 }, trigger: { x: 5550, y: 3200, width: 1100, height: 950 }, approachRouteId: 'approach-saddle', prerequisiteFacts: ['public-relay-lit'], dialogueId: 'tang-jie-arrival', moveId: 'mail-pouch-tether', outcomeId: 'tang-jie-seal', rewardId: 'tang-jie-fixed-reward', safeCheckpointId: 'saddle-respite' },
        { id: 'gu-zhao-ye', chapterId: 'split-pass', role: 'boss', locationId: 'three-way-relay', spawn: { x: 4096, y: 1550 }, trigger: { x: 3500, y: 1100, width: 1200, height: 950 }, approachRouteId: 'approach-relay', prerequisiteFacts: ['mail-pouches-sealed'], dialogueId: 'gu-zhao-ye-arrival', moveId: 'three-station-intercept', outcomeId: 'gu-zhao-ye-relay', rewardId: 'gu-zhao-ye-fixed-reward', safeCheckpointId: 'relay-respite' },
      ],
    },
  },
  gates: [
    { id: 'relay-seal-gate', label: '三向接递栅', bounds: { x: 3876, y: 2340, width: 440, height: 60 }, openWhenFacts: ['mail-pouches-sealed'], closedHint: '须先给三只信囊打上邮印并取得回条。' },
    { id: 'no-return-exit-gate', label: '天岳山门关闸', bounds: { x: 6260, y: 6900, width: 480, height: 60 }, openWhenFacts: ['north-relay-received', 'capital-relay-received', 'market-relay-received'], closedHint: '须先收齐三路驿站回执。' },
  ],
  dropBoardSpecs: [
    {
      encounterId: 'ji-heng',
      cycleFrames: 120,
      boards: [
        { id: 'board-west', label: '西栈板', bounds: { x: 3500, y: 6340, width: 260, height: 90 } },
        { id: 'board-mid', label: '中栈板', bounds: { x: 3966, y: 6340, width: 260, height: 90 } },
        { id: 'board-east', label: '东栈板', bounds: { x: 4432, y: 6340, width: 260, height: 90 } },
      ],
      dropSequence: [0, 1, 2],
      stoneRidgeSafeZones: [
        { id: 'west-ridge', label: '西石脊', bounds: { x: 3180, y: 5900, width: 260, height: 420 } },
        { id: 'east-ridge', label: '东石脊', bounds: { x: 4760, y: 5900, width: 260, height: 420 } },
      ],
    },
  ],
  combatSpecs: [
    {
      encounterId: 'ji-heng', weaponId: 'long_saber',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'long_saber', attacks: [{ id: 'board-drop-cut', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 50, moveSpeed: 180, weaponAttackRange: 68, weaponAttackArcDegrees: 102, alertRadius: 480 },
      hazardSpecs: [],
      disarmText: '季衡收刀护众上石脊，刻出三向绕路。',
    },
    {
      encounterId: 'yan-hui-sheng', weaponId: 'short_knife',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'short_knife', attacks: [{ id: 'double-echo-slash', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 48 }], attackCooldownFrames: 50, moveSpeed: 185, weaponAttackRange: 60, weaponAttackArcDegrees: 96, alertRadius: 480 },
      hazardSpecs: [
        { id: 10321, label: '近响白线', bounds: { x: 1460, y: 4200, width: 520, height: 60 }, dormantFrames: 100, warningFrames: 48, activeFrames: 24 },
        { id: 10322, label: '远响白线', bounds: { x: 1460, y: 4340, width: 520, height: 60 }, dormantFrames: 120, warningFrames: 48, activeFrames: 24 },
      ],
      disarmText: '燕回声点亮公用传灯，三地同步接讯。',
    },
    {
      encounterId: 'tang-jie', weaponId: 'dual_blades',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'dual_blades', attacks: [{ id: 'mail-pouch-tether', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 48, moveSpeed: 190, weaponAttackRange: 60, weaponAttackArcDegrees: 100, alertRadius: 480 },
      hazardSpecs: [{ id: 10341, label: '信囊牵带', bounds: { x: 5640, y: 3820, width: 920, height: 80 }, dormantFrames: 105, warningFrames: 45, activeFrames: 24 }],
      disarmText: '唐节打齐三枚邮印并签收回条，保住三份副本。',
    },
    {
      encounterId: 'gu-zhao-ye', weaponId: 'spear',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG, type: 'boss', weaponId: 'spear', canDefend: true, canParry: true, chainAttacks: true,
        attacks: [
          { id: 'hoof-intercept', telegraphFrames: 24, activeFrames: 6, recoveryFrames: 18 },
          { id: 'three-station-intercept', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 48 },
        ],
        attackCooldownFrames: 46, moveSpeed: 188, weaponAttackRange: 80, weaponAttackArcDegrees: 94, alertRadius: 540,
      },
      hazardSpecs: [{ id: 10361, label: '截驿马道', bounds: { x: 3560, y: 1760, width: 1080, height: 80 }, dormantFrames: 115, warningFrames: 45, activeFrames: 24 }],
      disarmText: '顾照野勒马放行，北荒、皇城、黑市三路收件回执齐备。',
    },
  ],
  nextChapterHint: { chapterId: 'no-return', title: '无归', reason: '三路驿站收件齐备，证人可在天岳山旧盟台公开开口。' },
};
