import { ImpactFeel } from '@/gameplay/feel/impact-feel';
import { FEEL_CONFIG } from '@/config/feel-config';

const VICTIM = 2;
const ATTACKER = 1;
/** 入射向量:攻击者在受击者**右侧** → 击退应朝 -x。 */
const FROM_RIGHT = { x: 1, y: 0 };
const AT = { x: 100, y: 100 };

function enterKill(feel: ImpactFeel, frames = 5, weight: 'light' | 'medium' | 'heavy' = 'medium'): void {
  feel.onFreezeEnter(VICTIM, ATTACKER, frames, FROM_RIGHT, 12, weight);
}

describe('ImpactFeel — 冻结期(憋)', () => {
  test('test_freeze_enter_no_shake_no_splatter', () => {
    const feel = new ImpactFeel();
    enterKill(feel);
    // ADR-005 D27:震动锚定释放帧,命中当帧只憋不炸
    expect(feel.consumeShake()).toBeNull();
    expect(feel.getSplatters()).toHaveLength(0);
    expect(feel.getFlashes()).toHaveLength(0);
    expect(feel.getPhase(VICTIM)).toBe('freeze');
  });

  test('test_freeze_enter_emits_impact_sfx', () => {
    const feel = new ImpactFeel();
    enterKill(feel);
    expect(feel.consumeSfx()).toBe('impact');
    expect(feel.consumeSfx()).toBeNull(); // 消费即清
  });

  test('test_freeze_knockback_is_zero_until_release', () => {
    const feel = new ImpactFeel();
    enterKill(feel);
    feel.step();
    feel.step();
    expect(feel.getKnockback(VICTIM)).toEqual({ x: 0, y: 0 });
  });

  test('test_flash_alternates_every_two_frames', () => {
    const feel = new ImpactFeel();
    enterKill(feel, 8);
    const seen: boolean[] = [];
    for (let i = 0; i < 6; i++) {
      seen.push(feel.isFlashOn(VICTIM));
      feel.step();
    }
    // period=2:帧0,1 亮 / 2,3 灭 / 4,5 亮
    expect(seen).toEqual([true, true, false, false, true, true]);
  });

  test('test_shock_ring_progress_fills_over_freeze', () => {
    const feel = new ImpactFeel();
    enterKill(feel, 4);
    expect(feel.getShockRingProgress(VICTIM)).toBe(0);
    feel.step();
    feel.step();
    expect(feel.getShockRingProgress(VICTIM)).toBeCloseTo(0.5);
    for (let i = 0; i < 10; i++) feel.step();
    expect(feel.getShockRingProgress(VICTIM)).toBe(1); // 钳到 1,不溢出
  });

  test('test_no_impact_returns_neutral_values', () => {
    const feel = new ImpactFeel();
    expect(feel.getImpact(99)).toBeNull();
    expect(feel.getPhase(99)).toBeNull();
    expect(feel.isFlashOn(99)).toBe(false);
    expect(feel.getShockRingProgress(99)).toBeNull();
    expect(feel.getKnockback(99)).toEqual({ x: 0, y: 0 });
  });
});

describe('ImpactFeel — 释放帧(炸)', () => {
  test('test_release_frame_requests_shake_by_weight', () => {
    const cases = [
      ['light', 'weak'],
      ['medium', 'medium'],
      ['heavy', 'strong'],
    ] as const;
    for (const [weight, tier] of cases) {
      const feel = new ImpactFeel();
      feel.onFreezeEnter(VICTIM, ATTACKER, 5, FROM_RIGHT, 12, weight);
      feel.onFreezeExit(VICTIM, AT);
      expect(feel.consumeShake()).toBe(tier);
    }
  });

  test('test_release_frame_spawns_flash_and_splatter', () => {
    const feel = new ImpactFeel();
    enterKill(feel);
    feel.onFreezeExit(VICTIM, AT);
    expect(feel.getFlashes()).toHaveLength(1);
    expect(feel.getSplatters()).toHaveLength(FEEL_CONFIG.impact.splatter.count);
    expect(feel.consumeSfx()).toBe('kill_ring');
  });

  test('test_flash_angle_is_perpendicular_to_incoming', () => {
    const feel = new ImpactFeel();
    enterKill(feel); // 入射角 0(+x)
    feel.onFreezeExit(VICTIM, AT);
    expect(feel.getFlashes()[0].angle).toBeCloseTo(Math.PI / 2);
  });

  test('test_knockback_opposes_incoming_direction', () => {
    const feel = new ImpactFeel();
    enterKill(feel, 5, 'heavy');
    feel.onFreezeExit(VICTIM, AT);
    const kb = feel.getKnockback(VICTIM);
    // 攻击者在 +x → 被打飞向 -x,距离取 heavy 档
    expect(kb.x).toBeCloseTo(-FEEL_CONFIG.impact.knockbackPxByWeight.heavy);
    expect(kb.y).toBeCloseTo(0);
  });

  test('test_splatter_sprays_away_from_attacker', () => {
    const feel = new ImpactFeel();
    enterKill(feel);
    feel.onFreezeExit(VICTIM, AT);
    // 入射 +x → 飞溅整体朝 -x(vx 均为负)
    for (const p of feel.getSplatters()) {
      expect(p.vx).toBeLessThan(0);
    }
  });

  test('test_splatter_is_deterministic', () => {
    const a = new ImpactFeel();
    const b = new ImpactFeel();
    enterKill(a);
    enterKill(b);
    a.onFreezeExit(VICTIM, AT);
    b.onFreezeExit(VICTIM, AT);
    // 无 Math.random:两次运行逐粒子一致(确定性 = 可测可重放)
    expect(a.getSplatters()).toEqual(b.getSplatters());
  });

  test('test_exit_without_enter_is_noop', () => {
    const feel = new ImpactFeel();
    feel.onFreezeExit(VICTIM, AT);
    expect(feel.consumeShake()).toBeNull();
    expect(feel.getSplatters()).toHaveLength(0);
  });
});

describe('ImpactFeel — 死亡凝止(ADR-005 D28)', () => {
  test('test_suppressed_release_produces_no_shake_no_splatter_no_knockback', () => {
    const feel = new ImpactFeel();
    enterKill(feel, 5, 'heavy');
    feel.onFreezeExit(VICTIM, AT, true); // 玩家死亡路径
    expect(feel.consumeShake()).toBeNull();
    expect(feel.getSplatters()).toHaveLength(0);
    expect(feel.getFlashes()).toHaveLength(0);
    expect(feel.getKnockback(VICTIM)).toEqual({ x: 0, y: 0 });
  });
});

describe('ImpactFeel — 回弹(回)与粒子寿命', () => {
  test('test_phase_progresses_freeze_burst_settle_then_clears', () => {
    const feel = new ImpactFeel();
    enterKill(feel);
    feel.onFreezeExit(VICTIM, AT);
    expect(feel.getPhase(VICTIM)).toBe('burst');

    for (let i = 0; i < FEEL_CONFIG.impact.burstFrames; i++) feel.step();
    expect(feel.getPhase(VICTIM)).toBe('settle');

    for (let i = 0; i < FEEL_CONFIG.impact.knockbackRecoveryFrames + 1; i++) feel.step();
    expect(feel.getPhase(VICTIM)).toBeNull(); // 生命周期结束,自动清理
  });

  test('test_knockback_decays_monotonically_to_zero', () => {
    const feel = new ImpactFeel();
    enterKill(feel);
    feel.onFreezeExit(VICTIM, AT);
    for (let i = 0; i < FEEL_CONFIG.impact.burstFrames; i++) feel.step();

    let prev = Math.abs(feel.getKnockback(VICTIM).x);
    for (let i = 0; i < FEEL_CONFIG.impact.knockbackRecoveryFrames - 1; i++) {
      feel.step();
      const cur = Math.abs(feel.getKnockback(VICTIM).x);
      expect(cur).toBeLessThanOrEqual(prev);
      prev = cur;
    }
    expect(prev).toBeLessThan(FEEL_CONFIG.impact.knockbackPxByWeight.medium);
  });

  test('test_particles_expire_and_drag_slows_them', () => {
    const feel = new ImpactFeel();
    enterKill(feel);
    feel.onFreezeExit(VICTIM, AT);
    const first = feel.getSplatters()[0];
    const v0 = Math.abs(first.vx);
    feel.step();
    expect(Math.abs(first.vx)).toBeLessThan(v0); // 阻尼生效

    for (let i = 0; i < FEEL_CONFIG.impact.splatter.lifeFrames + 2; i++) feel.step();
    expect(feel.getSplatters()).toHaveLength(0);
    expect(feel.getFlashes()).toHaveLength(0);
  });

  test('test_reset_clears_everything', () => {
    const feel = new ImpactFeel();
    enterKill(feel);
    feel.onFreezeExit(VICTIM, AT);
    feel.reset();
    expect(feel.getSplatters()).toHaveLength(0);
    expect(feel.getFlashes()).toHaveLength(0);
    expect(feel.getPhase(VICTIM)).toBeNull();
    expect(feel.consumeShake()).toBeNull();
    expect(feel.consumeSfx()).toBeNull();
  });

  test('test_repeated_hit_on_same_victim_overwrites', () => {
    const feel = new ImpactFeel();
    enterKill(feel, 5, 'light');
    feel.onFreezeExit(VICTIM, AT);
    enterKill(feel, 5, 'heavy'); // 同一受击者再挨一刀
    expect(feel.getPhase(VICTIM)).toBe('freeze');
    expect(feel.getImpact(VICTIM)?.weight).toBe('heavy');
  });
});
