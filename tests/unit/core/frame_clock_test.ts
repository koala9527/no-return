import { FrameClock, FIXED_DT_MS, MAX_ACCUM_MS } from '@/core/frame-clock';

describe('FrameClock — 场景固定步回归', () => {
  test('each catch-up step sees its own frame and immediate freeze effects', () => {
    const clock = new FrameClock();
    clock.localFrame(2);
    const observed: number[][] = [];
    clock.advance(70, () => {
      observed.push([clock.masterFrame, clock.localFrame(2)]);
      if (clock.masterFrame === 1) {
        clock.pushFreeze({ scope: 'WORLD_VISUAL', entityIds: [2], priority: 50, expiresAtMasterFrame: 4 });
      }
    });
    expect(observed).toEqual([[1, 1], [2, 1], [3, 1], [4, 2]]);
  });

  test('a render with no logic step does not consume input callback', () => {
    const clock = new FrameClock();
    const inputTick = jest.fn();
    clock.advance(4, inputTick);
    expect(inputTick).not.toHaveBeenCalled();
    clock.advance(14, inputTick);
    expect(inputTick).toHaveBeenCalledTimes(1);
  });

  test('nonfinite delta does not poison future timing', () => {
    const clock = new FrameClock();
    expect(clock.advance(Number.NaN)).toBe(0);
    expect(clock.advance(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clock.advance(17)).toBe(1);
    expect(clock.renderAlpha).toBeGreaterThanOrEqual(0);
  });
});

/**
 * ADR-001 D1/D2 —— FrameClock。
 * 固定步推进、逐实体冻结作用域(多敌公平)、到期释放、累积器螺旋钳。
 * 全部经 step()/advance() 测试缝驱动,无墙钟/随机 → 确定性。
 */
describe('FrameClock — 固定步推进 (D1)', () => {
  test('test_step_advances_master_and_registered_entities', () => {
    // Arrange
    const clock = new FrameClock();
    clock.registerEntity(1);
    // Act
    clock.step();
    clock.step();
    clock.step();
    // Assert
    expect(clock.masterFrame).toBe(3);
    expect(clock.localFrame(1)).toBe(3);
  });

  test('test_unfrozen_entity_localframe_equals_masterframe', () => {
    const clock = new FrameClock();
    for (let i = 0; i < 100; i++) clock.step();
    // 惰性注册于当前 master 帧 → 从不冻结者恒等 master。
    expect(clock.localFrame(42)).toBe(100);
    clock.step();
    expect(clock.localFrame(42)).toBe(101);
  });
});

describe('FrameClock — 冻结作用域 (D2)', () => {
  test('test_global_freeze_stops_all_entities_master_keeps_going', () => {
    // Arrange
    const clock = new FrameClock();
    clock.localFrame(1); // 注册 @0
    clock.localFrame(2);
    for (let i = 0; i < 10; i++) clock.step(); // master=10, 两实体=10

    // Act — GLOBAL 无到期(暂停/挂起语义)
    const handle = clock.pushFreeze({ scope: 'GLOBAL', priority: 100 });
    for (let i = 0; i < 5; i++) clock.step();

    // Assert — master 仍前进,实体全冻
    expect(clock.masterFrame).toBe(15);
    expect(clock.isFrozen(1)).toBe(true);
    expect(clock.isFrozen(2)).toBe(true);
    expect(clock.worldVisualFrozen()).toBe(true);
    expect(clock.localFrame(1)).toBe(10);
    expect(clock.localFrame(2)).toBe(10);

    // 清除后恢复推进
    clock.clearFreeze(handle);
    clock.step();
    expect(clock.isFrozen(1)).toBe(false);
    expect(clock.localFrame(1)).toBe(11);
  });

  test('test_hitstop_freezes_victim_husk_not_killer_multi_enemy_fairness', () => {
    // 核心多敌公平(ADR-001 D2):玩家击杀敌 A,husk A 定格,但玩家(击杀者)仍逐帧推进 → 仍能闪避 B。
    const clock = new FrameClock();
    const player = 1;
    const enemyAHusk = 2;
    clock.localFrame(player);
    clock.localFrame(enemyAHusk);
    for (let i = 0; i < 100; i++) clock.step(); // master=100, 皆=100

    // combat 请求斩杀顿帧:仅冻结受击者 husk,到期 = master+hitstop_kill(5)
    clock.pushFreeze({
      scope: 'WORLD_VISUAL',
      entityIds: [enemyAHusk],
      expiresAtMasterFrame: clock.masterFrame + 5,
      priority: 50,
    });
    // 冻结瞬间:husk 被遮盖,击杀者未被遮盖
    expect(clock.isFrozen(enemyAHusk)).toBe(true);
    expect(clock.isFrozen(player)).toBe(false);

    for (let i = 0; i < 5; i++) clock.step(); // 步进到 master=105(释放帧)

    // 击杀者全程推进(=105);husk 在 master<105 冻结(101..104 共 4 步),105 释放 → 101
    expect(clock.masterFrame).toBe(105);
    expect(clock.localFrame(player)).toBe(105);
    expect(clock.localFrame(enemyAHusk)).toBe(101);
    expect(clock.isFrozen(enemyAHusk)).toBe(false); // 已在释放帧解冻
  });

  test('test_freeze_auto_expires_at_expires_frame_boundary', () => {
    // 半开语义:源在 master < expiresAt 活跃,恰在 master === expiresAt 释放。
    const clock = new FrameClock();
    clock.localFrame(1);
    for (let i = 0; i < 10; i++) clock.step(); // master=10
    clock.pushFreeze({ scope: 'WORLD_VISUAL', entityIds: [1], expiresAtMasterFrame: 13, priority: 50 });

    clock.step(); // master=11
    expect(clock.isFrozen(1)).toBe(true);
    clock.step(); // master=12
    expect(clock.isFrozen(1)).toBe(true);
    clock.step(); // master=13 → 13>=13 释放
    expect(clock.isFrozen(1)).toBe(false);
    expect(clock.worldVisualFrozen()).toBe(false);
    expect(clock.localFrame(1)).toBe(11); // 冻结跨度 [10,13) 计 3 master 帧,husk 释放帧 +1
  });

  test('test_world_visual_freeze_leaves_other_entities_live', () => {
    const clock = new FrameClock();
    clock.localFrame(1);
    clock.localFrame(2);
    clock.pushFreeze({ scope: 'WORLD_VISUAL', entityIds: [2], priority: 50 });
    clock.step();
    // 世界视觉冻结但实体 1 未列入 → 仍活
    expect(clock.worldVisualFrozen()).toBe(true);
    expect(clock.isFrozen(1)).toBe(false);
    expect(clock.isFrozen(2)).toBe(true);
    expect(clock.localFrame(1)).toBe(1);
    expect(clock.localFrame(2)).toBe(0);
  });

  test('test_dominant_freeze_deathhold_supersedes_killstill (D3)', () => {
    const clock = new FrameClock();
    clock.localFrame(1);
    clock.pushFreeze({ scope: 'WORLD_VISUAL', entityIds: [1], priority: 50 }); // KillStill
    clock.pushFreeze({ scope: 'WORLD_VISUAL', entityIds: [1], priority: 100 }); // DeathHold
    const top = clock.dominantFreeze(1);
    expect(top?.priority).toBe(100);
    expect(clock.dominantFreeze(999)).toBeNull(); // 无遮盖
  });
});

describe('FrameClock — 累积器 advance (D1)', () => {
  test('test_advance_runs_correct_step_count', () => {
    const clock = new FrameClock();
    expect(clock.advance(17)).toBe(1); // 17 >= 16.6667,余 0.33
    expect(clock.masterFrame).toBe(1);
    expect(clock.advance(35)).toBe(2); // 35 → 2 步
    expect(clock.masterFrame).toBe(3);
  });

  test('test_advance_render_alpha_in_unit_interval', () => {
    const clock = new FrameClock();
    clock.advance(17);
    expect(clock.renderAlpha).toBeGreaterThanOrEqual(0);
    expect(clock.renderAlpha).toBeLessThan(1);
  });

  test('test_advance_carries_accumulator_across_calls', () => {
    const clock = new FrameClock();
    expect(clock.advance(10)).toBe(0); // 10 < 16.6667,未满一步
    expect(clock.masterFrame).toBe(0);
    expect(clock.advance(10)).toBe(1); // 累积 20 → 1 步
    expect(clock.masterFrame).toBe(1);
  });

  test('test_advance_clamps_spiral_of_death', () => {
    const clock = new FrameClock();
    const steps = clock.advance(100000); // 巨帧 → 钳到 MAX_ACCUM_MS(250ms)
    // ADR-001 D1:单 render 帧最多 15 逻辑步(250/16.6667),防累积器发散。
    expect(steps).toBe(15);
    expect(steps).toBeLessThanOrEqual(Math.ceil(MAX_ACCUM_MS / FIXED_DT_MS));
    expect(clock.masterFrame).toBe(steps);
  });

  test('test_advance_negative_delta_clamped_to_zero', () => {
    const clock = new FrameClock();
    expect(clock.advance(-100)).toBe(0); // 时钟回拨钳为 0
    expect(clock.masterFrame).toBe(0);
  });
});
