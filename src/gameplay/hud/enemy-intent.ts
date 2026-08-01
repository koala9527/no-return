import type { EnemyActionStateView } from '@/gameplay/ai/types';

export interface EnemyIntentHudView {
  status: string;
  progress: number;
  danger: 'quiet' | 'warning' | 'active' | 'recovery';
}

/** 把敌人动作原子快照转为短促、可扫读的意图 HUD。 */
export function solveEnemyIntent(view: EnemyActionStateView): EnemyIntentHudView {
  if (view.state === 'Dead') return { status: '已斩', progress: 0, danger: 'quiet' };
  if (view.state === 'Stagger') return { status: '破绽', progress: 1, danger: 'recovery' };
  if (view.state === 'Attack') {
    const progress = view.phaseFrameCount > 0
      ? Math.min(Math.max(view.framesInPhase / view.phaseFrameCount, 0), 1)
      : 0;
    if (view.phase === 'startup') return { status: '蓄势', progress, danger: 'warning' };
    if (view.phase === 'active') return { status: '出手', progress: 1, danger: 'active' };
    return { status: '收势', progress: 1 - progress, danger: 'recovery' };
  }
  if (view.state === 'Approach') return { status: '迫近', progress: 0.22, danger: 'quiet' };
  if (view.state === 'Alert') return { status: '警觉', progress: 0.12, danger: 'quiet' };
  if (view.state === 'Search') return { status: '寻迹', progress: 0.08, danger: 'quiet' };
  if (view.state === 'Defend') return { status: '架势', progress: 0.5, danger: 'recovery' };
  return { status: '未觉', progress: 0, danger: 'quiet' };
}
