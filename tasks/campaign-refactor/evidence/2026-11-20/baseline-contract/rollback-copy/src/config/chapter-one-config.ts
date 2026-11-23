import { BASIC_ENEMY_CONFIG, ELITE_ENEMY_CONFIG } from './enemy-config';
import type { EnemyConfig } from '@/gameplay/ai/types';
import type { Vec2 } from '@/gameplay/collision/types';
import type { ChapterSection, LevelConfig, LevelEnemyEncounter } from '@/gameplay/level/types';

/** 首章为读招留出余地；复杂度来自刀法、地形和组合，不来自血条。 */
const novice: EnemyConfig = {
  ...BASIC_ENEMY_CONFIG, moveSpeed: 145, alertRadius: 260, chaseRadius: 290,
  attacks: [{ id: '试刀', telegraphFrames: 36, activeFrames: 4, recoveryFrames: 36 }],
  attackCooldownFrames: 60,
};
const knife: EnemyConfig = { ...novice, weaponId: 'short_knife', moveSpeed: 165, weaponAttackRange: 50,
  attacks: [{ id: '贴身短斩', telegraphFrames: 30, activeFrames: 3, recoveryFrames: 38 }] };
const spear: EnemyConfig = { ...novice, weaponId: 'spear', weaponAttackRange: 98, weaponAttackArcDegrees: 38,
  attacks: [{ id: '直刺', telegraphFrames: 45, activeFrames: 5, recoveryFrames: 48 }] };
const guard: EnemyConfig = { ...ELITE_ENEMY_CONFIG, canParry: false, guardOutsideOpening: true,
  moveSpeed: 155, alertRadius: 260, chaseRadius: 290, defendReactionFrames: 3,
  attacks: [{ id: '沉锋', telegraphFrames: 40, activeFrames: 4, recoveryFrames: 60 }] };
const twin: EnemyConfig = { ...guard, weaponId: 'dual_blades', chainAttacks: true,
  weaponAttackRange: 65, weaponAttackArcDegrees: 96,
  attacks: [{ id: '左引', telegraphFrames: 34, activeFrames: 4, recoveryFrames: 10 },
    { id: '右落', telegraphFrames: 28, activeFrames: 4, recoveryFrames: 66 }] };

/** 两刀一组，末刀后 66 帧破绽；正面守式可被绕后或弹反打破。 */
export const CHAPTER_ONE_BOSS: EnemyConfig = {
  ...ELITE_ENEMY_CONFIG,
  type: 'boss', weaponId: 'long_saber', canParry: false, chainAttacks: true, guardOutsideOpening: true,
  moveSpeed: 165, weaponAttackRange: 88, weaponAttackArcDegrees: 125,
  attackBuffer: 12, alertRadius: 370, chaseRadius: 370, turnRateDegPerS: 250,
  attacks: [
    { id: '横断 · 一', telegraphFrames: 38, activeFrames: 5, recoveryFrames: 8 },
    { id: '回锋 · 二', telegraphFrames: 28, activeFrames: 5, recoveryFrames: 66 },
  ],
  attackCooldownFrames: 30, defendReactionFrames: 3,
};

const sectionNames = [
  ['south-gate', '南山门', '试刀与借刃 · 学会走近、出刀和换刀'],
  ['bamboo-path', '竹影道', '竹刺与长枪 · 横移避刺，也可诱敌入险'],
  ['practice-court', '演武坪', '守式与反击 · 同系心诀开始形成组合'],
  ['scripture-hall', '藏经阁', '双刀与残卷 · 读完整套刀路再还手'],
  ['heart-stairs', '问心阶', '长短刀交替 · 调整三张心诀迎接决战'],
  ['master-duel', '正殿', '故人拔刀 · 末刀收招，一击决胜'],
] as const;

/** 路线折返形成各自庭院，不以刷血量、减速或等待凑时长。 */
export const CHAPTER_ONE_SECTIONS: readonly ChapterSection[] = sectionNames.map(([id, title, subtitle], index) => {
  const x = index * 3600;
  return { id, title, subtitle, afterDefeated: index * 4, encounterCount: 4,
    bounds: { x, y: 0, width: 3600, height: 4400 }, targetSeconds: 50,
    trail: [{ x: x + 400, y: 3700 }, { x: x + 700, y: 2100 }, { x: x + 1500, y: 3300 },
      { x: x + 2150, y: 2000 }, { x: x + 3100, y: 3550 }],
  };
});

const buildingNames = [
  [['山门牌楼', 'gate', '裂开的门匾仍写着天岳二字。守门弟子已将门闩朝山外推开。'],
    ['焚香寮', 'shrine', '没来得及熄灭的香火，照着半张避难名册。'],
    ['石鼓院', 'hall', '两只石鼓只剩一只；缺失的鼓座下藏着旧钟的铭文。']],
  [['听风亭', 'shrine', '亭柱刻着巡山弟子的交班时辰，最后一行被刀划去。'],
    ['药圃', 'garden', '被踩折的药苗指向山门外，像有人替伤者开过路。'],
    ['断桥守屋', 'hall', '值桥人没有走远，木桌上的茶仍留着余温。']],
  [['演武堂', 'hall', '墙上挂满与你相同的旧式木刀；最末一把刻着你的名字。'],
    ['兵器库', 'hall', '几排刀架空空如也，只留双刀架上的新鲜血痕。'],
    ['剑谱阁', 'tower', '残页记录了师兄如何一遍遍修改同一套收刀式。']],
  [['藏经楼', 'tower', '被焚经卷只剩边角，藏着一条不经过正门的暗廊。'],
    ['校书房', 'hall', '两只砚台并排放着，另一只的墨已经干了很久。'],
    ['经卷库', 'hall', '卷架倒向院内，只有标记过的刀谱被先行取走。']],
  [['问心亭', 'shrine', '桌上留着两杯旧茶；其中一杯仍放在你的旧座位前。'],
    ['回廊偏殿', 'hall', '墙壁留有两道身高刻痕，你们曾在这里约好一起下山。'],
    ['藏信灯龛', 'shrine', '灯龛背面空了一块，刚好可以藏下一封没有寄出的信。']],
  [['钟楼', 'tower', '钟绳断口异常整齐，像是有人特意不让整座山听见警钟。'],
    ['正殿前廊', 'hall', '灯还亮着，门扇内侧却布满新旧不同的刀痕。'],
    ['天岳正殿', 'hall', '最后一盏灯照着两把曾经并肩练过的刀。']],
] as const;
const buildingSlots = [
  { x: 550, y: 650, width: 900, height: 650 },
  { x: 1950, y: 650, width: 1000, height: 650 },
  { x: 2650, y: 2000, width: 650, height: 520 },
];
const buildings = buildingNames.flatMap((row, district) => row.map(([name, type, story], index) => {
  const slot = buildingSlots[index];
  const { y, width, height } = slot;
  const x = district * 3600 + slot.x;
  const entrance = x + width / 2;
  const start = CHAPTER_ONE_SECTIONS[district].trail[[1, 3, 4][index]];
  return {
    id: `district-${district + 1}-building-${index + 1}`, districtId: CHAPTER_ONE_SECTIONS[district].id,
    name, type, story, footprint: { x, y, width, height }, entrance: { x: entrance, width: 190 },
    approach: [start, { x: entrance, y: y + height + 200 }, { x: entrance, y: y + height - 130 }],
    walls: [
      { x, y, width: (width - 190) / 2, height: 68 },
      { x: entrance + 95, y, width: (width - 190) / 2, height: 68 },
      { x, y: y + 68, width: 68, height: height - 68 },
      { x: x + width - 68, y: y + 68, width: 68, height: height - 68 },
      { x, y: y + height - 68, width: (width - 190) / 2, height: 68 },
      { x: entrance + 95, y: y + height - 68, width: (width - 190) / 2, height: 68 },
    ],
  };
}));

const storyBosses = [
  { name: '封门刀客', title: '门闩朝外', subtitle: '小 Boss · 山门封锁者', dialogue: ['“长老要封山。你不能带任何人出去。”', '你：“那就把门闩拔开。”'] },
  { name: '竹影守卫', title: '旧誓难守', subtitle: '小 Boss · 竹影守卫', dialogue: ['“师兄让我们只放你一个人上山。”', '“他知道你会来，也知道你不会回头。”'] },
  { name: '掌坪执事', title: '最后一课', subtitle: '小 Boss · 演武坪执事', dialogue: ['“你的架势还是他教的。”', '“所以我才知道，这一刀不能留手。”'] },
  { name: '执卷人', title: '被带走的刀谱', subtitle: '小 Boss · 藏经守卫', dialogue: ['“被烧掉的是罪证，不是刀谱。”', '“他已经拿着原卷进了问心阶。”'] },
  { name: '敲钟人', title: '警钟无声', subtitle: '小 Boss · 守钟弟子', dialogue: ['“师兄亲手断了钟绳，山下的人至今不知山上出了什么事。”', '“你若要去问他，就先替我把钟敲响。”'] },
].map(({ name, ...story }) => ({ name, story }));
const finalLantern = { x: 21250, y: 3850 };
const finalDuel = { x: 21100, y: 3550 };
const sectionWalls = CHAPTER_ONE_SECTIONS.flatMap((section) => [
  { x: section.bounds.x + 180, y: 1880, width: 80, height: 220 },
  { x: section.bounds.x + 3300, y: 1400, width: 110, height: 270 },
  { x: section.bounds.x + 1300, y: 400, width: 125, height: 100 },
]);
const chapterRoad: readonly Vec2[] = CHAPTER_ONE_SECTIONS.flatMap(section => section.trail);

const rows: readonly (readonly [string, EnemyConfig][])[] = [
  [['山门游哨', novice], ['执刀门人', knife], ['石阶巡哨', novice], ['封门刀客', guard]],
  [['听风哨', knife], ['竹林枪客', spear], ['断桥游哨', novice], ['竹影守卫', guard]],
  [['演武弟子', novice], ['试锋枪客', spear], ['双刀陪练', twin], ['掌坪执事', guard]],
  [['焚书刀客', knife], ['藏经守卫', twin], ['回廊枪客', spear], ['执卷人', guard]],
  [['登阶哨', spear], ['追影客', knife], ['问心双刃', twin], ['敲钟人', guard]],
  [['正殿门卫', guard], ['檐下刀影', twin], ['掌灯执事', guard], ['叛门师兄', CHAPTER_ONE_BOSS]],
];
const encounters: LevelEnemyEncounter[] = rows.flatMap((row, section) => row.map(([label, config], index) => ({
  label, config, kind: config.type === 'boss' ? 'boss' : config.type === 'elite' ? 'elite' : 'grunt',
  position: section === 5 && index === 3 ? { ...finalDuel } : { ...CHAPTER_ONE_SECTIONS[section].trail[index + 1] },
  ...(storyBosses.find((item) => item.name === label) ? { storyIntro: storyBosses.find((item) => item.name === label)!.story } : {}),
})));

/** 《血夜》专属六段路线；其他章节不继承地图、难度或心诀。 */
export const BLOOD_NIGHT: LevelConfig = {
  id: 'blood-night', chapter: 1, chapterLabel: '第一章', title: '血夜', cardDrafts: true,
  tagline: '六段山道，一封血书，一位故人',
  intro: ['一夜之间，山门尽毁。', '师兄为何叛门，山下的人为何不知？你沿六座院落，循着刀谱的去向追查。'],
  openingDialogue: [
    '弟子：“师兄下令封山，正殿的灯却还亮着。”',
    '你：“我去问他。你带伤者下山。”',
    '弟子：“六座院落的守卫都在等你……小心！”',
  ],
  objective: '循山道寻故人',
  playerStart: { ...CHAPTER_ONE_SECTIONS[0].trail[0] }, startingWeaponId: 'long_saber',
  enemyEncounters: encounters,
  weaponPickups: CHAPTER_ONE_SECTIONS.flatMap((section) => [
    { weaponId: 'long_saber' as const, position: { x: section.bounds.x + 430, y: 3580 } },
    { weaponId: 'short_knife' as const, position: { x: section.bounds.x + 860, y: 2100 } },
    { weaponId: 'long_saber' as const, position: { x: section.bounds.x + 1580, y: 3370 } },
    { weaponId: 'heavy_saber' as const, position: { x: section.bounds.x + 2260, y: 2010 } },
    { weaponId: 'long_saber' as const, position: { x: section.bounds.x + 3060, y: 3400 } },
  ]),
  layout: {
    obstacles: [
      { x: 0, y: 0, width: 21600, height: 100 }, { x: 0, y: 4300, width: 21600, height: 100 },
      { x: 0, y: 0, width: 100, height: 4400 }, { x: 21500, y: 0, width: 100, height: 4400 },
      ...sectionWalls, ...buildings.flatMap((building) => building.walls),
    ],
    bounds: { x: 0, y: 0, width: 21600, height: 4400 }, backgroundKey: 'map_blood_night', buildings,
    routes: [chapterRoad],
  },
  sections: CHAPTER_ONE_SECTIONS,
  checkpoints: [
    ...CHAPTER_ONE_SECTIONS.map((section) => ({ id: section.id, label: section.title,
      afterDefeated: section.afterDefeated, position: { ...section.trail[0] }, weaponId: 'long_saber' as const })),
    { id: 'last-lantern', label: '正殿灯下', afterDefeated: 23, position: finalLantern, weaponId: 'long_saber' },
  ],
  hazards: [
    { id: 101, label: '竹刺', bounds: { x: 4750, y: 2780, width: 190, height: 100 }, dormantFrames: 120, warningFrames: 75, activeFrames: 40 },
    { id: 102, label: '竹刺', bounds: { x: 6320, y: 2940, width: 210, height: 100 }, dormantFrames: 165, warningFrames: 75, activeFrames: 40 },
    { id: 103, label: '断廊竹刺', bounds: { x: 12500, y: 2800, width: 210, height: 100 }, dormantFrames: 135, warningFrames: 75, activeFrames: 40 },
    { id: 104, label: '阶前竹刺', bounds: { x: 17100, y: 2940, width: 230, height: 100 }, dormantFrames: 170, warningFrames: 75, activeFrames: 40 },
  ],
  encounterGuides: encounters.map((encounter, index) => ({
    title: `${Math.floor(index / 4) + 1} / 6 · ${CHAPTER_ONE_SECTIONS[Math.floor(index / 4)].title} · ${index % 4 + 1}/4`,
    text: encounter.config?.guardOutsideOpening ? '有守式！等完整刀路结束出现「破绽」，再斩；也可弹反或绕后。'
      : encounter.config?.weaponId === 'spear' ? '长枪直刺范围远、角度窄。横向闪避后贴近；也可提前格挡。'
        : index < 4 ? '沿地面浅色山道寻敌；移动决定朝向。靠近地上的刀按 E 换刀。'
          : '沿院落浅色石路前行。竹刺亮起时离开，可从外侧绕行。清场后再选一页心诀。',
  })),
  ending: ['故人的刀落在阶前，灯终于灭了。', '六段山道走尽，你带走一封血书。下一站：孤城。'],
  atmosphere: { groundTint: 0xc4b19e, mistColor: 0x545e60, mistAlpha: 0.08, accentColor: 0xa6231a, moteColor: 0xd8a277, moteCount: 32 },
};
