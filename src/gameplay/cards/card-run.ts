import { CARD_CATALOG, CARD_OFFER_COUNT, CARD_REWARDS, CARD_SCHOOLS, CARD_SLOT_COUNT, type CardSchool } from '@/config/card-config';
import { COMBAT_MODIFIER_DEFAULTS } from '@/config/player-config';
import type { CombatModifiers } from '@/gameplay/player/types';
import { CHAPTER_SECRETS } from '@/config/chapter-secret-config';

/** 同一奖励反复打开/重试返回相同候选；只有 choose 会领取。 */
export interface CardOffer { id: string; cards: string[] }
/** 仅在本次章节会话内传递，不写入浏览器存储。 */
export interface CardRunState {
  version: 1;
  seed: number;
  owned: string[];
  equipped: string[];
  claimed: string[];
  pending: CardOffer | null;
  rerolls: number;
  rerollSources: string[];
}
/** 实际战斗数值与生效组合名。 */
export interface CardEffects extends CombatModifiers { combos: string[] }

const known = (id: string): boolean => CARD_CATALOG.some((card) => card.id === id);
const uniqueStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((id) => typeof id === 'string') && new Set(value).size === value.length;
const multiplierKeys: (keyof CombatModifiers)[] = ['moveMultiplier', 'dodgeSpeedMultiplier', 'dashMultiplier', 'wearMultiplier'];

/** 计算最多三张不同已装备心诀；两件套与三件套叠加，不读取全局状态。 */
export function computeCardEffects(equipped: readonly string[]): CardEffects {
  const effects: CardEffects = { ...COMBAT_MODIFIER_DEFAULTS, combos: [] };
  const counts: Record<CardSchool, number> = { wind: 0, blade: 0, calm: 0 };
  const apply = (values: Partial<CombatModifiers>): void => {
    for (const [key, value] of Object.entries(values) as [keyof CombatModifiers, number][]) {
      if (multiplierKeys.includes(key)) effects[key] *= value;
      else effects[key] += value;
    }
  };
  for (const id of [...new Set(equipped)].filter(known).slice(0, CARD_SLOT_COUNT)) {
    const card = CARD_CATALOG.find((item) => item.id === id)!;
    apply(card.effect); counts[card.school]++;
  }
  for (const school of Object.keys(counts) as CardSchool[]) {
    for (const combo of CARD_SCHOOLS[school].combos) if (counts[school] >= combo.count) {
      effects.combos.push(combo.name); apply(combo.effect);
    }
  }
  return effects;
}

function validState(value: unknown): value is CardRunState {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<CardRunState>;
  if (s.version !== 1 || !Number.isSafeInteger(s.seed) || s.seed! < 0 || s.seed! > 0xffffffff) return false;
  if (!uniqueStrings(s.owned) || !uniqueStrings(s.equipped) || !uniqueStrings(s.claimed)) return false;
  if (s.owned.some((id) => !known(id)) || s.owned.length !== s.claimed.length || s.owned.length > CARD_REWARDS.length) return false;
  if (s.equipped.length > CARD_SLOT_COUNT || s.equipped.some((id) => !s.owned!.includes(id))) return false;
  if (s.claimed.some((id, index) => id !== CARD_REWARDS[index]?.id)) return false;
  if (!uniqueStrings(s.rerollSources) || s.rerollSources.some((id) => !CHAPTER_SECRETS.some((secret) => secret.id === id))) return false;
  if (!Number.isSafeInteger(s.rerolls) || s.rerolls! < 0 || s.rerolls! > s.rerollSources.length) return false;
  if (s.pending === null) return true;
  const p = s.pending;
  return !!p && typeof p.id === 'string' && p.id === CARD_REWARDS[s.claimed.length]?.id && uniqueStrings(p.cards) && p.cards.length === CARD_OFFER_COUNT
    && p.cards.every((id) => known(id) && !s.owned!.includes(id));
}

/** 局内抽卡/行囊权威：无 Phaser、无存储，重试通过快照显式恢复。 */
export class CardRun {
  private state: CardRunState;
  private cachedEffects: CardEffects;

  constructor({ state, seed = Math.floor(Math.random() * 0x100000000) }: { state?: unknown; seed?: number } = {}) {
    this.state = validState(state) ? structuredClone(state) : { version: 1, seed: seed >>> 0, owned: [], equipped: [], claimed: [], pending: null, rerolls: 0, rerollSources: [] };
    this.cachedEffects = computeCardEffects(this.state.equipped);
  }

  /** 只读值的副本；调用方不能反向改变生效数值。 */
  get effects(): CardEffects { return { ...this.cachedEffects, combos: [...this.cachedEffects.combos] }; }
  /** 提供重试与菜单使用的深拷贝。 */
  snapshot(): CardRunState { return structuredClone(this.state); }

  /** 只开启已达成的首个未领奖励；重复调用不再推进随机序列。 */
  openReward(defeated: number): CardOffer | null {
    if (!Number.isSafeInteger(defeated) || defeated < 0) return null;
    if (this.state.pending) return structuredClone(this.state.pending);
    const reward = CARD_REWARDS[this.state.claimed.length];
    if (!reward || reward.afterDefeated > defeated) return null;
    this.state.pending = { id: reward.id, cards: this.drawCandidates() };
    return structuredClone(this.state.pending);
  }

  private drawCandidates(): string[] {
    const pool = CARD_CATALOG.map((card) => card.id).filter((id) => !this.state.owned.includes(id));
    for (let i = pool.length - 1; i > 0; i--) {
      this.state.seed = (Math.imul(this.state.seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(this.state.seed / 0x100000000 * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, CARD_OFFER_COUNT);
  }

  /** 每处彩蛋最多发放一枚换签，重试和重复探查均不补发。 */
  grantReroll(source: string): boolean {
    if (!CHAPTER_SECRETS.some((secret) => secret.id === source) || this.state.rerollSources.includes(source)) return false;
    this.state.rerollSources.push(source); this.state.rerolls++;
    return true;
  }

  /** 只换当前候选、不领取心诀；新候选至少有一张与原候选不同。 */
  reroll(): boolean {
    if (!this.state.pending || this.state.rerolls <= 0) return false;
    const previous = this.state.pending.cards;
    const next = this.drawCandidates();
    if (next.every((id) => previous.includes(id))) {
      const replacement = CARD_CATALOG.find((card) => !this.state.owned.includes(card.id) && !previous.includes(card.id));
      if (replacement) next[next.length - 1] = replacement.id;
    }
    this.state.pending.cards = next; this.state.rerolls--;
    return true;
  }

  /** 原子领取：无效/重复选择不改变背包；前三张自动装备。 */
  choose(id: string): boolean {
    const offer = this.state.pending;
    if (!offer?.cards.includes(id) || this.state.owned.includes(id)) return false;
    this.state.owned.push(id);
    if (this.state.equipped.length < CARD_SLOT_COUNT) this.state.equipped.push(id);
    this.state.claimed.push(offer.id);
    this.state.pending = null;
    this.cachedEffects = computeCardEffects(this.state.equipped);
    return true;
  }

  /** 切换已得心诀；满槽时拒绝额外装备，先取下一张再放入。 */
  toggle(id: string): boolean {
    if (!this.state.owned.includes(id)) return false;
    if (this.state.equipped.includes(id)) this.state.equipped = this.state.equipped.filter((card) => card !== id);
    else if (this.state.equipped.length < CARD_SLOT_COUNT) this.state.equipped.push(id);
    else return false;
    this.cachedEffects = computeCardEffects(this.state.equipped);
    return true;
  }
}
