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
  private memory = initialProgress();
  private persistent: boolean;

  constructor(storage: ProgressStorage | null = LevelProgressStore.browserStorage()) {
    this.storage = storage;
    this.persistent = storage !== null;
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

  /** 最近的进度是否能持久保存；失败时场景共用此实例继续会话内进度。 */
  isPersisted(): boolean { return this.persistent; }

  private read(): ProgressData {
    if (this.storage === null || !this.persistent) return this.memory;
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (raw === null) return this.memory;
      const value: unknown = JSON.parse(raw);
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return this.memory;
      const parsed = value as Partial<ProgressData>;
      const validIds = new Set(LEVEL_CONFIGS.map((level) => level.id));
      const highestUnlocked = Number.isInteger(parsed.highestUnlocked)
        ? Math.min(LEVEL_CONFIGS.length, Math.max(1, parsed.highestUnlocked as number))
        : 1;
      this.memory = {
        version: 1,
        highestUnlocked,
        completedLevelIds: Array.isArray(parsed.completedLevelIds)
          ? parsed.completedLevelIds.filter((id): id is string => typeof id === 'string' && validIds.has(id))
          : [],
      };
      return this.memory;
    } catch {
      return this.memory;
    }
  }

  private write(progress: ProgressData): void {
    this.memory = progress;
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(progress));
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
