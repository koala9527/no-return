import {
  CARD_CATALOG,
  CARD_OFFER_COUNT,
  CARD_SCHOOLS,
  CARD_SLOT_COUNT,
  type CardDefinition,
  type CardSchool,
} from '@/config/card-config';
import {
  CHAPTER_ONE_DRAFT_NODES,
  CHAPTER_ONE_FIXED_CARDS,
  CHAPTER_ONE_STORY_SECRETS,
  type StoryDraftNode,
  type StorySecretDefinition,
} from '@/config/chapter-one-cards';
import { COMBAT_MODIFIER_DEFAULTS, PLAYER_CONFIG } from '@/config/player-config';
import type { Vec2 } from '@/gameplay/collision/types';
import type { CombatModifiers } from '@/gameplay/player/types';

/** 局内待选的三选一候选；同一节点反复打开或重试保持一致。 */
export interface CampaignCardOffer {
  nodeId: string;
  cards: string[];
  rerolled: boolean;
}

/** 脱离 Phaser/存储的可序列化局内心诀快照。 */
export interface CampaignCardRunState {
  version: 1;
  seed: number;
  owned: string[];
  equipped: string[];
  claimedDraftIds: string[];
  claimedFixedRewardIds: string[];
  pending: CampaignCardOffer | null;
  rerolls: number;
  rerollSources: string[];
  carriedEndCardId: string | null;
}

export interface CampaignCardEffects extends CombatModifiers {
  combos: string[];
}

export interface CampaignSecretState {
  steps: Record<string, number>;
}

export interface CampaignSecretInteraction {
  secret: StorySecretDefinition;
  step: number;
  text: string;
  found: boolean;
}

const MULTIPLIER_KEYS: (keyof CombatModifiers)[] = [
  'moveMultiplier',
  'dodgeSpeedMultiplier',
  'dashMultiplier',
  'wearMultiplier',
];

const ALL_DEFAULT_CARDS: readonly CardDefinition[] = [
  ...CARD_CATALOG,
  ...CHAPTER_ONE_FIXED_CARDS,
];

const uniqueStrings = (value: unknown): value is string[] =>
  Array.isArray(value)
  && value.every((id) => typeof id === 'string')
  && new Set(value).size === value.length;

/**
 * 按 GDD §4 公式计算最多三张不同已装备心诀的效果与二/三件套组合。
 * 加成相加、倍率连乘后统一钳制上限/下限。
 */
export function computeCampaignCardEffects(
  equipped: readonly string[],
  catalog: readonly CardDefinition[] = ALL_DEFAULT_CARDS,
): CampaignCardEffects {
  const byId = new Map(catalog.map((card) => [card.id, card]));
  const effects: CampaignCardEffects = { ...COMBAT_MODIFIER_DEFAULTS, combos: [] };
  const counts: Record<CardSchool, number> = { wind: 0, blade: 0, calm: 0 };

  const apply = (values: Partial<CombatModifiers>): void => {
    for (const [key, value] of Object.entries(values) as [keyof CombatModifiers, number][]) {
      if (MULTIPLIER_KEYS.includes(key)) effects[key] *= value;
      else effects[key] += value;
    }
  };

  for (const id of [...new Set(equipped)].filter((x) => byId.has(x)).slice(0, CARD_SLOT_COUNT)) {
    const card = byId.get(id)!;
    apply(card.effect);
    counts[card.school] += 1;
  }

  for (const school of Object.keys(counts) as CardSchool[]) {
    for (const combo of CARD_SCHOOLS[school].combos) {
      if (counts[school] >= combo.count) {
        effects.combos.push(combo.name);
        apply(combo.effect);
      }
    }
  }

  // GDD §4 统一钳制
  effects.moveMultiplier = Math.min(1.3, effects.moveMultiplier);
  effects.dodgeSpeedMultiplier = Math.min(1.3, effects.dodgeSpeedMultiplier);
  effects.dashMultiplier = Math.min(1.3, effects.dashMultiplier);
  effects.blockMoveBonus = Math.min(1 - PLAYER_CONFIG.block.moveModifier, effects.blockMoveBonus);
  effects.parryWindowBonus = Math.min(4, effects.parryWindowBonus);
  effects.dodgeIframeBonus = Math.min(3, effects.dodgeIframeBonus);
  effects.reachBonus = Math.min(20, effects.reachBonus);
  effects.arcBonus = Math.min(25, effects.arcBonus);
  effects.wearMultiplier = Math.max(0.65, effects.wearMultiplier);
  return effects;
}

/**
 * 新十关故事线局内心诀权威（C01）。
 * 与旧版 `CardRun` 完全独立；区分免费三选一来源（`claimedDraftIds`）与 Boss 固定掉落来源（`claimedFixedRewardIds`）。
 */
export class CampaignCardRun {
  private readonly draftNodes: readonly StoryDraftNode[];
  private readonly pool: readonly CardDefinition[];
  private readonly allCards: readonly CardDefinition[];
  private readonly validSecretIds: Set<string>;
  private state: CampaignCardRunState;
  private cachedEffects: CampaignCardEffects;

  constructor(options: {
    state?: unknown;
    seed?: number;
    draftNodes?: readonly StoryDraftNode[];
    pool?: readonly CardDefinition[];
    fixedCards?: readonly CardDefinition[];
    secrets?: readonly StorySecretDefinition[];
    carriedEndCardId?: string | null;
  } = {}) {
    this.draftNodes = options.draftNodes ?? CHAPTER_ONE_DRAFT_NODES;
    this.pool = options.pool ?? CARD_CATALOG;
    this.allCards = [...this.pool, ...(options.fixedCards ?? CHAPTER_ONE_FIXED_CARDS)];
    this.validSecretIds = new Set((options.secrets ?? CHAPTER_ONE_STORY_SECRETS).map((s) => s.id));

    if (this.isValidState(options.state)) {
      this.state = structuredClone(options.state);
    } else {
      const seed = typeof options.seed === 'number' && Number.isFinite(options.seed)
        ? (options.seed >>> 0)
        : (Math.floor(Math.random() * 0x100000000) >>> 0);
      const carried = options.carriedEndCardId && this.allCards.some((c) => c.id === options.carriedEndCardId)
        ? options.carriedEndCardId
        : null;
      this.state = {
        version: 1,
        seed,
        owned: carried ? [carried] : [],
        equipped: carried ? [carried] : [],
        claimedDraftIds: [],
        claimedFixedRewardIds: [],
        pending: null,
        rerolls: 0,
        rerollSources: [],
        carriedEndCardId: carried,
      };
    }
    this.cachedEffects = computeCampaignCardEffects(this.state.equipped, this.allCards);
  }

  get effects(): CampaignCardEffects {
    return { ...this.cachedEffects, combos: [...this.cachedEffects.combos] };
  }

  get catalog(): readonly CardDefinition[] {
    return this.allCards;
  }

  snapshot(): CampaignCardRunState {
    return structuredClone(this.state);
  }

  cardById(id: string): CardDefinition | undefined {
    return this.allCards.find((card) => card.id === id);
  }

  /** 返回当前可开启的下一个免费三选一节点（未领取且事实已满足）。 */
  eligibleDraftNode(committedFacts: readonly string[]): StoryDraftNode | null {
    if (this.state.pending) {
      return this.draftNodes.find((n) => n.id === this.state.pending!.nodeId) ?? null;
    }
    const facts = new Set(committedFacts);
    return this.draftNodes.find(
      (node) => !this.state.claimedDraftIds.includes(node.id)
        && node.requiredFacts.every((fact) => facts.has(fact)),
    ) ?? null;
  }

  /** 开启当前首个可领取的免费三选一；若已有待选候选则原样返回且不推进随机序列。 */
  openDraft(committedFacts: readonly string[]): CampaignCardOffer | null {
    if (this.state.pending) return structuredClone(this.state.pending);
    const node = this.eligibleDraftNode(committedFacts);
    if (!node) return null;
    const cards = this.drawFromPool([]);
    if (!cards.length) return null;
    this.state.pending = { nodeId: node.id, cards, rerolled: false };
    return structuredClone(this.state.pending);
  }

  /** 每个抽取点最多换签一次；仅替换当前候选，不领取心诀。 */
  reroll(): boolean {
    const offer = this.state.pending;
    if (!offer || offer.rerolled || this.state.rerolls <= 0) return false;
    const previous = offer.cards;
    const next = this.drawFromPool(previous);
    if (next.length < Math.min(CARD_OFFER_COUNT, this.availablePoolCount())) {
      const fallback = this.drawFromPool([]);
      if (fallback.every((id) => previous.includes(id))) {
        const extra = this.pool.find((c) => !this.state.owned.includes(c.id) && !previous.includes(c.id));
        if (extra) fallback[fallback.length - 1] = extra.id;
      }
      offer.cards = fallback;
    } else {
      offer.cards = next;
    }
    offer.rerolled = true;
    this.state.rerolls -= 1;
    return true;
  }

  /** 原子领取待选候选中的一张心诀；未满三槽自动装备。 */
  chooseDraftCard(cardId: string): boolean {
    const offer = this.state.pending;
    if (!offer || !offer.cards.includes(cardId) || this.state.owned.includes(cardId)) return false;
    this.state.owned.push(cardId);
    if (this.state.equipped.length < CARD_SLOT_COUNT) this.state.equipped.push(cardId);
    this.state.claimedDraftIds.push(offer.nodeId);
    this.state.pending = null;
    this.cachedEffects = computeCampaignCardEffects(this.state.equipped, this.allCards);
    return true;
  }

  /** 幂等发放 Boss 固定掉落心诀（与三选一节点来源分离）。 */
  grantFixedReward(rewardSourceId: string, cardId: string): boolean {
    if (!rewardSourceId.trim() || this.state.claimedFixedRewardIds.includes(rewardSourceId)) return false;
    if (!this.allCards.some((card) => card.id === cardId)) return false;
    this.state.claimedFixedRewardIds.push(rewardSourceId);
    if (!this.state.owned.includes(cardId)) {
      this.state.owned.push(cardId);
      if (this.state.equipped.length < CARD_SLOT_COUNT) this.state.equipped.push(cardId);
      this.cachedEffects = computeCampaignCardEffects(this.state.equipped, this.allCards);
    }
    return true;
  }

  /** 每个彩蛋最多发放一枚换签，重试与重复探查均不补发。 */
  grantReroll(sourceId: string): boolean {
    if (!this.validSecretIds.has(sourceId) || this.state.rerollSources.includes(sourceId)) return false;
    this.state.rerollSources.push(sourceId);
    this.state.rerolls += 1;
    return true;
  }

  /** 切换已拥有心诀装备态；满三槽时拒绝额外装备。 */
  toggleEquip(cardId: string): boolean {
    if (!this.state.owned.includes(cardId)) return false;
    if (this.state.equipped.includes(cardId)) {
      this.state.equipped = this.state.equipped.filter((id) => id !== cardId);
    } else if (this.state.equipped.length < CARD_SLOT_COUNT) {
      this.state.equipped.push(cardId);
    } else {
      return false;
    }
    this.cachedEffects = computeCampaignCardEffects(this.state.equipped, this.allCards);
    return true;
  }

  private availablePoolCount(): number {
    return this.pool.filter((c) => !this.state.owned.includes(c.id)).length;
  }

  private drawFromPool(exclude: readonly string[]): string[] {
    const candidates = this.pool
      .map((card) => card.id)
      .filter((id) => !this.state.owned.includes(id) && !exclude.includes(id));
    for (let i = candidates.length - 1; i > 0; i -= 1) {
      this.state.seed = (Math.imul(this.state.seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor((this.state.seed / 0x100000000) * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    return candidates.slice(0, CARD_OFFER_COUNT);
  }

  private isValidState(value: unknown): value is CampaignCardRunState {
    if (!value || typeof value !== 'object') return false;
    const s = value as Partial<CampaignCardRunState>;
    const knownCard = (id: string): boolean => this.allCards.some((card) => card.id === id);
    if (s.version !== 1 || !Number.isSafeInteger(s.seed) || s.seed! < 0 || s.seed! > 0xffffffff) return false;
    if (!uniqueStrings(s.owned) || !uniqueStrings(s.equipped)) return false;
    if (!uniqueStrings(s.claimedDraftIds) || !uniqueStrings(s.claimedFixedRewardIds)) return false;
    if (!uniqueStrings(s.rerollSources)) return false;
    if (s.owned.some((id) => !knownCard(id))) return false;
    if (s.equipped.length > CARD_SLOT_COUNT || s.equipped.some((id) => !s.owned!.includes(id))) return false;
    if (s.claimedDraftIds.some((id) => !this.draftNodes.some((n) => n.id === id))) return false;
    if (s.rerollSources.some((id) => !this.validSecretIds.has(id))) return false;
    if (!Number.isSafeInteger(s.rerolls) || s.rerolls! < 0 || s.rerolls! > s.rerollSources.length) return false;
    if (s.carriedEndCardId !== null && (typeof s.carriedEndCardId !== 'string' || !knownCard(s.carriedEndCardId))) {
      return false;
    }
    if (s.pending === null) return true;
    const p = s.pending;
    return !!p
      && typeof p.nodeId === 'string'
      && this.draftNodes.some((n) => n.id === p.nodeId)
      && !s.claimedDraftIds.includes(p.nodeId)
      && typeof p.rerolled === 'boolean'
      && uniqueStrings(p.cards)
      && p.cards.length > 0
      && p.cards.length <= CARD_OFFER_COUNT
      && p.cards.every((id) => knownCard(id) && !s.owned!.includes(id));
  }
}

/** 故事线可选彩蛋探查权威（基于事实前置与位置半径）。 */
export class CampaignSecretJournal {
  private readonly steps: Record<string, number> = {};

  constructor(
    private readonly secrets: readonly StorySecretDefinition[] = CHAPTER_ONE_STORY_SECRETS,
    resume?: unknown,
  ) {
    const raw = resume && typeof resume === 'object' ? (resume as Partial<CampaignSecretState>).steps : undefined;
    for (const secret of this.secrets) {
      const count = raw && typeof raw === 'object' ? raw[secret.id] : 0;
      this.steps[secret.id] = typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 && count <= secret.interactions
        ? count : 0;
    }
  }

  get definitions(): readonly StorySecretDefinition[] {
    return this.secrets;
  }

  get discovered(): string[] {
    return this.secrets.filter((s) => this.steps[s.id] === s.interactions).map((s) => s.id);
  }

  snapshot(): CampaignSecretState {
    return { steps: { ...this.steps } };
  }

  unlockedSecrets(committedFacts: readonly string[]): StorySecretDefinition[] {
    const facts = new Set(committedFacts);
    return this.secrets.filter((s) => s.requiredFacts.every((f) => facts.has(f)));
  }

  nearby(position: Vec2, committedFacts: readonly string[]): StorySecretDefinition | null {
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return null;
    const facts = new Set(committedFacts);
    const matches = this.secrets
      .filter((s) => s.requiredFacts.every((f) => facts.has(f))
        && this.steps[s.id] < s.interactions
        && Math.hypot(position.x - s.position.x, position.y - s.position.y) <= s.radius)
      .sort((a, b) => Math.hypot(position.x - a.position.x, position.y - a.position.y)
        - Math.hypot(position.x - b.position.x, position.y - b.position.y));
    return matches[0] ? structuredClone(matches[0]) : null;
  }

  interact(position: Vec2, committedFacts: readonly string[]): CampaignSecretInteraction | null {
    const secret = this.nearby(position, committedFacts);
    if (!secret) return null;
    const step = this.steps[secret.id] + 1;
    this.steps[secret.id] = step;
    return {
      secret,
      step,
      text: secret.steps[step - 1] ?? secret.story,
      found: step === secret.interactions,
    };
  }
}
