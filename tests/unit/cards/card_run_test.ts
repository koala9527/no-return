import { CardRun, computeCardEffects } from '@/gameplay/cards/card-run';
import { CARD_CATALOG, CARD_REWARDS } from '@/config/card-config';

describe('CardRun', () => {
  test('secrets award one reroll each; reroll changes candidates without granting a card', () => {
    const run = new CardRun({ seed: 24 });
    expect(run.reroll()).toBe(false);
    expect(run.grantReroll('missing')).toBe(false);
    expect(run.grantReroll('old-bell')).toBe(true);
    expect(run.grantReroll('old-bell')).toBe(false);
    expect(run.reroll()).toBe(false); // no pending choice, no token lost
    const first = run.openReward(0)!;
    expect(run.reroll()).toBe(true);
    expect([...run.snapshot().pending!.cards].sort()).not.toEqual([...first.cards].sort());
    expect(run.snapshot().rerolls).toBe(0);
    expect(run.snapshot().owned).toHaveLength(0);
    expect(run.reroll()).toBe(false);
    const retry = new CardRun({ state: run.snapshot() });
    expect(retry.grantReroll('old-bell')).toBe(false);
    expect(retry.snapshot().pending).toEqual(run.snapshot().pending);
    expect(retry.grantReroll('bamboo-cat')).toBe(true);
    expect(retry.snapshot().rerolls).toBe(1);
  });
  test('starts with three distinct candidates, no owned cards and neutral effects', () => {
    const run = new CardRun({ seed: 24 });
    expect(run.snapshot().owned).toEqual([]);
    const offer = run.openReward(0)!;
    expect(offer.cards).toHaveLength(3);
    expect(new Set(offer.cards).size).toBe(3);
    expect(offer.cards.every((id) => CARD_CATALOG.some((card) => card.id === id))).toBe(true);
    expect(run.effects.moveMultiplier).toBe(1);
  });

  test('opening repeatedly or retrying preserves candidates, and reward is claimed once', () => {
    const run = new CardRun({ seed: 4 });
    const first = run.openReward(0)!;
    expect(run.openReward(0)).toEqual(first);
    const retry = new CardRun({ state: run.snapshot(), seed: 999 });
    expect(retry.openReward(0)).toEqual(first);
    expect(retry.choose('missing')).toBe(false);
    expect(retry.choose(first.cards[0])).toBe(true);
    expect(retry.choose(first.cards[0])).toBe(false);
    expect(retry.openReward(0)).toBeNull();
    expect(new CardRun({ state: retry.snapshot() }).openReward(0)).toBeNull();
    expect(retry.snapshot().owned).toEqual([first.cards[0]]);
    expect(retry.snapshot().equipped).toEqual([first.cards[0]]);
  });

  test('a full run earns six unique cards, equips only three, and does not offer owned cards', () => {
    const run = new CardRun({ seed: 12 });
    for (const reward of CARD_REWARDS) {
      const offer = run.openReward(reward.afterDefeated)!;
      expect(offer.id).toBe(reward.id);
      expect(offer.cards.some((id) => run.snapshot().owned.includes(id))).toBe(false);
      run.choose(offer.cards[0]);
    }
    expect(run.snapshot().owned).toHaveLength(6);
    expect(new Set(run.snapshot().owned).size).toBe(6);
    expect(run.snapshot().equipped).toHaveLength(3);
    expect(run.openReward(24)).toBeNull();
    expect(run.toggle('missing')).toBe(false);
    const state = run.snapshot();
    expect(run.toggle(state.owned[3])).toBe(false);
    expect(run.toggle(state.equipped[0])).toBe(true);
    expect(run.toggle(state.owned[3])).toBe(true);
    expect(run.snapshot().equipped).toHaveLength(3);
  });

  test('a new chapter resets cards; a retry preserves the exact seed, inventory and combinations', () => {
    const run = new CardRun({ seed: 100 });
    for (const reward of CARD_REWARDS.slice(0, 3)) run.choose(run.openReward(reward.afterDefeated)!.cards[0]);
    const resumed = new CardRun({ state: run.snapshot() });
    expect(resumed.snapshot()).toEqual(run.snapshot());
    expect(resumed.effects).toEqual(run.effects);
    expect(resumed.openReward(12)).toEqual(run.openReward(12));
    expect(new CardRun({ seed: 100 }).snapshot().owned).toEqual([]);
  });

  test('snapshots and offers cannot mutate the live inventory', () => {
    const run = new CardRun({ seed: 5 });
    const offer = run.openReward(0)!;
    offer.cards.length = 0;
    const snap = run.snapshot(); snap.pending!.cards.length = 0; snap.owned.push('long-edge');
    expect(run.snapshot().pending?.cards).toHaveLength(3);
    expect(run.snapshot().owned).toHaveLength(0);
  });

  test('rejects invalid reward counts and discards incompatible or corrupt retry state', () => {
    for (const n of [-1, NaN, Infinity, 0.5]) expect(new CardRun().openReward(n)).toBeNull();
    for (const state of [null, [], { version: 99 }, { version: 1, seed: NaN, owned: ['missing'] }]) {
      expect(new CardRun({ state }).snapshot().owned).toEqual([]);
    }
  });

  test('rejects a phantom seventh pending reward with a missing id after all rewards were claimed', () => {
    const run = new CardRun({ seed: 24 });
    for (const reward of CARD_REWARDS) run.choose(run.openReward(reward.afterDefeated)!.cards[0]);
    const state = run.snapshot();
    const corrupt = { ...state, pending: { cards: CARD_CATALOG.filter(card => !state.owned.includes(card.id)).map(card => card.id) } };
    expect(new CardRun({ state: corrupt }).snapshot().owned).toEqual([]);
  });

  test('all valid seeds produce complete runs without duplicates or empty offers', () => {
    for (let seed = 0; seed < 120; seed++) {
      const run = new CardRun({ seed });
      for (const reward of CARD_REWARDS) {
        const offer = run.openReward(reward.afterDefeated)!;
        expect(offer.cards).toHaveLength(3);
        expect(new Set(offer.cards).size).toBe(3);
        expect(run.choose(offer.cards[seed % 3])).toBe(true);
      }
      expect(run.snapshot().claimed).toHaveLength(CARD_REWARDS.length);
    }
  });
});

describe('card combinations', () => {
  test('only equipped unique known cards contribute, capped at three slots', () => {
    const base = computeCardEffects([]);
    expect(computeCardEffects(['missing'])).toEqual(base);
    expect(computeCardEffects(['light-step', 'light-step'])).toEqual(computeCardEffects(['light-step']));
    expect(computeCardEffects(['light-step', 'snow-step', 'roaming-dragon', 'long-edge']))
      .toEqual(computeCardEffects(['light-step', 'snow-step', 'roaming-dragon']));
  });
  test('two wind cards activate pursuit; three also activate the extra dodge window', () => {
    const two = computeCardEffects(['light-step', 'snow-step']);
    expect(two.moveMultiplier).toBeCloseTo(1.1);
    expect(two.dodgeCooldownReduction).toBe(4);
    expect(two.dodgeSpeedMultiplier).toBeCloseTo(1.18);
    expect(two.combos).toEqual(['逐风']);
    const three = computeCardEffects(['light-step', 'snow-step', 'roaming-dragon']);
    expect(three.dodgeIframeBonus).toBe(3);
    expect(three.combos).toEqual(['逐风', '无痕']);
  });
  test('blade and calm combinations have real reach, timing, parry and durability effects', () => {
    const blade = computeCardEffects(['long-edge', 'swift-hand', 'break-army']);
    expect(blade.reachBonus).toBe(10); expect(blade.arcBonus).toBe(20);
    expect(blade.attackRecoveryReduction).toBe(2); expect(blade.heavyStartupReduction).toBe(3);
    expect(blade.heavyRecoveryReduction).toBe(6);
    const calm = computeCardEffects(['focus', 'iron-stance', 'sheathed-edge']);
    expect(calm.parryWindowBonus).toBe(4); expect(calm.blockMoveBonus).toBeCloseTo(0.12);
    expect(calm.wearMultiplier).toBeCloseTo(0.68);
  });
});
