import type { CardDefinition } from './card-config';
import type { Vec2 } from '@/gameplay/collision/types';

/** 十关重构中的章节固定心诀（与旧版 24 场普通卡池独立）。 */
export interface ChapterFixedCardDefinition extends CardDefinition {
  chapterId: string;
  encounterId: string;
  isChapterEndCard: boolean;
}

/** 由剧情事实解锁的免费三选一节点。 */
export interface StoryDraftNode {
  id: string;
  label: string;
  requiredFacts: readonly string[];
  story: string;
}

/** 灰盒故事空间内的可选彩蛋/遗闻（探查后发放一次换签）。 */
export interface StorySecretDefinition {
  id: string;
  name: string;
  glyph: string;
  hint: string;
  position: Vec2;
  requiredFacts: readonly string[];
  interactions: number;
  radius: number;
  steps: readonly string[];
  story: string;
}

/** 《血夜》四张固定 Boss 心诀（来源：design/gdd/campaign-ten-chapters.md §3）。 */
export const CHAPTER_ONE_FIXED_CARDS: readonly ChapterFixedCardDefinition[] = [
  {
    id: 'hold-the-gate',
    chapterId: 'blood-night',
    encounterId: 'luo-hui',
    isChapterEndCard: false,
    name: '抵门',
    school: 'calm',
    glyph: '抵',
    flavor: '门外还有走不快的人。',
    description: '格挡移速系数 +0.06',
    effect: { blockMoveBonus: 0.06 },
  },
  {
    id: 'page-after-ash',
    chapterId: 'blood-night',
    encounterId: 'duan-su',
    isChapterEndCard: false,
    name: '灰后残页',
    school: 'wind',
    glyph: '灰',
    flavor: '纸角烧焦，日期仍在。',
    description: '行走速度 +5%',
    effect: { moveMultiplier: 1.05 },
  },
  {
    id: 'bell-hammer-echo',
    chapterId: 'blood-night',
    encounterId: 'a-que',
    isChapterEndCard: false,
    name: '钟槌余响',
    school: 'calm',
    glyph: '钟',
    flavor: '第三声响过，山路不再寂静。',
    description: '弹反窗口 +1 帧',
    effect: { parryWindowBonus: 1 },
  },
  {
    id: 'temple-returning-edge',
    chapterId: 'blood-night',
    encounterId: 'shen-ji-ming',
    isChapterEndCard: true,
    name: '正殿回锋',
    school: 'blade',
    glyph: '锋',
    flavor: '第二刀松柄时，旧事见底。',
    description: '普通斩收招 -2 帧',
    effect: { attackRecoveryReduction: 2 },
  },
];

/** 《血夜》三次免费三选一节点（入场、罗回后、段素后）。 */
export const CHAPTER_ONE_DRAFT_NODES: readonly StoryDraftNode[] = [
  {
    id: 'entry-draft',
    label: '山门初诀',
    requiredFacts: ['night-assault'],
    story: '南坡山道石匣里留着三页湿麻纸刀谱，带上一页再上山门。',
  },
  {
    id: 'after-luo-hui',
    label: '开沟残页',
    requiredFacts: ['drainage-open'],
    story: '排水沟既开，罗回护下的旧页也露出锋芒。',
  },
  {
    id: 'after-duan-su',
    label: '经阁余笺',
    requiredFacts: ['half-report-collected'],
    story: '赴钟楼之前，藏经楼暗格尚存最后一次选诀机会。',
  },
];

/** 《血夜》三处可选遗闻彩蛋（绑定独立灰盒 `blood-night-graybox-v1` 可走坐标）。 */
export const CHAPTER_ONE_STORY_SECRETS: readonly StorySecretDefinition[] = [
  {
    id: 'bamboo-cat',
    name: '竹林狸奴',
    glyph: '喵',
    hint: '避难药圃南侧竹影下传来轻响。',
    position: { x: 5850, y: 6550 },
    requiredFacts: ['drainage-open'],
    interactions: 1,
    radius: 120,
    steps: ['狸奴拨开湿叶，推来一张写着“归”字的纸签。'],
    story: '你留下半块干粮，纸签化作一枚可换签的旧记。',
  },
  {
    id: 'old-letter',
    name: '未寄的信',
    glyph: '信',
    hint: '藏经楼西南角似乎留着一封未寄之信。',
    position: { x: 1520, y: 4550 },
    requiredFacts: ['drainage-open'],
    interactions: 1,
    radius: 120,
    steps: ['灯座里压着一封没署名的短笺：“若你回来，别信我第一刀。”'],
    story: '你记下对练暗号，获得一枚换签机会。',
  },
  {
    id: 'old-bell-marks',
    name: '三枚旧钟刻痕',
    glyph: '痕',
    hint: '通往钟楼南侧的石地留着三道旧槌刻痕。',
    position: { x: 5650, y: 4650 },
    requiredFacts: ['half-report-collected'],
    interactions: 3,
    radius: 120,
    steps: [
      '第一道刻痕：当年报信早了一拍。',
      '第二道刻痕：有人想把钟绳藏进廊下。',
      '第三道刻痕：末摆退净处，正好能卡住横木。',
    ],
    story: '看清三枚刻痕后，可在最后一次抽签前额外换签一次。',
  },
];
