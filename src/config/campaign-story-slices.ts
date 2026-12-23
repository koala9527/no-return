import { CHAPTER_ONE_STORY_SLICE } from './chapter-one-story-slice';
import {
  CHAPTER_ONE_DRAFT_NODES,
  CHAPTER_ONE_FIXED_CARDS,
  CHAPTER_ONE_STORY_SECRETS,
} from './chapter-one-cards';
import { CHAPTER_TWO_STORY_SLICE } from './chapter-two-story-slice';
import { CHAPTER_THREE_STORY_SLICE } from './chapter-three-story-slice';
import { CHAPTER_FOUR_STORY_SLICE } from './chapter-four-story-slice';
import { CHAPTER_FIVE_STORY_SLICE } from './chapter-five-story-slice';
import { CHAPTER_SIX_STORY_SLICE } from './chapter-six-story-slice';
import { CHAPTER_SEVEN_STORY_SLICE } from './chapter-seven-story-slice';
import { CHAPTER_EIGHT_STORY_SLICE } from './chapter-eight-story-slice';
import { CHAPTER_NINE_STORY_SLICE } from './chapter-nine-story-slice';
import { CHAPTER_TEN_STORY_SLICE } from './chapter-ten-story-slice';
import type { CampaignStorySliceSpec } from '@/gameplay/level/campaign-encounter-runtime';

/** 已交付可玩 2D 灰盒竖切的章节注册表（第 1–10 章全部就绪）。 */
export const CAMPAIGN_STORY_SLICES: Readonly<Record<string, CampaignStorySliceSpec>> = {
  'blood-night': {
    ...CHAPTER_ONE_STORY_SLICE,
    fixedCards: CHAPTER_ONE_FIXED_CARDS,
    draftNodes: CHAPTER_ONE_DRAFT_NODES,
    secrets: CHAPTER_ONE_STORY_SECRETS,
  },
  'lone-city': CHAPTER_TWO_STORY_SLICE,
  'black-market': CHAPTER_THREE_STORY_SLICE,
  'northern-wastes': CHAPTER_FOUR_STORY_SLICE,
  'imperial-city': CHAPTER_FIVE_STORY_SLICE,
  'sunken-ferry': CHAPTER_SIX_STORY_SLICE,
  'paper-city': CHAPTER_SEVEN_STORY_SLICE,
  'red-salt': CHAPTER_EIGHT_STORY_SLICE,
  'split-pass': CHAPTER_NINE_STORY_SLICE,
  'no-return': CHAPTER_TEN_STORY_SLICE,
};

/** 解析 URL 参数或章节 ID，默认回退至首章 `blood-night`。 */
export function getCampaignStorySlice(chapterId?: string | null): CampaignStorySliceSpec {
  if (chapterId && chapterId in CAMPAIGN_STORY_SLICES) {
    return CAMPAIGN_STORY_SLICES[chapterId];
  }
  return CAMPAIGN_STORY_SLICES['blood-night'];
}
