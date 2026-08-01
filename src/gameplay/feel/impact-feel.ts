import type { Vec2 } from '@/gameplay/collision/types';
import { FEEL_CONFIG, type FeelWeight } from '@/config/feel-config';
import type { ImpactPhase, ImpactState, SlashFlash, SplatterParticle } from './types';

/**
 * ImpactFeel —— 打击感三段驱动(憋 → 炸 → 回),纯逻辑、无 Phaser 依赖。
 *
 * 见 `design/gdd/combat-system.md`(hit-stop 梯度)、ADR-001 D2/D3(逐实体冻结 + 定格优先级)、
 * ADR-005 D27/D28(震动锚定于**释放帧**,玩家死亡路径绝不产生震动)。
 *
 * 职责边界:
 * - **只消费** combat 已发布的 `KILL_FREEZE_ENTER` / `KILL_FREEZE_EXIT`,不自行裁决命中。
 * - **不拥有** 冻结帧数(由 combat-config 给,随事件传入)。
 * - 每逻辑帧 `step()` 一次;渲染层通过 getter 只读查询,自身不碰 GameObject。
 *
 * 关键时序(ADR-005 D27):冻结期只憋(定格 + 白闪 + 冲击环扩张),**释放帧才炸**
 * (切割闪线 + 墨溅 + 相机震动)。这是"顿一下再爆开"手感的全部来源;
 * 若在命中当帧就震,读感会软。
 */
export class ImpactFeel {
  private readonly cfg = FEEL_CONFIG.impact;

  /** 活跃冲击态(victimId → 状态)。同一受击者重复命中以最新覆盖。 */
  private readonly impacts = new Map<number, ImpactState>();
  private readonly splatters: SplatterParticle[] = [];
  private readonly flashes: SlashFlash[] = [];

  /** 待下发震动档位(渲染层每帧消费一次 → CameraController.shake)。 */
  private pendingShakeTier: 'weak' | 'medium' | 'strong' | null = null;
  /** 待下发音频提示(渲染层消费 → 播放)。 */
  private pendingSfx: 'impact' | 'kill_ring' | null = null;

  /**
   * 命中冻结开始(订阅 `KILL_FREEZE_ENTER`)。进入 freeze:受击者定格,**不震不溅**。
   *
   * @param victimId 受击者(帧钟中被冻结的 husk)
   * @param attackerId 攻击者(刻意不冻,多敌公平 ADR-001 D2)
   * @param freezeFrames combat 给定的冻结帧数(feel 不拥有此值)
   * @param direction 入射单位向量(target→attacker)
   * @param signedAngle 带符号命中角(度),决定墨溅侧
   * @param weight 攻击武器重量,决定击退距离与震动档
   */
  onFreezeEnter(
    victimId: number,
    attackerId: number,
    freezeFrames: number,
    direction: Vec2,
    signedAngle: number,
    weight: FeelWeight,
  ): void {
    this.impacts.set(victimId, {
      victimId,
      attackerId,
      phase: 'freeze',
      direction: { ...direction },
      signedAngle,
      weight,
      framesInPhase: 0,
      freezeFrames: Math.max(1, freezeFrames),
      knockback: { x: 0, y: 0 },
    });
    this.pendingSfx = 'impact'; // 命中当帧的闷响(前置静音由播放层留)
  }

  /**
   * 冻结释放(订阅 `KILL_FREEZE_EXIT`)—— **爆发锚点**。
   * 此帧生成切割闪线 + 墨溅 + 请求震动 + 施加满额击退。
   *
   * @param victimPos 受击者当前世界位置(墨溅/闪线原点)
   * @param suppress 玩家死亡路径传 true:凝止无震无溅(ADR-005 D28)
   */
  onFreezeExit(victimId: number, victimPos: Vec2, suppress = false): void {
    const st = this.impacts.get(victimId);
    if (st === undefined) {
      return;
    }
    st.phase = 'burst';
    st.framesInPhase = 0;

    if (suppress) {
      st.knockback = { x: 0, y: 0 };
      return; // 承受的暴力 → 凝止(D28):无震动、无飞溅、无击退
    }

    const dist = this.cfg.knockbackPxByWeight[st.weight];
    st.knockback = { x: -st.direction.x * dist, y: -st.direction.y * dist };

    this.pendingShakeTier = this.cfg.shakeTierByWeight[st.weight] as 'weak' | 'medium' | 'strong';
    this.pendingSfx = 'kill_ring';
    this.spawnFlash(victimPos, st.direction);
    this.spawnSplatter(victimPos, st.direction, st.signedAngle);
  }

  /** 垂直于入射方向的切割闪线(读作"这一刀切进去了")。 */
  private spawnFlash(pos: Vec2, direction: Vec2): void {
    const incoming = Math.atan2(direction.y, direction.x);
    this.flashes.push({
      x: pos.x,
      y: pos.y,
      angle: incoming + Math.PI / 2, // 垂直于入射 = 刀口方向
      life: this.cfg.slashFlash.frames,
      maxLife: this.cfg.slashFlash.frames,
    });
  }

  /** 沿入射反向扇形喷出朱砂墨点;`signedAngle` 的符号把扇形偏向命中体侧。 */
  private spawnSplatter(pos: Vec2, direction: Vec2, signedAngle: number): void {
    const s = this.cfg.splatter;
    // 喷射中心 = 入射反向(被打飞的方向);按命中侧整体偏转,让飞溅"挂"在受击面上。
    const base = Math.atan2(-direction.y, -direction.x);
    const sideBias = (signedAngle < 0 ? -1 : 1) * (s.spreadDeg / 4) * (Math.PI / 180);
    const halfSpread = (s.spreadDeg / 2) * (Math.PI / 180);

    const count: number = s.count;
    for (let i = 0; i < count; i++) {
      // 确定性分布(禁 Math.random —— 逻辑层可测且可重放,ADR-001 测试缝)。
      const t = count <= 1 ? 0.5 : i / (count - 1);
      const angle = base + sideBias + (t * 2 - 1) * halfSpread;
      // 速度呈中心快、边缘慢(锥形喷溅),用对称三角权重取代随机。
      const speedT = 1 - Math.abs(t * 2 - 1);
      const speed = s.minSpeedPxPerFrame + (s.maxSpeedPxPerFrame - s.minSpeedPxPerFrame) * speedT;
      const radius = s.minRadiusPx + (s.maxRadiusPx - s.minRadiusPx) * speedT;
      const life = Math.round(s.lifeFrames * (0.55 + 0.45 * speedT));
      this.splatters.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius,
        life,
        maxLife: life,
      });
    }
  }

  /**
   * 推进一个逻辑帧。冻结期由**帧钟**权威判定(此处只推进相位计数与粒子);
   * `burst → settle → 结束` 按 config 帧数走。
   */
  step(): void {
    for (const [id, st] of this.impacts) {
      st.framesInPhase += 1;
      if (st.phase === 'burst' && st.framesInPhase >= this.cfg.burstFrames) {
        st.phase = 'settle';
        st.framesInPhase = 0;
      } else if (st.phase === 'settle') {
        const t = st.framesInPhase / this.cfg.knockbackRecoveryFrames;
        if (t >= 1) {
          this.impacts.delete(id);
          continue;
        }
        const ease = (1 - t) * (1 - t); // ease-out 归零
        const dist = this.cfg.knockbackPxByWeight[st.weight];
        st.knockback = { x: -st.direction.x * dist * ease, y: -st.direction.y * dist * ease };
      }
    }

    const drag = this.cfg.splatter.dragPerFrame;
    for (let i = this.splatters.length - 1; i >= 0; i--) {
      const p = this.splatters[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= drag;
      p.vy *= drag;
      p.life -= 1;
      if (p.life <= 0) {
        this.splatters.splice(i, 1);
      }
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= 1;
      if (this.flashes[i].life <= 0) {
        this.flashes.splice(i, 1);
      }
    }
  }

  /** 该实体当前冲击态(无则 null)。 */
  getImpact(victimId: number): ImpactState | null {
    return this.impacts.get(victimId) ?? null;
  }

  /** 该实体本帧击退位移(无冲击则零)。 */
  getKnockback(victimId: number): Vec2 {
    return this.impacts.get(victimId)?.knockback ?? { x: 0, y: 0 };
  }

  /**
   * 冻结期白闪开关(每 `flashPeriodFrames` 帧交替)。
   * 定格 + 交替高亮 = "画面卡住但能量在涌"的读感。
   */
  isFlashOn(victimId: number): boolean {
    const st = this.impacts.get(victimId);
    if (st === null || st === undefined || st.phase !== 'freeze') {
      return false;
    }
    return Math.floor(st.framesInPhase / this.cfg.flashPeriodFrames) % 2 === 0;
  }

  /** 冻结期冲击环半径进度 [0,1];非冻结返回 null(不画)。 */
  getShockRingProgress(victimId: number): number | null {
    const st = this.impacts.get(victimId);
    if (st === undefined || st.phase !== 'freeze') {
      return null;
    }
    return Math.min(1, st.framesInPhase / st.freezeFrames);
  }

  getPhase(victimId: number): ImpactPhase | null {
    return this.impacts.get(victimId)?.phase ?? null;
  }

  /** 取出并清空待下发震动档(释放帧锚点,ADR-005 D27)。 */
  consumeShake(): 'weak' | 'medium' | 'strong' | null {
    const t = this.pendingShakeTier;
    this.pendingShakeTier = null;
    return t;
  }

  /** 取出并清空待播音效键。 */
  consumeSfx(): 'impact' | 'kill_ring' | null {
    const s = this.pendingSfx;
    this.pendingSfx = null;
    return s;
  }

  /** 只读墨溅粒子(渲染层遍历绘制)。 */
  getSplatters(): readonly SplatterParticle[] {
    return this.splatters;
  }

  /** 只读切割闪线。 */
  getFlashes(): readonly SlashFlash[] {
    return this.flashes;
  }

  /** 场景 shutdown / 重生:清空全部表现态。 */
  reset(): void {
    this.impacts.clear();
    this.splatters.length = 0;
    this.flashes.length = 0;
    this.pendingShakeTier = null;
    this.pendingSfx = null;
  }
}
