import {
  CHAPTER_ONE_DRAFT_NODES,
  CHAPTER_ONE_FIXED_CARDS,
  CHAPTER_ONE_STORY_SECRETS,
} from '@/config/chapter-one-cards';
import {
  CampaignCardRun,
  CampaignSecretJournal,
  computeCampaignCardEffects,
} from '@/gameplay/cards/campaign-card-run';

describe('CampaignCardRun & CampaignSecretJournal (C01)', () => {
  test('three free draft nodes unlock by facts, stay deterministic, and preserve pending offers across retries', () => {
    const run = new CampaignCardRun({ seed: 20261223 });
    expect(run.eligibleDraftNode([])).toBeNull();
    expect(run.eligibleDraftNode(['night-assault'])?.id).toBe(CHAPTER_ONE_DRAFT_NODES[0].id);

    const first = run.openDraft(['night-assault']);
    expect(first?.nodeId).toBe('entry-draft');
    expect(first?.cards).toHaveLength(3);
    expect(new Set(first?.cards).size).toBe(3);

    // Reopening or retrying returns identical offer without advancing PRNG
    expect(run.openDraft(['night-assault'])).toEqual(first);
    const retry1 = new CampaignCardRun({ state: run.snapshot() });
    const retry2 = new CampaignCardRun({ state: retry1.snapshot() });
    expect(retry2.openDraft(['night-assault'])).toEqual(first);

    expect(retry2.chooseDraftCard(first!.cards[0])).toBe(true);
    expect(retry2.snapshot().owned).toEqual([first!.cards[0]]);
    expect(retry2.snapshot().equipped).toEqual([first!.cards[0]]);
    expect(retry2.snapshot().claimedDraftIds).toEqual(['entry-draft']);
    expect(retry2.openDraft(['night-assault'])).toBeNull();

    // Second draft unlocked after drainage-open
    expect(retry2.openDraft(['night-assault', 'drainage-open'])?.nodeId).toBe('after-luo-hui');
  });

  test('Boss fixed cards grant idempotently apart from draft IDs and honor 3-slot cap + retry persistence', () => {
    const run = new CampaignCardRun({ seed: 42 });
    expect(run.grantFixedReward('luo-hui-fixed-reward', 'hold-the-gate')).toBe(true);
    expect(run.grantFixedReward('luo-hui-fixed-reward', 'hold-the-gate')).toBe(false);
    expect(run.grantFixedReward('duan-su-fixed-reward', 'page-after-ash')).toBe(true);
    expect(run.grantFixedReward('a-que-fixed-reward', 'bell-hammer-echo')).toBe(true);
    expect(run.grantFixedReward('shen-ji-ming-fixed-reward', 'temple-returning-edge')).toBe(true);

    const snap = run.snapshot();
    expect(snap.owned).toHaveLength(CHAPTER_ONE_FIXED_CARDS.length);
    expect(snap.equipped).toHaveLength(3);
    // Cannot equip a 4th card while 3 slots are full
    expect(run.toggleEquip('temple-returning-edge')).toBe(false);
    // Unequip one then equip the 4th
    expect(run.toggleEquip('page-after-ash')).toBe(true);
    expect(run.toggleEquip('temple-returning-edge')).toBe(true);

    // Two consecutive retries preserve exact loadout and reward claims
    const afterRetry1 = new CampaignCardRun({ state: run.snapshot() });
    const afterRetry2 = new CampaignCardRun({ state: afterRetry1.snapshot() });
    expect(afterRetry2.snapshot().owned).toEqual(snap.owned);
    expect(afterRetry2.snapshot().equipped).toEqual(['hold-the-gate', 'bell-hammer-echo', 'temple-returning-edge']);
    expect(afterRetry2.grantFixedReward('luo-hui-fixed-reward', 'hold-the-gate')).toBe(false);
  });

  test('school combos and GDD §4 clamps apply cleanly', () => {
    // Two calm fixed cards -> 照胆 (+2 parryWindowBonus) plus bell-hammer-echo (+1) = +3
    const calmTwo = computeCampaignCardEffects(['hold-the-gate', 'bell-hammer-echo']);
    expect(calmTwo.combos).toContain('照胆');
    expect(calmTwo.parryWindowBonus).toBe(3);
    expect(calmTwo.blockMoveBonus).toBeCloseTo(0.06, 6);

    // Three calm cards with focus -> 照胆 + 磐石, parry clamped to <= 4
    const calmThree = computeCampaignCardEffects(['hold-the-gate', 'bell-hammer-echo', 'focus']);
    expect(calmThree.combos).toEqual(expect.arrayContaining(['照胆', '磐石']));
    expect(calmThree.parryWindowBonus).toBe(4);
    expect(calmThree.wearMultiplier).toBeCloseTo(0.8, 6);

    // Three blade cards -> 断水 + 惊鸿
    const bladeThree = computeCampaignCardEffects(['long-edge', 'swift-hand', 'break-army']);
    expect(bladeThree.combos).toEqual(expect.arrayContaining(['断水', '惊鸿']));
    expect(bladeThree.reachBonus).toBe(10);
    expect(bladeThree.arcBonus).toBe(20);
    expect(bladeThree.heavyRecoveryReduction).toBe(6);

    // Three wind cards -> 逐风 + 无痕
    const windThree = computeCampaignCardEffects(['light-step', 'snow-step', 'roaming-dragon']);
    expect(windThree.combos).toEqual(expect.arrayContaining(['逐风', '无痕']));
    expect(windThree.dodgeSpeedMultiplier).toBeCloseTo(1.18, 6);
    expect(windThree.dodgeIframeBonus).toBe(3);
  });

  test('secrets require facts and proximity, grant one reroll per secret, and allow max one reroll per draft node', () => {
    const journal = new CampaignSecretJournal(CHAPTER_ONE_STORY_SECRETS);
    const run = new CampaignCardRun({ seed: 777 });

    // Before drainage-open, bamboo-cat is locked
    expect(journal.interact({ x: 5850, y: 6550 }, ['night-assault'])).toBeNull();

    // After drainage-open, bamboo-cat unlocks and grants 1 reroll
    const cat = journal.interact({ x: 5850, y: 6550 }, ['night-assault', 'drainage-open']);
    expect(cat?.found).toBe(true);
    expect(run.grantReroll(cat!.secret.id)).toBe(true);
    expect(run.grantReroll(cat!.secret.id)).toBe(false);

    // Multi-step bell marks before final draft
    expect(journal.interact({ x: 5650, y: 4650 }, ['half-report-collected'])?.found).toBe(false);
    expect(journal.interact({ x: 5650, y: 4650 }, ['half-report-collected'])?.found).toBe(false);
    const marks = journal.interact({ x: 5650, y: 4650 }, ['half-report-collected']);
    expect(marks?.found).toBe(true);
    expect(run.grantReroll(marks!.secret.id)).toBe(true);
    expect(run.snapshot().rerolls).toBe(2);

    // Draft reroll works once per draft node
    const offer = run.openDraft(['night-assault'])!;
    expect(run.reroll()).toBe(true);
    const rerolledOffer = run.snapshot().pending!;
    expect(rerolledOffer.rerolled).toBe(true);
    expect(rerolledOffer.cards).not.toEqual(offer.cards);
    expect(run.snapshot().rerolls).toBe(1);
    expect(run.reroll()).toBe(false);

    // Retry keeps remaining reroll and rerolled offer intact
    const resumed = new CampaignCardRun({ state: run.snapshot() });
    expect(resumed.snapshot().rerolls).toBe(1);
    expect(resumed.snapshot().pending).toEqual(rerolledOffer);
  });
});
