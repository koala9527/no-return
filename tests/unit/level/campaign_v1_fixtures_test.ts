import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { LEVEL_CONFIGS } from '@/config/level-config';
import { LevelProgressStore, type ProgressStorage } from '@/gameplay/level/level-progress';

interface V1Fixture {
  name: string;
  raw: string | null;
  expected: { continueLevelId: string; unlockedIds: string[]; completedIds: string[]; persisted: boolean };
}
const destination = resolve(__dirname, '../../fixtures/campaign-v1-progress.json');

/** 通过实际生产 Store 写出，再用全新 Store 读回，不手写 completed/highestUnlocked。 */
function generatedFixtures(): V1Fixture[] {
  return [
    { name: 'new', completeCount: 0, initial: null },
    { name: 'partial', completeCount: 2, initial: null },
    { name: 'legacy-final', completeCount: LEVEL_CONFIGS.length, initial: null },
    { name: 'corrupt', completeCount: 0, initial: '{broken' },
  ].map(({ name, completeCount, initial }) => {
    let raw: string | null = initial;
    const storage: ProgressStorage = { getItem: () => raw, setItem: (_key, value) => { raw = value; } };
    const writer = new LevelProgressStore(storage);
    for (const level of LEVEL_CONFIGS.slice(0, completeCount)) writer.complete(level.id);
    const restored = new LevelProgressStore(storage);
    const states = restored.getLevelStates();
    return { name, raw, expected: {
      continueLevelId: restored.getContinueLevelId(),
      unlockedIds: states.filter(state => state.isUnlocked).map(state => state.level.id),
      completedIds: states.filter(state => state.isCompleted).map(state => state.level.id),
      persisted: restored.isPersisted(),
    } };
  });
}

describe('legacy V1 migration fixtures', () => {
  test('四组夹具与当前生产 Store 的实际写入和恢复结果相同', () => {
    const fixtures = generatedFixtures();
    if (process.env.UPDATE_CAMPAIGN_FIXTURES === '1') {
      mkdirSync(dirname(destination), { recursive: true });
      writeFileSync(destination, JSON.stringify(fixtures, null, 2) + '\n', 'utf8');
    }
    expect(existsSync(destination)).toBe(true);
    expect(JSON.parse(readFileSync(destination, 'utf8'))).toEqual(fixtures);
    expect(fixtures.map(fixture => fixture.name)).toEqual(['new', 'partial', 'legacy-final', 'corrupt']);
    expect(fixtures.find(fixture => fixture.name === 'legacy-final')?.expected.completedIds).toContain('no-return');
  });

  test('读写受限时保留同一实例的会话进度，新实例不冒充已持久保存', () => {
    const storage: ProgressStorage = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    const store = new LevelProgressStore(storage);
    store.complete(LEVEL_CONFIGS[0].id);
    expect(store.isPersisted()).toBe(false);
    expect(store.getContinueLevelId()).toBe(LEVEL_CONFIGS[1].id);
    expect(new LevelProgressStore(storage).getContinueLevelId()).toBe(LEVEL_CONFIGS[0].id);
  });
});
