/**
 * 玩家控制系统旋钮 —— data-driven(禁硬编码于逻辑,见 gameplay-code 规则)。
 *
 * 权威源:`design/gdd/player-control.md`(Tuning Knobs / Formulas)+ `design/registry/entities.yaml`
 * + ADR-001(帧@60fps 规范单位)/ADR-003(闪避/弹反)/ADR-004(格挡反击/弹反落空)。
 * 帧数均为整数(60Hz 逻辑帧);速度为 px/s(仅在移动积分时 ÷60 转 px/帧)。
 *
 * ⚑ 标「玩测标定」者为占位默认值,须垂直切片整体玩测(GDD Open Questions)。
 */
export const PLAYER_CONFIG = {
  /** 基础移动速度(px/s)。GDD Tuning base_move_speed。 */
  baseMoveSpeed: 200,
  /** 加/减速缓动帧(2–3)。GDD Formula 1 accel_frames。 */
  accelFrames: 3,
  /** base_move_speed ≤0 时的钳制下界(px/s)。GDD Edge / 机械修复#71。 */
  minMoveSpeedClamp: 50,

  /** 状态移速修正系数。GDD Formula 1:Idle/Moving=1.0、Blocking=0.4、动作中=0.0。 */
  stateModifier: {
    idle: 1.0,
    moving: 1.0,
    blocking: 0.4,
    acting: 0.0,
  },

  /**
   * 各动作三段帧(startup/active/recovery)。data-driven。
   * attack_startup=4 / attack_recovery=12(GDD Tuning);heavy_startup=14(GDD Tuning);
   * dash active=dash_active_frames=8(Formula 5)。⚑ active/未列项为玩测占位。
   */
  actions: {
    Attack: { startup: 4, active: 3, recovery: 12 }, // ⚑ active 玩测占位
    HeavySlash: { startup: 14, active: 4, recovery: 24 }, // ⚑ active/recovery 玩测占位
    DashSlash: { startup: 3, active: 8, recovery: 10 }, // active=dash_active_frames(F5);⚑ startup/recovery 占位
    Pickup: { startup: 2, active: 1, recovery: 6 }, // ⚑ 玩测占位(拾取交武器系统)
  },

  /** 闪避(ADR-003 D14 / GDD Formula 4、6)。 */
  dodge: {
    /** 无敌前启动延迟(前 3 帧非无敌脆弱窗)。dodge_startup。 */
    startup: 3,
    /** 无敌持续帧。iframe_duration → 无敌窗半开 [startup, startup+duration)=[3,13) 共 10 帧。 */
    iframeDuration: 10,
    /** 位移活跃帧。dodge_active_frames(F6,玩测标定)。 */
    activeFrames: 6,
    /** 收招硬直帧。dodge_recovery(F6,玩测标定)。 */
    recovery: 8,
    /** 冷却帧(稀缺张力)。dodge_cooldown。 */
    cooldown: 20,
    /** 位移速度(px/s)。dodge_speed(F6,玩测标定)。 */
    speed: 500,
  },

  /** 冲刺斩位移(GDD Formula 5)。 */
  dash: {
    /** 位移速度(px/s)。dash_speed。 */
    speed: 600,
    /** 位移帧数(= actions.DashSlash.active)。dash_active_frames。 */
    activeFrames: 8,
  },

  /** 格挡 / 弹反(GDD Formula 3、ADR-003 D15、ADR-004 D21)。 */
  block: {
    /** 弹反窗口帧(注册表权威 6;本系统以帧拥有)。parry_window。 */
    parryWindow: 6,
    /** 弹反误时(退化格挡)额外硬直帧。parry_fail_recovery_frames(registry 18)。 */
    parryFailRecovery: 18,
    /** 成功 BLOCK 后可直接反击(Blocking→Attacking)窗口帧。block_counter_window(registry 10)。 */
    counterWindow: 10,
    /** 格挡中移速修正(= stateModifier.blocking)。 */
    moveModifier: 0.4,
    /** 格挡正面覆盖弧(度)。block_frontal_angle(registry 60)。 */
    frontalAngle: 60,
  },

  /** 被精英弹反时玩家承受的硬直帧。parry_counter_stun(registry 30,ADR-004 D22)。 */
  parryCounterStun: 30,

  /** 初始朝向(俯视角,零输入默认;GDD:静止保持最后非零朝向)。 */
  defaultFacing: { x: 0, y: 1 },
} as const;

/** 无心诀时保持既有玩家行为；所有修正字段都显式给出中性值。 */
export const COMBAT_MODIFIER_DEFAULTS = {
  moveMultiplier: 1, dodgeSpeedMultiplier: 1, dodgeCooldownReduction: 0,
  dodgeIframeBonus: 0, dashMultiplier: 1, reachBonus: 0, arcBonus: 0,
  attackRecoveryReduction: 0, heavyStartupReduction: 0, heavyRecoveryReduction: 0,
  parryWindowBonus: 0, blockMoveBonus: 0, wearMultiplier: 1,
} satisfies import('@/gameplay/player/types').CombatModifiers;
