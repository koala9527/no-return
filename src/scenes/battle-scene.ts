import Phaser from 'phaser';
import type { AABB, Vec2 } from '@/gameplay/collision/types';
import { GAME_CONFIG } from '@/config/game-config';
import { FrameClock } from '@/core/frame-clock';
import { EventBus } from '@/core/event-bus';
import { InputBuffer } from '@/gameplay/input/input-buffer';
import { TouchControls } from '@/gameplay/input/touch-controls';
import { PlayerController } from '@/gameplay/player/player-controller';
import { WeaponManager } from '@/gameplay/weapon/weapon-manager';
import { WEAPON_REGISTRY, STARTING_WEAPON_ID, PICKUP_RADIUS } from '@/config/weapon-config';
import { CombatSystem } from '@/gameplay/combat/combat-system';
import type { CombatantView, CombatEvents } from '@/gameplay/combat/types';
import { EnemyAI } from '@/gameplay/ai/enemy-ai';
import { BASIC_ENEMY_CONFIG } from '@/config/enemy-config';
import { makeMoveResolver } from '@/gameplay/collision/move-resolver';
import { checkLineOfSight } from '@/gameplay/collision/line-of-sight';
import { CameraController } from '@/gameplay/camera/camera-controller';
import { SceneFlow } from '@/gameplay/scene/scene-flow';
import { DurabilityHud } from '@/gameplay/hud/durability-hud';
import { HUD_CONFIG } from '@/config/hud-config';
import { WeaponPickupField } from '@/gameplay/weapon/weapon-pickup-field';
import { PickupTargetTracker } from '@/gameplay/collision/pickup-target';
import { InputDeviceManager } from '@/gameplay/input/input-device';
import { DeathSequence } from '@/gameplay/animation/death-sequence';
import { commonAssets } from '@/data/common';
import mapHuanlanShrineInkData from '@/data/map_huanlan_shrine_ink.json';
import shrineCollision from '../../data/huanlan-shrine-collision.json';

/** 武器 ID 列表(capybara prop_* 素材键)。 */
const WEAPON_IDS = ['long_saber', 'short_knife', 'dual_blades', 'spear', 'heavy_saber'] as const;

const PLAYER_RADIUS = 22;
const ENEMY_RADIUS = 20;
const PLAYER_ID = 1;
const ENEMY_ID = 2;
/** 大世界横卷轴:神社区(0-2000) + 庭院区(2000-4000) + 内殿区(4000-6000)。 */
const WORLD: AABB = { x: 0, y: 0, width: 6000, height: 1400 };
/** 玩家从左侧神社入口出发。 */
const PLAYER_START: Vec2 = { x: 400, y: 700 };
/** 敌人重生点 — 横向均匀分布，覆盖三个区域。 */
const SPAWN_POINTS: Vec2[] = [
  { x: 700,  y: 460 },
  { x: 960,  y: 780 },
  { x: 1440, y: 560 },
  { x: 2200, y: 700 },
  { x: 3000, y: 500 },
  { x: 3800, y: 800 },
  { x: 4600, y: 620 },
  { x: 5400, y: 740 },
];

/**
 * BattleScene —— 手机横屏触控 + 全 Core/Foundation 系统集成战斗切片(含相机)。
 *
 * 链路:pointer → TouchControls → 帧钟固定步 → PlayerController(武器/碰撞解算)↔ CombatSystem
 * (一击必杀 + hit-stop + 耐久)↔ EnemyAI(感知/追击/telegraph)↔ CameraController(逻辑时钟
 * look-ahead 跟随 + 死区 + 斩杀震动 + 玩家死亡凝止无震)。世界相机跟随玩家滚动;UI 相机独立承载
 * 触控/HUD(不随世界、不震动 —— ADR-005「HUD 层不震动」)。
 */
export class BattleScene extends Phaser.Scene {
  private clock!: FrameClock;
  private bus!: EventBus<CombatEvents>;
  private controls!: TouchControls;
  private player!: PlayerController;
  private weapon!: WeaponManager;
  private combat!: CombatSystem;
  private enemy!: EnemyAI;
  private camera!: CameraController;
  private sceneFlow!: SceneFlow;
  private durabilityHud!: DurabilityHud;
  private hudElapsedSec = 0;
  private pickupField!: WeaponPickupField;
  private pickupTracker!: PickupTargetTracker;
  private pickupTargetId: number | null = null;
  private pickupPrompt!: Phaser.GameObjects.Text;
  private inputDevice!: InputDeviceManager;
  private deathSeq!: DeathSequence;
  private obstacles: AABB[] = [];

  private playerView!: CombatantView;
  private playerAlive = true;
  private spawnIndex = 0;
  private enemyRespawnTimer = 0;
  private durabilityText = '';
  private combatModeActive = false;
  private appliedLerp = 0.1;
  /** 角色精灵基础缩放 — create() 中依据纹理真实高度动态计算，目标显示高120px。 */
  private characterBaseScale = 0.15;
  /** 武器拾取精灵基础缩放 — 目标显示高52px（约角色高1/2.3，符合视觉层次）。 */
  private weaponBaseScale = 0.1;
  /** 走路上下抖动相位(弧度)，每逻辑帧推进。 */
  private moveBobPhase = 0;

  // 渲染
  private gfx!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Sprite;
  private enemyMarker!: Phaser.GameObjects.Sprite;
  private floor!: Phaser.GameObjects.Image;
  private environmentProps: Phaser.GameObjects.Image[] = [];
  private readonly pickupSprites = new Map<number, Phaser.GameObjects.Sprite>();
  private followProxy!: Phaser.GameObjects.Rectangle;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private hud!: Phaser.GameObjects.Text;
  private hudGfx!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'BattleScene' });
  }

  preload(): void {
    // 资源已由 PreloadScene 预加载至 Phaser 纹理缓存，此处无需重复加载。
    // Phaser 遇到已缓存 key 会直接跳过，保留此空方法备注供将来离线包分支使用。
  }

  create(): void {
    const { width, height } = GAME_CONFIG;
    this.clock = new FrameClock();
    this.bus = new EventBus<CombatEvents>();
    // 过滤原始边界墙，替换为适配6000px大世界的边界；神社内部障碍物保留原位
    const innerObstacles = shrineCollision.solids
      .filter((s) => !['north-cliff', 'south-cliff', 'west-cliff', 'east-cliff'].includes(s.id))
      .map(({ x, y, width, height }) => ({ x, y, width, height }));
    this.obstacles = [
      { x: 0,    y: 0,    width: 6000, height: 56   }, // 北边界
      { x: 0,    y: 1344, width: 6000, height: 56   }, // 南边界
      { x: 0,    y: 0,    width: 56,   height: 1400 }, // 西边界
      { x: 5944, y: 0,    width: 56,   height: 1400 }, // 东边界
      ...innerObstacles,
    ];

    // 输入 + 玩家
    const buffer = new InputBuffer();
    this.controls = new TouchControls(this, this.clock, buffer);
    this.player = new PlayerController({
      input: this.controls,
      weapon: { canBlock: () => this.weapon.canBlock(), isEmptyHanded: () => this.weapon.isEmptyHanded() },
      move: makeMoveResolver({ x: PLAYER_RADIUS, y: PLAYER_RADIUS }, this.obstacles),
      initialPosition: { ...PLAYER_START },
    });

    // 武器 + HUD 耐久呈现(消费 severity 契约)
    this.durabilityHud = new DurabilityHud();
    this.weapon = new WeaponManager({
      registry: WEAPON_REGISTRY,
      emit: (name, payload) => {
        if (name === 'DURABILITY_CHANGED') {
          this.durabilityHud.onDurabilityChanged(payload as { current: number; max: number; percent: number; severity: 'healthy' | 'worn' | 'critical' });
        } else if (name === 'WEAPON_PICKED_UP') {
          this.durabilityHud.onWeaponPickedUp(payload as { current: number; max: number; severity: 'healthy' | 'worn' | 'critical' });
        } else if (name === 'WEAPON_BROKEN') {
          this.durabilityHud.onWeaponBroken();
        }
        if (name === 'DURABILITY_CHANGED' || name === 'WEAPON_PICKED_UP') {
          const p = payload as { current: number; max: number; severity: string };
          this.durabilityText = `${p.current}/${p.max} ${p.severity}`;
        }
      },
      positionProvider: () => this.player.getPosition(),
    });
    this.weapon.equipStartingWeapon(STARTING_WEAPON_ID);

    this.playerView = {
      id: PLAYER_ID,
      getPosition: () => this.player.getPosition(),
      getFacing: () => this.player.getFacing(),
      is_invincible: () => this.player.is_invincible(),
      is_parrying: () => this.player.is_parrying(),
      is_blocking: () => this.player.is_blocking(),
      isAlive: () => this.playerAlive,
      isEnemy: () => false,
    };

    this.enemy = this.spawnEnemy();

    this.combat = new CombatSystem({
      clock: this.clock,
      events: this.bus,
      getCombatant: (id) => (id === PLAYER_ID ? this.playerView : id === this.enemy.id ? this.enemy : undefined),
      getWeapon: (id) => (id === PLAYER_ID && !this.weapon.isEmptyHanded() ? this.weapon : undefined),
      getLivingEnemyCount: () => (this.enemy.isAlive() ? 1 : 0),
    });

    // 拾取(collision `PickupTargetTracker` 唯一裁定「拾哪把」;夺刀或死 pillar)
    this.pickupField = new WeaponPickupField();
    this.pickupTracker = new PickupTargetTracker();
    // 环境武器 — 横向分布于三个区域，保证玩家在任意位置附近有武器可拾
    this.pickupField.spawn('short_knife',  { x: 700,  y: 700 }, WEAPON_REGISTRY.short_knife.durabilityMax);
    this.pickupField.spawn('spear',        { x: 1800, y: 640 }, WEAPON_REGISTRY.spear.durabilityMax);
    this.pickupField.spawn('dual_blades',  { x: 3200, y: 750 }, WEAPON_REGISTRY.dual_blades.durabilityMax);
    this.pickupField.spawn('heavy_saber',  { x: 4800, y: 680 }, WEAPON_REGISTRY.heavy_saber.durabilityMax);

    // 设备字形契约(ADR-006 D31,HUD 拾取提示解析)+ 死亡四步序列(ADR-001 D3)
    this.inputDevice = new InputDeviceManager();
    this.deathSeq = new DeathSequence();

    // 相机(ADR-005):跟随 proxy + 死区 + 世界边界
    this.camera = new CameraController(WORLD, { ...PLAYER_START });

    // 场景流(ADR-006):death→retry 保暖重生(缓存保留、武器重置 D19);玩家生命周期目标
    this.sceneFlow = new SceneFlow({
      onWarmRespawn: () => this.respawnPlayer(),
      lifecycleTargets: [{ suspend: () => this.player.suspend(), resume: () => this.player.resume() }],
    });
    this.camera.setOnDeathHoldComplete(() => this.sceneFlow.warmRespawn());

    // 世界图元:神社区(0-2000) 用水墨底图，庭院/内殿区(2000-6000) 暗色占位（待美术补图）
    this.floor = this.add.image(WORLD.x, WORLD.y, 'map_huanlan_shrine_ink')
      .setOrigin(0)
      .setDisplaySize(2000, WORLD.height)
      .setDepth(0);
    // 扩展区暗色底（占位）
    this.add.rectangle(2000, 0, 4000, WORLD.height, 0x0e0c09).setOrigin(0).setDepth(0);
    // 区域分隔线（朱砂墨线，提示玩家越过边界）
    this.add.graphics().lineStyle(2, 0xa6231a, 0.25).lineBetween(2000, 0, 2000, WORLD.height).setDepth(1);
    this.add.graphics().lineStyle(2, 0xa6231a, 0.15).lineBetween(4000, 0, 4000, WORLD.height).setDepth(1);
    this.environmentProps = [];
    this.gfx = this.add.graphics().setDepth(3);

    // 动态缩放:读纹理真实高度，目标显示高120px（视口720px的~16.7%）
    // 避免依赖硬编码 scale，CDN原图尺寸变化时自动适配
    const playerSrc = this.textures.get('char_wugui_armed').getSourceImage() as HTMLImageElement;
    const enemySrc  = this.textures.get('char_grunt_armed').getSourceImage() as HTMLImageElement;
    const targetDisplayH = 120;
    this.characterBaseScale = targetDisplayH / (playerSrc.naturalHeight || playerSrc.height || 512);
    const enemyScale       = targetDisplayH / (enemySrc.naturalHeight  || enemySrc.height  || 512);

    // 武器拾取精灵缩放:取任意一把武器纹理采样高度，目标显示52px
    const firstWpnKey = `wpn_long_saber`;
    if (this.textures.exists(firstWpnKey)) {
      const wpnSrc = this.textures.get(firstWpnKey).getSourceImage() as HTMLImageElement;
      const wpnH = wpnSrc.naturalHeight || wpnSrc.height || 512;
      this.weaponBaseScale = 52 / wpnH;
    }

    this.marker = this.add.sprite(PLAYER_START.x, PLAYER_START.y, 'char_wugui_armed')
      .setScale(this.characterBaseScale)
      .setDepth(6);
    this.enemyMarker = this.add.sprite(0, 0, 'char_grunt_armed')
      .setScale(enemyScale)
      .setDepth(6);
    this.followProxy = this.add.rectangle(PLAYER_START.x, PLAYER_START.y, 2, 2, 0x000000, 0);
    // 拾取提示(世界空间,浮于目标武器上方;HUD GDD §7)
    this.pickupPrompt = this.add
      .text(0, 0, '', { fontFamily: 'serif', fontSize: '18px', color: '#E7DFCC' })
      .setOrigin(0.5, 1)
      .setDepth(7)
      .setVisible(false);

    // 世界相机:跟随 proxy、死区、边界
    const main = this.cameras.main;
    main.setBounds(WORLD.x, WORLD.y, WORLD.width, WORLD.height);
    main.setDeadzone(480, 270);
    main.startFollow(this.followProxy, true, this.appliedLerp, this.appliedLerp);

    this.hud = this.add.text(16, 16, '', { fontFamily: 'monospace', fontSize: '14px', color: '#9E6B3C' });
    this.hudGfx = this.add.graphics().setDepth(1001);

    // UI 相机:独立承载触控 + HUD,不随世界、不震动
    this.uiCamera = this.cameras.add(0, 0, width, height);
    const uiObjects: Phaser.GameObjects.GameObject[] = [...this.controls.getDisplayObjects(), this.hud, this.hudGfx];
    const worldObjects: Phaser.GameObjects.GameObject[] = [this.floor, this.gfx, ...this.environmentProps, this.marker, this.enemyMarker, this.followProxy, this.pickupPrompt];
    main.ignore(uiObjects);
    this.uiCamera.ignore(worldObjects);

    this.bus.on('ENEMY_KILLED', () => {
      const wid = BASIC_ENEMY_CONFIG.weaponId;
      this.pickupField.spawn(wid, this.enemy.getPosition(), WEAPON_REGISTRY[wid].durabilityMax); // 敌死掉刀(可抢)
      this.enemy.onKilled();
      this.camera.shake('strong', 7); // 施加的暴力 → 震动(D28)
      this.enemyRespawnTimer = 45;
    });
    this.bus.on('PLAYER_DIED', () => {
      this.playerAlive = false;
      this.camera.playDeathBeat(); // 承受的暴力 → 凝止无震(D28)
      this.deathSeq.start(true); // 死亡四步:玩家死凝止(shakesOnExit=false)
    });
    // 弹反/格挡/挥空闭环:combat 命中裁定 → 驱动玩家/敌人状态(ADR-002/003)
    this.bus.on('PARRY_SUCCESS', (p) => {
      if (p.defenderId === PLAYER_ID) this.player.onParrySuccess(); // 玩家进 Parrying
      if (p.attackerId === this.enemy.id) this.enemy.onParried(); // 敌人吃 parry_counter_stun 硬直
    });
    this.bus.on('BLOCK_SUCCESS', (p) => {
      if (p.defenderId === PLAYER_ID) this.player.onBlockSuccess(); // 开格挡反击窗
    });
    this.bus.on('ATTACK_WHIFFED', (p) => {
      if (p.attackerId === PLAYER_ID) this.player.onAttackWhiffed();
    });
  }

  private spawnEnemy(): EnemyAI {
    const pos = SPAWN_POINTS[this.spawnIndex % SPAWN_POINTS.length];
    this.spawnIndex += 1;
    return new EnemyAI({
      entityId: ENEMY_ID,
      clock: this.clock,
      config: BASIC_ENEMY_CONFIG,
      los: (from, to) => checkLineOfSight(from, to, this.obstacles),
      initialPosition: { ...pos },
      initialFacing: { x: PLAYER_START.x - pos.x, y: PLAYER_START.y - pos.y },
    });
  }

  private respawnPlayer(): void {
    this.weapon.equipStartingWeapon(STARTING_WEAPON_ID); // warm-respawn 武器状态重置(ADR-004 D19)
    this.player.setPosition({ ...PLAYER_START });
    this.playerAlive = true;
    this.deathSeq.reset();
    this.camera.reset();
    this.followProxy.setPosition(PLAYER_START.x, PLAYER_START.y);
    this.cameras.main.centerOn(PLAYER_START.x, PLAYER_START.y); // 硬切回战场
  }

  update(_time: number, delta: number): void {
    const steps = this.clock.advance(delta);
    for (let i = 0; i < steps; i++) {
      this.stepLogic();
    }
    // 相机跟随 lerp 随战斗模式切换
    const lerp = this.camera.getFollowLerp();
    if (lerp !== this.appliedLerp) {
      this.cameras.main.setLerp(lerp, lerp);
      this.appliedLerp = lerp;
    }
    // 下发震动(世界相机)
    const shake = this.camera.consumeShake();
    if (shake) {
      this.cameras.main.shake(shake.durationMs, shake.intensity);
    }
    this.render();
    this.hudElapsedSec += delta / 1000; // 累计场景秒(F2 脉冲时间源,ADR-001 渲染边界)
    this.renderDurabilityHud();
    this.controls.draw();
    this.controls.endFrame();
  }

  /** 左下水墨耐久笔触(F1 笔长 + severity 墨形/色 + F2 危急脉冲;UI 相机,不震动)。 */
  private renderDurabilityHud(): void {
    const g = this.hudGfx;
    g.clear();
    const model = this.durabilityHud;
    const ax = 56;
    const ay = GAME_CONFIG.height - 56;

    if (model.getInkForm() === 'empty') {
      g.lineStyle(3, 0x6e655a, 0.5).strokeCircle(ax + 22, ay - 22, 22); // 空笔环(空手)
      return;
    }

    const severity = model.getSeverity();
    const color = severity === 'critical' ? 0xa6231a : severity === 'worn' ? 0x9e6b3c : 0x6e655a;
    const alpha = model.computeAlpha(this.hudElapsedSec);
    const len = model.getFillFraction() * HUD_CONFIG.strokeMaxLengthPx;
    const dx = 0.94;
    const dy = -0.34; // 约 20° 起笔
    const ex = ax + dx * len;
    const ey = ay + dy * len;
    const thick = 16;
    const ink = model.getInkForm();

    if (ink === 'cracked') {
      const mid = 0.55;
      const gap = 0.09;
      g.lineStyle(thick, color, alpha);
      g.lineBetween(ax, ay, ax + dx * len * (mid - gap / 2), ay + dy * len * (mid - gap / 2));
      g.lineBetween(ax + dx * len * (mid + gap / 2), ay + dy * len * (mid + gap / 2), ex, ey);
    } else if (ink === 'drybrush') {
      const segs = 6;
      for (let i = 0; i < segs; i += 2) {
        const t0 = i / segs;
        const t1 = (i + 0.7) / segs;
        g.lineStyle(thick, color, alpha * (1 - t0 * 0.35)); // 渐干飞白
        g.lineBetween(ax + dx * len * t0, ay + dy * len * t0, ax + dx * len * t1, ay + dy * len * t1);
      }
    } else {
      g.lineStyle(thick, color, alpha).lineBetween(ax, ay, ex, ey); // 实笔
    }
  }

  private stepLogic(): void {
    this.player.update();
    this.enemy.update(this.playerView);
    if (!this.playerAlive) {
      this.deathSeq.step(); // 死亡四步序列推进
    }

    // 命中检测
    const pPos = this.player.getPosition();
    const ePos = this.enemy.getPosition();
    const dist = Math.hypot(ePos.x - pPos.x, ePos.y - pPos.y);
    const playerReach = this.weapon.isEmptyHanded() ? 0 : this.weapon.getCurrentWeapon().reach;
    if (this.playerAlive && this.player.isInActiveFrames() && this.enemy.isAlive() && dist <= playerReach + ENEMY_RADIUS) {
      this.combat.enqueueHit(PLAYER_ID, ENEMY_ID);
    }
    if (this.enemy.isInActiveFrames() && this.playerAlive && dist <= BASIC_ENEMY_CONFIG.weaponAttackRange + PLAYER_RADIUS) {
      this.combat.enqueueHit(ENEMY_ID, PLAYER_ID);
    }
    this.combat.resolveFrame();

    // 战斗模式(仅转换时切换,避免每帧重置滞后冷却)
    const inCombat = this.enemy.isAlive() && ['Alert', 'Approach', 'Attack'].includes(this.enemy.getState());
    if (inCombat !== this.combatModeActive) {
      this.camera.setCombatMode(inCombat);
      this.combatModeActive = inCombat;
    }

    // 相机逻辑步(look-ahead 跟随;死亡凝止时冻结)
    this.camera.stepLogic(this.player.getPosition(), this.player.getVelocity());
    if (!this.camera.isDeathHold()) {
      const fp = this.camera.getFollowPoint();
      this.followProxy.setPosition(fp.x, fp.y);
    }

    // 拾取:半径内候选 → PickupTargetTracker 选最近(所见即所拾)→ 空手自动抢刀(夺刀或死)
    const pPosPickup = this.player.getPosition();
    const change = this.pickupTracker.update(pPosPickup, this.pickupField.overlapping(pPosPickup, PICKUP_RADIUS));
    if (change) {
      this.pickupTargetId = change.target?.id ?? null;
    }
    if (this.weapon.isEmptyHanded() && this.pickupTracker.currentTarget !== null) {
      const grab = this.pickupField.get(this.pickupTracker.currentTarget.id);
      if (grab !== undefined) {
        this.weapon.pickUpWeapon(grab.weaponId, grab.durability); // 重新武装 → WEAPON_PICKED_UP → HUD
        this.pickupField.remove(grab.id);
        this.pickupTracker.update(this.player.getPosition(), this.pickupField.overlapping(this.player.getPosition(), PICKUP_RADIUS));
        this.pickupTargetId = null;
      }
    }

    if (this.enemyRespawnTimer > 0 && --this.enemyRespawnTimer === 0) {
      this.enemy = this.spawnEnemy();
    }
  }

  private render(): void {
    const g = this.gfx;
    g.clear();

    // 碰撞层仅保留轻量调试轮廓，视觉主体来自分层地图底图。
    for (const o of this.obstacles) {
      g.fillStyle(0x1a1208, 0.06).fillRect(o.x, o.y, o.width, o.height);
      g.lineStyle(2, 0x4a3820, 0.22).strokeRect(o.x, o.y, o.width, o.height);
    }

    for (const prop of this.environmentProps) {
      const layer = prop.getData('mapLayer') as string;
      prop.setDepth((prop.y / WORLD.height) * 10 + (layer === 'foreground' ? 12 : 3));
    }

    // 玩家
    const pPos = this.player.getPosition();
    const px = Phaser.Math.Clamp(pPos.x, PLAYER_RADIUS, WORLD.width - PLAYER_RADIUS);
    const py = Phaser.Math.Clamp(pPos.y, PLAYER_RADIUS, WORLD.height - PLAYER_RADIUS);
    if (px !== pPos.x || py !== pPos.y) this.player.setPosition({ x: px, y: py });
    const pView = this.player.getActionStateView();
    const pf = this.player.getFacing();
    const bs = this.characterBaseScale;

    // 走路抖动(上下5px,移动时推进相位)
    const vel = this.player.getVelocity();
    const isMoving = Math.abs(vel.x) > 5 || Math.abs(vel.y) > 5;
    if (isMoving && this.playerAlive) this.moveBobPhase += 0.22;
    const bobY = (isMoving && this.playerAlive) ? Math.sin(this.moveBobPhase) * 5 : 0;

    // 攻击动作:用相位插值驱动身体前冲 + 拉伸
    // startup → 向后预备, active → 向前冲刺出刀, recovery → 弹回
    const isAttacking = pView.state === 'Attack' || pView.state === 'HeavySlash';
    let lungeX = 0, lungeY = 0;
    let sclX = bs, sclY = bs;

    if (isAttacking && pView.phase !== null && pView.phaseFrameCount > 0) {
      const t = pView.framesInPhase / pView.phaseFrameCount;
      if (pView.phase === 'startup') {
        // 预备:后仰蓄力 — 逆朝向偏移 + 水平压缩
        const ease = t * t;
        lungeX = -pf.x * 20 * ease;
        lungeY = -pf.y * 20 * ease;
        sclX = bs * (1 - 0.15 * ease);
        sclY = bs * (1 + 0.18 * ease);
      } else if (pView.phase === 'active') {
        // 出刀:向前猛冲 + 水平拉伸，随时间归零
        const ease = 1 - t;
        lungeX = pf.x * 38 * ease;
        lungeY = pf.y * 38 * ease;
        sclX = bs * (1 + 0.20 * ease);
        sclY = bs * (1 - 0.10 * ease);

        // 刀弧:扇形扫过（Physics.arc 画路径）
        const reach = !this.weapon.isEmptyHanded() ? this.weapon.getCurrentWeapon().reach : 50;
        const baseAngle = Math.atan2(pf.y, pf.x);
        const halfSpread = Phaser.Math.DegToRad(50);
        const sweepStart = baseAngle - halfSpread;
        const sweepEnd   = baseAngle - halfSpread + halfSpread * 2 * t;
        // 刀弧主体
        g.beginPath();
        g.arc(px + lungeX, py + lungeY, reach * 0.8, sweepStart, sweepEnd, false);
        g.lineStyle(12, 0xe7dfcc, 0.75 - 0.5 * t);
        g.strokePath();
        // 刀尖亮点
        g.fillStyle(0xffffff, 0.65 - 0.5 * t);
        g.fillCircle(
          px + lungeX + Math.cos(sweepEnd) * reach,
          py + lungeY + Math.sin(sweepEnd) * reach,
          7,
        );
        // 第二圈刀弧(外圈,稍细,增加层次)
        g.beginPath();
        g.arc(px + lungeX, py + lungeY, reach, sweepStart, sweepEnd, false);
        g.lineStyle(5, 0xfff0d8, 0.35 - 0.25 * t);
        g.strokePath();
      } else if (pView.phase === 'recovery') {
        // 弹回:快速归位
        const ease = 1 - t;
        lungeX = pf.x * 12 * ease;
        lungeY = pf.y * 12 * ease;
        sclX = bs * (1 + 0.05 * ease);
        sclY = bs * (1 - 0.04 * ease);
      }
    }

    // 手持武器精灵:随角色位置 + 朝向偏移，攻击时扫弧
    if (this.playerAlive && !this.weapon.isEmptyHanded()) {
      const wid = this.weapon.getCurrentWeapon().id;
      const wKey = `wpn_${wid}`;
      if (this.textures.exists(wKey)) {
        const wpnOffX = pf.x * 28 + py * 0; // 前向偏移28px
        const wpnOffY = pf.y * 28 + 8;      // 稍低（腰部）
        const wpnAngle = Math.atan2(pf.y, pf.x) * (180 / Math.PI);
        // 攻击时武器顺着刀弧端点方向旋转
        let extraRot = 0;
        if (isAttacking && pView.phase === 'active' && pView.phaseFrameCount > 0) {
          const t = pView.framesInPhase / pView.phaseFrameCount;
          extraRot = -60 + 120 * t; // -60°→+60° 扫过
        }
        // 在世界空间直接 Graphics 画一条刀线替代独立精灵（避免精灵池开销）
        const wbs = this.weaponBaseScale * 0.7;
        const wLen = 55;
        const wAngleRad = (wpnAngle + extraRot) * (Math.PI / 180);
        g.lineStyle(5, 0xd4c9a8, 0.88);
        g.lineBetween(
          px + lungeX + wpnOffX - Math.cos(wAngleRad) * wLen * 0.3,
          py + lungeY + wpnOffY - Math.sin(wAngleRad) * wLen * 0.3,
          px + lungeX + wpnOffX + Math.cos(wAngleRad) * wLen * 0.7,
          py + lungeY + wpnOffY + Math.sin(wAngleRad) * wLen * 0.7,
        );
        void wbs; // 用作将来切换精灵渲染时的备用
      }
    }

    // 应用精灵状态
    if (!this.playerAlive) {
      this.marker.setTint(0xe9edee)
        .setAlpha(Math.max(0.08, 1 - this.deathSeq.getWhiteFade() * 0.9))
        .setScale(bs);
      lungeX = 0; lungeY = 0;
    } else if (pView.state === 'Blocking') {
      this.marker.setTint(0xbcd0d6).setAlpha(1).setScale(bs);
    } else if (pView.state === 'Dodging') {
      this.marker.clearTint()
        .setAlpha(this.player.is_invincible() ? 0.45 : 0.8)
        .setScale(bs * 1.15, bs * 0.88); // 闪避时水平拉伸
      lungeX = pf.x * 10; lungeY = pf.y * 10;
    } else if (isAttacking) {
      this.marker.setTint(pView.phase === 'active' ? 0xffe4cc : 0xffffff)
        .setAlpha(1).setScale(sclX, sclY);
    } else {
      this.marker.clearTint().setAlpha(1).setScale(bs, bs);
    }
    this.marker.setPosition(px + lungeX, py + lungeY + bobY)
      .setDepth(10 + py / WORLD.height);
    if (pf.x !== 0) this.marker.setFlipX(pf.x < 0);

    // 敌人
    const ePos = this.enemy.getPosition();
    const eView = this.enemy.getActionStateView();
    const ef = this.enemy.getFacing();
    // 敌人攻击动画:同样走相位 lunge
    let eLungeX = 0, eLungeY = 0;
    let esclX = bs, esclY = bs;
    if (this.enemy.isAlive() && eView.state === 'Attack' && eView.phase !== null && eView.phaseFrameCount > 0) {
      const t = eView.framesInPhase / eView.phaseFrameCount;
      if (eView.phase === 'startup') {
        eLungeX = -ef.x * 16 * (t * t);
        eLungeY = -ef.y * 16 * (t * t);
        esclX = bs * (1 - 0.12 * t);
        esclY = bs * (1 + 0.15 * t);
        g.lineStyle(3, 0xa6231a, 0.35 + 0.5 * t).strokeCircle(ePos.x, ePos.y, ENEMY_RADIUS + 4 + 18 * t);
      } else if (eView.phase === 'active') {
        const ease = 1 - t;
        eLungeX = ef.x * 30 * ease;
        eLungeY = ef.y * 30 * ease;
        esclX = bs * (1 + 0.18 * ease);
        esclY = bs * (1 - 0.08 * ease);
        // 敌人刀弧(红色)
        const reach = BASIC_ENEMY_CONFIG.weaponAttackRange;
        const baseAngle = Math.atan2(ef.y, ef.x);
        const halfSpread = Phaser.Math.DegToRad(45);
        g.beginPath();
        g.arc(ePos.x + eLungeX, ePos.y + eLungeY, reach * 0.75,
          baseAngle - halfSpread, baseAngle - halfSpread + halfSpread * 2 * t, false);
        g.lineStyle(10, 0xa6231a, 0.8 - 0.5 * t);
        g.strokePath();
      } else if (eView.phase === 'recovery') {
        eLungeX = ef.x * 8 * (1 - t);
        eLungeY = ef.y * 8 * (1 - t);
      }
    }
    this.enemyMarker
      .setPosition(ePos.x + eLungeX, ePos.y + eLungeY)
      .setDepth(10 + ePos.y / WORLD.height)
      .setAlpha(this.enemy.isAlive() ? 1 : 0.15)
      .setScale(esclX, esclY);
    if (ef.x !== 0) this.enemyMarker.setFlipX(ef.x < 0);

    // 世界武器拾取物 — 同步精灵池，高亮当前目标
    const liveIds = new Set(this.pickupField.all().map(pk => pk.id));
    for (const [id, spr] of this.pickupSprites) {
      if (!liveIds.has(id)) { spr.destroy(); this.pickupSprites.delete(id); }
    }
    for (const pk of this.pickupField.all()) {
      if (!this.pickupSprites.has(pk.id)) {
        // 武器精灵用 weaponBaseScale 控制显示尺寸，不能使用默认 scale=1（原图可能数百px）
        const spr = this.add.sprite(pk.position.x, pk.position.y, `wpn_${pk.weaponId}`)
          .setDepth(2)
          .setScale(this.weaponBaseScale);
        this.pickupSprites.set(pk.id, spr);
      }
      const spr = this.pickupSprites.get(pk.id)!;
      const isTarget = pk.id === this.pickupTargetId;
      spr.setPosition(pk.position.x, pk.position.y)
         .setAlpha(isTarget ? 1 : 0.65)
         .setScale(this.weaponBaseScale * (isTarget ? 1.35 : 1.0));
    }
    // 拾取提示(浮于目标上方;空手时提示抢刀)
    const target = this.pickupTargetId !== null ? this.pickupField.get(this.pickupTargetId) : undefined;
    if (target !== undefined) {
      const name = WEAPON_REGISTRY[target.weaponId]?.displayName ?? target.weaponId;
      const glyph = this.inputDevice.getBinding('Pickup').key; // 设备字形(ADR-006 D31,绝不硬编码)
      this.pickupPrompt.setText(`[${glyph}] ${name}`).setPosition(target.position.x, target.position.y - 22).setVisible(true);
    } else {
      this.pickupPrompt.setVisible(false);
    }

    this.hud.setText(this.durabilityText ? `⚔ ${this.durabilityText}` : '');
  }
}
