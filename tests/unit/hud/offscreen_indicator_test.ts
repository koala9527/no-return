import { solveOffscreenIndicator } from '@/gameplay/hud/offscreen-indicator';

const view = { x: 100, y: 50, width: 1280, height: 720 };
const screen = { width: 1280, height: 720 };

describe('offscreen enemy indicator', () => {
  test('returns null for visible targets', () => {
    expect(solveOffscreenIndicator({ x: 740, y: 410 }, view, screen, 56)).toBeNull();
  });

  test('projects right and upper targets into the safe edge', () => {
    const right = solveOffscreenIndicator({ x: 2000, y: 410 }, view, screen, 56)!;
    expect(right.x).toBe(1224);
    expect(right.y).toBeCloseTo(360);
    expect(right.angle).toBeCloseTo(0);

    const upper = solveOffscreenIndicator({ x: 740, y: -500 }, view, screen, 56)!;
    expect(upper.y).toBe(56);
    expect(upper.angle).toBeCloseTo(-Math.PI / 2);
  });

  test('clamps diagonal targets away from HUD corners', () => {
    const result = solveOffscreenIndicator({ x: -2000, y: -1000 }, view, screen, 64)!;
    expect(result.x).toBeGreaterThanOrEqual(64);
    expect(result.y).toBeGreaterThanOrEqual(64);
  });
});
