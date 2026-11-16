/**
 * FrameClock —— 全项目唯一时间权威(帧@60fps)。
 *
 * 见 `docs/architecture/adr-001-frame-clock-hitstop.md`(D1 固定步 / D2 逐实体冻结)。
 *
 * 设计要点:
 * - **帧为规范单位**:gameplay 逻辑按固定 60Hz tick 推进;ms 仅在渲染/IO 边界出现。
 *   全文件唯一的 `1000/60` 字面量即 {@link FIXED_DT_MS}(ADR-001 D1)。
 * - **可注入 / 无 Phaser 依赖**:单测直接 `new FrameClock()` 并调 `step()`,不依赖墙钟(测试缝)。
 * - **master 帧永不冻结**:驱动冻结源到期;逐实体计数器受冻结源遮盖时暂停。
 * - **顿帧=作用域冻结源**,非渲染暂停:斩杀只冻结受击者 husk + 世界视觉,**不冻结存活主体**
 *   (多敌公平:玩家击杀 A 的当帧仍能闪避 B —— ADR-001 D2)。
 */

/** 固定逻辑步长(ms)——「一帧」。全项目唯一的毫秒字面量(ADR-001 D1)。 */
export const FIXED_DT_MS = 1000 / 60; // 16.6667ms

/**
 * 螺旋死亡钳:单次 render 帧最多注入的累积时间(ms)。
 * 250ms / 16.6667ms = 15 步 —— 慢帧下最多追 15 个逻辑步,防累积器发散(ADR-001 D1)。
 */
export const MAX_ACCUM_MS = 250;

/** 冻结作用域。GLOBAL=暂停/挂起/转场/DeathHold(遮盖全体+世界视觉);WORLD_VISUAL=顿帧化妆(仅遮盖列出的 husk + 世界视觉)。 */
export type FreezeScope = 'GLOBAL' | 'WORLD_VISUAL';

/** 实体标识。 */
export type EntityId = number;

/** 冻结源。见 ADR-001 D2。 */
export interface FreezeSource {
  /** 由 {@link IFrameClock.pushFreeze} 分配的句柄。 */
  id: number;
  scope: FreezeScope;
  /** WORLD_VISUAL:要冻结的受击者 husk id;GLOBAL 忽略(遮盖全体)。 */
  entityIds?: EntityId[];
  /** master 帧 ≥ 此值时自动到期;undefined = 手动清除(暂停/挂起)。 */
  expiresAtMasterFrame?: number;
  /** 视觉态优先级:DeathHold=100 > HitStop=50(高者赢 husk 定格姿态,ADR-001 D3)。 */
  priority: number;
}

/**
 * master 固定步驱动器。每 BattleScene 一个,单测可直接构造。
 * `step()` 是测试缝 —— 单测调 N 次替代墙钟等待,以此解阻塞全部 Logic BLOCKING 套件。
 */
export interface IFrameClock {
  /** 单调 master 帧,永不冻结(驱动到期与调度)。 */
  readonly masterFrame: number;
  /** [0,1) 渲染插值因子(仅表现层读取;逻辑态从不插值)。 */
  readonly renderAlpha: number;
  /** 实体自有逻辑帧(冻结感知)。未注册的实体惰性注册于当前 master 帧。 */
  localFrame(id: EntityId): number;
  /** 是否有活跃冻结源遮盖该实体。 */
  isFrozen(id: EntityId): boolean;
  /** 世界视觉层(相机/VFX/背景)是否冻结。 */
  worldVisualFrozen(): boolean;
  /** 压入冻结源,返回句柄。 */
  pushFreeze(src: Omit<FreezeSource, 'id'>): number;
  /** 按句柄清除冻结源(幂等)。 */
  clearFreeze(handle: number): void;
  /** 前进一个固定 tick —— 测试缝。 */
  step(): void;
}

export class FrameClock implements IFrameClock {
  private _masterFrame = 0;
  private _renderAlpha = 0;
  private accumulatorMs = 0;
  private nextHandle = 1;

  /** 活跃冻结源(句柄 → 源)。 */
  private readonly freezes = new Map<number, FreezeSource>();
  /** 逐实体自有帧计数器(实体 id → 帧)。 */
  private readonly entityFrames = new Map<EntityId, number>();

  get masterFrame(): number {
    return this._masterFrame;
  }

  get renderAlpha(): number {
    return this._renderAlpha;
  }

  /**
   * 惰性注册实体:首次出现时其计数器起始于当前 master 帧
   * (从不冻结的实体 `localFrame === masterFrame`;冻结使之滞后)。
   */
  registerEntity(id: EntityId): void {
    if (!this.entityFrames.has(id)) {
      this.entityFrames.set(id, this._masterFrame);
    }
  }

  localFrame(id: EntityId): number {
    this.registerEntity(id);
    return this.entityFrames.get(id) ?? this._masterFrame;
  }

  isFrozen(id: EntityId): boolean {
    for (const src of this.freezes.values()) {
      if (src.scope === 'GLOBAL') {
        return true;
      }
      if (src.entityIds !== undefined && src.entityIds.includes(id)) {
        return true;
      }
    }
    return false;
  }

  worldVisualFrozen(): boolean {
    // GLOBAL 与 WORLD_VISUAL 均冻结世界视觉 —— 任一活跃源存在即为真。
    return this.freezes.size > 0;
  }

  /**
   * 遮盖该实体的最高优先级活跃冻结源(无则 null)。
   * 用于下游选择定格视觉态(DeathHold 100 > KillStill 50,ADR-001 D3)。
   */
  dominantFreeze(id: EntityId): FreezeSource | null {
    let top: FreezeSource | null = null;
    for (const src of this.freezes.values()) {
      const covers = src.scope === 'GLOBAL' || (src.entityIds?.includes(id) ?? false);
      if (covers && (top === null || src.priority > top.priority)) {
        top = src;
      }
    }
    return top;
  }

  pushFreeze(src: Omit<FreezeSource, 'id'>): number {
    const handle = this.nextHandle++;
    this.freezes.set(handle, { ...src, id: handle });
    return handle;
  }

  clearFreeze(handle: number): void {
    this.freezes.delete(handle);
  }

  /**
   * 前进一个固定 tick。
   *
   * 顺序:①master++(永不冻结)→ ②清除已到期源(用新 master 判定,`M ≥ expiresAt` 即释放)
   * → ③逐实体:未被遮盖者 +1。
   *
   * 冻结时长语义(有到期源):源在 `masterFrame < expiresAtMasterFrame` 期间活跃,
   * 恰在 `masterFrame === expiresAtMasterFrame` 释放(该帧即 KILL_FREEZE_EXIT / 相机震动锚点)。
   * 冻结跨度 `[pushFrame, expiresAtMasterFrame)` 计 `expiresAtMasterFrame − pushFrame` 个 master 帧。
   */
  step(): void {
    this._masterFrame += 1;

    // ② 到期源(master ≥ expiresAt)释放。无 expiry 的源(暂停/挂起)手动清除。
    for (const [handle, src] of this.freezes) {
      if (src.expiresAtMasterFrame !== undefined && this._masterFrame >= src.expiresAtMasterFrame) {
        this.freezes.delete(handle);
      }
    }

    // ③ 未被遮盖的实体各 +1。
    for (const [id, frame] of this.entityFrames) {
      if (!this.isFrozen(id)) {
        this.entityFrames.set(id, frame + 1);
      }
    }
  }

  /**
   * 固定步累积器 —— BattleScene.update(time, delta) 每帧喂入 render delta(ms)。
   *
   * 见 ADR-001 D1。累积器钳到 {@link MAX_ACCUM_MS}(防慢帧螺旋),
   * 每满一个 {@link FIXED_DT_MS} 触发一次 `step()`;剩余占比写入 {@link renderAlpha}。
   *
   * @param deltaMs 距上帧的墙钟增量(ms);负值(时钟回拨)钳为 0。
   * @param onStep 在每次时钟 step 后立即运行逻辑，避免慢帧中所有逻辑读到同一个帧号。
   * @returns 本次执行的逻辑步数(0..15)。
   */
  advance(deltaMs: number, onStep?: () => void): number {
    const clamped = Number.isFinite(deltaMs) ? Math.min(Math.max(deltaMs, 0), MAX_ACCUM_MS) : 0;
    this.accumulatorMs = Math.min(this.accumulatorMs + clamped, MAX_ACCUM_MS);

    let steps = 0;
    while (this.accumulatorMs >= FIXED_DT_MS) {
      this.step();
      this.accumulatorMs -= FIXED_DT_MS;
      steps += 1;
      onStep?.();
    }
    this._renderAlpha = this.accumulatorMs / FIXED_DT_MS;
    return steps;
  }
}
