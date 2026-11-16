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

  test('the first playable slice and final chapter end in bosses, other prototype chapters retain elites', () => {
    expect(LEVEL_CONFIGS.every((level) => level.enemyEncounters.length > 0)).toBe(true);
    expect(LEVEL_CONFIGS.every((level) => level.enemyEncounters.at(-1)?.kind !== 'grunt')).toBe(true);
    expect(LEVEL_CONFIGS[0].enemyEncounters.at(-1)?.kind).toBe('boss');
    expect(LEVEL_CONFIGS.slice(1, -1).flatMap((level) => level.enemyEncounters).some((enemy) => enemy.kind === 'boss')).toBe(false);
    expect(LEVEL_CONFIGS.at(-1)?.enemyEncounters.at(-1)).toEqual(expect.objectContaining({ kind: 'boss' }));
  });

  test('chapter one has six route sections, hazards, safe checkpoints and 24 distinct encounters', () => {
    const first = LEVEL_CONFIGS[0];
    expect(first.enemyEncounters).toHaveLength(24);
    expect(first.layout?.bounds).toMatchObject({ width: 21600, height: 4400 });
    expect(first.layout?.buildings).toHaveLength(18);
    expect(first.layout?.routes?.[0]).toEqual(first.sections?.flatMap(section => section.trail));
    expect(first.hazards?.length).toBeGreaterThan(0);
    expect(first.checkpoints?.map((point) => point.afterDefeated)).toEqual([0, 4, 8, 12, 16, 20, 23]);
    expect(first.encounterGuides).toHaveLength(first.enemyEncounters.length);
    expect(first.enemyEncounters.at(-1)?.config?.chainAttacks).toBe(true);
    expect(first.enemyEncounters.at(-1)?.config?.guardOutsideOpening).toBe(true);
    for (const point of first.checkpoints ?? []) {
      for (const hazard of first.hazards ?? []) {
        const b = hazard.bounds;
        expect(point.position.x >= b.x && point.position.x <= b.x + b.width && point.position.y >= b.y && point.position.y <= b.y + b.height).toBe(false);
      }
    }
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

  test('blocked persistence still retains completion in the shared session store and reports unsaved state', () => {
    const storage: ProgressStorage = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    const store = new LevelProgressStore(storage);
    store.complete(LEVEL_CONFIGS[0].id);
    expect(store.getContinueLevelId()).toBe(LEVEL_CONFIGS[1].id);
    expect(store.isPersisted()).toBe(false);
  });

  test('storage-less mode advances within the same session', () => {
    const store = new LevelProgressStore(null);
    store.complete(LEVEL_CONFIGS[0].id);
    expect(store.isUnlocked(LEVEL_CONFIGS[1].id)).toBe(true);
    expect(store.isPersisted()).toBe(false);
  });

  test('null or unexpected storage values fall back without breaking startup', () => {
    for (const value of ['null', '42', '[]', '{"highestUnlocked":99,"completedLevelIds":["missing",false]}']) {
      const store = new LevelProgressStore({ getItem: () => value, setItem: () => undefined });
      expect(store.getLevelStates()).toHaveLength(6);
      expect(store.getLevelStates().every((state) => !state.isCompleted)).toBe(true);
    }
  });
});
