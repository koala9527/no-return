import { advanceCycle, applyStagger, phaseProgress, solvePose, type PoseInput } from '@/gameplay/animation/pose-solver';
import { POSE_CONFIG } from '@/config/rig-config';

function input(over: Partial<PoseInput> = {}): PoseInput {
  return {
    motion: 'idle',
    phase: null,
    framesInPhase: 0,
    phaseFrameCount: 0,
    cyclePhase: 0,
    ...over,
  };
}

describe('phaseProgress — 相位归一化', () => {
  test('test_zero_frame_count_returns_zero_not_nan', () => {
    expect(phaseProgress(5, 0)).toBe(0);
  });

  test('test_progress_clamped_to_unit_range', () => {
    expect(phaseProgress(-3, 10)).toBe(0);
    expect(phaseProgress(50, 10)).toBe(1);
    expect(phaseProgress(5, 10)).toBeCloseTo(0.5);
  });
});

describe('advanceCycle — 循环相位推进', () => {
  test('test_walk_advances_faster_than_idle', () => {
    expect(advanceCycle(0, true)).toBeCloseTo(POSE_CONFIG.walk.phasePerFrame);
    expect(advanceCycle(0, false)).toBeCloseTo(POSE_CONFIG.idle.phasePerFrame);
    expect(advanceCycle(0, true)).toBeGreaterThan(advanceCycle(0, false));
  });

  test('test_phase_wraps_at_two_pi', () => {
    const next = advanceCycle(Math.PI * 2 - 0.01, true);
    expect(next).toBeLessThan(Math.PI * 2);
    expect(next).toBeGreaterThanOrEqual(0);
  });
});

describe('solvePose — 待机呼吸', () => {
  test('test_idle_is_never_perfectly_static', () => {
    // 完全静止的角色读作贴纸 —— 呼吸幅度小但必须非零
    const a = solvePose(input({ cyclePhase: Math.PI / 2 }));
    expect(Math.abs(a.torso.offsetY)).toBeGreaterThan(0);
    expect(a.torso.scale).not.toBe(1);
  });

  test('test_idle_arms_sway_in_opposition', () => {
    const p = solvePose(input({ cyclePhase: Math.PI / 2 }));
    expect(Math.sign(p.armFront.rotation)).toBe(-Math.sign(p.armBack.rotation));
  });
});

describe('solvePose — 行走循环', () => {
  test('test_walk_legs_swing_in_opposition', () => {
    const p = solvePose(input({ motion: 'move', cyclePhase: Math.PI / 2 }));
    expect(p.legFront.rotation).toBeGreaterThan(0);
    expect(p.legBack.rotation).toBeLessThan(0);
    expect(p.legFront.rotation).toBeCloseTo(-p.legBack.rotation);
  });

  test('test_walk_arms_counter_swing_against_legs', () => {
    // 手脚同相会读作僵尸走 —— 臂与同侧腿必须反相
    const p = solvePose(input({ motion: 'move', cyclePhase: Math.PI / 2 }));
    expect(Math.sign(p.armFront.rotation)).toBe(-Math.sign(p.legFront.rotation));
  });

  test('test_walk_swing_amplitude_matches_config', () => {
    const p = solvePose(input({ motion: 'move', cyclePhase: Math.PI / 2 }));
    expect(p.legFront.rotation).toBeCloseTo((POSE_CONFIG.walk.legSwingDeg * Math.PI) / 180);
  });

  test('test_forward_leg_lifts_and_support_leg_does_not', () => {
    const p = solvePose(input({ motion: 'move', cyclePhase: Math.PI / 2 }));
    expect(p.legFront.offsetY).toBeLessThan(0); // 抬起 = 向上 = 负
    expect(p.legBack.offsetY).toBeCloseTo(0); // 支撑腿不抬(-0 与 0 同义)
  });

  test('test_torso_bob_is_double_frequency_of_stride', () => {
    // 每一步落地一次 → 起伏是步频两倍:相位 0 与 π 都在极值
    const a = solvePose(input({ motion: 'move', cyclePhase: 0 }));
    const b = solvePose(input({ motion: 'move', cyclePhase: Math.PI }));
    expect(a.torso.offsetY).toBeCloseTo(b.torso.offsetY);
    const mid = solvePose(input({ motion: 'move', cyclePhase: Math.PI / 2 }));
    expect(Math.abs(mid.torso.offsetY)).toBeLessThan(Math.abs(a.torso.offsetY));
  });

  test('test_walk_is_deterministic', () => {
    const a = solvePose(input({ motion: 'move', cyclePhase: 1.234 }));
    const b = solvePose(input({ motion: 'move', cyclePhase: 1.234 }));
    expect(a).toEqual(b);
  });
});

describe('solvePose — 攻击三段', () => {
  test('test_startup_winds_backward_then_active_swings_forward', () => {
    const wind = solvePose(input({ motion: 'attack', phase: 'startup', framesInPhase: 6, phaseFrameCount: 6 }));
    const swing = solvePose(input({ motion: 'attack', phase: 'active', framesInPhase: 4, phaseFrameCount: 4 }));
    expect(wind.armFront.rotation).toBeLessThan(0); // 后拉蓄力
    expect(swing.armFront.rotation).toBeGreaterThan(0); // 前挥出刀
  });

  test('test_weapon_overshoots_relative_to_startup_wind', () => {
    // 刀比手多转 → 读作刀尖甩出去
    const wind = solvePose(input({ motion: 'attack', phase: 'startup', framesInPhase: 6, phaseFrameCount: 6 }));
    expect(Math.abs(wind.weapon.rotation)).toBeGreaterThan(0);
    const swing = solvePose(input({ motion: 'attack', phase: 'active', framesInPhase: 4, phaseFrameCount: 4 }));
    expect(swing.weapon.rotation).toBeGreaterThan(0);
  });

  test('test_active_progresses_monotonically_forward', () => {
    let prev = -Infinity;
    for (let f = 0; f <= 4; f++) {
      const p = solvePose(input({ motion: 'attack', phase: 'active', framesInPhase: f, phaseFrameCount: 4 }));
      expect(p.armFront.rotation).toBeGreaterThan(prev);
      prev = p.armFront.rotation;
    }
  });

  test('test_recovery_decays_toward_neutral', () => {
    const early = solvePose(input({ motion: 'attack', phase: 'recovery', framesInPhase: 0, phaseFrameCount: 8 }));
    const late = solvePose(input({ motion: 'attack', phase: 'recovery', framesInPhase: 8, phaseFrameCount: 8 }));
    expect(Math.abs(late.armFront.rotation)).toBeLessThan(Math.abs(early.armFront.rotation));
    expect(late.armFront.rotation).toBeCloseTo(0);
  });

  test('test_heavy_slash_amplifies_same_curve', () => {
    const light = solvePose(input({ motion: 'attack', phase: 'active', framesInPhase: 4, phaseFrameCount: 4 }));
    const heavy = solvePose(input({ motion: 'heavy', phase: 'active', framesInPhase: 4, phaseFrameCount: 4 }));
    expect(Math.abs(heavy.armFront.rotation)).toBeGreaterThan(Math.abs(light.armFront.rotation));
  });

  test('test_back_arm_counter_rotates_during_swing', () => {
    const p = solvePose(input({ motion: 'attack', phase: 'active', framesInPhase: 4, phaseFrameCount: 4 }));
    expect(Math.sign(p.armBack.rotation)).toBe(-Math.sign(p.armFront.rotation));
  });

  test('test_frozen_frame_count_reproduces_identical_pose', () => {
    // 冻结时上游不推进 framesInPhase → 姿态必须逐值定格(与判定帧同步的根据)
    const a = solvePose(input({ motion: 'attack', phase: 'active', framesInPhase: 2, phaseFrameCount: 4 }));
    const b = solvePose(input({ motion: 'attack', phase: 'active', framesInPhase: 2, phaseFrameCount: 4 }));
    expect(a).toEqual(b);
  });
});

describe('solvePose — 其余动作', () => {
  test('test_dodge_crouches_at_mid_phase_and_returns', () => {
    const mid = solvePose(input({ motion: 'dodge', phase: 'active', framesInPhase: 5, phaseFrameCount: 10 }));
    const end = solvePose(input({ motion: 'dodge', phase: 'active', framesInPhase: 10, phaseFrameCount: 10 }));
    expect(mid.torso.offsetY).toBeGreaterThan(0); // 下沉
    expect(end.torso.offsetY).toBeCloseTo(0); // 起身
  });

  test('test_block_raises_weapon_across_body', () => {
    const p = solvePose(input({ motion: 'block', phase: null }));
    expect(p.weapon.rotation).toBeLessThan(0); // 立起挡在身前
    expect(p.weapon.rotation).toBeCloseTo((POSE_CONFIG.block.weaponDeg * Math.PI) / 180);
  });

  test('test_pickup_bends_torso_forward', () => {
    const p = solvePose(input({ motion: 'pickup', phase: 'active', framesInPhase: 5, phaseFrameCount: 10 }));
    expect(p.torso.rotation).toBeGreaterThan(0);
  });

  test('test_death_collapse_progresses_with_death_frames', () => {
    const early = solvePose(input({ motion: 'death', deathFrames: 2 }));
    const late = solvePose(input({ motion: 'death', deathFrames: POSE_CONFIG.death.frames }));
    expect(late.torso.rotation).toBeGreaterThan(early.torso.rotation);
    expect(late.torso.rotation).toBeCloseTo((POSE_CONFIG.death.torsoDeg * Math.PI) / 180);
  });

  test('test_death_clamps_past_final_frame', () => {
    const at = solvePose(input({ motion: 'death', deathFrames: POSE_CONFIG.death.frames }));
    const past = solvePose(input({ motion: 'death', deathFrames: 9999 }));
    expect(past).toEqual(at);
  });
});

describe('applyStagger — 受击叠加', () => {
  test('test_stagger_adds_to_base_pose_without_replacing_it', () => {
    const base = solvePose(input({ motion: 'move', cyclePhase: Math.PI / 2 }));
    const baseLeg = base.legFront.rotation;
    const staggered = applyStagger(base, 1);
    expect(staggered.legFront.rotation).toBe(baseLeg); // 腿仍在走
    expect(staggered.torso.rotation).not.toBe(0); // 躯干被打得后仰
  });

  test('test_stagger_strength_clamped', () => {
    const a = applyStagger(solvePose(input()), 5);
    const b = applyStagger(solvePose(input()), 1);
    expect(a.torso.rotation).toBeCloseTo(b.torso.rotation);
    const zero = applyStagger(solvePose(input()), -1);
    expect(zero.head.rotation).toBeCloseTo(solvePose(input()).head.rotation);
  });
});
