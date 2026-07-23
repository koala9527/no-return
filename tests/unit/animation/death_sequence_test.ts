import { DeathSequence, DEATH_TIMELINE } from '@/gameplay/animation/death-sequence';

function step(seq: DeathSequence, n: number): void {
  for (let i = 0; i < n; i++) seq.step();
}

describe('animation — 死亡四步序列 (ADR-001 D3 / D28)', () => {
  test('test_step_timeline', () => {
    const seq = new DeathSequence();
    seq.start(true);
    expect(seq.getStep()).toBe('freeze'); // f0 入体定格
    step(seq, DEATH_TIMELINE.freezeFrames); // → f5
    expect(seq.getStep()).toBe('inkToWhite'); // 化墨归白
    step(seq, DEATH_TIMELINE.inkToWhiteFrames); // → f23
    expect(seq.getStep()).toBe('desaturate'); // 去饱和
  });

  test('test_white_fade_ramp', () => {
    const seq = new DeathSequence();
    seq.start(true);
    expect(seq.getWhiteFade()).toBe(0); // 定格期未化
    step(seq, DEATH_TIMELINE.freezeFrames + 9); // 化墨中点
    expect(seq.getWhiteFade()).toBeCloseTo(0.5, 6);
    step(seq, 9); // 化墨结束
    expect(seq.getWhiteFade()).toBe(1);
  });

  test('test_desaturation_ramp', () => {
    const seq = new DeathSequence();
    seq.start(true);
    step(seq, DEATH_TIMELINE.freezeFrames + DEATH_TIMELINE.inkToWhiteFrames); // 去饱和起点
    expect(seq.getDesaturation()).toBe(1);
    step(seq, 9);
    expect(seq.getDesaturation()).toBeCloseTo(0.5, 6); // 回色中
  });

  test('test_complete_fires_once', () => {
    const seq = new DeathSequence();
    let done = 0;
    seq.setOnComplete(() => (done += 1));
    seq.start(true);
    const total = DEATH_TIMELINE.freezeFrames + DEATH_TIMELINE.inkToWhiteFrames + DEATH_TIMELINE.desaturateFrames;
    step(seq, total);
    expect(seq.getStep()).toBe('complete');
    expect(seq.isComplete()).toBe(true);
    expect(done).toBe(1);
    step(seq, 5); // 完成后不再推进/重复触发
    expect(done).toBe(1);
  });

  test('test_shake_on_exit_enemy_yes_player_no_D28', () => {
    const enemy = new DeathSequence();
    enemy.start(false);
    expect(enemy.shakesOnExit()).toBe(true); // 施加的暴力 → 震动
    const player = new DeathSequence();
    player.start(true);
    expect(player.shakesOnExit()).toBe(false); // 承受的暴力 → 凝止
  });

  test('test_reset', () => {
    const seq = new DeathSequence();
    seq.start(true);
    step(seq, 10);
    seq.reset();
    expect(seq.isActive()).toBe(false);
    expect(seq.getStep()).toBe('complete');
  });
});
