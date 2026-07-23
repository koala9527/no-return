import {
  cameraShift,
  computeLookahead,
  computeFollowPoint,
  clampCameraCenter,
  shakePeakPx,
  clampShakeDurationFrames,
  framesToMs,
} from '@/gameplay/camera/camera-math';
import { CameraController } from '@/gameplay/camera/camera-controller';
import type { AABB, Vec2 } from '@/gameplay/collision/types';

const BIG_LEVEL: AABB = { x: 0, y: 0, width: 3000, height: 2000 };
const VIEWPORT: Vec2 = { x: 1280, y: 720 };

describe('camera — 数学 (ADR-005 Formula 2–4)', () => {
  test('test_deadzone_shift_zero_inside', () => {
    const center = { x: 640, y: 360 };
    const dzHalf = { x: 240, y: 135 };
    const vpHalf = { x: 640, y: 360 };
    expect(cameraShift({ x: 640, y: 360 }, center, dzHalf, vpHalf)).toEqual({ x: 0, y: 0 });
    expect(cameraShift({ x: 900, y: 360 }, center, dzHalf, vpHalf)).toEqual({ x: 20, y: 0 }); // 260−240
    expect(cameraShift({ x: 3000, y: 360 }, center, dzHalf, vpHalf).x).toBe(400); // 钳 viewportHalf−dzHalf
  });

  test('test_lookahead_biases_toward_velocity', () => {
    const first = computeLookahead({ x: 0, y: 0 }, { x: 200, y: 0 }, 100, 0.08);
    expect(first).toEqual({ x: 8, y: 0 }); // 0→100 lerp 0.08
    let la = { x: 0, y: 0 };
    for (let i = 0; i < 200; i++) la = computeLookahead(la, { x: 200, y: 0 }, 100, 0.08);
    expect(la.x).toBeCloseTo(100, 1); // 稳态逼近 100
  });

  test('test_lookahead_decays_when_still', () => {
    let la = { x: 100, y: 0 };
    for (let i = 0; i < 200; i++) la = computeLookahead(la, { x: 0, y: 0 }, 100, 0.08);
    expect(la.x).toBeCloseTo(0, 1); // 速度 0 → 回中
  });

  test('test_follow_point_is_center_plus_lookahead', () => {
    expect(computeFollowPoint({ x: 640, y: 360 }, { x: 50, y: -10 })).toEqual({ x: 690, y: 350 });
  });

  test('test_boundary_clamp_small_level_fixed_center', () => {
    const small: AABB = { x: 0, y: 0, width: 400, height: 300 }; // ≤ 视野
    expect(clampCameraCenter({ x: 9999, y: 9999 }, VIEWPORT, small)).toEqual({ x: 200, y: 150 });
  });

  test('test_boundary_clamp_large_level', () => {
    expect(clampCameraCenter({ x: 100, y: 100 }, VIEWPORT, BIG_LEVEL)).toEqual({ x: 640, y: 360 }); // 钳到 half
    expect(clampCameraCenter({ x: 1500, y: 1000 }, VIEWPORT, BIG_LEVEL)).toEqual({ x: 1500, y: 1000 }); // 界内
  });

  test('test_shake_peak_clamped_to_8', () => {
    expect(shakePeakPx(0.006, 1280, 8)).toBeCloseTo(7.68, 2);
    expect(shakePeakPx(0.012, 1280, 8)).toBe(8); // 旧强档 15.36 → 钳 8
  });

  test('test_shake_duration_guard', () => {
    expect(clampShakeDurationFrames(0)).toEqual({ frames: 1, warned: true });
    expect(clampShakeDurationFrames(7)).toEqual({ frames: 7, warned: false });
    expect(framesToMs(7)).toBeCloseTo(116.67, 1);
  });
});

describe('camera — CameraController (ADR-005 D26/D27/D28)', () => {
  test('test_step_produces_follow_point', () => {
    const cam = new CameraController(BIG_LEVEL);
    cam.stepLogic({ x: 640, y: 360 }, { x: 200, y: 0 });
    expect(cam.getFollowPoint()).toEqual({ x: 648, y: 360 }); // center + lookahead(8)
  });

  test('test_combat_mode_hysteresis', () => {
    const cam = new CameraController(BIG_LEVEL);
    expect(cam.getFollowLerp()).toBe(0.1);
    cam.setCombatMode(true);
    expect(cam.getFollowLerp()).toBe(0.04);
    cam.setCombatMode(false); // 退出经 30f 滞后
    for (let i = 0; i < 29; i++) cam.stepLogic({ x: 640, y: 360 }, { x: 0, y: 0 });
    expect(cam.getFollowLerp()).toBe(0.04); // 仍战斗态
    cam.stepLogic({ x: 640, y: 360 }, { x: 0, y: 0 }); // 第 30 帧
    expect(cam.getFollowLerp()).toBe(0.1);
  });

  test('test_shake_command_peak_within_8', () => {
    const cam = new CameraController(BIG_LEVEL);
    cam.shake('strong', 7);
    const cmd = cam.consumeShake();
    expect(cmd?.peakPx).toBeCloseTo(7.68, 2);
    expect(cmd?.peakPx).toBeLessThanOrEqual(8);
    expect(cmd?.durationMs).toBeCloseTo(116.67, 1);
    expect(cam.consumeShake()).toBeNull(); // 已清空
  });

  test('test_highest_tier_wins_no_stacking', () => {
    const cam = new CameraController(BIG_LEVEL);
    cam.shake('weak');
    cam.shake('strong');
    expect(cam.consumeShake()?.tier).toBe('strong');
  });

  test('test_no_shake_on_death (D28)', () => {
    const cam = new CameraController(BIG_LEVEL);
    cam.playDeathBeat();
    cam.shake('strong');
    expect(cam.consumeShake()).toBeNull(); // 凝止无震
  });

  test('test_death_hold_5_plus_24_then_callback', () => {
    const cam = new CameraController(BIG_LEVEL);
    let done = false;
    cam.setOnDeathHoldComplete(() => (done = true));
    cam.playDeathBeat();
    expect(cam.isDeathHold()).toBe(true);
    for (let i = 0; i < 28; i++) cam.stepLogic({ x: 640, y: 360 }, { x: 0, y: 0 });
    expect(done).toBe(false); // 29 帧(5+24)未满
    cam.stepLogic({ x: 640, y: 360 }, { x: 0, y: 0 }); // 第 29 帧
    expect(done).toBe(true);
    expect(cam.getState()).toBe('Following');
  });

  test('test_follow_point_frozen_during_death', () => {
    const cam = new CameraController(BIG_LEVEL);
    cam.stepLogic({ x: 800, y: 500 }, { x: 0, y: 0 });
    const frozen = cam.getFollowPoint();
    cam.playDeathBeat();
    cam.stepLogic({ x: 100, y: 100 }, { x: 500, y: 500 }); // 死亡中不动
    expect(cam.getFollowPoint()).toEqual(frozen);
  });
});
