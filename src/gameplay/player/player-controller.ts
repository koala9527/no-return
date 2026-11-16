import type { Vec2 } from '@/gameplay/collision/types';
import { COMBAT_MODIFIER_DEFAULTS, PLAYER_CONFIG } from '@/config/player-config';
import { normalizeMoveInput, approach, normalize } from './movement';
import type {
  ActionId,
  ActionPhase,
  ActionStateView,
  CombatModifiers,
  EntityState,
  MoveResolver,
  PlayerInputSource,
  WeaponStateProvider,
} from './types';

const EPS = 1e-6;
const FRAMES_PER_SECOND = 60; // ADR-001 固定 60Hz 逻辑步长

/** 有三段帧的动作(config.actions 的键)。 */
type PhasedAction = 'Attack' | 'HeavySlash' | 'DashSlash' | 'Pickup';

/** 同帧输入优先级链(GDD):闪避 > 重斩 > 冲刺斩 > 普通攻击 > 格挡 > 拾取。 */
const ATTACK_PRIORITY: PhasedAction[] = ['HeavySlash', 'DashSlash', 'Attack'];
const ALL_ACTIONS: ActionId[] = ['Attack', 'HeavySlash', 'DashSlash', 'Block', 'Dodge', 'Pickup'];

/**
 * PlayerController —— 玩家动作状态机(Core 层,Logic BLOCKING)。
 *
 * 见 `design/gdd/player-control.md`、ADR-001/003/004、`docs/architecture/control-manifest.md`。
 *
 * 一击必杀下「每个动作都是不可撤销的承诺」:精确、可预测、无输入延迟。所有帧@60fps(ADR-001);
 * 每次 `update()` = 一个逻辑帧(场景固定步循环每步调一次)。纯逻辑 + 依赖注入(输入源 / 武器 /
 * 移动解算),不依赖 Phaser,确定性单测直接 `update()` N 次。
 *
 * 承重契约(control-manifest):
 * - `getFacing()` 连续单位向量(冻结签名,D12);活跃帧朝向锁定。
 * - 对称只读快照 `getActionStateView()` + 谓词 `is_invincible/is_parrying/is_blocking`(combat 每帧查询)。
 * - 闪避可取消任意动作(纯逃生):前 3 帧非无敌、取消即时关闭已生效 hitbox;`dodge_cooldown=20`。
 * - **唯一消费者** `consumeBufferedAction`(FIFO);**绝不自判弹反成败**(combat 命中裁定发 `PARRY_SUCCESS`)。
 */
export class PlayerController {
  private readonly input: PlayerInputSource;
  private readonly weapon: WeaponStateProvider;
  private readonly move: MoveResolver;
  private readonly modifiers: () => Readonly<CombatModifiers>;
  private readonly cfg = PLAYER_CONFIG;

  private state: EntityState = 'Idle';
  private currentAction: ActionId | null = null;
  private phase: ActionPhase | null = null;
  private framesInPhase = 0;

  private facing: Vec2 = { ...PLAYER_CONFIG.defaultFacing };
  private position: Vec2 = { x: 0, y: 0 };
  private velocityPxPerSec: Vec2 = { x: 0, y: 0 };
  private speedScalar = 0;
  private moveDir: Vec2 = { x: 0, y: 0 };
  private actionDir: Vec2 = { ...PLAYER_CONFIG.defaultFacing };

  private framesSinceDodge = 0;
  private dodgeCooldownRemaining = 0;
  private dodgeDir: Vec2 = { x: 0, y: 0 };

  private framesSinceBlockPressed = 0;
  private blockCounterRemaining = 0;
  private staggerRemaining = 0;
  private hitboxActive = false;
  private suspended = false;

  constructor(deps: {
    input: PlayerInputSource;
    weapon: WeaponStateProvider;
    move?: MoveResolver;
    initialPosition?: Vec2;
    modifiers?: () => Readonly<CombatModifiers>;
  }) {
    this.input = deps.input;
    this.weapon = deps.weapon;
    this.move = deps.move ?? ((_from, delta) => delta); // 默认恒等(无碰撞阻挡)
    this.modifiers = deps.modifiers ?? (() => COMBAT_MODIFIER_DEFAULTS);
    if (deps.initialPosition) {
      this.position = { ...deps.initialPosition };
    }
  }

  // ============ 每帧推进 ============

  /** 前进一个逻辑帧(场景固定步循环每步调一次)。 */
  update(): void {
    if (this.suspended || this.state === 'Disabled') {
      return;
    }

    if (this.staggerRemaining > 0) {
      this.staggerRemaining -= 1;
      this.velocityPxPerSec = { x: 0, y: 0 };
      if (this.staggerRemaining === 0) this.exitToIdleOrMoving();
      return;
    }

    if (this.dodgeCooldownRemaining > 0) {
      this.dodgeCooldownRemaining -= 1;
    }
    if (this.blockCounterRemaining > 0) {
      this.blockCounterRemaining -= 1;
    }

    this.moveDir = normalizeMoveInput(this.input.getMoveVector());
    this.updateFacing();

    // 1) 闪避 —— 最高优先级,取消任意动作(纯逃生),前提:非闪避中 + 冷却就绪
    if (this.state !== 'Dodging' && this.dodgeCooldownRemaining === 0 && this.input.consumeBufferedAction('Dodge')) {
      this.startDodge();
      this.applyMovement();
      return;
    }

    // 2) 动作中(Attacking/Dodging/Pickup)推进相位
    if (this.isMidAction()) {
      this.advanceAction();
      this.applyMovement();
      return;
    }

    // 3) 可动作态(Idle/Moving/Blocking/Parrying):按优先级择新动作
    this.handleActionableInput();
    this.applyMovement();
  }

  private updateFacing(): void {
    // 活跃/动作中朝向锁定;仅可动作态跟随移动方向(静止保持最后非零朝向)。
    const locked = this.state === 'Attacking' || this.state === 'Dodging' || this.state === 'Pickup';
    if (locked) {
      return;
    }
    if (Math.hypot(this.moveDir.x, this.moveDir.y) > EPS) {
      this.facing = normalize(this.moveDir);
    }
  }

  private isMidAction(): boolean {
    return this.state === 'Attacking' || this.state === 'Dodging' || this.state === 'Pickup';
  }

  // ============ 动作生命周期 ============

  private handleActionableInput(): void {
    const empty = this.weapon.isEmptyHanded();

    // 重斩 > 冲刺斩 > 普通攻击(空手禁用)
    if (!empty) {
      for (const action of ATTACK_PRIORITY) {
        if (this.input.consumeBufferedAction(action)) {
          this.startAction(action);
          return;
        }
      }
    }

    // 格挡(持续态,由按住驱动;空手/长枪禁用)。同帧 Attack 已优先于此(进攻承诺)。
    if (!empty && this.weapon.canBlock() && this.input.isActionDown('Block')) {
      if (this.state === 'Blocking') {
        this.framesSinceBlockPressed += 1;
      } else {
        this.state = 'Blocking';
        this.currentAction = 'Block';
        this.phase = null;
        this.framesSinceBlockPressed = 0;
      }
      return;
    }

    // 拾取
    if (this.input.consumeBufferedAction('Pickup')) {
      this.startAction('Pickup');
      return;
    }

    // 无动作:回落 Idle/Moving
    this.exitToIdleOrMoving();
  }

  private startAction(action: PhasedAction): void {
    this.state = action === 'Pickup' ? 'Pickup' : 'Attacking';
    this.currentAction = action;
    this.phase = 'startup';
    this.framesInPhase = 0;
    this.hitboxActive = false;
    this.actionDir = { ...this.facing }; // 沿当前朝向释放(活跃帧锁定)
  }

  private advanceAction(): void {
    if (this.state === 'Dodging') {
      this.advanceDodge();
      return;
    }
    // Attacking / Pickup 三段推进
    const frames = this.actionFrames(this.currentAction);
    this.framesInPhase += 1;
    if (this.phase === 'startup' && this.framesInPhase >= frames.startup) {
      this.phase = 'active';
      this.framesInPhase = 0;
      this.hitboxActive = this.state === 'Attacking';
    } else if (this.phase === 'active' && this.framesInPhase >= frames.active) {
      this.phase = 'recovery';
      this.framesInPhase = 0;
      this.hitboxActive = false;
    } else if (this.phase === 'recovery' && this.framesInPhase >= frames.recovery) {
      this.endAction();
    }
  }

  private endAction(): void {
    // 硬直结束:FIFO 缓冲连段(优先级序);否则回落 Idle/Moving。
    const empty = this.weapon.isEmptyHanded();
    if (!empty) {
      for (const action of ATTACK_PRIORITY) {
        if (this.input.consumeBufferedAction(action)) {
          this.startAction(action);
          return;
        }
      }
    }
    if (this.input.consumeBufferedAction('Pickup')) {
      this.startAction('Pickup');
      return;
    }
    this.exitToIdleOrMoving();
  }

  // ============ 闪避 ============

  private startDodge(): void {
    this.state = 'Dodging';
    this.currentAction = 'Dodge';
    this.phase = 'startup';
    this.framesInPhase = 0;
    this.framesSinceDodge = 0;
    this.hitboxActive = false; // 取消瞬间即时关闭已生效 hitbox(纯逃生,D14)
    this.dodgeCooldownRemaining = Math.max(1, this.cfg.dodge.cooldown - this.modifiers().dodgeCooldownReduction);
    // 闪避方向 = 移动输入方向;无输入向后(背对朝向)
    this.dodgeDir =
      Math.hypot(this.moveDir.x, this.moveDir.y) > EPS
        ? normalize(this.moveDir)
        : { x: -this.facing.x, y: -this.facing.y };
  }

  private advanceDodge(): void {
    this.framesSinceDodge += 1;
    this.framesInPhase += 1;
    const d = this.cfg.dodge;
    if (this.phase === 'startup' && this.framesInPhase >= d.startup) {
      this.phase = 'active';
      this.framesInPhase = 0;
    } else if (this.phase === 'active' && this.framesInPhase >= d.activeFrames) {
      this.phase = 'recovery';
      this.framesInPhase = 0;
    } else if (this.phase === 'recovery' && this.framesInPhase >= d.recovery) {
      this.exitToIdleOrMoving();
    }
  }

  private exitToIdleOrMoving(): void {
    const moving = Math.hypot(this.moveDir.x, this.moveDir.y) > EPS;
    this.state = moving ? 'Moving' : 'Idle';
    this.currentAction = null;
    this.phase = null;
    this.framesInPhase = 0;
    this.hitboxActive = false;
  }

  // ============ 移动积分 ============

  private applyMovement(): void {
    let velPxPerSec: Vec2 = { x: 0, y: 0 };
    const mods = this.modifiers();

    if (this.state === 'Dodging' && this.phase === 'active') {
      const speed = this.cfg.dodge.speed * mods.dodgeSpeedMultiplier;
      velPxPerSec = { x: this.dodgeDir.x * speed, y: this.dodgeDir.y * speed };
    } else if (this.state === 'Attacking' && this.currentAction === 'DashSlash' && this.phase === 'active') {
      const speed = this.cfg.dash.speed * mods.dashMultiplier;
      velPxPerSec = { x: this.actionDir.x * speed, y: this.actionDir.y * speed };
    } else if (this.state === 'Idle' || this.state === 'Moving' || this.state === 'Blocking') {
      const modifier = this.state === 'Blocking' ? this.cfg.stateModifier.blocking + mods.blockMoveBonus : this.cfg.stateModifier.moving;
      const hasInput = Math.hypot(this.moveDir.x, this.moveDir.y) > EPS;
      const base = Math.max(this.cfg.baseMoveSpeed * mods.moveMultiplier, this.cfg.minMoveSpeedClamp);
      const target = hasInput ? base * modifier : 0;
      this.speedScalar = approach(this.speedScalar, target, base / this.cfg.accelFrames);
      velPxPerSec = { x: this.moveDir.x * this.speedScalar, y: this.moveDir.y * this.speedScalar };
    } else {
      // 动作前摇/硬直、Pickup、Parrying:定身(移速 0)
      this.speedScalar = approach(this.speedScalar, 0, this.cfg.baseMoveSpeed / this.cfg.accelFrames);
    }

    this.velocityPxPerSec = velPxPerSec;
    const desired: Vec2 = { x: velPxPerSec.x / FRAMES_PER_SECOND, y: velPxPerSec.y / FRAMES_PER_SECOND };
    const allowed = this.move(this.position, desired); // 碰撞阻挡 / 沿墙滑动(注入;默认恒等)
    this.position = { x: this.position.x + allowed.x, y: this.position.y + allowed.y };
  }

  private actionFrames(action: ActionId | null): { startup: number; active: number; recovery: number } {
    const mods = this.modifiers();
    switch (action) {
      case 'Attack': {
        const frames = this.weapon.isEmptyHanded() ? this.cfg.actions.Attack : this.weapon.getAttackFrames();
        return { ...frames, recovery: Math.max(1, frames.recovery - mods.attackRecoveryReduction) };
      }
      case 'HeavySlash':
        return { ...this.cfg.actions.HeavySlash,
          startup: Math.max(1, this.cfg.actions.HeavySlash.startup - mods.heavyStartupReduction),
          recovery: Math.max(1, this.cfg.actions.HeavySlash.recovery - mods.heavyRecoveryReduction) };
      case 'DashSlash':
        return this.cfg.actions.DashSlash;
      case 'Pickup':
        return this.cfg.actions.Pickup;
      default:
        return { startup: 0, active: 0, recovery: 0 };
    }
  }

  // ============ combat / 场景事件入站(seam;combat 未建时为集成缝)============

  /** combat 命中裁定弹反成功(本系统不自判)。→ Parrying 表现态。 */
  onParrySuccess(): void {
    this.state = 'Parrying';
    this.currentAction = null;
    this.phase = null;
    this.framesInPhase = 0;
    this.blockCounterRemaining = this.cfg.block.counterWindow;
  }

  /** 被精英/首领弹反：攻击承诺被打断并进入不可行动硬直。 */
  onParried(): void {
    this.state = 'Stagger';
    this.currentAction = null;
    this.phase = null;
    this.framesInPhase = 0;
    this.hitboxActive = false;
    this.staggerRemaining = this.cfg.parryCounterStun;
  }

  /** combat 裁定普通格挡成功。开启格挡反击窗(Blocking→Attacking,D21)。 */
  onBlockSuccess(): void {
    this.blockCounterRemaining = this.cfg.block.counterWindow;
  }

  /** combat 挥空回传(ATTACK_WHIFFED,0 顿帧)→ 进入 recovery。 */
  onAttackWhiffed(): void {
    if (this.state === 'Attacking' && this.phase !== 'recovery') {
      this.phase = 'recovery';
      this.framesInPhase = 0;
      this.hitboxActive = false;
    }
  }

  /** 武器在攻击/格挡中断裂:强制退出攻击/格挡 → 空手态(ADR-004)。 */
  onWeaponBroken(): void {
    if (this.state === 'Attacking' || this.state === 'Blocking') {
      this.hitboxActive = false;
      this.exitToIdleOrMoving();
    }
  }

  // ============ 生命周期 ============

  /** 场景挂起:冻结当前状态(保存帧计数),`resume()` 从冻结点继续(GDD Edge)。 */
  suspend(): void {
    this.suspended = true;
  }

  /** 场景恢复。 */
  resume(): void {
    this.suspended = false;
  }

  /** 进入/退出 Disabled(死亡/暂停/对话);进入时清空输入缓冲(GDD Edge)。 */
  setDisabled(disabled: boolean): void {
    if (disabled) {
      this.state = 'Disabled';
      this.currentAction = null;
      this.phase = null;
      this.hitboxActive = false;
      this.staggerRemaining = 0;
      this.clearInputBuffer();
    } else if (this.state === 'Disabled') {
      this.exitToIdleOrMoving();
    }
  }

  private clearInputBuffer(): void {
    for (const action of ALL_ACTIONS) {
      this.input.consumeBufferedAction(action); // 唯一消费者:排空所有槽
    }
  }

  // ============ 只读接口(combat / animation / camera 消费)============

  /** 原子快照(ADR-003;单帧一致)。 */
  getActionStateView(): ActionStateView {
    return {
      state: this.state,
      action: this.currentAction,
      phase: this.phase,
      framesInPhase: this.framesInPhase,
      phaseFrameCount: this.currentPhaseFrameCount(),
      facing: { ...this.facing },
      invincible: this.is_invincible(),
    };
  }

  private currentPhaseFrameCount(): number {
    if (this.state === 'Dodging') {
      const d = this.cfg.dodge;
      if (this.phase === 'startup') return d.startup;
      if (this.phase === 'active') return d.activeFrames;
      if (this.phase === 'recovery') return d.recovery;
      return 0;
    }
    if (this.phase === null) {
      return 0;
    }
    return this.actionFrames(this.currentAction)[this.phase];
  }

  /** 当前动作(冻结签名)。 */
  getCurrentAction(): ActionId | null {
    return this.currentAction;
  }

  /** 连续单位朝向(冻结签名,D12)。 */
  getFacing(): Vec2 {
    return { ...this.facing };
  }

  /** 是否在攻击活跃帧(冻结签名;combat 据此激活攻击判定)。 */
  isInActiveFrames(): boolean {
    return this.state === 'Attacking' && this.phase === 'active';
  }

  /** 攻击 hitbox 是否生效(闪避取消即时关闭)。 */
  isHitboxActive(): boolean {
    return this.hitboxActive;
  }

  /** 无敌帧(闪避半开窗 [startup, startup+iframe)=[3,13),共 10 帧,ADR-003/Formula 4)。 */
  is_invincible(): boolean {
    const d = this.cfg.dodge;
    return this.state === 'Dodging' && this.framesSinceDodge >= d.startup && this.framesSinceDodge < d.startup + d.iframeDuration + this.modifiers().dodgeIframeBonus;
  }

  /** 弹反态谓词:持防御 + 在弹反窗内(成败最终由 combat 命中裁定,本系统不自判)。 */
  is_parrying(): boolean {
    return this.state === 'Blocking' && this.framesSinceBlockPressed < this.cfg.block.parryWindow + this.modifiers().parryWindowBonus;
  }

  /** 格挡态谓词。 */
  is_blocking(): boolean {
    return this.state === 'Blocking';
  }

  /** 格挡反击窗剩余帧(Blocking→Attacking;combat/animation 查询)。 */
  getBlockCounterFrames(): number {
    return this.blockCounterRemaining;
  }

  // ============ 位置 / 调试 ============

  getState(): EntityState {
    return this.state;
  }

  getPosition(): Vec2 {
    return { ...this.position };
  }

  setPosition(pos: Vec2): void {
    this.position = { ...pos };
  }

  /** 当前速度(px/s)。 */
  getVelocity(): Vec2 {
    return { ...this.velocityPxPerSec };
  }

  /** 当前速率(px/s)。 */
  getSpeed(): number {
    return Math.hypot(this.velocityPxPerSec.x, this.velocityPxPerSec.y);
  }

  /** 闪避冷却剩余帧。 */
  getDodgeCooldown(): number {
    return this.dodgeCooldownRemaining;
  }

  /** 闪避已历帧数(i-frame 判定用)。 */
  getFramesSinceDodge(): number {
    return this.framesSinceDodge;
  }
}
