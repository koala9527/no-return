import { DEFAULT_LEVEL_ID, LEVEL_CONFIGS, getNextLevel } from '@/config/level-config';
import type { LevelSelectState } from './types';

const SAVE_KEY = 'no-return.level-progress.v1';

interface ProgressData {
  version: 1;
  highestUnlocked: number;
  completedLevelIds: string[];
}

/** localStorage 所需的最小接口，便于无浏览器环境测试。 */
export interface ProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function initialProgress(): ProgressData {
  return { version: 1, highestUnlocked: 1, completedLevelIds: [] };
}

/**
 * 章节进度存储。读取失败或存档损坏时回退到首章，不阻断游戏启动。
 */
export class LevelProgressStore {
  private readonly storage: ProgressStorage | null;

  constructor(storage: ProgressStorage | null = LevelProgressStore.browserStorage()) {
    this.storage = storage;
  }

  /** 返回所有章节的锁定与完成状态。 */
  getLevelStates(): LevelSelectState[] {
    const progress = this.read();
    const completed = new Set(progress.completedLevelIds);
    return LEVEL_CONFIGS.map((level) => ({
      level,
      isUnlocked: level.chapter <= progress.highestUnlocked,
      isCompleted: completed.has(level.id),
    }));
  }

  /** 是否已解锁指定章节。 */
  isUnlocked(levelId: string): boolean {
    return this.getLevelStates().some((state) => state.level.id === levelId && state.isUnlocked);
  }

  /** 标记通关并解锁紧邻的下一章。 */
  complete(levelId: string): void {
    const level = LEVEL_CONFIGS.find((candidate) => candidate.id === levelId);
    if (level === undefined) return;

    const progress = this.read();
    const completed = new Set(progress.completedLevelIds);
    completed.add(levelId);
    const next = getNextLevel(levelId);
    progress.completedLevelIds = [...completed];
    progress.highestUnlocked = Math.max(progress.highestUnlocked, next?.chapter ?? level.chapter);
    this.write(progress);
  }

  /** “继续游戏”进入最早的已解锁未通关章节；全通关后停留最终章。 */
  getContinueLevelId(): string {
    const states = this.getLevelStates();
    const firstIncomplete = states.find((state) => state.isUnlocked && !state.isCompleted);
    if (firstIncomplete !== undefined) return firstIncomplete.level.id;
    const unlocked = states.filter((state) => state.isUnlocked);
    return unlocked[unlocked.length - 1]?.level.id ?? DEFAULT_LEVEL_ID;
  }

  private read(): ProgressData {
    if (this.storage === null) return initialProgress();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (raw === null) return initialProgress();
      const parsed = JSON.parse(raw) as Partial<ProgressData>;
      const validIds = new Set(LEVEL_CONFIGS.map((level) => level.id));
      const highestUnlocked = Number.isInteger(parsed.highestUnlocked)
        ? Math.min(LEVEL_CONFIGS.length, Math.max(1, parsed.highestUnlocked as number))
        : 1;
      return {
        version: 1,
        highestUnlocked,
        completedLevelIds: Array.isArray(parsed.completedLevelIds)
          ? parsed.completedLevelIds.filter((id): id is string => typeof id === 'string' && validIds.has(id))
          : [],
      };
    } catch {
      return initialProgress();
    }
  }

  private write(progress: ProgressData): void {
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(progress));
    } catch {
      // 隐私模式或存储配额不足时保持本次游戏可玩。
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
