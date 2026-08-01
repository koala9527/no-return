import { TelegraphDecals, type DecalActionView } from '@/gameplay/feel/telegraph-decals';
import { GroundShadow } from '@/gameplay/feel/ground-shadow';
import { FEEL_CONFIG } from '@/config/feel-config';

const POS = { x: 200, y: 300 };
const FACING_RIGHT = { x: 1, y: 0 };
const RANGE = 60;

function view(phase: DecalActionView['phase'], framesInPhase: number, phaseFrameCount: number): DecalActionView {
  return { phase, framesInPhase, phaseFrameCount };
}

describe('TelegraphDecals — 敌人预警贴花', () => {
  test('test_telegraph_phase_produces_decal', () => {
    const d = new TelegraphDecals();
    const decal = d.solveEnemy(2, POS, FACING_RIGHT, view('telegraph', 9, 18), RANGE);
    expect(decal).not.toBeNull();
    expect(decal!.hostile).toBe(true);
    expect(decal!.fill).toBeCloseTo(0.5);
    expect(decal!.facingAngle).toBeCloseTo(0);
    expect(decal!.radius).toBeCloseTo(RANGE * FEEL_CONFIG.telegraph.fanRadiusScale);
  });

  test('test_non_telegraph_phases_produce_nothing', () => {
    const d = new TelegraphDecals();
    for (const phase of ['active', 'recovery', 'none', null] as const) {
      expect(d.solveEnemy(2, POS, FACING_RIGHT, view(phase, 2, 18), RANGE)).toBeNull();
    }
  });

  test('test_zero_frame_count_guarded', () => {
    const d = new TelegraphDecals();
    // 防 0 除:phaseFrameCount=0 时不产出贴花而非产出 NaN
    expect(d.solveEnemy(2, POS, FACING_RIGHT, view('telegraph', 0, 0), RANGE)).toBeNull();
  });

  test('test_fill_clamped_to_one', () => {
    const d = new TelegraphDecals();
    const decal = d.solveEnemy(2, POS, FACING_RIGHT, view('telegraph', 40, 18), RANGE);
    expect(decal!.fill).toBe(1);
  });

  test('test_imminent_flags_last_frames_before_active', () => {
    const d = new TelegraphDecals();
    const total = 18;
    const early = d.solveEnemy(2, POS, FACING_RIGHT, view('telegraph', 5, total), RANGE);
    const late = d.solveEnemy(2, POS, FACING_RIGHT, view('telegraph', total - 1, total), RANGE);
    expect(early!.imminent).toBe(false);
    expect(late!.imminent).toBe(true);
  });

  test('test_imminent_stroke_alpha_blinks_on_frame_parity', () => {
    const d = new TelegraphDecals();
    const decal = d.solveEnemy(2, POS, FACING_RIGHT, view('telegraph', 17, 18), RANGE)!;
    // 闪烁用帧奇偶(与判定帧同拍),非墙钟
    expect(d.strokeAlpha(decal, 0)).toBe(1);
    expect(d.strokeAlpha(decal, 2)).toBe(FEEL_CONFIG.telegraph.strokeAlpha);
  });

  test('test_non_imminent_stroke_alpha_is_constant', () => {
    const d = new TelegraphDecals();
    const decal = d.solveEnemy(2, POS, FACING_RIGHT, view('telegraph', 3, 18), RANGE)!;
    expect(d.strokeAlpha(decal, 0)).toBe(FEEL_CONFIG.telegraph.strokeAlpha);
    expect(d.strokeAlpha(decal, 5)).toBe(FEEL_CONFIG.telegraph.strokeAlpha);
  });

  test('test_hostile_fill_grows_with_charge', () => {
    const d = new TelegraphDecals();
    const a = d.solveEnemy(2, POS, FACING_RIGHT, view('telegraph', 3, 18), RANGE)!;
    const b = d.solveEnemy(2, POS, FACING_RIGHT, view('telegraph', 15, 18), RANGE)!;
    expect(d.fillAlpha(b)).toBeGreaterThan(d.fillAlpha(a));
    expect(d.color(a)).toBe(FEEL_CONFIG.telegraph.color);
  });
});

describe('TelegraphDecals — 玩家攻击残影', () => {
  test('test_player_decal_only_on_active', () => {
    const d = new TelegraphDecals();
    expect(d.solvePlayer(1, POS, FACING_RIGHT, view('startup', 2, 6), 90)).toBeNull();
    const decal = d.solvePlayer(1, POS, FACING_RIGHT, view('active', 1, 4), 90);
    expect(decal).not.toBeNull();
    expect(decal!.hostile).toBe(false);
  });

  test('test_player_fan_fades_as_swing_progresses', () => {
    const d = new TelegraphDecals();
    const early = d.solvePlayer(1, POS, FACING_RIGHT, view('active', 1, 4), 90)!;
    const late = d.solvePlayer(1, POS, FACING_RIGHT, view('active', 3, 4), 90)!;
    expect(d.fillAlpha(late)).toBeLessThan(d.fillAlpha(early)); // 挥过即散
    expect(d.color(early)).toBe(FEEL_CONFIG.telegraph.playerColor);
  });

  test('test_half_angle_matches_config', () => {
    const d = new TelegraphDecals();
    expect(d.getHalfAngleRad()).toBeCloseTo((FEEL_CONFIG.telegraph.fanHalfAngleDeg * Math.PI) / 180);
  });
});

describe('GroundShadow — 落地投影(立体感核心)', () => {
  test('test_shadow_stays_on_ground_when_sprite_lifts', () => {
    const s = new GroundShadow();
    const grounded = s.solve(100, 400, 90, 0);
    const lifted = s.solve(100, 400, 90, 18);
    // 关键契约:精灵抬升时影心 y **不动** —— 否则高度线索消失,又变回贴纸
    expect(lifted.y).toBe(grounded.y);
    expect(lifted.y).toBe(400 + FEEL_CONFIG.depth.shadow.groundOffsetY);
  });

  test('test_shadow_shrinks_and_fades_with_lift', () => {
    const s = new GroundShadow();
    const grounded = s.solve(100, 400, 90, 0);
    const lifted = s.solve(100, 400, 90, 20);
    expect(lifted.radiusX).toBeLessThan(grounded.radiusX);
    expect(lifted.alpha).toBeLessThan(grounded.alpha);
  });

  test('test_lift_sign_ignored', () => {
    const s = new GroundShadow();
    // bob 相位为负时同样算「离地」,不该反向放大影子
    expect(s.solve(100, 400, 90, -12)).toEqual(s.solve(100, 400, 90, 12));
  });

  test('test_shadow_is_flattened_ellipse', () => {
    const s = new GroundShadow();
    const spec = s.solve(100, 400, 90, 0);
    expect(spec.radiusY).toBeLessThan(spec.radiusX); // 地面透视 = 压扁
    expect(spec.radiusY).toBeCloseTo(spec.radiusX * FEEL_CONFIG.depth.shadow.flattenY);
  });

  test('test_shadow_scales_with_display_width', () => {
    const s = new GroundShadow();
    expect(s.solve(0, 0, 180, 0).radiusX).toBeCloseTo(s.solve(0, 0, 90, 0).radiusX * 2);
  });

  test('test_extreme_lift_clamped_to_floor_values', () => {
    const s = new GroundShadow();
    const spec = s.solve(100, 400, 90, 100000);
    // 影子永不消失/翻负:留最小可见残影
    expect(spec.radiusX).toBeGreaterThan(0);
    expect(spec.alpha).toBeGreaterThan(0);
  });

  test('test_scale_mul_tightens_shadow', () => {
    const s = new GroundShadow();
    expect(s.solve(0, 0, 90, 0, 0.8).radiusX).toBeCloseTo(s.solve(0, 0, 90, 0).radiusX * 0.8);
  });
});
