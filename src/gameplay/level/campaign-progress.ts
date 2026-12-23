import {
  CAMPAIGN_CHAPTER_CATALOG,
  DEFAULT_CAMPAIGN_CHAPTER_ID,
  type CampaignChapterMeta,
} from '@/config/campaign-chapters';
import type { ProgressStorage } from './level-progress';

const V1_SAVE_KEY = 'no-return.level-progress.v1';
const V2_SAVE_KEY = 'no-return.campaign-progress.v2';

interface CampaignProgressData {
  version: 2;
  completedChapterIds: string[];
  codexCardIds: string[];
}

export interface LegacyV1History {
  completedIds: string[];
  completedFinalLegacy: boolean;
}

export interface CampaignChapterSelectState {
  chapter: CampaignChapterMeta;
  isUnlocked: boolean;
  isCompleted: boolean;
}

function initialV2(): CampaignProgressData {
  return { version: 2, completedChapterIds: [], codexCardIds: [] };
}

/**
 * 新十关独立版本进度存储（C02）：`no-return.campaign-progress.v2`。
 * - 只读读取旧版 `no-return.level-progress.v1` 用作回顾历史，绝不写入/覆盖旧键。
 * - 十关解锁严格按 `completedChapterIds` 与章节顺序推导；旧版第六关 `no-return` 完成不会越级解锁新版终章。
 */
export class CampaignProgressStore {
  private readonly storage: ProgressStorage | null;
  private memory: CampaignProgressData = initialV2();
  private persistent: boolean;

  constructor(storage: ProgressStorage | null = CampaignProgressStore.browserStorage()) {
    this.storage = storage;
    this.persistent = storage !== null;
  }

  /** 只读检查旧版 V1 存档历史；损坏或缺失时返回空历史。 */
  getLegacyHistory(): LegacyV1History {
    if (this.storage === null) return { completedIds: [], completedFinalLegacy: false };
    try {
      const raw = this.storage.getItem(V1_SAVE_KEY);
      if (raw === null) return { completedIds: [], completedFinalLegacy: false };
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { completedIds: [], completedFinalLegacy: false };
      }
      const list = (parsed as { completedLevelIds?: unknown }).completedLevelIds;
      const completedIds = Array.isArray(list)
        ? [...new Set(list.filter((id): id is string => typeof id === 'string'))]
        : [];
      return {
        completedIds,
        completedFinalLegacy: completedIds.includes('no-return'),
      };
    } catch {
      return { completedIds: [], completedFinalLegacy: false };
    }
  }

  /** 返回十关解锁与完成状态；首章始终开放，第 i 章依赖第 i-1 章在新版中已完成。 */
  getChapterStates(): CampaignChapterSelectState[] {
    const data = this.readV2();
    const completed = new Set(data.completedChapterIds);
    return CAMPAIGN_CHAPTER_CATALOG.map((chapter, index) => {
      const previous = index > 0 ? CAMPAIGN_CHAPTER_CATALOG[index - 1] : undefined;
      const isUnlocked = index === 0 || (previous !== undefined && completed.has(previous.id));
      return {
        chapter,
        isUnlocked,
        isCompleted: completed.has(chapter.id),
      };
    });
  }

  getCompletedChapterIds(): string[] {
    return [...this.readV2().completedChapterIds];
  }

  getCodexCardIds(): string[] {
    return [...this.readV2().codexCardIds];
  }

  /** 最早的已解锁且未完成章节；全通关则停在终章。 */
  getContinueChapterId(): string {
    const states = this.getChapterStates();
    const next = states.find((state) => state.isUnlocked && !state.isCompleted);
    if (next) return next.chapter.id;
    const unlocked = states.filter((state) => state.isUnlocked);
    return unlocked[unlocked.length - 1]?.chapter.id ?? DEFAULT_CAMPAIGN_CHAPTER_ID;
  }

  isUnlocked(chapterId: string): boolean {
    return this.getChapterStates().some((state) => state.chapter.id === chapterId && state.isUnlocked);
  }

  /** 幂等完成章节并登记该章四张固定心诀至图鉴。 */
  completeChapter(chapterId: string): void {
    const meta = CAMPAIGN_CHAPTER_CATALOG.find((c) => c.id === chapterId);
    if (!meta) return;
    const data = this.readV2();
    const completed = new Set(data.completedChapterIds);
    completed.add(chapterId);
    const codex = new Set(data.codexCardIds);
    for (const cardId of meta.fixedCardIds) codex.add(cardId);
    this.writeV2({
      version: 2,
      completedChapterIds: [...completed],
      codexCardIds: [...codex],
    });
  }

  isPersisted(): boolean {
    return this.persistent;
  }

  private readV2(): CampaignProgressData {
    if (this.storage === null || !this.persistent) return this.memory;
    try {
      const raw = this.storage.getItem(V2_SAVE_KEY);
      if (raw === null) return this.memory;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return this.memory;
      const obj = parsed as Partial<CampaignProgressData>;
      if (obj.version !== 2) return this.memory;
      const validChapters = new Set(CAMPAIGN_CHAPTER_CATALOG.map((c) => c.id));
      const validCards = new Set(CAMPAIGN_CHAPTER_CATALOG.flatMap((c) => c.fixedCardIds));
      this.memory = {
        version: 2,
        completedChapterIds: Array.isArray(obj.completedChapterIds)
          ? [...new Set(obj.completedChapterIds.filter((id): id is string => typeof id === 'string' && validChapters.has(id)))]
          : [],
        codexCardIds: Array.isArray(obj.codexCardIds)
          ? [...new Set(obj.codexCardIds.filter((id): id is string => typeof id === 'string' && validCards.has(id)))]
          : [],
      };
      return this.memory;
    } catch {
      return this.memory;
    }
  }

  private writeV2(data: CampaignProgressData): void {
    this.memory = data;
    try {
      this.storage?.setItem(V2_SAVE_KEY, JSON.stringify(data));
    } catch {
      this.persistent = false;
    }
  }

  private static browserStorage(): ProgressStorage | null {
    try {
      return typeof window === 'undefined' ? null : window.localStorage;
    } catch {
      return null;
    }
  }
}
