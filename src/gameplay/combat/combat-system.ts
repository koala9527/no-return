import type { Vec2 } from '@/gameplay/collision/types';
import type { IFrameClock } from '@/core/frame-clock';
import type { EventBus } from '@/core/event-bus';
import {
  DEFAULT_COMBAT_CONFIG,
  type CombatConfig,
  type CombatantView,
  type CombatEvents,
  type CombatWeaponProvider,
  type HitResult,
  type HitSourceType,
} from './types';

const RAD_TO_DEG = 180 / Math.PI;
const HITSTOP_PRIORITY = 50; // < DeathHold(100)

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
}

interface PendingHit {
  attackerId: number;
  targetId: number;
  sourceType: HitSourceType;
}

interface PendingExit {
  attackerId: number;
  victimId: number;
  expireFrame: number;
}

/**
 * CombatSystem —— 命中裁决权威(一击必杀,ADR-002)。
 *
 * 见 `design/gdd/combat-system.md`、ADR-002(事件唯一发布者 + 结算流程)、ADR-001(hit-stop)、ADR-004(耐久)。
 *
 * - `resolveHit` **纯函数**:优先级 无敌 > 背刀 > 弹反 > 格挡 > 斩杀(Formula 2)。
 * - 方位用**连续单位向量**:`target_to_attacker = normalize(attacker−target)`(修 #38 写反),
 *   `acos(clamp(dot,-1,1))`(#39 NaN 守卫防静默穿防),d=0/零朝向退化守卫(#40)。
 * - hit-stop 梯度 PARRY8>KILL5>BLOCK3>WHIFF0;冻结受击 husk,**攻击者不冻**(多敌公平,ADR-001 D2)。
 * - **唯一发布** PLAYER_DIED/ENTITY_KILLED/ENEMY_KILLED/VICTORY/PARRY_SUCCESS/BLOCK_SUCCESS;
 *   **唯一调用** weapon.consumeDurability。
 */
export class CombatSystem {
  private readonly clock: IFrameClock;
  private readonly events: EventBus<CombatEvents>;
  private readonly getCombatant: (id: number) => CombatantView | undefined;
  private readonly getWeapon: (id: number) => CombatWeaponProvider | undefined;
  private readonly getLivingEnemyCount: () => number;
  private readonly cfg: CombatConfig;

  private readonly pending: PendingHit[] = [];
  private readonly pendingExits: PendingExit[] = [];

  constructor(deps: {
    clock: IFrameClock;
    events: EventBus<CombatEvents>;
    getCombatant: (id: number) => CombatantView | undefined;
    getWeapon: (id: number) => CombatWeaponProvider | undefined;
    getLivingEnemyCount: () => number;
    config?: Partial<CombatConfig>;
  }) {
    this.clock = deps.clock;
    this.events = deps.events;
    this.getCombatant = deps.getCombatant;
    this.getWeapon = deps.getWeapon;
    this.getLivingEnemyCount = deps.getLivingEnemyCount;
    this.cfg = { ...DEFAULT_COMBAT_CONFIG, ...deps.config };
  }

  // ============ 纯裁决 ============

  /**
   * 命中结果裁决(纯函数,Formula 2)。
   * 优先级:SYSTEMIC → 无敌(WHIFF)→ HAZARD → 背刀(KILL)→ 弹反 → 格挡 → 斩杀。
   */
  resolveHit(attacker: CombatantView, target: CombatantView, sourceType: HitSourceType = 'MELEE'): HitResult {
    if (sourceType === 'SYSTEMIC') {
      return 'KILL'; // 剧情/系统杀绕 i-frame + 防御 + 方位
    }
    if (target.is_invincible()) {
      return 'WHIFF'; // 无敌帧免疫:攻击穿过
    }
    if (sourceType === 'HAZARD') {
      return 'KILL'; // 环境无攻击者朝向,跳方位/防御
    }
    const angle = this.hitAngle(attacker, target);
    if (angle > this.cfg.backstabAngle) {
      return 'KILL'; // 背刀无视防御必死
    }
    if (target.is_parrying() && angle <= this.cfg.frontalAngle) {
      return 'PARRY'; // 弹反是格挡的精确子集,平局胜出
    }
    if (target.is_blocking() && angle <= this.cfg.frontalAngle) {
      return 'BLOCK';
    }
    return 'KILL'; // 一击必杀:任何未化解命中 = 死
  }

  /**
   * 命中夹角(度,0..180),连续单位向量 + NaN 守卫。
   * `target_to_attacker = normalize(attacker_pos − target_pos)`(权威方向,#38 修正)。
   */
  hitAngle(attacker: CombatantView, target: CombatantView): number {
    const tp = target.getPosition();
    const ap = attacker.getPosition();
    const dx = ap.x - tp.x;
    const dy = ap.y - tp.y;
    const d = Math.hypot(dx, dy);
    if (d < this.cfg.angleEpsilon) {
      return 0; // d=0 重合 → 正面(α=0),永不背刀(#40)
    }
    const dirX = dx / d;
    const dirY = dy / d;

    let facing = target.getFacing();
    const fmag = Math.hypot(facing.x, facing.y);
    if (fmag < this.cfg.angleEpsilon) {
      facing = { x: 0, y: 1 }; // 零朝向退化 → 默认世界方向(#40)
    } else {
      facing = { x: facing.x / fmag, y: facing.y / fmag };
    }

    const dot = clamp(facing.x * dirX + facing.y * dirY, -1, 1); // #39:acos 前必 clamp
    return Math.acos(dot) * RAD_TO_DEG;
  }

  /** 方位分类:0=frontal(≤60)、1=flank((60,120])、2=backstab(>120)。 */
  classifyDirection(angleDeg: number): 0 | 1 | 2 {
    if (angleDeg <= this.cfg.frontalAngle) {
      return 0;
    }
    if (angleDeg <= this.cfg.backstabAngle) {
      return 1;
    }
    return 2;
  }

  /** 带符号命中角(符号=命中体侧,供 VFX 红墨飞溅侧)。 */
  private signedHitAngle(attacker: CombatantView, target: CombatantView): number {
    const angle = this.hitAngle(attacker, target);
    const tp = target.getPosition();
    const ap = attacker.getPosition();
    const f = target.getFacing();
    const dx = ap.x - tp.x;
    const dy = ap.y - tp.y;
    const cross = f.x * dy - f.y * dx;
    return cross < 0 ? -angle : angle;
  }

  // ============ 收集 → 结算 → 应用(ADR-002 D7/D9)============

  /** 收集阶段:碰撞 onHit 登记一对命中(无副作用)。 */
  enqueueHit(attackerId: number, targetId: number, sourceType: HitSourceType = 'MELEE'): void {
    this.pending.push({ attackerId, targetId, sourceType });
  }

  /** 整个活跃窗未命中任何目标 → ATTACK_WHIFFED + 攻击方 WHIFF(0) 结算。 */
  reportAttackWhiffed(attackerId: number): void {
    this.events.emit('ATTACK_WHIFFED', { attackerId });
    this.getWeapon(attackerId)?.consumeDurability('WHIFF');
  }

  /**
   * 结算 + 应用(每逻辑帧一次,碰撞登记完所有命中后)。
   * flush 到期 KILL_FREEZE_EXIT → 裁决胜负优先 + 严格同帧双死 → 同时应用所有 KILL。
   */
  resolveFrame(): void {
    this.flushFreezeExits();
    if (this.pending.length === 0) {
      return;
    }

    // 收集:逐对裁决(跳过已死目标 —— 死亡不可逆)
    const resolved = this.pending
      .map((p) => {
        const attacker = this.getCombatant(p.attackerId);
        const target = this.getCombatant(p.targetId);
        if (attacker === undefined || target === undefined || !target.isAlive()) {
          return null;
        }
        return { attacker, target, sourceType: p.sourceType, result: this.resolveHit(attacker, target, p.sourceType) };
      })
      .filter((r): r is { attacker: CombatantView; target: CombatantView; sourceType: HitSourceType; result: HitResult } => r !== null);
    this.pending.length = 0;

    // 裁决:胜利优先(玩家击杀致存活敌人归零 → 抑制同帧 PLAYER_DIED)
    const enemyVictims = new Set(resolved.filter((r) => r.result === 'KILL' && r.target.isEnemy()).map((r) => r.target.id)).size;
    const livingAfter = this.getLivingEnemyCount() - enemyVictims;
    const victory = enemyVictims > 0 && livingAfter <= 0;
    let lastEnemyId = -1;

    // 应用(同时;mutual_kill_window=0 → 严格同帧双死)
    const killedTargets = new Set<number>();
    for (const { attacker, target, sourceType, result } of resolved) {
      if (killedTargets.has(target.id)) continue;
      const direction = this.incomingDirection(attacker, target);
      if (result === 'KILL') {
        if (!target.isEnemy() && victory) continue;
        killedTargets.add(target.id);
        const signedAngle = this.signedHitAngle(attacker, target);
        const weaponWeight = this.getWeapon(attacker.id)?.getCurrentWeapon().weight ?? 'medium';
        this.events.emit('ENTITY_KILLED', { attackerId: attacker.id, targetId: target.id, result, signedAngle, weaponWeight });
        if (target.isEnemy()) {
          this.events.emit('ENEMY_KILLED', { enemyId: target.id, signedAngle, weaponWeight });
          lastEnemyId = target.id;
        } else if (!victory) {
          this.events.emit('PLAYER_DIED', { cause: sourceType, killerId: attacker.id, direction });
        }
        this.getWeapon(attacker.id)?.consumeDurability('KILL_HIT'); // 攻击方仅斩杀扣
        this.requestHitStop('KILL', target.id, attacker.id, direction);
      } else if (result === 'PARRY') {
        this.events.emit('PARRY_SUCCESS', { defenderId: target.id, attackerId: attacker.id, counterStunFrames: 30 });
        this.getWeapon(target.id)?.consumeDurability('PARRY'); // 0
        this.getWeapon(attacker.id)?.consumeDurability('ATTACK_BLOCKED'); // 0
        this.requestHitStop('PARRY', attacker.id, attacker.id, direction);
      } else if (result === 'BLOCK') {
        this.events.emit('BLOCK_SUCCESS', { defenderId: target.id, attackerId: attacker.id });
        this.getWeapon(target.id)?.consumeDurability('BLOCK'); // 防御方 20×wear
        this.getWeapon(attacker.id)?.consumeDurability('ATTACK_BLOCKED'); // 0
        this.requestHitStop('BLOCK', attacker.id, attacker.id, direction);
      } else {
        // WHIFF(单次穿过 i-frame)— 攻击方 0,无 hit-stop
        this.getWeapon(attacker.id)?.consumeDurability('WHIFF');
      }
    }

    if (victory) {
      this.events.emit('VICTORY', { lastEnemyId });
    }
  }

  // ============ hit-stop ============

  /**
   * 请求 hit-stop → 帧钟(WORLD_VISUAL 冻结受击 husk,攻击者不冻)。
   * WHIFF 为 no-op;释放帧 = KILL_FREEZE_EXIT(相机震动锚点)。
   */
  requestHitStop(result: HitResult, victimId: number, attackerId: number, direction: Vec2): void {
    const frames = this.cfg.hitstopFrames[result];
    if (frames <= 0) {
      return; // WHIFF:无冻结
    }
    const M = this.clock.masterFrame;
    this.clock.pushFreeze({
      scope: 'WORLD_VISUAL',
      entityIds: [victimId], // 攻击者 id 刻意缺席 → 保持活体(多敌公平,D2)
      expiresAtMasterFrame: M + frames,
      priority: HITSTOP_PRIORITY,
    });
    this.events.emit('KILL_FREEZE_ENTER', { attackerId, victimId, freezeFrames: frames, direction, atMasterFrame: M });
    this.pendingExits.push({ attackerId, victimId, expireFrame: M + frames });
  }

  /** flush 到期冻结退出(masterFrame ≥ 到期帧)→ 发 KILL_FREEZE_EXIT(震动锚点)。 */
  private flushFreezeExits(): void {
    const M = this.clock.masterFrame;
    for (let i = this.pendingExits.length - 1; i >= 0; i--) {
      const exit = this.pendingExits[i];
      if (M >= exit.expireFrame) {
        this.events.emit('KILL_FREEZE_EXIT', { attackerId: exit.attackerId, victimId: exit.victimId, atMasterFrame: M });
        this.pendingExits.splice(i, 1);
      }
    }
  }

  /** 入射方向(target→attacker 单位向量),用于事件 direction 字段。 */
  private incomingDirection(attacker: CombatantView, target: CombatantView): Vec2 {
    const tp = target.getPosition();
    const ap = attacker.getPosition();
    const dx = ap.x - tp.x;
    const dy = ap.y - tp.y;
    const d = Math.hypot(dx, dy);
    return d < this.cfg.angleEpsilon ? { x: 0, y: 1 } : { x: dx / d, y: dy / d };
  }

  /** 场景 shutdown:清挂起状态。 */
  shutdown(): void {
    this.pending.length = 0;
    this.pendingExits.length = 0;
  }
}
