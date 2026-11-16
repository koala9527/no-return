import type { AABB, Vec2 } from '@/gameplay/collision/types';
import { aabbOverlap } from '@/gameplay/collision/overlap';
import type { CombatantView } from '@/gameplay/combat/types';

/** 固定帧周期机关；边界与玩家移动一样采用脚下 AABB。 */
export interface HazardSpec {
  id: number;
  label: string;
  bounds: AABB;
  dormantFrames: number;
  warningFrames: number;
  activeFrames: number;
}

/** 只读表现快照；伤害不由渲染状态推进。 */
export interface HazardView extends HazardSpec {
  phase: 'dormant' | 'warning' | 'active';
  progress: number;
}

/** 周期与重叠候选提供者；死亡仍由 CombatSystem 唯一裁决。 */
export class HazardField {
  private frame = 0;
  private readonly sources = new Map<number, CombatantView>();

  constructor(private readonly specs: readonly HazardSpec[]) {
    for (const spec of specs) {
      const durations = [spec.dormantFrames, spec.warningFrames, spec.activeFrames];
      if (this.sources.has(spec.id) || durations.some((n) => !Number.isInteger(n) || n <= 0)) {
        throw new Error('Hazards require unique IDs and positive integer phase lengths.');
      }
      this.sources.set(spec.id, {
        id: spec.id,
        getPosition: () => ({ x: spec.bounds.x + spec.bounds.width / 2, y: spec.bounds.y + spec.bounds.height / 2 }),
        getFacing: () => ({ x: 0, y: 1 }),
        is_invincible: () => false, is_parrying: () => false, is_blocking: () => false,
        isAlive: () => true, isEnemy: () => false,
      });
    }
  }

  /** 一次固定逻辑帧；暂停时调用方不执行它。 */
  step(): void { this.frame += 1; }

  /** 为 CombatSystem 查询机关来源，不把机关误当成待击败敌人。 */
  getCombatant(id: number): CombatantView | undefined { return this.sources.get(id); }

  /** 当前全部机关的半开周期状态。 */
  snapshot(): HazardView[] {
    return this.specs.map((spec) => {
      const cycle = this.frame % (spec.dormantFrames + spec.warningFrames + spec.activeFrames);
      if (cycle < spec.dormantFrames) return { ...spec, phase: 'dormant', progress: cycle / spec.dormantFrames };
      const warning = cycle - spec.dormantFrames;
      if (warning < spec.warningFrames) return { ...spec, phase: 'warning', progress: warning / spec.warningFrames };
      return { ...spec, phase: 'active', progress: (warning - spec.warningFrames) / spec.activeFrames };
    });
  }

  /** 活跃机关与存活角色的重叠候选；无敌帧交给战斗权威判断。 */
  hits(actors: readonly { id: number; position: Vec2; radius: number; alive: boolean }[]): { hazardId: number; targetId: number }[] {
    return this.snapshot().filter((hazard) => hazard.phase === 'active').flatMap((hazard) =>
      actors.filter((actor) => actor.alive && aabbOverlap(hazard.bounds, {
        x: actor.position.x - actor.radius, y: actor.position.y - actor.radius,
        width: actor.radius * 2, height: actor.radius * 2,
      })).map((actor) => ({ hazardId: hazard.id, targetId: actor.id })),
    );
  }
}
