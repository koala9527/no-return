import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CAMPAIGN_CHAPTER_CATALOG } from '@/config/campaign-chapters';
import { CampaignProgressStore } from '@/gameplay/level/campaign-progress';
import type { ProgressStorage } from '@/gameplay/level/level-progress';

interface V1Fixture {
  name: string;
  raw: string | null;
}

const fixtures: V1Fixture[] = JSON.parse(
  readFileSync(resolve(__dirname, '../../fixtures/campaign-v1-progress.json'), 'utf8'),
);

function makeMemoryStorage(initial: Record<string, string | null> = {}): ProgressStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  for (const [k, v] of Object.entries(initial)) {
    if (v !== null) map.set(k, v);
  }
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => { map.set(key, value); },
  };
}

describe('CampaignProgressStore (C02 V2 save & V1 read-only migration)', () => {
  test.each(fixtures)('V1 fixture "$name" starts ten-chapter progress at blood-night without mutating V1 key', ({ name, raw }) => {
    const storage = makeMemoryStorage({ 'no-return.level-progress.v1': raw });
    const store = new CampaignProgressStore(storage);

    expect(store.getContinueChapterId()).toBe('blood-night');
    expect(store.isUnlocked('blood-night')).toBe(true);
    expect(store.isUnlocked('lone-city')).toBe(false);
    expect(store.isUnlocked('no-return')).toBe(false);

    const legacy = store.getLegacyHistory();
    if (name === 'legacy-final') {
      expect(legacy.completedFinalLegacy).toBe(true);
      expect(legacy.completedIds).toContain('no-return');
    } else {
      expect(legacy.completedFinalLegacy).toBe(false);
    }

    // Complete blood-night -> unlocks lone-city, registers 4 Chapter 1 cards, leaves V1 untouched
    store.completeChapter('blood-night');
    expect(storage.map.get('no-return.level-progress.v1') ?? null).toBe(raw);
    expect(storage.map.has('no-return.campaign-progress.v2')).toBe(true);

    const reloaded = new CampaignProgressStore(storage);
    expect(reloaded.isUnlocked('lone-city')).toBe(true);
    expect(reloaded.isUnlocked('black-market')).toBe(false);
    expect(reloaded.getContinueChapterId()).toBe('lone-city');
    expect(reloaded.getCodexCardIds()).toEqual([
      'hold-the-gate',
      'page-after-ash',
      'bell-hammer-echo',
      'temple-returning-edge',
    ]);
  });

  test('ten-chapter no-return unlocks only after split-pass completes in V2', () => {
    const storage = makeMemoryStorage();
    const store = new CampaignProgressStore(storage);
    for (const meta of CAMPAIGN_CHAPTER_CATALOG.slice(0, 8)) {
      store.completeChapter(meta.id);
    }
    expect(store.isUnlocked('split-pass')).toBe(true);
    expect(store.isUnlocked('no-return')).toBe(false);
    store.completeChapter('split-pass');
    expect(store.isUnlocked('no-return')).toBe(true);
    expect(store.getContinueChapterId()).toBe('no-return');
  });

  test('corrupt V2 data falls back cleanly and quota failure preserves in-memory progress', () => {
    const corrupt = makeMemoryStorage({ 'no-return.campaign-progress.v2': '{bad-json' });
    const store = new CampaignProgressStore(corrupt);
    expect(store.getContinueChapterId()).toBe('blood-night');
    expect(store.getCompletedChapterIds()).toEqual([]);

    const quotaStorage: ProgressStorage = {
      getItem: () => null,
      setItem: () => { throw new Error('QuotaExceededError'); },
    };
    const memStore = new CampaignProgressStore(quotaStorage);
    memStore.completeChapter('blood-night');
    expect(memStore.isPersisted()).toBe(false);
    expect(memStore.getContinueChapterId()).toBe('lone-city');
    expect(new CampaignProgressStore(quotaStorage).getContinueChapterId()).toBe('blood-night');
  });
});
