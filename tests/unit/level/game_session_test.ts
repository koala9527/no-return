import { getGameSession } from '@/gameplay/level/game-session';

test('scenes sharing a registry retain progress and audio settings without browser storage', () => {
  const data = new Map<string, unknown>();
  const registry = { get: (key: string): unknown => data.get(key), set: (key: string, value: unknown): void => { data.set(key, value); } };
  const battle = getGameSession(registry);
  battle.progress.complete('blood-night');
  battle.volume = 0;
  const chapters = getGameSession(registry);
  expect(chapters).toBe(battle);
  expect(chapters.progress.isUnlocked('lone-city')).toBe(true);
  expect(chapters.volume).toBe(0);
  expect(chapters.progress.isPersisted()).toBe(false);
});
