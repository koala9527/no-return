import { CHAPTER_SECRETS } from '@/config/chapter-secret-config';
import { SecretJournal } from '@/gameplay/level/secret-journal';
import { CARD_REWARDS } from '@/config/card-config';

describe('chapter secrets', () => {
  test('every reroll reward can be discovered before the last card draft', () => {
    for (const secret of CHAPTER_SECRETS) expect(secret.afterDefeated).toBeLessThan(CARD_REWARDS.at(-1)!.afterDefeated);
  });
  test('requires unlocked progress, finite coordinates and proximity', () => {
    const journal = new SecretJournal(); const bell = CHAPTER_SECRETS[0];
    expect(journal.interact(bell.id, bell.position, 0)).toBeNull();
    expect(journal.interact(bell.id, { x: 0, y: 0 }, 1)).toBeNull();
    expect(journal.interact(bell.id, { x: NaN, y: 360 }, 1)).toBeNull();
    expect(journal.interact('missing', bell.position, 24)).toBeNull();
    expect(journal.discovered).toEqual([]);
  });
  test('old bell needs three real interactions and only discovers once', () => {
    const journal = new SecretJournal(); const bell = CHAPTER_SECRETS[0];
    expect(journal.interact(bell.id, bell.position, 1)?.found).toBe(false);
    expect(journal.interact(bell.id, bell.position, 1)?.found).toBe(false);
    expect(journal.interact(bell.id, bell.position, 1)?.found).toBe(true);
    expect(journal.interact(bell.id, bell.position, 1)).toBeNull();
    expect(journal.discovered).toEqual([bell.id]);
    expect(journal.nearby(bell.position, 1)).toBeNull();
  });
  test('retry carries partial bell progress and found secrets without awarding twice', () => {
    const journal = new SecretJournal(); const bell = CHAPTER_SECRETS[0];
    journal.interact(bell.id, bell.position, 1);
    const retry = new SecretJournal(journal.snapshot());
    expect(retry.interact(bell.id, bell.position, 1)?.step).toBe(2);
    expect(retry.interact(bell.id, bell.position, 1)?.found).toBe(true);
    const nextRetry = new SecretJournal(retry.snapshot());
    expect(nextRetry.interact(bell.id, bell.position, 1)).toBeNull();
  });
  test('all three secrets produce the optional ending; new run resets it', () => {
    const journal = new SecretJournal();
    for (const secret of CHAPTER_SECRETS) for (let i = 0; i < secret.interactions; i++) journal.interact(secret.id, secret.position, 24);
    expect(journal.complete).toBe(true); expect(journal.discovered).toHaveLength(3);
    expect(new SecretJournal().complete).toBe(false);
    const snapshot = journal.snapshot(); snapshot.steps['old-bell'] = 0;
    expect(journal.complete).toBe(true);
  });
  test('corrupt retry data never invents discoveries or throws', () => {
    for (const state of [null, [], { steps: null }, { steps: { 'old-bell': Infinity, 'bamboo-cat': -1 } }]) {
      expect(new SecretJournal(state).discovered).toEqual([]);
    }
  });
});
