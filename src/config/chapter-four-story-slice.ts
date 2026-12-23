import { BASIC_ENEMY_CONFIG } from './enemy-config';
import type { CampaignStorySliceSpec } from '@/gameplay/level/campaign-encounter-runtime';
import type {
  ChapterFixedCardDefinition,
  StoryDraftNode,
  StorySecretDefinition,
} from './chapter-one-cards';

export const CHAPTER_FOUR_FIXED_CARDS: readonly ChapterFixedCardDefinition[] = [
  {
    id: 'wolf-pass-hoof',
    chapterId: 'northern-wastes',
    encounterId: 'wu-er-qin',
    isChapterEndCard: false,
    name: '狼口换蹄',
    school: 'wind',
    glyph: '蹄',
    flavor: '迎风一扬，沿蹄线折回。',
    description: '闪避冷却 -2 帧',
    effect: { dodgeCooldownReduction: 2 },
  },
  {
    id: 'lee-stone-wind',
    chapterId: 'northern-wastes',
    encounterId: 'he-lan-dong',
    isChapterEndCard: false,
    name: '石湾借风',
    school: 'wind',
    glyph: '湾',
    flavor: '背风处听得见旗布卷袖。',
    description: '闪避速度 +6%',
    effect: { dodgeSpeedMultiplier: 1.06 },
  },
  {
    id: 'white-down-landing',
    chapterId: 'northern-wastes',
    encounterId: 'bai-sun',
    isChapterEndCard: false,
    name: '白绒落点',
    school: 'calm',
    glyph: '羽',
    flavor: '落影先成环，再迎箭头。',
    description: '弹反窗口 +1 帧',
    effect: { parryWindowBonus: 1 },
  },
  {
    id: 'flag-root-spear',
    chapterId: 'northern-wastes',
    encounterId: 'zhuo-lie',
    isChapterEndCard: true,
    name: '旗根定枪',
    school: 'blade',
    glyph: '旗',
    flavor: '旗绳一松，枪根见空。',
    description: '攻击距离 +8 像素',
    effect: { reachBonus: 8 },
  },
];

export const CHAPTER_FOUR_DRAFT_NODES: readonly StoryDraftNode[] = [
  { id: 'ch4-entry-draft', label: '狼口初诀', requiredFacts: ['northern-wastes-arrival'], story: '雪栈木匣留着三页干笔刀谱，取一页入关。' },
  { id: 'ch4-after-wu-er-qin', label: '围栏余谱', requiredFacts: ['corral-open'], story: '冬票既验，乌尔沁指向收旗牧场与背风石湾。' },
  { id: 'ch4-after-he-lan-dong', label: '石湾旧笺', requiredFacts: ['forage-ledger-collected'], story: '草料簿锁定第六辆粮车，临战前尚有一次三选一。' },
];

export const CHAPTER_FOUR_SECRETS: readonly StorySecretDefinition[] = [
  {
    id: 'ch4-wolf-banner-scrap', name: '反纹狼尾', glyph: '尾',
    hint: '牧场东缘风雪下似乎埋着一角旧旗布。',
    position: { x: 6350, y: 6350 }, requiredFacts: ['corral-open'], interactions: 1, radius: 120,
    steps: ['旗布狼尾朝向与北荒真旗正好相反。'],
    story: '记下假旗破绽，获得一枚换签机会。',
  },
  {
    id: 'ch4-frozen-tally', name: '冻裂车签', glyph: '签',
    hint: '废粮车南侧轮辙边露出半截木签。',
    position: { x: 5580, y: 4100 }, requiredFacts: ['forage-ledger-collected'], interactions: 1, radius: 120,
    steps: ['木签上刻着第六辆粮车的押运印记。'],
    story: '收好车签，获得一枚换签机会。',
  },
];

/** 《北荒》四 Boss 2D 灰盒竖切配置（E01，含可复用风向机关 `CampaignWindSpec`）。 */
export const CHAPTER_FOUR_STORY_SLICE: CampaignStorySliceSpec = {
  fixedCards: CHAPTER_FOUR_FIXED_CARDS,
  draftNodes: CHAPTER_FOUR_DRAFT_NODES,
  secrets: CHAPTER_FOUR_SECRETS,
  graybox: {
    playerStart: { x: 4096, y: 7400 },
    exit: { x: 6500, y: 7400 },
    moveSpeed: 260,
    labels: {
      'pass-entry': '狼口渡口',
      'corral-gate': '牧场围栏',
      'lee-stone-bay': '背风石湾',
      'wrecked-wagon': '废粮车',
      'high-flag-ring': '高旗圆场',
      'pasture-refuge': '收旗牧场',
      'imperial-road-exit': '赴皇城驿道',
      'wu-er-qin': '乌尔沁',
      'he-lan-dong': '贺兰冬',
      'bai-sun': '白隼',
      'zhuo-lie': '卓烈',
    },
    npcSpawns: [
      {
        id: 'southern-driver', name: '南方车夫', locationId: 'pasture-refuge',
        position: { x: 6250, y: 5850 }, prerequisiteFacts: ['driver-rescued'],
        lines: ['这枚双印交接牌是交到皇城娄见秋手里的！'],
      },
    ],
    chapter: {
      id: 'northern-wastes',
      map: {
        id: 'northern-wastes-graybox-v1',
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
      exitLocationId: 'imperial-road-exit',
      initialFacts: ['northern-wastes-arrival'],
      locations: [
        { id: 'pass-entry', bounds: { x: 3200, y: 6900, width: 1800, height: 1000 } },
        { id: 'corral-gate', bounds: { x: 3000, y: 5700, width: 2300, height: 1200 } },
        { id: 'lee-stone-bay', bounds: { x: 1100, y: 3700, width: 2100, height: 1800 } },
        { id: 'pasture-refuge', bounds: { x: 5600, y: 5100, width: 1500, height: 1800 } },
        { id: 'wrecked-wagon', bounds: { x: 5150, y: 2800, width: 1900, height: 1800 } },
        { id: 'high-flag-ring', bounds: { x: 3000, y: 600, width: 2200, height: 1950 } },
        { id: 'imperial-road-exit', bounds: { x: 5850, y: 7000, width: 1300, height: 800 } },
      ],
      routes: [
        { id: 'approach-corral', from: 'pass-entry', to: 'corral-gate', points: [{ x: 4096, y: 7400 }, { x: 4096, y: 6200 }] },
        { id: 'approach-lee', from: 'corral-gate', to: 'lee-stone-bay', points: [{ x: 4096, y: 6200 }, { x: 2200, y: 6200 }, { x: 2200, y: 4550 }] },
        { id: 'approach-wagon', from: 'lee-stone-bay', to: 'wrecked-wagon', points: [{ x: 2200, y: 4550 }, { x: 2200, y: 5500 }, { x: 6100, y: 5500 }, { x: 6100, y: 3600 }] },
        { id: 'approach-flag', from: 'wrecked-wagon', to: 'high-flag-ring', points: [{ x: 6100, y: 3600 }, { x: 6100, y: 4650 }, { x: 4096, y: 4650 }, { x: 4096, y: 1550 }] },
        { id: 'flag-to-refuge', from: 'high-flag-ring', to: 'pasture-refuge', points: [{ x: 4096, y: 1550 }, { x: 4096, y: 5200 }, { x: 6300, y: 5200 }, { x: 6300, y: 6200 }] },
        { id: 'refuge-to-imperial-exit', from: 'pasture-refuge', to: 'imperial-road-exit', points: [{ x: 6300, y: 6200 }, { x: 6500, y: 7400 }] },
        { id: 'corral-to-refuge', from: 'corral-gate', to: 'pasture-refuge', points: [{ x: 4096, y: 6200 }, { x: 6300, y: 6200 }] },
      ],
      checkpoints: [
        { id: 'corral-respite', locationId: 'corral-gate', position: { x: 4096, y: 6720 } },
        { id: 'lee-respite', locationId: 'lee-stone-bay', position: { x: 2200, y: 5400 } },
        { id: 'wagon-respite', locationId: 'wrecked-wagon', position: { x: 6100, y: 4440 } },
        { id: 'flag-respite', locationId: 'high-flag-ring', position: { x: 4096, y: 2450 } },
      ],
      dialogues: [
        { id: 'wu-er-qin-arrival', lines: ['冬票先放下，别把手伸向刀。', '借拴马石挡住折返。'] },
        { id: 'he-lan-dong-arrival', lines: ['问旗可以，先站住。', '顺风偏锋来势猛，先踏背风石湾。'] },
        { id: 'bai-sun-arrival', lines: ['车里有人，退到石下说话。'] },
        { id: 'zhuo-lie-arrival', lines: ['能把旗立稳，再说从哪来。'] },
      ],
      moves: [
        { id: 'riding-turnback', startupFrames: 34, activeFrames: 8, recoveryFrames: 46 },
        { id: 'banner-lee-slash', startupFrames: 32, activeFrames: 8, recoveryFrames: 48 },
        { id: 'feathered-arrow-drop', startupFrames: 40, activeFrames: 6, recoveryFrames: 48 },
        { id: 'flag-pivot-spear', startupFrames: 24, activeFrames: 8, recoveryFrames: 46 },
      ],
      rewards: [
        { id: 'wu-er-qin-fixed-reward', cardId: 'wolf-pass-hoof', title: '狼口换蹄' },
        { id: 'he-lan-dong-fixed-reward', cardId: 'lee-stone-wind', title: '石湾借风' },
        { id: 'bai-sun-fixed-reward', cardId: 'white-down-landing', title: '白绒落点' },
        { id: 'zhuo-lie-fixed-reward', cardId: 'flag-root-spear', title: '旗根定枪' },
      ],
      outcomes: [
        { id: 'wu-er-qin-pass', facts: ['winter-ticket-verified', 'corral-open'], text: '验明冬票并指出假旗狼尾反了，围栏开启。' },
        { id: 'he-lan-dong-ledger', facts: ['forage-ledger-collected'], text: '贺兰冬取出草料簿，锁定第六辆粮车。' },
        { id: 'bai-sun-driver', facts: ['driver-rescued'], text: '放出废车里的南方车夫，他亲手押过假旗。' },
        { id: 'zhuo-lie-seal', facts: ['double-seal-pass', 'imperial-city-lead'], text: '车夫呈双印交接牌，卓烈刻名背书赴皇城作证。' },
      ],
      encounters: [
        { id: 'wu-er-qin', chapterId: 'northern-wastes', role: 'mini-boss', locationId: 'corral-gate', spawn: { x: 4096, y: 6200 }, trigger: { x: 3500, y: 5900, width: 1200, height: 800 }, approachRouteId: 'approach-corral', prerequisiteFacts: ['northern-wastes-arrival'], dialogueId: 'wu-er-qin-arrival', moveId: 'riding-turnback', outcomeId: 'wu-er-qin-pass', rewardId: 'wu-er-qin-fixed-reward', safeCheckpointId: 'corral-respite' },
        { id: 'he-lan-dong', chapterId: 'northern-wastes', role: 'mini-boss', locationId: 'lee-stone-bay', spawn: { x: 2200, y: 4550 }, trigger: { x: 1650, y: 4100, width: 1100, height: 950 }, approachRouteId: 'approach-lee', prerequisiteFacts: ['corral-open'], dialogueId: 'he-lan-dong-arrival', moveId: 'banner-lee-slash', outcomeId: 'he-lan-dong-ledger', rewardId: 'he-lan-dong-fixed-reward', safeCheckpointId: 'lee-respite' },
        { id: 'bai-sun', chapterId: 'northern-wastes', role: 'mini-boss', locationId: 'wrecked-wagon', spawn: { x: 6100, y: 3600 }, trigger: { x: 5550, y: 3200, width: 1100, height: 950 }, approachRouteId: 'approach-wagon', prerequisiteFacts: ['forage-ledger-collected'], dialogueId: 'bai-sun-arrival', moveId: 'feathered-arrow-drop', outcomeId: 'bai-sun-driver', rewardId: 'bai-sun-fixed-reward', safeCheckpointId: 'wagon-respite' },
        { id: 'zhuo-lie', chapterId: 'northern-wastes', role: 'boss', locationId: 'high-flag-ring', spawn: { x: 4096, y: 1550 }, trigger: { x: 3500, y: 1100, width: 1200, height: 950 }, approachRouteId: 'approach-flag', prerequisiteFacts: ['driver-rescued'], dialogueId: 'zhuo-lie-arrival', moveId: 'flag-pivot-spear', outcomeId: 'zhuo-lie-seal', rewardId: 'zhuo-lie-fixed-reward', safeCheckpointId: 'flag-respite' },
      ],
    },
  },
  gates: [
    { id: 'pasture-corral-gate', label: '牧场木栅', bounds: { x: 5520, y: 6020, width: 60, height: 360 }, openWhenFacts: ['corral-open'], closedHint: '围栏未开，须先请乌尔沁验明冬票。' },
    { id: 'imperial-pass-gate', label: '北荒南关', bounds: { x: 6260, y: 6900, width: 480, height: 60 }, openWhenFacts: ['double-seal-pass'], closedHint: '南关封锁，须先得卓烈刻名背书。' },
  ],
  windSpecs: [
    {
      encounterId: 'he-lan-dong',
      cycleFrames: 180,
      directions: ['east', 'west'],
      windHazardIdsByDir: { east: [9801], west: [9802] },
      leeSafeZones: [
        { id: 'lee-north', label: '北石湾', bounds: { x: 2050, y: 3920, width: 300, height: 140 } },
        { id: 'lee-south', label: '南石湾', bounds: { x: 2050, y: 5000, width: 300, height: 140 } },
      ],
    },
  ],
  combatSpecs: [
    {
      encounterId: 'wu-er-qin', weaponId: 'spear',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'spear', attacks: [{ id: 'riding-turnback', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 50, moveSpeed: 185, weaponAttackRange: 80, weaponAttackArcDegrees: 78, alertRadius: 480 },
      hazardSpecs: [{ id: 9781, label: '蹄印折返线', bounds: { x: 3560, y: 6360, width: 1080, height: 70 }, dormantFrames: 110, warningFrames: 45, activeFrames: 24 }],
      disarmText: '乌尔沁验明冬票，指明假旗狼尾反纹，拉开围栏放行。',
    },
    {
      encounterId: 'he-lan-dong', weaponId: 'long_saber',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'long_saber', attacks: [{ id: 'banner-lee-slash', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 48 }], attackCooldownFrames: 50, moveSpeed: 180, weaponAttackRange: 68, weaponAttackArcDegrees: 105, alertRadius: 480 },
      hazardSpecs: [
        { id: 9801, label: '东风偏锋带', bounds: { x: 1380, y: 4220, width: 420, height: 520 }, dormantFrames: 60, warningFrames: 40, activeFrames: 30 },
        { id: 9802, label: '西风偏锋带', bounds: { x: 2560, y: 4220, width: 400, height: 520 }, dormantFrames: 60, warningFrames: 40, activeFrames: 30 },
      ],
      disarmText: '贺兰冬卷收旗布，取出早于奏报的草料簿，指向第六辆粮车。',
    },
    {
      encounterId: 'bai-sun', weaponId: 'short_knife',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'short_knife', attacks: [{ id: 'feathered-arrow-drop', telegraphFrames: 40, activeFrames: 6, recoveryFrames: 48 }], attackCooldownFrames: 52, moveSpeed: 175, weaponAttackRange: 62, weaponAttackArcDegrees: 94, alertRadius: 480 },
      hazardSpecs: [{ id: 9821, label: '羽矢落环', bounds: { x: 5820, y: 3820, width: 220, height: 220 }, dormantFrames: 100, warningFrames: 48, activeFrames: 24 }],
      disarmText: '白隼收弓落地，放出废粮车内的南方车夫。',
    },
    {
      encounterId: 'zhuo-lie', weaponId: 'spear',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG, type: 'boss', weaponId: 'spear', canDefend: true, canParry: true, chainAttacks: true,
        attacks: [
          { id: 'flag-sweep-1', telegraphFrames: 22, activeFrames: 6, recoveryFrames: 18 },
          { id: 'flag-pivot-spear', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 46 },
        ],
        attackCooldownFrames: 44, moveSpeed: 190, weaponAttackRange: 88, weaponAttackArcDegrees: 92, alertRadius: 540,
      },
      hazardSpecs: [],
      disarmText: '车夫出示双印交接牌指向皇城娄见秋，卓烈刻名背书，愿亲赴旧盟台作证。',
    },
  ],
  nextChapterHint: { chapterId: 'imperial-city', title: '皇城', reason: '北荒愿作证，双印交接牌指向皇城的娄见秋。' },
};
