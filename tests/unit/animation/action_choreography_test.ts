import { actionTimeline, advanceAvatarCycle, directionRow, solveChoreography } from '@/gameplay/animation/action-choreography';

describe('action choreography', () => {
  test('direction rows match the 4x4 generated sheet contract', () => {
    expect(directionRow({ x: 0, y: 1 })).toBe(0);
    expect(directionRow({ x: -1, y: 0 })).toBe(1);
    expect(directionRow({ x: 1, y: 0 })).toBe(2);
    expect(directionRow({ x: 0, y: -1 })).toBe(3);
  });

  test('attack winds backward and releases forward', () => {
    const wind = solveChoreography({ motion: 'attack', phase: 'startup', framesInPhase: 4, phaseFrameCount: 4, cyclePhase: 0 });
    const strike = solveChoreography({ motion: 'attack', phase: 'active', framesInPhase: 2, phaseFrameCount: 3, cyclePhase: 0 });
    expect(wind.forwardPx).toBeLessThan(0);
    expect(wind.weaponAngleOffset).toBeLessThan(0);
    expect(strike.forwardPx).toBeGreaterThan(0);
    expect(strike.weaponAngleOffset).toBeGreaterThan(0);
    expect(strike.trailPx).toBeGreaterThan(0);
  });

  test('heavy attack has a larger lunge and trail than light attack', () => {
    const input = { phase: 'active' as const, framesInPhase: 2, phaseFrameCount: 3, cyclePhase: 0 };
    const light = solveChoreography({ motion: 'attack', ...input });
    const heavy = solveChoreography({ motion: 'heavy', ...input });
    expect(heavy.forwardPx).toBeGreaterThan(light.forwardPx);
    expect(heavy.trailPx).toBeGreaterThan(light.trailPx);
  });

  test('dodge timeline is continuous across action phases', () => {
    expect(actionTimeline('startup', 1)).toBeCloseTo(actionTimeline('active', 0));
    expect(actionTimeline('active', 1)).toBeCloseTo(actionTimeline('recovery', 0));
    expect(actionTimeline('recovery', 1)).toBe(1);
  });

  test('cycle and pose solving are deterministic', () => {
    const cycle = advanceAvatarCycle(1.2, true);
    const input = { motion: 'move' as const, phase: null, framesInPhase: 0, phaseFrameCount: 0, cyclePhase: cycle };
    expect(solveChoreography(input)).toEqual(solveChoreography(input));
  });
});
