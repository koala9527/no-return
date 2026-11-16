import type { Vec2 } from '@/gameplay/collision/types';
import type { LevelWeaponId } from './types';

/** 本次游玩内的歇脚点；不是持久化中途存档。 */
export interface ChapterCheckpoint {
  id: string;
  label: string;
  afterDefeated: number;
  position: Vec2;
  weaponId: LevelWeaponId;
}

/** 死亡重开携带的最小会话状态。 */
export interface ChapterRetryState {
  checkpointId: string;
  deaths: number;
  elapsedFrames: number;
}

const nonnegativeInteger = (n: number | undefined): number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0;

/** 遭遇计数与检查点权威，不持有 Phaser、墙钟或浏览器存储。 */
export class ChapterJourney {
  private point: ChapterCheckpoint;
  private defeatedCount: number;
  private deathCount: number;
  private frames: number;

  constructor(private readonly checkpoints: readonly ChapterCheckpoint[], private readonly total: number, resume?: ChapterRetryState) {
    if (checkpoints.length === 0 || checkpoints[0].afterDefeated !== 0 || total <= 0) {
      throw new Error('A journey requires an initial checkpoint and at least one encounter.');
    }
    this.point = checkpoints.find((point) => point.id === resume?.checkpointId && point.afterDefeated < total) ?? checkpoints[0];
    this.defeatedCount = this.point.afterDefeated;
    this.deathCount = nonnegativeInteger(resume?.deaths);
    this.frames = nonnegativeInteger(resume?.elapsedFrames);
  }

  /** 当前安全出生点的副本，防止场景修改静态配置。 */
  get checkpoint(): ChapterCheckpoint { return { ...this.point, position: { ...this.point.position } }; }
  /** 已完成遭遇数，包含检查点之前的进度。 */
  get defeated(): number { return this.defeatedCount; }
  /** 本次游玩的死亡次数。 */
  get deaths(): number { return this.deathCount; }
  /** 仅在实际运行时推进的逻辑帧数。 */
  get elapsedFrames(): number { return this.frames; }
  /** 是否击败全部遭遇，包括最后首领。 */
  get complete(): boolean { return this.defeatedCount === this.total; }

  /** 前进一帧；完成后停止计时。 */
  step(): void { if (!this.complete) this.frames += 1; }
  /** 接收唯一 ENEMY_KILLED 事件，按数据更新检查点。 */
  defeatEnemy(): number {
    this.defeatedCount = Math.min(this.total, this.defeatedCount + 1);
    for (const point of this.checkpoints) {
      if (point.afterDefeated <= this.defeatedCount && point.afterDefeated > this.point.afterDefeated && point.afterDefeated < this.total) this.point = point;
    }
    return this.defeatedCount;
  }
  /** 接收唯一 PLAYER_DIED 事件，不在读取重试状态时重复累加。 */
  recordDeath(): void { if (!this.complete) this.deathCount += 1; }
  /** 重试恢复安全点，并保留累计死亡与时间。 */
  retryState(): ChapterRetryState { return { checkpointId: this.point.id, deaths: this.deathCount, elapsedFrames: this.frames }; }
}
