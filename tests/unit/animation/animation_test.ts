import {
  facingToOctant,
  selectMotion,
  buildClipKey,
  isCriticalPhase,
  frameIndex,
  crackTierFromSeverity,
  type AnimView,
} from '@/gameplay/animation/animation-selector';

function view(p: Partial<AnimView>): AnimView {
  return {
    state: p.state ?? 'Idle',
    action: p.action ?? null,
    phase: p.phase ?? null,
    framesInPhase: p.framesInPhase ?? 0,
    phaseFrameCount: p.phaseFrameCount ?? 0,
  };
}

const deg = (d: number): { x: number; y: number } => ({ x: Math.cos((d * Math.PI) / 180), y: Math.sin((d * Math.PI) / 180) });

describe('animation — 朝向象限 (8 向 + 22.5° 迟滞)', () => {
  test('test_cardinal_octants', () => {
    expect(facingToOctant({ x: 1, y: 0 })).toBe(0); // +x
    expect(facingToOctant({ x: 1, y: 1 })).toBe(1); // 45°
    expect(facingToOctant({ x: 0, y: 1 })).toBe(2); // +y
    expect(facingToOctant({ x: -1, y: 0 })).toBe(4); // 180°
    expect(facingToOctant({ x: 0, y: -1 })).toBe(6); // -90°
  });

  test('test_hysteresis_holds_previous_octant', () => {
    expect(facingToOctant(deg(20), 0)).toBe(0); // 20° 在 0 象限 ±30.5° 内 → 保持
    expect(facingToOctant(deg(40), 0)).toBe(1); // 40° 越界 → 切象限
  });

  test('test_zero_vector_holds_previous', () => {
    expect(facingToOctant({ x: 0, y: 0 }, 3)).toBe(3);
    expect(facingToOctant({ x: 0, y: 0 })).toBe(0);
  });
});

describe('animation — 动作键 (解析优先级)', () => {
  const cases: [string, string | null, string][] = [
    ['Idle', null, 'idle'],
    ['Moving', null, 'move'],
    ['Attacking', 'Attack', 'attack'],
    ['Attacking', 'HeavySlash', 'heavy'],
    ['Attacking', 'DashSlash', 'dash'],
    ['Blocking', null, 'block'],
    ['Parrying', null, 'parry'],
    ['Dodging', null, 'dodge'],
    ['Pickup', null, 'pickup'],
    ['Dead', null, 'death'],
    ['Disabled', null, 'idle'],
    ['Approach', null, 'move'],
    ['Defend', null, 'block'],
  ];
  test.each(cases)('test_%s_%s_maps_to_%s', (state, action, expected) => {
    expect(selectMotion(view({ state, action }))).toBe(expected);
  });
});

describe('animation — clipKey 组装', () => {
  test('test_with_phase', () => {
    expect(buildClipKey('long_saber', 'attack', 'active', 1)).toBe('long_saber.attack.active.1');
  });
  test('test_without_phase', () => {
    expect(buildClipKey('long_saber', 'idle', null, 2)).toBe('long_saber.idle.2');
  });
});

describe('animation — 帧同步 (Rule 3)', () => {
  test('test_active_phase_is_critical_1to1', () => {
    expect(isCriticalPhase(view({ phase: 'active' }))).toBe(true);
    expect(frameIndex(view({ phase: 'active', framesInPhase: 2, phaseFrameCount: 3 }), 3)).toBe(2); // 1:1
  });

  test('test_active_frame_clamped_to_clip', () => {
    expect(frameIndex(view({ phase: 'active', framesInPhase: 5, phaseFrameCount: 3 }), 3)).toBe(2); // 吸附,不越界
  });

  test('test_startup_critical_only_for_telegraph', () => {
    expect(isCriticalPhase(view({ phase: 'startup' }), false)).toBe(false);
    expect(isCriticalPhase(view({ phase: 'startup' }), true)).toBe(true); // 敌人预告 1:1
  });

  test('test_noncritical_normalized_sampling', () => {
    expect(frameIndex(view({ phase: 'recovery', framesInPhase: 6, phaseFrameCount: 12 }), 4)).toBe(2); // floor(0.5×4)
  });

  test('test_null_phase_is_frame_zero', () => {
    expect(frameIndex(view({ phase: null }), 4)).toBe(0);
  });
});

describe('animation — 耐久裂纹档', () => {
  test('test_crack_tier_from_severity', () => {
    expect(crackTierFromSeverity('healthy')).toBe(0);
    expect(crackTierFromSeverity('worn')).toBe(1);
    expect(crackTierFromSeverity('critical')).toBe(2);
    expect(crackTierFromSeverity(null)).toBe(0);
  });
});
