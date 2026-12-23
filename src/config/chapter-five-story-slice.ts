import { BASIC_ENEMY_CONFIG } from './enemy-config';
import type { CampaignStorySliceSpec } from '@/gameplay/level/campaign-encounter-runtime';
import type {
  ChapterFixedCardDefinition,
  StoryDraftNode,
  StorySecretDefinition,
} from './chapter-one-cards';

export const CHAPTER_FIVE_FIXED_CARDS: readonly ChapterFixedCardDefinition[] = [
  { id: 'plain-tile-step', chapterId: 'imperial-city', encounterId: 'lu-xun', isChapterEndCard: false, name: '素砖一格', school: 'wind', glyph: '砖', flavor: '三格之外，仍有素砖。', description: '行走速度 +5%', effect: { moveMultiplier: 1.05 } },
  { id: 'pivot-ruler', chapterId: 'imperial-city', encounterId: 'lou-jian-qiu', isChapterEndCard: false, name: '回轴尺', school: 'blade', glyph: '轴', flavor: '屏转一寸，背侧现隙。', description: '普通斩收招 -2 帧', effect: { attackRecoveryReduction: 2 } },
  { id: 'silent-bowl', chapterId: 'imperial-city', encounterId: 'bai-zhong', isChapterEndCard: false, name: '铜碗止音', school: 'calm', glyph: '碗', flavor: '声引旧处，人走静砖。', description: '武器磨损 -8%', effect: { wearMultiplier: 0.92 } },
  { id: 'desk-side-seal', chapterId: 'imperial-city', encounterId: 'wen-zong-heng', isChapterEndCard: true, name: '案前别印', school: 'calm', glyph: '印', flavor: '避开印面所指，落手夺案。', description: '弹反窗口 +2 帧', effect: { parryWindowBonus: 2 } },
];

export const CHAPTER_FIVE_DRAFT_NODES: readonly StoryDraftNode[] = [
  { id: 'ch5-entry-draft', label: '宫门白绢', requiredFacts: ['imperial-city-arrival'], story: '宫门侧匣藏有三页文书式刀谱，选一页入阵。' },
  { id: 'ch5-after-lu-xun', label: '档房铜笺', requiredFacts: ['archive-bronze-tally'], story: '陆循让开档房，赴旋屏之前整理心诀。' },
  { id: 'ch5-after-lou-jian-qiu', label: '原牒附页', requiredFacts: ['original-dossier'], story: '暂寄改作永销，去藏印殿前再选一诀。' },
];

export const CHAPTER_FIVE_SECRETS: readonly StorySecretDefinition[] = [
  { id: 'ch5-margin-note', name: '档边眉批', glyph: '批', hint: '东廊证人席旁似乎遗落一页旧眉批。', position: { x: 6350, y: 6350 }, requiredFacts: ['archive-bronze-tally'], interactions: 1, radius: 120, steps: ['“暂寄”二字被新墨覆成“永销”，笔迹并非原吏。'], story: '留存眉批线索，获得一枚换签机会。' },
  { id: 'ch5-silent-tile', name: '无纹铜砖', glyph: '静', hint: '藏印殿南侧边缘有一块不响的旧砖。', position: { x: 5580, y: 4100 }, requiredFacts: ['original-dossier'], interactions: 1, radius: 120, steps: ['砖背垫着棉絮——有人曾刻意留过退路。'], story: '记下静砖位置，获得一枚换签机会。' },
];

/** 《皇城》四 Boss 2D 灰盒竖切配置（E02，含形状编码三格 `CampaignGridStepSpec` + 旋屏 `CampaignSwitchSpec`）。 */
export const CHAPTER_FIVE_STORY_SLICE: CampaignStorySliceSpec = {
  fixedCards: CHAPTER_FIVE_FIXED_CARDS,
  draftNodes: CHAPTER_FIVE_DRAFT_NODES,
  secrets: CHAPTER_FIVE_SECRETS,
  graybox: {
    playerStart: { x: 4096, y: 7400 },
    exit: { x: 6500, y: 7400 },
    moveSpeed: 260,
    labels: {
      'palace-entry': '宫门外阶',
      'tile-grid-court': '宫门格阵',
      'screen-archive': '旋屏档房',
      'seal-hall': '藏印殿',
      'dual-seal-desk': '双印案',
      'corridor-refuge': '东廊待证',
      'ferry-road-exit': '赴沉渡宫门',
      'lu-xun': '陆循',
      'lou-jian-qiu': '娄见秋',
      'bai-zhong': '柏钟',
      'wen-zong-heng': '闻宗衡',
    },
    npcSpawns: [
      { id: 'archive-witness', name: '档房书吏', locationId: 'corridor-refuge', position: { x: 6250, y: 5850 }, prerequisiteFacts: ['original-dossier'], lines: ['原牒上标着沉渡，旧案原件就在水边！'] },
    ],
    chapter: {
      id: 'imperial-city',
      map: {
        id: 'imperial-city-graybox-v1',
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
      entryLocationId: 'palace-entry',
      exitLocationId: 'ferry-road-exit',
      initialFacts: ['imperial-city-arrival'],
      locations: [
        { id: 'palace-entry', bounds: { x: 3200, y: 6900, width: 1800, height: 1000 } },
        { id: 'tile-grid-court', bounds: { x: 3000, y: 5700, width: 2300, height: 1200 } },
        { id: 'screen-archive', bounds: { x: 1100, y: 3700, width: 2100, height: 1800 } },
        { id: 'corridor-refuge', bounds: { x: 5600, y: 5100, width: 1500, height: 1800 } },
        { id: 'seal-hall', bounds: { x: 5150, y: 2800, width: 1900, height: 1800 } },
        { id: 'dual-seal-desk', bounds: { x: 3000, y: 600, width: 2200, height: 1950 } },
        { id: 'ferry-road-exit', bounds: { x: 5850, y: 7000, width: 1300, height: 800 } },
      ],
      routes: [
        { id: 'approach-grid', from: 'palace-entry', to: 'tile-grid-court', points: [{ x: 4096, y: 7400 }, { x: 4096, y: 6200 }] },
        { id: 'approach-archive', from: 'tile-grid-court', to: 'screen-archive', points: [{ x: 4096, y: 6200 }, { x: 2200, y: 6200 }, { x: 2200, y: 4550 }] },
        { id: 'approach-seal-hall', from: 'screen-archive', to: 'seal-hall', points: [{ x: 2200, y: 4550 }, { x: 2200, y: 5500 }, { x: 6100, y: 5500 }, { x: 6100, y: 3600 }] },
        { id: 'approach-desk', from: 'seal-hall', to: 'dual-seal-desk', points: [{ x: 6100, y: 3600 }, { x: 6100, y: 4650 }, { x: 4096, y: 4650 }, { x: 4096, y: 1550 }] },
        { id: 'desk-to-refuge', from: 'dual-seal-desk', to: 'corridor-refuge', points: [{ x: 4096, y: 1550 }, { x: 4096, y: 5200 }, { x: 6300, y: 5200 }, { x: 6300, y: 6200 }] },
        { id: 'refuge-to-ferry-exit', from: 'corridor-refuge', to: 'ferry-road-exit', points: [{ x: 6300, y: 6200 }, { x: 6500, y: 7400 }] },
        { id: 'grid-to-refuge', from: 'tile-grid-court', to: 'corridor-refuge', points: [{ x: 4096, y: 6200 }, { x: 6300, y: 6200 }] },
      ],
      checkpoints: [
        { id: 'grid-respite', locationId: 'tile-grid-court', position: { x: 4096, y: 6720 } },
        { id: 'archive-screen-respite', locationId: 'screen-archive', position: { x: 2200, y: 5400 } },
        { id: 'seal-hall-respite', locationId: 'seal-hall', position: { x: 6100, y: 4440 } },
        { id: 'desk-respite', locationId: 'dual-seal-desk', position: { x: 4096, y: 2450 } },
      ],
      dialogues: [
        { id: 'lu-xun-arrival', lines: ['这条命，奏报上早就划掉了。', '看清圆方菱三格封步。'] },
        { id: 'lou-jian-qiu-arrival', lines: ['这张原牒没人准你翻。', '旋屏支点可扳，绕至背侧。'] },
        { id: 'bai-zhong-arrival', lines: ['再响一声，我就知道你在哪儿。'] },
        { id: 'wen-zong-heng-arrival', lines: ['你若举刀，便按举刀的规矩办。'] },
      ],
      moves: [
        { id: 'three-tile-seal', startupFrames: 34, activeFrames: 8, recoveryFrames: 46 },
        { id: 'pivot-screen-push', startupFrames: 32, activeFrames: 8, recoveryFrames: 48 },
        { id: 'bowl-echo-search', startupFrames: 30, activeFrames: 8, recoveryFrames: 48 },
        { id: 'royal-seal-stance', startupFrames: 24, activeFrames: 8, recoveryFrames: 48 },
      ],
      rewards: [
        { id: 'lu-xun-fixed-reward', cardId: 'plain-tile-step', title: '素砖一格' },
        { id: 'lou-jian-qiu-fixed-reward', cardId: 'pivot-ruler', title: '回轴尺' },
        { id: 'bai-zhong-fixed-reward', cardId: 'silent-bowl', title: '铜碗止音' },
        { id: 'wen-zong-heng-fixed-reward', cardId: 'desk-side-seal', title: '案前别印' },
      ],
      outcomes: [
        { id: 'lu-xun-tally', facts: ['archive-bronze-tally'], text: '陆循交出档房铜签，愿听卓烈亲口作证。' },
        { id: 'lou-jian-qiu-dossier', facts: ['original-dossier'], text: '确认「暂寄」变永久销籍，原牒指向北埠沉渡。' },
        { id: 'bai-zhong-log', facts: ['night-patrol-log'], text: '柏钟交出夜巡簿，补签放行记录。' },
        { id: 'wen-zong-heng-warrant', facts: ['audit-warrant', 'sunken-ferry-lead'], text: '闻宗衡签发准查文书，三份文书齐备，赴沉渡核验原件。' },
      ],
      encounters: [
        { id: 'lu-xun', chapterId: 'imperial-city', role: 'mini-boss', locationId: 'tile-grid-court', spawn: { x: 4096, y: 6200 }, trigger: { x: 3500, y: 5900, width: 1200, height: 800 }, approachRouteId: 'approach-grid', prerequisiteFacts: ['imperial-city-arrival'], dialogueId: 'lu-xun-arrival', moveId: 'three-tile-seal', outcomeId: 'lu-xun-tally', rewardId: 'lu-xun-fixed-reward', safeCheckpointId: 'grid-respite' },
        { id: 'lou-jian-qiu', chapterId: 'imperial-city', role: 'mini-boss', locationId: 'screen-archive', spawn: { x: 2200, y: 4550 }, trigger: { x: 1650, y: 4100, width: 1100, height: 950 }, approachRouteId: 'approach-archive', prerequisiteFacts: ['archive-bronze-tally'], dialogueId: 'lou-jian-qiu-arrival', moveId: 'pivot-screen-push', outcomeId: 'lou-jian-qiu-dossier', rewardId: 'lou-jian-qiu-fixed-reward', safeCheckpointId: 'archive-screen-respite' },
        { id: 'bai-zhong', chapterId: 'imperial-city', role: 'mini-boss', locationId: 'seal-hall', spawn: { x: 6100, y: 3600 }, trigger: { x: 5550, y: 3200, width: 1100, height: 950 }, approachRouteId: 'approach-seal-hall', prerequisiteFacts: ['original-dossier'], dialogueId: 'bai-zhong-arrival', moveId: 'bowl-echo-search', outcomeId: 'bai-zhong-log', rewardId: 'bai-zhong-fixed-reward', safeCheckpointId: 'seal-hall-respite' },
        { id: 'wen-zong-heng', chapterId: 'imperial-city', role: 'boss', locationId: 'dual-seal-desk', spawn: { x: 4096, y: 1550 }, trigger: { x: 3500, y: 1100, width: 1200, height: 950 }, approachRouteId: 'approach-desk', prerequisiteFacts: ['night-patrol-log'], dialogueId: 'wen-zong-heng-arrival', moveId: 'royal-seal-stance', outcomeId: 'wen-zong-heng-warrant', rewardId: 'wen-zong-heng-fixed-reward', safeCheckpointId: 'desk-respite' },
      ],
    },
  },
  gates: [
    { id: 'archive-bronze-gate', label: '档房铜闸', bounds: { x: 5520, y: 6020, width: 60, height: 360 }, openWhenFacts: ['archive-bronze-tally'], closedHint: '须先过宫门格阵取档房铜签。' },
    { id: 'palace-exit-gate', label: '宫门北闸', bounds: { x: 6260, y: 6900, width: 480, height: 60 }, openWhenFacts: ['audit-warrant'], closedHint: '须先取得闻宗衡签发的准查文书。' },
  ],
  gridSpecs: [
    {
      encounterId: 'lu-xun',
      cycleFrames: 90,
      cells: [
        { id: 'tile-circle', label: '圆格', shape: 'circle', bounds: { x: 3640, y: 6080, width: 180, height: 180 } },
        { id: 'tile-square', label: '方格', shape: 'square', bounds: { x: 4006, y: 6320, width: 180, height: 160 } },
        { id: 'tile-diamond', label: '菱格', shape: 'diamond', bounds: { x: 4370, y: 6080, width: 180, height: 180 } },
      ],
      activeSequence: [0, 1, 2],
    },
  ],
  switches: [
    {
      id: 'rotate-screen-axis', encounterId: 'lou-jian-qiu', label: '旋屏支点',
      position: { x: 1780, y: 4720 }, radius: 130, initialDiverted: false,
      primaryHazardIds: [9851], divertedHazardIds: [9852],
      primaryGateBounds: { x: 2450, y: 4200, width: 50, height: 220 },
      divertedGateBounds: { x: 1880, y: 4200, width: 50, height: 220 },
    },
  ],
  combatSpecs: [
    {
      encounterId: 'lu-xun', weaponId: 'spear',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'spear', attacks: [{ id: 'three-tile-seal', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 50, moveSpeed: 180, weaponAttackRange: 80, weaponAttackArcDegrees: 78, alertRadius: 480 },
      hazardSpecs: [],
      disarmText: '陆循收枪递上档房铜签，愿听活着的卓烈亲口作证。',
    },
    {
      encounterId: 'lou-jian-qiu', weaponId: 'short_knife',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'short_knife', attacks: [{ id: 'pivot-screen-push', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 48 }], attackCooldownFrames: 50, moveSpeed: 180, weaponAttackRange: 62, weaponAttackArcDegrees: 96, alertRadius: 480 },
      hazardSpecs: [
        { id: 9851, label: '前屏截影', bounds: { x: 1960, y: 4050, width: 460, height: 80 }, dormantFrames: 90, warningFrames: 45, activeFrames: 26 },
        { id: 9852, label: '侧屏截影', bounds: { x: 1400, y: 4050, width: 320, height: 80 }, dormantFrames: 90, warningFrames: 45, activeFrames: 26 },
      ],
      disarmText: '旋屏回轴，娄见秋交出标注沉渡的原牒。',
    },
    {
      encounterId: 'bai-zhong', weaponId: 'long_saber',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'long_saber', attacks: [{ id: 'bowl-echo-search', telegraphFrames: 30, activeFrames: 8, recoveryFrames: 48 }], attackCooldownFrames: 50, moveSpeed: 185, weaponAttackRange: 68, weaponAttackArcDegrees: 102, alertRadius: 480 },
      hazardSpecs: [{ id: 9871, label: '铜砖响纹', bounds: { x: 5820, y: 3820, width: 520, height: 110 }, dormantFrames: 105, warningFrames: 45, activeFrames: 26 }],
      disarmText: '柏钟交出夜巡簿并补签放行记录。',
    },
    {
      encounterId: 'wen-zong-heng', weaponId: 'heavy_saber',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG, type: 'boss', weaponId: 'heavy_saber', canDefend: true, canParry: true, chainAttacks: true,
        attacks: [
          { id: 'seal-check', telegraphFrames: 22, activeFrames: 6, recoveryFrames: 18 },
          { id: 'royal-seal-stance', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 48 },
        ],
        attackCooldownFrames: 46, moveSpeed: 185, weaponAttackRange: 78, weaponAttackArcDegrees: 120, alertRadius: 540,
      },
      hazardSpecs: [],
      disarmText: '闻宗衡放下御印签发准查文书，三份文书齐备，直指沉渡。',
    },
  ],
  nextChapterHint: { chapterId: 'sunken-ferry', title: '沉渡', reason: '原牒、夜巡簿与准查文书齐备，前往沉渡核验二十年前水灾原件。' },
};
