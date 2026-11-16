import type { Vec2 } from '@/gameplay/collision/types';

/** 可选彩蛋，解锁后靠近探查；发现不改变主线胜负。 */
export interface ChapterSecret {
  id: string;
  name: string;
  hint: string;
  glyph: string;
  position: Vec2;
  afterDefeated: number;
  interactions: number;
  radius: number;
  steps: readonly string[];
  story: string;
}

export const CHAPTER_SECRETS: readonly ChapterSecret[] = [
  { id: 'old-bell', name: '旧钟三声', hint: '山门牌楼内，旧钟似乎还会响。从正门进入。', glyph: '钟',
    position: { x: 1000, y: 1170 }, afterDefeated: 1, interactions: 3, radius: 88,
    steps: ['一声。锈尘落在石阶上。', '两声。钟腹传来轻响。', '三声。旧刀谱从钟腹滑落。'],
    story: '“三声收刀，回家吃饭。”\n钟腹刻着师兄幼时的字。\n那时你们还不知道，有些人再也回不来。' },
  { id: 'bamboo-cat', name: '竹林狸奴', hint: '竹林枪客身后的断桥守屋，檐下传来猫叫。', glyph: '喵',
    position: { x: 6575, y: 2390 }, afterDefeated: 6, interactions: 1, radius: 88,
    steps: ['狸奴拨开落叶，露出一张干净的纸签。'],
    story: '你蹲下身，把半块干粮放在石上。\n狸奴没有逃。它推来一张写着“归”字的纸签。\n也许这座山，还记得你。' },
  { id: 'old-letter', name: '未寄的信', hint: '问心双刃倒下后，去回廊偏殿的门内找旧灯。', glyph: '信',
    position: { x: 16850, y: 1170 }, afterDefeated: 19, interactions: 1, radius: 88,
    steps: ['灯座里藏着一封没有署名的信。'],
    story: '“若你回来，别信我第一刀。”\n信纸下是当年两人对练的暗号。\n你把信收好，决定听完他最后一式。' },
];

export const SECRET_ENDING = '三声旧钟、一只狸奴、一封未寄的信。你记住了山门原来的模样。';
