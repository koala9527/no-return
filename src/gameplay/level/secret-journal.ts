import { CHAPTER_SECRETS, type ChapterSecret } from '@/config/chapter-secret-config';
import type { Vec2 } from '@/gameplay/collision/types';

/** 仅本局持有的探查次数；随重试恢复，不等同于跨会话存档。 */
export interface SecretState { steps: Record<string, number> }
/** 一次有距离与主线门控的探查结果。 */
export interface SecretInteraction { secret: ChapterSecret; step: number; text: string; found: boolean }

/** 彩蛋进度的纯逻辑权威，表现层不能跳过距离或重复发放发现。 */
export class SecretJournal {
  private readonly steps: Record<string, number> = {};

  constructor(resume?: unknown) {
    const state = resume && typeof resume === 'object' ? (resume as Partial<SecretState>).steps : undefined;
    for (const secret of CHAPTER_SECRETS) {
      const count = state && typeof state === 'object' ? state[secret.id] : 0;
      this.steps[secret.id] = typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 && count <= secret.interactions ? count : 0;
    }
  }

  /** 已发现 ID 的新数组，不泄露内部进度。 */
  get discovered(): string[] { return CHAPTER_SECRETS.filter((s) => this.steps[s.id] === s.interactions).map((s) => s.id); }
  /** 全收集仅用来追加章终文字与称号。 */
  get complete(): boolean { return this.discovered.length === CHAPTER_SECRETS.length; }
  /** 重试/日志快照。 */
  snapshot(): SecretState { return { steps: { ...this.steps } }; }

  /** 返回最近的已解锁、尚未发现目标；离开半径即隐藏提示。 */
  nearby(position: Vec2, defeated: number): ChapterSecret | null {
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y) || !Number.isSafeInteger(defeated)) return null;
    const eligible = CHAPTER_SECRETS.filter((s) => defeated >= s.afterDefeated && this.steps[s.id] < s.interactions
      && Math.hypot(position.x - s.position.x, position.y - s.position.y) <= s.radius);
    const found = eligible.sort((a, b) => Math.hypot(position.x - a.position.x, position.y - a.position.y) - Math.hypot(position.x - b.position.x, position.y - b.position.y))[0];
    return found ? structuredClone(found) : null;
  }

  /** 每次真实按下只推进一步；重复发现、过早或远距离操作不改变状态。 */
  interact(id: string, position: Vec2, defeated: number): SecretInteraction | null {
    const secret = this.nearby(position, defeated);
    if (!secret || secret.id !== id) return null;
    const step = ++this.steps[id];
    return { secret, step, text: secret.steps[step - 1], found: step === secret.interactions };
  }
}
