import { isTargetInAttackSector } from '@/gameplay/collision/attack-sector';

describe('attack sector', () => {
  test('accepts targets in front and rejects equally close targets behind', () => {
    expect(isTargetInAttackSector({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 50, y: 0 }, 60, 10, 90)).toBe(true);
    expect(isTargetInAttackSector({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -50, y: 0 }, 60, 10, 90)).toBe(false);
  });

  test('includes the arc boundary and target body radius', () => {
    expect(isTargetInAttackSector({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 50, y: 50 }, 61, 10, 90)).toBe(true);
    expect(isTargetInAttackSector({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 69, y: 0 }, 60, 10, 90)).toBe(true);
  });

  test('rejects targets outside extended reach', () => {
    expect(isTargetInAttackSector({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 71, y: 0 }, 60, 10, 90)).toBe(false);
  });
});
