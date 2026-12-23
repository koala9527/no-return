import { BASIC_ENEMY_CONFIG } from './enemy-config';
import type { CampaignStorySliceSpec } from '@/gameplay/level/campaign-encounter-runtime';
import type {
  ChapterFixedCardDefinition,
  StoryDraftNode,
  StorySecretDefinition,
} from './chapter-one-cards';

export const CHAPTER_SIX_FIXED_CARDS: readonly ChapterFixedCardDefinition[] = [
  { id: 'shore-notch', chapterId: 'sunken-ferry', encounterId: 'qiao-lan', isChapterEndCard: false, name: '靠岸刻线', school: 'wind', glyph: '泊', flavor: '对齐泊线，卡住缆柄。', description: '闪避冷却 -2 帧', effect: { dodgeCooldownReduction: 2 } },
  { id: 'still-flow-stele', chapterId: 'sunken-ferry', encounterId: 'xin-hui-lan', isChapterEndCard: false, name: '碑后静流', school: 'calm', glyph: '碑', flavor: '断碑遮涌，浅埂自现。', description: '格挡移速系数 +0.08', effect: { blockMoveBonus: 0.08 } },
  { id: 'reed-tag-gap', chapterId: 'sunken-ferry', encounterId: 'su-wei', isChapterEndCard: false, name: '芦签留隙', school: 'wind', glyph: '芦', flavor: '松浮标处总留一口生路。', description: '闪避速度 +6%', effect: { dodgeSpeedMultiplier: 1.06 } },
  { id: 'three-tide-ruler', chapterId: 'sunken-ferry', encounterId: 'cui-bo-zhou', isChapterEndCard: true, name: '潮尺三挡', school: 'wind', glyph: '潮', flavor: '低中高三档，高岸永不沉。', description: '行走速度 +8%', effect: { moveMultiplier: 1.08 } },
];

export const CHAPTER_SIX_DRAFT_NODES: readonly StoryDraftNode[] = [
  { id: 'ch6-entry-draft', label: '渡牌初诀', requiredFacts: ['sunken-ferry-arrival'], story: '浸水渡牌下压着三页行诀，先选一页登船。' },
  { id: 'ch6-after-qiao-lan', label: '缆桩余页', requiredFacts: ['ferry-docked'], story: '渡船稳泊，前往断碑闸前再择一诀。' },
  { id: 'ch6-after-xin-hui-lan', label: '闸口旧笺', requiredFacts: ['sluice-handcopy'], story: '手抄证明死数比涨水早半日，赴芦网前可再选一次。' },
];

export const CHAPTER_SIX_SECRETS: readonly StorySecretDefinition[] = [
  { id: 'ch6-early-date-mark', name: '旧闸水痕', glyph: '痕', hint: '高岸石缝留着一条高出涨水线的旧刻痕。', position: { x: 6350, y: 6350 }, requiredFacts: ['sluice-handcopy'], interactions: 1, radius: 120, steps: ['刻痕旁标注的日期，比对外公布早了半日。'], story: '收好水痕记录，获得一枚换签机会。' },
  { id: 'ch6-loose-buoy', name: '松浮标绳', glyph: '标', hint: '芦网浮排南侧系着一只未打死结的浮标。', position: { x: 5580, y: 4100 }, requiredFacts: ['sluice-handcopy'], interactions: 1, radius: 120, steps: ['有人悄悄松开一格网口，替女儿留着船路。'], story: '获得一枚换签机会。' },
];

/** 《沉渡》四 Boss 2D 灰盒竖切配置（E03，含三潮改岸机关 `CampaignTideSpec`）。 */
export const CHAPTER_SIX_STORY_SLICE: CampaignStorySliceSpec = {
  fixedCards: CHAPTER_SIX_FIXED_CARDS,
  draftNodes: CHAPTER_SIX_DRAFT_NODES,
  secrets: CHAPTER_SIX_SECRETS,
  graybox: {
    playerStart: { x: 4096, y: 7400 },
    exit: { x: 6500, y: 7400 },
    moveSpeed: 260,
    labels: {
      'ferry-entry': '渡口跳台',
      'cable-boat': '横缆船',
      'broken-stele-sluice': '断碑闸',
      'reed-net-raft': '芦网浮排',
      'tide-ruler-shrine': '潮尺石龛',
      'high-bank-refuge': '高岸避水台',
      'paper-city-exit': '赴纸城水口',
      'qiao-lan': '乔缆',
      'xin-hui-lan': '辛回澜',
      'su-wei': '苏苇',
      'cui-bo-zhou': '崔泊舟',
    },
    npcSpawns: [
      { id: 'ferry-witness', name: '渡口老客', locationId: 'high-bank-refuge', position: { x: 6250, y: 5850 }, prerequisiteFacts: ['su-wei-claim-signed'], lines: ['那三日涨水是真的，死数却早早写好了！'] },
    ],
    chapter: {
      id: 'sunken-ferry',
      map: {
        id: 'sunken-ferry-graybox-v1',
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
      entryLocationId: 'ferry-entry',
      exitLocationId: 'paper-city-exit',
      initialFacts: ['sunken-ferry-arrival'],
      locations: [
        { id: 'ferry-entry', bounds: { x: 3200, y: 6900, width: 1800, height: 1000 } },
        { id: 'cable-boat', bounds: { x: 3000, y: 5700, width: 2300, height: 1200 } },
        { id: 'broken-stele-sluice', bounds: { x: 1100, y: 3700, width: 2100, height: 1800 } },
        { id: 'high-bank-refuge', bounds: { x: 5600, y: 5100, width: 1500, height: 1800 } },
        { id: 'reed-net-raft', bounds: { x: 5150, y: 2800, width: 1900, height: 1800 } },
        { id: 'tide-ruler-shrine', bounds: { x: 3000, y: 600, width: 2200, height: 1950 } },
        { id: 'paper-city-exit', bounds: { x: 5850, y: 7000, width: 1300, height: 800 } },
      ],
      routes: [
        { id: 'approach-cable', from: 'ferry-entry', to: 'cable-boat', points: [{ x: 4096, y: 7400 }, { x: 4096, y: 6200 }] },
        { id: 'approach-sluice', from: 'cable-boat', to: 'broken-stele-sluice', points: [{ x: 4096, y: 6200 }, { x: 2200, y: 6200 }, { x: 2200, y: 4550 }] },
        { id: 'approach-reed', from: 'broken-stele-sluice', to: 'reed-net-raft', points: [{ x: 2200, y: 4550 }, { x: 2200, y: 5500 }, { x: 6100, y: 5500 }, { x: 6100, y: 3600 }] },
        { id: 'approach-tide', from: 'reed-net-raft', to: 'tide-ruler-shrine', points: [{ x: 6100, y: 3600 }, { x: 6100, y: 4650 }, { x: 4096, y: 4650 }, { x: 4096, y: 1550 }] },
        { id: 'tide-to-refuge', from: 'tide-ruler-shrine', to: 'high-bank-refuge', points: [{ x: 4096, y: 1550 }, { x: 4096, y: 5200 }, { x: 6300, y: 5200 }, { x: 6300, y: 6200 }] },
        { id: 'refuge-to-paper-exit', from: 'high-bank-refuge', to: 'paper-city-exit', points: [{ x: 6300, y: 6200 }, { x: 6500, y: 7400 }] },
        { id: 'cable-to-refuge', from: 'cable-boat', to: 'high-bank-refuge', points: [{ x: 4096, y: 6200 }, { x: 6300, y: 6200 }] },
      ],
      checkpoints: [
        { id: 'cable-respite', locationId: 'cable-boat', position: { x: 4096, y: 6720 } },
        { id: 'sluice-respite', locationId: 'broken-stele-sluice', position: { x: 2200, y: 5400 } },
        { id: 'reed-respite', locationId: 'reed-net-raft', position: { x: 6100, y: 4440 } },
        { id: 'tide-respite', locationId: 'tide-ruler-shrine', position: { x: 4096, y: 2450 } },
      ],
      dialogues: [
        { id: 'qiao-lan-arrival', lines: ['名册上没有的船客，得等。'] },
        { id: 'xin-hui-lan-arrival', lines: ['开闸的时候，我就在这儿。'] },
        { id: 'su-wei-arrival', lines: ['我女儿的名字在碑上，人还在。'] },
        { id: 'cui-bo-zhou-arrival', lines: ['那三日，从来没完。', '低中高三潮之间，高岸永不沉。'] },
      ],
      moves: [
        { id: 'cable-drift-swing', startupFrames: 34, activeFrames: 8, recoveryFrames: 46 },
        { id: 'stele-surge-split', startupFrames: 32, activeFrames: 8, recoveryFrames: 48 },
        { id: 'reed-net-close', startupFrames: 32, activeFrames: 8, recoveryFrames: 46 },
        { id: 'three-tide-shift', startupFrames: 26, activeFrames: 8, recoveryFrames: 48 },
      ],
      rewards: [
        { id: 'qiao-lan-fixed-reward', cardId: 'shore-notch', title: '靠岸刻线' },
        { id: 'xin-hui-lan-fixed-reward', cardId: 'still-flow-stele', title: '碑后静流' },
        { id: 'su-wei-fixed-reward', cardId: 'reed-tag-gap', title: '芦签留隙' },
        { id: 'cui-bo-zhou-fixed-reward', cardId: 'three-tide-ruler', title: '潮尺三挡' },
      ],
      outcomes: [
        { id: 'qiao-lan-dock', facts: ['ferry-docked'], text: '乔缆稳泊渡船，指出开闸人辛回澜。' },
        { id: 'xin-hui-lan-copy', facts: ['sluice-handcopy'], text: '手抄证明死数比涨水早半日。' },
        { id: 'su-wei-claim', facts: ['su-wei-claim-signed'], text: '苏苇签下自己的认领纸，留船给自愿赴会者。' },
        { id: 'cui-bo-zhou-clasp', facts: ['three-day-ledger', 'paper-city-copper-clasp', 'paper-city-lead'], text: '崔泊舟交出三日借名旧册与铜扣，开启纸城入口。' },
      ],
      encounters: [
        { id: 'qiao-lan', chapterId: 'sunken-ferry', role: 'mini-boss', locationId: 'cable-boat', spawn: { x: 4096, y: 6200 }, trigger: { x: 3500, y: 5900, width: 1200, height: 800 }, approachRouteId: 'approach-cable', prerequisiteFacts: ['sunken-ferry-arrival'], dialogueId: 'qiao-lan-arrival', moveId: 'cable-drift-swing', outcomeId: 'qiao-lan-dock', rewardId: 'qiao-lan-fixed-reward', safeCheckpointId: 'cable-respite' },
        { id: 'xin-hui-lan', chapterId: 'sunken-ferry', role: 'mini-boss', locationId: 'broken-stele-sluice', spawn: { x: 2200, y: 4550 }, trigger: { x: 1650, y: 4100, width: 1100, height: 950 }, approachRouteId: 'approach-sluice', prerequisiteFacts: ['ferry-docked'], dialogueId: 'xin-hui-lan-arrival', moveId: 'stele-surge-split', outcomeId: 'xin-hui-lan-copy', rewardId: 'xin-hui-lan-fixed-reward', safeCheckpointId: 'sluice-respite' },
        { id: 'su-wei', chapterId: 'sunken-ferry', role: 'mini-boss', locationId: 'reed-net-raft', spawn: { x: 6100, y: 3600 }, trigger: { x: 5550, y: 3200, width: 1100, height: 950 }, approachRouteId: 'approach-reed', prerequisiteFacts: ['sluice-handcopy'], dialogueId: 'su-wei-arrival', moveId: 'reed-net-close', outcomeId: 'su-wei-claim', rewardId: 'su-wei-fixed-reward', safeCheckpointId: 'reed-respite' },
        { id: 'cui-bo-zhou', chapterId: 'sunken-ferry', role: 'boss', locationId: 'tide-ruler-shrine', spawn: { x: 4096, y: 1550 }, trigger: { x: 3500, y: 1100, width: 1200, height: 950 }, approachRouteId: 'approach-tide', prerequisiteFacts: ['su-wei-claim-signed'], dialogueId: 'cui-bo-zhou-arrival', moveId: 'three-tide-shift', outcomeId: 'cui-bo-zhou-clasp', rewardId: 'cui-bo-zhou-fixed-reward', safeCheckpointId: 'tide-respite' },
      ],
    },
  },
  gates: [
    { id: 'sluice-bank-gate', label: '断碑闸门', bounds: { x: 5520, y: 6020, width: 60, height: 360 }, openWhenFacts: ['sluice-handcopy'], closedHint: '须先过断碑闸取得开闸时刻手抄。' },
    { id: 'copper-clasp-exit-gate', label: '纸城铜扣闸', bounds: { x: 6260, y: 6900, width: 480, height: 60 }, openWhenFacts: ['paper-city-copper-clasp'], closedHint: '须先得崔泊舟交出潮尺铜扣。' },
  ],
  tideSpecs: [
    {
      encounterId: 'cui-bo-zhou',
      cycleFrames: 180,
      levels: ['low', 'mid', 'high'],
      floodBoundsByLevel: {
        low: [{ x: 3200, y: 1900, width: 1780, height: 120 }],
        mid: [{ x: 3200, y: 1750, width: 1780, height: 270 }],
        high: [{ x: 3200, y: 1620, width: 1780, height: 400 }],
      },
      highBankZones: [
        { id: 'north-high-bank', label: '北高岸', bounds: { x: 3500, y: 920, width: 1180, height: 300 } },
        { id: 'east-high-bank', label: '东石龛台', bounds: { x: 4680, y: 1220, width: 320, height: 300 } },
      ],
    },
  ],
  combatSpecs: [
    {
      encounterId: 'qiao-lan', weaponId: 'long_saber',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'long_saber', attacks: [{ id: 'cable-drift-swing', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 50, moveSpeed: 175, weaponAttackRange: 68, weaponAttackArcDegrees: 102, alertRadius: 480 },
      hazardSpecs: [{ id: 9901, label: '甩缆区', bounds: { x: 3560, y: 6360, width: 1080, height: 70 }, dormantFrames: 110, warningFrames: 45, activeFrames: 24 }],
      disarmText: '乔缆泊稳渡船，指出开闸人就在断碑闸。',
    },
    {
      encounterId: 'xin-hui-lan', weaponId: 'spear',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'spear', attacks: [{ id: 'stele-surge-split', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 48 }], attackCooldownFrames: 50, moveSpeed: 180, weaponAttackRange: 80, weaponAttackArcDegrees: 80, alertRadius: 480 },
      hazardSpecs: [{ id: 9921, label: '推流带', bounds: { x: 1460, y: 4200, width: 520, height: 90 }, dormantFrames: 100, warningFrames: 45, activeFrames: 28 }],
      disarmText: '辛回澜交出开闸手抄，证实死数早于涨水半日。',
    },
    {
      encounterId: 'su-wei', weaponId: 'short_knife',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'short_knife', attacks: [{ id: 'reed-net-close', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 48, moveSpeed: 185, weaponAttackRange: 60, weaponAttackArcDegrees: 96, alertRadius: 480 },
      hazardSpecs: [{ id: 9941, label: '芦网收束', bounds: { x: 5640, y: 3820, width: 920, height: 90 }, dormantFrames: 105, warningFrames: 45, activeFrames: 26 }],
      disarmText: '苏苇签下自己的认领纸，留渡船予自愿赴会者。',
    },
    {
      encounterId: 'cui-bo-zhou', weaponId: 'heavy_saber',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG, type: 'boss', weaponId: 'heavy_saber', canDefend: true, canParry: true, chainAttacks: true,
        attacks: [
          { id: 'tide-check', telegraphFrames: 24, activeFrames: 6, recoveryFrames: 18 },
          { id: 'three-tide-shift', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 48 },
        ],
        attackCooldownFrames: 46, moveSpeed: 180, weaponAttackRange: 76, weaponAttackArcDegrees: 118, alertRadius: 540,
      },
      hazardSpecs: [],
      disarmText: '崔泊舟交出三日借名旧册与续期印铜扣，开启通往纸城之路。',
    },
  ],
  nextChapterHint: { chapterId: 'paper-city', title: '纸城', reason: '三日借名旧册到手，持潮尺铜扣前往纸城合验底联。' },
};
