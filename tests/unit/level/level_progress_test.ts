import { LEVEL_CONFIGS, getLevelConfig, getNextLevel } from '@/config/level-config';
import { LevelProgressStore, type ProgressStorage } from '@/gameplay/level/level-progress';

class MemoryStorage implements ProgressStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe('level config', () => {
  test('six chapters form an ordered progression', () => {
    expect(LEVEL_CONFIGS).toHaveLength(6);
    expect(LEVEL_CONFIGS.map((level) => level.chapter)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(getNextLevel(LEVEL_CONFIGS[4].id)?.id).toBe(LEVEL_CONFIGS[5].id);
    expect(getNextLevel(LEVEL_CONFIGS[5].id)).toBeNull();
  });

  test('invalid level id falls back to chapter one', () => {
    expect(getLevelConfig('missing').id).toBe(LEVEL_CONFIGS[0].id);
  });

  test('chapters escalate through elite encounters into one final boss', () => {
    expect(LEVEL_CONFIGS.every((level) => level.enemyEncounters.length > 0)).toBe(true);
    expect(LEVEL_CONFIGS.every((level) => level.enemyEncounters.at(-1)?.kind !== 'grunt')).toBe(true);
    expect(LEVEL_CONFIGS.slice(0, -1).flatMap((level) => level.enemyEncounters).some((enemy) => enemy.kind === 'boss')).toBe(false);
    expect(LEVEL_CONFIGS.at(-1)?.enemyEncounters.at(-1)).toEqual(expect.objectContaining({ kind: 'boss' }));
  });

  test('every chapter carries a bounded atmosphere profile', () => {
    for (const level of LEVEL_CONFIGS) {
      expect(level.atmosphere.mistAlpha).toBeGreaterThanOrEqual(0);
      expect(level.atmosphere.mistAlpha).toBeLessThanOrEqual(0.25);
      expect(level.atmosphere.moteCount).toBeGreaterThan(0);
    }
  });
});

describe('LevelProgressStore', () => {
  test('starts with chapter one unlocked', () => {
    const store = new LevelProgressStore(new MemoryStorage());
    const states = store.getLevelStates();
    expect(states[0].isUnlocked).toBe(true);
    expect(states.slice(1).every((state) => !state.isUnlocked)).toBe(true);
    expect(store.getContinueLevelId()).toBe(LEVEL_CONFIGS[0].id);
  });

  test('completing a chapter persists completion and unlocks only the next chapter', () => {
    const storage = new MemoryStorage();
    new LevelProgressStore(storage).complete(LEVEL_CONFIGS[0].id);

    const restored = new LevelProgressStore(storage);
    const states = restored.getLevelStates();
    expect(states[0].isCompleted).toBe(true);
    expect(states[1].isUnlocked).toBe(true);
    expect(states[2].isUnlocked).toBe(false);
    expect(restored.getContinueLevelId()).toBe(LEVEL_CONFIGS[1].id);
  });

  test('corrupt progress safely resets to chapter one', () => {
    const storage = new MemoryStorage();
    storage.setItem('no-return.level-progress.v1', '{broken');
    expect(new LevelProgressStore(storage).getContinueLevelId()).toBe(LEVEL_CONFIGS[0].id);
  });
});
