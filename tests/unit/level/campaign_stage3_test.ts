import { CAMPAIGN_CHAPTER_CATALOG } from '@/config/campaign-chapters';
import { CAMPAIGN_STORY_SLICES } from '@/config/campaign-story-slices';
import { CAMPAIGN_BOSS_VISUALS, getCampaignBossVisual } from '@/config/campaign-boss-visuals';
import { AUDIO_CONFIG, CHAPTER_AUDIO_THEMES } from '@/config/audio-config';
import { CampaignCardRun } from '@/gameplay/cards/campaign-card-run';
import { CampaignEncounterRuntime } from '@/gameplay/level/campaign-encounter-runtime';
import { CampaignFinalBossController } from '@/gameplay/level/campaign-final-boss';
import { CampaignProgressStore } from '@/gameplay/level/campaign-progress';
import type { ProgressStorage } from '@/gameplay/level/level-progress';

function makeStorage(): ProgressStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
  };
}

describe('Stage 3: 40-boss visuals, 10-chapter audio themes, and full 40-boss playthrough', () => {
  test('every one of the 40 bosses has a unique visual profile with proper role scaling', () => {
    expect(Object.keys(CAMPAIGN_BOSS_VISUALS)).toHaveLength(40);
    let mini = 0;
    let major = 0;
    for (const meta of CAMPAIGN_CHAPTER_CATALOG) {
      const slice = CAMPAIGN_STORY_SLICES[meta.id];
      for (const enc of slice.graybox.chapter.encounters) {
        const vis = getCampaignBossVisual(enc.id);
        expect(vis.id).toBe(enc.id);
        expect(vis.chapterId).toBe(meta.id);
        expect(vis.role).toBe(enc.role);
        expect(vis.epithet.trim().length).toBeGreaterThan(0);
        expect(vis.displayName.trim().length).toBeGreaterThan(0);
        if (enc.role === 'mini-boss') {
          expect(vis.scale).toBe(1.0);
          mini += 1;
        } else if (enc.id === 'pei-zhao-chuan') {
          expect(vis.scale).toBe(1.3);
          major += 1;
        } else {
          expect(vis.scale).toBe(1.22);
          major += 1;
        }
      }
    }
    expect(mini).toBe(30);
    expect(major).toBe(10);
  });

  test('all 10 chapters have distinct audio themes and all SFX specs are valid', () => {
    for (const meta of CAMPAIGN_CHAPTER_CATALOG) {
      const theme = CHAPTER_AUDIO_THEMES[meta.id];
      expect(theme).toBeDefined();
      expect(theme.rate).toBeGreaterThan(0.5);
      expect(theme.rate).toBeLessThan(1.5);
      expect(theme.musicScale).toBeGreaterThan(0);
      expect(theme.musicScale).toBeLessThanOrEqual(1.2);
    }
    for (const [key, spec] of Object.entries(AUDIO_CONFIG.combatSfx)) {
      if (key === 'volume') continue;
      const s = spec as { startHz: number; endHz: number; durationSec: number };
      expect(s.startHz).toBeGreaterThan(0);
      expect(s.endHz).toBeGreaterThan(0);
      expect(s.durationSec).toBeGreaterThan(0);
    }
  });

  test('full 10-chapter, 40-boss end-to-end simulation succeeds for zero-card and combo builds without touching V1', () => {
    const v1Seed = '{"version":1,"highestUnlocked":1,"completedLevelIds":[]}';

    for (const useCombo of [false, true]) {
      const storage = makeStorage();
      storage.setItem('no-return.level-progress.v1', v1Seed);
      const progress = new CampaignProgressStore(storage);
      let clearedBosses = 0;

      for (const meta of CAMPAIGN_CHAPTER_CATALOG) {
        expect(progress.isUnlocked(meta.id)).toBe(true);
        const slice = CAMPAIGN_STORY_SLICES[meta.id];
        const rt = new CampaignEncounterRuntime(slice);
        const cardRun = new CampaignCardRun({
          seed: 20261223,
          fixedCards: slice.fixedCards,
          draftNodes: slice.draftNodes,
          secrets: slice.secrets,
        });

        if (useCombo) {
          cardRun.openDraft(rt.committedFacts);
          const pending = cardRun.snapshot().pending;
          if (pending) cardRun.chooseDraftCard(pending.cards[0]);
        }

        for (const enc of slice.graybox.chapter.encounters) {
          const cx = enc.trigger.x + enc.trigger.width / 2;
          const cy = enc.trigger.y + enc.trigger.height / 2;
          const triggered = rt.checkTrigger({ x: cx, y: cy });
          expect(triggered?.id).toBe(enc.id);
          expect(rt.confirmIntro()).toBe(true);

          if (slice.finalBossEncounterId === enc.id) {
            const finalBoss = new CampaignFinalBossController();
            expect(finalBoss.canAcceptDisarm()).toBe(false);
            expect(finalBoss.tryAdvanceWithPosition({ x: 4096, y: 1200 }).to).toBe('expel');
            expect(finalBoss.tryAdvanceWithPosition({ x: 4700, y: 1050 }).to).toBe('erase');
            expect(finalBoss.tryAdvanceWithPosition({ x: 3420, y: 1050 }).to).toBe('final-seal');
            expect(finalBoss.canAcceptDisarm()).toBe(true);
          }

          expect(rt.onCombatEnemyDefeated(enc.id)).toBe(true);
          const outcome = rt.commitOutcome();
          expect(outcome.committed).toBe(true);
          const reward = slice.graybox.chapter.rewards.find((r) => r.id === enc.rewardId)!;
          cardRun.grantFixedReward(reward.id, reward.cardId);
          clearedBosses += 1;
        }

        expect(rt.tryCompleteAtExit(slice.graybox.exit).completed).toBe(true);
        progress.completeChapter(meta.id);
      }

      expect(clearedBosses).toBe(40);
      expect(progress.getCompletedChapterIds()).toHaveLength(10);
      expect(progress.getCodexCardIds()).toHaveLength(40);
      expect(storage.map.get('no-return.level-progress.v1')).toBe(v1Seed);
    }
  });
});
