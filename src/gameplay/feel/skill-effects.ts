import { FEEL_CONFIG } from '@/config/feel-config';
import type { Vec2 } from '@/gameplay/collision/types';

/** 防御类技能的瞬时反馈。 */
export interface SkillBurst {
  kind: 'parry' | 'block';
  position: Vec2;
  facing: Vec2;
  life: number;
  maxLife: number;
}

/** 确定性的弹反/格挡表现时间线。 */
export class SkillEffects {
  private readonly bursts: SkillBurst[] = [];

  /** 触发弹反的月白爆发。 */
  triggerParry(position: Vec2, facing: Vec2): void {
    this.trigger('parry', position, facing, FEEL_CONFIG.skillFx.burst.parryFrames);
  }

  /** 触发格挡的短促冷色冲击。 */
  triggerBlock(position: Vec2, facing: Vec2): void {
    this.trigger('block', position, facing, FEEL_CONFIG.skillFx.burst.blockFrames);
  }

  /** 推进一逻辑帧并清理结束的效果。 */
  step(): void {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      this.bursts[i].life -= 1;
      if (this.bursts[i].life <= 0) this.bursts.splice(i, 1);
    }
  }

  /** 当前活跃的只读爆发列表。 */
  getBursts(): readonly SkillBurst[] {
    return this.bursts;
  }

  /** 清空场景残留。 */
  reset(): void {
    this.bursts.length = 0;
  }

  private trigger(kind: SkillBurst['kind'], position: Vec2, facing: Vec2, frames: number): void {
    this.bursts.push({
      kind,
      position: { ...position },
      facing: { ...facing },
      life: frames,
      maxLife: frames,
    });
  }
}
