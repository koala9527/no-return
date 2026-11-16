import { ChapterJourney, type ChapterCheckpoint } from '@/gameplay/level/chapter-journey';

const points: readonly ChapterCheckpoint[] = [
  { id: 'gate', label: '山门', afterDefeated: 0, position: { x: 100, y: 900 }, weaponId: 'long_saber' },
  { id: 'court', label: '演武坪', afterDefeated: 2, position: { x: 100, y: 600 }, weaponId: 'long_saber' },
  { id: 'duel', label: '正殿', afterDefeated: 3, position: { x: 100, y: 300 }, weaponId: 'long_saber' },
];

describe('ChapterJourney', () => {
  test('checkpoint advances only after the required encounter and never skips the boss', () => {
    const run = new ChapterJourney(points, 4);
    expect(run.checkpoint.id).toBe('gate');
    expect(run.defeatEnemy()).toBe(1);
    expect(run.checkpoint.id).toBe('gate');
    run.defeatEnemy();
    expect(run.checkpoint.id).toBe('court');
    run.defeatEnemy();
    expect(run.checkpoint.id).toBe('duel');
    expect(run.complete).toBe(false);
    run.defeatEnemy(); run.defeatEnemy();
    expect(run.defeated).toBe(4);
    expect(run.complete).toBe(true);
  });

  test('retry preserves time and death count but resets to the earned checkpoint', () => {
    const run = new ChapterJourney(points, 4);
    for (let i = 0; i < 10; i++) run.step();
    run.defeatEnemy(); run.recordDeath();
    const retried = new ChapterJourney(points, 4, run.retryState());
    expect(retried.defeated).toBe(0);
    expect(retried.deaths).toBe(1);
    expect(retried.elapsedFrames).toBe(10);
    retried.defeatEnemy(); retried.defeatEnemy(); retried.recordDeath();
    expect(new ChapterJourney(points, 4, retried.retryState()).defeated).toBe(2);
  });

  test('an unknown checkpoint and invalid counters do not skip content', () => {
    const run = new ChapterJourney(points, 4, { checkpointId: 'missing', deaths: -3, elapsedFrames: NaN });
    expect(run.checkpoint.id).toBe('gate');
    expect(run.deaths).toBe(0);
    expect(run.elapsedFrames).toBe(0);
  });

  test('returned checkpoint positions do not mutate configuration', () => {
    const run = new ChapterJourney(points, 4);
    run.checkpoint.position.x = 999;
    expect(points[0].position.x).toBe(100);
  });
});
