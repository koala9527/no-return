import { PlayerController } from '@/gameplay/player/player-controller';
import type { ActionId, PlayerInputSource, WeaponStateProvider } from '@/gameplay/player/types';
import type { Vec2 } from '@/gameplay/collision/types';

/** 可编程输入源桩(实现 PlayerInputSource)。 */
class FakeInput implements PlayerInputSource {
  move: Vec2 = { x: 0, y: 0 };
  private buffered = new Set<ActionId>();
  private downSet = new Set<ActionId>();

  getMoveVector(): Vec2 {
    return this.move;
  }
  getFacing(): Vec2 {
    return this.move;
  }
  isActionJustPressed(): boolean {
    return false;
  }
  isActionDown(action: ActionId): boolean {
    return this.downSet.has(action);
  }
  getActionHoldFrames(): number {
    return 0;
  }
  consumeBufferedAction(action: ActionId): boolean {
    if (this.buffered.has(action)) {
      this.buffered.delete(action);
      return true;
    }
    return false;
  }

  // 测试助手
  buffer(action: ActionId): void {
    this.buffered.add(action);
  }
  hold(action: ActionId): void {
    this.downSet.add(action);
  }
  releaseBtn(action: ActionId): void {
    this.downSet.delete(action);
  }
}

class FakeWeapon implements WeaponStateProvider {
  empty = false;
  block = true;
  attackFrames = { startup: 4, active: 3, recovery: 12 };
  canBlock(): boolean {
    return this.block;
  }
  isEmptyHanded(): boolean {
    return this.empty;
  }
  getAttackFrames(): { startup: number; active: number; recovery: number } {
    return this.attackFrames;
  }
}

function make(opts?: { move?: (from: Vec2, delta: Vec2) => Vec2 }): {
  pc: PlayerController;
  input: FakeInput;
  weapon: FakeWeapon;
} {
  const input = new FakeInput();
  const weapon = new FakeWeapon();
  const pc = new PlayerController({ input, weapon, move: opts?.move });
  return { pc, input, weapon };
}

function step(pc: PlayerController, n: number): void {
  for (let i = 0; i < n; i++) pc.update();
}

function stepUntil(pc: PlayerController, pred: () => boolean, cap = 300): void {
  for (let i = 0; i < cap && !pred(); i++) pc.update();
}

describe('player — 移动与朝向 (Formula 1、2、D12)', () => {
  test('test_move_right_reaches_base_speed', () => {
    const { pc, input } = make();
    input.move = { x: 1, y: 0 };
    step(pc, 3); // accel_frames=3 后稳态
    expect(pc.getSpeed()).toBeCloseTo(200, 1);
    expect(pc.getVelocity().x).toBeCloseTo(200, 1);
    expect(pc.getState()).toBe('Moving');
    expect(pc.getFacing()).toEqual({ x: 1, y: 0 });
  });

  test('test_diagonal_normalized_not_faster', () => {
    const { pc, input } = make();
    input.move = { x: 1, y: 1 }; // 模 √2
    step(pc, 3);
    expect(pc.getSpeed()).toBeCloseTo(200, 1); // 非 283
  });

  test('test_idle_retains_last_facing', () => {
    const { pc, input } = make();
    input.move = { x: 1, y: 0 };
    step(pc, 1);
    input.move = { x: 0, y: 0 };
    step(pc, 1);
    expect(pc.getState()).toBe('Idle');
    expect(pc.getFacing()).toEqual({ x: 1, y: 0 }); // 朝向不重置
  });

  test('test_wall_slide_via_injected_resolver', () => {
    // 注入解算器模拟右墙:吃掉 x 分量,保留 y(沿墙滑动)
    const { pc, input } = make({ move: (_from, d) => ({ x: 0, y: d.y }) });
    input.move = { x: 1, y: 0 };
    step(pc, 5);
    expect(pc.getPosition().x).toBe(0); // 被墙挡,x 不前进
  });
});

describe('player — 动作时序 (三段帧)', () => {
  test('test_attack_startup_active_recovery_sequence', () => {
    const { pc, input } = make();
    input.buffer('Attack');
    step(pc, 1); // 启动动作
    expect(pc.getState()).toBe('Attacking');
    expect(pc.getActionStateView().phase).toBe('startup');
    step(pc, 4); // startup=4 → active
    expect(pc.isInActiveFrames()).toBe(true);
    expect(pc.isHitboxActive()).toBe(true);
    step(pc, 3); // active=3 → recovery
    expect(pc.getActionStateView().phase).toBe('recovery');
    expect(pc.isHitboxActive()).toBe(false);
    stepUntil(pc, () => pc.getState() !== 'Attacking'); // recovery=12 → Idle
    expect(pc.getState()).toBe('Idle');
  });

  test('test_facing_locked_during_action', () => {
    const { pc, input } = make();
    input.move = { x: 1, y: 0 };
    input.buffer('Attack');
    step(pc, 5); // 到 active,朝向已锁 {1,0}
    expect(pc.isInActiveFrames()).toBe(true);
    input.move = { x: -1, y: 0 }; // 试图反向
    step(pc, 1);
    expect(pc.getFacing()).toEqual({ x: 1, y: 0 }); // 锁定不变
  });

  test('normal attack timing comes from the equipped weapon', () => {
    const { pc, input, weapon } = make();
    weapon.attackFrames = { startup: 2, active: 1, recovery: 3 };
    input.buffer('Attack');
    step(pc, 1);
    step(pc, 2);
    expect(pc.getActionStateView().phase).toBe('active');
    step(pc, 1);
    expect(pc.getActionStateView().phase).toBe('recovery');
    step(pc, 3);
    expect(pc.getState()).toBe('Idle');
  });
});

describe('player — 闪避无敌帧 (Formula 4:[3,13) 共 10 帧)', () => {
  test('test_iframe_window_boundaries', () => {
    const { pc, input } = make();
    input.buffer('Dodge');
    stepUntil(pc, () => pc.getFramesSinceDodge() === 2);
    expect(pc.is_invincible()).toBe(false); // 第2帧:脆弱窗
    stepUntil(pc, () => pc.getFramesSinceDodge() === 3);
    expect(pc.is_invincible()).toBe(true); // 第3帧:进无敌
    stepUntil(pc, () => pc.getFramesSinceDodge() === 12);
    expect(pc.is_invincible()).toBe(true); // 第12帧:末位无敌
    stepUntil(pc, () => pc.getFramesSinceDodge() === 13);
    expect(pc.is_invincible()).toBe(false); // 第13帧:出无敌
  });

  test('test_dodge_cancels_active_attack_and_closes_hitbox', () => {
    const { pc, input } = make();
    input.buffer('Attack');
    step(pc, 5); // 到攻击活跃帧
    expect(pc.isHitboxActive()).toBe(true);
    input.buffer('Dodge');
    step(pc, 1); // 闪避取消
    expect(pc.getState()).toBe('Dodging');
    expect(pc.isHitboxActive()).toBe(false); // 即时关闭已生效 hitbox(纯逃生,D14)
  });

  test('test_dodge_cooldown_buffers_second_dodge', () => {
    const { pc, input } = make();
    input.buffer('Dodge');
    step(pc, 1);
    expect(pc.getDodgeCooldown()).toBe(20); // 冷却从启动计
    stepUntil(pc, () => pc.getState() !== 'Dodging'); // 闪避结束,冷却仍 >0
    expect(pc.getDodgeCooldown()).toBeGreaterThan(0);
    input.buffer('Dodge'); // 冷却中再按 → 缓冲不消费
    step(pc, 1);
    expect(pc.getState()).not.toBe('Dodging');
    stepUntil(pc, () => pc.getState() === 'Dodging'); // 冷却到 0 → 缓冲的闪避触发
    expect(pc.getState()).toBe('Dodging');
  });
});

describe('player — 格挡与弹反 (Formula 3、D15)', () => {
  test('test_parry_window_derivation', () => {
    const { pc, input } = make();
    input.hold('Block');
    step(pc, 1); // 进入格挡,frames_since_block_pressed=0
    expect(pc.is_blocking()).toBe(true);
    expect(pc.is_parrying()).toBe(true); // 0<6
    step(pc, 4); // 第4帧
    expect(pc.is_parrying()).toBe(true); // 4<6 弹反
    step(pc, 2); // 第6帧
    expect(pc.is_parrying()).toBe(false); // 6<6 假 → 普通格挡
  });

  test('test_block_move_speed_is_40_percent', () => {
    const { pc, input } = make();
    input.hold('Block');
    input.move = { x: 1, y: 0 };
    step(pc, 3);
    expect(pc.getState()).toBe('Blocking');
    expect(pc.getSpeed()).toBeCloseTo(80, 1); // 200 × 0.4
  });

  test('test_long_spear_cannot_block', () => {
    const { pc, input, weapon } = make();
    weapon.block = false; // 长枪 canBlock=false
    input.hold('Block');
    step(pc, 2);
    expect(pc.is_blocking()).toBe(false); // 无格挡姿态
  });
});

describe('player — 空手 (ADR-004 D20)', () => {
  test('test_empty_hand_disables_attack', () => {
    const { pc, input, weapon } = make();
    weapon.empty = true;
    input.buffer('Attack');
    step(pc, 2);
    expect(pc.getState()).not.toBe('Attacking'); // 空手禁用攻击
  });

  test('test_empty_hand_keeps_dodge', () => {
    const { pc, input, weapon } = make();
    weapon.empty = true;
    input.buffer('Dodge');
    step(pc, 1);
    expect(pc.getState()).toBe('Dodging'); // 闪避保留(保命)
  });
});

describe('player — 冲刺斩位移 (Formula 5:~80px)', () => {
  test('test_dash_displacement_about_80px', () => {
    const { pc, input } = make();
    input.move = { x: 1, y: 0 }; // 朝右
    input.buffer('DashSlash');
    stepUntil(pc, () => pc.getActionStateView().phase === 'recovery');
    expect(pc.getPosition().x).toBeCloseTo(80, 0); // 600×8/60
  });
});

describe('player — 同帧输入优先级', () => {
  test('test_attack_and_dodge_same_frame_prefers_dodge', () => {
    const { pc, input } = make();
    input.buffer('Attack');
    input.buffer('Dodge');
    step(pc, 1);
    expect(pc.getState()).toBe('Dodging'); // 保命优先
  });
});

describe('player — 挂起 / Disabled', () => {
  test('test_suspend_freezes_action_frames', () => {
    const { pc, input } = make();
    input.buffer('Attack');
    step(pc, 5); // 到 active
    const before = pc.getActionStateView().framesInPhase;
    pc.suspend();
    step(pc, 5); // 挂起中不推进
    expect(pc.getActionStateView().framesInPhase).toBe(before);
    expect(pc.isInActiveFrames()).toBe(true);
    pc.resume();
    step(pc, 1);
    expect(pc.getActionStateView().framesInPhase).toBe(before + 1); // 从冻结点继续
  });

  test('test_disabled_clears_input_buffer', () => {
    const { pc, input } = make();
    input.buffer('Attack');
    pc.setDisabled(true);
    expect(pc.getState()).toBe('Disabled');
    pc.setDisabled(false); // 恢复
    step(pc, 1);
    expect(pc.getState()).toBe('Idle'); // 缓冲已清,旧 Attack 不执行
  });

  test('enemy parry forces the configured stagger and closes hitbox', () => {
    const { pc, input } = make();
    input.buffer('Attack');
    step(pc, 5);
    expect(pc.isHitboxActive()).toBe(true);
    pc.onParried();
    expect(pc.getState()).toBe('Stagger');
    expect(pc.isHitboxActive()).toBe(false);
    step(pc, 29);
    expect(pc.getState()).toBe('Stagger');
    step(pc, 1);
    expect(pc.getState()).toBe('Idle');
  });
});

describe('player — 武器断裂强制退出 (ADR-004)', () => {
  test('test_weapon_broken_forces_exit_from_attack', () => {
    const { pc, input } = make();
    input.buffer('Attack');
    step(pc, 5); // active
    expect(pc.isHitboxActive()).toBe(true);
    pc.onWeaponBroken();
    expect(pc.getState()).not.toBe('Attacking');
    expect(pc.isHitboxActive()).toBe(false);
  });
});

describe('player — 原子快照 (ADR-003)', () => {
  test('test_action_state_view_is_consistent', () => {
    const { pc, input } = make();
    input.move = { x: 0, y: 1 };
    input.buffer('Attack');
    step(pc, 5); // active
    const view = pc.getActionStateView();
    expect(view.state).toBe('Attacking');
    expect(view.action).toBe('Attack');
    expect(view.phase).toBe('active');
    expect(view.phaseFrameCount).toBe(3); // Attack active=3
    expect(view.invincible).toBe(false);
    expect(Math.hypot(view.facing.x, view.facing.y)).toBeCloseTo(1, 6);
  });
});
