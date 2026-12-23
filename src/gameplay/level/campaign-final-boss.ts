import type { AABB, Vec2 } from '@/gameplay/collision/types';

export type FinalBossPhaseId = 'seal' | 'expel' | 'erase' | 'final-seal';

export interface FinalBossPhaseSpec {
  id: FinalBossPhaseId;
  label: string;
  mechanismHint: string;
  advanceZoneId: string;
  advanceZoneLabel: string;
  advanceZone: AABB;
  canAcceptDisarm: boolean;
}

/**
 * 裴照川终战「九式合盟」四阶段规格（G02/G03）：
 * - 一 · 封场：门扇 + 短轨 + 帘脚 → 踏入内台木槛 (`inner-threshold`)
 * - 二 · 驱离：偏风 + 三格 + 高台 → 抵达高台末端 (`high-platform-end`)
 * - 三 · 销名：旧迹 + 卷刃 + 退板 → 退回听证席侧 (`hearing-seat-side`)
 * - 决胜 · 借印押斩：落印案持印侧一击解械（唯一接受最终胜负阶段）
 */
export const FINAL_BOSS_PHASES: readonly FinalBossPhaseSpec[] = [
  {
    id: 'seal',
    label: '一 · 封场',
    mechanismHint: '避门扇与短轨，认准帘脚后踏入「内台木槛」',
    advanceZoneId: 'inner-threshold',
    advanceZoneLabel: '内台木槛',
    advanceZone: { x: 3860, y: 1140, width: 472, height: 150 },
    canAcceptDisarm: false,
  },
  {
    id: 'expel',
    label: '二 · 驱离',
    mechanismHint: '站背风湾、避圆/方/菱封步与高潮位，抵达「高台末端」',
    advanceZoneId: 'high-platform-end',
    advanceZoneLabel: '高台末端',
    advanceZone: { x: 4540, y: 920, width: 380, height: 260 },
    canAcceptDisarm: false,
  },
  {
    id: 'erase',
    label: '三 · 销名',
    mechanismHint: '绕开追墨旧迹与退板区，退回不塌的「听证席侧」',
    advanceZoneId: 'hearing-seat-side',
    advanceZoneLabel: '听证席侧',
    advanceZone: { x: 3260, y: 920, width: 380, height: 260 },
    canAcceptDisarm: false,
  },
  {
    id: 'final-seal',
    label: '决胜 · 借印押斩',
    mechanismHint: '落印瞬间从持印侧切入，一击解除武装',
    advanceZoneId: 'seal-desk-side',
    advanceZoneLabel: '落印案侧',
    advanceZone: { x: 3860, y: 1380, width: 472, height: 220 },
    canAcceptDisarm: true,
  },
];

export interface FinalBossSnapshot {
  phaseIndex: number;
  phaseId: FinalBossPhaseId;
  phaseLabel: string;
  mechanismHint: string;
  advanceZoneId: string;
  advanceZoneLabel: string;
  advanceZone: AABB;
  canAcceptDisarm: boolean;
  phaseElapsedFrames: number;
  totalElapsedFrames: number;
  paused: boolean;
  resets: number;
  clearedPhases: FinalBossPhaseId[];
}

const containsPoint = (box: AABB, p: Vec2): boolean =>
  Number.isFinite(p.x) && Number.isFinite(p.y)
  && p.x >= box.x && p.y >= box.y
  && p.x <= box.x + box.width && p.y <= box.y + box.height;

/**
 * 脱离 Phaser 的确定性四阶段终战控制器（G02/G03）。
 * 严格保证：前三轮仅判定走位推进，仅 `final-seal` 阶段允许一击交械收束。
 */
export class CampaignFinalBossController {
  private readonly phases: readonly FinalBossPhaseSpec[];
  private phaseIdx = 0;
  private phaseFrames = 0;
  private totalFrames = 0;
  private pausedState = false;
  private resetCount = 0;
  private readonly cleared: FinalBossPhaseId[] = [];

  constructor(phases: readonly FinalBossPhaseSpec[] = FINAL_BOSS_PHASES) {
    if (!phases.length) {
      throw new Error('终战阶段配置不能为空');
    }
    this.phases = phases;
  }

  get currentPhase(): FinalBossPhaseSpec {
    return this.phases[this.phaseIdx];
  }

  get isPaused(): boolean {
    return this.pausedState;
  }

  get resets(): number {
    return this.resetCount;
  }

  /** 是否允许接收最终解械一击（仅决胜阶段为 true）。 */
  canAcceptDisarm(): boolean {
    return this.currentPhase.canAcceptDisarm;
  }

  pause(): void {
    this.pausedState = true;
  }

  resume(): void {
    this.pausedState = false;
  }

  /** 推进逻辑帧；暂停时冻结所有计时。 */
  step(externalPaused = false): void {
    if (this.pausedState || externalPaused) return;
    this.phaseFrames += 1;
    this.totalFrames += 1;
  }

  /**
   * 尝试以当前玩家位置推进阶段。
   * 决胜阶段不自动跳过——必须由有效攻击在 `canAcceptDisarm() === true` 时触发交械。
   */
  tryAdvanceWithPosition(playerPos: Vec2): {
    advanced: boolean;
    from: FinalBossPhaseId;
    to: FinalBossPhaseId;
  } {
    const cur = this.currentPhase;
    if (cur.canAcceptDisarm) {
      return { advanced: false, from: cur.id, to: cur.id };
    }
    if (!containsPoint(cur.advanceZone, playerPos)) {
      return { advanced: false, from: cur.id, to: cur.id };
    }
    if (!this.cleared.includes(cur.id)) {
      this.cleared.push(cur.id);
    }
    const nextIdx = Math.min(this.phases.length - 1, this.phaseIdx + 1);
    this.phaseIdx = nextIdx;
    this.phaseFrames = 0;
    return { advanced: true, from: cur.id, to: this.currentPhase.id };
  }

  /** 当前阶段失误/超时：重排本轮机关计时并归位，保留已通关前置轮次。 */
  failCurrentPhase(): void {
    this.resetCount += 1;
    this.phaseFrames = 0;
    this.pausedState = false;
  }

  /** 死亡重开整场终战：回到第一轮「封场」，清空阶段计时与已过轮次。 */
  resetAll(): void {
    this.phaseIdx = 0;
    this.phaseFrames = 0;
    this.totalFrames = 0;
    this.pausedState = false;
    this.resetCount += 1;
    this.cleared.length = 0;
  }

  snapshot(): FinalBossSnapshot {
    const cur = this.currentPhase;
    return {
      phaseIndex: this.phaseIdx,
      phaseId: cur.id,
      phaseLabel: cur.label,
      mechanismHint: cur.mechanismHint,
      advanceZoneId: cur.advanceZoneId,
      advanceZoneLabel: cur.advanceZoneLabel,
      advanceZone: { ...cur.advanceZone },
      canAcceptDisarm: cur.canAcceptDisarm,
      phaseElapsedFrames: this.phaseFrames,
      totalElapsedFrames: this.totalFrames,
      paused: this.pausedState,
      resets: this.resetCount,
      clearedPhases: [...this.cleared],
    };
  }
}
