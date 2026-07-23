/**
 * 死亡四步序列(ADR-001 D3 + 动画 §7 + ADR-005 D28,帧驱动纯逻辑)。
 *
 * ① 入体定格(顿帧 `hitstop_kill`,f0 音乐硬切 + 刀鸣)→ ② f5 释放帧(`KILL_FREEZE_EXIT`:
 * **敌死震动 / 玩家死凝止无震**,D28)→ ③ 化墨归白(剪影碎为飞白墨点)→ ④ 去饱和→回色。
 * 完成发 `DEATH_ANIM_COMPLETE`(销毁/转场由场景管理裁定)。玩家/敌死**除 shake 外逐节拍对称**。
 * ⚑ 帧数为占位(AC-HD-10 玩测标定)。
 */
export type DeathStep = 'freeze' | 'inkToWhite' | 'desaturate' | 'complete';

/** 死亡时间线帧数(占位,AC-HD-10 待标定)。 */
export const DEATH_TIMELINE = {
  freezeFrames: 5, // hitstop_kill 入体定格
  inkToWhiteFrames: 18, // 化墨归白(~300ms)
  desaturateFrames: 18, // 去饱和→回色
} as const;

export class DeathSequence {
  private frame = 0;
  private active = false;
  private isPlayerDeath = false;
  private completeFired = false;
  private onComplete: (() => void) | null = null;

  /** 起始(isPlayer:玩家死=凝止无震,敌死=震动)。 */
  start(isPlayer: boolean): void {
    this.frame = 0;
    this.active = true;
    this.isPlayerDeath = isPlayer;
    this.completeFired = false;
  }

  /** DEATH_ANIM_COMPLETE 回调。 */
  setOnComplete(cb: () => void): void {
    this.onComplete = cb;
  }

  /** 前进一帧(逻辑步驱动)。 */
  step(): void {
    if (!this.active || this.isComplete()) {
      return;
    }
    this.frame += 1;
    if (this.isComplete() && !this.completeFired) {
      this.completeFired = true;
      this.onComplete?.();
    }
  }

  /** 当前步。 */
  getStep(): DeathStep {
    if (!this.active) {
      return 'complete';
    }
    const t = DEATH_TIMELINE;
    if (this.frame < t.freezeFrames) return 'freeze';
    if (this.frame < t.freezeFrames + t.inkToWhiteFrames) return 'inkToWhite';
    if (this.frame < t.freezeFrames + t.inkToWhiteFrames + t.desaturateFrames) return 'desaturate';
    return 'complete';
  }

  /** 化墨归白进度 0→1(step③;之前 0,之后 1)。 */
  getWhiteFade(): number {
    const t = DEATH_TIMELINE;
    if (this.frame < t.freezeFrames) return 0;
    if (this.frame >= t.freezeFrames + t.inkToWhiteFrames) return 1;
    return (this.frame - t.freezeFrames) / t.inkToWhiteFrames;
  }

  /** 去饱和 1→0 回色(step④;其他阶段 0)。 */
  getDesaturation(): number {
    const t = DEATH_TIMELINE;
    const start = t.freezeFrames + t.inkToWhiteFrames;
    if (this.frame < start || this.frame >= start + t.desaturateFrames) {
      return 0;
    }
    return 1 - (this.frame - start) / t.desaturateFrames;
  }

  /** 释放帧是否震动:敌死震、玩家死凝止(ADR-005 D28)。 */
  shakesOnExit(): boolean {
    return this.active && !this.isPlayerDeath;
  }

  isActive(): boolean {
    return this.active && !this.isComplete();
  }

  isComplete(): boolean {
    const t = DEATH_TIMELINE;
    return this.frame >= t.freezeFrames + t.inkToWhiteFrames + t.desaturateFrames;
  }

  reset(): void {
    this.active = false;
    this.frame = 0;
    this.completeFired = false;
  }
}
