import { computeReadiness, PreloadMachine } from '@/gameplay/scene/preload-state';
import { SceneStack } from '@/gameplay/scene/scene-stack';
import { SceneFlow, type SceneLifecycleTarget } from '@/gameplay/scene/scene-flow';

describe('scene — readiness (ADR-006 D29 Formula 4.3)', () => {
  const crit = { criticalTotal: 5, criticalLoaded: 5 };

  test('test_empty_preload_bypass_no_nan', () => {
    expect(computeReadiness({ total: 0, loaded: 0, criticalTotal: 0, criticalLoaded: 0 })).toBe(true);
  });

  test('test_full_load_ready', () => {
    expect(computeReadiness({ total: 1, loaded: 1, criticalTotal: 1, criticalLoaded: 1 })).toBe(true);
  });

  test('test_98_percent_non_critical_tolerance', () => {
    expect(computeReadiness({ total: 50, loaded: 49, ...crit })).toBe(true); // 0.98
    expect(computeReadiness({ total: 50, loaded: 48, ...crit })).toBe(false); // 0.96 < 0.98
  });

  test('test_critical_incomplete_blocks_ready', () => {
    expect(computeReadiness({ total: 10, loaded: 10, criticalTotal: 5, criticalLoaded: 4 })).toBe(false);
  });
});

describe('scene — PreloadMachine (ADR-006 D29)', () => {
  const some = { total: 10, loaded: 10, criticalTotal: 3, criticalLoaded: 3 };

  test('test_empty_start_bypasses_to_ready_no_loader', () => {
    const m = new PreloadMachine();
    expect(m.start({ total: 0, loaded: 0, criticalTotal: 0, criticalLoaded: 0 })).toBe('READY');
    expect(m.enteredLoading).toBe(false); // loader 未调
  });

  test('test_load_complete_to_ready', () => {
    const m = new PreloadMachine();
    m.start(some);
    expect(m.state).toBe('LOADING');
    expect(m.enteredLoading).toBe(true);
    expect(m.complete(some)).toBe('READY');
    expect(m.consume()).toBe('IDLE');
  });

  test('test_critical_error_to_failed_then_fallback', () => {
    const m = new PreloadMachine();
    m.start(some);
    expect(m.criticalError()).toBe('FAILED');
    expect(m.fallback()).toBe('IDLE');
  });

  test('test_interrupt_resume', () => {
    const m = new PreloadMachine();
    m.start(some);
    expect(m.interrupt()).toBe('INTERRUPTED');
    expect(m.resume()).toBe('LOADING');
  });
});

describe('scene — SceneStack (ADR-006 D30 深度 2 + returnTo)', () => {
  test('test_pause_settings_returnTo_stays_depth_2', () => {
    const s = new SceneStack(2);
    s.setBase('gameplay');
    expect(s.depth()).toBe(1);
    s.pushOverlay('pause');
    expect(s.depth()).toBe(2);
    s.replaceOverlay('settings', { returnTo: 'pause' });
    expect(s.depth()).toBe(2); // 换 overlay,base 保留
    expect(s.base).toBe('gameplay');
    s.back(); // returnTo → pause
    expect(s.overlay).toBe('pause');
    expect(s.depth()).toBe(2);
    s.popOverlay();
    expect(s.depth()).toBe(1);
    expect(s.base).toBe('gameplay'); // base 全程不变
  });

  test('test_push_third_overlay_rejected', () => {
    const s = new SceneStack(2);
    s.setBase('gameplay');
    s.pushOverlay('pause');
    expect(() => s.pushOverlay('settings')).toThrow(); // 单槽,拒绝第三
  });
});

describe('scene — SceneFlow (ADR-006 warm-respawn + lifecycle)', () => {
  test('test_warm_respawn_resets_weapon_and_never_calls_loader', () => {
    let respawned = 0;
    const flow = new SceneFlow({ onWarmRespawn: () => (respawned += 1) });
    flow.warmRespawn();
    expect(respawned).toBe(1); // 武器重置 + 复位回调触发
    expect(flow.respawnCalledLoader()).toBe(false); // 缓存保留:loader 绝不调用(T_preload=0)
    expect(flow.getBase()).toBe('gameplay');
  });

  test('test_pause_settings_flow_depth_and_lifecycle', () => {
    const counter = { suspends: 0, resumes: 0 };
    const target: SceneLifecycleTarget = {
      suspend: () => (counter.suspends += 1),
      resume: () => (counter.resumes += 1),
    };
    const flow = new SceneFlow({ onWarmRespawn: () => undefined, lifecycleTargets: [target] });
    flow.pause();
    expect(flow.getStackDepth()).toBe(2);
    expect(flow.getOverlay()).toBe('pause');
    expect(counter.suspends).toBe(1);
    flow.openSettings();
    expect(flow.getStackDepth()).toBe(2); // 深度不升到 3
    expect(flow.getOverlay()).toBe('settings');
    expect(flow.getBase()).toBe('gameplay');
    flow.settingsBack();
    expect(flow.getOverlay()).toBe('pause');
    flow.resumeFromPause();
    expect(flow.getStackDepth()).toBe(1);
    expect(counter.resumes).toBe(1);
  });
});
