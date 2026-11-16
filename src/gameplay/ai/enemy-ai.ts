import type { Vec2 } from '@/gameplay/collision/types';
import type { EntityId, IFrameClock } from '@/core/frame-clock';
import { computeAwareness } from './perception';
import { TELEGRAPH_MIN_FRAMES } from '@/config/enemy-config';
import type {
  AiTier,
  EnemyActionStateView,
  EnemyAttack,
  EnemyAttackPhase,
  EnemyConfig,
  EnemyState,
  PlayerView,
} from './types';

const RAD_TO_DEG = 180 / Math.PI;
const FPS = 60;
/** 弹反成功施加的硬直(entities.yaml parry_counter_stun,ADR-004 D22)。 */
const PARRY_COUNTER_STUN = 30;
const EPS = 1e-4;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
}

function normalize(v: Vec2): Vec2 {
  const m = Math.hypot(v.x, v.y);
  return m < EPS ? { x: 0, y: 0 } : { x: v.x / m, y: v.y / m };
}

/** 将 `from` 朝 `toward` 旋转至多 `maxDeg` 度(单位向量)。 */
function rotateToward(from: Vec2, toward: Vec2, maxDeg: number): Vec2 {
  const a0 = Math.atan2(from.y, from.x);
  const a1 = Math.atan2(toward.y, toward.x);
  let diff = a1 - a0;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const maxRad = (maxDeg * Math.PI) / 180;
  const a = a0 + clamp(diff, -maxRad, maxRad);
  return { x: Math.cos(a), y: Math.sin(a) };
}

/**
 * EnemyAI —— 敌人行为状态机(Logic BLOCKING,ADR-001 D6 / ADR-003 D16-17)。
 *
 * 见 `design/gdd/enemy-ai.md`。对称实现 combat 所需只读接口(getActionStateView/getFacing/
 * getPosition/is_invincible…)。纯逻辑 + DI(clock + LoS + 玩家视图 + 攻击令牌),确定性可测。
 *
 * - **D6 同帧优先级总序**:Dead>Stagger>BackstabReact>Attack>Approach>Search>Reposition。
 * - **感知**(D16):`d≤Ra AND LoS AND (θ≤Cv OR d≤Rc)`;背刀盲区=锥外且超近身半径。
 * - **telegraph 确定性 + 起始帧锁定朝向**(D4/D17):相位计数走 `clock.localFrame`(冻结感知,D2);
 *   telegraph<8 auto-clamp+warn(D5)。
 * - 帧计数经 `localFrame` → hit-stop husk / 暂停自动冻结(ADR-001 D2)。
 */
export class EnemyAI {
  readonly id: EntityId;
  private readonly clock: IFrameClock;
  private readonly cfg: EnemyConfig;
  private readonly attacks: EnemyAttack[];
  private nextAttackIndex = 0;
  private readonly los: (from: Vec2, to: Vec2) => boolean;
  private readonly hasAttackToken: () => boolean;
  private readonly move: (from: Vec2, delta: Vec2) => Vec2;
  private readonly attackRadius: number;
  private readonly turnRatePerFrame: number;

  private state: EnemyState = 'Idle';
  private attackPhase: EnemyAttackPhase = 'none';
  private currentAttack: EnemyAttack | null = null;
  private phaseStartLocalFrame = 0;
  private position: Vec2;
  private facing: Vec2;
  private aimLocked = false;

  private cooldownRemaining = 0;
  private parriedStunRemaining = 0;
  private defendRemaining = 0;
  private defendCooldownRemaining = 0;
  private defendStartLocalFrame = 0;
  private threatFrames = 0;
  private searchTimer = 0;
  private hadAwareness = false;
  private dead = false;
  private emptyHanded = false;
  private suspended = false;
  private lastKnownPlayerPos: Vec2 = { x: 0, y: 0 };

  // 缓存感知
  private distance = Infinity;
  private angleDeg = 180;
  private inBackArc = false;
  private aware = false;

  constructor(deps: {
    entityId: EntityId;
    clock: IFrameClock;
    config: EnemyConfig;
    los: (from: Vec2, to: Vec2) => boolean;
    initialPosition: Vec2;
    initialFacing?: Vec2;
    hasAttackToken?: () => boolean;
    move?: (from: Vec2, delta: Vec2) => Vec2;
  }) {
    this.id = deps.entityId;
    this.clock = deps.clock;
    this.cfg = deps.config;
    this.los = deps.los;
    this.hasAttackToken = deps.hasAttackToken ?? ((): boolean => true);
    this.move = deps.move ?? ((_from, delta) => delta);
    this.position = { ...deps.initialPosition };
    this.facing = deps.initialFacing ? normalize(deps.initialFacing) : { x: 0, y: 1 };
    this.attackRadius = deps.config.weaponAttackRange + deps.config.attackBuffer;
    this.turnRatePerFrame = deps.config.turnRateDegPerS / FPS;

    // telegraph 绝对地板钳制(D5:含精英,低于 8 auto-clamp + warn)
    this.attacks = deps.config.attacks.map((atk) => {
      if (atk.telegraphFrames < TELEGRAPH_MIN_FRAMES) {
        // eslint-disable-next-line no-console
        console.warn(
          `[EnemyAI] attack '${atk.id}' telegraphFrames=${atk.telegraphFrames} < ${TELEGRAPH_MIN_FRAMES}; clamped.`,
        );
        return { ...atk, telegraphFrames: TELEGRAPH_MIN_FRAMES };
      }
      return { ...atk };
    });
  }

  // ============ 每帧推进 ============

  update(player: PlayerView): void {
    if (this.dead) {
      this.state = 'Dead';
      return;
    }
    if (this.clock.isFrozen(this.id) || this.suspended) {
      return; // 冻结(hit-stop husk / 暂停)不行动,localFrame 亦不进 → 相位自动冻结
    }

    this.perceive(player);

    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining -= 1;
    }
    if (this.defendCooldownRemaining > 0) this.defendCooldownRemaining -= 1;
    if (this.parriedStunRemaining > 0) {
      this.parriedStunRemaining -= 1;
      this.state = 'Stagger';
      return; // 硬直中不行动
    }

    if (this.state === 'Defend') {
      this.facing = rotateToward(this.facing, this.dirToPlayer(player), this.turnRatePerFrame);
      this.defendRemaining -= 1;
      if (this.defendRemaining <= 0) this.state = 'Alert';
      return;
    }

    // 攻击中:推进相位(committed,除 Dead/parry 已在上处理)
    if (this.state === 'Attack' && this.attackPhase !== 'none') {
      this.advanceAttack(player);
      return;
    }

    if (this.shouldReactToThreat(player)) {
      this.threatFrames += 1;
      const reactionFrames = Math.max(1, this.cfg.defendReactionFrames ?? 1);
      if (this.threatFrames >= reactionFrames) this.startDefend();
      else this.state = 'Alert';
      return;
    }
    this.threatFrames = 0;

    // 预锁相位:朝玩家转向(≤ turn_rate/frame)
    if (this.aware) {
      this.facing = rotateToward(this.facing, this.dirToPlayer(player), this.turnRatePerFrame);
    }

    this.applyTier(this.decideAction(), player);
  }

  private shouldReactToThreat(player: PlayerView): boolean {
    if (!this.cfg.canDefend || this.defendCooldownRemaining > 0 || !this.aware) return false;
    const action = player.getActionStateView?.();
    return action?.state === 'Attacking' && action.phase === 'startup' && this.distance <= this.attackRadius + 48;
  }

  private startDefend(): void {
    this.state = 'Defend';
    this.attackPhase = 'none';
    this.currentAttack = null;
    this.aimLocked = false;
    this.threatFrames = 0;
    this.defendRemaining = Math.max(1, this.cfg.defendDurationFrames ?? 1);
    this.defendCooldownRemaining = Math.max(this.defendRemaining, this.cfg.defendCooldownFrames ?? this.defendRemaining);
    this.defendStartLocalFrame = this.clock.localFrame(this.id);
  }

  private perceive(player: PlayerView): void {
    const res = computeAwareness({
      enemyPos: this.position,
      enemyFacing: this.facing,
      playerPos: player.getPosition(),
      alertRadius: this.cfg.alertRadius,
      visionConeAngle: this.cfg.visionConeAngle,
      closeAwarenessRadius: this.cfg.closeAwarenessRadius,
      los: this.los,
    });
    this.distance = res.distance;
    this.angleDeg = res.angleDeg;
    this.inBackArc = res.inBackArc;
    this.aware = res.isAware;
    if (res.isAware) {
      this.hadAwareness = true;
      this.searchTimer = 0;
      this.lastKnownPlayerPos = { ...player.getPosition() };
    }
  }

  /**
   * D6 同帧优先级裁决(纯,over 缓存感知 + 标志)。返回胜出层。
   */
  decideAction(): AiTier {
    if (this.dead) {
      return 'Dead';
    }
    if (this.parriedStunRemaining > 0 || (this.state === 'Attack' && this.attackPhase === 'recovery')) {
      return 'Stagger';
    }
    if (this.aware && this.inBackArc) {
      return 'BackstabReact';
    }
    if (
      this.aware &&
      !this.emptyHanded &&
      this.distance <= this.attackRadius &&
      this.cooldownRemaining === 0 &&
      this.hasAttackToken()
    ) {
      return 'Attack';
    }
    if (this.aware && this.distance <= this.cfg.chaseRadius) {
      return 'Approach';
    }
    if (this.hadAwareness && this.searchTimer < this.cfg.searchDuration) {
      return 'Search';
    }
    return 'Reposition';
  }

  private applyTier(tier: AiTier, player: PlayerView): void {
    switch (tier) {
      case 'Dead':
        this.state = 'Dead';
        break;
      case 'Stagger':
        this.state = 'Stagger';
        break;
      case 'BackstabReact':
        this.state = 'Alert';
        this.facing = rotateToward(this.facing, this.dirToPlayer(player), this.turnRatePerFrame);
        break;
      case 'Attack':
        this.startAttack(player);
        break;
      case 'Approach':
        this.state = 'Approach';
        this.moveToward(player.getPosition());
        break;
      case 'Search':
        this.state = 'Search';
        this.searchTimer += 1;
        this.moveToward(this.lastKnownPlayerPos);
        if (this.searchTimer >= this.cfg.searchDuration) {
          this.hadAwareness = false;
          this.state = 'Idle';
        }
        break;
      case 'Reposition':
      default:
        this.state = 'Idle';
        break;
    }
  }

  private startAttack(player: PlayerView): void {
    this.state = 'Attack';
    this.attackPhase = 'telegraph';
    this.currentAttack = this.attacks[this.nextAttackIndex % this.attacks.length];
    this.nextAttackIndex = (this.nextAttackIndex + 1) % this.attacks.length;
    this.phaseStartLocalFrame = this.clock.localFrame(this.id);
    this.facing = this.dirToPlayer(player); // 起始帧锁定朝向(D17)
    this.aimLocked = true;
  }

  private advanceAttack(player: PlayerView): void {
    const framesInPhase = this.clock.localFrame(this.id) - this.phaseStartLocalFrame;
    const atk = this.currentAttack;
    if (atk === null) {
      return;
    }
    if (this.attackPhase === 'telegraph' && framesInPhase >= atk.telegraphFrames) {
      this.attackPhase = 'active';
      this.phaseStartLocalFrame = this.clock.localFrame(this.id);
    } else if (this.attackPhase === 'active' && framesInPhase >= atk.activeFrames) {
      this.attackPhase = 'recovery';
      this.phaseStartLocalFrame = this.clock.localFrame(this.id);
    } else if (this.attackPhase === 'recovery' && framesInPhase >= atk.recoveryFrames) {
      if (this.cfg.chainAttacks && this.nextAttackIndex !== 0) {
        this.startAttack(player);
        return;
      }
      this.attackPhase = 'none';
      this.currentAttack = null;
      this.aimLocked = false;
      this.state = 'Alert';
      this.cooldownRemaining = this.cfg.attackCooldownFrames;
    }
    // 攻击期间 aimLocked → 不旋转朝向
  }

  private moveToward(target: Vec2): void {
    const dir = normalize({ x: target.x - this.position.x, y: target.y - this.position.y });
    const step = this.cfg.moveSpeed / FPS;
    const delta = this.move(this.position, { x: dir.x * step, y: dir.y * step });
    this.position = { x: this.position.x + delta.x, y: this.position.y + delta.y };
  }

  private dirToPlayer(player: PlayerView): Vec2 {
    const p = player.getPosition();
    return normalize({ x: p.x - this.position.x, y: p.y - this.position.y });
  }

  // ============ combat / 场景事件入站 ============

  /** 被击杀(tier 1,吸收态)。 */
  onKilled(): void {
    this.dead = true;
    this.state = 'Dead';
    this.attackPhase = 'none';
  }

  /** 被弹反 → Stagger 承受 parry_counter_stun(30)硬直,中断攻击。 */
  onParried(): void {
    this.parriedStunRemaining = PARRY_COUNTER_STUN;
    this.state = 'Stagger';
    this.attackPhase = 'none';
    this.currentAttack = null;
    this.aimLocked = false;
    if (this.cfg.chainAttacks) this.nextAttackIndex = 0;
  }

  /** 武器断裂 → 空手不能攻击。 */
  onWeaponBroken(): void {
    this.emptyHanded = true;
    if (this.state === 'Attack') {
      this.attackPhase = 'none';
      this.currentAttack = null;
      this.state = 'Idle';
    }
  }

  suspend(): void {
    this.suspended = true;
  }

  resume(): void {
    this.suspended = false;
  }

  // ============ 对称只读接口(combat/animation 消费)============

  getActionStateView(): EnemyActionStateView {
    const phase = this.attackPhase === 'telegraph' ? 'startup' : this.attackPhase === 'none' ? null : this.attackPhase;
    return {
      state: this.state,
      action: this.currentAttack?.id ?? null,
      phase,
      framesInPhase: this.attackPhase === 'none' ? 0 : this.clock.localFrame(this.id) - this.phaseStartLocalFrame,
      phaseFrameCount: this.currentPhaseFrameCount(),
      facing: { ...this.facing },
      invincible: false,
    };
  }

  private currentPhaseFrameCount(): number {
    const atk = this.currentAttack;
    if (atk === null) {
      return 0;
    }
    if (this.attackPhase === 'telegraph') return atk.telegraphFrames;
    if (this.attackPhase === 'active') return atk.activeFrames;
    if (this.attackPhase === 'recovery') return atk.recoveryFrames;
    return 0;
  }

  getState(): EnemyState {
    return this.state;
  }

  getAttackPhase(): EnemyAttackPhase {
    return this.attackPhase;
  }

  isInActiveFrames(): boolean {
    return this.state === 'Attack' && this.attackPhase === 'active';
  }

  getPosition(): Vec2 {
    return { ...this.position };
  }

  getFacing(): Vec2 {
    return { ...this.facing };
  }

  // ── CombatantView 对称谓词 ──
  is_invincible(): boolean {
    return false; // MVP 敌人无 i-frame(字段为对称保留)
  }

  is_parrying(): boolean {
    return this.state === 'Defend' && this.cfg.canParry &&
      this.clock.localFrame(this.id) - this.defendStartLocalFrame < (this.cfg.enemyParryWindow ?? 0);
  }

  is_blocking(): boolean {
    if (this.dead || this.emptyHanded || this.state === 'Stagger') return false;
    if (this.cfg.guardOutsideOpening && this.cfg.canDefend) {
      return !(this.state === 'Attack' && this.attackPhase === 'recovery' && this.nextAttackIndex === 0);
    }
    return this.state === 'Defend' && this.cfg.canDefend;
  }

  isAlive(): boolean {
    return !this.dead;
  }

  isEnemy(): boolean {
    return true;
  }
}
