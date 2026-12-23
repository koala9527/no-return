import { BASIC_ENEMY_CONFIG } from './enemy-config';
import type { CampaignStorySliceSpec } from '@/gameplay/level/campaign-encounter-runtime';
import type {
  ChapterFixedCardDefinition,
  StoryDraftNode,
  StorySecretDefinition,
} from './chapter-one-cards';

export const CHAPTER_SEVEN_FIXED_CARDS: readonly ChapterFixedCardDefinition[] = [
  { id: 'three-print-lookback', chapterId: 'paper-city', encounterId: 'yan-ye', isChapterEndCard: false, name: '三印回看', school: 'wind', glyph: '印', flavor: '走侧巷避回头线，末印见空档。', description: '行走速度 +5%', effect: { moveMultiplier: 1.05 } },
  { id: 'loose-leaf-edge', chapterId: 'paper-city', encounterId: 'he-zhao', isChapterEndCard: false, name: '活页开边', school: 'blade', glyph: '页', flavor: '纸墙随吊线而移，窄口一线开。', description: '出刀扇面 +8°', effect: { arcBonus: 8 } },
  { id: 'beam-hook-hand', chapterId: 'paper-city', encounterId: 'song-hui-mo', isChapterEndCard: false, name: '系梁钩手', school: 'wind', glyph: '钩', flavor: '离牵引线，待收脚时制人。', description: '突进斩速度 +6%', effect: { dashMultiplier: 1.06 } },
  { id: 'folio-paperweight', chapterId: 'paper-city', encounterId: 'xie-ning-shu', isChapterEndCard: true, name: '合页镇纸', school: 'calm', glyph: '镇', flavor: '双联字迹相合，只显认领不泄住址。', description: '弹反窗口 +2 帧', effect: { parryWindowBonus: 2 } },
];

export const CHAPTER_SEVEN_DRAFT_NODES: readonly StoryDraftNode[] = [
  { id: 'ch7-entry-draft', label: '点名廊初诀', requiredFacts: ['paper-city-arrival'], story: '旧粮窖纸屏后夹着三页行诀，择一入廊。' },
  { id: 'ch7-after-yan-ye', label: '印联余页', requiredFacts: ['roll-call-stake-removed'], story: '点名桩既拔，往造纸局前再择一诀。' },
  { id: 'ch7-after-he-zhao', label: '底联残签', requiredFacts: ['stub-masking-verified'], story: '合验遮址法已成，赴悬签架前再择一次。' },
];

export const CHAPTER_SEVEN_SECRETS: readonly StorySecretDefinition[] = [
  { id: 'ch7-blank-address-flap', name: '折页护址笺', glyph: '笺', hint: '造纸局西壁晾架后贴着一幅双折护址样稿。', position: { x: 1520, y: 4980 }, requiredFacts: ['stub-masking-verified'], interactions: 1, radius: 120, steps: ['样稿只露姓名与回执号，住址被整整齐齐折在背面。'], story: '收好折页样稿，获得一枚换签机会。' },
  { id: 'ch7-child-original-tag', name: '旧签匣底', glyph: '签', hint: '悬签架北角木匣里留着没烧掉的孩童原签号。', position: { x: 6420, y: 3180 }, requiredFacts: ['stub-masking-verified'], interactions: 1, radius: 120, steps: ['苏苇留下的名字与原签号一一对应。'], story: '获得一枚换签机会。' },
];

/** 《纸城》四 Boss 2D 灰盒竖切配置（F01，含追墨旧迹 `CampaignTrailSpec` 与移动纸墙 `switches`）。 */
export const CHAPTER_SEVEN_STORY_SLICE: CampaignStorySliceSpec = {
  fixedCards: CHAPTER_SEVEN_FIXED_CARDS,
  draftNodes: CHAPTER_SEVEN_DRAFT_NODES,
  secrets: CHAPTER_SEVEN_SECRETS,
  graybox: {
    playerStart: { x: 4096, y: 7400 },
    exit: { x: 6500, y: 7400 },
    moveSpeed: 260,
    labels: {
      'paper-entry': '旧粮窖入口',
      'roll-call-corridor': '点名廊',
      'paper-mill-workshop': '造纸局',
      'hanging-tag-rack': '悬签架',
      'ledger-verify-desk': '验册案',
      'red-salt-exit': '赴赤盐井口',
      'yan-ye': '严页',
      'he-zhao': '何照',
      'song-hui-mo': '宋回墨',
      'xie-ning-shu': '谢宁书',
    },
    npcSpawns: [
      { id: 'paper-witness', name: '造纸学徒', locationId: 'paper-mill-workshop', position: { x: 2560, y: 4950 }, prerequisiteFacts: ['stub-masking-verified'], lines: ['把住址折在背面，就能证明人还活着而不牵连家里。'] },
    ],
    chapter: {
      id: 'paper-city',
      map: {
        id: 'paper-city-graybox-v1',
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
      entryLocationId: 'paper-entry',
      exitLocationId: 'red-salt-exit',
      initialFacts: ['paper-city-arrival'],
      locations: [
        { id: 'paper-entry', bounds: { x: 3200, y: 6900, width: 1800, height: 1000 } },
        { id: 'roll-call-corridor', bounds: { x: 3000, y: 5700, width: 2300, height: 1200 } },
        { id: 'paper-mill-workshop', bounds: { x: 1100, y: 3700, width: 2100, height: 1800 } },
        { id: 'hanging-tag-rack', bounds: { x: 5150, y: 2800, width: 1900, height: 1800 } },
        { id: 'ledger-verify-desk', bounds: { x: 3000, y: 600, width: 2200, height: 1950 } },
        { id: 'red-salt-exit', bounds: { x: 5850, y: 7000, width: 1300, height: 800 } },
      ],
      routes: [
        { id: 'approach-corridor', from: 'paper-entry', to: 'roll-call-corridor', points: [{ x: 4096, y: 7400 }, { x: 4096, y: 6200 }] },
        { id: 'approach-mill', from: 'roll-call-corridor', to: 'paper-mill-workshop', points: [{ x: 4096, y: 6200 }, { x: 2200, y: 6200 }, { x: 2200, y: 4550 }] },
        { id: 'approach-rack', from: 'paper-mill-workshop', to: 'hanging-tag-rack', points: [{ x: 2200, y: 4550 }, { x: 2200, y: 5500 }, { x: 6100, y: 5500 }, { x: 6100, y: 3600 }] },
        { id: 'approach-desk', from: 'hanging-tag-rack', to: 'ledger-verify-desk', points: [{ x: 6100, y: 3600 }, { x: 6100, y: 4650 }, { x: 4096, y: 4650 }, { x: 4096, y: 1550 }] },
        { id: 'desk-to-salt-exit', from: 'ledger-verify-desk', to: 'red-salt-exit', points: [{ x: 4096, y: 1550 }, { x: 4096, y: 5200 }, { x: 6500, y: 5200 }, { x: 6500, y: 7400 }] },
      ],
      checkpoints: [
        { id: 'corridor-respite', locationId: 'roll-call-corridor', position: { x: 4096, y: 6720 } },
        { id: 'mill-respite', locationId: 'paper-mill-workshop', position: { x: 2200, y: 5400 } },
        { id: 'rack-respite', locationId: 'hanging-tag-rack', position: { x: 6100, y: 4440 } },
        { id: 'desk-respite', locationId: 'ledger-verify-desk', position: { x: 4096, y: 2450 } },
      ],
      dialogues: [
        { id: 'yan-ye-arrival', lines: ['你走过哪条巷，我都点过名。'] },
        { id: 'he-zhao-arrival', lines: ['一幅纸有两边，你要看哪边？'] },
        { id: 'song-hui-mo-arrival', lines: ['这些名，得让孩子自己报。'] },
        { id: 'xie-ning-shu-arrival', lines: ['两边字对得上，才有资格开簿。', '底联合验只展示认领栏，住址折在背面。'] },
      ],
      moves: [
        { id: 'ink-trail-chase', startupFrames: 34, activeFrames: 8, recoveryFrames: 46 },
        { id: 'folio-wall-shift', startupFrames: 32, activeFrames: 8, recoveryFrames: 48 },
        { id: 'hanging-hook-pull', startupFrames: 32, activeFrames: 8, recoveryFrames: 46 },
        { id: 'dual-ledger-press', startupFrames: 26, activeFrames: 8, recoveryFrames: 48 },
      ],
      rewards: [
        { id: 'yan-ye-fixed-reward', cardId: 'three-print-lookback', title: '三印回看' },
        { id: 'he-zhao-fixed-reward', cardId: 'loose-leaf-edge', title: '活页开边' },
        { id: 'song-hui-mo-fixed-reward', cardId: 'beam-hook-hand', title: '系梁钩手' },
        { id: 'xie-ning-shu-fixed-reward', cardId: 'folio-paperweight', title: '合页镇纸' },
      ],
      outcomes: [
        { id: 'yan-ye-stake', facts: ['roll-call-stake-removed'], text: '严页拔下点名桩，讲清旧名和借名并存。' },
        { id: 'he-zhao-stub', facts: ['stub-masking-verified', 'claim-fields-only'], text: '何照展示底联合验法，仅露认领字段并遮住住址。' },
        { id: 'song-hui-mo-tag', facts: ['child-original-tag-kept'], text: '宋回墨交出认领流程并妥善保管孩童原签。' },
        { id: 'xie-ning-shu-ledger', facts: ['red-salt-ledger-lead', 'verify-procedure-ready'], text: '谢宁书对证查出销名账转入赤盐井，开启赴井口之路。' },
      ],
      encounters: [
        { id: 'yan-ye', chapterId: 'paper-city', role: 'mini-boss', locationId: 'roll-call-corridor', spawn: { x: 4096, y: 6200 }, trigger: { x: 3500, y: 5900, width: 1200, height: 800 }, approachRouteId: 'approach-corridor', prerequisiteFacts: ['paper-city-arrival'], dialogueId: 'yan-ye-arrival', moveId: 'ink-trail-chase', outcomeId: 'yan-ye-stake', rewardId: 'yan-ye-fixed-reward', safeCheckpointId: 'corridor-respite' },
        { id: 'he-zhao', chapterId: 'paper-city', role: 'mini-boss', locationId: 'paper-mill-workshop', spawn: { x: 2200, y: 4550 }, trigger: { x: 1650, y: 4100, width: 1100, height: 950 }, approachRouteId: 'approach-mill', prerequisiteFacts: ['roll-call-stake-removed'], dialogueId: 'he-zhao-arrival', moveId: 'folio-wall-shift', outcomeId: 'he-zhao-stub', rewardId: 'he-zhao-fixed-reward', safeCheckpointId: 'mill-respite' },
        { id: 'song-hui-mo', chapterId: 'paper-city', role: 'mini-boss', locationId: 'hanging-tag-rack', spawn: { x: 6100, y: 3600 }, trigger: { x: 5550, y: 3200, width: 1100, height: 950 }, approachRouteId: 'approach-rack', prerequisiteFacts: ['stub-masking-verified'], dialogueId: 'song-hui-mo-arrival', moveId: 'hanging-hook-pull', outcomeId: 'song-hui-mo-tag', rewardId: 'song-hui-mo-fixed-reward', safeCheckpointId: 'rack-respite' },
        { id: 'xie-ning-shu', chapterId: 'paper-city', role: 'boss', locationId: 'ledger-verify-desk', spawn: { x: 4096, y: 1550 }, trigger: { x: 3500, y: 1100, width: 1200, height: 950 }, approachRouteId: 'approach-desk', prerequisiteFacts: ['child-original-tag-kept'], dialogueId: 'xie-ning-shu-arrival', moveId: 'dual-ledger-press', outcomeId: 'xie-ning-shu-ledger', rewardId: 'xie-ning-shu-fixed-reward', safeCheckpointId: 'desk-respite' },
      ],
    },
  },
  gates: [
    { id: 'workshop-fold-gate', label: '造纸局折屏门', bounds: { x: 5520, y: 4400, width: 480, height: 60 }, openWhenFacts: ['stub-masking-verified'], closedHint: '须先过造纸局确认底联遮址合验法。' },
    { id: 'red-salt-exit-gate', label: '赤盐井口封门', bounds: { x: 6260, y: 6900, width: 480, height: 60 }, openWhenFacts: ['red-salt-ledger-lead'], closedHint: '须先完成验册案对证取得赤盐井线索。' },
  ],
  switches: [
    {
      id: 'paper-wall-cord',
      encounterId: 'he-zhao',
      label: '活页纸墙吊线结',
      position: { x: 1780, y: 4720 },
      radius: 90,
      initialDiverted: false,
      primaryHazardIds: [10121],
      divertedHazardIds: [10122],
      primaryGateBounds: { x: 2040, y: 4100, width: 320, height: 48 },
      divertedGateBounds: { x: 2040, y: 4860, width: 320, height: 48 },
    },
  ],
  trailSpecs: [
    {
      encounterId: 'yan-ye',
      cycleFrames: 100,
      marks: [
        { id: 'trail-mark-1', label: '第一印', bounds: { x: 3560, y: 6340, width: 220, height: 80 } },
        { id: 'trail-mark-2', label: '第二印', bounds: { x: 3986, y: 6340, width: 220, height: 80 } },
        { id: 'trail-mark-3', label: '第三印', bounds: { x: 4412, y: 6340, width: 220, height: 80 } },
      ],
    },
  ],
  combatSpecs: [
    {
      encounterId: 'yan-ye', weaponId: 'short_knife',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'short_knife', attacks: [{ id: 'ink-trail-chase', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 50, moveSpeed: 185, weaponAttackRange: 62, weaponAttackArcDegrees: 96, alertRadius: 480 },
      hazardSpecs: [],
      disarmText: '严页收刀拔桩，指明了借名底联所在。',
    },
    {
      encounterId: 'he-zhao', weaponId: 'long_saber',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'long_saber', attacks: [{ id: 'folio-wall-shift', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 48 }], attackCooldownFrames: 50, moveSpeed: 175, weaponAttackRange: 68, weaponAttackArcDegrees: 102, alertRadius: 480 },
      hazardSpecs: [
        { id: 10121, label: '北纸墙', bounds: { x: 1460, y: 4220, width: 520, height: 70 }, dormantFrames: 100, warningFrames: 42, activeFrames: 24 },
        { id: 10122, label: '南纸墙', bounds: { x: 2400, y: 4220, width: 500, height: 70 }, dormantFrames: 100, warningFrames: 42, activeFrames: 24 },
      ],
      disarmText: '何照放下吊线结，示范只露认领字段的折页合验。',
    },
    {
      encounterId: 'song-hui-mo', weaponId: 'dual_blades',
      enemyConfig: { ...BASIC_ENEMY_CONFIG, type: 'mini-boss', weaponId: 'dual_blades', attacks: [{ id: 'hanging-hook-pull', telegraphFrames: 32, activeFrames: 8, recoveryFrames: 46 }], attackCooldownFrames: 48, moveSpeed: 190, weaponAttackRange: 60, weaponAttackArcDegrees: 100, alertRadius: 480 },
      hazardSpecs: [{ id: 10141, label: '悬梁牵带', bounds: { x: 5640, y: 3820, width: 920, height: 80 }, dormantFrames: 105, warningFrames: 45, activeFrames: 24 }],
      disarmText: '宋回墨收钩交出认领流程，妥善护住孩子原签。',
    },
    {
      encounterId: 'xie-ning-shu', weaponId: 'heavy_saber',
      enemyConfig: {
        ...BASIC_ENEMY_CONFIG, type: 'boss', weaponId: 'heavy_saber', canDefend: true, canParry: true, chainAttacks: true,
        attacks: [
          { id: 'rod-check', telegraphFrames: 24, activeFrames: 6, recoveryFrames: 18 },
          { id: 'dual-ledger-press', telegraphFrames: 34, activeFrames: 8, recoveryFrames: 48 },
        ],
        attackCooldownFrames: 46, moveSpeed: 180, weaponAttackRange: 76, weaponAttackArcDegrees: 118, alertRadius: 540,
      },
      hazardSpecs: [{ id: 10161, label: '铜杆压案带', bounds: { x: 3560, y: 1760, width: 1080, height: 80 }, dormantFrames: 115, warningFrames: 45, activeFrames: 24 }],
      disarmText: '谢宁书对证毕，将销名账去向指向赤盐井。',
    },
  ],
  nextChapterHint: { chapterId: 'red-salt', title: '赤盐', reason: '底联可由本人合验，续粮去向指向赤盐井。' },
};
