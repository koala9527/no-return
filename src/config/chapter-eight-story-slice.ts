import { BASIC_ENEMY_CONFIG } from './enemy-config';
import type { CampaignStorySliceSpec } from '@/gameplay/level/campaign-encounter-runtime';
import type {
  ChapterFixedCardDefinition,
  StoryDraftNode,
  StorySecretDefinition,
} from './chapter-one-cards';

export const CHAPTER_EIGHT_FIXED_CARDS: readonly ChapterFixedCardDefinition[] = [
  { id: 'cracked-salt-step', chapterId: 'red-salt', encounterId: 'shi-li', isChapterEndCard: false, name: '裂盐轻步', school: 'wind', glyph: '盐', flavor: '踏连通木桩边，避开塌陷软盐。', description: '闪避冷却 -2 帧', effect: { dodgeCooldownReduction: 2 } },
  { id: 'dry-bank-blade', chapterId: 'red-salt', encounterId: 'tian-leng', isChapterEndCard: false, name: '燥岸藏刃', school: 'blade', glyph: '燥', flavor: '留干岸引敌踩晶，慢收即破。', description: '普通斩收招 -2 帧', effect: { attackRecoveryReduction: 2 } },
  { id: 'three-stop-hook', chapterId: 'red-salt', encounterId: 'ge-huang', isChapterEndCard: false, name: '三口升钩', school: 'blade', glyph: '升', flavor: '井斗三停口，侧梯永不通堵。', description: '攻击距离 +8 像素', effect: { reachBonus: 8 } },
  { id: 'scale-old-edge', chapterId: 'red-salt', encounterId: 'shao-ting', isChapterEndCard: true, name: '秤架旧锋', school: 'calm', glyph: '秤', flavor: '三耗其重锋，仓门自开。', description: '武器磨损 -12%', effect: { wearMultiplier: 0.88 } },
];

export const CHAPTER_EIGHT_DRAFT_NODES: readonly StoryDraftNode[] = [
  { id: 'ch8-entry-draft', label: '盐滩初诀', requiredFacts: ['red-salt-arrival'], story: '井架木桩旁绑着三页行诀，择一前行。' },
  { id: 'ch8-after-shi-li', label: '工牌余页', requiredFacts: ['wet-tally-recovered'], story: '湿工牌到手，往晶槽过秤前再择一诀。' },
  { id: 'ch8-after-tian-leng', label: '副账残笺', requiredFacts: ['scale-copy-ledger'], story: '副账证实粮入邵廷仓，赴升斗前再择一次。' },
];

export const CHAPTER_EIGHT_SECRETS: readonly StorySecretDefinition[] = [
  { id: 'ch8-tenfold-tally', name: '十倍粮筹', glyph: '筹', hint: '盐滩干桩东端藏着一枚浸盐的旧粮筹。', position: { x: 4680, y: 6320 }, requiredFacts: ['wet-tally-recovered'], interactions: 1, radius: 120, steps: ['拨下的十倍赈粮，在工簿里只记了十分之一。'], story: '收好粮筹证据，获得一枚换签机会。' },
  { id: 'ch8-side-ladder-mark', name: '防卡梯刻', glyph: '梯', hint: '升斗侧梯底级刻着工匠留下的检修逃生箭。', position: { x: 6420, y: 3180 }, requiredFacts: ['scale-copy-ledger'], interactions: 1, radius: 120, steps: ['即便斗链停死，侧梯也能直通后门。'], story: '获得一枚换签机会。' },
];

/** 《赤盐》四 Boss 2D 灰盒竖切配置（F02，含三停口升斗开关与恒通抗卡死侧梯）。 */
export const CHAPTER_EIGHT_STORY_SLICE: CampaignStorySliceSpec = {
  fixedCards: CHAPTER_EIGHT_FIXED_CARDS,
  draftNodes: CHAPTER_EIGHT_DRAFT_NODES,
  secrets: CHAPTER_EIGHT_SECRETS,
  graybox: {
    playerStart: { x: 4096, y: 7400 },
    exit: { x: 6500, y: 7400 },
    moveSpeed: 260,
    labels: {
      'salt-entry': '盐井口',
      'salt-flat-stakes': '盐滩木桩',
      'crystal-trough': '晶槽过秤处',
      'hoist-bucket-shaft': '三口升斗',
      'scale-granary': '秤仓',
      'split-pass-exit': '赴裂关山道',
      'shi-li': '石砾',
      'tian-leng': '田棱',
      'ge-huang': '葛簧',
      'shao-ting': '邵廷',
    },
    npcSpawns: [
      { id: 'salt-worker', name: '老盐工', locationId: 'salt-flat-stakes', position: { x: 3420, y: 6180 }, prerequisiteFacts: ['wet-tally-recovered'], lines: ['工簿上写死了的名字，可粮一直按活人十倍拨呢。'] },
    ],
    chapter: {
      id: 'red-salt',
      map: {
        id: 'red-salt-graybox-v1',
        worldBounds: { x: 0, y: 0, width: 8192, height: 8192 },
        actorRadius: 22,
        collisions: [
          { x: 3000, y: 6500, width: 876, height: 60 }, { x: 4316, y: 6500, width: 984, height: 60 },
          { x: 1200, y: 3800, width: 1850, height: 60 }, { x: 1200, y: 3800, width: 60, height: 1550 },
          { x: 2990, y: 3800, width: 60, height: 1550 }, { x: 1200, y: 5290, width: 830, height: 60 },
          { x: 2370, y: 5290, width: 680, height: 60 },
          { x: 5250, y: 2900, width: 1020, height: 60 }, { x: 6570, y: 2900, width: 330, height: 60 }, { x: 5250, y: 2900, width: 60, height: 1500 },
          { x: 6840, y: 2900, width: 60, height: 1500 }, { x: 5250, y: 4340, width: 680, height: 60 },
          { x: 6270, y: 4340, width: 630, height: 60 },
          { x: 3050, y: 700, width: 2090, height: 60 }, { x: 3050, y: 700, width: 60, height: 1700 },
          { x: 5080, y: 700, width: 60, height: 1700 }, { x: 3050, y: 2340, width: 876, height: 60 },
          { x: 4266, y: 2340, width: 874, height: 60 },
        ],
        hazards: [],
      },
      entryLocationId: 'salt-entry',
      exitLocationId: 'split-pass-exit',
      initialFacts: ['red-salt-arrival'],
      locations: [
        { id: 'salt-entry', bounds: { x: 3200, y: 6900, width: 1800, height: 1000 } },
        { id: 'salt-flat-stakes', bounds: { x: 3000, y: 5700, width: 2300, height: 1200 } },
        { id: 'crystal-trough', bounds: { x: 1100, y: 3700, width: 2100, height: 1800 } },
        { id: 'hoist-bucket-shaft', bounds: { x: 5150, y: 2800, width: 1900, height: 1800 } },
        { id: 'scale-granary', bounds: { x: 3000, y: 600, width: 2200, height: 1950 } },
        { id: 'split-pass-exit', bounds: { x: 5850, y: 7000, width: 1300, height: 800 } },
      ],
      routes: [
        { id: 'approach-stakes', from: 'salt-entry', to: 'salt-flat-stakes', points: [{ x: 4096, y: 7400 }, { x: 4096, y: 6200 }] },
        { id: 'approach-trough', from: 'salt-flat-stakes', to: 'crystal-trough', points: [{ x: 4096, y: 6200 }, { x: 2200, y: 6200 }, { x: 2200, y: 4550 }] },
        { id: 'approach-hoist', from: 'crystal-trough', to: 'hoist-bucket-shaft', points: [{ x: 2200, y: 4550 }, { x: 2200, y: 5500 }, { x: 6100, y: 5500 }, { x: 6100, y: 3600 }] },
        { id: 'approach-granary', from: 'hoist-bucket-shaft', to: 'scale-granary', points: [{ x: 6100, y: 3600 }, { x: 6100, y: 4650 }, { x: 4096, y: 4650 }, { x: 4096, y: 1550 }] },
        { id: 'side-ladder-bypass', from: 'hoist-bucket-shaft', to: 'scale-granary', points: [{ x: 6420, y: 3600 }, { x: 6420, y: 2600 }, { x: 4096, y: 2600 }, { x: 4096, y: 1550 }] },
        { id: 'granary-to-pass-exit', from: 'scale-granary', to: 'split-pass-exit', points: [{ x: 4096, y: 1550 }, { x: 4096, y: 5200 }, { x: 6500, y: 5200 }, { x: 6500, y: 7400 }] },
      ],
      checkpoints: [
        { id: 'stakes-respite', locationId: 'salt-flat-stakes', position: { x: 4096, y: 6720 } },
        { id: 'trough-respite', locationId: 'crystal-trough', position: { x: 2200, y: 5400 } },
        { id: 'hoist-respite', locationId: 'hoist-bucket-shaft', position: { x: 6100, y: 4440 } },
        { id: 'granary-respite', locationId: 'scale-granary', position: { x: 4096, y: 2450 } },
      ],
      dialogues: [
        { id: 'shi-li-arrival', lines: ['你也要我报个早就死了的名？'] },
        { id: 'tian-leng-arrival', lines: ['上头有账，我只管这口槽。'] },
        { id: 'ge-huang-arrival', lines: ['井斗只认停口，手伸回来。'] },
        { id: 'shao-ting-arrival', lines: ['开了这仓，你拿什么填后面的账？', '秤架三耗，崩架之时便是开仓之机。'] },
      ],
      moves: [
        { id: 'salt-crust-crack', startupFrames: 34, activeFrames: 8, recoveryFrames: 46 },
        { id: 'brine-blade-lock', startupFrames: 32, activeFrames: 8, recoveryFrames: 48 },
        { id: 'hoist-stop-shift', startupFrames: 32, activeFrames: 8, recoveryFrames: 46 },
        { id: 'scale-rack-triple', startupFrames: 26, activeFrames: 8, recoveryFrames: 48 },
      ],
      rewards: [
        { id: 'shi-li-fixed-reward', cardId: 'cracked-salt-step', title: '裂盐轻步' },
        { id: 'tian-leng-fixed-reward', cardId: 'dry-bank-blade', title: '燥岸藏刃' },
        { id: 'ge-huang-fixed-reward', cardId: 'three-stop-hook', title: '三口升钩' },
        { id: 'shao-ting-fixed-reward', cardId: 'scale-old-edge', title: '秤架旧锋' },
      ],
      outcomes: [
        { id: 'shi-li-tally', facts: ['wet-tally-recovered'], text: '拿回湿工牌，显示拨粮是实发十倍，指向过秤人田棱。' },
        { id: 'tian-leng-ledger', facts: ['scale-copy-ledger'], text: '田棱交过秤副账，证实粮入邵廷之仓。' },
        { id: 'ge-huang-hoist', facts: ['granary-backdoor-open'], text: '葛簧转动升斗，侧梯与后门一并打开。' },
        { id: 'shao-ting-granary', facts: ['granary-opened', 'master-original-signature', 'split-pass-lead'], text: '邵廷开仓放粮，交历年续粮凭与师父最初署名，指引裂关分路送证。' },
      ],
      encounters: [
        { id: 'shi-li', chapterId: 'red-salt', role: 'mini-boss', locationId: 'salt-flat-stakes', spawn: { x: 4096, y: 6200 }, trigger: { x: 3500, y: 5900, width: 1200, height: 800 }, approachRouteId: 'approach-stakes', prerequisiteFacts: ['red-salt-arrival'], dialogueId: 'shi-li-arrival', moveId: 'salt-crust-crack', outcomeId: 'shi-li-tally', rewardId: 'shi-li-fixed-reward', safeCheckpointId: 'stakes-respite' },
        { id: 'tian-leng', chapterId: 'red-salt', role: 'mini-boss', locationId: 'crystal-trough', spawn: { x: 2200, y: 4550 }, trigger: { x: 1650, y: 4100, width: 1100, height: 950 }, approachRouteId: 'approach-trough', prerequisiteFacts: ['wet-tally-recovered'], dialogueId: 'tian-leng-arrival', moveId: 'brine-blade-lock', outcomeId: 'tian-leng-ledger', rewardId: 'tian-leng-fixed-reward', safeCheckpointId: 'trough-respite' },
        { id: 'ge-huang', chapterId: 'red-salt', role: 'mini-boss', locationId: 'hoist-bucket-shaft', spawn: { x: 6100, y: 3600 }, trigger: { x: 5550, y: 3200, width: 1100, height: 950 }, approachRouteId: 'approach-hoist', prerequisiteFacts: ['scale-copy-ledger'], dialogueId: 'ge-huang-arrival', moveId: 'hoist-stop-shift', outcomeId: 'ge-huang-hoist', rewardId: 'ge-huang-fixed-reward', safeCheckpointId: 'hoist-respite' },
        { id: 'shao-ting', chapterId: 'red-salt', role: 'boss', locationId: 'scale-granary', spawn: { x: 4096, y: 1550 }, trigger: { x: 3500, y: 1100, width: 1200, height: 950 }, approachRouteId: 'approach-granary', prerequisiteFacts: ['granary-backdoor-open'], dialogueId: 'shao-ting-arrival', moveId: 'scale-rack-triple', outcomeId: 'shao-ting-granary', rewardId: 'shao-ting-fixed-reward', safeCheckpointId: 'granary-respite' },
      ],
    },
  },
  gates: [
    { id: 'granary-backdoor-gate', label: '秤仓后门', bounds: { x: 3876, y: 2340, width: 440, height: 60 }, openWhenFacts: ['granary-backdoor-open'], closedHint: '须先过三口升斗打开秤仓后门。' },
    { id: 'split-pass-exit-gate', label: '裂关山口闸', bounds: { x: 6260, y: 6900, width: 480, height: 60 }, openWhenFacts: ['split-pass-lead'], closedHint: '须先开仓拿到历年续粮凭与师父署名。' },
  ],
  switches: [
    {
      id: 'hoist-stop-lever',
      encounterId: 'ge-huang',
      label: '三口升斗停口柄',
      position: { x: 5720, y: 3760 },
      radius: 90,
      initialDiverted: false,
      primaryHazardIds: [10241],
      divertedHazardIds: [10242],
    },
  ],
  combatSpecs: [
    {
      encounterId: 'shi-li', weaponId: 'heavy_saber',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'heavy_saber', attacks: [{ id: 'salt-crust-crack', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 50, moveSpeed: 175, weaponAttackRange: 72, weaponAttackArcDegrees: 108, alertRadius: 480 },
      hazardSpecs: [{ id: 10201, label: '盐壳裂环', bounds: { x: 3560, y: 6360, width: 1080, height: 70 }, dormantFrames: 110, warningFrames: 45, activeFrames: 24 }],
      disarmText: '石砾交出湿工牌，指明过秤人就在晶槽。',
    },
    {
      encounterId: 'tian-leng', weaponId: 'long_saber',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'long_saber', attacks: [{ id: 'brine-blade-lock', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 48 }], attackCooldownFrames: 50, moveSpeed: 180, weaponAttackRange: 68, weaponAttackArcDegrees: 100, alertRadius: 480 },
      hazardSpecs: [{ id: 10221, label: '盐浆结晶区', bounds: { x: 1460, y: 4220, width: 520, height: 80 }, dormantFrames: 100, warningFrames: 45, activeFrames: 26 }],
      disarmText: '田棱交出过秤副账，证实余粮全在邵廷仓内。',
    },
    {
      encounterId: 'ge-huang', weaponId: 'spear',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'spear', attacks: [{ id: 'hoist-stop-shift', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 48, moveSpeed: 182, weaponAttackRange: 78, weaponAttackArcDegrees: 84, alertRadius: 480 },
      hazardSpecs: [
        { id: 10241, label: '上口升斗', bounds: { x: 5640, y: 3820, width: 420, height: 80 }, dormantFrames: 105, warningFrames: 45, activeFrames: 24 },
        { id: 10242, label: '下口升斗', bounds: { x: 6140, y: 3820, width: 420, height: 80 }, dormantFrames: 105, warningFrames: 45, activeFrames: 24 },
      ],
      disarmText: '葛簧稳住井斗，留出侧梯与后门通路。',
    },
    {
      encounterId: 'shao-ting', weaponId: 'heavy_saber',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG, type: 'boss', weaponId: 'heavy_saber', canDefend: true, canParry: true, chainAttacks: true,
        attacks: [
          { id: 'rack-impact', telegraphFrames: 24, activeFrames: 6, recoveryFrames: 18 },
          { id: 'scale-rack-triple', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 48 },
        ],
        attackCooldownFrames: 46, moveSpeed: 178, weaponAttackRange: 76, weaponAttackArcDegrees: 118, alertRadius: 540,
      },
      hazardSpecs: [{ id: 10261, label: '秤石砸落区', bounds: { x: 3560, y: 1760, width: 1080, height: 80 }, dormantFrames: 115, warningFrames: 45, activeFrames: 24 }],
      disarmText: '邵廷开仓放粮，交出历年续粮凭与师父最初署名。',
    },
  ],
  nextChapterHint: { chapterId: 'split-pass', title: '裂关', reason: '拿到历年续粮凭与师父最初署名，去裂关分路送证。' },
};
