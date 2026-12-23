import { CHAPTER_ONE_FIXED_CARDS } from './chapter-one-cards';

/** 十关重构章节目录项；以稳定 ID 标识，不依赖旧版六关顺序。 */
export interface CampaignChapterMeta {
  id: string;
  order: number;
  title: string;
  delivered: boolean;
  fixedCardIds: readonly string[];
  endCardId: string;
  nextHint: string;
}

export const CAMPAIGN_CHAPTER_CATALOG: readonly CampaignChapterMeta[] = [
  {
    id: 'blood-night',
    order: 1,
    title: '血夜',
    delivered: true,
    fixedCardIds: CHAPTER_ONE_FIXED_CARDS.map((c) => c.id),
    endCardId: 'temple-returning-edge',
    nextHint: '半张丧报与鞘衬封山令回执同号，带两份证物去孤城找梁九。',
  },
  {
    id: 'lone-city',
    order: 2,
    title: '孤城',
    delivered: false,
    fixedCardIds: ['anvil-sleeper', 'empty-track-order', 'cold-iron-step', 'furnace-gap'],
    endCardId: 'furnace-gap',
    nextHint: '梁九指出销名券还有一联，趁煤车进黑市找黄秤。',
  },
  {
    id: 'black-market',
    order: 3,
    title: '黑市',
    delivered: false,
    fixedCardIds: ['copper-pan-center', 'paper-cut-seam', 'pillar-hidden-edge', 'half-breath-hide'],
    endCardId: 'half-breath-hide',
    nextHint: '假旗由苍廷粮路运送，凭冬票去狼口渡找认旗人。',
  },
  {
    id: 'northern-wastes',
    order: 4,
    title: '北荒',
    delivered: false,
    fixedCardIds: ['wolf-pass-hoof', 'lee-stone-wind', 'white-down-landing', 'flag-root-spear'],
    endCardId: 'flag-root-spear',
    nextHint: '北荒愿作证，双印交接牌指向皇城的娄见秋。',
  },
  {
    id: 'imperial-city',
    order: 5,
    title: '皇城',
    delivered: false,
    fixedCardIds: ['plain-tile-step', 'pivot-ruler', 'silent-bowl', 'desk-side-seal'],
    endCardId: 'desk-side-seal',
    nextHint: '拿到裴照川署名的销籍令，赴沉渡核验原件。',
  },
  {
    id: 'sunken-ferry',
    order: 6,
    title: '沉渡',
    delivered: false,
    fixedCardIds: ['shore-notch', 'still-flow-stele', 'reed-tag-gap', 'three-tide-ruler'],
    endCardId: 'three-tide-ruler',
    nextHint: '死数比涨水早半日，潮尺铜扣通往纸城。',
  },
  {
    id: 'paper-city',
    order: 7,
    title: '纸城',
    delivered: false,
    fixedCardIds: ['three-print-lookback', 'loose-leaf-edge', 'beam-hook-hand', 'folio-paperweight'],
    endCardId: 'folio-paperweight',
    nextHint: '底联可由本人合验，续粮去向指向赤盐井。',
  },
  {
    id: 'red-salt',
    order: 8,
    title: '赤盐',
    delivered: false,
    fixedCardIds: ['cracked-salt-step', 'dry-bank-blade', 'three-stop-hook', 'scale-old-edge'],
    endCardId: 'scale-old-edge',
    nextHint: '拿到历年续粮凭与师父最初署名，去裂关分路送证。',
  },
  {
    id: 'split-pass',
    order: 9,
    title: '裂关',
    delivered: false,
    fixedCardIds: ['ridge-drop-board', 'second-echo-beat', 'empty-hook-swap', 'three-post-lamps'],
    endCardId: 'three-post-lamps',
    nextHint: '三路驿站收件，证人可在旧盟台开口。',
  },
  {
    id: 'no-return',
    order: 10,
    title: '无归',
    delivered: false,
    fixedCardIds: ['outer-seat-lamp', 'answer-name-staff', 'half-slip-edge', 'third-bell-opens-gate'],
    endCardId: 'third-bell-opens-gate',
    nextHint: '当众核验并收刀，裴照川留下对簿。天岳门第三声钟响。',
  },
];

export const DEFAULT_CAMPAIGN_CHAPTER_ID = 'blood-night';
