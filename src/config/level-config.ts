import type { LevelConfig } from '@/gameplay/level/types';

/**
 * 六章关卡注册表。
 *
 * 当前 Vertical Slice 复用同一张幻澜祠大地图，通过出生点、遭遇数量和补给分布形成独立关卡；
 * 后续替换章节地图时，战斗流程与进度契约无需改变。
 */
export const LEVEL_CONFIGS: readonly LevelConfig[] = [
  {
    id: 'blood-night',
    chapter: 1,
    chapterLabel: '第一章',
    title: '血夜',
    tagline: '故山门前，血迹未干',
    intro: ['山门焚尽，唯余刀痕。', '循着血迹，找出活口。'],
    objective: '肃清山门',
    playerStart: { x: 400, y: 700 },
    startingWeaponId: 'long_saber',
    enemyEncounters: [
      { position: { x: 700, y: 460 }, kind: 'grunt' },
      { position: { x: 960, y: 780 }, kind: 'grunt' },
      { position: { x: 1440, y: 560 }, kind: 'elite', label: '守门人' },
    ],
    weaponPickups: [
      { weaponId: 'short_knife', position: { x: 700, y: 700 } },
      { weaponId: 'spear', position: { x: 1550, y: 640 } },
    ],
    atmosphere: { groundTint: 0xb9aea0, mistColor: 0x676f69, mistAlpha: 0.1, accentColor: 0xa6231a, moteColor: 0xd4c5aa, moteCount: 18 },
  },
  {
    id: 'lone-city',
    chapter: 2,
    chapterLabel: '第二章',
    title: '孤城',
    tagline: '孤城闭门，铁火将熄',
    intro: ['边城无援，铁匠仍守着炉火。', '护他穿过长街。'],
    objective: '打通孤城长街',
    playerStart: { x: 1500, y: 700 },
    startingWeaponId: 'long_saber',
    enemyEncounters: [
      { position: { x: 1900, y: 500 }, kind: 'grunt' },
      { position: { x: 2350, y: 760 }, kind: 'grunt' },
      { position: { x: 2820, y: 520 }, kind: 'grunt' },
      { position: { x: 3320, y: 730 }, kind: 'elite', label: '铁甲都头' },
    ],
    weaponPickups: [
      { weaponId: 'spear', position: { x: 2200, y: 640 } },
      { weaponId: 'heavy_saber', position: { x: 3100, y: 830 } },
    ],
    atmosphere: { groundTint: 0xaeb5b2, mistColor: 0x8ca5a5, mistAlpha: 0.13, accentColor: 0x9e6b3c, moteColor: 0xb9c9c4, moteCount: 24 },
  },
  {
    id: 'black-market',
    chapter: 3,
    chapterLabel: '第三章',
    title: '黑市',
    tagline: '灯影之下，人人有价',
    intro: ['秘籍流入黑市，旧门人的名字被明码标价。', '别让线索再度消失。'],
    objective: '杀出地下黑市',
    playerStart: { x: 2700, y: 760 },
    startingWeaponId: 'short_knife',
    enemyEncounters: [
      { position: { x: 3100, y: 500 }, kind: 'grunt' },
      { position: { x: 3550, y: 820 }, kind: 'elite', label: '黑市牙人' },
      { position: { x: 4000, y: 560 }, kind: 'grunt' },
      { position: { x: 4450, y: 760 }, kind: 'grunt' },
      { position: { x: 4900, y: 520 }, kind: 'elite', label: '暗市掌刀' },
    ],
    weaponPickups: [
      { weaponId: 'dual_blades', position: { x: 3400, y: 680 } },
      { weaponId: 'long_saber', position: { x: 4550, y: 680 } },
    ],
    atmosphere: { groundTint: 0xb5a99f, mistColor: 0x6d5666, mistAlpha: 0.15, accentColor: 0xb64532, moteColor: 0xd0a66f, moteCount: 28 },
  },
  {
    id: 'northern-wastes',
    chapter: 4,
    chapterLabel: '第四章',
    title: '北荒',
    tagline: '朔风卷刃，战火南来',
    intro: ['越过边关，敌我之名都失了意义。', '在风里找出挑起战争的人。'],
    objective: '突破北荒伏击',
    playerStart: { x: 400, y: 760 },
    startingWeaponId: 'spear',
    enemyEncounters: [
      { position: { x: 820, y: 460 }, kind: 'grunt' },
      { position: { x: 1350, y: 820 }, kind: 'elite', label: '荒原游骑' },
      { position: { x: 2050, y: 500 }, kind: 'grunt' },
      { position: { x: 2850, y: 780 }, kind: 'grunt' },
      { position: { x: 3700, y: 520 }, kind: 'elite', label: '朔风刀首' },
      { position: { x: 4550, y: 760 }, kind: 'elite', label: '伏击统领' },
    ],
    weaponPickups: [
      { weaponId: 'heavy_saber', position: { x: 1800, y: 680 } },
      { weaponId: 'long_saber', position: { x: 3500, y: 720 } },
      { weaponId: 'spear', position: { x: 4900, y: 620 } },
    ],
    atmosphere: { groundTint: 0xa9b3b5, mistColor: 0xbac7c9, mistAlpha: 0.16, accentColor: 0x8ca5a5, moteColor: 0xe4e9e6, moteCount: 34 },
  },
  {
    id: 'imperial-city',
    chapter: 5,
    chapterLabel: '第五章',
    title: '皇城',
    tagline: '宫墙万重，只问真相',
    intro: ['禁军封住了每一道门。', '今夜，刀比圣旨更快。'],
    objective: '闯过皇城禁军',
    playerStart: { x: 900, y: 700 },
    startingWeaponId: 'heavy_saber',
    enemyEncounters: [
      { position: { x: 1350, y: 480 }, kind: 'elite', label: '宫门校尉' },
      { position: { x: 1900, y: 800 }, kind: 'grunt' },
      { position: { x: 2500, y: 520 }, kind: 'elite', label: '御前执刀' },
      { position: { x: 3150, y: 760 }, kind: 'grunt' },
      { position: { x: 3800, y: 500 }, kind: 'elite', label: '玄甲统领' },
      { position: { x: 4450, y: 820 }, kind: 'grunt' },
      { position: { x: 5200, y: 560 }, kind: 'elite', label: '禁军大将' },
    ],
    weaponPickups: [
      { weaponId: 'dual_blades', position: { x: 2300, y: 700 } },
      { weaponId: 'spear', position: { x: 3650, y: 680 } },
      { weaponId: 'heavy_saber', position: { x: 5000, y: 720 } },
    ],
    atmosphere: { groundTint: 0xc1b7a8, mistColor: 0x6f665c, mistAlpha: 0.12, accentColor: 0xb58b3d, moteColor: 0xe1c98b, moteCount: 30 },
  },
  {
    id: 'no-return',
    chapter: 6,
    chapterLabel: '最终章',
    title: '无归',
    tagline: '来路已尽，此刀无归',
    intro: ['旧址仍在，二十年的谎言也在。', '拔刀。走完最后一程。'],
    objective: '终结旧日恩怨',
    playerStart: { x: 400, y: 700 },
    startingWeaponId: 'long_saber',
    enemyEncounters: [
      { position: { x: 760, y: 460 }, kind: 'grunt' },
      { position: { x: 1280, y: 800 }, kind: 'elite', label: '旧门执事' },
      { position: { x: 1900, y: 520 }, kind: 'grunt' },
      { position: { x: 2550, y: 760 }, kind: 'elite', label: '血夜故人' },
      { position: { x: 3250, y: 500 }, kind: 'grunt' },
      { position: { x: 3950, y: 820 }, kind: 'elite', label: '无名刀魁' },
      { position: { x: 4700, y: 520 }, kind: 'elite', label: '断门长老' },
      { position: { x: 5450, y: 740 }, kind: 'boss', label: '叛门者 · 沈无咎' },
    ],
    weaponPickups: [
      { weaponId: 'short_knife', position: { x: 1500, y: 700 } },
      { weaponId: 'dual_blades', position: { x: 2900, y: 700 } },
      { weaponId: 'spear', position: { x: 4200, y: 680 } },
      { weaponId: 'heavy_saber', position: { x: 5200, y: 680 } },
    ],
    atmosphere: { groundTint: 0xa9a4a0, mistColor: 0x34423f, mistAlpha: 0.2, accentColor: 0xa6231a, moteColor: 0xc7e0da, moteCount: 42 },
  },
] as const;

/** 默认进入第一章。 */
export const DEFAULT_LEVEL_ID = LEVEL_CONFIGS[0].id;

/** 按 ID 查找关卡；无效 ID 安全回退到第一章。 */
export function getLevelConfig(levelId: unknown): LevelConfig {
  return LEVEL_CONFIGS.find((level) => level.id === levelId) ?? LEVEL_CONFIGS[0];
}

/** 返回下一章；最终章返回 `null`。 */
export function getNextLevel(levelId: string): LevelConfig | null {
  const index = LEVEL_CONFIGS.findIndex((level) => level.id === levelId);
  return index >= 0 && index + 1 < LEVEL_CONFIGS.length ? LEVEL_CONFIGS[index + 1] : null;
}
