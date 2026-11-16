import type { CombatModifiers } from '@/gameplay/player/types';

/** 心诀三系共用颜色、组合阈值与真实数值，文案和逻辑由同一目录读取。 */
export type CardSchool = 'wind' | 'blade' | 'calm';
/** 单张心诀；不设稀有度、付费货币或永久数值。 */
export interface CardDefinition {
  id: string;
  name: string;
  school: CardSchool;
  glyph: string;
  flavor: string;
  description: string;
  effect: Partial<CombatModifiers>;
}

/** 局内最多三张生效；余下心诀保留在行囊里。 */
export const CARD_SLOT_COUNT = 3;
/** 一次展示三张不同候选，由玩家选择一张。 */
export const CARD_OFFER_COUNT = 3;
export const CARD_SCHOOLS: Record<CardSchool, { name: string; color: number; ink: string; combos: { count: number; name: string; text: string; effect: Partial<CombatModifiers> }[] }> = {
  wind: { name: '风', color: 0x477d78, ink: '#285D57', combos: [
    { count: 2, name: '逐风', text: '闪避速度 +18%', effect: { dodgeSpeedMultiplier: 1.18 } },
    { count: 3, name: '无痕', text: '闪避无敌窗 +3 帧', effect: { dodgeIframeBonus: 3 } },
  ] },
  blade: { name: '刃', color: 0xa13c2f, ink: '#8B2F25', combos: [
    { count: 2, name: '断水', text: '出刀扇面 +20°', effect: { arcBonus: 20 } },
    { count: 3, name: '惊鸿', text: '重斩收招 -6 帧', effect: { heavyRecoveryReduction: 6 } },
  ] },
  calm: { name: '定', color: 0x6c6494, ink: '#585079', combos: [
    { count: 2, name: '照胆', text: '弹反窗口额外 +2 帧', effect: { parryWindowBonus: 2 } },
    { count: 3, name: '磐石', text: '武器磨损再降低 20%', effect: { wearMultiplier: 0.8 } },
  ] },
};

export const CARD_CATALOG: readonly CardDefinition[] = [
  { id: 'light-step', name: '轻身', school: 'wind', glyph: '疾', flavor: '衣袂先于刀锋。', description: '行走速度 +10%', effect: { moveMultiplier: 1.1 } },
  { id: 'snow-step', name: '踏雪', school: 'wind', glyph: '步', flavor: '一步落，一步生。', description: '闪避冷却 -4 帧', effect: { dodgeCooldownReduction: 4 } },
  { id: 'roaming-dragon', name: '游龙', school: 'wind', glyph: '游', flavor: '刀随身至，身随意行。', description: '突进斩速度 +12%', effect: { dashMultiplier: 1.12 } },
  { id: 'long-edge', name: '长锋', school: 'blade', glyph: '锋', flavor: '多一寸，先一步。', description: '攻击距离 +10 像素', effect: { reachBonus: 10 } },
  { id: 'swift-hand', name: '迅手', school: 'blade', glyph: '斩', flavor: '刀收于敌人眨眼前。', description: '普通斩收招 -2 帧', effect: { attackRecoveryReduction: 2 } },
  { id: 'break-army', name: '破军', school: 'blade', glyph: '破', flavor: '沉刀，也可先发。', description: '重斩蓄势 -3 帧', effect: { heavyStartupReduction: 3 } },
  { id: 'focus', name: '凝神', school: 'calm', glyph: '静', flavor: '心定，来刃可见。', description: '弹反窗口 +2 帧', effect: { parryWindowBonus: 2 } },
  { id: 'iron-stance', name: '铁衣', school: 'calm', glyph: '守', flavor: '守中有进，步步不退。', description: '格挡移速系数 +0.12', effect: { blockMoveBonus: 0.12 } },
  { id: 'sheathed-edge', name: '藏锋', school: 'calm', glyph: '藏', flavor: '一柄旧刀，走更远的路。', description: '武器磨损降低 15%', effect: { wearMultiplier: 0.85 } },
];

/** 奖励节点与六段检查点一致；全章只有六次三选一，不因重试补发。 */
export const CARD_REWARDS = [
  { id: 'south-gate', afterDefeated: 0, label: '山门遗诀', story: '山门石匣里留着三页刀谱。带上一页，再去见故人。' },
  { id: 'bamboo-path', afterDefeated: 4, label: '竹影残页', story: '游哨的腰牌指向竹林。风过断竹，有人留下了一条活路。' },
  { id: 'practice-court', afterDefeated: 8, label: '演武旧谱', story: '石坪上还留着旧日比刀的刻痕。你记起师父教过的那一式。' },
  { id: 'scripture-hall', afterDefeated: 12, label: '藏经散卷', story: '被烧过的刀谱夹着密信残角：今夜开门的人，就在正殿。' },
  { id: 'heart-stairs', afterDefeated: 16, label: '问心诀', story: '长阶尽头有人敲响警钟。你把染血的信纸收入怀中。' },
  { id: 'master-duel', afterDefeated: 20, label: '故人手书', story: '“上来吧。”字迹仍与当年相同。最后一页心诀，是师兄留给你的。' },
] as const;
