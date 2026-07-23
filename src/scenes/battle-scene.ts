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

const PLAYER_RADIUS = 22;
const ENEMY_RADIUS = 20;
const PLAYER_ID = 1;
const ENEMY_ID = 2;
/** 世界(大于视野 → 相机跟随滚动;Formula 4 大关卡分支)。 */
const WORLD: AABB = { x: 0, y: 0, width: 2000, height: 1400 };
const PLAYER_START: Vec2 = { x: 1000, y: 700 };
/** 敌人重生点(确定性循环,玩家周边、视线畅通)。 */
const SPAWN_POINTS: Vec2[] = [
  { x: 1000, y: 460 },
  { x: 760, y: 780 },
  { x: 1240, y: 760 },
  { x: 1000, y: 940 },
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

  // 渲染
  private gfx!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Arc;
  private enemyMarker!: Phaser.GameObjects.Arc;
  private followProxy!: Phaser.GameObjects.Rectangle;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private hud!: Phaser.GameObjects.Text;
  private hudGfx!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'BattleScene' });
  }

  create(): void {
    const { width, height } = GAME_CONFIG;
    this.clock = new FrameClock();
    this.bus = new EventBus<CombatEvents>();
    this.obstacles = [{ x: 970, y: 500, width: 60, height: 220 }];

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
    // 环境武器(关卡保底:战斗房须 ≥1 把可达武器,空手求生窗内可够到)
    this.pickupField.spawn('short_knife', { x: 760, y: 700 }, WEAPON_REGISTRY.short_knife.durabilityMax);
    this.pickupField.spawn('spear', { x: 1240, y: 700 }, WEAPON_REGISTRY.spear.durabilityMax);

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

    // 世界图元
    this.gfx = this.add.graphics().setDepth(3);
    this.marker = this.add.circle(0, 0, PLAYER_RADIUS, 0xa6231a, 1).setStrokeStyle(3, 0xe7dfcc).setDepth(6);
    this.enemyMarker = this.add.circle(0, 0, ENEMY_RADIUS, 0x1b1712, 1).setStrokeStyle(3, 0x6e655a).setDepth(6);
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

    // HUD / 说明(UI 相机)
    const instruction = this.add
      .text(width / 2, 30, '斩 闪 格 重 = 技能　·　相机跟随+死区+斩杀震动+死亡凝止', {
        fontFamily: 'serif', fontSize: '20px', color: '#6E655A',
      })
      .setOrigin(0.5);
    this.hud = this.add.text(16, 16, '', { fontFamily: 'monospace', fontSize: '14px', color: '#9E6B3C' });
    this.hudGfx = this.add.graphics().setDepth(1001); // 耐久水墨笔触(左下,UI 相机)

    // UI 相机:独立承载触控 + HUD,不随世界、不震动(HUD 层不震动)
    this.uiCamera = this.cameras.add(0, 0, width, height);
    const uiObjects: Phaser.GameObjects.GameObject[] = [...this.controls.getDisplayObjects(), instruction, this.hud, this.hudGfx];
    const worldObjects: Phaser.GameObjects.GameObject[] = [this.gfx, this.marker, this.enemyMarker, this.followProxy, this.pickupPrompt];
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

    // 世界边界 + 障碍
    g.lineStyle(2, 0x3a332b, 0.8).strokeRect(WORLD.x, WORLD.y, WORLD.width, WORLD.height);
    for (const o of this.obstacles) {
      g.fillStyle(0x3a332b, 1).fillRect(o.x, o.y, o.width, o.height);
      g.lineStyle(2, 0x6e655a, 0.6).strokeRect(o.x, o.y, o.width, o.height);
    }

    // 玩家
    const pPos = this.player.getPosition();
    const px = Phaser.Math.Clamp(pPos.x, PLAYER_RADIUS, WORLD.width - PLAYER_RADIUS);
    const py = Phaser.Math.Clamp(pPos.y, PLAYER_RADIUS, WORLD.height - PLAYER_RADIUS);
    if (px !== pPos.x || py !== pPos.y) this.player.setPosition({ x: px, y: py });
    const pView = this.player.getActionStateView();
    if (!this.playerAlive) {
      // 死亡四步:化墨归白(月白 + 随 whiteFade 淡出散入留白)
      this.marker.setFillStyle(0xe9edee, Math.max(0.08, 1 - this.deathSeq.getWhiteFade() * 0.9)).setScale(1);
    } else if (pView.state === 'Blocking') {
      this.marker.setFillStyle(0xe9edee, 1).setAlpha(1).setScale(1);
    } else if (pView.state === 'Dodging') {
      this.marker.setFillStyle(0xa6231a, this.player.is_invincible() ? 0.5 : 0.85).setAlpha(1).setScale(1);
    } else if (this.player.isInActiveFrames()) {
      this.marker.setFillStyle(0xa6231a, 1).setAlpha(1).setScale(1.25);
    } else {
      this.marker.setFillStyle(0xa6231a, 1).setAlpha(1).setScale(1);
    }
    this.marker.setPosition(px, py);
    const pf = this.player.getFacing();
    g.lineStyle(4, 0xe7dfcc, 0.85).lineBetween(px, py, px + pf.x * (PLAYER_RADIUS + 16), py + pf.y * (PLAYER_RADIUS + 16));
    if (this.playerAlive && this.player.isInActiveFrames() && !this.weapon.isEmptyHanded()) {
      const reach = this.weapon.getCurrentWeapon().reach;
      g.lineStyle(6, 0xe7dfcc, 0.9).lineBetween(px, py, px + pf.x * reach, py + pf.y * reach);
    }

    // 敌人
    const ePos = this.enemy.getPosition();
    const eView = this.enemy.getActionStateView();
    this.enemyMarker.setPosition(ePos.x, ePos.y).setAlpha(this.enemy.isAlive() ? 1 : 0.15);
    if (this.enemy.isAlive() && eView.state === 'Attack') {
      if (eView.phase === 'startup') {
        const t = eView.phaseFrameCount > 0 ? eView.framesInPhase / eView.phaseFrameCount : 0;
        g.lineStyle(3, 0xa6231a, 0.4 + 0.5 * t).strokeCircle(ePos.x, ePos.y, ENEMY_RADIUS + 6 + 22 * t);
      } else if (eView.phase === 'active') {
        const ef = this.enemy.getFacing();
        g.lineStyle(6, 0xa6231a, 0.95).lineBetween(ePos.x, ePos.y, ePos.x + ef.x * BASIC_ENEMY_CONFIG.weaponAttackRange, ePos.y + ef.y * BASIC_ENEMY_CONFIG.weaponAttackRange);
      }
    }
    const ef = this.enemy.getFacing();
    g.lineStyle(3, 0x6e655a, 0.7).lineBetween(ePos.x, ePos.y, ePos.x + ef.x * (ENEMY_RADIUS + 12), ePos.y + ef.y * (ENEMY_RADIUS + 12));

    // 世界武器拾取物(宣纸墨标 + 刀身;当前目标高亮)
    for (const pk of this.pickupField.all()) {
      const isTarget = pk.id === this.pickupTargetId;
      g.fillStyle(0xe7dfcc, isTarget ? 0.95 : 0.5).fillCircle(pk.position.x, pk.position.y, 9);
      g.lineStyle(3, 0x6e655a, 0.85).lineBetween(pk.position.x, pk.position.y - 13, pk.position.x, pk.position.y + 13);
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

    this.hud.setText(
      `frame ${this.clock.masterFrame}  P:${pView.state}${this.player.is_invincible() ? '(inv)' : ''}  ` +
        `E:${eView.state}${eView.phase ? ':' + eView.phase : ''}  wpn ${this.durabilityText}  ` +
        `cam ${this.camera.getState()}`,
    );
  }
}
