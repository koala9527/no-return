import { solveEnemyIntent } from '@/gameplay/hud/enemy-intent';
import type { EnemyActionStateView } from '@/gameplay/ai/types';

function view(overrides: Partial<EnemyActionStateView>): EnemyActionStateView {
  return {
    state: 'Idle',
    action: null,
    phase: null,
    framesInPhase: 0,
    phaseFrameCount: 0,
    facing: { x: 1, y: 0 },
    invincible: false,
    ...overrides,
  };
}

describe('enemy intent HUD', () => {
  test('telegraph progress is clamped and marked warning', () => {
    expect(solveEnemyIntent(view({ state: 'Attack', phase: 'startup', framesInPhase: 6, phaseFrameCount: 12 })))
      .toEqual({ status: '蓄势', progress: 0.5, danger: 'warning' });
    expect(solveEnemyIntent(view({ state: 'Attack', phase: 'startup', framesInPhase: 20, phaseFrameCount: 12 })).progress)
      .toBe(1);
  });

  test('active and stagger states use distinct urgency channels', () => {
    expect(solveEnemyIntent(view({ state: 'Attack', phase: 'active' })).danger).toBe('active');
    expect(solveEnemyIntent(view({ state: 'Stagger' }))).toEqual({ status: '破绽', progress: 1, danger: 'recovery' });
  });
});
